# LinkPulse

A lightweight link management platform for creating, organizing, expiring, and tracking shortened URLs — built with **Next.js 15**, **TypeScript**, **Prisma**, and **PostgreSQL**.

- **Live Demo:** https://link-pulse-bay.vercel.app
- **Repository:** https://github.com/tanveer128423/LinkPulse
- **API Docs:** `/api-docs` (OpenAPI 3.1 JSON at `/api/v1/openapi`)

---

## Core Features

- **Auth & Account Settings:** Register, login, logout, edit name, change password, and delete account (`/settings`) using `bcryptjs` + `HttpOnly` JWT cookies (24h TTL).
- **One-Click Demo:** **Try demo** creates a private workspace with 10 sample links and 7 days of clicks.
- **Link Management:** Create, edit (immutable short code), delete (confirmation modal), and copy short URLs with optional title, category, and UTC expiration date.
- **Atomic Redirects & Tracking:** `GET /r/:code` returns `302 Found` (`Cache-Control: no-store`), atomically tracks visits in PostgreSQL, and returns `410` (expired) or `404` (missing). `HEAD` never counts a visit.
- **Dashboard & Search:** Live KPIs, expiring-soon alerts, server-side search, status/category filters, 6 sort options, pagination, and URL-synced filters.
- **Insights & Optional AI Summary:** 7-day bar chart, exact **1D k-means** high-traffic cluster, 4 deterministic SQL insight cards, and an optional on-demand **AI summary** powered by **Groq** (aggregate counts only; gracefully falls back if unset or rate-limited).

---

## Architecture Diagrams

### 1. System Architecture

```mermaid
flowchart TB
    User["User (Browser)"] --> MW["Edge Middleware<br/>(Auth Cookie Gate)"]
    Visitor["Visitor (Short Link)"] --> Redirect["GET / HEAD /r/:shortCode"]

    subgraph App["Next.js 15 App Router"]
        MW --> UI["UI Pages<br/>/, /login, /register, /dashboard, /settings, /api-docs"]
        UI --> API["REST API<br/>/api/v1/auth, /links, /insights, /health, /openapi"]
        API --> Core["Services & Guards<br/>src/services/ + src/lib/"]
        Redirect --> Core
    end

    Core --> DB[("PostgreSQL (Neon)<br/>via Prisma 6")]
    API -.->|"Optional · aggregate counts only"| Groq["Groq API<br/>(qwen/qwen3.8-27b)"]
```

### 2. User Workflow

```mermaid
flowchart LR
    Start(("/")) --> Auth{"Signed in?"}
    Auth -->|No| Entry["Register / Sign in / Try demo"]
    Auth -->|Yes| Dash["/dashboard"]
    Entry --> Dash

    Dash --> CRUD["Create / Edit / Delete / Copy Links"]
    Dash --> Filter["Search, Filter & Sort"]
    Dash --> Insights["7d Chart + High-Traffic Cluster + AI Summary"]
    Dash --> Settings["/settings (Profile, Password, Delete Account)"]

    Link(("Shared Link")) --> R["GET /r/:shortCode"]
    R -->|Active| Go["302 Redirect + Record Click"]
    R -->|Expired| Gone["410 Expired Page"]
    R -->|Missing| NF["404 Not Found Page"]
```

### 3. Data Flows

**Atomic Redirect & Click Tracking**

```mermaid
sequenceDiagram
    actor Visitor
    participant Route as /r/:shortCode
    participant DB as PostgreSQL

    Visitor->>Route: GET /r/aB3x9K2
    Route->>DB: UPDATE short_links SET visit_count = visit_count + 1<br/>WHERE short_code = $1 AND (expires_at IS NULL OR expires_at > NOW())<br/>RETURNING id, original_url
    alt Active row updated
        Route->>DB: INSERT INTO click_events (link_id, referrer_domain)
        Route-->>Visitor: 302 Found (Cache-Control: no-store)
    else 0 rows updated
        Route->>DB: SELECT id FROM short_links WHERE short_code = $1
        Route-->>Visitor: 410 Gone (expired) or 404 Not Found (missing)
    end
```

**Dashboard & Insights Flow**
1. **Auth:** Browser submits form → API validates (`Zod` + `assertSameOrigin` + rate limit) → sets `HttpOnly`, `SameSite=Lax` JWT cookie (`lp_session`).
2. **Link CRUD:** `LinkDrawer` / `DeleteLinkDialog` → TanStack Query mutation → `/api/v1/links` → service updates PostgreSQL → invalidates `["links"]` & `["insights"]` caches.
3. **Insights + AI Summary:** `GET /api/v1/insights` runs 5 bounded SQL queries + `segmentTraffic()` (1D k-means). Only when a user clicks **Generate** does `POST /api/v1/insights/brief` send **aggregate counts only** to Groq (no URLs, titles, or emails). If Groq is unset, rate-limited (`429`), or down, it returns `503` and all analytics keep working normally.

### 4. Database Schema

```mermaid
erDiagram
    users ||--o{ short_links : "owns (cascade)"
    short_links ||--o{ click_events : "records (cascade)"

    users {
        uuid id PK
        varchar_254 email UK
        varchar_255 password_hash
        varchar_100 name
        timestamptz created_at
        timestamptz updated_at
    }

    short_links {
        uuid id PK
        uuid user_id FK
        varchar_16 short_code UK
        text original_url
        varchar_120 title
        enum category
        int visit_count
        timestamptz expires_at
        timestamptz last_visited_at
        timestamptz created_at
        timestamptz updated_at
    }

    click_events {
        uuid id PK
        uuid link_id FK
        timestamptz visited_at
        varchar_255 referrer_domain
    }
```

- **Enum `LinkCategory`:** `CAMPAIGN`, `DOCUMENTATION`, `SOCIAL`, `MARKETING`, `OTHER`.
- **Indexes:** `users(email)`, `short_links(short_code)`, `(user_id, created_at DESC)`, `(user_id, expires_at)`, `(user_id, visit_count DESC)`, `click_events(link_id, visited_at DESC)`, `(visited_at)`.
- **Derived status:** `ACTIVE` / `EXPIRED` is computed from `expires_at <= NOW()` so status can never go stale.

---

## API Endpoints

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Create account & set session cookie | Public (10/min/IP) |
| `POST` | `/api/v1/auth/login` | Sign in & set session cookie | Public (12/min/IP) |
| `POST` | `/api/v1/auth/logout` | Clear session cookie | Cookie |
| `POST` | `/api/v1/auth/demo` | Spin up private demo workspace | Public (5/min/IP) |
| `GET` | `/api/v1/auth/me` | Get current user profile | Required |
| `PATCH` | `/api/v1/auth/me` | Update display name & refresh cookie | Required (20/min) |
| `DELETE` | `/api/v1/auth/me` | Delete account & cascade all data | Required (5/min) |
| `POST` | `/api/v1/auth/change-password` | Change password (disabled for demo) | Required (6/min) |
| `GET` | `/api/v1/links` | Search, filter, sort & paginate links | Required |
| `POST` | `/api/v1/links` | Create short link | Required (30/min) |
| `GET` | `/api/v1/links/overview` | Single-query KPI counters + `nextExpiry` | Required |
| `GET` | `/api/v1/links/:id` | Get one owned link | Required |
| `PATCH` | `/api/v1/links/:id` | Edit URL, title, category, or expiry | Required |
| `DELETE` | `/api/v1/links/:id` | Delete link & click history | Required |
| `GET` | `/api/v1/insights` | 7d chart, 1D k-means cluster & 4 cards | Required |
| `POST` | `/api/v1/insights/brief` | On-demand Groq summary (counts only) | Required (10/min) |
| `GET` | `/api/v1/health` | API + PostgreSQL health check | Public |
| `GET` | `/api/v1/openapi` | OpenAPI 3.1.0 JSON spec | Public |
| `GET / HEAD` | `/r/:shortCode` | Redirect (`302`), `410`, or `404` (`HEAD` untracked) | Public |

---

## Codebase Map

| Layer | Key Files |
|---|---|
| **Pages (`src/app/`)** | `/` (landing), `/login`, `/register`, `/dashboard`, `/settings`, `/api-docs` |
| **UI (`src/components/`)** | `Brand`, `TrafficPreview`, `Navbar`, `AuthForm`, `DemoButton`, `DashboardClient`, `OverviewCards`, `LinksToolbar`, `LinksTable`, `LinkDrawer`, `DeleteLinkDialog`, `InsightsPanel`, `TrafficNote`, `SettingsClient`, `ui/{Button, Badge, Input, Modal, Skeleton}` |
| **Hooks (`src/hooks/`)** | `use-links.ts` (TanStack Query hooks), `use-copy-to-clipboard.ts`, `use-debounce.ts` |
| **Services (`src/services/`)** | `auth.service.ts`, `demo.service.ts`, `links.service.ts`, `redirect.service.ts`, `insights.service.ts` |
| **Core (`src/lib/`)** | `auth.ts`, `session-config.ts`, `csrf.ts`, `rate-limit.ts`, `validators.ts`, `short-code.ts`, `traffic-model.ts` (1D k-means), `logger.ts` (secret redaction), `api-response.ts`, `openapi.ts`, `prisma.ts`, `formatters.ts` |

---

## Key Decisions & Trade-Offs

- **Single Next.js app vs. separate NestJS backend:** Simpler deployment, zero CORS/cookie friction, clean layering via `src/services/`.
- **PostgreSQL + Prisma:** Strong ownership constraints, atomic conditional updates, and single-snapshot SQL KPIs.
- **`302` instead of `301`:** Prevents browsers from permanently caching redirects and bypassing tracking, edits, or expiration.
- **Hybrid click storage:** `visit_count` for fast table reads + `click_events` for accurate 7-day analytics and clustering.
- **Zero-migration demo & settings:** Demo accounts use `@demo.invalid` emails so the live schema stays unchanged.
- **Security:** `HttpOnly` JWT cookies, `assertSameOrigin` CSRF guard, CSP/HSTS headers, `bcrypt` 72-byte cap, timing-equalized login, and recursive log redaction.
- **Post-MVP scaling path:** Swap in-memory rate limiter for Redis/Upstash, add Redis read-through cache for hot redirects, move click ingestion to ClickHouse/Tinybird, use `prisma migrate deploy`, and add DB integration/E2E tests + `demo_until` cleanup.

---

## Local Setup

```bash
npm install
cp .env.example .env      # Set DATABASE_URL, AUTH_SECRET (32+ chars), optional GROQ_API_KEY
docker compose up -d      # Skip if using Neon / Supabase
npx prisma db push
npm run db:seed
npm run dev
```

Open **http://localhost:3000** and click **Try demo** (or sign in with `demo@linkpulse.app` / `DemoPass123!`).

### Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `AUTH_SECRET` | Yes (prod) | Random string, min 32 chars |
| `NEXT_PUBLIC_APP_URL` | Yes (prod) | Public app URL, no trailing slash (set as **Config** on Vercel) |
| `GROQ_API_KEY` | Optional | Enables the on-demand **AI summary** button |
| `GROQ_MODEL` | Optional | Defaults to `qwen/qwen3.8-27b` |
| `NEXT_PUBLIC_DEMO_MODE` | Optional | Set to `"false"` to hide **Try demo** |
| `ALLOW_INSECURE_COOKIE` | Optional | `"true"` only for local HTTP `next start` |

### Scripts

```bash
npm run dev         # Development server
npm run build       # Prisma generate + production build (offline-safe fonts)
npm run typecheck   # TypeScript check
npm run lint        # ESLint
npm test            # Vitest unit tests (32 tests / 5 files)
```
