# Finding Parity Implementation Plan (G001–G181)

> **For the implementing agent:** Execute this plan in phases A–J, in order, one phase per commit-sized slice. Each slice must keep `npm run build`, `npm test` and the Chrome E2E suite green before the next slice starts.

**Goal:** Implement every finding in `artifacts/SHOTS_SO_VISUAL_GAP_REGISTER.md` (G001–G181) so each acceptance condition is demonstrably true in the local product.

**Architecture:** Keep the versioned project document as the single source of truth. Extend it additively (optional fields, no schema version bump) so existing local projects and `.launchstudio` bundles keep loading. New product data (device catalog, combos, font library, background collections, effects, size presets) lives in typed data modules, never inline in components. Visual parity is delivered by one coherent override layer (`src/app/parity.css`) loaded after the legacy stylesheet, so the 8k-line legacy CSS is not churned and the reference metrics can be read in one file.

**Tech stack:** React 19 + TypeScript + Vite + Konva/react-konva + Zustand + Zod + IndexedDB + Vitest + Playwright (Chrome channel). Bundled fonts from `@fontsource*` so preview, thumbnails and encoded exports rasterize identically.

## Global constraints

- Follow `AGENTS.md`: simple purpose, simple architecture; cut helper copy instead of decorating around it.
- Never copy Shots.so artwork, logos or copy. Every device, background, icon or mark is original or a redistributable font.
- A control is complete only when it changes the document/render output, survives save + reload, participates in undo/redo where it mutates the document, and carries a test.
- View state (zoom, pan, playhead, open menus) never lives in the exported document. Exportable transforms (tilt, perspective, image frame) do.
- Every finding gets a ledger row: ID, implementation file(s), verification (test name, measurement, or screenshot).
- Target: **all 181 implemented and verified**, with measurements attached for every metric-bearing row.

---

## Phase A — Foundation (shared services used by all later phases)

**Files:** `src/main.tsx`, `src/app/parity.css`, `src/schemas/project.ts`, `src/rendering/fonts/font-library.ts`, `src/app/transient-menu.ts`, `src/app/notify.tsx`, `src/app/ui/*`

1. Bundle Inter plus a licensed font library (Geist, DM Sans, Archivo, Instrument Serif, Fraunces, Anton, Syne, JetBrains Mono, Caveat) and expose it as typed data with per-family weights and CSS stacks (`font-library.ts`).
2. Extend the project schema additively: `image.perspective`, `image.frameStyle`, `video.playbackRate`, `text.positionPreset/autoWidth/weight`, `device.finish/displayOnly/chrome/address/uiScale`, `timeline.clips`, `canvas.watermark`, `effects.vfx/portrait/noise`.
3. One transient-menu owner (G174/G175), one notification host (G032/G157), one focus-return hook (G049/G173).
4. Parity stylesheet with reference tokens (radii 20/13/9, #fafafa groups, #ebebeb wells, type scale 11/14/18/20, tracking −0.2px) and light/dark token sets (G020).

**Acceptance:** fonts load from the bundle (no network), old projects parse unchanged, menus expose `aria-haspopup`/`aria-expanded` and one modal at a time.

## Phase B — Shell (G006–G020, G173–G181)

Rails 20px radius; 36px top cluster capsule; tab band 208×52 at (12,54) with 11/14/500 −0.2px captions and 36% ink; S/M/T shortcuts outside editable fields; Audio tab scoped to motion workflow; ⌘ opens a shortcuts popover; performance toggle (preview quality) with toast; preview mode (⌘P) that isolates the stage and restores focus; room card limited to constrained widths; toolbar shadow `0 10px 20px -5px rgba(0,0,0,.14)`; Animate button restored; layout title baseline; New shot row alignment.

**Acceptance:** measured geometry matches the register's reference numbers within 1px; shortcut tests; Escape/outside dismissal tests; focus returns to trigger.

## Phase C — Canvas (G021–G044)

Fix the shared gradient direction (orange top-left) in one geometry function; rounded clipped frame ring (G023); drop plate derived from the frame with scaled radius and original glyphs; single hover/focus card (G027) with full hit area (G028); asset picker drawer with recent assets and upload (G029) backed by a local asset index with lifecycle metadata (G030); decode progress and failure notifications (G031/G032); truthful file-type scope plus decode probing (G033/G034); first-import fit and style (G035/G036); depth tuning (G037); explicit replace vs transform (G038); composition drag tilt as one camera transaction (G039/G040); media well bound to the selected screen (G041); live navigator (G042); scene-rendered layout previews (G043); slide thumbnail bound to the active slide (G044).

**Acceptance:** hit tests at every advertised point fire the picker; gradient pixel samples match the reference corners; undo after a grid drag restores tilt in one step.

## Phase D — Inspector rail (G045–G067)

Presets card geometry/glyph/feedback/reveal/dismissal; device cell 200×48; media well 200×100 with real aspect inserts; style grid 66px rows, rendered close-ups, 11/14 captions; every swatch changes the render or is removed; inline expansion for overflow; Metal and Bezel as distinct materials; radius row and shadow title visible without scrolling; device-aware shadows with strength; slide tooling mounted in Slide mode; contextual background previews; deterministic shuffle.

## Phase E — Device catalog (G068–G089)

Original model catalog with native screen pairs for phones, tablets, laptops, desktops, wearables and browser; anchored grid with independent scrolling and category navigation retaining search; dimensions per model; finish previews; configure a slot before import; finishes separate from frame treatment; display-only rendition; browser chrome variants with editable address and UI scale; six additional combos; representative combo scenes; independent slots; slot selector; layout count filter vs slide navigation; two-up keeps type and permits blank partner; angled layout keeps the screenshot family.

## Phase F — Transform (G090–G099)

Zoom and tilt menus portal above the preview outside clipping; continuous zoom with numeric entry (50–400%); view zoom stored separately from exportable transform; image perspective (G093); two-axis camera manipulator anchored inside the viewport; single active mode with outside dismissal; camera distance in context; layout active ring geometry; layouts enabled before import.

## Phase G — Backgrounds (G100–G110)

Magic colors derived and cached on decode; solid swatches with custom color; original curated collections (Glass, Desktop, Abstract, Earth, Cosmic, Mystic, Radiant); preview-only checkerboard; optional image library; noise/texture family with intensity; VFX set with preview and render paths; portrait focal mask (position, shape, rotation, size); scene assets; canvas-bound watermark; text treatments moved to the contextual rail.

## Phase H — Text and motion (G111–G121, G133–G151)

Side-aware text insertion; text list and switching; left/top/right/bottom position presets; paged type specimens; font family and weight selectors bound to the bundled library; selection popover with character controls; inline icon insertion; text units (letter/word/line/block) and phases (enter/emphasis/exit) with mirror; per-unit styles rendered in preview and export. Clip-based motion engine: linked workspace, default duration, dedicated transport, interactive ruler, playback before the first clip, synchronized playhead, media lanes, intro lane, hover-to-time insertion, click to create an interval, response curves, enter/exit browsers, optional overlay, auto-open on video import, playback-rate mapping, video lane metadata, encoder-gated frame rates, validated duration ceiling.

## Phase I — Export and library (G152–G169)

Anchored export popover with advanced disclosure; shared compact button metrics; explicit output target with 1920-equivalent default; dimension-derived quality names; accurate limits with resource-aware targets; completion notification outside the popover; WebP verified by encoded MIME while keeping local capability; explicit motion output; GIF bounds shown before selection; unified preset definitions. Library: side drawer shell that keeps editor context; device vs account persistence labels; shared and asset views with ownership metadata; single account flow; appearance grouped in settings; version about; no artificial commercial restriction.

## Phase J — Responsive and verification (G170–G173 + ledger)

1024×768 collapses the preview rail into the left stack while export stays reachable; 768×1024 defined tablet support; 390×844 keeps editing and offers a handoff. Then: run `npm run build`, `npm test`, `npm run test:e2e:chrome`, a geometry measurement script and a capture pass; write `artifacts/FINDING_PARITY_LEDGER.md` with one verified row per finding (implementation path + evidence) and record any row that cannot be truthful as an explicit open item with its reason.
