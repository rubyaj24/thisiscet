// Act 01, Scene 5: the graduation cap. One transparent canvas over the pinned achievement
// stage (the CET building from the hero scene stays visible behind it). Scroll progress drives
// the whole move: the cap rises in spinning, turns slowly while the placement figures appear,
// then lifts away and shrinks into a small glowing point.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gsap } from 'gsap';

const MODEL_URL = '/models/hat-web.glb';

let modelPromise = null;
export function preloadCap() {
  if (!modelPromise) modelPromise = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(MODEL_URL);
  return modelPromise;
}

const sm = (t, a, b) => {
  if (t <= a) return 0;
  if (t >= b) return 1;
  const x = (t - a) / (b - a);
  return x * x * (3 - 2 * x);
};

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,250,235,1)');
  grad.addColorStop(0.18, 'rgba(255,226,150,0.85)');
  grad.addColorStop(0.45, 'rgba(247,208,74,0.25)');
  grad.addColorStop(1, 'rgba(247,208,74,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function initCap(canvas, { reducedMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffe2a8, 2.2);
  key.position.set(-2, 3, 3);
  const rim = new THREE.DirectionalLight(0xc9d6e8, 1.6);
  rim.position.set(2.5, 1.5, -3);
  scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.2));

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 5);

  const pivot = new THREE.Group();
  scene.add(pivot);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0,
  }));
  scene.add(glow);

  let p = 0, w = 1, h = 1, ready = false, active = false;
  // World-space layout for the current aspect ratio (view height at z=0 is ~2.68 units)
  const lay = { base: 0, size: 1.35, top: 1.05 };

  function resize() {
    w = canvas.clientWidth || 1;
    h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.25 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const narrow = w / h < 0.85;
    lay.base = narrow ? 0.18 : 0.02;
    lay.size = narrow ? 1.05 : 1.3;
    lay.top = narrow ? 1.0 : 1.08;
  }

  function render(t = 0) {
    if (!ready) return;
    const enter = sm(p, 0, 0.24);
    const exit = sm(p, 0.72, 0.97);
    const live = reducedMotion ? 0 : t;
    pivot.position.y = lay.base - (1 - enter) * 1.9 + exit * (lay.top - lay.base) + Math.sin(live * 1.1) * 0.03 * (1 - exit);
    pivot.scale.setScalar(lay.size * (0.55 + 0.45 * enter) * (1 - exit * 0.96));
    // resting pose (board level, top towards the camera, tassel in view) is reached mid-scene
    pivot.rotation.set(0.32 + (1 - enter) * 0.7, 0.5 - 2.4 * (1 - enter) + (p - 0.45) * 2.0 + live * 0.12, 0.12);
    // the glow swells as the cap lifts, then settles to a small point of light
    glow.position.copy(pivot.position);
    const g = 0.95 * sm(p, 0.74, 0.86) - 0.75 * sm(p, 0.86, 0.98);
    glow.scale.setScalar(Math.max(0.001, g));
    glow.material.opacity = sm(p, 0.72, 0.82);
    renderer.render(scene, camera);
  }

  preloadCap().then((gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model, true);
    const size = box.getSize(new THREE.Vector3());
    model.position.sub(box.getCenter(new THREE.Vector3()));
    const unit = new THREE.Group();
    unit.add(model);
    unit.scale.setScalar(1 / Math.max(size.x, size.y, size.z));
    pivot.add(unit);
    ready = true;
    resize();
    render(gsap.ticker.time);
    canvas.classList.add('is-ready');
  }).catch((err) => {
    console.warn('Graduation cap failed to load', err);
    canvas.remove();
  });

  if (!reducedMotion) gsap.ticker.add(() => { if (active) render(gsap.ticker.time); });
  window.addEventListener('resize', () => { resize(); render(gsap.ticker.time); });

  return {
    setProgress(v) { p = v; if (reducedMotion || !active) render(gsap.ticker.time); },
    setActive(v) { active = v; },
  };
}
