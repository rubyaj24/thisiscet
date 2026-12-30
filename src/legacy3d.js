// Act 08, The Legacy: back in the cosmos from the opening. The CET building is the central
// landmark; the festival identities (Dhwani, Drishti, Disha, Sargam) and the graduation cap
// emerge in space and orbit it while the camera pulls back to the wider universe.
// Scroll progress over the section (0 to 1, from main.js) drives the whole move:
//  0.00-0.15 the building's outline glows in | 0.08-0.50 the identities emerge one by one
//  0.25-0.90 the camera pulls back and rises | (0.56+ the closing type, 0.90+ the fade, in CSS)
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { buildChapterObject } from './chapter3d.js';
import { preloadCap } from './cap.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sm = (t, a, b) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Order around the orbit; the cap rides a little higher as the link back to the opening
const KINDS = ['feather', 'drishti', 'disha', 'sargam'];

function createStars(count) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const r = 40 + Math.random() * 40;
    const s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xdfe8ff, size: 0.18, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false,
  }));
}

async function loadBuilding(small) {
  const gltf = await new GLTFLoader().loadAsync('/models/cet_campus.glb');
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  // Ground level is the forecourt slab, as in the opening scene (scene.js)
  let groundY = box.min.y;
  const slab = model.getObjectByName('Cube');
  if (slab) groundY = new THREE.Box3().setFromObject(slab).min.y;
  model.position.set(-centre.x, -groundY, -centre.z);

  const clay = new THREE.MeshStandardMaterial({ color: 0xc4b8a3, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  clay.polygonOffset = true;
  clay.polygonOffsetFactor = 1;
  clay.polygonOffsetUnits = 1;
  // Lit windows: the campus glows warm against the night
  const glass = new THREE.MeshStandardMaterial({ color: 0x2c3148, roughness: 0.4, emissive: 0xffc870, emissiveIntensity: 0.35 });
  const edgeMat = new THREE.LineBasicMaterial({
    color: 0xf4ead2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  model.traverse((c) => {
    if (!c.isMesh) return;
    c.material = /^window_main/.test(c.name) ? glass : clay;
    if (!small) {
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(c.geometry, 28), edgeMat);
      lines.renderOrder = 1;
      c.add(lines);
    }
  });

  // The model's long axis is z and its front faces +x: turn the front towards the camera
  const facade = new THREE.Group();
  facade.add(model);
  facade.rotation.y = -Math.PI / 2;
  const campus = new THREE.Group();
  campus.add(facade);
  campus.scale.setScalar(3.4 / (size.z || 1));
  return { campus, edgeMat };
}

// Wraps an object so its largest side is `size` units, centred on its holder
function holder(root, size) {
  const box = new THREE.Box3().setFromObject(root, true);
  const dims = box.getSize(new THREE.Vector3());
  root.position.sub(box.getCenter(new THREE.Vector3()));
  const fit = new THREE.Group();
  fit.add(root);
  fit.scale.setScalar(size / Math.max(dims.x, dims.y, dims.z, 1e-6));
  const h = new THREE.Group();
  h.add(fit);
  return h;
}

export async function initLegacyScene(canvas) {
  const small = window.matchMedia('(max-width: 700px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !small, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffe2b8, 1.6);
  key.position.set(-4, 6, 6);
  const rim = new THREE.DirectionalLight(0x9fb4ff, 1.4);
  rim.position.set(4, 3, -6);
  scene.add(key, rim, new THREE.AmbientLight(0x8090c0, 0.35));
  scene.add(createStars(small ? 700 : 1600));

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);

  // Everything loads in parallel; any piece that fails is left out rather than blocking the rest
  const [building, cap, ...objects] = await Promise.all([
    loadBuilding(small).catch((e) => { console.warn('Legacy: building failed', e); return null; }),
    preloadCap().then((g) => g.scene.clone(true)).catch(() => null),
    ...KINDS.map((k) => buildChapterObject(k, small).catch(() => null)),
  ]);
  if (building) scene.add(building.campus);

  const size = small ? 0.75 : 0.9;
  const orbiters = objects.filter(Boolean).map((obj) => ({ obj, h: holder(obj.root, size), lift: 0 }));
  if (cap) orbiters.push({ obj: null, h: holder(cap, size * 0.8), lift: 0.7 });
  orbiters.forEach((o, i) => {
    o.phase = (i / orbiters.length) * Math.PI * 2;
    scene.add(o.h);
  });

  let p = 0, active = false, vw = 1, vh = 1;
  function resize() {
    vw = canvas.clientWidth || window.innerWidth;
    vh = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5));
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.updateProjectionMatrix();
  }
  resize();

  const look = new THREE.Vector3(0, 0.7, 0);
  function render(t) {
    const narrow = vw / vh < 0.9;
    const R = narrow ? 1.9 : 2.7;
    // The camera pulls back and rises, drifting slowly around the campus
    const back = sm(p, 0.25, 0.9);
    const dist = lerp(narrow ? 8 : 6.4, narrow ? 17 : 14, back);
    const az = -0.35 + p * 0.7 + Math.sin(t * 0.05) * 0.05;
    camera.position.set(Math.sin(az) * dist, lerp(2.6, 5.2, back), Math.cos(az) * dist);
    look.y = lerp(0.8, 2.2, back); // aim above the campus as it pulls back, leaving the sky for the type
    camera.lookAt(look);

    if (building) building.edgeMat.opacity = sm(p, 0, 0.15) * (0.5 - 0.3 * back);

    orbiters.forEach((o, i) => {
      const emerge = sm(p, 0.08 + i * 0.07, 0.3 + i * 0.07);
      const a = o.phase + t * 0.12 + p * 1.6;
      const r = R * lerp(1.8, 1, emerge);
      o.h.position.set(Math.cos(a) * r, 0.9 + o.lift + Math.sin(a * 2 + i) * 0.22, Math.sin(a) * r * 0.8);
      o.h.scale.setScalar(Math.max(0.001, emerge));
      o.h.visible = emerge > 0.001;
      // Each identity faces the camera with a gentle sway, so its front always reads
      o.h.lookAt(camera.position);
      o.h.rotateY(Math.sin(t * 0.5 + i * 1.3) * 0.5);
      if (o.obj) o.obj.update(t, 0.5); // held, assembled pose with each identity's own motion
    });
    renderer.render(scene, camera);
  }

  gsap.ticker.add(() => { if (active) render(gsap.ticker.time); });
  window.addEventListener('resize', () => { resize(); render(gsap.ticker.time); });
  render(gsap.ticker.time);
  canvas.classList.add('is-ready');

  return {
    setProgress(v) { p = v; if (!active) render(gsap.ticker.time); },
    setActive(v) { active = v; },
  };
}
