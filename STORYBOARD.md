# The CET Trail: storyboard

A scroll story for College of Engineering Trivandrum. One trail, five chapters: **Origin, Dhwani, Drishti, Disha, Sargam**.

The structure follows the pacing of a reference travel site (full-bleed hero, paper transition, collage, story cards, map, editorial blocks). Nothing is copied. All copy, imagery and assets are CET's own, and every item marked **TBC** needs the college's approval before launch.

## 1. The idea

The visitor travels from **Kulathoor to the Moon**. Each chapter is a stop on that trail. The existing site already has this spine: the typed quote, the moon scene, and "From Kulathoor to the Moon". The storyboard extends it, so the current intro and welcome stay.

| Reference idea | CET version |
| --- | --- |
| Route line on a map | A trail line from Kulathoor (campus) to the Moon, drawn on scroll |
| Route shield badge | CET crest badge with chapter number (`CHAPTER 02`) |
| Key chains (3/8) | Stamps (`2/5`), saved in local storage |
| State menu | Chapter menu |
| Van on the road | A small rocket or paper plane that follows the trail line |
| Topographic paper | Same cream paper with contour texture, optionally Kerala coastline contours |
| Torn orange map edge | Torn paper edge in the chapter colour |
| Sponsor and booking cards | Event and moment cards (date, venue, link) |

## 2. Page flow

1. **Intro** (existing): black screen, quote types in, moon scene, `THIS IS CET`, awards card.
2. **Welcome** (existing): "From Kulathoor to the Moon" with the Kerala silhouette.
3. **Trail overview** (new): a paper section where the trail line draws across five stops, one per chapter. Each stop is clickable.
4. **Chapters 01 to 05**, each built from the same template (section 3).
5. **Closing**: a verified "Did you know" fact, the stamp card, contact details and footer.

## 3. Chapter template (scenes A to I)

| Scene | What the visitor sees | Notes |
| --- | --- | --- |
| A. Hero | Full-bleed chapter photo. Script "The" plus a caps subtitle above a giant chapter name. Diamond arrows `PREV. CHAPTER` and `NEXT. CHAPTER`. `SCROLL TO EXPLORE`. | Fixed top bar: crest, `THE CET TRAIL`, `CHAPTERS`, `MAP`, and a gold `STAMPS n/5` counter. When arriving from another chapter, the same hero shows with a small round compass or rocket icon and `LOADING` at the bottom, then the scroll cue replaces it. |
| B. Postcard | The hero photo shrinks and tilts into a postcard on the paper. A round map badge sits bottom right. | Replace with a fade when reduced motion is on. |
| C. Collage | Section turns to the chapter colour. An eyebrow reads WELCOME To DHWANI (caps plus script To). A giant stacked headline sits over 5 to 6 rounded photos that drift at different speeds, plus one or two floating 3D props tied to the chapter (a flower, a lens, a circuit chip, a lamp, an instrument). At the bottom, a `Start` label and a ring mark where the trail line begins. | Top bar becomes a sub-nav: `EXPLORING <CHAPTER>` and the progress line. The headline can be partly covered by drifting photos. |
| D. About and trail | Left: a trail line that draws as you scroll, from a `Start` ring to an `End` ring, with a vertical stop list beside it (start flag, stops, end flag) and a counter. Right: script label `About`, a bold headline, two short paragraphs. | Stop list highlights the current stop. The counter shows years or stops, never an unverified number. |
| E. Stories | Full-bleed rounded story card. Five-segment progress bar, `STORY 01` badge, stacked title, `READ THE STORY` pill, `PREV. STORY` and `NEXT. STORY` diamonds. Above it, a torn-paper edge reveals the paper, with a script label (`Stories`). | Opens the existing full-screen story screen. Edge shape is an SVG mask. |
| F. Story thread | A wide rounded photo band with a wavy gold line running across it. Five round thumbnails sit on the line, one per story. The active one is larger. | Click a thumbnail to jump to that story. Works as the swipe and keyboard carousel too. |
| G. Interlude | Paper section with a script kicker, a small caps line, a two-tone oversized headline that fades in line by line, then a short centred paragraph that introduces the moments cards. | A breather before moments. Copy per chapter, TBC. |
| H. Moments | A row of four cards: photo, name, date or place, link button, with `PREV` and `NEXT` arrows at the sides. | Events, performances, competitions. No prices. |
| I. Map, then Join | A 3D campus map with a trail line, a small vehicle or rocket that moves along it, and place signs at stops. Sound toggle (off by default). The map ends in a torn edge that reveals the Join blocks and a tilted postcard of the next chapter. | Map sub-nav lists campus stops instead of sections. Join: script label, bold title, paragraph, pill button, photo. Stamp toast and next-chapter link at the end. |

Sub-nav sections while scrolling: `WELCOME` (A to D), `STORIES` (E, F), `MOMENTS` (G, H), `MAP` (I), `JOIN` (I). Chapters may use fewer sections, since a chapter without moments simply drops that item.
### Stamp toast

A card pinned bottom left, shown after a chapter's Welcome section: stamp thumbnail, NEW STAMP! title, one line (Keep exploring the trail to collect the rest.), and a thin progress bar that fills while the card is visible, then it slides away. It sits above the map badge and never covers the top bar. The reference uses this for its NEW KEYCHAIN! toast.

### Chapter switch

When the next chapter loads, the sub-nav stays visible and the new hero fades in with the compass or rocket LOADING icon at the bottom. The map badge is dimmed until loading ends.

## 4. The five chapters

| # | Chapter | Script and subtitle | Colour | Stories (placeholders, TBC) | Moments | Join |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | Origin | "The" / `SINCE 1939` | Paper and ink | Founding story, oldest building, timeline, a milestone, alumni link | Heritage walk, anniversary events | Alumni connect, visit the campus |
| 02 | Dhwani | "The" / `CULTURAL FEST` | Pink | Opening night, a signature performance, behind the scenes, the crew, a photo wall | Dhwani '26, October 2 to 4, 2026 (from the current site) | Volunteer, perform |
| 03 | Drishti | "The" / `TECHNICAL FEST` | Cyan | A flagship competition, a workshop, a project showcase, the build crew, photo wall | Drishti 2026 (dates TBC) | Register a team, volunteer |
| 04 | Disha | "The" / `LEADERSHIP FEST` | Amber | A talk, a panel, a student leader, the organising team, photo wall | Disha dates TBC | Speak, attend |
| 05 | Sargam | "The" / TBC | Teal | TBC with the college | TBC | TBC |

Hero headline for each collage (scene C) is written with the fest teams. Do not publish invented statistics or claims. Rankings need a source and a year.

## 5. Intro and transitions (adapted)

- **Trail reveal.** After the welcome, the paper section draws a line from "Kulathoor" to "Moon" while a counter runs to 1939 and a headline reads `SINCE 1939` with a script `One Trail`.
- **Between chapters.** The next chapter's hero image expands out of the postcard. The stamp toast ("New stamp unlocked") fires at the end of scene H.
- **Reduced motion.** Parallax, postcard tilt and the drifting collage become fades. Sound stays off by default.

## 6. Build order

1. Fixed top bar and chapter hero (scene A) for one pilot chapter. Dhwani is the best pilot because it is photogenic.
2. Paper, grain and contour background, and the postcard transition (B).
3. Collage with drifting photos and the sub-nav (C), then About with the trail line (D).
4. Story cards and the story thread wired to the existing story screen (E, F).
5. Interlude (G), moments cards (H), then join blocks (I).
6. Stamps counter and toast.
7. Trail overview section, then the 3D campus map (I).
8. Roll the template out to the other four chapters.

## 7. Open items

- Real CET photography. The current Unsplash images are placeholders.
- Sargam's subtitle, stories and dates.
- Final headlines, facts and dates for every chapter.
- Display font. The reference pairs a heavy geometric sans with a script. The project currently uses Akira Expanded and Anton.
- Accent colour from the CET crest (maroon or gold).
- Final call to action for the top bar (`VISIT CET`, `APPLY`, or an official admissions link).
