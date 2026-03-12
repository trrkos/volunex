# Lint warnings (documented, not auto-fixed)

## Rationale

Warnings that require logic or API changes are documented here instead of being fixed automatically.

---

## `src/modules/rpc-api.controller.ts` — `@typescript-eslint/no-explicit-any`

**Count:** 27 occurrences.

**Reason not fixed:** The RPC controller receives arbitrary JSON bodies from the frontend (`api/client.ts` HTTP mode). Each `POST /api/<methodName>` body shape is method-specific. Replacing `any` with proper types would require:

1. Defining a request/response DTO type for every RPC method (listOpportunities, getOpportunity, createOpportunity, applyToOpportunity, etc.).
2. Aligning those types with the frontend `ApiClient` and backend service signatures.

**Recommendation:** Introduce shared RPC types (e.g. in a `dto/rpc-*.dto.ts` or shared contract) and type each handler when touching this file; until then, the explicit `any` is intentional for dynamic RPC payloads.

---

## npm audit — MODERATE (documented)

**Remaining after `npm audit fix`:** 2 moderate (file-type via @nestjs/common).

- **file-type** (GHSA-5v7r-6r5c-r473): infinite loop in ASF parser on malformed input. Fixed in newer file-type; NestJS 10.x/11.x depends on a vulnerable range. **LOW impact** for typical REST API (no ASF parsing in our code). Upgrade NestJS when a release bumps the dependency.

**CRITICAL/HIGH:** None. `npm audit --audit-level=high` passes.
