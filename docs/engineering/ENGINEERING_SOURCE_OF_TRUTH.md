# Kaira Africa — Engineering Source of Truth

**Purpose:** This file is the project’s single source of truth (SSOT) for agreed product scope, implementation status, acceptance criteria, and release evidence. Read it before starting a feature, update it in the same pull request as the work, and never mark work complete from a menu item, mockup, or merged PR alone.

**Product:** Kaira Africa  
**Maintainer:** Royal FinTech Company  
**Repository:** https://github.com/RoyalFinTech/Kaira-Africa  
**Production frontend:** https://kaira-africa-frontend.onrender.com/  
**Production API readiness URL:** https://kaira-africa-api.onrender.com/ready  
**Supabase project ref:** `gofoibbvxnhqzqwrpcbx`

## Non-negotiable engineering rules

1. **Inspect reality first.** Verify current `main`, live Render deploys, database migrations/schema, existing routes and API behavior before editing. Prior notes are leads, not proof of current state.
2. **No silent scope drops.** Keep all agreed capabilities in the phase register below. If scope must change, record why and obtain product-owner agreement rather than quietly omitting a feature.
3. **A route is not a feature.** A menu link, page shell, disabled button, mock data, “Coming Soon” label, or frontend-only state does not count as implemented.
4. **End-to-end completion bar.** A feature is complete only when its responsive UI, authenticated API, validation/authorization, persistent storage where appropriate, error/empty/loading states, automated checks, and release evidence are verified. Record any exceptions explicitly.
5. **Protect production data.** Never use destructive Git commands, force-push, delete production data, run unreviewed schema pushes, or mutate real customer records for testing. Use migrations and isolated test data. Preserve business/tenant isolation and existing auth boundaries.
6. **Release safely.** Work on focused branches, review diffs, run typecheck/build/tests/migration validation, open PRs, merge only after checks pass, then verify deployed commit and production behavior. Never claim a smoke test passed if it was not run.
7. **Keep this ledger current.** Each PR must update the relevant status, implementation references, test evidence, deployment SHA, and known gaps. New chats/engineers must start here.
8. **Honest AI status.** Distinguish deterministic/rule-based analysis from model-generated output. Do not imply that an AI feature runs unless its backend path and required configuration are verified. Do not send personal/customer data to models without an approved data policy.
9. **Responsive and accessible by default.** Desktop and mobile navigation/pages, readable text, keyboard-accessible controls, clear labels, useful empty/error/loading states, and consistent Kaira Africa styling.
10. **No pretending.** If an item is not built or not verified, label it NOT IMPLEMENTED or NOT VERIFIED and state the next action.

## Historical baseline at record creation

As of 2026-10-28, the previous engineering handover recorded that PR #87 (“Build Kaira Africa Work Management and Learning Centre”) was squash-merged to `main` as commit `a0e8baf755ca40afa1515b6e53970d3a2a0563cc`. Render reported both frontend and API deployments live on that commit. A read-only Supabase check found the new tables `work_meetings`, `work_projects`, `work_task_events`, and `work_tasks`, with RLS enabled and no direct SELECT grant for `anon` or `authenticated`. This is historical deployment/schema evidence, **not proof of authenticated end-to-end workflows**. The current verified baseline is recorded in the continuation entry below.

### Existing work management / learning deliverable

The merged work-management deliverable added:
- `artifacts/kaira-africa/src/pages/app/WorkManagementPage.tsx`
- `artifacts/kaira-africa/src/pages/app/TutorialsPage.tsx`
- `artifacts/api-server/src/routes/work-management.ts`
- `lib/db/src/schema/work-management.ts`
- `lib/db/migrations/0013_work_management.sql`
- route/sidebar integration in `App.tsx` and `Sidebar.tsx`

The page includes task/project/meeting workflows; Tutorials & Courses contains searchable guidance. The following still requires signed-in production workflow testing: create/edit/status-change task, create/group project, create/edit/save meeting details, refresh persistence, tenant/user authorization, desktop/mobile navigation and error handling. Do not call those production workflows verified until tested.

### Existing capabilities found in current route inspection (not a guarantee of complete behavior)

Routes/pages observed in the repository include Dashboard, Team, Customers/CRM, Transactions, Analytics, Reports, Activity, Notifications, Profile, Settings, Inventory, AI Reports & Insights, Daily Ledger, Investments, Savings, Work Management, Tutorials, Receipt Branding, Billing and legal pages. Each must be audited for real behavior, access, persistence and responsiveness; presence alone is not completion.

An existing `AiReportsPage.tsx` has revenue/customer/transaction charts, daily ledger trends, expense category visuals, and a “Generate insights” action. Its UI indicates rule-based insights may be active and model-generated narratives require `OPENAI_API_KEY` and `OPENAI_MODEL`. Verify the actual API behavior/configuration before describing model AI as enabled.

## Product information architecture — required grouping

Use a consistent, clearly named desktop sidebar and mobile navigation/drawer. Keep existing modules reachable; avoid duplicating the same destination under confusing names.

### 1. Overview
- Dashboard / business overview
- Notifications and activity feed
- Quick actions and recently used work (only when genuinely connected)

### 2. Business
- Customers / CRM and customer details
- Transactions / payments
- Daily Ledger / bookkeeping, sales and expenses
- Inventory / stock and product images
- Investments / Investment Plan
- Savings / Savings Plan & Tracker
- Team and permissions
- Receipts, print branding and exports
- Analytics and standard reports

### 3. Work Management
- Tasks: create, edit, assign, prioritize, due dates, status, filters/search and history
- Projects: create/edit, goals, dates, project status and linked tasks
- Calendar & Schedule: calendar/list views, events, due dates, meetings and reminders
- Meetings & Minutes: agenda, attendees, notes, decisions, action items, follow-up tasks and export/print
- Notes & Documents: create/edit/search/organize notes and documents; safe upload/storage if file support is included
- Reminders & Notifications: schedule and manage reminders; persist state and deliver notifications through an actual supported mechanism
- Time Tracking: start/stop/manual entries, task/project association, duration and reports
- Proposals & Quotations: draft, line items, currency/tax/discount rules where applicable, statuses, PDF/print and conversion to relevant business records
- Client & Team Workspace: business-scoped collaboration, assignment and permissions
- Automation: explicitly defined trigger/action rules with auditability; do not show fake automation toggles

### 4. Visual Assistant & AI
- **Visual Assistant / VA Workspace**: a dedicated, visible destination—not merely a renamed AI reports page. Build an assistant workspace with a clear scope, prompt/input area, conversation/task context, outputs, and links to take safe actions. Any screenshot/image understanding, visual generation, OCR, document reading, or screen-guidance capability must be described accurately and only exposed when its implementation actually exists.
- AI help for understanding Kaira tools and business workflows
- AI-assisted summaries/drafts for meetings, notes and business reports when available
- Safe AI action suggestions with user review/confirmation before writes
- Explicit privacy/data boundaries, loading/error/empty states and configuration status
- Meeting transcription is **not implemented/verified** by the prior work-management PR. Do not treat a “Coming Soon” label as completion. Implement transcription only with a real supported audio capture/upload/transcription pipeline, consent/privacy UX, access controls, storage/retention decisions and tests. If the full pipeline is not yet feasible, keep it clearly marked NOT IMPLEMENTED in this ledger, not as a shipped feature.

### Data Intelligence & Audit Centre — phased scope

The new protected `/data-intelligence` destination is the central entry point for the planned data platform. Phase 1 reuses the existing business-scoped analytics endpoints (revenue, customer and transaction summaries) and completed-payment-by-currency endpoint. It must keep currencies separate; the existing revenue and transaction-volume summaries are GMD-denominated. The initial page is read-only and links to existing source modules. It does not claim that every source module is already ingested or audited.

Follow-on phases, each requiring its own acceptance tests and ledger update:
- Data collection: validated custom forms and bounded CSV/XLSX imports with import previews, row-level errors, duplicate handling and source metadata.
- Processing: deterministic normalization and data-quality checks; preserve original uploads and never silently rewrite financial records.
- Statistical analysis: documented descriptive statistics, trends, comparisons, variance, correlation and regression with reproducible inputs.
- Audit and reconciliation: read-only exception detection, bank/cashbook and inventory reconciliation, supporting evidence, reviewer decisions and immutable audit events.
- Reporting: traceable PDF/CSV/XLSX outputs with reporting period, currency, source and generation timestamp.
- AI assistance only after explicit data-governance approval; model-generated explanations must be distinguishable from deterministic calculations and must cite underlying figures.

Security requirements: business-scoped queries and RLS; role-based access; read-only by default; no cross-currency addition; no production test mutations; original financial records remain unchanged; all reviewed corrections require explicit authorization and traceable history. Analytics can surface exceptions but cannot assert fraud or certify an audit.

### 5. Insights & Reports
- Analytics dashboards
- Standard business reports and export/print
- AI Reports & Insights, distinguishing rule-based from model-generated results
- Revenue, customer, transaction, expense, inventory and daily ledger insights where supported
- Date range, currency correctness, empty states and source attribution

### 6. Learning & Support
- Tutorials & Courses: searchable step-by-step guides linked to real pages
- Beginner onboarding/help
- FAQ and support/contact paths
- Video lessons only when real, reviewed video links/content are supplied; never fabricate links

### 7. Account & Administration
- Profile and profile image
- Business settings and branding
- Security/authentication
- Billing & plan (truthful availability; no fake paywall/countdown)
- Legal/privacy and admin-only routes protected by actual authorization

## Phased implementation register

Statuses are intentionally conservative. “Existing page found” means it needs audit; it does not mean it meets the acceptance criteria. Update status and evidence as each phase is completed.

| Phase | Scope | Status at record creation | Acceptance gate |
|---|---|---|---|
| 0 — Truth baseline & navigation audit | Reconfirm main/deploys/schema; inventory routes, sidebar labels, APIs, migrations and actual behaviors; keep this ledger authoritative | CURRENT DEPLOY/SCHEMA BASELINE RECONFIRMED; FULL FEATURE MATRIX STILL OPEN | Feature audit updated with current main SHA, Render state, CI/browser smoke evidence, Supabase grants/storage state and explicit authenticated-E2E gaps |
| 1 — Information architecture | Group all existing and planned destinations in the sidebar/mobile menu without orphaning existing pages; make Visual Assistant visible as its own destination | NOT IMPLEMENTED / NOT VERIFIED | Desktop/mobile navigation test; every item routes to a real page; no dead links |
| 2 — Core Work Management verification | Tasks, projects, meetings/minutes: authenticated end-to-end behavior and tenant isolation | IMPLEMENTED IN CODE; PRODUCTION E2E NOT VERIFIED | API/UI tests; CRUD/status/refresh persistence; authorization tests; production smoke evidence |
| 3 — Visual Assistant foundation | Dedicated VA workspace and real, bounded assistant interaction; safe actions require user confirmation | IMPLEMENTED IN CODE; NOT VERIFIED | PR #89 adds a protected text-only workspace and authenticated Responses API endpoint; CI, deployment/configuration and production smoke evidence remain required. Image/screen/OCR/voice capabilities remain unimplemented. |
| 4 — Calendar, reminders, notes/documents | Persistent scheduling, reminders, notes and document organization integrated with tasks/meetings | NOT IMPLEMENTED / NOT VERIFIED | Schema/API/UI, scheduling semantics, permissions, persistence, responsive and delivery tests |
| 5 — Time tracking, proposals, client/team workspace, automation | Build in small independently testable slices; don't implement fake switches or broad placeholder pages | NOT IMPLEMENTED / NOT VERIFIED | Acceptance criteria and API/data tests for each slice |
| 6 — AI insights hardening | Audit existing analytics/AI routes, verify rule-based and model modes, explain configuration and validate outputs | EXISTING PAGE; CAPABILITY AUDIT REQUIRED | Tests with model configured/unconfigured; no sensitive customer data leakage; clear provenance |
| 7 — Business module reconciliation | Audit CRM, transactions, ledger, inventory/photo upload, investments, savings, team, branding, exports and billing | EXISTING ROUTES; AUDIT REQUIRED | Feature-by-feature UI/API/database/permission/export verification |
| 8 — Learning & support | Verify tutorials match current UI and every link works; add lessons for completed features | PAGE EXISTS; CONTENT AUDIT REQUIRED | Link/content checks and mobile readability |
| 9 — Release QA | Full build/test suite, migrations, auth/tenant isolation, responsive checks, deployment SHA and production smoke tests | CI + DEPLOYED UI FIXTURE SMOKE PASSED; AUTHENTICATED PRODUCTION E2E NOT COMPLETE | Main commit 760c6b0a4933576f6972454747a42f22851f0a11 live on both Render services; CI 40947742617 and browser smoke 40947742624 passed; read-only Supabase grants/storage verified; authorized staging/session still needed for real persistence and tenant isolation |

**Priority rule:** work through phases in order unless a production security/data-loss issue requires immediate attention. Within each phase, deliver the smallest complete vertical slice; update this register after each PR. Do not skip later rows just because an earlier page looks polished.

## Feature status vocabulary

- **NOT IMPLEMENTED:** no real working implementation.
- **IN PROGRESS:** work is underway; acceptance criteria incomplete.
- **IMPLEMENTED IN CODE:** code exists but production verification may remain.
- **NOT VERIFIED:** evidence is missing or insufficient.
- **VERIFIED IN STAGING:** acceptance tests pass in a controlled environment.
- **VERIFIED IN PRODUCTION:** release SHA is confirmed and real non-destructive production smoke checks pass.
- **BLOCKED:** state the exact blocker and the next action.

## Required per-feature audit record

For every row in the detailed audit (to be maintained as `docs/engineering/FEATURE_AUDIT.md`), record:
- feature and agreed user outcome;
- desktop/mobile route and component;
- API route/handler and authorization checks;
- schema/migration/storage and tenant/business scoping;
- loading, empty, error, validation and accessibility behavior;
- unit/integration/e2e tests and exact results;
- deployment SHA and production evidence;
- status, known gaps, next concrete action and PR/commit link.

## Current known gaps / next actions

1. Reconfirm the current default branch and latest production deploy commit; this document's baseline SHA is historical until re-verified.
2. Inventory current sidebar and mobile navigation and map every route to the required groups.
3. Add the dedicated Visual Assistant entry and implement its first real, safe vertical slice; do not mislabel AI Reports as the Visual Assistant.
4. Run signed-in production smoke tests for the already-deployed tasks/projects/meetings feature without changing unrelated real business records.
5. Audit each remaining phase against actual code and backend behavior, updating `FEATURE_AUDIT.md`.
6. Keep AI transcription explicitly unimplemented until the full pipeline and privacy/security requirements pass.
7. Update this document in every implementation PR; keep statuses evidence-based.

## Change log

- **2026-10-28:** Initial engineering source-of-truth record created after product-owner identified drift between discussed workspace capabilities and the limited visible Work Management menu. Documents the prior work-management deployment, the broader agreed scope, phased delivery and completion rules.
- **2026-10-28:** PR #89 adds the first Visual Assistant vertical slice (text-only; authenticated API; no persistence). Status remains unverified until CI and production checks pass.


## Current continuation record — 2026-10-28

- PR #89 merged as `ac4b6f5527343456bdb3d962d8847e2281321fff`. GitHub reported Work Management Build Checks and Backend CI successful on PR head `5747a4050f8bf2d34c6b772bb41fd9c9573bd07c`; CI covers typechecks, frontend build, smoke tests, migration validation on a fresh DB, server health and Docker image build. This is not proof of production authenticated AI use.
- Render frontend and API were confirmed live on docs commit `d69c307787b830cdb394d7c488dc93965c3c768a` before the Visual Assistant merge; the new runtime commit still requires deploy verification.
- Calendar/Schedule first slice is a read view over existing task due dates and meeting timestamps. It does not claim standalone events, recurring events, reminders, or external calendar sync. Track this slice honestly until CI and authenticated integration checks pass.


## Continuation record — learning and dashboard guidance (2026-10-28)

- PR #90 merged as `9b5123fb83dd23f2c77031421ce307046c9b5419` after Work Management Build Checks and Backend CI both completed successfully on the PR head. Calendar & Schedule is a first read-only combined view of existing task due dates and meeting times; authenticated production behaviour remains unverified.
- Branch `feat/tutorials-dashboard-guidance` adds searchable written lessons for Visual Assistant safe use and Calendar & Schedule, improves course cards with custom inline SVG illustrations, and adds a dashboard Record → Review → Plan guide plus Visual Assistant and Tutorials links.
- The Visual Assistant tutorial explicitly states current text-only limits, session-only history, no database persistence, and cautions against entering credentials or confidential customer information. Do not describe image, screen, OCR, file or voice analysis as available until implemented and verified.
- UI guidance changes require CI and responsive/link checks. Dashboard financial KPIs and data calculations remain separately NOT VERIFIED; improved instructions do not imply data correctness.

- Follow-up within the same PR: the Visual Assistant page itself now includes a three-step usage guide (state goal → request clear steps → verify the saved result) and custom inline SVG artwork. This remains a text-only assistant; no image/screen/document/voice capabilities were added.


## Continuation record — Notes & Documents (2026-10-28)

- Branch `feat/work-notes-documents` adds a business-scoped written-notes feature: schema/table `work_notes`, migration `0014_work_notes.sql`, authenticated API routes for list/search/create/update/delete, protected `/work-notes` page, and Work Management navigation entry.
- Notes support categories, pinning, title/content/category search, edit/delete confirmation, and browser print. No uploaded files or attachments are supported in this first version; the UI states that limitation explicitly.
- The Tutorials & Courses page gains a Notes & Documents course and removes a duplicate `assistant` course ID discovered during review. The course already covers CRM, inventory, ledger, investments/savings, Visual Assistant and Calendar & Schedule.
- CI passed for the PR head, including typechecks, builds, API tests, and fresh-database migration validation. PR #92 merged as `92cb9c65b3bebbc640406f602aed6afc77f39bf0`; both Render frontend and API report that commit live. Supabase migration `0014_work_notes` was applied and recorded, and a read-only check confirmed `public.work_notes` exists with 9 columns. Authenticated CRUD/search and cross-business isolation have not yet been smoke-tested; feature status is deployed, not yet production-verified.


## Continuation record — Task notification audit and first backend slice (2026-10-28)

- Branch `feat/task-notification-delivery-audit` starts from production-reported commit `1f5ca2bcfa1d8473b7143c6a8765b8a22f048875`.
- Current work-management API validates task assignees against active team memberships with a linked Kaira user account. The first branch slice adds persistent in-app task notifications when a task is assigned/reassigned, and notifies the task creator when another user changes task status. Notifications link back to Work Management. A `task` notification enum value and migration `0015_task_notification_type.sql` are included.
- Audit did not find a configured web-push subscription/VAPID pipeline or service worker setup in the inspected files. Nodemailer is a dependency, but no confirmed SMTP provider configuration or delivery path was found. Therefore push, email fallback, background delivery/retries, and organization-configurable due/overdue reminders are **NOT IMPLEMENTED / NOT VERIFIED** at this stage.
- The current slice must pass CI and code review before merge. It does not send push or email and does not establish that an alert reaches a phone. No production data was modified and no real notifications were sent during this audit.
- Next implementation slice: add provider-backed web push with explicit browser opt-in and safe subscription storage; implement SMTP fallback only when provider configuration is present; add idempotent delivery/outbox and organization reminder policy/scheduler; test with an opted-in non-production account/device and a controlled email inbox before asserting delivery.


## Continuation record — timezone release and savings-ledger hardening (2026-10-29)

- PR #110 merged to `main` as `67544481977f11767a1fb9d4a1645cbbaac0aac6` after both Work Management Build Checks and Backend CI passed, including workspace/API/frontend typechecks, frontend build, API/smoke tests, fresh-database migration validation, server health check and production Docker image build. Render frontend deployment `dep-dbhikp7b9u1s739tlc00` and API deployment `dep-dbhikp7b9u1s739tlbng` both report this SHA as live. Authenticated timezone smoke tests remain unverified.
- Current follow-up branch `fix/savings-ledger-guidance-and-tests` extracts savings-pool balance arithmetic into a testable helper, adds unit tests for minor-unit balances and withdrawal bounds, and explains in the Savings Tracker form that goal balances and unassigned per-currency balances cannot be combined. The API retains per-pool transaction advisory locks for concurrent withdrawal safety.
- Investment Planner and Savings Tracker routes/pages are present in `main`, but authenticated production workflows, cross-business isolation, currency/date edge cases, CSV/print/PDF behavior and mobile/desktop end-to-end checks remain outstanding. Do not claim either feature is production-verified until those checks are recorded.
- No production savings entries, investment records, schema changes or manual deploy triggers were performed during this continuation.


## Continuation record — Supabase least-privilege review (2026-10-29)

- PR #112 merged as `e5372e6c23120929d7df20c1f6c66649e0675020`; Render frontend deployment `dep-dbhiqli9lscs739otr40` and API deployment `dep-dbhiqli9lscs739otqrg` both report this SHA as live. Drizzle migration ID 23 is recorded in production.
- Post-deploy read-only checks confirm `anon` and `authenticated` can no longer EXECUTE `public.rls_auto_enable()` (`postgres` can still execute it), and no matching TRUNCATE/REFERENCES/TRIGGER/MAINTAIN table grants remain for those generic roles in `public`.
- The Supabase security advisor now reports the informational RLS-enabled-without-policy finding on 32 tables only; the two SECURITY DEFINER execution warnings are gone. This is a least-privilege hardening change, not a redesign of RLS. Do not add broad policies solely to silence the informational finding; authenticated API routes enforce business scope.


## Continuation record — inventory photo upload reliability (2026-10-29)

- Read-only Supabase inspection confirms `inventory-images` exists, is private, allows JPEG only, and enforces a 204800-byte limit. Its current object count is zero; no production upload was attempted. The `profile-avatars` bucket remains private and contains one object.
- Source review found that the inventory upload endpoint could persist an object path and return HTTP 200 even when generating the private signed preview URL failed; the UI client accepted any 2xx response. This could make a saved photo appear to have uploaded successfully while no displayable URL was returned.
- PR #113 merged as `9a3cce6159cc35b81878c4ea2dccd7c782db7ef2` after all required CI checks passed, including production Docker image build. It changes uploads to a stable per-business/product object path, requires a signed preview URL before reporting success or saving a new path, attempts safe cleanup of unused/replaced objects, and adds tests for object path ownership and signed URL normalization. Both Render services were subsequently verified live on the application-code commit; authenticated production upload/replace/reload checks remain pending.
- Render log retrieval was attempted but the log service returned 503, so no historical inventory upload failure was attributed to a specific runtime error. Do not guess the production cause; verify with a signed-in retry after deployment and inspect logs when available.


## Continuation record — release and QA reconciliation (2026-10-29, current verification)

- Current GitHub `main` is `b592a7f83d5b7bfc4e1cf4b9cbcdf0551cbc1915`. PR #113 (inventory image reliability) and PR #58 (historical 2026-10-24 QA audit) are merged; PR #114 reconciled `docs/engineering/FEATURE_AUDIT.md`.
- Render frontend deployment `dep-dbhiv2s9v7es73bc8og0` and API deployment `dep-dbhiv34t50us738qm5jg` both report `b592a7f83d5b7bfc4e1cf4b9cbcdf0551cbc1915` live. The inventory application-code commit `9a3cce6159cc35b81878c4ea2dccd7c782db7ef2` was confirmed live on both services before the later documentation-only commits.
- PR #113 passed Work Management Build Checks and Backend CI, including typechecks, frontend build, API/smoke tests, backend build, fresh-database migration validation, health check, and production Docker image build. This establishes CI and release evidence, not an authenticated inventory photo workflow.
- Supabase checks from the previous continuation verified migration ID 23 and the least-privilege grant changes. No production customer/business records were created or changed for this reconciliation.
- PR #58's audit findings have been preserved as a historical snapshot. Current open validation work includes authenticated inventory image upload/replace/reload and boundary/negative tests; Investment Planner and Savings Tracker authenticated workflows; CRM CRUD/photo/tenant isolation; Work Management tasks/projects/meetings and Visual Assistant signed-in checks; timezone/reminder and email delivery verification; responsive/browser interaction coverage; safe production verification script execution; OpenAPI contract discipline; Redis degradation monitoring; and the manual regression matrix.
- Access limitation: no authenticated production browser/session was available to this engineering workflow. Do not create production test data or claim signed-in E2E checks passed. Use an authorized account/session for these workflows or run equivalent isolated staging tests first.
- Next execution order: (1) establish isolated automated browser/API tests for the high-risk upload and business-isolation paths, (2) run non-destructive authenticated smoke checks when a legitimate session is available, (3) audit/close the CRM and Investment/Savings gaps, (4) continue the grouped navigation/Visual Assistant/Work Management acceptance matrix, and (5) maintain this SSOT and the feature register with exact evidence.


## Continuation record — CRM photo reliability (2026-10-29)

- Source review of `artifacts/api-server/src/routes/crm.ts` found that CRM photo upload saved the new object path to the customer row before confirming the private signed preview could be generated. A subsequent signing failure could make the successful upload response contain a null avatar URL.
- Branch `fix/crm-photo-signed-preview-reliability` now verifies a signed URL before changing `customers.avatarUrl`, attempts to remove only the newly uploaded object if signing fails, preserves the existing photo on that failure, and returns the already-verified URL for the successful upload response. Helper tests cover signed URL normalization/missing URL and exact business/customer path ownership.
- This is a code-level reliability fix, not authenticated E2E proof. Keep customer photo upload/replace/reload/remove, invalid MIME/size, role authorization and cross-business denial unverified until exercised with isolated test data or an authorized session. No production customer data or Storage objects were modified.


## Continuation record — appearance and inventory/daily-sales consistency (2026-10-29)

- Source inspection found the Settings → Appearance cards only changed local React state and did not apply a theme; the UI itself stated that theme switching was not wired up. Branch fix/appearance-and-inventory-sales-consistency applies the root dark class, persists light/dark/system in device-local storage, and follows OS theme changes while system is selected. CI/deployment and browser persistence tests are pending.
- Daily Sales & Expense Book already loads inventory products and the backend transaction can atomically save a product-linked sale, decrement product quantity, insert an inventory movement and create the ledger entry. The audit found a currency mismatch risk: inventory permits GMD/NGN/USD but daily-ledger input and summary calculations are GMD-only, and the UI could offer non-GMD inventory products. The branch filters linked sales to GMD inventory and rejects any backend currency mismatch. Multi-currency ledger filters and separate per-currency summaries are still not implemented.
- Inventory minus controls create stock movements only; they do not capture a sale amount or revenue. UI copy now says stock removal/adjustment rather than implying a completed sale. Real sales should be entered through Daily Sales & Expense Book, where stock and ledger updates share a database transaction.
- CRM photo reliability PR #116 merged as fb204fba47053acc6b34ae8677e743dca6406fe5; PR-head CI passed. Merged-commit CI and Render deployment still need confirmation. No production records were modified during this continuation.

## Continuation record — calculator and navigation (2026-10-29)

- PR #117 was merged to main as `f0d1881090e279ce051ace7a5ecbb10b36a17b64`; typechecks, frontend build, API tests, fresh database migration validation, health check and Docker build passed. Both Render services are now live on the subsequent release commit `72f098646846c9985be8057aeef6bb0d86c24f3c`, which includes PR #117 and PR #118. PR-head CI passed; main post-merge Docker/browser checks are being checked separately. The fix applies light/dark/system, persists device preference and follows OS changes in system mode; authenticated/browser interaction remains unverified.
- PR #118 merged as `72f098646846c9985be8057aeef6bb0d86c24f3c` and both Render services report it live. The protected `/calculator` page named Smart Calculator is deployed. It has standard safe arithmetic (parser, no `eval`), live result preview, keyboard support, session-only history, and business calculations for gross profit, margin, markup, discounts and percentage tax/charges. It does not write into ledger or business data. Automated validation is pending.
- The same branch repairs navigation: route changes close the mobile drawer; hamburger and mobile logo toggle it; desktop hamburger toggles a collapsible sidebar; selecting a desktop destination returns it to compact mode; expanded state uses the full Kaira Africa logo and labels, collapsed state shows a compact logo and icon-only links. Check route changes, Escape/outside close, keyboard/focus and 320px mobile layouts before release.
- No production business records or Storage objects were modified.


## Release reconciliation — calculator and navigation (2026-10-29)

- Current `main` is `72f098646846c9985be8057aeef6bb0d86c24f3c`. Render frontend deployment `dep-dbhjg0p5efls738tkfm0` and API deployment `dep-dbhjg0p5efls738tkfd0` both report this commit live.
- PR #118 passed PR-head frontend typecheck/build, backend typechecks, API/smoke tests, fresh-database migration validation, server health and production Docker image build. The deployed-browser smoke check passed. Post-merge Docker verification for the latest currency release is still running.
- Smart Calculator route `/calculator` is now in the app and sidebar. Standard mode uses a safe expression parser without `eval`, live preview, keyboard input, copy result and session-only history. Business mode computes gross profit, margin, markup, discounts and tax/charge totals. It does not write to business records.
- Navigation now closes the mobile drawer after route changes and toggles it from the hamburger/logo. Desktop navigation collapses to a compact logo/icon sidebar after destination selection and can be expanded from the header hamburger or logo. Responsive visual interaction still needs a real signed-in device/browser check.


## Continuation record — currency-specific daily sales (2026-10-29)

- PR #121 merged as `3681d354f5685559900aeb96a1f21b3a6a53ece1` and both Render services report this commit live. It implements the next slice for the audited currency mismatch: daily ledger supports GMD/NGN/USD with GMD default, a currency selector scopes entries and summaries, trends/categories, print/CSV and linked inventory product options to one currency, and the API validates currency values and enforces same-currency debt payment allocation.
- Linked product sales preserve the existing transaction that decrements stock, writes an inventory movement and inserts the ledger entry. Product/ledger currency mismatch is rejected server-side. PR-head CI passed, including typechecks/build, API tests, fresh-database migration validation, health check and Docker image build. Post-merge Docker verification is still running; manual authenticated workflows remain required.
- No production business records or Storage objects were modified.


## Release reconciliation — multi-currency daily ledger (2026-10-29)

- Current `main` is `3681d354f5685559900aeb96a1f21b3a6a53ece1`. Render frontend `dep-dbhjm1favr4c739u833g` and API `dep-dbhjm1favr4c739u82r0` both report this SHA live.
- PR #121 passed PR-head typechecks, frontend build, API tests, fresh-database migration validation, health check and production Docker image build. Post-merge Docker verification remains in progress; deployed splash/onboarding browser smoke passed.
- Daily ledger supports GMD/NGN/USD with GMD default. The selected currency scopes entries, summaries, debt totals, trends/categories, print/CSV, and available inventory products. Debt payment allocations match currency; linked sales keep stock, movement and ledger writes transactional. Authenticated end-to-end tests and tenant-isolation checks remain outstanding.
- No production business records or Storage objects were modified.


## QA continuation — photo safety and financial invariants (2026-10-29)

Historical baseline: application-code commit 74c39e0a6db676a00511efe0460d395ffad3c1c3 was live after PRs #123–#129. It is superseded by the latest QA continuation below, which includes currency/photo/print and test-harness changes.

- **Photo safety:** PR #123 validates canonical Base64, file signatures, supported formats and exact CRM (2 MB) / inventory (200 KB) boundaries. PR #126 restricts private object paths and validates CRM/inventory paths before signing or cleanup. These are unit-level guarantees; signed-in upload/replace/reload/remove and private-object access still require E2E tests.
- **Anonymous access:** PRs #124–#125 added read-only anonymous probes. Live workflow [40878832914](https://github.com/RoyalFinTech/Kaira-Africa/actions/runs/40878832914) passed with HTTP 401 for auth/me, CRM customers, inventory products, investment plans, savings overview and daily ledger. This does not prove cross-business isolation for authenticated users.
- **Investment Planner:** PR #127 extracts and tests money validation (planned costs, expected revenue/profit bounds, zero/negative values and safe integer limits). Signed-in plan creation, daily recording, currency/business isolation and exports remain NOT VERIFIED.
- **Daily Ledger:** PR #128 validates debt allocation inputs/aggregate totals and adds tests for oldest-first allocation, exact payoff, overpayment and malformed amounts. Signed-in payment allocation, stock/ledger transaction behavior, cross-currency rejection and export behavior remain NOT VERIFIED.
- **Savings:** PR #129 guards cumulative savings balance overflow. The agreed business rule remains: goal withdrawals draw only from that goal; unassigned withdrawals draw only from the unassigned balance in the same currency; advisory transaction locks serialize withdrawals per pool. Concurrent withdrawal, currency/business isolation and signed-in persistence tests remain NOT VERIFIED.
- **Production safety:** No customer records, financial entries or Storage objects were created or mutated for QA. Read-only checks found the CRM, inventory, investment and savings tables empty; the profile-avatar bucket had one existing object.
- **Remaining release gate:** obtain an authorized signed-in test session or isolated staging identities and execute CRUD, photo lifecycle, tenant isolation, multi-currency/stock/debt, investment/savings concurrency, and print/CSV/PDF checks. Do not promote features from “implemented in code” to “E2E verified” before those checks.

## Continuation record — latest deployed UI QA and release (2026-10-29 20:20 UTC)

- Current GitHub main is 760c6b0a4933576f6972454747a42f22851f0a11. Render frontend and API are both live on that exact commit.
- Merged changes after the earlier 74c39e0 baseline: PR #132 private-photo reliability/security; PR #139/#140 money input formatting, currency flags, inventory print photos and daily-sales photo preview; PR #141 custom inventory category cleanup; PR #142 exact signed-photo bucket validation; PR #143–#145 corrected visible-flag and Savings-mode smoke assertions; PR #146 bounded print image decoding; PR #147 persistent browser print instrumentation.
- Backend CI 40947742617 passed typechecks/build/API tests, fresh-DB migration validation, health check and Docker image build. Deployed-browser smoke 40947742624 passed against the live frontend, including branding/onboarding timing, desktop/mobile responsive checks, PIN/profile UI, CRM and inventory fixture flows, currency flags, Savings goal/record modes, receipt sample print, navigation, profile recovery, dashboard period selection, mobile ledger navigation and transaction CSV export.
- **Interpretation limit:** the browser suite intercepts app API calls with test fixtures. It verifies deployed UI behavior and print/export client flows, but does not prove authenticated production CRUD, persistent uploads, real Storage access or cross-business isolation. No production business records or Storage objects were created/modified.
- Read-only Supabase verification: drizzle.__drizzle_migrations has 23 records (max ID 23); public.rls_auto_enable() is not executable by anon/authenticated and remains executable by postgres; unsafe generic table grants for anon/authenticated count 0. Private buckets remain: inventory-images JPEG-only/200 KB/0 objects; customer-photos JPEG/PNG/WebP/2 MB/0 objects; profile-avatars JPEG/PNG/WebP/2 MB/1 pre-existing object.
- The live API anonymous-access smoke still passes HTTP 401 for auth/CRM/inventory/investment/savings/ledger endpoints. This is not tenant-isolation evidence.
- Remaining release gates: authenticated or isolated-staging CRM/customer/photo persistence and tenant isolation; real inventory photo lifecycle; multi-currency ledger/debt/stock atomicity; investment/savings CRUD and concurrent withdrawals; authenticated print/PDF/CSV output. Also still open: OpenAPI contract discipline, Redis degradation monitoring, manual regression matrix, web push, paid entitlements, proposals/quotations and automation. Keep all of these explicitly NOT VERIFIED/NOT IMPLEMENTED until evidence exists.



## Current continuation record — latest production release and business referrals (2026-11-03)

- Verified main baseline: 07c7f63a3b9e1df1c01d38da2487d6a07b784aaa. This is newer than all earlier historical baselines above.
- PR #172 merged as c71a2fdbe6129ee895212bf98539098b7c7dfc1f: official Kaira logo on the public team invitation page, correction to invitee phone/PIN continuation, expiry/resend roster consistency and migration 0024 removing the joined_at default. Workspace/Backend CI passed; frontend/API/admin Render services were verified Live on this commit. Supabase confirmed migration 0024 and team_members.joined_at nullable/no default.
- PR #173 merged as 07c7f63a3b9e1df1c01d38da2487d6a07b784aaa: responsive mobile header, dashboard welcome and quick actions, calculator metric cards and discount/tax layout. Workspace and Backend CI including production Docker build passed. All three Render services were verified Live on this SHA. Physical device screenshots at 320/360/390/430px, tablet and desktop remain NOT VERIFIED.
- Read-only Supabase checkpoint before referral work: Drizzle migration ledger count 25, max ID 25 (through 0024); public.businesses count 2; RLS enabled; anon and authenticated have no direct SELECT or INSERT privileges on public.businesses.
- PR #174 merged/deployed as 73f5ba1d3af5e4fcb31b53574465dc2bec9a4586. Final PR head 1ef0cdab662517d39fd6e8a3a8806a7a45c4cfe2; Work Management Build Checks 41714635692 and Backend CI 41714635727 passed. The release adds stable business referral codes, owner-only /referrals page, onboarding attribution, static route entry and migration 0025. This is B2B referral only, not a team invite.
- Referral scope is business-to-business only. It gives a business owner a permanent KAI- code and a branded Refer a Business page, captures ?ref= through onboarding, and records the referring business on a newly created business. It never creates a team member, grants access to another business, or exposes customer/financial records.
- Historical pre-deployment note: migration 0025 was pending when this earlier section was written. It is now applied and production-verified; see the latest release checkpoint below. Never print actual production codes or create production test businesses.
- No referral reward balances, payouts, commissions or paid-feature unlocks are active. Treat all rewards as future product policy.
- Full current handover and next-chat prompt: docs/engineering/2026-11-03-KAIRA-AFRICA-CONTINUATION-HANDOVER.md. Keep all status wording evidence-based; CI, deployment, authenticated E2E and physical device visual testing are separate acceptance gates.


- PR #174 static deep-link audit: added /referrals to artifacts/kaira-africa/scripts/generate-spa-routes.mjs because Render uses an explicit static SPA entry list. Direct load and browser refresh require the generated /referrals/index.html. Commit 4a9172820054f63342907cce2dd394d6d29cb082; previous referral CI runs are superseded.


## Production verification — referral release and next active PR (2026-11-03)

- Current main after PR #176: 3c0a73fea6ce4372773b45e73f8746e31859e478.
- PR #174 merged and deployed. API/frontend/admin services are live on the exact SHA. API startup logged successful migrations. Supabase ledger count 26/max 26.
- Migration 0025 is verified: two businesses, two non-null distinct codes, zero missing; unique referral-code index, referred-by index and self-FK exist. Businesses RLS is enabled; anon/authenticated direct SELECT/INSERT privileges remain false. Attributed-business count is zero. No real referral code was output.
- Frontend and admin static sites each generated 35 SPA entry routes, including /referrals.
- PR #176 is now merged as 3c0a73fea6ce4372773b45e73f8746e31859e478. Workspace Build Checks 41715633932 and Backend CI 41715633934 passed, including Docker. All three Render services are Live on 3c0a73f. Desktop install card now remains visible at the right edge without beforeinstallprompt and shows manual browser instructions; physical device testing remains outstanding.
- Remaining: finish/merge PR #176 only after exact-head CI passes, verify Render deploy, and physically test desktop/mobile install behavior. Controlled staging referral E2E still required.
- Main branch protection was previously observed as false through the branch API; app permissions could not read admin branch-protection settings. Recheck. Recommend requiring PR review, both CI workflows and blocking force pushes; do not claim protection is enabled until verified.


## Latest production checkpoint — referral and PWA releases (2026-11-03)

- Current GitHub main: 3c0a73fea6ce4372773b45e73f8746e31859e478.
- PR #174 business referrals merged/deployed as 73f5ba1; migration 0025 is applied. Two existing business rows have two distinct non-null referral codes, no missing codes; unique/referrer indexes and FK are present; businesses RLS remains enabled and anon/authenticated direct SELECT/INSERT privileges remain false. Attributed business count remains zero; no production referral test records were added.
- PR #176 desktop PWA guidance merged as 3c0a73f. Exact-head Workspace run 41715633932 and Backend CI run 41715633934 passed, including Docker. All three Render services are verified Live on 3c0a73f:
  - API dep-dbl4iqivcj2c7383dhu0
  - Frontend dep-dbl4iqivcj2c7383dib0
  - Admin dep-dbl4iqivcj2c7383di70
- Physical browser/device testing remains outstanding: desktop native and no-native install-event cases, right-edge placement, manual help, standalone/dismissed; iOS/Android install; mobile widths and nav.
- PR #177 was based on the pre-PWA main and became unmergeable; replace it with the fresh docs reconciliation PR based on main 3c0a73f.


## Latest repository/deployment SHA — 2026-11-03 20:58 UTC

- Latest GitHub main: 61eb8e53a02035a809cd9b2e4e1b16f6ac2e627b. This is the docs-only reconciliation commit after the last application-code release.
- Last application-code release: 3c0a73fea6ce4372773b45e73f8746e31859e478 (PR #176 desktop PWA guidance). The referral feature release was 73f5ba1 (PR #174).
- All three Render services were subsequently verified Live on the latest main/docs commit 61eb8e5:
  - API dep-dbl4l0p42hec73c7qveg
  - Frontend dep-dbl4l1142hec73c7qvr0
  - Admin dep-dbl4l0p42hec73c7qvn0
- Supabase latest verified schema remains migration ledger 26/max ID 26, with migration 0025 applied. No database migration was part of PR #176 or the documentation-only PRs.
- Outstanding: physical browser/device acceptance for PWA, authenticated staged referral onboarding/count attribution, plus the complete roadmap in the continuation handover/FEATURE_AUDIT.md.


## Current continuation checkpoint — 2026-11-04 (supersedes older baseline values above)

- Current GitHub `main` at the start of this continuation: `dd29ae76bbd035938626979daaaf397be86b204d` (docs-only release reconciliation commit).
- All three Render services are verified `live` on that exact SHA:
  - API `srv-da6fnem7bikc738ekde0`, deployment `dep-dbl4n2c9v7es73aud6vg`
  - Frontend `srv-db257gjbc2fs73f9nsj0`, deployment `dep-dbl4n2c9v7es73aud78g`
  - Admin static `srv-dbg86rmk1f9s73bkkev0`, deployment `dep-dbl4n2c9v7es73aud7e0`
- The last application-code release before this docs-only SHA remains `3c0a73fea6ce4372773b45e73f8746e31859e478` (PR #176 desktop PWA install guidance). PR #174 referral links, PR #172 invite branding/PIN continuation and PR #173 mobile responsive fixes are included in production main history.
- Supabase project `gofoibbvxnhqzqwrpcbx` / `eu-west-1`: read-only Drizzle ledger query confirms migration IDs 23, 24, 25 and 26 exist. Businesses: 2 records, 2 non-null referral codes, 2 distinct codes, 0 attributed business rows. Never reveal the actual codes. Migration 0025 FK and unique/referrer indexes are present. `businesses` RLS is enabled; anon/authenticated direct SELECT and INSERT privileges are false.
- Referral implementation is ALREADY BUILT and DEPLOYED from PR #174 (`73f5ba1d3af5e4fcb31b53574465dc2bec9a4586`): owner-only `/referrals`, Sidebar GROWTH / “Refer a Business”, branded Kaira green/gold page with existing KairaLogo, permanent unique business code, copy and prefilled WhatsApp share, count, `/?ref=CODE` capture, sessionStorage handoff through signup/login and new-business onboarding, and `referred_by_business_id` attribution at business creation. Mobile More opens the same Sidebar drawer. This is business-to-business only, not team invitations; referral creates no team member and grants no access to another business.
- The referral page explicitly states that rewards are not active. No commission, points, payout, paid feature entitlement or automatic bonus is implemented or promised.
- Code audit confirms owner-only `GET /businesses/me/referral`; new workspace creation accepts an optional `x-kaira-referral-code` and validates/records attribution in the same transaction. Invalid/unknown code can be removed from onboarding to continue without attribution; self-referral is rejected.
- Current remaining referral acceptance gap: no controlled two-business authenticated E2E has been performed. Test only in isolated staging/with two consenting controlled test identities: owner link copy/share, direct route refresh, anonymous 401, manager/staff 403, signup/login referral retention, referred business attribution and count increment, new code generation for the referred business, invalid/unknown code, self-referral, stale/sessionStorage behavior, existing business membership rejection, and no team/data leakage. Do NOT create production referral businesses or output production referral codes.
- Additional integrity finding in this continuation: `createBusinessForUser` checked `users.business_id` inside a transaction but did not lock that user row. Two concurrent onboarding submissions could both see NULL and insert separate business rows for one user. Branch `fix/business-onboarding-serialization` adds `SELECT ... FOR UPDATE` to serialize workspace creation per user. At the time this handover is authored, the change is pending PR/CI and is NOT yet merged/deployed; verify latest branch/PR status before proceeding.
- PR #176 also makes the desktop PWA install guidance card available when `beforeinstallprompt` is absent, aligned at the right edge with browser-menu help. Do not mark device acceptance complete: physical desktop, Android Chrome, iOS Safari, standalone/dismissal, service worker and responsive viewport tests remain NOT VERIFIED.
- Latest visual mobile patch PR #173 is deployed: one mobile header control, wrapping dashboard welcome and quick actions, responsive calculator metrics and long-value handling. No physical screenshot evidence exists for 320/360/390/430px, tablet or desktop.
- The owner referral page should be described as implemented/deployed, not “to be created.” The next work is to validate its complete signup attribution safely, not duplicate its UI.



## Post-merge release verification — PR #180 (2026-11-04 11:04 UTC)

- PR #180 merged as `0835684f2158cb0624ccd43c8063dd9ec42646fe`.
- Exact-head Work Management Build Checks run `41817865954` passed; exact-head Backend CI run `41817865764` passed, including API/frontend typechecks, API tests, fresh migration validation, health smoke and production Docker image build.
- The code change adds a `FOR UPDATE` row lock to the current user's `users` record inside `createBusinessForUser`, serializing business workspace creation so concurrent onboarding requests cannot both observe a NULL business association.
- No database schema migration was added. Render API, frontend and admin static services all verified Live on `0835684`:
  - API `dep-dblh1iflk1mc73euq6hg`
  - Frontend `dep-dblh1iflk1mc73euq6u0`
  - Admin `dep-dblh1iflk1mc73euq6q0`
- API deployment log: “Migrations applied successfully.” New instance started and `/ready` returned HTTP 200. Supabase data was not modified by this code-only release.
- Current main at this checkpoint: `0835684f2158cb0624ccd43c8063dd9ec42646fe`. The referral feature remains implemented/deployed via PR #174. Its authenticated two-business E2E remains outstanding and requires isolated staging.


## Current engineering checkpoint — 2026-11-04 (supersedes older SHA snapshots)

- Latest verified `main`: `07cc2aa5a8b80c29677e1534d2923261b48270ef` (docs reconciliation). Last application-code release is PR #180 merge `0835684f2158cb0624ccd43c8063dd9ec42646fe`.
- All Render services were read from their latest deploy records and are Live on the current main SHA: API `dep-dblh3hdckfvc73fhqnm0`, frontend `dep-dblh3hdckfvc73fhqnug`, admin static `dep-dblh3hdckfvc73fhqo3g`.
- PR #174 business-to-business referrals is already implemented/deployed: owner-only `/referrals`, Sidebar GROWTH > Refer a Business, permanent business-specific link, copy/WhatsApp, onboarding attribution and count. This is separate from team invitations; rewards/payouts/paid-feature access are future-only.
- Read-only Supabase verification: migration ledger 26/max ID 26; two businesses; two non-null distinct referral codes; zero attributed business rows; `businesses` RLS enabled; direct anon/authenticated SELECT/INSERT denied; referral indexes and self-FK present. Do not reveal actual codes.
- No separate staging project or Supabase development branch was available; only the Kaira Africa project was listed and `list_branches` returned none. Referral and invitation E2E must wait for approved isolated staging or authorized controlled test identities. Never synthesize production businesses/referrals.
- Security advisor snapshot: 33 INFO `rls_enabled_no_policy` findings. This is not a reason to grant broad Data API access: generic anon/authenticated business table SELECT/INSERT are denied and app access is through the trusted API. Review each table's actual API access model before changing RLS.
- Performance advisor snapshot: 26 INFO unindexed-FK findings and 30 unused-index findings. Review query workload and FK operations before adding/removing indexes; no bulk index changes.
- PR #163 was closed as superseded. Current main's live smoke script already navigates to Transactions in the SPA session instead of full-page navigation that would relock the visual PIN session.
- Full remaining roadmap and acceptance requirements remain in the phase register and FEATURE_AUDIT.md. Keep CI/deployment/authenticated E2E/physical device acceptance distinct.

---

## Release and QA addendum — 2026-11-04 (PR #183)

### Superseding release checkpoint
- Main before this documentation-only reconciliation: 6062488e696535cff1f30fa4a0f19b3fae111b62.
- PR #183 merged as 6062488e696535cff1f30fa4a0f19b3fae111b62; test/CI-only. The last application-runtime release is PR #180, 0835684f2158cb0624ccd43c8063dd9ec42646fe.
- Required CI: Backend CI 41828303516 SUCCESS; Work Management Build Checks 41828303519 SUCCESS.
- Backend CI ran 71 API tests: 71 passed, 0 failed, 0 skipped. The database-backed cases ran against the fresh disposable PostgreSQL database after migrations; they were not skipped.
- The same Backend CI run passed shared/API/frontend typechecks, builds, fresh migration validation, /health smoke and production Docker image build.
- Render API dep-dbli6vivcj2c738pbkbg, frontend dep-dbli6vivcj2c738pbkp0 and admin dep-dbli6vivcj2c738pbkl0 are each verified Live on 6062488e696535cff1f30fa4a0f19b3fae111b62.
- Supabase production Drizzle ledger remains 26/max ID 26. No production migration or production record was changed for PR #183.

### New database acceptance tests
PR #183 added opt-in PostgreSQL tests for:
1. Eight concurrent createBusinessForUser calls for one user produce one business and seven existing-business conflicts, with the user's business association matching that sole business.
2. Referral creation creates an independently owned business with its own unique referral code, links the referring business through referred_by_business_id, increments the attribution count, and does not create team membership for the referred user.
3. An unknown referral code is rejected and leaves no new business or user/business association after transaction rollback.

These tests provide database/repository-level regression evidence for onboarding serialization and referral independence. They do not prove authenticated UI flow, full tenant isolation across business data APIs or device behavior.

### Current acceptance status and guardrails
- Referral feature: IMPLEMENTED IN CODE + CI DATABASE ACCEPTANCE PASSED + DEPLOYED; AUTHENTICATED UI/ROLE/LOGIN-RETENTION/HTTP TENANT-ISOLATION E2E NOT VERIFIED.
- Team invitations: IMPLEMENTED IN CODE; controlled authenticated OTP/PIN, invited-phone, expiry/revoke/resend/one-time/cross-business and real SMS/SMTP delivery acceptance NOT VERIFIED.
- PWA/mobile: implemented changes deployed; physical Android/iOS/desktop install, service-worker and 320/360/390/430 px/tablet/desktop acceptance NOT VERIFIED.
- The connected Supabase project has no development branches. No isolated staging project or staging identities were available for this pass. All user, business, referral, invitation, financial and Storage write tests must remain off production.
- Production referral checkpoint remains 2 businesses, 2 distinct referral codes, 0 attributed businesses. Do not reveal code values and do not create production test referrals.
- Keep CI passed, Render Live, migrations verified, authenticated E2E passed and physical device tested as separate statuses. All other roadmap features and acceptance gaps remain in the feature audit; this addendum does not close or remove them.


---

## Release and QA addendum — 2026-11-04 (PR #185)

- Current main: `276e9b371bdb9641b47932bc808f77e96c03b8b4`. PR #185 merged as that squash SHA; final PR head was `d95560eb0a1259398fd203e5ac4e7e7bc73e5709`.
- PR #185 changed only `artifacts/api-server/test/business-onboarding-db.test.ts` and `.github/workflows/live-api-access-smoke.yml`; no runtime source, OpenAPI, generated artifacts or database migration changed. Last application-code release remains PR #180 `0835684f2158cb0624ccd43c8063dd9ec42646fe`.
- Backend CI `41835886367` SUCCESS and Work Management Build Checks `41835886321` SUCCESS on the exact PR head. Backend CI passed shared/API/frontend typechecks; frontend/API builds; fresh disposable PostgreSQL migrations; 71 API tests (71 passed, 0 failed, 0 skipped); API health smoke; and production Docker image build. The DB referral test now includes self-referral and already-associated-account rejection assertions.
- New anonymous live API smoke probe for `GET /api/businesses/me/referral` expects HTTP 401 and is configured in the main-push/scheduled/manual workflow. The push-triggered workflow result was not independently exposed/retrieved here; no matching post-deploy request log was observed. Treat live anonymous 401 as NOT VERIFIED until a run or request evidence is inspected.
- All Render services are verified `live` on exact SHA `276e9b371bdb9641b47932bc808f77e96c03b8b4`: API deploy `dep-dblivk5ckfvc73fkd9h0`, frontend deploy `dep-dblivk5ckfvc73fkd9pg`, admin deploy `dep-dblivk5ckfvc73fkd9ug`. API logs show Redis connected and `/ready` HTTP 200. No post-deployment HTTP 500/502/503 request entries were returned by the checked window.
- Supabase Drizzle ledger remains 26/max ID 26; there was no migration. No production test records were created/changed. The read-only business count remains 2, 2 distinct codes present, zero referred businesses; do not reveal referral codes.
- No Supabase staging branch exists. A branch-creation request hit Supabase's cost-confirmation gate and created nothing. Obtain the user's explicit approval to the quoted cost before creating any branch/project; no production data may be used for E2E.
- All 33 public tables have RLS enabled; the checked table-grant query returned no generic table privileges to `anon`, `authenticated` or `PUBLIC`. Do not broaden Data API privileges to clear the informational no-policy advisor warnings.
- Still NOT VERIFIED: authenticated referral page/owner 200/manager-staff 403/live anonymous 401/signup retention/two-business attribution and count/tenant isolation; team invitation database lifecycle/real OTP-PIN and SMS-SMTP delivery; physical PWA install/service worker and responsive viewport QA. Continue the complete feature audit without dropping requirements.



---

## Release and QA addendum — 2026-11-04 (PR #187 team invitations)

- Current GitHub main: `0e920c77450f56db657d8127cf539d09fcecb01b`; PR #187 merged as this squash SHA (PR head `45d3469a64bcb66ffcc045ea71800bfd9f487b64`).
- PR #187 adds only `artifacts/api-server/test/team-invitations-db.test.ts`. No runtime source, OpenAPI/generated artifact, schema or migration changed; last runtime code release remains PR #180 `0835684f2158cb0624ccd43c8063dd9ec42646fe`.
- Backend CI `41837224773` SUCCESS; Work Management Build Checks `41837224553` SUCCESS. Backend CI passed typechecks/builds, fresh disposable PostgreSQL migrations, 75 API tests (75 pass, 0 fail, 0 skipped), API health smoke and production Docker image build. Work Management workspace typecheck/build/API tests passed.
- Four new DB invitation tests passed: wrong invited phone does not consume invite, valid phone accepts once, expired/revoked invites cannot be accepted, resend rotates token hash and invalidates old link, and a user already attached to another business cannot join the inviting business. The cross-business case is the fourth test; resend is third.
- This is database/repository acceptance only, not real OTP/PIN session E2E or SMS/SMTP provider delivery.
- All three Render services are live on the exact SHA: API `dep-dblj3ilbedkc73ad9hn0`, frontend `dep-dblj3ilbedkc73ad9i40`, admin `dep-dblj3ilbedkc73ad9i00`. Log retrieval was intermittently unavailable in the final check; do not claim an independently observed post-PR #187 `/ready` 200 from those logs.
- Supabase Drizzle ledger remains 26/max ID 26; PR #187 has no migration. Production businesses remain 2, with 2 referral codes present/distinct and 0 attributed records. No production test records were used.
- No staging Supabase branch exists. Branch creation is gated by Supabase cost confirmation; confirm the correct organization, obtain a current estimate, tell the user the exact price and get explicit approval before creating it.
- Invitation lifecycle DB coverage is improved; real OTP, returning-user PIN continuation, matching invitee identity over actual auth, SMS/SMTP delivery, retry/outbox and browser/device QA remain NOT VERIFIED. All referral UI/role/login-retention/two-business E2E and physical PWA acceptance remain NOT VERIFIED. Preserve all remaining roadmap requirements in the feature audit.



---

## Release and acceptance addendum — 2026-11-04 (PRs #189 and #190)

- Current main before this documentation update: `55399e3af49370305be9b0812643f25c19b55eb6`.
- PR #189 `bc61a4022c3627db592f52c0b53921ce6c6aaf8a` adds actual referral endpoint route/session/RBAC DB acceptance. Backend CI `41840262142` and Work Management `41840262711` passed; API suite 76/76, 0 failed/skipped.
- PR #190 `55399e3af49370305be9b0812643f25c19b55eb6` adds actual team invitation preview/accept HTTP route acceptance against disposable PostgreSQL/Redis. Backend CI `41841318239` and Work Management `41841318308` passed; API suite 77/77, 0 failed/skipped, including fresh migration validation, health smoke and Docker image build.
- PR #189 route test: anonymous/invalid session/unassigned owner 401; manager/staff 403; owner 200 with their own business referral code/summary.
- PR #190 route test: masked invitation preview; invalid token/anonymous rejection; wrong invited-phone 403 without consuming invitation; correct invited-phone session accepts 200; duplicate acceptance 409; manager/staff invitation creation 403. No SMS/SMTP provider was called.
- Correction: the live access-control smoke workflow added by PR #185 **passed** after merge. Run `41836364878`, job `126596191694`, on main SHA `276e9b371bdb9641b47932bc808f77e96c03b8b4`; live health HTTP 200 and all seven anonymous protected endpoint probes returned 401, including `GET /api/businesses/me/referral`. This supersedes earlier notes that said its result was unavailable.
- Render API `dep-dbljg85ckfvc73fl7n4g`, frontend `dep-dbljg85ckfvc73fl7nd0`, admin `dep-dbljg85ckfvc73fl7ni0` are verified live on `55399e3af49370305be9b0812643f25c19b55eb6`.
- Production Drizzle ledger is 26/max ID 26; no migration in either PR. The read-only production aggregate remains 2 businesses, 2 distinct referral codes, 0 attributed referrals. No production test records were created or changed.
- Supabase isolated staging branch cost estimate is US$0.01344/hour; no creation or cost confirmation until explicit user approval. Real OTP/PIN, SMS/SMTP delivery, full browser referral/signup acceptance and physical PWA/device acceptance remain NOT VERIFIED. Preserve all other roadmap items and keep test CI evidence separate from staging acceptance.



---

## Release and QA addendum — 2026-11-04 (PR #192 OTP/PIN route acceptance)

- Current main before this documentation update: `ddd3d0b404a378701c49410d978a89e6b26016ed`. PR #192 merged as that squash SHA (corrected PR head `344311df1208e20c782fa6e6ed376fd580960887`).
- PR #192 adds only `artifacts/api-server/test/auth-otp-pin-route-db.test.ts`; no runtime source, OpenAPI/generated contract, database schema or migration changed.
- Backend CI `41842988171` SUCCESS and Work Management Build Checks `41842988148` SUCCESS on corrected PR head. Backend passed all workspace/API/frontend typechecks/builds, fresh disposable migrations, 78 API tests (78 pass, 0 fail, 0 skip), API health smoke and production Docker image build.
- New test verified HTTP OTP verification using a pre-seeded HMAC-hashed OTP in disposable PostgreSQL; successful verification creates a user/session; first-time PIN creation stores an Argon2id hash; existing PIN change requires current PIN; a PIN-enabled user receives HTTP 409 `pin_login_required` from OTP request without inserting another OTP; bad PIN login fails and correct PIN login creates a session accepted by `/auth/me`.
- The test does not call the SMS provider. It validates verification and PIN routes, not actual OTP sending/carrier delivery.
- All three Render services are Live on exact SHA `ddd3d0b404a378701c49410d978a89e6b26016ed`: API `dep-dbljl8avcj2c738rjh1g`, frontend `dep-dbljl8avcj2c738rjha0`, admin `dep-dbljl8avcj2c738rjhgg`. API startup logged successful migrations, Redis connected and readiness HTTP 200.
- Supabase Drizzle production ledger remains 26/max ID 26; no migration. Business aggregate remains 2 businesses, 2 distinct referral codes, 0 attributed businesses. No production test user, OTP, session or PIN change was performed.
- Real new-user OTP sending and SMS delivery, returning-user PIN browser flow, SMTP invitation delivery, referral browser/signup flow, physical PWA/device acceptance and full remaining roadmap still require their own acceptance evidence. Staging branch estimate is US$0.01344/hour; not provisioned pending explicit user cost approval.



---

## Release and QA addendum — 2026-11-04 (PR #194 OTP security)

- Main: `8711ee8008040479f5ceef2dd418967e3c79011e`; PR #194 changed only `artifacts/api-server/test/auth-otp-pin-route-db.test.ts`, with no runtime/schema/migration change.
- Backend CI `41844754318` and Work Management Build Checks `41844754245` SUCCESS. API suite 78/78; fresh migrations, typechecks/builds, health smoke and production Docker image build passed.
- OTP/PIN CI acceptance now includes expired-code rejection without user creation/consumption, failed-attempt increments and lockout even when a later code is correct; existing OTP verification/session and Argon2id PIN setup/change/login checks remain passing.
- These tests use hashed synthetic OTPs in disposable CI PostgreSQL and make no SMS provider calls.
- All Render services live on the exact SHA: API `dep-dbljqilbedkc73aed64g`, frontend `dep-dbljqilbedkc73aed6d0`, admin `dep-dbljqilbedkc73aed6i0`. API logs show migrations successful, Redis connected and readiness HTTP 200.
- Production Drizzle ledger remains 26/max ID 26; 2 businesses, 2 distinct referral codes, 0 attributed referrals. No production data changed.
- Real SMS/carrier, OTP request delivery, browser PIN recovery, SMTP and physical-device acceptance remain NOT VERIFIED. Staging branch cost estimate US$0.01344/hour remains unapproved. Preserve all remaining roadmap items.



## Current continuation scope — 6 November 2026


A new feature branch `feat/pwa-share-mobile-country-ux` was created from verified main `277d57d6819adc6f6d07259681b867e3ecab68e8`. Current main had no open PRs at inspection; all three Render services were Live on that SHA. This entry records newly requested scope; it is not a claim of implementation or deployment.

Add to the active acceptance register:
- Shareable app URLs: verify root and deep-link destination loading on a second device/browser; correct canonical, Open Graph and Twitter metadata; provide an absolute Kaira preview image; verify crawler-visible metadata separately from browser navigation.
- PWA identity: standard/Apple/maskable icon variants with correct dimensions and MIME types; installed app icon/name on Android, iOS and desktop; safe service-worker cache versioning and update activation.
- Refresh UX: accessible manual refresh and mobile pull-down refresh, query invalidation/refetch, clear progress/error state, no accidental route navigation, no loss of unsaved edits.
- Responsive QA: dashboard, onboarding, forms, navigation, install prompt and cards at 320/360/390/430 px, tablet and desktop.
- Country flags in business onboarding: The Gambia remains default; every option (The Gambia, Senegal, Sierra Leone, Ghana, Nigeria, Kenya, South Africa, Egypt) has its own visible compact SVG flag. This is separate from the Gambian-only +220 phone authentication flow.
- Dashboard imagery: review the existing hero asset and add optimized branded visual assets to meaningful dashboard modules only where they improve understanding; no image should obscure live data or slow first render.

Do not mark these complete until implementation, CI, direct-link/browser checks and supported device checks are evidenced. No-cost branch/PR/CI/local strategy remains in force; no paid staging environment is to be provisioned.


## UX implementation checkpoint — 6 November 2026 (branch only; QA pending)
Branch: `feat/pwa-share-mobile-country-ux`.

Implemented but not yet validated: reusable local SVG country flags in the eight-option business-country selector (Gambia remains default); canonical + Open Graph/Twitter metadata pointing at the verified frontend origin and existing dashboard hero WebP; explicit general/maskable SVG PWA icon declaration using the existing lightweight Kaira mark and a versioned shell cache that precaches the same SVG favicon; header manual refresh and top-edge mobile pull-to-refresh implemented with React Query invalidation, not page reload. PhoneAuthPage's Gambian +220 authentication remains unchanged. No production DB or service changes.

Do not mark these complete until typecheck/build/CI and focused source/browser tests pass. External social preview, recipient navigation, actual PWA install/icon crop, physical pull gesture and responsive device acceptance remain NOT VERIFIED. See continuation handover and FEATURE_AUDIT for acceptance gates.


## Validation checkpoint — 6 November 2026, 20:05 UTC

PR #196 branch `feat/pwa-share-mobile-country-ux`, head `c99f4d6b0c883bde01b5cc1bb8ba20150de97d2d`, has passing GitHub checks on that exact SHA: workspace typecheck/build, backend typecheck + API tests + fresh disposable DB migration check, Docker image build (no push), and Work Management Build Checks. Source review corrected pull-refresh event wiring, added refresh-failure toast, removed duplicate flag rendering, and switched manifest to the lightweight Kaira SVG `any maskable` icon. `robots.txt` permits crawlers and build script creates static HTML entries for app routes. These checks do not verify actual recipient-device navigation, image fetch/format/dimensions, social crawler preview, installed OS icon crop, or physical-device gesture. Render frontend still auto-deploys from `main` and remains on `277d57d6819adc6f6d07259681b867e3ecab68e8`; PR remains draft and no production change was made. Keep all external/device checks NOT VERIFIED.

## Share metadata follow-up — 6 November 2026

PR #196 now points Open Graph/Twitter image metadata to the existing Kaira logo PNG (`/kaira-logo.png`) and declares `image/png`, replacing the WebP dashboard hero to improve compatibility with social preview crawlers. Existing PNG is approximately 1.82 MB and square; a dedicated optimized 1200×630 share card is still desirable. Dimensions, HTTP delivery, crawler fetch, recipient navigation and WhatsApp/Facebook/LinkedIn preview remain NOT VERIFIED. This metadata change does not prove the user's reported destination-link failure is fixed.

## Dedicated social preview asset — 6 November 2026

Added `artifacts/kaira-africa/public/kaira-social-preview.png`, a 1200×630 approximately 757 KB Kaira-branded PNG card. Canonical/OG/Twitter image references now target `/kaira-social-preview.png` and declare `image/png`; this supersedes the interim use of the existing square logo PNG. Generated SPA route shells inherit the root HTML metadata. External HTTP delivery, content-type/cache headers, WhatsApp/Facebook/LinkedIn crawler preview, and real recipient navigation remain NOT VERIFIED; external fetch of the Render asset/root was unavailable in this QA session.

## Referral sharing UX hardening — 6 November 2026

`ReferralsPage.tsx` now offers progressive native Web Share, a dedicated WhatsApp share action, and more resilient clipboard copying (Clipboard API with a selection-based fallback). Native share cancellation is handled without a false error, and copy success/failure is announced accessibly. Commit `da04af83f2036bef8275c2594ab366d57beb197a`; latest CI is pending. Physical-device share-sheet/WhatsApp/clipboard behavior is not yet verified.
Clipboard fallback cleanup was tightened in `b87a01663aa2c14d9a3188ddd7c6dc08661f9880` and `c38b52f255e7b437c720e1b833e060af7f6958d6`: focus before selection-copy, guaranteed temporary-element cleanup, and no stale success indicator after a new share attempt. Verify CI against the final PR head.
Referral attribution now replaces a stale pending code when a new valid referral URL is explicitly opened (`b431ef2ad450e61f4ced36694f6042c9b87d853a`). This avoids attributing a later signup to an earlier abandoned referral link in the same tab.
PWA shell-cache update (`66a2731a0d5fa5dc9b03bc10c724745331629553`): navigation handler now awaits the cached root-shell response write. This is source-level hardening; offline reload and update lifecycle still require physical-device verification.

## PR #196 follow-up — pull-to-refresh form safety (7 November 2026)

Source review identified that a downward touch beginning inside a form/editable control could trigger the global pull-to-refresh gesture. The gesture now ignores touch starts inside forms, inputs, textareas, selects, contenteditable regions, textbox roles, and opt-out data-no-pull-refresh elements. This is intended to avoid refetching while a user is editing locally managed form state. The explicit header refresh remains an intentional user action. Exact-head CI and real-device gesture testing are required before release.
## PWA install icon compatibility — 7 November 2026

PR #196 now includes 192×192 and 512×512 PNG install icons with accurate sizes and image/png MIME types, plus a separate padded 512×512 maskable SVG and a scalable general SVG fallback. The service worker shell cache was versioned to v5 and precaches the icon assets. PNG header dimensions and manifest JSON were checked from the repository. Browser installability, actual OS icon selection/cropping, public HTTP delivery and Android/iOS/desktop installation remain NOT VERIFIED until deployed/device acceptance.
## PWA asset build gate — 7 November 2026

Added scripts/verify-pwa-assets.mjs to the frontend build. The script validates manifest JSON, exact 192×192/512×512 PNG dimensions and MIME/purpose declarations, the separate maskable SVG, the 1200×630 social card and size ceiling, and service-worker precache/version references. The package build now runs this verifier after static route generation. Treat this as a build-time regression guard; only the latest-head CI result can confirm it passes.
## Latest-head CI verification — 7 November 2026

PR #196 head `7f8aa484891feef21b9fefddb38b92eb1e1efdef` has now passed both required GitHub workflows: Backend CI run `42357883459` (including shared/API/frontend typechecks, frontend build and PWA asset verifier, backend build, fresh database migrations, API unit + PostgreSQL acceptance tests, server health check and Docker image build without push) and Work Management Build Checks run `42357883434`. Automated CI gate is GREEN. Public HTTP/crawler, recipient-device and physical PWA install/refresh acceptance remains open.

## Dedicated admin portal routing and navigation — 27 November 2026 (branch-only)

The Render static site kaira-africa-admin was incorrectly configured to publish the customer frontend output (artifacts/kaira-africa/dist/public built with the default router), so the admin hostname showed the customer experience. The branch feat/dedicated-admin-portal-shell-20261127 introduces an admin-only router selected by the build-time flag VITE_KAIRA_ADMIN_PORTAL=true; at the admin host root it redirects to the administrator login, or to /admin/dashboard for an existing admin token. The normal customer frontend build leaves the flag unset and retains the customer routes.

A shared responsive admin layout now wraps Overview, Platform Records, Analytics, CRM/Customers, Inventory and Daily Ledger. It includes a premium desktop sidebar and mobile hamburger drawer, route selection, Escape/backdrop closing, scroll lock, admin identity and logout. The admin login's return link points to the customer app origin.

**Authentication must remain separate:** the admin system currently authenticates using email/password against admin_users, returning adm_ sessions in admin_sessions. The customer's phone/PIN belongs to customer authentication and is not a valid admin credential. Do not add frontend self-elevation, copy a PIN into an admin password, or issue super_admin access merely from a browser-held customer token. Provision the first admin through a controlled operations/bootstrap procedure with a dedicated admin credential and audit trail.

Release requirement after review/merge: configure VITE_KAIRA_ADMIN_PORTAL=true on Render static service srv-dbg86rmk1f9s73bkkev0 (kaira-africa-admin) only; keep it unset on srv-db257gjbc2fs73f9nsj0 (kaira-africa-frontend). Then deploy and verify both origins and direct-route refreshes. No production environment, DB, or live service changes are included in the branch; PR CI and production browser acceptance remain pending.


## Notification badge freshness — 2 December 2026

- Change: unread notifications are refetched every 15 seconds while the tab is active and on tab focus; the bell link announces the unread count for assistive technology. Removed the delayed bell shake that simulated a new arrival without a new event.
- Scope: in-app unread badge freshness only. This does not implement web-push, SMS/email, top banners, urgent dashboard popups, or admin broadcast messaging.
- Ported from PR #231 onto current main `6d71efae4ef82694c7e619f9fd4f2ab924516167` to avoid merging a branch based on an older commit. Exact-head CI and browser/device acceptance are required before release.

## Scheduled meeting reminders — 2 December 2026

- Ported the pre-start reminder worker from the older PR #230 branch onto current main after reconciling its migration and schema changes. The API checks every 60 seconds for scheduled meetings starting within 15 minutes.
- Creates one in-app reminder for selected active business team members, excluding the creator, inactive members, non-members and cancelled meetings. Messages include the remaining time, meeting-local timezone label and Meetings & Minutes link.
- Delivery is transactional and idempotent using a PostgreSQL advisory lock and a unique key for meeting, recipient and exact scheduled start; rescheduling creates a new key.
- Disposable-PostgreSQL acceptance coverage checks trigger timing, duplicate suppression, rescheduling, cancellation and membership boundaries. This is in-app only, not SMS/email/push or urgent popup delivery.
- Status: MERGED TO MAIN as `36b05f5a62b7c95c1c690bca25c8f3ab6510c141` via PR #235. Backend CI run `46785671998` passed typechecks, frontend/API builds, migration validation, API and PostgreSQL acceptance tests, health check and Docker image build; Work Management Build Checks run `46785671903` passed. Render frontend deploy `dep-dc7n39jbc2fs738em7g0` and API deploy `dep-dc7n39jbc2fs738em77g` are both LIVE on that commit. API logs confirm migration 0027 applied successfully and `/ready` returned HTTP 200 after the new instance started. Controlled signed-in desktop/mobile reminder delivery remains NOT VERIFIED; no synthetic production meeting was created. This slice remains in-app only, not SMS/email/web-push/urgent popup.

## 2 December 2026 — Virtual Assistant workspace, presence tracking and CRM KPI correction

Branch `feat/virtual-assistant-workspace-presence-20261202` extends the existing Kaira work-time tracker rather than introducing a separate attendance system. `/visual-assistant` is being repositioned as a practical Virtual Assistant Workspace (task delivery, projects, scheduling, documents, team communication, client CRM, inventory, reporting and time tracking); AI Reports & Insights remains separate. `/work-time` now sends a heartbeat every 30 seconds only while a user-started session page is visible. Managers can view current-business active team-member sessions through a role-protected presence endpoint. A user is shown Online only when the last heartbeat is within 90 seconds; hidden tabs stop heartbeats and appear Away/offline as the window expires. This is transparent session presence, not screenshots, keylogging, webcam/microphone capture, or a productivity score.

Database/API changes on the branch: migration `0028_work_time_presence_heartbeat.sql`; `work_time_entries.last_heartbeat_at`; user-owned `POST /work/time-entries/:id/heartbeat`; manager-only `GET /work/time-presence` scoped to active members in the authenticated business. A unit test covers the online-window boundary.

Customer-side review found a KPI correctness issue: `/crm/overview` returned at most 100 recent customers and incorrectly used that preview's length/statuses for total/active KPI values. The branch counts all business customers independently and adds a PostgreSQL acceptance test with 101 customers while keeping the preview capped at 100. The previously open PR #203 staff interaction authorization change is already present in current main; do not merge the stale PR separately.

Current status: branch implementation only; exact-head Backend CI and Work Management checks, review, merge, production migration, and Render deploy verification are pending. No production DB writes/config changes or synthetic user activity were performed.

The customer directory page had two more scale/accuracy gaps: active count and revenue were derived from the current 20-row page, and the page had no pagination controls. Branch #239 adds a business-wide summary endpoint (total/active counts plus completed customer-linked revenue by currency) and 20-row pagination with search/status reset. Revenue is not added across unlike currencies. CI and authenticated browser acceptance remain pending.

## Inventory product editing — 2 December 2026

- Added a manager-only, tenant-scoped PATCH for editing product name, SKU, category, unit, reorder threshold, buying cost and selling price.
- Quantity is intentionally excluded from the update payload and must continue through stock movement adjustments, preserving the movement ledger. Currency is immutable after product creation so historic stock value is not silently reinterpreted.
- The inventory screen exposes edit controls on mobile and desktop. Duplicate SKU conflicts and two-decimal monetary precision are validated. PostgreSQL acceptance covers quantity preservation, role restrictions and cross-business isolation.
- Implementation branch: `feat/inventory-product-editing-current-main-20261202`; PR and exact-head CI pending. No production changes or deployment have occurred.

## Virtual Assistant visible online duration — 2 December 2026

- Extends explicit work sessions with `online_seconds`, accumulated only across short (maximum 20-second) visible-tab heartbeat gaps. The global heartbeat component runs across authenticated Kaira app pages, not only the Work Time page, and pauses when the browser tab becomes hidden.
- The manager presence panel displays session elapsed time separately from accumulated visible online time. The 90-second freshness window controls Online/Away status; long heartbeat gaps do not add online seconds. Starting/stopping the timer remains user-controlled. No screenshots, keystrokes, camera, microphone, browser history or covert monitoring.
- Adds migration `0029_work_time_online_seconds.sql`, heartbeat/pause accumulation logic and PostgreSQL route acceptance coverage. Existing sessions start with 0 accumulated online seconds; historical hours are not guessed or backfilled.
- Branch `feat/virtual-assistant-online-duration-current-main-20261202`; exact-head CI/review pending. No production migration or deployment yet.

## Work-time history online-hours display — 2 December 2026

- The Work Time history now displays elapsed session duration and accumulated visible online duration as separate values for each time entry. Staff see their own entries; owner/admin/manager views use the existing business-scoped endpoint and can review team entries.
- This is a presentation-only follow-up to PR #254; no schema or API changes. Branch `feat/work-time-history-online-hours-20261202`; CI/review pending.


## Live branding browser-smoke correction — 2 December 2026

- The post-merge live browser run against main `49d8e2d076ecfc0c16c5f815dd88f549a1a92b94` verified the deployed official PNG asset, splash bundle, PWA manifest/service worker and generated hero assets, then exposed a brittle assertion: Chromium resolved `img.currentSrc` to `/kaira-logo.png` without the historical cache-busting query string.
- Corrected the smoke to assert the stable `/kaira-logo.png` pathname. The independent cache-busted public-asset fetch, PNG signature/dimension checks, browser pixel/layout checks, splash/onboarding checks and runtime-error checks remain intact.
- This is test-only plus documentation; no application runtime, production schema/data, secrets or Render configuration changed. A fresh exact-head CI run and live browser smoke are required before merge/production verification.


## Live branding smoke primary-logo selector correction — 3 December 2026

- After the cache-safe URL correction merged as `4d4adfdf96dab00e116c76bd8cdfee4aa4287e47`, the live browser test reached the current splash bundle and verified the official PNG, PWA contract and hero assets. It then selected the first visible `img[alt="Kaira Africa"]` in the document, which measured 36×36 rather than the intended 220×220 primary splash logo.
- Added explicit `data-kaira-branding="splash"` and `data-kaira-branding="onboarding"` hooks to the primary logo containers and scoped browser assertions to those elements. The 100×50 minimum remains unchanged; the test measures the intended primary logos rather than an unrelated compact logo.
- Test selectors and stable DOM hooks only; no production data/schema changes. Exact-head CI and a fresh live browser smoke are required before merge.

## Customer spend precision hardening — 3 December 2026

- Customer profile spend is returned as exact PostgreSQL BIGINT minor-unit decimal strings, grouped by currency and limited to completed payment transactions for the authenticated business/customer. The browser formats the integer minor units with BigInt rather than converting monetary totals to JavaScript Number.
- Added a PostgreSQL-backed acceptance test using a value larger than Number.MAX_SAFE_INTEGER to guard against silent rounding. No schema migration or production data change is required.
- Follow-up branch `fix/customer-spend-bigint-precision-20261203`; validation and review pending. The earlier PR #255 is not merged; this is a fresh implementation based on current main.


## Live browser smoke navigation correction — 3 December 2026

- The post-merge run on `9385dd60323dadc863e48347d1b41c4b8809782d` passed splash/onboarding branding, PWA assets, PIN setup/update, CRM customer/profile/photo/activity/CSV flows, inventory create/photo/stock movement/currency, mobile navigation/layout, and dashboard analytics-period checks.
- It then failed only in the final protected-dashboard reload assertion because the test reused a page that had intentionally completed the registration flow on `/business-onboarding`; that page correctly had no `/dashboard` anchor. The failure was in test navigation, not an application runtime assertion.
- The smoke now explicitly opens the intercepted PIN login route again, signs in with the visual fixture, confirms the protected dashboard/profile link, and only then performs the full-page reload-to-PIN assertion. It does not use a production account or write production data.
- This is test-only plus documentation. Require exact-head Backend CI, Work Management Build Checks and a fresh main-triggered live browser run before considering the smoke green.


## 3 December 2026 — exact Render commit gate for live browser smoke

- Rebased the useful behavior from stale PR #252 onto current main after merge of PR #262. The workflow now supplies the exact triggering `github.sha` to the live smoke as `KAIRA_EXPECTED_COMMIT`.
- Vite emits `kaira-build.json` from Render's built-in `RENDER_GIT_COMMIT` value. The smoke polls that non-secret public marker and does not proceed to browser checks until the deployed frontend reports the expected commit; timeout is ten minutes.
- The marker publishes only the source commit identifier, not environment variables or secrets. No production records, migrations, authentication configuration or Render service settings are changed. Exact-head CI and a new main-triggered smoke must prove the gate before merge.


## 3 December 2026 — live smoke read-only shell fixture gap

The main-triggered smoke after PR #262 passed the registration/PIN reauthentication and protected-dashboard reload assertion, plus CRM, inventory, mobile navigation/layout, analytics-period and CSV checks. It failed only at the final strict fixture assertion because the authenticated app shell now mounts additional read-only queries (work-time entries, team/invitations, customer summary, investment/savings, reports, activity, AI insights and notification preferences). PR #263 adds deterministic empty responses for this known read-only query set. Unknown endpoints and all unhandled mutations remain failures. The test remains isolated from production data.


## Verified release and security reconciliation — 2026-12-03

- Latest main: `871410bae55a675b7fade000ee4eeb5fd40dfcfd` (PR #264, investment create-action selector correction). Frontend and API Render deployments were both confirmed live on this exact commit.
- Main Backend CI run `47141947114` completed successfully: typecheck/build/test and Docker build jobs passed. Main live browser smoke run `47141947203` completed successfully. The smoke verified splash/onboarding branding, PIN and returning-user lock, CRM create/search/edit/photo/activity/CSV fixture flows, inventory and stock-movement fixture flows, profile/PIN UI, dashboard period control, transaction CSV export, PWA registration/install UI and mobile navigation/layout.
- Browser smoke uses deterministic fixtures for business records. It does not establish authenticated production customer CRUD, tenant isolation, real private-storage upload, real financial writes, real SMS/email delivery, or a real user's spend totals. Authenticated customer/financial E2E remains NOT VERIFIED.
- PR #261's customer spend-summary correction is already in current main; totals are grouped by currency and minor-unit arithmetic uses BigInt. Continue to require real authenticated verification before marking CRM financial behavior complete.
- **Authentication security release blocker:** current main's OTP response still gates development OTP disclosure on the production-mode flag. The hosted API was previously observed logging `NODE_ENV=development`; therefore the Render-hosted runtime may expose `devOtp` in its OTP response while using mock SMS. Treat this as a security issue, not an acceptable production behavior. PR #238 contains the hosted-runtime guard, OTP secret requirement, mock-SMS fail-closed behavior, and safe SMTP failure handling; its exact-head CI passed on its old base, but it is not rebased on current main and must not be merged as-is.
- PR #238 intentionally makes hosted OTP requests fail closed while SMS remains mock. Do not deploy that behavior until real Twilio credentials/provider configuration and required OTP secret are verified in Render, and SMTP is verified before relying on email flows. Never log or copy secret values. Keep this release blocker visible; do not claim SMS/email are live.
- Do not probe OTP by creating production OTP rows or sending test messages without an authorized controlled test account. No production records or environment variables were changed during this audit.
- Next engineering sequence: (1) rebase and review hosted-auth safeguards against current main, preserving meeting/task reminder schedulers; (2) coordinate real SMS/OTP and SMTP configuration before release; (3) add exact-current-main regression tests proving hosted runtime never returns development tokens and mock delivery fails closed; (4) continue authenticated CRM/inventory/finance verification with a controlled account or isolated test environment; (5) maintain mobile and desktop responsive QA.


## Royal FinTech company attribution — 17 December 2026

- Kaira Africa is built by Royal FinTech Company. The shared attribution component is `artifacts/kaira-africa/src/components/common/RoyalFinTechCredit.tsx` and links the visible company name to the official Royal FinTech website (`https://royalfintechwebsite.onrender.com/`) in a new tab with safe `noopener noreferrer` handling.
- Added linked attribution to the customer app shell, returning-user PIN login, phone/OTP login, profile-name/PIN setup, OTP verification, admin login, admin portal layout, password-recovery/reset, splash, onboarding, business onboarding, team invitation, and legal pages.
- Live browser smoke assertions now check the credit/link on splash, onboarding, phone login, admin login, PIN login and the authenticated app shell. Exact production-browser verification remains pending until this change is merged and deployed; the admin static service build also needs deployment verification.
- Status: IMPLEMENTED ON FEATURE BRANCH; NOT YET MERGED OR DEPLOYED. Do not mark production verified until CI passes, all relevant Render services are live on the release commit, and the live smoke workflow passes.


## CRM customer spend currency safety — 17 December 2026

- The customer directory previously rendered a legacy aggregate that sums transaction minor units across currencies, which could misrepresent customers with payments in more than one currency.
- The directory now displays the completed transaction count rather than an ambiguous cross-currency amount. The customer profile's tenant-scoped spend summary continues to show amounts separately by original currency.
- Added PostgreSQL-backed acceptance coverage for completed GMD and USD payments and a pending NGN payment; expected response keeps GMD/USD separate and excludes pending NGN.
- Current branch: `fix/crm-currency-safe-directory-current-main-20261217`, based on release commit `235738793085741f56b0c78470b158757084505c`. Exact-head CI and authenticated desktop/mobile acceptance are pending. No production customer/payment records or database schema changed.


## 2026-12-21 — Theme contrast remediation

A returning-user PIN login screenshot showed the page forcing a light outer background and white card while foreground text followed the active theme. The PIN login surface now uses the shared semantic theme tokens (`background`, `foreground`, `card`, and `card-foreground`) on branch `fix/platform-theme-text-contrast-20261221`. This is a focused correction and remains unverified until exact-head CI and browser checks cover light, dark, and system appearance. Continue auditing other routes for fixed light/dark surfaces paired with theme-responsive text; do not mark the platform-wide contrast audit complete based on this page alone.


## 2026-12-21 — Theme contrast remediation

A returning-user PIN login screenshot showed text with insufficient contrast. Inspection found the saved `kaira-theme` and OS appearance preference were only applied inside `SettingsPage`, so direct entry or reload on auth/public routes could miss the saved/system theme. The remediation centralizes appearance handling in `artifacts/kaira-africa/src/lib/theme.ts`; `App.tsx` initializes it before route rendering, and Settings delegates changes to the same helper. The PIN login surface uses semantic theme tokens, and global CSS aligns native form controls/placeholders with active theme colors. Branch `fix/platform-theme-text-contrast-20261221`, PR #274. No authentication behavior, API, database, migrations, production records, or secrets changed. Re-run exact-head CI after latest commits and complete browser contrast checks across public/auth/app/admin routes in light, dark, and system modes before merge/deploy. Do not mark the platform-wide contrast audit complete until route-by-route checks pass.


## 2026-12-21 — Workspace contrast sweep

The theme contrast work now also updates Dashboard, Work Management, Calendar & Schedule, Visual Assistant, Work Notes, Work Time, Reports, and Notifications. Fixed slate foregrounds on theme-sensitive cards were changed to semantic foreground/muted-foreground tokens; theme-sensitive surfaces now use card/background/muted/border tokens; dynamic notification and report badges have dark-mode text variants. The admin portal's deliberate dark sidebar/light header and dark photographic hero sections were retained after source review. No business logic, API, database, migrations, production records, or secrets changed. Browser-based WCAG contrast and theme-switch checks are still required before merge/deploy.


## 2026-12-21 — Final dark-surface follow-up

Follow-up review found remaining static light gradient hero panels and colored status/error surfaces in Calendar & Schedule, Work Management, Visual Assistant, Work Time, and Work Notes. These now use theme-aware card surfaces or explicit dark variants so semantic foreground text does not sit on a permanently light surface. The earlier exact-head CI success applies to `afc9f119` only; all required checks must run again against the newest PR head. Visual browser checks and WCAG contrast measurement are still release gates.


## 21 December 2026 — PIN contrast production follow-up and next release priorities

- PR #275 (fix/auth: enforce readable contrast on returning-user PIN screen) was merged after exact-head frontend typecheck/build, backend typecheck/build/tests, and Docker image build all passed. Merge commit: 058efc8e1aace3541c8144587d184a83923afd73.
- The targeted PIN page fix removes the entrance opacity animation and applies explicit high-contrast light-surface text, panel, and PIN-cell colors while preserving the existing six-digit PIN and automatic sign-in behavior. Both Render frontend and API deployments were started for this commit; the user subsequently confirmed the PIN screen is fixed on their Android device.
- Treat the returning-user PIN contrast defect as user-confirmed fixed. Do not equate this with completion of the platform-wide light/dark contrast audit; other routes still require systematic mobile/desktop review and WCAG contrast measurements.
- Next engineering priorities: (1) hosted authentication safeguards in PR #272 remain draft and must not be released until OTP/session/password-reset secrets, real Twilio sender/provider and SMTP readiness are verified in Render without exposing values; hosted mock-SMS must fail closed; (2) rebase/revalidate dashboard business-timezone PR #273 against current main and require exact-head CI plus live desktop/mobile checks; (3) reconcile CRM currency-safe PR #268 and staff activity PR #203 with current main and verify tenant-scoped authenticated behavior; (4) continue authenticated inventory/photo/stock and financial-flow verification using a controlled test account, without mutating production customer or financial records.
- At this handover, main is 058efc8e1aace3541c8144587d184a83923afd73. PR #272/#273/#268/#203 are open and based on older main commits; none should be merged blindly. PR #272 has successful checks on its head but remains draft and has explicit provider/secret release blockers. PR #273 is unmergeable against its stale base and its latest backend run was cancelled. PR #268's recorded CI passed on its own stale base; authenticated verification remains outstanding.
- No production secrets, environment variables, database records, or customer/financial data were changed as part of this follow-up.


## 2026-12-22 — Desktop-only data analysis workspaces

The protected routes `/data-intelligence`, `/analytics`, `/reports`, and `/ai-reports` now use a shared desktop-width gate. Below 1024 CSS pixels, the user sees a polite Kaira Africa notice asking them to continue on a desktop or laptop; the analysis page component is not mounted, preventing its queries from running in the mobile layout. The notice confirms that other Kaira features remain available on the current device. Resizing to desktop width reveals the workspace without a new sign-in. Branch `feat/desktop-only-data-intelligence-workspace`, based on `97fa8af1b94a46398c917f3dfdcd4dde928161e1`. Exact-head CI, deployment and browser/device verification remain release gates. This is a viewport-width rule (1024px), not hardware detection.


## 2026-12-22 — Desktop-only data analysis release verified

PR #278 merged as `062606106dfb30b7b8db27f753dcebc3e1ccd8b2`. Exact-head frontend typecheck/build, full workspace typecheck/build/API/PostgreSQL acceptance/health checks, and Docker image build passed. Render frontend deploy `dep-dclfev0u01pc73drqclg` is live on the exact merge SHA. The protected routes `/data-intelligence`, `/analytics`, `/reports`, and `/ai-reports` show a polite desktop/laptop instruction below 1024 CSS px and do not mount their analysis components at those widths. The breakpoint is viewport-based; sufficiently wide tablets can qualify. Signed-in browser and physical-device verification are not claimed. No API source, database schema, or production records were changed by PR #278.


## 2026-12-24 — Correct mobile desktop-workspace notice target and statistical roadmap

The user clarified that the Kaira Africa branding/desktop-computer visual belongs inside the mobile desktop-only instruction card in `artifacts/kaira-africa/src/App.tsx`, not the actual Data Intelligence desktop dashboard or main business dashboard. The focused feature branch `fix/branded-mobile-desktop-workspace-notice` updates that notice with the shared official KairaLogo and a decorative monitor mockup/chart preview. Existing route gating and message remain. No production records, analytics values, API behavior or database schema are changed.

The user also requested a comprehensive statistical data collection and quality-control workstream covering demographics, sampling, validation, quality scoring, exception review, statistical analysis and appropriately qualified quality predictions. The existing roadmap does not explicitly number this as Phase 3; record it as a proposed workstream after the safe staged import foundation and confirm phase numbering before implementation. See FEATURE_AUDIT.md and the dated continuation handover for the detailed scope. This is planning only; no data collection, predictive model or new schema has been implemented.


## 2026-12-24 — User-approved six-phase Data Intelligence plan

The user explicitly supplied and approved the six phase names and scope. This supersedes earlier tentative roadmap structures and any provisional four-phase outline. The authoritative tracker is `docs/engineering/DATA-INTELLIGENCE-PHASE-ROADMAP.md`.

- Phase 1 — Data Intelligence foundation (implemented/deployed; mobile notice branding correction merged, Render verification pending).
- Phase 2 — Safe staged data import foundation (next; discovery complete, implementation not started).
- Phase 3 — Advanced statistical analysis (descriptive statistics, variance, correlation, regression, trends, forecasting; include demographic analysis/collection, sampling and statistical data-quality checks as supporting capabilities).
- Phase 4 — Audit and reconciliation (transaction checks, duplicate detection, financial reconciliation, audit trails, risk flags).
- Phase 5 — Reporting and intelligence (PDF/Excel, interactive charts, AI-assisted explanations, business recommendations).
- Phase 6 — Quality assurance and deployment (tenant isolation, financial accuracy, permissions, mobile/desktop, migrations, end-to-end and production release).

Strict sequence: complete and verify each phase before starting the next. Current active target is Phase 2; no Phase 3 implementation until Phase 2 exit criteria pass.


## 2026-12-24 — Phase 2 safe staged import implementation started

User approved moving to Phase 2 only after confirming the six-phase roadmap. PR #283 has merged the six-phase roadmap into main. Phase 2 implementation is underway on `feat/phase-2-safe-staged-data-import`; it is not deployed.

The branch adds tenant-scoped Drizzle staging tables/migration, a bounded CSV parser, authenticated preview/history/detail/validation/cancel API, owner/admin atomic confirmation to CRM customer or inventory product tables, parser and PostgreSQL acceptance tests, OpenAPI documentation and a desktop-only import workspace. Transaction and ledger imports are deferred to Phase 4 because those need reconciliation controls. No production schema or records have been changed by this branch yet; the migration must pass fresh PostgreSQL CI before merge/deploy. Phase 2 remains active until exact-head CI, migration validation, Docker, Render exact-SHA deploy, authenticated smoke and user acceptance are complete.


## 2026-12-24 — Phase 2 deployed; user acceptance pending

PR #284 merged as `913e4eaf1aa649dfced55b9b01a180f0628eeb30`. Exact-head typecheck/build, full backend/workspace tests, fresh PostgreSQL migration/route acceptance tests and Docker build all passed. Render frontend deployment `dep-dcmdbbjl550s73c5u9u0` and API deployment `dep-dcmdbbjl550s73c5u9gg` both report LIVE on that exact SHA. API startup logs confirm migration 0030 applied, service listening, Redis connected and /ready HTTP 200. Phase 2 is implemented and deployed. Authenticated browser/device acceptance by the user remains pending; do not begin Phase 3 until the user tests and accepts the live workflow.


## 2026-12-24 — Phase 3 implementation started

The user explicitly authorized proceeding to Phase 3 while deferring their Phase 2 laptop walkthrough until later (temporary internet access constraint). Phase 2 remains deployed and technically validated; hands-on user acceptance is pending, not claimed. Phase 3 active branch: `feat/phase-3-advanced-statistical-analysis`. Initial backend statistical analysis endpoint and test foundation added for descriptive summaries, sample variance/standard deviation, linear trend projections, amount/count correlation, privacy-suppressed optional CRM demographic distributions, and CRM field completeness. Work remains in progress; complete diagnostics, backtesting/uncertainty, sampling and quality-control capabilities, frontend UI, tests, CI and deployment before closing Phase 3.


## Temporary OTP-free registration (2026-12-24)
- New phone numbers can create an account without an SMS OTP, then continue to Full Name and mandatory six-digit Argon2id PIN setup.
- New accounts are explicitly marked with `phone_verified_at = NULL`; existing accounts are backfilled as verified because they were created through the former OTP flow. Successful OTP recovery sets the timestamp.
- OTP-free registration is rate-limited and refuses every existing phone number. PIN-enabled accounts route to PIN login; legacy accounts without a PIN retain SMS OTP recovery so they are not locked out. Admin email/password authentication is unchanged.
- Trade-off: a new account's phone ownership is not proven until SMS verification is restored. The unique phone constraint and server-side existing-account rejection prevent this flow from taking over an existing account.


### International phone registration
- Phone signup now offers a country selector with Gambia pinned as the default and all other listed countries sorted alphabetically. The country selection supplies the calling code; country-specific national digit lengths are validated in the UI.
- The country registry covers the countries represented by Kaira's Africa-first and global currency picker, including Sierra Leone (+232), Nigeria (+234), United States/Canada (+1), United Kingdom (+44), Euro-area examples, and the CFA currency-zone countries.
- API phone normalization accepts supported E.164 numbers and stores calling code + national digits in the existing unique identity columns. PIN sign-in uses the same country selector. SMS recovery continues to normalize the same international identities.
- Gambia retains its local network selector (Africell, QCell, Comium, Gamtel); its 7 subscriber digits are combined with the selected operator prefix.
- Country-specific length checks are pragmatic registry checks, not a substitute for full carrier/number allocation validation. SMS deliverability depends on SMS provider coverage once OTP is restored.


## Continuation checkpoint — 24 December 2026 (PR #305 release / Phase 3 forecast validation)

- PR #305 “Add reproducibility metadata to statistical analysis” merged to main as `74aa1649696c4f20c17c09626d3e5f1682b79722`.
- PR #305 exact-head checks passed on `88ae8cbcef87165ec4d9564998b64487f1a86cf0`: workspace typecheck/build; backend typechecks/builds/tests; fresh PostgreSQL migration validation; PostgreSQL-backed statistical-analysis acceptance tests; built API health; production Docker image build.
- Render frontend `dep-dcmk1sp5efls73b3t110` and API `dep-dcmk1sp5efls73b3t0eg` are both LIVE on the exact merge SHA. API startup confirmed migrations applied, Redis connected and `/ready` HTTP 200.
- Post-merge checks passed: Backend CI run `51619751780` including Docker build; Live API Access-Control Smoke Test `51619751744` verified anonymous business-data reads are rejected; Live Kaira Branding Smoke Test `51619752011` passed against the deployed frontend.
- PR #305 adds method version `kaira-statistics-1.3`, UTC date/filter/currency methodology, business-scoped customer/transaction record-count and latest-created-at watermarks, and a SHA-256 signature over deterministic aggregate analysis output and those watermarks. The signature is explicitly not an atomic database snapshot or checksum of individual source rows. No schema migration, CRM write or financial write was introduced.
- Phase 3 forecast review found that expanding-window one-step-ahead backtesting reported trend MAE/MAPE but did not compare the trend against a naïve last-observed-month baseline. PR #306 is open: https://github.com/RoyalFinTech/Kaira-Africa/pull/306, branch `feat/phase-3-forecast-baseline-validation`, current head `fcac0995ccf349209c00e714228ae07f350b3939`. It adds same-holdout naïve MAE, percentage MAE change versus baseline, UI disclosure and deterministic synthetic tests. Exact-head CI is pending; do not merge until frontend/backend checks, PostgreSQL acceptance tests and Docker pass on the final head.
- Forecast interpretation remains limited: three-step linear extrapolation, approximate finite-df Student-t prediction intervals, and diagnostic—not certification—of residual assumptions. Backtest comparison is one-step-ahead expanding-window, not evidence of future performance. Negative change versus naïve means the trend model performed worse; zero baseline MAE makes percentage comparison unavailable.
- Phase 3 remains IN PROGRESS. Remaining exit work includes diagnostics and forecast backtesting review, reproducibility/sampling methodology, synthetic/reference and edge-case coverage, tenant/privacy verification, UI/documentation and final exact-head CI/deployment. Phase 4 Audit and Reconciliation remains PLANNED and must not start until Phase 3 exit criteria are satisfied.
- Phase 2 Safe Data Imports remains deployed and technically validated, but the user's authenticated desktop acceptance is explicitly deferred until laptop internet is available; it is not marked user-accepted.


## Data Intelligence phase checkpoint — 24 December 2026

- Phase 3 Advanced Statistical Analysis: IMPLEMENTATION COMPLETE / DEPLOYED; technical gate passed. Main commit 41fb31484c9a67c354386b21660ad1ba12171c2b; PR #306 adds trend-vs-naïve expanding-window backtest comparison. Exact-head workspace/backend typechecks, builds, API/unit tests, fresh PostgreSQL migrations, PostgreSQL acceptance tests, built API health and Docker passed. Frontend and API Render deployments are LIVE on the exact SHA.
- Statistical limitations are explicit: linear forecasts and approximate prediction intervals; residual diagnostics are screening only; one-step backtesting is not a future guarantee; annual seasonality is descriptive; sampling covers currently stored CRM customers and is not a representative probability sample; incomplete entry/non-response may bias results.
- Phase 4 Audit and Reconciliation: ACTIVE. Start read-only. Design integrity checks, transaction/ledger matching, duplicate detection, exception workflows and immutable audit trails before any correction/write capability. Preserve exact currency minor units, no implicit FX, tenant/role isolation and human approval. Never silently rewrite source financial records.
- Phase 2 and Phase 3 hands-on user/device acceptance remain pending; user explicitly authorized continued implementation without waiting for laptop-based walkthroughs. Do not mark user acceptance complete.


### Phase 4 — Audit and reconciliation implementation checkpoint (24 December 2026)

The first read-only backend slice is on branch `feat/phase-4-readonly-financial-integrity`, based on main `906dd6b321fcc09360265e29107c475aeb0d3d61`. It adds owner/admin-only `GET /api/audit-reconciliation/integrity`, with server-derived business scope. The report keeps currencies separate and returns integer minor-unit totals, counts and basic integrity exceptions. Duplicate-payment candidates require the same customer, currency, exact minor-unit amount, type and payment method within 24 hours; they remain review-only. It does not match ledger entries to transactions because the existing schema has no explicit relationship. No source records are written. Unit tests are added; exact-head CI, PostgreSQL-backed route/tenant tests, Docker and deployment are still pending. Continue with explicit reconciliation-link schema, formal append-only audit events and reviewed exception workflows only after this safe baseline is validated.


## Phase 4 PR #308 validation update — 24 December 2026

- Exact final PR head at this validation: `9d4c42c47a3dd41204dfe2ba13c88e952533f2f0`.
- Backend CI run `51627355343` passed: shared/API/frontend typechecks, frontend and API builds, fresh PostgreSQL migration validation, API unit and PostgreSQL-backed acceptance tests, built API health check, and production Docker image build.
- Work Management Build Checks run `51627355288` passed: workspace typecheck/build and API tests.
- The PostgreSQL route test exercises anonymous 401, staff 403, owner access, tenant-isolated transaction/ledger totals and duplicate candidate references, plus explicit no-write/no-link safeguards.
- PR #308 remains OPEN and unmerged. Render deployment verification is intentionally deferred until after merge; no production financial data or source records have been changed.
- The earlier pending-CI statements in this checkpoint are superseded by this validation update. Continue to require merge and exact-SHA Render verification as separate gates.


## Release checkpoint — Data Intelligence Phase 4 technical close / Phase 5 active (24 December 2026)

PR #315 (“Add immutable reconciliation snapshots and Phase 4 risk review UI”) was merged with exact-head guard. PR head `3f63a5aa08ce1b1b1920c3a27844d9048ab74058`; merge/main SHA `99b473a3e921718a3c1be26f851c485fd7e3d8f4`.

- Exact-head Backend CI `51637466716`: passed shared/API/frontend typechecks, frontend/API builds, fresh PostgreSQL migrations, PostgreSQL-backed acceptance tests, built API health and production Docker image build.
- Exact-head Work Management Build Checks `51637466513`: passed.
- Render frontend `dep-dcmlorjl550s73cio7jg` and API `dep-dcmlorjl550s73cio730`: both LIVE on the exact merge SHA. API `/ready` returned HTTP 200.
- Phase 4 delivered read-only integrity/risk indicators, explicit transaction-to-ledger reconciliation links and status rollups, append-only audit history, owner/admin exception cases, immutable REPEATABLE READ reconciliation snapshots and Data Intelligence review controls. Final case decision requires a different owner/admin from the case creator.
- Risk indicators remain explainable heuristics, not fraud findings. Currency scopes are separate; financial amounts use integer minor units. No automatic financial correction or silent source-record mutation is allowed.
- Phase 4 technical exit gate is CLOSED. Authenticated owner/admin UI walkthrough remains pending; do not imply user acceptance from CI/deployment.
- Phase 5 Reporting and Intelligence is now ACTIVE. First design the report catalogue, scopes/filters and acceptance criteria; then build PDF/Excel exports, interactive charts/drill-downs, saved report history and evidence-grounded AI explanations/recommendations. Enforce tenant/role access, exact minor-unit calculations, no implicit FX, privacy suppression, provenance, uncertainty and export auditing. AI recommendations are advisory and must never mutate financial records.
- Phase 2 and Phase 3 hands-on user/device acceptance remain deferred by the user; Phase 4 hands-on UI acceptance remains pending. Keep these separate from technical release gates.



## Phase 5 design checkpoint — 24 December 2026

- PR #316 merged as `552d4e888bcc798132927160596015176af2bace`; this is the current main baseline for Phase 5 design work.
- Existing report infrastructure is a report-summary catalogue, not a file-export pipeline: `GET /reports` lists business-scoped report rows; `POST /reports/generate` persists a generated summary; `downloadUrl` is intentionally null. The existing Reports UI accurately disables export rather than presenting a fake download.
- Existing analytics include period-based revenue/customer/transaction summaries and revenue-by-currency; legacy financial analytics are GMD-denominated where stated. Phase 5 must not reuse a single-currency total as a multi-currency report.
- Initial Phase 5 design artifact: `PHASE-5-REPORTING-INTELLIGENCE-DESIGN.md`. It defines report scopes, date/timezone/currency semantics, export integrity, permissions, auditability, interactive chart/drill-down behavior and grounded AI explanation constraints.
- No Phase 5 export, report schema migration, saved report definition or AI-report feature is claimed implemented yet. Start implementation only against the design and acceptance criteria; keep each deliverable independently testable and deployable.


## Phase 5 continuation checkpoint — 24 December 2026 (PR #322)

- PR #322, “feat: expand advanced statistical methods and worksheet exports”, merged to main as `095a5d753291fc4ec226f48a75800e3587fc7f85`. Exact PR head was `d9e0adc049c0fdd8534af1d2e6f7e7f98e51059c`; base was `f7bfdb3a0b3bfb7a25258fd685d79b301219cc0b`.
- The first exact-head CI attempt failed on a recursive TypeScript return-type inference error and an observation parser regex bug. Both were fixed in the final PR commit. Final exact-head Work Management Build Checks run `51680566358` and Backend CI run `51680566325` passed. Backend CI included shared/API/frontend typechecks, frontend/API builds, fresh PostgreSQL migration validation, API unit and PostgreSQL-backed acceptance tests, built API health and production Docker image build.
- Render frontend deployment `dep-dcmq3bom7kps73fgu33g` and API deployment `dep-dcmq3bom7kps73fgu2m0` were created for the exact merge SHA. At the time of this checkpoint both were still `build_in_progress`; do not mark the release LIVE until each deployment reports LIVE on the exact SHA.
- Delivered in the Advanced Statistical Analysis workspace: descriptive skewness and excess kurtosis (population-moment estimates, not bias-corrected); grouped frequency summaries; standard normal cumulative probability; cumulative binomial probability with boundary handling; Welch two-sample t-test; chi-square goodness-of-fit; one-way ANOVA; Pp/Ppk using overall sample variation; and XLSX calculation-result worksheet export.
- These are manual sample calculations and advisory statistics. Assumptions are disclosed; no customer, transaction or ledger records are changed. Print currently invokes the browser's page print and is not yet a dedicated worksheet-only print layout.
- **Remaining Phase 5 work:** X-bar/R and X-bar/S subgroup control charts with subgroup tables, centre/warning/control limits, signal detection and investigation prompts; dedicated worksheet print styling; evidence-grounded explanations; interactive report drill-downs; integrated QA. Control-chart signals must be described as investigation prompts, not confirmed causes.
- Phase 5 remains ACTIVE. Phase 6 remains the final integrated QA/release-hardening phase. Phase 2/3 user/device acceptance and Phase 4 authenticated owner/admin UI acceptance remain pending; automated CI and deployment do not imply user acceptance.


## Phase 5 continuation checkpoint — 24 December 2026 (PRs #319–#326)

- Main baseline: `0b4920bea77bf4e24ca5e2c9f4aa13bf76384603` (PR #326, subgroup chart exports and control-zone visualization).
- PR #319 delivered private on-demand PDF/XLSX exports for statistical analysis and summary reports, timezone/date/currency filters in statistical analysis, demographic/completeness charts, and timezone-aware half-open date filtering. Statistical/SPC exports contain analysis tables and chart series; the Reports page export remains a summary-metadata document, not a complete source-domain report export.
- PR #320 delivered saved report definitions and append-only export-generation history (migration 0036). Definition creation/archive is owner/admin-only; listing is authenticated and business-scoped. Full report sharing and independent view/export/download permission controls remain to be implemented and tested.
- PR #321 delivered descriptive, probability, capability and Pareto calculation tools. PR #322 added skewness/kurtosis, grouped frequencies, cumulative normal/binomial probabilities, Welch t-test, chi-square goodness-of-fit, one-way ANOVA, Pp/Ppk and calculation worksheet XLSX export.
- PR #324 delivered X-bar/R and X-bar/S subgroup control charts with subgroup tables, control/warning limits and investigation signals. PR #325 delivered isolated worksheet print styling. PR #326 delivered subgroup PDF/XLSX exports, symmetric five-zone visual classification, stricter subgroup parsing and corrected one-based signal indexes.
- Exact-head Work Management Build Checks and Backend CI passed for PR #326, including typechecks, frontend/API builds, fresh PostgreSQL migration validation, PostgreSQL-backed tests, built API health and production Docker image verification.
- Render frontend deployment `dep-dcmqf75ckfvc73856910` is LIVE on exact SHA `0b4920bea77bf4e24ca5e2c9f4aa13bf76384603`. API deployment `dep-dcmqf75ckfvc738568jg` build succeeded; logs show migrations applied successfully, server listening and Redis connected, but Render still reported `update_in_progress` at this checkpoint. Do not mark the API deployment fully LIVE until Render confirms the exact-SHA deploy has ended successfully and readiness is verified.
- Current Reports page catalogue contains revenue, transaction, customer, activity and team cards. Generate persists aggregate summary records; its PDF/XLSX buttons export the summary metadata currently available, not complete source rows or chart-rich domain reports. Statistical/SPC workspaces have the richer report exports. Existing AI Reports page shows live analytics and existing AI/rule-based insights; it is not yet the Phase 5E narrative bound to an immutable generated report snapshot and provenance.
- **Remaining Phase 5 work:** complete report catalogue/filter/source coverage across approved domains; report snapshot consistency and chart/table drill-downs using the same normalized filter contract; explicit report regeneration and role-controlled sharing/download; evidence-grounded explanations from stored aggregate snapshots with provenance and uncertainty; integrated tenant/role/privacy/export/accessibility QA. Do not imply that the current summary export or live AI Insights page completes these items.
- Phase 5 remains ACTIVE. Phase 6 remains the final integrated QA and deployment-hardening phase. Phase 2/3 user/device acceptance, Phase 4 authenticated owner/admin UI acceptance, and Phase 5 hands-on desktop/mobile acceptance remain pending; no user acceptance is inferred from CI or deployment.


## Phase 5 immutable report snapshot checkpoint — 24 December 2026 (PR #329)

- Current branch: `feat/immutable-report-snapshots`, based on main `0ceb9fdd509c7df001d76d35640f294f3ffaeebb` after PR #328.
- Adds an immutable `report_snapshots` table and typed Drizzle schema, linked one-to-one to generated reports. Direct UPDATE/DELETE is blocked by a database trigger; foreign-key lifecycle cascades remain possible.
- Report generation captures source aggregates, per-source high-watermarks and the report/snapshot rows inside one PostgreSQL REPEATABLE READ transaction. The new authenticated snapshot read endpoint applies session-derived business scope.
- Supported snapshot sources in this slice: completed revenue payments by currency, transactions grouped by currency/type/status, customer counts with country small-cell suppression, and activity-log counts. No customer PII or free text is stored in snapshot payloads; financial amounts remain separated by currency and in minor-unit strings.
- Team report generation is explicitly rejected until a real authorized source dataset exists. The Reports UI and PDF/XLSX export route are not yet snapshot-backed; no complete report catalogue, sharing workflow or snapshot-grounded AI is claimed.
- Migration validation, exact-head CI, deployment verification and authenticated production smoke remain required. Phase 5 is ACTIVE; Phase 6 remains the final integrated QA/release-hardening phase. Phase 2/3/4 acceptance and Phase 5 user acceptance remain pending.


## Snapshot-backed catalogue exports — PR #330 (24 December 2026)

- Reports page exports no longer construct a report payload in the browser. The UI sends only the selected report ID and PDF/XLSX format.
- Authenticated API route `POST /reports/:id/export/:format` derives business scope from the session, fetches the report and immutable snapshot in that scope, and builds PDF/XLSX from the stored aggregate tables, filters, timezone, method version, source coverage and content hash.
- Export history now links each catalogue export to its report ID. The response is private/no-store and exposes the immutable snapshot hash for verification.
- PostgreSQL integration tests cover valid PDF/XLSX file signatures, snapshot-hash equality, export-event linkage and cross-business denial. Exact-head CI, deployment and authenticated production smoke remain required.
- The legacy generic client-payload endpoint remains for compatibility and is not used by the Reports catalogue. Do not call it snapshot-backed.
- Phase 5 remains ACTIVE; Phase 6 remains final integrated QA. Report detail/drill-down, broader source catalogue, role-specific export/share permissions and snapshot-grounded AI remain outstanding.


## Report snapshot inspection UI checkpoint — 25 December 2026

- Production baseline before this slice: main `ee3a4508189c9426e58856904e06bd6a5b1dbd89`; PR #330 is merged and both frontend/API Render deployments are LIVE on that exact SHA. API deployment logs confirmed migrations applied successfully. This records deployment state, not a separately authenticated browser export test.
- Branch `feat/report-snapshot-detail-view` adds a per-report inspection panel to the Reports page, backed by authenticated `GET /reports/:id/snapshot`. It shows immutable aggregate metrics/tables, captured timestamp, timezone, normalized UTC range, method version, source coverage, watermarks, privacy metadata and content hash.
- UI states include loading and API errors; data tables are horizontally scrollable. No individual customer/transaction data is exposed. Current snapshots do not contain chart series, so the UI explicitly disclaims record-level or chart-series drill-down.
- Branch changes and docs are not merged or deployed yet. Required gates: exact-head frontend/backend typecheck/build/tests, fresh PostgreSQL migration validation, Docker image build, PR review, exact-SHA Render deployment, and authenticated signed-in desktop/mobile smoke.
- Remaining Phase 5 work includes chart/table drill-down from approved aggregate data, broader source coverage, role-specific view/export/share authorization, snapshot-grounded AI explanations, and integrated privacy/tenant/accessibility acceptance. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA. Do not mark user acceptance complete from CI or deployment.




## Learning Centre navigation and guide expansion — 25 December 2026

- Branch `feat/tutorial-navigation-and-business-guides` fixes the course-card interaction: selecting a course now navigates the user to its matching lesson section, and the course cards follow the active search results rather than remaining an unrelated static grid.
- New written lessons cover business analysis and performance review, cross-module review/synchronisation boundaries, audit preparation and reconciliation, statistical methods and interpretation, currency exchange and multi-currency record safety, immutable report snapshots and exports, and safe data imports.
- The current `/data-intelligence` page is a combined workspace: live selected business analytics, the statistical analysis panel, financial reconciliation controls, safe data preparation controls and a read-only FX converter. It is not yet a complete business-diagnostic engine that analyses every CRM, inventory, savings, investment and ledger workflow end-to-end. Treat source coverage as explicit, not implied.
- Statistical Analysis is a distinct toolset for descriptive measures and statistical methods. Business analysis is the management interpretation of evidence across operations: performance, customers, stock, cash flow, data quality, exceptions and recommended next actions. Keep the two concepts distinct in navigation and learning material.
- Audit/reconciliation is an evidence-review workflow, not an audit certification. Duplicate candidates and exceptions are prompts for authorised review, not proof of fraud. Original financial records and append-only audit history must remain intact.
- Tutorials explain current verified UI behavior and clearly state limitations. No unsupported automatic monitoring, cross-module sync, bank settlement, AI diagnosis, or professional audit capability is promised.
- This branch is not yet CI-verified, merged or deployed. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA. Signed-in acceptance remains pending.


## Mobile Business Analysis Centre — 25 December 2026

- Added a dedicated /business-analysis protected route that is not behind the desktop-only analytics gate. It is designed to work on mobile and desktop.
- The first read-only review loads Daily Ledger, Inventory, Savings Tracker and Investment Planner independently through their existing business-scoped APIs. It reports per-source load/error state and lets the user refresh all sources.
- Business findings are transparent rules (ledger expenses versus sales, outstanding debt, inventory at/below reorder level, low-progress savings goals and negative recorded investment actuals). Findings are review prompts, not AI diagnosis, accounting certification or fraud determinations.
- Currency totals remain separate. Daily Ledger uses an explicitly selected currency; Savings and Investment values retain each record's currency. Expected investment profit is displayed separately from actual recorded net.
- This page does not write or reconcile records, does not claim background synchronisation, and does not replace owner/admin reconciliation controls. It explicitly states that a successful source load is not proof of cross-module reconciliation.
- Added navigation from Data Intelligence and updated the Business Analysis tutorial to point to the dedicated page. Exact-head frontend/backend checks, deployment and signed-in mobile/desktop acceptance are pending. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA.


## Business Analysis Centre — required follow-on scope (25 December 2026)

The initial mobile Business Analysis Centre is only the first read-only operational overview. The following capabilities are explicitly required before this area can be described as a complete business intelligence/audit experience. They are separate deliverables and must not be implied by the first release:

1. **CRM retention and customer analysis:** business-scoped customer cohorts, repeat-purchase/returning-customer indicators where transaction-customer links are reliable, inactive-customer follow-up lists, customer acquisition and retention trends, and optional customer lifecycle notes. Do not infer churn from missing/ambiguous customer links; expose cohort definitions, period boundaries and record coverage. Respect role permissions and avoid unnecessary PII in aggregate views.
2. **Cash-flow analysis and forecasting:** actual inflows/outflows from verified ledger categories and transaction/payment records, outstanding receivables/debt, due dates and recurring obligations only where represented in source data. Keep actuals separate from projections; show assumptions, forecast horizon, confidence/uncertainty and missing categories. Never call sales-minus-expenses cash flow or profit.
3. **Transaction-to-stock matching:** introduce a traceable matching workflow only after validating product/variant, quantity, unit, currency, discounts, returns, timing and transaction-to-inventory movement relationships. Support matched, unmatched, ambiguous and exception states; never auto-adjust stock or silently infer a match. Keep human review and append-only audit events for approvals/corrections.
4. **Unified audit report:** business-scoped evidence pack covering ledger, transaction/payment, inventory movement, CRM linkage coverage, savings/investment records and formal reconciliation runs. Include source counts, exclusions, period/timezone, currency partitions, unmatched/duplicate candidates, reviewer actions, immutable snapshot hash and export audit events. This is an operational audit trail/report, not an external statutory audit opinion or fraud verdict.
5. **Synchronization and provenance:** display per-source last-successful-fetch/sync timestamps, source errors, record counts, freshness and coverage. Do not label on-demand API reads as background sync. If background sync is later added, use idempotent jobs, cursor/watermark tracking, retry visibility and tenant-scoped permissions.

Implementation order: (a) inspect and test source schemas/joins and authorization; (b) CRM retention; (c) ledger cash-flow actuals and explainable forecast; (d) transaction/inventory matching in review-only mode; (e) unified immutable audit snapshots and source-backed exports; (f) integrated mobile/desktop acceptance. Each slice needs tests for tenant isolation, role access, currency separation, date boundaries, null/ambiguous links, immutable audit history and source failure states. Phase 5 remains ACTIVE until these product capabilities and their evidence are implemented and reviewed; Phase 6 remains final integrated QA and user acceptance.


## CRM retention analysis implementation — 25 December 2026

- PR #333 Business Analysis Centre merged to main as `eaf15ad7074c69ab4507bf4e27d142a9677d9af9` after exact-head Work Management Build Checks and Backend CI passed, including the production Docker build. Render frontend and API deploys were created for that exact merge SHA; at the checkpoint both were still `build_in_progress`, so do not mark them LIVE until Render confirms success.
- Follow-on branch: `feat/business-analysis-crm-retention`, based on the PR #333 merge commit.
- Added a business-scoped aggregate endpoint `GET /api/crm/retention`. Unlike the CRM overview preview, it aggregates the full customer history, not the most recent 100 rows. It uses only completed payment transactions and completedAt timestamps; pending/failed/cancelled, refunds, transfers, withdrawals and deposits are excluded.
- The response reports total customers, paying customers, customers with payments in the selected UTC date range, new paying customers (first-ever completed payment in range), returning customers (first completed payment before range plus a completed payment in range), repeat purchasers (at least two completed payments in range), and inactive paying customers (last completed payment older than a configurable 30–365 day threshold; default 90 days).
- It reports linked and unlinked payment transaction counts and link coverage. Null links and customer IDs that do not resolve to a customer in the same business are excluded from customer cohorts and counted as unlinked. It returns aggregate metrics only, not customer names/contact details. Inactivity is a follow-up signal, not churn or a prediction.
- Date inputs are UTC calendar dates with an inclusive end date implemented as a half-open timestamp interval. Currency is not combined because this endpoint returns customer counts rather than monetary totals.
- Remaining acceptance gate for this slice: add and run PostgreSQL-backed tests for first-purchase cohort boundaries, repeat counts, inactivity, null/cross-business links, invalid date inputs and tenant isolation; then run exact-head Work Management and Backend CI. Do not merge until both workflows pass.
- Next sequence remains: verified ledger cash-flow actuals and clearly-labelled forecast; review-only transaction-to-stock candidate workflow; unified immutable audit report extended from existing snapshots and export audit history; source freshness/provenance and Learning Centre coverage; integrated desktop/mobile QA. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA and user acceptance.


## Multi-currency Business Analysis

The Business Analysis ledger filter must expose the same ISO currency coverage as `artifacts/api-server/src/lib/currencies.ts` (`SUPPORTED_CURRENCY_CODES`), ordered with African currencies first. Currency labels should use the shared `CurrencyPicker` / `COMMON_CURRENCIES` list, showing the ISO code, currency name and flag. Ledger amounts, cash-flow actuals and forecasts remain separated by recorded currency unless an explicit dated FX conversion is selected and its rate/source is disclosed. Minor-unit precision is currency-specific; do not assume every currency has two decimal places.


## Cash-flow analysis contract

`GET /api/daily-ledger/cash-flow` is the authoritative source for the Business Analysis cash-flow panel. Use only Daily Ledger entries with `status=recorded`: `sale`, `debt_payment`, and `other_income` are inflows; `expense` is an outflow. `debt` entries with `status=unpaid` are receivables, never cash inflows. Do not aggregate general `transactions` alongside ledger records without an explicit reliable linkage and deduplication rule. Partition every actual and forecast by ISO currency. The baseline forecast is a straight-line average over calendar days in the selected historical period and must disclose its horizon, sufficiency gate, assumptions and exclusions. Do not call net cash flow profit or a cash balance.
## Phase 5 transaction-to-inventory matching — implementation in progress (25 December 2026)

- Work branch `feat/transaction-inventory-reconciliation` is based on main `d6bfeb0722d20310e34fadbcc28cb639cc3d5bff` (cash-flow PR #338). This work is not merged or deployed until exact-head CI and Render verification are complete.
- Existing Daily Ledger inventory sales already decrement stock and create a sale movement atomically. The current schema lacked a durable source-row identifier, so old movement records cannot be safely joined to their originating ledger sale by amount, date or description alone.
- Migration `0038_inventory_daily_ledger_links.sql` adds nullable `inventory_movements.daily_ledger_entry_id`, a unique index and a same-business FK. It deliberately does not backfill historical records. A database trigger validates that a linked movement is a sale for the same product and exact negative quantity as its source ledger sale.
- New Daily Ledger inventory sales now create the ledger row first and then create the inventory movement with its exact ledger-entry ID, inside the same database transaction. A rollback leaves neither source row nor stock decrement committed.
- The Data Intelligence workspace adds an owner/admin inventory movement review panel. It reports linked and legacy-unlinked ledger sales/movements, allows explicit link approval only after product and quantity agreement, and supports a reasoned link reversal. Every link/reversal is recorded in the existing append-only `financial_audit_events` stream.
- Linking or reversing changes only the movement's source-reference metadata. It does not adjust stock, rewrite ledger amounts, change transaction amounts, or create a cash receipt. General payment transactions still require the existing explicit transaction-to-ledger reconciliation first because they do not carry SKU/quantity fields.
- Exact product and quantity candidates are only a review aid; no automatic match is created. Currency agreement is validated on approval. Historical rows remain unlinked until an owner/admin reviews source evidence.
- Required release gates: migration validation on a fresh PostgreSQL database; integration tests for new sale linkage, exact product/quantity validation, tenant isolation, duplicate link rejection, reversals and immutable audit events; exact-head Work Management Build Checks and Backend CI; then both Render services LIVE on the merge SHA. Signed-in owner/admin UI acceptance remains separate.
- Next Phase 5 items after this slice: complete the unified audit/reconciliation report, source freshness/provenance, Learning Centre acceptance, and integrated QA. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA and user acceptance.


## Unified operational audit report — 25 December 2026 (PR #340 in progress)

- Main baseline is `246b6145a047677b8f7edafedb85cad1305a3bd5`; PR #339 transaction-to-inventory matching is merged and both Render services report LIVE on that exact SHA.
- Branch `feat/unified-audit-report-snapshot` extends the existing immutable owner/admin reconciliation run into a unified operational audit evidence pack. A REPEATABLE READ transaction captures the existing transaction/ledger reconciliation states and deterministic data-quality/risk prompts together with source counts and latest activity timestamps for CRM customers, inventory products/movements, savings goals/entries, investment plans/daily records, reconciliation links, duplicate reviews, exception cases/comments, append-only audit events, prior reconciliation runs and report snapshots.
- The evidence pack is stored in the existing append-only `financial_reconciliation_runs` snapshots, including report type, authenticated-business scope, all-retained-record range semantics, currency policy, source coverage and SHA-256 content hash. No migration or source-record mutation is required for this slice.
- The Data Intelligence controls present the generated item as a unified audit report and show the source coverage/freshness and hash alongside existing per-currency reconciliation and risk indicators. This is an operational audit trail/report, not a statutory audit opinion, fraud finding, financial certification or proof that every source domain has been reconciled.
- Exact-head Work Management Build Checks, Backend CI, PostgreSQL acceptance, PR review, merge, both Render deployments and signed-in owner/admin UI acceptance remain pending for PR #340. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA and user acceptance.

## 25 December 2026 — unified audit evidence export continuation (PR #341)

- Mainline baseline: PR #340 merge `169cd6270699593c9a7eecf12c7863cec578e283`; both frontend and API Render deployments are confirmed LIVE on this exact SHA.
- PR #341 branch `feat/unified-audit-report-exports` adds authenticated owner/admin PDF/XLSX export of saved immutable audit runs. It reads only the stored run snapshot scoped by the session business; export files include per-currency reconciliation status, rule-based risk prompts, source coverage/freshness, provenance/safeguards and SHA-256 evidence hash.
- Export history is recorded through existing append-only `report_export_events`; the audit run ID and evidence hash are retained in event filters. UI adds per-run PDF and Excel downloads. No schema migration is intended for this slice.
- Acceptance adds PDF/XLSX signature checks, exact hash header, cross-business denial and export event assertions. PR #341 is not merged or deployed until exact-head required CI and both Render deployments on the merge SHA pass.
- Phase 5 remains ACTIVE. Phase 6 remains final integrated QA and user acceptance. Signed-in owner/admin UI acceptance for audit generation/export remains outstanding.

PR #341 CI correction: the first exact-head typechecks caught Express route params typed as `string | string[]` and the existing export-history filters type lacking the audit-run metadata keys. The route now normalizes/validates the run ID, and the existing typed JSON filters now explicitly allow `auditRunId`, `scope`, and nullable `contentHash`. Re-run exact-head CI is required; the earlier failed run is not treated as passing.


## 25 December 2026 — PR #341 release and Phase 5 continuation

- PR #341 merged as `18b9e8d89e4087542a67c375090ef1c8cf96f076`. Both Render services are LIVE on the exact SHA: frontend `dep-dcnb0sbbc2fs73f2m5rg`; API `dep-dcnb0sbbc2fs73f2m5ig`.
- Post-merge Backend CI `51826473263`, live API access-control smoke `51826473249`, and live branding browser smoke `51826473304` passed.
- PR #341 adds private owner/admin PDF/XLSX downloads generated solely from saved immutable unified audit snapshots; successful export events are written to append-only `report_export_events`. No new migration was required.
- The audit evidence snapshot contains per-source counts and latest activity timestamps. Interpret them as observed source coverage/activity at snapshot time, not proof of external synchronization, data completeness, correctness or successful reconciliation. Freshness classifications require explicit per-source thresholds and policy; do not invent a universal threshold.
- The Learning Centre currently contains written business-analysis, audit/reconciliation, statistical-analysis, multi-currency, saved-report-snapshot and PDF/Excel export lessons. Video content is explicitly planned, not shipped. Authenticated route/navigation/search and content acceptance remain open.
- Next Phase 5 slice: improve the audit evidence UI's source provenance/freshness explanations without changing the underlying immutable snapshot or implying synchronization. Then complete Learning Centre acceptance/content review. Phase 5 remains active; Phase 6 remains final integrated QA and user acceptance.


## Source provenance and freshness interpretation — 25 December 2026

- Saved audit UI labels coverage as observed at snapshot time and displays the snapshot capture time separately from each source's latest recorded activity timestamp.
- It explains that counts represent records visible to authenticated business-scoped source queries; a latest activity timestamp is source metadata, not a synchronization status.
- PDF/XLSX exports carry the same interpretation in the report summary and source-coverage column labels. Recommendations ask reviewers to compare observed activity with expected cadence without assigning an automatic stale/fresh classification.
- No snapshot schema, source record, hash input, matching rule or financial calculation changes. The UI and export are explanatory only. The PostgreSQL-backed PDF acceptance test checks that the PDF includes the synchronization limitation.
- Phase 5 remains ACTIVE. Next work is Learning Centre signed-in route/navigation/search acceptance and lesson accuracy review, followed by final integrated Phase 5 verification. Phase 6 remains gated.


## 25 December 2026 — source provenance release and Learning Centre acceptance

- PR #343 merged as `c4d42ddafbbdadbfa89bd589926e7b52555b50ec`. Frontend deployment `dep-dcnb8t61egvs73a97vbg` and API deployment `dep-dcnb8t61egvs73a97uu0` are both LIVE on the exact merge SHA. Post-merge live API access-control smoke `51828575720` and real-browser branding smoke `51828575711` passed. Backend CI `51828575685` PostgreSQL-backed test/build job passed; its production Docker-build job was still running at this documentation checkpoint.
- PR #343 clarifies that source coverage counts are records visible to business-scoped source queries at snapshot capture time and latest activity timestamps are source-recorded metadata, not synchronization status or proof of completeness/reconciliation. PDF/XLSX exports carry the same caveat. The PDF acceptance assertion initially exposed the export helper's 180-character text-line limit; the summary was split into shorter statements and exact-head CI passed after the correction.
- Learning Centre remains written-content only; video lessons are planned, not shipped. The follow-up branch `feat/learning-centre-accuracy-acceptance` aligns Business Analysis wording with the actual sidebar label, clarifies snapshot source-activity limitations, includes lesson tips in search, and associates the search label with its input.
- Required next acceptance: signed-in `/tutorials` route and sidebar navigation; search matching titles, instructions and tips; course-card jump/scroll; lesson expand/collapse; no-results state; mobile and desktop readability; confirm every instruction against the current deployed UI. Static code and CI do not replace authenticated production acceptance. Do not invent video links.
- Phase 5 remains ACTIVE until Learning Centre acceptance/content review and final integrated verification are complete. Phase 6 remains gated.


## PR #344 Learning Centre refinement release — 25 December 2026

- PR #344 merged to main as `5431d906765fb00ae3b02f097ae355511aa8dcb3`; exact PR head was `26452e9951718b45b8912bcc0df87eef11763442`.
- Exact-head Backend CI and Work Management Build Checks passed. Post-merge Backend CI run `51829600068` is now fully complete and successful, including both the main typecheck/build/test job and production Docker build. Post-merge live branding browser smoke `51829600089` passed.
- Render frontend deployment `dep-dcnbcp142hec73c11ru0` and API deployment `dep-dcnbcp142hec73c11rkg` are both LIVE on the exact merge SHA.
- The refinement aligns Business Analysis lesson wording with the sidebar, clarifies that source coverage/latest recorded activity do not prove synchronization or completeness, includes lesson tips in search, and programmatically labels the search input. It does not add backend features or video content.
- Written Learning Centre content is implemented. Video lessons remain planned because no reviewed video assets are supplied. Authenticated production acceptance remains outstanding: /tutorials access and sidebar navigation, search across titles/instructions/tips, course-card jump/scroll, lesson expand/collapse, no-results state, mobile/desktop readability, and accuracy against the live UI.
- The passed branding smoke is not authenticated Tutorials acceptance. Do not mark the Learning Centre accepted from CI or deployment alone. Phase 5 remains ACTIVE; Phase 6 remains gated until signed-in acceptance and final integrated verification.


## AI Reports currency-safety hardening — 25 December 2026

- Branch `fix/ai-insights-currency-safe-20261225` is based on main `b2b89e79cb87f81e794eadb6d4f719a23f850c50`.
- The existing AI insight generator previously aggregated Daily Ledger cash activity and unpaid receivables across all currencies, then labelled the totals GMD. Inventory cost values were also summed across product currencies using a fixed two-decimal divisor. These calculations are unsafe for the platform's zero-, two- and three-decimal currencies.
- The correction groups Daily Ledger recorded sales, expenses, debt payments and other income by currency, includes only `status=recorded` actuals, and keeps unpaid debt as a separate receivable by currency. Inventory cost value is grouped by product currency and retained as exact integer minor-unit strings. A BigInt-based ISO exponent formatter is covered for zero-, two- and three-decimal currencies and large values.
- Existing GMD-only revenue and transaction-volume dashboard metrics are explicitly labelled as GMD-only. Model instructions and the AI Reports UI now explain the currency boundary; no unlike currencies are added, converted or relabelled. No source records or balances are modified.
- Added formatter tests for GMD/NGN/SLE, XOF/JPY, TND/BHD, large integers, negative values and invalid input. Exact-head Work Management and Backend CI, PostgreSQL acceptance and production Docker build remain pending. Do not merge or deploy before required CI passes.
- This hardens the existing AI Reports & Insights feature; it does not yet deliver snapshot-grounded AI explanations inside the Reports catalogue. Phase 5 remains ACTIVE and Phase 6 remains gated.


## Evidence-grounded AI explanations — implementation slice in progress

- The Reports detail view requests an explanation using the authenticated report ID. The API resolves the saved immutable snapshot using the session business ID and never accepts client-supplied metrics or business IDs.
- Explanation input is an allowlisted, bounded projection of aggregate snapshot metrics/tables, filters, method version, source coverage and watermarks. The endpoint rejects snapshots not marked complete, aggregate-only and personal-data-free. It never queries live source tables and does not modify the snapshot.
- When OpenAI is configured, the model receives only that approved aggregate projection and must return separate observations, interpretations, suggested actions and limitations. Invalid or unavailable model output falls back to deterministic evidence-based wording. The response carries the exact snapshot SHA-256 hash and private/no-store caching.
- PostgreSQL acceptance is extended for deterministic fallback, exact snapshot-hash binding and cross-business denial. This slice is not yet merged or deployed; exact-head CI and production verification remain required. Phase 5 remains ACTIVE; Phase 6 remains gated.


## Learning Centre contrast correction — implementation in progress

- User-confirmed signed-in acceptance identified a real dark-theme readability defect in the Learning Centre: search label/input text and expanded lesson content had insufficient contrast because light surfaces inherited or used muted theme text colors.
- Updated the tutorial search label and input to use explicit dark text on a white field. Course detail cards and lesson accordion headers/content now use consistent light surfaces with explicit high-contrast dark text, including step headings and helpful tips. This preserves the app's dark workspace shell while making the learning content readable.
- User's screenshots confirm route access, course-card navigation and lesson expansion. Search/no-results behavior and remaining lessons still need user acceptance after the contrast-fix deployment. Exact-head CI and deployment verification are pending.


## 2026-12-25 — Report snapshot export consistency

A focused follow-up on the Reports pipeline preserves the immutable snapshot's currency filter in PDF/XLSX export metadata (rather than labelling every export `ALL`), adds captured aggregate metrics to the export summary, and returns explicit snapshot currency/date-range headers. The PostgreSQL report acceptance test checks both an unfiltered `ALL` snapshot and an `NGN`-filtered snapshot export. This does not close the broader Phase 5 gaps: Daily Ledger/inventory/savings/investment report types, chart-series parity, complete export catalogue, report sharing and final integrated QA remain outstanding until implemented and verified.


## Daily Ledger report catalogue slice — implementation in progress (2026-12-25)

- Added a first source-backed operational report type, `daily_ledger`, to the database enum, OpenAPI contract and generated request/response validators. Migration `0039_daily_ledger_report_type.sql` also expands the immutable snapshot type constraint without rewriting existing snapshots.
- The report is generated from business-scoped `daily_ledger_entries` inside the existing repeatable-read snapshot transaction. It groups actual recorded cash activity by currency, entry type and status, and presents `debt` receivables in a separate table. Receivables are never included in cash activity; customer names, descriptions and other row-level personal details are not exported.
- Currency filtering is supported for Daily Ledger reports and remains grouped by source currency. Date filtering uses the ledger's recorded calendar date and includes the selected end date. Snapshot watermarks identify the ledger source table.
- The Reports page now exposes a Daily Ledger card, and PDF/XLSX exports continue to use the exact immutable snapshot tables. PostgreSQL acceptance coverage was added for cash-versus-receivable separation, cross-business isolation and NGN currency filtering.
- This is only the first operational-domain report. Inventory valuation/movement, savings and investment reports, sharing permissions, chart parity and full integrated QA remain open. Exact-head CI, fresh-database migration validation, PostgreSQL acceptance, production Docker build and deployment are still required; do not merge or deploy before all required checks pass.


## Inventory report catalogue slice — implementation in progress (2026-12-26)

- Added the source-backed `inventory` report type and migration `0040_inventory_report_type.sql`, extending the immutable snapshot allowlist without rewriting prior report history.
- The snapshot aggregates active inventory products by currency using current on-hand quantity, unit cost and sale price, and counts products at or below reorder level. Movement activity is separately grouped by product currency and movement type over the selected reporting window; positive and negative quantity deltas are reported as incoming/outgoing units. Movement volume is not treated as sales revenue.
- All product and movement queries are constrained to the authenticated business, with product/business matching on the movement join. Currency filters preserve separate currencies. Snapshot watermarks cover both inventory products and movements; PDF/XLSX exports consume the immutable snapshot.
- PostgreSQL acceptance coverage exercises GMD/NGN separation, reorder risk, movement signs, outsider business isolation and snapshot-bound exports. Exact-head CI, fresh migration validation, PostgreSQL acceptance, Docker and deployment are still pending. Do not merge before all checks pass.
- Remaining Phase 5 work includes savings and investment reports, sharing permissions and chart/export parity; Phase 6 integrated QA remains gated.


## Inventory report deployed; actionable ledger work underway (2026-12-26)

- Inventory snapshot report PR #353 is merged and both frontend/API Render services are LIVE on merge SHA 5fe1026a564f2d9deb6d5d0091281ff9f1c21c8c. Exact-head Work Management, Backend CI (including migration and PostgreSQL acceptance) and production Docker build passed.
- The next approved workflow is credit transaction drill-down. Users open a debt row to inspect the original credit, linked payment history and remaining balance, then record full or partial payments with date, method and note. Each repayment is a separate ledger entry linked to the original credit; overpayment is rejected; the original credit is retained.
- Current implementation branch: feat/daily-ledger-credit-payment-details-20261226. Migration 0041_daily_ledger_credit_payment_links.sql introduces the repayment-to-credit reference. A DB-backed test covers partial and full settlement, overpayment and tenant isolation. This work is not yet merged or deployed.
- Older repayments made through customer-name allocation are not retrospectively assigned to an individual credit, because their exact historical allocation is not stored. The UI explicitly explains this.
- Next: Inventory item/movement detail with sold/damaged/expired/lost/returned/other stock-out reasons, audit-preserving adjustments and separate write-off reporting. Remaining Phase 5: savings/investment reports, report-sharing grants/revocation/audit, chart/export parity and immutable snapshot consistency. Phase 6 remains the final integrated QA/release gate.


## Operational record workflows — 2026-12-26 checkpoint

- Daily Ledger credit detail and targeted partial/full repayments are implemented in PR #354 and deployed on both Render services at main SHA 3ef100e5fa1f1ed277089524e923939e10d220b1. Each payment is an independently recorded, business-scoped debt_payment linked to the credit entry; payment creation locks the credit row, rejects overpayment, updates remaining balance, and retains the original credit. Old unlinked repayments are disclosed, not guessed.
- Inventory product sales already originate in Daily Ledger: the sale transaction decrements stock and writes a linked inventory_movements row in the same DB transaction. Preserve this as the only sale/revenue path. Do not create sale revenue from a stock adjustment or write-off.
- Current Inventory movement implementation branch: feat/inventory-movement-history-stock-out-20261226. It adds movement date and a separate original-sale reference for returns, product movement-history detail, staff attribution, returnable sale choices, explicit damaged/expired/lost/return/purchase/adjustment movements, stock row locks, no-negative-stock and cumulative return quantity limits. Non-sale stock write-offs affect quantity only, not cash revenue.
- Migration 0042_inventory_movement_history.sql backfills movement dates from linked ledger sale dates or original movement creation dates before enforcing non-null. PostgreSQL route acceptance and exact-head CI/Docker are pending; do not merge or deploy before all checks pass.
- Phase 5 remains active. After Inventory: source-backed savings and investment reports (actual records distinct from plan forecasts), report sharing grants with separate view/export/download permissions, revocation and audit, then snapshot/chart/export parity. Phase 6 is integrated tenant, financial, privacy, role, desktop/mobile and production QA; it is not signed off.


## PR #355 inventory release and live smoke follow-up — 2026-12-26

- PR #355 merged as `d73c19ade15ba7e70dbafa8ae1cd6ca06f135c5e`; frontend deployment `dep-dco0370m7kps738r2l4g` and API deployment `dep-dco0370m7kps738r2krg` are both confirmed LIVE on that exact SHA.
- Exact-head Work Management checks, Backend CI (including migration validation and PostgreSQL acceptance), production Docker build, and anonymous business-data access check passed. The PostgreSQL suite covers stock write-offs, linked returns and over-return prevention, no-negative stock, direct-sale rejection, staff attribution and tenant isolation.
- The first post-merge real-browser branding smoke verified the exact deployed commit, official logo, social preview, PWA assets, splash/onboarding, phone/PIN login, dashboard, profile and CRM flows, then failed at the inventory assertion because the smoke script still expected the retired quick-action button `Receive one bag of Rice 25 kg bag`. The current product UI correctly uses **Details & movements**, a movement-type selector and **Save stock movement**.
- A focused follow-up branch updates only the browser fixture and assertions to exercise the current product details GET endpoint and POST movement endpoint. It records a purchase movement and verifies the returned quantity/history. This is a test-harness correction, not a production behavior change. Re-run exact-head CI and the live browser smoke before calling the full release smoke green.
- Phase 5 remains ACTIVE. Savings and investment source-backed reports, report-sharing grants/revocation/audit, chart/export parity, and final integrated acceptance remain open. Phase 6 is not signed off.


### PR #356 validation correction — 2026-12-26

- Initial exact-head CI caught an over-escaped slash in the two new inventory route-matcher regex literals during the smoke script syntax check. No production code was affected; the script syntax check stopped before builds or API tests ran.
- Corrected both regex literals on follow-up head `d15f46e1e1d4723bc8e7ac8d7d4332d54ef500a9`. The new exact-head Work Management and Backend CI runs must pass before merge; the post-deploy browser smoke must then confirm the current stock-movement workflow end to end.


### Inventory browser smoke selector follow-up — 2026-12-26

- PR #356 merged as `5f10279a257b91c0e4c9cc4313be19a499ca0682`; both Render services are LIVE on the exact SHA and Backend CI passed.
- The updated browser smoke now reaches the inventory details card but the assertion used `getByRole('heading')`; the shared CardTitle component renders the visible title without exposing the expected heading role. The UI itself is present. A follow-up test-only branch `fix/smoke-inventory-panel-selector-20261226` changes this locator to exact visible text, retaining the strict title check and movement workflow assertions.
- The smoke run passed splash/logo, onboarding, returning-user PIN routing, phone login, mobile login layout, PWA registration/install prompts, authenticated footer, dashboard, profile/PIN and CRM create/search/edit/photo/activity/CSV checks. It failed only at this inventory title locator before exercising movement submission. Re-run the exact-head smoke after the focused locator correction; do not mark full browser acceptance green until it passes.


### Inventory movement smoke visible-state assertion — 2026-12-26

- PR #357 merged as `191607f99d0e73c4b470729ec6986239e8ddc13b`; frontend and API Render deployments are both LIVE on that exact SHA.
- The post-merge real-browser smoke now opens the inventory details card, submits a purchase movement and reaches the updated stock assertion. It fails because the previous assertion selected a responsive product-list badge (`13 bag`) that is hidden at the desktop viewport; the movement form itself had submitted. A new focused test-only branch `fix/smoke-inventory-visible-quantity-check-20261226` asserts the visible details-panel quantity text and explicit purchase-success notice, while retaining the request type/quantity and movement-history checks.
- Browser smoke remains not green until this locator-only correction passes the exact-head CI and a new post-merge production browser run.


## Savings and investment report implementation — 2026-12-26

- Phase 5 implementation branch `feat/savings-investment-report-snapshots-rebased-20261226` is based on current mainline after PR #360 merge `fd515a57baff6690daaefda6b5ae445a02e65826` (inventory smoke visible-state assertion correction). PR #360 is deployed to frontend and API; the new live browser smoke run is still in progress.
- Savings snapshots aggregate selected-period deposits/withdrawals and current goal targets plus lifetime recorded deposits, withdrawals and net balances by currency. They query the full savings ledger, not the 500-row activity preview, and do not claim external wallet balances.
- Investment snapshots separate selected-period recorded daily sales/expenses/net result from current plan forecasts (initial capital, additional costs, expected revenue and expected profit). Forecasts are not reported as achieved actuals.
- Both types are business-scoped, currency-filterable, backed by immutable snapshots and source watermarks, and exported from the same saved snapshot to PDF/XLSX. PostgreSQL acceptance tests exercise GMD and NGN grouping/filtering, tenant isolation, calculations and export hash parity.
- Migration `0043_savings_investment_report_types.sql` adds the enum values and updates the existing `report_snapshots_report_type_check` allowlist. On the prior exact head, shared/API/frontend typechecks, frontend/API builds, fresh migration validation, PostgreSQL acceptance and `/health` all passed after this correction. The production Docker build also completed successfully; its job was finishing cleanup at the last poll.
- PR #359 remains open pending fresh exact-head CI after this docs rebase. Phase 5 remains ACTIVE; granular report sharing/revocation/audit, chart-series parity and integrated acceptance remain open. Phase 6 is not signed off.


### Inventory smoke acceptance completed — 2026-12-26

- Superseding the earlier pending-smoke notes: PR #360 merged as `fd515a57baff6690daaefda6b5ae445a02e65826`; both frontend deployment `dep-dco3u0q9lscs73cfqof0` and API deployment `dep-dco3u0q9lscs73cfqo60` are confirmed LIVE on the exact SHA.
- Post-merge Live Kaira Branding Smoke Test run `52017939600` completed successfully. The browser test verified the inventory product details panel, purchase movement submission, visible updated quantity, success notice and refreshed movement history, alongside the prior branding, splash/onboarding, login/PIN, PWA, dashboard, profile and CRM checks.


## Authoritative continuation — 27 December 2026 (PR #359 and controlled report sharing)

- PR #359 merged as 93ce454ba388f41b4020290dbf3359d7e076fa4b; frontend deployment dep-dco59sh42hec73cuh810 and API deployment dep-dco59sh42hec73cuh7j0 are both LIVE on that exact SHA. Exact-head Work Management and Backend CI passed; post-merge Backend CI and Docker, live API access-control smoke and browser branding smoke all passed.
- Reports now have immutable source-backed snapshots for revenue, transaction, customer, activity, Daily Ledger, inventory, savings and investment. Savings/investment outputs preserve the distinction between recorded actuals, lifetime recorded balances and forecasts. PDF/XLSX use the saved snapshot and preserve currency separation, provenance and content hash.
- The current implementation branch feat/report-sharing-permissions-20261227 adds explicit same-business manager/staff grants with independent canView and canDownload flags, owner/admin-only grant management, revocation, report list/snapshot/explanation/export authorization, and append-only permission-change history. Permission changes and their audit rows are written in one transaction. Migration 0044 creates RLS-enabled access tables and revokes direct PUBLIC/anon/authenticated privileges.
- This branch is not merged/deployed; exact-head CI and PostgreSQL acceptance are pending. The user-facing share-management UI is not included in this API slice and remains a follow-on. Existing owner/admin export policy remains intact; legacy client-payload export remains owner/admin-only.
- Phase 5 remains ACTIVE. Remaining work includes share-management UI and recipient acceptance, chart/table drill-down consistency, broader report filter parity, and integrated tenant/role/privacy/export QA. Phase 6 remains the final integrated release-hardening phase; Phase 2/3 and Phase 4 user acceptance remain pending.


## Report sharing deployment and UI close-out — 27 December 2026

- PR #361 is merged as `77b7e7cdbbd876cf1d1343494092ff6fe86b98a5`; frontend and API are both LIVE on the exact merge SHA. Exact-head workspace/backend checks, PostgreSQL acceptance and production Docker passed; live anonymous access-control smoke passed. Post-merge Backend CI Docker was still running at this documentation point.
- Sharing API provides independent per-report view/download grants to active same-business manager/staff recipients, owner/admin-only grant/revoke, append-only permission-change history, and enforcement for report listing, snapshot viewing, snapshot explanations and snapshot-backed PDF/XLSX. Legacy payload exports remain owner/admin-only.
- Current follow-up branch `feat/report-sharing-ui-20261227` adds owner/admin sharing controls in Reports (list eligible team members, grant/update permissions, revoke, inspect audit history) and chart-to-table drill-downs derived solely from immutable snapshot aggregate rows. It is not merged or deployed; exact-head CI is pending.
- Phase 5 remains ACTIVE pending deployed UI/chart follow-up, cross-report filter/export parity and authorized owner/recipient acceptance. Phase 6 is the next phase after Phase 5's technical exit evidence is complete. Phases 2/3 and Phase 4 hands-on user acceptance remain pending independently.


## Phase 5 close-out status — 27 December 2026

- PR #361 report sharing API deployed on `77b7e7cdbbd876cf1d1343494092ff6fe86b98a5` to both Render services. Exact-head Work Management/Backend CI including PostgreSQL and Docker passed; live anonymous access-control smoke passed.
- PR #362 adds owner/admin sharing UI, separate view/download permission-aware report actions, saved report definition controls for all eight catalogue types, and snapshot-derived aggregate chart/table drill-downs. It also tests creator export access and effective list permissions. Current PR head `01966f25558876ceeb479ecab5eebeda58b65fda`; exact-head workflows `52035824385` Backend CI and `52035824406` Work Management Build Checks pending.
- Do not close Phase 5 until PR #362 passes exact-head checks, merges, both Render services are LIVE on its merge SHA, and post-deploy smoke passes. Phase 6 remains gated. Authenticated owner/recipient acceptance remains separately recorded as pending if no authorized session is available.
