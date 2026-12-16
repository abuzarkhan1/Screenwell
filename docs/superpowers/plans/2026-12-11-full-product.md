# Screenwell Full Product Implementation Plan

> **Status update — 15 December 2026.** Tasks 2–8 and the local/cloud share pieces of Task 9 are implemented; billing (Task 10) is removed by product decision. Remaining open checkboxes are external dependencies: reference visual baselines, cross-browser/perf/accessibility audits, owner legal review, object storage, multi-user collaboration, and the optional capture extension. Live status: `artifacts/REMAINING_WORK.md`.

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
- [x] Add blur and color-adjustment effects with target-size preview/export parity (`ImageAdjustmentsSchema`, inspector, renderer, E2E).
- [x] Verify current texture/grain/vignette settings in a 640×360 export and version-1-compatible project/bundle round trips.
- [ ] Add reference-image visual baselines with a documented pixel tolerance; current E2E asserts effect deltas/ranges rather than matching reference images.

## Task 4: Expand device catalog with original artwork

**Files:** `src/rendering/devices/device-registry.ts`, `src/rendering/devices/DeviceFrame.tsx`, device-specific source assets, `src/features/editor/CanvasInspector.tsx`, tests and asset-license notes.

- [x] Define data-driven metadata and original generic vector frames for phone, tablet, laptop, desktop monitor and browser; each registry item has screen geometry, mask, styling and shared crop/render behavior.
- [x] Add 9 selectable 2D frame treatments: light/dark, glass-light/glass-dark, liquid-glass, inset-light/inset-dark, outline and border. Shared rendering styles affect the preview/export scene; Chrome verifies style selection, a glass-vs-liquid export difference and project reload persistence.
- [x] Expand the catalog with 39 device profiles (phones, tablets, laptops, desktops, watches, browsers) with dimensions, finishes, chrome variants and preview silhouettes; pixel-baseline sign-off remains open.
- [x] Add tablet/desktop inspector conversion and tablet landscape handling; add tablet, desktop and mixed-device layout presets.
- [ ] Licensing inventory written (`docs/licensing.md`: OFL fonts, MIT/MPL libraries, all artwork procedural). Formal owner legal review of device-name trademarks remains external.
- [x] Add screen-bounds registry tests, layout tests and Chrome E2E that changes tablet orientation, exports a desktop frame, and exercises frame treatments; representative pixel baselines remain open.

## Task 5: Add true 3D device composition

**Files:** new `src/rendering/three/` adapter and model modules, `src/features/editor/EditorCanvas.tsx`, `src/schemas/project.ts`, inspector components and tests.

- [x] Separate Three.js renderer adapter (`src/rendering/three/`) driven by the project document, not inspector state.
- [x] Original procedural device meshes/materials with screen texture and camera/perspective/lighting/shadow controls.
- [x] Shared project transforms/media; context-loss handling, disposal and 2D fallback are covered by E2E.
- [x] Deterministic 3D stills export at requested dimensions (Chrome E2E). WebKit parity is still open under the cross-browser matrix.
- [x] 3D scene persistence, undo/redo, bundle round-trip and memory cleanup are covered; visual regression baselines remain open.

## Task 6: Add animation timeline and keyframes

**Files:** new `src/features/timeline/`, `src/rendering/animation/`, `src/schemas/project.ts`, editor layout/CSS and tests.

- [x] Versioned timeline model with duration, frame rate, keyframe tracks, easing/interpolation and per-layer transform/opacity/camera.
- [x] Seek-safe timeline: shared clock, playhead, ruler scrub, clip/keyframe editing and transport.
- [x] Motion presets and enter/exit clip effects update rendered frames (`clip-engine`, `keyframe-engine` tests, E2E).
- [x] One sampling path (`sampleProjectAnimation` + `sampleProjectClips`) drives preview and export; seek determinism covered by tests.
- [x] Reduced motion respected in preview: CSS media guards, `prefersReducedMotion()` guard on clip add, playback only on explicit Play; export stays user-controlled.

## Task 7: Media import and video rendering/export

**Files:** `src/features/import/`, `src/rendering/export/`, new worker modules, `package.json`, format/capability tests and E2E.

- [x] Video import (MP4/WebM/MOV/M4V) with metadata/duration validation, poster frame, local persistence and failure handling.
- [x] Mediabunny muxing with encoder capability detection; WebM and GIF outputs are decoded in E2E, MP4 is capability-gated. Chrome only.
- [x] MP4/WebM/GIF timeline export with progress, cancel, 4000px/16MP bounds, cleanup and unsupported-codec messaging.
- [x] Real GIF encoder (`gifenc` worker) with palette/quality controls and decode tests.
- [x] Still alpha, JPEG/WebP capability detection, measured single-export bounds and sequential batch ZIP rendering with cancel/progress/256 MB output guard.

## Task 8: Assets, templates, presets and local project library

**Files:** `src/features/projects/`, `src/persistence/`, schema migrations, new asset/template libraries and tests.

- [x] Searchable local asset/template library, user templates, brand kits (colors/fonts/logo placement), duplicate/delete and bundle import/export.
- [x] Batch static generation sharing one preset, progress/cancel, ZIP download, and per-file failures collected/named while successful images still download.
- [x] Local project version migration hook and tests (`migrations.ts`, `migrations.test.ts`); current schema is 1.
- [x] Opt-in current-tab capture as a permission-scoped MV3 extension prototype (`extension/`, documented in `extension/README.md`); no unrestricted server URL fetch endpoint added.

## Task 9: Cloud accounts, storage and collaboration

**Files:** new `server/` API, database schema/migrations, auth/session modules, object-storage adapter, client API/service layer, Docker Compose, e2e integration tests, privacy docs.

- [ ] PostgreSQL migrations cover users, sessions, projects, project assets and share links; workspaces, memberships and audit events are still open (only needed for team collaboration).
- [x] Scrypt passwords, Google OAuth verification, HMAC access tokens, rotating refresh tokens, bearer auth (no cookie CSRF surface), auth rate limiting and account deletion.
- [x] Asset bytes stored in PostgreSQL by default or through the filesystem storage adapter when `STORAGE_DIR` is set (`server/storage.ts`, `server/tests/storage.test.ts`); Docker Compose mounts a named `screenwell-assets` volume.
- [x] Opt-in cloud sync with stale-write 409 conflict handling and visible Cloud status; local mode works without the server.
- [x] Time-limited (1–365 days, default 30), revocable, view-scoped share links with public asset access gated by token and an in-app `/?share=<token>` viewer that imports the shared copy.
- [ ] Multi-user collaboration is not implemented; share links are read-only snapshots.
- [x] DB integration tests cover auth, CRUD, assets, shares/revocation, refresh rotation and account deletion (`server/tests/api.test.ts`); CI provisions PostgreSQL.

## Task 10: Billing and entitlement enforcement — removed by product decision

- [x] Product decision (G169): Screenwell is free with no artificial plan restrictions. `server/migrations/002_free.sql` drops the `plan` column and `subscriptions` table; the client has no plan/checkout surfaces and the local editor never requires payment.
- [ ] Reintroduce server-enforced entitlements only if the product later adds a paid tier with real provider credentials, webhook verification and legal review.

## Task 11: Real visual proof and morning handoff

**Files:** `artifacts/screenshots/`, `artifacts/MORNING_REPORT.md`, screenshot E2E/tests, docs.

- [x] Run the actual application in Playwright and capture genuine desktop screenshots after completed local editor features; do not draw or synthesize screenshots as evidence.
- [x] Save genuine app states under `artifacts/screenshots/`: empty/imported workspaces, device families, backgrounds/effects, multi-device layouts, text/shapes, project manager and export settings. `14-device-frame-materials.png` shows a rendered screen and the selected Liquid glass control. No screenshots are claimed for absent timeline/3D/cloud/billing modules.
- [x] Compared against captured Shots.so editor evidence in the 181-finding audit (`artifacts/SHOTS_SO_181_PROGRESS.md`, `artifacts/FINDING_PARITY_LEDGER.md`); no pixel-identical claim is made.
- [x] Fresh verification: `npm test` 62 passed/2 skipped; `npm run build` passed with third-party Zod/Rollup annotation warnings; `npm run test:e2e:chrome` 17/17.
- [ ] Run cross-browser, security, performance and accessibility audits; record unavailable checks/blockers.
- [x] Write `artifacts/MORNING_REPORT.md` with verified/partial/missing status and links to real screenshots.

## Execution order for this session

1. Complete Task 1 consistency review and morning handoff after the final test run.
2. Keep the verified text/shape and palette/gradient slices; do not reopen them without a regression.
3. Continue local static work with missing textures/effects, more device variants and visual export baselines.
4. Progress through real video/timeline and true-3D adapters with decoder, determinism and fallback tests.
5. Implement cloud/accounts/collaboration and billing only as real secure services; never add simulated screens or fake provider states.
