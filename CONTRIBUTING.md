# Contributing

Thanks for helping. Small, focused pull requests are easiest to review.

## Setup

```bash
git clone https://github.com/Gauravkkaushal/CreatorFlow.git
cd CreatorFlow
nvm use            # Node 22 (see .nvmrc); Node 20.9+ also works
npm ci
cp .env.example .env.local   # demo mode by default, no keys needed
npm run dev
```

## Before you open a PR

```bash
npm run check      # lint with zero warnings, typecheck, tests
npm run build      # with DEMO_MODE=true if you have no keys
```

CI runs the same commands on Node 20 and 22, plus a Docker build and CodeQL.

## Conventions

- **API routes** follow the order in [ARCHITECTURE.md](ARCHITECTURE.md): auth → rate limit → validate → service → `ok`/`fail`. Add the request schema to `schemas/api.ts`.
- **Errors** a user should read are thrown as `PublicError`. Everything else is logged and hidden behind a request id.
- **Logging** goes through `lib/logger.ts`, never `console.*`. Do not log tokens or comment text in bulk.
- **Tests** live in `tests/`, mirroring the source folders. New routes need tests for 401, 400 and the happy path; new library code needs unit tests. Coverage must not drop below the floor in `jest.config.ts`.
- **Commits** use the imperative mood ("Add competitor export"), with a body that says why.

## Reporting bugs and ideas

Use the issue templates. For security problems, see [SECURITY.md](SECURITY.md).
