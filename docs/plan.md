# Plan: Screenwell (phase-wise implementation roadmap)

> **Status update — 15 December 2026.** The 181-finding Shots.so parity register is 180 resolved / 1 partial (G166 Google sign-in needs a real client ID). Motion/video, Three.js 3D devices, templates/brand kits, batch export, cloud accounts/sync/shares, schema migration hook, terms and licensing inventory are implemented. Billing was removed by product decision (G169, free product). Open items below are verification/audit tasks (visual baselines, cross-browser matrix, accessibility, performance/memory stress), external legal/user-validation work, and the optional current-tab capture extension; each is listed in `artifacts/REMAINING_WORK.md`.

Version: 0.3  
Date: 11 December 2026  
Owner: Solo founder/developer  
Related: `PRD.md`, `architecture.md`, `research.md`

**Full-product target:** local-first creative studio with image/video media, extensive device mockups, 2D/3D rendering, backgrounds/effects, text/shapes, animation/video export, reusable assets/templates, cloud accounts, sharing/collaboration and subscription entitlements. Neeche ke phases dependency order hain—not feature exclusions or an MVP boundary. Detailed tasks and live status: `superpowers/plans/2026-12-11-full-product.md`.

Yeh staged engineering plan hai, schedule commitment nahi. Video codec quality, original/licensed device assets, cloud security, external credentials aur browser support se timeline materially change hogi.

---

## 0. Plan goals

- Har phase par working demo, measurable exit criteria aur honest implementation status.
- Local editing offline aur account ke baghair usable rahe; cloud/account/billing independent, explicit-consent services hon.
- Device library, effects, video/timeline, true 3D, project assets, collaboration and billing sab full-product requirements hain. Phase order unhein exclude nahi karta.
- Module tab complete ho jab real behavior, persistence, tests and renderer/export parity evidence maujood ho.

---

### Current implementation status (verified 11 December 2026; local-first static editor only)

- Functional local 2D editor includes image import, original generic phone/tablet/browser/laptop/desktop monitor frames with 9 selectable 2D frame treatments, crop/transform, 11 editable layouts, solid/linear/radial multi-stop backgrounds, local palette extraction, deterministic paper/linen background textures, grain/vignette effects, text/shape layers, IndexedDB projects, portable bundles, and PNG/JPEG/WebP still export.
- [x] Fresh verification and final command counts are recorded in `artifacts/MORNING_REPORT.md`: unit tests 62 passed/2 skipped, production build passed with third-party Zod/Rollup warnings, Chrome E2E 17/17.
- Frame-style E2E checks actual export difference between glass-light and liquid-glass, and reload persistence after selecting the saved layer. It does not establish exact rendering parity with Shots.so.
- Build emitted third-party Zod/Rollup pure-annotation warnings. Cross-browser matrix, visual parity baselines, accessibility/performance audit, legal asset review, customer interviews, and public beta readiness are not established.
- The checklists below describe verified slices, not overall completion. Full-product modules and remaining gaps stay open in the linked implementation plan.

---

## 1. Phase overview

| Phase | Estimate | Theme | Exit criteria |
|---|---:|---|---|
| 0 | Ongoing | Customer, asset, privacy and format research | Real workflow evidence; risks and decisions documented |
| 1–4 | Foundation complete; hardening open | Local static editor, 2D mockups, backgrounds, text/shapes, save/export | Automated tests pass; representative visual/export baselines still required |
| 5 | Not estimated | Full static creative engine: expanded original device catalog, effects/textures, templates, brand presets and batch | Real editable/rendered behavior, persistence, bounded-memory tests and asset rights records |
| 6 | Not estimated | Video import, seek-safe timeline, animation and video export | Independent decoding, deterministic seeking, cancel/progress and memory tests |
| 7 | Not estimated | True 3D devices and scenes | Separate renderer, fallback, resource cleanup and preview/export parity |
| 8 | Not estimated | Accounts, cloud sync, sharing and collaboration | Authorization, deletion/revocation, conflict and database restart tests |
| 9 | Not estimated | Billing, server entitlements and operations | Provider sandbox, verified webhooks, security/legal readiness |
| 10 | Not estimated | Release hardening and user validation | Browser/accessibility/performance/legal gates and real user feedback |

---

## 2. Phase 0: Validation and setup

### 2.1 Validation

- [ ] 10–15 indie developers/SaaS founders se recent-workflow interviews.
- [ ] Interviewee ka last screenshot/creative workflow samjhein: source, tools, output sizes, time, publishing channel.
- [ ] URL capture, batch, privacy aur template needs ko leading questions ke baghair test karein.
- [ ] 3–5 users se Figma/HTML prototype par actual task complete karwayein.
- [ ] Primary persona aur first-release use case ka one-page decision record likhein.
- [ ] Waitlist/landing page optional; email sirf explicit signup par collect ho.

Interview prompts `research.md` section 8 mein hain.

### 2.2 Setup

- [x] Single app repo; monorepo nahi.
- [x] Vite + React + TypeScript.
- [x] Vitest aur Playwright E2E setup.
- [ ] Lint/format workflow.
- [ ] Static preview deployment; provider ki current free-tier limits check.
- [x] Short README aur privacy/network behavior note.
- [x] Contribution workflow (`CONTRIBUTING.md`, `.github` PR and issue templates).

**Exit criteria: [ ]** Actual user workflow notes aur first-release decision record abhi nahi; local import/export feasibility implementation se demonstrated hai.

---

## 3. Phase 1: Editor foundation (Weeks 1–2)

### Tasks

- [x] App shell: top actions, canvas area, basic inspector.
- [x] Project schema (Zod) aur version field.
- [x] Project/editor/history state separation.
- [x] Konva canvas: fit/zoom, pan aur canvas bounds.
- [x] Import: drag/drop, clipboard, file picker.
- [x] Import validation: supported types, dimensions, decode error.
- [x] Image layer: select, move, scale.
- [x] Canvas aspect-ratio presets aur custom dimensions.
- [x] Basic undo/redo; drag/scale gesture coalescing.
- [x] Keyboard support for delete, undo/redo, arrow nudge.

### Tests

- [x] Schema/transform unit tests.
- [x] E2E: import → inspector se move → undo → redo.
- [x] Unsupported/corrupt image par friendly state.

**Exit criteria: [x]** Screenshot canvas par aata hai; inspector transform/history flow unit + E2E se verify; persistence Phase 4 mein cover hoti hai.

---

## 4. Phase 2: 2D mockup engine (Weeks 3–4)

### Tasks

- [x] Original generic phone, tablet, browser, laptop and desktop-monitor vector frames.
- [x] Screen rectangle/mask metadata; screenshot crop/clip.
- [x] Screen pan/zoom/reset controls.
- [x] Portrait/landscape support where applicable.
- [x] Basic light/dark/outline styles.
- [x] Shadow defaults, opacity, blur/offset controls.
- [x] Starter compositions: single device, two devices, browser + phone.
- [x] Layers panel: select, reorder, hide.
- [ ] Frame assets ka formal visual/legal review; logos/proprietary assets avoid.

### Tests

- [x] Crop math unit tests (normalized coordinates ↔ output pixels).
- [ ] Visual snapshots: each frame, orientation aur screen mask.
- [x] E2E: add device → replace screen → crop → shadow offset.

**Exit criteria: [ ]** Frames/crop controls implemented hain, lekin representative frame-mask visual snapshots aur preview/export parity review pending hain.

---

## 5. Phase 3: Backgrounds and visual polish (Weeks 5–6)

### Tasks

- [x] Solid, linear and radial multi-stop gradient backgrounds.
- [x] Transparent background.
- [x] Local background image upload.
- [x] 11 editable layout presets across phone, tablet, browser and desktop arrangements; visual regression review pending.
- [x] Deterministic local palette extraction through a Worker with a synchronous fallback; palette UI applies solid colors or a multi-stop gradient.
- [x] Editable text and rect/ellipse/line/arrow shape layers with inspector controls and canvas rendering.
- [x] Original procedural texture presets/collections and non-destructive grain, vignette, blur and color adjustments (preview + export).
- [ ] Dedicated background/layout undo/redo regression coverage.

### Tests

- [x] Deterministic palette extraction unit coverage; Chrome E2E verifies palette application and multi-stop/radial background persistence/export.
- [ ] Visual regression for starter layouts and representative preview/export parity.
- [ ] Font fallback/render stability across target browsers.

**Exit criteria: [ ]** Background/layout controls implemented hain; real screenshot ke saath visual baseline review aur preset quality sign-off pending hain.

---

## 6. Phase 4: Export and local persistence (Weeks 7–8)

### Export

- [x] PNG export with transparent support.
- [x] JPEG export; WebP runtime capability detection aur installed Chrome mein verify hua (other browsers pending).
- [x] Common social/web dimensions editable config mein.
- [x] Custom dimensions with tested safety limit.
- [x] Export at target resolution; preview bitmap ko simply upscale nahi karte.
- [x] Export loading/failure/cancel behavior (unit + Chrome E2E cancellation coverage).
- [x] Temporary render cleanup aur download Blob URL cleanup.

### Local persistence

- [x] IndexedDB project + asset blob stores.
- [x] Debounced auto-save.
- [x] Local project create/rename/duplicate/delete.
- [x] Portable bundle export/import (JSON manifest + assets).
- [x] Schema version validation on bundle import/export.
- [x] Schema migration hook (`src/persistence/migrations.ts`) with ordered migration registry, newer-version rejection and tests.
- [x] Quota/storage errors show a recovery message and portable bundle option; forced browser quota scenario test pending.

### Tests

- [ ] Preview vs export visual parity on representative scenes (automated pixel baseline pending).
- [x] Reload restores project and assets (installed Chrome E2E).
- [x] Portable project export/import round trip (installed Chrome E2E).
- [x] Target-browser export smoke test in installed Google Chrome; remaining browser matrix pending.
- [ ] Export performance measured on documented test hardware.

**Exit criteria: [x]** User bina account ke create, save, reload, portable export/import aur PNG/JPEG export kar sakta hai; visual-parity aur hardware-performance gates alag se pending hain.

---

## 7. Release hardening: beta readiness (after full-product module gates)

### Tasks

- [ ] Landing page with an accurate demo and “Open editor” CTA.
- [x] No-login onboarding: import → frame → background → export (first-run welcome + local editor; Chrome E2E re-run pending).
- [x] Empty, loading, import, save aur export error states implemented.
- [ ] Keyboard/accessibility review.
- [ ] Chrome, Edge, Firefox, Safari ke current target versions par core flow test (abhi sirf installed Chrome E2E run hua).
- [x] User feedback link (GitHub issues in Settings).
- [x] README mein local media/project behavior ka privacy/network note.
- [x] Public privacy/terms pages (`public/privacy.html`, `public/terms.html`) and licensing inventory (`docs/licensing.md`) exist; owner legal review before public launch remains external.
- [x] Analytics disabled; screenshot/content collection nahi.
- [ ] Public beta announcement; user feedback ke baad high-impact bugs fix.

### Beta review signals

- First successful export tak median time.
- Editor sessions mein successful export ka proportion.
- Agle hafte wapas aane wale creators.
- Preset reuse aur qualitative feedback.

Numerical targets product ke first cohort ke baad set/tune karein; unhe industry benchmark na kahein.

**Exit criteria: [ ]** README privacy note aligned hai, lekin public beta ke liye accessibility/browser matrix, feedback channel aur legal review pending hain.

---

## 8. Full-product local workflows: assets, batch and capture

These are required product capabilities, not exclusions. Implement in the dependency order in `superpowers/plans/2026-12-11-full-product.md`; customer evidence helps prioritize details and defaults.

### Batch static generation

- [x] Multiple screenshots local queue (batch export over screenshot layers).
- [x] Same preset/brand values apply to every batch item.
- [x] Per-item error state: failed screenshots are named in the export notice while successful images still download as ZIP (`describeBatchResult`, `batch-export.ts`).
- [x] ZIP download in the browser (`stored-zip`, batch export E2E).
- [ ] Large batch memory/performance tests.

### Reusable brand presets

- [x] Colors, local/bundled fonts and logo placement save (brand kits).
- [x] One-click apply on the current project.
- [x] Template and brand-kit portability: dedicated export/import bundles (`brand-kit-bundle.ts`, template bundle methods).

### Permission-scoped current-tab capture

- [x] Browser extension prototype (`extension/`): explicit user click, `activeTab` permission, unpacked MV3 extension.
- [x] Current tab capture imports into the local editor through the normal image path (`extension-capture.ts` + `App.tsx`).
- [x] Permission UX and supported pages documented in `extension/README.md`.
- [x] Arbitrary server-side URL capture is not part of the plan; it requires an SSRF threat model and explicit approval before any work.

**Exit criteria:** feature real user workflow solve kare; local-first guarantee na toote; hosting/ops cost unexpectedly add na ho.

---

## 9. Remaining full-product modules and engineering gates

| Full-product module | Required engineering gate |
|---|---|
| Local animation/video | Codec/container prototype must produce independently decodable output with deterministic frames, cancel/progress and bounded memory. |
| True 3D devices | Separate Three.js renderer, original/licensed models, WebGL fallback, cleanup and still-export parity. |
| Reusable library, templates, brand presets and batch | Project schema, local portability, asset rights and bounded-memory output verified. |
| Hosted share links/cloud sync | Isolated API/database/storage, explicit consent, secure authorization, deletion/revocation and restart-persistence tests. |
| Team workspace and billing | Multi-identity permission tests, server-enforced entitlements, sandbox webhooks and legal/operational readiness. |

---

## 10. Risks and mitigation

| Risk | Impact | Mitigation |
|---|---|---|
| Device art generic/cheap lage | Product perceived quality down | Expand original frame families and quality-review each model; record source/licensing and visual baselines. |
| Preview/export mismatch | User trust loss | Shared scene logic; visual regression; parity test. |
| Browser memory/storage limits | Data loss or tab failure | File-size tests, graceful errors, portable project export. |
| Browser encoder differences | Format/export inconsistency | Capability tests and fallback. |
| Asset/trademark issue | Takedown/legal risk | Original or properly licensed assets; Apple guideline review. |
| Hosting/compute limitations | Availability/scale issue | Keep local editing independent; bound remote storage/render jobs and verify current provider limits before deployment. |
| URL capture security/privacy | Untrusted URL handling and user trust issue | Prefer permission-scoped local capture; arbitrary server fetching needs SSRF review and explicit product approval. |
| Scope creep | Quality, reliability and security risk | Keep all full-product modules in scope; satisfy the relevant engineering gates before exposing them. |
| Low customer evidence | Wrong feature bets | Phase 0 interviews and prototype tasks. |
| Solo founder overload | Stall | Weekly demo, small exit criteria, reduce preset/device count if needed. |

---

## 11. Weekly rhythm

- Week start: current phase ke 2–3 outcome tasks choose karein.
- Midweek: working build par short task test.
- Week end: demo, bug/feedback review, estimate update.
- User interviews ko coding se pehle aur beta mein continue rakhein.

---

## 12. Definition of Done

- [ ] Full-product PRD acceptance criteria pass (multiple modules are still unimplemented).
- [x] Fresh verification is recorded in `artifacts/MORNING_REPORT.md`; unit/build/Chrome E2E counts are refreshed for this session.
- [ ] Renderer changes ke liye representative visual baseline review.
- [ ] Keyboard/focus behavior ka dedicated review.
- [x] Error/empty state present.
- [x] Current local mode has no user-media upload endpoint; processing and local storage stay in the browser.
- [ ] Critical flow ke console errors ko explicitly capture/check karna.
- [x] README privacy/network wording implementation ke mutabiq.

---

## 13. Historical local-editor baseline checklist

This checklist records the shipped local foundation only. Its free/no-account implementation state is not the full-product acceptance boundary; see section 14 and the linked full-product plan.

**Foundation**
- [x] React + TypeScript + Vite
- [x] Versioned project schema
- [x] Import: drop, paste, picker
- [x] Canvas selection/move/scale
- [x] Undo/redo

**2D mockup**
- [x] Generic phone/tablet/browser/laptop/desktop frames
- [x] Screen clipping and crop
- [x] Background and shadow controls
- [x] 3 starter compositions + 11 editable layouts

**Export and local save**
- [x] PNG/JPEG baseline; WebP capability tested in installed Chrome
- [x] Common web/social sizes
- [x] IndexedDB autosave
- [x] Project bundle import/export

**Public beta**
- [ ] Onboarding and feedback loop
- [ ] Accessibility/browser matrix
- [x] README mein accurate local-first/privacy note; formal asset/legal review pending
- [x] Local mode works without billing, an account or cloud upload (the optional cloud and billing product modules remain required full-product work).

---

## 14. Full-product next steps

1. Complete visual regression and preview/export parity baselines for representative static scenes.
2. Continue the full-product plan with expanded quality-reviewed original device families, additional editable effects, reusable templates/brand presets and batch exports; the current 9 frame treatments are 2D styling, not 3D/device-catalog parity.
3. Implement video import, seek-safe timeline and real decodable video output, then the separate true-3D renderer.
4. Add isolated cloud accounts/storage/sharing/collaboration and server-enforced billing only with real providers, credentials and security/legal checks; leave unrelated Docker resources untouched.
5. Keep capturing genuine running-app screenshots and tests for shipped functionality; report external credentials, legal review and unsupported browser gaps explicitly.
