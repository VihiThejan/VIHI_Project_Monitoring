# VIHI Project Monitoring

Project management and hosted-application status monitoring for **VIHI IT Solutions**.

One dashboard that answers: *are all our hosted applications and APIs up right now, and who is working on what?*

## Features

- **Application status overview** — live up / degraded / down status for every hosted application, with response times, HTTP status, uptime % (24h and 7d), and a response-time chart.
- **API endpoint monitoring** — register the key API endpoints of each application (e.g. `/api/health`, `/auth/login`) and monitor them individually. A dead endpoint marks the whole app *degraded* even when its homepage still loads.
- **Incidents** — an incident opens automatically when an app goes down and resolves when it recovers, with duration tracking.
- **Project management** — projects with status, priority, progress, deadlines, and linked applications (so every project shows the live health of what it shipped).
- **HRM integration** — sign in with VIHI HRM credentials; the employee directory is pulled from the HRM backend and used to staff project teams.

Pre-seeded with the currently hosted applications (editable in the UI):

| Application | URL |
|---|---|
| UniHub | https://unihub.lk |
| Delmage Broker Management System | http://139.59.248.175/auth/login |
| VIHI IT Solutions Website | https://vihiitsolutions.com |
| VIHI HRM (Frontend) | https://vihi-hrm-core.pages.dev |
| VIHI HRM API | `$HRM_API_URL` host `/health` |

## Tech stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS · MongoDB (Mongoose) · SWR · Recharts · JWT (jose) — same stack family as the VIHI HRM system.

## Getting started

```bash
npm install
cp .env.example .env   # then edit values
npm run dev            # http://localhost:3000
```

### Environment variables (`.env`)

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string (Atlas or self-hosted) |
| `JWT_SECRET` | Long random string used to sign session cookies |
| `HRM_API_URL` | VIHI HRM backend base URL, e.g. `https://hrm-api.example.com/api` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Fallback local admin login (works even when HRM is down) |
| `CRON_SECRET` | Secret required to call the scheduled check endpoint |

### Signing in

1. **HRM credentials** — the login form first tries `POST $HRM_API_URL/auth/login`. Any HRM employee can sign in; their HRM token is kept server-side (httpOnly) and used to load the employee directory for project staffing.
2. **Local admin fallback** — `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`, for first-time setup or when the HRM backend is unreachable.

## Scheduled health checks

Checks run on demand from the UI ("Check now" / "Check all now") and on a schedule via:

```
GET /api/cron/check
Authorization: Bearer $CRON_SECRET
```

- **Vercel**: `vercel.json` already defines a cron every 5 minutes (set `CRON_SECRET` in project env; Vercel sends it as the Bearer token automatically).
- **Anywhere else** (VPS crontab, GitHub Actions, cron-job.org):
  ```
  */5 * * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://<your-host>/api/cron/check
  ```

Check history is stored per-check and auto-purged after 30 days (Mongo TTL index).

### Status classification

| Condition | Status |
|---|---|
| Network error / timeout / HTTP 5xx | **down** (opens an incident) |
| Unexpected HTTP status or 4xx | **degraded** |
| Slower than the degraded threshold (default 3 s) | **degraded** |
| Otherwise | **up** |

## API routes

| Route | Description |
|---|---|
| `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` | Session management (HRM-first, local fallback) |
| `GET/POST /api/applications` · `GET/PUT/DELETE /api/applications/:id` | Application registry |
| `POST /api/applications/:id/check` | Run a health check now |
| `GET /api/applications/:id/history?hours=24` | Check history for charts |
| `GET/POST /api/projects` · `GET/PUT/DELETE /api/projects/:id` | Projects |
| `GET /api/hrm/employees` | HRM employee directory (proxied server-side) |
| `GET /api/incidents` | Incident log |
| `GET /api/overview` | Dashboard aggregate |
| `GET /api/cron/check` | Scheduled all-apps check (Bearer `CRON_SECRET`) |

All routes except login and the cron endpoint require the session cookie (enforced in `middleware.ts`).

## Deployment notes

- Needs a **Node.js runtime** (Vercel, a VPS with `npm run build && npm start`, Docker, etc.) because Mongoose runs in the API routes. Cloudflare Pages is **not** suitable for this app as-is.
- Set all env vars from `.env.example` in the hosting platform.
- The HRM backend's CORS does not matter here — all HRM calls are made server-to-server.
