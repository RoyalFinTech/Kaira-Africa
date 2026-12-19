# Kaira Africa — Dashboard Business Time-Zone Handover

Date: 19 December 2026  
Repository: RoyalFinTech/Kaira-Africa  
Branch: fix/dashboard-business-timezone-current-main-20261219  
Base commit: af947bf0e8be6a807efd5fcc2a76dae91b43591b

## Finding
The dashboard previously used the UTC date from `new Date().toISOString().slice(0, 10)` to query Daily Ledger day and month totals. Businesses with a configured non-UTC time zone could see the wrong business day around midnight.

## Implementation
- Fetch the authenticated business preference from `/api/businesses/me/preferences`.
- Use the saved IANA time zone for the dashboard's visible calendar date and date-only ledger filters.
- Use `Africa/Banjul` as a safe fallback when preferences are unavailable.
- Wait for the preference request to finish before issuing daily/monthly ledger queries so fallback-zone totals do not flash.
- Extend PostgreSQL-backed acceptance tests for owner/staff permissions, anonymous rejection, tenant isolation, valid and invalid time-zone values.
- Extend live Playwright assertions for business-local date and day/month ledger boundaries on desktop and mobile.

## Release status
- Reapplied directly on current main `af947bf0e8be6a807efd5fcc2a76dae91b43591b` after PR #270 became stale.
- Exact-head Backend CI and Work Management checks pending.
- Production desktop/mobile dashboard verification remains required before merge/deploy.
- No production business settings, customer/financial records, schema, secrets, or Render environment values changed.
