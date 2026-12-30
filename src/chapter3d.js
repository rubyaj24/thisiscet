// Festival chapter objects (Acts 04 to 07): the Dhwani 26 logo (feather and lettering), the gold
// Drishti logo, the faceted Disha wing and an original Sargam sculpture. Each floats inside its
// chapter's pinned hero postcard, over the photo and under the chapter name, on a transparent
// canvas.
// Scroll progress over the pin drives one rhythm for all of them:
//  0.00-0.34 the object enters from below and assembles | 0.34-0.66 it holds in three-quarter
//  view beside the chapter name and plays its signature move | 0.66-0.96 it rises away.
// Progress is eased per frame so the object glides even when the page is scrolled fast.
// All four are built in code: the logos are extruded from outlines traced from their artwork.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gsap } from 'gsap';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sm = (t, a, b) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Glossy painted resin, the shared material family (see culture3d.js)
const resin = (color, extra = {}) => new THREE.MeshPhysicalMaterial({
  color, metalness: 0, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, ...extra,
});

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/* ── Dhwani: the feather from the Dhwani '26 logo (the two blades, without the lettering) ── */

// Outlines traced from the logo artwork (936 x 1568, y down). Each blade is a list of runs:
// points inside a run are joined by a smooth curve, runs meet at sharp corners (tips, notches).
const CYAN_RUNS = [
  [[537, 4], [470, 70], [405, 165], [368, 265], [352, 370], [366, 452], [405, 508], [434, 541]],
  [[434, 541], [424, 568], [398, 574], [366, 548], [336, 498]],
  [[336, 498], [352, 590], [392, 690], [458, 790], [520, 890], [552, 990], [548, 1090], [512, 1190], [440, 1285], [346, 1352]],
  [[346, 1352], [352, 1384], [392, 1384]],
  [[392, 1384], [484, 1360], [574, 1310], [644, 1230], [688, 1120], [690, 1020], [662, 920], [604, 820], [542, 728], [506, 640], [498, 560], [510, 490], [522, 448]],
  [[522, 448], [478, 400], [448, 338], [440, 250], [462, 140], [537, 4]],
];
const MAGENTA_RUNS = [
  [[528, 446], [612, 540], [706, 646], [778, 744], [816, 816]],
  [[816, 816], [788, 846], [776, 880], [786, 906]],
  [[786, 906], [835, 856]],
  [[835, 856], [843, 950], [826, 1032], [784, 1106], [742, 1150]],
  [[742, 1150], [842, 1108], [935, 1097]],
  [[935, 1097], [850, 1128], [742, 1178], [640, 1236], [560, 1290]],
  [[560, 1290], [632, 1222], [684, 1146], [704, 1050], [692, 950], [652, 850], [592, 760], [534, 668], [510, 580], [512, 500], [528, 446]],
];

function runsToShape(runs) {
  const pts = [];
  runs.forEach((run) => {
    const curve = new THREE.SplineCurve(run.map(([x, y]) => new THREE.Vector2(x, -y)));
    const n = Math.max(2, (run.length - 1) * 8);
    curve.getPoints(n).forEach((p, i) => { if (i || !pts.length) pts.push(p); });
  });
  pts.pop(); // the last point repeats the first
  return new THREE.Shape(pts);
}

// Seigaiha waves for the cyan blade, cloud swirls for the magenta one, as in the logo
function wavesTexture() {
  return canvasTexture(1024, (g, s) => {
    g.fillStyle = '#25c6e6';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(14, 120, 150, 0.5)';
    g.lineWidth = 3;
    const r = 46;
    for (let row = -1; row < s / (r * 0.5) + 2; row++) {
      for (let col = -1; col < s / (r * 2) + 2; col++) {
        const cx = col * r * 2 + (row % 2 ? r : 0);
        const cy = row * r * 0.5;
        for (let k = 1; k <= 3; k++) {
          g.beginPath();
          g.arc(cx, cy, (r * k) / 3, Math.PI, 0, false);
          g.stroke();
        }
      }
    }
  });
}

function swirlsTexture() {
  return canvasTexture(1024, (g, s) => {
    g.fillStyle = '#c6106b';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(110, 4, 52, 0.55)';
    g.lineWidth = 3;
    g.lineCap = 'round';
    const step = 92;
    for (let y = 0; y < s + step; y += step * 0.8) {
      for (let x = 0; x < s + step; x += step) {
        const cx = x + ((y / (step * 0.8)) % 2 ? step / 2 : 0);
        g.beginPath();
        for (let a = 0; a < Math.PI * 4.2; a += 0.1) {
          const rr = 4 + a * 2.6;
          const px = cx + Math.cos(a) * rr;
          const py = y + Math.sin(a) * rr;
          if (a === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.stroke();
      }
    }
  });
}

// Extrudes a traced outline with rounded bevels. Cap UVs come from the artwork's own coordinates
// (divided by uvSize), so a pattern texture sits on the face at logo scale.
function bladeMesh(runs, map, sideColor, small, { depth = 26, bevel = 10, uvSize = 1024 } = {}) {
  const geo = new THREE.ExtrudeGeometry(runsToShape(runs), {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: small ? 3 : 6,
    curveSegments: 1,
  });
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / uvSize, p.getY(i) / uvSize);
  uv.needsUpdate = true;
  const face = resin(0xffffff, { map, roughness: 0.34 });
  const side = resin(sideColor, { roughness: 0.3 });
  return new THREE.Mesh(geo, [face, side]);
}

// The yellow DHWANI 26 lettering from the logo artwork, given real thickness: a stack of
// alpha-cut layers, the front one in the artwork's colours and the ones behind it in the
// lettering's navy, so the letters read as solid shapes from a three-quarter view.
const LETTERING_URL = '/images/pending/dhwani/dhwani26-text.webp';
const LETTERING_ASPECT = 2465 / 705;

function buildLettering(small, width) {
  const map = new THREE.TextureLoader().load(LETTERING_URL);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const h = width / LETTERING_ASPECT;
  const geo = new THREE.PlaneGeometry(width, h);
  const front = resin(0xffffff, { map, alphaTest: 0.5, roughness: 0.28 });
  const back = new THREE.MeshStandardMaterial({ map, color: 0x2b2a7a, alphaTest: 0.5, roughness: 0.5, side: THREE.DoubleSide });
  const group = new THREE.Group();
  const layers = small ? 6 : 12;
  const depth = h * 0.16;
  for (let i = layers; i >= 0; i--) {
    const m = new THREE.Mesh(geo, i ? back : front);
    m.position.z = -(i / layers) * depth;
    group.add(m);
  }
  return group;
}

function buildFeather(small) {
  const cyan = bladeMesh(CYAN_RUNS, wavesTexture(), 0x1aa9c8, small);
  const magenta = bladeMesh(MAGENTA_RUNS, swirlsTexture(), 0xa20c58, small);
  magenta.position.z = -14; // tucked a touch behind, as in the logo
  const art = new THREE.Group();
  art.add(cyan, magenta);
  // Centre on the artwork (x 336-935, y 4-1384) and scale its height to 1 unit
  art.position.set(-635.5, 694, -13);
  const unit = new THREE.Group();
  unit.add(art);
  unit.scale.setScalar(1 / 1380);
  const root = new THREE.Group();
  root.add(unit);
  // The lettering sits across the lower part of the feather, in front of it
  const letters = buildLettering(small, 1.2);
  const lettersHome = new THREE.Vector3(0.04, -0.3, 0.09);
  letters.position.copy(lettersHome);
  letters.rotation.y = 0.3; // turned a little towards the camera against the logo's tilt
  root.add(letters);

  // Signature move: the cyan blade curves in first, the magenta one follows around it and they
  // lock together, then the lettering is revealed and the whole logo sways
  return {
    root,
    tilt: [0.08, -0.55, -0.06],
    update(t, s) {
      const inCyan = sm(s, 0.02, 0.24);
      const inMagenta = sm(s, 0.1, 0.32);
      cyan.position.set(lerp(-900, 0, inCyan), lerp(-300, 0, inCyan), lerp(300, 0, inCyan));
      cyan.rotation.z = lerp(-0.5, 0, inCyan);
      magenta.position.set(lerp(900, 0, inMagenta), lerp(200, 0, inMagenta), lerp(-400, -14, inMagenta));
      magenta.rotation.z = lerp(0.6, 0, inMagenta);
      const pop = sm(s, 0.28, 0.4);
      letters.visible = pop > 0.001;
      letters.scale.set(pop, pop * (1 + Math.sin(pop * Math.PI) * 0.18), 1);
      letters.position.set(lettersHome.x, lettersHome.y - (1 - pop) * 0.12, lettersHome.z);
      unit.rotation.z = Math.sin(t * 0.6) * 0.04;
    },
  };
}

/* ── Shared: assembling a logo from extruded pieces ── */

// Each piece of a logo is an extruded mesh plus a glowing outline of the same shape. Over the
// enter stretch the outlines trace in, the pieces arrive from their own directions with almost
// no depth, extrude to full thickness and lock into place; the outlines then fade.
function outlineOf(shape, z, mat) {
  const pts = shape.getPoints(1).map((p) => new THREE.Vector3(p.x, p.y, z));
  pts.push(pts[0].clone());
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
  line.userData.count = pts.length;
  return line;
}

function assembler(pieces, lineMat, { trace = [0.02, 0.16], extrude = [0.1, 0.26], land = [0.12, 0.32], fade = [0.3, 0.4], stagger = 0.025 } = {}) {
  pieces.forEach((pc) => { pc.home = pc.mesh.position.clone(); });
  return (s, burst = 0) => {
    pieces.forEach((pc, i) => {
      const d = i * stagger;
      const tr = sm(s, trace[0] + d, trace[1] + d);
      pc.line.geometry.setDrawRange(0, Math.max(0, Math.ceil(tr * pc.line.userData.count)));
      const ex = sm(s, extrude[0] + d, extrude[1] + d);
      const la = sm(s, land[0] + d, land[1] + d);
      const away = (1 - la) + burst;
      pc.mesh.position.copy(pc.home).addScaledVector(pc.dir, away);
      pc.line.position.copy(pc.mesh.position);
      pc.mesh.rotation.set(pc.spin.x * away, pc.spin.y * away, pc.spin.z * away);
      pc.line.rotation.copy(pc.mesh.rotation);
      pc.mesh.scale.set(1, 1, Math.max(0.02, ex));
      pc.mesh.visible = ex > 0.001;
    });
    lineMat.opacity = sm(s, trace[0], trace[0] + 0.04) * (1 - sm(s, fade[0], fade[1]));
  };
}

/* ── Drishti: the gold geometric logo ── */

// Pieces traced from the logo artwork (1250 x 1250, y down): two diagonal bands that turn into
// a right and a bottom bar, and two small triangles.
const DRISHTI_PIECES = [
  [[205, 145], [420, 145], [946, 680], [946, 145], [1107, 145], [1107, 1050]],
  [[137, 178], [997, 1052], [143, 1052], [143, 908], [672, 908], [137, 380]],
  [[590, 145], [808, 145], [808, 352]],
  [[137, 555], [345, 770], [137, 770]],
];

function buildDrishti(small) {
  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xe8b528, metalness: 1, roughness: 0.24, clearcoat: 0.35, clearcoatRoughness: 0.2, envMapIntensity: 1.8,
  });
  const goldEdge = new THREE.MeshPhysicalMaterial({ color: 0xc98f12, metalness: 1, roughness: 0.3, envMapIntensity: 1.6 });
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffd772, transparent: true, opacity: 0, depthWrite: false });
  const art = new THREE.Group();
  const depth = 70;
  const pieces = DRISHTI_PIECES.map((pts, i) => {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, -y)));
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelThickness: 8, bevelSize: 6, bevelSegments: 1, curveSegments: 1,
    });
    const mesh = new THREE.Mesh(geo, [gold, goldEdge]);
    const line = outlineOf(shape, depth + 8, lineMat);
    art.add(mesh, line);
    // Each piece separates along its own direction, away from the logo's centre
    const c = pts.reduce((a, [x, y]) => [a[0] + x / pts.length, a[1] + y / pts.length], [0, 0]);
    const dir = new THREE.Vector3(c[0] - 622, -(c[1] - 600), 0).normalize().multiplyScalar(420).setZ(260 - i * 90);
    return { mesh, line, dir, spin: new THREE.Vector3(0.3 * (i % 2 ? 1 : -1), 0.6, 0.2 * (i - 1.5)) };
  });
  // Centre on the artwork (x 137-1107, y 145-1052) and scale its height to 1 unit
  art.position.set(-622, 598, -depth / 2);
  const unit = new THREE.Group();
  unit.add(art);
  unit.scale.setScalar(1 / 907);
  const root = new THREE.Group();
  root.add(unit);
  const assemble = assembler(pieces, lineMat);

  // Signature move: gold lines trace the logo, the sections separate, extrude into solid gold and
  // assemble; then a measured turn while the light runs across the bevels
  return {
    root,
    tilt: [0.1, -0.5, 0],
    update(t, s) {
      assemble(s);
      unit.rotation.y = Math.sin(t * 0.35) * 0.08;
    },
  };
}

/* ── Disha: the purple-and-magenta faceted wing ── */

// Outlines traced from the logo artwork (500 x 500, y down): a top wing joined to a tall blade,
// then two smaller wing-and-blade pieces below it. Runs as in the Dhwani feather.
const DISHA_PIECES = [
  [
    [[90, 106], [338, 106]], [[338, 106], [338, 350]], [[338, 350], [326, 357]],
    [[326, 357], [300, 305], [282, 240], [272, 175], [268, 138]],
    [[268, 138], [225, 146], [170, 141], [125, 128], [90, 106]],
  ],
  [
    [[108, 192], [268, 186]], [[268, 186], [266, 332]], [[266, 332], [256, 346]],
    [[256, 346], [240, 300], [228, 252], [222, 212]],
    [[222, 212], [185, 218], [145, 210], [108, 192]],
  ],
  [
    [[122, 242], [207, 238]], [[207, 238], [206, 312]], [[206, 312], [197, 322]],
    [[197, 322], [184, 292], [178, 262]],
    [[178, 262], [152, 262], [122, 242]],
  ],
];

// Low-poly facets in the logo's purples and magentas
function facetsTexture() {
  return canvasTexture(512, (g, s) => {
    const cols = ['#5b1fc9', '#7a22d6', '#9b1fe0', '#c21ad2', '#ff1f8e', '#e0168a', '#4a1aa8'];
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n = 7;
    const step = s / n;
    const pt = [];
    for (let y = 0; y <= n; y++) {
      pt.push([]);
      for (let x = 0; x <= n; x++) {
        const edge = x === 0 || y === 0 || x === n || y === n;
        pt[y].push([x * step + (edge ? 0 : (rnd() - 0.5) * step * 0.7), y * step + (edge ? 0 : (rnd() - 0.5) * step * 0.7)]);
      }
    }
    const tri = (a, b, c) => {
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.beginPath();
      g.moveTo(...a); g.lineTo(...b); g.lineTo(...c);
      g.closePath();
      g.fill();
      g.strokeStyle = g.fillStyle; // hides hairline seams between facets
      g.stroke();
    };
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const [a, b, c, d] = [pt[y][x], pt[y][x + 1], pt[y + 1][x], pt[y + 1][x + 1]];
        if (rnd() < 0.5) { tri(a, b, d); tri(a, d, c); } else { tri(a, b, c); tri(b, d, c); }
      }
    }
  });
}

function buildDisha(small) {
  const map = facetsTexture();
  const lineMat = new THREE.LineBasicMaterial({ color: 0xff7ad0, transparent: true, opacity: 0, depthWrite: false });
  const art = new THREE.Group();
  const DIRS = [[-620, 320, 360], [560, -380, -240], [-360, -560, 420]];
  const pieces = DISHA_PIECES.map((runs, i) => {
    const mesh = bladeMesh(runs, map, 0xc0127c, small, { depth: 20, bevel: 6, uvSize: 300 });
    mesh.material[0].roughness = 0.22;
    const line = outlineOf(runsToShape(runs), 26, lineMat);
    art.add(mesh, line);
    return { mesh, line, dir: new THREE.Vector3(...DIRS[i]), spin: new THREE.Vector3(0.8, -1.2 + i, 0.6 * (i - 1)) };
  });
  // Centre on the artwork (x 90-338, y 106-357) and scale its height to 1 unit
  art.position.set(-214, 231, -13);
  const unit = new THREE.Group();
  unit.add(art);
  unit.scale.setScalar(1 / 251);
  const root = new THREE.Group();
  root.add(unit);
  const assemble = assembler(pieces, lineMat, { trace: [0.04, 0.2], stagger: 0.04 });

  // Signature move: the pieces fly in from different directions, gain depth and lock into the
  // wing; as the logo leaves it breaks back into its pieces
  return {
    root,
    tilt: [0.12, -0.5, 0.02],
    update(t, s) {
      assemble(s, sm(s, 0.68, 0.92) * 0.8);
      unit.rotation.z = Math.sin(t * 0.8) * 0.03;
    },
  };
}

/* ── Sargam: an original sculpture of painted ribbons and brush-stroke petals ── */

// No official Sargam logo yet, so this is an abstract identity in warm colours (not musical
// notes, and nothing borrowed from the other festival marks).
const SARGAM_COLOURS = [0xf2542d, 0xf5b700, 0xff8c61, 0x0fa3b1, 0xfff1d6];

// A flat ribbon swept along a curve, twisting as it goes and tapering at both ends. Vertices
// are ordered along the curve, so the draw range can grow it from one end like a brush stroke.
function ribbonGeometry(curve, width, steps, twist) {
  const frames = curve.computeFrenetFrames(steps, false);
  const pos = [], nor = [], idx = [];
  const dir = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const p = curve.getPointAt(u);
    const a = twist * u * Math.PI * 2;
    dir.copy(frames.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a));
    const w = width * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 0.5) + 0.004;
    n.crossVectors(frames.tangents[i], dir).normalize();
    pos.push(p.x + dir.x * w, p.y + dir.y * w, p.z + dir.z * w, p.x - dir.x * w, p.y - dir.y * w, p.z - dir.z * w);
    nor.push(n.x, n.y, n.z, n.x, n.y, n.z);
    if (i < steps) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

function buildSargam(small) {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);
  const steps = small ? 120 : 240;

  // Three ribbons spiral up around the core, each in its own colour
  const ribbons = [0, 1, 2].map((k) => {
    const pts = [];
    for (let i = 0; i <= 9; i++) {
      const a = i * 0.85 + k * 2.1;
      const r = 0.36 + Math.sin(i * 0.9 + k) * 0.08;
      pts.push(new THREE.Vector3(Math.cos(a) * r, -0.5 + i * 0.11, Math.sin(a) * r));
    }
    const geo = ribbonGeometry(new THREE.CatmullRomCurve3(pts), 0.05, steps, 0.8 + k * 0.3);
    const mesh = new THREE.Mesh(geo, resin(SARGAM_COLOURS[k], { side: THREE.DoubleSide }));
    inner.add(mesh);
    return mesh;
  });

  // Five brush-stroke petals bloom from the centre
  const petalGeo = new THREE.SphereGeometry(1, small ? 24 : 40, small ? 16 : 28);
  const petals = SARGAM_COLOURS.map((c, i) => {
    const pivot = new THREE.Group();
    pivot.rotation.z = (i / SARGAM_COLOURS.length) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, resin(c));
    petal.scale.set(0.085, 0.24, 0.035);
    petal.position.y = 0.2;
    pivot.add(petal);
    inner.add(pivot);
    return pivot;
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 24), resin(0x2b1b17, { roughness: 0.2 }));
  inner.add(core);

  // Paint drops orbit the bloom
  const drops = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.03 + (i % 3) * 0.01, 20, 14), resin(SARGAM_COLOURS[i % SARGAM_COLOURS.length]));
    m.userData.phase = (i / 7) * Math.PI * 2;
    inner.add(m);
    return m;
  });

  // Signature move: the ribbons paint themselves in, the petals unfold, the drops start to orbit
  return {
    root,
    tilt: [0.18, -0.4, 0],
    update(t, s) {
      ribbons.forEach((m, k) => {
        const g = sm(s, 0.02 + k * 0.05, 0.26 + k * 0.05);
        m.visible = g > 0.001;
        m.geometry.setDrawRange(0, Math.ceil(g * steps) * 6);
      });
      const open = sm(s, 0.16, 0.36);
      petals.forEach((p, i) => {
        p.rotation.x = lerp(-1.35, -0.22 + Math.sin(t * 1.2 + i) * 0.05, open);
        p.scale.setScalar(Math.max(0.001, open));
      });
      core.scale.setScalar(Math.max(0.001, sm(s, 0.12, 0.26)));
      const spread = sm(s, 0.28, 0.42);
      drops.forEach((m, i) => {
        const a = m.userData.phase + t * (0.7 + i * 0.05);
        const r = 0.5 + (i % 2) * 0.12;
        m.position.set(Math.cos(a) * r * spread, Math.sin(a * 1.5 + i) * 0.25 * spread, Math.sin(a) * r * spread);
        m.scale.setScalar(Math.max(0.001, spread));
      });
      inner.rotation.y = t * 0.2;
    },
  };
}

/* ── Stage ── */

const BUILDERS = { feather: buildFeather, drishti: buildDrishti, disha: buildDisha, sargam: buildSargam };

// Builds one festival object, already assembled (for scenes that show them together, such as
// the Legacy finale). Returns { root, update(t, s) }; call update with s = 0.5 for the held pose.
export async function buildChapterObject(kind, small = false) {
  return BUILDERS[kind] ? BUILDERS[kind](small) : null;
}

// hero: a [data-chapter-hero] with data-object="feather|drishti|disha|sargam"
export async function initChapterObject(hero, { reducedMotion = false } = {}) {
  const kind = hero.dataset.object;
  const card = hero.querySelector('.chapter-hero-card');
  if (!BUILDERS[kind] || !card || reducedMotion) return;
  const small = window.matchMedia('(max-width: 700px)').matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'chapter-hero-3d';
  canvas.setAttribute('aria-hidden', 'true');
  // Printed into the postcard: over the photo, under the chapter name
  card.insertBefore(canvas, card.querySelector('.chapter-hero-copy'));
  // Moves the chapter name to the lower left so it doesn't cover the object (style.css)
  card.classList.add('has-object');

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xfff0d8, 1.8);
  key.position.set(-3, 4, 5);
  // A moving stage light picks out the surface details while the object holds
  const spot = new THREE.PointLight({ drishti: 0xffe2a0, disha: 0xff6fd8, sargam: 0xffc27a }[kind] || 0xffd3f0, 0, 0, 2);
  scene.add(key, spot, new THREE.AmbientLight(0xffffff, 0.25));

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 10);
  const halfH = 10 * Math.tan(THREE.MathUtils.degToRad(15));

  const obj = BUILDERS[kind](small);
  scene.add(obj.root);
  // Fit the assembled object's largest side to 1 unit, so all three hold at the same size
  const dims = new THREE.Box3().setFromObject(obj.root, true).getSize(new THREE.Vector3());
  const fit = 1 / Math.max(dims.x, dims.y, dims.z);

  // Dhwani's hero sits under the end of Culture, so its first stretch of pin is still covered
  const chapter = hero.closest('.chapter');
  const covered = () => {
    if (!chapter?.classList.contains('is-after-culture')) return 0;
    return Math.max(0, -parseFloat(getComputedStyle(chapter).marginTop) - window.innerHeight);
  };

  let vw = 1, vh = 1, aspect = 1, cover = 0, s = 0, lastT = 0, shown = false;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  function resize() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    aspect = vw / vh;
    cover = covered();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5));
    renderer.setSize(vw, vh, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  resize();

  function progress() {
    const r = hero.getBoundingClientRect();
    return clamp01((-r.top - cover) / Math.max(1, r.height - vh - cover));
  }

  function render(t, dt) {
    const p = progress();
    s = dt === null ? p : s + (p - s) * (1 - Math.exp(-dt * 4));
    const kp = 1 - Math.exp(-(dt || 0) * 1.6);
    pointer.x += (pointer.tx - pointer.x) * kp;
    pointer.y += (pointer.ty - pointer.y) * kp;

    const halfW = halfH * aspect;
    const narrow = aspect < 0.9;
    // Hold in the right half, clear of the chapter name at the lower left (above it on phones),
    // sized to the screen height
    const hx = narrow ? 0 : halfW * 0.36;
    const hy = narrow ? halfH * 0.42 : halfH * 0.1;
    const size = halfH * 2 * (narrow ? 0.36 : 0.52);
    const enter = sm(s, 0, 0.34);
    const leave = sm(s, 0.66, 0.96);
    const [tx, ty, tz] = obj.tilt;
    const root = obj.root;
    root.position.set(
      hx - (1 - enter) * halfW * 0.25 + leave * halfW * 0.12,
      lerp(-halfH - size, hy, enter) + leave * (halfH * 2 + size),
      0,
    );
    root.scale.setScalar(fit * size * (0.7 + 0.3 * enter - 0.15 * leave));
    root.rotation.set(
      tx + pointer.y * 0.15 - (1 - enter) * 0.5 - leave * 0.4,
      ty + (s - 0.5) * 0.9 + pointer.x * 0.25 + (1 - enter) * 2.6 + leave * 1.8,
      tz - (1 - enter) * 0.3,
    );
    obj.update(t, s);
    // The stage light sweeps across while the object holds
    const hold = sm(s, 0.28, 0.4) * (1 - sm(s, 0.62, 0.72));
    spot.intensity = hold * 40;
    spot.position.set(hx + Math.sin(t * 0.7) * 3, hy + 2, 3);
    renderer.render(scene, camera);
  }

  function frame() {
    const t = gsap.ticker.time;
    const dt = lastT ? Math.min(0.1, t - lastT) : 0.016;
    lastT = t;
    const r = hero.getBoundingClientRect();
    const p = progress();
    // Draw only while the pin is on screen and the object can be in view
    const on = r.top < vh && r.bottom > 0 && !(p <= 0 && s < 0.001) && !(p >= 1 && s > 0.999);
    if (on !== shown) {
      canvas.style.visibility = on ? '' : 'hidden';
      if (on) s = p; // coming back into range: start from the true position
      shown = on;
    }
    if (on) render(t, dt);
  }

  canvas.style.visibility = 'hidden';
  gsap.ticker.add(frame);
  window.addEventListener('resize', () => { resize(); if (shown) render(gsap.ticker.time, null); });
  window.addEventListener('pointermove', (e) => {
    if (!shown) return;
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });
  requestAnimationFrame(() => canvas.classList.add('is-ready'));
}
