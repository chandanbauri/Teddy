import * as THREE from 'three';
import { createHeartGeometry } from './plush-shared.js';

export function buildTeddy(materials) {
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

  [-1, 1].forEach((side) => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.014, 8, 16, Math.PI * 0.85),
      blackVelvet,
    );
    arc.position.set(side * 0.046, -0.095, 0.728);
    arc.rotation.z = Math.PI + side * 0.22;
    headPivot.add(arc);
  });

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

  // Pink & black teacup with saucer and steam puffs for 10s tea-sipping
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
    mouthCurrent: 0.04,
  };
}

export function animateTeddy(teddy, ctx) {
  const { dt, elapsed, quiet, state, action, eyeScaleY, speakMouth, bounceWave, lookX, lookY } = ctx;
  const damp = THREE.MathUtils.damp;

  const waveWeight = action.greetWeight;
  const sipLift = action.treatProgress;
  const sipTilt = action.midPhase > 0 ? Math.pow(Math.sin(action.midPhase * Math.PI), 1.3) : 0;

  const sipSquint = 1 - sipTilt * 0.55;
  teddy.leftEye.scale.y = eyeScaleY * sipSquint;
  teddy.rightEye.scale.y = eyeScaleY * sipSquint;

  const stretchY = 1 + bounceWave * 0.09;
  const stretchXZ = 1 / Math.sqrt(stretchY);
  teddy.root.scale.set(stretchXZ, stretchY, stretchXZ);

  const mouthTarget =
    state === 'speaking'
      ? speakMouth
      : sipTilt > 0.05
        ? 0.04 + sipTilt * 0.24
        : 0.04;
  teddy.mouthCurrent = damp(teddy.mouthCurrent, mouthTarget, 20, dt);
  teddy.mouthPivot.scale.y = teddy.mouthCurrent;

  const isSpeaking = state === 'speaking';
  const isListening = state === 'listening' || state === 'generating';

  const bob = quiet
    ? 0
    : Math.sin(elapsed * (isSpeaking ? 7.2 : 2.1)) * (isSpeaking ? 0.042 : 0.02);
  teddy.root.position.y = damp(teddy.root.position.y, bob + Math.abs(bounceWave) * 0.06, 10, dt);
  teddy.root.rotation.y = damp(teddy.root.rotation.y, lookX * 0.55, 5, dt);

  const breathe = quiet ? 0 : Math.sin(elapsed * 2.1) * 0.018;
  teddy.torso.scale.set(1 + breathe, 1 - breathe * 0.5, 1 + breathe);

  const waveHeadZ = quiet ? 0 : Math.sin(elapsed * 4.75) * 0.11 * waveWeight;
  const baseHeadZ = isListening
    ? 0.15
    : isSpeaking
      ? Math.sin(elapsed * 4.5) * 0.06
      : Math.sin(elapsed * 1.1) * 0.03;
  const targetHeadZ = (quiet ? 0 : baseHeadZ) + waveHeadZ - 0.08 * sipLift;
  const targetHeadX =
    lookY * 0.75 +
    (isListening ? -0.06 : isSpeaking ? Math.sin(elapsed * 8.5) * 0.05 : 0) +
    0.14 * sipLift;
  const targetHeadY = lookX * 0.95 + 0.34 * sipLift;
  teddy.headPivot.rotation.z = damp(teddy.headPivot.rotation.z, targetHeadZ, 7, dt);
  teddy.headPivot.rotation.x = damp(teddy.headPivot.rotation.x, targetHeadX, 7, dt);
  teddy.headPivot.rotation.y = damp(teddy.headPivot.rotation.y, targetHeadY, 7, dt);

  const earLag =
    (isSpeaking ? Math.sin(elapsed * 8.5 - 0.5) * 0.08 : 0) +
    (quiet ? 0 : Math.sin(elapsed * 9.5) * 0.06 * waveWeight) +
    bounceWave * 0.16;
  teddy.leftEar.rotation.z = damp(teddy.leftEar.rotation.z, 0.45 + earLag, 10, dt);
  teddy.rightEar.rotation.z = damp(teddy.rightEar.rotation.z, -0.45 - earLag, 10, dt);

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
  } else if (waveWeight > 0.01) {
    const swingL = quiet ? 0 : Math.sin(elapsed * 9.5) * 0.34;
    const swingR = quiet ? 0 : Math.sin(elapsed * 9.5 + 0.6) * 0.34;
    leftArmZ = (-1.65 + swingL) * waveWeight;
    rightArmZ = (1.65 + swingR) * waveWeight;
    leftArmX = -0.35 * waveWeight;
    rightArmX = -0.35 * waveWeight;
  } else if (sipLift > 0.01) {
    rightArmX = -1.35 * sipLift;
    rightArmY = -0.42 * sipLift;
    rightArmZ = -0.55 * sipLift;
    leftArmZ = -0.06 * sipLift;
    leftArmX = -0.1 * sipLift;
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

  const showCup = sipLift > 0.01;
  teddy.cupGroup.visible = showCup;
  if (showCup) {
    const cupScale = Math.min(sipLift * 3.2, 1);
    teddy.cupGroup.scale.setScalar(cupScale);
    teddy.cupGroup.position.set(
      0.42 + (0.24 - 0.42) * sipLift,
      0.05 + (0.41 - 0.05) * sipLift,
      0.48 + (0.67 - 0.48) * sipLift,
    );
    teddy.cupGroup.rotation.z = sipTilt * 0.36;
    teddy.cupGroup.rotation.x = -sipTilt * 0.14;

    teddy.steamPuffs.forEach((puff, idx) => {
      const phase = (elapsed * 0.9 + idx * 0.5) % 1;
      puff.position.y = 0.08 + phase * 0.16;
      puff.position.x = (idx === 0 ? -0.022 : 0.022) + Math.sin(elapsed * 4 + idx) * 0.01;
      puff.material.opacity = quiet ? 0 : (1 - phase) * 0.52 * sipLift;
    });
  }

  const legWiggle = isSpeaking
    ? Math.sin(elapsed * 7.2) * 0.08
    : Math.sin(elapsed * 9.5) * 0.06 * waveWeight;
  teddy.leftLeg.rotation.x = damp(teddy.leftLeg.rotation.x, quiet ? 0 : legWiggle, 8, dt);
  teddy.rightLeg.rotation.x = damp(teddy.rightLeg.rotation.x, quiet ? 0 : -legWiggle, 8, dt);
}
