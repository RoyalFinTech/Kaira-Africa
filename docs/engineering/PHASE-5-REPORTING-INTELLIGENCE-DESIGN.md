# Kaira Africa — Phase 5 Reporting and Intelligence Design

**Status:** Design and acceptance criteria; implementation not yet started.  
**Activated:** 24 December 2026 after Phase 4 technical closeout.  
**Baseline:** main `552d4e888bcc798132927160596015176af2bace`.  
**Owner:** Royal FinTech Company.

## 1. Product outcome

Give an authorized business user a dependable reporting workspace that can generate, inspect, export and revisit reports built from the business's own Kaira Africa records. Reports must be traceable to their source scope and reproducible enough that the displayed figures, exported file and any AI explanation agree.

This phase builds on the existing Reports page and report-summary endpoints. The current implementation stores report descriptions and metadata; it is **not** a PDF/Excel export system. `downloadUrl` remains null and the UI correctly disables export. Do not present a generated summary row as a downloadable report.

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

## 6. Initial implementation recommendation

Begin with Slice 5A as a narrowly scoped API/schema and test PR:
1. Introduce a versioned report-definition/filter contract with strict Zod validation.
2. Extend report persistence to retain normalized date range, timezone, currency scope, source coverage and method version (migration required only after schema review).
3. Add business-scoped report metadata/list/detail endpoints and PostgreSQL tenant/role/date/currency tests.
4. Keep file export disabled until Slice 5B produces and verifies real artifacts.
5. Update Reports UI to expose only filters supported by the selected report type and to state clearly when a report is a summary-only record.

Do not start background processing, scheduled delivery or public sharing in the first slice. Do not claim PDF/XLSX or AI explanation features until real implementations pass their acceptance suites and are deployed.
