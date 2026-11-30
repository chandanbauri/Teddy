import * as THREE from 'three';
import { createActionSchedule } from './motion.js';

function createPlushBumpTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Subtle deterministic fleece speckles so plush looks soft, not plastic.
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 2400; i += 1) {
    const shade = 95 + Math.floor(rand() * 68);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(rand() * size, rand() * size, 1.6, 1.6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function createHeartGeometry(scale = 0.14, depth = 0.03) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.35);
  s.bezierCurveTo(0, 0.72, -0.58, 0.72, -0.58, 0.25);
  s.bezierCurveTo(-0.58, -0.18, 0, -0.45, 0, -0.75);
  s.bezierCurveTo(0, -0.45, 0.58, -0.18, 0.58, 0.25);
  s.bezierCurveTo(0.58, 0.72, 0, 0.72, 0, 0.35);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 4,
    curveSegments: 18,
  });
  geo.center();
  geo.scale(scale, scale, 1);
  return geo;
}

function createShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 79, 147, 0.42)');
  grad.addColorStop(0.55, 'rgba(18, 8, 16, 0.48)');
  grad.addColorStop(1, 'rgba(10, 5, 9, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function buildTeddy(plushBump) {
  const root = new THREE.Group();

  const pinkPlush = new THREE.MeshStandardMaterial({
    color: 0xff82b3,
    roughness: 0.92,
    metalness: 0.0,
    bumpMap: plushBump,
    bumpScale: 0.016,
  });

  const softPink = new THREE.MeshStandardMaterial({
    color: 0xffcadf,
    roughness: 0.9,
    metalness: 0.0,
    bumpMap: plushBump,
    bumpScale: 0.01,
  });

  const blackVelvet = new THREE.MeshStandardMaterial({
    color: 0x19121a,
    roughness: 0.78,
    metalness: 0.04,
    bumpMap: plushBump,
    bumpScale: 0.01,
  });

  const hotPink = new THREE.MeshStandardMaterial({
    color: 0xff3d8c,
    roughness: 0.4,
    metalness: 0.06,
  });

  const eyeGloss = new THREE.MeshStandardMaterial({
    color: 0x090609,
    roughness: 0.08,
    metalness: 0.1,
  });

  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({
    color: 0xff4590,
    transparent: true,
    opacity: 0.42,
  });

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, -0.22, 0);
  root.add(torso);

  const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.58, 32, 24), pinkPlush);
  bodyMesh.scale.set(1.03, 1.08, 0.92);
  torso.add(bodyMesh);

  const tummyPatch = new THREE.Mesh(new THREE.SphereGeometry(0.41, 28, 22), softPink);
  tummyPatch.scale.set(0.95, 1.06, 0.42);
  tummyPatch.position.set(0, -0.04, 0.41);
  torso.add(tummyPatch);

  const heartBadge = new THREE.Mesh(createHeartGeometry(0.18, 0.025), blackVelvet);
  heartBadge.position.set(0, 0.04, 0.585);
  torso.add(heartBadge);

  const heartGem = new THREE.Mesh(createHeartGeometry(0.08, 0.02), hotPink);
  heartGem.position.set(0, 0.045, 0.615);
  torso.add(heartGem);

  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), softPink);
  tail.position.set(0, -0.34, -0.5);
  torso.add(tail);

  // Arms
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ';
    pivot.position.set(side * 0.52, 0.25, 0.08);
    torso.add(pivot);

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.34, 12, 20), pinkPlush);
    arm.position.set(side * 0.14, -0.2, 0.08);
    arm.rotation.z = side * 0.38;
    arm.rotation.x = -0.25;
    pivot.add(arm);

    const pawPad = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 14), blackVelvet);
    pawPad.scale.set(0.95, 0.65, 0.9);
    pawPad.position.set(side * 0.22, -0.4, 0.22);
    pawPad.rotation.x = 0.22;
    pivot.add(pawPad);

    return pivot;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Seated legs with black paw pads and tiny pink toe beans
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.35, -0.41, 0.25);
    torso.add(pivot);

    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.32, 12, 20), pinkPlush);
    leg.rotation.order = 'YXZ';
    leg.rotation.y = side * 0.2;
    leg.rotation.x = Math.PI * 0.48;
    leg.position.set(side * 0.06, -0.05, 0.2);
    pivot.add(leg);

    const foot = new THREE.Group();
    foot.position.set(side * 0.125, -0.028, 0.515);
    foot.rotation.y = side * 0.2;
    foot.rotation.x = -0.08;
    pivot.add(foot);

    const sole = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), blackVelvet);
    sole.scale.set(0.96, 1.16, 0.36);
    foot.add(sole);

    const mainBean = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), hotPink);
    mainBean.scale.set(1.1, 0.95, 0.45);
    mainBean.position.set(0, -0.035, 0.042);
    foot.add(mainBean);

    [-0.062, 0, 0.062].forEach((tx, idx) => {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), hotPink);
      toe.scale.set(1, 1.1, 0.55);
      toe.position.set(tx, idx === 1 ? 0.072 : 0.055, 0.045);
      foot.add(toe);
    });

    return pivot;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.68, 0.02);
  torso.add(headPivot);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.66, 36, 28), pinkPlush);
  headMesh.scale.set(1.08, 0.95, 0.97);
  headPivot.add(headMesh);

  // Ears
  function makeEar(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.52, 0.49, -0.04);
    pivot.rotation.z = side * -0.45;
    headPivot.add(pivot);

    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), pinkPlush);
    outer.scale.set(1, 1.05, 0.52);
    pivot.add(outer);

    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), blackVelvet);
    inner.scale.set(1, 1.04, 0.42);
    inner.position.set(0, -0.01, 0.07);
    pivot.add(inner);

    return pivot;
  }
  const leftEar = makeEar(-1);
  const rightEar = makeEar(1);

  // Girly black satin bow with hot pink center near right ear
  const bow = new THREE.Group();
  bow.position.set(0.37, 0.49, 0.29);
  bow.rotation.set(0.18, 0.3, -0.42);
  headPivot.add(bow);

  [-1, 1].forEach((side) => {
    const loop = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14), blackVelvet);
    loop.scale.set(1.25, 0.86, 0.52);
    loop.position.set(side * 0.13, 0, 0);
    loop.rotation.z = side * 0.22;
    bow.add(loop);

    const tailRibbon = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.14, 8, 12), blackVelvet);
    tailRibbon.position.set(side * 0.075, -0.11, -0.01);
    tailRibbon.rotation.z = side * 0.42;
    bow.add(tailRibbon);
  });

  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 14), hotPink);
  bowKnot.scale.set(1.05, 0.95, 0.85);
  bowKnot.position.set(0, 0, 0.025);
  bow.add(bowKnot);

  // Muzzle, nose, mouth
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.255, 24, 18), softPink);
  muzzle.scale.set(1.18, 0.86, 0.82);
  muzzle.position.set(0, -0.1, 0.52);
  headPivot.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.078, 18, 14), blackVelvet);
  nose.scale.set(1.25, 0.88, 0.8);
  nose.position.set(0, -0.015, 0.73);
  headPivot.add(nose);

  // Sweet resting smile arcs
  [-1, 1].forEach((side) => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.014, 8, 16, Math.PI * 0.85),
      blackVelvet,
    );
    arc.position.set(side * 0.046, -0.095, 0.728);
    arc.rotation.z = Math.PI + side * 0.22;
    headPivot.add(arc);
  });

  // Animated open mouth for speaking
  const mouthPivot = new THREE.Group();
  mouthPivot.position.set(0, -0.125, 0.708);
  mouthPivot.scale.set(1, 0.04, 1);
  headPivot.add(mouthPivot);

  const mouthInner = new THREE.Mesh(new THREE.SphereGeometry(0.088, 18, 14), blackVelvet);
  mouthInner.scale.set(1.15, 1.05, 0.45);
  mouthInner.position.set(0, -0.04, 0);
  mouthPivot.add(mouthInner);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), hotPink);
  tongue.scale.set(1.1, 0.65, 0.55);
  tongue.position.set(0, -0.07, 0.022);
  mouthPivot.add(tongue);

  // Eyes with catchlights, eyelashes, and blush
  function makeEye(side) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.235, 0.095, 0.585);
    eyeGroup.rotation.y = side * 0.22;
    headPivot.add(eyeGroup);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.086, 20, 16), eyeGloss);
    orb.scale.set(0.95, 1.1, 0.65);
    eyeGroup.add(orb);

    const sparkMain = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), catchlightMat);
    sparkMain.position.set(0.022, 0.032, 0.046);
    eyeGroup.add(sparkMain);

    const sparkTiny = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), catchlightMat);
    sparkTiny.position.set(-0.02, -0.022, 0.048);
    eyeGroup.add(sparkTiny);

    // Girly eyelashes
    [0, 1].forEach((idx) => {
      const lash = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.045, 6, 8), blackVelvet);
      lash.position.set(side * (0.068 + idx * 0.018), 0.072 - idx * 0.032, 0.02);
      lash.rotation.z = side * -(0.72 + idx * 0.35);
      eyeGroup.add(lash);
    });

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), blushMat);
    cheek.scale.set(1.25, 0.72, 0.25);
    cheek.position.set(side * 0.37, -0.055, 0.545);
    cheek.rotation.y = side * 0.42;
    headPivot.add(cheek);

    return eyeGroup;
  }
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);

  // Pink & black teacup with saucer and steam puffs for idle tea-sipping
  const cupGroup = new THREE.Group();
  cupGroup.visible = false;
  torso.add(cupGroup);

  const cupGloss = new THREE.MeshStandardMaterial({
    color: 0xff8bb9,
    roughness: 0.22,
    metalness: 0.06,
  });
  const saucerMat = new THREE.MeshStandardMaterial({
    color: 0x19121a,
    roughness: 0.25,
    metalness: 0.08,
  });
  const teaMat = new THREE.MeshStandardMaterial({
    color: 0x421526,
    roughness: 0.15,
    metalness: 0.05,
  });

  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.105, 0.02, 24), saucerMat);
  saucer.position.set(0, -0.075, 0);
  cupGroup.add(saucer);

  const saucerRim = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.008, 8, 24), cupGloss);
  saucerRim.rotation.x = Math.PI / 2;
  saucerRim.position.set(0, -0.066, 0);
  cupGroup.add(saucerRim);

  const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.072, 0.13, 24), cupGloss);
  cupGroup.add(cupBody);

  const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.101, 0.009, 8, 24), saucerMat);
  cupRim.rotation.x = Math.PI / 2;
  cupRim.position.set(0, 0.065, 0);
  cupGroup.add(cupRim);

  const cupHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.038, 0.01, 8, 16, Math.PI * 1.15),
    saucerMat,
  );
  cupHandle.position.set(0.095, 0.002, 0);
  cupHandle.rotation.z = -Math.PI / 2;
  cupGroup.add(cupHandle);

  const teaSurface = new THREE.Mesh(new THREE.CircleGeometry(0.088, 20), teaMat);
  teaSurface.rotation.x = -Math.PI / 2;
  teaSurface.position.set(0, 0.048, 0);
  cupGroup.add(teaSurface);

  const steamPuffs = [0, 1].map((idx) => {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 10, 10),
      new THREE.MeshBasicMaterial({
        color: 0xffcce2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    puff.position.set((idx === 0 ? -1 : 1) * 0.024, 0.1, 0);
    cupGroup.add(puff);
    return puff;
  });

  return {
    root,
    torso,
    headPivot,
    leftEar,
    rightEar,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftEye,
    rightEye,
    mouthPivot,
    cupGroup,
    steamPuffs,
  };
}

function buildSparkles(count) {
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const radius = 1.25 + (i % 5) * 0.28;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = -1.2 + ((i * 0.37) % 2.8);
    positions[i * 3 + 2] = -0.8 + Math.sin(angle) * 0.8;
    speeds[i] = 0.16 + (i % 4) * 0.06;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffa6cf,
    size: 0.065,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  return { points, speeds, positions };
}

/**
 * Mounts and animates the 3D pink & black plush teddy on the provided canvas.
 */
export function createTeddyScene(canvas, { onPoke, onActionChange } = {}) {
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
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 30);

  // Soft girly pink-noir studio lighting
  scene.add(new THREE.HemisphereLight(0xffe3ef, 0x1b0b16, 1.45));

  const keyLight = new THREE.DirectionalLight(0xfff5f9, 1.85);
  keyLight.position.set(2.4, 3.6, 4.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xff4f9a, 1.65);
  rimLight.position.set(-2.8, 1.8, -2.5);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0xff9ec7, 0.9, 10);
  fillLight.position.set(0, -1.2, 2.6);
  scene.add(fillLight);

  const teddy = buildTeddy(createPlushBumpTexture());
  scene.add(teddy.root);

  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 2.3),
    new THREE.MeshBasicMaterial({
      map: createShadowTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.set(0, -0.84, 0.12);
  scene.add(shadowDisc);

  const sparkles = buildSparkles(26);
  scene.add(sparkles.points);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const schedule = createActionSchedule({ initialWave: true });
  let state = 'idle';
  let lastActionTag = 'idle';
  let mouthTarget = 0;
  let mouthCurrent = 0;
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

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    if (width === 0 || height === 0) return;

    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    // Frame the full plushie comfortably above mobile HUD controls.
    const halfFov = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const minDistForWidth = 1.28 / (Math.tan(halfFov) * Math.min(aspect, 1));
    camera.position.set(0, 0.25, Math.max(4.5, minDistForWidth));
    camera.lookAt(0, aspect < 0.8 ? -0.14 : -0.05, 0);
  }

  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  window.addEventListener('resize', resize);

  let pointerDownPos = null;
  function updateLook(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    lookTargetX = THREE.MathUtils.clamp(nx * 0.26, -0.28, 0.28);
    lookTargetY = THREE.MathUtils.clamp(ny * 0.16, -0.18, 0.18);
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
      pokeBounce = 1;
      schedule.triggerWave();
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

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    const quiet = reducedMotion.matches;
    const damp = THREE.MathUtils.damp;
    const action = schedule.step(dt, state === 'idle');
    const actionTag = action.isWaving ? 'waving' : action.isSipping ? 'sipping' : 'idle';
    if (actionTag !== lastActionTag) {
      lastActionTag = actionTag;
      onActionChange?.(actionTag);
    }

    // Smooth look tracking
    lookX = damp(lookX, lookTargetX, 6, dt);
    lookY = damp(lookY, lookTargetY, 6, dt);

    // Smooth blinking + cozy squint while sipping tea
    blinkTimer -= dt;
    if (blinkTimer <= 0 && blinkProgress < 0) {
      blinkProgress = 0;
      blinkTimer = 3.0 + ((Math.sin(elapsed * 7.3) + 1) * 1.1);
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
    const sipSquint = 1 - action.sipTilt * 0.55;
    teddy.leftEye.scale.y = eyeScaleY * sipSquint;
    teddy.rightEye.scale.y = eyeScaleY * sipSquint;

    // Decay poke squash & stretch
    pokeBounce = damp(pokeBounce, 0, 5.5, dt);
    const bounceWave = Math.sin(elapsed * 16) * pokeBounce;
    const stretchY = 1 + bounceWave * 0.09;
    const stretchXZ = 1 / Math.sqrt(stretchY);
    teddy.root.scale.set(stretchXZ, stretchY, stretchXZ);

    // Smooth speech mouth envelope (live RMS lip-sync or fallback syllable wave)
    speechPulse = damp(speechPulse, 0, liveLipAge < 0.15 ? 16 : 9, dt);
    liveLipAge += dt;
    if (state === 'speaking') {
      if (liveLipAge < 0.15) {
        mouthTarget = THREE.MathUtils.clamp(0.06 + speechPulse * 0.98, 0.06, 1.05);
      } else {
        const syllable =
          0.48 +
          0.34 * Math.sin(elapsed * 16.5) +
          0.18 * Math.sin(elapsed * 26.2);
        mouthTarget = THREE.MathUtils.clamp(syllable * 0.72 + speechPulse * 0.45, 0.12, 1.05);
      }
    } else if (action.sipTilt > 0.05) {
      mouthTarget = 0.04 + action.sipTilt * 0.24;
    } else {
      mouthTarget = 0.04;
    }
    mouthCurrent = damp(mouthCurrent, mouthTarget, 20, dt);
    teddy.mouthPivot.scale.y = mouthCurrent;

    // State-driven body & limb motion
    const isSpeaking = state === 'speaking';
    const isListening = state === 'listening' || state === 'generating';

    const bob = quiet
      ? 0
      : Math.sin(elapsed * (isSpeaking ? 7.2 : 2.1)) * (isSpeaking ? 0.042 : 0.02);
    teddy.root.position.y = damp(teddy.root.position.y, bob + Math.abs(bounceWave) * 0.06, 10, dt);
    teddy.root.rotation.y = damp(teddy.root.rotation.y, lookX * 0.55, 5, dt);

    const breathe = quiet ? 0 : Math.sin(elapsed * 2.1) * 0.018;
    teddy.torso.scale.set(1 + breathe, 1 - breathe * 0.5, 1 + breathe);

    const waveHeadZ = quiet ? 0 : Math.sin(elapsed * 4.75) * 0.11 * action.waveWeight;
    const baseHeadZ = isListening
      ? 0.15
      : isSpeaking
        ? Math.sin(elapsed * 4.5) * 0.06
        : Math.sin(elapsed * 1.1) * 0.03;
    const targetHeadZ =
      (quiet ? 0 : baseHeadZ) + waveHeadZ - 0.08 * action.sipLift;
    const targetHeadX =
      lookY * 0.75 +
      (isListening ? -0.06 : isSpeaking ? Math.sin(elapsed * 8.5) * 0.05 : 0) +
      0.14 * action.sipLift;
    const targetHeadY = lookX * 0.95 + 0.34 * action.sipLift;
    teddy.headPivot.rotation.z = damp(teddy.headPivot.rotation.z, targetHeadZ, 7, dt);
    teddy.headPivot.rotation.x = damp(teddy.headPivot.rotation.x, targetHeadX, 7, dt);
    teddy.headPivot.rotation.y = damp(teddy.headPivot.rotation.y, targetHeadY, 7, dt);

    // Delayed springy ear wiggle
    const earLag =
      (isSpeaking ? Math.sin(elapsed * 8.5 - 0.5) * 0.08 : 0) +
      (quiet ? 0 : Math.sin(elapsed * 9.5) * 0.06 * action.waveWeight) +
      bounceWave * 0.16;
    teddy.leftEar.rotation.z = damp(teddy.leftEar.rotation.z, 0.45 + earLag, 10, dt);
    teddy.rightEar.rotation.z = damp(teddy.rightEar.rotation.z, -0.45 - earLag, 10, dt);

    // Arm choreography: speech wave, listening perk, interactive hand wave, or 10s tea sip
    let leftArmX = 0;
    let leftArmY = 0;
    let leftArmZ = 0;
    let rightArmX = 0;
    let rightArmY = 0;
    let rightArmZ = 0;

    if (isSpeaking) {
      const armWave = quiet ? 0 : 0.46 + Math.sin(elapsed * 7.2) * 0.24;
      leftArmZ = -armWave;
      rightArmZ = armWave;
      leftArmX = -0.25;
      rightArmX = -0.25;
    } else if (isListening) {
      leftArmZ = -0.2;
      rightArmZ = 0.2;
    } else if (action.waveWeight > 0.01) {
      const w = action.waveWeight;
      const swingL = quiet ? 0 : Math.sin(elapsed * 9.5) * 0.34;
      const swingR = quiet ? 0 : Math.sin(elapsed * 9.5 + 0.6) * 0.34;
      leftArmZ = (-1.65 + swingL) * w;
      rightArmZ = (1.65 + swingR) * w;
      leftArmX = -0.35 * w;
      rightArmX = -0.35 * w;
    } else if (action.sipLift > 0.01) {
      const s = action.sipLift;
      rightArmX = -1.35 * s;
      rightArmY = -0.42 * s;
      rightArmZ = -0.55 * s;
      leftArmZ = -0.06 * s;
      leftArmX = -0.1 * s;
    } else {
      const idleArm = quiet ? 0 : Math.sin(elapsed * 2.1) * 0.04;
      leftArmZ = -idleArm;
      rightArmZ = idleArm;
    }

    teddy.leftArm.rotation.x = damp(teddy.leftArm.rotation.x, leftArmX, 9, dt);
    teddy.leftArm.rotation.y = damp(teddy.leftArm.rotation.y, leftArmY, 9, dt);
    teddy.leftArm.rotation.z = damp(teddy.leftArm.rotation.z, leftArmZ, 9, dt);
    teddy.rightArm.rotation.x = damp(teddy.rightArm.rotation.x, rightArmX, 9, dt);
    teddy.rightArm.rotation.y = damp(teddy.rightArm.rotation.y, rightArmY, 9, dt);
    teddy.rightArm.rotation.z = damp(teddy.rightArm.rotation.z, rightArmZ, 9, dt);

    // Pink & black teacup position, tilt, and warm steam wisps
    const showCup = action.sipLift > 0.01;
    teddy.cupGroup.visible = showCup;
    if (showCup) {
      const cupScale = Math.min(action.sipLift * 3.2, 1);
      teddy.cupGroup.scale.setScalar(cupScale);
      teddy.cupGroup.position.set(
        0.42 + (0.24 - 0.42) * action.sipLift,
        0.05 + (0.41 - 0.05) * action.sipLift,
        0.48 + (0.67 - 0.48) * action.sipLift,
      );
      teddy.cupGroup.rotation.z = action.sipTilt * 0.36;
      teddy.cupGroup.rotation.x = -action.sipTilt * 0.14;

      teddy.steamPuffs.forEach((puff, idx) => {
        const phase = ((elapsed * 0.9 + idx * 0.5) % 1);
        puff.position.y = 0.08 + phase * 0.16;
        puff.position.x = (idx === 0 ? -0.022 : 0.022) + Math.sin(elapsed * 4 + idx) * 0.01;
        puff.material.opacity = quiet ? 0 : (1 - phase) * 0.52 * action.sipLift;
      });
    }

    const legWiggle = isSpeaking
      ? Math.sin(elapsed * 7.2) * 0.08
      : Math.sin(elapsed * 9.5) * 0.06 * action.waveWeight;
    teddy.leftLeg.rotation.x = damp(teddy.leftLeg.rotation.x, quiet ? 0 : legWiggle, 8, dt);
    teddy.rightLeg.rotation.x = damp(teddy.rightLeg.rotation.x, quiet ? 0 : -legWiggle, 8, dt);

    // Drift subtle floating pink sparkles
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
    setState(nextState) {
      state = nextState;
      if (nextState !== 'idle') schedule.resetForSpeech();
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
    wave() {
      pokeBounce = 0.65;
      schedule.triggerWave();
    },
    poke() {
      pokeBounce = 1;
      schedule.triggerWave();
    },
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
