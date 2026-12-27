# Kaira Africa — Phase 5 Reporting and Intelligence Design

**Status:** ACTIVE — eight source-backed report snapshots, immutable PDF/XLSX exports, snapshot-grounded explanations and controlled sharing API are deployed; Reports-page sharing/definition controls and snapshot-derived chart/table drill-down are in final exact-head CI.  
**Activated:** 24 December 2026 after Phase 4 technical closeout.  
**Baseline:** main `0b4920bea77bf4e24ca5e2c9f4aa13bf76384603` (PR #326).  
**Owner:** Royal FinTech Company.

## 1. Product outcome

Give an authorized business user a dependable reporting workspace that can generate, inspect, export and revisit reports built from the business's own Kaira Africa records. Reports must be traceable to their source scope and reproducible enough that the displayed figures, exported file and any AI explanation agree.

This phase builds on the existing Reports page and report-summary endpoints. Since the initial design, private on-demand PDF/XLSX generation, statistical and subgroup worksheet exports, saved report definitions and append-only export-generation history have been implemented. Important scope distinction: the Reports page's five catalogue cards currently export a summary-metadata document, not full source-domain rows or a stable chart-rich snapshot; richer data exports are available in the statistical/SPC workspaces. Existing AI Reports are live analytics/insights and are not yet explanations bound to immutable report snapshots.

## 2. Delivery sequence

### Slice 5A — Report catalogue, scope and filter contract
- Define a typed report catalogue and supported source domains: financial summary/transactions/daily ledger/reconciliation, CRM customers, inventory, savings and investments, and activity where the caller is authorized.
- Filters: report type, inclusive start date, exclusive end date, timezone identifier, source/domain, status, and currency where the source has monetary values.
- Validate date order, maximum range, supported timezone and report-type-specific filters server-side.
- Persist the normalized filter definition, requester, business, method/version, status, creation time, source coverage/watermarks and per-currency totals.
- Use UTC instants for query boundaries derived from the selected business timezone; show the selected timezone and exact range in the report.
- Keep currency populations separate. Never sum GMD, NGN, USD or other currencies into a single monetary total unless a separately approved and explicitly disclosed FX conversion workflow is supplied.

### Slice 5B — Real PDF and Excel export
- Produce actual PDF and XLSX files (not placeholder URLs) from a stable report snapshot.
- PDF: readable summary, tables, chart images where appropriate, generation timestamp, timezone, filters, source coverage, methodology, currency labels and limitations.
- XLSX: typed cells, explicit currency columns, exact integer minor-unit source values or safely represented decimal values, filter/methodology sheet, and no formula injection from user-controlled text.
- Store artifacts privately; authorize every download against the authenticated business and report permissions. Use short-lived signed URLs or an authenticated streaming endpoint; do not expose public permanent object URLs.
- Record generation and download events with actor, report ID, time, business scope and result. Do not log report contents or secrets.

### Slice 5C — Interactive charts and drill-down
- Charts must use the same normalized filter contract and report snapshot as summary cards and exports.
- Provide accessible tables/CSV-equivalent data views alongside visual charts.
- Every chart total must reconcile to its supporting table and source query. Drill-downs must retain business scope, date range, timezone and currency.
- Label missing/partial source coverage. Do not silently interpret absent rows as zero when source retrieval failed.

### Slice 5D — Saved definitions and report history
- Allow authorized users to save reusable filter definitions, regenerate them and inspect prior generated snapshots.
- Separate a mutable saved definition from an immutable generated report artifact/snapshot.
- Enforce owner/admin/member permissions explicitly; report creation, sharing and download permissions must be tested independently.
- Sharing is opt-in and business-scoped. No public links by default.

### Slice 5E — Evidence-grounded AI explanations
- Generate explanations only from the report's stored aggregate snapshot and provenance, not from an unbounded live query or arbitrary client-supplied metrics.
- Include the exact metrics used, period, timezone, currency, source coverage, method version and relevant caveats.
- Clearly separate observed facts, possible interpretations and suggested actions. Include uncertainty and avoid causal claims unsupported by data.
- Never send customer names, phone numbers, emails, free-text notes or individual financial records to a model for aggregate report narration.
- If the model is unavailable, the report and deterministic summaries remain usable. AI output never writes to source records or approves financial actions.

## 3. Data and arithmetic rules

- Derive business scope from authenticated server context; never accept a client-supplied business ID as authorization.
- Monetary source values remain integer minor units in database calculations. Convert for display/export only with the currency's defined exponent and decimal-safe formatting.
- Keep all currency groupings separate. Any FX-converted view is a distinct, explicitly opted-in product with rate source, rate timestamp, base currency and conversion methodology disclosed.
- Use half-open time ranges `[start, end)` to avoid boundary double counting. Convert local date boundaries to UTC using the selected IANA timezone; reject invalid timezone identifiers.
- Persist a report snapshot or stable source watermark so an export and its explanation cannot drift apart during generation.
- Mark incomplete or truncated source scans; do not call a partial report complete.
- Apply privacy/small-cell suppression to sensitive CRM demographic breakdowns consistently across UI, PDF and XLSX.

## 4. Security and operational requirements

- Require authenticated access and business-scoped report ownership for list, view, regenerate and download.
- Test role permissions for each action; a user who can view a summary is not automatically authorized to export or share it.
- Store generated files privately and enforce retention/cleanup rules. Do not put credentials or sensitive report payloads in logs.
- Audit report generation, regeneration, download and sharing events. Audit failures must be handled according to the project's required-write policy for the action; do not silently claim an unaudited export.
- Bound date ranges, row counts, file sizes and generation time. Large jobs should move to a background worker only after queue/retry/idempotency design is in place.
- Escape spreadsheet cells beginning with formula-significant characters; sanitize PDF text and filenames.
- No report generation or AI explanation may mutate transactions, ledger entries, CRM source rows, inventory, savings or investment balances.

## 5. Acceptance criteria

| Area | Required acceptance evidence |
|---|---|
| Tenant isolation | PostgreSQL integration tests prove cross-business report list, read, regenerate and download are denied/not found without leaking existence or metadata. |
| Role permissions | Tests cover owner/admin/member roles independently for generate, view, export, share and download. |
| Date boundaries | Tests cover inclusive start, exclusive end, midnight, leap day, DST transitions and invalid/reversed ranges using IANA timezones. |
| Currency | GMD/NGN/USD fixtures prove totals stay separate; integer minor-unit arithmetic is exact for large values and no floating-point summation is used. |
| Source coverage | Empty, incomplete, truncated and unavailable source datasets are distinguished; report watermarks and warnings match the actual scan. |
| Snapshot consistency | Concurrent source changes during generation do not cause the PDF, XLSX, charts and AI explanation to disagree. |
| Export integrity | PDF/XLSX open successfully; row counts, totals, labels and filters match the snapshot; spreadsheet formula injection and unsafe filenames are tested. |
| Privacy | Small-cell suppression and exclusion of customer PII/free text are verified across all export and AI paths. |
| Auditability | Generate, regenerate, download and share events carry actor/business/report IDs and timestamps; failures are observable. |
| AI grounding | Tests prove explanations only receive approved aggregate snapshot fields, include provenance/caveats, and cannot perform writes. |
| Responsive/accessibility | Existing desktop-only analysis policy is honored; tables remain usable, charts have textual alternatives and keyboard/accessibility checks pass. |
| Production release | Exact-head CI, fresh PostgreSQL migrations, integration tests, Docker build, Render exact-SHA deployment and authenticated smoke tests pass. |

## 6. Implementation status and next work

Delivered through PR #326: statistical PDF/XLSX exports; timezone-aware statistical filters; saved report definitions and append-only export-generation history; descriptive/probability/capability/Pareto calculators; expanded inferential methods; X-bar/R and X-bar/S subgroup charts; isolated worksheet printing; subgroup PDF/XLSX exports; five-zone visual classification; stricter subgroup parsing and corrected signal indexes.

Remaining work should proceed in this order:
1. Complete a typed report catalogue and report-specific filter/source contracts for financial summary, transactions, daily ledger/reconciliation, CRM, inventory, savings/investments and authorized activity data. Unsupported domains must be marked unavailable rather than represented by generic summaries.
2. Persist immutable, reproducible report snapshots with normalized filters, timezone, currency-separated totals, source coverage/watermarks and method version. Ensure UI, exports and drill-downs consume the same snapshot.
3. Add report detail/regenerate flows and independent owner/admin/member permission tests for view, export, share and download. Sharing stays opt-in and business-scoped.
4. Add Phase 5E explanations that receive only approved aggregate snapshot fields and provenance; include uncertainty/caveats and prohibit PII, free text, live unbounded queries and source writes.
5. Complete integrated PostgreSQL, tenant/role/privacy, export integrity, accessibility, responsive and exact-SHA production QA.

Do not claim the Reports page summary export is a complete source-domain report. Do not claim the existing AI Reports dashboard is snapshot-grounded report narration. Do not start public sharing or background generation without explicit authorization, storage/retention and access-control design.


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


## Immutable report snapshot foundation — PR #329 (24 December 2026)

- Adds `report_snapshots`, a one-to-one immutable record for generated revenue, transaction, customer and activity reports. Each snapshot stores normalized UTC half-open boundaries, timezone, method version, business scope, source coverage, source-table high-watermarks, aggregate payload and SHA-256 content hash.
- Generation runs in a PostgreSQL `REPEATABLE READ` transaction so the report row, aggregate queries, source watermarks and snapshot are captured from one consistent database view.
- Financial amounts are grouped by original currency and stored as integer minor-unit strings. No unlike currencies are added together.
- Customer snapshots contain aggregate country counts only; groups smaller than five are suppressed. Names, phone numbers, emails and free-text customer data are excluded.
- Adds authenticated, business-scoped `GET /reports/:id/snapshot`; cross-business access returns not found. The database trigger blocks direct snapshot UPDATE/DELETE while allowing parent-lifecycle cascades.
- Team reports now return an explicit unsupported-source response instead of persisting the previous placeholder description.
- This is a first snapshot-storage slice, not the complete report catalogue or export integration. PDF/XLSX exports still need to consume the stored snapshot; detail/drill-down UI, role-specific export/share controls and snapshot-grounded AI remain outstanding. Exact-head CI and deployment evidence must be recorded before this slice is considered released.


## Snapshot-backed catalogue export — PR #330 (24 December 2026)

- Adds authenticated `POST /reports/:id/export/:format` for PDF and XLSX. The browser supplies only the report ID and requested format; report content, normalized range, timezone, source coverage, methodology, currency labels and hash are read from the immutable business-scoped snapshot.
- Export events now link to the generated `reportId`; the response is private/no-store and includes the snapshot SHA-256 in `X-Report-Snapshot-Hash`.
- Reports page PDF/Excel actions now use the snapshot-backed endpoint and no longer construct or submit client-authored report figures.
- Integration coverage verifies PDF and XLSX file signatures, snapshot-hash linkage, append-only export events and cross-business denial.
- The older generic client-payload export endpoint remains for existing callers and is not the path used by the Reports catalogue. It must not be described as source-backed; its eventual deprecation is separate work.
- This slice does not yet add report detail/drill-down UI, chart series to the aggregate snapshots, role-specific export grants, sharing, full catalogue source coverage or snapshot-grounded AI. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA.


## Snapshot inspection UI — implementation checkpoint (25 December 2026)

- Branch `feat/report-snapshot-detail-view` adds a per-report **View snapshot** control to the Reports catalogue. It requests the authenticated `GET /reports/:id/snapshot` endpoint using the shared API origin and bearer-token helper.
- The detail panel displays the captured timestamp, timezone, normalized half-open UTC boundaries, method version, aggregate metrics, stored aggregate tables, source coverage, privacy suppression metadata, source watermarks and full SHA-256 content hash.
- The UI keeps the report snapshot business-scoped by relying on the existing authenticated API route; it does not accept a business ID from the browser. It does not expose customer/transaction rows.
- Loading and API-error states are explicit, and tables are horizontally scrollable on narrow screens. The UI explicitly states that chart-series and record-level drill-down are not present in the current snapshot format.
- This is an inspection view, not a chart drill-down or broader data catalogue. Exact-head frontend typecheck/build, backend tests, fresh migration validation, Docker build, deployment and authenticated production smoke remain required before release. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA.


## Unified operational audit evidence pack (PR #340, 25 December 2026)

The existing immutable reconciliation-run mechanism is being extended as the first unified audit report deliverable. A generated snapshot records: (1) transaction and Daily Ledger reconciliation status by source, status and ISO currency; (2) deterministic integrity/risk prompts with explicit heuristic caveats; (3) per-source record counts and latest activity timestamps for transactions, ledger, CRM customers, inventory products/movements, savings goals/entries, investment plans/daily records, reconciliation links, duplicate decisions, exception cases/comments, audit events, prior reconciliation runs and report snapshots; (4) method version, generation timestamp, authenticated business scope, range semantics, currency policy and a SHA-256 hash of the canonical evidence payload.

The snapshot is captured in a PostgreSQL REPEATABLE READ transaction and persisted in the existing append-only reconciliation-run record. The report is operational evidence, not an external statutory audit opinion, fraud verdict or financial certification. It does not silently match records, convert currencies, modify source records or claim background synchronization. A source's latest activity timestamp is a freshness indicator, not proof that the source is synchronized with an external system.

Remaining work after this first slice: exact-head tests and deployment, PDF/XLSX export from the immutable evidence pack, richer source-specific exception summaries and reviewer decision rollups, and authenticated owner/admin acceptance. Phase 5 remains ACTIVE.

## Unified audit evidence PDF/XLSX exports — PR #341 (25 December 2026)

- Follow-on branch `feat/unified-audit-report-exports` is based on the PR #340 merge SHA `169cd6270699593c9a7eecf12c7863cec578e283`.
- Adds owner/admin-only `GET /api/audit-reconciliation/runs/:id/export/:format` for `pdf` and `xlsx`. The endpoint selects the immutable saved run by both run ID and authenticated business ID; it never rebuilds the report from live source tables and accepts no client-supplied report content.
- PDF and XLSX are generated from the saved per-currency reconciliation rows, risk indicators, source counts/latest activity timestamps, provenance, safeguards and SHA-256 hash. Monetary values remain source minor-unit strings and currencies remain separate. The all-retained-record scope is explicitly disclosed.
- Every successful export is recorded in the existing append-only `report_export_events` history with actor, business, format, run ID and evidence hash in filters. Downloads are private/no-store and return the evidence hash in `X-Report-Snapshot-Hash`.
- The saved audit report UI adds PDF and Excel download actions. This does not add public sharing, a statutory audit opinion, source mutation or background synchronization.
- PostgreSQL acceptance is extended to verify PDF signature/content, XLSX ZIP signature, evidence-hash header, cross-business 404 and two append-only export-history rows. Exact-head CI, fresh migration checks, Docker build, Render exact-SHA deployment and authenticated owner/admin UI acceptance remain required.
- PR #340 is merged and both Render services are LIVE on `169cd6270699593c9a7eecf12c7863cec578e283`. Post-merge Backend CI and real-browser branding smoke are being finalized separately; this PR's release gates must be evaluated on its own exact head.

PR #341 CI correction: the first exact-head typechecks caught Express route params typed as `string | string[]` and the existing export-history filters type lacking the audit-run metadata keys. The route now normalizes/validates the run ID, and the existing typed JSON filters now explicitly allow `auditRunId`, `scope`, and nullable `contentHash`. Re-run exact-head CI is required; the earlier failed run is not treated as passing.


## Release and next-slice checkpoint — 25 December 2026 (PR #341)

- PR #341 merged as `18b9e8d89e4087542a67c375090ef1c8cf96f076`. Frontend Render deployment `dep-dcnb0sbbc2fs73f2m5rg` and API deployment `dep-dcnb0sbbc2fs73f2m5ig` are both LIVE on that exact SHA.
- Post-merge Backend CI `51826473263`, live API access-control smoke `51826473249`, and live branding browser smoke `51826473304` all passed.
- PR #341 delivers owner/admin-only PDF/XLSX exports from saved immutable unified audit runs. Export requests select a run by authenticated business scope; export history uses the existing append-only `report_export_events`. Files preserve currency separation, provenance and evidence hash. This is an operational evidence pack, not a statutory audit opinion, fraud verdict or financial certification.
- The unified audit snapshot already records per-source counts and latest activity timestamps. These are source-activity/freshness indicators only; they do not prove external synchronization, completeness of upstream integrations, or that a source was recently reconciled. No arbitrary “stale” threshold should be introduced without a documented business policy.
- Learning Centre content now includes business analysis, audit/reconciliation, statistical methods, currency handling, report snapshots and PDF/Excel exports. Written lessons exist; signed-in route/navigation/search acceptance and user review remain outstanding. Video lessons remain planned until verified content is available.
- Next Phase 5 work: make source provenance/freshness semantics clearer in the audit evidence UI and documentation, then complete Learning Centre acceptance and content gaps. Keep timestamps, source counts, scan scope and limitations distinct. Do not infer synchronization or completeness from latest activity alone.
- Phase 5 remains ACTIVE. Phase 6 remains final integrated QA and user acceptance; do not start Phase 6 until Phase 5 work and evidence are complete.


## Source provenance and freshness interpretation — 25 December 2026

- Saved audit UI labels coverage as observed at snapshot time and displays the snapshot capture time separately from each source's latest recorded activity timestamp.
- It explains that counts represent records visible to authenticated business-scoped source queries; a latest activity timestamp is source metadata, not a synchronization status.
- PDF/XLSX exports carry the same interpretation in the report summary and source-coverage column labels. Recommendations ask reviewers to compare observed activity with expected cadence without assigning an automatic stale/fresh classification.
- No snapshot schema, source record, hash input, matching rule or financial calculation changes. The UI and export are explanatory only. The PostgreSQL-backed PDF acceptance test checks that the PDF includes the synchronization limitation.
- Phase 5 remains ACTIVE. Next work is Learning Centre signed-in route/navigation/search acceptance and lesson accuracy review, followed by final integrated Phase 5 verification. Phase 6 remains gated.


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


## Authorization hardening checkpoint — 25 December 2026

- Report snapshot PDF/XLSX export endpoints now require an authenticated business user with the `owner` or `admin` role. This applies to both the snapshot-backed `POST /reports/:id/export/:format` route and the legacy generated-report `POST /reports/export/:format` route.
- PostgreSQL-backed report snapshot acceptance now includes a same-business member session and asserts that member export is rejected with HTTP 403 while the owner export succeeds. Existing cross-business not-found behavior remains covered.
- Report snapshot viewing remains authenticated and business-scoped; report definition create/archive remains owner/admin-only. This is a conservative current policy, not yet configurable per report.
- **Still not delivered:** opt-in sharing, recipient/role grants, independent view-versus-export/download permissions, revocation and permission-change audit history. These must be implemented and tested before claiming the full 5D sharing requirement complete.
- Exact-head CI and deployment are pending for this checkpoint. No production deployment is claimed.

## Report generation date and currency filters — implementation slice (25 December 2026)

- The Reports catalogue now exposes an optional inclusive start/end date range. Both dates must be supplied together; leaving both blank preserves the existing rolling 30-day default. The API normalizes date-only end dates into the persisted UTC half-open interval `[start,end)`.
- Revenue and transaction reports accept an optional ISO currency code or `ALL`. A specific code filters source transactions before aggregation; `ALL` retains each currency as a separate group and never adds unlike currencies. Customer and activity reports reject a specific currency filter rather than silently ignoring it.
- The selected currency is persisted with the immutable snapshot's normalized filters. PDF/XLSX exports and snapshot inspection therefore retain the same filter evidence.
- The OpenAPI contract, generated request schema/type, Reports page controls, PostgreSQL acceptance test and repository query are updated together. The acceptance test verifies NGN-only aggregate rows and rejects currency filtering for customer reports.
- This is the first usable end-to-end filter slice, not the complete filter programme. Reporting timezone selection, additional domain-specific filters and expanded catalogue/source coverage remain outstanding. Exact-head CI, PostgreSQL acceptance, deployment and authenticated production acceptance are required before release. Phase 5 remains ACTIVE; Phase 6 remains gated.


## Phase 5 final implementation audit — 27 December 2026

The following supersedes the older implementation-status notes above where they describe the Reports page as summary-only or sharing/explanations as not implemented.

- **Catalogue:** revenue, transactions, customers, activity, Daily Ledger, inventory, savings and investments now have business-scoped immutable aggregate snapshots. Team reports intentionally remain unsupported until an approved source dataset exists.
- **Snapshot and arithmetic:** PostgreSQL REPEATABLE READ capture; normalized UTC half-open intervals; currency-separated exact minor-unit values; source coverage, source-table watermarks, method version and SHA-256 content hash; customer small-cell suppression; no cross-currency addition. Savings distinguish period activity from current goals/lifetime recorded balances; investments distinguish recorded actuals from forecasts.
- **Exports and explanations:** snapshot-backed PDF/XLSX exports use the same stored payload; append-only export events; explanations consume only complete aggregate-only snapshots without personal data, return observations/interpretations/actions/limitations, and have deterministic fallback.
- **Sharing API:** PR #361 is deployed on `77b7e7cdbbd876cf1d1343494092ff6fe86b98a5`; independent view/download grants for active same-business manager/staff recipients; owner/admin grant/update/revoke; append-only permission events; report list/snapshot/explanation/export authorization; RLS and direct table privilege restrictions.
- **UI close-out:** PR #362 adds owner/admin report sharing controls, current/revoked grant and audit history, effective `canView`/`canDownload` flags on report list items, saved definition create/list/run/archive controls for all eight report types, and snapshot-derived charts whose selected bars map to their exact aggregate table rows. The API also preserves creator download access and saved-definition type validation. PR #362 is open; exact-head CI and deployment are pending.
- **Privacy boundary:** no customer/transaction-level personal record drill-down is exposed. Charts and selected-row inspection are derived only from the same immutable aggregate snapshot used by exports.

**Phase 5 remains ACTIVE until PR #362 exact-head CI, merge, both Render deployments, post-deploy smoke, and report filter/export/chart/permission acceptance evidence are complete.** Authenticated owner/recipient production acceptance remains a distinct user-acceptance item if no authorized test session is available. Phase 6 must not be declared complete by CI alone; it begins after Phase 5 technical release gate is closed.
