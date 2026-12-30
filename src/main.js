import { init, resize, tick, updateScene, renderer, scene, camera, isReady } from './scene.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initArchive } from './archive.js';
import { initCulture } from './culture.js';

gsap.registerPlugin(ScrollTrigger);

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = document.getElementById('hero-canvas');
init(canvas);
// Set once the visitor is past the opening (hero + achievement): the 3D backdrop is hidden and
// stops rendering, since every later section covers it or should not show it.
let heroSceneHidden = false;
function setHeroSceneHidden(v) {
  if (v === heroSceneHidden) return;
  heroSceneHidden = v;
  canvas.style.visibility = v ? 'hidden' : '';
}

// Hide preloader when scene is ready
const preloader = document.getElementById('preloader');
if (isReady) {
  preloader.classList.add('hidden');
}

// Check periodically if scene becomes ready (assets may load asynchronously)
let preloaderCheckCount = 0;
const preloaderCheckInterval = setInterval(() => {
  if (isReady) {
    preloader.classList.add('hidden');
    clearInterval(preloaderCheckInterval);
  }
  preloaderCheckCount++;
  // Stop checking after 100 attempts ( ~5 seconds at 50ms interval )
  if (preloaderCheckCount > 100) {
    clearInterval(preloaderCheckInterval);
  }
}, 50);

// Disable smooth scrolling and ScrollTrigger animations in reduced motion mode
if (prefersReducedMotion) {
  document.body.style.overflowY = 'auto';
}

const quoteEl = document.getElementById('hero-quote');
const titleEl = document.getElementById('hero-title');
const fadeOverlay = document.getElementById('fade-overlay');

const lenis = new Lenis({
  duration: prefersReducedMotion ? 0 : 1.2,
  easing: prefersReducedMotion ? undefined : (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  orientation: 'vertical',
  smoothWheel: !prefersReducedMotion,
  wheelMultiplier: 1,
  infinite: false,
});

lenis.on('scroll', (e) => {
  if (!prefersReducedMotion) {
    ScrollTrigger.update();
  }
});

// Opening sequence, driven by one section-local progress value (0 to 1):
//  0-10% space + quote | 10-20% quote fades, descent | 20-44% clouds |
//  40-92% the building is drawn as a wireframe and built up (see updateScene) | 90-97% title
function applyHero(p) {
  updateScene(p);

  const q = smoothstep(p, 0.1, 0.2, 0, 1);
  quoteEl.style.opacity = 1 - q;
  quoteEl.style.transform = `translateY(${-q * 24}px)`;

  const cueEl = document.getElementById('hero-cue');
  if (cueEl && !document.body.classList.contains('is-intro')) cueEl.style.opacity = 1 - smoothstep(p, 0, 0.06, 0, 1);

  const t = smoothstep(p, 0.9, 0.97, 0, 1);
  titleEl.style.opacity = t;
  titleEl.style.transform = `translateY(${(1 - t) * 28}px)`;

  fadeOverlay.style.opacity = 0;
}

if (prefersReducedMotion) {
  // Static final composition: no pin, no scrub
  document.body.classList.remove('is-intro');
  quoteEl.style.display = 'none';
  const waitForScene = setInterval(() => {
    if (isReady) {
      clearInterval(waitForScene);
      applyHero(1);
      document.getElementById('hero-cue').style.opacity = 0;
    }
  }, 50);
} else {
  const heroTrigger = ScrollTrigger.create({
    trigger: '.hero',
    start: 'top top',
    end: () => '+=' + window.innerHeight * 5.5,
    invalidateOnRefresh: true,
    pin: true,
    scrub: 0.3,
    onUpdate: (self) => applyHero(self.progress),
  });
  // Draw the opening frame immediately (ScrollTrigger only reports on scroll)
  applyHero(heroTrigger.progress);
}
// Created straight after the hero so its pin is measured in page order
initAchievement();
ScrollTrigger.refresh();

window.addEventListener('resize', () => {
  resize(window.innerWidth, window.innerHeight);
  ScrollTrigger.refresh();
});

/* ΓöÇΓöÇ Section scroll animations ΓöÇΓöÇ */

const scrollTriggerConfig = {
  trigger: '.section',
  start: 'top 85%',
  end: 'top 40%',
  scrub: 1,
};

document.querySelectorAll('.section').forEach((section) => {
  const image = section.querySelector('.section-image');
  const content = section.querySelector('.section-content');

  if (image) {
    gsap.from(image, {
      opacity: 0,
      y: 40,
      duration: prefersReducedMotion ? 0.01 : 1,
      ease: prefersReducedMotion ? undefined : 'power2.out',
      scrollTrigger: prefersReducedMotion ? {} : {
        trigger: section,
        start: 'top 85%',
        end: 'top 40%',
        scrub: 1,
      },
    });
  }

  if (content) {
    gsap.from(content, {
      opacity: 0,
      y: 40,
      duration: prefersReducedMotion ? 0.01 : 1,
      ease: prefersReducedMotion ? undefined : 'power2.out',
      scrollTrigger: prefersReducedMotion ? {} : {
        trigger: section,
        start: 'top 85%',
        end: 'top 40%',
        scrub: 1,
      },
    });
  }
});

/* ΓöÇΓöÇ Smooth scroll anchor links ΓöÇΓöÇ */

document.querySelectorAll('.footer-links a').forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const target = document.querySelector(link.getAttribute('href'));
    if (target) {
      if (prefersReducedMotion) {
        target.scrollIntoView({ behavior: 'instant' });
      } else {
        lenis.scrollTo(scrollTarget(target));
      }
    }
  });
});

let lastTime = 0;

function animate(time) {
  lenis.raf(time);

  try {
    const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0.016;
    lastTime = time;

    if (isReady && !heroSceneHidden) {
      tick(dt);
      renderer.render(scene, camera);
    }
  } catch (e) {
    console.error('animate error:', e);
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

function smoothstep(t, a, b, va, vb) {
  if (t <= a) return va;
  if (t >= b) return vb;
  const x = (t - a) / (b - a);
  const ease = x * x * (3 - 2 * x);
  return va + (vb - va) * ease;
}

// Sound Toggle
function toggleSound() {
  const btn = document.querySelector('.sound-toggle');
  if (!btn) return;
  
  const isOn = btn.classList.toggle('sound-on');
  localStorage.setItem('soundOn', isOn);
  
  const svg = btn.querySelector('svg');
  if (isOn) {
    svg.innerHTML = '<path d="M16.5 16.5l2.121-2.121L16.5 16.5M12 7l-4.5 4.5-1.421-1.421L12 7M19.653 19.653L18.28 18.28M7 12l4.5 4.5 1.421-1.421L7 12"/>';
  } else {
    svg.innerHTML = '<circle cx="12" cy="12" r="10"/><line x1="15" y1="5" x2="9" y2="19"/><line x1="9" y1="19" x2="15" y2="5"/>';
  }
}

// Initialize sound state on load
document.addEventListener('DOMContentLoaded', () => {
  const btn = document.querySelector('.sound-toggle');
  const saved = localStorage.getItem('soundOn') === 'true';
  if (saved && btn) {
    btn.classList.add('sound-on');
    const svg = btn.querySelector('svg');
    svg.innerHTML = '<path d="M16.5 16.5l2.121-2.121L16.5 16.5M12 7l-4.5 4.5-1.421-1.421L12 7M19.653 19.653L18.28 18.28M7 12l4.5 4.5 1.421-1.421L7 12"/>';
  }
});

// Progress Rail Animation
function initProgressRail() {
  const rail = document.querySelector('.progress-rail');
  if (!rail) return;
  
  window.addEventListener('scroll', () => {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollTop / scrollHeight;
    
    rail.style.background = `linear-gradient(to bottom, var(--gold) ${progress * 100}%, transparent ${progress * 100}%)`;
  });
}

initProgressRail();


// Drifting Mosaic Cards (M8)
function initDriftingMosaic() {
  // Respect reduced motion preference
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  
  const cards = document.querySelectorAll('.mosaic-image.parallax-image');
  if (!cards.length) return;
  
  let ticking = false;
  
  function update() {
    if (ticking) return;
    ticking = true;
    
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const windowHeight = window.innerHeight;
    
    cards.forEach(card => {
      const speed = parseFloat(card.getAttribute('data-speed')) || 1;
      // Measure the container, not the card, so the card's own transform does not feed back
      const rect = card.parentElement.getBoundingClientRect();
      const centerY = rect.top + rect.height / 2;
      const raw = (centerY - windowHeight / 2) * (speed - 0.6) * 0.12;
      const offset = Math.max(-48, Math.min(48, raw));

      card.style.transform = `translateY(${offset}px)`;
    });
    ticking = false;
  }
  
  function onScroll() {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        update();
        ticking = false;
      });
      ticking = true;
    }
  }
  
  window.addEventListener('scroll', onScroll, { passive: true });
  update();
  
  // Click to open story/lightbox (placeholder)
  cards.forEach(card => {
    card.addEventListener('click', () => {
      // Open story or lightbox - placeholder
      console.log('Open story for:', card.className);
    });
  });
}

initDriftingMosaic();

// Explore 3D Pill (M10)
function initExplore3DPill() {
  const pill = document.createElement('a');
  pill.className = 'explore-3d-pill';
  pill.href = '#';
  pill.innerHTML = `
    <div class="pill-icon">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
        <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
        <line x1="12" y1="22.08" x2="12" y2="12"/>
      </svg>
    </div>
    <div class="pill-text">
      <span class="pill-label">Explore</span>
      <span class="pill-title">Campus in 3D</span>
    </div>
    <div class="pill-thumb"></div>
  `;
  
  pill.addEventListener('click', (e) => {
    e.preventDefault();
    // Toggle fullscreen 3D scene
    toggleFullscreen3D();
  });
  
  document.body.appendChild(pill);
  
  // Load thumbnail image
  const thumb = pill.querySelector('.pill-thumb');
  const thumbImg = new Image();
  thumbImg.src = '/models/cet_campus.glb'; // placeholder
  thumbImg.onload = () => {
    thumb.style.backgroundImage = `url(${thumbImg.src})`;
    thumb.style.backgroundSize = 'cover';
    thumb.style.backgroundPosition = 'center';
  };
}

// Disabled: the overlay only drew placeholder text ("CET Campus 3D View"); no real viewer
// is built yet. Re-enable once initFullscreen3DScene loads /models/cet_campus.glb.
// initExplore3DPill();

// Toggle fullscreen 3D scene
function toggleFullscreen3D() {
  const existing = document.querySelector('.fullscreen-3d');
  if (existing) {
    existing.remove();
    document.body.style.overflow = '';
    return;
  }
  
  const overlay = document.createElement('div');
  overlay.className = 'fullscreen-3d';
  overlay.innerHTML = `
    <div class="fullscreen-3d-close" aria-label="Close 3D view">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <line x1="18" y1="6" x2="6" y2="18"/>
        <line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
    </div>
    <canvas id="fullscreen-3d-canvas"></canvas>
  `;
  
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  
  // Close button
  overlay.querySelector('.fullscreen-3d-close').addEventListener('click', () => {
    overlay.remove();
    document.body.style.overflow = '';
  });
  
  // ESC to close
  function onEsc(e) {
    if (e.key === 'Escape') {
      overlay.remove();
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onEsc);
    }
  }
  document.addEventListener('keydown', onEsc);
  
  // Initialize Three.js scene for fullscreen
  initFullscreen3DScene(overlay.querySelector('#fullscreen-3d-canvas'));
}

function initFullscreen3DScene(canvas) {
  if (!canvas) return;
  
  // Use existing Three.js setup from scene.js
  // This is a placeholder - would integrate with existing scene.js
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  
  // Simple placeholder - in production would init Three.js here
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  
  function draw() {
    ctx.fillStyle = '#0B0D12';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw something to indicate 3D view
    ctx.fillStyle = 'rgba(201, 214, 232, 0.3)';
    ctx.font = '2rem Akira Expanded, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CET Campus 3D View', canvas.width / 2, canvas.height / 2);
    
    if (document.querySelector('.fullscreen-3d')) {
      requestAnimationFrame(draw);
    }
  }
  draw();
  
  window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  });
}


// Welcome Section Scroll Animation (M4-M7)
// Scrubbed by scroll position across the pinned 300vh section:
//  5-45%  Kerala rises into place (--rise), the headline turns paper where it passes behind
//  50-75% the blue grain field takes over and the whole headline turns paper (--fill)
function initWelcomeAnimation() {
  const welcome = document.querySelector('.welcome');
  const inner = welcome && welcome.querySelector('.welcome-inner');
  if (!inner) return;

  if (prefersReducedMotion) {
    inner.style.setProperty('--rise', '1');
    inner.style.setProperty('--fill', '1');
    return;
  }

  function update() {
    const rect = welcome.getBoundingClientRect();
    // 0 when the section's top reaches the top of the viewport, 1 when its end reaches the bottom
    const p = -rect.top / Math.max(1, rect.height - window.innerHeight);
    inner.style.setProperty('--rise', smoothstep(p, 0.05, 0.45, 0, 1).toFixed(4));
    inner.style.setProperty('--fill', smoothstep(p, 0.5, 0.75, 0, 1).toFixed(4));
  }

  window.addEventListener('scroll', () => window.requestAnimationFrame(update), { passive: true });
  window.addEventListener('resize', update);
  update();
}

initWelcomeAnimation();

// Placeholder story lists per chapter (titles to be confirmed with the college)
const chapterStories = {
  'chapter-01': ['The founding, 3 July 1939', 'The first home', 'The move to Sreekariyam', 'New departments', 'CET today'],
  'chapter-02': ['Pro shows', 'Choreo Night', 'Rangam short films', 'Spotlight', 'The flea market'],
  'chapter-03': ['A flagship competition', 'A workshop', 'The project showcase', 'The build crew', 'Photo wall'],
  'chapter-04': ['Welcoming the freshers', 'Interdepartmental competitions', 'Cultural performances', 'Technical challenges', 'Sports and creative events'],
  'chapter-05': ['Art', 'Music', 'Dance', 'Theatre', 'Creative expression'],
};

// Placeholder photos for the story slides (same stock set the rest of the page uses; swap for real CET photography)
const storyPhotoPool = [
  'photo-1541339907198-e08756dedf3f', 'photo-1562774053-701939374585', 'photo-1519389950473-47ba0277781c',
  'photo-1492684223066-81342ee5ff30', 'photo-1514525253161-7a46d19cd819', 'photo-1459749411175-04bf5292ceea',
  'photo-1516321318423-f06f85e504b3', 'photo-1581091226825-a6a2a5aee158',
];
const storyPhoto = (n, w, h) => `https://images.unsplash.com/${storyPhotoPool[n % storyPhotoPool.length]}?w=${w}&h=${h}&fit=crop`;

// Real CET photos (Wikimedia Commons, see public/images/cet/CREDITS.md). Stock photos fill the rest.
const PHOTO_CREDITS = {
  'maharaja-1931': 'Maharaja Sree Chithira Thirunal at his 1931 investiture, unknown photographer, public domain',
  'old-main-building': 'Akhilan, CC BY-SA 3.0',
  'old-building': 'Akhilan, CC BY-SA 3.0',
  'old-campus': 'Akhilan, CC BY-SA 3.0',
  'old-mechanical-lab': 'Akhilan, CC BY-SA 3.0',
  'old-electrical-lab': 'Akhilan, CC BY-SA 3.0',
  'main-building': 'Akhilan, CC BY-SA 4.0',
  'mca-building': 'Akhilan, CC BY-SA 4.0',
  'cse-building': 'Athulvis, CC BY-SA 3.0',
  'main-block': 'Nandukrishna T Ajith, CC0',
  'school-of-management': 'Nandukrishna T Ajith, CC0',
};
const localStoryPhotos = {
  'chapter-01': ['maharaja-1931', 'old-main-building', 'main-building', 'cse-building', 'main-block'],
  // Dhwani: photos from the Dhwani '24 site (dhwani.1dot6.studio)
  'chapter-02': ['pro-show', 'singer-lights', 'crowd', 'spotlight-duo', 'flea-market'].map((n) => `/images/pending/dhwani/photos/${n}.webp`),
  // Drishti: press photos (The New Indian Express) and RoboCET x Drishti '26 posters
  'chapter-03': ['sophia-2022.jpg', 'fpga-workshop.jpg', 'robosoccer.jpg', 'robowar-8kg.jpg', 'panel-2024.jpg'].map((n) => `/images/pending/drishti/${n}`),
};
function storyImg(chapterId, i, size) {
  const local = (localStoryPhotos[chapterId] || [])[i];
  if (local && local.startsWith('/')) return local;
  if (local) return `/images/cet/${local}${size === 'sm' ? '-sm' : ''}.jpg`;
  const n = Object.keys(chapterStories).indexOf(chapterId) * 2 + i;
  return size === 'sm' ? storyPhoto(n, 160, 120) : storyPhoto(n, 1600, 1000);
}
function storyCredit(chapterId, i) {
  const local = (localStoryPhotos[chapterId] || [])[i];
  if (local && /\/drishti\/(sophia|panel)/.test(local)) return 'Photo: The New Indian Express';
  if (local && local.startsWith('/images/pending/drishti/')) return "Artwork: RoboCET x Drishti '26";
  if (local && local.startsWith('/images/pending/dhwani/photos/')) return "Photo: Dhwani '24";
  if (local && local.startsWith('/')) return 'Artwork: Dhwani 26';
  return local ? `Photo: ${PHOTO_CREDITS[local]}, via Wikimedia Commons` : 'Placeholder photo';
}

const pad2 = (n) => String(n).padStart(2, '0');

function buildChapterStories() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  Object.entries(chapterStories).forEach(([id, titles], chapterIndex) => {
    const chapter = document.getElementById(id);
    const root = chapter && chapter.querySelector('.chapter-story-carousel');
    if (!root || root.dataset.built) return;
    root.dataset.built = 'true';
    const chapterName = chapter.dataset.subnav || '';
    const total = titles.length;
    const prevBtn = root.querySelector('.story-carousel-nav.prev');
    const nextBtn = root.querySelector('.story-carousel-nav.next');
    root.querySelectorAll('.story-carousel-inner, .story-carousel-dots').forEach((el) => el.remove());
    root.setAttribute('aria-roledescription', 'carousel');
    root.setAttribute('aria-label', `${chapterName} stories`);

    const head = document.createElement('div');
    head.className = 'sc-head';
    head.innerHTML = `<p class="sc-kicker">Stories from ${chapterName}</p>
      <p class="sc-count" aria-hidden="true"><span class="sc-count-now">01</span> / ${pad2(total)}</p>`;

    const stage = document.createElement('div');
    stage.className = 'sc-stage';
    stage.setAttribute('aria-live', 'polite');

    const thumbs = document.createElement('div');
    thumbs.className = 'sc-thumbs';
    thumbs.setAttribute('role', 'tablist');
    thumbs.setAttribute('aria-label', 'Choose a story');

    const slides = [];
    const tabs = [];
    titles.forEach((title, i) => {
      const slide = document.createElement('article');
      slide.className = 'sc-slide';
      slide.id = `${id}-story-${i + 1}`;
      slide.setAttribute('role', 'tabpanel');
      slide.setAttribute('aria-roledescription', 'slide');
      slide.setAttribute('aria-label', `${i + 1} of ${total}`);
      slide.innerHTML = `
        <div class="sc-photo"><img src="${storyImg(id, i, 'lg')}" alt="" loading="lazy" decoding="async" width="1200" height="900"></div>
        <div class="sc-copy">
          <p class="sc-label"><span>Story</span><b>${pad2(i + 1)}</b></p>
          <h3 class="sc-title">${title}</h3>
          <button type="button" class="sc-read">Read story <span aria-hidden="true">&rarr;</span></button>
        </div>`;
      slide.querySelector('.sc-read').addEventListener('click', () => openStoryScreen(id, i));
      stage.appendChild(slide);
      slides.push(slide);

      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'sc-thumb';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', slide.id);
      tab.innerHTML = `<img src="${storyImg(id, i, 'sm')}" alt="" loading="lazy" width="160" height="120">
        <span class="sc-thumb-num">${pad2(i + 1)}</span><span class="sc-thumb-title">${title}</span>`;
      tab.addEventListener('click', () => go(i));
      thumbs.appendChild(tab);
      tabs.push(tab);
    });

    const controls = document.createElement('div');
    controls.className = 'sc-controls';
    controls.appendChild(thumbs);

    // Full-bleed card: segment progress on top, diamond prev/next at the sides
    const card = document.createElement('div');
    card.className = 'sc-card';
    const segs = document.createElement('div');
    segs.className = 'sc-segs';
    segs.setAttribute('aria-hidden', 'true');
    segs.innerHTML = titles.map(() => '<span></span>').join('');
    if (prevBtn) { prevBtn.classList.add('sc-diamond'); prevBtn.innerHTML = '<i aria-hidden="true">&larr;</i><span>Prev. story</span>'; }
    if (nextBtn) { nextBtn.classList.add('sc-diamond'); nextBtn.innerHTML = '<span>Next story</span><i aria-hidden="true">&rarr;</i>'; }
    card.append(stage, segs);
    if (prevBtn) card.appendChild(prevBtn);
    if (nextBtn) card.appendChild(nextBtn);
    root.append(head, card, controls);

    let current = -1;
    const countNow = head.querySelector('.sc-count-now');
    const segEls = [...segs.querySelectorAll('span')];
    const landMode = !reduceMotion;
    if (landMode) root.classList.add('sc-land-mode');

    // ── Landmass transition ──
    // Same coastline as the chapter collage: the next story spreads over the current one as
    // land rising from a falling sea level (islands ahead of the coast, lakes left inside it),
    // traced with marching squares into an SVG clip path. The land grows out from the centre
    // of the card towards the edges. The old story stays put underneath.
    const clipId = `sc-land-${chapterIndex}`;
    const landSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    landSvg.setAttribute('class', 'sc-land');
    landSvg.setAttribute('aria-hidden', 'true');
    landSvg.innerHTML = `<defs><clipPath id="${clipId}" clipPathUnits="userSpaceOnUse" clip-rule="evenodd"><path clip-rule="evenodd"/></clipPath></defs>`;
    const landPath = landSvg.querySelector('path');
    stage.appendChild(landSvg);
    let field = null, fieldKey = '', landing = null;
    // The height field is cached per card size (building it takes a few tens of ms)
    const getField = () => {
      const w = stage.clientWidth, h = stage.clientHeight, key = `${w}x${h}`;
      if (!field || fieldKey !== key) { field = buildField(w, h, 23.7 + chapterIndex * 9.1, true); fieldKey = key; }
      return field;
    };
    function land(toSlide, fromSlide, d) {
      if (landing) landing.progress(1);
      const F = getField();
      fromSlide.classList.add('is-under');
      const s = { t: 0 };
      const draw = () => {
        const level = F.max + 0.01 - s.t * (F.max - F.min + 0.02);
        landPath.setAttribute('d', s.t <= 0.002 ? 'M0 0Z' : coastPath(F, level));
      };
      draw();
      toSlide.style.clipPath = `url(#${clipId})`;
      landing = gsap.to(s, {
        t: 1, duration: 1.4, ease: 'power1.inOut', onUpdate: draw,
        onComplete: () => {
          toSlide.style.clipPath = '';
          fromSlide.classList.remove('is-under');
          landing = null;
        },
      });
    }

    // ── Autoplay ──
    // Stories move on by themselves every few seconds while the card is on screen. They pause
    // on hover or keyboard focus, while a story is open, in a background tab, or with the pause
    // button; reduced motion turns autoplay off.
    const AUTO_S = 7;
    let timer = null, hovered = false, focused = false, inView = false, userPaused = false;
    const storyScreenEl = document.getElementById('story-screen');
    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'sc-play';
    if (!reduceMotion) head.appendChild(playBtn);
    const canRun = () => !reduceMotion && !userPaused && inView && !hovered && !focused
      && !document.hidden && (!storyScreenEl || storyScreenEl.hidden);
    function syncPlay() {
      playBtn.setAttribute('aria-pressed', String(userPaused));
      playBtn.setAttribute('aria-label', userPaused ? 'Play stories automatically' : 'Pause automatic stories');
      playBtn.innerHTML = userPaused
        ? '<span aria-hidden="true">&#9654;</span> Play'
        : '<span aria-hidden="true">&#10074;&#10074;</span> Pause';
      if (!timer) return;
      if (canRun()) timer.resume(); else timer.pause();
    }
    function restartTimer() {
      if (reduceMotion) return;
      if (timer) timer.kill();
      const seg = segEls[current];
      seg.style.setProperty('--fill', 0);
      timer = gsap.to(seg, {
        '--fill': 1, duration: AUTO_S, ease: 'none', paused: true,
        onComplete: () => go(current + 1, 1, true),
      });
      syncPlay();
    }

    // Keep the active thumbnail in view by scrolling the strip sideways only (never the page)
    const centreTab = (tab) => {
      const tr = tab.getBoundingClientRect(), sr = thumbs.getBoundingClientRect();
      const left = thumbs.scrollLeft + (tr.left - sr.left) - (thumbs.clientWidth - tr.width) / 2;
      thumbs.scrollTo({ left, behavior: reduceMotion ? 'auto' : 'smooth' });
    };

    function go(n, dir, auto = false) {
      n = (n + total) % total;
      if (n === current) return;
      const d = dir || (n > current ? 1 : -1);
      root.style.setProperty('--sc-dir', d);
      // Automatic changes are not announced; ones the visitor asks for are
      stage.setAttribute('aria-live', auto ? 'off' : 'polite');
      if (landMode && current >= 0) land(slides[n], slides[current], d);
      slides.forEach((s, k) => {
        const on = k === n;
        s.classList.toggle('is-active', on);
        s.classList.toggle('is-leaving', !landMode && k === current && !on);
        s.toggleAttribute('inert', !on);
        s.setAttribute('aria-hidden', String(!on));
      });
      tabs.forEach((t, k) => {
        t.setAttribute('aria-selected', String(k === n));
        t.tabIndex = k === n ? 0 : -1;
      });
      if (current >= 0) centreTab(tabs[n]);
      countNow.textContent = pad2(n + 1);
      segEls.forEach((s, k) => {
        s.classList.toggle('is-on', reduceMotion ? k <= n : k < n);
        s.classList.toggle('is-current', !reduceMotion && k === n);
        if (k !== n) s.style.removeProperty('--fill');
      });
      current = n;
      restartTimer();
    }
    go(0);

    if (!reduceMotion) {
      playBtn.addEventListener('click', () => { userPaused = !userPaused; syncPlay(); });
      card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovered = true; syncPlay(); } });
      card.addEventListener('pointerleave', () => { hovered = false; syncPlay(); });
      root.addEventListener('focusin', (e) => { if (e.target !== playBtn) { focused = true; syncPlay(); } });
      root.addEventListener('focusout', (e) => {
        if (!root.contains(e.relatedTarget) || e.relatedTarget === playBtn) { focused = false; syncPlay(); }
      });
      document.addEventListener('visibilitychange', syncPlay);
      if (storyScreenEl) new MutationObserver(syncPlay).observe(storyScreenEl, { attributes: true, attributeFilter: ['hidden'] });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((es) => {
          inView = es[es.length - 1].isIntersecting;
          // Build the coastline field while idle, so the first change doesn't stall
          if (inView && !field) (window.requestIdleCallback || ((fn) => setTimeout(fn, 200)))(() => getField());
          syncPlay();
        }, { threshold: 0.5 }).observe(card);
      }
    }

    prevBtn && prevBtn.addEventListener('click', () => go(current - 1, -1));
    nextBtn && nextBtn.addEventListener('click', () => go(current + 1, 1));

    root.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      go(current + (e.key === 'ArrowRight' ? 1 : -1), e.key === 'ArrowRight' ? 1 : -1);
      if (thumbs.contains(document.activeElement)) tabs[current].focus();
    });

    // Swipe on the stage (horizontal drags only; vertical scrolling is left alone)
    let sx = null, sy = 0;
    stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    stage.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    });
    stage.addEventListener('pointercancel', () => { sx = null; });
  });
}

buildChapterStories();

// Story Screen (M12-M13): opens the story clicked in a chapter carousel.
// Copy is paraphrased from the sources in content/history.md and content/dhwani.md.
const storyBodies = {
  'chapter-01': [
    'On 3 July 1939 the first classes met at the first engineering college in Travancore, during the reign of Maharaja Sri Chithira Thirunal Balarama Varma. CET began as a constituent college of Travancore University, with 21 students each in degree and diploma courses in Civil, Mechanical and Electrical Engineering. The college still marks 3 July as Inception Day.',
    "CET's first home was the former office and bungalow of the Chief Engineer, the building that now houses the Post Master General's office near the Planetarium. Its first principal was Maj. T. H. Mathewman. In the late 1950s, after the Directorate of Technical Education was set up, the college came under the Government of Kerala.",
    'In 1960 the college moved to its present campus at Sreekariyam, now 80 acres. Postgraduate study had already begun: the first M.Tech courses, in Structural, Geotechnical and Hydraulics Engineering, started in 1958.',
    "The Sreekariyam years brought new disciplines. Architecture education in Kerala began at CET in 1964, and Electronics and Communication followed in 1964-65 with 33 students. In 1984 CET started Kerala's first B.Tech in Computer Science. A part-time MBA began in 1985 and went full-time in 2000.",
    'CET is owned by the Government of Kerala and affiliated to APJ Abdul Kalam Technological University. Eight departments offer nine undergraduate and 29 postgraduate programmes, plus MBA, MCA and PhD, to about 5,000 students. All B.Tech programmes are NBA-accredited, and in NIRF 2025 CET ranked 15th in Architecture.',
  ],
  'chapter-02': [
    'Each Dhwani builds to its pro shows, the headline concerts that close the festival. The 2022 edition brought singer Jonita Gandhi, the Kozhikode band Pagli and the Portugal-based duo DJ KEVU, who played their first show in Kerala.',
    "Choreo Night is Dhwani's dance night. It shares the line-up with dance battles, a fashion show and a persona contest.",
    "Rangam is Dhwani's short-film festival. It runs alongside the literary contests and art competitions.",
    "Spotlight is Dhwani's stage for stand-up comedy, illusion and mentalism. In 2022 it featured comedians Nirmal Pillai and Abhishek Kumar and the mentalist Narpath Raman.",
    "Dhwani's flea market fills the campus with stalls. In 2022 it had 25, including products made by autistic members of the NGO H2O. Some Dhwani events are open to the public, so the festival reaches well beyond CET.",
  ],
};
const STORY_PENDING = 'This story is still being written. It will be added once the details are confirmed with the college.';

let storyChapter = 'chapter-01';
let currentStoryIndex = 0;
let storyOpener = null;

const storyList = (chapterId) => (chapterStories[chapterId] || []).map((title, i) => ({
  title,
  body: (storyBodies[chapterId] || [])[i] || STORY_PENDING,
  img: storyImg(chapterId, i, 'lg'),
  thumb: storyImg(chapterId, i, 'sm'),
  credit: storyCredit(chapterId, i),
}));

function initStoryScreen() {
  const storyScreen = document.getElementById('story-screen');
  if (!storyScreen) return;
  storyScreen.setAttribute('data-lenis-prevent', ''); // let the overlay scroll natively
  storyScreen.setAttribute('role', 'dialog');
  storyScreen.setAttribute('aria-modal', 'true');
  storyScreen.setAttribute('aria-labelledby', 'story-title');

  document.querySelector('.story-screen-close')?.addEventListener('click', closeStoryScreen);
  document.querySelector('.story-nav-diamond-btn.prev')?.addEventListener('click', () => navigateStory(-1));
  document.querySelector('.story-nav-diamond-btn.next')?.addEventListener('click', () => navigateStory(1));

  document.addEventListener('keydown', (e) => {
    if (storyScreen.hidden) return;
    if (e.key === 'Escape') closeStoryScreen();
    if (e.key === 'ArrowLeft') navigateStory(-1);
    if (e.key === 'ArrowRight') navigateStory(1);
  });
}

function openStoryScreen(chapterId, index) {
  storyChapter = chapterId;
  currentStoryIndex = index;
  storyOpener = document.activeElement;
  updateStoryScreen();
  const screen = document.getElementById('story-screen');
  screen.hidden = false;
  screen.scrollTop = 0;
  document.body.style.overflow = 'hidden';
  lenis.stop();
  document.querySelector('.story-screen-close')?.focus();
}

function closeStoryScreen() {
  document.getElementById('story-screen').hidden = true;
  document.body.style.overflow = '';
  lenis.start();
  if (storyOpener && storyOpener.focus) storyOpener.focus();
}

function navigateStory(direction) {
  const total = storyList(storyChapter).length;
  if (!total) return;
  currentStoryIndex = (currentStoryIndex + direction + total) % total;
  updateStoryScreen();
}

function updateStoryScreen() {
  const list = storyList(storyChapter);
  const story = list[currentStoryIndex];
  if (!story) return;
  const chapterName = document.getElementById(storyChapter)?.dataset.subnav || '';
  document.getElementById('story-title').textContent = story.title;
  document.getElementById('story-number').textContent = String(currentStoryIndex + 1).padStart(2, '0');
  const kicker = document.getElementById('story-kicker');
  if (kicker) kicker.textContent = `${chapterName} · Story ${currentStoryIndex + 1} of ${list.length}`;
  const body = document.getElementById('story-body');
  if (body) {
    body.textContent = story.body;
    body.classList.toggle('is-pending', story.body === STORY_PENDING);
  }
  const heroImg = document.getElementById('story-hero-img');
  if (heroImg) {
    heroImg.src = story.img;
    heroImg.alt = '';
  }
  const credit = document.getElementById('story-credit');
  if (credit) credit.textContent = story.credit;
  renderTrailStops(list);
}

// Bottom strip: one stop per story in the open chapter
function renderTrailStops(list) {
  const container = document.getElementById('trail-stops');
  if (!container) return;
  container.innerHTML = '';
  list.forEach((story, index) => {
    const stopEl = document.createElement('button');
    stopEl.type = 'button';
    stopEl.className = 'trail-stop' + (index === currentStoryIndex ? ' active' : '');
    stopEl.setAttribute('aria-label', `Story ${index + 1}: ${story.title}`);
    if (index === currentStoryIndex) stopEl.setAttribute('aria-current', 'true');
    const img = document.createElement('img');
    img.src = story.thumb;
    img.alt = '';
    stopEl.appendChild(img);
    stopEl.addEventListener('click', () => { currentStoryIndex = index; updateStoryScreen(); });
    container.appendChild(stopEl);
  });
}
// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', initStoryScreen);


// Chapter heroes
// Dhwani is pulled up under the end of Culture (.is-after-culture in style.css), so its top is
// still covered by Culture. Scroll targets on that chapter or its hero land where Culture ends.
// Returns the target unchanged otherwise (an element or selector, as lenis.scrollTo takes).
function scrollTarget(t) {
  const el = typeof t === 'string' ? document.querySelector(t) : t;
  const ch = el && el.closest && el.closest('.is-after-culture');
  if (!ch || (el !== ch && el !== ch.querySelector('[data-chapter-hero]'))) return t;
  const covered = -parseFloat(getComputedStyle(ch).marginTop) - window.innerHeight;
  return el.getBoundingClientRect().top + window.scrollY + Math.max(0, covered);
}

// Chapter switch: clicking prev/next pulls back to a tilted strip of chapter postcards on the
// chapter's dark tone, slides along it to the target, then drops back in on the target hero.
let chapterSwitching = false;

function switchChapter(fromHero, toHero) {
  const heroes = [...document.querySelectorAll('[data-chapter-hero]')];
  const from = heroes.indexOf(fromHero);
  const to = heroes.indexOf(toHero);
  const heroTop = (h) => { const t = scrollTarget(h); return t === h ? h.getBoundingClientRect().top + window.scrollY : t; };
  const focusTarget = () => toHero.querySelector('.chapter-hero-name')?.focus({ preventScroll: true });

  if (prefersReducedMotion || chapterSwitching || from < 0 || to < 0) {
    if (!chapterSwitching) { lenis.scrollTo(heroTop(toHero), { immediate: true, force: true }); focusTarget(); }
    return;
  }
  chapterSwitching = true;
  lenis.stop();

  const srcCard = fromHero.querySelector('.chapter-hero-card');
  const bg = getComputedStyle(toHero.closest('.chapter')).getPropertyValue('--trail-bg').trim() || '#2a1d12';

  const overlay = document.createElement('div');
  overlay.className = 'chapter-switch';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.setProperty('--switch-bg', bg);
  const track = document.createElement('div');
  track.className = 'chapter-switch-track';
  overlay.appendChild(track);

  // Postcards are copies of each chapter's hero card, without the links, styled like the original
  const cards = heroes.map((h) => {
    const src = h.querySelector('.chapter-hero-card');
    const c = src.cloneNode(true);
    c.removeAttribute('style');
    c.style.borderColor = getComputedStyle(src).borderTopColor;
    c.querySelectorAll('.chapter-hero-edge, .chapter-hero-3d').forEach((el) => el.remove());
    const name = src.querySelector('.chapter-hero-name');
    const cName = c.querySelector('.chapter-hero-name');
    if (name && cName) {
      const cs = getComputedStyle(name);
      Object.assign(cName.style, { color: cs.color, textShadow: cs.textShadow });
    }
    c.querySelector('.chapter-hero-name')?.removeAttribute('id');
    track.appendChild(c);
    // Cloned hero videos keep playing while the strip slides
    if (!prefersReducedMotion) {
      c.querySelectorAll('video').forEach((v) => { v.muted = true; v.play().catch(() => {}); });
    }
    return c;
  });
  document.body.appendChild(overlay);

  // One state drives every card: position along the strip, zoom and strip angle
  const s = {
    pos: from,
    scale: gsap.getProperty(srcCard, 'scale') || 0.84,
    rot: gsap.getProperty(srcCard, 'rotation') || -5,
  };
  const render = () => {
    const gap = window.innerWidth * s.scale * 1.12;
    track.style.transform = `rotate(${s.rot}deg)`;
    cards.forEach((c, i) => gsap.set(c, { x: (i - s.pos) * gap, scale: s.scale }));
  };
  render();

  const land = () => {
    // Jump under the overlay, then let the target hero's scroll tweens settle instantly
    lenis.scrollTo(heroTop(toHero), { immediate: true, force: true });
    ScrollTrigger.update();
    (toHero._heroTriggers || []).forEach((st) => st.getTween?.()?.progress(1));
  };

  return gsap.timeline({
    onUpdate: render,
    onComplete: () => {
      overlay.remove();
      lenis.start();
      chapterSwitching = false;
      focusTarget();
    },
  })
    .fromTo(overlay, { '--switch-bg-a': 0 }, { '--switch-bg-a': 1, duration: 0.35, ease: 'power1.out' }, 0)
    .to(s, { scale: 0.5, rot: -8, duration: 0.55, ease: 'power2.inOut' }, 0)
    .to(s, { pos: to, duration: 0.9, ease: 'power3.inOut' }, 0.45)
    .call(land, null, 1.1)
    .to(s, { scale: 0.84, rot: -5, duration: 0.6, ease: 'power2.inOut' }, 1.3)
    .to(overlay, { '--switch-bg-a': 0, duration: 0.35, ease: 'power1.in' }, 1.7)
    .to(overlay, { opacity: 0, duration: 0.12 }, 2.05);
}

function initChapterHeroes() {
  document.querySelectorAll('[data-chapter-hero]').forEach((hero) => {
    // Prev/next edges run the postcard-strip transition to the linked chapter's hero
    hero.querySelectorAll('.chapter-hero-edge').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.querySelector(a.getAttribute('href'));
        const toHero = target?.querySelector('[data-chapter-hero]');
        if (toHero) switchChapter(hero, toHero);
        else if (target) lenis.scrollTo(scrollTarget(target), { duration: prefersReducedMotion ? 0 : 1.6 });
      });
    });
    const name = hero.querySelector('.chapter-hero-name');
    if (name && !name.hasAttribute('tabindex')) name.setAttribute('tabindex', '-1');

    const card = hero.querySelector('.chapter-hero-card');
    // Prev/next labels ride on the card so they tilt with it, like a printed postcard
    hero.querySelectorAll('.chapter-hero-edge').forEach((a) => card.appendChild(a));

    if (prefersReducedMotion) return;

    const edges = card.querySelectorAll('.chapter-hero-edge');
    const cue = hero.querySelector('.chapter-hero-cue');
    gsap.set(card, { yPercent: 0, scale: 0.84, rotation: -5, borderRadius: 10 });
    gsap.set(edges, { opacity: 0 });
    // Portal arrival (after Culture): the postcard is already in place, pinned under Culture,
    // and first shows through the Dhwani ring's hole. It leans in over the pin
    if (hero.dataset.arrive === 'portal') {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom bottom', scrub: 1 },
      });
      tl.fromTo(card, { scale: 0.84, rotation: -5 }, { scale: 0.95, rotation: -3, duration: 1, ease: 'sine.inOut' }, 0)
        .to(edges, { opacity: 1, duration: 0.2 }, 0.4)
        .to(cue, { opacity: 0, duration: 0.15 }, 0.75);
      hero._heroTriggers = [tl.scrollTrigger];
      return;
    }
    // Arrival: the postcard rises from below the fold, tilted, over the contour paper
    const arrive = gsap.fromTo(card, { yPercent: 55, rotation: -8 }, {
      yPercent: 0, rotation: -5, ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top bottom', end: 'top top', scrub: 0.6 },
    });
    // Pinned: it leans in and grows towards the reader, and the chapter links appear on it
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
    });
    tl.fromTo(card, { scale: 0.84, rotation: -5 }, { scale: 0.95, rotation: -3, duration: 1, immediateRender: false }, 0)
      .to(edges, { opacity: 1, duration: 0.25 }, 0.2)
      .to(cue, { opacity: 0, duration: 0.15 }, 0.6);
    hero._heroTriggers = [arrive.scrollTrigger, tl.scrollTrigger];
  });
}

initChapterHeroes();

// Festival chapter objects (chapter3d.js): the module loads when a hero comes within two
// screens, so the opening pages never pay for it
function initChapterObjects() {
  const heroes = document.querySelectorAll('[data-chapter-hero][data-object]');
  if (prefersReducedMotion || !heroes.length || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      import('./chapter3d.js')
        .then(({ initChapterObject }) => initChapterObject(e.target, { reducedMotion: prefersReducedMotion }))
        .catch((err) => console.warn('Chapter object failed to load', err));
    });
  }, { rootMargin: '200% 0px' });
  heroes.forEach((h) => io.observe(h));
}
initChapterObjects();

// Chapter collage reveal: the section first shows as paper with a brown headline, then the
// chapter colour tears up from the bottom over it (the cream headline and photos live in the
// colour layer, so the text swaps colour along the torn edge). The collage section itself
// becomes the colour layer, wrapped in a tall sticky stage that drives the scroll.
// ── Landmass geometry ──
// Each chapter gets a height field: a top-to-bottom ramp plus domain-warped fractal noise.
// The colour layer is clipped to the part of the field above a "sea level" that drops as you
// scroll, so the colour rises from the bottom with a map-like coastline: islands of colour
// ahead of the main mass, paper lakes left inside it, and ragged fine detail. The coastline
// is traced each frame with marching squares and handed to an SVG clipPath (even-odd fill,
// so lakes become holes).
const SVGNS = 'http://www.w3.org/2000/svg';
// Function declarations (hoisted): initAchievement() can draw a coastline while the module is
// still initialising, before this point has run, when the page reloads scrolled past the hero
function hash2(x, y) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, smooth) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  if (smooth) { fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); }
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy) * 2 - 1;
}
// Fractal noise in roughly [-1, 1]. Coarse octaves are smooth; fine ones use linear
// interpolation so the smallest coast detail is angular, like torn print.
function fbm(x, y, octaves) {
  let sum = 0, amp = 1, norm = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise(x * f + o * 31.7, y * f - o * 17.3, o < 3);
    norm += amp; amp *= 0.6; f *= 2.03;
  }
  return sum / norm;
}
// `radial`: land grows out from the centre instead of rising from the bottom edge.
function buildField(w, h, seed, radial = false) {
  const halfDiag = Math.hypot(w, h) / 2;
  const step = Math.max(4, Math.round(w / 300));
  const nx = Math.ceil(w / step) + 1, ny = Math.ceil(h / step) + 1;
  const sc = Math.min(280, Math.max(130, w * 0.18)); // size of the biggest landforms, px
  const f = new Float32Array(nx * ny);
  let min = Infinity, max = -Infinity;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const u = (i * step) / sc, v = (j * step) / sc;
      const wx = fbm(u * 0.6 + seed + 5.2, v * 0.6, 3), wy = fbm(u * 0.6 - 3.1, v * 0.6 + seed, 3);
      const n = fbm(u + wx * 0.6 + seed, v + wy * 0.6 - seed, 7);
      const base = radial
        ? 1 - Math.hypot(i * step - w / 2, j * step - h / 2) / halfDiag
        : (j * step) / h;
      const val = base + 0.5 * n;
      f[j * nx + i] = val;
      if (val < min) min = val;
      if (val > max) max = val;
    }
  }
  const PX = nx + 2, PY = ny + 2, K = PX * PY * 2;
  return {
    f, nx, ny, step, min, max, PX, PY,
    adjA: new Int32Array(K), adjB: new Int32Array(K),
    ptx: new Float32Array(K), pty: new Float32Array(K), seen: new Uint8Array(K),
  };
}
function f1(v) { return Math.round(v * 10) / 10; }
// Trace the iso-line of the field at `level`. Land is where the field is above the level.
// A one-cell ring outside the screen is treated as sea, so every contour closes off-screen.
function coastPath(F, level) {
  const { f, nx, ny, step, PX, PY, adjA, adjB, ptx, pty, seen } = F;
  adjA.fill(-1); adjB.fill(-1);
  const sea = level - 1e-4;
  const val = (i, j) => (i < 0 || j < 0 || i >= nx || j >= ny ? sea : f[j * nx + i]);
  const used = [];
  const link = (k1, k2) => {
    if (adjA[k1] < 0) { adjA[k1] = k2; used.push(k1); } else adjB[k1] = k2;
    if (adjA[k2] < 0) { adjA[k2] = k1; used.push(k2); } else adjB[k2] = k1;
  };
  for (let gj = 0; gj < PY - 1; gj++) {
    const j = gj - 1;
    for (let gi = 0; gi < PX - 1; gi++) {
      const i = gi - 1;
      const a = val(i, j), b = val(i + 1, j), c = val(i + 1, j + 1), d = val(i, j + 1);
      const code = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const top = (gj * PX + gi) * 2, bottom = ((gj + 1) * PX + gi) * 2;
      const left = (gj * PX + gi) * 2 + 1, right = (gj * PX + gi + 1) * 2 + 1;
      const x0 = i * step, y0 = j * step;
      // crossing points, interpolated along each cell edge
      if ((a > level) !== (b > level)) { ptx[top] = x0 + ((level - a) / (b - a)) * step; pty[top] = y0; }
      if ((d > level) !== (c > level)) { ptx[bottom] = x0 + ((level - d) / (c - d)) * step; pty[bottom] = y0 + step; }
      if ((a > level) !== (d > level)) { ptx[left] = x0; pty[left] = y0 + ((level - a) / (d - a)) * step; }
      if ((b > level) !== (c > level)) { ptx[right] = x0 + step; pty[right] = y0 + ((level - b) / (c - b)) * step; }
      switch (code) {
        case 1: case 14: link(left, bottom); break;
        case 2: case 13: link(bottom, right); break;
        case 3: case 12: link(left, right); break;
        case 4: case 11: link(top, right); break;
        case 6: case 9: link(top, bottom); break;
        case 7: case 8: link(left, top); break;
        case 5: if ((a + b + c + d) / 4 > level) { link(left, top); link(bottom, right); } else { link(top, right); link(left, bottom); } break;
        case 10: if ((a + b + c + d) / 4 > level) { link(top, right); link(left, bottom); } else { link(left, top); link(bottom, right); } break;
        default: break;
      }
    }
  }
  const out = [];
  for (const start of used) {
    if (seen[start]) continue;
    let prev = -1, cur = start, n = 0;
    out.push(`M${f1(ptx[cur])} ${f1(pty[cur])}`);
    while (cur >= 0 && !seen[cur]) {
      seen[cur] = 1;
      if (n++) out.push(`L${f1(ptx[cur])} ${f1(pty[cur])}`);
      const next = adjA[cur] !== prev ? adjA[cur] : adjB[cur];
      prev = cur; cur = next;
    }
    out.push('Z');
  }
  for (const k of used) seen[k] = 0;
  return out.length ? out.join('') : 'M0 0Z';
}

function initCollageRise() {
  document.querySelectorAll('[data-collage]').forEach((section, idx) => {
    if (section.closest('.collage-wrap')) return;
    const copy = section.querySelector('.collage-copy');
    if (!copy) return;
    const wrap = document.createElement('div');
    wrap.className = 'collage-wrap';
    const sub = section.getAttribute('data-subnav-section');
    if (sub) { wrap.setAttribute('data-subnav-section', sub); section.removeAttribute('data-subnav-section'); }
    const stage = document.createElement('div');
    stage.className = 'collage-stage';
    const paper = document.createElement('div');
    paper.className = 'collage-paper';
    paper.setAttribute('aria-hidden', 'true');
    const clone = copy.cloneNode(true);
    clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
    paper.appendChild(clone);
    section.parentNode.insertBefore(wrap, section);
    // The clip path for the colour layer lives in an otherwise empty SVG.
    const clipId = `land-clip-${idx}`;
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('class', 'collage-land');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<defs><clipPath id="${clipId}" clipPathUnits="userSpaceOnUse" clip-rule="evenodd"><path clip-rule="evenodd"/></clipPath></defs>`;
    const clipPath = svg.querySelector('path');
    stage.append(paper, svg, section);
    wrap.appendChild(stage);
    if (prefersReducedMotion) { wrap.classList.add('is-static'); return; }

    const seed = 11.3 + (idx + 1) * 17.13;
    section.style.clipPath = `url(#${clipId})`;
    let w = 0, h = 0, field = null, target = 0, drawn = -1, raf = 0;
    const draw = () => {
      raf = 0;
      if (target === drawn) return;
      drawn = target;
      const done = target >= 0.995;
      wrap.classList.toggle('is-land-done', done);
      // Sea level in field units (rows run 0 at the top to 1 at the bottom), read by the 3D
      // props so they rise in with the coastline
      if (done) { wrap._landLevel = -Infinity; return; }
      if (target <= 0.002) { wrap._landLevel = Infinity; clipPath.setAttribute('d', 'M0 0Z'); return; }
      if (!field) field = buildField(w, h, seed); // built on first use, ~tens of ms
      // sea level falls from just above the highest point to just below the lowest
      const level = field.max + 0.01 - target * (field.max - field.min + 0.02);
      wrap._landLevel = level;
      clipPath.setAttribute('d', coastPath(field, level));
    };
    const update = (self) => {
      target = Math.round(Math.min(1, self.progress / 0.75) * 2000) / 2000;
      if (!raf) raf = requestAnimationFrame(draw);
    };
    ScrollTrigger.create({
      trigger: wrap,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: update,
      onRefresh: (self) => {
        w = stage.clientWidth; h = stage.clientHeight;
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        field = null;
        drawn = -1;
        update(self);
      },
    });
  });
}

initCollageRise();

// Origin archive: pinned newspaper desk after the Origin collage; it closes the chapter.
// Its pin is created after pins further down the page, so re-sort by page position.
initArchive({ ScrollTrigger, buildField, coastPath, reducedMotion: prefersReducedMotion });
// Act 03: Culture bridge between Origin and Dhwani
initCulture({ ScrollTrigger, buildField, coastPath, reducedMotion: prefersReducedMotion });
ScrollTrigger.sort();

// Collage photos drift at different speeds as the section scrolls past
function initCollages() {
  if (prefersReducedMotion) return;
  document.querySelectorAll('[data-collage]').forEach((section) => {
    section.querySelectorAll('.collage-photo').forEach((photo) => {
      const speed = parseFloat(photo.dataset.speed) || 1;
      gsap.fromTo(photo,
        { y: 90 * speed },
        {
          y: -90 * speed,
          ease: 'none',
          scrollTrigger: { trigger: section.closest('.collage-wrap') || section, start: 'top bottom', end: 'bottom top', scrub: true },
        });
    });
  });
}

initCollages();

// Dhwani collage: floating 3D Khai masks. The module (and the 900KB model) loads only
// when the collage comes within a screen of the viewport.
function initKhai() {
  const section = document.querySelector('.chapter-02 .chapter-collage');
  if (!section || !('IntersectionObserver' in window)) return;
  const loadModule = () => import('./khai.js');

  // Start the download during idle time once the page has loaded, so by the time you
  // scroll to Dhwani the model is usually cached. Skipped on Data Saver / 2G.
  const conn = navigator.connection;
  const saveData = conn && (conn.saveData || /2g/.test(conn.effectiveType || ''));
  if (!saveData) {
    const prefetch = () => loadModule().then(({ preloadKhai }) => preloadKhai()).catch(() => {});
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 3000));
    window.addEventListener('load', () => idle(prefetch, { timeout: 8000 }), { once: true });
  }

  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    loadModule().then(({ initKhaiMasks }) => initKhaiMasks(section, { reducedMotion: prefersReducedMotion }));
  }, { rootMargin: '100% 0px' });
  io.observe(section);
}
initKhai();

// Drishti collage: the gold logo floats over it the same way (reuses the Khai float module)
function initDrishtiFloat() {
  const section = document.querySelector('.chapter-03 .chapter-collage');
  if (!section || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    Promise.all([import('./khai.js'), import('./chapter3d.js')]).then(([{ initKhaiMasks }, { buildChapterObject }]) => {
      const small = window.matchMedia('(max-width: 700px)').matches;
      initKhaiMasks(section, {
        reducedMotion: prefersReducedMotion,
        layout: [
          { x: 0.54, y: 0.16, size: 0.14, drift: 1.0, lag: 0.55, turn: 0.9, tilt: [0.1, -0.4, 0.08] },
          { x: 0.12, y: 0.58, size: 0.09, drift: 1.6, lag: 0.35, turn: -1.2, tilt: [-0.05, 0.45, -0.14] },
          { x: 0.88, y: 0.46, size: 0.075, drift: 0.6, lag: 0.45, turn: 1.4, tilt: [0.12, -0.5, 0.18], desktopOnly: true },
        ],
        source: async () => {
          const logo = await buildChapterObject('drishti', small);
          logo.update(0, 0.5); // the assembled, held pose
          return logo.root;
        },
      });
    }).catch(() => {});
  }, { rootMargin: '100% 0px' });
  io.observe(section);
}
initDrishtiFloat();

// Trail: on desktop the about section pins and the scroll drives a marker along the line;
// each stop has a waypoint on the path and lights up as the marker reaches it.
// On narrow screens (section taller than the viewport) it scrubs without pinning.
function initTrails() {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const mm = gsap.matchMedia();
  document.querySelectorAll('[data-trail]').forEach((section) => {
    const svg = section.querySelector('.trail-map-svg');
    const line = section.querySelector('.trail-map-line');
    const stops = [...section.querySelectorAll('.fest-stops li')];
    const copy = [...section.querySelectorAll('.trail-about > *')];
    if (!svg || !line) return;

    const len = line.getTotalLength();
    const at = (f) => line.getPointAtLength(len * f);
    const marks = stops.map((_, i) => (stops.length > 1 ? i / (stops.length - 1) : 0));

    // Waypoints for the stops (between the existing start/end rings) and the travelling marker
    const waypoints = marks.map((f, i) => {
      if (i === 0 || i === marks.length - 1) return null;
      const pt = at(f);
      const c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('class', 'trail-map-waypoint');
      c.setAttribute('cx', pt.x);
      c.setAttribute('cy', pt.y);
      c.setAttribute('r', 5);
      svg.appendChild(c);
      return c;
    });
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('class', 'trail-map-dot');
    dot.setAttribute('r', 9);
    svg.appendChild(dot);

    const render = (p) => {
      line.style.strokeDashoffset = String(1 - p);
      const pt = at(p);
      dot.setAttribute('cx', pt.x);
      dot.setAttribute('cy', pt.y);
      let idx = 0;
      marks.forEach((f, i) => { if (p >= f - 0.02) idx = i; });
      stops.forEach((li, i) => {
        li.classList.toggle('is-active', i === idx);
        li.classList.toggle('is-passed', i < idx);
      });
      waypoints.forEach((w, i) => w && w.classList.toggle('is-reached', i <= idx));
    };

    if (prefersReducedMotion) { render(1); return; }
    render(0);

    mm.add({ wide: '(min-width: 801px)', narrow: '(max-width: 800px)' }, (ctx) => {
      const { wide } = ctx.conditions;
      const tl = gsap.timeline({
        scrollTrigger: wide
          ? { trigger: section, start: 'top top', end: '+=140%', pin: true, scrub: 0.6, anticipatePin: 1 }
          : { trigger: svg, start: 'top 75%', end: 'bottom 55%', scrub: 0.6 },
      });
      const prog = { p: 0 };
      // Copy fades up while the section scrolls into view, before the pin starts
      gsap.from(copy, {
        autoAlpha: 0, y: 24, stagger: 0.06, ease: 'power2.out',
        scrollTrigger: { trigger: section, start: 'top 75%', end: 'top 15%', scrub: 0.6 },
      });
      // The marker travels the pinned scroll, with a short hold on the last stop
      tl.to(prog, { p: 1, duration: 1, ease: 'none', onUpdate: () => render(prog.p) }, 0)
        .to({}, { duration: 0.15 });
      return () => render(0);
    });
  });
  // Pins were added after earlier triggers; re-order so everything below measures correctly
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
  // The browser jumped to any #hash before the pins added their scroll space; jump again.
  // Lenis measured the page before the pins were added, so re-measure first or the jump is
  // clamped. The browser can jump to the hash once more on load, so repeat it then.
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (target) {
    const jump = () => {
      lenis.resize();
      const t = scrollTarget(target);
      lenis.scrollTo(t, { immediate: true, force: true, offset: t === target ? -64 : 0 });
    };
    jump();
    if (document.readyState !== 'complete') window.addEventListener('load', () => requestAnimationFrame(jump), { once: true });
  }
}

// Sub-nav: swaps in for the trail bar inside a chapter and tracks its sections
function initSubNav() {
  const subNav = document.getElementById('sub-nav');
  const chapters = [...document.querySelectorAll('[data-subnav]')];
  if (!subNav || !chapters.length) return;

  const titleEl = document.getElementById('sub-nav-title');
  const countEl = document.getElementById('sub-nav-count');
  const progressEl = document.getElementById('sub-nav-progress');
  const thumbEl = document.getElementById('sub-nav-thumb');
  const homeLink = document.getElementById('sub-nav-chapter');
  const cta = document.getElementById('sub-nav-cta');
  const barH = 64;
  const pad = (n) => String(n).padStart(2, '0');
  let current = null;
  let firsts = [];

  const fill = (chapter) => {
    const idx = chapters.indexOf(chapter);
    titleEl.textContent = chapter.dataset.subnav;
    countEl.textContent = `Chapter ${pad(idx + 1)} / ${pad(chapters.length)}`;
    thumbEl.style.backgroundImage = `url('${chapter.dataset.subnavThumb}')`;
    homeLink.setAttribute('href', `#${chapter.id}`);
    subNav.setAttribute('aria-label', `Exploring ${chapter.dataset.subnav}`);
    // Chapter accent colour drives the progress line and active dot
    const accent = getComputedStyle(chapter).getPropertyValue('--collage-bg').trim();
    subNav.style.setProperty('--sub-accent', accent || 'var(--brown)');
    firsts = [...chapter.querySelectorAll('[data-subnav-section]')];
    const next = chapter.dataset.subnavNextHref && document.querySelector(chapter.dataset.subnavNextHref);
    if (next) {
      cta.hidden = false;
      cta.setAttribute('href', chapter.dataset.subnavNextHref);
      cta.innerHTML = `<span class="sub-nav-cta-text"><small>Next chapter</small>${chapter.dataset.subnavNext}</span>`
        + `<span class="sub-nav-cta-thumb" style="background-image:url('${next.dataset.subnavThumb}')" aria-hidden="true"></span>`
        + `<span class="sub-nav-cta-arrow" aria-hidden="true">&rarr;</span>`;
      cta.setAttribute('aria-label', `Next chapter: ${chapter.dataset.subnavNext}`);
    } else {
      cta.hidden = true;
    }
  };

  const activate = (chapter) => {
    if (current !== chapter) { current = chapter; fill(chapter); update(); }
    subNav.classList.add('is-visible');
  };
  const deactivate = (chapter) => {
    if (current !== chapter) return;
    current = null;
    subNav.classList.remove('is-visible');
  };

  function update() {
    if (!current || !firsts.length) return;
    // Reading progress through the whole chapter body: 0 at the first section, 1 at the chapter end
    if (firsts[0]) {
      const done = barH - firsts[0].getBoundingClientRect().top;
      const left = current.getBoundingClientRect().bottom - window.innerHeight;
      progressEl.style.transform = `scaleX(${Math.min(1, Math.max(0, done / Math.max(1, done + left))).toFixed(4)})`;
    }
  }

  chapters.forEach((chapter) => {
    ScrollTrigger.create({
      trigger: chapter.querySelector('[data-subnav-section]'),
      start: `top top+=${barH}`,
      endTrigger: chapter,
      end: `bottom top+=${barH}`,
      onEnter: () => activate(chapter),
      onEnterBack: () => activate(chapter),
      onLeave: () => deactivate(chapter),
      onLeaveBack: () => deactivate(chapter),
    });
    ScrollTrigger.create({ trigger: chapter, start: 'top bottom', end: 'bottom top', onUpdate: update });
  });

  subNav.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault();
    const target = a.getAttribute('href');
    const to = scrollTarget(target);
    lenis.scrollTo(to, { offset: a.id === 'sub-nav-cta' || to !== target ? 0 : -barH, duration: prefersReducedMotion ? 0 : 1.4 });
  });
}
initTrails();
initSubNav();

// Hero videos play only while on screen, and not at all with reduced motion
(() => {
  const videos = document.querySelectorAll('.chapter-hero-card .chapter-hero-video');
  if (!videos.length || prefersReducedMotion) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) e.target.play().catch(() => {});
      else e.target.pause();
    });
  }, { threshold: 0.1 });
  videos.forEach((v) => io.observe(v));
})();

let unlockStamp = () => {}; // set by initStamps()
initStamps();
initChapterEndings();
initLegacy();

// Stamps: one per chapter, collected when its closing scene is reached (Origin's at the end of
// its archive). Saved in local storage; a toast shows each new one.
function initStamps() {
  const chapters = [...document.querySelectorAll('.chapter[data-subnav]')];
  const toast = document.getElementById('stamp-toast');
  if (!chapters.length || !toast) return;
  const KEY = 'cet-stamps-v1';
  let have = [];
  try { have = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { have = []; }
  if (!Array.isArray(have)) have = [];
  chapters.forEach((c) => { if (have.includes(c.id)) c.dataset.stampUnlocked = 'true'; });

  const SHOW_MS = 4200;
  let hideTimer = 0;
  const show = (chapter) => {
    toast.querySelector('.stamp-toast-thumb').style.backgroundImage = `url('${chapter.dataset.subnavThumb}')`;
    toast.querySelector('.stamp-toast-title').textContent = `New stamp! ${chapter.dataset.subnav}`;
    toast.querySelector('.stamp-toast-message').textContent = have.length >= chapters.length
      ? 'You have explored every chapter of the trail.'
      : 'Keep exploring the trail to collect the rest.';
    toast.querySelector('.stamp-toast-count').textContent = `${have.length} of ${chapters.length} stamps`;
    toast.style.setProperty('--toast-ms', `${SHOW_MS}ms`);
    toast.classList.remove('visible');
    void toast.offsetWidth; // restart the bar when toasts follow each other
    toast.classList.add('visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => toast.classList.remove('visible'), SHOW_MS);
  };

  unlockStamp = (chapter) => {
    if (!chapter || have.includes(chapter.id)) return;
    have.push(chapter.id);
    chapter.dataset.stampUnlocked = 'true';
    try { localStorage.setItem(KEY, JSON.stringify(have)); } catch { /* private mode: keep for this visit */ }
    show(chapter);
  };

  // Chapters without a closing scene (Origin) collect their stamp as their last screen leaves
  chapters.filter((c) => !c.querySelector('[data-chapter-close]')).forEach((c) => {
    ScrollTrigger.create({
      trigger: c, start: 'bottom 60%',
      onEnter: () => { if (c.getBoundingClientRect().bottom > 0) unlockStamp(c); }, // not when jumped past
    });
  });
}

// Chapter endings: the interlude headline fades in line by line, then the closing scene rises
// over it as a coastline, brings up the closing thought, collects the stamp and darkens before the next act
function initChapterEndings() {
  document.querySelectorAll('.chapter-interlude').forEach((el) => {
    if (prefersReducedMotion) { el.classList.add('is-in'); return; }
    ScrollTrigger.create({ trigger: el, start: 'top 70%', once: true, onEnter: () => el.classList.add('is-in') });
    // Sticky offset: hold with the interlude's bottom on the screen's bottom (style.css)
    const stick = () => el.style.setProperty('--stick', `${Math.min(0, window.innerHeight - el.offsetHeight)}px`);
    stick();
    ScrollTrigger.addEventListener('refreshInit', stick);
  });
  document.querySelectorAll('[data-chapter-close]').forEach((el, idx) => {
    const chapter = el.closest('.chapter');
    const stage = el.querySelector('.chapter-close-stage');
    if (prefersReducedMotion) {
      ScrollTrigger.create({ trigger: el, start: 'top 50%', onEnter: () => unlockStamp(chapter) });
      return;
    }
    // Coastline reveal: the pinned stage is clipped to land rising over the interlude
    const clipId = `close-land-${idx}`;
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('class', 'chapter-close-land');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<defs><clipPath id="${clipId}" clipPathUnits="userSpaceOnUse" clip-rule="evenodd"><path clip-rule="evenodd" d="M0 0Z"/></clipPath></defs>`;
    el.appendChild(svg);
    const landPath = svg.querySelector('path');
    // Before another chapter: its contour paper rises over the photo as a second coastline,
    // so the stage is all paper when it unpins and runs straight into the next hero
    const nextIsChapter = !!chapter?.nextElementSibling?.matches('.chapter');
    let nextPath = null, nextLayer = null;
    if (nextIsChapter) {
      const defs = svg.querySelector('defs');
      defs.insertAdjacentHTML('beforeend', `<clipPath id="${clipId}-next" clipPathUnits="userSpaceOnUse" clip-rule="evenodd"><path clip-rule="evenodd" d="M0 0Z"/></clipPath>`);
      nextPath = defs.lastElementChild.querySelector('path');
      nextLayer = document.createElement('div');
      nextLayer.className = 'chapter-close-next';
      nextLayer.setAttribute('aria-hidden', 'true');
      nextLayer.style.clipPath = `url(#${clipId}-next)`;
      stage.appendChild(nextLayer);
      el.classList.add('has-next');
    }
    const seed = 23.7 + idx * 13.31;
    let field = null, nextField = null, drawn = -1, nextDrawn = -1;
    const drawLand = (t) => {
      const q = Math.round(t * 1500) / 1500;
      if (q === drawn) return;
      drawn = q;
      stage.style.clipPath = q >= 0.998 ? 'none' : `url(#${clipId})`;
      if (q >= 0.998) return;
      if (q <= 0.002) { landPath.setAttribute('d', 'M0 0Z'); return; }
      if (!field) field = buildField(stage.clientWidth, stage.clientHeight, seed);
      landPath.setAttribute('d', coastPath(field, field.max + 0.01 - q * (field.max - field.min + 0.02)));
    };
    const drawNext = (t) => {
      if (!nextLayer) return;
      const q = Math.round(t * 1500) / 1500;
      if (q === nextDrawn) return;
      nextDrawn = q;
      nextLayer.style.visibility = q <= 0.002 ? 'hidden' : 'visible';
      nextLayer.style.clipPath = q >= 0.998 ? 'none' : `url(#${clipId}-next)`;
      if (q <= 0.002 || q >= 0.998) return;
      if (!nextField) nextField = buildField(stage.clientWidth, stage.clientHeight, seed + 7.9);
      nextPath.setAttribute('d', coastPath(nextField, nextField.max + 0.01 - q * (nextField.max - nextField.min + 0.02)));
    };
    const apply = (v, inRange = false) => {
      // With a next chapter the close is taller (style.css), so the beats sit earlier
      drawLand(smoothstep(v, 0, nextLayer ? 0.32 : 0.42, 0, 1));
      stage.style.setProperty('--p', v.toFixed(4));
      stage.style.setProperty('--line', (nextLayer ? smoothstep(v, 0.34, 0.44, 0, 1) : smoothstep(v, 0.44, 0.58, 0, 1)).toFixed(3));
      if (nextLayer) {
        stage.style.setProperty('--dark', smoothstep(v, 0.48, 0.62, 0, 0.35).toFixed(3));
        // Done as the next chapter's top slides in over the stage (its last 60vh)
        drawNext(smoothstep(v, 0.5, 0.7, 0, 1));
      } else {
        // The last chapter goes dark into the Legacy finale
        stage.style.setProperty('--dark', smoothstep(v, 0.84, 1, 0, 1).toFixed(3));
      }
      // Only while the scene is on screen, so jumping past a chapter does not collect it
      if (inRange && v > 0.5) unlockStamp(chapter);
    };
    ScrollTrigger.create({
      trigger: el, start: 'top top', end: 'bottom bottom', // top top: the flood starts once the stage is pinned
      onUpdate: (self) => apply(self.progress, self.isActive),
      onRefresh: (self) => { field = null; nextField = null; drawn = -1; nextDrawn = -1; apply(self.progress); }, // resized: rebuild the fields
    });
    apply(0);
  });
}

// Act 08, The Legacy: the 3D finale (legacy3d.js) loads when the section is within two
// screens. Scroll over the tall section drives the scene and the closing type.
function initLegacy() {
  const sec = document.getElementById('legacy');
  if (!sec || prefersReducedMotion) return;
  const stage = sec.querySelector('.legacy-stage');
  const canvas = sec.querySelector('.legacy-canvas');
  let scene = null;
  let p = 0;
  const apply = (v) => {
    p = v;
    stage.style.setProperty('--title', smoothstep(v, 0.56, 0.7, 0, 1).toFixed(3));
    stage.style.setProperty('--line', smoothstep(v, 0.7, 0.8, 0, 1).toFixed(3));
    stage.style.setProperty('--fade', smoothstep(v, 0.9, 1, 0, 1).toFixed(3));
    if (scene) scene.setProgress(v);
  };
  ScrollTrigger.create({
    trigger: sec, start: 'top top', end: 'bottom bottom',
    onUpdate: (self) => apply(self.progress),
    onRefresh: (self) => apply(self.progress),
    onToggle: (self) => scene && scene.setActive(self.isActive),
  });
  apply(0);
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    import('./legacy3d.js')
      .then(({ initLegacyScene }) => initLegacyScene(canvas))
      .then((s) => {
        scene = s;
        scene.setProgress(p);
        const r = sec.getBoundingClientRect();
        scene.setActive(r.top <= 0 && r.bottom >= window.innerHeight);
      })
      .catch((err) => console.warn('Legacy scene failed to load', err));
  }, { rootMargin: '200% 0px' });
  io.observe(sec);
}

// Opening sequence (first ~5 seconds): quote types on black, hard cut to the title,
// slow push on the 3D campus scene, then the scroll cue fades in.
function initIntro() {
  const body = document.body;
  const cue = document.getElementById('hero-cue');
  const textEl = document.getElementById('hero-quote-text');
  if (!body.classList.contains('is-intro') || !textEl) return;

  const finish = (animated) => {
    if (!body.classList.contains('is-intro')) return;
    body.classList.remove('is-intro');
    lenis.start();
    if (animated && !prefersReducedMotion) {
      gsap.fromTo(canvas, { scale: 1 }, { scale: 1.1, duration: 8, ease: 'power2.out' });
      gsap.to(cue, { opacity: 1, duration: 0.8, delay: 1.2 });
    } else {
      cue.style.opacity = 1;
    }
  };

  // Reloads that restore a scrolled position skip straight to the final state
  if (prefersReducedMotion || window.scrollY > 50) { finish(false); return; }

  const lines = ['\u201CIITians took us to silicon valley,', 'But CETians took us to moon\u201D'];
  // The hero's scroll range is currently zero-length, so its scroll handler leaves the quote at opacity 0.
  // Show it explicitly for the opening sequence.
  quoteEl.style.opacity = '1';
  quoteEl.style.transform = 'none';
  const fullText = lines.join(' ');
  textEl.setAttribute('aria-label', fullText);
  textEl.textContent = '';
  textEl.classList.add('is-typing');
  const typed = document.createElement('span');
  typed.setAttribute('aria-hidden', 'true');
  const caret = document.createElement('span');
  caret.className = 'hero-quote-caret';
  caret.setAttribute('aria-hidden', 'true');
  textEl.append(typed, caret);

  lenis.stop();
  let done = false;
  const timers = [];
  const skip = () => {
    if (done) return;
    done = true;
    timers.forEach(clearTimeout);
    finish(true);
    cleanup();
  };
  const cleanup = () => {
    window.removeEventListener('keydown', skip);
    window.removeEventListener('wheel', skip);
    window.removeEventListener('touchstart', skip);
    window.removeEventListener('pointerdown', skip);
  };
  ['keydown', 'wheel', 'touchstart', 'pointerdown'].forEach((ev) => window.addEventListener(ev, skip, { passive: true }));

  // Lay out every character up front (hidden) so the centred quote does not shift while it types
  const chars = [];
  lines.forEach((line, li) => {
    [...line].forEach((ch) => {
      const s = document.createElement('span');
      s.textContent = ch;
      s.style.visibility = 'hidden';
      typed.append(s);
      chars.push(s);
    });
    if (li < lines.length - 1) typed.append(document.createElement('br'));
  });

  const speed = 45;
  let delay = 600;
  chars.forEach((s) => {
    if (s.textContent === 'B' && s.previousSibling && s.previousSibling.tagName === 'BR') delay += 350;
    timers.push(setTimeout(() => { s.style.visibility = 'visible'; s.after(caret); }, delay));
    delay += speed;
  });  // hold the finished quote, then hard cut to the title
  timers.push(setTimeout(skip, delay + 1000));
}

// Start once the 3D scene is ready (or after 5s at most)
(function startIntro() {
  let waited = 0;
  const wait = setInterval(() => {
    waited += 50;
    if (isReady || waited > 5000) {
      clearInterval(wait);
      initIntro();
    }
  }, 50);
})();

// Act 01, Scene 5: Achievement. Pinned after the hero; one progress value drives the cap
// (src/cap.js, loaded on demand) and the copy around it:
//  0-24% cap rises in | 12-22% heading | 26-60% figures count up | 70-80% copy clears
//  72-97% cap lifts into a point of light | 80-90% "began in 1939" handoff
function initAchievement() {
  const sec = document.getElementById('achievement');
  if (!sec) return;
  const capCanvas = sec.querySelector('.ach-canvas');
  const shade = sec.querySelector('.ach-shade');
  const head = sec.querySelector('.ach-head');
  const note = sec.querySelector('.ach-note');
  const handoff = sec.querySelector('.ach-handoff');
  const stats = [...sec.querySelectorAll('.ach-stat')];
  const loadCap = () => import('./cap.js');
  let cap = null;
  let p = 0;
  let active = false;

  const startCap = () => {
    if (cap) return;
    cap = { pending: true };
    loadCap().then(({ initCap }) => {
      cap = initCap(capCanvas, { reducedMotion: prefersReducedMotion });
      cap.setActive(active);
      cap.setProgress(prefersReducedMotion ? 0.5 : p);
    }).catch((err) => console.warn('Cap scene failed', err));
  };
  // The cap comes right after the opening, so fetch it as soon as the page is idle
  const conn = navigator.connection;
  if (!(conn && (conn.saveData || /2g/.test(conn.effectiveType || '')))) {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 2000));
    window.addEventListener('load', () => idle(() => loadCap().then(({ preloadCap }) => preloadCap()).catch(() => {}), { timeout: 5000 }), { once: true });
  }

  if (prefersReducedMotion) {
    sec.classList.add('is-static');
    sec.style.backgroundColor = '#05070d';
    startCap();
    ScrollTrigger.create({
      trigger: sec, start: 'bottom top',
      onEnter: () => setHeroSceneHidden(true),
      onLeaveBack: () => setHeroSceneHidden(false),
    });
    return;
  }

  // ── Coastline handoff into Origin ──
  // Over the last stretch of the pin, Origin's contour paper rises from the bottom as land
  // (the same marching-squares coastline as the chapter collages) until it fills the screen.
  const PIN_SCENE = 2.6, PIN_TOTAL = 3.4; // viewport heights: cap scene, whole pin
  const landEl = sec.querySelector('.ach-land');
  const landClip = document.querySelector('#ach-land-clip path');
  let landField = null, landDrawn = -1;
  const drawLand = (t, v) => {
    if (!landEl || !landClip) return;
    const stage = sec.querySelector('.ach-stage');
    // Build the height field ahead of time, while the figures are still on screen
    if (!landField && v > 0.45) landField = buildField(stage.clientWidth, stage.clientHeight, 61.9);
    const q = Math.round(t * 1500) / 1500;
    if (q === landDrawn) return;
    landDrawn = q;
    landEl.classList.toggle('is-done', q >= 0.998);
    if (q <= 0.002) { landClip.setAttribute('d', 'M0 0Z'); return; }
    if (q >= 0.998) return;
    if (!landField) landField = buildField(stage.clientWidth, stage.clientHeight, 61.9);
    const F = landField;
    landClip.setAttribute('d', coastPath(F, F.max + 0.01 - q * (F.max - F.min + 0.02)));
  };
  // The pin moves the section with a transform once it ends, which turns off
  // `background-attachment: fixed`. Hold the contours still against the viewport by hand,
  // so they line up with Origin's (fixed) contour paper as the section scrolls away.
  if (landEl) {
    let bgRaf = 0;
    const holdContours = () => {
      bgRaf = 0;
      const top = landEl.getBoundingClientRect().top;
      if (top > window.innerHeight || top < -window.innerHeight) return;
      landEl.style.backgroundPosition = `0 0, center calc(50% + ${(-top).toFixed(1)}px)`;
    };
    window.addEventListener('scroll', () => { if (!bgRaf) bgRaf = requestAnimationFrame(holdContours); }, { passive: true });
    window.addEventListener('resize', holdContours);
    holdContours();
  }

  const apply = (v) => {
    // The last part of the pin belongs to the coastline handoff; the scene timings
    // below run on `p`, which reaches 1 when the land starts to rise.
    p = Math.min(1, v * PIN_TOTAL / PIN_SCENE);
    drawLand(smoothstep(v, PIN_SCENE / PIN_TOTAL, 1, 0, 1), v);
    if (cap && cap.setProgress) cap.setProgress(p);
    const out = smoothstep(p, 0.7, 0.8, 0, 1);
    shade.style.opacity = smoothstep(p, 0, 0.2, 0, 1);
    const hv = smoothstep(p, 0.12, 0.22, 0, 1) * (1 - out);
    head.style.opacity = hv;
    head.style.translate = `0 ${(1 - hv) * -16}px`;
    stats.forEach((el, i) => {
      const s = 0.26 + i * 0.11;
      const a = smoothstep(p, s, s + 0.08, 0, 1) * (1 - out);
      el.style.opacity = a;
      el.style.translate = `0 ${(1 - smoothstep(p, s, s + 0.08, 0, 1)) * 22}px`;
      const num = el.querySelector('[data-count]');
      num.textContent = Math.round(Number(num.dataset.count) * smoothstep(p, s, s + 0.14, 0, 1));
    });
    note.style.opacity = smoothstep(p, 0.5, 0.58, 0, 1) * (1 - out) * 0.9;
    const hd = smoothstep(p, 0.8, 0.9, 0, 1);
    handoff.style.opacity = hd;
    handoff.style.translate = `0 ${(1 - hd) * 20}px`;
    // the building fades into open space as the cap lifts away
    sec.style.backgroundColor = `rgba(5, 7, 13, ${smoothstep(p, 0.74, 0.95, 0, 1)})`;
  };

  const st = ScrollTrigger.create({
    trigger: sec,
    start: 'top top',
    end: () => '+=' + window.innerHeight * PIN_TOTAL,
    invalidateOnRefresh: true,
    pin: true,
    scrub: 0.4,
    onUpdate: (self) => apply(self.progress),
    onToggle: (self) => {
      active = self.isActive;
      if (cap && cap.setActive) cap.setActive(active);
    },
    onLeave: () => setHeroSceneHidden(true),
    onEnterBack: () => setHeroSceneHidden(false),
    onRefresh: (self) => { landField = null; landDrawn = -1; apply(self.progress); setHeroSceneHidden(self.scroll() > self.end); },
  });
  apply(st.progress);
  setHeroSceneHidden(st.scroll() > st.end);

  // Build the 3D scene once the section is within a screen of the viewport
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); startCap(); }
  }, { rootMargin: '100% 0px' });
  io.observe(sec);
}
