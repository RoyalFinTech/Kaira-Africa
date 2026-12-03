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
