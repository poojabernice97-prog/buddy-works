# Deploy Buddy on Vercel (free tier)

Buddy Web is a Next.js app in **`apps/buddy-web`**. It reuses the shared `buddy/` package (pushback, memory tools, morning check-in) and talks to Supabase — no OpenBot Docker, Chromium, or CopilotKit.

## 1. Import the repository

1. Open [Vercel](https://vercel.com/new) and import **`poojabernice97-prog/buddy-works`**.
2. Set **Root Directory** to **`apps/buddy-web`** (Framework Preset: Next.js).
3. Leave **Build Command** as `npm run build` and **Install Command** as `npm install`.

   `prebuild` runs `npm install` in `../../buddy` so `@supabase/supabase-js` resolves when Next compiles shared Buddy code.

`next.config.ts` sets `experimental.externalDir` and `outputFileTracingRoot` so builds can import `../../buddy/...` from the monorepo root.

## 2. Environment variables

In **Project → Settings → Environment Variables**, add:

| Variable | Notes |
|----------|--------|
| `OPENAI_API_KEY` | Server-only |
| `OPENAI_MODEL` | Optional; default `gpt-4o-mini` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase **anon** / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only; Buddy memory + uploads |
| `CRON_SECRET` | Random string; Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` |

Copy the list from [`apps/buddy-web/.env.example`](../../apps/buddy-web/.env.example).

## 3. Supabase

1. Apply migrations under [`supabase/migrations/`](../../supabase/migrations/) (Buddy schema, `buddy-uploads` bucket).
2. **Project → API → Exposed schemas**: include **`buddy`** so the REST client can reach portfolio tables.
3. **Authentication → Providers → Google**: enable Google and add redirect URLs:
   - `https://<your-vercel-domain>/auth/callback`
   - `http://localhost:3000/auth/callback` (local dev)
4. Ensure the `buddy-uploads` storage bucket exists (see migration `20261114000000_buddy_phase_1b_uploads.sql`).

`owner_id` on Buddy rows is the signed-in Supabase Auth user id (`auth.users.id`).

## 4. Cron (weekday morning check-in)

[`apps/buddy-web/vercel.json`](../../apps/buddy-web/vercel.json) schedules:

- **Schedule:** `0 17 * * 1-5` (17:00 UTC ≈ 9:00 AM Pacific on weekdays)
- **Path:** `/api/cron/morning-checkin`

Set `CRON_SECRET` in Vercel. The route requires `Authorization: Bearer <CRON_SECRET>`.

On Hobby, confirm [Cron Jobs](https://vercel.com/docs/cron-jobs) are available for your project.

## 5. Deploy and smoke test

1. Deploy from Vercel.
2. Visit `/login` → **Continue with Google**.
3. Chat on `/`, toggle pushback level, refresh the portfolio panel.
4. Upload a `.txt` transcript; confirm `buddy.memory_sources` updates.
5. Use **Run morning check-in** (authenticated `/api/checkin`).

Health check (unauthenticated): `GET /api/health`.