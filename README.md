# Screenwell

A local-first visual studio for turning product screenshots and screen recordings into framed mockups, animations, and exportable media.

## Features

- **Media & frames:** Import PNG, JPEG, WebP, GIF/APNG/BMP, or MP4/WebM recordings via drag-and-drop, paste, or file picker; compose with 2D and 3D device frames, image adjustments, text, and shapes.
- **Layouts & styling:** Start from built-in layouts and starter templates, apply solid/gradient/image/palette-extracted backgrounds, and add procedural paper/linen textures, grain, and vignette.
- **Motion & audio:** Keyframe animation timeline with optional audio track support.
- **Exports:** Export PNG, JPEG, WebP, animated GIF, MP4/WebM video, or batch PNG/JPEG/WebP ZIP archives at preset or custom dimensions.
- **Local-first storage:** Projects, templates, brand kits, and assets stay in browser IndexedDB, with portable `.screenwell` backup files (backward-compatible with `.launchstudio` imports).
- **Optional cloud sync:** Self-hosted Node.js + PostgreSQL backend in `server/` for accounts, project sync, and share links.

## Quick start

```sh
npm install
npm run dev
```

## Verification

```sh
npm test
npm run build
npm run test:e2e:chrome
```

`npm run test:e2e:chrome` uses the locally installed Google Chrome channel.

## Optional cloud backend

```sh
docker compose up -d db
DATABASE_URL=postgres://screenwell:screenwell@127.0.0.1:55432/screenwell npm run server
```

Google sign-in is optional. Set `GOOGLE_CLIENT_ID` for the API and the matching `VITE_GOOGLE_CLIENT_ID` for Vite, then add the app origin to that Google web client. The Google option stays hidden until both sides are configured.

See [docs/backend.md](docs/backend.md) for API endpoints and `server:test` setup.

## Tech stack

React 19, TypeScript, Vite, Konva, Three.js, Zustand, Zod, Vitest, Playwright, and an optional Node.js + PostgreSQL server.

## Contributing & License

- [Contributing guide](CONTRIBUTING.md)
- [Code of conduct](CODE_OF_CONDUCT.md)
- [Security policy](SECURITY.md)
- [MIT License](LICENSE)
