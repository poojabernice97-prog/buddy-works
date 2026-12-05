# Buddy

**Your AI program-management coworker for TPMs who chase status updates across too many projects.**

[Live demo](https://buddy-works-pooja-s-projects2.vercel.app) · MIT License · [NOTICE](NOTICE)

Buddy is a focused web app that gives technical program managers one place to see portfolio health, drill into risks, draft stakeholder nudges, and chat with specialist **sub-agents**—without auto-sending email or Slack. It remembers your projects, RAID items, and decisions in Supabase, pushes back on vague plans, and helps you act with copy-ready drafts.

---

## Buddy and sub-agents

**Buddy** is the main agent on the home dashboard; **Hermes**, **Athena**, and **Hercules** are sub-agents you open from the bot rail or drill-downs.

| Agent | What they do in the app |
| --- | --- |
| **Buddy** (main) | Central home: portfolio **analytics dashboard** with clickable KPI drill-downs (active, on-track, at-risk, open risks & blockers). **+ New chat** for cross-project questions. When the workspace is empty, the dashboard shows a **Sample data** badge and demo portfolio metrics. |
| **Hermes** (sub-agent) | **Check-ins** and follow-ups—morning portfolio questions, stakeholder nudges. Vercel Cron can run a weekday [morning check-in](#vercel-cron) via Hermes logic (stored as private thoughts server-side). |
| **Athena** (sub-agent) | **Strategy and trade-offs**—options, tripwires, steering prep (reachable from drill-downs and the bot rail). |
| **Hercules** (sub-agent) | **RAID logs and transcripts**—classify blockers, triage items, extract actions from uploaded `.txt` / `.md` / `.csv` / `.json` files. |

Persona copy lives in [`buddy/lib/coworkers/`](buddy/lib/coworkers/) (internal module name).

---

## Key UX

- **Draggable sub-agent rail** — Hermes, Athena, and Hercules sit in a fixed left rail (bottom bar on small screens). Drag within the rail or drop a sub-agent in the center of the dashboard to open a **full-screen workspace**.
- **Sub-agent workspace** — Top bar: avatar, role, **Upload file / transcript**, **Pushback** (Gentle / Standard / Tough), **Memory** drawer (chats + portfolio memory), sub-agent switcher, **Collapse**. Centered chat, markdown replies, sticky composer.
- **Drafts never auto-send** — KPI and RAID actions open a **draft drawer** with polished actions: **Open in email app** (`mailto:`), **Open Slack** (`slack://` with web fallback), or **Copy**. Optional **Improve with Buddy** rewrites locally; **Mark done** is client-side tracking only.
- **Sample data** — If you have no projects in Supabase yet, analytics use [`lib/analytics/sample-data.ts`](apps/buddy-web/lib/analytics/sample-data.ts) with a visible **Sample data** pill.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | [Next.js](https://nextjs.org/) 15 **App Router**, React 19, TypeScript |
| Styling | **Tailwind CSS v4** (`app/globals.css`, violet/blue PM theme) |
| Auth | **Supabase Auth** — Google OAuth (`Continue with Google` on `/login`) |
| Data | Supabase **`buddy` schema** — `projects`, `raid_items`, `decisions`, `profiles`, `private_thoughts`, uploads; **RLS** owner-scoped (see [`supabase/migrations/`](supabase/migrations/)) |
| LLM | **OpenAI** `gpt-4o-mini` (configurable via `OPENAI_MODEL`) |
| Hosting | **Vercel** (app root: `apps/buddy-web`) |
| Cron | **Vercel Cron** → `GET /api/cron/morning-checkin` (weekdays; [`vercel.json`](apps/buddy-web/vercel.json)), protected by `CRON_SECRET` |

Shared server helpers: [`buddy/server/`](buddy/server/) (memory client, uploads). The chat layer is in [`apps/buddy-web/lib/buddy/`](apps/buddy-web/lib/buddy/).

---

## Repository layout

```text
apps/buddy-web/          # Primary Next.js app (deploy this to Vercel)
  app/                   # App Router pages, API routes, auth callback
  components/            # Dashboard, draft drawer, floating bots, workspaces
  lib/                   # Analytics, drafts, Supabase clients, thread storage
  tests/                 # node:test suites (tsx)
  vercel.json            # Cron schedule

buddy/                   # @buddy/core — agent personas, pushback, memory, routines
  lib/coworkers/         # Main + sub-agent definitions (internal path)
  server/                # Supabase memory client (service role, buddy schema)

supabase/
  migrations/            # buddy schema, phase 1a memory, phase 1b uploads
  config.toml            # Local CLI; expose buddy schema in API settings
  functions/             # buddy-event-webhook (stub)

docs/buddy/              # Pointer to this README
```

This repository also contains the **OpenBot** monorepo (`app/`, `server/`, etc.) used for a self-hosted agent stack. The **hosted Buddy demo** is **`apps/buddy-web`** only. OpenBot docs: [docs/openbot/README.md](docs/openbot/README.md).

---

## API routes (`apps/buddy-web`)

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/chat` | POST | Chat completion for Buddy or a sub-agent (authenticated) |
| `/api/portfolio` | GET | Projects, RAID, decisions for the signed-in user |
| `/api/profile` | GET/PATCH | Pushback level and profile fields |
| `/api/upload` | POST | Transcript file ingest |
| `/api/checkin` | POST | Manual morning check-in (Hermes message) |
| `/api/cron/morning-checkin` | GET | Cron-only batch check-in (`Authorization: Bearer CRON_SECRET` or Vercel cron + secret) |
| `/api/health` | GET | Liveness |
| `/auth/callback` | GET | Supabase OAuth redirect handler |

---

## Environment variables

Set these in `apps/buddy-web/.env` locally and in the Vercel project. **Names only—never commit real values.**

| Variable | Used by |
| --- | --- |
| `OPENAI_API_KEY` | Server chat |
| `OPENAI_MODEL` | Server chat (default `gpt-4o-mini`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser + server Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser + server Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Server routes, cron, portfolio writes |
| `CRON_SECRET` | `/api/cron/morning-checkin` |

Template: [`apps/buddy-web/.env.example`](apps/buddy-web/.env.example).

**Supabase dashboard:** expose the `buddy` schema under **Project → API → Exposed schemas** so the JS client can read portfolio tables.

---

## Local development

**Prerequisites:** Node.js 20+, npm, a Supabase project with migrations applied, OpenAI API key, Google OAuth configured in Supabase for your redirect URL (`http://localhost:3000/auth/callback`).

```bash
git clone https://github.com/poojabernice97-prog/buddy-works.git
cd buddy-works/apps/buddy-web
cp .env.example .env
# Fill in .env (see table above)

npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), sign in with Google, and use the Buddy home dashboard.

**Supabase migrations (local or hosted):**

```bash
cd supabase   # from repo root
supabase start          # optional: local Docker
supabase db reset       # applies migrations under supabase/migrations/
```

---

## Scripts (`apps/buddy-web`)

| Script | Command |
| --- | --- |
| Dev server | `npm run dev` |
| Production build | `npm run build` (runs `prebuild` to install `buddy/` deps) |
| Start production | `npm run start` |
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Tests | `npm run test` |

From repo root, OpenBot uses **Bun** (`bun install`, `bun test buddy/tests`)—see [docs/development.md](docs/development.md) if you run the full OpenBot stack.

---

## Deploy to Vercel

1. Import the GitHub repo in Vercel.
2. Set **Root Directory** to `apps/buddy-web`.
3. Add all [environment variables](#environment-variables) in the Vercel dashboard.
4. Deploy. Cron jobs are defined in [`apps/buddy-web/vercel.json`](apps/buddy-web/vercel.json) (`/api/cron/morning-checkin` on weekdays).

Ensure `CRON_SECRET` is set in Vercel so cron invocations authenticate.

### Vercel Cron

Schedule in `vercel.json`: `0 17 * * 1-5` (UTC, weekdays). The route validates `CRON_SECRET`, loads profile owner IDs, runs the Hermes morning check-in per user, and appends results to `private_thoughts`.

---

## Roadmap

- **Connect real project data** — Import or sync live portfolio rows instead of sample-only empty states.
- **Ticketing** — Jira, Linear, and similar for RAID ↔ issue linking.
- **Meeting transcripts** — Zoom/Meet/Teams ingestion beyond manual file upload.
- **Slack & email** — Read context and send only through explicit user-approved channels (draft-first model stays).

---

## Built on OpenBot

Buddy shares DNA with **[OpenBot](https://github.com/CopilotKit/openbot)** (MIT) for approvals, audit, and multi-agent patterns. The **Vercel-hosted product** is the standalone Next app in `apps/buddy-web`. Upstream notes: [UPSTREAM.md](UPSTREAM.md) · [NOTICE](NOTICE).

**CopilotKit Intelligence** is not included in this repo and is not required for Buddy.

---

## Contributing & security

[CONTRIBUTING.md](CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) · [SECURITY.md](SECURITY.md)