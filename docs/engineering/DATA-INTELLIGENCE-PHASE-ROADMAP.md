# Kaira Africa — Data Intelligence Phase Roadmap

**Owner:** Royal FinTech Company  
**Last reviewed:** 24 December 2026  
**Rule:** Work sequentially. A phase is not complete until implementation, exact-head CI, required security/data tests, documentation and the applicable Render deployment verification are complete. Do not start the next phase while the current phase has unresolved release blockers.

## Phase 1 — Read-only Data Intelligence foundation and responsive access policy

**Status: IMPLEMENTED / DEPLOYED; mobile notice visual correction awaiting release.**

- Protected Data Intelligence route and navigation.
- Reuse authenticated, business-scoped revenue, customer and transaction analytics.
- Keep currency totals separate; do not aggregate unlike currencies.
- Read-only dashboard; no production writes.
- Desktop-only gate for data analysis routes below 1024 CSS px.
- Current correction: improve the mobile guidance card itself with official Kaira Africa branding and a larger illustrative desktop monitor/chart preview. This must not change the actual desktop dashboard or underlying business data.
- Acceptance: exact-head frontend/workspace/Docker checks, Render live on exact SHA, then user confirms Android notice appearance and desktop dashboard remains intact.

## Phase 2 — Safe staged data import foundation (CURRENT NEXT PHASE)

**Status: DISCOVERY COMPLETE; IMPLEMENTATION NOT STARTED.**

- CSV first; consider XLSX only after a supported parser and security review are selected.
- Upload with file size/type/encoding safeguards and clear failure messages.
- Preview a bounded sample before processing the full file.
- Map source columns to supported Kaira fields with explicit required/optional mapping.
- Validate row-by-row: required fields, types, date/currency/amount formats, safe numeric precision, field lengths and business rules.
- Detect duplicates within the file and against existing business-scoped records; present conflicts instead of silently choosing.
- Store imports in isolated tenant-scoped staging, not production finance/CRM tables.
- Show accepted, rejected and warning rows with downloadable error report and correction/retry path.
- Require explicit review and confirmation before any approved import is committed.
- Preserve source file/hash, mapping, actor, timestamps, validation results and import audit history.
- Use server-derived business scope and existing authorization/RLS. Never trust a client-supplied business ID.
- Acceptance: PostgreSQL-backed tests for tenant isolation, duplicate/conflict handling, malformed files, partial failures, retries, safe amount precision, idempotency and no-write-before-confirmation. Verify migration/RLS and private storage if introduced.
- **Exit gate:** approved staged-import workflow is deployed and verified; only then begin Phase 3.

## Phase 3 — Statistical data collection, demographics, sampling and quality control

**Status: USER-REQUESTED; ROADMAP ONLY; NOT IMPLEMENTED.**

- Purpose-limited demographic variables with privacy notice, access/retention rules, optional/unknown responses and minimum necessary granularity. Avoid unnecessary sensitive attributes and re-identification risk.
- Define target population, sampling frame, unit of analysis, inclusion/exclusion criteria, method, sample-size rationale, strata/clusters, weights and non-response.
- Configurable data-collection instruments/forms with versioning, source/enumerator metadata and collection status.
- Validation rules for missingness, type/range/domain, duplicates, outliers, cross-field consistency, skip logic, timestamps, source verification and sample coverage.
- Quality scoring for completeness, validity, uniqueness, consistency, timeliness, accuracy/verification and representativeness. Make weights/thresholds configurable and explainable.
- Quality-control workspace: flagged-record queue, severity, assignment, resolution notes, reviewer history and exportable audit trail.
- Statistical analysis: distributions, cross-tabs, appropriate confidence intervals, trend/control charts and subgroup comparisons.
- Predictive quality control: anomaly detection and validated forecasts, with assumptions, confidence/uncertainty, model/version and limitations visible. Predictions are not observed facts or formal quality certification.
- Preserve raw source observations; corrections are versioned and auditable.
- Acceptance: statistical-method tests, reproducibility, tenant/role isolation, privacy and aggregation checks, representative synthetic datasets, missingness/outlier/duplicate edge cases and calibrated model evaluation before any predictive claim.

## Phase 4 — Reconciliation, audit exceptions and approved reporting

**Status: PLANNED; NOT IMPLEMENTED.**

- Reconcile staged/approved datasets against source totals and existing business records without silently rewriting source data.
- Exception categories, materiality/severity, ownership, comments, evidence references, resolution status and review/approval workflow.
- Immutable audit trail for imports, mappings, corrections, approvals, reconciliation runs and exports.
- Controlled publication of approved datasets and reports; clearly distinguish raw, staged, corrected, reconciled and published versions.
- Export/print with currency/date/units/filters, provenance and methodology notes.
- Acceptance: reproducible reconciliation, conflict and rollback tests, authorization, immutable history, export integrity and no cross-tenant access.

## Phase gates and working rules

1. Finish one phase before beginning the next; record blockers explicitly.
2. Keep the existing business dashboard and financial records safe. Never use invented figures as live data.
3. No silent production writes. Imports, corrections and publication require explicit user authorization and audit history.
4. Enforce server-derived business scope, least privilege and database RLS.
5. Keep status categories separate: coded, unit-tested, PostgreSQL-tested, exact-head CI passed, merged, Render LIVE on exact SHA, authenticated browser verified, and physical-device/user accepted.
6. After each phase, update this roadmap, `FEATURE_AUDIT.md`, `ENGINEERING_SOURCE_OF_TRUTH.md` and the dated continuation handover.
7. Do not advance to the next phase until the current phase's exit gate is met.
