# Kaira Africa — Feature Audit Register

**Data Intelligence phase tracker:** See [DATA-INTELLIGENCE-PHASE-ROADMAP.md](./DATA-INTELLIGENCE-PHASE-ROADMAP.md). Phases 1 and 2 are implemented/deployed (Phase 2 user acceptance pending); Phase 3 statistical analysis is implemented/deployed with its technical exit gate passed (user acceptance pending); Phase 4 Audit and Reconciliation technical gate is closed/deployed (authenticated owner/admin UI acceptance pending); Phase 5 Reporting and Intelligence is ACTIVE; Phase 6 remains planned.

**Data Intelligence Phase 1 (2026-12-22):** Protected `/data-intelligence` workspace merged in PR #277 (`97fa8af1b94a46398c917f3dfdcd4dde928161e1`) and deployed to the frontend. It reuses the existing business-scoped revenue/customer/transaction analytics endpoints and completed-payment-by-currency endpoint; currency totals remain separate and the dashboard is read-only. Sidebar and generated SPA route registration are live. Import, cleansing, reconciliation, audit exception workflows and advanced statistical processing remain NOT IMPLEMENTED.

**Theme contrast update (2026-12-21):** Screenshot review identified a returning-user PIN page contrast problem. Further inspection found the appearance preference was only applied from `SettingsPage`, so direct entry/reload on public and authentication routes could miss the saved/system theme. The PIN page now uses semantic surface/foreground tokens; shared `lib/theme.ts` initializes saved/system appearance before any route renders and owns system-preference change handling; global CSS aligns native form text/placeholders with theme tokens. Exact-head checks and browser contrast verification remain pending; this is not yet proof that every route is contrast-safe.


**Verified release update (2026-11-17):** PR #224 (`a612c93e00c4ad35348880a8dff9413f262c155b`) added isolated Savings/Investment route acceptance coverage on current main. Backend CI run 44148981769 passed the fresh-database migration check, 81 PostgreSQL-backed acceptance tests, API `/health` boot check and Docker build; Work Management Build Checks run 44148981739 passed workspace typecheck/build/API tests. PR merged as `1cc370c51759ac70b43a474909ed27254afd4ff3`; frontend Render deployment `dep-dbua5lijnfac73bus5o0` and API deployment `dep-dbua5lijnfac73bus5e0` both reached `live` on that exact SHA. This is test coverage/release evidence, not proof of authenticated production financial CRUD or customer data behavior.

This is the implementation-level companion to [ENGINEERING_SOURCE_OF_TRUTH.md](./ENGINEERING_SOURCE_OF_TRUTH.md). Keep one row per feature area, and split rows further when the implementation has distinct API/data paths. Status must be evidence-based.

**Historical application-code QA baseline (verified 2026-10-29 20:20 UTC):** current main commit 760c6b0a4933576f6972454747a42f22851f0a11 is live on both Render services. Backend CI run 40947742617 passed typecheck/build/API tests, fresh-DB migration validation, health check and Docker build. Deployed-browser smoke run 40947742624 passed against the live frontend, including splash/onboarding/login branding, mobile widths, PIN/profile UI, CRM and inventory fixture flows, currency flags, Savings selector states, receipt sample print, navigation and transaction CSV. The browser suite intercepts app API requests with fixtures; this verifies deployed UI behavior, not authenticated production CRUD, tenant isolation, real Storage upload, or financial E2E. Live API access-control smoke run 40880341758 passed anonymous probes (HTTP 401) for auth, CRM, inventory, investments, savings and daily-ledger endpoints.

**Historical migration/security tracking note (verified 2026-10-29):** live drizzle.__drizzle_migrations contains 23 records (maximum ID 23; latest timestamp 1793272912826). Supabase's separate supabase_migrations.schema_migrations listing stops at 0017_work_time_tracking; do not use that separate listing alone to infer the application's Drizzle migration state. Read-only privilege checks confirm public.rls_auto_enable() cannot be executed by anon or authenticated but remains executable by postgres; generic TRUNCATE/REFERENCES/TRIGGER/MAINTAIN grants for anon/authenticated on public tables are zero. Storage remains private: inventory-images JPEG-only/204800 bytes/0 objects, customer-photos JPEG/PNG/WebP/2097152 bytes/0 objects, and profile-avatars JPEG/PNG/WebP/2097152 bytes/1 pre-existing object.

| Area | UI evidence found | API/data evidence | Current status | Next action |
|---|---|---|---|---|
| Dashboard / Overview | `/dashboard`, DashboardPage; adds practical Record → Review → Plan guidance, tutorials and Visual Assistant entry points with custom inline SVG artwork | Existing dashboard hooks and daily-ledger query; end-to-end data accuracy remains unaudited | UI GUIDANCE IMPLEMENTED IN CODE; DASHBOARD DATA NOT VERIFIED | Validate responsive layout, all links, KPI calculations, currency and empty/error states against production data |
| Team & permissions | `/team`, Settings tabs | Authorization requires audit | NOT VERIFIED | Test roles and tenant isolation |
| Business-to-business referrals | Owner-only /referrals route; green/gold Kaira page; unique link, copy/WhatsApp share, onboarding attribution; static SPA entry generated | PR #174 runtime implementation deployed; migration 0025 applied. PR #183 adds PostgreSQL acceptance tests; Backend CI run 41828303516 passed (71/71, zero skipped), including concurrent onboarding, independent referral attribution/no team-membership row, and unknown-code rollback. Production: 2 businesses, 2 distinct codes, 0 attributed businesses; RLS and no direct anon/authenticated business-table grants preserved. | IMPLEMENTED IN CODE + DATABASE ACCEPTANCE PASSED IN CI + DEPLOYED; AUTHENTICATED UI/ROLE/LOGIN-RETENTION/FULL TENANT-ISOLATION E2E NOT VERIFIED | Use isolated staging with two controlled business identities to verify owner/non-owner access, page refresh/copy/share, referral capture through login/onboarding, count increment, self-referral and already-associated-user rejection, and HTTP/data isolation across every business domain; do not create production test records; rewards remain future-only |
| Customers / CRM | `/customers`, `/customers/:id`, `/crm` | Business-scoped CRUD/search/interactions; PR #123 validates photo data URLs and 2 MB boundary; PR #126 validates private object paths; PR #142 restricts signed previews to the configured project and customer-photos bucket | DEPLOYED UI FIXTURE SMOKE PASSED for create/search/edit/photo upload/remove/activity/CSV; AUTHENTICATED API/TENANT E2E NOT VERIFIED | Test real authenticated CRUD, optional DOB search, notes/follow-ups, photo upload/replace/reload/remove, signed-link failure/retry, roles, cross-business denial and export/print in isolated staging or an authorized session |
| Transactions | `/transactions` | Shared currency picker displays visible GMD/NGN/USD/EUR/GBP flags; CSV export uses escaped customer data and includes references | DEPLOYED UI FIXTURE SMOKE VERIFIED currency flags and CSV export; AUTHENTICATED CRUD/PAYMENT SAFETY NOT VERIFIED | Test real transaction CRUD/status/payment behavior, currency persistence, report consistency and tenant isolation |
| Data Intelligence foundation | `/data-intelligence`; protected route; INSIGHTS & INTELLIGENCE sidebar destination; generated SPA route for direct loads/refresh | Reuses authenticated business-scoped revenue, customer and transaction analytics endpoints plus completed payment totals grouped by currency; no new database writes or schema migration | IMPLEMENTED ON FEATURE BRANCH; CI / RESPONSIVE BROWSER QA / DEPLOYMENT NOT VERIFIED | Run exact-head frontend typecheck/build and backend tests; verify owner/manager/staff tenant scoping, GMD period totals, currency-separated lifetime totals, loading/error/empty states, direct URL refresh and 320–desktop widths; then merge only after required checks and verify Render SHA |
| Analytics | `/analytics` | Existing analytics hooks/routes and GMD-denominated revenue/volume calculations | EXISTING DASHBOARD; CALCULATION / FILTER / TENANT QA NOT VERIFIED | Validate calculations, date filters, currency labels and tenant isolation; preserve this page while Data Intelligence is expanded |
| Standard reports | `/reports`; source-backed snapshot catalogue, snapshot tables/charts, PDF/XLSX, owner/admin sharing controls | PRs #330–#359: immutable business-scoped snapshots for revenue, transactions, customers, activity, Daily Ledger, inventory, savings and investments; repeatable-read capture, UTC half-open dates, currency separation/minor-unit precision, source coverage/watermarks/method version/content hash, small-cell suppression, snapshot-grounded explanations, and PDF/XLSX exports from the same saved snapshot. PR #361 merged/deployed on `77b7e7cdbbd876cf1d1343494092ff6fe86b98a5`; independent view/download grants, same-business active manager/staff recipients, owner/admin grant/revoke endpoints, permission audit history and export enforcement. Branch `feat/report-sharing-ui-20261227` adds owner/admin UI for grants/revocation/audit history plus snapshot-derived selectable bar charts linked to their exact aggregate table rows; branch checks pending | API SHARING FOUNDATION LIVE; UI + SNAPSHOT CHART/TABLE DRILL-DOWN IN CI; AUTHENTICATED OWNER/RECIPIENT ACCEPTANCE NOT VERIFIED | Complete exact-head CI and deployment for sharing UI/chart drill-down; verify filters/timezone and PDF/XLSX content parity, chart/table values and permission scenarios in an authorized signed-in session. No record-level customer/transaction drill-down is exposed |
| Activity | `/activity` | Existing API path requires audit | NOT VERIFIED | Verify event source, authorization and pagination |
| Notifications / Task assignment alerts | `/notifications`; Settings → Schedule & alerts | Authenticated list/read APIs; task creation/reassignment/status changes persist in-app alerts; PR #104 adds idempotent due-today/overdue reminders; PR #105 adds per-user in-app reminder preference | IN-APP REMINDERS + OPT-IN SMTP EMAIL OUTBOX DEPLOYED; SIGNED-IN E2E / REAL EMAIL DELIVERY NOT VERIFIED; WEB PUSH NOT IMPLEMENTED | Validate signed-in settings/reminder behavior; review PR #107 retry/outbox tests; then implement PWA service-worker push subscription/VAPID and test real opted-in devices. Do not claim email delivery until SMTP transport and delivery records are verified |
| Profile | `/profile` | Profile API/storage require audit | NOT VERIFIED | Verify photo persistence, remove/default avatar, print logo separately |
| Settings & Appearance / Theme contrast | `lib/theme.ts` initializes saved light/dark/system preference before any route renders; Settings appearance selector uses the same helper; PIN login uses semantic theme surfaces; global CSS sets native form-control text and placeholder colors from theme tokens | Device-local preference only; frontend-only changes, no auth/API/database changes | THEME INITIALIZATION + PIN SURFACE + FORM CONTROL SAFEGUARDS IMPLEMENTED ON FEATURE BRANCH; EXACT-HEAD CI / BROWSER VERIFICATION PENDING | Verify auth/public/app/admin routes in light, dark and system modes; test OS theme changes, preference persistence after reload, native select/input/placeholder visibility, disabled/error/loading states and WCAG contrast at mobile/tablet/desktop sizes; audit remaining hard-coded foreground/surface combinations |
| Inventory | `/inventory`; `InventoryPage.tsx` | Business-scoped CRUD/stock movements; private JPEG-only inventory-images bucket (200 KB); PR #123 validates Base64/signature/size; PR #126 validates object paths; PR #142 restricts signed previews to the configured project and exact bucket | DEPLOYED UI FIXTURE SMOKE VERIFIED product creation, JPEG compression/upload, NGN selection and stock movement; PRIVATE STORAGE/AUTHENTICATED PHOTO WORKFLOW NOT VERIFIED | Test real upload/replace/reload/remove, 200 KB boundary, invalid MIME/signature, signed-link failure/retry, private-object denial and stock/currency persistence in isolated staging; no production test upload was performed |
| AI Reports & Insights | `/ai-reports`, AiReportsPage | `getAiInsights`, `generateAiInsights`, analytics and ledger calls visible | EXISTING PAGE; AI MODE NOT VERIFIED | Trace backend generation; test rule-based/model-configured/unconfigured modes and privacy |
| Smart Calculator | `/calculator`; responsive standard calculator with safe expression parsing, live result preview, keyboard support, session-only history, profit/margin/markup, discount and tax tools (merged PR #118) | Client-side calculations only; no business records or API writes | MERGED AND DEPLOYED ON MAIN 72f0986; PR-HEAD CI PASSED; MANUAL INTERACTION NOT VERIFIED | Test operator precedence, parentheses, divide-by-zero, decimal/negative inputs, keyboard controls, business tools and narrow-screen layout; keep history session-only and clarify percentage semantics |
| Daily Ledger / Daily Sales | `/daily-ledger`; currency selector scopes entries, summaries, outstanding debt, trends/categories, print/CSV and inventory choices to GMD/NGN/USD; linked sale updates stock + movement + ledger in one transaction | PR #121 provides currency scoping and same-currency allocation; PR #128 hardens debt allocation against malformed amounts and unsafe aggregate totals with oldest-first/exact-payoff/overpayment tests | MULTI-CURRENCY RELEASE LIVE; DEBT ALLOCATION TESTS PASSED; AUTHENTICATED E2E NOT VERIFIED | Test all currencies, linked sale atomicity, insufficient stock, same-currency payment and cross-currency rejection, dates/pagination, print/CSV and business isolation |
| Investments | `/investments`; `InvestmentPlannerPage.tsx` | Authenticated plan/daily-record endpoints and minor-unit storage; PR #127 extracts/tests cost, revenue and profit constraints, zero/negative/unsafe amount cases | IMPLEMENTED IN CODE; VALIDATION TESTS PASSED; AUTHENTICATED E2E NOT VERIFIED | Verify Other category, daily records/status, date boundaries, currency/business isolation, CSV/print, navigation and persistence in an authorized session |
| Savings | `/savings`; `SavingsPage.tsx` | Goal/unassigned pools remain separated by currency; advisory transaction lock serializes withdrawals; PR #129 guards safe-integer overflow; PR #224 adds disposable-PostgreSQL route acceptance for goals, deposits, withdrawal guards, currency matching, tenant isolation, full ledger totals and investment plans/daily actuals; 81 acceptance tests passed in Backend CI run 44148981769 | UI FIXTURE SMOKE PASSED; ROUTE ACCEPTANCE + 81 POSTGRESQL TESTS PASSED IN CI; FINANCE TEST-ONLY RELEASE DEPLOYED ON MAIN 1cc370c; AUTHENTICATED PRODUCTION CRUD/CONCURRENCY NOT VERIFIED | Next: controlled authenticated tests for real goal/unassigned/currency separation, concurrent withdrawals, business isolation, date boundaries, progress, CSV/print/PDF and responsive states. No production test entries created |
| Receipt Branding | `/receipt-branding` | Private branding upload path; PR #146 bounds image-decode wait before printing; PR #147 installs the browser print spy in the current and future documents | DEPLOYED UI FIXTURE SMOKE PASSED logo upload failure/success, sample print and preview assertions; AUTHENTICATED STORAGE/PRINT E2E NOT VERIFIED | Test signed-in logo persistence/reload/private object access and real PDF/print output; investigate literal object/object UI report with an authorized session |
| Billing | `/billing` | Billing backend requires audit | NOT VERIFIED | Verify actual plans/payment state and no fake locks/countdowns |
| Work Management — Tasks | `/work-management/:section`, WorkManagementPage | `work-management.ts`; `work_tasks`, `work_task_events` | IMPLEMENTED IN CODE; PRODUCTION E2E NOT VERIFIED | Signed-in create/edit/status/refresh/authorization tests |
| Work Management — Projects | WorkManagementPage section | `work_projects` | IMPLEMENTED IN CODE; PRODUCTION E2E NOT VERIFIED | Create/edit/group tasks/refresh/authorization tests |
| Work Management — Meetings & Minutes | WorkManagementPage section | `work_meetings` | IMPLEMENTED IN CODE; PRODUCTION E2E NOT VERIFIED | Save agenda/attendees/notes/decisions and verify refresh persistence |
| Work Management — Calendar & Schedule | `/calendar`, CalendarSchedulePage; shared searchable IANA time-zone selector in settings and meeting form (PR #110 merged as `67544481977f11767a1fb9d4a1645cbbaac0aac6`) | Business-local overdue/date-only filtering; meeting edit preserves the original instant when wall time is unchanged; nonexistent/ambiguous DST wall times rejected; meeting list displays saved zone | DEPLOYED ON FRONTEND + API; SIGNED-IN CROSS-ZONE TEST NOT VERIFIED | Test Banjul/Lagos/London/New York and DST transitions with authenticated sessions; standalone events, recurring events and external calendar sync remain NOT IMPLEMENTED |
| Work Management — Notes & Documents | Protected `/work-notes` page with searchable, categorized, pinnable written notes; create/edit/delete and print; custom inline SVG hero; tutorial added | `work_notes` schema and `0014_work_notes.sql`; authenticated `/api/work/notes` CRUD/search with `requireUser` and business-scoped filters; written notes only, no file uploads | DEPLOYED; AUTHENTICATED E2E NOT VERIFIED | Main commit `92cb9c65b3bebbc640406f602aed6afc77f39bf0` is live on frontend and API; migration `0014_work_notes` is recorded in Supabase and `public.work_notes` exists with 9 columns. CI typecheck/build/API tests/fresh-DB migration passed. Next: signed-in CRUD/search/pin, cross-business isolation, empty/error/mobile/print checks; file attachments remain NOT IMPLEMENTED |
| Work Management — Reminders | Settings → Schedule & alerts; task reminders use business time zone | PR #104 scheduler creates idempotent in-app due-today/overdue reminders; PR #105 applies business timezone and per-user in-app opt-out; PR #107 proposes opt-in SMTP email with durable outbox, retries and audit fields | IN-APP REMINDERS + SMTP EMAIL OUTBOX DEPLOYED; REAL EMAIL DELIVERY NOT VERIFIED; WEB PUSH NOT IMPLEMENTED | Verify signed-in due/overdue, independent in-app/email opt-ins, SMTP delivery/retries and terminal-failure audit; then implement VAPID/PWA push subscriptions and delivery |
| Work Management — Time Tracking / Team Presence | Protected `/work-time` page for employee-owned start/stop sessions, optional task ID and note, recent entries and elapsed durations; explicitly discloses no screen/keystroke monitoring | `work_time_entries` schema and migration `0017_work_time_tracking.sql`; authenticated current/start/stop/list APIs, business scope, task validation, one-open-session constraint; cross-business active-session conflict fixed in PR #101 | DEPLOYED; SIGNED-IN PRODUCTION E2E NOT VERIFIED | Test start/stop, duplicate active session, task isolation, manager reports and durations. Online/away/offline presence, heartbeat, idle rules, timesheet approval/editing and export remain NOT IMPLEMENTED |
| Work Management — Proposals & Quotations | No dedicated destination found in checked routes | Not yet audited | NOT IMPLEMENTED / NOT VERIFIED | Implement proposal line items, statuses, PDF/print and safe conversion |
| Work Management — Client/Team Workspace / Chat & Announcements | Protected `/team-chat` page with message/announcement composer, conversation list, polling and Load older messages control | `team_messages` schema and migration `0016_business_team_chat.sql`; business-scoped GET/POST; PR #102 fixes cursor-before-limit and PR #103 adds older-message pagination | DEPLOYED; LONG-HISTORY SIGNED-IN E2E / CROSS-BUSINESS ISOLATION NOT VERIFIED | Test 100+ message pagination, retries, duplicates, tenant isolation and role permissions; replies and moderation controls remain NOT IMPLEMENTED |
| Work Management — Automation | No dedicated destination found in checked routes | Not yet audited | NOT IMPLEMENTED / NOT VERIFIED | Define trigger/action model and audit log; no fake toggles |
| Freelancer & Remote Work Copilot (formerly Visual Assistant / VA Workspace) | Protected `/visual-assistant` page positioned for freelance and remote work: client brief prompts, proposal/task breakdown/progress update suggestions, session-only history and privacy/capability notice; sidebar label is now Freelancer & Remote Work | Authenticated `/api/ai/assistant` endpoint; configured Responses API; no Kaira DB persistence; suggestions are text-only and do not create tasks automatically | UI POSITIONING UPDATED IN BRANCH; authenticated live AI response NOT VERIFIED | Validate page/sidebar desktop/mobile, authenticated response and provider-unconfigured error; next connect reviewed copilot outputs to task/project creation with explicit confirmation. Presence, time tracking, chat, image/screen/OCR/file/voice analysis remain separate unimplemented features |
| AI meeting transcription | Prior Work Management page indicates Coming Soon | No real transcription pipeline verified | NOT IMPLEMENTED | Implement only with consent/privacy, audio pipeline, provider/configuration, retention, auth and tests |
| Tutorials & Courses | `/tutorials`, searchable course cards with custom inline SVG artwork, practical lesson steps/tips; written guidance for business analysis, audit/reconciliation, statistical methods, currency exchange, snapshots/exports and safe imports | Content-only frontend; no placeholder video links; PR #343 deployed current route/navigation foundation; this branch expands search to include lesson tips and clarifies source-activity limitations | WRITTEN CONTENT IMPLEMENTED; CONTENT ACCURACY REFINEMENT IN PR; SIGNED-IN UI ACCEPTANCE NOT VERIFIED | Validate signed-in route/navigation/search, course jump and lesson expansion, responsive cards and instructions against current deployed pages; add video only when verified assets exist |
| Calendar/meeting export and page PDF/print | Some export requirements discussed across modules | Per-module paths need audit | NOT VERIFIED | Test each agreed print/PDF workflow |
| Mobile/Desktop navigation | Shared `AppShell`, `Header`, `Sidebar`, `MobileNav`; PR #118 adds close-on-route-change for mobile drawer, hamburger toggle, logo click trigger, collapsible desktop sidebar with compact logo that returns to compact mode after selecting a destination, and Smart Calculator route | Wouter route changes close mobile drawer; selecting a desktop destination collapses the sidebar; logo/hamburger can expand it again | MERGED AND DEPLOYED ON MAIN 72f0986; PR-HEAD CI PASSED; DEVICE INTERACTION NOT VERIFIED | Test logo/hamburger open/close, select Investment/Savings/Calculator then confirm drawer closes, outside/escape close, desktop collapse/expand, focus/keyboard, 320px mobile and tablet widths; verify every route and no orphan links |

## Supabase advisor findings — hardening deployed and checked (2026-10-29)

PR #112 is merged as `e5372e6c23120929d7df20c1f6c66649e0675020`; both Render services report it live, and the API's Drizzle migration table records migration ID 23 at timestamp `1793272912826`.
- Before deployment, `public.rls_auto_enable()` was a `SECURITY DEFINER` event-trigger function owned by `postgres`, with EXECUTE available to `anon` and `authenticated`. After migration, read-only checks show `anon_execute=false`, `authenticated_execute=false`, and `postgres_execute=true`.
- Before deployment, generic roles had unnecessary TRUNCATE/REFERENCES/TRIGGER grants (and PostgreSQL 17 MAINTAIN where supported) across public tables. After migration, the read-only `information_schema.role_table_grants` query returned zero matching grants for `anon` and `authenticated`.
- The security advisor now reports only the informational `rls_enabled_no_policy` finding on 32 tables; the two `SECURITY DEFINER` execution warnings are no longer present. Do not create broad RLS policies solely to silence the informational finding: the API currently owns authentication and business-scoped access, and generic roles have no direct SELECT/INSERT/UPDATE/DELETE grants on these application tables.
- Investment and savings tables exist with RLS enabled and zero current rows. No production records were inserted or modified during this verification.

## Production verification evidence
## Latest release and production verification evidence (2026-10-29 20:20 UTC)

- **Current main/deployment:** 760c6b0a4933576f6972454747a42f22851f0a11 is live on both Render frontend and API.
- **CI:** main CI run 40947742617 passed workspace/typechecks, frontend build, API tests, fresh-DB migration validation, health check and Docker image build.
- **Deployed-browser smoke:** run 40947742624 passed. It verified live splash/onboarding/login branding and timing; desktop/mobile layouts; 16 navigation destinations; PIN/profile UI; CRM fixture CRUD/search/edit/photo/activity/CSV; inventory fixture create/photo compression/upload/stock movement; visible currency flags and selected flags across Inventory, Transactions, Daily Ledger, Investment Planner and Savings; receipt-branding fixture logo upload/error/print flow; profile failure recovery; dashboard period control; mobile daily-ledger nav; and transaction CSV escaping/reference export. App API calls in this browser suite are intercepted with test fixtures; it is not proof of authenticated production persistence or tenant isolation.
- **Anonymous access control:** run 40880341758 confirmed anonymous auth/CRM/inventory/investment/savings/ledger requests return HTTP 401.
- **Supabase read-only checks:** migration journal contains 23 records (max ID 23); public.rls_auto_enable() execute privileges are false for anon and authenticated, true for postgres; generic unsafe table grants count is 0. inventory-images is private/JPEG/200 KB/0 objects; customer-photos private/JPEG+PNG+WebP/2 MB/0 objects; profile-avatars private/JPEG+PNG+WebP/2 MB/1 pre-existing object.
- **Data safety:** no production customer records, financial entries, or Storage objects were created/modified during this QA continuation.



| Check | Evidence | Result |
|---|---|---|
| Work-management PR merged | PR #87; merge commit `a0e8baf755ca40afa1515b6e53970d3a2a0563cc` (historical baseline) | VERIFIED AT THAT TIME |
| Render frontend/API deployment | Previous handover reported both live on merge commit | RECHECK CURRENT DEPLOY |
| Work-management tables exist | Previous read-only Supabase query found `work_meetings`, `work_projects`, `work_task_events`, `work_tasks` | VERIFIED AT THAT TIME; RECHECK AFTER CHANGES |
| RLS enabled / no direct SELECT grants for anon/authenticated on those tables | Previous read-only Supabase check | VERIFIED AT THAT TIME; re-audit all operation grants/policies and API scoping |
| Authenticated production CRUD smoke test | No evidence available in this audit | NOT RUN / NOT VERIFIED |
| Notes & Documents production release | Main commit `92cb9c65b3bebbc640406f602aed6afc77f39bf0`; both Render services live on that commit; Supabase migration `0014_work_notes` recorded and table existence/9 columns verified on 2026-10-28 | DEPLOYMENT AND SCHEMA VERIFIED; authenticated CRUD E2E NOT RUN | No production user records were created or changed during this verification. Finish signed-in non-destructive smoke tests and verify business isolation before calling the feature production-verified |
| Visual Assistant real workflow | PR #89 merged as `ac4b6f5527343456bdb3d962d8847e2281321fff`; CI passed for PR head | IMPLEMENTED IN CODE; production workflow NOT VERIFIED |

## Update policy

When a feature changes, update its row in the same PR and include test/deploy evidence. Never change status to VERIFIED IN PRODUCTION without recording the checked commit SHA, test path, expected result, actual result, and date. If a test cannot be run, record the blocker instead of implying success.


| White-label Branding & Paid Entitlements | Receipt Branding and Billing pages exist; Billing UI explicitly says Coming soon | No verified subscription entitlement engine, paid-period enforcement, or automatic fallback from customer branding to Kaira Africa branding | NOT IMPLEMENTED / NOT VERIFIED | First build real plan catalogue and subscription/payment state; define Starter/Pro/Max entitlements, term/usage limits, grace/expiry rules, then gate custom logo/brand on active paid entitlement. Printouts, emails, push and in-app notices must follow the same effective branding policy; never claim a payment is active without a verified provider event |


## Product-owner direction — freelance and remote-work platform (2026-10-28)

Kaira Africa must serve small-business operators and remote workers/freelancers who manage client deliverables, workload, assignments, deadlines and progress. The former “Visual Assistant” entry is being positioned as “Freelancer & Remote Work” so the purpose is clear: help users turn client briefs into proposals, milestones, task lists, estimates and progress updates. AI-generated drafts must remain reviewable; no AI action should create or modify records without explicit confirmation. The assistant must not claim to visually inspect screens or uploaded files unless those capabilities are implemented and tested.

Agreed connected scope to preserve across phases: (1) in-app task notifications, web push/PWA and email fallback, configurable due-date reminders and overdue escalation; (2) business-scoped team chat and announcements; (3) transparent staff presence (online/away/offline) and task-linked start/stop time entries, with employee visibility and manager reports; (4) subscription plans Starter/Pro/Max with verified payment state, expiry/grace rules, usage entitlements and automatic fallback to Kaira Africa branding after custom-brand entitlement expires; (5) freelancer/client workspace with proposals, deliverables, project/task tracking and progress updates. Do not implement covert keystroke/screen monitoring. Do not treat this scope register as evidence that the features are implemented.


## Historical QA audit reconciliation (2026-10-29)

PR #58 was merged as `9d5a66062a0884ebee4f9b98e7f9468b78f77c99`, preserving `docs/qa/2026-10-24-full-project-audit.md` as a dated historical snapshot. Its actionable findings remain open unless explicitly covered by newer evidence: browser interaction/E2E coverage; execution of the safe production verification script; authenticated CRM CRUD/photo and tenant-isolation tests; OpenAPI-generated contract discipline; storage negative tests; Redis degradation monitoring; and the manual regression matrix. PR #113 adds unit-level inventory image path/signed-URL tests, but does not replace the still-required authenticated production upload/replace/reload checks. Do not treat the historical report's old main SHA or deployment status as current.


## CRM photo reliability follow-up (2026-10-29)

PR #116 merged to main as fb204fba47053acc6b34ae8677e743dca6406fe5; both Render services were verified live on that commit. Authenticated photo upload/replace/reload/remove and tenant-isolation remain unverified.


## Continuation record — appearance and inventory/daily-sales consistency (2026-10-29)

- Source inspection confirmed the Appearance tab was a non-functional selector: its state changed only the selected card, no root dark class was applied, and the page explicitly said theme switching was not wired up. PR #117 merged as f0d1881090e279ce051ace7a5ecbb10b36a17b64 after typechecks, frontend build, API tests, fresh-DB migration validation, health check and Docker build passed. Both Render services started deploying this commit; confirm live SHA before claiming release. Authenticated/browser theme interaction and contrast remain unverified.
- Source inspection confirmed the Daily Sales & Expense Book already reads the inventory product list and the API can atomically record a linked sale, decrement stock, write a stock movement, and insert the ledger entry. However, the ledger API currently accepts GMD only while inventory supports GMD/NGN/USD; the previous selector could offer non-GMD products and store their amount under GMD. The branch restricts linked sale choices to GMD-priced products and adds a backend currency mismatch guard so such sales cannot silently be mislabeled. Proper NGN/USD ledger filters and per-currency summaries remain not implemented and must be completed before enabling those products in daily sales.
- Inventory plus/minus buttons are stock adjustments, not a complete point-of-sale flow. Their copy now distinguishes stock removal from a recorded sale; users must record a real sale in Daily Sales & Expense Book to capture revenue and update stock together.
- No production business records or Storage objects were changed. Required checks: frontend/backend typecheck, frontend build, API tests, fresh DB migration validation, Docker build, Render deploy verification, and authenticated/isolated tests for theme persistence/system switching, linked GMD sale + stock update, insufficient stock, and currency mismatch.


## Continuation record — calculator and navigation (2026-10-29)

- Branch `feat/smart-calculator-and-navigation-fix` adds a protected `/calculator` route and Smart Calculator sidebar destination. Standard mode uses a safe expression parser (no `eval`), real-time preview, keyboard input, recent session history, clear/delete, and business tools for gross profit/margin/markup, discount and percentage-based tax/charge. It does not write to business records. CI and device interaction are pending.
- Navigation repair in the same branch closes the mobile drawer on route changes, makes the mobile hamburger a toggle, adds a clickable Kaira logo trigger, and collapses the desktop sidebar after a destination is selected; the logo/hamburger expands it again. Expanded sidebar shows the full logo and labels; collapsed sidebar shows a compact logo and icon links. Focused accessibility and mobile-width tests remain required.
- No production business data or storage objects were changed.


## Release reconciliation — calculator and navigation (2026-10-29)

- PR #118 merged as `72f098646846c9985be8057aeef6bb0d86c24f3c`. Both Render services are live on that SHA. PR-head frontend typecheck/build, backend typechecks/tests/fresh-DB migration/health check and production Docker build passed. Main post-merge Docker/browser smoke workflows are being checked separately.
- Smart Calculator is now in the deployed route/sidebar. Its standard calculator uses a safe parser, live result preview, keyboard support, copy, and session-only history; Business mode provides profit/margin/markup, discount and tax/charge calculations. No ledger writes are made.
- Navigation fix is deployed: mobile drawer closes on route change; mobile logo/hamburger toggle the drawer; desktop sidebar collapses after a destination is selected and can be expanded with the header hamburger or sidebar logo. Manual device-level interaction is still NOT VERIFIED.


## Continuation record — currency-specific daily sales (2026-10-29)

- PR #121 merged as `3681d354f5685559900aeb96a1f21b3a6a53ece1` and both Render services report this commit live. The release addresses the audited mismatch between multi-currency inventory and the GMD-only ledger. The ledger form/report selector scopes entries and all financial summaries/charts to one selected currency (GMD, NGN or USD); linked inventory products are selectable only when their currency matches.
- The API validates GMD/NGN/USD for entries and queries, scopes list/totals/trend/expense-category queries by currency, filters outstanding debt by currency, and applies debt payments only to debts in the same currency. Product-linked sales continue to update stock quantity, movement and ledger entry within one transaction, with a safe amount-limit guard.
- PR-head typechecks/build, API tests, fresh-database migration validation, health check and Docker build passed. Main post-merge Docker check is still running; authenticated CRUD, tenant isolation, print and CSV behavior remain unverified. GMD remains the default for compatibility. No production records were changed.


## Release reconciliation — multi-currency daily ledger (2026-10-29)

- PR #121 merged as `3681d354f5685559900aeb96a1f21b3a6a53ece1`; both Render frontend and API are live on that commit. PR-head CI passed. The post-merge Docker workflow is still running; deployed splash/onboarding browser smoke passed.
- Daily Sales & Expense Book now supports GMD, NGN and USD through a selected-currency filter, with currency-specific entries, summaries, outstanding debt, trend/category charts, print/PDF, CSV and matching inventory product options. Debt payments are restricted to debts in the same currency, and linked product sales retain transactional stock/movement/ledger updates.
- Authenticated end-to-end checks across currencies, tenant isolation and actual print/CSV output are still NOT VERIFIED. No production business records or Storage objects were changed.


## QA continuation release — photo safety, access control and financial validation (2026-10-29)

- PR #123 (`2dae9796cf82cdaa8569e9f525787e0093eec07a`) added CRM/inventory photo data-URL validation, canonical Base64 and file-signature checks, and exact 2 MB/200 KB boundaries. Typecheck/build, API tests, fresh-database migration validation, health check and Docker build passed; Render deployed the release.
- PR #124 (`716a7be3cb3a35c73d113d8a7de69280a245d496`) expanded safe production verification with anonymous-access checks; PR #125 (`8003150d8bb3ee015dcef4bba81fc36ad0fa56e5`) added the live scheduled/push-triggered workflow. Live run [40878832914](https://github.com/RoyalFinTech/Kaira-Africa/actions/runs/40878832914) passed: auth/me, CRM, inventory, investments, savings and daily-ledger endpoints all returned HTTP 401 without credentials.
- PR #126 (`5fa81e0fccaa4090abe3e2f4fbd05e4ef92a8273`) hardened private photo paths and rejects traversal/nested/encoded/backslash paths before signing or cleanup. PR #127 (`e2a2b2d0ab35be2367c818151d100b7ae8b8f089`) tests investment amount constraints; PR #128 (`f4579fe41ff6649f0df871bca53901449ac66518`) hardens debt allocation; PR #129 (`74c39e0a6db676a00511efe0460d395ffad3c1c3`) guards savings balance overflow. All PR-head typecheck/build, API tests, fresh-DB migration/health checks and Docker builds passed; current main and both Render services are live on `74c39e0a6db676a00511efe0460d395ffad3c1c3`.
- No production customer records, financial entries or Storage objects were created/changed for QA. Read-only checks found the CRM, inventory, investment and savings tables empty; the profile-avatar bucket had one existing object.
- Still NOT VERIFIED: authenticated CRM/inventory photo upload/replace/reload/remove; customer CRUD/notes/export; investment/savings CRUD and concurrent withdrawals; multi-currency ledger CRUD/stock atomicity/debt payment; print/CSV/PDF in signed-in sessions; and cross-business isolation under two authenticated test identities. These require isolated staging data or an authorized test session; anonymous 401 checks are not a substitute.

## Continuation record — currency, private-photo and print QA (2026-10-29)

- PR #139/#140 currency formatting, currency picker flags, inventory print photos and daily-sales product photo preview are merged; PR #141 removes the misleading Other inventory-category suggestion; PR #142 restricts signed photo previews to the configured Supabase project and exact private bucket. PR #146 bounds image decoding before print; PR #147 installs the print spy in the current and future browser documents.
- Live smoke exposed and fixed test-harness issues rather than silently treating them as passes: flag emoji are intentionally aria-hidden, so tests now locate options by currency code and independently assert visible flag nodes; the Savings goal selector is tested only after switching into New goal mode; the print spy survives full document navigation.
- Final deployed-browser smoke run 40947742624 passed on application commit 760c6b0a4933576f6972454747a42f22851f0a11. CI run 40947742617 also passed. The print helper now bounds HTMLImageElement.decode() waiting to avoid an indefinite print stall.
- **Still not verified:** authenticated production CRUD and persistence, cross-business isolation under two identities, real private Storage upload/replace/reload/remove, multi-currency ledger/stock/debt transactions against production, investment/savings persistence and concurrent withdrawals, and real PDF/print outputs in a signed-in session. Use isolated staging data or an authorized test session; do not create synthetic production data.
- Other outstanding audit items remain open: OpenAPI contract discipline, Redis-degradation monitoring, manual regression matrix, web push/VAPID, verified paid entitlements, proposals/quotations and automation. Do not mark these implemented from this release.



## Current continuation record — production release and business referrals (2026-11-03)

- Current main at this checkpoint: 07c7f63a3b9e1df1c01d38da2487d6a07b784aaa. This supersedes earlier historical baselines.
- PR #172 and PR #173 are merged; all three Render services (frontend, API and admin static) were verified Live on current main. PR #172 adds Kaira logo to the team invitation page, invited-phone PIN continuation, expiry/resend fixes and migration 0024. PR #173 adds mobile header/dashboard/calculator responsive fixes. Their workspace and Backend CI, including Docker image build, passed.
- Read-only production Supabase check: Drizzle migration ledger count 25/max ID 25; public.businesses row count 2; RLS enabled; anon/authenticated have no direct SELECT/INSERT privileges. No production business records were altered.
- PR #174 is IN PROGRESS and NOT DEPLOYED. It adds separate business-to-business referral links (never team invitation), owner-only /referrals page, unique KAI code, copy/WhatsApp share, onboarding capture/attribution and migration 0025.
- PR #174 current head after OpenAPI diff correction: f5d9563b0cb9ec9b5ab7012d8487b74a8dd1854d. Latest required CI run IDs are 41712804649 (Work Management Build Checks) and 41712804625 (Backend CI); re-check before merge. OpenAPI contract was corrected to one /businesses creation endpoint, one /businesses/me route, one /businesses/me/referral route and one BusinessReferralSummary schema; file size is about 47 KB / 1,933 lines. Do not reintroduce a broad generated OpenAPI diff.
- Referral codes do not grant workspace membership or data access. No rewards/payouts/paid feature unlocking have been implemented or promised. Do not expose real referral codes in logs or handovers.
- Full continuation record: docs/engineering/2026-11-03-KAIRA-AFRICA-CONTINUATION-HANDOVER.md. Continue updating this audit with exact tests, deploys, migrations and gaps. Authenticated E2E and physical device testing remain separate requirements.


### Referral static-entry acceptance (2026-11-03)

The explicit Render static SPA route generator now includes /referrals. Verify the frontend build generates the extra entry and that direct loads/browser refresh work after deployment; owner-only API authorization remains required. Commit: 4a9172820054f63342907cce2dd394d6d29cb082.


## Live release verification — business referrals (2026-11-03)

- PR #174 merged as 73f5ba1d3af5e4fcb31b53574465dc2bec9a4586. Work Management Build Checks 41714635692 and Backend CI 41714635727 passed on final PR head 1ef0cdab662517d39fd6e8a3a8806a7a45c4cfe2; Backend CI included Docker build.
- Render API dep-dbl4el942hec73c7hqdg, frontend dep-dbl4elh42hec73c7hqqg and admin dep-dbl4elh42hec73c7hqmg were all verified Live on 73f5ba1.
- API logged “Migrations applied successfully.” Supabase Drizzle ledger count 26/max 26. Two businesses, two codes present, two distinct, zero null; referral-code unique index, referred-by index/FK verified. RLS enabled; anon/authenticated direct SELECT/INSERT privileges false. Attributed business count is zero. Actual codes were not read or output.
- Frontend and admin static builds both logged 35 SPA route entries, including /referrals.
- The referral page/code is deployed. Authenticated owner page/share and full referral signup/count flow have not been exercised with controlled user accounts; do so in isolated staging. Do not create production business/test referrals.
- No referral rewards, bonuses, payouts or paid-feature unlocking are enabled.



## Latest release checkpoint — 2026-11-03

- Main: 3c0a73fea6ce4372773b45e73f8746e31859e478.
- Referral feature PR #174 merged/deployed on 73f5ba1. Migration 0025 applied, two business codes present/distinct/no null, unique index/referrer index/FK present, RLS true, generic anon/authenticated business SELECT/INSERT false, zero attributed businesses.
- Desktop PWA guidance PR #176 merged/deployed on 3c0a73f. Workspace 41715633932 and Backend CI 41715633934 passed including Docker. API, frontend and admin static Render deployments all verified Live on 3c0a73f.
- Desktop browser/device acceptance is still NOT VERIFIED. Verify native beforeinstallprompt case, browser without event, right-edge card, manual help, dismissal and standalone. Mobile iOS/Android PWA, service worker and 320/360/390/430px viewports remain manual QA.
- Referral authenticated staging E2E remains NOT VERIFIED. Do not create production referral/test businesses or expose actual codes. All rewards/payout/paid feature unlocking remain future-only.


## Latest repository/deployment SHA — 2026-11-03 20:58 UTC

Latest GitHub main is 61eb8e53a02035a809cd9b2e4e1b16f6ac2e627b, a docs-only commit. The latest application-code release remains 3c0a73fea6ce4372773b45e73f8746e31859e478. All three Render services were verified Live on 61eb8e5 (API dep-dbl4l0p42hec73c7qveg, frontend dep-dbl4l1142hec73c7qvr0, admin dep-dbl4l0p42hec73c7qvn0). Referral migration 0025 remains applied/verified in Supabase; PWA physical browser acceptance and referral authenticated staging E2E remain NOT VERIFIED.


## Current checkpoint addendum — 2026-11-04

- Current production main at start of this audit continuation: `dd29ae76bbd035938626979daaaf397be86b204d`; all three Render services verified Live on this exact SHA (API `dep-dbl4n2c9v7es73aud6vg`, frontend `dep-dbl4n2c9v7es73aud78g`, admin `dep-dbl4n2c9v7es73aud7e0`).
- Business-to-business referral links are implemented and deployed (PR #174 / migration 0025). Read-only Supabase check: 2 businesses, 2 codes present, 2 distinct codes, zero attributed businesses; businesses RLS true; anon/authenticated SELECT/INSERT privileges false; referral self-FK and both indexes verified. Actual code values intentionally not read or displayed.
- UI is confirmed in code at owner-only Sidebar GROWTH > Refer a Business and `/referrals`; mobile More drawer reuses Sidebar. Referral page uses official Kaira branding, permanent link, copy, prefilled WhatsApp, count and honest “rewards not active” copy. API enforces owner access and independent workspace attribution. Authenticated referral conversion/tenant-isolation E2E is still NOT VERIFIED; use only isolated staging.
- Current active integrity fix branch: `fix/business-onboarding-serialization`, adds a row lock around `users.business_id` check in `createBusinessForUser` to prevent concurrent duplicate workspace creation. This change is pending PR/CI until verified; don't mark as merged or deployed prematurely.
- Continue keeping CI, Render deployment, authenticated E2E and physical device/browser acceptance as separate evidence categories.



## PR #180 post-deployment checkpoint — 2026-11-04

- PR #180 merged as `0835684f2158cb0624ccd43c8063dd9ec42646fe`; Work Management Build Checks `41817865954` and Backend CI `41817865764` both passed, including Docker build.
- `createBusinessForUser` now locks the current user's row while checking business association and creating a workspace. This serializes concurrent new-business submissions. No schema migration was required.
- All three Render services verified Live on the merge SHA: API `dep-dblh1iflk1mc73euq6hg`, frontend `dep-dblh1iflk1mc73euq6u0`, admin `dep-dblh1iflk1mc73euq6q0`.
- API deployment logged successful migrations and HTTP 200 readiness. This release did not change production business/referral data.
- Referral E2E still NOT VERIFIED: owner/anonymous/manager access matrix, controlled two-business attribution/count increment, self-referral, invalid code fallback and tenant-isolation tests remain to be completed in staging.


## Current verification addendum — 2026-11-04

- Latest repository `main` verified: `07cc2aa5a8b80c29677e1534d2923261b48270ef`. Last application-code release: PR #180 `0835684f2158cb0624ccd43c8063dd9ec42646fe`. All three Render services are Live on current main (API `dep-dblh3hdckfvc73fhqnm0`, frontend `dep-dblh3hdckfvc73fhqnug`, admin `dep-dblh3hdckfvc73fhqo3g`).
- Business-to-business referrals: implemented/deployed (PR #174, migration 0025), owner-only `/referrals`, stable per-business code, copy/WhatsApp, signup attribution, count and independent-workspace warning. No team membership or cross-business data access is granted. Rewards/payouts/commissions/paid feature bonuses remain NOT IMPLEMENTED and must remain so until a separate policy/entitlement project is approved.
- Read-only referral database verification: Drizzle ledger 26/max ID 26; 2 businesses, 2 present/distinct referral codes, 0 attributed businesses; `businesses` RLS on; anon/authenticated direct SELECT/INSERT false; 2 referral indexes and 1 self-FK found. Actual codes are intentionally not exposed.
- Referral authenticated E2E remains NOT VERIFIED. No staging project or Supabase development branch exists in the connected Kaira account; tests requiring a new Supabase branch need cost approval first. Do not use production for referral attribution tests.
- Team invitation authenticated OTP/PIN, lifecycle and SMS/SMTP E2E remain NOT VERIFIED; physical invitation-page device visual check remains outstanding.
- PWA physical install acceptance remains NOT VERIFIED (Android Chrome, iOS Safari, desktop native/no-native prompt, standalone/dismissed, service worker/update/cache).
- Responsive physical viewport checks at 320/360/390/430px, tablet and desktop remain NOT VERIFIED despite PR #173 CI/deployment.
- Supabase advisor snapshot (2026-11-04): 33 informational RLS-enabled/no-policy findings; 26 unindexed-FK findings; 30 unused-index findings. No broad public policies or bulk indexes should be added/dropped. Investigate high-value query/FK cases independently.
- PR #163 test-only mobile CSV smoke PR was closed as superseded; equivalent in-session navigation is already present in main's `smoke-live-branding.mjs`.
- The sole remaining work must proceed through the rest of this audit: authenticated CRM/customer/media CRUD and tenant isolation; transaction and multi-currency financial correctness; daily ledger/stock atomicity/debts; inventory private image upload/print; investment/savings CRUD/concurrency/PDF; receipt branding/profile; Work Management authenticated workflows; SMTP and VAPID push; proposals/quotations; Freelancer Copilot; automation; AI/privacy; billing/paid entitlements; legal and appearance QA. Keep each area NOT VERIFIED until its own evidence exists.

---

## Current release/acceptance checkpoint — 2026-11-04 (PR #183)

- Main at this checkpoint: 6062488e696535cff1f30fa4a0f19b3fae111b62; PR #183 is test/CI-only. Last application-runtime code release remains PR #180 0835684f2158cb0624ccd43c8063dd9ec42646fe.
- Backend CI 41828303516 and Work Management Build Checks 41828303519 both completed successfully. Backend CI: 71 API tests passed, 0 failed, 0 skipped; the three new database-backed tests executed against the disposable migrated PostgreSQL service. Fresh migration validation, health smoke and production Docker build passed.
- Render API dep-dbli6vivcj2c738pbkbg, frontend dep-dbli6vivcj2c738pbkp0, and admin dep-dbli6vivcj2c738pbkl0 are all verified Live on the same commit.
- Supabase Drizzle ledger remains 26/max 26. No production migration or data mutation was part of PR #183.
- Business referrals remain deployed and must not be rebuilt. Database-level independent referral attribution/no-membership and invalid-code rollback are now CI-tested; authenticated referral UI, permission, signup/login retention and complete tenant-isolation E2E remain NOT VERIFIED.
- No Supabase development branch/staging project or controlled staging identities were available. No production test data was used.
- Team invitation authenticated OTP/PIN acceptance, expiry/revoke/resend/one-time/cross-business and real SMS/SMTP delivery remain NOT VERIFIED.
- Physical PWA installation on Android/iOS/desktop and viewport tests at 320/360/390/430 px, tablet and desktop remain NOT VERIFIED.
- Preserve all remaining roadmap rows and the separation between implementation, CI, deployment, authenticated E2E and physical-device evidence.


---

## Acceptance update — 2026-11-04 (PR #185)

- Referral/onboarding CI coverage expanded by PR #185 (merged `276e9b371bdb9641b47932bc808f77e96c03b8b4`). The existing PostgreSQL acceptance test now rejects (a) an account already assigned to a workspace attempting a second referred workspace, and (b) a business owner attempting to use their own referral code; it asserts rejected attempts do not increment referral attribution.
- Backend CI `41835886367` SUCCESS: 71 tests passed, 0 failed, 0 skipped; fresh disposable migrations, all workspace/API/frontend typechecks and builds, API health smoke and production Docker image build passed. Work Management Build Checks `41835886321` SUCCESS.
- The read-only live access-control workflow now includes `GET /api/businesses/me/referral` and expects HTTP 401 for anonymous access. Workflow execution/HTTP 401 evidence was NOT VERIFIED independently after merge; do not promote this to a passed live test until the run is inspected.
- All three Render services are Live on `276e9b371bdb9641b47932bc808f77e96c03b8b4`; Drizzle migration ledger remains 26/max ID 26. No runtime source or production data changed.
- **Referral acceptance remains partial:** DB/repository invariants are CI-tested; owner UI, share/refresh, role matrix, referral retention, two-business attributed conversion/count and full cross-tenant denial still need controlled staging.
- **Team invitations remain partial:** implementation exists, but invitation lifecycle repository/DB tests are a next engineering target; actual new-user OTP, returning-user PIN, correct/wrong phone, expiry, revoke, resend rotation, one-time, cross-business, SMS and SMTP remain unverified in controlled staging.
- **PWA/mobile remains partial:** Android/iOS/Desktop install, service worker/auth redirects and viewport/device tests remain unverified.
- No staging Supabase branch is provisioned. Creation is cost-gated and requires explicit user approval after a price estimate. No synthetic production test data is allowed.
- All other rows in this feature audit remain open/unchanged; do not remove CRM/finance/inventory/investment/savings/Work Management/AI/notifications/billing/legal/support scope.



---

## Acceptance update — 2026-11-04 (PR #187: invitation lifecycle DB tests)

- PR #187 merged as `0e920c77450f56db657d8127cf539d09fcecb01b`; adds opt-in PostgreSQL acceptance coverage only, with no runtime change or migration.
- Backend CI `41837224773` SUCCESS and Work Management Build Checks `41837224553` SUCCESS. API suite: 75 passed, 0 failed, 0 skipped; fresh DB migration validation, builds, health smoke and production Docker image build passed.
- New DB acceptance verifies wrong invite phone does not consume a pending invite; the intended phone accepts and cannot accept twice; expired and revoked invites cannot be accepted and roster state is no longer pending; resend rotates the hash and old link is invalidated; account already assigned to another business cannot accept a cross-business invitation.
- **Team invitation status:** IMPLEMENTED + DB/REPOSITORY ACCEPTANCE TESTED. **NOT VERIFIED:** real new-user OTP, returning-user PIN, full authenticated HTTP/browser session, actual SMS/SMTP delivery, physical invitation page/device.
- All three Render services are live on exact SHA `0e920c77450f56db657d8127cf539d09fcecb01b`; API deployment `dep-dblj3ilbedkc73ad9hn0`, frontend `dep-dblj3ilbedkc73ad9i40`, admin `dep-dblj3ilbedkc73ad9i00`. Post-deploy Render log retrieval was intermittent; do not claim a separately observed readiness log from that query.
- Drizzle production ledger remains 26/max ID 26. No production test records or schema changes were made.
- Referral live anonymous 401 evidence remains unverified; owner UI/manager-staff 403/owner 200/signup retention/two-business conversion-count and tenant-isolation still require controlled staging. No staging branch is provisioned because Supabase's branch-creation cost gate requires an estimate and explicit approval.
- PWA/mobile physical install, service-worker and viewport QA remain outstanding. All other roadmap rows remain open and are preserved.



---

## Acceptance update — 2026-11-04 (PRs #189 and #190)

- **Referral live anonymous check VERIFIED:** workflow run `41836364878` (job `126596191694`) completed success on main `276e9b371bdb9641b47932bc808f77e96c03b8b4`; API health HTTP 200 and the referral endpoint explicitly returned HTTP 401 without authentication. Six other protected business-data endpoints also returned 401. This supersedes the earlier provisional “not verified” note.
- **Referral authenticated route RBAC CI VERIFIED:** PR #189 merged `bc61a4022c3627db592f52c0b53921ce6c6aaf8a`; backend CI `41840262142` + Work Management `41840262711`; 76 API tests, 0 failures/skips. Actual referral Express route tested: anonymous/invalid session 401, manager/staff 403, unassigned owner 401, owner 200 with correct per-business summary.
- **Team invitation HTTP route CI VERIFIED:** PR #190 merged `55399e3af49370305be9b0812643f25c19b55eb6`; backend CI `41841318239` + Work Management `41841318308`; 77 API tests, 0 failures/skips. Actual invitation router tested: public masked preview; invalid preview; anonymous acceptance 401; wrong-phone session 403 without consuming invite; invited-phone acceptance 200; duplicate accept 409; manager/staff create invitation 403.
- Existing PR #187 DB lifecycle coverage remains: expiry/revoke, resend token rotation, old-link invalidation, cross-business rejection, wrong-phone non-consumption and one-time acceptance. The PR #190 HTTP test used existing DB/session fixtures; it did not use an external OTP/SMS/SMTP provider.
- All three Render services verified live on `55399e3af49370305be9b0812643f25c19b55eb6`: API `dep-dbljg85ckfvc73fl7n4g`, frontend `dep-dbljg85ckfvc73fl7nd0`, admin `dep-dbljg85ckfvc73fl7ni0`.
- Production migrations remain 26/max ID 26. Production business/referral aggregate remains 2 businesses, 2 distinct codes, 0 attributed businesses. No production test data.
- **Still NOT VERIFIED:** real new-user OTP, returning-user PIN, SMS/SMTP provider delivery/outbox, full browser invite journey, physical device invitation page, referral browser copy/WhatsApp/direct refresh/signup retention/two-business conversion/count and full domain-wide tenant isolation. PWA install/service worker and responsive physical viewports remain outstanding.
- Supabase development branch cost has been quoted at US$0.01344/hour. No branch provisioned; wait for explicit approval before cost confirmation/creation. All remaining roadmap rows stay open.



---

## Acceptance update — 2026-11-04 (PR #192: OTP verification and PIN route tests)

- PR #192 merged as `ddd3d0b404a378701c49410d978a89e6b26016ed`; test-only, no runtime or migration.
- Backend CI `41842988171` and Work Management Build Checks `41842988148` succeeded. API suite: 78 passed, 0 failed, 0 skipped; fresh disposable migrations, workspace typechecks/builds, health smoke and production Docker image build passed.
- OTP/PIN test used a pre-seeded hashed OTP in disposable PostgreSQL; actual HTTP verify-OTP created a new user/session, set PIN with Argon2id storage, enforced current PIN on change, rejected OTP fallback for PIN-enabled account with 409, rejected incorrect PIN and successfully logged in with the correct updated PIN.
- **Auth status:** OTP verification/session and PIN setup/change/login are route-level CI tested. **NOT VERIFIED:** actual OTP request SMS send, real Africa's Talking/Twilio delivery and carrier receipt, real returning-user browser UX, real PIN/OTP recovery with a consenting external test number.
- All three Render services live on `ddd3d0b404a378701c49410d978a89e6b26016ed`: API `dep-dbljl8avcj2c738rjh1g`, frontend `dep-dbljl8avcj2c738rjha0`, admin `dep-dbljl8avcj2c738rjhgg`; API logs show successful migrations, Redis connected, `/ready` HTTP 200.
- Supabase ledger remains 26/max 26; no production data was changed. No staging branch provisioned; estimate US$0.01344/hour awaits explicit approval.
- Referral, invitation, PWA/mobile, all core business and full roadmap acceptance remain separately tracked and open where not verified. Do not remove roadmap scope.



---

## Acceptance update — 2026-11-04 (PR #194 OTP expiry and attempt limits)

- PR #194 merged as `8711ee8008040479f5ceef2dd418967e3c79011e`; tests only, no runtime change or migration.
- Backend CI `41844754318` and Work Management checks `41844754245` passed. API suite: 78 passed, 0 failed, 0 skipped; fresh migrations, builds, health smoke and Docker image passed.
- OTP/PIN HTTP CI verifies expired OTP rejection without account creation or consumption, failed-attempt counting and lockout after `maxAttempts`, in addition to OTP verification/session creation and Argon2id PIN setup/change/login.
- **NOT VERIFIED:** actual SMS/carrier delivery, real OTP request, returning-user PIN browser recovery, physical OTP/PIN UX, SMTP invitation delivery and physical PWA acceptance.
- All Render services live on `8711ee8008040479f5ceef2dd418967e3c79011e`; API `dep-dbljqilbedkc73aed64g`, frontend `dep-dbljqilbedkc73aed6d0`, admin `dep-dbljqilbedkc73aed6i0`. API startup shows migration success, Redis connected and `/ready` HTTP 200.
- Production ledger remains 26/max 26; production business/referral aggregate unchanged. No production test data used.
- Supabase staging branch not provisioned; estimate US$0.01344/hour awaits explicit approval. All other roadmap requirements remain open.



## New QA scope — 6 November 2026 (requested; implementation pending)


The following requests were added to the active audit on branch `feat/pwa-share-mobile-country-ux` from main `277d57d6819adc6f6d07259681b867e3ecab68e8`. All are currently **REQUESTED / NOT VERIFIED** until code and test evidence exist.

| Area | Initial finding | Required acceptance / next action | Status |
|---|---|---|---|
| Public app links and share previews | `index.html` has basic title/description metadata but lacks canonical URL, `og:url`, `og:image` and `twitter:image`. Recipient URL failure has not yet been reproduced. | Test root and representative SPA deep links from a fresh browser/device; correct redirect/fallback behavior; add absolute share-card image metadata; validate preview metadata with external crawlers when available. Obtain exact failing URL/channel if needed. | REQUESTED; NOT VERIFIED |
| PWA installed identity | Manifest references PNG and SVG without explicit 192/512 sizes or maskable purpose; PNG is 1.82 MB. Install prompt already displays the Kaira logo. | Produce optimized, dimensioned standard/Apple/maskable icons; verify manifest, MIME, install icon/name and service-worker cache update on Android, iOS and desktop. | REQUESTED; NOT VERIFIED |
| Refresh controls | App shell has scrollable main content but no shared manual refresh or pull-to-refresh gesture. | Add accessible refresh action and mobile pull gesture; refetch current route queries; prevent accidental browser back/forward; protect unsaved form edits; test loading/error states. | REQUESTED; NOT IMPLEMENTED |
| Business onboarding country flags | Eight country options exist; only Gambia is conditionally shown in the field label and options themselves are text-only. | Render the correct SVG flag beside each country option and selected value; keep Gambia default; test all eight countries and keyboard selection. | REQUESTED; NOT IMPLEMENTED |
| Dashboard visual assets | Dashboard already includes `kaira-dashboard-hero.webp`; additional image-led dashboard modules are not yet assessed. | Audit dashboard sections and add optimized, brand-consistent visuals only where useful; keep KPI data primary and verify responsive crop/performance. | PARTIAL EXISTING ART; NEW WORK NOT VERIFIED |
| Responsive layout | Existing responsive work is present, but latest requested viewport sweep has not been evidenced. | Test 320/360/390/430 px, tablet and desktop across dashboard, onboarding, forms, navigation and install prompt; fix overflow/tap-target issues. | REQUESTED; NOT VERIFIED |

Do not confuse social preview metadata with a destination URL actually opening. Verify both independently. Phone authentication remains Gambian +220 and is not to be changed as part of the business-country flag fix. Physical device checks and external share crawler results remain NOT VERIFIED until performed.


## Requested UX implementation status — 6 November 2026

| Area | Branch implementation | Validation / acceptance |
|---|---|---|
| Country flags | Added local SVG flags to all eight business onboarding country options; Gambia remains default. | Build, visual accuracy and selector interaction NOT VERIFIED. Gambian +220 auth unchanged. |
| Share metadata | Canonical URL, Open Graph and Twitter image/title/description metadata added; image points to existing dashboard hero WebP. | Direct link delivery, crawler fetch and WhatsApp/Facebook preview NOT VERIFIED. Metadata does not prove a destination-load fix. |
| PWA icon/cache | Lightweight Kaira SVG declared for any+maskable; shell cache version bumped and SVG favicon precached; large PNG retained only for Apple touch icon. | Manifest validation, actual OS mask crop, Android/iOS/desktop install and service-worker lifecycle NOT VERIFIED. |
| Manual refresh | Header button invalidates React Query data without reloading the page. | Build and page-specific refresh behaviour NOT VERIFIED. |
| Pull-to-refresh | App scroll container detects downward gesture from scroll top, invalidates active queries and shows refresh status. | Real-device gesture, accidental-scroll behaviour and accessibility NOT VERIFIED. |
| Responsive/mobile | No full responsive audit completed in this checkpoint. | 320/360/390/430 px, tablet and desktop acceptance remains OPEN. |
| Dashboard visuals | Existing dashboard hero retained; no additional dashboard artwork implemented in this pass. | Dashboard visual enhancement remains OPEN. |

All entries above are branch-only until PR CI and review pass. No production data writes or migrations.


## QA evidence checkpoint — 6 November 2026, 20:05 UTC

| Area | Current evidence | Status |
|---|---|---|
| CI for UX branch | Exact head `c99f4d6b0c883bde01b5cc1bb8ba20150de97d2d`: typecheck/build, backend tests + disposable migration validation, Docker build, and Work Management Build Checks passed. | CI PASS |
| Country selector flags | Eight local flag components/options wired; Gambia remains default; no phone-auth change. | IMPLEMENTED; visual and keyboard/device test NOT VERIFIED |
| Manual refresh | Header invalidates active queries, shows spinner, reports failure by toast. | IMPLEMENTED; runtime/page-specific test NOT VERIFIED |
| Pull-to-refresh | Main scroll container wired; top-edge threshold, horizontal swipe and nested scroll guard, loading status, failure toast. | IMPLEMENTED; physical device test NOT VERIFIED |
| PWA icon | Manifest uses lightweight SVG for `any maskable`; SVG is shell-cached; PNG remains Apple touch icon only. | IMPLEMENTED; manifest/browser install and OS mask crop NOT VERIFIED |
| Share preview | Canonical/OG/Twitter metadata and existing absolute WebP image URL; robots allows crawlers. | METADATA IMPLEMENTED; image fetch, crawler compatibility and WhatsApp/Facebook preview NOT VERIFIED |
| Direct routes | Build script emits static HTML entries for root app routes including onboarding, login, dashboard and invitation acceptance. | BUILD SOURCE VERIFIED; deployed browser route loading NOT VERIFIED |
| Production | Render frontend auto-deploys from main; still live on `277d57d6819adc6f6d07259681b867e3ecab68e8`. | NO DEPLOYMENT OF THIS BRANCH |

PR #196 remains draft pending external browser, crawler and physical-device acceptance. No production data/schema/configuration changes.

## Share image follow-up — 6 November 2026

| Area | Change | Remaining acceptance | Status |
|---|---|---|---|
| Social share image format | Open Graph and Twitter metadata now reference the existing public Kaira logo PNG and declare `image/png`, replacing the dashboard WebP. | Confirm deployed image HTTP 200/content type/cache headers, dimensions and WhatsApp/Facebook/LinkedIn crawler preview. Existing PNG is ~1.82 MB and square; optimized 1200×630 share card remains desirable. | METADATA UPDATED; EXTERNAL DELIVERY/PREVIEW NOT VERIFIED |
| Recipient navigation | No change to app routing in this follow-up. | Reproduce the original link failure and test root plus representative deep links in a fresh unauthenticated browser/device. | NOT VERIFIED |

## Dedicated social preview asset — 6 November 2026

| Area | Implementation | Remaining acceptance | Status |
|---|---|---|---|
| Share-card artwork | Added Kaira-branded 1200×630 PNG `public/kaira-social-preview.png` (~757 KB). Root Open Graph and Twitter image URLs now reference this asset with `image/png`; replaces the interim square-logo image and earlier WebP. | Verify deployed HTTP 200, `Content-Type: image/png`, cache headers, and actual WhatsApp/Facebook/LinkedIn previews. | IMPLEMENTED; EXTERNAL FETCH/CRAWLER PREVIEW NOT VERIFIED |
| Deep-link navigation | Existing SPA build script emits route HTML shells carrying the root metadata. | Test root and invitation/onboarding/dashboard deep links from a clean browser/device; reproduce the original reported URL failure. | SOURCE/BUILD PATH EVIDENCE; BROWSER ACCEPTANCE NOT VERIFIED |

## Referral sharing UX — 6 November 2026

| Area | Implementation | Remaining acceptance | Status |
|---|---|---|---|
| Native share | Uses Web Share API when available, with cancellation handled as normal. | Test Android and iOS native share sheets and supported desktop browsers. | IMPLEMENTED; DEVICE TEST PENDING |
| WhatsApp share | Dedicated `wa.me` action remains available. | Confirm recipient handoff and actual preview in WhatsApp. | IMPLEMENTED; DEVICE/RECIPIENT TEST PENDING |
| Copy link | Clipboard API with legacy selection-copy fallback and accessible success/failure feedback. | Test secure-context permissions and fallback browsers/devices. | IMPLEMENTED; DEVICE TEST PENDING |
Clipboard fallback follow-up commits `b87a01663aa2c14d9a3188ddd7c6dc08661f9880` and `c38b52f255e7b437c720e1b833e060af7f6958d6` add focus, guaranteed cleanup, and fresh status state. Latest-head CI and physical-device behavior remain release gates.
Referral attribution edge case fixed in `b431ef2ad450e61f4ced36694f6042c9b87d853a`: the latest explicitly opened valid referral URL supersedes stale pending session attribution. Latest-head CI must pass before release.
Service worker now awaits the root-shell cache update after a successful navigation (`66a2731a0d5fa5dc9b03bc10c724745331629553`). Verify online refresh, offline reload, and service-worker update behavior on Android/iOS/desktop.

## QA follow-up — 7 November 2026: pull-to-refresh form guard

| Area | Finding / change | Verification | Status |
|---|---|---|---|
| Pull-to-refresh and unsaved edits | Touch-starts inside forms, inputs, textareas, selects, contenteditable regions, textbox roles and data-no-pull-refresh opt-out elements are now excluded from the pull-to-refresh gesture in AppShell.tsx. This reduces accidental query invalidation while editing. | Latest-head CI must run; physical Android/iOS touch and form-retention tests remain outstanding. The explicit header refresh remains available. | SOURCE FIX COMMITTED TO PR BRANCH; CI/DEVICE ACCEPTANCE PENDING |

## Verified repository checkpoint — 7 November 2026

- PR #196 head at inspection: 9d40d67b8cdb92cd1261cfedd28232002fcf19d7; PR #196 is open, draft and unmerged. Its two latest workflow runs (42290610991 Backend CI and 42290610811 Work Management Build Checks) both completed successfully on that exact head. Backend CI included workspace/API/frontend typechecks, frontend build, fresh disposable-database migrations, API and PostgreSQL-backed tests, /health smoke, and Docker image build without push. Work Management typecheck/build/API test job also passed.
- Production main remains 277d57d6819adc6f6d07259681b867e3ecab68e8. Render frontend and backend are configured to deploy from main and their latest listed deploys are Live on that SHA. PR #196 has not been deployed.
- Public HTTP fetch of the frontend, social image and API readiness endpoint could not be completed by the available browser checker. External share preview, recipient navigation and physical-device PWA/refresh acceptance remain NOT VERIFIED.
- Team invitation implementation PR #171 is merged. PRs #187 and #190 add database lifecycle and HTTP-route acceptance coverage; the invitation workflow is implemented and CI-covered, but real provider delivery and controlled external OTP/PIN recipient journeys remain NOT VERIFIED.
- No production database writes, migrations, Render configuration changes or production test records were made during this checkpoint.
## PWA icon follow-up — 7 November 2026

| Area | Finding / change | Verification | Status |
|---|---|---|---|
| Install icons | Added 192×192 and 512×512 Kaira PNG icons for general use and a separate padded 512×512 maskable SVG; manifest declares accurate sizes/MIME/purpose. Service-worker shell cache advanced to v5 and precaches the icon assets. | Repository PNG headers confirm 192×192 and 512×512; manifest parses as valid JSON. Browser installability, OS icon selection/cropping, deployed asset delivery and physical-device install remain outstanding. | IMPLEMENTED ON PR BRANCH; CI/DEVICE ACCEPTANCE PENDING |

## Branch update — 7 November 2026

- Added a form/editable-surface guard to pull-to-refresh in AppShell.tsx.
- Added dimensioned 192/512 PNG install icons, separate maskable SVG and service-worker precache/version update.
- No production database, Render configuration or production user data changed. Await latest-head GitHub CI.
## Automated PWA asset QA — 7 November 2026

| Area | Implementation | Acceptance | Status |
|---|---|---|---|
| PWA/social asset build verification | Added scripts/verify-pwa-assets.mjs and wired it into the frontend package build. It validates manifest JSON, PNG signatures and dimensions, icon MIME/purpose declarations, maskable SVG presence, social-card dimensions/size and service-worker precache/version references. | Await latest-head CI to execute the verifier in the workspace build; device/browser install and deployed asset delivery remain separate acceptance gates. | IMPLEMENTED; CI PENDING |
## Latest-head CI result — 7 November 2026

| Check | Run | Result | Notes |
|---|---:|---|---|
| Backend CI | 42357883459 | PASS | Typechecks, frontend build/PWA verifier, backend build, fresh DB migration, API + PostgreSQL acceptance tests, built server health, Docker build (no push). |
| Work Management Build Checks | 42357883434 | PASS | Typecheck and build. |

CI was checked against exact PR head `7f8aa484891feef21b9fefddb38b92eb1e1efdef`. Automated release gate is green. External HTTP/crawler, recipient link, and physical-device PWA checks remain NOT VERIFIED.

## Financial date handling — business-local calendar fix merged and live

- Finding: Savings entry validation/default dates and Investment daily-record validation/default dates used UTC calendar dates, while businesses already have a configured IANA `time_zone` (default `Africa/Banjul`). Around UTC midnight this could reject a valid local-today entry or assign a record to the wrong business calendar day.
- Branch / PR: `fix/business-local-financial-dates` / [PR #214](https://github.com/RoyalFinTech/Kaira-Africa/pull/214).
- Change: API routes now read the authenticated business's configured timezone and use a shared API helper to calculate the local calendar date. Savings and Investment forms also read the same business preference and use it for date defaults/limits instead of the device calendar. Savings deposits/withdrawals and investment daily records retain their existing date-only storage format; no database schema or production data changes are included.
- Tests added: deterministic helper boundary coverage for `Africa/Banjul`, `Africa/Lagos`, `America/Los_Angeles`, and `Pacific/Kiritimati`, plus invalid IANA timezone rejection. Added disposable-PostgreSQL route acceptance with a frozen instant at the next `23:30 UTC` boundary (Kiritimati is always on the following local calendar date) to prove Savings deposits, withdrawals and Investment daily-record defaults use the business calendar; also checks future business-local dates are rejected.
- Route acceptance test: `artifacts/api-server/test/business-date-routes-db.test.ts`; runs only when `KAIRA_DB_INTEGRATION_TESTS=true` against the disposable CI database. It creates and cleans up its own user/business; no production data or schema changes.
- Status: IMPLEMENTED ON BRANCH; LATEST-HEAD CI PENDING. Do not merge or claim release completion until backend tests, frontend checks, fresh migration validation and Docker build pass. Production behavior and business timezone editing still require authenticated end-to-end verification.

## Transaction revenue confirmation workflow — in progress

- Finding: new transactions were always created as `pending`, even when a user was entering a payment already received and confirmed. Dashboard revenue and the revenue chart intentionally count only `completed` `payment` records, so a newly entered sale could appear as zero revenue until the user separately opened the record and changed its status.
- Branch / PR: `fix/transaction-revenue-currency-safe` / [PR #217](https://github.com/RoyalFinTech/Kaira-Africa/pull/217).
- Change: allow the transaction form to explicitly choose Pending or Completed; Pending remains the default. The API records `completedAt` when a new transaction is explicitly created as completed. The UI explains that completed payments contribute to dashboard revenue, while pending payments do not. GMD revenue and transaction-volume chart aggregates are now GMD-only, and a separate dashboard endpoint and summary show completed payment totals for NGN/USD/other currencies without mixing unlike units. Transaction counts and status/type breakdowns still include every currency.
- Acceptance: disposable-PostgreSQL route test verifies completed payments contribute to `/analytics/revenue` and `/businesses/me/stats`, pending payments and completed deposits do not, currencies remain separate, and one business cannot see another business's revenue. No schema migration or production data changes.
- Status: MERGED TO MAIN as `f6aa971dc57435e183bbf2719a44c441721bb385`. Backend CI and Work Management Build Checks passed; Render frontend deployment `dep-dbtfqbp5efls73fr1s30` and API deployment `dep-dbtfqbp5efls73fr1rp0` are both LIVE on that exact commit. Authenticated production CRM CRUD with a real customer remains NOT VERIFIED.
## CRM customer profile partial-update safety — merged and live

- Finding: the customer update endpoint accepts a partial profile patch, but previously replaced the entire JSON profile object whenever `profileData` was supplied. A client updating one optional field could unintentionally erase omitted date-of-birth, contact-preference, or other profile fields.
- Branch / PR: `fix/crm-profile-data-merge-v3` / [PR #219](https://github.com/RoyalFinTech/Kaira-Africa/pull/219).
- Change: merge supplied profile keys into the existing profile object; explicitly blank values still clear the corresponding optional field.
- Acceptance: disposable-PostgreSQL route tests cover optional profile fields, DOB search, customer updates, tenant isolation, partial-field preservation, explicit blank-field clearing, and persisted JSONB values. No schema migration or production data changes.
- Status: MERGED TO MAIN as `f6aa971dc57435e183bbf2719a44c441721bb385`. Backend CI and Work Management Build Checks passed; Render frontend deployment `dep-dbtfqbp5efls73fr1s30` and API deployment `dep-dbtfqbp5efls73fr1rp0` are both LIVE on that exact commit. Full CRM profile route acceptance is being added in [PR #221](https://github.com/RoyalFinTech/Kaira-Africa/pull/221); exact-head CI pending.
## Email delivery safety and observability — code merged; runtime verification pending

- Existing channels: team invitation emails, admin password-reset emails, and opt-in task-reminder emails through a durable retryable outbox. Manual invitation-link sharing remains available when email is not configured.
- Finding: production validates required SMTP environment variables, but the API did not verify the SMTP transport at startup. Password-reset URLs and admin notification messages were also inserted into HTML without escaping. Task-reminder email queue opt-ins/idempotency and the invitation manual-share fallback lacked database acceptance coverage.
- Change: escape HTML values in all email templates, verify SMTP connectivity at API startup without taking the API offline on a transient mail-provider failure, and add acceptance/unit tests for the email fallback, per-channel task reminder preferences, outbox idempotency, and manual invite-link sharing.
- Verification boundary: CI can prove safe queueing/fallback behavior, but cannot prove delivery to real recipient mailboxes. A successful startup transport verification will be logged; actual recipient delivery still needs a controlled mailbox test.
- Branch / PR: `fix/email-delivery-observability-and-tests` / [PR #220](https://github.com/RoyalFinTech/Kaira-Africa/pull/220). Status: MERGED TO MAIN as `9c59dae6e9aca6b17eb8c7e945ce3625e0b60d26`; Backend CI and Work Management Build Checks passed; Render frontend deployment `dep-dbtftu2jnfac73dc4rdg` and API deployment `dep-dbtftu2jnfac73dc4qug` are LIVE on that commit. Runtime note: API startup logs report `env: development`; no SMTP transport verification success/failure line was observed. SMTP connection and real-recipient delivery remain NOT VERIFIED. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` in Render before switching `NODE_ENV=production`, because the production environment schema requires those values. CI sends no production mail.

## Dedicated admin portal routing and responsive navigation — 27 November 2026

- Confirmed root cause: Render static service kaira-africa-admin (srv-dbg86rmk1f9s73bkkev0) was configured with the same customer frontend build command and publish path as kaira-africa-frontend. The admin hostname therefore served the customer app. This is a build-variant/deployment configuration issue, not merely a missing redirect.
- Branch: feat/dedicated-admin-portal-shell-20261127 (branch-only; PR/CI pending at time of this note).
- Implementation on branch: added an admin-only router and an isolated build switch, VITE_KAIRA_ADMIN_PORTAL=true, so the admin static site can serve its own route tree at /. The admin root redirects to the dedicated administrator login (or to the admin dashboard when an adm_ token is already stored). Unknown routes return to admin login. Customer app continues using the normal router.
- Added a shared premium admin navigation shell for all admin sections: desktop sidebar, mobile hamburger/drawer, overlay and Escape close, body-scroll lock, route-aware active item, admin identity, logout, and a link back to the separate customer app. The admin pages covered are Overview, Platform Records, Analytics, CRM/Customers, Inventory, and Daily Ledger.
- The previous admin login's “Back to user login” action now opens the customer app's /login route on its own hostname, rather than navigating to /login inside the admin-only router.
- Auth boundary: admin sign-in remains the existing email/password flow backed by the separate admin_users and admin_sessions stores and adm_ tokens. The customer account's phone/PIN is not an admin password and is not copied into code or used for self-promotion. No administrator identity has been provisioned by this frontend-routing change.
- Required Render release configuration, after code is reviewed and merged: set build-time environment variable VITE_KAIRA_ADMIN_PORTAL=true on the existing kaira-africa-admin static service only; leave it unset on the customer frontend service. Rebuild/deploy the admin static service and verify / loads administrator login, a valid admin session loads /admin/dashboard, protected routes redirect without an admin token, and the customer frontend remains unchanged.
- No Render environment variables, production DB records, or live services were changed for this branch. Admin portal deployment, direct-route/CDN rewrite behavior, browser/mobile UI acceptance, and first-admin provisioning remain NOT VERIFIED.


## Notification badge freshness — 2 December 2026

- Change: unread notifications are refetched every 15 seconds while the tab is active and on tab focus; the bell link announces the unread count for assistive technology. Removed the delayed bell shake that simulated a new arrival without a new event.
- Scope: in-app unread badge freshness only. This does not implement web-push, SMS/email, top banners, urgent dashboard popups, or admin broadcast messaging.
- Ported from PR #231 onto current main `6d71efae4ef82694c7e619f9fd4f2ab924516167` to avoid merging a branch based on an older commit. Exact-head CI and browser/device acceptance are required before release.

## Scheduled meeting reminders — 2 December 2026

- Implementation ported from stale PR #230 to current main baseline. API scheduler runs every 60 seconds and delivers an in-app reminder when a scheduled meeting is within 15 minutes.
- Recipients are selected active team members only; creator, inactive users, non-members and cancelled meetings are excluded. Reminder time uses the meeting IANA timezone.
- Delivery ledger, transaction, advisory lock and unique `(meeting, recipient, scheduled start)` key prevent duplicate delivery; reschedules create a new reminder key.
- Disposable PostgreSQL test covers trigger, idempotency, reschedule, cancellation and recipient boundaries. Scope is in-app only; SMS/email/web-push/urgent popup are not included.
- Status: MERGED TO MAIN as `36b05f5a62b7c95c1c690bca25c8f3ab6510c141` via PR #235. Backend CI run `46785671998` passed typechecks, frontend/API builds, migration validation, API and PostgreSQL acceptance tests, health check and Docker image build; Work Management Build Checks run `46785671903` passed. Render frontend deploy `dep-dc7n39jbc2fs738em7g0` and API deploy `dep-dc7n39jbc2fs738em77g` are both LIVE on that commit. API logs confirm migration 0027 applied successfully and `/ready` returned HTTP 200 after the new instance started. Controlled signed-in desktop/mobile reminder delivery remains NOT VERIFIED; no synthetic production meeting was created. This slice remains in-app only, not SMS/email/web-push/urgent popup.

## Virtual Assistant workspace and work presence — 2 December 2026

- Reframed `/visual-assistant` from an AI chat/copilot page into a virtual-assistant operations workspace. It links to existing task/project management, calendar/meetings, notes/documents, team chat, team directory, CRM/customers, inventory, reports and work-time tools. AI Reports & Insights remains a separate feature.
- Existing work-time tracking was present in `/work-time` and `work_time_entries`; this branch extends it with an explicit visible-tab heartbeat. A running timer sends a heartbeat every 30 seconds only while the Kaira page is visible; the client stops heartbeats when hidden. Managers/owners/admins can view active team-member sessions. `online` means a heartbeat within 90 seconds, not proof of productivity or screen activity. No screenshots, keystrokes, webcam, microphone or covert tracking.
- Added migration `0028_work_time_presence_heartbeat.sql` and schema field `lastHeartbeatAt`. New endpoint `POST /work/time-entries/:id/heartbeat` is scoped to the authenticated user's active entry; `GET /work/time-presence` is limited to owner/admin/manager and the current business's active team members. Attendance remains based on explicit start/stop actions.
- CRM finding: `/crm/overview` limited its customer preview to 100 rows and incorrectly derived total/active customer KPI counts from that capped preview. The branch changes the KPI query to count the full business customer set separately while retaining the 100-row recent-customer preview; adds PostgreSQL acceptance coverage with 101 records.
- Previously open PR #203's staff CRM-interaction permission change is already present on current main (`crm.ts` allows staff to create interactions); PR #203 is stale/superseded and should not be merged as-is.
- Status: IMPLEMENTED ON BRANCH `feat/virtual-assistant-workspace-presence-20261202`; PR/CI and review pending. No production database migration, production records, Render configuration or deployment changed. Do not mark deployed until exact-head CI passes, PR is reviewed/merged, migration 0028 applies in production, and both Render services are live on the resulting main SHA. Authenticated presence UX and real staff/manager workflows still need controlled acceptance.

- Follow-up customer-side correction on this branch: the primary `/customers` page now uses a business-wide `/customers/summary` endpoint for total customers, active customers and completed customer-linked revenue separated by currency. The list is paginated at 20 records with Previous/Next controls; search and status changes reset to page 1. Customer creation refreshes the aggregate summary. PostgreSQL acceptance verifies all-business counts; authenticated UI behavior remains pending.

## Inventory product editing — 2 December 2026

- Added a manager-only, tenant-scoped PATCH for editing product name, SKU, category, unit, reorder threshold, buying cost and selling price.
- Quantity is intentionally excluded from the update payload and must continue through stock movement adjustments, preserving the movement ledger. Currency is immutable after product creation so historic stock value is not silently reinterpreted.
- The inventory screen exposes edit controls on mobile and desktop. Duplicate SKU conflicts and two-decimal monetary precision are validated. PostgreSQL acceptance covers quantity preservation, role restrictions and cross-business isolation.
- Implementation branch: `feat/inventory-product-editing-current-main-20261202`; PR and exact-head CI pending. No production changes or deployment have occurred.

## Virtual Assistant timer visibility follow-up — 2 December 2026

- The manager presence list now shows elapsed time for each explicitly active work timer alongside the start time, online/away state and last heartbeat. The label is timer elapsed time, not a claim that the user has been continuously productive or at the keyboard.
- Branch feat/virtual-assistant-session-duration-20261202; CI and review pending. No API, database, production records or Render settings changed.

## Customer detail follow-up — 2 December 2026

- Customer detail editing rehydrates its form from the latest server-backed customer record whenever the dialog opens or the customer record changes, avoiding stale form values after saves/background refreshes.
- Successful customer edits invalidate the business-wide customer summary cache as well as customer detail/list queries, so status changes refresh active-customer KPI figures.
- Customer fetch failures are distinguished from missing customers, and transaction-history failures have their own retry state instead of appearing as an empty history.
- Branch fix/customer-detail-refresh-main-20261202; exact-head validation pending. No production data or deployment changed.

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


## Exact Render commit synchronization — 3 December 2026

- Ported the stale PR #252 synchronization concept onto current main after PR #262 deployed. The live browser workflow passes its triggering `github.sha` as `KAIRA_EXPECTED_COMMIT`.
- Vite emits a public `/kaira-build.json` containing only Render's source commit SHA from `RENDER_GIT_COMMIT`; the smoke waits up to ten minutes for an exact match before checking splash assets and browser flows. It logs `EXACT RENDER COMMIT VERIFIED` when matched.
- The marker contains no credentials or runtime configuration. No production data, schema, auth settings or Render service configuration is changed. Verify the build marker in the next deployment and require exact-head CI plus a fresh main-triggered live run before release.


### Live smoke fixture follow-up — 3 December 2026

- The PR #262 post-merge live browser run passed the protected-dashboard refresh regression, CRM workflows, inventory create/photo/stock movement, mobile layout, dashboard period selection and transaction CSV export. The final assertion then found that the authenticated app shell had added read-only queries (work-time, team, customer summary, savings/investment, reports, activity, AI insights and notification preferences) not represented in the visual fixture.
- Added deterministic empty responses for those known read-only shell queries. Unknown or mutating endpoints remain tracked as unhandled and fail the smoke. No production API calls or records are used by these fixtures.
- Included in PR #263 with exact Render commit synchronization; rerun exact-head CI and the post-merge live smoke before declaring green.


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


## Theme contrast remediation — 21 December 2026

- Root cause expanded beyond one fixed PIN surface: the saved `kaira-theme` preference and OS `prefers-color-scheme` were only applied inside `SettingsPage`, so direct entry/reload on PIN and other routes could render before the chosen theme was initialized.
- Added `artifacts/kaira-africa/src/lib/theme.ts` with one shared `applyKairaTheme` / `initializeKairaTheme` path, including legacy MediaQueryList listener fallback. `App.tsx` initializes appearance before route rendering; Settings delegates changes to the same helper.
- PIN page uses semantic `background`, `foreground`, `card`, and `card-foreground` tokens. Global CSS gives native input/textarea/select/contenteditable controls and placeholders theme-aware text and color-scheme.
- Branch: `fix/platform-theme-text-contrast-20261221`; PR #274. No authentication behavior, API, database, migrations, production data, or secrets changed.
- Validation must be re-run against the latest exact branch head. Previous checks passed on the earlier PR head, but new commits trigger fresh CI. Browser contrast verification across auth/public/app/admin pages remains outstanding.


### Follow-up workspace contrast sweep — 21 December 2026

Additional fixed foreground/surface combinations were identified and corrected in Dashboard, Work Management, Calendar & Schedule, Visual Assistant, Work Notes, Work Time, Reports, and Notifications. Shared cards and workspace content now prefer semantic foreground/muted-foreground, card/background, muted, border and input tokens; intentional colored surfaces receive matching dark-mode text/background variants. The admin portal's branded split dark-sidebar/light-header composition and intentionally dark photographic/gradient hero sections were reviewed and retained. This is a source review only; route-level browser/contrast measurements remain required.


### Final dark-surface follow-up — 21 December 2026

A final review of the edited workspace pages found remaining light-gradient hero panels and colored alert/status panels that would not pair reliably with semantic foreground colors in dark mode. Updated Calendar & Schedule, Work Management, Visual Assistant, Work Time, and Work Notes to use theme surfaces for hero panels and explicit dark variants for status, error, and guidance panels. These follow-up commits supersede the earlier CI results; re-run all required checks against the newest PR head. Browser verification and measured WCAG contrast remain outstanding.


## 21 December 2026 — PIN contrast user verification and follow-up queue

- PR #275 merged as 058efc8e1aace3541c8144587d184a83923afd73 after exact-head frontend build/typecheck, backend build/typecheck/tests and Docker build passed. It makes the returning-user PIN screen's text, account details, instructions, status panel and PIN boxes strongly readable on a white surface and removes the opacity entrance animation.
- User tested the deployed change on Android and explicitly confirmed: “It fixed now”. Mark this specific PIN contrast defect as user-confirmed fixed.
- Do not mark the entire platform theme audit complete: dashboard, CRM, inventory, calendar, admin, onboarding, notifications, reports, and other auth routes still need route-by-route light/dark/system checks, mobile/desktop coverage and WCAG AA measurements.
- Remaining high-priority work: hosted auth safeguards (PR #272; do not release before real Twilio/provider, OTP/session/reset secrets and SMTP are verified); dashboard business timezone (PR #273; stale base and cancelled backend run require rebase/current-head CI); CRM currency-safe totals (PR #268; stale base and authenticated checks pending); CRM staff activity permissions (PR #203; stale base and exact-head CI pending).
- Main at this handover: 058efc8e1aace3541c8144587d184a83923afd73. Do not merge old PR heads without reapplying/revalidating on current main.


## Data analysis workspace — desktop-only access (22 December 2026)

- The protected data-analysis destinations are intentionally desktop-only: `/data-intelligence`, `/analytics`, `/reports`, and `/ai-reports`.
- At viewport widths below 1024 CSS pixels, authenticated users see a polite desktop/laptop guidance page instead of the analysis component. The component is not mounted, so its analytics queries do not run on mobile.
- The notice explains that the larger-screen layout supports clearer review of charts, reports and business records, reassures users that their business information remains safe, and confirms that other Kaira Africa features remain available on the current device.
- The viewport is monitored so resizing or rotating to a desktop-width layout opens the requested page without requiring a new sign-in.
- Branch `feat/desktop-only-data-intelligence-workspace`, based on `97fa8af1b94a46398c917f3dfdcd4dde928161e1`. Exact-head CI, PR review, deployment and real-device/browser QA are pending. The 1024px breakpoint is a viewport rule, not device identification; a sufficiently wide tablet may satisfy it.


**Desktop-only data analysis access (2026-12-22):** PR #278 was merged as `062606106dfb30b7b8db27f753dcebc3e1ccd8b2`. Exact-head `typecheck-and-build`, `install-typecheck-build-test` (including fresh-DB migrations, API tests and health boot), and `docker-build` checks all passed. Render frontend deploy `dep-dclfev0u01pc73drqclg` reached `live` on the exact merge SHA. Protected `/data-intelligence`, `/analytics`, `/reports`, and `/ai-reports` now display a polite desktop/laptop instruction below 1024 CSS px; analysis components do not mount at those widths. This is viewport-width gating, not physical-device detection. Authenticated browser and physical-device verification remain user/device acceptance tasks.


## Planned statistical data collection and quality-control workstream — 24 December 2026

The user requested that the statistics/data-analysis roadmap include a full data-collection and statistical-quality-control system. The existing roadmap records Data Intelligence Phase 1 as implemented and Phase 2 as safe staged data import/validation discovery; it does not yet define a numbered Phase 3. Therefore, record this as the proposed next statistical-analysis workstream (tentatively Phase 3, subject to confirming the existing phase plan), not as an already implemented feature.

Scope to design and implement when this phase is reached:
- **Demographic data:** configurable, purpose-limited demographic variables; age bands rather than unnecessary exact birth dates where possible; geography at an appropriate aggregation level; optional/unknown responses; clear consent, privacy notice, retention and access controls. Avoid collecting sensitive attributes unless a lawful, explicit business purpose and safeguards are established.
- **Sampling design:** define target population, sampling frame, unit of analysis, inclusion/exclusion rules, sample method, sample size rationale, strata/clusters, weights and non-response tracking. Preserve reproducible sample metadata and distinguish a sample from the full population.
- **Collection operations:** survey/form and field collection setup, enumerator/source metadata, timestamps, location precision controls, device/source tracking where justified, versioned instruments and collection status.
- **Data-quality controls:** required/optional rules, type/range/domain validation, duplicates, missingness, outliers, consistency and cross-field checks, skip-logic validation, timestamp/order checks, source verification, sample coverage and bias indicators. Use configurable thresholds and explainable rule results.
- **Quality dashboard:** completeness, validity, uniqueness, consistency, timeliness, accuracy/verification and representativeness indicators; drill-down to flagged records; issue severity, owner, resolution notes, review history and exportable audit trail.
- **Statistical analysis and prediction:** descriptive distributions and cross-tabs, confidence intervals where assumptions permit, trend/control charts, process capability only when suitable specification limits and assumptions exist, anomaly detection and carefully validated forecasts. Clearly label estimates, assumptions, uncertainty and model limitations; never present predictions as observed facts or quality certification.
- **Workflow:** data dictionary/instrument setup → sampling plan → collection/import staging → validation and quality scoring → exception review/correction → approved analysis → report/export. Raw source data must remain preserved and corrections auditable.
- **Security and governance:** business-scoped access, role permissions, purpose limitation, minimization, encryption/private storage, retention/deletion policy, audit events and safe aggregation to reduce re-identification risk.

Do not start this statistical implementation during the current mobile notice correction. First complete the safe staged import foundation and confirm the numbered phase placement with the roadmap. No schema, collection form, predictive model or production data flow is implemented by this planning entry.


## Authoritative Data Intelligence phase tracker — 24 December 2026

The user's approved six-phase roadmap supersedes earlier provisional four-phase descriptions and tentative Phase 3 naming. Follow `docs/engineering/DATA-INTELLIGENCE-PHASE-ROADMAP.md` as the single authoritative phase plan.

1. **Phase 1 — Data Intelligence foundation:** implemented/deployed. The mobile desktop-workspace notice branding correction is merged as `47a58625c4f23b1de7eebc67b3d3073abe20abe5`; Render verification is pending.
2. **Phase 2 — Safe staged data import foundation:** NEXT. Discovery complete; implementation not started. Upload/preview, mapping, row validation, duplicate/conflict detection, tenant-scoped staging, explicit approval and import audit history.
3. **Phase 3 — Advanced statistical analysis:** planned. Descriptive statistics, variance, correlation, regression, trends, forecasting; demographic collection and sampling design plus statistical data-quality checks are included as supporting capabilities within this phase.
4. **Phase 4 — Audit and reconciliation:** planned. Transaction checks, duplicate detection, financial reconciliation, audit trails and explainable risk flags.
5. **Phase 5 — Reporting and intelligence:** planned. PDF/Excel reports, interactive charts, grounded AI-assisted explanations and evidence-based business recommendations.
6. **Phase 6 — Quality assurance and deployment:** planned final integrated release-hardening phase. Tenant isolation, financial accuracy, permissions, mobile/desktop layouts, migrations, end-to-end testing and production deployment.

Work sequentially. Do not start Phase 3 until Phase 2's exit gate is satisfied. Keep phase status distinct across implementation, tests, exact-head CI, merge, Render LIVE and user acceptance.


## Phase 2 — Safe staged data import implementation in progress (24 December 2026)

- Phase 2 branch: `feat/phase-2-safe-staged-data-import`. This is not yet merged or deployed.
- Added Drizzle schema and migration `0030_safe_staged_data_imports.sql` for business-scoped import batches and rows. Source file contents are parsed in memory; staged rows retain source field values, mappings, validation errors and status, plus SHA-256 source fingerprint.
- Added bounded UTF-8 CSV parsing: 1 MB, 5,000 data rows, 100 columns; BOM, CRLF, escaped quotes, quoted commas/newlines; reject null bytes, duplicate/empty headers, unclosed quotes and inconsistent row widths.
- Added authenticated owner/admin/manager endpoints for batch history, preview, details, mapping/validation, cancel; owner/admin-only atomic explicit commit.
- Initial commit targets: CRM customers and inventory products. Transaction and ledger imports are intentionally excluded pending Phase 4 financial reconciliation controls.
- Added a desktop-only Safe Data Imports workspace and sidebar link. UI includes target selection, CSV upload, preview, suggested/manual mapping, validation counts/errors, explicit confirmation and import history.
- Preview/validation only write to staging tables; commit is the only endpoint that writes live CRM/inventory rows. Business ID is derived from the signed-in server session; API queries are business-scoped. Commit is transactional and uses a conditional status transition to prevent duplicate concurrent commits.
- CSV parser unit tests and PostgreSQL route acceptance tests have been added. Exact-head CI, fresh database migration validation, Docker and Render deployment remain pending.
- Phase 2 is not complete. Do not start Phase 3 until all exit gates in DATA-INTELLIGENCE-PHASE-ROADMAP.md pass and the user accepts the live workflow.


## Phase 2 — Safe staged data import deployed (24 December 2026)

- PR #284 merged to main as `913e4eaf1aa649dfced55b9b01a180f0628eeb30`.
- Exact-head required checks passed: `typecheck-and-build`, `install-typecheck-build-test`, and `docker-build`.
- Frontend Render deployment `dep-dcmdbbjl550s73c5u9u0` is LIVE on the exact merge SHA.
- API Render deployment `dep-dcmdbbjl550s73c5u9gg` is LIVE on the exact merge SHA.
- API startup logs confirm migration `0030_safe_staged_data_imports.sql` applied successfully, server listening, Redis connected and `/ready` returned HTTP 200.
- Implemented CSV preview, mapping, row validation, duplicate detection, pagination, import history, cancellation and explicit commit for CRM customers and inventory products. Only owner/admin can confirm. Transaction/ledger import is deferred to Phase 4.
- PostgreSQL tests cover staged-only preview, tenant isolation, invalid/duplicate rows, explicit commit/replay rejection and inventory minor-unit accuracy.
- User-facing workspace: `https://kaira-africa-frontend.onrender.com/data-imports`.
- **Acceptance pending:** no authenticated browser session or user's device walkthrough has been performed by the assistant. User must test the live workflow on desktop/laptop and confirm. Phase 2 remains active until user acceptance; do not start Phase 3 before confirmation.


## 2026-12-24 — Phase 3 implementation started

The user explicitly authorized proceeding to Phase 3 while deferring their Phase 2 laptop walkthrough until later (temporary internet access constraint). Phase 2 remains deployed and technically validated; hands-on user acceptance is pending, not claimed. Phase 3 active branch: `feat/phase-3-advanced-statistical-analysis`. Initial backend statistical analysis endpoint and test foundation added for descriptive summaries, sample variance/standard deviation, linear trend projections, amount/count correlation, privacy-suppressed optional CRM demographic distributions, and CRM field completeness. Work remains in progress; complete diagnostics, backtesting/uncertainty, sampling and quality-control capabilities, frontend UI, tests, CI and deployment before closing Phase 3.


## 2026-12-24 — Mobile dropdown, statistical navigation and OTP-free registration

- **PR #288 deployed:** commit `fe9467fc26b48f171204e69cc974f8843bb1d9c8`; frontend deployment `dep-dcmfb7q9lscs73f4np40` and API deployment `dep-dcmfb7q9lscs73f4nom0` are LIVE on exact SHA. Checks passed: typecheck/build, install/typecheck/build/test and Docker. Mobile dropdown scroll still needs real-device user acceptance.
- Currency selector menus now have a bounded scrollable options viewport and touch-pan support. Statistical Analysis has a dedicated desktop-protected route `/statistical-analysis` and hamburger entry under DATA & FINANCE; Phase 3 panel remains on Data Intelligence.
- **PR #289 pending:** temporary OTP-free signup for new numbers, explicit unverified phone state, PIN-first setup, duplicate phone rejection, rate limiting, legacy OTP recovery, and unchanged admin auth. Migration 0032 backfills existing OTP-verified accounts. CI and fresh PostgreSQL acceptance tests are still running; no merge or deployment claimed yet.
- Security note: phone ownership for newly registered accounts is unverified until SMS verification is restored. Existing accounts cannot be claimed via phone entry alone. Do not disable legacy OTP recovery for accounts without PIN until an alternative recovery mechanism exists.

- **International signup added to PR #289:** Gambia remains the default; remaining countries are alphabetically sorted. Calling code follows selected country; national number length is checked; PIN login accepts the same country selection. Includes Sierra Leone, Nigeria, US, Canada and the countries represented by the currency picker. Backend normalization stores the calling code and national digits separately. Gambia network prefixes remain selectable.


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


## Data Intelligence Phase 3 technical closeout and Phase 4 start — 2026-12-24

- Phase 3 technical gate passed on main commit 41fb31484c9a67c354386b21660ad1ba12171c2b. PR #306 benchmarked expanding-window trend forecasts against a naïve last-observation baseline. Exact-head workspace/backend CI, PostgreSQL migrations/acceptance tests, built API health and Docker passed. Render frontend and API are both LIVE on the exact SHA.
- Coverage includes descriptive/sample statistics, pairwise correlation, linear regression and Durbin–Watson residual screening, approximate linear forecasts/intervals, expanding-window benchmark backtesting, descriptive annual seasonality, CRM quality flags, privacy suppression, currency separation, tenant tests, source watermarks and aggregate signature metadata.
- Sampling scope is a descriptive extract of currently stored CRM customer records, not a probability sample. Target population is not independently defined; coverage and non-response bias remain limitations. Forecast/seasonality assumptions are not certified.
- User/device acceptance for Phase 3 and Phase 2 remains pending by user choice; do not describe either as user-accepted.
- Phase 4 Audit and Reconciliation is ACTIVE. Begin with read-only transaction/ledger integrity inventory, reconciliation key design, duplicate false-positive controls, exact minor-unit/currency matching, tenant/role boundaries and immutable audit-event requirements. Do not mutate source transactions or ledger rows; corrections require explicit approval and traceability.


**Phase 4 Audit and Reconciliation — first implementation slice (24 Dec 2026):** Branch `feat/phase-4-readonly-financial-integrity` adds owner/admin-only, authenticated business-scoped `GET /api/audit-reconciliation/integrity`. It is read-only and reports separate currency/minor-unit transaction and ledger totals, counts, basic integrity exceptions and conservative duplicate-payment review candidates. Candidate rule requires same customer, currency, exact amount in minor units, transaction type and payment method within 24 hours; candidates are not confirmed duplicates. Transaction-to-ledger status remains `not_linked` because there is no explicit source relationship. Unit tests added; exact-head CI, PostgreSQL-backed authorization/tenant acceptance, Docker and deployment are pending. No financial records are changed.


## Phase 4 PR #308 validation update — 24 December 2026

- Exact final PR head at this validation: `9d4c42c47a3dd41204dfe2ba13c88e952533f2f0`.
- Backend CI run `51627355343` passed: shared/API/frontend typechecks, frontend and API builds, fresh PostgreSQL migration validation, API unit and PostgreSQL-backed acceptance tests, built API health check, and production Docker image build.
- Work Management Build Checks run `51627355288` passed: workspace typecheck/build and API tests.
- The PostgreSQL route test exercises anonymous 401, staff 403, owner access, tenant-isolated transaction/ledger totals and duplicate candidate references, plus explicit no-write/no-link safeguards.
- PR #308 remains OPEN and unmerged. Render deployment verification is intentionally deferred until after merge; no production financial data or source records have been changed.
- The earlier pending-CI statements in this checkpoint are superseded by this validation update. Continue to require merge and exact-SHA Render verification as separate gates.


## Data Intelligence release status — 24 December 2026 (Phase 4 / Phase 5)

### Phase 4 Audit and Reconciliation — TECHNICAL COMPLETE / DEPLOYED

PR #315 merged as `99b473a3e921718a3c1be26f851c485fd7e3d8f4` from exact head `3f63a5aa08ce1b1b1920c3a27844d9048ab74058`. Backend CI `51637466716` and Work Management Build Checks `51637466513` passed. Both Render services are LIVE on the exact merge SHA: frontend `dep-dcmlorjl550s73cio7jg`, API `dep-dcmlorjl550s73cio730`; API `/ready` returned 200.

Implemented across PRs #308, #313 and #315:
- Owner/admin-only, tenant-scoped integrity and risk review.
- Exact minor-unit totals and separate currency populations; conservative duplicate-payment candidates remain review-only.
- Explicit transaction-to-ledger allocation links and matched/unmatched/partial/exception status.
- Append-only financial audit events and immutable reconciliation run snapshots, generated atomically with audit events under PostgreSQL REPEATABLE READ.
- Exception cases with source evidence, notes, review progression and final decision reason.
- Separation of duties: the case creator cannot approve/dismiss their own case; a different owner/admin reviewer must decide.
- Data Intelligence UI for risk indicators, saved snapshots and case workflow.

Automated technical gate is closed. No automated fraud determination or source financial correction is performed. Authenticated owner/admin UI acceptance is still pending and must be recorded separately.

### Phase 5 Reporting and Intelligence — ACTIVE / NEXT IMPLEMENTATION

Scope to implement:
- PDF and Excel report generation with date/period, timezone, currency and source filters.
- Interactive charts, drill-downs and totals that reconcile to scoped source records.
- Saved report definitions/history and permission-controlled exports.
- Grounded AI-assisted business explanations and recommendations that cite underlying metrics, state assumptions/uncertainty and distinguish observed data from suggestions.
- Tenant/role isolation, exact minor-unit arithmetic, no implicit FX, privacy/small-cell controls, audit logs for sensitive exports and PostgreSQL-backed acceptance tests.

No Phase 5 report/export/AI implementation is claimed yet. Phase 6 remains the final integrated QA and deployment-hardening phase. Phase 2/3 hands-on acceptance and Phase 4 authenticated UI acceptance remain pending.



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


## Phase 5 snapshot implementation checkpoint — PR #329 (24 December 2026)

- Branch: `feat/immutable-report-snapshots`, based on main `0ceb9fdd509c7df001d76d35640f294f3ffaeebb` (PR #328).
- Adds migration `0037_immutable_report_snapshots.sql` and Drizzle schema for immutable, business-scoped aggregate snapshots linked one-to-one with generated report rows.
- Snapshot generation is performed in one PostgreSQL REPEATABLE READ transaction. Stored evidence includes UTC half-open range boundaries, timezone, method version, source-table high-watermarks, aggregate-only source coverage, payload and SHA-256 content hash.
- Revenue and transaction amount populations remain separated by currency and stored in integer minor-unit strings. Customer country groups below five are suppressed; customer PII/free text is not included.
- Authenticated snapshot inspection is scoped by the business resolved from the session. Team report generation returns an explicit unsupported-source response rather than placeholder output.
- This branch does not yet change the Reports UI or route exports through snapshots. CI and Render verification remain pending. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA; all previously pending user acceptance remains pending.


**Snapshot-backed report exports — PR #330 (24 December 2026):** Reports page PDF/XLSX actions now call the authenticated `POST /reports/:id/export/:format` route. The route loads the report and immutable snapshot by session-derived business scope, builds both file formats from stored aggregate tables/provenance, records the report ID in the append-only export event, and returns a private/no-store file with the snapshot hash. PostgreSQL integration coverage verifies PDF/XLSX signatures, hash consistency, audit linkage and cross-business denial. Full report catalogue coverage, drill-downs, role-specific export/share permissions and snapshot-grounded AI remain open.


**Snapshot inspection UI checkpoint — 25 December 2026:** Branch `feat/report-snapshot-detail-view` adds an authenticated per-report snapshot panel in `ReportsPage.tsx`. It presents aggregate metrics/tables, captured range/timezone/method, source coverage/watermarks, privacy metadata and content hash, with loading/error states and horizontally scrollable tables. No individual customer/transaction rows or chart-series drill-downs are added. Exact-head checks and deployment are pending; Phase 5 remains ACTIVE.




**Learning Centre navigation and guide expansion — branch `feat/tutorial-navigation-and-business-guides` (25 December 2026):** The Tutorials & Courses cards previously changed selected state but did not navigate users to the matching lesson section; the course grid also did not follow the search-filtered course list. The branch changes cards to show matching search results and smoothly scroll to the corresponding course section. It adds plain-language guides for business analysis, record-quality/audit and reconciliation, statistical analysis, currency exchange/multi-currency handling, immutable report snapshots/PDF/XLSX exports, and safe data imports. These are learning-content/navigation changes only; they do not assert that every source module is integrated into Data Intelligence or that a professional audit is performed. Exact-head CI, PR review, deployment and signed-in desktop/mobile acceptance remain pending. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA.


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


## Business Analysis multi-currency selector — 25 December 2026

- The API currency registry supports a broad ISO 4217 set with African currencies first, including GMD, NGN, SLE, GHS, XOF, XAF, ZMW, KES, UGX, TZS, RWF, BIF, ETB, MZN, ZAR, BWP, NAD, LSL, SZL, MWK, AOA, CDF, DZD, EGP, MAD, TND, LYD, GNF, LRD, MRU, MGA, MUR, SCR, SOS, SSP, SDG, STN, CVE, DJF, KMF and ERN, plus USD, EUR, GBP and other international currencies including ZWG.
- Business Analysis now exposes the full registry in an Africa-first ledger selector and reuses the shared `CurrencyPicker` and `COMMON_CURRENCIES` options for the same names, flags and African-first ordering used by Daily Ledger, Inventory, Savings and Investment Planner.
- Currency totals remain partitioned by recorded ISO code. The selector filters the ledger source; it does not convert or combine balances. The server registry remains authoritative for accepted ledger currency codes and minor-unit precision.


## Daily Ledger cash-flow actuals and baseline — 25 December 2026

- Added a business-scoped `GET /api/daily-ledger/cash-flow` endpoint that aggregates only recorded Daily Ledger entries and partitions results by ISO currency.
- Actual inflows comprise recorded sales, received debt payments and other recorded income. Actual outflows comprise recorded expenses. Unpaid debt is excluded from actual inflows and shown separately as outstanding/overdue receivables.
- The endpoint does not add unlinked `transactions` amounts, avoiding duplicate or unsupported cross-module totals. Net cash flow is not labelled profit or closing cash balance.
- A straight-line baseline is produced only when the selected historical period spans at least seven calendar days and contains at least three cash-flow records across at least three distinct activity dates. The horizon is 7–90 days (default 30).
- Forecast assumptions and exclusions are returned with the response. It excludes future obligations, payroll, inventory purchases, receivable collections, unrecorded activity and seasonal effects. No forecast is presented as a verified cash balance.
- The Business Analysis Centre displays actual inflows, outflows, net cash flow, outstanding receivables and a 30-day baseline for the selected currency. Currency totals are never mixed.
- PostgreSQL-backed acceptance covers tenant isolation, currency partitioning, unpaid debt exclusion, overdue receivables, baseline and date validation. Phase 5 remains active pending exact-head CI, deployment verification and remaining audit/matching work.


| Transaction-to-inventory matching | Data Intelligence review panel; new ledger sales retain a durable source movement link; historical records require explicit owner/admin review | Migration 0038; exact product/quantity/currency validation; same-business unique link; append-only link/reversal events | MERGED + BOTH RENDER SERVICES LIVE on `246b6145a047677b8f7edafedb85cad1305a3bd5`; authenticated owner/admin UI acceptance NOT VERIFIED | Complete signed-in production review, ambiguous/unmatched candidate handling, reversal and no-stock/no-financial-mutation acceptance; PR #339 exact-head CI passed including PostgreSQL integration and Docker build |


## Unified operational audit report — PR #340 in progress (25 December 2026)

- Current branch `feat/unified-audit-report-snapshot`, based on deployed main `246b6145a047677b8f7edafedb85cad1305a3bd5`.
- Extends the existing owner/admin-only immutable reconciliation-run snapshot into a unified operational audit evidence pack. A repeatable-read transaction captures currency-separated transaction/ledger matching states, deterministic risk/data-quality prompts, and per-source record counts plus latest activity timestamps for transactions, Daily Ledger, CRM customers, inventory products/movements, savings goals/entries, investment plans/daily records, reconciliation links, duplicate reviews, exception cases/comments, audit events, prior reconciliation runs and immutable report snapshots.
- Stores the source coverage, report type, provenance/scope policy and SHA-256 evidence hash inside the existing append-only `financial_reconciliation_runs.integrity_snapshot`; no new migration and no source-record writes are introduced.
- The UI labels these as unified audit reports and displays source coverage, last activity and the evidence hash. It remains an operational evidence pack, not a statutory audit opinion, fraud verdict, automatic reconciliation or financial certification. Monetary totals remain partitioned by ISO currency.
- PostgreSQL integration test extended to verify owner business counts, source inclusion, hash shape, no cross-business leakage and existing append-only behavior. Exact-head CI, review, merge, Render deployment and signed-in UI acceptance are pending.

## Phase 5 — unified audit report export (PR #341)

- In progress on `feat/unified-audit-report-exports`, based on deployed main `169cd6270699593c9a7eecf12c7863cec578e283` (PR #340).
- Adds owner/admin private PDF/XLSX exports from immutable unified audit run snapshots, not from fresh live queries or browser-supplied data.
- Includes currency-separated reconciliation states, risk indicators, source coverage/freshness, provenance/safeguards and SHA-256 evidence hash. Export action is logged to append-only `report_export_events` with run ID and hash.
- UI exposes Export PDF and Export Excel for each saved audit report. Cross-business access must return not found. This is an operational evidence pack, not a statutory audit opinion or fraud verdict.
- Pending: exact-head Work Management Build Checks and Backend CI, PostgreSQL acceptance, Docker build, PR review, both Render services LIVE on merge SHA, and authenticated signed-in owner/admin acceptance.

PR #341 CI correction: the first exact-head typechecks caught Express route params typed as `string | string[]` and the existing export-history filters type lacking the audit-run metadata keys. The route now normalizes/validates the run ID, and the existing typed JSON filters now explicitly allow `auditRunId`, `scope`, and nullable `contentHash`. Re-run exact-head CI is required; the earlier failed run is not treated as passing.


## Phase 5 release checkpoint — unified audit PDF/XLSX exports (25 December 2026)

- PR #341 merged at `18b9e8d89e4087542a67c375090ef1c8cf96f076`; frontend deployment `dep-dcnb0sbbc2fs73f2m5rg` and API deployment `dep-dcnb0sbbc2fs73f2m5ig` are both LIVE on the exact merge SHA.
- Post-merge Backend CI `51826473263`, live API access-control smoke `51826473249`, and live branding browser smoke `51826473304` passed.
- Unified audit reports can be exported by authorized owner/admin users as private PDF/XLSX files from immutable saved snapshots. Export history is append-only. PostgreSQL acceptance verifies file signatures/content, hash header, cross-business denial and export history.
- Source coverage counts and latest activity timestamps are available in the evidence pack. They are descriptive provenance/freshness signals, not proof of synchronization, completeness, correctness or external reconciliation. Do not assign arbitrary stale/fresh status bands without a documented policy and per-source semantics.
- Learning Centre has written lessons for business analysis, audit/reconciliation, statistical analysis, multi-currency records, saved report snapshots and PDF/Excel exports. Video content is not yet supplied. Signed-in production route/navigation/search and lesson accuracy acceptance remain open.
- Next: clarify provenance/freshness semantics in the audit UI; finish Learning Centre acceptance; then integrated QA. Phase 5 remains ACTIVE and Phase 6 remains final integrated QA/user acceptance.


## Source provenance and freshness interpretation — 25 December 2026

- Saved audit UI labels coverage as observed at snapshot time and displays the snapshot capture time separately from each source's latest recorded activity timestamp.
- It explains that counts represent records visible to authenticated business-scoped source queries; a latest activity timestamp is source metadata, not a synchronization status.
- PDF/XLSX exports carry the same interpretation in the report summary and source-coverage column labels. Recommendations ask reviewers to compare observed activity with expected cadence without assigning an automatic stale/fresh classification.
- No snapshot schema, source record, hash input, matching rule or financial calculation changes. The UI and export are explanatory only. The PostgreSQL-backed PDF acceptance test checks that the PDF includes the synchronization limitation.
- Phase 5 remains ACTIVE. Next work is Learning Centre signed-in route/navigation/search acceptance and lesson accuracy review, followed by final integrated Phase 5 verification. Phase 6 remains gated.


## Learning Centre content and search refinement — 25 December 2026

- Branch `feat/learning-centre-accuracy-acceptance` refines the existing written tutorials without claiming new backend capability: Business Analysis navigation wording now matches the sidebar label; report snapshot lessons describe source coverage and latest recorded activity as observed metadata, not proof of synchronization/completeness/reconciliation; tutorial search now includes helpful tips; the search label is programmatically associated with its input.
- The current page contains written guides across onboarding, Work Management, CRM, inventory/bookkeeping, savings/investments, assistant use, notes, calendar, analytics, business analysis, audit/reconciliation, statistical analysis, multi-currency/FX, report snapshots/PDF/XLSX and safe imports. Video lessons remain planned because no reviewed video assets are supplied.
- Signed-in production acceptance of `/tutorials`, sidebar navigation, search results, course-card jump/scroll, lesson expand/collapse, and mobile/desktop readability remains outstanding. Do not equate static content or CI with authenticated UI acceptance.
- Phase 5 remains ACTIVE; Phase 6 remains gated pending Learning Centre acceptance and final integrated verification.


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


**Report export parity hardening (2026-12-25; PR in progress):** The snapshot-backed PDF/XLSX export path now carries the immutable snapshot's actual currency filter instead of hard-coding `ALL`, includes captured aggregate metrics in the export summary, and exposes the snapshot currency and inclusive date range as response metadata. PostgreSQL acceptance coverage verifies the `ALL` and `NGN` export metadata against their saved snapshots. This is a focused consistency fix; it does not yet add the missing Daily Ledger, inventory, savings or investment report catalogue entries, chart-series exports, or report sharing. Exact-head CI and deployment evidence pending.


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


## Inventory report deployed and credit-payment workflow in progress — 2026-12-26

- PR #353 inventory report is merged and deployed to both Render services on 5fe1026a564f2d9deb6d5d0091281ff9f1c21c8c; Work Management checks, Backend CI/PostgreSQL acceptance and production Docker build passed.
- New Daily Ledger credit workflow is being implemented on branch feat/daily-ledger-credit-payment-details-20261226: open a credit row to inspect original amount, linked repayment entries and remaining balance; record full or partial repayment as a separate debt_payment ledger row linked to the original credit; reject overpayment and preserve the original credit entry.
- Migration 0041_daily_ledger_credit_payment_links.sql adds a business-scoped link from repayment rows to their credit entry. A PostgreSQL route acceptance test covers partial payment, final settlement, overpayment rejection and cross-business isolation.
- Existing historical customer-level repayments created before this link was introduced cannot be reliably assigned to a specific credit record; the detail view discloses that limitation instead of fabricating a payment history.
- After this ledger slice passes exact-head CI and deployment, continue with Inventory movement detail/history and explicit stock-out outcomes (sold, damaged, expired, lost, returned, other), keeping non-sale write-offs distinct from revenue. Then savings/investment reports, granular report sharing, chart/export parity and full Phase 6 integrated QA remain.


## 2026-12-26 — actionable credit payments deployed; inventory movement workflow in progress

- PR #354 adds credit detail drill-down and targeted full/partial repayment. Each payment is a separate debt_payment ledger row linked to its original credit; remaining balance updates atomically and overpayment is rejected. Original credit history is preserved. Historical customer-level repayments are not falsely assigned to individual credit rows.
- PR #354 merged as 3ef100e5fa1f1ed277089524e923939e10d220b1; both Render frontend and API are confirmed LIVE on that exact SHA. Exact-head Work Management Build Checks, Backend CI including fresh migration/PostgreSQL acceptance, and production Docker build passed.
- Inventory movement work is in progress on feat/inventory-movement-history-stock-out-20261226. Adds a product details endpoint with chronological movement history, staff attribution and returnable sale records; explicit purchase, damaged, expired, lost, return and adjustment movements; date/reason capture; stock row locking and no-negative-stock protection; returns linked to the original sale with cumulative over-return prevention.
- Direct sales remain in Daily Ledger, where stock decrement, revenue and the linked inventory sale movement are already committed in one transaction. Inventory movement endpoints reject direct sale creation to prevent revenue duplication. Non-sale write-offs reduce stock and do not create cash revenue.
- Migration 0042_inventory_movement_history.sql adds event date and original-sale reference. Existing movement dates are backfilled from linked ledger sale dates where available, otherwise movement creation dates. PostgreSQL acceptance tests are being added for write-offs, returns, over-return prevention, direct-sale rejection, staff attribution and tenant isolation. PR/CI/deployment are still pending.
- Remaining Phase 5 work: finish Inventory movement acceptance and deploy; savings and investment reports; granular report sharing/view/export/download permissions and revocation/audit; chart/export parity and immutable snapshot consistency. Phase 6 integrated QA remains the final release gate and is not signed off.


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


## Report sharing continuation — 27 December 2026

- PR #359 is merged and both frontend/API Render services are LIVE on 93ce454ba388f41b4020290dbf3359d7e076fa4b. Exact-head Work Management and Backend CI passed before merge; post-merge Backend CI/Docker, live API access-control smoke and live branding browser smoke passed.
- Report snapshot sources now include revenue, transaction, customer, activity, Daily Ledger, inventory, savings and investment. Savings outputs distinguish period activity from current goals/lifetime ledger totals by currency. Investment outputs distinguish recorded actuals from plan forecasts. PDF/XLSX are generated from the same immutable snapshot; no cross-currency addition is performed.
- New branch feat/report-sharing-permissions-20261227 builds the first controlled-sharing API slice: active same-business manager/staff recipients only; separate canView and canDownload grants; owner/admin-only grant listing/upsert/revoke; report listing and snapshot/explanation/export enforcement; append-only grant/update/revoke audit events. Permission changes and their audit events are committed atomically. Access tables have RLS enabled and no direct PUBLIC/anon/authenticated grants.
- Branch changes and migration 0044 are not merged or deployed. Exact-head checks and PostgreSQL acceptance tests are pending. The share-management UI and authenticated user acceptance remain outstanding. Phase 5 stays ACTIVE; Phase 6 remains planned.


## Report intelligence close-out update — 27 December 2026

- PR #361 merged as `77b7e7cdbbd876cf1d1343494092ff6fe86b98a5`; frontend deployment `dep-dco66peq1p3s73cnj1t0` and API deployment `dep-dco66p6q1p3s73cnj1fg` are both LIVE on that exact SHA. Exact-head Work Management checks `52034368196` and Backend CI `52034368310` passed, including fresh database migrations, PostgreSQL report-sharing acceptance and Docker. Post-merge anonymous API access-control smoke `52035198986` passed; post-merge Backend CI `52035198953` was still completing Docker at this update.
- PR #361 adds owner/admin-controlled per-report view and download grants for active same-business managers/staff, atomic grant/revoke audit history and authorization on list, snapshot, explanation and snapshot-backed PDF/XLSX routes.
- Follow-up branch `feat/report-sharing-ui-20261227` adds the Reports-page sharing panel (grant, independent view/download flags, revoke and event history) and snapshot-derived charts whose selectable bars map to the corresponding aggregate table rows. It deliberately does not expose customer/transaction records. This UI branch is not yet merged or deployed; exact-head CI is pending.
- Phase 5 remains ACTIVE until the UI/chart follow-up is deployed and filter/export/permission parity is verified. Phase 6 remains planned.


## Phase 5 final UI and permission close-out — 27 December 2026

- PR #361 merged and both Render services LIVE on `77b7e7cdbbd876cf1d1343494092ff6fe86b98a5`; exact-head CI, fresh migration validation, PostgreSQL report-sharing acceptance and Docker passed; post-merge anonymous API access-control smoke passed.
- PR #362 (`feat/report-sharing-ui-20261227`) adds the owner/admin Reports-page sharing panel, separate view/download grant controls, revoke and audit-history display; saved report definition create/list/regenerate/archive UI for all eight supported report types; effective per-report `canView`/`canDownload` response flags; creator download access; and snapshot-derived chart/table row selection. No personal record drill-down is added.
- PR #362 is open and exact-head CI is pending on latest head `01966f25558876ceeb479ecab5eebeda58b65fda`. Do not merge until both Work Management Build Checks and Backend CI pass, including PostgreSQL acceptance and production Docker.
- Phase 5 remains ACTIVE pending PR #362 deployment and post-deploy verification. Phase 6 follows only after technical release evidence is complete. Signed-in owner/recipient acceptance is not inferred from automated CI.
