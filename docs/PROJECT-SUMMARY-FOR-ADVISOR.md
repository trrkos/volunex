# Volunex — Structured Summary for External AI Advisor

**Purpose:** Honest, specific summary to support decisions on continue / pivot / abandon. No fluff.

---

## 1. What is this project?

**Name:** Volunex (product brand: добро.tech).

**Purpose:** A volunteer-opportunity platform that connects volunteers with initiatives (events, remote, long-term). Organizations (NPOs or corporate programs) publish opportunities; volunteers browse, apply, chat with organizers, and accumulate verified hours and certificates. The strategic direction is to position as an **ESG & Corporate Volunteering Platform** (B2B: companies pay for employee volunteering programs and reporting) while building supply via an **Operating System for NPOs** (organizations get tools to recruit, manage, and prove impact).

**Target audience:** (1) **Primary (paying):** HR / Sustainability leads at mid to upper-mid companies (500–10k employees) who need corporate volunteering and ESG reporting. (2) **Secondary (supply):** NPOs and volunteer-run programs that create opportunities and need inbox, roles, verification, and impact proof. (3) **End users:** Volunteers (and employees in corporate programs) who discover opportunities, apply, and collect verified hours.

**Core idea in 2–3 sentences:** Volunex is a full-stack platform where volunteers find and apply to opportunities, chat with organizers, and earn verified hours/certificates. Organizations manage applications, team, and org verification; admins and moderators handle platform settings, user status, and moderation. The product is built to support both “NPO workspace” and future “corporate subscription for ESG/volunteering” without a full rewrite.

---

## 2. Tech stack

| Layer | Technologies |
|-------|--------------|
| **Frontend** | React 19, Vite 6, TypeScript 5.8, Tailwind v4, React Router 7, Zustand, i18next (RU/EN), Framer Motion, Recharts, Lucide, Leaflet (map). |
| **Backend** | NestJS 11, Prisma 6, PostgreSQL 16, Passport JWT (access + refresh), bcrypt, class-validator, Helmet, Throttler, Socket.io, EventEmitter2, AWS SDK (S3-compatible storage for files), Nodemailer, ioredis (Redis for refresh tokens, optional). |
| **APIs** | Single RPC-style entry: `POST /api/<methodName>` with JSON body; REST for auth (`/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/logout`, etc.). WebSocket namespaces: `/chat`, `/notifications`. |
| **Database** | PostgreSQL 16, one schema; Prisma ORM. Models: User, Organization, OrgMember, OrgInvite, Opportunity, Application, Conversation, Message, Attachment, Notification, File, HourEntry, Certificate, OrgVerificationRequest, ModerationReport, AuditEvent, PlatformSettings, Review, etc. |
| **Hosting / Deploy** | Docker Compose: `postgres`, `redis`, `backend` (Node), `web` (nginx serving built frontend + reverse proxy to backend). HTTPS via Let's Encrypt. No Kubernetes or managed DB; single-server deploy. |

**Repo structure:** Frontend at repo root (no `src/`), backend in `backend/`, deploy configs in `deploy/`, docs in `docs/`.

---

## 3. Current stage

**Stage:** **Launched (soft) — backend and frontend integrated and deployable; no public user base or paying customers yet.**

- **MVP:** Yes — core flows (catalog → apply → chat, organizer management, admin/moderation) work end-to-end with real API and DB.
- **Prototype:** Past that; the app is beyond “clickable mock.”
- **Idea only:** No; substantial code and one production-like deploy (domain, HTTPS, Docker).
- **Has users:** Assumed very few or internal only; whitelist-by-email can restrict signups. No evidence of scaled traffic or revenue.

**Verdict:** Post-MVP, pre–product-market fit. Ready for limited pilots (e.g. 5–10 orgs, 50–100 volunteers) if someone runs GTM; not “idea stage” and not “abandoned prototype.”

---

## 4. What's built so far (working today)

**Auth & users**
- Email/password register and login; JWT access + refresh; logout (refresh invalidated); password reset (request + reset by token); whitelist by email; role-based access (Volunteer, Organizer, Moderator, Admin).
- User profile (me, public profile, settings); admin: list users, set role/status, visibility; audit events for sensitive actions.

**Opportunities & applications**
- CRUD opportunities (title, org, location, date, type, description, category, spots, tags); filters and cursor pagination; visibility (hidden) for admins.
- Apply to opportunity (one-click or form); application statuses (pending / approved / rejected / completed); list applications by volunteer or by organizer/opportunity; cancel application (volunteer); update status (organizer/org member). IDOR fix: listApplications scoped by JWT role (volunteer sees own; organizer sees own initiatives).

**Conversations & chat**
- Conversation per application; real-time chat via Socket.io (`/chat`); messages and attachments; system messages on status change; organizer inbox and assignment/metadata (e.g. priority, state); mark read.

**Organizations**
- Create organization; org members with roles (owner, manager, recruiter, etc.); invite by link (`/join/:token`); accept/revoke invites.

**Files**
- Presigned upload URL (S3-compatible); confirm attachment to message/application/hour_entry/org_verification; type and size checks; access only for authorized owner of the entity.

**Hours & certificates**
- Volunteer submits hour entries; status (pending/verified/rejected); list entries; generate certificate (backend); list certificates for volunteer.

**Org verification**
- Organizer submits verification request; status (not_submitted / in_review / approved / rejected); admin sets status and reviewer note; audit logged.

**Moderation**
- Reports (target: user, opportunity, message); status (open, in_review, resolved, rejected); assign moderator; list reports with filters; “my actions” and stats for moderators.

**Notifications**
- In-app notifications (list, mark read); types (application status, new message, opportunity update, moderation, system); real-time push via Socket.io (`/notifications`).

**Admin**
- Platform settings; user list and set role/status/visibility; moderation and org verification UIs; audit log; analytics (track event, list product events).

**Frontend**
- Full set of routes for landing, catalog, detail, apply, dashboards (volunteer/organizer), messages, profiles, settings, org team/inbox/verification, moderation, admin sub-routes; RU/EN i18n; protected and role-based routes; loading/error states and toasts; map page (stub UI, no real map provider wired).

**DevOps & security**
- Docker Compose (postgres, redis, backend, web); nginx with HTTPS, TLS 1.2/1.3, security headers, HSTS, CSP; block .env, .git; rate limiting (auth, logout); security audit doc and checklist; no secrets in client.

---

## 5. What's NOT built yet (gaps / planned)

**Product**
- **Map:** Map page is a stub (no real map layer or geo search). Planned: map UI with filters and opportunity pins (provider TBD).
- **AI / recommendations:** “Recommendations” page exists; logic is stub. Planned: matching by skills, availability, location; explainability; A/B (see PROJECT_STATUS_AND_PLAN Phase C).
- **ESG / corporate layer:** No “company as customer” yet: no SSO, no company dashboard, no branded reports or ESG export. Positioning doc assumes 6–12 months to add this.
- **Email:** Password reset is wired to a mailer interface; Nodemailer stub works; production SMTP depends on env config. No transactional or marketing email flows beyond reset.
- **Legal / compliance:** No public terms of service, privacy policy, or consent flows in the app.

**Technical**
- **Message broker:** Events (e.g. notification.created, chat.message.created, audit) are in-process (EventEmitter2). No Redis/RabbitMQ queue yet; recommended for resilience and future split.
- **Microservices:** Target architecture (Auth, Core, Notifications, Moderation, API Gateway) is documented; current app is one NestJS monolith. No timeline to split.
- **Observability:** No structured logging, tracing (e.g. OpenTelemetry), or metrics. Harder to debug in production.
- **npm audit (backend):** Some high/critical remain in transitive deps (e.g. fast-xml-parser, multer via Nest); fixing would require major upgrades. Root project is clean after `npm audit fix`.

**UX / polish**
- **Accessibility:** No documented a11y review (keyboard, ARIA, contrast).
- **e2e:** No automated e2e suite; only local/manual checks.
- **Performance:** No CDN, no bundle analysis in CI; possible heavy first load for SPA.

---

## 6. Monetization model

**Current:** None implemented. No payments, subscriptions, or usage-based billing in the codebase.

**Planned (from positioning/ICP docs):**
- **B2B subscription:** Primary ICP = companies (500–10k employees) paying for “ESG & Corporate Volunteering Platform.” Indicative range **$5k–30k/year** per company (region-dependent). Value: employee access to opportunities, verified hours, and reporting for ESG/investors.
- **Supply side:** NPOs/organizations are “supply”; doc suggests they may not pay much initially — growth via product-led adoption, then monetization via grants, sponsors, or premium features. No concrete pricing.
- **Other options (positioning doc):** Impact Passport (verified portable profile), skills-based matching premium, university/campus licensing — all “next act” or optional beachhead, not current focus.

**Honest assessment:** Monetization is **strategy on paper only**. To “make money,” the project needs: (1) a built “company dashboard / ESG reporting” layer, (2) sales/GTM to 5–10 pilot companies, (3) clear pricing and contracts. None of that is in the repo today.

---

## 7. Code quality assessment

**Strengths**
- **Structure:** Clear split frontend/backend, shared API contracts (`api/contracts.ts`), single RPC surface. Backend is modular (NestJS modules per domain); Prisma schema is normalized and documented.
- **Consistency:** Validation (class-validator), auth (JWT + guards), error handling (HttpExceptionFilter, no raw SQL), role checks on sensitive operations. Security fixes applied (logout, IDOR fix, throttling, nginx hardening).
- **Maintainability:** SOLID/KISS mentioned in rules; no obvious spaghetti. i18n and role-based routing are consistent.

**Weaknesses**
- **RPC vs REST:** One big RPC controller and many POST `/api/<method>` handlers are unusual for NestJS and make gateway/routing and discovery harder if the system is split later. Documented as a known tradeoff.
- **Store size:** Single large Zustand store (`store.ts`) with many responsibilities; could be split by domain for readability and testing.
- **Tests:** No e2e suite; unit tests not audited. Backend has at least one e2e spec (auth). Test coverage is not a strength.
- **Tech debt:** Some backlog items (accessibility, e2e, observability) and dependency upgrades (backend audit) are deferred.

**Verdict:** **Production-capable prototype / early product.** Code is good enough to run in production for a pilot and to iterate. Not “throwaway prototype,” not “enterprise-grade” (no tracing, no microservices, no formal test strategy). Scalability is limited by single monolith and single server; doc estimates ~1.5–2 months for a proper microservice split if needed.

---

## 8. Biggest technical risks or blockers

1. **No observability:** Hard to diagnose production issues (latency, errors, user-impact). Adding logging, tracing, and metrics should be a priority before scaling.
2. **Single point of failure:** One server, one DB, one backend process. No redundancy, no horizontal scaling. Acceptable for pilot; risk if traffic or reliability requirements grow.
3. **Backend dependency vulnerabilities:** High/critical in transitive deps (AWS SDK, Nest/multer). Fixing may require major version upgrades and regression testing.
4. **Map and AI:** Both are placeholders. If “map” or “recommendations” become differentiators, non-trivial work remains (integration, data, algorithms).
5. **Monetization not built:** No billing, no company/tenant layer, no ESG export. Strategy exists; product does not yet support the paying ICP.
6. **Team/bandwidth:** All assessment assumes “one developer” or small team. Roadmap (microservices, ESG layer, GTM) is months of work; risk is prioritization and focus (e.g. tech vs sales).

---

## 9. Estimated effort to finish

**Definitions of “finish” (pick one):**
- **A) Pilot-ready (current scope):** Fix remaining audit items, add basic observability, document runbooks. **~1–2 weeks** (single dev).
- **B) First paying segment (ESG/Corporate):** Add company dashboard, reporting/export, SSO or SAML, pricing and billing (or manual contracts). **~2–4 months** (single dev; GTM not included).
- **C) “Full” product (map, AI matching, legal, a11y, e2e):** **~2–3 months** dev only.
- **D) Microservices + scalability:** Per doc, **~1.5–2 months** for split with separate DBs and event bus.

**Rough overall:** To go from **current state to “product with clear monetization and first customers”** (B + light GTM): **~3–6 months** (one full-time equivalent). To only harden and pilot without monetization (A): **weeks.**

---

**End of summary.** Use for continue / pivot / abandon decisions; update as the project changes.
