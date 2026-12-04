# Entrivo — R8-A Batch A Backend Hardening

## Combined: migration fix, E2E, R8-A Batch B

### Phase 1 checkpoint — migration-chain fix

- Fresh scratch `entrivo_e2e`: all 19 migrations deployed successfully with `pnpm exec prisma migrate deploy`.
- `pnpm exec prisma migrate status` is clean on `entrivo_e2e`.
- `pnpm exec prisma migrate dev --create-only --name phase1_verification` completed without the P3018/42P07 duplicate-index failure and generated a schema-drift migration containing non-duplicate index changes; it was deleted.
- Main `entrivo` is unchanged and read-only status checks report: database schema up to date.
- Duplicate index names existed only in `20261123202500_p10_g_feedback_foundation` and `20261126170000_dashboard_request_performance`; both statements were removed from the later migration. The edited migration's checksum changed.
- A template copy `entrivo_migration_copy` was used to test checksum reconciliation. No checksum update was needed for `entrivo` because its read-only status remained clean; do not modify the main database unless explicitly approved after a fresh backup.
- Setup/reset commands for both cmd.exe and PowerShell are documented in `docs/DATABASE_MIGRATIONS.md`.

Status: Batch A implemented and awaiting Batch B UI review.

- Added additive `Branch.isMain` column and backfilled the existing main branch per organization.
- Added transaction-based main-branch switching and a partial unique index.
- Added active department-code uniqueness validation and database index.
- Added case-insensitive department-name application validation without a migration name index while existing duplicates remain.
- Added organization profile shared Zod validation, domain handling, tenant-safe writes, rate limiting, and audit diffs.
- Added rate limiting and audited mutation paths for organization sub-resources and meeting rooms.
- Added meeting-room active-invitation delete protection.
- Documented the policy precedence and enforcement state in `docs/SECURITY.md`.

---

# Entrivo � R2.5 Legacy dark-style sweep

R2.5 migrated legacy dark-era text, surface, divider, and control classes to the
light theme's semantic tokens across app route modules and shared clients. The
initial inventory was taken against a pre-existing dirty R2 workspace; the
per-file inventory was emitted during the task. The enforceable after count is
zero banned Step 0 utility patterns outside the purposeful dark-surface
allow-list (394 source files checked by `pnpm check:theme`).

The exact before/after inventory below compares committed `HEAD` to the current
working tree. The working tree already contained R2 edits when R2.5 began, so
HEAD totals are a repository baseline, not a claim about the dirty working-tree
count at task start. After-sweep counts are only intentional allow-list matches;
there are zero outside it.

| Module | HEAD baseline | Current allow-list matches |
| --- | ---: | ---: |
| Accept terms | 14 | 0 |
| Auth | 183 | 0 |
| Dashboard | 1,491 | 23 |
| Desk display | 6 | 0 |
| Developers | 66 | 0 |
| Error pages | 18 | 0 |
| Feedback | 21 | 0 |
| Forbidden | 4 | 0 |
| Kiosk | 119 | 116 |
| Legal | 114 | 0 |
| Not found | 10 | 0 |
| Offline | 11 | 0 |
| Pass | 28 | 26 |
| Pre-registration | 60 | 0 |
| Self check-in | 16 | 0 |
| Shared components | 1,390 | 110 |
| Verify email | 25 | 0 |
| **Total** | **3,576** | **275** |

Remaining matches are scoped to kiosk (116), printed pass (26), email preview
(23), and email template preview (110).

## Route coverage

The conversion covered dashboard modules for approvals, visitors, invitations
(list, new, group, bulk, series, details), pre-registrations, check-in,
self-check-in, badge, security, muster, deliveries, parking, meeting rooms,
contractors, feedback, analytics, reports, notifications, audit logs,
integrations, settings/organization, employees, documents, and desk check-ins.
Legal pages, error/empty states, developer/help, offline, verification, and
public self-check-in surfaces were also tokenized. Auth brand panels, kiosk
surfaces, printed pass, email previews/templates, tenant badge branding, and
Google's white brand tile remain documented purpose-specific exceptions.

## Guardrails and verification

Added `pnpm check:theme`, ESLint restrictions for legacy color utilities, and
the raw-palette mapping table to `docs/DESIGN_SYSTEM.md`. Added
`tests/e2e/theme-audit.spec.ts` to run axe color-contrast, detect exact text and
surface color matches, check browser runtime errors, and capture required
screenshots.

| Check | Result |
| --- | --- |
| `pnpm check:theme` | PASS, 394 source files; zero non-allow-listed Step 0 class violations |
| `pnpm check:contrast` | PASS, all 29 configured pairs |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm lint -- --quiet` | BLOCKED, ESLint 8.57.1 crashes in existing `react/no-unescaped-entities` processing at `WalkinForm.tsx:774` |
| `pnpm test -- --maxWorkers=4` | PASS, 50 files and 236 tests |
| `pnpm i18n:check` | FAIL, 90 missing/unused keys in pre-existing visitor-flow source changes |
| `pnpm build` | BLOCKED, Prisma query-engine DLL rename returns Windows `EPERM` |
| Playwright public route audit | FAIL, axe found contrast errors on `/login`; isolated-server retry timed out during startup |
| Guarded dashboard axe/screenshots | NOT RUN, `E2E=1` and a guarded `E2E_DATABASE_URL` are unavailable |

Public route audit command attempted:

```powershell
pnpm exec playwright test --config=playwright.theme.config.ts tests/e2e/theme-audit.spec.ts -g 'public routes'
```

The run against the existing server stopped at `/login` on axe contrast errors;
the isolated development server on port 3001 did not become ready within 60s.

Browser command for the guarded audit:

```powershell
$env:E2E = '1'
$env:E2E_DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_e2e'
pnpm exec playwright test tests/e2e/theme-audit.spec.ts
```

Visual appearance remains unverified. The public-route run captured a failure
screenshot at `test-results/theme-audit-public-routes--d927b-ast-and-text-surface-checks-chromium/test-failed-1.png`; it is not a passing R2.5 route screenshot. No required authenticated 1440px/390px screenshots were captured.

---
# Entrivo — Phase 0 Implementation Progress

Tracking checklist for Phase 0 review findings closure.

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P0-01** | Kiosk mode: one-time pairing, 8-digit code, httpOnly cookie auth, rolling renewal, no storage in JS-readable places, shared service logic, staff session isolation | [x] | 2026-11-01 | `42dfe53` |
| **P0-02** | Push subscribe: HTTPS validation, host allow-list, key lengths, 10 subs cap per user | [x] | 2026-10-31 | `0f44009` |
| **P0-03** | Search RBAC: per-entity permissions, EMPLOYEE restriction, zero visitor PII or qrToken leak | [x] | 2026-10-31 | `0f44009` |
| **P0-04** | Webhook/Integration SSRF: strict per-integration host allow-list (Slack, Teams), https only, redirect manual, 5s timeout, masked URLs | [x] | 2026-10-31 | `0f44009` |
| **P0-05** | Timing equalization: non-blocking email dispatch + randomized floor delay in magic-link and forgot-password | [x] | 2026-10-31 | `400efb4` |
| **P0-06** | Rate limiter: in-memory + Redis mirroring, clear on login, LRU eviction; getClientIp with TRUST_PROXY | [x] | 2026-10-31 | `400efb4` |
| **P0-07** | Dummy bcrypt hash: dynamic generation at module init via bcrypt.hashSync | [x] | 2026-10-31 | `400efb4` |
| **P0-08** | Check-in integrity: Serializable transaction, timezone-aware date boundaries, blacklist check | [x] | 2026-10-31 | `400efb4` |
| **P0-09** | Atomic one-time token consumption: updateMany count === 1 for magic link, reset password, invalidate magic links on reset | [x] | 2026-10-31 | `400efb4` |
| **P0-10** | Consent & legal versioning: LEGAL_VERSION export, /accept-terms gating; remove invented dpo@entrivo.com and GDPR claims, use CONTACT_EMAIL/GRIEVANCE_EMAIL and DPDP Act 2023 | [x] | 2026-11-01 | `1dc6733` |
| **P0-11** | mustChangePassword enforcement in API layer: requireUser() 403 PASSWORD_CHANGE_REQUIRED | [x] | 2026-10-31 | `400efb4` |
| **P0-12** | Email safety: escapeHtml helper, fix CSS typo (pt: -> padding-top:), NEXT_PUBLIC_APP_URL fallbacks | [x] | 2026-11-01 | `1dc6733` |
| **P0-13** | next.config.ts: serverExternalPackages, production HSTS, CSP without unsafe-eval, import "server-only" guards | [x] | 2026-11-01 | `1dc6733` |
| **P0-14** | Repo hygiene: .gitattributes, update .gitignore (.env*, .uploads/, tsbuildinfo), update .env.example | [x] | 2026-11-01 | `1dc6733` |
| **P0-15** | Approval workflow: minimum trigger in place, full configurable workflow engine handled in P2-04 | [x] | 2026-10-31 | `400efb4` |

---

# Entrivo — Phase 1 Implementation Progress

Identity, storage foundation, organization structure, holidays, working hours, typed policies, and universal Zod input resilience.

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P1-00** | Storage adapter (local, cloudinary, s3), File model, private download route /api/files/[id], upload API with magic bytes & sharp re-encode | [x] | 2026-11-01 | `c4159fb` |
| **P1-01** | Email verification: EmailVerificationToken, /verify-email, resend rate limit, register flow, requireVerifiedEmail policy | [x] | 2026-11-01 | `c4159fb` |
| **P1-02** | Two-Factor Auth (TOTP via otplib, RFC 6238): enrol, 10 backup codes, login challenge token, encrypted secret, audit | [x] | 2026-11-01 | `c4159fb` |
| **P1-03** | Password policy: min length, complexity, history (PasswordHistory last N), optional max age enforcement | [x] | 2026-11-01 | `c4159fb` |
| **P1-04** | Session policy: idle timeout + absolute lifetime server-side enforcement, client idle warning modal, revoke session | [x] | 2026-11-01 | `c4159fb` |
| **P1-05** | Organization profile: logo upload via storage adapter, brand color, timezone, locale, branding in login/badges/emails | [x] | 2026-11-01 | `c4159fb` |
| **P1-06** | Org structure CRUD: Branch, Office, Floor, Zone, Department with 409 reference blocking & audit logging | [x] | 2026-11-01 | `c4159fb` |
| **P1-07** | Holidays: CRUD per branch, date ranges, recurring yearly, CSV import, calendar view | [x] | 2026-11-01 | `c4159fb` |
| **P1-08** | Working hours: structured JSON per branch/office, timezone-aware enforcement (ALLOW, WARN, BLOCK) | [x] | 2026-11-01 | `c4159fb` |
| **P1-09** | Typed policies registry (src/lib/settings-schema.ts, zod) + getOrgPolicy(orgId) cached resolver | [x] | 2026-11-01 | `c4159fb` |

---

# Entrivo — Phase 3 Implementation Progress

Document management and NDA e-signature.

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P3-01** | Documents: multipart upload via storage adapter (ID_PROOF, NDA, AGREEMENT, OTHER), size & magic-byte validation, antivirus hook interface, download via signed URLs, expiry date + computed status (VALID, EXPIRING, EXPIRED) with alerts at 30/7/1 days (DOCUMENT_EXPIRING event), soft delete, audit logging, documents tab on visitor profile & /documents admin view with filters | [x] | 2026-11-01 | `0ba7f55` |
| **P3-02** | NDA e-signature: org NDA template (NdaTemplate model, versioned rich text), signature pad on kiosk/staff, generate PDF (pdfkit) with visitor, timestamp, device/IP, template version, content hash, store as Document, reuse still-valid NDA for repeat visitors (policy ndaReuseEnabled), requireNda policy blocks check-in without valid signed NDA | [x] | 2026-11-01 | `0ba7f55` |
| **P3-03** | Move photos and signatures out of base64-in-database into storage: migration script (scripts/migrate-base64-to-storage.ts), resize & EXIF strip (sharp), badge/kiosk/walk-in flows updated to store file IDs/signed URLs only, API responses return clean file IDs or URLs | [x] | 2026-11-01 | `0ba7f55` |

---

# Entrivo — Phase 4 Implementation Progress

Notifications and email completion.

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P4-01** | Events: add INVITATION_CANCELLED, INVITATION_RESCHEDULED, VISITOR_WAITING, VISITOR_OVERSTAYED, VISITOR_REMINDER (24h and 1h), APPROVAL_ESCALATED, DOCUMENT_EXPIRING, DAILY_REPORT, CHECKIN_CONFIRMATION, CHECKOUT_THANKS; wire each to real code paths | [x] | 2026-11-02 | `50c63a0` |
| **P4-02** | Routing + preferences: org default routing table; per-user preference matrix (event x channel) with quiet hours UI; security-critical messages bypass; delivery to host, backup approver, org admins, receptionists, guards, visitor | [x] | 2026-11-02 | `50c63a0` |
| **P4-03** | Template system: NotificationTemplate overrides per org/event/channel/locale (en, hi, gu) with allow-listed variables, workflow DRAFT -> PENDING_APPROVAL -> ACTIVE, versioning, live preview, test send, safe fallback, used by EVERY send | [x] | 2026-11-02 | `50c63a0` |
| **P4-04** | Email catalog: shared responsive branded layout, plain-text alt, unsubscribe for non-critical; visitor emails with .ics for invitations/reschedules; employee emails; admin emails | [x] | 2026-11-02 | `50c63a0` |
| **P4-05** | Delivery log: filters (event, channel, status, date), error text, retry, dead-letter view, 24h metrics per channel | [x] | 2026-11-02 | `50c63a0` |
| **P4-06** | Daily report and digests: job at org-configurable local time, content from real database aggregates | [x] | 2026-11-02 | `50c63a0` |
| **P4-07** | Slack/Teams per-event routing UI (which events go to which channel), message customization, last-delivery status | [x] | 2026-11-02 | `50c63a0` |
| **P4-08** | SMS: provider-agnostic adapter interface only; UI marks SMS as "Coming soon", no fake sending | [x] | 2026-11-02 | `50c63a0` |

---

# Entrivo — Phase 5 Implementation Progress

Dashboard, reports, search, audit.

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P5-01** | Dashboard (real data only): cards — today's visitors, checked-in now, pending approvals, upcoming (next 3h), overstaying, checked-out today; charts — daily visitors (7/30 days), by department, purpose analysis, visitor-type mix, hourly footfall, top hosts; branch and date-range filters; role-specific views (EMPLOYEE sees only their visitors); auto-refresh; skeletons; aggregate queries with supporting indexes and a short cache. Delete every hard-coded/random number. | [x] | 2026-11-02 | `00c197e` |
| **P5-02** | Reports: Daily / Weekly / Monthly presets + custom range; filters — date, department, visitor type, host, branch, status, purpose; KPI summary; paginated table; exports: CSV (streaming, CSV-injection safe), Excel (exceljs, formatted, summary sheet), PDF (pdfkit, branded); large exports run as queue jobs and notify with a signed download link; saved reports and scheduled email reports using the Report model. Permissions reports.view / reports.export. | [x] | 2026-11-02 | `00c197e` |
| **P5-03** | Global search: Ctrl+K command palette; search visitor name, phone (normalized), company, host, date; per-entity permissions (from P0-03); recent items; keyboard navigation; debounced; indexed queries. | [x] | 2026-11-02 | `00c197e` |
| **P5-04** | Audit log: uniform `audit()` helper; coverage — login success/failure, logout, visitor create/update/delete, invitation create/cancel/reschedule, approvals, check-in, check-out, document upload/view/download/delete, settings changes with before/after diff, role changes, exports, kiosk pair/revoke, API key and webhook changes; UI with filters (user, action, entity, date), pagination, detail drawer (diff), CSV export; append-only (no update/delete endpoints). | [x] | 2026-11-02 | `00c197e` |

---

# Entrivo — Phase 6 Implementation Progress

Admin settings, compliance, data lifecycle.

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P6-01** | Settings UI complete, tabs: General/Branding, Notifications, Visitor, Approval rules, Security, Integrations, Kiosks, Data & Privacy, Jobs. Every setting is typed in the zod registry, has defaults, validation, audit diff, and is ENFORCED. Produce docs/SETTINGS_ENFORCEMENT.md. | [x] | 2026-11-02 | `08226fa` |
| **P6-02** | Required fields: invitation, walk-in and kiosk forms render dynamically from the visitor/field settings and validate on the server. | [x] | 2026-11-02 | `08226fa` |
| **P6-03** | Data retention & DPDP tooling: retention job that anonymizes/purges visitor PII (photo, ID, signature, phone, email) after N days per org and data class; data-principal tools — export a visitor's data (JSON/PDF) and erase/anonymize on request, all audited; consent records view; versioned privacy notice shown at kiosk before capture. Privacy text must match real behavior. | [x] | 2026-11-02 | `08226fa` |

---

# Entrivo — Phase 7 Implementation Progress

PWA, Service Worker v2, and Offline Check-in Capabilities.

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P7-01** | Installable PWA: complete manifest (shortcuts: Check-in, New invitation, Scan QR; screenshots, maskable icons), install-prompt UI, iOS "Add to Home Screen" guidance, theme/splash. | [x] | 2026-11-02 | `45dfdcd` |
| **P7-02** | Service worker v2: precache app shell, sensible runtime caching for static assets/images, offline fallback page, "new version available" update flow; NEVER cache API or authenticated HTML containing PII. | [x] | 2026-11-02 | `45dfdcd` |
| **P7-03** | Offline check-in: IndexedDB (idb) queue for check-in, check-out and walk-in when offline; local validation against a minimal cached list of today's expected visitors (no ID numbers/phones; cleared on logout and kiosk revoke); Idempotency-Key header so replays are safe; Background Sync plus manual "Sync now"; server wins on conflict; clear banner with pending count; kiosk offline mode. | [x] | 2026-11-02 | `45dfdcd` |
| **P7-04** | Mobile/responsive audit of EVERY page at 360px; camera/QR permission UX; Lighthouse PWA/accessibility evidence in the report. | [x] | 2026-11-02 | `45dfdcd` |

---

# Entrivo — Phase 8 Implementation Progress

Integrations and Public API.

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P8-01** | Outbound webhook engine: versioned event catalog (visitor.invited, invitation.cancelled, invitation.rescheduled, visitor.checked_in, visitor.checked_out, approval.requested, approval.decided, security.alert, document.expiring); HMAC-SHA256 signature + timestamp headers with rotatable secret; BullMQ retries (exponential, max 8); delivery log UI with redelivery; auto-disable after repeated failures; SSRF guard (https only, resolve DNS and block private/loopback/link-local ranges at connect time, no redirects, 5s timeout); test ping. | [x] | 2026-11-02 | `8c4eee9` |
| **P8-02** | API keys: ApiKey model (hashed, visible prefix, scopes, expiry, lastUsed, per-key rate limit), management UI (secret shown once), Bearer auth for /api/v1/*, scopes mapped to RBAC permissions, strictly org-scoped. | [x] | 2026-11-02 | `8c4eee9` |
| **P8-03** | Public REST API v1: visitors, invitations (create/cancel/reschedule), check-ins (read), employees (read), webhook subscribe/unsubscribe (REST-hook style for Zapier/Make); pagination, idempotency keys, rate-limit headers, consistent errors; OpenAPI 3 document at /api/v1/openapi.json and a read-only /developers docs page including Zapier/Make recipes. | [x] | 2026-11-02 | `8c4eee9` |
| **P8-04** | Calendar integrations: Google Calendar and Microsoft Outlook OAuth per host (minimum scopes), encrypted token storage with refresh, create/update/delete a calendar event when an invitation is created/rescheduled/cancelled (visitor as attendee only if policy allows), failures retried via queue, connect/disconnect UI. Independently of OAuth, ALWAYS attach an .ics file to emails. | [x] | 2026-11-02 | `8c4eee9` |
| **P8-05** | Slack/Teams: connect to the P4-07 routing and P8-01 event catalog; "Open in Entrivo" deep links; delivery status in UI. | [x] | 2026-11-02 | `8c4eee9` |

---

# Entrivo — Phase 9 Implementation Progress

Quality, Performance, Docs.

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P9-01** | Tests: vitest units (rbac, tenant helpers, policies, qr, totp, template rendering, approval engine, timezone logic); integration tests on a test database for critical flows; expand scripts/verify-tenant-isolation.ts to AUTO-DISCOVER every API route and assert cross-tenant and cross-role denial (exit non-zero on any leak); Playwright E2E: login (+2FA), invitation -> approval -> QR check-in -> checkout, kiosk pairing + self check-in, offline queue replay, RBAC UI hiding. Scripts: pnpm test, test:e2e, test:tenant. | [x] | 2026-11-02 | `ed8fa8c` |
| **P9-02** | Performance: review indexes for every org-scoped list and search, remove N+1 queries, cursor pagination everywhere, caching where safe, bundle audit (no server code in client bundles), image optimization. | [x] | 2026-11-02 | `ed8fa8c` |
| **P9-03** | Observability: pino structured logs with request ids and PII masking, /api/health (db, redis, queue), friendly error pages, optional Sentry via env. | [x] | 2026-11-02 | `ed8fa8c` |
| **P9-04** | Seed and docs: idempotent realistic demo seed (never default passwords); README (Windows setup, architecture diagram in mermaid); docs/ENV.md (every variable), docs/DEPLOYMENT.md (Vercel and Docker, worker and cron setup), docs/SECURITY.md (threat model + checklist), Dockerfile + docker-compose (postgres, redis, app, worker); complete .env.example. | [x] | 2026-11-02 | `ed8fa8c` |
| **P9-05** | Final regression: tsc, build, lint, all tests, pnpm audit; remove dead code; PROGRESS.md 100%; final report with evidence and the human-needed list. | [x] | 2026-11-02 | `ed8fa8c` |

---

# Entrivo — Phase 10 Implementation Progress

Visitor Pre-Registration Portal.

Status `PARTIAL` denotes implemented groundwork that does not cover the full phase scope. P10-B currently has muster APIs/services and unit tests but no dashboard UI or dedicated acceptance script. P10-C has locale metadata/template groundwork, not full application locale routing or page localization.

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P10-A** | Invitation-linked public pre-registration with hashed expiring tokens, resumable mobile wizard, encrypted/minimized ID storage, validated photo and signature uploads, NDA reuse/signing, vehicle details, versioned consent, host review and link lifecycle, localized email/reminders, tenant-scoped RBAC, check-in BLOCK/WARN/OFF policy, and acceptance/security verification. | [x] | 2026-11-23 | — |
| **P10-B** | Emergency muster backend: tenant-scoped events and muster points, active-check-in roster snapshots, idempotent roll-call actions, notification delivery tracking, RBAC, rate limits, audit events, migration, and core/notification unit tests. No dashboard UI or dedicated acceptance script is present. | PARTIAL | 2026-11-24 | — |
| **P10-C** | Locale groundwork in organization/template/pre-registration/visitor records and multilingual notification templates. Full application locale routing and localized page coverage are not implemented. | PARTIAL | — | — |
| **P10-D** | Recurring invitation series and RRULE calendar export, group invitations with per-visitor passes and reception check-in, tenant-scoped CSV preview/import and error reports, visitor deduplication, vendor registry, migration backfill, RBAC/policy/docs, and focused recurrence/CSV/calendar tests. | [x] | 2026-11-23 | — |
| **P10-E** | Parking lots and typed slots, serializable reservation locking, vehicle plate validation/blacklist, check-in/checkout and gate state transitions, permits, availability/utilization reports, plate PII export/erase/retention, RBAC, tenant audit, migration, docs, and acceptance tests. | [x] | 2026-11-24 | — |
| **P10-E UI** | Premium `/parking` operations workspace with overview KPIs, reservations and gate entry/exit, lot and slot management, contractor permits, responsive assignment table, loading/error/empty states, translations, and shadcn primitives. | [x] | 2026-12-03 | — |
| **P10-F1** | Organization-scoped courier/delivery reception, hashed one-time pickup codes, collection/return/unclaimed lifecycle, 24h/72h reminders, lightweight delivery-person policy entry, notifications, CSV export, RBAC, audit, migration, docs, and acceptance tests. | [x] | 2026-11-23 | — |
| **P10-F2** | Contractor company/worker profiles, reusable contractor documents, compliance requirements and status computation, expiry notifications, work-permit and induction enforcement, suspend/block controls, override audit, RBAC, migration, docs, and acceptance tests. | [x] | 2026-11-23 | — |
| **P10-G1** | Visitor feedback and analytics foundation: feedback models/enums, visitor locale, host notification/meeting timestamps, manager relation, retention-ready response fields, supporting indexes, migration, typed settings, and RBAC permissions. | [x] | 2026-11-23 | — |
| **P10-G2** | Checkout feedback scheduling: delayed BullMQ feedback queue, checkout-thanks event integration, SHA-256 feedback tokens, locale-aware payload routing, one-tap NPS email links, kiosk/staff signed visit and generic QR helpers, and worker support. | [x] | 2026-11-23 | — |
| **P10-G3** | Public feedback submission: email/visit/generic QR pages, Zod and honeypot controls, comment sanitization and profanity flagging, IP/token limits, atomic one-use email consumption, visit-response uniqueness, privacy-hashed IP metadata, and detractor notification routing. | [x] | 2026-11-23 | — |
| **P10-G4** | Feedback inbox: tenant-scoped cursor pagination, date/score/host/branch/review filters, EMPLOYEE own-host restriction, reviewed state, sanitized internal notes, and feedback view/manage audit events. | [x] | 2026-11-23 | — |
| **P10-G5** | Analytics dashboard and reporting: P5-01 reuse, peak-hours heatmap, busy days, host load, wait/p90, no-show, duration/overstay, approval turnaround, NPS trend/split/themes, previous-period comparison, tenant/RBAC/employee scope, CSV/Excel export, short cache, and scheduled Report job support. | [x] | 2026-11-24 | — |
| **P10-G6** | Tests and acceptance: NPS, wait-time, no-show, token single-use concepts, checkout→feedback→detractor→analytics flow coverage, deterministic seeded heatmap totals, P10-G acceptance script, package script, and tenant auto-discovery extensions. | [x] | 2026-11-24 | — |
| **P10-G7** | Documentation and closeout: README feature/run guidance, environment settings, security threat model, RBAC matrix/routes, schema changes, analytics formulas, acceptance progress, and P10-G operational verification. | [x] | 2026-11-24 | — |
| **P10-H1** | Self-check-in point/session schema, versioned rotating QR, OTP/session security, tenant policy settings, audit events, rate limits, and RBAC. | [x] | 2026-11-24 | — |
| **P10-H2** | Mobile visitor flow with personal pass camera scan, Email OTP walk-in flow, live status polling, host/reception approval queue, notifications, expiry/escalation worker, and shared check-in service enforcement. | [x] | 2026-11-24 | — |
| **P10-H3** | Focused unit and mobile E2E tests, tenant/acceptance verification, migration checks, and README/ENV/settings/security/RBAC/schema/progress documentation. | [x] | 2026-11-24 | — |

---

# Entrivo — P11-U6 Implementation Progress

The P11-U6.1 implementation and unit/type/lint checks are complete. Browser execution remains pending: the local app cannot start with the current invalid `APP_ENCRYPTION_KEY`, and viewport tests require an authenticated context plus `E2E_VISITOR_ID`.

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P11-U6.1** | Shared page header and visitor profile with responsive tabs, visit/invitation/document/vehicle/feedback/note/audit sections, VIP and blacklist management, duplicate merge, data export/erasure, tenant-scoped actions, migration, unit tests, and viewport-configurable Playwright coverage. | PARTIAL | 2026-11-24 | — |
| **P11-U6.2** | Invitation detail with lifecycle stepper, pass QR/link, pre-registration review, approval history, parking/group details, reminder history, activity timeline, edit/cancel/reschedule, pass resend, list-row links, tenant/RBAC/rate/audit controls, migration, unit tests, and responsive Playwright coverage. | PARTIAL | 2026-11-24 | — |

P11-U6.2 has static and unit-test coverage. Browser execution requires an authenticated Playwright context and `E2E_INVITATION_ID`; the local app configuration blocker recorded for P11-U6.1 is still unresolved.

---

# Entrivo — P11-U7a Walk-In Approval Closeout

The walk-in approval policy is enforced in the shared walk-in service. `REQUIRE_HOST` is the secure default; `AUTO_APPROVE` delegates entry to the standard check-in gates; `DESK_OVERRIDE` keeps host approval pending while allowing authorized reception/security staff to approve with a required reason. The override is audited and cannot bypass blacklist or compliance blocks. Pending walk-ins escalate to reception in-app and through Web Push after the organization-configured delay (10 minutes by default).

The authenticated Playwright setup requires `E2E=1` and `E2E_DATABASE_URL` pointing to PostgreSQL with a database name containing `test` or `e2e`. After the guard, it applies migrations, resets the deterministic organization, and seeds admin/receptionist/guard/employee accounts with random per-run passwords only in process environment variables. The 7a specs cover 390×844 mobile and 1440×900 desktop with axe critical-issue and browser-console checks.

Windows PowerShell command (first set `E2E_DATABASE_URL` to a dedicated, disposable PostgreSQL test database):
```powershell
$env:E2E_DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_test'
$env:E2E = '1'
pnpm test:e2e:7a
```

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P11-U7a** | Responsive visitor, walk-in, reception and security workflows; organization-scoped approval policy, audited desk override, escalation, guarded authenticated E2E setup, unit coverage, and documentation. | PARTIAL: TYPE/UNIT/BUILD PASS; TENANT/E2E NOT ACCEPTED | 2026-11-24 | — |

Validation: `tsc --noEmit` passed; Vitest passed (36 files, 155 tests); `pnpm build` exited successfully from an env-isolated copy and emitted existing Edge Runtime/lint warnings. `pnpm lint` exited with 0 errors and 391 warnings. `pnpm test:tenant` detected the new override route as secure but failed on the existing `/api/locale` route. Playwright stopped at the database safety guard because no process-level `DATABASE_URL` was available. No Playwright pass is claimed; run the command above against the dedicated test database before accepting browser coverage.

---

# Entrivo — P11-U7b Preconditions (Remediation Only)

U7b implementation has not started. The `/api/locale` public-route exception is explicitly justified in tenant verification; the endpoint validates supported locales, rate-limits by IP, updates only the authenticated user's own locale, audits authenticated changes, and sets a restrictive cookie without returning the submitted value. E2E now requires `E2E=1` and a dedicated `E2E_DATABASE_URL` with `test` or `e2e` in its database name; missing or unsafe configuration is a hard error.

The authenticated 7a specs are intentionally not run by this prerequisite task. To run them after provisioning the dedicated E2E database, use Windows PowerShell:
```powershell
$env:E2E_DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_e2e'
$env:E2E = '1'
pnpm test:e2e:7a
```

| Task ID | Description | Status | Date | Commit |
|---------|-------------|--------|------|--------|
| **P11-U7b-PRE** | Repair public locale route audit classification and safety tests; require a dedicated E2E database with deterministic per-run setup; validate prerequisites before any U7b work. | CODED; DATABASE VERIFICATION PENDING | 2026-11-24 | — |
| **P11-U8** | Triage the existing ESLint warning baseline (391 warnings observed on 2026-11-24); U7b prerequisite lint gate is zero errors, and warning cleanup is deferred to U8. | BACKLOG | — | — |

Validation: `pnpm test:tenant` passed with all 173 routes verified, including `/api/locale` as an explicitly justified public endpoint. `pnpm exec tsc --noEmit` passed. `pnpm exec eslint . --quiet` passed with zero errors. `pnpm test --maxWorkers=4` passed (37 files, 160 tests); an initial unbounded run hit the existing 5-second timeout in `calendar-oauth.test.ts`, and the bounded rerun passed. `pnpm i18n:check` still reports three unused message keys: `checkin.blacklistAlert`, `checkin.unauthorizedFlag`, and `checkin.companyHost`. The authenticated database setup and Playwright specs remain pending until `E2E_DATABASE_URL` is supplied; no browser pass is claimed. U7b has not started.

---

# Entrivo — P11 R2 Shell and Home dashboard

Implemented on `dashboard-redesign`. R2 updates the shared dashboard shell and `/`
presentation only; it does not change APIs, RBAC, tenant isolation, data models,
business logic, or the `/api/locale` endpoint. The shell preserves the sidebar
collapse keys and RBAC filtering, logout offline-storage cleanup, Muster emergency
polling/banner and offline count notices, and the existing per-route badge requests.
The Header language picker uses the existing locale endpoint contract.

Single-theme follow-up: removed the shell's stale, unhandled theme-change menu action,
the styleguide theme switcher, and unused theme-toggle translations. Removed the
remaining Tailwind dark variant; the shell E2E check asserts there is no theme menu
and runs accessibility checks against the one configured application appearance.

Follow-up validation on 2026-12-02:

| Command | Result |
|---|---|
| `pnpm lint` | PASS, existing repository warnings remain. |
| `pnpm exec tsc --noEmit` | PASS. |
| `pnpm test --maxWorkers=4` | PASS, 47 files and 222 tests. |
| `pnpm i18n:check` | PASS, 3 locales and 1,031 message keys. |
| `pnpm build` | PASS, production build generated 144 static pages. |
| `pnpm check:contrast` | BLOCKED by the existing checker expecting a missing `:root[data-theme="light"]` block. |
| `pnpm exec playwright test tests/e2e/shell-dashboard.spec.ts` | NOT RUN; guarded E2E configuration requires `E2E=1` and a dedicated test database. |
| Visual screenshots | NOT CAPTURED; authenticated viewport coverage requires the guarded E2E setup. |

Dashboard views are extracted into presentational role views and shared dashboard
sections. Existing endpoint URLs, query parameters, role scoping, aggregation, and
30-second refresh remain unchanged. The one-second freshness display is isolated from
the dashboard tree. English/Gujarati/Hindi messages are present and
`pnpm i18n:check` passed.

The existing shell badge requests remain a follow-up: `/api/approvals` and
`/api/self-checkin/sessions` are requested on route changes for all roles to compute
counts. This performance/permission-noise concern was observed and intentionally not
changed in the visual scope.

`tests/e2e/shell-dashboard.spec.ts` is written but must not be considered verified
until run with the dedicated E2E database. In Windows PowerShell, provision the
guarded test database and seeded role credentials, then run:

```powershell
$env:E2E_DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_e2e'
$env:E2E = '1'
pnpm test:e2e -- tests/e2e/shell-dashboard.spec.ts
```

Validation:

| Command | Result |
|---|---|
| `pnpm lint` | PASS, 0 errors and 372 repository warnings. |
| `pnpm exec tsc --noEmit` | PASS. |
| `pnpm test` | Initial unbounded run hit the existing 5-second timeout in `calendar-oauth.test.ts`; that file was not changed. `pnpm test --maxWorkers=4` then passed (46 files, 215 tests). |
| `pnpm i18n:check` | PASS, 3 locales and 963 message keys. |
| `pnpm build` | PASS; production build compiled and generated all 144 static pages. |
| `pnpm check:contrast` | PASS; all 30 text, semantic, boundary, and focus pairs passed in dark and light themes. |
| `pnpm test:e2e -- tests/e2e/shell-dashboard.spec.ts` | WRITTEN, NOT RUN; requires `E2E=1`, a dedicated database URL containing `test` or `e2e`, and the seeded role setup above. |

No commit was created.

---

# P2 Desk Pages — Fixed-Theme Redesign

P2 updates the day-to-day visitor, reception, check-in, security, and muster
surfaces. Routes, RBAC, API contracts, tenant boundaries, Prisma schema, and
notification/email workflows were preserved. New copy is localized in English,
Gujarati, and Hindi.

## Route inventory

| Route | Role(s) from navigation/page guards | Main components | Problems addressed |
|---|---|---|---|
| `/visitors` | SUPER_ADMIN, ORG_ADMIN, RECEPTIONIST, SECURITY_GUARD | `VisitorsClientList`, visitor server page | Dense list hierarchy, missing host/date filters and clear loading, empty, retry states. |
| `/visitors/new` | SUPER_ADMIN, ORG_ADMIN, RECEPTIONIST; SECURITY_GUARD sees the nav item but is denied by the page guard (see risk) | `WalkinForm`, `CameraCapture`, `SignatureCanvas`, `BadgeCard` | Unstructured multi-step intake and weak inline validation, submission, and next-step feedback. |
| `/visitors/[id]` | SUPER_ADMIN, ORG_ADMIN, RECEPTIONIST, SECURITY_GUARD | `VisitorProfileClient`, profile server page | Inconsistent profile hierarchy and missing resilient loading/error states. |
| `/checkin` | SUPER_ADMIN, ORG_ADMIN, RECEPTIONIST, SECURITY_GUARD | `CheckinTerminalClient`, `QRScannerModal`, `BadgeCard` | Expected, pending, and active visitor work lacked consistent filters, responsive presentation, and touch-friendly actions. |
| `/desk/self-checkins` | SUPER_ADMIN, ORG_ADMIN, RECEPTIONIST, SECURITY_GUARD, EMPLOYEE | `SelfCheckinQueueClient` | Queue lacked clear priority, refresh/retry, empty/error/loading states, and consistently large actions. |
| `/badge/[id]` | SUPER_ADMIN, ORG_ADMIN, RECEPTIONIST, SECURITY_GUARD (`visitors.read`) | `BadgeCard`, badge server page | Legacy badge styling and a sample fallback could produce misleading badge content. |
| `/security` | SUPER_ADMIN, ORG_ADMIN, SECURITY_GUARD | `SecurityGateClient` | Watchlist and activity views/forms needed consistent visual hierarchy, validation, and error states. |
| `/muster`, `/muster/history`, `/muster/points`, `/muster/events/[id]` | Muster view is available to SUPER_ADMIN, ORG_ADMIN, RECEPTIONIST, SECURITY_GUARD; point/event actions retain their existing narrower capability checks | `MusterLiveClient`, `MusterHistoryClient`, `MusterPointsClient`, `MusterRollCallClient`, `MusterOfflinePanel` | Emergency, history, and point-management views needed semantic styling, loading/error recovery, and consistent controls. |

Expected visitor search and check-in/out remain in `/checkin`; there is no
separate expected-visitors route in this desk scope. All target route surfaces
already existed, so no new route was required.

## Implementation

- Applied the fixed Ink & Mist semantic tokens and shared UI primitives across
  the desk routes; status remains understandable without relying on color.
- Added consistent page headers, KPI/priority summaries, responsive filters,
  visitor quick views, and empty/loading/error states with retry where
  appropriate.
- Added Zod-backed inline validation and submission feedback to walk-in and
  blacklist forms. Existing API payloads and actions are unchanged.
- Preserved one-tap check-in/out behavior, scanner/camera/signature workflows,
  approval behavior, and badge issuance; no email or notification workflow was
  changed.
- Added `tests/e2e/desk-workflows.spec.ts` for visitor search/date filtering,
  check-in/out, and walk-in approval UI. Action requests are intercepted in
  these specs, so they do not establish backend persistence or email delivery.
- Added loading/error boundaries for visitor, check-in, security, and muster
  views. Updated shared badge, camera, signature, scanner, table, status, and
  feedback components.

## Contrast checker and tokens

`scripts/check-contrast.ts` now reads the active fixed-theme tokens and
Tailwind semantic mappings. It checks normal text at 4.5:1 and UI boundaries
and focus indicators at 3:1; thresholds were not lowered.

Token changes:

- Added `--link` (`243 75% 40%` for the root token set and `243 100% 76%` for
  the active fixed theme) and mapped it as Tailwind `text-link`.
- Raised active destructive lightness from `350 89% 60%` to `350 89% 62%` to
  bring danger-chip text above 4.5:1.
- Set active success, warning, info, and destructive foregrounds to
  `220 43% 5%` for readable solid status chips.
- Raised active border/input lightness from `215 25% 27%` to `215 25% 44%`
  and focus ring from `243 75% 59%` to `243 100% 76%`.
- Removed the stale `.dark` sidebar override and Tailwind `darkMode` setting.

`pnpm check:contrast` output (all 26 pairs passed):

| Pair | Ratio | Required | Result |
|---|---:|---:|---|
| Body text / page | 18.83:1 | 4.5:1 | PASS |
| Text / card | 17.08:1 | 4.5:1 | PASS |
| Text / popover | 17.08:1 | 4.5:1 | PASS |
| Muted text / card | 6.97:1 | 4.5:1 | PASS |
| Placeholder / input surface | 7.69:1 | 4.5:1 | PASS |
| Primary button text / primary | 6.18:1 | 4.5:1 | PASS |
| Secondary button text / secondary | 15.89:1 | 4.5:1 | PASS |
| Destructive button text / destructive | 5.59:1 | 4.5:1 | PASS |
| Success status text / card | 6.90:1 | 4.5:1 | PASS |
| Warning status text / card | 8.38:1 | 4.5:1 | PASS |
| Danger status text / card | 5.07:1 | 4.5:1 | PASS |
| Info status text / card | 7.37:1 | 4.5:1 | PASS |
| Success status chip / tinted surface | 5.97:1 | 4.5:1 | PASS |
| Warning status chip / tinted surface | 7.16:1 | 4.5:1 | PASS |
| Danger status chip / tinted surface | 4.62:1 | 4.5:1 | PASS |
| Info status chip / tinted surface | 6.32:1 | 4.5:1 | PASS |
| Success chip text / success | 7.60:1 | 4.5:1 | PASS |
| Warning chip text / warning | 9.24:1 | 4.5:1 | PASS |
| Danger chip text / destructive | 5.59:1 | 4.5:1 | PASS |
| Info chip text / info | 8.13:1 | 4.5:1 | PASS |
| Link / card | 5.87:1 | 4.5:1 | PASS |
| Focus ring / page | 6.47:1 | 3.0:1 | PASS |
| Focus ring / card | 5.87:1 | 3.0:1 | PASS |
| Border / page | 3.66:1 | 3.0:1 | PASS |
| Border / card | 3.32:1 | 3.0:1 | PASS |
| Input boundary / card | 3.32:1 | 3.0:1 | PASS |

## Validation

| Check | Result |
|---|---|
| `pnpm lint` | PASS, 0 errors and 358 warnings. |
| Focused ESLint on final TypeScript fixes | PASS. |
| `pnpm exec tsc --noEmit` | PASS. |
| `pnpm test --maxWorkers=4` | PASS, 47 files and 222 tests on the final rerun. Earlier runs during concurrent build/type/lint work hit 5-second timeouts in unrelated calendar, notification, and TOTP tests. |
| `pnpm i18n:check` | PASS, 3 locales and 1,680 message keys. |
| `pnpm check:contrast` | PASS, all 26 pairs above passed. |
| `pnpm build` | PASS, production build generated 144 static pages. |
| `git diff --check` | PASS. |
| `pnpm exec playwright test tests/e2e/desk-workflows.spec.ts` | NOT RUN: `E2E=1` is disabled and `E2E_DATABASE_URL` is not configured. |

To run the guarded browser specs, configure a dedicated PostgreSQL database
whose database name contains `test` or `e2e`; never point this at a real
database:

```powershell
$env:E2E = '1'
$env:E2E_DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_e2e'
pnpm exec playwright test tests/e2e/desk-workflows.spec.ts
```

## Follow-ups and risks

- `/visitors/new` retains the pre-existing permission mismatch: navigation uses
  `walkin.create`, while the page requires `visitors.write`. RBAC was explicitly
  left unchanged.
- Browser responsiveness, accessibility, and actual API persistence/email
  delivery were not verified in this phase because the guarded E2E database is
  unavailable.
- P2 is complete. P3 auth/public pages were not started.

---

# Dashboard shell layout revision

Updated the dashboard shell from a full-height flat sidebar composition to a
framed enterprise SaaS layout:

- Floating 248px desktop sidebar with a 72px collapsed rail and semantic card
  surface.
- 56px inset topbar with the same rounded panel, border, and backdrop recipe.
- 260px shell offset, with a 84px collapsed offset.
- Wider 1600px content canvas with tighter mobile and desktop gutters.
- Dashboard filter toolbar presented as a contained shared surface.
- Sidebar section controls and dashboard range filters use shared shadcn
  Button primitives.

Validation for this layout-only pass:

| Check | Result |
|---|---|
| Focused dashboard layout ESLint | PASS |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm i18n:check` | PASS, 3 locales and 1,680 keys |
| `pnpm check:contrast` | PASS, all 26 pairs |
| `git diff --check` | PASS |

No routes, permissions, APIs, Prisma models, or notification workflows changed.

---

# R2 Enterprise dashboard, auth and overlay polish

R2 completes the shell/dashboard defect pass and consolidates overlay/auth
surfaces without changing routes, RBAC, APIs, Prisma schema or auth workflows.

## Defect fixes

- Removed the desktop/mobile shell wrappers that could preserve extra viewport
  height. The dashboard content area now has no forced `min-h-screen` wrapper;
  260px/76px offsets remain a single `--shell-offset` contract.
- Replaced raw dashboard telemetry chips with a `System status` pill backed by
  the existing `systemHealth` data and a shadcn Popover.
- Rebuilt organization setup as a right-rail card with a real shadcn Progress
  component, incomplete-step links, completed-step collapse and 100% hide rule.
- Replaced dashboard card-in-card filters with one inline toolbar.
- Added shadcn ScrollArea to the fixed-sidebar scroll region.
- Rebuilt topbar language, New and avatar menus with fixed-width anchored
  Radix DropdownMenu content and 40px ghost icon controls.
- Moved attention, approvals, setup, quick actions and system status into a
  responsive dashboard right rail.
- Replaced KPI cards with 112-120px compact cards, semantic icon chips,
  28-32px tabular values and neutral volume delta semantics.

## Auth

Added shared [AuthLayout](C:/Entrivo/src/components/auth/AuthLayout.tsx) usage
for forgot password, change password, reset password, magic-link confirmation
and verify-email routes. Login/register retain their existing authentication
logic and R1 light styling. Other auth routes remain isolated at their existing
route contracts.

## Overlay inventory

R2 scope contains no native `<select>` elements in the shell, dashboard filters,
auth routes or P2 desk routes. A no-restricted-syntax lint warning now flags
native selects for future module phases.

Remaining native `<select>`/custom-select inventory outside R2 scope:

- `src/app/self-checkin/SelfCheckinClient.tsx`
- `src/app/preregister/[token]/PreRegistrationWizard.tsx`
- `src/app/kiosk/KioskClientView.tsx`
- `src/components/meeting-rooms/MeetingRoomsManager.tsx`
- `src/components/reports/ReportsClient.tsx`
- `src/components/notifications/TemplatesManager.tsx`
- `src/components/notifications/DeliveryLogClient.tsx`
- `src/components/ui/FormControls.tsx`
- `src/components/integrations/IntegrationsManager.tsx`
- `src/components/employees/EmployeesManager.tsx`
- `src/components/documents/DocumentsClient.tsx`
- `src/components/audit/AuditLogsClient.tsx`
- Invitation, settings, notification, self-check-in points, feedback,
  preregistration, delivery, parking and analytics dashboard modules.

The `/style-guide` route now demonstrates Popover, DropdownMenu, Progress and
ScrollArea alongside the existing component states.

## Validation

| Check | Result |
|---|---|
| `pnpm lint` | PASS, 0 errors; repository warns in 421 existing/touched build areas |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm test --maxWorkers=4` | PASS, 48 files and 226 tests |
| `pnpm i18n:check` | PASS, 3 locales and 1,722 keys |
| `pnpm check:contrast` | PASS, all 29 pairs |
| `pnpm exec next build` | PASS |
| `git diff --check` | PASS |
| Playwright R2 specs | NOT RUN; `E2E=1` and guarded `E2E_DATABASE_URL` are unavailable |
| Screenshots | NOT CAPTURED |

Guarded command:

```powershell
$env:E2E = '1'
$env:E2E_DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_e2e'
pnpm exec playwright test tests/e2e/shell-dashboard.spec.ts
```

## Risks

- Full visual verification remains blocked by the guarded database.
- System telemetry visibility was not expanded or reduced; existing
  `systemHealth` RBAC visibility is unchanged.
- Login/register received R1 theme corrections but are not yet rewritten to
  consume every shared AuthLayout slot; R2 left their working auth logic intact.
- Native select cleanup outside R2 scope is intentionally deferred to R3-R8.

---

# R1 Light theme reset — Vizitor-inspired rebuild

Replaced the former fixed dark shell and dashboard appearance with a single
Entrivo light theme. The orange accent, white surfaces, navy auth panel, and
dashboard shell preserve all existing behavior and routes.

## Discovery

| Area | File | Root issue / result |
|---|---|---|
| Global tokens | `src/app/globals.css` | Replaced fixed dark/temporary scope values with light page/card/navy/orange semantic tokens. |
| Tailwind mapping | `tailwind.config.ts` | Added primary hover/active/soft, navy, divider, and semantic soft-fg mappings. |
| Layout shell | `src/components/layout/DashboardShell.tsx` | Replaced independent offsets with `--shell-offset`; expanded 260px, collapsed 76px. |
| Sidebar | `src/components/layout/Sidebar.tsx` | Converted to a white right-divider sidebar with active soft-orange tint and start accent. |
| Topbar | `src/components/layout/Header.tsx` | Replaced full-screen language Dialog with a fixed-width Radix dropdown menu aligned to the trigger. |
| Dashboard | `src/components/dashboard/DashboardClient.tsx`, `DashboardRoleViews.tsx`, `DashboardFilters.tsx` | Uses semantic light cards and keeps existing real data and filters. |
| KPI | `src/components/ui/StatCard.tsx`, `src/components/dashboard/KpiCard.tsx` | Real delta/sparkline formatting remains; no fake source is rendered. |
| Shared controls | `src/components/ui/{Button,Card,input,select,textarea,Dropdown,Badge,Dialog,Feedback}.tsx` | Semantic light radii, heights, boundaries, focus rings, and shared menu primitives. |
| Auth | `src/app/(auth)/login/page.tsx`, `register/page.tsx`, forgot/reset/change/magic pages | Login/register use navy + light form panels; reset family uses light card surfaces. |
| Contrast | `scripts/check-contrast.ts` | Reads only the active light `:root` block and verifies text, controls, chips, sidebar, borders, and navy text. |

## Root causes

- The language menu stretched because [Header.tsx](C:/Entrivo/src/components/layout/Header.tsx:296)
  rendered language choices in a custom full-screen `Dialog`. It now uses
  `DropdownMenuContent align="end" className="w-[192px]"`.
- The previous shell offset used mismatched 260/84px values while the sidebar
  used 248/72px. R1 now uses one 260/76px CSS variable contract.
- The app root and legacy scope applied `.legacy-dark`; both now use the fixed
  light `:root` appearance.

## Token reset

| Old | New |
|---|---|
| Indigo primary | Warm orange primary, HSL `24 95% 38%`, dark enough for 4.93:1 white text |
| Dark slate page | Light neutral page, HSL `210 20% 98%` |
| Dark card | Pure white card |
| Indigo focus/ring | Orange focus ring |
| Legacy dark sidebar | White sidebar with orange soft active state |
| Dark auth panel | Navy local brand panel, HSL `222 47% 11%` |
| Low-contrast temporary borders | Interactive/input boundary HSL `214 20% 58%` and lighter divider |

## Validation

| Check | Result |
|---|---|
| Touched R1 ESLint | PASS, no R1 errors; login/register existing catch warnings were corrected to unknown |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm i18n:check` | PASS, 3 locales and 1,683 keys |
| `pnpm check:contrast` | PASS, all 29 text/control/status/sidebar/navy pairs |
| Focused R1 unit tests | PASS, 2 files and 7 tests |
| Full `pnpm test --maxWorkers=4` | 224 of 226 passed; calendar OAuth and notification fallback hit existing 5-second timeouts |
| `pnpm exec next build` | PASS |
| `git diff --check` | PASS |
| Playwright R1 dashboard/auth specs | NOT RUN; no guarded E2E database or `E2E=1` |

Run guarded browser verification with:

```powershell
$env:E2E = '1'
$env:E2E_DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_e2e'
pnpm exec playwright test tests/e2e/shell-dashboard.spec.ts
```

No screenshots or browser pass is claimed.

## Remaining

- P2/P3/P4/P5/P6/P7/P8/P9 broad page sweeps are intentionally separate phases.
- Auth family layout logic is unchanged; only theme/layout surfaces were migrated.
- Full browser and screenshot verification remains blocked on the guarded test database.

---

# P1.5 Dashboard Premium Polish

Fixed the dashboard shell and home layout contract without changing routes,
permissions, APIs, Prisma schema, tenant isolation, or notification workflows.

## A-I closeout

| Section | Status | Evidence |
|---|---|---|
| A. Layout contract | Done | `DashboardShell.tsx` defines one `--shell-offset` for expanded/collapsed desktop content; `Sidebar.tsx` uses logical `start-3` placement; main has `scroll-mt-20`. |
| B. Borders and elevation | Done | Topbar, sidebar, filter, and card surfaces use semantic card/muted/border tokens; no new bright outline or one-off surface color was introduced. |
| C. Sidebar | Done | Active routes use semantic accent tint plus a left/start indicator; sidebar state is pre-paint initialized with `useLayoutEffect`; nested routes and mobile More remain intact. |
| D. Topbar | Done | Shared Dropdown, notification badge, command search, date chip, avatar, and mobile menu controls remain aligned; notification counts use 99+ and a localized accessible unread label. |
| E. Page header and filters | Done | Header remains a semantic h1 plus subtitle/actions; auto-refresh/paused state is explicit; Branch uses the shared Radix Select. |
| F. KPI cards | Done | Added truthful absolute/none-change delta formatting and >=3 distinct-point sparkline rules; KpiCard uses real metric values only. |
| G. Below-fold dashboard | Partially | Existing lists, charts, setup, and alert sections retain their real-data behavior; no browser pass was available to verify all empty/error layouts. |
| H. Typography and motion | Done | Tabular numerals, semantic text, shared 12/14px patterns, 150-200ms motion-safe transitions, and reduced-motion-safe refresh/sparkline behavior are retained. |
| I. Accessibility | Partially | Landmarks, focus rings, aria-current, skip link, localized labels, and keyboard Dropdown/Select behavior remain; full Playwright/axe verification is pending the guarded E2E database. |

## P1.5 implementation

- Added `src/lib/dashboard/metric-format.ts` for honest zero/tiny/equal delta
  formatting and sparkline visibility.
- Added `src/lib/dashboard/notification-format.ts` for safe notification count
  formatting and 99+ caps.
- Updated KPI, freshness, Branch filter, sidebar, topbar notification, and unit
  test behavior.
- Extended `tests/e2e/shell-dashboard.spec.ts` with desktop overlap, collapsed
  sidebar, horizontal-scroll, and Branch keyboard checks.
- No standalone topbar checkmark was found in the current Header; no artificial
  checkmark action was added.

## P1.5 validation

| Check | Result |
|---|---|
| Touched-file ESLint | PASS |
| `pnpm lint` | PASS, 0 errors and 358 existing warnings |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm test --maxWorkers=4` | PASS, 48 files and 226 tests |
| `pnpm i18n:check` | PASS, 3 locales and 1,685 keys |
| `pnpm check:contrast` | PASS, all 26 pairs |
| `pnpm exec next build` | PASS |
| `git diff --check` | PASS |
| Playwright dashboard specs | NOT RUN; `E2E=1` and `E2E_DATABASE_URL` are not configured |
| Screenshots 360/768/1280/1920 | NOT CAPTURED; guarded browser environment is unavailable |

Run command when the guarded test database is available:

```powershell
$env:E2E = '1'
$env:E2E_DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_e2e'
pnpm exec playwright test tests/e2e/shell-dashboard.spec.ts
```

No screenshot or browser pass is claimed.

---

# P0 Premium design foundation

Implemented on `dashboard-redesign`, using merge-base baseline
`8d4d716863a3ec76b329eb282d04710715534b54`. Updated dark/light design tokens,
legacy glass surfaces, shared UI primitives, contrast checks, and the dev-only
`/styleguide`; no application page or shell source was changed for P0. The styleguide
includes static dashboard composition, all primitives, theme controls, and
Gujarati/Hindi samples. The CAPTURE-only Playwright test generated all 18 screenshots
for `/styleguide`, `/login`, and `/register`; representative images were visually
inspected.

Validation:

| Command | Result |
|---|---|
| `pnpm lint` | PASS, 0 errors and 373 warnings. |
| `pnpm exec tsc --noEmit` | PASS. |
| `pnpm test` | The default run hit the existing 5-second timeout in `calendar-oauth.test.ts`; `pnpm test --maxWorkers=4` passed, 46 files and 215 tests. |
| `pnpm i18n:check` | PASS, 3 locales and 1,038 message keys. |
| `pnpm check:contrast` | PASS, all dark/light text, glass, gradient, strong-border, and focus pairs. |
| `pnpm build` | BLOCKED during `prisma generate`: Windows `EPERM` renaming `query_engine-windows.dll.node`; Next compilation was not reached. |
| Visual screenshot capture | PASS, 18 screenshots generated and the styleguide horizontal-overflow/motion checks passed. |
| `tests/e2e/ui-kit.spec.ts` | Existing axe coverage for both themes retained; not run because it requires the guarded E2E database. |

PowerShell screenshot command:

```powershell
$env:CAPTURE = '1'
pnpm exec playwright test --config=playwright.visual.config.ts
$captureExitCode = $LASTEXITCODE
Remove-Item Env:CAPTURE
exit $captureExitCode
```

No commit was created.


---

# R3 Visitors module and reusable DataTable

Status: R3 UI implementation complete. R2.5 remains pending until after R3,
as directed by the current task override. The earlier R2.5 section in this
working tree is preserved as existing progress history; this R3 entry records
the current sequencing decision.

- Reworked `/visitors` around permission-gated contextual actions, a focused
  filter toolbar, URL-persisted filters, localized range selection, and the
  shared responsive DataTable.
- Replaced the visitor delete surface with a portaled shadcn AlertDialog. The
  old `ConfirmDialog` rendered children directly under its `Dialog` root, so
  they were not placed inside the portaled `DialogContent`.
- Added the visitor quick-view Sheet, profile history table/tabs, shared avatar
  and status presentation, and walk-in host Combobox/unsaved-change confirmation.
- No route, API contract, permission check, business rule, or Prisma schema was
  changed for R3. Existing visitor/document endpoints continue to supply the UI.
- Documented the DataTable props, URL state, and client/server integration in
  `docs/design-system.md`; `/styleguide` now shows populated, loading, error,
  and empty table states.

## R3 validation

| Check | Result |
|---|---|
| Touched-file ESLint | PASS, no warnings |
| `pnpm lint` | PASS, 0 errors and 417 repository warnings |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm test --maxWorkers=4` | PASS, 51 files and 241 tests |
| `pnpm i18n:check` | PASS, 3 locales and 1,753 message keys |
| `pnpm check:contrast` | PASS, all configured pairs |
| `pnpm check:theme` | PASS, 394 source files |
| `pnpm build` | BLOCKED: first attempt compiled but failed collecting page data (`PageNotFoundError: /_document`); retry failed during Prisma client generation with Windows `EPERM` renaming `query_engine-windows.dll.node` |
| Authenticated Playwright, delete/keyboard/responsive/axe | NOT RUN; `E2E` and `E2E_DATABASE_URL` are not configured |
| Requested visitor screenshots | NOT CAPTURED; authenticated browser prerequisites are unavailable |

Run guarded browser verification with:

```powershell
$env:E2E = '1'
$env:E2E_DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_e2e'
pnpm exec playwright test tests/e2e/visitor-list-r3.spec.ts tests/e2e/visitor-profile.spec.ts tests/e2e/desk-workflows.spec.ts
```

Visual claims remain unverified; no R3 screenshots were captured.

---

# P10-E Parking assignment visit eligibility

Status: Assignment-flow fix implemented; authenticated browser verification is
pending a guarded E2E database.

- Added shared active-visit and upcoming-invitation predicates for visitor
  status, dashboard counts, parking visit options, and assignment validation.
- Removed reservation-window filtering from visit-option eligibility. The
  requested parking window now defaults to the next quarter-hour plus two
  hours and shows localized field errors for invalid windows.
- Hardened only the assignment form with searchable shadcn pickers, dependent
  controls, visit details, assignment prerequisites, capacity setup guidance,
  and assignment release visibility.
- Added focused predicate/API tests and a guarded Playwright assignment flow
  that captures desktop/mobile screenshots when run with a safe E2E database.
- No schema or existing data-row changes were made.

| Check | Result |
|---|---|
| Focused parking/dashboard/visitor unit tests | PASS, 8 files and 43 tests |
| Touched-file ESLint | PASS, no warnings |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm i18n:check` | PASS, 3 locales and 1,920 message keys |
| `pnpm check:contrast` | PASS, all configured pairs |
| `pnpm check:theme` | PASS, 394 source files |
| `pnpm exec next build` | PASS |
| `pnpm build` | BLOCKED at Prisma generation by Windows `EPERM` renaming the query-engine DLL |
| Guarded Playwright assignment flow | NOT RUN; `E2E_DATABASE_URL` is unavailable and the guard refused execution |
| Authenticated browser console/hydration and screenshots | UNVERIFIED; E2E prerequisites unavailable |

Run the browser flow with `E2E=1` and a PostgreSQL `E2E_DATABASE_URL` whose
database name contains `test` or `e2e`:

```powershell
$env:E2E = '1'
$env:E2E_DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_e2e'
pnpm exec playwright test tests/e2e/parking-assignment.spec.ts
```

# P4 Kiosk — Pairing and Lobby Terminal

Status: pairing and active lobby terminal UI pass implemented. The public
self-check-in UI and admin kiosk setup/settings remain for subsequent phases.

- Redesigned the kiosk pairing page with the touch-first layout, localized
  language selector, accessible code entry, inline errors, and success state.
- Refreshed the active lobby terminal welcome, QR, walk-in, consent, and
  completion screens using semantic tokens and shadcn controls; preserved the
  existing check-in and offline queue behavior.
- Added policy-driven kiosk walk-in details for email, purpose, ID proof type,
  and ID number; validated required details, photo, and NDA before submission;
  and included visitor details in online and offline submissions.
- Updated the closed-hours terminal state and added kiosk copy in English,
  Gujarati, and Hindi.
- Added `tests/e2e/kiosk-visual.spec.ts` to capture the pairing view at 1440,
  820, and 360 pixels when run with `CAPTURE=1`.

| Check | Result |
|---|---|
| Touched-file ESLint | PASS, no errors; existing warnings remain in `KioskClientView.tsx` |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm test` | PASS, 59 files / 266 tests |
| Walk-in policy unit tests | PASS, 5 tests |
| `pnpm i18n:check` | PASS |
| `pnpm check:contrast` | PASS, all 29 configured pairs |
| Pairing visual screenshots | NOT CAPTURED; the local dev server timed out during navigation after source edits |
| Playwright E2E | NOT RUN; configured global setup requires a guarded E2E database and runs migrations |
| `pnpm build` | NOT RUN; an existing Next dev server is using `.next` |

---

# Vehicle-at-check-in — Batch 2 UI

Status: shared vehicle capture and the parking/gate UI integration implemented;
Batch 2 complete. Full parking redesign remains R6.

- Added the shared shadcn vehicle capture section in
  `src/components/visitor/VehicleCaptureFields.tsx`. It provides the optional
  vehicle switch, existing-vehicle Combobox, add-new flow, VehicleType Select,
  normalized plate preview, foreign-plate checkbox, and inline validation.
- Wired vehicle capture into `/visitors/new` and the scheduled invitation
  check-in cards on `/checkin`. Returning visitors receive saved-vehicle
  suggestions; new plates are sent through the existing check-in/walk-in APIs.
- Replaced the parking vehicle/visit dependency with one visit-centered
  `/parking` Combobox. Options are grouped as Inside and Expected, with visitor,
  company, badge, host, arrival, vehicle, status, and existing assignment
  details. Existing vehicles without a visit remain reported by the legacy
  source, while legacy Aksh-like visits appear under “No vehicle” and can add
  a vehicle inline.
- Inline vehicle registration uses the existing Vehicle registry through
  `POST /api/parking/vehicles`; it remains tenant-scoped and carries the same
  plate normalization/conflict behavior.
- Preserved the shadcn date and 15-minute time picker, window validation,
  compatibility filtering, disabled reasons, release action, capacity setup
  callout, and success/error handling.
- Added gate plate Combobox suggestions for Inside visits and registered
  vehicles. Plate normalization and the gate’s existing plate validation are
  reused unchanged.
- Updated the guarded parking Playwright flow to use the one visit Combobox
  and the new visit-centered source.

| Check | Result |
|---|---|
| `pnpm exec tsc --noEmit` | PASS |
| Touched-file ESLint | PASS, no warnings |
| `pnpm test` | PASS, 59 files / 266 tests |
| `pnpm i18n:check` | PASS, 3 locales / 1,938 keys |
| `pnpm check:contrast` | PASS |
| `pnpm check:theme` | PASS, 395 source files |
| `pnpm build` | PASS |
| Playwright E2E | NOT RUN; guarded E2E database is unavailable |
| 1440 and 390 screenshots | UNVERIFIED; not captured |
| Browser console/hydration verification | UNVERIFIED; authenticated browser unavailable |

Component-level vehicle capture states are implemented in the shared
component and covered by the updated TypeScript, i18n, theme, contrast, and
guarded Playwright selectors. There was no existing React component test
library in this test suite, so no additional component framework was added.

---

# Vehicle-at-check-in backend — Batch 1

Status: backend/shared-code batch implemented; Batch 2 UI intentionally not
started.

- Centralized plate normalization, display, validation, and masking in
  `src/lib/plate.ts`. Check-in, walk-in, self-check-in, pre-registration,
  parking, blacklist, permits, and gate paths now use that module.
- Added optional `CheckIn.vehicleId` linking. The shared check-in transaction
  validates vehicle ownership/input, find-or-creates a visitor-owned Vehicle,
  serializes organization/plate checks, rejects an active plate conflict with
  a 409 and existing-visit link, and writes only a masked plate to the audit
  entry. `CHECKED_IN`/`OVERSTAYED` visits without checkout are active.
- Wired optional per-visitor vehicle data into desk/invitation check-in,
  walk-in, group invitation check-in, and self-check-in. A self-check-in
  awaiting host approval does not persist its submitted vehicle.
- Added `GET /api/parking/vehicles?view=visits` as a tenant-scoped,
  visit-centered source. It returns active check-ins and eligible upcoming
  invitations, preferring the CheckIn vehicle and then a registered visitor
  vehicle, plus any active assignment. The existing vehicle-centered response
  remains unchanged.
- Gate events now return the matching active Inside visit link for the
  normalized plate. ParkingEvent persists its existing Vehicle relation; no
  additional direct CheckIn relation was added.
- Kiosk vehicle capture and new pre-registration capture were not implemented.
  The kiosk can pass optional vehicle input to the shared check-in service
  after a UI/payload change. Pre-registration already has vehicle data; a
  future change must pass its selected vehicle into check-in to persist the
  direct CheckIn link.

Migration `20261203151500_add_checkin_vehicle_reference` was applied to the
local `entrivo` database. `migrate dev --create-only` could not generate it
because the existing shadow migration
`20261126170000_dashboard_request_performance` encounters an already-existing
`Invitation_organizationId_scheduledDate_status_idx` index; the approved
additive SQL was authored and deployed without modifying that migration.

```sql
ALTER TABLE "CheckIn"
ADD COLUMN "vehicleId" TEXT;

CREATE INDEX "CheckIn_vehicleId_idx"
ON "CheckIn"("vehicleId");

ALTER TABLE "CheckIn"
ADD CONSTRAINT "CheckIn_vehicleId_fkey"
FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
```

Rollback note: if rollback is approved, first drop
`"CheckIn_vehicleId_fkey"`, then `"CheckIn_vehicleId_idx"`, then the nullable
`"CheckIn"."vehicleId"` column. This would discard any links created after
deployment. No backfill or existing-row update was performed.

The read-only Vehicle registry scan found 0 duplicate normalized-plate groups;
no Vehicle rows were changed.

| Check | Result |
|---|---|
| `pnpm test` | PASS, 59 files / 266 tests |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm lint` | PASS; existing repository-wide warnings remain |
| Touched-file ESLint | PASS, no warnings |
| `pnpm i18n:check` | PASS |
| `pnpm check:contrast` | PASS |
| `pnpm check:theme` | PASS |
| `pnpm exec prisma migrate status` | PASS, local schema up to date |
| `pnpm build` | PASS once; final rerun was blocked by an active Next dev server sharing `.next` |
| Playwright | NOT RUN; requires `E2E=1` and a test/e2e database |
| Browser console, hydration, and screenshots | UNVERIFIED; no authenticated browser run |

Exact guarded E2E command when a safe database is available:

```powershell
$env:E2E = '1'
$env:E2E_DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_e2e'
pnpm exec playwright test tests/e2e/parking-assignment.spec.ts
```