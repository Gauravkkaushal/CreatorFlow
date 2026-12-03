<div align="center">

# CreatorFlow AI

**Turn what your viewers ask for in the comments into your next videos.**

An AI workspace for YouTube creators: it reads your comments, ranks what your audience wants, and helps you plan, title, script, schedule and repurpose the videos that answer it.

[![CI](https://github.com/Gauravkkaushal/CreatorFlow/actions/workflows/ci.yml/badge.svg)](https://github.com/Gauravkkaushal/CreatorFlow/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Gauravkkaushal/CreatorFlow/actions/workflows/codeql.yml/badge.svg)](https://github.com/Gauravkkaushal/CreatorFlow/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)

[Quick start](#quick-start) · [Features](#features) · [Architecture](ARCHITECTURE.md) · [API](#api) · [Contributing](CONTRIBUTING.md)

<img src="assets/screenshots/dashboard.webp" alt="CreatorFlow home: the top viewer request this week with its demand score, the comments behind it, the video pipeline and this week's schedule" width="900">

</div>

## Why

Creators get hundreds of comments a week. The best video ideas are in there, but nobody has time to read them all. CreatorFlow pulls the comments from your latest uploads, groups them into topics with Gemini, scores each topic by how many people asked, how much they engaged and how specific the request is, and then carries the winning topic through the rest of the workflow: title, script, schedule, live stream and repurposed clips.

## Features

| | |
|---|---|
| **Audience intelligence** | Topic clusters, recurring questions and pain points from real comments, each with an explainable demand score |
| **Comment inbox** | Comments sorted by who to answer first (questions, requests, complaints), superfans, a spam filter, three AI reply drafts, and posting the reply to YouTube |
| **Title & thumbnail lab** | A title score where every point has a reason, 10 AI title ideas, and a feed preview of your title and thumbnails next to your other uploads |
| **Script studio** | Section-by-section scripts, hook formulas and checks, runtime from speaking pace, and a teleprompter with mirror mode |
| **Video doctor** | Each video's outlier score against your channel median, engagement, best upload day and evidence-backed findings |
| **Competitors** | Track any channel by @handle or link and see which of its videos beat its own median |
| **Repurpose** | One video into three Shorts, a community post with a poll, an X post and an Instagram caption |
| **Planner, calendar, live studio** | Ideas board, publishing calendar, livestream agenda and pre-stream checklist |
| **Demo mode** | The whole app on realistic sample data with no keys at all |

<table>
  <tr>
    <td><img src="assets/screenshots/comments.webp" alt="Comment inbox with priority filters, a selected comment and AI reply drafts"></td>
    <td><img src="assets/screenshots/title-lab.webp" alt="Title lab with the title score checklist and a YouTube feed preview"></td>
  </tr>
  <tr>
    <td align="center">Comment inbox</td>
    <td align="center">Title & thumbnail lab</td>
  </tr>
</table>

## Quick start

**Try it in demo mode (no accounts or keys, about a minute):**

```bash
git clone https://github.com/Gauravkkaushal/CreatorFlow.git
cd CreatorFlow
npm ci
cp .env.example .env.local      # DEMO_MODE=true is the default
npm run dev                     # http://localhost:3000
```

**Or run the production build with MongoDB in Docker:**

```bash
cp .env.example .env            # fill in keys, or keep DEMO_MODE=true
docker compose up --build       # app on :3000, MongoDB with a persistent volume
curl localhost:3000/api/health
```

### Connect your real channel

Set `DEMO_MODE=false` and `NEXT_PUBLIC_DEMO_MODE=false`, then fill in:

| Variable | Where to get it |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Cloud → Credentials → OAuth client (Web). Redirect URI: `http://localhost:3000/api/auth/callback/google` |
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/app/apikey) |
| `MONGODB_URI` | [MongoDB Atlas](https://cloud.mongodb.com) or the Docker Compose service |
| `NEXTAUTH_SECRET` | `openssl rand -base64 32` |
| `YOUTUBE_API_KEY` *(optional)* | Only for public channel lookups when your sign-in has expired |

In the same Google Cloud project, enable **YouTube Data API v3** and **YouTube Analytics API**, and add your Gmail as a test user on the OAuth consent screen. Sign in with the account (or Brand Account) that owns the channel and tick every YouTube box on the consent screen. [`.env.example`](.env.example) explains each value.

> While the OAuth app is in *Testing*, Google expires refresh tokens after 7 days. The YouTube Data API gives each project 10,000 quota units a day; a page load costs about 3–10 units, a comment reply 50. CreatorFlow caches your reads for 60 seconds to stretch that budget.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Cache Components, React 19) |
| Language | TypeScript (strict) |
| Auth | Auth.js v5, Google OAuth with YouTube scopes, JWT sessions with token refresh |
| AI | Google Gemini via `@google/generative-ai`, outputs validated with Zod |
| Data | MongoDB with Mongoose |
| Client state | TanStack Query |
| Styling | Tailwind CSS v4, self-hosted Geist |
| Testing | Jest (unit and route-handler tests) |
| Delivery | GitHub Actions, CodeQL, Dependabot, Docker (standalone server, non-root) |

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>React 19 + TanStack Query] -->|fetch /api/*| P[proxy.ts<br/>session gate]
  P --> R[Route handlers<br/>Zod validation · rate limits]
  R --> Y[services/youtube<br/>Data + Analytics API<br/>60 s per-user cache]
  R --> A[services/ai<br/>Gemini adapter<br/>timeouts · retries · schema checks]
  R --> M[(MongoDB<br/>ideas · analyses)]
  R -.->|DEMO_MODE| D[Demo adapters<br/>sample data]
```

Every API route follows the same path: authenticate, rate-limit, validate input with a Zod schema, call a service, and return `{ success, data | error }`. Errors meant for the user (YouTube quota, expired sign-in, AI timeout) keep their message; anything unexpected is logged as JSON with a request id and the client gets a generic message carrying that id. See [ARCHITECTURE.md](ARCHITECTURE.md) for the design decisions and how to scale it.

## API

All routes return `{ success: boolean, data?: T, error?: string }`. Routes marked *demo-public* work without sign-in when `DEMO_MODE=true`.

| Method | Path | Purpose | Rate limit |
|---|---|---|---|
| `POST` | `/api/channel/sync` | Analyze comments on your latest 5 videos and save the topics | 3 / 10 min |
| `GET` | `/api/audience/insights` | Latest saved analysis | — |
| `GET` | `/api/channel` · `POST` | Your channel · look up a channel by id | 120 / min |
| `GET` | `/api/videos` | Your latest uploads with statistics | — |
| `GET` | `/api/videos/:id/analytics` | Lifetime totals and 28-day views for one video | — |
| `POST` | `/api/videos/optimize` | AI titles, tags, description and thumbnail ideas | 20 / min |
| `GET` | `/api/comments` | Comment inbox for your recent videos | — |
| `POST` | `/api/comments/replies` | Three AI reply drafts *(demo-public)* | 20 / min |
| `POST` | `/api/comments/reply` | Post a reply to YouTube | 30 / hour |
| `POST` | `/api/ai/titles` | Ten title ideas *(demo-public)* | 20 / min |
| `POST` | `/api/ai/generate-script` | Outline, hook, description and CTA *(demo-public)* | 20 / min |
| `POST` | `/api/ai/generate-ideas` | Content ideas for a topic | 20 / min |
| `POST` | `/api/ai/repurpose` | Shorts, community post and captions *(demo-public)* | 20 / min |
| `GET` | `/api/competitors?channel=` | A public channel and its outlier videos | 120 / min |
| `GET` `POST` `PATCH` | `/api/ideas` | Your saved ideas and schedule | — |
| `GET` | `/api/health` | Liveness and dependency status *(public)* | — |

## Development

```bash
npm run dev            # dev server with Turbopack
npm run check          # lint (zero warnings) + typecheck + tests
npm run test:coverage  # coverage report in coverage/
npm run build          # production build
```

CI runs lint, typecheck and tests on Node 20 and 22, a production build, `npm audit`, a Docker build with a health-check smoke test, and CodeQL. Dependabot opens grouped update PRs weekly.

```
app/
  (dashboard)/        pages: audience, comments, title-lab, script-studio, video-doctor, ...
  api/                route handlers (one folder per endpoint)
components/           layout, dashboard and UI components
lib/                  auth, logger, rate limiter, cache, API helpers, scoring logic
models/               Mongoose models
schemas/              Zod schemas: AI output (index.ts) and API requests (api.ts)
services/             ai/ (Gemini + demo adapter), youtube/ (live + demo adapter)
tests/                api/, services/, lib/, utils/
```

## Security

- Google OAuth only. YouTube tokens travel in the encrypted, httpOnly Auth.js session cookie and are redacted from logs.
- Every request body and query is validated; AI output is validated before it is used or saved.
- Comment text is sanitized and fenced before it goes into a prompt, to blunt prompt injection.
- Strict CSP (no `unsafe-eval` in production), HSTS, `frame-ancestors 'none'`, and no `X-Powered-By`.
- Per-user and per-IP rate limits on every route that costs money or quota.
- Ideas are always queried by owner, so ids cannot be used to read or edit someone else's data.

Found a vulnerability? Please follow [SECURITY.md](SECURITY.md) instead of opening an issue.

## Roadmap

- Move channel sync to a background queue for channels with thousands of comments
- Redis-backed rate limits and cache for multi-instance deployments
- Component tests for the dashboard pages
- Scheduled weekly sync with an email digest
- Read the Google access token server-side from the JWT only, so `/api/auth/session` stops returning it to the browser

## License

[MIT](LICENSE) © Gaurav Kaushal
