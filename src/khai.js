// Floating 3D Khai masks over the Dhwani collage (like the 3D props on Expedia's collage pages).
// One transparent canvas covers the viewport (fixed, inside the chapter's stacking context), so
// the masks are not bound to the collage frame: they rise in with the chapter colour, drift
// slowly while the collage is pinned, then lag behind the page as it moves on, floating out over
// the About section before they leave the screen. An orthographic camera maps 1 unit to 1 CSS px.
// Every move is eased over time, so the masks glide even when the page is scrolled fast.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gsap } from 'gsap';

// x, y: resting centre as a fraction of the collage; size: fraction of its width (clamped below);
// drift: slow sink while pinned; lag: how fast it follows the page out (1 = with the page);
// turn: how far scroll rotates it; tilt: resting rotation (radians)
const LAYOUT = [
  { x: 0.52, y: 0.15, size: 0.22, drift: 1.0, lag: 0.55, turn: 0.9, tilt: [0.1, -0.25, 0.12] },
  { x: 0.13, y: 0.5, size: 0.15, drift: 1.6, lag: 0.35, turn: -1.2, tilt: [-0.05, 0.45, -0.18] },
  { x: 0.87, y: 0.42, size: 0.12, drift: 0.6, lag: 0.45, turn: 1.4, tilt: [0.15, -0.5, 0.22], desktopOnly: true },
];

const MODEL_URL = '/models/khai-mask-lite.glb';

// One shared download: preloadKhai() can start it early (idle time) and initKhaiMasks()
// reuses the same promise, reporting progress to whoever is waiting.
let modelPromise = null;
const progressListeners = new Set();
let lastRatio = 0;
export function preloadKhai() {
  if (!modelPromise) {
    modelPromise = new Promise((resolve, reject) => {
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(MODEL_URL, resolve, (e) => {
        if (e.lengthComputable && e.total) {
          lastRatio = e.loaded / e.total;
          progressListeners.forEach((fn) => fn(lastRatio));
        }
      }, reject);
    });
  }
  return modelPromise;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// source: optional async () => Object3D to float instead of the Khai mask (e.g. the Drishti logo);
// layout: where its copies sit (same fields as LAYOUT)
export function initKhaiMasks(section, { reducedMotion = false, source = null, layout = LAYOUT } = {}) {
  const wrap = section.closest('.collage-wrap');
  const range = wrap || section;
  const host = section.closest('.chapter') || document.body;
  const canvas = document.createElement('canvas');
  canvas.className = 'collage-3d is-floating';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  // Small status chip while the model downloads (hidden once the masks fade in)
  const loader = document.createElement('div');
  loader.className = 'collage-loader';
  loader.setAttribute('role', 'status');
  loader.innerHTML = '<span class="collage-loader-ring" aria-hidden="true"></span><span class="collage-loader-text">Loading 3D</span>';
  if (!source) (section.closest('.collage-stage') || section).appendChild(loader);
  const loaderText = loader.querySelector('.collage-loader-text');
  const onProgress = (r) => { loaderText.textContent = `Loading 3D ${Math.round(r * 100)}%`; };
  progressListeners.add(onProgress);
  if (lastRatio) onProgress(lastRatio);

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
  if (source) {
    // A second light from the front-right keeps a tilted metal logo from going dark
    const fill = new THREE.DirectionalLight(0xffffff, 1.4);
    fill.position.set(0.9, 0.3, 1.5);
    scene.add(fill);
  }

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
  camera.position.z = 1000;

  const masks = [];
  let vw = 1, vh = 1, ready = false, visible = false, wasVisible = false, lastT = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function resize() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    const narrow = vw < 700;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, narrow ? 1.25 : 1.5));
    renderer.setSize(vw, vh, false);
    camera.left = -vw / 2; camera.right = vw / 2; camera.top = vh / 2; camera.bottom = -vh / 2;
    camera.updateProjectionMatrix();
    const w = section.clientWidth || vw;
    masks.forEach((m) => {
      m.obj.visible = !(m.cfg.desktopOnly && narrow);
      m.px = THREE.MathUtils.clamp(m.cfg.size * w * (narrow ? 1.5 : 1), 90, 380);
    });
  }

  // How far the colour has risen past a mask's row: 0 = still below the fold, 1 = settled.
  // Sea level and rows share the landmass field's units (0 top, 1 bottom, noise about ±0.3),
  // so a mask starts rising as the leading islands near its row and lands as the coast passes.
  function arrival(cfg) {
    const level = wrap ? wrap._landLevel : undefined;
    if (level === undefined || reducedMotion) return 1;
    const x = clamp01((cfg.y - level + 0.38) / 0.44);
    return 1 - Math.pow(1 - x, 3);
  }

  // Where each mask wants to be this frame, in screen px (y down from the viewport top)
  function targets() {
    const r = section.getBoundingClientRect(); // the collage frame as it sits on screen
    const rr = range.getBoundingClientRect();
    const pin = clamp01(-rr.top / Math.max(1, rr.height - vh)); // 0..1 across the pinned stretch
    return masks.map(({ cfg, px }) => {
      const a = arrival(cfg);
      // Entering: follow the frame. Leaving (frame top above the viewport): follow it at the
      // mask's own slower rate, so it hangs back and floats out over the next section.
      const follow = r.top < 0 ? r.top * cfg.lag : r.top;
      const sink = pin * 70 * cfg.drift; // slow sink while the collage is pinned
      const y = follow + cfg.y * r.height + sink + (1 - a) * ((1 - cfg.y) * r.height + px);
      return { x: r.left + cfg.x * r.width, y, a, pin };
    });
  }

  function render(t, dt) {
    if (!ready) return;
    const tg = targets();
    // Frame-rate independent easing: about 0.6 s to cover most of a jump
    const k = reducedMotion || dt === null ? 1 : 1 - Math.exp(-dt * 3.2);
    const kp = reducedMotion ? 1 : 1 - Math.exp(-(dt || 0) * 1.6);
    pointer.x += (pointer.tx - pointer.x) * kp;
    pointer.y += (pointer.ty - pointer.y) * kp;
    masks.forEach((m, i) => {
      const { obj, cfg, px } = m;
      const g = tg[i];
      if (!m.s || k === 1) m.s = { x: g.x, y: g.y, a: g.a, pin: g.pin };
      else {
        m.s.x += (g.x - m.s.x) * k;
        m.s.y += (g.y - m.s.y) * k;
        m.s.a += (g.a - m.s.a) * k;
        m.s.pin += (g.pin - m.s.pin) * k;
      }
      const { a, pin } = m.s;
      const rest = 1 - a;
      const live = reducedMotion ? 0 : t;
      const bob = Math.sin(live * 0.45 + i * 2.1) * 7;
      obj.position.x = m.s.x - vw / 2;
      obj.position.y = vh / 2 - (m.s.y + bob);
      obj.scale.setScalar(px * (0.75 + 0.25 * a));
      const sign = Math.sign(cfg.turn);
      const sway = Math.sin(live * 0.22 + i * 1.3) * 0.12;
      obj.rotation.x = cfg.tilt[0] + pointer.y * 0.2 + rest * 0.6 + sway * 0.4;
      obj.rotation.y = cfg.tilt[1] + (pin - 0.5) * cfg.turn + pointer.x * 0.3 + rest * 2.4 * sign + sway;
      obj.rotation.z = cfg.tilt[2] + (pin - 0.5) * cfg.turn * 0.15 - rest * 0.3 * sign;
    });
    renderer.render(scene, camera);
  }

  // Render only while the masks can be on screen: from the collage entering until the slowest
  // mask has floated off the top (it trails the page by up to about two screens)
  function inRange() {
    const rr = range.getBoundingClientRect();
    return rr.top < vh && rr.bottom > -2 * vh;
  }

  function frame() {
    const t = gsap.ticker.time;
    const dt = lastT ? Math.min(0.1, t - lastT) : 0.016;
    lastT = t;
    visible = inRange();
    if (visible !== wasVisible) {
      canvas.style.visibility = visible ? '' : 'hidden';
      // Coming back into range: start from the true positions instead of gliding from stale ones
      if (visible) render(t, null);
      wasVisible = visible;
    }
    if (visible) render(t, dt);
  }

  (source ? source() : preloadKhai().then((gltf) => gltf.scene)).then((model) => {
    progressListeners.delete(onProgress);
    loader.classList.add('is-done');
    setTimeout(() => loader.remove(), 600);
    // Centre the model on its bounding box and normalise its largest side to 1 unit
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

    layout.forEach((cfg) => {
      const obj = proto.clone(true);
      scene.add(obj);
      masks.push({ obj, cfg, px: 100, s: null });
    });
    ready = true;
    resize();
    visible = wasVisible = inRange();
    canvas.style.visibility = visible ? '' : 'hidden';
    render(gsap.ticker.time, null);
    canvas.classList.add('is-ready');
  }).catch((err) => {
    console.warn('Khai mask failed to load', err);
    progressListeners.delete(onProgress);
    loader.remove();
    canvas.remove();
  });

  if (reducedMotion) {
    // No ticker: redraw on scroll so the masks still sit with the page
    const redraw = () => { if (inRange()) { canvas.style.visibility = ''; render(0, null); } else canvas.style.visibility = 'hidden'; };
    window.addEventListener('scroll', () => requestAnimationFrame(redraw), { passive: true });
  } else {
    gsap.ticker.add(frame);
    window.addEventListener('pointermove', (e) => {
      if (!visible) return;
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }
  window.addEventListener('resize', () => { resize(); render(gsap.ticker.time, null); });
  if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); render(gsap.ticker.time, null); }).observe(section);
}
