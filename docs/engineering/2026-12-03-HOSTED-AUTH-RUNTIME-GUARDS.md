# Hosted authentication safeguards — 3 December 2026

## Finding
The hosted API has previously reported `NODE_ENV=development`. In current main, `isProd` depends only on `NODE_ENV`, while the OTP route returns `devOtp` whenever `isProd` is false. The hosted-runtime guard is therefore necessary to prevent development-only authentication tokens from being exposed by a hosted service.

## Changes in this branch
- Treat Render-hosted services as production-like even if `NODE_ENV` is accidentally left at `development`.
- Require `OTP_SECRET` for hosted OTP hashing.
- Suppress development OTP and password-reset tokens in hosted responses.
- Make mock SMS fail closed in hosted environments and consume OTP records after failed delivery.
- Keep API startup available without SMTP, but fail hosted email sends explicitly; consume unsent password-reset tokens and preserve anti-enumerating responses.
- Log only configuration-presence booleans, never secret values.
- Preserve task and meeting reminder scheduler startup.
- Add tests for hosted-runtime detection.

## Release gate
Keep this PR in draft. Do not merge or deploy until Twilio credentials, `OTP_SECRET`, and SMTP configuration have been verified in Render without revealing their values. OTP requests intentionally fail closed while mock SMS is selected. No production database, user records, secrets, Render settings, or deployments were changed by this branch.


### Additional fail-closed token-pepper correction (2026-12-03)

- Review found that session and password-reset token hashing still had predictable development fallback peppers. The earlier `NODE_ENV`-only production schema check did not guarantee those fallbacks were disabled on Render when `NODE_ENV=development`.
- The current PR now resolves session and password-reset peppers through a shared runtime-secret guard. A configured secret is used as normal; missing secrets throw before token hashing in hosted/production-like runtimes. Local development/test may still use the explicitly named local fallback.
- Regression coverage verifies configured-secret use, hosted missing-secret rejection, and local fallback behavior. This is separate from the OTP secret guard.
- This correction is still draft and requires exact-head CI. Do not merge/deploy until required hosted auth/SMS/email configuration is verified; do not expose secret values.
