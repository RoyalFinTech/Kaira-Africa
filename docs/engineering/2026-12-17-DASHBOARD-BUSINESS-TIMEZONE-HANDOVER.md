# Kaira Africa — Dashboard Business Time-Zone Handover

Date: 17 December 2026  
Repository: RoyalFinTech/Kaira-Africa  
Branch: fix/dashboard-business-timezone-current-main-20261217  
Base commit: 235738793085741f56b0c78470b158757084505c

## Finding
The dashboard previously used the UTC date from `new Date().toISOString().slice(0, 10)` to query Daily Ledger day and month totals. Businesses with a configured non-UTC time zone could see the wrong business day around midnight.

## Implementation on current main
- Fetch the authenticated business preference from `/api/businesses/me/preferences`.
- Use the saved IANA time zone for the dashboard's visible calendar date and date-only ledger filters.
- Use `Africa/Banjul` as a safe fallback when preferences are unavailable.
- Wait for the preference request to finish before issuing daily/monthly ledger queries so fallback-zone totals do not flash.
- Extend PostgreSQL-backed acceptance tests for owner/staff permissions, anonymous rejection, tenant isolation, valid and invalid time-zone values.

## Release status
- Reapplied from the prior draft PR #267 onto current main in this branch.
- Pending exact-head Backend CI and Work Management checks.
- Production desktop/mobile dashboard verification remains required before merge/deploy.
- No production business settings, customer/financial records, schema, secrets, or Render environment values were changed.
