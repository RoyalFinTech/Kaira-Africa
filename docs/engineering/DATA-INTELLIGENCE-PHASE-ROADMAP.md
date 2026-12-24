# Kaira Africa — Data Intelligence Six-Phase Roadmap

**Owner:** Royal FinTech Company  
**Last reviewed:** 24 December 2026  
**Authoritative plan:** This six-phase sequence is the agreed user-approved roadmap. Keep the phase names and order intact.  
**Working rule:** Complete, test, document and verify each phase before starting the next. Do not skip, combine or silently redefine phases.

## At-a-glance tracker

| Phase | Agreed name | Current status |
|---|---|---|
| 1 | Data Intelligence foundation | Implemented and deployed; branded mobile notice LIVE and user-confirmed |
| 2 | Safe staged data import foundation | **DEPLOYED — hands-on user acceptance deferred by user until laptop internet is available; implementation gate passed and work may proceed** |
| 3 | Advanced statistical analysis | **IN PROGRESS** |
| 4 | Audit and reconciliation | Planned |
| 5 | Reporting and intelligence | Planned |
| 6 | Quality assurance and deployment | Planned as the final dedicated release-hardening phase; continuous tests still apply in every phase |

A phase marked planned is not implemented. CI success alone does not mean a phase is deployed or accepted.

## Phase 1 — Data Intelligence foundation

**Status: IMPLEMENTED / DEPLOYED; branded mobile notice LIVE and user-confirmed.**

- Protected Data Intelligence and related analytics/report destinations.
- Authenticated, business-scoped, read-only revenue, customer and transaction analytics.
- Keep currency totals separate; never add unlike currencies.
- Desktop-only access policy for data-analysis routes below 1024 CSS px.
- Mobile instruction notice must itself be branded: official Kaira Africa logo, enlarged desktop-monitor illustration and decorative chart previews. This is the mobile instruction card, not the real desktop analytics dashboard.
- Preserve the main dashboard, real business records and existing analytics data.
- Exit evidence: exact-head CI and Docker passed; merge completed as `47a58625c4f23b1de7eebc67b3d3073abe20abe5`; Render frontend deploy `depcmd0qrl550s73c5g0q0` was building at the time of this update. Do not call this correction live until Render reports LIVE on that exact SHA. Android user acceptance remains outstanding.

## Phase 2 — Safe staged data import foundation

**Status: IMPLEMENTED AND DEPLOYED — user acceptance pending.**

- Initial supported file format is CSV (UTF-8), maximum 1 MB and 5,000 data rows; XLSX is explicitly not supported in this first release.
- Initial approved targets are CRM customers and inventory products. Transaction and ledger imports remain out of scope until Phase 4 reconciliation safeguards are designed.
- Secure upload with file size, type, encoding and malformed-file safeguards.
- Bounded preview before processing the full file.
- Explicit source-to-Kaira field mapping, including required and optional fields.
- Row-level validation: required values, types, dates, currency, amount precision, lengths and business rules.
- Detect duplicates within the upload and conflicts against existing business-scoped records; show the conflict and let the authorized user resolve it.
- Store imports in isolated tenant-scoped staging, not directly in production finance/CRM tables.
- Display accepted, rejected and duplicate rows with actionable row-level errors; mapping can be adjusted and validation rerun.
- Import history records file name, SHA-256 source fingerprint, actor, target, status, counts and timestamps; parsed source rows remain in tenant-scoped staging.
- Require explicit review and confirmation before committing valid rows; only owner/admin can confirm. Commit runs in a database transaction and atomically claims the batch to prevent replay.
- Preserve source hash, mapping, actor, timestamps, validation output and import history.
- Derive business scope server-side; enforce existing membership and database RLS. Never trust a client-supplied business ID.
- Exit tests: malformed uploads, duplicate/conflict cases, partial failures, retries, safe monetary precision, idempotency, tenant isolation and proof of no production writes before confirmation. Verify any migration/storage policy and private access.

**Phase 2 exit gate:** implementation, PostgreSQL acceptance tests, exact-head CI, Docker, Render frontend/API deployment and migration have passed on commit `913e4eaf1aa649dfced55b9b01a180f0628eeb30`. The remaining gate is the user's authenticated desktop walkthrough and acceptance. Do not begin Phase 3 until that acceptance is received.

## Phase 3 — Advanced statistical analysis

**Status: IN PROGRESS — user explicitly authorized proceeding while Phase 2 device testing is deferred.**

Implement the agreed statistical methods:
- Descriptive statistics: counts, proportions, mean, median, mode, quantiles, distributions and cross-tabulations.
- Variance and standard deviation with clear population-versus-sample definitions and missing-data handling.
- Correlation with appropriate coefficient selection and explicit warning that correlation does not establish causation.
- Regression: suitable linear and, where justified, other regression methods; diagnostics, assumptions, residuals, fit metrics and interpretable coefficients.
- Trends: time-series summaries, seasonality checks and trend visualizations.
- Forecasting: backtesting, forecast horizon, prediction intervals/uncertainty, model version and limitations. Do not present predictions as observed results.
- Demographic analysis and collection: purpose-limited demographic variables, age bands and appropriately aggregated geography where possible, optional/unknown responses, clear privacy notice, access/retention safeguards. Avoid unnecessary sensitive attributes and re-identification risk.
- Sampling: define target population, sampling frame, unit, inclusion/exclusion criteria, method, sample-size rationale, strata/clusters, weights, response and non-response. Record sample metadata so results are not misrepresented as a census.
- Statistical data-quality checks: missingness, validity, duplicate observations, outliers, consistency, skip logic, sample coverage and potential bias. Show quality indicators and explainable flags alongside analysis.
- Reproducibility: record data version, filters, method, parameters, assumptions and run timestamp. Preserve raw observations and make corrections traceable.

**Phase 3 exit gate:** statistically correct, reproducible methods with synthetic/reference datasets; tests for edge cases, missingness, outliers, sample/population calculations, model diagnostics and forecast backtesting; tenant/role/privacy checks. Predictions must disclose uncertainty and limitations.

## Phase 4 — Audit and reconciliation

**Status: PLANNED — NOT IMPLEMENTED.**

- Transaction integrity checks: valid status, amount/currency/date/reference consistency and permitted state transitions.
- Financial duplicate detection across transaction references and other suitable business keys; distinguish legitimate repeated payments from true duplicates.
- Reconciliation between transaction records, ledger entries, payment sources and approved imported datasets. Keep currencies separate and compare amounts in exact minor units.
- Reconciliation runs with matched, unmatched, partially matched and exception outcomes.
- Risk flags for suspicious patterns, unusual amounts/frequency, missing references, reversals, conflicting statuses and other explainable rule-based indicators. Flags are review prompts, not proof of fraud.
- Audit trails for source records, import mappings, edits/corrections, approvals, reconciliation runs, flag decisions and exports; actor, timestamp, reason and before/after evidence.
- Exception workflow: severity/materiality, assignment, comments/evidence, resolution and reviewer approval.
- Never silently rewrite source transactions or ledger rows. Corrections must be authorized, reversible where applicable and auditable.

**Phase 4 exit gate:** PostgreSQL-backed financial accuracy and reconciliation tests, duplicate false-positive/negative coverage, multi-currency/minor-unit precision, tenant/role isolation, immutable audit history and review workflow verification.

## Phase 5 — Reporting and intelligence

**Status: PLANNED — NOT IMPLEMENTED.**

- PDF and Excel reports with business identity, date range, currency, filters, units, generation timestamp and methodology/provenance notes.
- Interactive charts and drill-downs based only on authorized, business-scoped datasets.
- Report templates for statistical summaries, demographic/sampling results, quality-control findings, audit/reconciliation status and financial performance.
- AI-assisted explanations that describe what the verified data shows, cite the relevant metrics and distinguish fact, inference and forecast.
- Business recommendations with evidence, assumptions, confidence/uncertainty and limitations. No unsupported promises or fabricated figures.
- Role-aware report access, safe sharing/downloads and audit logging for sensitive exports.

**Phase 5 exit gate:** PDF/Excel integrity and formatting tests, chart-to-source consistency, export permission checks, AI grounding/evaluation and no cross-tenant leakage.

## Phase 6 — Quality assurance and deployment

**Status: PLANNED — FINAL DEDICATED RELEASE-HARDENING PHASE; NOT IMPLEMENTED.**

- End-to-end test the full six-phase workflow and critical user journeys.
- Verify tenant isolation across API, database queries, imports, analytics, audit trails, exports and background tasks.
- Verify financial accuracy: exact minor-unit arithmetic, currency separation, transaction/ledger reconciliation and rounding.
- Verify role permissions and least privilege for collection, import, review, reconciliation, reports and exports.
- Responsive layout QA across mobile, tablet and desktop, including the branded mobile desktop-workspace notice and real desktop dashboard.
- Migration validation against a fresh PostgreSQL database and safe upgrade/rollback planning.
- Security checks for upload parsing, file access, injection, authorization, privacy, secrets and audit integrity.
- Accessibility, performance, error handling, observability and operational runbooks.
- Exact-head frontend/backend builds, unit/integration/E2E tests, Docker builds and any required smoke workflows.
- Controlled production release; verify each relevant Render service is LIVE on the exact merge SHA, then run authenticated smoke checks. Keep deployment and user/device acceptance as separate status fields.

**Phase 6 exit gate:** all critical acceptance suites pass, no unresolved release-blocking security/financial defects, required migrations and deployment verified on exact SHA, and user-facing acceptance completed for the agreed device journeys.

## Phase control and reporting rules

1. **One active implementation phase at a time.** Phase 2 is deployed and technically validated; the user explicitly deferred their device walkthrough until laptop internet is available and authorized Phase 3 to proceed meanwhile. Keep Phase 2 acceptance pending, not accepted. Phase 3 is now the active implementation phase.
2. Keep a phase checklist with separate statuses: planned, in progress, coded, unit-tested, PostgreSQL-tested, exact-head CI passed, merged, Render LIVE on exact SHA, authenticated browser verified and user/device accepted.
3. At the end of every phase update this file, `FEATURE_AUDIT.md`, `ENGINEERING_SOURCE_OF_TRUTH.md` and the dated continuation handover.
4. Do not label planned work as built, tested or deployed. Never claim a deployment based only on a merge.
5. Protect production data: no silent writes, destructive Git operations, invented analytics, cross-currency totals or unreviewed financial corrections.
6. Continue phase-specific security, correctness and responsive tests throughout development; Phase 6 is the final integrated quality/release gate, not permission to postpone basic tests until the end.
7. The user may request a scope change. Record it in this roadmap before implementation and explain whether it changes the current phase or a later phase.


## 2026-12-24 — Phase 3 start authorized

The user explicitly instructed Royal FinTech to proceed to Phase 3 now because their laptop is temporarily offline and they will perform the Phase 2 hands-on testing later. Phase 2 remains deployed and technically validated; user/device acceptance is deferred, not passed. Phase 3 implementation is active on `feat/phase-3-advanced-statistical-analysis`. Initial work adds a business-scoped statistical-analysis API foundation with descriptive summaries, sample variance/standard deviation, linear trend projections, amount/count correlation, optional CRM demographic distributions with minimum-cell suppression, and field completeness indicators. This is an initial implementation slice, not completion of all Phase 3 scope. Continue regression diagnostics, forecast backtesting/uncertainty, sampling metadata and quality-control methodology, synthetic/reference tests, tenant/privacy checks, frontend visualization, docs and CI. Do not start Phase 4 until Phase 3 is complete and deployed.

## 2026-12-24 — PR #289 authentication prerequisite merged

PR #289 is merged as `c92cad7e122cba3c6d802b27d1a3529f01c761f5`. Exact-head Work Management Build Checks and Backend CI passed, including fresh PostgreSQL migrations/acceptance tests and Docker build. Temporary OTP-free new-user registration and international phone selection are delivered with existing-account protection, unverified-phone status, PIN-first setup, preserved legacy SMS recovery and unchanged admin auth. Gambia is default; remaining countries are alphabetical and selected country controls calling code and national-number validation. New registrations remain phone-unverified until SMS verification is restored.

This auth release does not change phase completion: Phase 2 hands-on acceptance and Phase 3 user/device acceptance remain pending. Verify both Render services LIVE on the exact merge SHA and complete safe authenticated/device acceptance. Phase 4 Audit and Reconciliation remains planned and must not start until the user confirms readiness after reviewing Statistical Analysis and the signup changes.
