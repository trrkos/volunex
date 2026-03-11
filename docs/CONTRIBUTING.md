# Contributing to Volunex

## Development setup

1. Clone the repo and install dependencies (root and backend):
   ```bash
   npm ci
   cd backend && npm ci && cd ..
   ```
2. Copy `.env.example` in backend to `.env` and set `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`.
3. Run migrations and seed: `cd backend && npx prisma migrate deploy && npx prisma db seed && cd ..`
4. Start backend: `cd backend && npm run dev`
5. In another terminal, start frontend: `npm run dev` (optional: create `.env.local` with `VITE_API_MODE=http` and `VITE_API_BASE_URL=http://localhost:3001` for real API).

## Before submitting a PR

- Run **lint** and **tests** locally:
  - Root: `npm run lint`, `npm run test:run`, `npm run check:mock`
  - Backend: `cd backend && npm run lint && npm run test`
- Ensure the CI pipeline passes (see below).

## CI pipeline

The GitHub Actions workflow (`.github/workflows/ci.yml`) runs on push and pull requests to `main` and `develop`:

1. **frontend**: `npm ci` → `npm run lint` → `npm run test:run` → `npm run check:mock`
2. **backend**: `npm ci` (in backend/) → `npm run lint` → `npm run test`
3. **e2e**: after frontend and backend succeed, starts Postgres and Redis, runs migrations and seed, builds backend and frontend, starts both servers, runs Playwright E2E tests.

**Branch protection (recommended):** In the repository settings → Branches → Add rule for `main` (and optionally `develop`):

- Require a pull request before merging.
- Require status checks to pass before merging: select **frontend**, **backend** (and **e2e** if you want E2E to block merge).
- This ensures no merge until CI is green.

## Code style

- Follow SOLID and KISS; keep code clean and maintainable.
- Prefer the patterns already used in the project (see `docs/ARCHITECTURE.md` and `docs/CURRENT-STATE.md`).
