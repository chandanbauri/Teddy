import * as THREE from 'three';
import { createHeartGeometry } from './plush-shared.js';

export const UNICORN_BASE_YAW = -0.58;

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

export function buildUnicorn(materials) {
  const {
    pinkPlush,
    softPink,
    blackVelvet,
    hotPink,
    eyeGloss,
    catchlightMat,
    blushMat,
  } = materials;

  const root = new THREE.Group();
  root.rotation.y = UNICORN_BASE_YAW;

  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xffeaf4,
    emissive: 0x541334,
    roughness: 0.2,
    metalness: 0.25,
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

  [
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
  ].forEach(({ points, radius, mat }) => {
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

  [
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
  ].forEach(({ points, radius, mat }) => {
    neckPivot.add(new THREE.Mesh(createTaperedTube(points, radius), mat));
  });

  // Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.36, 0.08);
  neckPivot.add(headPivot);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.43, 32, 24), pinkPlush);
  headMesh.scale.set(0.98, 0.94, 1.05);
  headPivot.add(headMesh);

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

  // Pearlescent unicorn horn with continuous spiral ribbon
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

  hornGroup.add(new THREE.Mesh(createHornSpiralGeometry(0.5, 0.108), hotPink));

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

  // Sculpted plush muzzle, nostrils, smile, and animated mouth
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

  grassGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 0.045, 20), turfMat));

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
    mouthCurrent: 0.04,
  };
}

export function animateUnicorn(unicorn, ctx) {
  const { dt, elapsed, quiet, state, action, eyeScaleY, speakMouth, bounceWave, lookX, lookY } = ctx;
  const damp = THREE.MathUtils.damp;

  const wagWeight = action.greetWeight;
  const grazeDown = action.treatProgress;
  const chewPhase = action.midPhase;

  const munchSquint = 1 - (chewPhase > 0 ? 0.35 : 0);
  unicorn.leftEye.scale.y = eyeScaleY * munchSquint;
  unicorn.rightEye.scale.y = eyeScaleY * munchSquint;

  const stretchY = 1 + bounceWave * 0.08;
  const stretchXZ = 1 / Math.sqrt(stretchY);
  unicorn.root.scale.set(stretchXZ, stretchY, stretchXZ);

  let mouthTarget = 0.04;
  if (state === 'speaking') {
    mouthTarget = speakMouth;
  } else if (chewPhase > 0) {
    const chew = 0.5 + 0.5 * Math.sin(elapsed * 13);
    mouthTarget = 0.08 + chew * 0.45;
  }
  unicorn.mouthCurrent = damp(unicorn.mouthCurrent, mouthTarget, 20, dt);
  unicorn.mouthPivot.scale.y = unicorn.mouthCurrent;

  const isSpeaking = state === 'speaking';
  const isAttentive = state === 'listening' || state === 'generating';

  const bob = quiet
    ? 0
    : Math.sin(elapsed * (isSpeaking ? 7.2 : 2.2)) * (isSpeaking ? 0.032 : 0.014);
  const torsoTargetY = -0.14 - 0.03 * grazeDown + bob + Math.abs(bounceWave) * 0.04;
  unicorn.torso.position.y = damp(unicorn.torso.position.y, torsoTargetY, 9, dt);
  unicorn.torso.rotation.x = damp(unicorn.torso.rotation.x, 0.08 * grazeDown, 8, dt);

  unicorn.root.rotation.y = damp(unicorn.root.rotation.y, UNICORN_BASE_YAW + lookX * 0.45, 5, dt);

  const breathe = quiet ? 0 : Math.sin(elapsed * 2.1) * 0.016;
  unicorn.torso.scale.set(1 + breathe, 1 - breathe * 0.5, 1 + breathe);

  const munchNod = chewPhase > 0 && !quiet ? Math.sin(elapsed * 13) * 0.08 : 0;
  const neckTargetX = 1.15 * grazeDown + (isAttentive ? -0.05 : 0);
  unicorn.neckPivot.rotation.x = damp(unicorn.neckPivot.rotation.x, neckTargetX, 7, dt);

  const headLookYaw = 0.38 * (1 - grazeDown) + lookX * 0.75;
  const headPitch =
    0.2 * grazeDown +
    munchNod +
    lookY * 0.65 +
    (isSpeaking ? Math.sin(elapsed * 8.5) * 0.05 : 0);
  const headRoll =
    (isAttentive ? 0.14 : 0) +
    (quiet ? 0 : Math.sin(elapsed * 5.2) * 0.1 * wagWeight);
  unicorn.headPivot.rotation.y = damp(unicorn.headPivot.rotation.y, headLookYaw, 7, dt);
  unicorn.headPivot.rotation.x = damp(unicorn.headPivot.rotation.x, headPitch, 8, dt);
  unicorn.headPivot.rotation.z = damp(unicorn.headPivot.rotation.z, quiet ? 0 : headRoll, 7, dt);

  const earWiggle =
    (isSpeaking ? Math.sin(elapsed * 8.5) * 0.07 : 0) +
    (quiet ? 0 : Math.sin(elapsed * 12) * 0.08 * wagWeight) +
    bounceWave * 0.14;
  unicorn.leftEar.rotation.z = damp(unicorn.leftEar.rotation.z, 0.45 + earWiggle, 10, dt);
  unicorn.rightEar.rotation.z = damp(unicorn.rightEar.rotation.z, -0.45 - earWiggle, 10, dt);

  const wagSpeed = wagWeight > 0.05 ? 14.5 : isSpeaking ? 8.2 : action.isTreating ? 6.5 : 3.4;
  const wagAmp = wagWeight > 0.05 ? 0.62 : isSpeaking ? 0.38 : action.isTreating ? 0.32 : 0.22;
  const tailYaw = quiet ? 0 : Math.sin(elapsed * wagSpeed) * wagAmp;
  const tailLift = quiet ? 0 : Math.abs(Math.sin(elapsed * wagSpeed)) * (wagAmp * 0.32);
  unicorn.tailPivot.rotation.y = damp(unicorn.tailPivot.rotation.y, tailYaw, 12, dt);
  unicorn.tailPivot.rotation.x = damp(unicorn.tailPivot.rotation.x, tailLift, 12, dt);

  const frontWave =
    wagWeight > 0.05 && !quiet
      ? -0.55 - Math.sin(elapsed * 11) * 0.25 * wagWeight
      : isSpeaking && !quiet
        ? -0.22 + Math.sin(elapsed * 7.2) * 0.12
        : 0;
  unicorn.frontRightLeg.rotation.x = damp(unicorn.frontRightLeg.rotation.x, frontWave, 9, dt);
  unicorn.frontLeftLeg.rotation.x = damp(unicorn.frontLeftLeg.rotation.x, 0, 9, dt);

  const grassShake = chewPhase > 0 && !quiet ? Math.sin(elapsed * 14) * 0.12 : 0;
  unicorn.grassBlades.forEach((blade, idx) => {
    blade.rotation.z = blade.userData.baseRotZ + (idx % 2 === 0 ? grassShake : -grassShake);
  });
}
