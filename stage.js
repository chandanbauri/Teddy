import * as THREE from 'three';
import {
  createActionSchedule,
  getStageLayout,
  normalizeSelection,
  SIP_DURATION_SECONDS,
  EAT_DURATION_SECONDS,
  WALK_BURST_SECONDS,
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
import { buildDog, animateDog } from './dog-model.js';
import {
  buildMaleAvatar,
  buildFemaleAvatar,
  buildPinkHeartBalloon,
  animateHumanAvatar,
} from './avatars-model.js';

/**
 * Mounts and animates the 3D plush pets and human couple avatars.
 */
export function createPlushStage(
  canvas,
  { initialSelection = ['teddy', 'dog'], allowCouple = false, onPoke, onActionChange } = {},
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

  scene.add(new THREE.HemisphereLight(0xffe8f3, 0x1b0b16, 1.55));

  const keyLight = new THREE.DirectionalLight(0xfff6fa, 1.95);
  keyLight.position.set(2.4, 3.6, 4.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xff4f9a, 1.65);
  rimLight.position.set(-2.8, 1.8, -2.5);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0xffb4d3, 0.95, 10);
  fillLight.position.set(0, -0.8, 2.8);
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
  const dog = buildDog(materials);
  const him = buildMaleAvatar();
  const her = buildFemaleAvatar();

  const characters = [
    {
      id: 'teddy',
      model: teddy,
      slot: makeSlot(teddy.root, 2.3, [0, -0.84, 0.12]),
      schedule: createActionSchedule({
        initialGreet: true,
        greetDuration: 2.2,
        treatDuration: SIP_DURATION_SECONDS,
      }),
      animate: animateTeddy,
    },
    {
      id: 'unicorn',
      model: unicorn,
      slot: makeSlot(unicorn.root, 2.5, [0, -0.81, 0.1]),
      schedule: createActionSchedule({
        initialGreet: true,
        greetDuration: WAG_DURATION_SECONDS,
        treatDuration: EAT_DURATION_SECONDS,
      }),
      animate: animateUnicorn,
    },
    {
      id: 'dog',
      model: dog,
      slot: makeSlot(dog.root, 2.4, [0, -0.8, 0.1]),
      schedule: createActionSchedule({
        initialGreet: true,
        greetDuration: WAG_DURATION_SECONDS,
        treatDuration: WALK_BURST_SECONDS,
      }),
      animate: animateDog,
    },
    {
      id: 'him',
      model: him,
      slot: makeSlot(him.root, 1.5, [0, -0.82, 0.04]),
      schedule: createActionSchedule({ initialGreet: true, greetDuration: 2.0 }),
      animate: animateHumanAvatar,
    },
    {
      id: 'her',
      model: her,
      slot: makeSlot(her.root, 1.45, [0, -0.82, 0.04]),
      schedule: createActionSchedule({ initialGreet: true, greetDuration: 2.0 }),
      animate: animateHumanAvatar,
    },
  ];

  const heartBalloon = buildPinkHeartBalloon();
  heartBalloon.position.set(0, 1.26, -0.04);
  scene.add(heartBalloon);

  const sparkles = createSparkles(28);
  scene.add(sparkles.points);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let coupleUnlocked = allowCouple;
  let selection = normalizeSelection(initialSelection, { allowCouple: coupleUnlocked });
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
  let targetCamZ = 4.25;
  let targetLookY = -0.04;
  let currentLookY = -0.04;

  function applyLayoutImmediate() {
    const layout = getStageLayout(selection);
    for (const char of characters) {
      const cfg = layout[char.id];
      char.slot.visible = cfg.visible;
      char.slot.position.x = cfg.x;
      char.slot.scale.setScalar(cfg.visible ? cfg.scale : 0.001);
    }
    heartBalloon.visible = layout.inLove;
    heartBalloon.scale.setScalar(layout.inLove ? 1 : 0.001);
  }

  function updateCameraTargets() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    if (width === 0 || height === 0) return;

    const aspect = width / height;
    const layout = getStageLayout(selection);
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
    const layout = getStageLayout(selection);
    for (const char of characters) {
      if (layout[char.id].visible) char.schedule.triggerGreet();
    }
  }

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    const quiet = reducedMotion.matches;
    const damp = THREE.MathUtils.damp;
    const layout = getStageLayout(selection);

    camera.position.y = damp(camera.position.y, targetCamY, 8, dt);
    camera.position.z = damp(camera.position.z, targetCamZ, 8, dt);
    currentLookY = damp(currentLookY, targetLookY, 8, dt);
    camera.lookAt(0, currentLookY, 0);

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

    const isIdle = state === 'idle';
    let anyGreeting = false;
    let anyTreating = false;
    const baseCtx = {
      dt,
      elapsed,
      quiet,
      state,
      eyeScaleY,
      speakMouth,
      bounceWave,
      lookX,
      lookY,
      inLove: layout.inLove,
    };

    for (const char of characters) {
      const cfg = layout[char.id];
      const nextScale = damp(char.slot.scale.x, cfg.visible ? cfg.scale : 0.001, 10, dt);
      char.slot.scale.setScalar(nextScale);
      char.slot.visible = nextScale > 0.03;
      char.slot.position.x = damp(char.slot.position.x, cfg.x, 9, dt);

      const action = char.schedule.step(dt, isIdle && cfg.visible);
      if (cfg.visible && action.isGreeting) anyGreeting = true;
      if (cfg.visible && action.isTreating) anyTreating = true;

      if (char.slot.visible) {
        char.animate(char.model, { ...baseCtx, action });
      }
    }

    // Floating Pink Heart Balloon above the couple when in love mode
    const balloonScale = damp(heartBalloon.scale.x, layout.inLove ? 1 : 0.001, 8, dt);
    heartBalloon.scale.setScalar(balloonScale);
    heartBalloon.visible = balloonScale > 0.03;
    if (heartBalloon.visible) {
      const floatY = quiet ? 0 : Math.sin(elapsed * 1.8) * 0.06;
      const swayZ = quiet ? 0 : Math.sin(elapsed * 1.15) * 0.07;
      heartBalloon.position.y = damp(heartBalloon.position.y, 1.26 + floatY, 6, dt);
      heartBalloon.rotation.z = damp(heartBalloon.rotation.z, swayZ, 6, dt);
      heartBalloon.rotation.y = quiet ? 0 : Math.sin(elapsed * 0.7) * 0.14;
    }

    const actionTag = anyGreeting ? 'greeting' : anyTreating ? 'treating' : 'idle';
    if (actionTag !== lastActionTag) {
      lastActionTag = actionTag;
      onActionChange?.(actionTag);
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
    setSelection(nextSelection, { allowCouple: nextAllowCouple = coupleUnlocked } = {}) {
      coupleUnlocked = nextAllowCouple;
      selection = normalizeSelection(nextSelection, { allowCouple: coupleUnlocked });
      const layout = getStageLayout(selection);
      for (const char of characters) {
        if (layout[char.id].visible) char.schedule.triggerGreet(1.4);
      }
      updateCameraTargets();
    },
    setState(nextState) {
      state = nextState;
      if (nextState !== 'idle') {
        for (const char of characters) char.schedule.resetForSpeech();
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
      const layout = getStageLayout(selection);
      for (const char of characters) {
        if (layout[char.id].visible) char.schedule.triggerTreat();
      }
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
