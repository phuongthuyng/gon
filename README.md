<p align="center">
  <img src="apps/web/public/favicon.svg" alt="Gọn logo" width="72" />
</p>

<h1 align="center">Gọn</h1>

<p align="center">
  <b>A URL shortener with QR codes, link-in-bio pages and click analytics, built for Vietnamese users.</b><br/>
  Web app, mobile app and a .NET 10 backend in one monorepo.
</p>

<p align="center">
  <a href="https://gon-link.tech"><b>🔗 Live demo: gon-link.tech</b></a>
  &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a>
  &nbsp;·&nbsp;
  <a href="docs/PERFORMANCE.md">Performance</a>
  &nbsp;·&nbsp;
  <a href="#run-it-locally">Run locally</a>
</p>

<p align="center">
  <a href="https://github.com/phuongthuyng/gon/actions/workflows/ci.yml"><img src="https://github.com/phuongthuyng/gon/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white" alt=".NET 10" />
  <img src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white" alt="Expo" />
  <img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Redis-Streams-FF4438?logo=redis&logoColor=white" alt="Redis" />
  <img src="https://img.shields.io/badge/OpenTelemetry-Grafana-F46800?logo=opentelemetry&logoColor=white" alt="OpenTelemetry" />
</p>

> **Demo project.** Real payments are switched off: the pricing page is for illustration only.
> The PayOS integration (VietQR checkout link, webhook signature check, Pro activation, receipts) is in the code and covered by tests (`BillingTests`),
> but it is not connected to a bank account. On the demo, an admin can grant Pro to an account by hand.

| Landing page | Dashboard |
|---|---|
| ![Landing page](docs/screenshots/landing.png) | ![Dashboard](docs/screenshots/dashboard.png) |
| **Link statistics** | **Statistics overview** |
| ![Link statistics](docs/screenshots/link-stats.png) | ![Statistics overview](docs/screenshots/stats-overview.png) |
| **QR code designer** | **Link-in-bio editor** |
| ![QR codes](docs/screenshots/qr.png) | ![Link-in-bio editor](docs/screenshots/bio-editor.png) |

<p align="center">
  <img src="docs/screenshots/mobile-landing.png" alt="Landing page on a phone" width="240" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-dashboard.png" alt="Dashboard on a phone" width="240" />
</p>

<p align="center"><i>Screenshots use sample data.</i></p>

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [The redirect hot path and the click pipeline](#the-redirect-hot-path-and-the-click-pipeline)
- [Performance](#performance)
- [Security and privacy](#security-and-privacy)
- [CI/CD and operations](#cicd-and-operations)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Configuration](#configuration)
- [Deployment](#deployment)

## Features

**Links**
- Short links with custom aliases, titles, tags, expiry dates and passwords.
- Click limits ("this link works 100 times"), enforced atomically in the database.
- Redirect rules by device (iOS, Android, Windows, macOS) and by country; the first match wins.
- Opens the native app when possible (YouTube, TikTok, Shopee, …) instead of the in-app browser.
- Facebook and TikTok pixels, fired from a short interstitial page.
- UTM builder, and bulk shortening from CSV / Excel files.
- Add `+` to any short link (`gon-link.tech/abc+`) to see where it goes before opening it.

**Analytics**
- Clicks per day, unique visitors, referrers, devices, browsers and countries, compared with the previous period.
- CSV export and a weekly email report.

**QR codes and link-in-bio**
- QR designer: colours, dot styles, your own logo, PNG or SVG download.
- Link-in-bio pages at `gon-link.tech/@handle`, with themes and a live phone preview.
  Link-preview bots get a server-rendered Open Graph page, so the card looks right on Facebook and Zalo.

**Accounts**
- Email and password with verification, or Google sign-in.
- Two-factor authentication (TOTP) with recovery codes, and a list of active sessions you can sign out.
- Cloudflare Turnstile on sign-up, sign-in and guest shortening.

**For developers**
- Personal API keys, a documented REST API (`/developers`) and HMAC-signed click webhooks.

**Admin and safety**
- Admin area: users, links, abuse reports, blocked domains, bans, granting Pro.
- Every destination is checked against Google Safe Browsing and the blocked-domain list.
- Privacy and terms pages written for Vietnam's Decree 13/2023 on personal data, and a retention job that deletes old click data.

**Mobile app (iOS / Android)**
- Shorten links, show QR codes, read statistics and sign in with 2FA, built with Expo.

## Tech stack

| Area | Technologies |
|---|---|
| Backend | .NET 10 minimal APIs, ASP.NET Core Identity, EF Core + Npgsql, HybridCache, YARP, Serilog, OpenTelemetry |
| Data | PostgreSQL 17 (Neon in production), Redis 7 (Upstash, optional) for the L2 cache and Redis Streams |
| Web | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Hook Form + Zod, i18next (VI / EN), Recharts |
| Mobile | Expo SDK 58, Expo Router, TanStack Query, SecureStore, react-native-svg |
| Testing | xUnit + Testcontainers (real Postgres and Redis), Vitest, Jest, Playwright, k6 |
| Hosting | Vercel (web + routing middleware), Render (Docker), Neon, Upstash |
| Operations | GitHub Actions, GHCR, Sentry, Grafana Cloud (OTLP), UptimeRobot, Resend |

## Architecture

![System architecture](docs/diagrams/architecture.png)

- **One codebase, two deployment shapes.** The backend is split into an **Auth** module and a **URL** module.
  In production they run together in one .NET process (`Gon.Server`), so the whole app fits on a free Render instance.
  With `docker compose` they run as separate services behind a **YARP gateway** and talk through Redis Streams events
  (for example, deleting an account in Auth removes its links in URL).
- **Vercel in front.** The React app is a static SPA on Vercel. A small Routing Middleware proxies `/api`, `/health`
  and short codes to the backend, and serves Open Graph pages to link-preview bots.
- **Redis is optional.** Without it, the cache is in-memory only and clicks go through an in-memory queue,
  so the app still runs on PostgreSQL alone.

The diagram sources are in [`docs/diagrams`](docs/diagrams) as `.drawio` files; open them in [diagrams.net](https://app.diagrams.net).

## The redirect hot path and the click pipeline

![Redirect hot path and click pipeline](docs/diagrams/click-pipeline.png)

Redirects are the one path that has to be fast, so it does as little as possible:

1. The link is read through **HybridCache** (memory, then Redis, then PostgreSQL). Unknown codes are cached too, so scanners trying random URLs do not reach the database.
2. Guards run in order: expired, disabled, blocked domain, password, click limit. The click limit is a single `UPDATE … WHERE uses < max`, so two visitors cannot both take the last click.
3. The destination is picked from the device and country rules, and the visitor gets a `302`.
4. The click is **added to a Redis Stream without waiting for it**. If Redis is down, it falls back to an in-memory channel: a queue problem never fails a redirect.

In the background, a consumer group reads batches of up to 500 clicks, enriches them (user agent, country, a salted hash instead of the IP)
and writes them to PostgreSQL in one transaction. Entries are acknowledged and deleted from Redis only **after the commit**.

**Exactly-once counting.** Delivery is at-least-once: if a worker dies after the commit but before the acknowledgement,
another worker claims the entries with `XAUTOCLAIM`. Each row carries a unique `StreamId`, so duplicates are skipped and the count stays exact.
An integration test simulates exactly this crash.

## Performance

Measured with k6 on one machine with 4 shared vCPUs, which also ran PostgreSQL, Redis, Grafana and k6 itself:

| Scenario | Requests/s | p50 | p95 | Errors |
|---|---:|---:|---:|---:|
| One hot link | 4,845 | 6.6 ms | 23.4 ms | 0 % |
| Random link out of 1,000 | 3,409 | 9.1 ms | 35.9 ms | 0 % |
| Codes that do not exist | 2,289 | 16.3 ms | 41.4 ms | 0 % |

After every run, the number of stored clicks matched the number of requests exactly (for example 290,686 = 290,686).
The full setup, the bottlenecks found and how the click writer became up to 3.9× faster are in [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

## Security and privacy

- **Tokens.** Short-lived JWT access tokens and rotating refresh tokens with reuse detection.
  The web app keeps the refresh token in an `HttpOnly`, `SameSite=Strict` cookie; the mobile app keeps it in the Keychain / Keystore.
- **2FA.** TOTP with recovery codes; sessions can be listed and revoked.
- **Abuse.** Rate limiting per IP and per user, Turnstile, Google Safe Browsing, a blocked-domain list, user reports and bans.
- **Webhooks.** Signed with HMAC-SHA256; the outgoing connection refuses private and loopback addresses (SSRF protection).
- **Privacy.** Visitor IP addresses are never stored, only a salted hash used to count unique visitors. Old click data is deleted by a retention job.
- **Secrets.** No secrets in the repository; every key comes from environment variables. CI scans the whole git history with gitleaks.

## CI/CD and operations

![CI/CD and operations](docs/diagrams/ci-cd.png)

Every push and pull request runs:

| Job | What it checks |
|---|---|
| Backend | Release build with warnings as errors, 121 xUnit tests (unit + integration with Testcontainers) |
| Web | `tsc`, ESLint, Vitest, production build (including the static blog and sitemap) |
| Mobile | `tsc`, Jest |
| Security | gitleaks on the full history, vulnerable NuGet packages, `npm audit`, Trivy scan of the production image (fails on HIGH / CRITICAL) |
| End-to-end | `docker compose up` of the microservice stack, then Playwright smoke tests on desktop and mobile viewports |
| Publish | On `main` only: multi-arch images (`linux/amd64`, `linux/arm64`) pushed to GHCR |

CodeQL and weekly grouped Dependabot updates run alongside. Render and Vercel deploy automatically from `main`.

In production, errors go to **Sentry** (API and web), metrics and traces go to **Grafana Cloud** over OTLP
(dashboard in [`deploy/grafana`](deploy/grafana), alerts on p95 redirect latency and 5xx rate),
and **UptimeRobot** checks `/health/live` and `/health/ready`.

## Project structure

```
gon/
├── apps/
│   ├── web/                     React 19 + Vite web app, static blog (content/blog/*.md)
│   └── mobile/                  Expo app for iOS and Android
├── backend/
│   ├── src/
│   │   ├── Gon.AuthService      accounts, JWT, 2FA, Google sign-in, email, billing, admin
│   │   ├── Gon.UrlService       links, redirects, click pipeline, statistics, bio pages, API keys, webhooks
│   │   ├── Gon.Gateway          YARP reverse proxy for the microservice setup
│   │   ├── Gon.Server           Auth + URL + static web in one process (production)
│   │   └── Gon.ServiceDefaults  logging, OpenTelemetry, health checks, ProblemDetails, rate limiting
│   └── tests/Gon.Tests          xUnit unit and integration tests (Testcontainers)
├── deploy/
│   ├── Dockerfile.single        image for Gon.Server
│   ├── grafana/                 Grafana dashboard
│   └── docker-compose.prod.yml  self-hosted stack behind Caddy, plus VPS scripts
├── docs/                        performance report, diagrams, screenshots
├── tests/load/                  k6 load test
├── docker-compose.yml           full microservice stack for local development
└── render.yaml                  Render blueprint
```

## Run it locally

Requirements: Docker. For development without Docker you also need the .NET 10 SDK and Node 22.

### Everything in Docker

```bash
cp .env.example .env
```

Set `POSTGRES_PASSWORD` and `JWT_SIGNING_KEY` in `.env`. You can generate a random value with:

```bash
openssl rand -base64 48
```

```bash
docker compose up -d --build
```

Open http://localhost:8080. Database migrations run automatically at startup.

To see metrics and traces locally, start the stack with Grafana LGTM and open http://localhost:3000, then import `deploy/grafana/gon-dashboard.json`:

```bash
OTEL_EXPORTER_OTLP_ENDPOINT=http://lgtm:4318 docker compose --profile observability up -d --build
```

### Development mode

Start the databases:

```bash
docker compose up -d postgres redis
```

Set these variables in each backend terminal, with your own values:

```bash
export ConnectionStrings__Postgres="Host=localhost;Database=gon;Username=gon;Password=<POSTGRES_PASSWORD>"
export ConnectionStrings__Redis="localhost:6379"
export Jwt__SigningKey="<JWT_SIGNING_KEY>"
```

Then run each service in its own terminal:

```bash
dotnet run --project backend/src/Gon.AuthService
```

```bash
dotnet run --project backend/src/Gon.UrlService
```

```bash
dotnet run --project backend/src/Gon.Gateway
```

Web app (Vite proxies `/api` to the gateway on port 8080):

```bash
cd apps/web && npm ci && npm run dev
```

Mobile app:

```bash
cd apps/mobile && npm ci && cp .env.example .env && npx expo start
```

On a real phone, set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` to your computer's LAN address, for example `http://192.168.1.10:8080`.

### Tests

```bash
dotnet test backend/Gon.sln
```

```bash
cd apps/web && npm run typecheck && npm run lint && npm test
```

```bash
cd apps/mobile && npm run typecheck && npm test
```

End-to-end tests need the stack running on port 8080:

```bash
cd apps/web && npx playwright test
```

Load test (the scenarios are described in [docs/PERFORMANCE.md](docs/PERFORMANCE.md)):

```bash
k6 run tests/load/redirect.js
```

## Configuration

Only `POSTGRES_PASSWORD` and `JWT_SIGNING_KEY` are required. Every other key is optional:
when it is missing, the matching feature turns itself off (no Google button, no captcha, emails only written to the log, and so on).

| Service | Variables | Used for |
|---|---|---|
| Google OAuth | `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_CLIENT_IDS`, `EXPO_PUBLIC_GOOGLE_*_CLIENT_ID` | Google sign-in on web and mobile |
| Cloudflare Turnstile | `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Bot protection |
| Email (one of) | `RESEND_API_KEY`, `BREVO_API_KEY` or `SMTP_*`, plus `EMAIL_FROM` | Verification, password reset, reports, reminders |
| Google Safe Browsing | `SAFE_BROWSING_API_KEY` | Blocking phishing and malware destinations |
| PayOS | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | VietQR checkout (off in the demo) |
| Neon / Upstash | `DATABASE_URL`, `REDIS_URL` | Managed PostgreSQL and Redis instead of containers |
| Sentry | `SENTRY_DSN_BACKEND`, `VITE_SENTRY_DSN`, `EXPO_PUBLIC_SENTRY_DSN` | Error tracking |
| OpenTelemetry | `OTEL_EXPORTER_OTLP_ENDPOINT` (and `OTEL_EXPORTER_OTLP_HEADERS` for Grafana Cloud) | Metrics and traces |
| PostHog | `VITE_POSTHOG_KEY` | Product analytics |
| MaxMind GeoLite2 | `GEOIP_DB_PATH` | Country lookup (or `CF-IPCountry` behind Cloudflare with `TRUST_CLOUDFLARE=true`) |
| Domain | `PUBLIC_URL`, `SHORT_URL`, `SHORT_HOST` | Public addresses; set `SECURE_COOKIES=true` behind HTTPS |
| Expo EAS | `EAS_PROJECT_ID` | Building and publishing the mobile app |

The full list with comments is in [`.env.example`](.env.example).

## Deployment

- **Production ([gon-link.tech](https://gon-link.tech)):** Vercel serves the web app; Render runs `deploy/Dockerfile.single`
  (blueprint in [`render.yaml`](render.yaml)); the database is Neon and the optional cache and queue is Upstash Redis.
- **Self-hosted:** any VPS with Docker can run `deploy/docker-compose.prod.yml` behind Caddy, which provides HTTPS.
  Images for every service are published to `ghcr.io/phuongthuyng/gon/{auth,url,gateway,web,single}` for `amd64` and `arm64`.
- **Mobile:** build with EAS:

  ```bash
  cd apps/mobile && npx eas build --profile production
  ```

## License

Personal portfolio project. You are welcome to read the code and borrow ideas.
