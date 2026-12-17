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
- Merged through PR #269 on 17 December 2026. Release commit: `235738793085741f56b0c78470b158757084505c`.
- Render frontend deploy `dep-dci2tcrncjis738qr4l0`, admin deploy `dep-dci2tcrncjis738qr4q0`, and API deploy `dep-dci2tcrncjis738qr4cg` all reached `live` on that exact commit.
- Exact-head Backend CI and Work Management Build Checks passed. Live Playwright branding smoke run `50130611660` passed and confirmed the Royal FinTech link on splash, onboarding, phone login, admin login, PIN login and the authenticated app footer.
- User can test the deployed frontend at `https://kaira-africa-frontend.onrender.com/`.

## Safety
- No database migrations, schema changes, production data changes, secrets, or customer records were touched.
- The branding destination is the public Royal FinTech website; this attribution is separate from Kaira Africa customer support contact details.
