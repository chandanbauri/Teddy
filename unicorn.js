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

function createHeartGeometry(scale = 0.14, depth = 0.025) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.35);
  s.bezierCurveTo(0, 0.72, -0.58, 0.72, -0.58, 0.25);
  s.bezierCurveTo(-0.58, -0.18, 0, -0.45, 0, -0.75);
  s.bezierCurveTo(0, -0.45, 0.58, -0.18, 0.58, 0.25);
  s.bezierCurveTo(0.58, 0.72, 0, 0.72, 0, 0.35);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 4,
    curveSegments: 18,
  });
  geo.center();
  geo.scale(scale, scale, 1);
  return geo;
}

function createTaperedTube(points, radiusFn, tubularSegments = 24, radialSegments = 12) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1, radialSegments, false);
  const pos = geo.attributes.position;

  for (let i = 0; i <= tubularSegments; i += 1) {
    const u = i / tubularSegments;
    const center = curve.getPointAt(u);
    const r = radiusFn(u);
    for (let j = 0; j <= radialSegments; j += 1) {
      const idx = i * (radialSegments + 1) + j;
      pos.setXYZ(
        idx,
        center.x + (pos.getX(idx) - center.x) * r,
        center.y + (pos.getY(idx) - center.y) * r,
        center.z + (pos.getZ(idx) - center.z) * r,
      );
    }
  }

  geo.computeVertexNormals();
  return geo;
}

function createHornSpiralGeometry(height = 0.5, baseRadius = 0.108) {
  const pts = [];
  const steps = 42;
  const turns = 2.6;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = t * Math.PI * 2 * turns;
    const y = t * (height - 0.05);
    const coneRadius = baseRadius * ((0.47 - y) / height);
    const r = Math.max(0.006, coneRadius + 0.004);
    pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.014, 8, false);
}

function createShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 79, 147, 0.45)');
  grad.addColorStop(0.55, 'rgba(18, 8, 16, 0.5)');
  grad.addColorStop(1, 'rgba(10, 5, 9, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function buildUnicorn(plushBump) {
  const root = new THREE.Group();

  const pinkPlush = new THREE.MeshStandardMaterial({
    color: 0xff82b4,
    roughness: 0.9,
    metalness: 0.0,
    bumpMap: plushBump,
    bumpScale: 0.014,
  });

  const softPink = new THREE.MeshStandardMaterial({
    color: 0xffd2e5,
    roughness: 0.88,
    metalness: 0.0,
    bumpMap: plushBump,
    bumpScale: 0.01,
  });

  const blackVelvet = new THREE.MeshStandardMaterial({
    color: 0x171019,
    roughness: 0.72,
    metalness: 0.05,
    bumpMap: plushBump,
    bumpScale: 0.01,
  });

  const hotPink = new THREE.MeshStandardMaterial({
    color: 0xff3b8d,
    roughness: 0.38,
    metalness: 0.08,
  });

  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xffeaf4,
    emissive: 0x541334,
    roughness: 0.2,
    metalness: 0.25,
  });

  const eyeGloss = new THREE.MeshStandardMaterial({
    color: 0x090609,
    roughness: 0.07,
    metalness: 0.1,
  });

  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({
    color: 0xff4590,
    transparent: true,
    opacity: 0.46,
  });

  const turfMat = new THREE.MeshStandardMaterial({
    color: 0x1a151d,
    roughness: 0.95,
  });

  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x62cf93,
    roughness: 0.74,
  });

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, -0.14, 0);
  root.add(torso);

  const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.47, 32, 24), pinkPlush);
  bodyMesh.scale.set(0.9, 0.92, 1.32);
  torso.add(bodyMesh);

  const tummyPatch = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 18), softPink);
  tummyPatch.scale.set(0.88, 0.64, 1.32);
  tummyPatch.position.set(0, -0.22, 0.02);
  torso.add(tummyPatch);

  // Heart cutie mark on visible flank (+X)
  const cutieBack = new THREE.Mesh(createHeartGeometry(0.15, 0.02), blackVelvet);
  cutieBack.rotation.y = Math.PI / 2;
  cutieBack.position.set(0.4, 0.04, -0.14);
  torso.add(cutieBack);

  const cutieGem = new THREE.Mesh(createHeartGeometry(0.075, 0.018), hotPink);
  cutieGem.rotation.y = Math.PI / 2;
  cutieGem.position.set(0.425, 0.045, -0.14);
  torso.add(cutieGem);

  // Chubby plush legs with rounded black hooves
  function makeLeg(x, z) {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.2, z);
    torso.add(pivot);

    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.24, 10, 16), pinkPlush);
    leg.position.set(0, -0.19, 0);
    pivot.add(leg);

    const hoof = new THREE.Mesh(new THREE.SphereGeometry(0.148, 20, 16), blackVelvet);
    hoof.scale.set(1.02, 0.72, 1.08);
    hoof.position.set(0, -0.35, 0.01);
    pivot.add(hoof);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.016, 8, 18), hotPink);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.27, 0);
    pivot.add(cuff);

    return pivot;
  }

  const frontLeftLeg = makeLeg(-0.23, 0.35);
  const frontRightLeg = makeLeg(0.23, 0.35);
  const backLeftLeg = makeLeg(-0.24, -0.35);
  const backRightLeg = makeLeg(0.24, -0.35);

  // Flowing S-curved pink & black plush tail sweeping visibly out to the side
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.08, -0.56);
  torso.add(tailPivot);

  const tailStrands = [
    {
      points: [
        new THREE.Vector3(0, 0, 0.05),
        new THREE.Vector3(0.14, 0.14, -0.16),
        new THREE.Vector3(0.32, 0.04, -0.36),
        new THREE.Vector3(0.42, -0.22, -0.42),
      ],
      radius: (u) => (0.075 + 0.085 * Math.sin(u * Math.PI)) * (1 - u * u),
      mat: blackVelvet,
    },
    {
      points: [
        new THREE.Vector3(0.03, 0.03, 0.04),
        new THREE.Vector3(0.2, 0.2, -0.12),
        new THREE.Vector3(0.39, 0.1, -0.3),
        new THREE.Vector3(0.48, -0.12, -0.36),
      ],
      radius: (u) => (0.06 + 0.075 * Math.sin(u * Math.PI)) * (1 - u * u),
      mat: hotPink,
    },
    {
      points: [
        new THREE.Vector3(-0.02, -0.02, 0.04),
        new THREE.Vector3(0.1, 0.05, -0.18),
        new THREE.Vector3(0.25, -0.08, -0.36),
        new THREE.Vector3(0.32, -0.28, -0.44),
      ],
      radius: (u) => (0.05 + 0.06 * Math.sin(u * Math.PI)) * (1 - u * u),
      mat: softPink,
    },
  ];
  tailStrands.forEach(({ points, radius, mat }) => {
    tailPivot.add(new THREE.Mesh(createTaperedTube(points, radius), mat));
  });

  // Neck & flowing sculpted mane
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.22, 0.34);
  torso.add(neckPivot);

  const neckMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.28, 12, 18), pinkPlush);
  neckMesh.position.set(0, 0.16, 0.04);
  neckMesh.rotation.x = 0.16;
  neckPivot.add(neckMesh);

  const neckManeLocks = [
    {
      points: [
        new THREE.Vector3(0, 0.42, -0.12),
        new THREE.Vector3(0.06, 0.28, -0.22),
        new THREE.Vector3(0.14, 0.1, -0.22),
        new THREE.Vector3(0.16, -0.04, -0.16),
      ],
      radius: (u) => (0.068 + 0.055 * Math.sin(u * Math.PI)) * (1 - u * u),
      mat: blackVelvet,
    },
    {
      points: [
        new THREE.Vector3(-0.03, 0.4, -0.14),
        new THREE.Vector3(-0.05, 0.24, -0.25),
        new THREE.Vector3(0.02, 0.06, -0.26),
        new THREE.Vector3(0.08, -0.06, -0.2),
      ],
      radius: (u) => (0.058 + 0.05 * Math.sin(u * Math.PI)) * (1 - u * u),
      mat: hotPink,
    },
  ];
  neckManeLocks.forEach(({ points, radius, mat }) => {
    neckPivot.add(new THREE.Mesh(createTaperedTube(points, radius), mat));
  });

  // Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.36, 0.08);
  neckPivot.add(headPivot);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.43, 32, 24), pinkPlush);
  headMesh.scale.set(0.98, 0.94, 1.05);
  headPivot.add(headMesh);

  // Sweeping forelock mane curl draping next to horn
  headPivot.add(
    new THREE.Mesh(
      createTaperedTube(
        [
          new THREE.Vector3(0, 0.38, 0.02),
          new THREE.Vector3(-0.14, 0.36, 0.18),
          new THREE.Vector3(-0.24, 0.24, 0.28),
          new THREE.Vector3(-0.27, 0.1, 0.26),
        ],
        (u) => (0.062 + 0.05 * Math.sin(u * Math.PI)) * (1 - u * u),
      ),
      blackVelvet,
    ),
  );
  headPivot.add(
    new THREE.Mesh(
      createTaperedTube(
        [
          new THREE.Vector3(0.04, 0.39, -0.02),
          new THREE.Vector3(0.16, 0.35, 0.14),
          new THREE.Vector3(0.24, 0.23, 0.22),
        ],
        (u) => (0.052 + 0.04 * Math.sin(u * Math.PI)) * (1 - u * u),
      ),
      hotPink,
    ),
  );

  // Prominent pearlescent unicorn horn with continuous spiral ribbon
  const hornGroup = new THREE.Group();
  hornGroup.position.set(0, 0.36, 0.23);
  hornGroup.rotation.x = 0.36;
  headPivot.add(hornGroup);

  const hornCone = new THREE.Mesh(new THREE.ConeGeometry(0.108, 0.5, 24), hornMat);
  hornCone.position.set(0, 0.22, 0);
  hornGroup.add(hornCone);

  const hornTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), hornMat);
  hornTip.position.set(0, 0.46, 0);
  hornGroup.add(hornTip);

  const hornSpiral = new THREE.Mesh(createHornSpiralGeometry(0.5, 0.108), hotPink);
  hornGroup.add(hornSpiral);

  const hornBaseCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.02, 10, 22),
    blackVelvet,
  );
  hornBaseCollar.rotation.x = Math.PI / 2;
  hornGroup.add(hornBaseCollar);

  // Pointy plush unicorn ears
  function makeEar(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.25, 0.33, 0.03);
    pivot.rotation.z = side * -0.45;
    headPivot.add(pivot);

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.28, 16), pinkPlush);
    outer.scale.set(1, 1, 0.55);
    outer.position.set(0, 0.11, 0);
    pivot.add(outer);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.18, 14), blackVelvet);
    inner.scale.set(1, 1, 0.45);
    inner.position.set(0, 0.09, 0.036);
    pivot.add(inner);

    return pivot;
  }
  const leftEar = makeEar(-1);
  const rightEar = makeEar(1);

  // Sculpted plush muzzle, nostrils, smile, and animated chewing/speaking mouth
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.215, 24, 18), softPink);
  muzzle.scale.set(0.96, 0.8, 1.15);
  muzzle.position.set(0, -0.075, 0.375);
  headPivot.add(muzzle);

  [-1, 1].forEach((side) => {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), blackVelvet);
    nostril.scale.set(0.8, 1.1, 0.6);
    nostril.position.set(side * 0.052, -0.035, 0.61);
    headPivot.add(nostril);

    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.011, 8, 14, Math.PI * 0.85),
      blackVelvet,
    );
    arc.position.set(side * 0.035, -0.098, 0.615);
    arc.rotation.z = Math.PI + side * 0.2;
    headPivot.add(arc);
  });

  const mouthPivot = new THREE.Group();
  mouthPivot.position.set(0, -0.125, 0.6);
  mouthPivot.scale.set(1, 0.04, 1);
  headPivot.add(mouthPivot);

  const mouthInner = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), blackVelvet);
  mouthInner.scale.set(1.15, 1.05, 0.45);
  mouthInner.position.set(0, -0.032, 0);
  mouthPivot.add(mouthInner);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), hotPink);
  tongue.scale.set(1.1, 0.65, 0.55);
  tongue.position.set(0, -0.058, 0.018);
  mouthPivot.add(tongue);

  // Glossy eyes with catchlights, eyelashes, and cheek blush
  function makeEye(side) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.215, 0.08, 0.358);
    eyeGroup.rotation.y = side * 0.46;
    headPivot.add(eyeGroup);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.078, 20, 16), eyeGloss);
    orb.scale.set(0.95, 1.12, 0.58);
    eyeGroup.add(orb);

    const sparkMain = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 10), catchlightMat);
    sparkMain.position.set(0.02, 0.03, 0.038);
    eyeGroup.add(sparkMain);

    const sparkTiny = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), catchlightMat);
    sparkTiny.position.set(-0.016, -0.02, 0.04);
    eyeGroup.add(sparkTiny);

    [0, 1].forEach((idx) => {
      const lash = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.04, 6, 8), blackVelvet);
      lash.position.set(side * (0.058 + idx * 0.015), 0.064 - idx * 0.028, 0.02);
      lash.rotation.z = side * -(0.72 + idx * 0.35);
      eyeGroup.add(lash);
    });

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 12), blushMat);
    cheek.scale.set(1.25, 0.72, 0.25);
    cheek.position.set(side * 0.3, -0.045, 0.315);
    cheek.rotation.y = side * 0.64;
    headPivot.add(cheek);

    return eyeGroup;
  }
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);

  // Meadow grass tuft right in front of hooves for the 10s eat-grass animation
  const grassGroup = new THREE.Group();
  grassGroup.position.set(0, -0.8, 0.72);
  root.add(grassGroup);

  const turf = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 0.045, 20), turfMat);
  grassGroup.add(turf);

  const grassBlades = [];
  for (let i = 0; i < 11; i += 1) {
    const angle = (i / 11) * Math.PI * 2;
    const dist = 0.04 + (i % 3) * 0.065;
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.034, 0.32 + (i % 3) * 0.045, 8),
      grassMat,
    );
    blade.position.set(Math.cos(angle) * dist, 0.16, Math.sin(angle) * dist);
    blade.rotation.z = -Math.cos(angle) * 0.26;
    blade.rotation.x = Math.sin(angle) * 0.26;
    blade.userData.baseRotZ = blade.rotation.z;
    grassGroup.add(blade);
    grassBlades.push(blade);
  }

  [
    [-0.12, 0.16, 0.08],
    [0.14, 0.15, -0.06],
    [0.02, 0.17, 0.15],
  ].forEach((pos) => {
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), hotPink);
    flower.position.set(...pos);
    grassGroup.add(flower);
  });

  return {
    root,
    torso,
    neckPivot,
    headPivot,
    leftEar,
    rightEar,
    frontLeftLeg,
    frontRightLeg,
    backLeftLeg,
    backRightLeg,
    tailPivot,
    leftEye,
    rightEye,
    mouthPivot,
    grassBlades,
  };
}

function buildSparkles(count) {
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const radius = 1.15 + (i % 5) * 0.26;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = -1.1 + ((i * 0.37) % 2.6);
    positions[i * 3 + 2] = -0.7 + Math.sin(angle) * 0.7;
    speeds[i] = 0.16 + (i % 4) * 0.06;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffa6cf,
    size: 0.06,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  return { points: new THREE.Points(geo, mat), speeds };
}

/**
 * Mounts and animates the 3D pink & black plush unicorn on the provided canvas.
 */
export function createUnicornScene(canvas, { onPoke, onActionChange } = {}) {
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

  const unicorn = buildUnicorn(createPlushBumpTexture());
  const BASE_YAW = -0.58;
  unicorn.root.rotation.y = BASE_YAW;
  scene.add(unicorn.root);

  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({
      map: createShadowTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.set(0, -0.81, 0.1);
  scene.add(shadowDisc);

  const sparkles = buildSparkles(26);
  scene.add(sparkles.points);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const schedule = createActionSchedule({ initialWag: true });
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

    // Frame the unicorn prominently above mobile controls.
    const halfFov = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const minDistForWidth = 0.96 / (Math.tan(halfFov) * Math.min(aspect, 1));
    camera.position.set(0, 0.24, Math.max(3.35, minDistForWidth));
    camera.lookAt(0, aspect < 0.8 ? -0.15 : -0.02, 0);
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
      pokeBounce = 1;
      schedule.triggerWag();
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
    const actionTag = action.isWaggingFast ? 'wagging' : action.isEating ? 'eating' : 'idle';
    if (actionTag !== lastActionTag) {
      lastActionTag = actionTag;
      onActionChange?.(actionTag);
    }

    lookX = damp(lookX, lookTargetX, 6, dt);
    lookY = damp(lookY, lookTargetY, 6, dt);

    // Blinking + happy squint while munching grass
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
    const munchSquint = 1 - (action.chewPhase > 0 ? 0.35 : 0);
    unicorn.leftEye.scale.y = eyeScaleY * munchSquint;
    unicorn.rightEye.scale.y = eyeScaleY * munchSquint;

    // Squash & stretch bounce on tap
    pokeBounce = damp(pokeBounce, 0, 5.5, dt);
    const bounceWave = Math.sin(elapsed * 16) * pokeBounce;
    const stretchY = 1 + bounceWave * 0.08;
    const stretchXZ = 1 / Math.sqrt(stretchY);
    unicorn.root.scale.set(stretchXZ, stretchY, stretchXZ);

    // Mouth: live audio lip-sync, fallback speech wave, or munching grass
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
    } else if (action.chewPhase > 0) {
      const chew = 0.5 + 0.5 * Math.sin(elapsed * 13);
      mouthTarget = 0.08 + chew * 0.45;
    } else {
      mouthTarget = 0.04;
    }
    mouthCurrent = damp(mouthCurrent, mouthTarget, 20, dt);
    unicorn.mouthPivot.scale.y = mouthCurrent;

    const isSpeaking = state === 'speaking';
    const isAttentive = state === 'listening' || state === 'generating';

    // Gentle body bob & slight lean down to reach grass while hooves stay grounded
    const bob = quiet
      ? 0
      : Math.sin(elapsed * (isSpeaking ? 7.2 : 2.2)) * (isSpeaking ? 0.032 : 0.014);
    const torsoTargetY = -0.14 - 0.03 * action.grazeDown + bob + Math.abs(bounceWave) * 0.04;
    unicorn.torso.position.y = damp(unicorn.torso.position.y, torsoTargetY, 9, dt);
    unicorn.torso.rotation.x = damp(unicorn.torso.rotation.x, 0.08 * action.grazeDown, 8, dt);

    unicorn.root.rotation.y = damp(unicorn.root.rotation.y, BASE_YAW + lookX * 0.45, 5, dt);

    const breathe = quiet ? 0 : Math.sin(elapsed * 2.1) * 0.016;
    unicorn.torso.scale.set(1 + breathe, 1 - breathe * 0.5, 1 + breathe);

    // Neck bends forward gracefully to graze; head turns gently toward user otherwise
    const munchNod = action.chewPhase > 0 && !quiet ? Math.sin(elapsed * 13) * 0.08 : 0;
    const neckTargetX = 1.15 * action.grazeDown + (isAttentive ? -0.05 : 0);
    unicorn.neckPivot.rotation.x = damp(unicorn.neckPivot.rotation.x, neckTargetX, 7, dt);

    const headLookYaw = 0.38 * (1 - action.grazeDown) + lookX * 0.75;
    const headPitch =
      0.2 * action.grazeDown +
      munchNod +
      lookY * 0.65 +
      (isSpeaking ? Math.sin(elapsed * 8.5) * 0.05 : 0);
    const headRoll =
      (isAttentive ? 0.14 : 0) +
      (quiet ? 0 : Math.sin(elapsed * 5.2) * 0.1 * action.wagWeight);
    unicorn.headPivot.rotation.y = damp(unicorn.headPivot.rotation.y, headLookYaw, 7, dt);
    unicorn.headPivot.rotation.x = damp(unicorn.headPivot.rotation.x, headPitch, 8, dt);
    unicorn.headPivot.rotation.z = damp(unicorn.headPivot.rotation.z, quiet ? 0 : headRoll, 7, dt);

    // Perky ear wiggle
    const earWiggle =
      (isSpeaking ? Math.sin(elapsed * 8.5) * 0.07 : 0) +
      (quiet ? 0 : Math.sin(elapsed * 12) * 0.08 * action.wagWeight) +
      bounceWave * 0.14;
    unicorn.leftEar.rotation.z = damp(unicorn.leftEar.rotation.z, 0.45 + earWiggle, 10, dt);
    unicorn.rightEar.rotation.z = damp(unicorn.rightEar.rotation.z, -0.45 - earWiggle, 10, dt);

    // Continuous happy tail wag (speeds up on tap/wag, speaking, or eating grass)
    const wagSpeed = action.wagWeight > 0.05 ? 14.5 : isSpeaking ? 8.2 : action.isEating ? 6.5 : 3.4;
    const wagAmp = action.wagWeight > 0.05 ? 0.62 : isSpeaking ? 0.38 : action.isEating ? 0.32 : 0.22;
    const tailYaw = quiet ? 0 : Math.sin(elapsed * wagSpeed) * wagAmp;
    const tailLift = quiet ? 0 : Math.abs(Math.sin(elapsed * wagSpeed)) * (wagAmp * 0.32);
    unicorn.tailPivot.rotation.y = damp(unicorn.tailPivot.rotation.y, tailYaw, 12, dt);
    unicorn.tailPivot.rotation.x = damp(unicorn.tailPivot.rotation.x, tailLift, 12, dt);

    // Front hoof joyful wave when tapped/wagging, hooves stay planted while grazing
    const frontWave =
      action.wagWeight > 0.05 && !quiet
        ? -0.55 - Math.sin(elapsed * 11) * 0.25 * action.wagWeight
        : isSpeaking && !quiet
          ? -0.22 + Math.sin(elapsed * 7.2) * 0.12
          : 0;
    unicorn.frontRightLeg.rotation.x = damp(unicorn.frontRightLeg.rotation.x, frontWave, 9, dt);
    unicorn.frontLeftLeg.rotation.x = damp(unicorn.frontLeftLeg.rotation.x, 0, 9, dt);

    // Subtle grass wiggle while unicorn munches
    const grassShake = action.chewPhase > 0 && !quiet ? Math.sin(elapsed * 14) * 0.12 : 0;
    unicorn.grassBlades.forEach((blade, idx) => {
      blade.rotation.z = blade.userData.baseRotZ + (idx % 2 === 0 ? grassShake : -grassShake);
    });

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
    wag() {
      pokeBounce = 0.7;
      schedule.triggerWag();
    },
    eatGrass() {
      schedule.triggerEat();
    },
    poke() {
      pokeBounce = 1;
      schedule.triggerWag();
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
