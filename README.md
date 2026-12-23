# LinkPulse — Lightweight Link Management Platform

LinkPulse is a clean, full-stack link management platform built to replace spreadsheet-based URL tracking for campaigns, documentation, social media, and marketing teams.

## Key Features

- **Secure Authentication:** Registration, login, logout, and session check using `bcryptjs` password hashing and `jose` HS256 JWTs stored in `HttpOnly`, `SameSite=Lax` cookies (never `localStorage`).
- **Link Lifecycle (CRUD):** Create shortened URLs with optional title, category, and expiration date; edit destinations/metadata or clear expiration to reactivate; delete with confirmation.
- **One-Click Copy:** Instant clipboard copy with visual checkmark and toast feedback (including fallback for non-HTTPS local previews).
- **Reliable Redirects & Atomic Tracking:** `GET /r/:shortCode` returns `302 Found` with `Cache-Control: no-store`, increments `visit_count` atomically inside a PostgreSQL transaction, and records a privacy-safe `click_events` row. `HEAD` requests do **not** increment clicks. Missing links return `404`; expired links return `410 Gone`.
- **Dashboard Overview:** Live KPI cards for **Total URLs**, **Active URLs**, **Expired URLs**, and **Total Visits**.
- **Search, Filter, Sort & Pagination:** Server-side search (`originalUrl`, `shortCode`, `title`), status segmented toggle (`All` / `Active` / `Expired`), category filter, expiring-soon & never-opened quick filters, sortable columns, pagination, and URL-synced filter state.
- **Data-Driven Insights:** Deterministic SQL-backed analytics summarizing weekly top-3 traffic concentration, links expiring within 7 days, top-performing link, and percentage of URLs never opened—with deep-link buttons that filter the table directly. Includes an optional `GEMINI_API_KEY` narrative enhancer that safely falls back if unset or unreachable.
- **Built-in API Documentation:** Human-readable reference at `/api-docs` and OpenAPI JSON spec at `/api/v1/openapi`.
- **Responsive UI & Complete States:** Desktop data table + mobile card layout, shimmer loading skeletons, distinct onboarding vs. filtered empty states, and independent error recovery banners per section.

---

## Architecture

A single, cohesive **Next.js (App Router) + TypeScript + PostgreSQL (Prisma)** application with clean internal layering:

```text
Browser / External Visitor
        │
        ├── /login, /register, /dashboard   (React UI + TanStack Query)
        ├── /api-docs                       (API reference UI)
        ├── /api/v1/**                      (Validated REST API Route Handlers)
        │        │
        │        ▼
        │   src/services/                   (Auth, Links, Insights, Redirect business logic)
        │        │
        │        ▼
        │   Prisma ORM ──► PostgreSQL (users, short_links, click_events)
        │
        └── /r/[shortCode]                  (Public 302 / 404 / 410 redirect + atomic tracking)
```

### Database Schema

- **`users`**: `id`, `email` (unique, lowercased), `password_hash`, `name`, timestamps.
- **`short_links`**: `id`, `user_id` (FK → `users`, cascade), `short_code` (unique, Base62 7-char), `original_url`, `title`, `category`, `visit_count`, `expires_at` (nullable UTC), `last_visited_at`, timestamps.
  - Indexed on `(user_id, created_at DESC)`, `(user_id, expires_at)`, and `(user_id, visit_count DESC)`.
- **`click_events`**: `id`, `link_id` (FK → `short_links`, cascade), `visited_at`, `referrer_domain` (hostname only — no raw IP/PII).
  - Indexed on `(link_id, visited_at DESC)` and `(visited_at)`.

---

## Key Engineering Decisions & Trade-Offs

| Decision | Choice | Why / Trade-off |
|---|---|---|
| **Single Next.js App vs. Split Next.js + NestJS** | Unified Next.js App Router + dedicated `src/services/` layer | Faster to build, single Vercel deployment, zero CORS/cross-domain cookie traps, and no free-tier backend cold starts—while maintaining strict separation between routes, validation, services, and DB access. |
| **PostgreSQL + Prisma** | Relational DB over MongoDB | Clean relational ownership, atomic increments, fast SQL aggregations for KPIs & weekly insights, and type-safe migrations. |
| **Derived Link Status** | Compute `ACTIVE` / `EXPIRED` from `expires_at <= NOW()` | Avoids stale boolean/enum flags or cron lag; guarantees dashboard filters, KPIs, and redirects always agree. |
| **`302 Found` (not `301`)** | Temporary redirect with `Cache-Control: no-store` | Browsers aggressively cache `301` permanently, which would bypass visit tracking, target URL edits, and expiration enforcement. |
| **Hybrid Click Storage** | `visit_count` counter + `click_events` rows | O(1) table reads/sorting *plus* accurate time-windowed weekly insights ("top 3 URLs this week"). |
| **Duplicate Original URLs** | Permitted | Marketing teams often shorten the same landing page multiple times to attribute different channels or expirations separately. |
| **Deterministic Insights First** | SQL/stats engine (+ optional Gemini narration fallback) | Instant, accurate, zero hallucinations, and works with zero external API keys. |
| **IDOR Protection** | All link queries scoped by `userId`; returns `404` for missing or unowned IDs | Prevents unauthorized access and avoids leaking whether another user's UUID exists. |
| **In-Memory Rate Limiter** | Per-IP/user limiter on auth & link creation with hard eviction cap | Zero extra infra for single-instance MVP/local dev. Serverless/multi-instance production should swap this for Redis/Upstash Ratelimit. |

### Scaling Path (Inspired by Dub.co Architecture)

This MVP intentionally omits heavy distributed infrastructure to stay clean and maintainable:
1. **Viral Redirect Spikes:** Add a Redis (e.g., Upstash) read-through cache for `short_code → { originalUrl, expiresAt }` to avoid DB reads on hot links.
2. **High-Volume Analytics:** Move `click_events` ingestion to an async queue + OLAP store (e.g., ClickHouse / Tinybird) once traffic reaches millions of clicks/month.
3. **Full-Text Search:** Add PostgreSQL `pg_trgm` GIN indexes if individual accounts grow past 100k+ links.
4. **Team Collaboration:** Add `workspaces` and `workspace_members` tables with role-based permissions.

---

## Assumptions

- **Single-user workspace:** Each authenticated user manages their own links.
- **Open registration:** Reviewers can register a new account or sign in with the seeded demo account.
- **Hard delete:** Deleting a link immediately removes it and cascades its `click_events`.
- **Immutable short codes:** Editing a link updates destination/title/category/expiration without breaking already-shared short URLs.
- **UTC storage:** All timestamps are stored as `TIMESTAMPTZ` in UTC and converted to local time only in the browser.
- **Privacy-minimal tracking:** Only timestamp and optional referrer hostname are recorded (no raw visitor IP addresses or full user-agent strings).

---

## Local Setup

### Prerequisites
- Node.js 20+ (tested on v24)
- Docker Desktop (for local PostgreSQL) **or** a hosted PostgreSQL URL (Neon / Supabase)

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env and set AUTH_SECRET (e.g. openssl rand -base64 32) and DATABASE_URL

# 3. Start local PostgreSQL (skip if using Neon/Supabase)
docker compose up -d

# 4. Push schema (or run migrate dev) & seed demo data
npx prisma db push
npm run db:seed

# 5. Start the development server
npm run dev
```

Open **http://localhost:3000**.

### Seeded Demo Credentials
- **Email:** `demo@linkpulse.app`
- **Password:** `DemoPass123!`

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Generate Prisma client and build production bundle |
| `npm run typecheck` | Run TypeScript strict type checking |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit tests |
| `npm run db:seed` | Seed demo account with sample campaign/docs/expired links |

---

## Deploying to Vercel

1. Provision a PostgreSQL database (e.g., [Neon](https://neon.tech) or [Supabase](https://supabase.com)).
2. Push this repository to GitHub and import it into [Vercel](https://vercel.com).
3. Configure environment variables in Vercel Project Settings:
   - `DATABASE_URL` (pooled Postgres URL)
   - `AUTH_SECRET` (random 32+ char string)
   - `NEXT_PUBLIC_APP_URL` (`https://<your-vercel-domain>`)
   - `GEMINI_API_KEY` *(optional)*
4. Push schema & optionally seed against the production database:
   ```bash
   DATABASE_URL="<prod-url>" npx prisma db push
   DATABASE_URL="<prod-url>" npm run db:seed
   ```
5. Verify `/api/v1/health` returns `{ "status": "ok", "database": "connected" }`.
