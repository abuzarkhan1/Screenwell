# PRD: Screenwell

Version: 0.3  
Date: 11 December 2026  
Status: Full-product target — implementation in progress  
Product: **Local-first visual studio with optional cloud, collaboration, and subscription features**  
Scope revision: 11 December 2026  
Related: `research.md`, `architecture.md`, `plan.md`, `superpowers/plans/2026-12-11-full-product.md`

> **Scope update:** Section 14 is the active full-product target. Section 3.2 is historical context for the initial local editor, not a description of all implemented work and not a reason to defer 3D, video, cloud, accounts, sharing, collaboration, or billing. External credentials, legal approval, and deployment access remain execution dependencies; the associated features remain in scope.

---

## 1. Product summary

Screenwell ek local-first visual studio hai jo product screenshots, images aur video ko editable mockups, launch visuals aur share-ready media mein badalta hai. Portable, account-free editing product ka reliable base rahega; optional account/cloud features explicit consent, secure ownership, sharing, collaboration aur server-enforced subscription entitlements provide karenge.

**Product promise:**

> Product media se launch-ready visuals banao—local editing aapke control mein rahe.

Static 2D editor current implemented foundation hai, not the product boundary. Full-product target includes expanded original device families, editable effects/textures, templates/assets/batch, video import and timeline/export, true 3D, optional cloud accounts/sharing/collaboration, and server-enforced billing. Koi visual-only control acceptance criteria pass nahi karta.

## 2. Problem statement

Indie developers aur small SaaS founders ko release, landing page aur social post ke liye product visuals chahiye. Raw screenshot ko presentable banane ke liye device frame, background, shadow, composition aur export dimensions manually set karne padte hain.

Unreleased dashboards/screenshots ko third-party cloud tool mein upload karna kuch users ke liye privacy concern ho sakta hai. Yeh pain point abhi **hypothesis** hai; interview se validate karna hai.

## 3. Product goals and implemented foundation

### 3.1 Full-product goals

- **G1:** Screenshot, image aur supported video se polished launch visuals banane ka complete editing workflow dena.
- **G2:** Editable device, text, shape, background, effect aur motion layers ko ek portable scene model mein rakhna.
- **G3:** Local editing, saving, export aur project bundles ko account/network ke baghair usable rakhna.
- **G4:** Optional cloud, collaboration aur subscription features ko secure, explicit-consent services ke taur par dena; browser UI akela entitlements enforce na kare.
- **G5:** Preview, static export aur video frames ko shared deterministic render paths se match karna.
- **G6:** Import, edit, save, reopen, share aur delete ke lifecycle ko recoverable aur user-controlled banana.

### 3.2 Initial MVP boundaries — superseded by section 14

- Shots.so ke har control/feature ka clone.
- URL-to-screenshot server/API capture.
- Team workspaces, cloud sync, hosted share links ya access roles.
- Real-time 3D devices, camera controls ya 3D scene library.
- Video editor, keyframe timeline, MP4/WebM/GIF export.
- Generative AI backgrounds ya paid AI API.
- Payment, subscriptions, billing, pricing tiers ya credits.
- Apple/Samsung ke proprietary device assets ko bundle karna.
- App Store/Google Play store submission compliance guarantee.

## 4. Target users

Yeh personas initial hypotheses hain, validated customer segments nahi.

| Persona | Context | Primary job |
|---|---|---|
| **Indie developer** | Solo, release/launch ke qareeb | Product screen se clean launch/social visual banana |
| **Small SaaS founder** | Regular feature releases | Reusable product-update visuals banana |
| **Web developer** | Docs, changelog, portfolio | Screenshot ko readable frame/background mein present karna |
| **Mobile app developer** | App promotion | App UI ko generic device-style visual mein dikhana |

**Initial focus:** indie developers aur small SaaS founders. Is focus ko interview findings ke baad confirm ya change karna hai.

## 5. Core project journey

1. User local workspace kholta hai; account optional hai.
2. Image, screenshot ya supported video picker, drop ya clipboard se import karta hai.
3. Device/layout, text, shapes, backgrounds aur effects ko editable scene mein compose karta hai.
4. Layers ko position, crop, transform, animate aur preview karta hai.
5. Still/video output format, dimensions aur quality choose karke render/export karta hai.
6. Local project autosave hota hai aur portable bundle se backup/restore ho sakta hai.
7. Agar user enable kare, account/cloud workspace se sync, share ya team ke saath collaborate karta hai; upload scope/status explicit hota hai.

## 6. User stories

- **US-01:** Main screenshot drag/drop ya paste karke canvas par dekh sakun.
- **US-02:** Main screenshot ko generic phone/browser/laptop frame mein fit kar sakun.
- **US-03:** Main crop, zoom, position aur orientation adjust kar sakun.
- **US-04:** Main solid/gradient background aur composition preset choose kar sakun.
- **US-05:** Main common web/social dimensions mein image export kar sakun.
- **US-06:** Main undo/redo aur keyboard shortcuts use kar sakun.
- **US-07:** Main project reload ke baad local browser mein restore kar sakun.
- **US-08:** Main project aur uske media ko portable file mein export/import kar sakun.
- **US-09:** Main apne unreleased screenshot ko server par bheje baghair edit kar sakun.
- **US-10 (future):** Agar user evidence support kare, browser extension se current tab capture karke editor mein la sakun.

---

## 7. Feature requirements

Initial priorities below describe the first local-editor release. Full-product feature sequencing and acceptance evidence are tracked in `superpowers/plans/2026-12-11-full-product.md`; no listed module is excluded from the overall product target.

### 7.1 Import — P0

| ID | Requirement | Acceptance criteria |
|---|---|---|
| IMP-01 | Drag/drop image | Supported file par drop zone feedback aur canvas placement. |
| IMP-02 | Clipboard paste | Ctrl/Cmd+V se supported image import ho; permission/failure message clear ho. |
| IMP-03 | File picker | File picker import ka result drag/drop ke barabar ho. |
| IMP-04 | Validation | Unsupported type, oversized file aur decode error par clear error; app crash na ho. Initial limits implementation testing se tune hon. |
| IMP-05 | Replace screen media | Device layer mein screenshot replace ho aur layer position/style preserve rahe. |

Initial formats: PNG, JPEG aur WebP test karein. Browser decode/export compatibility release se pehle verify honi chahiye.

### 7.2 Editor foundation — P0

| ID | Requirement | Acceptance criteria |
|---|---|---|
| EDT-01 | Aspect-ratio canvas | Common presets aur custom width/height. |
| EDT-02 | Selection/transform | Select, move, scale aur keyboard nudge. |
| EDT-03 | Crop controls | Device screen ke andar screenshot pan/zoom/reset. |
| EDT-04 | Layer order | Layers panel se select, reorder, hide and lock supported layers. |
| EDT-05 | Undo/redo | Core project-edit actions history mein; drag operation ek history item bane. |
| EDT-06 | Empty/loading/error states | Import, save aur export ke states understandable hon. |

### 7.3 Generic device mockups — P0

| ID | Requirement | Acceptance criteria |
|---|---|---|
| DEV-01 | Device families | Current original generic phone, tablet, browser, laptop and desktop-monitor frames; expand with quality-reviewed variants, mask tests and licensing records. |
| DEV-02 | Screen mask | Screenshot device screen area ke andar clip ho. |
| DEV-03 | Orientation | Portrait/landscape jahan frame support kare. |
| DEV-04 | Position/scale | Device layer move/scale ho; preview/export same geometry use karein. |
| DEV-05 | Styling | Basic light/dark/outline treatments; control naming Screenwell ka apna ho. |
| DEV-06 | Shadow/radius | Useful defaults aur basic adjustments. |

Device artwork original/generic ho. Branded device appearance ya logo ke rights clear kiye baghair bundle nahi hoga.

### 7.4 Layouts aur backgrounds — core local editor

| ID | Requirement | Acceptance criteria |
|---|---|---|
| LAY-01 | Starter layouts | Single device, two-device arrangement aur browser/device composition. |
| LAY-02 | Preset gallery | 11 editable local presets currently cover phone/tablet/browser/desktop compositions; expand and visually review the library before release. |
| BG-01 | Solid background | Color picker + hex input. |
| BG-02 | Gradient background | Editable linear and radial gradients with validated multi-stop colors and positions. |
| BG-03 | Transparent background | PNG export mein alpha maintain ho. |
| BG-04 | Uploaded background image | Local asset ke taur par add/position ho. |
| BG-05 | Palette suggestion | Screenshot downsample karke deterministic colors/gradients suggest kare; worker/fallback and stable output tests. Implemented locally; visual-quality review pending. |

### 7.5 Text, shapes aur effects — full local creative engine

| ID | Requirement | Acceptance criteria |
|---|---|---|
| TXT-01 | Text layer | Editable content, bounded dimensions, font family/size/weight, color, line height, alignment, transform, history, persistence and static export. Current basic controls implemented; richer presets remain open. |
| TXT-02 | Text/layout presets | Original reusable typography and layout presets; third-party brand style names copy na hon. |
| SHP-01 | Shapes and annotations | Rectangle, ellipse, line, arrow and callout shapes render, edit, transform, persist, undo/redo and export. |
| EFX-01 | Visual effects and textures | Non-destructive grain, vignette, blur, brightness/contrast/saturation adjustments and original procedural texture presets affect preview and export. |

Shots editor ke text/typography options ko verified fact na maana jaye; yeh Screenwell ke apne feature requirements hain. Current text layer is a functional basic implementation; reusable typography presets remain open.

### 7.6 Export — P0

| ID | Requirement | Acceptance criteria |
|---|---|---|
| EXP-01 | PNG | Transparent output support aur requested dimensions. |
| EXP-02 | JPG/WebP | Browser encoding support detect ho; unsupported format par fallback/error clear ho. |
| EXP-03 | Common size presets | Social/web sizes configuration se maintain hon; platform specs release se pehle check hon. |
| EXP-04 | Custom size | Width/height input aur tested safety limit. |
| EXP-05 | Target-size render | Export requested size par render ho; preview image ko blind upscale na kare. |
| EXP-06 | Progress/failure | Export in progress, success, cancel/failure state clear ho. |

App Store dimension presets ko “submission-ready” ya Apple-approved output nahi kehna jab tak current guidelines independently validate na hon. Initial product ka focus general launch/social visuals hai.

### 7.7 Local persistence — P0

| ID | Requirement | Acceptance criteria |
|---|---|---|
| PER-01 | IndexedDB auto-save | Reload ke baad local project restore ho. |
| PER-02 | Local project list | Create, rename, duplicate aur delete. |
| PER-03 | Portable project export/import | Project JSON aur linked media ek portable bundle mein; import par schema validation. |
| PER-04 | Storage errors | Browser quota/full condition par clear warning; export phir bhi possible ho. |

### 7.8 Batch, brand aur capture — full-product local workflows

| Feature | Required behavior / gate |
|---|---|
| Batch generation | Ek layout/preset ko multiple screenshots par apply karna; per-item errors and bounded-memory ZIP output. Full-product target, not excluded. |
| Brand preset and reusable assets | Colors, local font choices, logo placement, templates/assets ko save, reuse and portably import/export karna (brand-kit and template bundles implemented). |
| URL/current-tab capture | Permission-scoped browser-extension prototype implemented in `extension/` (`activeTab` on click) with supported pages documented; release demand validation remains external. |
| Server-side capture | Separate SSRF threat model, privacy disclosure, cost limits and security review required; not a substitute for local capture. |

### 7.9 Video, animation aur 3D — full-product renderer milestones

- Implement video import, a seek-safe timeline/keyframe engine, transitions, zoom/tilt/parallax and a real supported video export path.
- Browser codec support, memory, output container and performance prototype/decoder tests are mandatory engineering gates—not feature exclusions.
- WebCodecs akela MP4 file/container solution nahi; muxing and browser support ka decision alag hoga.
- True 3D is implemented through a separate Three.js adapter with original procedural meshes, 2D fallback, context-loss disposal and export parity (Chrome-verified; WebKit verification is part of the open cross-browser matrix).

---

## 8. Initial local-mode rules and full-product overrides

| Rule | Decision |
|---|---|
| Payment/billing | Product decision (G169): Screenwell is free. Billing code and tables were removed (`002_free.sql`); the local editor never requires payment. |
| Local editor access | Local-only editing remains usable without a paid account or cloud connection. |
| Watermark | No default watermark in local exports; any future account feature must use explicit user branding settings. |
| Accounts | Full product target includes accounts for cloud sync/collaboration; accounts are not required for local mode. |
| User-media uploads | Local mode remains local. Cloud sync is opt-in and must show what is uploaded, retention/deletion behavior and failure states. |
| Cloud projects/share links | Full product target includes authenticated cloud projects and revocable permission-scoped share links. |
| Analytics | Disabled by default until a transparent privacy review; never collect screenshot content as analytics. |
| Operating costs | Cloud storage, rendering, support and billing have recurring operating costs; define limits before enabling production services. |

“Local-first” ka matlab product media/project ko app server par upload nahi karna. Static app files ki hosting aur user-consented analytics alag network activity hain; agar analytics add ho to clearly disclose karna hai.

## 9. Non-functional requirements

| Category | Requirement |
|---|---|
| Performance | Typical project par editor interactions responsive rahen; exact FPS/device target prototype se set karein. |
| Export | 1080px-class export common laptop par reasonable time mein complete ho; benchmark hardware specify karein. |
| Memory | Large files/batch par graceful error; oversized operation browser tab crash na kare. |
| Privacy | Local mode user images/projects server par send na kare; cloud sync only with explicit opt-in and visible upload state. |
| Security | File types/decoding safely handle karein; unsupported SVG import reject karein unless a tested sanitizer is introduced. |
| Accessibility | Keyboard navigation, focus state, labels aur contrast review. |
| Browser support | Current Chrome, Edge, Firefox aur Safari par core flows test. Unsupported APIs ke fallback hon. |
| Determinism | Same project/assets/settings se stable composition; visual regression tests. |

## 10. Success metrics

### North Star

**Returning users ke successful exports per week**, agar privacy-conscious opt-in analytics available ho. Agar analytics nahi lagate, user interviews/feedback se repeat use manually evaluate karein. Local-only product mein cross-device/user activity ko bina consent observe karne ka claim na karein.

### Supporting signals

- Time to first successful export.
- Editor session → export completion.
- Agle 7 din mein returning creator/export.
- Template/preset reuse.
- Import/export errors aur qualitative feedback.

Beta ke initial numerical targets **internal hypotheses** honge, industry benchmarks nahi. 200 editor sessions, 60% completion ya 20% retention ko market fact ke taur par quote na karein.

## 11. Full-product implementation sequence

| Sequence | Required scope | Exit evidence |
|---|---|---|
| Local static studio | Import, device/layout composition, text/shapes, backgrounds/effects, palette, target-size export, local save and portable bundles. | Unit, browser and real-export tests; representative visual baselines. |
| Expanded creative engine | Wider original device library, reusable assets/templates/brand presets, batch export and schema migrations. | Catalog coverage, project round trips, bounded-memory batch tests. |
| Motion and media | Video import, seek-safe keyframes/timeline, transitions and supported video encoders. | Independent decoder checks, deterministic frame seeking, cancellation and memory tests. |
| True 3D | Separate procedural/licensed device renderer with camera/material/light controls. | WebGL fallback, resource cleanup and preview/export parity. |
| Cloud product | Accounts, workspaces, storage, sync, share links and collaboration. | Authorization, deletion/revocation, conflict and database restart tests. |
| Billing and operations | Checkout, webhook-driven subscription state, server entitlements, backups and observability. | Provider sandbox, webhook/security tests and deployment credentials/legal readiness. |

This is dependency ordering for the complete target, not a reduced MVP boundary.

Detailed execution order and live status: `superpowers/plans/2026-12-11-full-product.md`; architecture: `architecture.md`.

## 12. Open questions

1. Kya primary users phone frame chahte hain, browser frame, ya plain screenshots with background?
2. Kaunsa platform/output size sabse pehle useful hai?
3. Kya user first experience ke liye URL capture expect karta hai, ya file paste enough hai?
4. IndexedDB projects ke liye portable bundle UX kya honi chahiye?
5. Kya 6–8 polished templates sufficient hain ya users ko editable canvas controls chahiye?

---

## 13. Legal/content notes

- Shots.so ka logo, copy, templates ya proprietary assets use nahi karne.
- Device artwork, fonts aur background assets ke license/use rights review karne.
- Apple marketing guideline ke mutabiq Apple product images ko modify karne par restrictions hain; generic frame art use karna aur allowed-use language verify karna.
- Launch se pehle Terms/Privacy statement ko actual local/network behavior ke saath align karna.
- User ko output ka commercial-use right dene se pehle har included asset ki license verify karna.

---

## 14. Full-product target and acceptance gates

This section is the current product scope. It describes real application behavior required before a feature is marked complete; a visible control without its data, renderer, persistence and tests does not satisfy it.

| Domain | Required behavior | Completion evidence |
|---|---|---|
| Media studio | Import images and supported video recordings from picker, drag/drop and clipboard; validate codec, size, duration and decode; replace media without losing transforms. | Real local fixtures pass unit/E2E tests; corrupt/unsupported media preserves the open project. |
| Device library | Original/licensed phone, tablet, laptop, desktop and browser assets with screen masks, orientation, crop, frame materials and preview/export-consistent transforms. | Catalog metadata tests and rendered image baselines for each shipped model/orientation. |
| 2D/3D composition | Editable screen/device geometry, perspective, camera and light controls, shadows, text, shapes, callouts, annotations and deterministic visual effects. | Inspector edits change the scene and export; project reopen/undo/redo preserve values. |
| Backgrounds | Solid, linear/radial gradient, uploaded images, textures and deterministic palette suggestions; all effects are editable and local in local mode. | Stable palette tests and preview/export pixel comparison. |
| Motion/video | Timeline, tracks, keyframes, easing, transitions, zoom, tilt and parallax; local preview uses seek-safe frame rendering and export encodes a real media container. | Random-seek determinism and independent decoding of exported video with dimensions/duration verified. |
| Export | High-resolution PNG/JPEG/WebP and capability-verified video formats; progress, cancellation, size guardrails, alpha behavior and batch failures. | Browser-format tests, decoded export assertions and bounded-memory performance tests. |
| Projects and assets | Versioned local/cloud projects, reusable templates/brand presets/assets, migrations, portable bundles and conflict-safe sync. | Legacy bundle migration, reload, sync-conflict and asset-reference tests. |
| Accounts and collaboration | Secure authenticated accounts, workspace roles, revocable view/edit links, server-side authorization and explicit consent for cloud assets. | API integration tests with multiple identities and denial cases; deletion/revocation verified. |
| Billing | Removed by product decision (G169): every account and local feature is free; no subscription gating. | `server/migrations/002_free.sql`; no billing UI or routes. |
| Operations | Isolated database migrations/backups, object-storage retention, observability and security controls. | Docker/service connectivity, CRUD, restart persistence, restore and deployment health checks. |

**Current status (15 December 2026):** Local static editor, motion/video (WebM/MP4 capability-gated/GIF), Three.js 3D devices, templates, brand kits, batch export, schema migration hook, and optional cloud accounts/sync/expiring revocable share links are implemented; billing is removed by product decision (free). The 181-finding Shots.so parity register is 180 resolved / 1 partial (G166 needs a real Google client ID). Remaining: verification/audit gates (visual baselines, cross-browser including WebKit, accessibility, performance/memory stress), formal legal/trademark review, user validation/beta, multi-user collaboration, object storage and the optional current-tab capture extension. See `artifacts/REMAINING_WORK.md` and `docs/superpowers/plans/2026-12-11-full-product.md`.
