# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Security
- The Google access token is no longer part of the session sent to the browser
- `mongodb` 7.10 for the critical SRV advisory (GHSA-qmhq-mh7j-xr7c); the Auth.js adapter is overridden to use it and checked in CI

### Fixed
- Live accounts never show sample channel data, and channels without uploads no longer fail
- Switching accounts in another tab no longer leaves the previous account's data on screen
- Rate-limit clean-up uses each limit's own window; reads are rate limited too
- A database outage at startup no longer crashes the server or breaks sign-in until a restart
- Teleprompter scrolls at slow speeds; streams without a date no longer show an invalid one
- Dialogs trap focus, close on Escape and return focus

## [1.0.0] - 2026-12-03

### Added
- Zod request schemas for every API route (`schemas/api.ts`)
- Per-user and per-IP rate limits on AI, sync, comment-posting and lookup routes
- Structured JSON logging with request ids and credential redaction
- `/api/health` endpoint for Docker and uptime monitors
- 60-second per-user cache for YouTube reads; concurrent requests share one fetch
- One channel sync per user at a time
- Dockerfile (standalone, non-root, health check) and Docker Compose with MongoDB
- GitHub Actions CI (Node 22 and 24, build, audit, Docker smoke test), CodeQL and Dependabot
- Architecture, contributing and security docs; issue and PR templates
- Tests for the rate limiter, cache, API helpers, schemas and hardening behaviour (104 → 137 tests)

### Changed
- Unexpected server errors no longer send `err.message` to the browser
- Gemini failures map to clear messages (quota, configuration, timeout, unreadable output) and non-retryable errors are not retried
- Fonts are self-hosted; production CSP drops `unsafe-eval` and Google Fonts origins and adds HSTS
- Lint covers tests and fails on warnings; CI enforces a coverage floor

### Removed
- 25 unused dependencies (132 installed packages); `npm audit` reports 0 vulnerabilities
- Outdated progress reports (`IMPROVEMENTS.md`, `.github/DEVELOPMENT.md`)

## [0.1.0]

- Audience intelligence, comment inbox, title lab, script studio, video doctor, competitors, repurpose, planner, calendar and live studio, with demo mode.
