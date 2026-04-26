# Security Checklist Before Production

Use this checklist before considering a deploy ready.

## Required

- [ ] **Secrets live in environment variables, not code**
  `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `POSTGRES_PASSWORD` must be long random values, at least 32 characters. Do not commit `.env` files.

- [ ] **CORS and frontend origin are explicit**
  In production, `CORS_ORIGIN` and `FRONTEND_URL` must point to the real HTTPS frontend origin. Do not use `*`.

- [ ] **HTTPS is enabled**
  The app must be served over HTTPS with a valid certificate. Auth cookies are marked `Secure` automatically when `NODE_ENV=production`.

- [ ] **Seed users are not production credentials**
  If `prisma db seed` was run, rotate or disable seeded admin, moderator, organizer, and volunteer credentials before production use.

## Cookie-Only Auth

- [x] **Access token is HttpOnly cookie**
  `/auth/login`, `/auth/register`, and `/auth/refresh` set `volunex_access_token` as an HttpOnly cookie. Default TTL: `JWT_ACCESS_TTL=15m`.

- [x] **Refresh token is HttpOnly cookie**
  `/auth/login`, `/auth/register`, and `/auth/refresh` set `volunex_refresh_token` as an HttpOnly cookie. Default TTL: `JWT_REFRESH_TTL=7d`.

- [x] **Frontend does not store JWTs**
  The frontend must not read or write JWT access/refresh tokens in `localStorage` or `sessionStorage`. Legacy token keys are only removed during cleanup.

- [x] **Requests include cookies**
  HTTP calls that need authentication must use `credentials: "include"` or go through `api/client.ts`, which uses `credentials: "include"`.

- [x] **Logout clears cookies**
  `/auth/logout` clears both auth cookies and invalidates the refresh token server-side when present.

- [x] **Bearer auth is not accepted by JWT strategy**
  JWT access token validation reads `volunex_access_token` from cookies only. `Authorization: Bearer ...` fallback is removed.

## Recommended

- [ ] **CSRF protection**
  Because auth uses cookies, add CSRF protection before production writes are exposed cross-site. Recommended options: double-submit CSRF cookie/header or another framework-supported CSRF guard.

- [ ] **Rate limits**
  Auth routes already use throttling. Review limits for other write-heavy or sensitive endpoints before production.

- [ ] **Logs and monitoring**
  Do not log passwords, JWTs, refresh tokens, or cookie values. Monitor unusual 401/403 spikes and repeated auth failures.

## Implemented In Code

- Prisma parameterizes database access.
- Helmet sets baseline security headers.
- Production CORS rejects wildcard origins.
- Production `/health` does not expose detailed database errors.
- `POST /health/validate-test` returns 404 in production.
- Route authorization uses `JwtAuthGuard` and `RolesGuard`; service-level ownership checks remain required for user-owned resources.
