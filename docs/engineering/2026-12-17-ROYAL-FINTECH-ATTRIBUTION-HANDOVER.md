# Kaira Africa — Royal FinTech Attribution Handover

Date: 17 December 2026  
Repository: RoyalFinTech/Kaira-Africa  
Branch: feat/royal-fintech-global-footer-credit  
Maintainer: Royal FinTech Company

## Objective
Make the company responsible for building Kaira Africa visible and clickable throughout the product, with particular attention to the footer and all login/authentication surfaces.

## Implementation
- Added reusable `RoyalFinTechCredit` component at `artifacts/kaira-africa/src/components/common/RoyalFinTechCredit.tsx`.
- The visible company name is **Royal FinTech Company**, linking to `https://royalfintechwebsite.onrender.com/` in a new tab with `noopener noreferrer`.
- Added it to the authenticated app shell, admin portal layout, customer phone login, returning-user PIN login, OTP verification, profile-name/PIN setup, admin login, forgot/reset password pages, splash, onboarding, business onboarding, team invitation and legal pages.
- Added live Playwright smoke assertions for splash, onboarding, phone login, admin login, PIN login and authenticated app shell.
- Updated the Feature Audit and Engineering Source of Truth in this same branch.

## Release status
- Feature branch only; not merged or deployed at time of this handover.
- Required before production verification: exact-head CI typecheck/build/tests, review the PR diff, merge only after successful checks, confirm frontend/API/admin Render deploys on the merge commit, and run the live branding browser smoke.
- User asked to deploy after verified testing. Do not claim a production update until the deploy commit and live smoke are confirmed.

## Safety
- No database migrations, schema changes, production data changes, secrets, or customer records were touched.
- The branding destination is the public Royal FinTech website; this attribution is separate from Kaira Africa customer support contact details.
