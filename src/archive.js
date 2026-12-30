// Origin archive (Master Script Act 02).
// A pinned desk of designed newspaper editorials. Scrolling moves a "camera" across the desk
// (one transform on .archive-desk), stopping on one article at a time. A lens-blur mask with an
// elliptical hole follows the focused article, so only that headline, photo and text are sharp.
// The run ends with a pull-back and a closing page that fills the screen; the Culture act then
// rises in over that page and reveals its colour field with a coastline (culture.js).

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;

// Paper positions on the desk (x, y, rotation in degrees), design px
const LAYOUTS = {
  wide: [[140, 170, -2.4], [990, 70, 1.6], [1840, 250, -1.2], [560, 1060, 2.0], [1460, 1130, -1.8]],
  tall: [[70, 120, -2.0], [600, 900, 1.6], [50, 1720, -1.4], [620, 2540, 2.0], [80, 3360, -1.6]],
};
// How each paper shifts while the camera pulls back (dx, dy, drot)
const DRIFT = [[-70, -40, -2.5], [30, -80, 2], [90, -20, 2.8], [-60, 70, -2], [50, 90, 1.8]];

// Scroll timeline. `w` is a relative length; holds sit on a camera key, moves blend two keys.
const SEGS = [
  { name: 'enter', hold: 'ov', w: 0.07 },
  { name: 'in', a: 'ov', b: 's0', w: 0.08 },
  { name: 'h0', hold: 's0', w: 0.07 }, { a: 's0', b: 's1', w: 0.06 },
  { name: 'h1', hold: 's1', w: 0.07 }, { a: 's1', b: 's2', w: 0.06 },
  { name: 'h2', hold: 's2', w: 0.07 }, { a: 's2', b: 's3', w: 0.06 },
  { name: 'h3', hold: 's3', w: 0.07 }, { a: 's3', b: 's4', w: 0.06 },
  { name: 'h4', hold: 's4', w: 0.07 },
  { name: 'pull', a: 's4', b: 'ov2', w: 0.07 },
  { name: 'pages', hold: 'ov2', w: 0.06 },
  { name: 'dive', a: 'ov2', b: 'cl', w: 0.07 },
  { name: 'closing', hold: 'cl', w: 0.06 },
  // Held on the closing page while the Culture act rises in over it and reveals its colour
  // (Culture overlaps the archive's last TAIL_VH screens; see .culture in style.css)
  { name: 'tail', hold: 'cl', w: 0.24 },
];
const BASE_VH = 25 / 3, TAIL_VH = 2; // scroll length of the editorial run, and of the tail
SEGS[SEGS.length - 1].w = TAIL_VH / BASE_VH; // the other weights sum to 1
const TOTAL = SEGS.reduce((s, g) => s + g.w, 0);
{
  let t = 0;
  for (const g of SEGS) { g.t0 = t / TOTAL; t += g.w; g.t1 = t / TOTAL; }
}
const segByName = (n) => SEGS.find((g) => g.name === n);
const segT = (p, n) => { const g = segByName(n); return clamp01((p - g.t0) / (g.t1 - g.t0)); };

// Deterministic torn edge for each sheet
function roughen(el, seed) {
  let s = seed * 9301 + 49297;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const N = 28, J = 0.8, pts = [];
  const f = (v) => v.toFixed(2);
  for (let i = 0; i < N; i++) pts.push(`${f((i / N) * 100)}% ${f(rnd() * J)}%`);
  for (let i = 0; i < N; i++) pts.push(`${f(100 - rnd() * J)}% ${f((i / N) * 100)}%`);
  for (let i = 0; i < N; i++) pts.push(`${f(100 - (i / N) * 100)}% ${f(100 - rnd() * J)}%`);
  for (let i = 0; i < N; i++) pts.push(`${f(rnd() * J)}% ${f(100 - (i / N) * 100)}%`);
  el.style.clipPath = `polygon(${pts.join(',')})`;
}

// Centre of `el` in the coordinates of `root` (layout offsets, transforms ignored)
function localCentre(el, root) {
  let x = 0, y = 0, n = el;
  while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
  return { x: x + el.offsetWidth / 2, y: y + el.offsetHeight / 2 };
}

export function initArchive({ ScrollTrigger, buildField, coastPath, reducedMotion }) {
  const sec = document.getElementById('origin-archive');
  if (!sec) return;
  const stage = sec.querySelector('.archive-stage');
  const desk = sec.querySelector('.archive-desk');
  const room = sec.querySelector('.archive-room');
  const papers = [...desk.querySelectorAll('.paper:not(.paper-closing)')];
  const closing = desk.querySelector('.paper-closing');
  const articles = papers.map((p) => p.querySelector('.paper-article'));
  const blurs = [...sec.querySelectorAll('.archive-blur')];
  const bokeh = sec.querySelector('.archive-bokeh');

  [...papers, closing].forEach((p, i) => roughen(p.querySelector('.paper-sheet'), i + 3));

  if (reducedMotion) { sec.classList.add('is-static'); return; }

  // Soft circular highlights for the out-of-focus area
  const isSmall = window.innerWidth < 768;
  let bs = 7;
  const brnd = () => { bs = (bs * 16807) % 2147483647; return bs / 2147483647; };
  const bokehDrift = document.createElement('div');
  bokehDrift.className = 'archive-bokeh-drift';
  bokeh.appendChild(bokehDrift);
  for (let i = 0; i < (isSmall ? 8 : 16); i++) {
    const d = 40 + brnd() * 130;
    const s = document.createElement('span');
    s.style.cssText = `left:${(brnd() * 120 - 10).toFixed(1)}%;top:${(brnd() * 120 - 10).toFixed(1)}%;width:${d.toFixed(0)}px;height:${d.toFixed(0)}px;opacity:${(0.35 + brnd() * 0.65).toFixed(2)}`;
    bokehDrift.appendChild(s);
  }

  let geo = null;
  let progress = 0;

  function layout() {
    const vw = stage.clientWidth, vh = stage.clientHeight;
    const tall = vh > vw * 1.1;
    sec.classList.toggle('is-tall', tall);
    const L = tall ? LAYOUTS.tall : LAYOUTS.wide;
    // The closing page takes the viewport's shape so it can fill the screen exactly
    const cw = 1000, ch = Math.round((1000 * vh) / vw);
    closing.style.height = `${ch}px`;
    let W = 0, H = 0;
    const pg = papers.map((p, i) => {
      const [x, y, r] = L[i];
      const w = p.offsetWidth, h = p.offsetHeight;
      W = Math.max(W, x + w); H = Math.max(H, y + h);
      const [dx, dy, dr] = DRIFT[i];
      return { x, y, r, w, h, dx, dy, dr };
    });
    W += 160; H += 200;
    desk.style.width = `${W}px`;
    desk.style.height = `${H}px`;
    const cg = { x: W / 2 - cw / 2, y: H / 2 - ch / 2, r: 2.2, w: cw, h: ch };

    const inset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--trail-bar-h')) || 64;
    const oy = inset + (vh - inset) / 2; // centre of the area below the chapter header
    const fit = (w, h) => (tall
      ? Math.min((vw * 0.92) / w, ((vh - inset) * 0.84) / h)
      : Math.min((vw * 0.6) / w, ((vh - inset) * 0.84) / h));
    const keys = {};
    pg.forEach((g, i) => {
      const a = localCentre(articles[i], papers[i]);
      const dx = a.x - g.w / 2, dy = a.y - g.h / 2;
      const rad = (g.r * Math.PI) / 180;
      keys[`s${i}`] = {
        cx: g.x + g.w / 2 + dx * Math.cos(rad) - dy * Math.sin(rad),
        cy: g.y + g.h / 2 + dx * Math.sin(rad) + dy * Math.cos(rad),
        s: Math.min(1.5, fit(articles[i].offsetWidth, articles[i].offsetHeight)),
        r: -g.r * 0.85, t: 5, oy, blur: 1, stop: i,
      };
    });
    const ovS = Math.min(vw / W, (vh - inset) / H) * 0.98;
    keys.ov = { cx: W / 2, cy: H / 2, s: ovS, r: 0, t: 24, oy, blur: 0.35 };
    keys.ov2 = { cx: W / 2, cy: H / 2, s: ovS * 1.04, r: -1, t: 16, oy, blur: 0.25 };
    keys.cl = {
      cx: cg.x + cw / 2, cy: cg.y + ch / 2,
      s: Math.max(vw / cw, vh / ch) * 1.05, r: -cg.r, t: 0, oy: vh / 2, blur: 1,
    };
    geo = { vw, vh, W, H, pg, cg, keys, oy };
  }

  const place = (el, g, ox, oy, or) => {
    el.style.transform = `translate(${(g.x + ox).toFixed(1)}px, ${(g.y + oy).toFixed(1)}px) rotate(${(g.r + or).toFixed(2)}deg)`;
  };

  // Focus region in stage pixels for a camera key
  function focusOf(key) {
    const k = geo.keys[key];
    if (k.stop != null) {
      const r = articles[k.stop].getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2, w: r.width, h: r.height };
    }
    if (key === 'cl') {
      const r = closing.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2, w: r.width * 0.8, h: r.height * 0.8 };
    }
    return { x: geo.vw / 2, y: geo.oy, w: geo.vw * 0.5, h: geo.vh * 0.42 };
  }

  function render(p) {
    if (!geo) return;
    progress = p;
    const { keys, vw } = geo;
    let seg = SEGS[SEGS.length - 1], u = 1;
    for (const g of SEGS) { if (p <= g.t1) { seg = g; u = clamp01((p - g.t0) / (g.t1 - g.t0)); break; } }

    // Papers: the first one slides onto the desk, all drift during the pull-back,
    // and the closing page slides in over them
    const enter = easeOut(segT(p, 'enter'));
    const drift = ease(segT(p, 'pull'));
    geo.pg.forEach((g, i) => {
      const inY = i === 0 ? (1 - enter) * 700 : 0;
      const inR = i === 0 ? (1 - enter) * -6 : 0;
      place(papers[i], g, g.dx * drift, g.dy * drift + inY, g.dr * drift + inR);
    });
    const cIn = easeOut(segT(p, 'pages'));
    place(closing, geo.cg, 0, (1 - cIn) * geo.H * 0.7, (1 - cIn) * 7);
    closing.style.visibility = cIn > 0 ? 'visible' : 'hidden';

    room.style.opacity = clamp01(segT(p, 'enter') * 1.6).toFixed(3);
    desk.style.opacity = clamp01(segT(p, 'enter') * 2.2).toFixed(3);

    // Camera
    let cam, focus, blur;
    if (seg.hold) {
      cam = keys[seg.hold];
    } else {
      const A = keys[seg.a], B = keys[seg.b], e = ease(u);
      cam = {
        cx: lerp(A.cx, B.cx, e), cy: lerp(A.cy, B.cy, e),
        s: Math.exp(lerp(Math.log(A.s), Math.log(B.s), e)),
        r: lerp(A.r, B.r, e), t: lerp(A.t, B.t, e), oy: lerp(A.oy, B.oy, e),
      };
      if (A.stop != null && B.stop != null) {
        // ease off between two articles, like a camera operator pulling back to reframe
        cam.s *= 1 - 0.2 * Math.sin(Math.PI * e);
        cam.t += 7 * Math.sin(Math.PI * e);
      }
    }
    desk.style.transform = `translate(${(vw / 2).toFixed(1)}px, ${cam.oy.toFixed(1)}px) rotateX(${cam.t.toFixed(2)}deg) rotate(${cam.r.toFixed(3)}deg) scale(${cam.s.toFixed(4)}) translate(${(-cam.cx).toFixed(1)}px, ${(-cam.cy).toFixed(1)}px)`;

    // Focus follows the article being read (measured after the transform is applied)
    if (seg.hold) {
      focus = focusOf(seg.hold);
      blur = keys[seg.hold].blur;
    } else {
      const e = ease(u);
      const fa = focusOf(seg.a), fb = focusOf(seg.b);
      focus = { x: lerp(fa.x, fb.x, e), y: lerp(fa.y, fb.y, e), w: lerp(fa.w, fb.w, e), h: lerp(fa.h, fb.h, e) };
      const A = keys[seg.a], B = keys[seg.b];
      blur = lerp(A.blur, B.blur, e);
      if (A.stop != null && B.stop != null) blur *= 1 - 0.45 * Math.sin(Math.PI * e);
    }
    // Ellipse that circumscribes the focus box, sized so the sharp core covers it fully
    const k = 1.414 / 0.72;
    stage.style.setProperty('--fx', `${focus.x.toFixed(1)}px`);
    stage.style.setProperty('--fy', `${focus.y.toFixed(1)}px`);
    stage.style.setProperty('--rx', `${((focus.w / 2) * k + 8).toFixed(1)}px`);
    stage.style.setProperty('--ry', `${((focus.h / 2) * k + 8).toFixed(1)}px`);
    blur *= clamp01(segT(p, 'enter') * 2.2); // nothing to defocus until the desk is in
    // The closing page fills the screen in the tail, so the lens blur fades out as Culture
    // rises in and is switched off: its full-screen backdrop-filter is costly to composite
    blur *= 1 - clamp01(segT(p, 'tail') / 0.2);
    const blurOff = blur < 0.001 ? 'hidden' : '';
    blurs.forEach((b) => { b.style.opacity = blur.toFixed(3); b.style.visibility = blurOff; });
    bokeh.style.opacity = (blur * 0.9).toFixed(3);
    bokeh.style.visibility = blurOff;
    bokehDrift.style.transform = `translate(${(-cam.cx * 0.03).toFixed(1)}px, ${(-cam.cy * 0.03).toFixed(1)}px)`;
  }

  const st = ScrollTrigger.create({
    trigger: sec,
    start: 'top top',
    end: () => `+=${window.innerHeight * (BASE_VH + TAIL_VH)}`,
    pin: true,
    invalidateOnRefresh: true,
    onRefresh: (self) => { layout(); render(self.progress); },
    onUpdate: (self) => render(self.progress),
  });

  // Paper heights depend on the web fonts and photos
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
  layout();
  render(st.progress || progress);
}
