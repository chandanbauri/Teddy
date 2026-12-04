import * as THREE from 'three';

export function createPlushBumpTexture() {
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

export function createHeartGeometry(scale = 0.14, depth = 0.025) {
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

export function createShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 79, 147, 0.44)');
  grad.addColorStop(0.55, 'rgba(18, 8, 16, 0.48)');
  grad.addColorStop(1, 'rgba(10, 5, 9, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function createPlushMaterials(plushBump) {
  return {
    pinkPlush: new THREE.MeshStandardMaterial({
      color: 0xff82b4,
      roughness: 0.91,
      metalness: 0.0,
      bumpMap: plushBump,
      bumpScale: 0.015,
    }),
    softPink: new THREE.MeshStandardMaterial({
      color: 0xffd0e3,
      roughness: 0.89,
      metalness: 0.0,
      bumpMap: plushBump,
      bumpScale: 0.01,
    }),
    blackVelvet: new THREE.MeshStandardMaterial({
      color: 0x18111a,
      roughness: 0.75,
      metalness: 0.04,
      bumpMap: plushBump,
      bumpScale: 0.01,
    }),
    hotPink: new THREE.MeshStandardMaterial({
      color: 0xff3d8e,
      roughness: 0.4,
      metalness: 0.07,
    }),
    eyeGloss: new THREE.MeshStandardMaterial({
      color: 0x090609,
      roughness: 0.08,
      metalness: 0.1,
    }),
    catchlightMat: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    blushMat: new THREE.MeshBasicMaterial({
      color: 0xff4590,
      transparent: true,
      opacity: 0.44,
    }),
  };
}

export function createSparkles(count) {
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const radius = 1.25 + (i % 5) * 0.28;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = -1.15 + ((i * 0.37) % 2.7);
    positions[i * 3 + 2] = -0.8 + Math.sin(angle) * 0.8;
    speeds[i] = 0.16 + (i % 4) * 0.06;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffa6cf,
    size: 0.062,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  return { points: new THREE.Points(geo, mat), speeds };
}
