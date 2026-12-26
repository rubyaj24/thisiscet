# THIS IS CET: cosmic opening script

One continuous, scroll-controlled descent: **Space → Atmosphere → Clouds → CET building → THIS IS CET**.
This file is the script extracted from the "Cosmic Opening Refinement" brief. It is a plan, not code.

## 1. Locked decisions from the brief

| Item | Value |
| --- | --- |
| Hero height | `100svh`, one pinned scene, section-local progress (0 to 1) |
| Colours | base `#05070D`, secondary `#0B1020`, text `#F4F0E8`, accent gold `#C5A45D` |
| Easing | `cubic-bezier(0.16, 1, 0.3, 1)` |
| Quote | Keep the existing quote. Serif, `clamp(28px, 4vw, 58px)` desktop, `clamp(24px, 6vw, 38px)` mobile, line-height 1.15, centred, narrow width |
| Title | `THIS IS CET`, uppercase, `clamp(80px, 14vw, 190px)` desktop, `clamp(48px, 14vw, 88px)` mobile, letter-spacing `-0.045em`, line-height 0.9 |
| Cloud parallax | background 0.25x, middle 0.55x, foreground 0.9x scroll speed |
| Stack | GSAP ScrollTrigger (already in the repo). No new dependencies |
| Not allowed | Cartoon or flat SVG clouds, colourful nebulae, aggressive zoom, repeated fade-ins, a plain fade of the building |

## 2. Scene script

Progress is local to the hero scene.

| Progress | Scene | What the visitor sees | Motion |
| --- | --- | --- | --- |
| 0 to 10% | 01 Cosmos | Deep black-navy sky. Sparse fine stars, faint cosmic haze, a distant moon, film grain. The quote sits centred. A small scroll invitation near the bottom. | Stars almost still. Moon drifts extremely slowly. Quote lines reveal one after another, quietly. Haze moves slowly. |
| 10 to 20% | 02a Descent begins | The quote fades. The moon dims. A soft atmospheric glow rises from the bottom edge. | Quote opacity 1 to 0 and a small upward drift. Glow opacity 0 to 0.4. Camera begins a slow descent. |
| 20 to 35% | 02b Clouds enter | Cloud layers rise from the bottom and expand upward. Stars are covered progressively. | Three layers at 0.25x, 0.55x and 0.9x. Scale 1.0 to 1.15 and upward translate on the cloud layers. |
| 35 to 50% | 02c Cloud immersion | Full cloud environment, cool white and grey with natural depth. The sky is no longer visible. | Layers keep moving at different speeds. Light shifts from cold to soft white. |
| 50 to 65% | 03a Silhouette | The top of the CET building shows as a dark silhouette behind the cloud layer. | Building opacity 0 to 0.35 behind the cloud mask. |
| 65 to 80% | 03b Reveal | Roof, upper structure, then the main facade appear as clouds part. The building ends front-facing, centred, 70 to 85% of the viewport width. | Foreground and middle layers translate away and down. Building rises into place. Never a plain fade of the whole building. |
| 80 to 90% | 04 Title | `THIS IS CET` appears above the building. The building stays the dominant subject. | Opacity 0.15 to 1 and 24px upward travel. One smooth line reveal, no per-character effect. |
| 90 to 100% | Settle | Final composition: dark background, full building, soft cloud band at the lower edge, large title, minimal interface. Holds briefly. | Everything settles. The hero then hands over to the next campus section. |

## 3. Scene details

### 01 Cosmos
- Layers, back to front: gradient `#05070D` to `#0B1020`, haze, stars, moon, grain, quote.
- Moon: existing moon texture, small and distant, not the focal point.
- Quote: "IITians took us to silicon valley, But CETians took us to moon" (existing copy, unchanged).

### 02 Clouds
- Needs real cloud imagery or high-quality renders: soft white and cool-grey tones, subtle shadows, cinematic contrast.
- Needs three separate layers with transparent edges (WebP or AVIF with alpha), not one repeated tile.

### 03 CET building
- Reference: the user's "La Casa de Papel" image. Borrow the composition only: symmetrical institutional front, grey clay render, dark background, big type above, minimal environment. No title, branding or building from the reference.
- Treatment: matte grey concrete or clay, dark grey windows, soft directional studio light, restrained shadows, minimal tree silhouettes, subtle ground plane.
- Composition: front-facing, centred, little perspective distortion, clear negative space above for the title.
- The building has to be the real CET architecture. If no accurate model exists, use a clearly marked placeholder and list the missing asset.

### Reference image, as seen (La Casa de Papel title frame)
- Near-black background with a soft lighter vignette behind the building. Title sits well above the roofline, about 30% down from the top, in one line, small relative to the building.
- Building spans about 85% of the frame width and sits low, so the bottom 25% is ground. Strictly front-on, symmetrical, long horizontal massing with a centre block.
- Paper or clay-model look: off-white and light grey faces, pale cornices and ledges, windows as dark rectangles in regular rows, a column portico in the middle, a shallow flight of steps.
- Foreground: bare, pale, hand-cut tree silhouettes at uneven spacing and heights, overlapping the facade at the base.
- Lighting is flat and soft with no strong cast shadows. Ground is a pale plane that fades into the dark background.
- Takeaway for CET: dark field, wide centred facade, pale matte surfaces, dark window cut-outs, sparse bare-tree silhouettes, title well above the roofline.
### Real CET facade, from the photo supplied by the user
- Tall central block with the "COLLEGE OF ENGINEERING" sign across the top, flanked by vertical fins or columns.
- A low curved arch canopy over the main entrance, with steps below it.
- Two long wing blocks, three to four storeys, with strong horizontal bands and regular window rows.
- Dense tropical trees on both sides and in front, which can stand in for the sparse bare-tree silhouettes in the reference.
- The clay build should keep this massing: tall centre, curved entrance canopy, long banded wings.
### 04 Title
- Existing brand typeface (Akira Expanded) is the default. If it is too wide at `clamp(80px, 14vw, 190px)`, switch to a condensed display face such as Anton.
- Colour `#F4F0E8`. Must stay legible against clouds and building.

## 4. Responsive and accessibility

| | Behaviour |
| --- | --- |
| Desktop | Full cloud depth, full building, large type, full choreography |
| Tablet | Fewer cloud layers, smaller building scale, adjusted type |
| Mobile | Two simple cloud layers, shorter scroll distance, building still recognisable, headline kept clear of key architectural details, no horizontal overflow |
| Reduced motion | Static final composition (dark sky, building, light cloud band, title). No pin, no parallax |
| Performance | Optimised cloud images, GPU-friendly transforms only, no large video, lazy-load anything not needed in the first view, avoid heavy real-time 3D on mobile |

## 5. What the repo already has

- `src/scene.js` already builds a night-sky scene with stars, shooting stars, a moon, cloud clusters and the campus model `public/models/cet_campus.glb`. It also has a camera path and an `updateScene(progress)` function with this rough timeline: stars fade by 35%, clouds appear at 25 to 50% and fade at 60 to 80%, the CET model scales in at 60 to 90%.
- `public/models/clouds.glb` and the 8k moon texture exist. The moon texture is 15MB and is too heavy for this use.
- The existing quote, title and awards card are in `index.html`.

## 6. Blockers and risks

1. **The scroll story never runs today.** The hero's scroll range is zero-length, so its progress is always 1 and the camera, cloud and building timeline never play. This has to be fixed first: pin the hero for roughly 400vh of scroll and drive everything from one progress value.
2. **The building asset is unverified.** I have not confirmed what `cet_campus.glb` looks like, or whether it matches the real campus. The reference image is now attached and described in section 3.
3. **Cloud assets are missing.** Real photography or renders are needed. The current clouds are generated textures.
4. **Clay-render look.** This needs a material override on the model (matte grey, dark windows) and soft studio lighting. The current scene uses night lighting.
5. **Conflict with the typed intro.** The black-screen typing intro I just built plays before this scene. Decide whether the quote should type in on black first, or fade in over the starfield as written in this brief.
6. **Title font.** The brief says to use the brand font if suitable. Akira Expanded is very wide at 190px, so test it first.

## 7. Questions to confirm

1. Can you share CET building photos (front elevation) or the source of the model, so the clay build can match the real facade?
2. Keep the typed black-screen intro, or replace it with the quote fading in over the starfield?
3. Cloud imagery: should I source photos, or render clouds from the existing `clouds.glb`?
4. Build order suggestion: fix the pin and progress first, then clouds, then the building clay treatment, then the title, then mobile and reduced motion.
