# LinkPulse — Lightweight Link Management Platform

LinkPulse is a full-stack link management platform built to replace spreadsheet-based URL tracking for campaigns, documentation, social media, and marketing teams.

## Key Features

- **Public Landing Page & Interactive Preview:** Marketing homepage at `/` with a live interactive sample traffic chart (auto-redirects signed-in users to `/dashboard`).
- **Secure Authentication:** Registration, login, logout, and session checks using `bcryptjs` password hashing (72-byte UTF-8 boundary enforced, timing-equalized login) and `jose` HS256 JWTs stored in `HttpOnly`, `SameSite=Lax` cookies (24h TTL, never `localStorage`).
- **Private Demo Workspace:** One-click **Try demo** button (`POST /api/v1/auth/demo`) creates an isolated workspace pre-populated with 10 realistic sample links and 7-day click history.
- **Link Lifecycle (CRUD):** Create shortened URLs with optional title, category, and UTC expiration date; edit destinations/metadata or clear expiration to reactivate; delete with native `<dialog>` confirmation modal.
- **One-Click Copy:** Clipboard copy with checkmark and toast feedback (including fallback for non-HTTPS local previews).
- **Reliable Redirects & Atomic Tracking:** `GET /r/:shortCode` returns `302 Found` with `Cache-Control: no-store`, runs a single conditional transactional `UPDATE` guarding expiration and existence, and inserts a privacy-safe `click_events` row. `HEAD` requests never increment clicks. Missing links return `404`; expired links return `410 Gone`.
- **Dashboard & Smart Refresh:** Overview KPIs (**Total URLs**, **Active**, **Expired**, **Total visits**), expiring-soon banner, auto-refresh timer on `nextExpiry`, and 1-minute ticking countdowns.
- **Search, Filter, Sort & Pagination:** Server-side search (`title`, `originalUrl`, `shortCode`), status toggle (`All` / `Active` / `Expired`), category filter, expiring-soon & never-opened quick filters, 6 sort options, pagination, and URL-synced filter state.
- **Insights, Clustering & On-Demand AI Summary:**
  - 7-day trailing 24-hour visits bar chart (`click_events`).
  - Exact **1D k-means clustering** (`High-traffic links`) isolating high-share links with a proportional share bar.
  - 4 deterministic SQL insight cards (`Top 3 URLs · last 7 days`, expiring within 7 days, `Most visited · all time`, `% never opened · all time`).
  - On-demand **AI summary** (`POST /api/v1/insights/brief`) powered by **Groq** (`qwen/qwen3.8-27b` default) sending **only aggregate counts** — never URLs, titles, or emails. Fails silently back to deterministic analytics if unset or unavailable.
- **Built-in API Documentation:** Human-readable reference at `/api-docs` and valid OpenAPI 3.1.0 JSON spec at `/api/v1/openapi`.
- **Self-Hosted Fonts & Responsive UI:** Local `IBM Plex Sans` & `IBM Plex Mono` `.woff2` fonts (offline-safe builds), desktop table + mobile card layout, `44px` mobile touch targets, `prefers-reduced-motion` support, and keyboard-trapped native `<dialog>` modals.

---

## Architecture Diagrams

### 1. System Architecture

```mermaid
flowchart TB
    subgraph Clients["Clients"]
        User["Authenticated User (Browser)"]
        Visitor["External Visitor (Shared Short Link)"]
    end

    subgraph App["LinkPulse — Next.js 15 App Router (Vercel)"]
        direction TB
        MW["Edge Middleware (Session Cookie Gate)"]

        subgraph UI["Frontend (React 19 + TanStack Query)"]
            Landing["/ Landing Page & Traffic Preview"]
            AuthUI["/login & /register"]
            Dash["/dashboard (KPIs, Table, Insights, Drawer)"]
            Docs["/api-docs (OpenAPI 3.1 Viewer)"]
        end

        subgraph API["REST API Route Handlers (/api/v1/*)"]
            AuthAPI["/auth/* (register, login, logout, me, demo)"]
            LinksAPI["/links/* (CRUD, overview)"]
            InsightsAPI["/insights & /insights/brief"]
            HealthAPI["/health & /openapi"]
        end

        Redirect["/r/[shortCode] (GET / HEAD)"]

        subgraph Core["Domain & Security Layer"]
            Services["src/services/ (auth, links, redirect, insights, demo)"]
            Guards["src/lib/ (auth, csrf, rate-limit, validators, logger, traffic-model)"]
        end
    end

    subgraph External["Data & Optional AI"]
        DB[("PostgreSQL (Neon / Supabase)<br/>via Prisma ORM")]
        Groq["Groq Chat Completions API<br/>(Optional · Aggregate Counts Only)"]
    end

    User --> MW
    MW --> AuthUI
    MW --> Dash
    User --> Landing
    User --> Docs
    Dash --> AuthAPI
    Dash --> LinksAPI
    Dash --> InsightsAPI
    AuthUI --> AuthAPI

    Visitor -->|"GET /r/:shortCode"| Redirect

    AuthAPI --> Guards
    LinksAPI --> Guards
    InsightsAPI --> Guards
    AuthAPI --> Services
    LinksAPI --> Services
    InsightsAPI --> Services
    Redirect --> Services
    HealthAPI --> DB

    Services --> DB
    InsightsAPI -.->|"On-demand POST /insights/brief"| Groq
```

### 2. Database Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ short_links : "owns (cascade delete)"
    short_links ||--o{ click_events : "records (cascade delete)"

    users {
        uuid id PK
        varchar_254 email UK "lowercased, unique"
        varchar_255 password_hash "bcrypt cost 10"
        varchar_100 name "nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    short_links {
        uuid id PK
        uuid user_id FK "indexed with created_at, expires_at, visit_count"
        varchar_16 short_code UK "Base62, 7 chars, immutable"
        text original_url "validated http/https, max 2048"
        varchar_120 title "nullable"
        enum category "CAMPAIGN | DOCUMENTATION | SOCIAL | MARKETING | OTHER"
        int visit_count "atomic increment, default 0"
        timestamptz expires_at "nullable UTC (NULL = permanent)"
        timestamptz last_visited_at "nullable UTC"
        timestamptz created_at
        timestamptz updated_at
    }

    click_events {
        uuid id PK
        uuid link_id FK "indexed with visited_at DESC"
        timestamptz visited_at "UTC, indexed"
        varchar_255 referrer_domain "hostname only, no raw IP/PII"
    }
```

**Indexes**
- `users`: `UNIQUE(email)`
- `short_links`: `UNIQUE(short_code)`, `(user_id, created_at DESC)`, `(user_id, expires_at)`, `(user_id, visit_count DESC)`
- `click_events`: `(link_id, visited_at DESC)`, `(visited_at)`

### 3. Atomic Redirect & Visit-Tracking Flow

```mermaid
sequenceDiagram
    autonumber
    actor Visitor
    participant Route as GET/HEAD /r/:shortCode
    participant Service as resolveShortLink()
    participant DB as PostgreSQL

    Visitor->>Route: GET /r/aB3x9K2
    Route->>Service: resolveShortLink("aB3x9K2", trackVisit: true)
    Service->>Service: Validate Base62 format (4–16 chars)
    Service->>DB: BEGIN TRANSACTION
    Service->>DB: UPDATE short_links SET visit_count = visit_count + 1, last_visited_at = NOW()<br/>WHERE short_code = $1 AND (expires_at IS NULL OR expires_at > NOW())<br/>RETURNING id, original_url

    alt Row updated (exists and active)
        DB-->>Service: { id, original_url }
        Service->>DB: INSERT INTO click_events (link_id, referrer_domain)
        Service->>DB: COMMIT
        Route-->>Visitor: 302 Found (Location: original_url, Cache-Control: no-store)
    else 0 rows updated (expired or deleted/missing)
        Service->>DB: SELECT id FROM short_links WHERE short_code = $1
        Service->>DB: COMMIT
        alt Row exists (expired)
            Route-->>Visitor: 410 Gone (styled HTML page, no click recorded)
        else Row missing
            Route-->>Visitor: 404 Not Found (styled HTML page)
        end
    end
```

*(For `HEAD` requests from crawlers or uptime monitors, `trackVisit` is `false` so status headers are returned without incrementing `visit_count` or inserting into `click_events`.)*

---

## Key Engineering Decisions & Trade-Offs

| Decision | Choice | Why / Trade-off |
|---|---|---|
| **Single Next.js App vs. Split Next.js + NestJS** | Unified Next.js App Router + dedicated `src/services/` layer | Faster to ship, single Vercel deployment, zero CORS or cross-domain cookie issues, and no sleeping free-tier backend—while maintaining clean route/validation/service/DB separation. |
| **PostgreSQL + Prisma** | Relational DB over MongoDB | Strong ownership constraints, atomic conditional updates, single-snapshot SQL KPI aggregations (`COUNT(*) FILTER`), and CTE-bounded weekly analytics. |
| **Derived Link Status** | Compute `ACTIVE` / `EXPIRED` from `expires_at <= NOW()` | Eliminates stale status columns and cron lag; dashboard filters, KPIs, and redirects always agree. |
| **`302 Found` (not `301`)** | Temporary redirect with `Cache-Control: no-store` | Browsers aggressively cache `301` permanently, which would bypass visit tracking, target URL edits, and expiration enforcement. |
| **Conditional Atomic Redirect** | Single transactional `UPDATE ... WHERE expires_at > NOW()` | Prevents TOCTOU races on concurrent deletion (`500`) or post-expiry visit increments. |
| **Hybrid Click Storage** | `visit_count` counter + `click_events` rows | O(1) table reads/sorting *plus* accurate 7-day bar chart and 1D k-means clustering. |
| **Exact 1D k-Means Clustering** | Pure TypeScript weighted prefix-sum partition | Zero external ML library or latency; deterministically separates high-traffic links from the long tail. |
| **On-Demand AI Summary (Groq)** | `POST /api/v1/insights/brief` (`qwen/qwen3.8-27b`) | Fast dashboard loads, no wasted LLM calls per refresh, and strict privacy allowlist (aggregate counts only). |
| **Self-Hosted Fonts** | Local `IBM Plex Sans` & `IBM Plex Mono` `.woff2` | Zero runtime/build dependency on Google Fonts; builds succeed completely offline. |
| **Security Defense-in-Depth** | `HttpOnly` JWT cookie + `assertSameOrigin` CSRF + HSTS/CSP + `bcrypt` 72-byte cap + timing-equalized login + recursive log redaction | Protects accounts, prevents IDOR (returns `404` for unowned IDs), blocks `javascript:`/`data:` schemes and self-redirect loops. |
| **In-Memory Rate Limiter** | Hard-capped per-IP/user limiter | Zero extra infra for single-instance MVP/local dev. Multi-instance serverless production should swap this for Redis / Upstash Ratelimit. |

### Scaling Path (Inspired by Dub.co Architecture)

1. **Viral Redirect Spikes:** Add a Redis (e.g., Upstash) read-through cache for `short_code → { originalUrl, expiresAt }`.
2. **High-Volume Analytics:** Move `click_events` ingestion to an async queue + OLAP store (e.g., ClickHouse / Tinybird).
3. **Full-Text Search:** Add PostgreSQL `pg_trgm` GIN indexes when accounts grow beyond 100k+ links.
4. **Multi-Instance Rate Limiting & Revocable Sessions:** Move rate limits and session revocation (`token_version` / session store) to Redis or PostgreSQL.
5. **Team Collaboration:** Add `workspaces` and `workspace_members` tables with role-based permissions.

---

## Assumptions

- **Single-user workspace:** Each authenticated user manages their own links.
- **Hard delete:** Deleting a link immediately removes it and cascades its `click_events`.
- **Duplicate original URLs allowed:** Marketing teams often shorten the same destination multiple times to track different channels or expirations separately.
- **Immutable short codes:** Editing a link preserves its `shortCode` so already-shared links never break.
- **UTC storage:** All timestamps are stored as `TIMESTAMPTZ` in UTC and rendered in the browser's local timezone.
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
# Edit .env and set DATABASE_URL, AUTH_SECRET (min 32 chars), and optionally GROQ_API_KEY

# 3. Start local PostgreSQL (skip if using Neon/Supabase)
docker compose up -d

# 4. Push schema & seed demo data
npx prisma db push
npm run db:seed

# 5. Start the development server
npm run dev
```

Open **http://localhost:3000**.

### Demo Access
- Click **Try demo** on `/` or `/login` for a fresh private workspace with 10 sample links, **or**
- Sign in with seeded credentials: **`demo@linkpulse.app`** / **`DemoPass123!`**

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (use pooled URL on Neon/Supabase) |
| `AUTH_SECRET` | Yes (prod) | Random secret, minimum 32 characters (`openssl rand -base64 32`) |
| `NEXT_PUBLIC_APP_URL` | Yes (prod) | Canonical public URL with no trailing slash (e.g., `https://your-app.vercel.app`) |
| `GROQ_API_KEY` | Optional | Enables the on-demand **AI summary** button in Insights |
| `GROQ_MODEL` | Optional | Defaults to `qwen/qwen3.8-27b` |
| `NEXT_PUBLIC_DEMO_MODE` | Optional | Set to `"false"` to disable the **Try demo** button (enabled by default for assessment reviews) |
| `ALLOW_INSECURE_COOKIE` | Optional | Set to `"true"` **only** when running `next start` locally over plain HTTP |

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Generate Prisma client and build production bundle (offline-safe) |
| `npm run typecheck` | Run TypeScript strict type checking |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit tests (26 tests) |
| `npm run db:seed` | Seed demo account with sample campaign/docs/expired links |

---

## Deploying to Vercel

1. Provision a PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com) and copy the pooled connection string.
2. Push this repository to GitHub and import it into [Vercel](https://vercel.com).
3. Add environment variables in **Vercel → Project Settings → Environment Variables**:
   - `DATABASE_URL`
   - `AUTH_SECRET` (random 32+ char string)
   - `NEXT_PUBLIC_APP_URL` (your exact Vercel domain, no trailing slash)
   - `GROQ_API_KEY` *(optional, enables on-demand AI summary)*
4. Push the schema (and optionally seed):
   ```powershell
   $env:DATABASE_URL="<prod-url>"
   npx prisma db push
   npm run db:seed
   ```
5. Redeploy if you changed `NEXT_PUBLIC_APP_URL`, then verify `/api/v1/health` returns `{ "status": "ok", "database": "connected" }`.
