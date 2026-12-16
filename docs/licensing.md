# Licensing inventory

Scope: every third-party file, font, library and visual asset shipped with or fetched by Screenwell. Last reviewed 15 December 2026.

## Bundled fonts (SIL Open Font License 1.1)

All font files are bundled locally through `@fontsource` packages (no network fonts at runtime) and are loaded in `src/main.tsx`. The OFL permits bundling, modification and embedding in generated images/videos. Each package ships its own `LICENSE` file under `node_modules/@fontsource*`.

| Family | Package | License |
| --- | --- | --- |
| Inter | `@fontsource-variable/inter` | OFL-1.1 |
| Geist | `@fontsource-variable/geist` | OFL-1.1 |
| DM Sans | `@fontsource-variable/dm-sans` | OFL-1.1 |
| Archivo | `@fontsource-variable/archivo` | OFL-1.1 |
| Fraunces | `@fontsource-variable/fraunces` | OFL-1.1 |
| Syne | `@fontsource-variable/syne` | OFL-1.1 |
| JetBrains Mono | `@fontsource-variable/jetbrains-mono` | OFL-1.1 |
| Caveat | `@fontsource-variable/caveat` | OFL-1.1 |
| Instrument Serif | `@fontsource/instrument-serif` | OFL-1.1 |
| Anton | `@fontsource/anton` | OFL-1.1 |

## Runtime libraries

| Package | License | Notes |
| --- | --- | --- |
| react, react-dom, react-konva, konva | MIT | UI and 2D scene renderer |
| three | MIT | Isolated 3D device renderer |
| zustand, zod | MIT | State and schema validation |
| gifenc | MIT | GIF encoder |
| mediabunny | MPL-2.0 | MP4/WebM muxer, dynamically imported; MPL obligations apply at the file level if the library itself is modified |
| pg (server) | MIT | PostgreSQL client |

Dev-only tooling: TypeScript (Apache-2.0), Vite, Vitest, jsdom (MIT), Playwright (Apache-2.0).

## Original artwork

- Device frames, crop masks, screen cutouts and finishes: original vector/CSS geometry in `src/rendering/devices/`.
- 3D device meshes, materials and lighting: original procedural Three.js geometry in `src/rendering/three/device-renderer.ts`. No third-party model files are bundled.
- Backgrounds, textures (paper/linen), grain, vignette, VFX, scene compositions and portrait masks: generated deterministically in code under `src/rendering/backgrounds/` and `src/rendering/effects/`.
- Icons: original inline SVG icons in `src/app/Icon.tsx`.
- Starter templates and layouts: defined in code (`src/features/layouts/`).
- No third-party photographs, texture files, templates, icons or copy are included. Shots.so artwork, logos and copy are not used.

## Device names and trademarks

The device catalog labels profiles with real-world model names (for example iPad Pro, MacBook Pro, Apple Watch, iMac, Studio Display, Pro Display XDR, Android phone) so users recognise screen dimensions and cutouts. No manufacturer logo, wordmark, proprietary shell artwork or trade dress is bundled; every frame is original procedural geometry.

Before a public commercial launch the project owner should confirm nominative-use wording and any manufacturer marketing guidelines (notably Apple's product-image guidelines) for the catalog labels. This review is external to the codebase.

## Privacy and terms

- `public/privacy.html` describes local storage, optional cloud sync, share links and Google sign-in.
- `public/terms.html` describes the MIT-licensed software, local use, optional free cloud/share features and availability.
