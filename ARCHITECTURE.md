# Architecture

CreatorFlow is a single Next.js 16 application: React pages in `app/(dashboard)`, JSON route handlers in `app/api`, and two service adapters (YouTube and Gemini) that each have a live and a demo implementation.

## Request lifecycle

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as proxy.ts
  participant R as Route handler
  participant S as Service (YouTube / Gemini)
  participant DB as MongoDB

  B->>P: POST /api/ai/titles
  P->>P: session cookie present? (or demo-public route)
  P->>R: forward
  R->>R: auth() → rateLimit() → parseBody(schema)
  R->>S: generateTitleIdeas()
  S-->>R: Zod-validated output
  R-->>B: { success: true, data }
  Note over R: errors → serverError(): curated message,<br/>or generic message + request id (full error in JSON log)
```

Every handler is written in the same order so a reviewer can check it at a glance:

1. **Authenticate** with `auth()`. Demo mode lets a few writing tools run without a session.
2. **Rate-limit** with `rateLimit(request, bucket, userId)` on anything that spends money or quota.
3. **Validate** with `parseBody` / `parseQuery` and a schema from `schemas/api.ts`.
4. **Call a service.** Services never see raw request objects.
5. **Respond** with `ok(data)` or `fail(message, status)`; `serverError()` in the catch.

## Key decisions

| Decision | Why | Trade-off |
|---|---|---|
| Live/demo adapters behind one interface (`services/ai`, `services/youtube`) | The whole UI works with no keys, and tests run without network | Two implementations to keep in step |
| JWT sessions with Google token refresh in `lib/auth.ts` | No session table lookups per request; refresh a minute before expiry | The access token is part of the session object |
| Zod on both sides of the AI | Requests are bounded before they reach the prompt; model output is checked before it is shown or saved | An unreadable model answer becomes a 502 the user can retry |
| `PublicError` vs everything else | Users get actionable messages; internals stay in the logs | New user-facing errors must be thrown as `PublicError` |
| In-memory rate limiter and cache (`lib/rate-limit.ts`, `lib/cache.ts`) | Zero infrastructure for a single instance | Per-instance; see scaling below |
| Per-user YouTube read cache, 60 s, keys hashed | Page-to-page navigation stops spending quota | Data can be up to a minute old |
| Mongoose `sanitizeFilter` and owner-scoped queries | Operator injection and IDOR are blocked by default | Intentional operators must use `mongoose.trusted()` |
| Self-hosted fonts, strict CSP | No third-party requests at build or run time | Adding an external origin needs a CSP change |

## Data model

| Collection | Written by | Notes |
|---|---|---|
| `users`, `accounts`, `sessions` | Auth.js MongoDB adapter | Created on first Google sign-in |
| `audienceanalyses` | `POST /api/channel/sync` | One document per sync; the latest is shown |
| `contentideas` | `/api/ideas` | Indexed by `userId`; `scheduledDate` drives the calendar |

## Scaling path

The app runs as one stateless container plus MongoDB. To run several instances:

1. **Rate limits and cache:** implement `RateLimitStore` and the cache with Redis (Upstash works on serverless). The interfaces already isolate the storage.
2. **Channel sync:** today it runs inside the request (5 videos × 50 comments, one Gemini call, usually under a minute) with an in-process lock per user. For larger channels, enqueue a job (BullMQ, Inngest or a Cloud Tasks queue), return `202 Accepted` with a job id, and let the page poll.
3. **Observability:** logs are already JSON lines with `requestId`; ship them to your log platform and alert on `level=error`. `/api/health` is ready for load balancer checks.
