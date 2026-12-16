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

`server/migrations/*.sql` are applied in order at boot and are idempotent.

- `001_init.sql` — `users`, `sessions`, `projects`, `project_assets`, `shares`.
- `002_free.sql` — drops the old plan column and subscriptions table; every account is free.
- `003_share_controls.sql` — adds `expires_at`, `revoked_at` and `scope` (default `view`) to shares.

| Table | Contents |
| --- | --- |
| `users` | email, scrypt password hash + salt |
| `sessions` | hashed refresh tokens with expiry; rotated on every refresh |
| `projects` | one row per (user, project) with the project document as JSONB and `updated_at` |
| `project_assets` | asset metadata per project, keyed by (user, project, asset); 12 MB cap per asset. Bytes live in PostgreSQL `bytea`, or on disk under `STORAGE_DIR` when that variable is set (the Docker Compose API service uses a named `screenwell-assets` volume) |
| `shares` | random view-scoped token per shared project, snapshot document, expiry and revocation timestamp; public reads join the current project row |

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | liveness |
| GET | `/api/auth/providers` | returns the configured `googleClientId` or `null` |
| POST | `/api/auth/register` | email + password (8–200 chars) |
| POST | `/api/auth/login` | |
| POST | `/api/auth/google` | Google ID token; verifies audience, issuer, expiry and verified email |
| POST | `/api/auth/refresh` | rotates the refresh token; the used one stops working |
| POST | `/api/auth/logout` | |
| GET | `/api/me` | bearer token |
| DELETE | `/api/me` | deletes the account and cascades sessions, projects, assets and shares |
| GET | `/api/projects` | bearer token |
| PUT | `/api/projects` | `{ project }`; rejects a document older than the stored `updatedAt` with 409 |
| DELETE | `/api/projects/:id` | |
| POST | `/api/projects/:id/assets` | `{ id, mime, data }` base64, 12 MB cap |
| GET | `/api/projects/:id/assets/:assetId` | |
| POST | `/api/projects/:id/shares` | `{ expiresInDays? }` (1–365, default 30); returns `{ token, expiresAt, scope: 'view' }` |
| GET | `/api/shares` | lists active (non-revoked, non-expired) share links |
| DELETE | `/api/shares/:token` | revokes a share link |
| GET | `/api/shares/:token` | public; 404 when revoked or expired; returns `{ project, updatedAt, expiresAt, scope }` |
| GET | `/api/shares/:token/assets/:assetId` | public asset bytes for an active share link |

Share links copied in the Cloud panel point at `${appOrigin}/?share=<token>`. Opening that address loads the shared project and its assets into a new local copy in the editor.

Asset bytes are stored in PostgreSQL by default or through the filesystem object-storage adapter when `STORAGE_DIR` is set (`server/storage.ts`; encoded path segments prevent traversal; deleting a project or account removes its files). Access tokens are HMAC-signed with `AUTH_SECRET` and carry a unique id. Passwords are hashed with scrypt and a per-user salt. Auth routes are rate-limited in memory (30 requests per minute per IP by default, `AUTH_RATE_LIMIT` to tune). Request bodies are capped at 16 MB, assets at 12 MB. CORS allows local origins and `APP_ORIGIN`.

## Google sign-in

Set `GOOGLE_CLIENT_ID` for the API and the matching `VITE_GOOGLE_CLIENT_ID` for Vite. The Google button appears only when both values exist and match (`GET /api/auth/providers`). No credential is stored in the repository.

## Tests

```bash
docker compose up -d db
DATABASE_URL=postgres://screenwell:screenwell@127.0.0.1:55432/screenwell npm run server:test
```

`server/tests/api.test.ts` exercises the real server against PostgreSQL: health, registration and duplicates, bad credentials, forged tokens, project sync with stale-write rejection, asset round-trip, share creation/expiry validation/asset read/revocation, refresh rotation and account deletion. `server/tests/rate-limit.test.ts` covers the rate limiter and `server/tests/storage.test.ts` covers the filesystem asset adapter, both without a database.
