// Act 03: Culture. A pinned bridge between the Origin archive and the festival chapters.
// The section overlaps the archive's last two screens: it scrolls up over the archive's closing
// page with only the sculpture's core visible, pins, and then (pin progress p):
//  0.01-0.16 colour field spreads from the centre with a coastline edge, over the closing page
//  0.04-0.24 sculpture unfolds (culture3d.js) | 0.16-0.34 "The heartbeat of CET" + CULTURE
//  0.36-0.80 photo cards stream up past the camera | 0.76-0.90 closing line
//  0.82-0.92 sculpture separates, the Dhwani ring comes face-on and fills the screen
//  0.92-1.00 the ring flies through the camera; the colour field opens inside its hole onto
//           Dhwani's postcard, which is pinned underneath (.is-after-culture in style.css)
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sm = (t, a, b) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

// Card lanes: x offset (fraction of viewport width), base tilt (deg)
const LANES = [[-0.26, -7], [0.24, 6], [-0.06, -3], [0.3, 8], [-0.32, 5], [0.08, -6]];
const CARD_START = 0.36, CARD_STEP = 0.04, CARD_LEN = 0.24;
// The archive stays pinned for one screen after this pin starts (of PIN_VH), so the colour
// must cover the screen by then
const PIN_VH = 6, RISE_END = 0.95 / PIN_VH;

export function initCulture({ ScrollTrigger, buildField, coastPath, reducedMotion }) {
  const sec = document.getElementById('culture');
  if (!sec) return;
  const stage = sec.querySelector('.culture-stage');
  const bg = sec.querySelector('.culture-bg');
  const eyebrow = sec.querySelector('.culture-eyebrow');
  const title = sec.querySelector('.culture-title > span');
  const head = sec.querySelector('.culture-head');
  const canvas = sec.querySelector('.culture-canvas');
  const cards = [...sec.querySelectorAll('.culture-card')];
  const close = sec.querySelector('.culture-close');
  const riseClip = sec.querySelector('#culture-rise-clip path');
  const archiveStage = document.querySelector('#origin-archive .archive-stage');

  // Split the title into letters for the rise
  const word = title.textContent;
  title.innerHTML = [...word].map((c) => `<span class="ch">${c}</span>`).join('');
  const letters = [...title.querySelectorAll('.ch')];

  if (reducedMotion) { sec.classList.add('is-static'); return; }

  // The sculpture module loads when the section gets close
  let sculpt = null, p = 0, active = false;
  const small = window.innerWidth < 768;
  const startSculpt = () => {
    if (sculpt) return;
    sculpt = { pending: true };
    import('./culture3d.js').then(({ initCulture3D }) => {
      sculpt = initCulture3D(canvas, { reducedMotion, small, onHole: setHole });
      sculpt.setActive(active);
      sculpt.setProgress(p);
    }).catch((err) => { console.warn('Culture sculpture failed', err); canvas.remove(); });
  };
  new IntersectionObserver((entries, io) => {
    if (entries.some((e) => e.isIntersecting)) { startSculpt(); io.disconnect(); }
  }, { rootMargin: '150% 0px' }).observe(sec);

  // The ring's hole: the colour field is masked out inside it, showing Dhwani underneath.
  // It opens as the ring turns face-on (where its hole is circular and centred)
  let holeDrawn = -1;
  function setHole(px, faceOn) {
    const r = Math.round(px * 0.94 * sm(faceOn, 0.9, 1));
    if (r === holeDrawn) return;
    holeDrawn = r;
    bg.classList.toggle('has-hole', r > 0);
    bg.style.setProperty('--hole', `${r}px`);
  }

  // Coastline layers: a field each, built on first use
  const coast = (clip, el, radial, seed) => {
    let field = null, drawn = -1;
    return {
      reset() { field = null; drawn = -1; },
      draw(q) {
        q = Math.round(q * 1200) / 1200;
        if (q === drawn) return;
        drawn = q;
        el.classList.toggle('is-done', q >= 0.998);
        if (q <= 0.002) { clip.setAttribute('d', 'M0 0Z'); return; }
        if (q >= 0.998) return;
        if (!field) field = buildField(stage.clientWidth, stage.clientHeight, seed, radial);
        clip.setAttribute('d', coastPath(field, field.max + 0.01 - q * (field.max - field.min + 0.02)));
      },
    };
  };
  // Colour spreads out from the sculpture
  const rise = coast(riseClip, bg, true, 47.3);

  function render(v) {
    p = v;
    if (sculpt && sculpt.setProgress) sculpt.setProgress(p);
    const vw = stage.clientWidth, vh = stage.clientHeight;

    // done by RISE_END, when the archive underneath unpins and scrolls away
    rise.draw(sm(p, 0.01, RISE_END));
    // Once the colour covers the screen the archive under it is hidden, so it is not painted
    if (archiveStage) archiveStage.style.visibility = bg.classList.contains('is-done') ? 'hidden' : '';

    eyebrow.style.opacity = (sm(p, 0.16, 0.22) * (1 - sm(p, 0.38, 0.44))).toFixed(3);
    letters.forEach((l, i) => {
      const t = sm(p, 0.18 + i * 0.016, 0.26 + i * 0.016);
      l.style.transform = `translateY(${((1 - t) * 105).toFixed(1)}%)`;
    });
    const out = sm(p, 0.4, 0.48);
    head.style.opacity = (1 - out).toFixed(3);
    head.style.transform = `scale(${(1 + out * 0.08).toFixed(4)})`;

    // Cards stream from below the screen to above it, each in its own lane
    cards.forEach((c, i) => {
      const t0 = CARD_START + i * CARD_STEP;
      const t = (p - t0) / CARD_LEN;
      if (t <= 0 || t >= 1) { c.style.visibility = 'hidden'; return; }
      c.style.visibility = 'visible';
      const [lx, rot] = LANES[i % LANES.length];
      const ch = c.offsetHeight || 360;
      const y = lerp(vh / 2 + ch, -(vh / 2 + ch), t);
      const x = lx * vw * (vw < 700 ? 0.7 : 1) + Math.sin(t * Math.PI) * (lx < 0 ? -20 : 20);
      const s = 0.92 + 0.16 * Math.sin(t * Math.PI);
      c.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(rot + (t - 0.5) * 6).toFixed(2)}deg) scale(${s.toFixed(3)})`;
    });

    const cl = sm(p, 0.76, 0.82) * (1 - sm(p, 0.86, 0.9));
    close.style.opacity = cl.toFixed(3);
    close.style.transform = `translateY(${((1 - sm(p, 0.76, 0.84)) * 24).toFixed(1)}px)`;

    // Without the sculpture (it failed to load) the hole simply opens over the last stretch
    if (!canvas.isConnected) setHole(sm(p, 0.92, 1) * Math.hypot(vw, vh), 1);
    sec.style.visibility = p >= 1 ? 'hidden' : '';
  }

  // At the end the ring's hole has opened past the screen corners onto Dhwani's pinned hero,
  // so Culture is hidden instead of scrolling away over it
  const st = ScrollTrigger.create({
    trigger: sec,
    start: 'top top',
    end: () => `+=${window.innerHeight * PIN_VH}`,
    pin: true,
    invalidateOnRefresh: true,
    onRefresh: (self) => { rise.reset(); render(self.progress); },
    onUpdate: (self) => render(self.progress),
  });
  // The sculpture animates from the moment the section starts rising in over the archive
  ScrollTrigger.create({
    trigger: sec,
    start: 'top bottom',
    end: () => `+=${window.innerHeight * PIN_VH}`,
    onToggle: (self) => { active = self.isActive; if (sculpt && sculpt.setActive) sculpt.setActive(active); },
  });
  render(st.progress);
}
