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

> **Untested:** no Docker was available on the dev machine,
> so this compose path has never actually been run. The
> Dockerfiles' build-stage commands were verified directly.
> Treat the first run as a verification step.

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

The repo is already public on GitHub
(`Sankar123-ai/event-ticket-booking-nestjs`). What remains is
account work only the owner can do. Exact checklist:

### 1. Backend + database on Render (click/paste, in order)

1. Render Dashboard → **New** → **Blueprint**.
2. Connect GitHub if asked, then select the
   `event-ticket-booking-nestjs` repository. Render reads
   `render.yaml` and shows two resources: web service
   `eventhub-backend` and PostgreSQL `eventhub-db`. Click
   **Apply** / **Create**.
3. When Render prompts for the `sync: false` env vars, paste:
   - `JWT_SECRET` — a long random string, at least 16
     characters (generate one locally: `openssl rand -hex 32`)
   - `CORS_ORIGIN` — `http://localhost:5173` for now; you
     will replace it with the Vercel URL in step 3 below
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` — your production
     admin login (password at least 8 characters)
   - `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` — demo login
   (`DATABASE_URL` is wired automatically from `eventhub-db`;
   `PORT` is set by Render and read by the app.)
4. Wait for the first deploy to go green. The build runs
   `npm ci && npx prisma generate && npm run build &&
   npm run build:seed`; the start command runs
   `npx prisma migrate deploy && node dist/main.js`.
5. Open `https://<your-backend>.onrender.com/api/health` in a
   browser (or `curl` it) — expect `{"status":"ok"}`.
   Free-tier services sleep when idle, so the first request
   can take ~30–60s (cold start); that is normal.
6. Seed production data: open the `eventhub-backend` service
   → **Shell** tab → run exactly:

   ```bash
   node dist-seed/seed.js
   ```

   It reads `ADMIN_*` / `DEMO_USER_*` from the service env
   and is idempotent (safe to re-run).

   **Alternative — seed from your local machine (no Render
   Shell needed):** the Shell tab may not be available on
   Render's free plan. Instead, run the same seed locally
   against Render's **external** database URL:

   1. Render Dashboard → `eventhub-db` → **Connections** →
      copy the **External Database URL**.
   2. From a local clone of this repo:

      ```bash
      cd backend
      npm ci && npx prisma generate   # once, on a fresh clone
      DATABASE_URL='<paste the External Database URL>' \
      ADMIN_EMAIL='<your admin email>' \
      ADMIN_PASSWORD='<your admin password>' \
      DEMO_USER_EMAIL='<your demo email>' \
      DEMO_USER_PASSWORD='<your demo password>' \
      npm run seed
      ```

      `npm run seed` builds the seed (`build:seed`) and runs
      `node dist-seed/seed.js`. `ADMIN_EMAIL` and
      `ADMIN_PASSWORD` (≥8 characters) are required;
      `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` fall back to
      local-dev defaults if omitted, so set them explicitly
      for production. If the connection is refused over SSL,
      append `?sslmode=require` to the database URL.
   3. Treat the external URL as a secret — it contains the
      database password. Paste it only into your local shell,
      never commit it.

   **Free Postgres expiry caveat:** Render's free PostgreSQL
   instances are time-limited and are deleted after the free
   period ends (check Render's current terms for the exact
   window). When that happens the seeded data is gone and
   the live demo will fail until the database is recreated
   and re-seeded, or upgraded to a paid plan. Do not rely on
   a free database staying alive past its expiry — re-check
   it shortly before anyone evaluates the live demo.

### 2. Frontend on Vercel (click/paste, in order)

1. Vercel Dashboard → **Add New** → **Project** → import the
   same GitHub repository.
2. Set **Root Directory** to `frontend` (click **Edit** next
   to Root Directory and pick the `frontend` folder).
   Framework preset should detect **Vite**; build command
   `npm run build` and output directory `dist` are the
   defaults — leave them.
3. Under **Environment Variables**, add exactly one:
   - Name: `VITE_API_URL`
   - Value: `https://<your-backend>.onrender.com`
     (backend **origin only** — no `/api` suffix, no trailing
     slash; the API client appends `/api` itself)
4. Click **Deploy**. When it finishes, note your frontend
   URL: `https://<your-frontend>.vercel.app`.
   `frontend/vercel.json` provides the SPA fallback rewrite,
   so deep links like `/my-bookings` work on refresh.

   Netlify alternative: base directory `frontend`, same
   `VITE_API_URL` env var; `frontend/netlify.toml` handles the
   build + SPA redirect.

### 3. Wire CORS and verify end to end

1. Render Dashboard → `eventhub-backend` → **Environment** →
   set `CORS_ORIGIN` to `https://<your-frontend>.vercel.app`
   (exact origin, no trailing slash) → **Save Changes** and
   let it redeploy (or **Manual Deploy → Deploy latest
   commit**).
2. Run the smoke test against the live backend:

   ```bash
   ./scripts/smoke-test.sh https://<your-backend>.onrender.com
   ```

   Expect `SMOKE TEST PASSED (4/4)`.
3. Open the Vercel URL, log in with the demo account, book an
   event, cancel it from My Bookings.
4. Log in with the admin account and confirm the Admin panel
   loads (add seats on the sold-out event to see it reopen).
5. Put the two live URLs into the README "Live demo" section
   and commit.

### Smoke test (script + equivalent curl commands)

`scripts/smoke-test.sh` takes the backend base URL as its
only argument and checks health, register, login and the
authenticated event list, printing PASS/FAIL per step and
exiting non-zero on any failure. The equivalent manual curl
commands (replace `<backend>` with your Render host):

```bash
BASE=https://<backend>.onrender.com

# 1. Health -> {"status":"ok"}
curl -s $BASE/api/health

# 2. Register a throwaway user -> 201 with accessToken
curl -s -X POST $BASE/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Smoke Test","email":"smoke-1@example.com","password":"SmokeTest@123"}'

# 3. Log in -> 200 with accessToken (copy the token)
curl -s -X POST $BASE/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"smoke-1@example.com","password":"SmokeTest@123"}'

# 4. List events with the token -> 200 {"data":[...],...}
curl -s $BASE/api/events -H "Authorization: Bearer <accessToken>"
```

Use a fresh email each run (registering the same email twice
returns 409), and stay under the auth rate limit
(10 attempts/min/IP by default).

## Environment reference

Backend (see `backend/.env.example`): `DATABASE_URL`,
`JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT`, `CORS_ORIGIN`,
`AUTH_THROTTLE_LIMIT`, `AUTH_THROTTLE_TTL_MS`, plus seed-only
`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`,
`DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`.

Frontend: `VITE_API_URL` — backend origin only, no `/api`
suffix (the client appends `/api`); build-time, so changing
it requires a rebuild/redeploy.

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
