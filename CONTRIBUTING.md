# Contributing to Screenwell

Thanks for your interest in contributing. Keep changes focused, tested, and aligned with the existing local-first architecture.

## Development setup

```sh
npm install
npm run dev
```

For the optional cloud sync API (requires Docker / PostgreSQL 16):

```sh
docker compose up -d db
DATABASE_URL=postgres://screenwell:screenwell@127.0.0.1:55432/screenwell npm run server
```

## Verification

Run these before opening a pull request:

```sh
npm test
npm run build
```

When changing UI flows, persistence, or rendering, also run:

```sh
npm run test:e2e:chrome
```

When changing `server/`:

```sh
DATABASE_URL=postgres://screenwell:screenwell@127.0.0.1:55432/screenwell npm run server:test
```

## Project structure

- `src/app/` — App shell, layout, theming, and global styles
- `src/features/` — Editor inspector, media import, layouts, projects, settings, export, and timeline UI
- `src/rendering/` — Konva 2D canvas, Three.js 3D device renderer, backgrounds, effects, and exporters
- `src/persistence/` — IndexedDB storage and `.screenwell` project bundle codec
- `src/schemas/` — Zod schemas for projects and brand kits
- `server/` — Optional Node.js + PostgreSQL API for auth, cloud sync, and share links
- `e2e/` — Playwright end-to-end tests

## Pull requests

- Keep PRs small and single-purpose.
- Add or update unit/E2E tests for behavioral changes.
- Preserve existing `.screenwell` / `.launchstudio` project compatibility unless adding an explicit migration.
- Never commit `.env` files, credentials, or machine-specific artifacts.
