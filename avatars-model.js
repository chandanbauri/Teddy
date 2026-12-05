import * as THREE from 'three';
import { createHeartGeometry } from './plush-shared.js';

function createFabricTexture(baseHex, accentHex, pattern = 'weave') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (pattern === 'brocade') {
    ctx.strokeStyle = accentHex;
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.42;
    for (let y = 16; y < size; y += 32) {
      for (let x = 16; x < size; x += 32) {
        const ox = y % 64 === 16 ? 0 : 16;
        const cx = (x + ox) % size;
        ctx.beginPath();
        ctx.arc(cx, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 5; k += 1) {
          const a = (k / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(
            cx + Math.cos(a) * 6,
            y + Math.sin(a) * 6,
            3.5,
            1.8,
            a,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
        }
      }
    }
  } else if (pattern === 'embroidery') {
    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = 1.2;
    for (let y = 14; y < size; y += 28) {
      for (let x = 14; x < size; x += 28) {
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else {
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.14;
    for (let i = 0; i < size; i += 4) {
      ctx.fillRect(i, 0, 1, size);
      ctx.fillRect(0, i, size, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(3, 3);
  return tex;
}

function createSkinMaterial(colorHex, sheenHex = 0xffd7c2) {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.28,
    sheenRoughness: 0.72,
    sheenColor: sheenHex,
  });
}

function createHairMaterial(colorHex = 0x1c171a) {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.5,
    metalness: 0.0,
    sheen: 0.45,
    sheenRoughness: 0.48,
    sheenColor: 0x624d54,
  });
}

function addHumanEyes(headPivot, { x, y, z, scale = 1, hasLiner = false }) {
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf7f3ef, roughness: 0.22 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.15 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x070506 });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x171215, roughness: 0.8 });

  const eyes = [];
  for (const side of [-1, 1]) {
    const group = new THREE.Group();
    group.position.set(side * x, y, z);
    group.rotation.y = side * 0.22;
    group.scale.setScalar(scale);
    headPivot.add(group);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 14), scleraMat);
    sclera.scale.set(1.2, 0.72, 0.48);
    group.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 14, 12), irisMat);
    iris.scale.set(1, 1, 0.5);
    iris.position.set(0, 0, 0.0085);
    group.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 10), pupilMat);
    pupil.scale.set(1, 1, 0.45);
    pupil.position.set(0, 0, 0.0115);
    group.add(pupil);

    const catchDot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 8), catchMat);
    catchDot.position.set(0.005, 0.005, 0.0145);
    group.add(catchDot);

    const liner = new THREE.Mesh(
      new THREE.TorusGeometry(0.026, hasLiner ? 0.0042 : 0.0028, 6, 14, Math.PI * 0.88),
      browMat,
    );
    liner.position.set(0, 0.001, 0.004);
    liner.rotation.z = Math.PI * 0.06;
    group.add(liner);

    if (hasLiner) {
      const wing = new THREE.Mesh(new THREE.CapsuleGeometry(0.0024, 0.012, 4, 6), browMat);
      wing.position.set(side * 0.03, 0.006, 0.004);
      wing.rotation.z = side * -0.95;
      group.add(wing);
    }

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0045, 0.036, 6, 8), browMat);
    brow.position.set(side * x, y + 0.034 * scale, z + 0.003);
    brow.rotation.z = Math.PI / 2 - side * 0.14;
    brow.rotation.y = side * 0.2;
    headPivot.add(brow);

    eyes.push(group);
  }
  return eyes;
}

function addHumanNose(headPivot, y, z, scale = 1) {
  const mat = headPivot.userData.skinMat;
  const nose = new THREE.Group();
  nose.position.set(0, y, z);
  nose.scale.setScalar(scale);
  headPivot.add(nose);

  const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.038, 8, 10), mat);
  bridge.position.set(0, 0.012, -0.002);
  bridge.rotation.x = -0.24;
  nose.add(bridge);

  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 12), mat);
  tip.scale.set(1.15, 0.88, 1.05);
  tip.position.set(0, -0.008, 0.008);
  nose.add(tip);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 10, 10), mat);
    wing.position.set(side * 0.013, -0.012, 0.0);
    nose.add(wing);
  }
  return nose;
}

function addHumanMouth(headPivot, y, z, lipHex, scale = 1) {
  const lipMat = new THREE.MeshStandardMaterial({ color: lipHex, roughness: 0.42 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x240b10, roughness: 0.8 });

  const mouthPivot = new THREE.Group();
  mouthPivot.position.set(0, y, z);
  mouthPivot.scale.set(scale, scale, scale);
  headPivot.add(mouthPivot);

  const upper = new THREE.Mesh(
    new THREE.TorusGeometry(0.029, 0.0055, 8, 14, Math.PI * 0.72),
    lipMat,
  );
  upper.position.set(0, 0.008, 0.003);
  upper.rotation.z = Math.PI * 1.14;
  mouthPivot.add(upper);

  const lower = new THREE.Mesh(
    new THREE.TorusGeometry(0.025, 0.007, 8, 14, Math.PI * 0.85),
    lipMat,
  );
  lower.position.set(0, 0.003, 0.002);
  lower.rotation.z = Math.PI * 1.07;
  mouthPivot.add(lower);

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.001, 0);
  jaw.scale.set(1, 0.12, 1);
  mouthPivot.add(jaw);

  const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), darkMat);
  cavity.scale.set(1.25, 0.8, 0.4);
  cavity.position.set(0, -0.008, -0.002);
  jaw.add(cavity);

  return jaw;
}

function addHumanEars(headPivot, x, y, z, skinMat) {
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), skinMat);
    ear.scale.set(0.42, 1.05, 0.72);
    ear.position.set(side * x, y, z);
    headPivot.add(ear);
  }
}

function makeHumanHand(skinMat) {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 12), skinMat);
  palm.scale.set(0.88, 1.22, 0.55);
  hand.add(palm);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.022, 6, 8), skinMat);
  thumb.position.set(0.02, 0.004, 0.012);
  thumb.rotation.z = -0.45;
  hand.add(thumb);

  return hand;
}

function makeTaperedHairStrand(points, radiusFn, mat) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 20;
  const rSegs = 10;
  const geo = new THREE.TubeGeometry(curve, segs, 1, rSegs, false);
  const pos = geo.attributes.position;
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    const center = curve.getPointAt(u);
    const r = radiusFn(u);
    for (let j = 0; j <= rSegs; j += 1) {
      const idx = i * (rSegs + 1) + j;
      pos.setXYZ(
        idx,
        center.x + (pos.getX(idx) - center.x) * r,
        center.y + (pos.getY(idx) - center.y) * r,
        center.z + (pos.getZ(idx) - center.z) * r,
      );
    }
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/**
 * Male human avatar matching reference photos: dark slate-navy shirt, beard, glasses, side-parted hair.
 */
export function buildMaleAvatar() {
  const root = new THREE.Group();
  const skinMat = createSkinMaterial(0xa9704a);
  const shirtMat = new THREE.MeshStandardMaterial({
    map: createFabricTexture('#262d3d', '#141822', 'weave'),
    roughness: 0.82,
  });
  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x161820, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x121216, roughness: 0.52 });
  const hairMat = createHairMaterial(0x1c171b);
  const buttonMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.35 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x17181d, roughness: 0.25, metalness: 0.7 });
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xdff0ff,
    transparent: true,
    opacity: 0.14,
  });

  // Legs & shoes
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.74, 18), trouserMat);
    leg.position.set(side * 0.105, -0.41, 0);
    root.add(leg);

    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 12), shoeMat);
    shoe.scale.set(0.86, 0.56, 1.68);
    shoe.position.set(side * 0.105, -0.785, 0.036);
    root.add(shoe);
  }

  // Torso (broad collared button-down shirt)
  const torso = new THREE.Group();
  torso.position.set(0, 0.23, 0);
  root.add(torso);

  const profile = [
    new THREE.Vector2(0.0, -0.29),
    new THREE.Vector2(0.18, -0.29),
    new THREE.Vector2(0.19, -0.05),
    new THREE.Vector2(0.245, 0.18),
    new THREE.Vector2(0.19, 0.24),
    new THREE.Vector2(0.085, 0.26),
    new THREE.Vector2(0.0, 0.26),
  ];
  const bodyGeo = new THREE.LatheGeometry(profile, 28);
  bodyGeo.scale(1.04, 1, 0.72);
  torso.add(new THREE.Mesh(bodyGeo, shirtMat));

  // Collar V-opening & buttons
  const chestV = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 12), skinMat);
  chestV.rotation.x = Math.PI;
  chestV.scale.set(1, 1, 0.35);
  chestV.position.set(0, 0.21, 0.11);
  torso.add(chestV);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 18), shirtMat);
  collar.rotation.x = Math.PI / 2 + 0.22;
  collar.position.set(0, 0.245, 0.02);
  torso.add(collar);

  [0.14, 0.04, -0.06].forEach((by) => {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.008, 10), buttonMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, by, 0.165);
    torso.add(btn);
  });

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.075, 0.15, 18), skinMat);
  neck.position.set(0, 0.52, 0.0);
  root.add(neck);

  // Arms
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.22, 0.44, 0);
    root.add(pivot);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.19, 10, 14), shirtMat);
    sleeve.position.set(side * 0.02, -0.11, 0);
    sleeve.rotation.z = side * 0.1;
    pivot.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.18, 10, 14), skinMat);
    forearm.position.set(side * 0.032, -0.31, 0.01);
    pivot.add(forearm);

    const hand = makeHumanHand(skinMat);
    hand.position.set(side * 0.036, -0.435, 0.018);
    pivot.add(hand);

    return pivot;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.69, 0.01);
  headPivot.userData.skinMat = skinMat;
  root.add(headPivot);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.185, 36, 28), skinMat);
  headMesh.scale.set(0.95, 1.12, 0.98);
  headPivot.add(headMesh);

  addHumanEars(headPivot, 0.174, -0.01, -0.01, skinMat);
  const eyes = addHumanEyes(headPivot, { x: 0.066, y: 0.024, z: 0.162, scale: 1.0 });
  addHumanNose(headPivot, -0.008, 0.182, 1.12);
  const mouthJaw = addHumanMouth(headPivot, -0.072, 0.178, 0x8d5247, 1.05);

  // Full dark beard & mustache matching reference photos
  const beard = new THREE.Mesh(
    new THREE.SphereGeometry(0.188, 28, 18, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
    hairMat,
  );
  beard.scale.set(0.96, 1.09, 0.99);
  beard.position.set(0, -0.012, 0.003);
  headPivot.add(beard);

  const mustache = new THREE.Mesh(
    new THREE.TorusGeometry(0.035, 0.011, 8, 14, Math.PI * 0.85),
    hairMat,
  );
  mustache.position.set(0, -0.056, 0.18);
  mustache.rotation.z = Math.PI * 0.075;
  headPivot.add(mustache);

  // Thick side-parted black hair kept above the forehead hairline
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.192, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.48),
    hairMat,
  );
  hairCrown.scale.set(0.97, 1.11, 1.0);
  hairCrown.rotation.x = -0.66;
  headPivot.add(hairCrown);

  const hairFront = new THREE.Mesh(new THREE.SphereGeometry(0.1, 22, 16), hairMat);
  hairFront.scale.set(1.42, 0.45, 0.92);
  hairFront.position.set(-0.015, 0.168, 0.056);
  hairFront.rotation.set(-0.34, 0, -0.15);
  headPivot.add(hairFront);

  for (const side of [-1, 1]) {
    const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.055, 6, 8), hairMat);
    sideburn.position.set(side * 0.164, 0.018, 0.032);
    headPivot.add(sideburn);
  }

  // Thin rectangular black double-bridge glasses
  const glasses = new THREE.Group();
  glasses.position.set(0, 0.024, 0.19);
  headPivot.add(glasses);

  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0034, 8, 20), frameMat);
    rim.scale.set(1.18, 0.88, 1);
    rim.position.set(side * 0.064, 0, 0);
    glasses.add(rim);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 18), glassMat);
    lens.scale.set(1.16, 0.86, 1);
    lens.position.set(side * 0.064, 0, -0.001);
    glasses.add(lens);

    const temple = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.17, 6), frameMat);
    temple.rotation.order = 'YXZ';
    temple.rotation.x = Math.PI / 2;
    temple.rotation.y = side * 0.28;
    temple.position.set(side * 0.136, 0.004, -0.082);
    glasses.add(temple);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.075, 6), frameMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 0.032, 0);
  glasses.add(topBar);

  const noseBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.032, 6), frameMat);
  noseBridge.rotation.z = Math.PI / 2;
  noseBridge.position.set(0, 0.012, 0);
  glasses.add(noseBridge);

  return {
    id: 'him',
    root,
    torso,
    headPivot,
    leftArm,
    rightArm,
    eyes,
    mouthJaw,
    mouthCurrent: 0.14,
  };
}

/**
 * Female human avatar matching reference photos: crimson-gold kurta, cream palazzo,
 * long wavy black hair, black bindi, silver nose pin, coral lipstick, gold jhumkas.
 */
export function buildFemaleAvatar() {
  const root = new THREE.Group();
  const skinMat = createSkinMaterial(0xc98f66, 0xffe4cf);
  const kurtaMat = new THREE.MeshStandardMaterial({
    map: createFabricTexture('#a51927', '#e0b85f', 'brocade'),
    roughness: 0.72,
  });
  const palazzoMat = new THREE.MeshStandardMaterial({
    map: createFabricTexture('#eadfc2', '#cbb37a', 'embroidery'),
    roughness: 0.84,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe3bd60,
    roughness: 0.25,
    metalness: 0.78,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xf0f4f8,
    roughness: 0.14,
    metalness: 0.92,
  });
  const hairMat = createHairMaterial(0x1a1518);
  const bindiMat = new THREE.MeshBasicMaterial({ color: 0x120d10 });
  const sandalMat = new THREE.MeshStandardMaterial({ color: 0x8f1a2b, roughness: 0.5 });

  // Flowing cream palazzo trousers & sandals
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.135, 0.7, 20), palazzoMat);
    leg.position.set(side * 0.095, -0.43, 0);
    root.add(leg);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), skinMat);
    foot.scale.set(0.8, 0.5, 1.55);
    foot.position.set(side * 0.095, -0.79, 0.032);
    root.add(foot);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.008, 6, 12), sandalMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(side * 0.095, -0.78, 0.04);
    root.add(strap);
  }

  // Crimson & gold brocade A-line kurta
  const torso = new THREE.Group();
  torso.position.set(0, 0.16, 0);
  root.add(torso);

  const kurtaProfile = [
    new THREE.Vector2(0.0, -0.46),
    new THREE.Vector2(0.24, -0.46),
    new THREE.Vector2(0.21, -0.22),
    new THREE.Vector2(0.145, -0.02),
    new THREE.Vector2(0.185, 0.18),
    new THREE.Vector2(0.14, 0.24),
    new THREE.Vector2(0.068, 0.26),
    new THREE.Vector2(0.0, 0.26),
  ];
  const kurtaGeo = new THREE.LatheGeometry(kurtaProfile, 30);
  kurtaGeo.scale(1.02, 1, 0.76);
  torso.add(new THREE.Mesh(kurtaGeo, kurtaMat));

  const goldCollar = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 8, 20), goldMat);
  goldCollar.rotation.x = Math.PI / 2 + 0.18;
  goldCollar.position.set(0, 0.25, 0.015);
  torso.add(goldCollar);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.14, 18), skinMat);
  neck.position.set(0, 0.47, 0);
  root.add(neck);

  // Arms (3/4 crimson sleeves with gold cuffs + graceful hands)
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.18, 0.36, 0);
    root.add(pivot);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.18, 10, 14), kurtaMat);
    sleeve.position.set(side * 0.022, -0.1, 0);
    sleeve.rotation.z = side * 0.12;
    pivot.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.009, 6, 16), goldMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.032, -0.19, 0);
    pivot.add(cuff);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.15, 10, 14), skinMat);
    forearm.position.set(side * 0.036, -0.275, 0.008);
    pivot.add(forearm);

    const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.005, 6, 14), goldMat);
    bangle.rotation.x = Math.PI / 2;
    bangle.position.set(side * 0.038, -0.34, 0.01);
    pivot.add(bangle);

    const hand = makeHumanHand(skinMat);
    hand.scale.setScalar(0.88);
    hand.position.set(side * 0.038, -0.385, 0.016);
    pivot.add(hand);

    return pivot;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.6, 0.01);
  headPivot.userData.skinMat = skinMat;
  root.add(headPivot);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.168, 36, 28), skinMat);
  headMesh.scale.set(0.91, 1.09, 0.96);
  headPivot.add(headMesh);

  addHumanEars(headPivot, 0.152, -0.012, -0.01, skinMat);
  const eyes = addHumanEyes(headPivot, { x: 0.058, y: 0.022, z: 0.146, scale: 0.96, hasLiner: true });
  const nose = addHumanNose(headPivot, -0.008, 0.162, 0.94);

  // Tiny silver nose pin on left nostril
  const nosePin = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), silverMat);
  nosePin.position.set(-0.017, -0.012, 0.003);
  nose.add(nosePin);

  // Small black bindi centered between eyebrows
  const bindi = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 10, 10), bindiMat);
  bindi.scale.set(1, 1, 0.35);
  bindi.position.set(0, 0.054, 0.1565);
  headPivot.add(bindi);

  // Coral-red lipstick smile
  const mouthJaw = addHumanMouth(headPivot, -0.064, 0.152, 0xd94238, 0.96);

  // Gold jhumka bell-drop earrings
  for (const side of [-1, 1]) {
    const jhumka = new THREE.Group();
    jhumka.position.set(side * 0.154, -0.042, -0.006);
    headPivot.add(jhumka);

    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 10), goldMat);
    jhumka.add(stud);

    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.028, 12), goldMat);
    bell.position.set(0, -0.024, 0);
    jhumka.add(bell);

    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), goldMat);
    drop.position.set(0, -0.042, 0);
    jhumka.add(drop);
  }

  // Long voluminous wavy jet-black hair kept above the forehead hairline
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.175, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.48),
    hairMat,
  );
  hairCrown.scale.set(0.94, 1.09, 0.98);
  hairCrown.rotation.x = -0.7;
  headPivot.add(hairCrown);

  const hairPart = new THREE.Mesh(new THREE.SphereGeometry(0.096, 20, 14), hairMat);
  hairPart.scale.set(1.35, 0.42, 0.88);
  hairPart.position.set(0.025, 0.152, 0.048);
  hairPart.rotation.set(-0.36, 0, 0.22);
  headPivot.add(hairPart);

  const hairPartSide = new THREE.Mesh(new THREE.SphereGeometry(0.074, 16, 12), hairMat);
  hairPartSide.scale.set(1.15, 0.4, 0.82);
  hairPartSide.position.set(-0.078, 0.132, 0.038);
  hairPartSide.rotation.set(-0.32, 0, -0.36);
  headPivot.add(hairPartSide);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 18), hairMat);
  hairBack.scale.set(1.06, 1.55, 0.68);
  hairBack.position.set(0, -0.17, -0.095);
  headPivot.add(hairBack);

  for (const side of [-1, 1]) {
    headPivot.add(
      makeTaperedHairStrand(
        [
          new THREE.Vector3(side * 0.125, 0.085, -0.01),
          new THREE.Vector3(side * 0.175, -0.06, 0.04),
          new THREE.Vector3(side * 0.16, -0.24, 0.07),
          new THREE.Vector3(side * 0.19, -0.4, 0.03),
        ],
        (u) => (0.045 + 0.03 * Math.sin(u * Math.PI)) * (1 - u * 0.55),
        hairMat,
      ),
    );
  }

  return {
    id: 'her',
    root,
    torso,
    headPivot,
    leftArm,
    rightArm,
    eyes,
    mouthJaw,
    mouthCurrent: 0.14,
  };
}

/**
 * Glossy floating Pink Heart Balloon for the couple-in-love reveal scene.
 */
export function buildPinkHeartBalloon() {
  const group = new THREE.Group();
  group.visible = false;

  const balloonMat = new THREE.MeshPhysicalMaterial({
    color: 0xff4f9a,
    emissive: 0x3b0720,
    roughness: 0.16,
    metalness: 0.08,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const stringMat = new THREE.MeshStandardMaterial({
    color: 0xffcde3,
    roughness: 0.5,
  });

  const heart = new THREE.Mesh(createHeartGeometry(0.42, 0.14), balloonMat);
  heart.position.set(0, 0, 0);
  group.add(heart);

  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.055, 12), balloonMat);
  knot.position.set(0, -0.32, 0);
  group.add(knot);

  const stringCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.34, 0),
    new THREE.Vector3(0.03, -0.52, 0.02),
    new THREE.Vector3(-0.02, -0.7, -0.01),
    new THREE.Vector3(0.01, -0.88, 0.01),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(stringCurve, 18, 0.006, 6, false), stringMat));

  return group;
}

/**
 * Animates a human avatar in either solo interactive mode or the couple-in-love pose.
 */
export function animateHumanAvatar(avatar, ctx) {
  const { dt, elapsed, quiet, state, action, eyeScaleY, speakMouth, bounceWave, lookX, lookY, inLove } = ctx;
  const damp = THREE.MathUtils.damp;
  const isMale = avatar.id === 'him';

  avatar.eyes.forEach((eye) => {
    eye.scale.y = eyeScaleY;
  });

  const stretchY = 1 + bounceWave * 0.04;
  const stretchXZ = 1 / Math.sqrt(stretchY);
  avatar.root.scale.set(stretchXZ, stretchY, stretchXZ);

  const mouthTarget = state === 'speaking' ? speakMouth : inLove ? 0.24 : 0.14;
  avatar.mouthCurrent = damp(avatar.mouthCurrent, mouthTarget, 20, dt);
  avatar.mouthJaw.scale.y = avatar.mouthCurrent;

  const isSpeaking = state === 'speaking';
  const isListening = state === 'listening' || state === 'generating';
  const breathe = quiet ? 0 : Math.sin(elapsed * 2.1 + (isMale ? 0 : 0.6)) * 0.012;
  avatar.torso.scale.set(1 + breathe, 1 - breathe * 0.4, 1 + breathe);

  if (inLove) {
    // Standing turned gently together, holding hands, gazing into each other's eyes
    const facing = isMale ? 0.52 : -0.52;
    avatar.root.rotation.y = damp(avatar.root.rotation.y, facing, 6, dt);

    const headGazeYaw = isMale ? 0.68 : -0.68;
    const headGazePitch = isMale ? 0.12 : -0.13;
    const sway = quiet ? 0 : Math.sin(elapsed * 1.5) * 0.03;
    avatar.headPivot.rotation.y = damp(avatar.headPivot.rotation.y, headGazeYaw, 6, dt);
    avatar.headPivot.rotation.x = damp(avatar.headPivot.rotation.x, headGazePitch, 6, dt);
    avatar.headPivot.rotation.z = damp(avatar.headPivot.rotation.z, sway, 6, dt);

    // Inner arms reach gently toward center to clasp hands at world (0, ~0.04, ~0.05)
    const handSway = quiet ? 0 : Math.sin(elapsed * 1.8) * 0.025;
    if (isMale) {
      avatar.rightArm.rotation.x = damp(avatar.rightArm.rotation.x, -0.56 + handSway, 7, dt);
      avatar.rightArm.rotation.z = damp(avatar.rightArm.rotation.z, 0.08, 7, dt);
      avatar.leftArm.rotation.x = damp(avatar.leftArm.rotation.x, 0.04, 7, dt);
      avatar.leftArm.rotation.z = damp(avatar.leftArm.rotation.z, -0.1, 7, dt);
    } else {
      avatar.leftArm.rotation.x = damp(avatar.leftArm.rotation.x, -0.6 + handSway, 7, dt);
      avatar.leftArm.rotation.z = damp(avatar.leftArm.rotation.z, -0.17, 7, dt);
      avatar.rightArm.rotation.x = damp(avatar.rightArm.rotation.x, 0.04, 7, dt);
      avatar.rightArm.rotation.z = damp(avatar.rightArm.rotation.z, 0.1, 7, dt);
    }
    return;
  }

  // Solo human interactive mode: warm eye contact, gentle wave/gesture
  avatar.root.rotation.y = damp(avatar.root.rotation.y, lookX * 0.4, 6, dt);
  avatar.headPivot.rotation.y = damp(avatar.headPivot.rotation.y, lookX * 0.75, 7, dt);
  avatar.headPivot.rotation.x = damp(
    avatar.headPivot.rotation.x,
    lookY * 0.6 + (isListening ? -0.04 : isSpeaking ? Math.sin(elapsed * 7) * 0.04 : 0),
    7,
    dt,
  );
  avatar.headPivot.rotation.z = damp(
    avatar.headPivot.rotation.z,
    quiet ? 0 : isListening ? 0.08 : Math.sin(elapsed * 1.3) * 0.02,
    7,
    dt,
  );

  const wave = action.isGreeting && !quiet;
  const rightWaveZ = wave ? 1.8 + Math.sin(elapsed * 8) * 0.25 : isSpeaking && !quiet ? 0.22 : 0.1;
  const rightWaveX = wave ? -0.25 : isSpeaking && !quiet ? -0.35 + Math.sin(elapsed * 6.5) * 0.12 : 0;
  avatar.rightArm.rotation.z = damp(avatar.rightArm.rotation.z, rightWaveZ, 8, dt);
  avatar.rightArm.rotation.x = damp(avatar.rightArm.rotation.x, rightWaveX, 8, dt);
  avatar.leftArm.rotation.z = damp(avatar.leftArm.rotation.z, -0.1, 8, dt);
  avatar.leftArm.rotation.x = damp(
    avatar.leftArm.rotation.x,
    isSpeaking && !quiet ? -0.22 + Math.cos(elapsed * 6.5) * 0.1 : 0,
    8,
    dt,
  );
}
