# Lint warnings (documented / suppressed)

Warnings that require logic or API changes are suppressed with `eslint-disable` and documented here.

## Frontend

- **react-hooks/rules-of-hooks** (conditional hooks): Apply.tsx, HoursCertificates.tsx, Moderation.tsx, Settings.tsx — hooks called after early return or conditionally. Fix would require restructuring components (e.g. split into subcomponents or move guards after all hooks).
- **react-hooks/exhaustive-deps**: Auth, CreateEvent, Messages, Moderation, Opportunities, OrganizerFlowPage, Recommendations, AdminPages — missing deps in useEffect/useMemo. Adding them can cause infinite loops or unwanted re-runs; left as-is until refactor.
- **@typescript-eslint/no-explicit-any**: api/mock.ts, Auth.tsx, HoursCertificates, ManageApplicants, Moderation, MyProjects, OrgInbox, AdminPages — dynamic/callback types; replacing with proper types deferred.

## Backend

See `backend/LINT-WARNINGS.md` for RPC controller `any` and npm audit MODERATE.
