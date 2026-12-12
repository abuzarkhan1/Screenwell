# Cloud backend

The editor stays local-first. The backend is optional and only adds accounts, cloud sync and share links. Every account is free — there is no billing.

## Run it

```bash
docker compose up -d db          # PostgreSQL 16 on 127.0.0.1:55432
DATABASE_URL=postgres://screenwell:screenwell@127.0.0.1:55432/screenwell node server/index.ts
```

Or run both services, including the API in a container:

```bash
docker compose up -d
```

The API listens on `http://127.0.0.1:8787`. The app calls it from the Cloud tab in the project library (`src/features/cloud/CloudPanel.tsx`); set `VITE_API_URL` to point at another host.

## Schema

`server/migrations/*.sql` are applied in order at boot and are idempotent. `002_free.sql` drops the old plan column and subscriptions table.

- `users` — email, scrypt password hash + salt.
- `sessions` — hashed refresh tokens with expiry; rotated on every refresh.
- `projects` — one row per (user, project) with the project document as JSONB and its `updated_at`.
- `project_assets` — asset bytes per project, keyed by (user, project, asset).
- `shares` — a random token per shared project; the public read joins the current project row.

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | liveness |
| POST | `/api/auth/register` | email + password (8–200 chars) |
| POST | `/api/auth/login` | |
| POST | `/api/auth/refresh` | rotates the refresh token; the used one stops working |
| POST | `/api/auth/logout` | |
| GET | `/api/me` | bearer token |
| GET | `/api/projects` | bearer token |
| PUT | `/api/projects` | `{ project }`; rejects a document older than the stored `updatedAt` with 409 |
| DELETE | `/api/projects/:id` | |
| POST | `/api/projects/:id/assets` | `{ id, mime, data }` base64, 12 MB cap |
| GET | `/api/projects/:id/assets/:assetId` | |
| POST | `/api/projects/:id/shares` | returns a share token |
| GET | `/api/shares/:token` | public, no auth |

Access tokens are HMAC-signed with `AUTH_SECRET` and carry a unique id. Passwords are hashed with scrypt and a per-user salt. CORS only allows local origins.

## Tests

```bash
docker compose up -d db
DATABASE_URL=postgres://screenwell:screenwell@127.0.0.1:55432/screenwell npm run server:test
```

`server/tests/api.test.ts` exercises the real server against PostgreSQL: health, registration and duplicates, bad credentials, forged tokens, project sync with stale-write rejection, asset round-trip, public share and refresh rotation.
