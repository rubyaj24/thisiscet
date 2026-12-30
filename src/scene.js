import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export let scene, camera, renderer;
export let isReady = false;

let stars, starMaterial;
let shootingStars = [];
let cloudsGroup;
let cetGroup;
let campusLights;
let cetMeshes = [];
let cetRevealValue = 0;
let starBaseOpacity = 1;
let cloudDescendOffset = 0;

export function init(canvas) {
  renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  scene = new THREE.Scene();
  scene.background = createNightSkyTexture();

  camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 800);
  camera.position.set(0, 1, 14);
  scene.add(camera);

  const ambient = new THREE.AmbientLight(0x222244, 0.6);
  scene.add(ambient);

  const fillLight = new THREE.DirectionalLight(0x4466aa, 0.3);
  fillLight.position.set(-5, 0, 10);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x88aaff, 0.8);
  rimLight.position.set(-4, 6, -8);
  scene.add(rimLight);

  const warmFill = new THREE.DirectionalLight(0xff8844, 0.4);
  warmFill.position.set(6, 2, -6);
  scene.add(warmFill);

  createMoon();
  createStars();
  createShootingStars();
  createClouds();
  loadCETModel();

  isReady = true;
}

export function resize(w, h) {
  if (!renderer) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  layoutCET();
  renderer.setSize(w, h);
}

export function tick(dt) {
  if (!isReady) return;

  updateShootingStars(dt);
  animateStars(dt);
  animateClouds(dt);
  animateCET(dt);
  animateFog(dt);
}

/* ── Night Sky Background ── */

function createNightSkyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#05070D');
  grad.addColorStop(0.55, '#080C18');
  grad.addColorStop(1, '#0B1020');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 1024);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipMapLinearFilter;
  return texture;
}
/* ── Moon ── */

let moonMesh, moonGlow, moonPhase;

function getMoonPhase() {
  const now = new Date();
  function jd(y, m, d) {
    const a = Math.floor((14 - m) / 12);
    const yy = y + 4800 - a;
    const mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  const jdNow = jd(now.getFullYear(), now.getMonth() + 1, now.getDate()) + (now.getHours() - 12) / 24 + now.getMinutes() / 1440 + now.getSeconds() / 86400;
  return ((jdNow - 2451549.5) / 29.53058867) % 1;
}

function createMoon() {
  const moonLight = new THREE.DirectionalLight(0x8888cc, 1.2);
  moonLight.position.set(0, 15, -15);
  scene.add(moonLight);

  const geo = new THREE.SphereGeometry(0.8, 48, 48);
  moonPhase = getMoonPhase();

  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.8,
    metalness: 0.0,
    color: 0xffffff,
    emissive: 0xffcc88,
    emissiveIntensity: 3,
  });

  moonMesh = new THREE.Mesh(geo, mat);
  moonMesh.position.set(0, 15, -15);
  scene.add(moonMesh);

  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const gctx = glowCanvas.getContext('2d');
  const gGrad = gctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gGrad.addColorStop(0, 'rgba(200,200,255,0.5)');
  gGrad.addColorStop(0.2, 'rgba(160,160,230,0.25)');
  gGrad.addColorStop(0.5, 'rgba(120,120,210,0.08)');
  gGrad.addColorStop(1, 'rgba(80,80,180,0)');
  gctx.fillStyle = gGrad;
  gctx.fillRect(0, 0, 256, 256);
  const glowTexture = new THREE.CanvasTexture(glowCanvas);

  const glowMat = new THREE.SpriteMaterial({
    map: glowTexture,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 1,
  });
  moonGlow = new THREE.Sprite(glowMat);
  moonGlow.position.set(0, 15, -15);
  moonGlow.scale.set(6, 6, 1);
  scene.add(moonGlow);
}

/* ── Stars ── */

function createStars() {
  const count = 8000;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.9 + 0.1);
    const r = 200 + Math.random() * 250;

    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    positions[i * 3 + 1] = Math.cos(phi) * r;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 40;

    const brightness = 0.5 + Math.random() * 0.5;
    const tint = Math.random();
    if (tint < 0.08) {
      colors[i * 3] = brightness;
      colors[i * 3 + 1] = brightness * 0.8;
      colors[i * 3 + 2] = brightness * 0.5;
    } else if (tint < 0.16) {
      colors[i * 3] = brightness * 0.7;
      colors[i * 3 + 1] = brightness * 0.8;
      colors[i * 3 + 2] = brightness;
    } else {
      colors[i * 3] = brightness;
      colors[i * 3 + 1] = brightness;
      colors[i * 3 + 2] = brightness;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const texture = createStarTexture();

  starMaterial = new THREE.PointsMaterial({
    size: 0.6,
    map: texture,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: true,
    sizeAttenuation: true,
  });

  stars = new THREE.Points(geometry, starMaterial);
  scene.add(stars);
}

function createStarTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.3, 'rgba(255,255,255,0.6)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}

let starPulsePhase = 0;

function animateStars(dt) {
  starPulsePhase += dt * 0.8;
  const pulse = 0.92 + Math.sin(starPulsePhase) * 0.08;
  starMaterial.opacity = starBaseOpacity * pulse;
}

/* ── Shooting Stars ── */

function createShootingStars() {
  const count = 4;
  for (let i = 0; i < count; i++) {
    const segments = 25;
    const positions = new Float32Array(segments * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.4,
      map: createStarTexture(),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    const mesh = new THREE.Points(geometry, material);

    shootingStars.push({
      mesh,
      geometry,
      material,
      positions: new Float32Array(segments * 3),
      segments,
      active: false,
      life: 0,
      duration: 0.6 + Math.random() * 0.4,
      speed: 25 + Math.random() * 20,
      direction: new THREE.Vector3(),
      spawnTimer: Math.random() * 5,
      delay: 2 + Math.random() * 4,
    });

    scene.add(mesh);
  }
}

function spawnShootingStar(s) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.random() * 0.4;
  const r = 60 + Math.random() * 40;

  const startX = Math.sin(theta) * Math.cos(phi) * r;
  const startY = Math.sin(phi) * r * 0.8 + 5;
  const startZ = -Math.cos(theta) * Math.cos(phi) * r - 15;

  s.direction.set(
    (Math.random() - 0.5) * 0.4,
    -(0.3 + Math.random() * 0.5),
    (Math.random() - 0.5) * 0.3,
  ).normalize();

  const length = 3 + Math.random() * 5;

  for (let i = 0; i < s.segments; i++) {
    const t = i / (s.segments - 1);
    s.positions[i * 3] = startX + s.direction.x * (-t * length);
    s.positions[i * 3 + 1] = startY + s.direction.y * (-t * length);
    s.positions[i * 3 + 2] = startZ + s.direction.z * (-t * length);
  }

  s.geometry.attributes.position.array.set(s.positions);
  s.geometry.attributes.position.needsUpdate = true;
  s.active = true;
  s.life = 0;
  s.material.opacity = 0;
  s.speed = 25 + Math.random() * 20;
  s.duration = 0.6 + Math.random() * 0.4;
}

function updateShootingStars(dt) {
  for (const s of shootingStars) {
    if (!s.active) {
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        spawnShootingStar(s);
        s.spawnTimer = s.delay + Math.random() * 3;
      }
      continue;
    }

    s.life += dt;
    const progress = s.life / s.duration;

    if (progress >= 1) {
      s.active = false;
      s.material.opacity = 0;
      continue;
    }

    const opacity = progress < 0.1 ? progress / 0.1 : 1 - Math.pow((progress - 0.1) / 0.9, 1.5);
    s.material.opacity = opacity * 0.9;

    const moveAmount = dt * s.speed;
    const dx = s.direction.x * moveAmount;
    const dy = s.direction.y * moveAmount;
    const dz = s.direction.z * moveAmount;

    const pos = s.geometry.attributes.position.array;
    for (let i = 0; i < s.segments; i++) {
      pos[i * 3] += dx;
      pos[i * 3 + 1] += dy;
      pos[i * 3 + 2] += dz;
    }
    s.geometry.attributes.position.needsUpdate = true;
  }
}

/* ── Clouds ── */

function createCloudTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  // a puff is several overlapping soft discs, lit from above (brighter top, cooler bottom)
  const discs = [
    [128, 128, 92], [82, 138, 64], [176, 140, 66], [112, 92, 58], [150, 96, 54], [128, 168, 56],
  ];
  for (const [x, y, r] of discs) {
    const g = ctx.createRadialGradient(x, y - r * 0.2, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.55, 'rgba(235,240,250,0.55)');
    g.addColorStop(1, 'rgba(210,220,240,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Three banks, attached to the camera so they sweep the screen.
// d = distance from the camera. rise = progress window in which the bank climbs from below.
const CLOUD_LAYERS = [
  { name: 'back',  d: 20, rise: [0.06, 0.44], tint: 0x6f7c99, opacity: 0.9,  puff: 0.34, density: 1.0 },
  { name: 'mid',   d: 10, rise: [0.14, 0.46], tint: 0xa3aec4, opacity: 0.92, puff: 0.30, density: 0.9 },
  { name: 'front', d: 7,  rise: [0.22, 0.40], tint: 0xdde3ee, opacity: 0.95, puff: 0.26, density: 0.8 },
];
let cloudLayers = [];

function createClouds() {
  cloudsGroup = new THREE.Group();
  const texture = createCloudTexture();
  const small = window.innerWidth < 768;
  const fov = camera.fov * Math.PI / 180;

  for (const L of CLOUD_LAYERS) {
    const visH = 2 * L.d * Math.tan(fov / 2);
    const visW = visH * Math.max(camera.aspect, 1.6);
    const bankH = visH * 1.35;
    const puff = visH * L.puff;
    const count = Math.round((small ? 70 : 150) * L.density);

    const mat = new THREE.SpriteMaterial({
      map: texture,
      color: L.tint,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      // the camera is flying through these: draw over the scene so the ground and the
      // building never cut a hard edge into the bank
      depthTest: false,
      fog: false,
    });

    const group = new THREE.Group();
    // sprites share one material so the whole bank fades together
    for (let i = 0; i < count; i++) {
      const sprite = new THREE.Sprite(mat);
      const x = (Math.random() - 0.5) * visW * 1.25;
      // ragged top edge: more puffs near the top line, a dense body below
      const y = -Math.pow(Math.random(), 0.85) * bankH;
      const s = puff * (0.7 + Math.random() * 0.9);
      sprite.position.set(x, y, (Math.random() - 0.5) * 0.4);
      sprite.scale.set(s * 1.5, s, 1);
      sprite.material.rotation = 0;
      // after the building (0) and ground fog (2); far banks first, near banks on top
      sprite.renderOrder = 10 + cloudLayers.length;
      group.add(sprite);
    }

    group.position.set(0, -visH / 2, -L.d);
    group.userData = { visH, visW, bankH, mat, L, driftPhase: Math.random() * 6 };
    camera.add(group);
    cloudLayers.push(group);
  }
  cloudsGroup.visible = true;
  scene.add(cloudsGroup);
}

function animateClouds() {}
function createCampusLights() {
  const lightGroup = new THREE.Group();
  const warmColor = 0xffaa55;
  const coolColor = 0x4488ff;

  const configs = [
    { angle: 0, radius: 9, height: 0.3, color: warmColor, intensity: 2 },
    { angle: Math.PI * 0.25, radius: 10, height: 0.2, color: coolColor, intensity: 1.5 },
    { angle: Math.PI * 0.5, radius: 8.4, height: 0.4, color: warmColor, intensity: 2.5 },
    { angle: Math.PI * 0.75, radius: 9.6, height: 0.15, color: coolColor, intensity: 1.2 },
    { angle: Math.PI, radius: 9.2, height: 0.3, color: warmColor, intensity: 2 },
    { angle: Math.PI * 1.25, radius: 10.4, height: 0.25, color: warmColor, intensity: 1.8 },
    { angle: Math.PI * 1.5, radius: 8, height: 0.35, color: coolColor, intensity: 1.5 },
    { angle: Math.PI * 1.75, radius: 8.8, height: 0.2, color: warmColor, intensity: 2.2 },
  ];

  for (const cfg of configs) {
    const light = new THREE.PointLight(cfg.color, 0, 16);
    light.position.set(
      Math.cos(cfg.angle) * cfg.radius,
      cfg.height,
      Math.sin(cfg.angle) * cfg.radius,
    );
    lightGroup.add(light);

    const helper = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 8),
      new THREE.MeshBasicMaterial({ color: cfg.color }),
    );
    helper.position.copy(light.position);
    lightGroup.add(helper);
  }

  return lightGroup;
}

/* Clay-render CET facade, ground and bare trees (La Casa de Papel style title frame) */

const CET_CLAY = 0xd4d4d8;
const CET_DARK = new THREE.Color(0x0b0f1c);
let cetBox = { w: 32.4, h: 7.66, d: 9.4 };
let cetLayout = null;
let lastProgress = 0;
let cetGround, cetKey, cetHemi, cetRim, cetFill;
// Ground fog: soft horizontal haze sheets at the building's base (see createGroundFog)
let fogGroup = null;
let fogSheets = [];
// Clay render palette: warm matte off-white body, a darker clay for the sign lettering
const CLAY = new THREE.Color(0xd8d1c5);
const CLAY_DARK = new THREE.Color(0x4a453f);
const CLAY_GROUND = new THREE.Color(0xa7a197);
const cetMaterials = [];

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

function makeBareTree(height, rnd, mat) {
  const tree = new THREE.Group();
  const limb = (len, r0, r1) => {
    const g = new THREE.CylinderGeometry(r1, r0, len, 5);
    g.translate(0, len / 2, 0);
    const m = new THREE.Mesh(g, mat);
    return m;
  };
  const trunk = limb(height, height * 0.028, height * 0.012);
  tree.add(trunk);
  const branches = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < branches; i++) {
    const at = 0.35 + (i / branches) * 0.6;
    const len = height * (0.42 - at * 0.2) * (0.8 + rnd() * 0.4);
    const b = limb(len, height * 0.012, height * 0.004);
    const pivot = new THREE.Group();
    pivot.position.y = height * at;
    pivot.rotation.y = rnd() * Math.PI * 2;
    b.rotation.z = 0.5 + rnd() * 0.5;
    pivot.add(b);
    // one twig from each branch end
    const twig = limb(len * 0.5, height * 0.005, height * 0.002);
    twig.position.set(0, len, 0);
    twig.rotation.z = -0.5 - rnd() * 0.5;
    b.add(twig);
    tree.add(pivot);
  }
  return tree;
}

function createCETTrees(box) {
  const rnd = seeded(66);
  const mat = new THREE.MeshStandardMaterial({ color: CLAY, roughness: 0.95, metalness: 0 });
  mat.userData.baseColor = CLAY.clone().multiplyScalar(0.92);
  cetMaterials.push(mat);
  const group = new THREE.Group();
  const n = 13;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * box.w * 1.02 + (rnd() - 0.5) * 1.6;
    const z = box.d / 2 + 1.0 + rnd() * 3.4;
    const h = box.h * (0.3 + rnd() * 0.28);
    const tree = makeBareTree(h, rnd, mat);
    tree.position.set(x, 0, z);
    tree.rotation.y = rnd() * Math.PI;
    tree.traverse((c) => { if (c.isMesh) c.castShadow = true; });
    group.add(tree);
  }
  return group;
}

// Haze texture: horizontally tileable wisps, dense at the bottom edge and fading to nothing at the top.
function createFogTexture() {
  const w = 1024, h = 256;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rnd = seeded(1939);
  const blob = (x, y, rx, ry, a) => {
    g.save();
    g.translate(x, y);
    g.scale(rx / ry, 1);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, ry);
    gr.addColorStop(0, `rgba(255,255,255,${a})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, ry, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  for (let i = 0; i < 70; i++) {
    const y = h * (0.4 + rnd() * 0.55);
    const ry = h * (0.08 + rnd() * 0.18);
    const rx = ry * (3 + rnd() * 5);
    const x = rnd() * w;
    const a = 0.14 + rnd() * 0.24;
    // draw wrapped copies so the texture tiles seamlessly in x
    for (const dx of [-w, 0, w]) blob(x + dx, y, rx, ry, a);
  }
  // vertical mask: nothing at the very bottom (no seam where the sheet meets the ground),
  // densest just above it, thinning out to nothing at the top
  g.globalCompositeOperation = 'destination-in';
  const m = g.createLinearGradient(0, 0, 0, h);
  m.addColorStop(0, 'rgba(0,0,0,0)');
  m.addColorStop(0.4, 'rgba(0,0,0,0.3)');
  m.addColorStop(0.72, 'rgba(0,0,0,1)');
  m.addColorStop(0.88, 'rgba(0,0,0,0.85)');
  m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m;
  g.fillRect(0, 0, w, h);
  return c;
}

// Three sheets give depth: behind the building, among the trees, and a faint one in the foreground.
// Each drifts the same way (left to right) at its own speed.
const FOG_SHEETS = [
  { name: 'back',  opacity: 0.35, speed: 0.004, repeat: 1.6 },
  { name: 'mid',   opacity: 0.42, speed: 0.007, repeat: 2.2 },
  { name: 'front', opacity: 0.2,  speed: 0.011, repeat: 1.3 },
];
function createGroundFog() {
  fogGroup = new THREE.Group();
  const canvas = createFogTexture();
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0); // origin at the bottom edge
  for (const F of FOG_SHEETS) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.x = F.repeat;
    tex.offset.x = Math.random();
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xcfd6e2,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      // not clipped by the ground: avoids a hard seam where a vertical sheet meets the floor
      depthTest: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    mesh.userData = { ...F };
    fogGroup.add(mesh);
    fogSheets.push(mesh);
  }
  fogGroup.visible = false;
  scene.add(fogGroup);
}

function animateFog(dt) {
  if (!fogGroup || !fogGroup.visible) return;
  // texture offset decreasing = wisps travel left to right
  for (const f of fogSheets) f.material.map.offset.x -= f.userData.speed * dt;
}

function layoutFog(W, D, H) {
  if (!fogSheets.length) return;
  const camZ = 14;
  const front = D / 2;
  // bases sit a little below the ground so the faded bottom edge is hidden by it
  const spots = {
    back:  { z: -D * 0.6,                      y: -H * 0.08, h: H * 0.55 },
    mid:   { z: front + (camZ - front) * 0.12, y: -H * 0.06, h: H * 0.38 },
    front: { z: front + (camZ - front) * 0.45, y: -H * 0.16, h: H * 0.36 },
  };
  for (const f of fogSheets) {
    const s = spots[f.userData.name];
    f.position.set(0, s.y, s.z);
    f.scale.set(W * 3.2, s.h, 1);
  }
}

function createCETGround() {
  // Alpha fades to 0 at the rim so the plane melts into the horizon instead of showing an edge
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, '#ffffff');
  grad.addColorStop(0.8, '#5a5a5a');
  grad.addColorStop(1, '#000000');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  const alpha = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshStandardMaterial({
    color: CLAY_GROUND,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0,
    alphaMap: alpha,
    depthWrite: true,
  });
  mat.userData.baseColor = CLAY_GROUND.clone();
  // unit radius, scaled to the building in layoutCET()
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 96), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.01;
  mesh.receiveShadow = true;
  return mesh;
}

/* ── Architectural wireframe (Act 01, Scene 03) ──
   Edge lines are generated from the model's own geometry. Two sets: structural edges (sharp
   creases only) draw first, then the finer detail (window grids, sunshades, pillar facets).
   Each line draws progressively from the ground up and out from the centre, with a warm hot
   front at the drawing edge. Positions are normalised against the building's world box. */
const EDGE_VERT = /* glsl */ `
  uniform vec3 uMin;
  uniform vec3 uSize;
  uniform float uSpan;
  varying float vReveal;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec3 n = clamp((wp.xyz - uMin) / uSize, 0.0, 1.0);
    // a little per-vertex jitter so the front is not a ruler-straight line
    float h = fract(sin(dot(floor(wp.xyz * 6.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    vReveal = (n.y * 0.5 + abs(n.x - 0.5) * 0.7 + (1.0 - n.z) * 0.1 + h * 0.06) / uSpan;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const EDGE_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform float uOpacity;
  uniform vec3 uColor;
  uniform vec3 uHot;
  varying float vReveal;
  void main() {
    float d = uProgress - vReveal;
    if (d < 0.0 || uOpacity <= 0.0) discard;
    float head = 1.0 - smoothstep(0.0, 0.05, d);
    gl_FragColor = vec4(mix(uColor, uHot, head), uOpacity * (0.6 + 0.4 * head));
  }`;
const EDGE_SPAN = 0.5 + 0.35 + 0.1 + 0.06; // largest vReveal before normalising
const edgeMats = [];
const edgeLines = [];
function makeEdgeMaterial(color, opacity) {
  const m = new THREE.ShaderMaterial({
    vertexShader: EDGE_VERT,
    fragmentShader: EDGE_FRAG,
    uniforms: {
      uMin: { value: new THREE.Vector3() },
      uSize: { value: new THREE.Vector3(1, 1, 1) },
      uSpan: { value: EDGE_SPAN },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uHot: { value: new THREE.Color(0xffd27a) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  m.userData.peak = opacity;
  edgeMats.push(m);
  return m;
}
function buildCETEdges(model, detail) {
  const structural = makeEdgeMaterial(0xf4ead2, 0.95);
  const fine = detail ? makeEdgeMaterial(0xc9d6e8, 0.55) : null;
  model.traverse((child) => {
    if (!child.isMesh) return;
    const add = (angle, mat) => {
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(child.geometry, angle), mat);
      lines.frustumCulled = false;
      lines.renderOrder = 1;
      child.add(lines);
      edgeLines.push(lines);
    };
    add(28, structural);
    if (fine) add(1, fine);
  });
}
// Normalising box for the reveal, in world space (call after layout changes the scale)
function fitEdges(facade) {
  if (!edgeMats.length) return;
  facade.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(facade);
  const size = box.getSize(new THREE.Vector3());
  for (const m of edgeMats) {
    m.uniforms.uMin.value.copy(box.min);
    m.uniforms.uSize.value.set(size.x || 1, size.y || 1, size.z || 1);
  }
}
let cetFacade = null;
let cetBacklight = null;
function createBacklight() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, color: 0x4a5f96, transparent: true, opacity: 0, depthWrite: false, fog: false,
  }));
  s.renderOrder = -1;
  return s;
}

async function loadCETModel() {
  try {
    const gltf = await new GLTFLoader().loadAsync('/models/cet_campus.glb');
    cetGroup = new THREE.Group();

    const model = gltf.scene;
    const facade = new THREE.Group();
    facade.add(model);

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    // Body box: only the tall meshes (the wings and centre block), so low plinths or stray parts do not skew the fit
    const body = new THREE.Box3();
    model.traverse((c) => {
      if (!c.isMesh) return;
      const b = new THREE.Box3().setFromObject(c);
      if (b.max.y - b.min.y > size.y * 0.35) body.union(b);
    });
    if (body.isEmpty()) body.copy(box);
    const bodySize = body.getSize(new THREE.Vector3());
    const centre = body.getCenter(new THREE.Vector3());
    // Ground level = the forecourt slab ("Cube"), falling back to the side pillars. Some blocks
    // (main block, wings) extend below it in the model and would otherwise lift everything up.
    let groundY = box.min.y;
    for (const name of ['Cube', 'sidepillars']) {
      const m = model.getObjectByName(name);
      if (m) { groundY = new THREE.Box3().setFromObject(m).min.y; break; }
    }
    // The model's long axis is z and its front faces +x. Centre it, put the ground level on y=0,
    // then turn it so the front faces the camera (+z).
    model.position.set(-centre.x, -groundY, -centre.z);
    facade.rotation.y = -Math.PI / 2;
    cetBox = { w: bodySize.z, h: box.max.y - groundY, d: bodySize.x };
    // Width of the central block (model z extent), used to frame the centre on portrait screens
    const mainBlock = model.getObjectByName('mainblock');
    if (mainBlock) {
      const mb = new THREE.Box3().setFromObject(mainBlock);
      cetBox.centreW = mb.max.z - mb.min.z;
    }

    // Clay pass: three matte clay tones so the facade reads like an architectural clay render.
    //  - glass panels behind the window grids: dark, so the grids read
    //  - window frames, sills, sunshades: lightest, catching the light
    //  - walls, pillars, arch, canopy: mid clay
    //  - the model's black material (sign lettering): darkest
    const clayMat = (color, rough = 0.92) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, side: THREE.DoubleSide });
      // pushed back a touch in depth so the wireframe lines on its faces never flicker
      m.polygonOffset = true;
      m.polygonOffsetFactor = 1;
      m.polygonOffsetUnits = 1;
      m.userData.baseColor = m.color.clone();
      cetMaterials.push(m);
      return m;
    };
    const clayBody = clayMat(CLAY);
    const clayDark = clayMat(CLAY_DARK, 0.95);
    const clayGlass = clayMat(new THREE.Color(0x5e5952), 0.7);
    const clayTrim = clayMat(new THREE.Color(0xf3efe7));
    const GLASS = /^window_main/;
    const TRIM = /^(windowpanel|janalpadi|sidesunshade|fashionbands)/;
    model.traverse((child) => {
      if (!child.isMesh) return;
      child.frustumCulled = false;
      child.castShadow = true;
      child.receiveShadow = true;
      const src = [].concat(child.material)[0];
      const lum = src && src.color ? src.color.r * 0.3 + src.color.g * 0.59 + src.color.b * 0.11 : 1;
      if (lum < 0.15) child.material = clayDark;
      else if (GLASS.test(child.name)) child.material = clayGlass;
      else if (TRIM.test(child.name)) child.material = clayTrim;
      else child.material = clayBody;
    });

    // Wireframe from the model's own edges; phones get the structural set only
    buildCETEdges(model, window.innerWidth >= 768);
    cetFacade = facade;
    cetBacklight = createBacklight();
    scene.add(cetBacklight);

    cetGroup.add(facade);
    cetGroup.add(createCETTrees(cetBox));
    cetGroup.visible = false; // revealed by scroll progress
    scene.add(cetGroup);

    cetGround = createCETGround();
    cetMaterials.push(cetGround.material);
    cetGround.visible = false;
    scene.add(cetGround);
    createGroundFog();

    // Key: warm sun from front-left, casting soft shadows across the facade and ground
    cetKey = new THREE.DirectionalLight(0xfff0dc, 0);
    cetKey.castShadow = true;
    cetKey.shadow.mapSize.set(2048, 2048);
    cetKey.shadow.bias = -0.0015;
    cetKey.shadow.normalBias = 0.04;
    cetKey.shadow.radius = 3;
    scene.add(cetKey);
    scene.add(cetKey.target);
    // Fill: cool sky from above, warm clay bounce from the ground
    cetHemi = new THREE.HemisphereLight(0xd9dde6, 0x7a6e60, 0);
    scene.add(cetHemi);
    // Rim: cool light from behind-right to lift the roofline off the night sky
    cetRim = new THREE.DirectionalLight(0xb9c8ff, 0);
    scene.add(cetRim);
    scene.add(cetRim.target);
    // Soft fill from front-right: weaker and cooler than the key, with blurrier shadows,
    // so the left side gets its own shadows and modelling
    cetFill = new THREE.DirectionalLight(0xe4ebff, 0);
    cetFill.castShadow = true;
    cetFill.shadow.mapSize.set(1024, 1024);
    cetFill.shadow.bias = -0.004;
    cetFill.shadow.normalBias = 0.12;
    cetFill.shadow.radius = 6;
    scene.add(cetFill);
    scene.add(cetFill.target);

    layoutCET();
    // The model loads async: redraw at the current scroll progress so it isn't left hidden
    updateScene(lastProgress);
  } catch (err) {
    console.error('CET model failed to load, using placeholder:', err);
    createCETPlaceholder();
  }
}

// Landscape: fit the whole facade to ~78% of the viewport width.
// Portrait: frame the central block plus part of the window grids either side, letting the wings run off-screen.
function layoutCET() {
  if (!cetGroup || !camera || !cetBox) return;
  const tanH = Math.tan((camera.fov * Math.PI) / 360);
  const aspect = camera.aspect;
  const portrait = aspect < 1;
  const frac = portrait ? 1 : 0.78;
  const fitW = portrait && cetBox.centreW ? Math.min(cetBox.w, cetBox.centreW * 2.2) : cetBox.w;
  const camZ = 14;
  const s = (2 * frac * tanH * aspect * camZ) / (fitW + frac * tanH * aspect * cetBox.d);
  cetGroup.scale.setScalar(s);
  const frontDist = camZ - (s * cetBox.d) / 2;
  const visH = 2 * frontDist * tanH;
  const H = s * cetBox.h;
  cetLayout = { s, H, visH, camY: H / 2 + visH * 0.08 };

  const W = s * cetBox.w;
  const D = s * cetBox.d;
  if (cetGround) cetGround.scale.setScalar(W * 1.6);
  if (cetKey) {
    cetKey.position.set(-W * 0.5, W * 0.4, W * 0.6);
    cetKey.target.position.set(0, H * 0.3, 0);
    const cam = cetKey.shadow.camera;
    const r = W * 0.75;
    cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
    cam.near = 0.1; cam.far = W * 2.5;
    cam.updateProjectionMatrix();
  }
  if (cetRim) {
    cetRim.position.set(W * 0.5, H * 2.2, -D * 3);
    cetRim.target.position.set(0, H * 0.5, 0);
  }
  if (cetFill) {
    cetFill.position.set(W * 0.55, W * 0.3, W * 0.5);
    cetFill.target.position.set(0, H * 0.3, 0);
    const cam = cetFill.shadow.camera;
    const r = W * 0.75;
    cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
    cam.near = 0.1; cam.far = W * 2.5;
    cam.updateProjectionMatrix();
  }
  layoutFog(W, D, H);
  if (cetBacklight) {
    cetBacklight.position.set(0, H * 0.55, -D * 1.6);
    cetBacklight.scale.set(W * 1.5, H * 3.2, 1);
  }
  if (cetFacade) fitEdges(cetFacade);
}
function createCETPlaceholder() {
  cetGroup = new THREE.Group();

  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x0d0d1a,
    roughness: 0.9,
    metalness: 0.1,
    transparent: true,
    opacity: 1,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(4.5, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  cetGroup.add(ground);

  const buildingMat1 = new THREE.MeshStandardMaterial({
    color: 0x8B0000,
    roughness: 0.5,
    metalness: 0.4,
    transparent: true,
    opacity: 1,
  });
  const buildingMat2 = new THREE.MeshStandardMaterial({
    color: 0x6B0000,
    roughness: 0.5,
    metalness: 0.3,
    transparent: true,
    opacity: 1,
  });
  const buildingMat3 = new THREE.MeshStandardMaterial({
    color: 0xCD7F32,
    roughness: 0.6,
    metalness: 0.2,
    transparent: true,
    opacity: 1,
  });
  const configs = [
    { pos: [-1.8, -1.8], h: 0.8, mat: buildingMat1 },
    { pos: [1.8, -1.8], h: 1.0, mat: buildingMat2 },
    { pos: [-1.8, 1.8], h: 0.6, mat: buildingMat1 },
    { pos: [1.8, 1.8], h: 1.2, mat: buildingMat3 },
    { pos: [-1.0, -1.0], h: 1.5, mat: buildingMat2 },
    { pos: [1.0, -1.0], h: 0.7, mat: buildingMat1 },
    { pos: [-1.0, 1.0], h: 1.1, mat: buildingMat3 },
    { pos: [1.0, 1.0], h: 0.9, mat: buildingMat2 },
    { pos: [0, -2.2], h: 0.5, mat: buildingMat1 },
    { pos: [-2.2, 0], h: 0.7, mat: buildingMat3 },
    { pos: [2.2, 0], h: 0.6, mat: buildingMat2 },
    { pos: [0, 2.2], h: 0.8, mat: buildingMat1 },
  ];

  for (const cfg of configs) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, cfg.h, 0.5),
      cfg.mat,
    );
    box.position.set(cfg.pos[0], cfg.h / 2, cfg.pos[1]);
    cetGroup.add(box);
  }

  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x8B0000,
    roughness: 0.3,
    metalness: 0.6,
    transparent: true,
    opacity: 1,
  });
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.35, 3.5, 8),
    towerMat,
  );
  tower.position.set(0, 1.75, 0);
  cetGroup.add(tower);

  const spireMat = new THREE.MeshStandardMaterial({
    color: 0xDAA520,
    roughness: 0.2,
    metalness: 0.9,
    transparent: true,
    opacity: 1,
  });
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.6, 6),
    spireMat,
  );
  spire.position.set(0, 3.55, 0);
  cetGroup.add(spire);

  const glowGeo = new THREE.SphereGeometry(0.4, 16, 16);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xDAA520,
    transparent: true,
    opacity: 0.3,
  });
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.position.set(0, 3.9, 0);
  glow.userData = { isGlow: true };
  cetGroup.add(glow);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x8B0000,
    transparent: true,
    opacity: 0.15,
    wireframe: true,
  });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.8, 2.2, 48),
    ringMat,
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  ring.userData = { isRing: true };
  cetGroup.add(ring);

  cetGroup.scale.set(0, 0, 0);
  scene.add(cetGroup);

  campusLights = createCampusLights();
  campusLights.visible = false;
  scene.add(campusLights);

  cetGroup.traverse((child) => {
    if (child.isMesh) cetMeshes.push(child);
  });
}

function animateCET(dt) {
  if (!cetGroup) return;
  for (const child of cetGroup.children) {
    if (child.userData.isRing) {
      child.rotation.z += dt * 0.2;
    }
    if (child.userData.isGlow) {
      child.material.opacity = cetRevealValue * (0.2 + Math.sin(Date.now() * 0.002) * 0.1);
    }
  }
}

/* ── Scene Update (called from ScrollTrigger) ── */

export function updateScene(progress) {
  lastProgress = progress;
  if (!isReady) return;

  const p = progress;
  const fy = cetLayout ? cetLayout.camY : 2.6;

  /* Camera: looks up at the sky, descends through the clouds, comes out a little left of and
     further from the building (so the wireframe shows its depth), then drifts round to face
     it head-on while it is built */
  const camPositions = [
    { t: 0, pos: [0, 1, 14] },
    { t: 0.22, pos: [0, 1.6, 14] },
    { t: 0.44, pos: [-2.6, 2.4, 16.5] },
    { t: 0.6, pos: [-5.5, fy + 1.4, 17.5] },
    { t: 0.9, pos: [0, fy, 14] },
    { t: 1, pos: [0, fy, 14] },
  ];
  const camTargets = [
    { t: 0, pos: [0, 11, -15] },
    { t: 0.22, pos: [0, 8, -10] },
    { t: 0.44, pos: [0, 5, -4] },
    { t: 0.6, pos: [0, fy * 0.85, 0] },
    { t: 0.9, pos: [0, fy, 0] },
    { t: 1, pos: [0, fy, 0] },
  ];
  const pos = interpolateKeyframes(camPositions, p);
  camera.position.set(pos[0], pos[1], pos[2]);
  const target = interpolateKeyframes(camTargets, p);
  camera.lookAt(target[0], target[1], target[2]);

  /* Stars dim as the clouds cover them; the moon recedes */
  starBaseOpacity = smoothstep(p, 0.12, 0.5, 1, 0);
  const moonO = smoothstep(p, 0.08, 0.35, 1, 0);
  if (moonMesh) {
    moonMesh.material.transparent = true;
    moonMesh.material.opacity = moonO;
    moonMesh.visible = moonO > 0.01;
  }
  if (moonGlow) {
    moonGlow.material.opacity = moonO;
    moonGlow.visible = moonO > 0.01;
  }

  const starsActive = p < 0.35;
  for (const s of shootingStars) {
    if (!starsActive && !s.active) s.material.opacity = 0;
    if (!starsActive) s.spawnTimer = Infinity;
  }

  /* Cloud banks: every bank only ever moves upward. They climb from the bottom to cover the view
     (descent), then lift out of the top in stages: the front bank first, so the building is
     first seen through thinning cloud, and the back bank last, uncovering the finished building. */
  const exitWin = { back: [0.44, 0.72], mid: [0.43, 0.62], front: [0.42, 0.56] };
  for (const g of cloudLayers) {
    const { visH, mat, L } = g.userData;
    const u = smoothstep(p, L.rise[0], L.rise[1], 0, 1);
    const w = exitWin[L.name];
    const c = smoothstep(p, w[0], w[1], 0, 1);
    // the banks are ~1.35 screens deep, so they lift two screens to clear the view completely
    g.position.y = -visH / 2 + u * visH + c * 2.0 * visH;
    mat.opacity = L.opacity * smoothstep(u, 0, 0.12, 0, 1);
  }
  /* Ground fog settles in at the base once the clouds have cleared */
  const fogIn = smoothstep(p, 0.78, 0.95, 0, 1);
  for (const f of fogSheets) f.material.opacity = f.userData.opacity * fogIn;
  if (fogSheets.length) fogSheets[0].parent.visible = fogIn > 0.001;
  /* Building (Act 01, Scene 03), constructed in place:
     0.44-0.56 dark silhouette against a soft backlight, as the cloud lifts off it
     0.52-0.74 structural lines draw, ground up and centre out
     0.60-0.82 finer detail lines fill in
     0.70-0.88 the solid clay surface develops beneath and the lights come up
     0.86-0.93 the wireframe recedes, leaving the building */
  if (cetGroup && cetLayout) {
    const showCET = p > 0.38;
    cetGroup.visible = showCET;
    if (cetGround) cetGround.visible = showCET;
    cetGroup.position.y = 0;
    const tint = smoothstep(p, 0.7, 0.88, 0, 1);
    for (const m of cetMaterials) {
      if (m.userData.baseColor) m.color.copy(CET_DARK).lerp(m.userData.baseColor, tint);
    }
    if (cetGround) cetGround.material.opacity = smoothstep(p, 0.66, 0.88, 0, 1);
    if (cetKey) cetKey.intensity = 1.8 * smoothstep(p, 0.72, 0.9, 0, 1);
    if (cetHemi) cetHemi.intensity = 0.45 * smoothstep(p, 0.68, 0.88, 0, 1);
    if (cetRim) cetRim.intensity = 0.8 * smoothstep(p, 0.4, 0.6, 0, 1);
    if (cetFill) cetFill.intensity = 1.0 * smoothstep(p, 0.74, 0.9, 0, 1);
    if (cetBacklight) {
      cetBacklight.visible = showCET;
      cetBacklight.material.opacity = smoothstep(p, 0.44, 0.56, 0, 0.6) * smoothstep(p, 0.74, 0.9, 1, 0.35);
    }
    const recede = smoothstep(p, 0.86, 0.93, 1, 0);
    const windows = [[0.52, 0.74], [0.6, 0.82]];
    edgeMats.forEach((m, i) => {
      const [a, b] = windows[Math.min(i, 1)];
      // linear, so the drawing front travels at a steady pace
      m.uniforms.uProgress.value = Math.min(1.02, Math.max(0, (p - a) / (b - a)) * 1.02);
      m.uniforms.uOpacity.value = m.userData.peak * recede * smoothstep(p, a - 0.02, a + 0.02, 0, 1);
    });
    const linesOn = p > 0.48 && p < 0.935;
    for (const l of edgeLines) l.visible = linesOn;
  }
}

/* Helpers */
function smoothstep(t, a, b, va, vb) {
  if (t <= a) return va;
  if (t >= b) return vb;
  const x = (t - a) / (b - a);
  const ease = x * x * (3 - 2 * x);
  return va + (vb - va) * ease;
}

function interpolateKeyframes(kfs, t) {
  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (t >= a.t && t <= b.t) {
      const x = (t - a.t) / (b.t - a.t);
      const ease = x * x * (3 - 2 * x);
      return [
        a.pos[0] + (b.pos[0] - a.pos[0]) * ease,
        a.pos[1] + (b.pos[1] - a.pos[1]) * ease,
        a.pos[2] + (b.pos[2] - a.pos[2]) * ease,
      ];
    }
  }
  return kfs[kfs.length - 1].pos;
}

export function dispose() {
  renderer.dispose();
  scene = null;
  camera = null;
  renderer = null;
  isReady = false;
}
