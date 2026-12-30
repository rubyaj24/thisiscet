// Act 03: the Culture sculpture. A glossy gold core with four orbiting forms in the festival
// colours: a Dhwani ring, a Drishti block, a Disha capsule and a Sargam ribbon, plus a few small
// spheres. Built from primitives (no download). Scroll progress drives everything:
//  0.04-0.24 the forms unfold out of the core | 0.36-0.80 they shrink back behind the photo cards
//  0.82-0.92 the sculpture separates: the core and most forms fly apart, the Dhwani ring surges
//  towards the camera until it fills the screen | 0.92-1.00 the ring flies through the camera;
//  culture.js opens its hole onto Dhwani's postcard (see onHole).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { gsap } from 'gsap';

const sm = (t, a, b) => {
  if (t <= a) return 0;
  if (t >= b) return 1;
  const x = (t - a) / (b - a);
  return x * x * (3 - 2 * x);
};

// Glossy painted resin, the shared material family for the chapter objects
const resin = (color) => new THREE.MeshPhysicalMaterial({
  color, metalness: 0, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05,
});

function blobGeometry(detail) {
  const g = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.75));
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const r = 1 + 0.13 * Math.sin(3 * v.x + 1.3) * Math.sin(3.5 * v.y + 0.4)
      + 0.09 * Math.sin(4.2 * v.z + 2.1) * Math.cos(2.5 * v.x);
    v.multiplyScalar(r);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function ribbonGeometry(seg) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector3((t - 0.5) * 1.5, Math.sin(t * Math.PI * 2) * 0.28, Math.cos(t * Math.PI * 3) * 0.18));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, 0.08, 14, false);
}

export function initCulture3D(canvas, { reducedMotion = false, small = false, onHole = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !small, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45; // keep reflections from washing out the saturated colours
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xfff0d8, 1.6);
  key.position.set(-3, 4, 5);
  const magenta = new THREE.PointLight(0xff3d8b, 30, 0, 2);
  magenta.position.set(-4, -1, 3);
  const teal = new THREE.PointLight(0x3fd0e0, 24, 0, 2);
  teal.position.set(4, 2, 2);
  scene.add(key, magenta, teal, new THREE.AmbientLight(0xffffff, 0.15));

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  const root = new THREE.Group();
  scene.add(root);

  const core = new THREE.Mesh(blobGeometry(small ? 64 : 112), new THREE.MeshPhysicalMaterial({
    color: 0xd99a2b, metalness: 0.6, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08,
  }));
  core.scale.setScalar(0.95);
  root.add(core);

  // r: orbit radius, tilt: orbit plane, speed: turns per scroll, phase: start angle, spin: self rotation
  const forms = [
    { key: 'dhwani', mesh: new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.15, 32, small ? 64 : 96), resin(0xb0104f)), r: 2.0, tilt: [0.5, 0, 0.2], speed: 0.55, phase: 0.2, spin: [0.6, 0.9, 0] },
    { key: 'drishti', mesh: new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.62, 5, 0.16), resin(0x0b6f96)), r: 2.25, tilt: [-0.35, 0, -0.5], speed: 0.45, phase: 1.8, spin: [0.7, 0.5, 0.3] },
    { key: 'disha', mesh: new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 10, 28), resin(0xc76a05)), r: 1.85, tilt: [0.15, 0, 0.75], speed: 0.6, phase: 3.4, spin: [0.4, 0.2, 0.9] },
    { key: 'sargam', mesh: new THREE.Mesh(ribbonGeometry(small ? 80 : 140), resin(0x0d8a73)), r: 2.35, tilt: [-0.6, 0, 0.35], speed: 0.4, phase: 4.8, spin: [0.3, 0.8, 0.4] },
    { key: 'violet', mesh: new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 24), resin(0x5b21b6)), r: 1.45, tilt: [0.9, 0, -0.2], speed: 0.8, phase: 0.9, spin: [0, 0, 0] },
    { key: 'cream', mesh: new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 18), resin(0xfff1d6)), r: 1.6, tilt: [-0.9, 0, 0.6], speed: 0.9, phase: 2.6, spin: [0, 0, 0] },
    { key: 'pink', mesh: new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 18), resin(0xdb2777)), r: 2.6, tilt: [0.3, 0, -0.9], speed: 0.5, phase: 5.6, spin: [0, 0, 0] },
  ];
  forms.forEach((f) => {
    f.orbit = new THREE.Group();
    f.orbit.rotation.set(...f.tilt);
    f.orbit.add(f.mesh);
    root.add(f.orbit);
    // direction each form flies when the sculpture separates
    f.out = new THREE.Vector3(Math.cos(f.phase) * 1.4, Math.sin(f.phase * 1.7), Math.sin(f.phase) * 0.6).normalize();
  });
  const dhwani = forms[0];

  let p = 0, w = 1, h = 1, active = false, layScale = 1, lift = 0.7;
  const tmp = new THREE.Vector3();
  const FRONT = new THREE.Vector3(0, 0, 4.2); // the ring's face-on spot, filling the screen
  const HOLE_R = 0.27; // inner radius of the ring (torus radius minus tube)
  const faceQ = new THREE.Quaternion();

  function resize() {
    w = canvas.clientWidth || 1;
    h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // keep the orbit (radius ~2.6) inside the narrower screen dimension
    layScale = camera.aspect < 1 ? Math.max(0.5, camera.aspect * 0.95) : 1;
    lift = camera.aspect < 1 ? 0.9 : 0.55;
  }

  function render(t = 0) {
    const live = reducedMotion ? 0 : t;
    const emerge = sm(p, 0.04, 0.24);
    const recede = sm(p, 0.36, 0.44) - sm(p, 0.74, 0.82);
    const split = sm(p, 0.82, 0.92);
    const through = sm(p, 0.92, 1);

    root.scale.setScalar(layScale * (1 - 0.32 * recede));
    root.rotation.y = p * 1.6 + live * 0.05;
    root.rotation.x = 0.12 + Math.sin(live * 0.3) * 0.04;
    // sits above the CULTURE title, then settles to the centre once the title has gone
    root.position.y = lift * (1 - sm(p, 0.4, 0.5)) + (1 - emerge) * -0.4;

    // already a visible core while the section rises in over the archive, then it swells
    core.scale.setScalar(Math.max(0.0001, 0.72 * (0.6 + 0.4 * sm(p, 0.02, 0.2)) * (1 - split)));
    core.rotation.set(live * 0.07, p * 2.2, 0);

    forms.forEach((f) => {
      const a = f.phase + p * Math.PI * 2 * f.speed * 2 + live * 0.12 * f.speed;
      const r = f.r * (0.2 + 0.8 * emerge);
      f.mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      f.mesh.rotation.set(f.spin[0] * (p * 6 + live * 0.3), f.spin[1] * (p * 6 + live * 0.3), f.spin[2] * p * 4);
      let s = Math.max(0.0001, emerge);
      if (f !== dhwani) {
        // fly out along a fixed direction, in orbit space
        f.mesh.position.addScaledVector(f.out, split * 9);
        s *= 1 - split * 0.6;
      }
      f.mesh.scale.setScalar(s);
    });

    // Dhwani ring: as the others scatter, it leaves its orbit and comes to the front, face on
    if (split > 0) {
      const m = dhwani.mesh;
      root.updateMatrixWorld(true);
      m.getWorldPosition(tmp); // world position while still in orbit
      tmp.lerp(FRONT, split);
      tmp.z += through * 4.4; // on through the camera (at z 9)
      const dist = camera.position.z - tmp.z;
      dhwani.orbit.worldToLocal(tmp);
      m.position.copy(tmp);
      // undo the tilted orbit and the turning root so the ring ends face-on to the camera
      dhwani.orbit.getWorldQuaternion(faceQ).invert();
      m.quaternion.slerp(faceQ, split);
      // grow to a fixed world size, independent of the screen-fit scale on the root
      m.scale.setScalar((1 + split * 1.6) * (1 + (1 / Math.max(0.0001, root.scale.x) - 1) * split));
      // the hole's radius on screen, in CSS px (circular once the ring is face-on)
      if (onHole) {
        const r = HOLE_R * root.scale.x * m.scale.x;
        onHole((r / (dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))) * (h / 2), split);
      }
    } else if (onHole) onHole(0, 0);
    renderer.render(scene, camera);
  }

  resize();
  render(gsap.ticker.time);
  canvas.classList.add('is-ready');
  if (!reducedMotion) gsap.ticker.add(() => { if (active) render(gsap.ticker.time); });
  window.addEventListener('resize', () => { resize(); render(gsap.ticker.time); });

  return {
    setProgress(v) { p = v; if (reducedMotion || !active) render(gsap.ticker.time); },
    setActive(v) { active = v; },
  };
}
