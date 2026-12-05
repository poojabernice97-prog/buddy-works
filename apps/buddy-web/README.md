# Buddy Web (`@buddy/web`)

Next.js App Router front end for **Buddy**—portfolio analytics, draft actions, and chat with the main agent plus Hermes, Athena, and Hercules sub-agents.

**Full product docs** (agents, UX, Supabase, deployment, env vars): **[repository README](../../README.md)**.

## Quick start

```bash
cp .env.example .env
npm install
npm run dev
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Dev server (default port 3000) |
| `npm run build` | Production build |
| `npm run start` | Serve production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (Next.js) |
| `npm run test` | `tsx --test tests/*.test.ts` |

## Vercel

Deploy with **Root Directory** = `apps/buddy-web`. Cron: [`vercel.json`](vercel.json).

[Live demo](https://buddy-works-pooja-s-projects2.vercel.app)