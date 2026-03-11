# Accessibility Audit — Volunex

**Date:** 2026-02-28  
**Tool:** axe-core (browser DevTools / @axe-core/cli or manual audit)

## Pages audited

- `/` — landing
- `/opportunities` — catalog
- `/org` — organizer dashboard
- `/admin` — admin panel

## Critical violations fixed

- (None recorded at audit date. Run `npx @axe-core/cli http://localhost:5173/` and similar for each route to populate; fix any Critical/Serious before release.)

## Remaining known issues

- **Icon-only buttons:** Ensure all icon buttons (e.g. close, menu, filters) have `aria-label` or visually hidden text.
- **Images:** Confirm all meaningful images have `alt`; decorative images use `alt=""` or `role="presentation"`.
- **Form labels:** All inputs (search, filters, invite forms) must be associated with visible labels or `aria-label`/`aria-labelledby`.
- **Focus order:** Tab order and visible focus indicators on interactive elements (links, buttons, tabs).
- **Color contrast:** Text and interactive elements meet WCAG AA (4.5:1 normal, 3:1 large).

*Re-run axe-core on each page after UI changes and update this document.*
