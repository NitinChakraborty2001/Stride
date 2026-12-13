# Stride — Plant Protein Bar Showcase

Interactive four-section product landing page for **Stride**, a fictional plant protein bar brand featuring five flavours (`Peanut Cocoa`, `Berry Oat`, `Salted Caramel`, `Mint Chip`, and `Strawberry`). A single full-viewport WebGL scene (`Three.js 0.160.0`) renders every 3D wrapper bar on the page while the selected flavour bar travels continuously as one object from the hero carousel, through a pinned four-step ingredient showcase and 20-piece ingredient storm, down onto its matching card in the shop grid.

---

## Repository Structure

```text
Stride/
├── index.html                                    # Semantic HTML5 document, font preloads, SVG UI icons, Three.js import map
├── ReadMe.MD                                     # Complete codebase architecture & technical reference
└── Assets/
    ├── Favicon.png                               # Site favicon (4,349 B)
    ├── CSS/
    │   └── Style.css                             # Self-hosted @font-face declarations, tokens, sprite helpers, & responsive breakpoints
    ├── JavaScript/
    │   └── Script.js                             # Three.js WebGL 3D bar engine, procedural back textures, gestures, scroll choreography & cart logic
    ├── Images/
    │   ├── stride-sheet.webp                     # Active 2200×1244 WebP sprite & WebGL texture sheet (cropped via CSS & canvas rects)
    │   └── stride-sheet-raw.png                  # Original 2688×1520 transparent PNG master sheet
    └── Fonts/
        ├── archivo-black-400-latin.woff2         # Archivo Black 400 (display headlines, counters, bar back headers)
        ├── dm-mono-400-latin.woff2               # DM Mono 400 (captions, ingredient/nutrition copy)
        ├── dm-mono-500-latin.woff2               # DM Mono 500 (Skip pill, Autoplay label, emphasized nutrition rows, price)
        └── inter-variable-latin.woff2            # Inter 100–900 variable (navigation, brand wordmark, UI buttons)
```

---

## Local Development

Because `index.html` loads ES modules (`./Assets/JavaScript/Script.js`) via `<script type="module">` and `<script type="importmap">`, serve the repository over a local static HTTP server rather than opening `index.html` directly via `file://`:

```sh
python3 -m http.server 8080
# or
npx serve .
```

Then visit `http://localhost:8080/`.

---

## Design Tokens & Scaling Units

| Token | Value / Formula | Role |
|---|---|---|
| `--ink` | `#1c1a1f` | Primary text and dark UI surfaces |
| `--cream` | `#f0e8e0` | Page and `#shop` background, light text on dark surfaces |
| `--dark` | `#191a1e` | `#range` 3-pack builder background |
| `--flav` | Active flavour hex (default `#ab9ac4`) | Live background colour for `#flavors` and `#inside` |
| `--ease` | `cubic-bezier(.22, .8, .24, 1)` | Shared UI transition easing |
| `--sheet` | `url("../Images/stride-sheet.webp")` | Master sprite sheet for all `.spr` elements |
| `--u` | `min(100vw / 1440, 100vh / 900)` | Hero 1440 × 900 centred frame unit |
| `--w` | `100vw / 1440` | Width-proportional unit for scrolling sections (`#shop`, `#range`) |
| `--n` | `min(100vw / 1440, 1px)` | Navigation bar scaling unit |
| Section 2 `k` | Desktop / landscape: `min(vw / 1440, vh / 900)` · Phone portrait: `min(vw / 390, vh / 780)` | Applied via `transform: translate(-50%, -50%) scale(k)` |

---

## Assets, Fonts & Sprite Sheet Mapping

### Image, Video & CDN Dependencies
- **Master Sprite & WebGL Sheet (`Assets/Images/stride-sheet.webp` / `Assets/Images/stride-sheet-raw.png`):**
  - Resized WebP (`2200 × 1244`, used by `--sheet` in `Assets/CSS/Style.css` and `SHEET_URL` in `Assets/JavaScript/Script.js`).
  - All crop boxes are defined in the `2688 × 1520` logical coordinate space (`SW = 2688`, `SH = 1520`).
  - WebGL texture slicing scales crop rectangles proportionally by `naturalWidth / 2688` and `naturalHeight / 1520`.
  - CSS `.spr` elements use `pad = 4` for wrappers and `pad = 0` for ingredient bits with:
    - `background-size: (SW / w) * 100% (SH / h) * 100%`
    - `background-position: (x / (SW - w)) * 100% (y / (SH - h)) * 100%`
- **Intro Clip:** Streamed from CloudFront (`hf_20261116_131908_b6239896-c077-450c-ad91-575153973fcf.mp4`) inside `#intro`.
- **Three.js (`0.160.0`):** Loaded via `<script type="importmap">` from `cdn.jsdelivr.net/npm/three@0.160.0/` (`three` and `three/addons/environments/RoomEnvironment.js`).

### Flavour & Sprite Coordinate Reference

| # | Flavour | Wrapper Crop `[x, y, w, h]` | Hex Colour | Ingredient Bit Used | Back Ingredients Copy |
|---:|---|---|---|---|---|
| 0 | Peanut Cocoa | `98, 145, 403, 849` | `#b79474` | Bit 1 (`110, 1125, 280, 255`) | Peanuts, oats, dates, cocoa, pea protein, sea salt. |
| 1 | Berry Oat | `620, 145, 402, 849` | `#ab9ac4` | Bit 0 (`650, 1090, 340, 305`) | Oats, blueberries, raspberries, dates, pea protein, almonds. |
| 2 | Salted Caramel | `1137, 145, 402, 849` | `#d1ad6c` | Bit 2 (`1175, 1110, 320, 285`) | Dates, cashews, oats, pea protein, sea salt, vanilla. |
| 3 | Mint Chip | `1661, 145, 402, 849` | `#94bdb4` | Bit 3 (`1680, 1085, 380, 305`) | Oats, dark chocolate, almonds, pea protein, peppermint oil. |
| 4 | Strawberry | `2184, 145, 403, 849` | `#d396a7` | Bit 4 (`2280, 1095, 250, 295`) | Oats, strawberries, dates, cashews, pea protein, lemon. |

### Self-Hosted Fonts (`Assets/Fonts/`)
All four latin WOFF2 files are preloaded in `index.html` and declared with `font-display: swap` in `Assets/CSS/Style.css`. Before generating procedural 3D wrapper back canvases, `Assets/JavaScript/Script.js` awaits `document.fonts.load` for `Archivo Black 400`, `DM Mono 400`, `DM Mono 500`, and `Inter 700`.

---

## Architecture & Technical Design

### 1. Global Layering & Stacking Context
One fixed WebGL canvas (`<canvas id="gl">`, `z-index: 2`, `pointer-events: none`, sized to `window.innerHeight`) sits as the first child of `<body>`:
- **Under `<canvas id="gl">`:** Section backgrounds (`#flavors`, `#inside`, `#shop`, `#range`), `.reveal`, `.rings`, `.bits`, `#count` (`z-index: 1`), `.in-dark`, `.in-num`, and all Shop cards / 3-Pack Builder elements.
- **Above `<canvas id="gl">`:** `#inFront` (`z-index: 3`, synced per frame via `translate3d(0, pinY, 0)` to mirror sticky positioning for `.in-head`, `.in-icons`, `.in-cap`, and `.storm`), `#nav` (`z-index: 50`), Hero interactive/text controls (`#play`, `#title`, `#auto` at `z-index: 60`), flying cart sprite clones (`.fly-bar` at `z-index: 70`), and `#intro` (`z-index: 100`).
- `#flavors` intentionally avoids `isolation` or stacking-context creation so `#title`, `#play`, and `#auto` remain above the 3D bars while `#count` and `.bits` render behind them.

### 2. Real-Time 3D Wrapper (`Assets/JavaScript/Script.js`)
- **Geometry:** Shared pair of `PlaneGeometry(1, BH, 30, 64)` surfaces (`BH = (849 + 8) / (403 + 8) ≈ 2.085`). Vertices inside `ev < 0.062` form toothed crimp seals (`z = 0.006 + 0.006·|sin(u·π·34)|`), while the body forms a puffed foil pillow (`across = (max(0, 1 − ex^2.6))^0.62`, `along = (clamp((ev − 0.062) / 0.11, 0, 1))^0.7`, plus subtle crinkle `0.004·sin(23u + 31v)·across`). The back surface negates `z`, mirrors `u → 1 − u`, reverses triangle winding, and recomputes vertex normals.
- **Materials & Environment:** Per-bar `MeshPhysicalMaterial` (`roughness: 0.45`, `metalness: 0`, `clearcoat: 0.5`, `clearcoatRoughness: 0.32`, `envMapIntensity: 0.42`, `alphaTest: 0.5`, `transparent: true`) lit by `PMREMGenerator` + `RoomEnvironment(0.04)`, white `AmbientLight(0.55)`, and directional key light `1.1` from `(-0.6, 0.9, 1.4)`.
- **Procedural Back Canvas:** Mirrors the wrapper alpha silhouette, applies `source-atop` flavour fills (`0.9` body / `0.35` crimp seals) and horizontal foil sheen, then draws `STRIDE`, `<FLAVOUR> · 50 G`, the 7-row rounded white nutrition panel (`Calories 210` through `Salt 0.2 g`), wrapped `INGREDIENTS`, deterministic seeded barcode, and `PRESSED, NOT BAKED`.
- **Contact Shadows:** Separate radial-gradient plane per bar (`1.25 × 1.04·BH`, `depthWrite: false`, `renderOrder: -1`), offset `-0.05·h` in Y and `-0.32·h` in Z, horizontally foreshortened by `max(0.3, |cos(ry)|)`.
- **Camera Mapping:** `D = clamp(1500·min(vw / 1440, vh / 900), 1000, 2200)` with `fov = 2·atan((vh / 2) / D)` so `1` Three.js unit equals `1` CSS pixel at `z = 0`. Rotation order is `ZYX` (`rx`, `ry`, `-rz`).

### 3. Hero Arc Slots (`#flavors`)

| `\|k\|` | `dx (u)` | `dy (u)` | `height (u)` | `rz (°)` | `ry (°)` | `z (u)` |
|---:|---:|---:|---:|---:|---:|---:|
| `0` | `0` | `0` | `430` | `0` | `0` | `0` |
| `1` | `245` | `24` | `330` | `4` | `16` | `-34` |
| `2` | `452` | `44` | `312` | `8` | `26` | `-68` |
| `3` | `660` | `80` | `296` | `12` | `34` | `-102` |
| `4` | `860` | `118` | `280` | `15` | `40` | `-136` |

- Opacity stays `1` up to `|k| = 3.3` and fades to `0` by `|k| = 3.9`.
- At `12%` of each slide (`650 ms + 160 ms/extra slot`, `cubic-bezier(.25, .75, .2, 1)`), fires the `420 ms` feathered radial colour reveal, directional per-letter WAAPI title rise, and counter crossfade.

### 4. Pinned Showcase Steps & Storm (`#inside` + `#inFront`)
Scroll progress `p = clamp(-sectionTop / (sectionHeight - vh))` maps `step = floor(min(p, 0.759) / 0.19)` and storm `q = clamp((p - 0.76) / 0.24)`:

| Step | Headline | Caption | Target `ry` |
|---|---|---|---|
| `01` | `REAL FOOD, / FIRST` | Oats, nuts, fruit. / Nothing you can't say. | `0°` (front) |
| `02` | `PRESSED, / NOT BAKED` | Real ingredients. / Clean energy. | `180°` (back nutrition panel) |
| `03` | `WRAPPED / SAME DAY` | Cold-pressed at dawn. / Sealed by noon. | `360°` (front) |
| `04` | Active flavour name (one word per line) | 12g plant protein. / No crash. | `720°` (full extra turn) |

- Step transitions trigger a time-based `720 ms / 180°` sine ease-in-out flip with a `38%` text crossfade.
- Over `q ∈ (0, 1)`, `#inDark` fades to `0.42`, the bar spins `+720°`, and 20 seeded ingredient sprites (`70%` active flavour bit, `30%` random) burst outward once.

### 5. Traveller Blending (`A → B → C`) & Fly-to-Cart
- **Traveller:** Interpolates the selected bar `jT` from Hero arc (`A`) → `#inBar` (`B`) over `p1 = clamp(1 - insideTop / vh)` → matching `#shop` card `.pk` (`C`) over `p3 = clamp((vh - shopTop) / (0.7 * vh))`. On `.gl`, `.card.live .pk` hides its flat sprite so the 3D bar lands seamlessly on its card.
- **Fly-to-Cart:** Clones each source sprite at its exact viewport rect (`z-index: 70`) and animates over `900 ms` (`cubic-bezier(.5, 0, .2, 1)`, `120 ms` stagger) via a lifted mid-arc (`45%`) into `#bagBtn`, bumping the basket and updating `#bagBadge` + `#cartSummary`.

---

## Interactive Controls & Keyboard Shortcuts

- **Intro (`#intro`):** Click `#skip` to enter the hero immediately; otherwise plays `0.55 s → 4.6 s`, shows the `#intro.stamped` logo pop (`380 ms` + `650 ms` hold), and sweeps the hero arc in (`pos: -2.6 → 1`).
- **Hero Carousel:** Drag/flick `.arc` (mouse or touch), click any visible 3D bar (raycast), click `#play` (`→`), press `ArrowRight` / `ArrowLeft` (when hero is ≥ 50% in view), or toggle `#auto` (`3200 ms` Autoplay).
- **Pinned Showcase:** Scroll through `#inside` or click any of the four `.in-icon` step buttons to smooth-scroll to that step.
- **Shop Grid:** Hover cards for 3D tilt (fine pointers), click a card's bar for squash poke (applied to the live 3D bar on the active card), or click `+` to fly a bag into the basket.
- **3-Pack Builder:** Auto-fills 3 slots (`selected + next two`) on first `30%` intersection; click `×` to remove a slot, click thumbnails to add flavours, and click `#buy` (`$7.48`) to fly all three bars to the basket.
- **Navigation & Basket:** Unified `64×64` Stride circular emblem (shared by `#intro .stamp` and `#nav .brand-mark`, inverting automatically in `#nav.dark`). Click `#bagBtn` to toggle the native `[popover="auto"]` basket summary (`#cartPopover`) and `#cartClear` to reset the basket; `% OFF` and `First Dibs` smooth-scroll to `#range` and `#shop`.

---

## Responsive Design, Verification & Accessibility

### Breakpoints & Ultra-Mobile Matrix
Verified with zero horizontal overflow and zero control overlap across all 8 viewports (`1440×900`, `1024×768`, `768×1024`, `844×390`, `667×375`, `390×844`, `320×680`, `320×568`):
- **Desktop (`≥ 820px`):** `1440×900` hero/inside frame scaling (`--u`, `--w`, `--n`).
- **Desktop-short (`≥ 820px, ≤ 560px` height):** Relocates `#count` and `#auto` to top-right and compacts `#range` padding.
- **Phone (`< 820px`):** `64px` top bar, floating bottom navigation pill, `390×780` Section 2 frame, horizontal scroll-snap shop card strip (`overscroll-behavior-x: contain`), vertical stacked builder, and WebGL pixel ratio capped at `1.75`.
- **Short Portrait (`< 820px, ≤ 620px` height, portrait):** Tightens `#title`/`#play` bottom offsets, lifts hero arc centre, and compacts `#range` slots/typography so `#buy` clears the floating navigation pill even at `320×568`.
- **Phone Landscape (`≤ 500px` height, landscape):** Keeps `.pill` inline on `< 820px` landscape, uses the horizontal `1440×900` Section 2 frame across all landscape orientations, lowers `#title` (`bottom: 12px`, `36px`) and `#play` (`bottom: 58px`) between arc and bottom, compacts `#shop` cards to `min(72svh, 290px)` on `< 820px` landscape, and switches `#range` to a two-column layout on `< 820px` landscape.
- **Ultra-Narrow (`≤ 359px`):** Hides `.brand-name`, compacts `#count`/`#auto` above the centre bar, scales builder glow to `82%` width, and compacts spacing so `#buy` stays clear of the bottom navigation pill.

### Accessibility & Reduced Motion
- Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<section>`), single `<h1>` with `aria-live="polite"`, native `<button>` controls with `aria-label` / `aria-pressed`, native `[popover="auto"]` basket summary (`#cartPopover`), `:focus-visible` outlines, and `@media (forced-colors: active)`.
- Full `@media (prefers-reduced-motion: reduce)` support: skips `#intro` immediately to Berry Oat, disables Autoplay, makes flavour swaps and Section 2 flips instant, disables idle float/bob/storm/smooth-scrolling, and keeps hero bits static at `0.55` opacity.
