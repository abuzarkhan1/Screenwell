# Architecture: Screenwell

> **Implementation status — 15 December 2026.** Local editor, Konva 2D, Three.js 3D adapter, seek-safe timeline and MP4/WebM/GIF export, IndexedDB projects/templates/brand kits, schema migration hook and the optional Node + PostgreSQL API (accounts, sync, expiring revocable share links, rate limiting) are implemented. Billing is removed by product decision (G169, free product); references to subscriptions below are historical target notes. Multi-user collaboration, workspace roles, audit events and object storage remain future work; see `artifacts/REMAINING_WORK.md`.

Version: 0.2  
Date: 10 December 2026  
Related: `PRD.md`, `research.md`, `plan.md`

**Product target:** local-first creative studio with image/video, expanded 2D/3D rendering, reusable projects, optional accounts/cloud collaboration and subscriptions. Local mode remains complete without network or account access; remote services are opt-in and separately authorized.

---

## 1. Architecture principles

1. **Local-first:** Local image/project editing works in the browser and never requires cloud upload.
2. **Optional backend:** Auth, cloud sync, collaboration and billing are separate opt-in services; their failure must not break local editing.
3. **UI aur scene model alag:** React controls/UI; project JSON visual state ka source of truth.
4. **Preview/export parity:** Geometry, crop, layer order aur visual properties shared scene logic se render hon.
5. **Schema-first projects:** Portable project files validate hon aur schema version carry karein.
6. **Isolated renderers:** Keep Konva as the current 2D adapter; add Three.js only as a separate 3D adapter, never mix both as the same scene's source of truth.
7. **Capability detection:** OffscreenCanvas, WebP ya future video APIs par bina fallback assumption na karein.
8. **License-aware assets:** Generic/original frames aur licensed fonts/assets hi bundle hon.

---

## 2. Product architecture: local core and optional services

```text
User
  ├── Local editor (React + TypeScript)
  │   ├── Versioned project document (Zod)
  │   ├── Konva 2D renderer + deterministic frame/export path
  │   ├── Separate Three.js device renderer
  │   ├── Timeline and local image/video encoding
  │   └── IndexedDB projects, assets, templates and presets
  │
  └── Explicitly enabled cloud workspace
      ├── API: authentication, authorization, projects, shares and entitlements
      ├── PostgreSQL: users, memberships, project metadata, billing state and audit events
      ├── Object storage: consented media and versioned project assets
      ├── Job queue: bounded remote render/video tasks where required
      └── Billing provider webhooks: subscription state and server enforcement
```

The local editor must continue to create, edit, export, save and import portable projects when the API/database/storage/payment provider is unavailable. Cloud media is never uploaded silently; users can see sync state, revoke sharing and request deletion. Provider choice, deployment and credentials are separate operational decisions, not assumptions about Shots.so internals.

---

## 3. Tech stack decisions (current implementation and full-product targets)

| Layer | Current / target decision | Notes |
|---|---|---|
| UI | React + TypeScript | Editor panels aur interactions. |
| Build | Vite | Static SPA aur simple deployment. SEO-heavy marketing pages future mein separate ho sakti hain. |
| Styling | Tailwind CSS, optional | Existing app style ke saath consistent rakhein; dependency tabhi add karein jab repo use karta ho. |
| UI primitives | Radix-style accessible primitives, optional | Keyboard/focus behavior test karein. |
| State | Zustand ya reducer-based store | Project state ko scene schema se sync rakhein. |
| Validation | Zod | Import/export project schema. |
| 2D editor | Konva.js | Current interactive renderer for hit testing, layer transforms, preview and static export. |
| Image/export | Canvas API; `toBlob` | PNG/JPEG; WebP ko runtime capability test ke baad expose karein. |
| Workers | Web Workers; OffscreenCanvas feature-detect | Palette extraction/large operations; fallback main-thread path. |
| Local DB | IndexedDB | Project metadata aur media blobs. |
| Fonts/assets | System fonts ya bundled, license-checked files | Keep preview/export typography stable; avoid unreviewed remote fonts. |
| Testing | Vitest + Playwright | Unit, editor flow, export parity aur browser coverage. |
| Hosting | Static hosting | Hosting provider ka free tier/limits guarantee nahi; deploy se pehle current terms check karein. |
| Video/3D | Planned full-product subsystems | WebCodecs/muxing and Three.js stay behind tested adapters; expose output controls only for verified support. |
| API/database | Separate service, not yet provisioned | PostgreSQL migrations and auth/API work only when cloud features are implemented. |
| Object storage/billing | Provider adapters, credentials required | Use environment secrets and sandbox tests; do not pretend cloud/payment actions succeeded without them. |

### 3.1 Konva vs PixiJS

Current 2D editor **Konva** use karta hai. PixiJS ko sirf measured performance/GPU need saamne aane par evaluate karein; do 2D renderers parallel chalana unnecessary complexity hai.

### 3.2 Three.js ka role

True 3D camera, geometry and lighting are full-product work, not a 2D tilt effect. Implement Three.js behind the separate adapter in section 6.7; do not pretend an SVG/Konva perspective is true 3D.

---

## 4. Module layout

```text
src/
├── app/                       # app shell/routes
├── features/
│   ├── import/                # image/video import and validation
│   ├── editor/                # scene controls and inspector
│   ├── devices/               # catalog and original mockups
│   ├── layouts/
│   ├── backgrounds/           # gradient, texture and palette controls
│   ├── effects/
│   ├── timeline/              # tracks, playhead and keyframes
│   ├── export/                # image, video and batch outputs
│   ├── projects/              # local library, templates and presets
│   └── cloud/                 # optional sync, shares and workspace UI
├── rendering/
│   ├── scene/                 # schema helpers, transforms, bounds
│   ├── konva/                 # interactive 2D renderer adapter
│   ├── three/                 # isolated procedural/licensed 3D adapter
│   ├── animation/             # deterministic renderAt(time)
│   ├── devices/               # original frames + screen masks
│   ├── backgrounds/           # gradients, textures and palette workers
│   ├── effects/                # deterministic render effects
│   └── export/                # raster, batch and verified video encoders
├── state/
│   ├── project-store.ts
│   ├── editor-store.ts
│   └── history-store.ts
├── schemas/
├── persistence/               # IndexedDB repositories/import-export
├── workers/
├── assets/                    # licensed/local bundled assets
└── tests/
```

`rendering/` React UI components import nahi karega. Editor actions project commands ke through state update karein; rendering code UI layout ko source of truth na banaye.

---

## 5. Data model

### 5.1 Project

```ts
type HexColor = `#${string}`; // Runtime schema restricts to valid 3- or 6-digit hex values.

interface Project {
  schemaVersion: 1;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  canvas: {
    width: number;
    height: number;
    background: Background;
  };
  layers: Layer[]; // ordered bottom → top
}

type Background =
  | { type: "transparent" }
  | { type: "solid"; color: HexColor }
  | { type: "linear"; angle: number; stops: GradientStop[] }
  | { type: "radial"; centerX: number; centerY: number; radius: number; stops: GradientStop[] }
  | { type: "image"; assetId: string };

interface GradientStop {
  offset: number; // 0–1
  color: HexColor;
}
```

Canvas size limits current safety defaults hain; actual maximum ko tested browser/memory behavior ke hisaab se set karein. Project import par dimensions aur schema validate hon.

### 5.2 Common layer and transform

```ts
type Layer = DeviceLayer | ImageLayer | TextLayer | ShapeLayer;

interface LayerBase {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  transform: Transform;
}

interface Transform {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number; // 2D layer rotation; 3D camera/material state lives in its renderer adapter
}
```

### 5.3 Layer types

```ts
interface DeviceLayer extends LayerBase {
  type: "device";
  deviceId: string;
  orientation: "portrait" | "landscape";
  style: "light" | "dark" | "outline";
  screen: {
    assetId: string;
    crop: { x: number; y: number; zoom: number };
  };
  shadow: ShadowStyle;
}

interface ImageLayer extends LayerBase {
  type: "image";
  assetId: string;
  radius: number;
  shadow: ShadowStyle;
}

interface TextLayer extends LayerBase {
  type: "text";
  text: string; // max 500 characters
  width: number;
  height: number;
  fontFamily: "Arial, sans-serif" | "Georgia, serif" | "Menlo, monospace";
  fontSize: number;
  fontWeight: "normal" | "bold";
  lineHeight: number;
  color: HexColor;
  align: "left" | "center" | "right";
}

interface ShapeLayer extends LayerBase {
  type: "shape";
  kind: "rect" | "ellipse" | "line" | "arrow";
  width: number;
  height: number;
  fill: HexColor | "transparent";
  stroke: HexColor;
  strokeWidth: number;
  opacity: number;
  cornerRadius: number;
}

interface ShadowStyle {
  blur: number;
  offsetX: number;
  offsetY: number;
  opacity: number;
  color: string;
}
```

Text and shape layers are part of the local editor contract: each accepted property must render in preview/export, survive project persistence/bundles, and participate in undo/redo. Future schema-breaking fields require a versioned migration.

### 5.4 Asset record

```ts
interface Asset {
  id: string;
  kind: "screenshot" | "background" | "logo";
  mime: string;
  width: number;
  height: number;
  blob: Blob; // stored in IndexedDB
  contentHash?: string;
  createdAt: string;
}
```

`Project` assets ko IDs se reference kare; app local repository se Blob resolve kare. Portable project export mein asset blobs bundled hon—sirf temporary object URLs persist na karein.

### 5.5 Device registry

```ts
interface DeviceDefinition {
  id: string;
  name: string;
  category: "phone" | "tablet" | "laptop" | "desktop" | "browser";
  frameAsset: string;
  viewBox: [number, number, number, number];
  screen: { x: number; y: number; width: number; height: number; radius: number };
  defaultShadow: ShadowStyle;
}
```

Current registry has original generic phone, tablet, browser, laptop and desktop-monitor vector frames. Expand the catalog only with completed screen masks and rendering. Apple/Samsung logos, exact model names or proprietary assets need rights review; generic design is not universal legal clearance.

---

## 6. Rendering and export

### 6.1 Scene pipeline

```text
Project file/state
  → schema validation
  → IndexedDB se referenced assets resolve
  → normalized scene/layout calculate
  → Konva preview render
  → same scene geometry/style rules se target-size export render
  → Canvas Blob encode
  → local download
```

Preview aur export ke liye alag hand-written layout logic na rakhein. Shared geometry/style functions aur screenshot-based parity tests use karein. OffscreenCanvas/Worker support feature-detect karein aur fallback path rakhein.

### 6.2 Device screen rendering

1. Local asset decode karo.
2. Device registry se screen bounds/mask lo.
3. Crop/pan/zoom transform apply karo.
4. Screen content ko mask ke andar clip karo.
5. Frame layer ko upar draw karo.
6. Shadow/style apply karo.

Device frame aur screenshot separate layers/assets rahenge, taake screenshot replace karne se composition dobara build na karni pade.

### 6.3 Layouts

- Layout preset normalized/relative positions store kare.
- Canvas dimensions ke mutabiq preset transforms calculate hon.
- Overlap indicator warning de; user ko composition edit karne de.
- Presets user project ko mutate karne ke bajaye layers ka editable starting arrangement banayein.

### 6.4 Background palette helper

Palette suggestions deterministic local color analysis hain; they do not claim generative AI:

1. Screenshot ka small preview derive karo.
2. Deterministic palette algorithm se dominant colors nikalo.
3. Colors se curated gradient suggestions banao.
4. User ko preview/apply ka control do.

Identical image/settings ke liye stable suggestions aur tests rakhein. External generative AI/API is not required for this feature.

### 6.5 Export

- Target dimensions par scene render karein; preview bitmap ko andha-dhund upscale na karein.
- `canvas.toBlob` ke through PNG/JPEG export.
- WebP support browser mein test/detect karke expose karein; unsupported case mein clear fallback.
- Alpha channel sirf PNG jaise supported format mein preserve ho.
- Max dimensions/quality ko memory constraints ke mutabiq tune karein.
- Export failure par lower dimension suggestion aur retry option dein.
- Batch export jab aaye to jobs sequential ya limited concurrency se chalayen; har image memory ke baad release ho.

### 6.6 Animation and video subsystem (full-product target)

The timeline owns duration, frame rate, tracks, keyframes, interpolation and easing. Preview and export both call one deterministic `renderAt(time)` implementation; random seek order must not change output. WebCodecs alone does not package MP4. Select codecs/container/muxer only after independent decoder tests, bounded-memory tests, progress/cancel cleanup and browser capability checks. Unsupported formats must not be presented as successful exports.

### 6.7 True 3D subsystem (full-product target)

Three.js runs behind a typed adapter separate from Konva. Procedural or properly licensed device meshes receive resolved screenshot textures and explicit camera/material/light settings. Keep 3D-only properties in renderer-owned extension state; provide a working 2D fallback for WebGL/context failures and dispose all GPU resources. Still export must render at requested dimensions and match the preview within a documented tolerance.

---

## 7. State aur history

| Store | Contents | Persistence |
|---|---|---|
| `project-store` | Versioned project JSON / layer state | IndexedDB auto-save; optional explicit cloud sync |
| `editor-store` | Selection, active tool, canvas zoom/panel state | Session only |
| `history-store` | Undo/redo commands or bounded snapshots | Session only; gestures coalesce into one entry |
| Local asset repository | Metadata + image/video Blob | IndexedDB |
| Cloud sync state | Consent, remote revision, conflict and upload status | Authenticated API only; never source of local-only access |

Flow: UI event → project command → validate/update project → history entry → renderer update → debounced local save.

Drag/resize gesture ko ek history transaction mein coalesce karein, har pointer move ko alag undo step na banayein.

---

## 8. Local persistence and portable projects

- IndexedDB mein projects aur asset Blobs store hon.
- Auto-save debounced ho; browser storage quota/full condition handle ho.
- User ke paas portable `.launchstudio` project bundle import/export ho; current format version 1 JSON manifest plus base64-encoded referenced image assets hai.
- Import par schema version, image MIME/dimensions, linked references aur bundle byte limits validate hon.
- Storage APIs har browser mein same guarantee nahi deti; portable export user ke control mein rahe.
- Cloud sync accounts, share links, Postgres aur object storage optional full-product services hain. Local-only mode must continue if remote services are offline or credentials are missing.
- Sync explicitly indicates local/cloud revision, upload consent, conflict resolution, remote deletion and share revocation.

---

## 9. Optional current-tab capture

URL capture is an adjacent developer workflow, not a substitute for the complete editing engine. Prefer a permission-scoped browser extension that captures the user's current tab and imports it locally. An arbitrary server-side URL fetch is a separate service requiring an SSRF threat model, privacy notice, operations budget and security review before implementation.

---

## 10. Security and privacy

| Area | Required control |
|---|---|
| Uploaded image/video | Validate type, size, dimensions, duration and decoder metadata; isolate decode failures. |
| SVG and project bundles | Reject unsupported SVG or sanitize with tested parser; bound JSON/media allocation and validate all references. |
| Local mode | No user media/project upload; no account required; network behavior disclosed. |
| Cloud consent | Explicit sync choice and status; scoped object access; retention/deletion and share revocation. |
| Authentication | Secure sessions, CSRF protection, rate limits, account deletion, secret rotation and least privilege. |
| Workspace access | Every API checks user/workspace/object ownership; share tokens are scoped, expiring and revocable. |
| Billing | Verify webhook signatures, idempotency and state transitions; server-side entitlement enforcement only. |
| Analytics | Off by default until reviewed; never include screenshots, filenames or media-derived user content. |
| Device/media assets | Track commercial licenses; use original/generic art; do not assume generic style clears trademarks. |
| URL capture | User-authorized extension flow preferred. Any server fetch needs an SSRF threat model and security review. |

Public-facing privacy/terms and retention must reflect the actual deployed network and provider configuration.

---

## 11. Performance

| Concern | Approach |
|---|---|
| Large screenshots | Preview ke liye derived/downscaled bitmap; original local asset preserve. |
| Drag responsiveness | Render updates ko animation frame ke saath schedule/throttle. |
| Memory | Temporary bitmaps/Blob URLs release; tested limits; graceful error. |
| Export | Target-size render; worker/offscreen path only when supported/tested. |
| Startup | Editor code/device registry lazy-load only if bundle/perf measurements justify it. |
| Fonts | Small, bundled, license-checked set; same font preview/export test. |

---

## 12. Error handling

| Scenario | Behavior |
|---|---|
| Unsupported image | Friendly message; existing project intact. |
| Decode failure | Import cancel/remove; no app crash. |
| IndexedDB unavailable/full | Explain local-save issue; offer project export/download. |
| Export memory failure | Cancel safely; suggest smaller output. |
| Bad project bundle | Explain validation failure; never silently overwrite current project. |
| Unsupported output format | Offer supported fallback. |

---

## 13. Testing strategy

| Level | Tool/approach | Verify |
|---|---|---|
| Unit | Vitest | Schema, crop math, normalized transforms, palette determinism. |
| Component | Testing Library | Inspector controls and project commands. |
| Renderer | Browser canvas/Playwright | Device clipping, z-order, background and output dimensions. |
| Visual regression | Playwright pixel comparison | Representative projects and presets remain stable. |
| E2E | Playwright | Import → edit → undo/redo → export; reload restores project. |
| Export parity | Preview/export image comparison with tolerance | Shared geometry and typography output. |
| Browser matrix | Chromium, Firefox, WebKit | Import, save, PNG/JPEG/WebP capability and export. |
| Performance | Representative mid-range laptop | Startup, interaction, export time and memory under defined test inputs. |

---

## 14. Deployment and observability

- Static local editor may be deployed independently from optional API services; do not promise any host is free forever.
- Cloud services require isolated Screenwell infrastructure, versioned migrations, backups/restore tests, object retention, health checks and documented deletion paths.
- Never reuse or mutate Docker services/volumes belonging to other projects; create an isolated database only when the API workstream is implemented.
- Error telemetry and product analytics remain optional and privacy-reviewed; update network disclosures before enabling third parties.
- Production billing/cloud remain disabled until provider credentials, security review and legal/operational approval are available.

---

## 15. Key architecture decisions

| ID | Decision | Reason |
|---|---|---|
| ADR-01 | Local-first media/project handling | Privacy and lower server dependency. |
| ADR-02 | Vite + React + TypeScript | Static browser editor, straightforward deployment. |
| ADR-03 | Konva is the interactive 2D renderer; Three.js is a separate 3D adapter | Preserve current 2D workflow while keeping true 3D isolated and testable. |
| ADR-04 | Versioned JSON scene as source of truth | Portability, testing and persistence. |
| ADR-05 | Original generic device art | Reduce asset/trademark dependency; not a guarantee of legal clearance. |
| ADR-06 | Deterministic palette suggestions first | No AI API, predictable output. |
| ADR-07 | Local editor remains free to use without an account or network | Local creative workflow must remain usable if optional providers are offline. |
| ADR-08 | No unrestricted server-side URL capture | User-authorized capture is safer; server fetch needs a separate SSRF threat model. |

---

## 16. Open technical questions — original local core

1. Konva export quality/typography parity ko remaining target browsers par kaise test karna hai?
2. Current `.launchstudio` bundle format and size limits user needs ke liye sufficient hain ya archive migration chahiye?
3. Kaunse original device families next add hon; har catalog item ke source/license records kya hon?
4. IndexedDB quota/recovery UX ko cross-browser kaise verify karna hai?
5. Video codec/muxer, cloud provider and account lifecycle ke supported operational choices kya honge?

---

## 17. Full-product architecture decisions

### ADR-09: Local/cloud boundary and ownership

- Local projects belong to the browser profile unless the user exports a portable bundle; no account is required for create/edit/export.
- Cloud projects are explicitly opt-in and owned by a user or workspace. Every asset reference is authorized against the owner on every request.
- Conflict handling is versioned and visible. Never silently replace a newer local or cloud project.
- Share links carry scoped view/edit access, expiry and revocation; private object-storage paths are never public identifiers.

### ADR-10: Remote media retention and deletion

- Show which project/assets are queued or synced before first upload and expose current cloud state.
- Define retention, deletion, backup expiry and account deletion behavior before enabling production cloud media.
- Deletion must cover project metadata and object versions; audit records retain only the minimum permitted security metadata.
- Local-only mode remains usable during outages, expired sessions and missing provider credentials.

### ADR-11: Database, storage and Docker isolation

- PostgreSQL and object storage are separate service adapters with migrations and restart/restore integration tests.
- The current Docker inventory found no running Screenwell containers or Compose project. Existing stopped PostgreSQL containers/volumes belong to unrelated projects and must not be started, modified or deleted.
- Provision a new isolated Screenwell service only when the API workstream needs it; record CRUD, migration and restart-persistence evidence before claiming it is operational.

### ADR-12: Billing and secret handling

- Provider checkout, portal and webhook secrets exist only on trusted server infrastructure through environment/secret-manager injection.
- Verified, idempotent provider webhooks update subscription state; server APIs enforce entitlements. Client-side paywall UI is never authorization.
- Local editing/export does not depend on a successful payment. Missing credentials/provider outages produce an explicit unavailable state, never simulated success.
- Production billing additionally requires sandbox verification, owner-provided production credentials and legal/tax approval.

### ADR-13: Media and renderer contract

- Project JSON is renderer-independent. Konva, Three.js and video frame rendering consume validated scene data through typed adapters.
- Every effect/animation property must affect `renderAt(time)` and static/video exports; schema, persistence, undo/redo, bundle and visual tests gate completion.
- External device, font, texture and model assets require a commercial-license inventory and a documented source.
