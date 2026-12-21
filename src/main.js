import { init, resize, tick, updateScene, renderer, scene, camera, isReady } from './scene.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = document.getElementById('hero-canvas');
init(canvas);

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
//  0-10% space + quote | 10-20% quote fades, descent | 20-50% clouds | 50-80% building | 80-90% title | 90-100% settle
function applyHero(p) {
  updateScene(p);

  const q = smoothstep(p, 0.1, 0.2, 0, 1);
  quoteEl.style.opacity = 1 - q;
  quoteEl.style.transform = `translateY(${-q * 24}px)`;

  const cueEl = document.getElementById('hero-cue');
  if (cueEl && !document.body.classList.contains('is-intro')) cueEl.style.opacity = 1 - smoothstep(p, 0, 0.06, 0, 1);

  const t = smoothstep(p, 0.8, 0.9, 0, 1);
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
    end: () => '+=' + window.innerHeight * 4,
    invalidateOnRefresh: true,
    pin: true,
    scrub: 0.3,
    onUpdate: (self) => applyHero(self.progress),
  });
  // Draw the opening frame immediately (ScrollTrigger only reports on scroll)
  applyHero(heroTrigger.progress);
}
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
        lenis.scrollTo(target);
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

    if (isReady) {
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
  'chapter-04': ['A talk', 'A panel', 'A student leader', 'The organising team', 'Photo wall'],
  'chapter-05': ['To be confirmed', 'To be confirmed', 'To be confirmed', 'To be confirmed', 'To be confirmed'],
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
};
function storyImg(chapterId, i, size) {
  const local = (localStoryPhotos[chapterId] || [])[i];
  if (local) return `/images/cet/${local}${size === 'sm' ? '-sm' : ''}.jpg`;
  const n = Object.keys(chapterStories).indexOf(chapterId) * 2 + i;
  return size === 'sm' ? storyPhoto(n, 160, 120) : storyPhoto(n, 1600, 1000);
}
function storyCredit(chapterId, i) {
  const local = (localStoryPhotos[chapterId] || [])[i];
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
          <p class="sc-label">Story ${pad2(i + 1)}</p>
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
    if (prevBtn) controls.appendChild(prevBtn);
    controls.appendChild(thumbs);
    if (nextBtn) controls.appendChild(nextBtn);
    root.append(head, stage, controls);

    let current = -1;
    const countNow = head.querySelector('.sc-count-now');
    function go(n, dir) {
      n = (n + total) % total;
      if (n === current) return;
      const d = dir || (n > current ? 1 : -1);
      root.style.setProperty('--sc-dir', d);
      slides.forEach((s, k) => {
        const on = k === n;
        s.classList.toggle('is-active', on);
        s.classList.toggle('is-leaving', k === current && !on);
        s.toggleAttribute('inert', !on);
        s.setAttribute('aria-hidden', String(!on));
      });
      tabs.forEach((t, k) => {
        t.setAttribute('aria-selected', String(k === n));
        t.tabIndex = k === n ? 0 : -1;
      });
      if (current >= 0) {
        tabs[n].scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
      }
      countNow.textContent = pad2(n + 1);
      current = n;
    }
    go(0);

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


// Trail bar + chapter heroes
function initTrailBar() {
  const bar = document.getElementById('trail-bar');
  if (!bar) return;

  // Show the bar once the chapters begin
  ScrollTrigger.create({
    trigger: '#chapter-01',
    start: 'top 80%',
    onToggle: (self) => bar.classList.toggle('is-visible', self.isActive || self.progress === 1),
  });

  // Stamp counter (stamps are saved by the stamp feature; 0 until then)
  const countEl = document.getElementById('trail-stamps-count');
  try {
    const stamps = JSON.parse(localStorage.getItem('cetStamps') || '[]');
    if (countEl) countEl.textContent = `${Array.isArray(stamps) ? stamps.length : 0}/5`;
  } catch (_) { /* keep 0/5 */ }

  // Chapters menu
  const btn = document.getElementById('trail-chapters-btn');
  const panel = document.getElementById('trail-chapters-panel');
  const setOpen = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
  };
  btn.addEventListener('click', () => setOpen(panel.hidden));
  panel.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (!link) return;
    e.preventDefault();
    setOpen(false);
    lenis.scrollTo(link.getAttribute('href'), { duration: prefersReducedMotion ? 0 : 1.6 });
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.trail-bar-menu')) setOpen(false); });
}

function initChapterHeroes() {
  document.querySelectorAll('[data-chapter-hero]').forEach((hero) => {
    // Prev/next edges scroll with Lenis
    hero.querySelectorAll('.chapter-hero-edge').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        lenis.scrollTo(a.getAttribute('href'), { duration: prefersReducedMotion ? 0 : 1.6 });
      });
    });

    if (prefersReducedMotion) return;

    const card = hero.querySelector('.chapter-hero-card');
    const fades = hero.querySelectorAll('.chapter-hero-edge, .chapter-hero-cue');
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
    });
    tl.to(fades, { opacity: 0, duration: 0.15 }, 0)
      .to(card, { scale: 0.7, rotation: -4, borderWidth: 14, borderRadius: 14, duration: 1 }, 0.1);
  });
}

initTrailBar();
initChapterHeroes();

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
          scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true },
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
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    import('./khai.js').then(({ initKhaiMasks }) => initKhaiMasks(section, { reducedMotion: prefersReducedMotion }));
  }, { rootMargin: '100% 0px' });
  io.observe(section);
}
initKhai();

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
  // The browser jumped to any #hash before the pins added their scroll space; jump again
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (target) lenis.scrollTo(target, { immediate: true, force: true, offset: -64 });
}

// Sub-nav: swaps in for the trail bar inside a chapter and tracks its sections
function initSubNav() {
  const subNav = document.getElementById('sub-nav');
  const bar = document.getElementById('trail-bar');
  const chapters = [...document.querySelectorAll('[data-subnav]')];
  if (!subNav || !chapters.length) return;

  const titleEl = document.getElementById('sub-nav-title');
  const countEl = document.getElementById('sub-nav-count');
  const progressEl = document.getElementById('sub-nav-progress');
  const thumbEl = document.getElementById('sub-nav-thumb');
  const homeLink = document.getElementById('sub-nav-chapter');
  const stepList = document.getElementById('sub-nav-steps');
  const cta = document.getElementById('sub-nav-cta');
  const barH = 64;
  const pad = (n) => String(n).padStart(2, '0');
  let current = null;
  let links = [];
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
    const steps = [['welcome', 'Welcome'], ['about', 'About'], ['stories', 'Stories']]
      .filter(([key]) => chapter.querySelector(`[data-subnav-section="${key}"]`));
    stepList.innerHTML = steps.map(([key, label]) => `<li><a href="#${chapter.id}" data-step="${key}">${label}</a></li>`).join('');
    links = [...stepList.querySelectorAll('a')];
    firsts = links.map((a) => chapter.querySelector(`[data-subnav-section="${a.dataset.step}"]`));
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
    bar.classList.add('is-swapped');
  };
  const deactivate = (chapter) => {
    if (current !== chapter) return;
    current = null;
    subNav.classList.remove('is-visible');
    bar.classList.remove('is-swapped');
  };

  function update() {
    if (!current || !links.length) return;
    const y = barH + window.innerHeight * 0.35;
    const tops = firsts.map((el) => (el ? el.getBoundingClientRect().top : Infinity));
    let i = 0;
    tops.forEach((top, n) => { if (top <= y) i = n; });
    const next = tops[i + 1];
    const frac = next && next !== Infinity ? Math.min(1, Math.max(0, (y - tops[i]) / (next - tops[i]))) : 0;
    const p = links.length > 1 ? (i + frac) / (links.length - 1) : 1;
    stepList.style.setProperty('--p', Math.min(1, Math.max(0, p)).toFixed(3));
    links.forEach((a, n) => a.classList.toggle('is-active', n === i));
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
    const n = links.indexOf(a);
    const target = n >= 0 && firsts[n] ? firsts[n] : a.getAttribute('href');
    lenis.scrollTo(target, { offset: a.id === 'sub-nav-cta' ? 0 : -barH, duration: prefersReducedMotion ? 0 : 1.4 });
  });
}
initTrails();
initSubNav();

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
