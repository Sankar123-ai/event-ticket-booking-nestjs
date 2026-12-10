# Deployment Guide

EventHub deploys as two pieces: the NestJS API + managed
PostgreSQL on Render, and the React SPA on Vercel (Netlify
config included as an alternative). Every URL below is a
placeholder — replace `<your-...>` values with your own.

> Status: configuration is committed and validated locally
> (YAML/JSON parse, build commands simulated in CI). No live
> deployment exists yet; these steps are for the repo owner to
> run with their own accounts.

## Option A — Docker, everything local

```bash
docker compose --profile full up --build
# SPA:  http://localhost:8080
# API:  http://localhost:4000/api/health
```

The backend container applies migrations on start. Seed it once:

```bash
docker compose exec backend sh -c \
  "ADMIN_EMAIL=admin@eventhub.local ADMIN_PASSWORD='Admin@12345' node dist-seed/seed.js"
```

## Option B — Local without Docker (databases only in Docker)

```bash
docker compose up -d            # db + db-test only

cd backend
cp .env.example .env            # local-dev values match compose
npm ci && npx prisma generate && npx prisma migrate deploy
npm run seed
npm run start:dev               # API on :4000

cd ../frontend
npm ci && npm run dev           # SPA on :5173
```

## Option C — Production (Render + Vercel)

### 1. Backend + database on Render

1. Push this repo to GitHub.
2. Render Dashboard → **New → Blueprint** → select the repo.
   Render reads `render.yaml` and provisions the web service
   plus the `eventhub-db` PostgreSQL database.
3. When prompted, set the `sync: false` env vars:
   - `JWT_SECRET` — a long random string (e.g. `openssl rand -hex 32`)
   - `CORS_ORIGIN` — temporarily `http://localhost:5173`; you
     will replace it with the frontend URL in step 3
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` — your production admin
   - `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` — demo account
4. Deploy. The build runs `prisma generate` + `nest build`;
   the start command applies migrations, then boots the API.
5. Verify: `curl https://<your-backend>.onrender.com/api/health`
   → `{"status":"ok"}`. Free-tier services sleep when idle, so
   the first request can take ~30–60s (cold start).
6. Seed production data from the Render **Shell** tab:

   ```bash
   node dist-seed/seed.js
   ```

   (It reads `ADMIN_*` / `DEMO_USER_*` from the service env.)

### 2. Frontend on Vercel

1. Vercel Dashboard → **Add New → Project** → import the repo.
2. Set **Root Directory** to `frontend`.
3. Add env var `VITE_API_URL=https://<your-backend>.onrender.com/api`.
4. Deploy, then open `https://<your-frontend>.vercel.app`.
   `frontend/vercel.json` provides the SPA fallback rewrite.

   Netlify alternative: base directory `frontend`, same
   `VITE_API_URL` env var; `frontend/netlify.toml` handles the
   build + SPA redirect.

### 3. Wire CORS and verify end to end

1. On Render, set `CORS_ORIGIN=https://<your-frontend>.vercel.app`
   and redeploy the backend.
2. Log in on the frontend with the demo account, book an
   event, cancel it from My Bookings.
3. Log in with the admin account and confirm the Admin panel
   loads (add seats on the sold-out event to see it reopen).

## Environment reference

Backend (see `backend/.env.example`): `DATABASE_URL`,
`JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT`, `CORS_ORIGIN`,
`AUTH_THROTTLE_LIMIT`, `AUTH_THROTTLE_TTL_MS`, plus seed-only
`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`,
`DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`.

Frontend: `VITE_API_URL` (build-time; changing it requires a
rebuild/redeploy).

## Troubleshooting

- **CORS errors in the browser:** `CORS_ORIGIN` on the backend
  must exactly match the frontend origin (scheme + host, no
  trailing slash), then redeploy the backend.
- **401 on every request after deploy:** frontend was built
  with a stale `VITE_API_URL`; fix the env var and redeploy
  the frontend (Vite bakes it in at build time).
- **Slow first load:** Render free-tier cold start; the health
  check path `/api/health` confirms the service is awake.
- **Seed fails with missing env:** `ADMIN_EMAIL` and
  `ADMIN_PASSWORD` must be set on the backend service.
