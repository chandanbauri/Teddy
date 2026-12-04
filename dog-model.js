import * as THREE from 'three';
import { createHeartGeometry } from './plush-shared.js';

export const DOG_BASE_YAW = -0.45;

export function buildDog(materials) {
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
  root.rotation.y = DOG_BASE_YAW;

  const tongueDetailMat = new THREE.MeshStandardMaterial({
    color: 0xd62472,
    roughness: 0.45,
  });

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, -0.14, 0);
  root.add(torso);

  const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 24), pinkPlush);
  bodyMesh.scale.set(0.94, 0.92, 1.24);
  torso.add(bodyMesh);

  const tummyPatch = new THREE.Mesh(new THREE.SphereGeometry(0.31, 24, 18), softPink);
  tummyPatch.scale.set(0.9, 0.65, 1.25);
  tummyPatch.position.set(0, -0.2, 0.04);
  torso.add(tummyPatch);

  // Puppy legs & rounded black paws
  function makeLeg(x, z) {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.2, z);
    torso.add(pivot);

    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.24, 10, 16), pinkPlush);
    leg.position.set(0, -0.19, 0);
    pivot.add(leg);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 14), blackVelvet);
    paw.scale.set(1.05, 0.72, 1.25);
    paw.position.set(0, -0.35, 0.03);
    pivot.add(paw);

    return pivot;
  }

  const frontLeftLeg = makeLeg(-0.23, 0.32);
  const frontRightLeg = makeLeg(0.23, 0.32);
  const backLeftLeg = makeLeg(-0.24, -0.31);
  const backRightLeg = makeLeg(0.24, -0.31);

  // Perky puppy tail with black tip
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.12, -0.5);
  torso.add(tailPivot);

  const tailBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.24, 10, 16), pinkPlush);
  tailBody.position.set(0, 0.14, -0.12);
  tailBody.rotation.x = -0.68;
  tailPivot.add(tailBody);

  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), blackVelvet);
  tailTip.position.set(0, 0.27, -0.23);
  tailPivot.add(tailTip);

  // Neck, black collar & pink heart charm
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.21, 0.34);
  torso.add(neckPivot);

  const neckMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.22, 12, 18), pinkPlush);
  neckMesh.position.set(0, 0.12, 0.03);
  neckMesh.rotation.x = 0.14;
  neckPivot.add(neckMesh);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.028, 10, 24), blackVelvet);
  collar.rotation.x = Math.PI / 2 + 0.18;
  collar.position.set(0, 0.1, 0.05);
  neckPivot.add(collar);

  const heartTag = new THREE.Mesh(createHeartGeometry(0.105, 0.02), hotPink);
  heartTag.position.set(0, 0.02, 0.235);
  neckPivot.add(heartTag);

  // Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.3, 0.06);
  neckPivot.add(headPivot);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 24), pinkPlush);
  headMesh.scale.set(1.06, 0.94, 1.0);
  headPivot.add(headMesh);

  // Floppy black puppy ears with soft pink inner lining
  function makeEar(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.42, 0.22, 0.02);
    pivot.rotation.z = side * 0.22;
    headPivot.add(pivot);

    const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.24, 10, 16), blackVelvet);
    outer.scale.set(0.58, 1.0, 0.85);
    outer.position.set(side * 0.03, -0.15, 0.01);
    pivot.add(outer);

    const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.17, 8, 12), softPink);
    inner.scale.set(0.45, 0.9, 0.65);
    inner.position.set(side * 0.008, -0.15, 0.032);
    pivot.add(inner);

    return pivot;
  }
  const leftEar = makeEar(-1);
  const rightEar = makeEar(1);

  // Muzzle, glossy nose, happy wide smile, and playful tongue out
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.235, 24, 18), softPink);
  muzzle.scale.set(1.14, 0.8, 0.96);
  muzzle.position.set(0, -0.09, 0.365);
  headPivot.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 14), blackVelvet);
  nose.scale.set(1.25, 0.86, 0.82);
  nose.position.set(0, -0.015, 0.595);
  headPivot.add(nose);

  [-1, 1].forEach((side) => {
    const smileArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.052, 0.013, 8, 16, Math.PI * 0.88),
      blackVelvet,
    );
    smileArc.position.set(side * 0.052, -0.072, 0.588);
    smileArc.rotation.z = Math.PI + side * 0.28;
    headPivot.add(smileArc);
  });

  // Open happy mouth pocket + separate pink tongue sticking out
  const mouthPivot = new THREE.Group();
  mouthPivot.position.set(0, -0.105, 0.565);
  mouthPivot.scale.set(1, 0.46, 1);
  headPivot.add(mouthPivot);

  const mouthInner = new THREE.Mesh(new THREE.SphereGeometry(0.092, 18, 14), blackVelvet);
  mouthInner.scale.set(1.18, 0.95, 0.45);
  mouthInner.position.set(0, -0.035, 0);
  mouthPivot.add(mouthInner);

  const tongueGroup = new THREE.Group();
  tongueGroup.position.set(0, -0.122, 0.578);
  tongueGroup.rotation.x = -0.55;
  headPivot.add(tongueGroup);

  const tongueMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.075, 10, 14), hotPink);
  tongueMesh.scale.set(1.05, 1.0, 0.48);
  tongueMesh.position.set(0, -0.036, 0.025);
  tongueGroup.add(tongueMesh);

  const tongueCrease = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.007, 0.055, 6, 8),
    tongueDetailMat,
  );
  tongueCrease.position.set(0, -0.034, 0.045);
  tongueGroup.add(tongueCrease);

  // Expressive eyes, eyelashes, and rosy cheeks
  function makeEye(side) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.2, 0.09, 0.392);
    eyeGroup.rotation.y = side * 0.34;
    headPivot.add(eyeGroup);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 20, 16), eyeGloss);
    orb.scale.set(0.95, 1.12, 0.6);
    eyeGroup.add(orb);

    const sparkMain = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), catchlightMat);
    sparkMain.position.set(0.02, 0.03, 0.04);
    eyeGroup.add(sparkMain);

    const sparkTiny = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), catchlightMat);
    sparkTiny.position.set(-0.018, -0.022, 0.042);
    eyeGroup.add(sparkTiny);

    [0, 1].forEach((idx) => {
      const lash = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.042, 6, 8), blackVelvet);
      lash.position.set(side * (0.062 + idx * 0.015), 0.066 - idx * 0.028, 0.02);
      lash.rotation.z = side * -(0.72 + idx * 0.35);
      eyeGroup.add(lash);
    });

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.084, 14, 12), blushMat);
    cheek.scale.set(1.25, 0.72, 0.25);
    cheek.position.set(side * 0.31, -0.04, 0.355);
    cheek.rotation.y = side * 0.52;
    headPivot.add(cheek);

    return eyeGroup;
  }
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);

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
    tongueGroup,
    mouthCurrent: 0.46,
    walkPhase: 0,
    patrolPhase: 0,
  };
}

export function animateDog(dog, ctx) {
  const { dt, elapsed, quiet, state, action, eyeScaleY, speakMouth, bounceWave, lookX, lookY } = ctx;
  const damp = THREE.MathUtils.damp;

  const isSpeaking = state === 'speaking';
  const isAttentive = state === 'listening' || state === 'generating';
  const isWalking = state === 'idle' && !quiet;
  const isExcited = action.isGreeting || action.isTreating;

  dog.leftEye.scale.y = eyeScaleY;
  dog.rightEye.scale.y = eyeScaleY;

  const stretchY = 1 + bounceWave * 0.08;
  const stretchXZ = 1 / Math.sqrt(stretchY);
  dog.root.scale.set(stretchXZ, stretchY, stretchXZ);

  // Smile stays open (~0.46) with tongue out when idle; opens wider when speaking
  const mouthTarget = isSpeaking ? Math.max(0.42, speakMouth) : 0.46;
  dog.mouthCurrent = damp(dog.mouthCurrent, mouthTarget, 20, dt);
  dog.mouthPivot.scale.y = dog.mouthCurrent;

  // Cheerful panting tongue bounce
  const pant = quiet ? 0 : Math.sin(elapsed * (isExcited ? 14 : 9)) * 0.1;
  dog.tongueGroup.rotation.x = damp(dog.tongueGroup.rotation.x, -0.55 - pant, 14, dt);

  // Walking trot & bounded oval patrol inside her slot
  const walkSpeed = isExcited ? 8.2 : 5.0;
  const patrolSpeed = isExcited ? 1.5 : 0.85;
  if (isWalking) {
    dog.walkPhase += dt * walkSpeed;
    dog.patrolPhase += dt * patrolSpeed;
  }

  const targetX = isWalking ? Math.sin(dog.patrolPhase) * 0.13 : 0;
  const targetZ = isWalking ? Math.sin(dog.patrolPhase * 2) * 0.08 : 0;
  const patrolYaw = isWalking ? Math.cos(dog.patrolPhase) * 0.24 : 0;
  dog.root.position.x = damp(dog.root.position.x, targetX, 5, dt);
  dog.root.position.z = damp(dog.root.position.z, targetZ, 5, dt);
  dog.root.rotation.y = damp(
    dog.root.rotation.y,
    DOG_BASE_YAW + patrolYaw + lookX * 0.4,
    5,
    dt,
  );

  // Bouncy diagonal puppy trot gait
  const strideAmp = isWalking ? (isExcited ? 0.48 : 0.36) : 0;
  const swing = Math.sin(dog.walkPhase) * strideAmp;
  const walkBob = isWalking ? Math.abs(Math.sin(dog.walkPhase)) * (isExcited ? 0.042 : 0.028) : 0;
  const speechBob =
    !quiet && isSpeaking ? Math.sin(elapsed * 7.2) * 0.03 : 0;

  dog.torso.position.y = damp(
    dog.torso.position.y,
    -0.14 + walkBob + speechBob + Math.abs(bounceWave) * 0.04,
    12,
    dt,
  );

  const breathe = quiet ? 0 : Math.sin(elapsed * 2.4) * 0.016;
  dog.torso.scale.set(1 + breathe, 1 - breathe * 0.5, 1 + breathe);

  dog.frontLeftLeg.rotation.x = damp(dog.frontLeftLeg.rotation.x, swing, 12, dt);
  dog.backRightLeg.rotation.x = damp(dog.backRightLeg.rotation.x, swing, 12, dt);
  dog.frontRightLeg.rotation.x = damp(dog.frontRightLeg.rotation.x, -swing, 12, dt);
  dog.backLeftLeg.rotation.x = damp(dog.backLeftLeg.rotation.x, -swing, 12, dt);

  // Head turns warmly toward user, tilting curiously when listening
  const headYaw = 0.34 - patrolYaw * 0.5 + lookX * 0.75;
  const headPitch =
    lookY * 0.65 +
    (isAttentive ? -0.06 : isSpeaking ? Math.sin(elapsed * 8.5) * 0.05 : 0);
  const headRoll =
    (isAttentive ? 0.16 : 0) +
    (isWalking ? Math.sin(dog.walkPhase) * 0.05 : 0);
  dog.headPivot.rotation.y = damp(dog.headPivot.rotation.y, headYaw, 7, dt);
  dog.headPivot.rotation.x = damp(dog.headPivot.rotation.x, headPitch, 8, dt);
  dog.headPivot.rotation.z = damp(dog.headPivot.rotation.z, quiet ? 0 : headRoll, 7, dt);

  // Floppy ear bounce
  const earBounce =
    (isWalking ? Math.cos(dog.walkPhase * 2) * 0.06 : 0) +
    (isSpeaking ? Math.sin(elapsed * 8.5) * 0.06 : 0) +
    bounceWave * 0.12;
  dog.leftEar.rotation.z = damp(dog.leftEar.rotation.z, -0.22 + earBounce, 10, dt);
  dog.rightEar.rotation.z = damp(dog.rightEar.rotation.z, 0.22 - earBounce, 10, dt);

  // Happy tail wag
  const wagSpeed = isExcited ? 16 : isSpeaking ? 9.5 : 6.2;
  const wagAmp = isExcited ? 0.62 : isSpeaking ? 0.42 : 0.34;
  dog.tailPivot.rotation.y = damp(
    dog.tailPivot.rotation.y,
    quiet ? 0 : Math.sin(elapsed * wagSpeed) * wagAmp,
    12,
    dt,
  );
}
