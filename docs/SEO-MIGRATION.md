# SEO: Migrating from HashRouter to BrowserRouter

## Why HashRouter was chosen

- **Static hosting**: The app can be deployed to any static host (Vercel, Netlify, S3, GitHub Pages) without server-side configuration. The server only needs to serve `index.html` for all paths.
- **No server config needed**: With `#/path`, the fragment is not sent to the server, so every request is `GET /` and the same file is returned. No `try_files` or rewrite rules are required.
- **Simplicity**: Works out of the box with default hosting setups.

## What needs to change to migrate to BrowserRouter

1. **Server / Nginx config**
   - For any path that does not match a static file, serve `index.html` so the client can handle routing.
   - **Nginx** example:
     ```nginx
     location / {
       try_files $uri $uri/ /index.html;
     }
     ```
   - **Vercel/Netlify**: Add a rewrite rule so all routes serve `index.html` (often via `vercel.json` or `_redirects`).

2. **Internal links**
   - Replace all `#/path` or `href="#/path"` with `/path`. With BrowserRouter, links are plain `/path` (no hash).
   - Update any `window.location.hash` or `pathname` usage to use `pathname` only.
   - Ensure `<Link to="/path">` and `navigate('/path')` stay as-is (they already use paths without `#`; the hash is added by HashRouter).

3. **Playwright / E2E tests**
   - Tests currently expect URLs like `http://localhost:3000/#/opportunities`. After migration, URLs become `http://localhost:3000/opportunities`.
   - Update all `toHaveURL(/\/(#\/)?.../)` or similar patterns to match paths without the hash.
   - Update `page.goto('/#/login')` to `page.goto('/login')` and adjust baseURL if needed.

4. **Environment / base URL**
   - If the app is served from a subpath (e.g. `https://example.com/app/`), set `<BrowserRouter basename="/app">` and ensure asset base in Vite matches.

## Estimated effort

- **~2 hours** for a typical Volunex setup: server/nginx config (15 min), search-and-replace for any hardcoded `#` links (30 min), Playwright test updates (45 min), smoke test and deployment check (30 min).

## After migration

- Cleaner URLs (no `#`) and better SEO and shareability.
- Same React Router APIs; only the router component and server/config change.
