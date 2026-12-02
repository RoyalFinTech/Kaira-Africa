# Hosted authentication and PWA readiness — 2 December 2026

## Baseline
- Current main: `6d71efae4ef82694c7e619f9fd4f2ab924516167`.
- Render API startup logs through 2 December still report `env: development`; no OTP/password-reset endpoint was invoked during this review and no exploitation is confirmed.

## Changes proposed
- Detect Render-hosted runtime independently of `NODE_ENV` and activate production authentication and delivery safeguards.
- Require `OTP_SECRET` for hosted OTP hashing.
- Fail mock SMS closed in hosted/production runtime while retaining OTP-content redaction.
- Keep the API online if SMTP is missing, but fail email sends explicitly.
- Invalidate undelivered OTP and password-reset records so failed delivery cannot leave usable tokens.
- Correct the PWA smoke test to validate the existing optimized 512×512 installed-app icon.

## Release blockers
- Verify Twilio provider configuration and credentials in Render without exposing secret values.
- Verify SMTP host, port, user, password, and sender configuration; perform delivery tests only with approved test recipients.
- Do not merge/deploy while SMS remains in mock mode: OTP login will intentionally fail closed.
- Run exact-head Backend CI, Work Management checks, frontend PWA asset verification, and controlled post-deploy browser acceptance after approval.

## Safety
- No production database/schema changes, migrations, user records, Render environment changes, or real SMS/email.
- No automatic merge or deployment.
- WhatsApp/social crawler previews and physical Android/iOS installation remain unverified.
