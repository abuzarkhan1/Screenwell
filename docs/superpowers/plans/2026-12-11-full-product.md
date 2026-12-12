# Screenwell Full Product Implementation Plan

> **For agentic workers:** Execute this plan in small verified vertical slices. Keep the current working static editor intact; do not replace its renderer or persistence model wholesale.

**Goal:** Evolve Screenwell from its local static editor into a full product-design studio with image/video media, original or properly licensed device mockups, 2D/3D composition, animation, export, reusable projects, optional cloud collaboration, accounts, and paid entitlements.

**Architecture:** Keep the versioned project document as the portable source of truth and retain local-first editing. Introduce typed renderer adapters for Konva 2D, Three.js 3D and deterministic frame rendering; cloud identity, storage and billing are separate services that sync an explicit subset of project metadata/assets and never silently upload user media. Every remote capability must have an explicit consent, failure, deletion and offline path.

**Tech Stack:** Existing React + TypeScript + Vite + Konva + Zustand + Zod + IndexedDB + Vitest + Playwright. Add Three.js for actual 3D, a video mux/encode path only after a codec prototype passes target-browser tests, and a separate API/PostgreSQL/object-storage layer for accounts and cloud features. Do not add a payment SDK or production cloud provider until its server-side secrets and deployment configuration exist.

## Global Constraints

- Preserve `AGENTS.md`: simple purpose/architecture/design; remove helper copy when the layout can explain itself.
- Use original or commercially redistributable assets; never copy Shots.so logos, templates, exact device artwork, or site copy.
- A control is complete only when it changes the project/render output, survives save/reload, participates in undo/redo where applicable, and has a test.
- Keep `.launchstudio` import/export backward compatible; add explicit schema migrations before persisted schema-breaking changes.
- Keep local mode functional without accounts, network, payments, or cloud credentials.
- Never store secrets in source, browser storage, screenshots, fixtures, or docs.
- Docker containers/volumes named for other projects are not Screenwell infrastructure; do not start, mutate, or delete them.
- Claims in the morning report must distinguish executed tests from plans and external credentials still required.

---

## Task 1: Reconcile product docs and establish a verified reference baseline

**Files:** `docs/PRD.md`, `docs/architecture.md`, `docs/plan.md`, `docs/research.md`, this plan, `artifacts/MORNING_REPORT.md`.

- [x] Replace the old “free MVP only” boundary with staged full-product requirements across core editor, media, 2D/3D, effects, timeline/video, asset library, local/cloud projects, collaboration, account security, billing, deployment and operations.
- [x] Preserve verified facts vs interpretation about Shots.so. The official homepage fetch records public claims for mockups, layouts, magic backgrounds, effects, video/animation, social/App Store exports, custom sizes and shareable links; it does not prove internal renderer, exact device catalog or data path.
- [x] Add architecture decisions for optional cloud mode, project ownership, media retention/deletion, billing secrets and local-mode behavior.
- [x] Record Docker inventory: no running containers or Compose projects; existing stopped PostgreSQL services are unrelated. No database connectivity is claimed.
- [x] Keep missing user research, legal asset review, production credentials and cross-browser checks explicitly pending.
- [x] Final docs consistency review and Hinglish morning report completed after the final verification run.

## Task 2: Add functional text and shape layers

**Files:** `src/schemas/project.ts`, `src/features/editor/EditorCanvas.tsx`, `src/features/editor/CanvasInspector.tsx`, `src/features/import/ImportPanel.tsx`, `src/app/App.tsx`, `src/app/styles.css`, `src/schemas/project.test.ts`, `e2e/editor.spec.ts`.

**Interfaces:**
- Add `TextLayer` with bounded text, width/height, font family allow-list, size, weight, line-height, alignment, color and common layer transform.
- Add `ShapeLayer` with `rect | ellipse | line | arrow`, dimensions, fill/stroke/stroke width, opacity and corner radius.
- Extend the discriminated `Layer` union; preserve old image/device payloads and bundle round trips.

- [x] Add schema tests for valid text/shape layers and rejection of invalid dimensions, unsupported font values, invalid colors and oversized content.
- [x] Add Add Text / Add Shape actions; inspector changes commit through project history.
- [x] Render text and each shape with Konva nodes in the shared scene so static export uses the same renderer.
- [x] Support selection, transform, reorder, hide, delete, undo/redo, autosave and portable bundle project representation.
- [x] Add E2E for text content/style, every shape kind, history, reload and exported output.
- [x] Fresh verification: `npm test` passed; `npm run build` passed; complete Chrome E2E passed (final count recorded in the morning report).

## Task 3: Complete local creative effects and palette tools

**Files:** `src/schemas/project.ts`, `src/rendering/backgrounds/`, `src/features/editor/CanvasInspector.tsx`, `src/features/editor/EditorCanvas.tsx`, `src/app/styles.css`, related unit/E2E tests.

- [x] Add radial gradients and multiple editable color stops with validated order, angle and color values; Chrome E2E verifies reload and real export pixels.
- [x] Add deterministic screenshot-palette extraction in a Worker with downsampling, stable-result tests and a synchronous fallback. Worker cancellation remains unimplemented and must stay explicit.
- [x] Add deterministic, editable paper and linen background textures as generated local pixel data; preview, target-size still export, project reload and portable bundle behavior are covered.
- [x] Add non-destructive grain and vignette controls whose preview and still export share the same scene; verify bounded settings, undo/redo, persistence, bundles and exported pixels.
- [ ] Add blur and color-adjustment effects with target-size preview/export parity.
- [x] Verify current texture/grain/vignette settings in a 640×360 export and version-1-compatible project/bundle round trips.
- [ ] Add reference-image visual baselines with a documented pixel tolerance; current E2E asserts effect deltas/ranges rather than matching reference images.

## Task 4: Expand device catalog with original artwork

**Files:** `src/rendering/devices/device-registry.ts`, `src/rendering/devices/DeviceFrame.tsx`, device-specific source assets, `src/features/editor/CanvasInspector.tsx`, tests and asset-license notes.

- [x] Define data-driven metadata and original generic vector frames for phone, tablet, laptop, desktop monitor and browser; each registry item has screen geometry, mask, styling and shared crop/render behavior.
- [x] Add 9 selectable 2D frame treatments: light/dark, glass-light/glass-dark, liquid-glass, inset-light/inset-dark, outline and border. Shared rendering styles affect the preview/export scene; Chrome verifies style selection, a glass-vs-liquid export difference and project reload persistence.
- [ ] Expand the catalog with more quality-reviewed variants and thumbnails; establish reference visual standards before claiming parity.
- [x] Add tablet/desktop inspector conversion and tablet landscape handling; add tablet, desktop and mixed-device layout presets.
- [ ] Complete formal visual/legal review and a licensing inventory for bundled external textures/fonts/models; avoid brand names/logos without explicit rights.
- [x] Add screen-bounds registry tests, layout tests and Chrome E2E that changes tablet orientation, exports a desktop frame, and exercises frame treatments; representative pixel baselines remain open.

## Task 5: Add true 3D device composition

**Files:** new `src/rendering/three/` adapter and model modules, `src/features/editor/EditorCanvas.tsx`, `src/schemas/project.ts`, inspector components and tests.

- [ ] Add a separate Three.js renderer adapter; do not make the React inspector or Konva state the 3D source of truth.
- [ ] Create original procedural generic device meshes/materials and attach the screen image as a texture; offer controlled camera/orbit, position, perspective and light/shadow parameters.
- [ ] Share project transforms and resolved media with the 2D scene adapter; handle context loss, disposal and unsupported WebGL with a usable 2D fallback.
- [ ] Render deterministic stills at requested output dimensions and verify preview/export parity on Chrome and WebKit before exposing export controls.
- [ ] Add scene persistence, undo/redo, bundle, memory cleanup and visual regression tests.

## Task 6: Add animation timeline and keyframes

**Files:** new `src/features/timeline/`, `src/rendering/animation/`, `src/schemas/project.ts`, editor layout/CSS and tests.

- [ ] Define a versioned timeline model with duration, frame rate, tracks, keyframes, easing, interpolation and per-layer transform/opacity/camera properties.
- [ ] Add a seek-safe timeline: playhead, scrub, track selection, add/remove/move keyframe, duration and playback controls.
- [ ] Add tested zoom, tilt, pan, parallax and transition presets whose parameter edits update actual rendered frames.
- [ ] Use one deterministic `renderAt(time)` path for preview and export; test random-access seek order for identical frame output.
- [ ] Respect reduced motion in UI preview; export behavior remains explicitly user controlled.

## Task 7: Media import and video rendering/export

**Files:** `src/features/import/`, `src/rendering/export/`, new worker modules, `package.json`, format/capability tests and E2E.

- [ ] Implement video file import with metadata/duration/codec validation, poster extraction and local-only persistence; handle unsupported/corrupt media without losing the project.
- [ ] Prototype Canvas/WebCodecs and muxing support against current target browsers; choose a real output container only after testing the produced file in independent decoders.
- [ ] Provide a supported-browser MP4/WebM export path with progress, cancel, memory bounds, cleanup and readable failure/retry guidance; do not label an unsupported codec as exported.
- [ ] Add GIF only with a real encoder and explicit palette/quality settings; add tests that decode produced files and verify dimensions/duration.
- [ ] Add still export alpha, JPEG/WebP capability and high-resolution stress tests; add sequential batch rendering with per-item failures only after single export remains bounded.

## Task 8: Assets, templates, presets and local project library

**Files:** `src/features/projects/`, `src/persistence/`, schema migrations, new asset/template libraries and tests.

- [ ] Add searchable local asset/template library with user-created templates, style presets, brand colors/fonts/logo placement and duplicate/delete/import/export.
- [ ] Add batch static generation that shares one project preset, shows per-file output/errors and downloads a real archive without retaining every decoded image in memory.
- [ ] Add local project version migration and recovery tests before adding persisted fields.
- [ ] Add opt-in current-tab capture only as a permission-scoped extension experiment; do not add an unrestricted server URL fetch endpoint without SSRF threat model/review.

## Task 9: Cloud accounts, storage and collaboration

**Files:** new `server/` API, database schema/migrations, auth/session modules, object-storage adapter, client API/service layer, Docker Compose, e2e integration tests, privacy docs.

- [ ] Define PostgreSQL entities, constraints and migrations for users, sessions, workspaces, memberships, projects, assets, share links and audit events.
- [ ] Add secure password/OAuth session handling, CSRF protections, rate limiting, account deletion and least-privilege workspace authorization.
- [ ] Add an object-storage abstraction; local development may use a new isolated service only after confirming no existing Screenwell service. Keep provider credentials in environment variables, never repository files.
- [ ] Add opt-in cloud sync with conflict handling and visible local/cloud status. Local-only mode must continue to work without server/database availability.
- [ ] Add time-limited, revocable share links with explicit view/edit scope and safe asset access; do not expose private bucket paths.
- [ ] Add collaboration only after permissions and concurrent-edit conflict behavior are tested with multiple real users/sessions.
- [ ] Add DB integration tests for create/read/update/delete, migrations and restart persistence. Do not touch unrelated Docker volumes.

## Task 10: Billing and entitlement enforcement

**Files:** server billing routes/webhooks, entitlement model/migrations, client plan states, billing E2E and security tests.

- [ ] Select a provider and define products/entitlements only after account/cloud data model is stable.
- [ ] Create checkout/portal sessions server-side; validate provider webhook signatures, idempotency and subscription state transitions.
- [ ] Enforce entitlements on trusted server APIs and high-cost cloud jobs; browser-only UI gating is not security.
- [ ] Keep the no-payment local editor usable if billing keys or provider availability are absent; show unavailable state rather than pretending payment succeeded.
- [ ] Run provider sandbox tests with test credentials injected through environment; production billing is blocked until the owner supplies production account/secrets and approves legal/tax requirements.

## Task 11: Real visual proof and morning handoff

**Files:** `artifacts/screenshots/`, `artifacts/MORNING_REPORT.md`, screenshot E2E/tests, docs.

- [x] Run the actual application in Playwright and capture genuine desktop screenshots after completed local editor features; do not draw or synthesize screenshots as evidence.
- [x] Save genuine app states under `artifacts/screenshots/`: empty/imported workspaces, device families, backgrounds/effects, multi-device layouts, text/shapes, project manager and export settings. `14-device-frame-materials.png` shows a rendered screen and the selected Liquid glass control. No screenshots are claimed for absent timeline/3D/cloud/billing modules.
- [ ] Compare the local editor against direct Shots.so editor evidence; the official homepage was researched, but no direct editor screenshot/pixel comparison was verified. Do not claim pixel-perfect parity.
- [x] Fresh verification: `npm test` 62 passed/2 skipped; `npm run build` passed with third-party Zod/Rollup annotation warnings; `npm run test:e2e:chrome` 17/17.
- [ ] Run cross-browser, security, performance and accessibility audits; record unavailable checks/blockers.
- [x] Write `artifacts/MORNING_REPORT.md` with verified/partial/missing status and links to real screenshots.

## Execution order for this session

1. Complete Task 1 consistency review and morning handoff after the final test run.
2. Keep the verified text/shape and palette/gradient slices; do not reopen them without a regression.
3. Continue local static work with missing textures/effects, more device variants and visual export baselines.
4. Progress through real video/timeline and true-3D adapters with decoder, determinism and fallback tests.
5. Implement cloud/accounts/collaboration and billing only as real secure services; never add simulated screens or fake provider states.
