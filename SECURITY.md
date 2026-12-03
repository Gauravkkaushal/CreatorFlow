# Security Policy

## Reporting a vulnerability

Please do **not** open a public issue. Use GitHub's [private vulnerability reporting](https://github.com/Gauravkkaushal/CreatorFlow/security/advisories/new) or email **Gaurav457th@gmail.com** with steps to reproduce and the impact you expect.

You can expect an acknowledgement within 3 days and a fix or a plan within 14 days for confirmed issues.

## Supported versions

Only the latest release on `main` receives security fixes.

## What is in place

- Google OAuth with the smallest YouTube scopes the features need; Auth.js JWT sessions in an httpOnly cookie
- Zod validation on every API request and on all AI output
- Rate limits on AI, sync, write and lookup routes
- Owner-scoped database queries and Mongoose `sanitizeFilter`
- Generic error responses with request ids; credential-like log fields are redacted
- Strict Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`
- CodeQL on every push, Dependabot updates, and `npm audit` in CI

## Known limitations

- The session object returned by `/api/auth/session` includes the Google access token so server routes can call YouTube. The cookie is httpOnly and the CSP limits script sources, but the token is readable by page scripts. Moving the token to a server-only JWT read is on the roadmap.
- Rate limits and the YouTube cache are per process. Run a shared store (Redis) before scaling to several instances.
