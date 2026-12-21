// Floating 3D Khai masks over the Dhwani collage (like the 3D props on Expedia's collage pages).
// One transparent canvas covers the section; an orthographic camera maps 1 unit to 1 CSS px,
// so masks are placed with section-relative fractions. Scroll drifts and turns them,
// the pointer tilts them, and nothing renders while the section is off screen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// x, y: centre as a fraction of the section; size: fraction of section width (clamped below);
// drift: parallax strength; turn: how far scroll rotates it; tilt: resting rotation (radians)
const LAYOUT = [
  { x: 0.52, y: 0.15, size: 0.22, drift: 1.0, turn: 0.9, tilt: [0.1, -0.25, 0.12] },
  { x: 0.13, y: 0.5, size: 0.15, drift: 1.6, turn: -1.2, tilt: [-0.05, 0.45, -0.18] },
  { x: 0.87, y: 0.42, size: 0.12, drift: 0.6, turn: 1.4, tilt: [0.15, -0.5, 0.22], desktopOnly: true },
];

export function initKhaiMasks(section, { reducedMotion = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'collage-3d';
  canvas.setAttribute('aria-hidden', 'true');
  section.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xfff1dc, 1.6);
  key.position.set(-0.6, 1, 1.2);
  scene.add(key, new THREE.AmbientLight(0xffffff, 0.35));

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
  camera.position.z = 1000;

  const masks = [];
  let w = 1, h = 1, progress = 0.5, visible = false, ready = false;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function resize() {
    w = section.clientWidth;
    h = section.clientHeight;
    const narrow = w < 700;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, narrow ? 1.25 : 1.5));
    renderer.setSize(w, h, false);
    camera.left = -w / 2; camera.right = w / 2; camera.top = h / 2; camera.bottom = -h / 2;
    camera.updateProjectionMatrix();
    masks.forEach(({ obj, cfg }) => {
      obj.visible = !(cfg.desktopOnly && narrow);
      const px = THREE.MathUtils.clamp(cfg.size * w * (narrow ? 1.5 : 1), 90, 380);
      obj.scale.setScalar(px);
    });
  }

  function place(t = 0) {
    masks.forEach(({ obj, cfg }, i) => {
      const bob = reducedMotion ? 0 : Math.sin(t * 0.8 + i * 2.1) * 6;
      obj.position.x = (cfg.x - 0.5) * w;
      // Parallax that lags the page (moves down within the section as you scroll), so the
      // masks drift more slowly than the photos instead of racing up the screen
      obj.position.y = (0.5 - cfg.y) * h - (progress - 0.5) * 120 * cfg.drift + bob;
      obj.rotation.x = cfg.tilt[0] + pointer.y * 0.25;
      obj.rotation.y = cfg.tilt[1] + (progress - 0.5) * cfg.turn + pointer.x * 0.35;
      obj.rotation.z = cfg.tilt[2] + (progress - 0.5) * cfg.turn * 0.15;
    });
  }

  function render(t) {
    if (!ready) return;
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;
    place(t);
    renderer.render(scene, camera);
  }

  const tick = (time) => { if (visible) render(time); };

  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('/models/khai-mask-lite.glb', (gltf) => {
    // Centre the model on its bounding box and normalise its largest side to 1 unit
    const model = gltf.scene;
    // precise: measure real vertices rather than trusting the file's stored bounds
    const box = new THREE.Box3().setFromObject(model, true);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    model.position.sub(centre);
    const unit = new THREE.Group();
    unit.add(model);
    unit.scale.setScalar(1 / Math.max(size.x, size.y, size.z));
    const proto = new THREE.Group();
    proto.add(unit);

    LAYOUT.forEach((cfg) => {
      const obj = proto.clone(true);
      scene.add(obj);
      masks.push({ obj, cfg });
    });
    ready = true;
    resize();
    render(0);
    canvas.classList.add('is-ready');
  }, undefined, (err) => {
    console.warn('Khai mask failed to load', err);
    canvas.remove();
  });

  const st = ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: (self) => { progress = self.progress; if (reducedMotion) render(0); },
    onToggle: (self) => {
      visible = self.isActive && !reducedMotion;
      if (self.isActive && reducedMotion) render(0);
    },
  });
  // The module loads lazily, often while the section is already on screen
  progress = st.progress;
  visible = st.isActive && !reducedMotion;
  if (!reducedMotion) gsap.ticker.add(() => tick(gsap.ticker.time));

  if (!reducedMotion) {
    window.addEventListener('pointermove', (e) => {
      if (!visible) return;
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }
  window.addEventListener('resize', () => { resize(); render(gsap.ticker.time); });
  if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); render(gsap.ticker.time); }).observe(section);
}
