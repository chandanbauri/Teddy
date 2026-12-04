import * as THREE from 'three';
import {
  createActionSchedule,
  getStageLayout,
  SIP_DURATION_SECONDS,
  EAT_DURATION_SECONDS,
  WAG_DURATION_SECONDS,
} from './motion.js';
import {
  createPlushBumpTexture,
  createShadowTexture,
  createPlushMaterials,
  createSparkles,
} from './plush-shared.js';
import { buildTeddy, animateTeddy } from './teddy-model.js';
import { buildUnicorn, animateUnicorn } from './unicorn-model.js';

/**
 * Mounts and animates the 3D plush Teddy, Unicorn, or Both side-by-side.
 */
export function createPlushStage(
  canvas,
  { initialMode = 'both', onPoke, onActionChange } = {},
) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    throw new Error(`WebGL initialization failed: ${err?.message || err}`);
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 30);

  scene.add(new THREE.HemisphereLight(0xffe6f2, 0x1b0b16, 1.5));

  const keyLight = new THREE.DirectionalLight(0xfff5f9, 1.9);
  keyLight.position.set(2.4, 3.6, 4.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xff4f9a, 1.75);
  rimLight.position.set(-2.8, 1.8, -2.5);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0xff9ec7, 0.95, 10);
  fillLight.position.set(0, -1.2, 2.6);
  scene.add(fillLight);

  const materials = createPlushMaterials(createPlushBumpTexture());
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createShadowTexture(),
    transparent: true,
    depthWrite: false,
  });

  function makeSlot(childRoot, shadowSize, shadowPos) {
    const slot = new THREE.Group();
    slot.add(childRoot);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(shadowSize, shadowSize), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(...shadowPos);
    slot.add(shadow);
    scene.add(slot);
    return slot;
  }

  const teddy = buildTeddy(materials);
  const unicorn = buildUnicorn(materials);
  const teddySlot = makeSlot(teddy.root, 2.3, [0, -0.84, 0.12]);
  const unicornSlot = makeSlot(unicorn.root, 2.5, [0, -0.81, 0.1]);

  const sparkles = createSparkles(26);
  scene.add(sparkles.points);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const teddySchedule = createActionSchedule({
    initialGreet: true,
    greetDuration: 2.2,
    treatDuration: SIP_DURATION_SECONDS,
  });
  const unicornSchedule = createActionSchedule({
    initialGreet: true,
    greetDuration: WAG_DURATION_SECONDS,
    treatDuration: EAT_DURATION_SECONDS,
  });

  let mode = initialMode;
  let state = 'idle';
  let lastActionTag = 'idle';
  let speechPulse = 0;
  let liveLipAge = 1;
  let pokeBounce = 0;
  let lookTargetX = 0;
  let lookTargetY = 0;
  let lookX = 0;
  let lookY = 0;

  let blinkTimer = 2.4;
  let blinkProgress = -1;
  let elapsed = 0;
  let lastTime = performance.now();
  let rafId = 0;

  let targetCamY = 0.22;
  let targetCamZ = 4.2;
  let targetLookY = -0.04;
  let currentLookY = -0.04;

  function applyLayoutImmediate() {
    const layout = getStageLayout(mode);
    teddySlot.visible = layout.teddy.visible;
    teddySlot.position.x = layout.teddy.x;
    teddySlot.scale.setScalar(layout.teddy.visible ? layout.teddy.scale : 0.001);

    unicornSlot.visible = layout.unicorn.visible;
    unicornSlot.position.x = layout.unicorn.x;
    unicornSlot.scale.setScalar(layout.unicorn.visible ? layout.unicorn.scale : 0.001);
  }

  function updateCameraTargets() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    if (width === 0 || height === 0) return;

    const aspect = width / height;
    const layout = getStageLayout(mode);
    const halfFov = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const minDistForWidth = layout.halfWidth / (Math.tan(halfFov) * Math.min(aspect, 1));
    targetCamY = layout.camY;
    targetCamZ = Math.max(layout.minDist, minDistForWidth);
    targetLookY = aspect < 0.8 ? layout.lookYMobile : layout.lookYDesktop;
  }

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    if (width === 0 || height === 0) return;

    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    updateCameraTargets();
  }

  applyLayoutImmediate();
  resize();
  camera.position.set(0, targetCamY, targetCamZ);
  currentLookY = targetLookY;
  camera.lookAt(0, currentLookY, 0);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  window.addEventListener('resize', resize);

  let pointerDownPos = null;
  function updateLook(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    lookTargetX = THREE.MathUtils.clamp(nx * 0.24, -0.26, 0.26);
    lookTargetY = THREE.MathUtils.clamp(ny * 0.14, -0.16, 0.16);
  }

  function onPointerDown(e) {
    pointerDownPos = { x: e.clientX, y: e.clientY };
    updateLook(e);
  }

  function onPointerMove(e) {
    updateLook(e);
  }

  function onPointerUp(e) {
    if (!pointerDownPos) return;
    const moved = Math.hypot(
      e.clientX - pointerDownPos.x,
      e.clientY - pointerDownPos.y,
    );
    pointerDownPos = null;
    if (moved < 18) {
      poke();
      onPoke?.();
    }
  }

  function onPointerLeave() {
    lookTargetX = 0;
    lookTargetY = 0;
    pointerDownPos = null;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);

  function poke() {
    pokeBounce = 1;
    const layout = getStageLayout(mode);
    if (layout.teddy.visible) teddySchedule.triggerGreet();
    if (layout.unicorn.visible) unicornSchedule.triggerGreet();
  }

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    const quiet = reducedMotion.matches;
    const damp = THREE.MathUtils.damp;
    const layout = getStageLayout(mode);

    // Smoothly scale & slide slots when switching between Teddy, Unicorn, or Both
    const teddyScaleTarget = layout.teddy.visible ? layout.teddy.scale : 0.001;
    const unicornScaleTarget = layout.unicorn.visible ? layout.unicorn.scale : 0.001;
    const nextTeddyScale = damp(teddySlot.scale.x, teddyScaleTarget, 10, dt);
    const nextUnicornScale = damp(unicornSlot.scale.x, unicornScaleTarget, 10, dt);
    teddySlot.scale.setScalar(nextTeddyScale);
    unicornSlot.scale.setScalar(nextUnicornScale);
    teddySlot.visible = nextTeddyScale > 0.03;
    unicornSlot.visible = nextUnicornScale > 0.03;
    teddySlot.position.x = damp(teddySlot.position.x, layout.teddy.x, 9, dt);
    unicornSlot.position.x = damp(unicornSlot.position.x, layout.unicorn.x, 9, dt);

    camera.position.y = damp(camera.position.y, targetCamY, 8, dt);
    camera.position.z = damp(camera.position.z, targetCamZ, 8, dt);
    currentLookY = damp(currentLookY, targetLookY, 8, dt);
    camera.lookAt(0, currentLookY, 0);

    const isIdle = state === 'idle';
    const teddyAction = teddySchedule.step(dt, isIdle && layout.teddy.visible);
    const unicornAction = unicornSchedule.step(dt, isIdle && layout.unicorn.visible);

    const anyGreeting =
      (layout.teddy.visible && teddyAction.isGreeting) ||
      (layout.unicorn.visible && unicornAction.isGreeting);
    const anyTreating =
      (layout.teddy.visible && teddyAction.isTreating) ||
      (layout.unicorn.visible && unicornAction.isTreating);
    const actionTag = anyGreeting ? 'greeting' : anyTreating ? 'treating' : 'idle';
    if (actionTag !== lastActionTag) {
      lastActionTag = actionTag;
      onActionChange?.(actionTag);
    }

    lookX = damp(lookX, lookTargetX, 6, dt);
    lookY = damp(lookY, lookTargetY, 6, dt);

    blinkTimer -= dt;
    if (blinkTimer <= 0 && blinkProgress < 0) {
      blinkProgress = 0;
      blinkTimer = 3.0 + (Math.sin(elapsed * 7.3) + 1) * 1.1;
    }
    let eyeScaleY = 1;
    if (blinkProgress >= 0) {
      blinkProgress += dt * 7.5;
      if (blinkProgress >= 1) {
        blinkProgress = -1;
      } else {
        eyeScaleY = 1 - Math.sin(blinkProgress * Math.PI) * 0.92;
      }
    }

    pokeBounce = damp(pokeBounce, 0, 5.5, dt);
    const bounceWave = Math.sin(elapsed * 16) * pokeBounce;

    speechPulse = damp(speechPulse, 0, liveLipAge < 0.15 ? 16 : 9, dt);
    liveLipAge += dt;
    let speakMouth = 0.04;
    if (state === 'speaking') {
      if (liveLipAge < 0.15) {
        speakMouth = THREE.MathUtils.clamp(0.06 + speechPulse * 0.98, 0.06, 1.05);
      } else {
        const syllable =
          0.48 + 0.34 * Math.sin(elapsed * 16.5) + 0.18 * Math.sin(elapsed * 26.2);
        speakMouth = THREE.MathUtils.clamp(syllable * 0.72 + speechPulse * 0.45, 0.12, 1.05);
      }
    }

    const baseCtx = { dt, elapsed, quiet, state, eyeScaleY, speakMouth, bounceWave, lookX, lookY };
    if (teddySlot.visible) {
      animateTeddy(teddy, { ...baseCtx, action: teddyAction });
    }
    if (unicornSlot.visible) {
      animateUnicorn(unicorn, { ...baseCtx, action: unicornAction });
    }

    sparkles.points.visible = !quiet;
    if (!quiet) {
      const pos = sparkles.points.geometry.attributes.position;
      for (let i = 0; i < sparkles.speeds.length; i += 1) {
        let y = pos.getY(i) + sparkles.speeds[i] * dt;
        if (y > 1.75) y = -1.25;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      sparkles.points.rotation.y += dt * 0.05;
    }

    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(tick);

  return {
    setMode(nextMode) {
      if (mode === nextMode) return;
      mode = nextMode;
      const layout = getStageLayout(mode);
      if (layout.teddy.visible) teddySchedule.triggerGreet(1.4);
      if (layout.unicorn.visible) unicornSchedule.triggerGreet(1.4);
      updateCameraTargets();
    },
    setState(nextState) {
      state = nextState;
      if (nextState !== 'idle') {
        teddySchedule.resetForSpeech();
        unicornSchedule.resetForSpeech();
      }
      if (nextState === 'speaking') speechPulse = 0.9;
    },
    pulseMouth(strength = 1, isLive = false) {
      if (isLive) {
        liveLipAge = 0;
        speechPulse = strength;
      } else {
        speechPulse = Math.max(speechPulse, strength);
      }
    },
    triggerTreat() {
      const layout = getStageLayout(mode);
      if (layout.teddy.visible) teddySchedule.triggerTreat();
      if (layout.unicorn.visible) unicornSchedule.triggerTreat();
    },
    poke,
    dispose() {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      renderer.dispose();
    },
  };
}
