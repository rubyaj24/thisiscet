// Standalone viewer for public/models/cet_campus.glb (development check only).
// ?view=front | angle | top | side   (default: front)
// ?model=hat-web.glb  to check another file in public/models (framed by its bounding sphere)
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const params = new URLSearchParams(location.search);
const view = params.get('view') || 'front';
const modelFile = params.get('model') || 'cet_campus.glb';
const info = document.getElementById('info');

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x0b1020);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.01, 5000);

scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1a22, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-4, 8, 10);
scene.add(sun);

try {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/models/' + modelFile);
  const model = gltf.scene;
  scene.add(model);

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  let meshes = 0;
  let tris = 0;
  const mats = new Set();
  model.traverse((c) => {
    if (c.isMesh) {
      meshes += 1;
      const g = c.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      [].concat(c.material).forEach((m) => mats.add(m.name || m.type));
    }
  });

  // Long axis is z, so the building front faces +x. Fit the long axis to the viewport width.
  const tanV = Math.tan((camera.fov * Math.PI) / 360);
  const fitW = (size.z / 2) / (tanV * camera.aspect);
  const fitH = (size.y / 2) / tanV;
  let dist = Math.max(fitW, fitH) * 1.08 + size.x / 2;
  if (modelFile !== 'cet_campus.glb') dist = (size.length() / 2) / Math.sin((camera.fov * Math.PI) / 360) * 1.1;
  const dir = {
    front: new THREE.Vector3(1, 0.08, 0),
    angle: new THREE.Vector3(1, 0.45, 0.8),
    side: new THREE.Vector3(0, 0.12, 1),
    top: new THREE.Vector3(0, 1, 0.001),
  }[view] || new THREE.Vector3(1, 0.08, 0);
  camera.position.copy(center).add(dir.normalize().multiplyScalar(dist));
  camera.lookAt(center);
  // soft fill from the camera side so the facade is never black
  const fill = new THREE.DirectionalLight(0xffffff, 1.6);
  fill.position.copy(camera.position);
  scene.add(fill);

  info.textContent = `view=${view}  meshes=${meshes}  triangles=${Math.round(tris)}\nsize x=${size.x.toFixed(2)} y=${size.y.toFixed(2)} z=${size.z.toFixed(2)}\nmaterials: ${[...mats].slice(0, 8).join(', ')}`;
  console.error(`MODEL meshes=${meshes} tris=${Math.round(tris)} size=${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)} materials=${[...mats].slice(0, 8).join('|')}`);
} catch (e) {
  info.textContent = 'failed to load model: ' + e.message;
  console.error('MODEL load failed: ' + e.message);
}

renderer.render(scene, camera);
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
});
