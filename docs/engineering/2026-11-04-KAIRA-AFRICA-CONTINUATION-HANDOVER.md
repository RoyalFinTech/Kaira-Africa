# KAIRA AFRICA — FULL ENGINEERING CONTINUATION HANDOVER

Date: 4 November 2026
Project: Kaira Africa
Maintainer: Royal FinTech Company
Repository: RoyalFinTech/Kaira-Africa

This is the current continuation record for the next engineering chat. Read this together with ENGINEERING_SOURCE_OF_TRUTH.md and FEATURE_AUDIT.md. Those documents preserve the phased roadmap and feature-by-feature QA detail. Historical notes are dated snapshots; use the newer baseline below.

## A. Current baseline and connected resources

- Latest GitHub main at this handover: 61eb8e53a02035a809cd9b2e4e1b16f6ac2e627b (docs-only reconciliation commit). Last application-code release: 3c0a73fea6ce4372773b45e73f8746e31859e478.
- PR #172 merged as c71a2fdbe6129ee895212bf98539098b7c7dfc1f: Kaira logo on public team invitation page, invitee phone/PIN continuation correction, expiry/resend roster consistency and migration 0024 removing the joined_at default.
- PR #173 merged as 07c7f63a3b9e1df1c01d38da2487d6a07b784aaa: responsive mobile header, dashboard welcome/quick actions and calculator metric/discount/tax layouts.
- Both PRs passed workspace and Backend CI, including frontend build, API tests, fresh migration checks, health smoke and production Docker build.
- Render frontend service srv-db257gjbc2fs73f9nsj0: https://kaira-africa-frontend.onrender.com/
- Render API service srv-da6fnem7bikc738ekde0: https://kaira-africa-api.onrender.com/
- Render admin static service srv-dbg86rmk1f9s73bkkev0.
- Render workspace tea-d9usq87lk1mc73eia2f0.
- Supabase project ref gofoibbvxnhqzqwrpcbx, region eu-west-1.
- Referral release services were live on 73f5ba1: API dep-dbl4el942hec73c7hqdg, frontend dep-dbl4elh42hec73c7hqqg, admin dep-dbl4elh42hec73c7hqmg. Following PR #176, all three services are now verified Live on main 3c0a73f: API dep-dbl4iqivcj2c7383dhu0, frontend dep-dbl4iqivcj2c7383dib0, admin dep-dbl4iqivcj2c7383di70.
- Production Supabase checkpoint after migration 0025: Drizzle ledger count 26/max ID 26; public.businesses count 2; referral codes present 2, distinct 2, missing 0; RLS enabled; anon/authenticated direct SELECT/INSERT grants false; unique code index, referred-by index and self-FK verified; attributed-business count 0. No production business records were manually changed.

## B. Delivered — PR #174 business-to-business referral links

PR: https://github.com/RoyalFinTech/Kaira-Africa/pull/174
Branch: feat/business-referral-links
Merged as 73f5ba1d3af5e4fcb31b53574465dc2bec9a4586; PR head before squash was 1ef0cdab662517d39fd6e8a3a8806a7a45c4cfe2.
State: MERGED and DEPLOYED.
Final PR checks passed: Work Management Build Checks 41714635692 and Backend CI 41714635727 (including Docker build). All three Render services are live on the squash merge. Migration 0025 and static /referrals entry verified.

### Required referral behavior

This is a separate business-to-business referral system, not team invitation:
- A business owner shares the unique referral link belonging to that business.
- A recipient creates their own independent Kaira Africa business workspace.
- The recipient does not become a team member, gain access to the referring business, or share customer, team, sales, ledger, inventory, savings or investment records.
- The link is permanent and unique per business.
- Add the referral count to the page.
- Future referral bonuses or paid feature unlocks are a future roadmap policy. Do not invent percentages, points, reward thresholds, payout terms or active entitlements. Page must be honest that rewards are not active yet.

### Delivered implementation in PR #174

- Drizzle businesses schema adds referralCode and nullable referredByBusinessId self-reference.
- Migration 0025_business_referrals.sql adds/backfills KAI- plus 16 uppercase hexadecimal characters, enforces NOT NULL, adds unique referral-code index and referred-by index/FK.
- No new public referral table. No anon/authenticated grants or weaker RLS.
- API generates code server-side with crypto random bytes; normal business profile schema omits code/referral attribution so users cannot edit them through business profile update.
- Owner-only GET /api/businesses/me/referral returns business name, stable code and count of attributed businesses.
- New-business creation accepts an optional x-kaira-referral-code header, validates the code and resolves the referring business inside the same transaction as business creation. Self-referral is blocked.
- App captures first valid ?ref=... code in sessionStorage and passes it only when an authenticated user creates a new business workspace.
- Onboarding has an explicit “Continue without the referral link” path if an incoming code is invalid/unrecognized.
- Sidebar/hamburger adds an owner-only “Refer a Business” item under GROWTH. Route is /referrals. The explicit Render static SPA entry generator also includes /referrals for direct loads and browser refresh.
- Page uses actual KairaLogo, green/gold brand system, permanent link, copy action, prefilled WhatsApp share, business count and a clear statement that it is for independent businesses and not team access.
- No reward engine, payouts, commissions, paid feature entitlements or automatic bonuses.

### Post-release referral acceptance still required

1. Open /referrals as a controlled authenticated business owner; verify the owner page loads, copy works, WhatsApp share pre-fills, unique link is stable and direct URL refresh works.
2. Verify manager/staff receive 403 from GET /businesses/me/referral and anonymous gets 401; the navigation item remains owner-only.
3. In isolated staging with two controlled business owners, follow a referral link, continue through phone login and business onboarding, create a new workspace, confirm referred_by_business_id, the new business's own distinct referral code, and count increment for the referrer.
4. Test malformed/unknown code, self-referral, an already-associated user, sessionStorage cleanup and “Continue without the referral link”.
5. Confirm the new business remains independent; no team membership, role grants or shared customer/financial data.
6. Never use production business records for test attribution and never output actual production codes. Referral rewards, payouts and paid-feature access remain future-only.

## C. Completed recent work already in main

### Team invitations
- PR #171 implemented secure invitations and was merged before #172.
- Team invitations use a separate invitation record and opaque high-entropy token hash; the link alone is not sufficient—invitee must authenticate with the target Gambian phone.
- Invite permission is manager or staff; owner/admin cannot be granted from an invite. Job title remains separate from Kaira access role.
- Create/resend/revoke/expire and one-time acceptance exist in code. Resend rotates the token; email uses configured Nodemailer when available; WhatsApp is manual share because no authorized WhatsApp Business sender is configured.
- PR #172 added KairaLogo, fixed PIN continuation so invitee’s invited phone takes priority over older remembered phone, synchronizes expired invite/roster state, restores on resend, and adds migration 0024 to permanently remove joined_at default.
- Migrations 0023/0024 are verified in production; team_invitation RLS and lack of direct generic privileges checked.
- Remaining: controlled acceptance tests (new OTP, existing PIN, correct/wrong phone, expiry, revoke, resend rotation, one-time acceptance, conflicting/existing business, cross-business denial), SMS/SMTP delivery test with controlled recipients and physical device visual testing.

### Mobile layout
- PR #173 removed duplicate header menu, made header compact, welcome section and dashboard quick actions wrap, calculator metrics stack on narrow view, large values and discount/tax controls wrap.
- PR #173 is live across API, frontend and admin Render services.
- Actual physical viewport screenshots / interactions at 320, 360, 390, 430, tablet and desktop remain NOT VERIFIED.
- Old mobile PR #169 and #170 were closed as superseded.

### Currency, inventory and PWA
- CurrencyPicker uses built-in SVG flags for GMD, NGN, USD, EUR and GBP.
- Inventory private bucket inventory-images is JPEG-only, max 204800 bytes. Current production inventory product count and image object count were both zero at last check; don't claim real authenticated photo flow tested.
- PWA has service worker, manifest and install prompt. Mobile prompt appears near bottom above nav; desktop prompt is at right edge only when browser supports beforeinstallprompt. Test Android Chrome, iOS Safari Add to Home Screen, desktop supported browsers, dismissal/standalone detection and service worker on real devices.
- Returning-user PIN is memory-only, not stored. Carrier consistency was rechecked in current main: both PinLoginPage and PhoneAuthPage list Africell, QCell, Comium and Gamtel; Gamtel uses its seven-digit format without a network prefix. The earlier Gamcel label mismatch is already resolved. Preserve this list and do not change live PIN data.

## D. Full outstanding product scope — preserve and work through it

### Core business features
- Dashboard: verify KPIs, currencies, periods, empty/error states and all links.
- Team/permissions: verify owner/admin/manager/staff roles, team CRUD, business isolation and secure invitation acceptance.
- Customers/CRM: complete real authenticated CRUD/search, optional DOB/marital status where appropriate, notes/followups/responses, camera/upload/remove customer photo, editing, export/print and tenant isolation.
- Transactions: test real creation/status/payment/currency/reference and report correctness.
- Daily Ledger/Sales/Expenses/Debts: GMD/NGN/USD separated per currency; linked sale atomically records ledger entry, decreases inventory and writes movement; same-currency debt payment only; test overpayment/exact payoff/insufficient stock/currency mismatch/date boundaries/print/CSV.
- Inventory: product/photo upload/camera, compression max 200 KB JPEG, private signed URL, replace/reload/remove, currency flags, product photo printing.
- Investments: business type selection (online/offline/Other custom), amounts/expected amount, costs/profit plan, daily sales/analysis, CRUD/date/currency, print/CSV.
- Savings: goal vs unassigned pools, per currency separation, source/location, withdrawal rules, progress, print/PDF, concurrency and persistence.
- Receipt branding: real private logo upload/reload/print; verify actual PDF/print with authenticated user.
- Billing: currently not a verified subscription/payment system; no fake paywall/countdowns. Need real plan catalogue/payment state before entitlements.

### Work Management / remote work
- Tasks: personal and team-assigned, status, priority, deadlines, history, in-app notification and push.
- Projects: real task linking, goals/dates/status.
- Meetings/Minutes: agenda, attendees, minutes, decisions/action items and export/print; manual transcription first; AI transcription remains unimplemented until actual consent/privacy/audio/provider/retention pipeline exists.
- Calendar: tasks and meetings, IANA business timezone selection, Banjul/Lagos/London/New York/DST tests; standalone and recurring events/external calendar sync remain planned.
- Notes & Documents: written note search/category/pin/edit/delete/print exists in code; file attachments are not implemented.
- Reminders: in-app reminders and email outbox exist in code; real SMTP not verified and PWA web push/VAPID subscriptions remain not implemented.
- Time tracking: start/stop task-linked sessions exists in code; authenticated tests pending; online/away/offline presence, heartbeat/idle, manager reports, timesheet approvals/edit/export remain planned. No covert keystroke/screen monitoring.
- Team Chat & Announcements: business-scoped chat/pagination exists in code; replies/moderation/tenant isolation tests remain.
- Proposals & Quotations: not implemented; line items, tax/currency/discount, statuses, PDF/print, safe conversion.
- Freelancer & Remote Work Copilot (formerly Visual Assistant): text-only draft helper, no database persistence/no automatic write; desired client briefs → proposal/milestones/tasks/estimates/progress updates and safe confirm-before-write flow.
- Automation: no real trigger/action model; plan auditable triggers, permissions, retries and user approval, no fake switches.

### AI / account / branding / support
- AI Reports/Insights: audit rule-based/model-generated, OPENAI configuration and privacy, source provenance.
- AI meeting transcription: unimplemented.
- Tutorials: verify searchable written lessons against actual UI and route links; never fabricate video links.
- Appearance: verify light/dark/system persistence, OS mode, contrast.
- Profile: avatar/photo/remove/default, privacy and print.
- Paid plan/white-label: define Starter/Pro/Max subscription state, verified payment, grace/expiry/usage limits, custom-brand entitlements and automatic fallback to Kaira Africa branding after entitlement expiry. Keep branding consistent in print/email/push/in-app.
- PWA install and responsive nav/device testing.
- Legal/privacy pages and clear capability disclosures.

## E. Engineering rules

- Senior software/database/security/QA/release discipline; repository is source of truth.
- Branch-first; PR and both required CI workflows green before merge; confirm PR expected head SHA and deployment SHA.
- No reset --hard, clean -fd, force-push, branch/repository delete or destructive blind operations.
- Never claim deploy success from merge alone; verify Render service deploy status and exact SHA plus migration logs/DB checks.
- No fake production business/user/team/customer/financial/inventory/invitation test records. Use isolated staging and consenting test identities.
- No production PIN mutation; no secrets, tokens, PII or real referral codes in logs or handovers.
- Keep Supabase RLS/least privilege; never grant anon/authenticated business table privileges to make feature work.
- CI, deployment, authenticated E2E and physical device visual QA are separate statuses.
- Update ENGINEERING_SOURCE_OF_TRUTH.md, FEATURE_AUDIT.md and this continuation file on major changes.

## F. Next chat prompt

You are continuing the development, production verification, security and QA of Kaira Africa, maintained by Royal FinTech Company. Act as senior full-stack engineer, database engineer, security engineer, QA engineer and release engineer. Do not start over and do not ask the user to repeat known project details.

First read:
1. docs/engineering/2026-11-03-KAIRA-AFRICA-CONTINUATION-HANDOVER.md
2. docs/engineering/ENGINEERING_SOURCE_OF_TRUTH.md
3. docs/engineering/FEATURE_AUDIT.md

Then verify current GitHub main, open PRs, exact Render deployments and Supabase migration/security state through the connected tools.

Repo: RoyalFinTech/Kaira-Africa.
Production frontend: https://kaira-africa-frontend.onrender.com/
Production API: https://kaira-africa-api.onrender.com/
Render workspace: tea-d9usq87lk1mc73eia2f0.
Supabase project ref: gofoibbvxnhqzqwrpcbx.
Main baseline at the time of handover: 73f5ba1d3af5e4fcb31b53574465dc2bec9a4586. PR #174 business-to-business referrals is merged and deployed; migration 0025 is applied and the owner-only referral page is live. Authenticated staging E2E is still required.

All three Render services are already verified Live on latest main 61eb8e53a02035a809cd9b2e4e1b16f6ac2e627b (docs-only commit); last application-code release is 3c0a73fea6ce4372773b45e73f8746e31859e478. Recheck exact Render SHAs before new deploy work.

Then complete physical PWA browser/device acceptance:
- Chromium/Edge with beforeinstallprompt: verify actual native install action.
- Desktop browser without beforeinstallprompt: verify right-edge install card and manual browser-menu Help instructions.
- Verify standalone/dismissed behavior, iOS Safari Add to Home Screen, Android Chrome install, service worker registration and mobile bottom prompt above navigation.
- Check responsive widths 320/360/390/430px, tablet and desktop.

Then complete referral acceptance in isolated staging:
- owner-only /referrals page, manager/staff 403, anonymous 401;
- copy/WhatsApp share and direct URL refresh;
- new-business attribution through splash/login/onboarding, attributed count increment, self-referral rejection, invalid/unknown-code removal;
- no team membership and no cross-business data access.
- Use staging identities only. Do not create production businesses/referrals or expose real codes. Referral rewards, payouts and paid-feature unlocks remain future-only.

Then proceed through the entire roadmap in this handover and FEATURE_AUDIT.md, focusing on authenticated tenant isolation, financial correctness, CRM/Inventory/Savings/Investment E2E, Work Management, notifications/push, billing entitlements and remaining PWA/mobile QA. Update the engineering handover after each material release.

### Direct static route correction (2026-11-03)

The static-site build uses an explicit SPA entry list; adding a Wouter route alone is not sufficient. PR #174 adds /referrals to artifacts/kaira-africa/scripts/generate-spa-routes.mjs. Both frontend and admin production build logs verified 35 SPA route entry files. Direct URL/browser refresh remains part of authenticated visual QA.


## Release reconciliation — business referrals deployed and current next action (2026-11-03)

PR #174 merged as 73f5ba1d3af5e4fcb31b53574465dc2bec9a4586. Final PR head 1ef0cdab662517d39fd6e8a3a8806a7a45c4cfe2; Work Management Build Checks 41714635692 and Backend CI 41714635727 passed, including Docker. All three Render services are live on 73f5ba1. API logged “Migrations applied successfully.” Supabase Drizzle ledger count 26/max 26; businesses count 2, referral codes present 2, distinct 2, missing 0; indexes/FK verified; RLS true and anon/authenticated direct SELECT/INSERT privileges false; referred-business count 0. No actual code values were selected or printed. Frontend and admin log 35 static SPA entries including /referrals.

Current active PR #176: https://github.com/RoyalFinTech/Kaira-Africa/pull/176 — desktop PWA install guidance when beforeinstallprompt is unavailable. Branch fix/desktop-pwa-install-guidance-current, head 794e3cf90ec1a2eeaecc7e44d205ec245b3dd036. Workspace run 41715633932 passed; Backend CI run 41715633934 was in progress at handover update. Recheck live exact-head status before merge and physical desktop/browser behavior after deploy.


## C2. PR #176 desktop PWA guidance — MERGED/DEPLOYED

- PR #176 merged as 3c0a73fea6ce4372773b45e73f8746e31859e478.
- The prior prompt was hidden on desktop when beforeinstallprompt was unavailable. The merged fix keeps the Kaira right-edge install card visible unless app is standalone or prompt is dismissed.
- When a native beforeinstallprompt event exists, the native action is used. Without that event, the Help action opens manual browser-menu guidance and does not claim to install.
- Exact-head CI passed: Workspace 41715633932; Backend CI 41715633934 including production Docker build.
- All three Render services are verified Live on 3c0a73f:
  - API dep-dbl4iqivcj2c7383dhu0
  - Frontend dep-dbl4iqivcj2c7383dib0
  - Admin dep-dbl4iqivcj2c7383di70
- Physical browser/phone testing is still required for native/no-native desktop, right-edge placement, help panel, dismissal/standalone, iOS Safari, Android Chrome, service worker and mobile viewport regression.


## Final release checkpoint — 2026-11-03

- Main: 3c0a73fea6ce4372773b45e73f8746e31859e478.
- Referral PR #174 deployed on 73f5ba1; migration 0025 applied; ledger count 26/max 26; two distinct non-null codes, zero missing, indexes/FK/RLS/privileges verified; no referral attributions exist; no synthetic production data.
- Desktop PWA PR #176 merged on 3c0a73f; Workspace 41715633932 and Backend CI 41715633934 passed including Docker. All three Render services verified Live on 3c0a73f with deploy IDs: API dep-dbl4iqivcj2c7383dhu0, frontend dep-dbl4iqivcj2c7383dib0, admin dep-dbl4iqivcj2c7383di70.
- PR #177 was an older docs-only PR based on 73f5ba1 and is now stale/unmergeable. This fresh docs branch and PR replaces it; do not merge PR #177.
- Next: merge the fresh docs PR after workspace CI passes; physically test desktop/native PWA behavior and controlled staging referral E2E. Authenticated module E2E across CRM, finances, savings/inventory, Work Management and full roadmap remain.


## Latest repository checkpoint — 2026-11-03 20:58 UTC

- Latest GitHub main: 61eb8e53a02035a809cd9b2e4e1b16f6ac2e627b (documentation-only reconciliation).
- Last application-code release: 3c0a73fea6ce4372773b45e73f8746e31859e478 (PR #176 desktop PWA guidance).
- All three Render services verified Live on 61eb8e5:
  - API dep-dbl4l0p42hec73c7qveg
  - Frontend dep-dbl4l1142hec73c7qvr0
  - Admin dep-dbl4l0p42hec73c7qvn0
- Supabase migration ledger remains count 26/max 26; migration 0025 stays applied; two existing business referral codes are distinct/non-null, attributed-business count remains zero, RLS/privilege checks passed. No production referral test data was created.
- No open application-code PRs from this round. Remaining priority is physical PWA tests, controlled staging B2B referral E2E, then the outstanding feature roadmap. PR #178 updated the full continuation prompt and audit; this final SHA note reconciles the latest docs-only commit.


## Latest verified continuation — 2026-11-04

This addendum supersedes earlier SHA/deployment snapshots in the sections below.

### Live baseline
- GitHub `main`: `dd29ae76bbd035938626979daaaf397be86b204d`.
- Render workspace: `tea-d9usq87lk1mc73eia2f0`.
- API: `srv-da6fnem7bikc738ekde0` / `https://kaira-africa-api.onrender.com/` / live deploy `dep-dbl4n2c9v7es73aud6vg`.
- Frontend: `srv-db257gjbc2fs73f9nsj0` / `https://kaira-africa-frontend.onrender.com/` / live deploy `dep-dbl4n2c9v7es73aud78g`.
- Admin static: `srv-dbg86rmk1f9s73bkkev0` / live deploy `dep-dbl4n2c9v7es73aud7e0`.
- Supabase: `gofoibbvxnhqzqwrpcbx`, `eu-west-1`; Drizzle migrations 23–26 recorded, including 0025 referrals and the subsequent migration 0026.

### What is already implemented (do not rebuild)
- PR #171 secure team-invitation acceptance lifecycle; PR #172 official Kaira logo on invite page, invitee phone/PIN routing, invitation expiry/resend roster consistency and migration 0024. Controlled end-to-end invite acceptance and real SMS/SMTP recipient tests remain pending.
- PR #173 mobile header/dashboard/calculator responsive fixes, deployed. Physical viewport screenshots remain pending.
- PR #174 independent business referral system, deployed. Owner Sidebar GROWTH > “Refer a Business” and `/referrals`; permanent unique link `/?ref=KAI-…`; official Kaira logo, green/gold hero, copy, WhatsApp share, referral count and independent-workspace warning. Referral rewards/commissions/payouts/paid plan unlocks remain future-only and must not be implied.
- PR #176 desktop PWA install guidance if native browser install event is unavailable; physical device acceptance remains pending.
- Migration 0025 adds stable referral code and referred-by self-reference to businesses. Current read-only production check: 2 businesses, 2 non-null distinct codes, 0 attributed businesses; RLS enabled; anon/authenticated direct SELECT/INSERT denied; unique referral-code index, referrer index and self-FK verified. Never reveal real referral codes.
- Referral capture uses `?ref=`, sessionStorage and an onboarding request header. Business creation validates the referrer and records attribution in its own transaction; self-referral and already-business-associated accounts are rejected. A referred business gets its own independent code and workspace; no team membership or cross-business access is granted.

### Active work started in this continuation
- Branch: `fix/business-onboarding-serialization`.
- Change: `createBusinessForUser` now locks the current user row (`SELECT ... FOR UPDATE`) while checking `users.business_id` and inserting the workspace. This closes the race where two concurrent onboarding requests could create multiple business rows for one user.
- PR #180 has already merged as `0835684f2158cb0624ccd43c8063dd9ec42646fe`; Work Management Build Checks `41817865954` and Backend CI `41817865764` passed including Docker. All three Render services are live on that SHA. No schema migration was required.

### First acceptance priority: referrals (safe, controlled testing)
1. Open `/referrals` with a controlled business-owner session; verify page loads, direct refresh works, copy works and WhatsApp opens a prefilled message.
2. Verify the Sidebar GROWTH item is owner-only; direct API GET `/businesses/me/referral` returns 401 to anonymous callers and 403 to manager/staff.
3. Use two controlled staging businesses/identities: Business A shares link; a new independent user signs up through it, completes login and workspace onboarding; Business B is created with `referred_by_business_id = A.id`, has its own distinct referral code, and A's attributed count increments once.
4. Verify the new user is not made a team member of A and cannot access A's records. Verify B's own referral link returns B's independent code.
5. Negative tests: malformed/unknown code, self-referral, user already belongs to a business, repeated/concurrent onboarding, first-valid-session behavior, clear stale referral when choosing “Continue without the referral link”, invalid referral fallback. Never add production test businesses or reveal production code values.
6. Current production has 0 attributed businesses; do not interpret this as referral failure. This is expected until a real referred business signs up.

### Remaining agreed roadmap (continue by phase; preserve every item)
**Core business and finance:** dashboard KPI/period/currency accuracy; owner/admin/manager/staff team permissions and secure invites; CRM full CRUD/search, DOB/marital fields where agreed, notes/follow-ups/customer photo camera/upload/edit/remove/export/print; transactions/payment/status/reference/currency validation; Daily Ledger sales/expenses/debts, same-currency allocation, atomic stock + ledger updates and insufficient-stock/overpayment/exact-payoff tests; inventory photo upload/compression/private signed URLs/replace/reload/print; investment plan business types (online/offline/Other), expected amount/cost/profit/daily sales analysis/print/export; savings goals and unassigned pools, source/location/withdrawal rules, concurrency and print/PDF; receipt branding private logo persistence and real print; billing must remain truthful until plan catalogue/payment/entitlement state is real.
**Work Management and remote work:** tasks (personal/team assign, priority/status/deadline/history/notifications); projects linked to tasks; meetings/manual minutes/decisions/action items/print; manual transcription first (AI transcription remains unimplemented); business timezone calendar and DST checks; notes/document search/pin/edit/delete/print (attachments remain unimplemented); in-app reminder/email outbox verification and PWA web-push/VAPID; task-linked time entries and future transparent online/away/offline/presence/timesheets (no covert monitoring); business-scoped chat/announcements, pagination/replies/moderation; proposals/quotations not implemented; Freelancer & Remote Work Copilot should convert briefs into draft proposals/milestones/tasks/estimates/progress reports with explicit user confirmation; automation needs real auditable triggers/actions, not fake toggles.
**AI, account, legal and monetization:** verify AI Insights model/rule-based/provider configuration and privacy; meeting transcription not implemented; tutorial content/link accuracy; appearance light/dark/system; profile/avatar/privacy; Starter/Pro/Max plan policy/payment verification/expiry/grace/usage/white-label entitlement and automatic fallback to Kaira branding; legal/privacy pages; PWA install on desktop/Android/iOS and service-worker behavior.
**QA/release:** real authenticated tenant-isolation tests; currency and financial correctness; private Storage upload failure/retry/negative tests; print/PDF/CSV validation; responsive interactive browser and device checks at 320/360/390/430px, tablet and desktop; exact GitHub SHA/CI/Render deploy/migration confirmation for every release. Keep “CI passed,” “deployed,” “authenticated E2E passed,” and “physical device tested” as distinct claims.

### Engineering rules
- Work branch-first; PR review and required workflows green before merge; inspect exact PR head SHA and current mergeability.
- Never use `reset --hard`, `clean -fd`, force push, branch/repository deletion or blind destructive operations.
- No production test users/businesses/customers/transactions/invitations/referrals/inventory images; no test PIN changes; use isolated staging or authorized controlled sessions.
- Keep Supabase RLS and least privilege. Do not expose API secrets, auth tokens, personal data or production referral codes in prompts/logs.
- Verify all three Render services and the exact commit after merge. Do not infer deploy success from GitHub merge alone.
- Update `ENGINEERING_SOURCE_OF_TRUTH.md`, `FEATURE_AUDIT.md` and this dated handover after material changes.

### Copy-ready next-chat prompt
You are continuing engineering, security, QA and production maintenance of Kaira Africa for Royal FinTech Company. Start by reading `docs/engineering/2026-11-04-KAIRA-AFRICA-CONTINUATION-HANDOVER.md`, `docs/engineering/ENGINEERING_SOURCE_OF_TRUTH.md` and `docs/engineering/FEATURE_AUDIT.md`. Then verify GitHub main, PRs, Render and Supabase current state; never trust the baseline without rechecking.

Repository `RoyalFinTech/Kaira-Africa`. Frontend `https://kaira-africa-frontend.onrender.com/`. API `https://kaira-africa-api.onrender.com/`. Render workspace `tea-d9usq87lk1mc73eia2f0`. Supabase project `gofoibbvxnhqzqwrpcbx` / `eu-west-1`.

Important: business-to-business referrals ALREADY exist in PR #174. Do not recreate the page. The owner sees Sidebar GROWTH > “Refer a Business” and route `/referrals`. It uses a unique permanent business code, branded Kaira UI, copy/WhatsApp share, referral count and signup/workspace attribution. It is not the team invite system and grants no membership/data access. Rewards/payouts/paid-feature unlocking are future-only. Production has two distinct codes and zero attributed businesses at the last read-only check; do not display codes or create production test businesses. Complete the controlled referral E2E only with two consenting staging identities and verify access boundaries.

PR #180 already merged the `FOR UPDATE` user-row lock in `createBusinessForUser` as `0835684f2158cb0624ccd43c8063dd9ec42646fe`. Both required workflows including Docker passed and all three Render services are live on that SHA. Do not recreate the change unless later evidence shows a defect.

Next, complete referral acceptance tests, then follow the complete remaining roadmap above and in FEATURE_AUDIT.md. Keep exact evidence/statuses separate: code present, CI passed, Render Live, migration verified, authenticated E2E passed, physical device tested. No fabricated data, no production test identities and no destructive Git operations.


## Final checkpoint after PR #180 — 2026-11-04 11:04 UTC

- Current main: `0835684f2158cb0624ccd43c8063dd9ec42646fe`.
- PR #180 merged; row-level locking now serializes concurrent business workspace creation per user.
- CI passed: Work Management Build Checks `41817865954`; Backend CI `41817865764` (including production Docker image).
- Render services are all Live on the same commit:
  - API `dep-dblh1iflk1mc73euq6hg`
  - Frontend `dep-dblh1iflk1mc73euq6u0`
  - Admin `dep-dblh1iflk1mc73euq6q0`
- API runtime logged migration application success and `/ready` HTTP 200. No schema migrations or business records changed in this release.
- Referral feature is already deployed from PR #174; controlled authenticated staging conversion/count/tenant-isolation tests are still open.
- For the next chat, use the copy-ready prompt in this document, but start by confirming current main and deploy SHA again.


## Current verified checkpoint — 2026-11-04 (this continuation)

This section supersedes the earlier SHA/deployment snapshots above. Recheck all live services before the next release.

### Exact source and deployment state
- GitHub `main`: `07cc2aa5a8b80c29677e1534d2923261b48270ef` (latest docs/source-of-truth reconciliation commit at the time of this check).
- Last application-code release: PR #180 merge `0835684f2158cb0624ccd43c8063dd9ec42646fe` (serializes business workspace creation with a user-row lock).
- PRs #171, #172, #173, #174, #176 and #180 are merged. The older test-only PR #163 was closed as superseded because its mobile CSV smoke navigation behavior is already present in current `main`.
- Render API service `srv-da6fnem7bikc738ekde0`, deployment `dep-dblh3hdckfvc73fhqnm0`: Live on `07cc2aa5a8b80c29677e1534d2923261b48270ef`.
- Render frontend service `srv-db257gjbc2fs73f9nsj0`, deployment `dep-dblh3hdckfvc73fhqnug`: Live on the same SHA.
- Render admin static service `srv-dbg86rmk1f9s73bkkev0`, deployment `dep-dblh3hdckfvc73fhqo3g`: Live on the same SHA.
- Render workspace remains `tea-d9usq87lk1mc73eia2f0`. Supabase Kaira Africa project remains `gofoibbvxnhqzqwrpcbx` (`eu-west-1`).
- There were no open PRs after closing #163 at this checkpoint. Re-list open PRs before the next branch/merge.

### Business referral feature — already implemented; do not rebuild
- PR #174 (`feat/business-referral-links`) introduced the independent business-to-business referral system. It is distinct from staff/team invitations.
- Sidebar: GROWTH → `Refer a Business`; route `/referrals`; the route is included in the explicit Render static SPA entry generator.
- Page: `artifacts/kaira-africa/src/pages/app/ReferralsPage.tsx`. It uses the official `KairaLogo`, Kaira green/gold design, the current business name, a permanent business-specific link, copy control, prefilled WhatsApp share, referral code, attributed-business count and an explicit explanation that referred businesses get independent workspaces.
- Link format is `/?ref=KAI-<16 uppercase hex characters>`. Do not copy real production codes into chat, tests, logs or handover documents.
- Database: migration `0025_business_referrals.sql` adds/backfills `businesses.referral_code`, adds the `referred_by_business_id` self-reference and creates the unique referral-code and referred-by indexes.
- API: owner-only `GET /businesses/me/referral` returns business name, code and count. New-business creation accepts `x-kaira-referral-code`, validates the format and referrer inside the same transaction as business creation, blocks self-referral and stores the referred-by business ID. Normal business profile writes cannot edit referral codes/attribution.
- Frontend captures the first valid `?ref=` code in sessionStorage and carries it through login/onboarding. Invalid code handling lets the new business continue without attribution. A referred business creates its own separate workspace and gets its own referral code; it does not become a team member of the referrer.
- Rewards/bonuses/commissions/payouts/paid-feature unlocks are future-only. The current page truthfully says rewards are not active. Do not add credits or entitlements until a separately approved reward policy/payment/entitlement system exists.

### Fresh production database verification
- Drizzle migration ledger: 26 records; maximum migration ID 26. Migration `0025_business_referrals.sql` is recorded.
- Production has 2 business rows, 2 non-null referral codes, 2 distinct codes and 0 referred-business rows. This is expected until a recipient creates a business from a referral link.
- `public.businesses` RLS is enabled. Direct SELECT/INSERT privileges for `anon` and `authenticated` are false. The referral-code unique index, referred-by index and self-FK are present.
- Actual referral code values were deliberately not selected or displayed. No production business or referral records were created/changed for this verification.
- Supabase project listing showed only the Kaira Africa project; `list_branches` returned no development branches. Do not run referral conversion tests against production. A new Supabase branch can incur usage charges and needs cost approval/confirmation before creation.

### Referral acceptance status — still NOT VERIFIED end to end
1. With a controlled owner session, open `/referrals`, refresh the direct route, copy the link and verify WhatsApp prefill.
2. Verify access with controlled tokens: owner succeeds; anonymous returns 401; manager/staff return 403. Route code currently enforces `requireUser` and `requireRole('owner')`, but live authenticated role probes were not performed here.
3. In isolated staging with two consenting business owners, Business A shares the link; a new user signs up and creates Business B. Confirm `B.referred_by_business_id = A.id`, B gets a distinct referral code and A's count increments exactly once.
4. Verify no team-member row, role grant or cross-business customer/finance access is created. Verify B receives its own independent `/referrals` link.
5. Test malformed/unknown code, self-referral, already-associated user, concurrent onboarding, invalid-code fallback and clearing the stored code when the user chooses to continue without attribution.
6. No isolated staging project or Supabase branch is currently available. Do not substitute production businesses for test identities. Ask for approval to provision a cost-bearing Supabase branch or use an existing external staging project before running these tests.

### Current Supabase advisor snapshot
- Security advisor reported 33 informational `rls_enabled_no_policy` findings. These tables have RLS enabled but no direct policies; the current app data model relies on the trusted API server and generic `anon`/`authenticated` table grants are denied. Do not add broad policies just to silence this informational lint; inspect the exact API/service-role model and use least privilege.
- Performance advisor reported 26 unindexed foreign-key findings and 30 unused-index findings (INFO). Do not create/drop indexes in bulk. Review high-traffic queries and FK delete/update paths, then add only justified indexes in a separate migration with fresh-DB/production validation.

### Only open PR found at this checkpoint
- PR #163 (`Keep mobile CSV smoke navigation within PIN session`) was a stale test-only branch 14 commits behind/diverged from `main`. The current main smoke script already navigates to Transactions using the bottom-nav SPA link while preserving the in-memory visual-test token. PR #163 was closed as superseded on 2026-11-04. It did not contain application code.

### Copy-ready full prompt for the next chat

```text
You are continuing Kaira Africa engineering for Royal FinTech Company. Act as senior full-stack engineer, database/security engineer, QA engineer and release engineer. Continue the existing project; do not restart, invent another architecture or ask for project details already below.

First read these repository source-of-truth files:
1. docs/engineering/2026-11-04-KAIRA-AFRICA-CONTINUATION-HANDOVER.md
2. docs/engineering/ENGINEERING_SOURCE_OF_TRUTH.md
3. docs/engineering/FEATURE_AUDIT.md

Then independently verify current GitHub main/open PRs, Render deployment SHAs/status/logs and Supabase migrations/security using connected tools. Never trust this prompt's SHA without rechecking.

Project: RoyalFinTech/Kaira-Africa.
Frontend: https://kaira-africa-frontend.onrender.com/
API: https://kaira-africa-api.onrender.com/ (readiness: /ready).
Render workspace: tea-d9usq87lk1mc73eia2f0.
Services: API srv-da6fnem7bikc738ekde0; frontend srv-db257gjbc2fs73f9nsj0; admin static srv-dbg86rmk1f9s73bkkev0.
Supabase project: gofoibbvxnhqzqwrpcbx, eu-west-1.
Last verified main: 07cc2aa5a8b80c29677e1534d2923261b48270ef. Last app-code release PR #180: 0835684f2158cb0624ccd43c8063dd9ec42646fe. All three Render services were live on the main SHA at the latest check.

Important referral requirement: the business-to-business referral feature is ALREADY BUILT and DEPLOYED by PR #174/migration 0025. Do not rebuild it. It is owner-only Sidebar GROWTH > Refer a Business at /referrals. Each independent business has a permanent unique KAI-… referral link, copy/WhatsApp share, attributed-business count and onboarding attribution via ?ref= / sessionStorage / x-kaira-referral-code. Referred users create their own independent business; they do not join the referrer’s team or gain access to any of its data. Future referral bonuses, commissions, payouts or paid feature unlocks are NOT active and must not be promised or granted. Never expose actual production referral codes.

Referral code/schema production verification at the last checkpoint: Drizzle ledger count 26/max ID 26; two business records, two non-null distinct referral codes, zero attributed businesses; businesses RLS enabled; anon/authenticated direct SELECT/INSERT denied; unique code index, referred-by index and self-FK exist. No production business data was changed. There is only one listed Supabase project (Kaira Africa), no development branches and no staging environment. Do not create test referral businesses in production. If staging needs a Supabase branch, inspect costs and obtain cost approval before creating it.

PR #180 already fixed concurrent business creation using SELECT ... FOR UPDATE on the user row; it is merged, CI passed, and all three Render services were live. Do not redo unless a new defect is found.

Recently merged work to preserve: PR #171 secure team invitation lifecycle; PR #172 official Kaira logo on invitation page, correct invitee-phone PIN routing, expiry/resend roster state and migration 0024; PR #173 mobile header/dashboard/calculator overflow fixes; PR #174 business referrals; PR #176 desktop PWA installation guidance when beforeinstallprompt is unavailable; PR #180 onboarding serialization.

Highest priority now:
1. Create or use an isolated staging environment only after cost approval; finish two-business referral end-to-end attribution/count and tenant-isolation tests, owner/manager/staff/anonymous access matrix, invalid/self-referral, fallback and concurrent onboarding cases.
2. Finish controlled team invitation acceptance tests with consenting recipients: new-user OTP, returning-user PIN, correct/wrong phone, expiry, revoke, resend token rotation, one-time acceptance, cross-business rejection, SMS/SMTP delivery.
3. Complete physical PWA acceptance: Android Chrome install, iOS Safari Add to Home Screen, desktop native beforeinstallprompt, desktop no-event manual-help card, right-edge position, standalone/dismissal, service worker update/caching and auth redirects.
4. Verify mobile/tablet/desktop layouts at 320/360/390/430px and larger; include hamburger/drawer, keyboard/focus, calculator/dashboard, referral page and install prompt.
5. Continue the complete outstanding roadmap in FEATURE_AUDIT.md: CRM/customer CRUD/photo/notes/export/print; transactions and payment safety; multi-currency daily ledger/sales/expenses/debt/atomic inventory; private inventory photos and printing; investment planner; savings goals/pools/withdrawals/PDF; receipt branding; profile/appearance; billing with real plan/payment entitlements only; tasks/projects/meetings/notes/calendar/time tracking/chat; VAPID web push and SMTP verification; proposals/quotations; Freelancer & Remote Work Copilot; auditable automation; AI insights/privacy; tutorials; legal/privacy and branding fallbacks.

Engineering rules: branch-first; inspect code and current state before edits; update OpenAPI and generated artifacts by the repo's prescribed scripts; no reset --hard, clean -fd, force-push or destructive production operations; no production test identities/data/PIN changes; use migrations and preserve RLS/least privilege; pass both required CI workflows including fresh DB, health smoke and Docker before merge; verify all three Render SHAs and Supabase migration ledger after merge. Keep code present, CI passed, deployed, authenticated E2E passed and physical device tested as separate evidence.

Continue implementing concrete fixes rather than only planning. Update ENGINEERING_SOURCE_OF_TRUTH.md, FEATURE_AUDIT.md and the dated handover with each material change. Report exact PR/commit/check/deploy evidence and blockers honestly.
```

### Short continuation prompt

```text
Continue Kaira Africa from the current GitHub/Render/Supabase state. First read the 2026-11-04 continuation handover, ENGINEERING_SOURCE_OF_TRUTH.md and FEATURE_AUDIT.md, then recheck live SHAs and migrations. Referral Link / Refer a Business is already implemented and deployed; do not rebuild it. Finish controlled staging referral attribution/tenant-isolation and team-invitation E2E, then PWA/mobile physical acceptance and the remaining roadmap in FEATURE_AUDIT.md. No production test records, no real referral-code disclosure, no PIN changes, no destructive Git. Use branch/PR, full CI, migration/health/Docker validation, and verify all three Render deployments before claiming completion. Update the source-of-truth docs as you work.
```


---

## Current continuation checkpoint — 2026-11-04 after PR #183

This checkpoint supersedes the earlier main/deployment SHA values above. Historical entries are retained as release history.

### Current source, CI and deployment state
- GitHub main at the start of this documentation update: 6062488e696535cff1f30fa4a0f19b3fae111b62.
- PR #183 (https://github.com/RoyalFinTech/Kaira-Africa/pull/183) merged by squash as 6062488e696535cff1f30fa4a0f19b3fae111b62.
- PR #183 is test/CI-only. The last application-runtime code release remains PR #180, 0835684f2158cb0624ccd43c8063dd9ec42646fe. No application runtime source or database schema was changed by PR #183.
- Backend CI run 41828303516 completed successfully; Work Management Build Checks run 41828303519 completed successfully.
- Backend CI completed shared/API/frontend typechecks, frontend and API builds, fresh Drizzle migration application to disposable PostgreSQL, API/DB acceptance tests, /health smoke and production Docker image build.
- API test output: 71 passed, 0 failed, 0 skipped. The three new PostgreSQL cases executed (not skipped): concurrent workspace creation; independent referral attribution without a team-membership row; unknown referral rollback.
- All three Render services are verified Live on the exact PR #183 merge commit:
  - API srv-da6fnem7bikc738ekde0, deploy dep-dbli6vivcj2c738pbkbg.
  - Frontend srv-db257gjbc2fs73f9nsj0, deploy dep-dbli6vivcj2c738pbkp0.
  - Admin srv-dbg86rmk1f9s73bkkev0, deploy dep-dbli6vivcj2c738pbkl0.
- Production Supabase Drizzle migration ledger remains 26 records, maximum ID 26. PR #183 has no migration. Production business/referral data was not written or otherwise changed for this work.
- The open-PR search after merging PR #183 returned no open PRs. Recheck before starting further work.

### PR #183 — isolated PostgreSQL regression/acceptance coverage
- Added artifacts/api-server/test/business-onboarding-db.test.ts.
- Updated .github/workflows/backend.yml so the API suite runs after the disposable CI PostgreSQL database has received the current migrations. The DB-specific tests require the explicit KAIRA_DB_INTEGRATION_TESTS=true flag; the separate Work Management workflow does not set this flag.
- Eight concurrent calls to createBusinessForUser for one CI user yielded exactly one workspace and seven ConflictError rejections; the test confirmed only one owner business and the matching users.business_id.
- Referral acceptance at repository/database level verified a separate business ID, owner ID and newly generated referral code, the correct referred_by_business_id, a single attribution count, the referred user's own business association and no team_members row for that user.
- An unknown referral code was rejected and the transaction left the CI user without a business association and without an owned business.
- Tests used only the ephemeral GitHub Actions PostgreSQL service and cleaned up their own test rows. They did not use Render or production Supabase.
- These are database/repository integration results. They do not replace authenticated browser/API E2E or establish the full tenant-isolation matrix across CRM, transactions, ledger, staff, inventory, savings or investments.

### Staging, production and device acceptance boundaries
- Supabase branch listing returned no development branches; only the production Kaira Africa Supabase project is connected. No isolated staging database/project or controlled staging business identities were available in this continuation.
- Do not test referral conversion, team invitation acceptance, financial writes, inventory/customer photo lifecycle or authenticated tenant isolation by creating synthetic records in production.
- Business referrals remain implemented and deployed (PR #174). The new tests prove core repository attribution/rollback and independence invariants only. Still NOT VERIFIED in authenticated staging: owner page and copy/share in a real browser, manager/staff 403 and anonymous 401 against the referral route, direct /referrals refresh, referral retention across splash/login/onboarding, self-referral and already-associated-user behavior through the HTTP/UI flow, and end-to-end cross-business data-access denial.
- Team invitations remain implemented in code (PRs #171/#172). Still NOT VERIFIED with controlled recipients: new-user OTP, returning-user PIN, correct/wrong invite phone, expiry, revoke, resend token rotation, one-time acceptance, cross-business rejection and real SMS/SMTP delivery.
- PWA/mobile work remains implemented in code (PR #173 mobile responsive changes and PR #176 desktop guidance). Still NOT VERIFIED on physical Android Chrome, iOS Safari and desktop browsers; also pending dismissal/standalone/service-worker/auth redirect checks and responsive interactions/screenshots at 320, 360, 390 and 430 px, tablet and desktop.
- Do not merge CI evidence, Render Live evidence, authenticated E2E and physical device checks into one status. They remain independent release/acceptance gates.

### Immediate next execution order
1. Provision/authorize an isolated staging environment and two controlled business-owner identities before performing referral conversion, team invitation or tenant-isolation writes. Confirm cost approval before creating a Supabase branch/project.
2. Execute referral UI/API/flow acceptance and verify that referred businesses have no team-membership or data access in the referring business.
3. Execute invitation acceptance and delivery tests with consenting controlled phone/email recipients.
4. Complete PWA installation/service-worker and viewport acceptance on real devices/browsers.
5. Continue the full feature roadmap in FEATURE_AUDIT.md and this handover. Preserve all outstanding core finance, CRM, inventory, savings/investment, Work Management, notifications, billing, AI, legal/support and remote-work scope.
6. Keep PR-first engineering, fresh migration validation, exact-head CI, exact Render SHA and migration checks for every runtime release. Never mutate production test data or PINs.


---

## Current continuation checkpoint — 2026-11-04 after PR #185

### Repository and change record
- GitHub `main`: `276e9b371bdb9641b47932bc808f77e96c03b8b4`.
- PR #185: https://github.com/RoyalFinTech/Kaira-Africa/pull/185 — merged by squash as `276e9b371bdb9641b47932bc808f77e96c03b8b4`; final PR head `d95560eb0a1259398fd203e5ac4e7e7bc73e5709`.
- PR #185 is test/CI and workflow-only. It adds 39 lines to the existing disposable PostgreSQL onboarding acceptance test and one anonymous-read route to the live access-control smoke workflow. No application runtime source, OpenAPI contract, generated API client, schema or migration changed.
- The last application-code release remains PR #180, `0835684f2158cb0624ccd43c8063dd9ec42646fe`. PRs #183, #184 and #185 after that release are respectively test/CI-only, documentation-only, and test/smoke-only.
- No other open PR was present after the PR #185 merge at the time checked.

### Exact-head CI evidence
- Backend CI run `41835886367`: SUCCESS on PR #185 head `d95560eb0a1259398fd203e5ac4e7e7bc73e5709`.
  - Shared DB/API-Zod libraries, API and frontend typechecks passed.
  - Frontend SPA and API builds passed.
  - All migrations applied to the disposable PostgreSQL CI database.
  - API suite: 71 passed, 0 failed, 0 skipped. The referral attribution test containing the self-referral and existing-business second-workspace assertions executed successfully.
  - Built API `/health` check passed.
  - Production Docker image build (verification only; no image push) passed.
- Work Management Build Checks run `41835886321`: SUCCESS on the same PR head; workspace typecheck/build and API test steps passed.
- These checks are PR/CI evidence. They are not authenticated browser E2E, OTP/SMS/SMTP delivery or physical device evidence.

### PR #185 behavior and security test additions
- The disposable PostgreSQL referral acceptance test now also verifies that:
  1. A user already associated with a business cannot create a second workspace using another business's valid referral code.
  2. A business owner cannot use their own referral code; the test temporarily clears and restores the owner's association only inside the disposable CI database, using `finally` for restoration.
  3. Rejected attempts do not increment the referring business's attribution count.
- `.github/workflows/live-api-access-smoke.yml` now includes `GET /api/businesses/me/referral` in the anonymous business-data probes, expecting HTTP 401. The workflow is configured for main pushes affecting protected API routes/workflow, on a six-hour schedule, and manual dispatch.
- The push-triggered live workflow result and an observed HTTP 401 for this new route were NOT independently retrieved in this continuation. A post-deployment Render log query found no matching referral request, so do not record the live anonymous probe as passed yet. The route implementation is owner-only in code (`requireUser`, then `requireRole("owner")`); manager/staff 403 and owner 200 still require controlled authenticated acceptance.

### Production deployment and database state
- All three Render services are verified `live` on exact main SHA `276e9b371bdb9641b47932bc808f77e96c03b8b4`:
  - API `srv-da6fnem7bikc738ekde0`: deploy `dep-dblivk5ckfvc73fkd9h0`.
  - Frontend `srv-db257gjbc2fs73f9nsj0`: deploy `dep-dblivk5ckfvc73fkd9pg`.
  - Admin static `srv-dbg86rmk1f9s73bkkev0`: deploy `dep-dblivk5ckfvc73fkd9ug`.
- The API's new instance logged Redis connected and `/ready` HTTP 200 (approximately 119–122 ms in the sampled entries). The post-deploy HTTP request-log query returned no 500/502/503 entries. A separate older app-level log still contains a 503 on `POST /api/ai/assistant` dated 2026-10-28; this is historical and not evidence of a current post-deploy outage.
- Production Drizzle migration ledger remains 26 rows / max ID 26. PR #185 adds no migration. No production business, user, referral, invitation, financial, inventory, customer or Storage test records were created or modified.
- Last read-only production business summary remains 2 businesses, 2 distinct referral codes present and zero attributed businesses. Actual referral code values were not selected or printed.
- Supabase branch listing still returns no staging branches. Staging branch provisioning was attempted only far enough to discover Supabase's cost-confirmation gate; the attempt was rejected before creation. No staging resource exists. Do not call `confirm_cost` or retry branch creation until the user has received the estimate and explicitly approved the charge.
- RLS check: all 33 public tables have RLS enabled. The checked table-grant query found no direct SELECT/INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER grants to `anon`, `authenticated` or `PUBLIC`. The 33 informational advisor findings for RLS-enabled tables without policies are not a reason to add broad grants or policies; the app uses the trusted API and direct PostgreSQL/Drizzle connection. Review table-specific behavior before security changes.

### Acceptance status and next engineering work
- Referral DB/repository acceptance now covers onboarding concurrency, independent referred workspace, no referral-created team membership, unknown-code rollback, self-referral rejection and already-associated-user second-workspace rejection.
- Still NOT VERIFIED in isolated authenticated staging: owner page/copy/WhatsApp/direct refresh, owner 200, anonymous 401 live workflow result, manager/staff 403, referral retention through signup/login/onboarding, real attribution count increment across two controlled businesses, fallback UX, and cross-tenant access denial across customers/transactions/staff/ledger/inventory/savings/investments.
- Team invitations remain implemented in PRs #171/#172, but the current DB acceptance suite does not yet exercise invitation repository lifecycle. Next code-level test target: wrong invited phone does not consume a token; the intended phone can accept exactly once; expired and revoked invitations cannot be accepted; resend rotates token hashes; accounts already attached to another business are rejected. Keep SMS/SMTP delivery as a separate staging test with consenting recipients.
- PWA/mobile: PRs #173/#176 remain implemented/deployed. Android Chrome install, iOS Safari Add to Home Screen, desktop native/no-native event, right-edge placement, standalone/dismissal, service worker update and auth redirects, plus 320/360/390/430 px/tablet/desktop interaction screenshots remain NOT VERIFIED on physical devices.
- Continue the complete roadmap preserved above and in `FEATURE_AUDIT.md`. This checkpoint closes no CRM, finance, inventory, investment, savings, Work Management, notifications, proposals, Freelancer Copilot, automation, AI, billing, legal or support feature.
- Keep CI, Render deployment, migration state, authenticated E2E and physical-device evidence as independent statuses. Preserve production data; no production synthetic test users or records.



---

## Current continuation checkpoint — 2026-11-04 after PR #187

### Repository, PR and runtime scope
- Latest GitHub main: `0e920c77450f56db657d8127cf539d09fcecb01b`.
- PR #187: https://github.com/RoyalFinTech/Kaira-Africa/pull/187; merged by squash as `0e920c77450f56db657d8127cf539d09fcecb01b`. PR head before squash: `45d3469a64bcb66ffcc045ea71800bfd9f487b64`.
- PR #187 adds only `artifacts/api-server/test/team-invitations-db.test.ts` (370 lines). No runtime source, API contract/OpenAPI, generated client, database schema, migration, environment variable, OTP/SMS/SMTP integration or production configuration changed.
- PRs #183, #185 and #187 add CI/DB tests; PRs #184 and #186 are documentation-only. The most recent application-runtime source release remains PR #180 `0835684f2158cb0624ccd43c8063dd9ec42646fe`.
- Open-PR search after PR #187 returned no open PRs.

### PR #187 exact-head CI evidence
- Backend CI run `41837224773`: SUCCESS on exact PR head `45d3469a64bcb66ffcc045ea71800bfd9f487b64`.
  - Workspace shared/API/frontend typechecks and frontend/API builds passed.
  - Fresh disposable PostgreSQL migration application passed.
  - API suite: 75 passed, 0 failed, 0 skipped.
  - Built API `/health` smoke passed.
  - Production Docker image build passed (validation only, no image pushed).
- Work Management Build Checks run `41837224553`: SUCCESS on the same PR head (workspace typecheck/build and API test step passed).
- All four new database-backed invitation acceptance tests explicitly executed and passed:
  1. Wrong phone is forbidden without consuming the pending invitation; correct invitee phone accepts; repeated acceptance is rejected.
  2. Expiry updates the invitation to expired and pending roster row to inactive; revoked invitation and roster state are consistent; expired/revoked acceptance is denied.
  3. Resend rotates the stored token hash; old token is no longer found; replacement token accepts once.
  4. An account already linked to a different business cannot accept an invitation into the inviting business; its existing owner association/role remain unchanged and no foreign membership is created.
- These are repository/database integration checks against disposable CI PostgreSQL. No SMS, email, OTP or PIN provider was called. They do not prove full real-browser/API session flow or carrier delivery.

### Current Render release and Supabase state
- All three Render services are verified live on exact main SHA `0e920c77450f56db657d8127cf539d09fcecb01b`:
  - API `srv-da6fnem7bikc738ekde0`, deploy `dep-dblj3ilbedkc73ad9hn0`.
  - Frontend `srv-db257gjbc2fs73f9nsj0`, deploy `dep-dblj3ilbedkc73ad9i40`.
  - Admin static `srv-dbg86rmk1f9s73bkkev0`, deploy `dep-dblj3ilbedkc73ad9i00`.
- Admin and frontend completed first, then the API deploy completed live. The Render log-query service intermittently returned Loki HTTP 503 during final verification and a later `/ready` query returned no matching log rows. Therefore, exact deployment state is confirmed live, but do not claim a separately observed post-PR #187 `/ready` 200 or no-error log check from that last log query. Earlier PR #185 new API instance logs did record Redis connected and `/ready` HTTP 200.
- Production Drizzle migration ledger remains 26 rows / max ID 26. PR #187 has no migration.
- Read-only production business aggregate remains 2 businesses, 2 referral codes present/distinct, zero attributed businesses. Do not select or reveal code values.
- No production user, business, invitation, referral, customer, financial, inventory or Storage record was created or modified by this work.
- Supabase still has no staging branch. The branch creation request was stopped by the Supabase cost-confirmation gate and created nothing. Cost-estimate flow requires the correct organization ID, then the exact price must be shown and explicitly approved before confirmation and branch creation. Do not use production for authenticated E2E.

### Updated acceptance coverage and remaining gates
- Team invitation repository/database lifecycle is now CI-tested for wrong-phone non-consumption, correct-phone single acceptance, duplicate acceptance, expiry, revoke, resend/token rotation, old-link invalidation and cross-business rejection.
- Still NOT VERIFIED in isolated controlled staging: new invitee real OTP; returning-user PIN login/continuation; full invitation HTTP/browser flow and auth session; matching target phone across actual OTP session; real SMS provider delivery; real SMTP delivery; provider retry/outbox status; and invitation page physical device/viewport visual interaction.
- Referral CI/database checks cover workspace concurrency, independent B2B referral attribution, no team membership, unknown-code rollback, self-referral and existing-account second-workspace rejection. Still NOT VERIFIED: owner UI/copy/WhatsApp/direct refresh, anonymous 401 live workflow result, manager/staff 403, owner 200, retention through login/onboarding, controlled two-business conversion/count and full tenant isolation across every business data domain.
- PWA/mobile PRs #173/#176 remain deployed. Android Chrome installation, iOS Safari Add to Home Screen, desktop native/no-native prompt, right-edge guidance, standalone/dismissal, service-worker update/auth redirect and 320/360/390/430 px/tablet/desktop physical/browser checks remain NOT VERIFIED.
- All other product areas and roadmap requirements remain open as recorded earlier in this handover and `FEATURE_AUDIT.md`; PR #187 does not close CRM, financial, inventory, savings/investment, Work Management, notification/push, proposal, freelancer, automation, AI, billing, legal or support scope.
- Maintain separate statuses for implementation, CI, deployment, production migrations, authenticated E2E, real delivery and physical-device acceptance.



---

## Current continuation checkpoint — 2026-11-04 after PRs #189 and #190

### Repository and release state
- Current GitHub `main` before this documentation reconciliation: `55399e3af49370305be9b0812643f25c19b55eb6`.
- PR #189 merged as `bc61a4022c3627db592f52c0b53921ce6c6aaf8a`; PR #190 merged as `55399e3af49370305be9b0812643f25c19b55eb6`.
- Both PRs are test-only. They add disposable-PostgreSQL acceptance tests, with no application runtime source, OpenAPI/generated-client, schema, migration or production configuration changes. Most recent runtime source release remains PR #180 `0835684f2158cb0624ccd43c8063dd9ec42646fe`.
- Open PR search after PR #190 returned none.

### PR #185 live anonymous referral smoke — VERIFIED (correction to earlier notes)
- The live API access-control workflow did run after PR #185 merged: GitHub Actions run `41836364878`, push event, main SHA `276e9b371bdb9641b47932bc808f77e96c03b8b4`; job `126596191694` SUCCESS.
- The workflow first observed the live API health endpoint returning HTTP 200, then tested seven business-data endpoints anonymously.
- It explicitly logged `PASS /api/businesses/me/referral -> HTTP 401` and `All anonymous access-control probes passed.`
- The other protected endpoints tested were auth/me, CRM customers, inventory products, investment plans, savings overview and daily ledger; all returned 401.
- This closes the **live anonymous HTTP 401** evidence gap. It does not provide manager/staff/owner authenticated live identities; those are now separately CI route-tested below and still require controlled staging/browser testing for full end-user flow.
- Earlier notes in this handover and SSOT/Audit that say this post-merge workflow result was “not independently retrieved” are historical observations and are superseded by this verified run. They are retained for history.

### PR #189 — referral API role/session route matrix
- PR: https://github.com/RoyalFinTech/Kaira-Africa/pull/189
- Merge SHA: `bc61a4022c3627db592f52c0b53921ce6c6aaf8a`; PR head: `5568de095710f9c196a94e90be9a6648ca7f7875`.
- Added `artifacts/api-server/test/business-referral-route-db.test.ts`, which boots the actual Express businesses router on loopback and persists real server-side session hashes in the disposable CI PostgreSQL database.
- Actual HTTP outcomes asserted: anonymous 401; invalid session 401; manager 403; staff 403; owner without a business 401; owner with a business 200 and correct business name/referral summary. A second owner receives their own distinct referral code rather than the first owner's summary.
- Backend CI run `41840262142` SUCCESS; Work Management Build Checks `41840262711` SUCCESS. API suite: 76 passed, 0 failed, 0 skipped; fresh disposable migrations, typechecks/builds, /health and Docker verification passed.
- These tests are route-level CI with test identities and DB state. They do not test the browser's copy/WhatsApp interaction, sessionStorage retention through sign-up, or controlled two-business signup in staging.

### PR #190 — team invitation preview/accept HTTP flow
- PR: https://github.com/RoyalFinTech/Kaira-Africa/pull/190
- Merge SHA: `55399e3af49370305be9b0812643f25c19b55eb6`; PR head: `154f05b61d9dc1ce03a583a010337caceb1a8b93`.
- Added `artifacts/api-server/test/team-invitation-route-db.test.ts`, using the actual Express team router, user session middleware, invitation repositories and disposable PostgreSQL/Redis. It is enabled only by the Backend CI integration-test flag.
- The HTTP test verifies public preview returns safe invitation details and a masked phone (not the full phone), invalid preview token is rejected, anonymous acceptance is 401, wrong-phone authenticated acceptance is 403 and leaves the invitation pending, intended-phone session accepts with 200, repeated acceptance is 409, and manager/staff cannot create invitations (403).
- The successful acceptance assertion verifies the team membership, invited user's business association and least-privilege staff role. Manager/staff create-denial assertions exercise the actual route's role middleware; no new invite is inserted by those denied requests.
- Backend CI run `41841318239` SUCCESS; Work Management Build Checks `41841318308` SUCCESS. API suite: 77 passed, 0 failed, 0 skipped. Shared/API/frontend typechecks, SPA/API builds, fresh migrations, API health smoke and production Docker image build all passed.
- No SMS or SMTP provider was called; the test creates an already-authenticated test session in the disposable DB. This is not a substitute for real new-user OTP, returning-user PIN or delivery-provider acceptance.

### Latest production deployment and database state
- All three Render services are verified `live` on exact main SHA `55399e3af49370305be9b0812643f25c19b55eb6`:
  - API `srv-da6fnem7bikc738ekde0`, deploy `dep-dbljg85ckfvc73fl7n4g`.
  - Frontend `srv-db257gjbc2fs73f9nsj0`, deploy `dep-dbljg85ckfvc73fl7nd0`.
  - Admin static `srv-dbg86rmk1f9s73bkkev0`, deploy `dep-dbljg85ckfvc73fl7ni0`.
- Production Drizzle migration ledger remains 26 rows / max ID 26. PRs #189/#190 added no migrations.
- Read-only business aggregate remains 2 businesses, 2 distinct referral codes present and 0 attributed businesses. Do not expose actual code values.
- No production user/business/referral/invitation/customer/financial/inventory/Storage records were created or changed for these tests.

### Remaining acceptance and cost boundary
- Referral implementation and API authorization now have: live anonymous 401 proof, disposable-DB route tests for owner 200 / manager-staff 403 / invalid session 401, and DB onboarding tests for independent referred businesses/no team membership, invalid referral rollback, self-referral and existing workspace rejection.
- Still NOT VERIFIED in controlled staging/browser: owner page copy/WhatsApp/direct refresh, sign-up/login referral retention, two-business live conversion/count increment and full tenant isolation across all data domains.
- Team invitations now have DB lifecycle and HTTP route acceptance tests for preview masking, wrong-phone, intended-phone one-time acceptance, expiry/revocation, resend rotation, cross-business rejection, duplicate acceptance and manager/staff create denial.
- Still NOT VERIFIED: real new-user OTP, returning-user PIN, real SMS and SMTP delivery/outbox behavior, physical invitation/PWA device interactions.
- Supabase staging branch remains uncreated. Verified cost estimate: **US$0.01344/hour** for one development branch in the Kaira Africa organization. No explicit approval has been given; do not call cost confirmation or create the branch until the user expressly approves this hourly charge. The branch would have a separate DB and does not copy production data.
- PWA install/service-worker/device checks and full responsive viewport checks remain outstanding; all CRM, accounting, inventory, investments/savings, Work Management, push, proposals, Freelancer Copilot, automation, AI, billing, legal and support roadmap items remain preserved and open.



---

## Current continuation checkpoint — 2026-11-04 after PR #192

### Current repository and CI
- Current GitHub `main` before this documentation reconciliation: `ddd3d0b404a378701c49410d978a89e6b26016ed`.
- PR #192: https://github.com/RoyalFinTech/Kaira-Africa/pull/192; merged by squash as `ddd3d0b404a378701c49410d978a89e6b26016ed`. Corrected PR head: `344311df1208e20c782fa6e6ed376fd580960887`.
- PR #192 adds only `artifacts/api-server/test/auth-otp-pin-route-db.test.ts` (270 lines). No runtime source, API/OpenAPI/generated artifact, schema, migration, environment variable or production configuration changed.
- Backend CI run `41842988171`: SUCCESS on corrected exact head. Work Management Build Checks run `41842988148`: SUCCESS.
- Backend CI passed shared/API/frontend typechecks, frontend/API builds, fresh disposable PostgreSQL migrations, API health smoke and production Docker image build. API suite: **78 passed, 0 failed, 0 skipped**. The new OTP/PIN HTTP subtest executed successfully (not skipped).
- The first PR #192 run failed only because the test expected `code` at the response root; the API's actual error contract is `error.code`. The test assertion was corrected and the rerun on the new exact head passed. No application behavior change or production defect was required.

### PR #192 — OTP verification and PIN login acceptance
- The new DB integration test is opt-in via `KAIRA_DB_INTEGRATION_TESTS=true` and runs after all migrations against Backend CI's disposable PostgreSQL and Redis services.
- It inserts one already-HMAC-hashed OTP with a short expiry for a generated CI-only Gambian phone number. It does not call `request-otp` and does not send or expose an SMS.
- It uses the actual Express auth router and verifies:
  1. `POST /auth/verify-otp` consumes the hashed OTP, creates a new owner user and returns a persistent user session.
  2. The returned session authorizes `GET /auth/me`.
  3. First-time `POST /auth/set-pin` succeeds; the stored PIN is a non-plaintext Argon2id hash.
  4. Changing an existing PIN without `currentPin` is rejected; using the correct current PIN allows the PIN to be changed.
  5. A user with PIN enabled cannot request OTP fallback (`409 pin_login_required`); no additional OTP row is created and no SMS provider is invoked.
  6. Incorrect PIN login is rejected; the new valid PIN returns a new session, and the new session can access `GET /auth/me`.
- The test closes its loopback HTTP server and Redis client and deletes only its own OTP records, auth audit entries and test user(s) in the disposable CI database.
- This proves route-level OTP verification and PIN behavior, but not actual OTP request/delivery, external carrier delivery, SMTP or real-user browser onboarding.

### Production deployment and Supabase state
- All three Render services are verified `live` on exact main SHA `ddd3d0b404a378701c49410d978a89e6b26016ed`:
  - API `srv-da6fnem7bikc738ekde0`, deploy `dep-dbljl8avcj2c738rjh1g`.
  - Frontend `srv-db257gjbc2fs73f9nsj0`, deploy `dep-dbljl8avcj2c738rjha0`.
  - Admin static `srv-dbg86rmk1f9s73bkkev0`, deploy `dep-dbljl8avcj2c738rjhgg`.
- The new API instance logged “Migrations applied successfully”, “Redis connected”, server listening on port 10000 and `/ready` HTTP 200. Render logged “Your service is live”.
- Production Drizzle migration ledger remains 26 rows / max ID 26. PR #192 contains no migration.
- Read-only production aggregate remains 2 businesses, 2 distinct referral codes present and 0 attributed businesses. Actual codes have not been selected or printed.
- No production users, businesses, OTPs, PINs, sessions, referrals, invitations, financial, inventory, customer or Storage records were created or modified for the CI work.

### Current acceptance status and next gates
- Referral CI acceptance: live anonymous 401 verified (run 41836364878); route/session CI verifies invalid session and unassigned owner 401, manager/staff 403 and owner 200 with the correct per-business summary (PR #189).
- Team invitation CI acceptance: database lifecycle (PR #187), HTTP preview masking/phone match/acceptance/duplicate rejection/manager-staff creation denial (PR #190).
- OTP/PIN CI acceptance: hashed OTP verification, new user/session, Argon2id PIN setup/change and PIN login (PR #192).
- Still NOT VERIFIED: actual SMS carrier delivery, real new-user OTP request/provider delivery, returning user browser/PIN UX, invitation email/SMTP delivery, provider retry/outbox, full browser signup/invitation journeys and physical device acceptance.
- Referral browser copy/WhatsApp/direct refresh/retention through signup and controlled two-business conversion/count/complete tenant isolation remain staging acceptance tasks.
- PWA install/service-worker/auth redirect and 320/360/390/430 px/tablet/desktop physical testing remain open.
- The Supabase staging branch is still uncreated. Cost estimate remains US$0.01344/hour. No cost confirmation or branch creation until the user explicitly approves that hourly charge.
- Keep all CRM, accounting/ledger/debts, inventory, investment/savings, receipt/profile, Work Management, notifications/push, proposals/quotations, Freelancer Copilot, automation, AI/privacy, billing/entitlements, legal and support roadmap requirements open unless independently tested and delivered.



---

## Current continuation checkpoint — 2026-11-04 after PR #194 (OTP security)

- Current main: `8711ee8008040479f5ceef2dd418967e3c79011e`. PR #194 merged as that squash SHA; PR head `8ac501c816d25e24abbc93edf42d821a2ddcc6b9`.
- PR #194 changes only `artifacts/api-server/test/auth-otp-pin-route-db.test.ts`; no runtime, OpenAPI/generated client, schema or migration change.
- Backend CI `41844754318` and Work Management Build Checks `41844754245` both succeeded. Backend CI passed typechecks/builds, fresh disposable PostgreSQL migrations, health smoke, Docker image build and **78 API tests (78 pass, 0 fail, 0 skipped)**.
- The OTP/PIN HTTP integration test now also proves:
  1. An expired HMAC-hashed OTP returns HTTP 400, remains unconsumed and cannot create a user.
  2. Two incorrect codes increment the stored attempts counter from 0 to 2.
  3. After `maxAttempts` is reached, even the correct OTP is rejected; no user/session is created and the OTP remains unconsumed.
- Existing assertions still cover OTP verification/session issuance, Argon2id PIN storage, current-PIN requirement when changing a PIN, OTP fallback rejection for a PIN-enabled account, incorrect PIN rejection and successful PIN login.
- All OTPs/phones are synthetic CI fixtures in disposable PostgreSQL, stored as hashes. No SMS provider is called. Teardown removes only the suite's OTP/audit rows and fixture user(s).
- All three Render services are verified live on exact SHA `8711ee8008040479f5ceef2dd418967e3c79011e`: API `dep-dbljqilbedkc73aed64g`, frontend `dep-dbljqilbedkc73aed6d0`, admin `dep-dbljqilbedkc73aed6i0`. API startup logged successful migrations, Redis connected and `/ready` HTTP 200.
- Supabase Drizzle ledger remains 26/max ID 26. Production aggregate remains 2 businesses, 2 distinct referral codes, 0 attributed businesses. No production data changed.
- Still NOT VERIFIED: real SMS/carrier delivery, OTP request/provider receipt, PIN-enabled returning-user browser recovery, device OTP/PIN UX, SMTP invitation delivery and physical PWA acceptance. The staging branch remains uncreated pending explicit approval of the US$0.01344/hour estimate. Keep the full product roadmap open.



## Continuation update — 6 November 2026 (PWA, sharing, visual and mobile UX)


Baseline rechecked before this work: main `277d57d6819adc6f6d07259681b867e3ecab68e8`; no open PRs; API, frontend and admin Render services are Live on that exact SHA. New working branch: `feat/pwa-share-mobile-country-ux`, created from that SHA. No production data or configuration changed.

### Newly requested work — keep in active scope
- Diagnose recipient-facing Kaira Africa links. Add correct canonical/Open Graph/Twitter metadata and an absolute share-preview image URL; inspect SPA direct-route handling and test root/deep links. A social preview image is distinct from the destination URL actually loading; both need verification.
- Verify PWA icon assets and manifest for installed Android/iOS/desktop experiences. Ensure the Kaira mark is used consistently for standard, Apple-touch and maskable icon purposes; review asset weight and cache/version behaviour.
- Add an accessible manual refresh control and mobile pull-to-refresh gesture. Refresh must refetch current screen data, avoid accidental browser navigation, expose loading/error feedback, and not discard unsaved form input.
- Audit responsive layouts at 320/360/390/430 px, tablet and desktop, including dashboard, onboarding, navigation, cards, forms and install prompt placement.
- Fix onboarding country selector so each listed country visibly displays its own flag, using consistent compact SVG flag artwork. Preserve The Gambia as the default and cover Senegal, Sierra Leone, Ghana, Nigeria, Kenya, South Africa and Egypt.
- Continue dashboard visual improvements and add image assets only where they support comprehension and brand quality. The existing dashboard hero image is already present; do not describe the image feature as entirely absent. Keep artwork optimized and locally served where possible.

### Initial code inspection findings (not yet fixes)
- `PhoneAuthPage.tsx` is explicitly Gambian +220 authentication with carrier prefixes; do not broaden it accidentally when fixing the separate business-country selector.
- `BusinessOnboardingFlow.tsx` lists eight countries but only conditionally shows the Gambia flag in the field label; individual options do not show flags.
- `index.html` has title/description/Open Graph title+description and Twitter title+description, but no canonical URL, `og:url`, `og:image` or `twitter:image`.
- `manifest.webmanifest` currently lists the PNG and favicon SVG without explicit 192/512 sizes or a maskable icon purpose. The PNG is 1,824,369 bytes; review optimization and icon variants before changing install assets.
- `sw.js` currently caches the app root, manifest and favicon; app icons and refresh/update behaviour need a deliberate cache strategy.
- `DashboardPage.tsx` already renders `/kaira-dashboard-hero.webp`; next image work should improve other useful dashboard sections rather than duplicate decorative hero art.
- `AppShell.tsx` currently has a scrollable main region but no pull-to-refresh interaction or shared refresh control.
- Link delivery failure is not yet reproduced. Request the exact URL/channel if it remains unclear whether the failure is a destination load, a deep link, or only a missing preview card.

### Safety and release gates
All work stays on the feature branch and goes through PR + free CI. No paid staging, production test accounts, fake financial records, secrets, or production schema/data writes. Mark physical-device acceptance and external WhatsApp/Facebook crawler preview as NOT VERIFIED until tested. Do not merge/deploy until checks pass and the target route/assets are verified.


### Implementation update — 6 November 2026 (feature branch; validation pending)

Working branch `feat/pwa-share-mobile-country-ux` now contains the first implementation pass:
- Business onboarding country selector now renders the locally drawn flag for each of the eight existing country choices, including the selected value; The Gambia remains the default. The Gambian-only +220 phone authentication flow was not changed.
- Root HTML now declares the canonical frontend URL and Open Graph/Twitter share metadata. The share image currently points to the existing locally hosted dashboard hero WebP asset; this avoids inventing a new asset path. Social-crawler rendering and recipient-device navigation remain NOT VERIFIED.
- PWA manifest now uses the lightweight Kaira SVG mark for standard and maskable purposes; the service worker precaches that SVG as the favicon. The 1.8 MB PNG remains the Apple touch icon in HTML and is not added to the install precache. Service-worker shell cache version was bumped. Physical installation, OS icon crop and update behaviour remain NOT VERIFIED.
- App header now includes a manual data refresh control using React Query invalidation (no full-page reload, so active form input is not deliberately discarded). The scrollable app shell now wires a top-edge pull-down gesture to invalidate active queries, with a visible status indicator, horizontal-gesture guard, nested-scroll guard and overscroll containment. Touch-device gesture, accessibility and per-page refresh behaviour remain pending QA.
- These are implementation changes only; no PR merge, production deploy, production database write or migration has occurred. Build/typecheck/CI must pass before considering merge.
- Remaining: verify the new flag artwork visually and through selector interaction; inspect/validate the deployed root and all deep links; test crawler access to the share image and preview; test PWA installation and icon crop on Android/iOS/desktop; test refresh and pull-to-refresh on real devices; audit responsive 320/360/390/430 px/tablet/desktop layouts; continue dashboard visual work and remaining roadmap.


### CI and source-review checkpoint — 6 November 2026, 20:05 UTC

- Latest branch commit at this checkpoint: `c99f4d6b0c883bde01b5cc1bb8ba20150de97d2d`; PR #196 remains open/draft against main `277d57d6819adc6f6d07259681b867e3ecab68e8`.
- GitHub checks on that exact head all passed: `typecheck-and-build`, `install-typecheck-build-test` (including API tests, frontend build and disposable database migration check), and `docker-build`; Work Management Build Checks also passed.
- Source review caught and corrected the missing pull-refresh JSX event wiring, the inaccurate PNG `sizes:any` manifest declaration, duplicate selected-country flag in the label, and missing refresh-error feedback. Pull-to-refresh now has top-edge and horizontal-swipe thresholds, nested-scroll protection and a loading indicator; failed refreshes show a destructive toast.
- Manifest now declares the existing lightweight `favicon.svg` for `any maskable`; service worker precaches this SVG. Existing large PNG remains the HTML Apple touch icon; it is not added to the service-worker install precache.
- Robots.txt allows crawlers. Build script generates static HTML entries for the root app routes (including onboarding, login, dashboard, CRM, inventory, ledger, referrals and invitation acceptance). This is source/build evidence only, not an external browser test.
- Render frontend remains configured to auto-deploy from `main`; latest live deployment is still SHA `277d57d6819adc6f6d07259681b867e3ecab68e8`. Feature branch has not been deployed.
- Still NOT VERIFIED: recipient browser navigation, actual image HTTP response and image dimensions/content length, WhatsApp/Facebook/LinkedIn crawler preview, PWA OS icon crop/install, and physical touch/refresh behaviour across real mobile devices. The share image currently points to existing WebP; crawler format support varies, so verify before declaring social preview fixed. Do not confuse metadata presence with a confirmed working preview.
- No production DB writes, migrations, secrets, or Render configuration changes were made. Keep PR draft pending external/browser/device acceptance.

### Share image compatibility improvement — 6 November 2026

- Updated Open Graph and Twitter image URLs from the existing dashboard WebP to the existing Kaira brand PNG (`/kaira-logo.png`) and corrected `og:image:type` to `image/png`. This chooses a broadly supported raster format for social crawlers; the asset is already in the public build. No image binary was added or duplicated.
- The PNG is approximately 1.82 MB based on the repository tree. Exact dimensions, deployed HTTP response/cache headers, crawler fetch, and WhatsApp/Facebook/LinkedIn preview remain NOT VERIFIED. The existing asset is square rather than a purpose-built 1200×630 share card; a dedicated optimized landscape PNG remains a quality improvement.
- This fixes the format choice in metadata, not the un-reproduced report that a recipient cannot open the link. Root/deep-link navigation still requires a fresh external browser/device test.

### Dedicated landscape social card — 6 November 2026

- Added `artifacts/kaira-africa/public/kaira-social-preview.png`, a purpose-built 1200×630 PNG share card using the Kaira green/gold visual identity and a compact business-dashboard illustration. PNG is approximately 757 KB (indexed palette), avoiding the large 1.82 MB square logo and WebP crawler-compatibility concern.
- Root HTML Open Graph secure/image and Twitter image metadata now point to `https://kaira-africa-frontend.onrender.com/kaira-social-preview.png`; `og:image:type` is `image/png`. The static SPA route generator copies the root HTML shell to supported route entries, so this metadata is present in generated route shells as build-source evidence.
- The PNG dimensions and byte size are known from the generated asset. The deployed HTTP response, content type, crawler access, WhatsApp/Facebook/LinkedIn rendered preview, and recipient browser navigation remain NOT VERIFIED because the public Render URL could not be fetched by the available external browser checker. Do not claim a working preview or fixed destination navigation yet.

### Referral sharing UX hardening — 6 November 2026

- Updated `ReferralsPage.tsx` with progressive native Web Share (`navigator.share`) for supported mobile/desktop browsers, retaining a dedicated WhatsApp deep link for recipients who prefer WhatsApp.
- Improved copy-link reliability: Clipboard API first, then a temporary selection-based `document.execCommand('copy')` fallback when the API is absent or permission is denied. Failure now gives clear manual-selection guidance; success is announced through an `aria-live` status region.
- Native share cancellation (`AbortError`) is treated as an intentional dismissal rather than an error. Unsupported native sharing falls back to copying the link.
- Latest share-UX commit: `da04af83f2036bef8275c2594ab366d57beb197a`. CI is running for this commit; do not infer its outcome until the latest jobs finish. Actual Android/iOS share-sheet, WhatsApp handoff and clipboard permission tests remain device acceptance work.
- Follow-up hardening commits `b87a01663aa2c14d9a3188ddd7c6dc08661f9880` and `c38b52f255e7b437c720e1b833e060af7f6958d6` ensure the temporary clipboard textarea receives focus and is always removed, and clear stale copied-state before a new share attempt. CI for the latest source/docs head must be checked before release.
- Referral-attribution edge case corrected in `b431ef2ad450e61f4ced36694f6042c9b87d853a`: opening a new valid referral URL in the same tab now replaces an abandoned/stale pending referral code. The latest explicit link is the one attributed to the next business onboarding; unrelated URLs do not change the stored code.
- PWA shell-cache reliability follow-up (`66a2731a0d5fa5dc9b03bc10c724745331629553`): the service worker now awaits the refreshed root-shell cache write before completing navigation handling, reducing the chance that a browser terminates the worker before the offline fallback is updated. Offline/online behavior still requires device testing.

### Pull-to-refresh form-safety follow-up — 7 November 2026

- Source review of the current PR #196 head found that the pull gesture could begin from a form or editable control. Although refresh invalidates React Query data rather than reloading the document, a refetch could still interact with page-level form state.
- Updated AppShell.tsx to ignore touch starts originating inside forms, inputs, textareas, selects, contenteditable regions, textbox roles, and elements explicitly marked data-no-pull-refresh. This makes the pull gesture unavailable while the user is actively interacting with an editable surface; the explicit header refresh button remains available.
- This is a focused source-level safeguard. Re-run exact-head CI and test real touch behavior on devices; do not claim physical-device acceptance.
### Dimensioned PWA icon follow-up — 7 November 2026

- Added Kaira install icon assets derived from the existing SVG brand mark: 192×192 PNG for general use, 512×512 PNG for general use, and a separate padded 512×512 maskable SVG. The logo mark and Kaira colors are preserved; the maskable version scales the mark into the platform safe zone.
- Updated manifest.webmanifest to declare the exact PNG dimensions and separate any/maskable purposes. Kept favicon.svg as a scalable general-purpose fallback.
- Updated the service-worker shell cache to v5 and precache all manifest icon assets. This remains branch-only until latest-head CI, deployed HTTP checks and real-device install/icon-crop tests pass.
### Automated PWA asset verification — 7 November 2026

- Added scripts/verify-pwa-assets.mjs and wired it into the frontend package build after SPA route generation.
- The build now checks that manifest JSON parses; 192×192 and 512×512 PNG icons exist, have valid PNG signatures and exact dimensions, and are declared with the correct purpose/MIME; the separate maskable SVG exists; the social card is 1200×630 and no larger than 1 MiB; and the service worker precaches the install icons under a versioned cache.
- This converts asset integrity into a repeatable build gate. Latest-head GitHub CI is still required to prove the script passes in the repository workflow.
### Latest-head CI result — 7 November 2026

- Verified PR head: `7f8aa484891feef21b9fefddb38b92eb1e1efdef`.
- Backend CI run `42357883459`: SUCCESS. Shared-library/API/frontend typechecks, frontend build (including `scripts/verify-pwa-assets.mjs`), backend build, fresh-database migrations, API unit and PostgreSQL-backed acceptance tests, built-server `/health`, and production Docker image build all passed. Docker build was verification-only and did not push an image.
- Work Management Build Checks run `42357883434`: SUCCESS (`typecheck-and-build`).
- This clears the latest-head automated CI gate. It does not prove public Render asset delivery, social crawler retrieval, real recipient link opening, or physical Android/iOS/desktop installation and refresh behaviour.

### Admin portal routing correction and responsive navigation — 27 November 2026

- Root cause verified from Render service configuration: kaira-africa-admin (srv-dbg86rmk1f9s73bkkev0, https://kaira-africa-admin.onrender.com) builds the default @workspace/kaira-africa customer bundle and publishes artifacts/kaira-africa/dist/public. The hostname currently opens the customer side because it is not building an admin-specific route bundle.
- Branch: feat/dedicated-admin-portal-shell-20261127. It adds AdminPortalRouter, AdminPortalLayout, and AdminPortalOverviewPage, and selects the admin router only when the Vite build flag VITE_KAIRA_ADMIN_PORTAL=true is present. / goes to /admin (dedicated admin login) unless a stored admin session exists, in which case it goes to /admin/dashboard.
- Responsive shell wraps the six current admin sections and implements a desktop sidebar plus a mobile hamburger drawer with overlay, Escape handling, body scroll lock, route-aware active state, admin identity and logout. The login page's customer-login link now opens https://kaira-africa-frontend.onrender.com/login.
- Keep the build flag on the admin static service only. The customer frontend build must remain without VITE_KAIRA_ADMIN_PORTAL=true.
- Auth remains the existing dedicated administrator email/password flow (admin_users + admin_sessions, adm_ token). It is intentionally separate from customer phone/PIN authentication. Do not expose a PIN, reuse it as an admin password, or self-promote a customer account from frontend state. A controlled first-admin provisioning step with a dedicated credential is still needed.
- State at handover: code and docs are branch-only; no PR/CI result yet, no Render environment variable changed, no production DB/admin account provisioned and no deploy performed. Validate exact PR head CI, then review/merge; only after that configure the build flag on srv-dbg86rmk1f9s73bkkev0 and verify admin root, login, protected pages, deep links and customer frontend remain separated.

## Continuation update — 2 December 2026: Virtual Assistant workspace and CRM customer counts

Continue from verified main `786aa4ed5c358174cbefdd85c016c89e24822fe0`. New branch: `feat/virtual-assistant-workspace-presence-20261202`.

- The existing `/work-time` and `work_time_entries` were already implemented. This branch adds visible-tab heartbeat presence rather than a new tracking architecture: start/stop remains user-controlled; heartbeats are sent every 30 seconds while the Kaira page is visible; managers see Online only within a 90-second heartbeat window. The endpoint is business-scoped and role-protected. No covert monitoring, screenshots, keystrokes, camera or microphone capture.
- `/visual-assistant` is being converted from an AI copilot chat into a dedicated Virtual Assistant Workspace that links existing tools (tasks/projects, calendar, notes/documents, team chat, directory, CRM, inventory, reports and time tracking). AI Reports & Insights stays separate.
- CRM review found that total and active customer KPIs were derived from a list capped at 100 customers. Branch fix separates full business-wide KPI counts from the recent 100-row preview; a 101-customer PostgreSQL acceptance test was added.
- The old PR #203 staff CRM interaction permission change is already in current main; its single-line patch is redundant/stale and must not be merged independently.
- New migration: `0028_work_time_presence_heartbeat.sql`. Validate migration ordering, API/frontend typechecks/builds, PostgreSQL acceptance and Docker build on the exact PR head. Keep PR draft until exact-head CI and review are green. No production migration or deployment has occurred yet.

Remaining virtual-assistant roadmap after this slice: task-linked timesheets and weekly summaries; manager corrections/approvals and export; scheduled shift availability; optional explicit break states; project/client workspaces and deliverable checklists; client-facing progress reports; calendar/task reminders; integrations with Google Calendar/Drive/Gmail only after explicit connector/product decisions. Any future desktop monitoring must remain opt-in, visible, policy-governed and limited to the minimum necessary metadata; never introduce stealth capture.

- Further customer-page gaps found during review: primary customer directory had no pagination despite the API already supporting page/limit; its Active and Total Revenue cards were computed from only the currently loaded page, and revenue was combined without currency separation. PR #239 now adds `/customers/summary`, returns full business counts and completed customer-linked revenue grouped by currency, and adds 20-row paging. Customer creation invalidates the summary cache. Confirm the generated API client accepts page/limit and test search/filter/page navigation after exact-head CI.

## Inventory product editing — 2 December 2026

- Added a manager-only, tenant-scoped PATCH for editing product name, SKU, category, unit, reorder threshold, buying cost and selling price.
- Quantity is intentionally excluded from the update payload and must continue through stock movement adjustments, preserving the movement ledger. Currency is immutable after product creation so historic stock value is not silently reinterpreted.
- The inventory screen exposes edit controls on mobile and desktop. Duplicate SKU conflicts and two-decimal monetary precision are validated. PostgreSQL acceptance covers quantity preservation, role restrictions and cross-business isolation.
- Implementation branch: `feat/inventory-product-editing-current-main-20261202`; PR and exact-head CI pending. No production changes or deployment have occurred.

## Virtual Assistant visible online duration — 2 December 2026

- Extends explicit work sessions with `online_seconds`, accumulated only across short (maximum 20-second) visible-tab heartbeat gaps. The global heartbeat component runs across authenticated Kaira app pages, not only the Work Time page, and pauses when the browser tab becomes hidden.
- The manager presence panel displays session elapsed time separately from accumulated visible online time. The 90-second freshness window controls Online/Away status; long heartbeat gaps do not add online seconds. Starting/stopping the timer remains user-controlled. No screenshots, keystrokes, camera, microphone, browser history or covert monitoring.
- Adds migration `0029_work_time_online_seconds.sql`, heartbeat/pause accumulation logic and PostgreSQL route acceptance coverage. Existing sessions start with 0 accumulated online seconds; historical hours are not guessed or backfilled.
- Branch `feat/virtual-assistant-online-duration-current-main-20261202`; exact-head CI/review pending. No production migration or deployment yet.

## Work-time history online-hours display — 2 December 2026

- The Work Time history now displays elapsed session duration and accumulated visible online duration as separate values for each time entry. Staff see their own entries; owner/admin/manager views use the existing business-scoped endpoint and can review team entries.
- This is a presentation-only follow-up to PR #254; no schema or API changes. Branch `feat/work-time-history-online-hours-20261202`; CI/review pending.


## Live branding browser-smoke correction — 2 December 2026

- The post-merge live browser run against main `49d8e2d076ecfc0c16c5f815dd88f549a1a92b94` verified the deployed official PNG asset, splash bundle, PWA manifest/service worker and generated hero assets, then exposed a brittle assertion: Chromium resolved `img.currentSrc` to `/kaira-logo.png` without the historical cache-busting query string.
- Corrected the smoke to assert the stable `/kaira-logo.png` pathname. The independent cache-busted public-asset fetch, PNG signature/dimension checks, browser pixel/layout checks, splash/onboarding checks and runtime-error checks remain intact.
- This is test-only plus documentation; no application runtime, production schema/data, secrets or Render configuration changed. A fresh exact-head CI run and live browser smoke are required before merge/production verification.


## Live branding smoke primary-logo selector correction — 3 December 2026

- After the cache-safe URL correction merged as `4d4adfdf96dab00e116c76bd8cdfee4aa4287e47`, the live browser test reached the current splash bundle and verified the official PNG, PWA contract and hero assets. It then selected the first visible `img[alt="Kaira Africa"]` in the document, which measured 36×36 rather than the intended 220×220 primary splash logo.
- Added explicit `data-kaira-branding="splash"` and `data-kaira-branding="onboarding"` hooks to the primary logo containers and scoped browser assertions to those elements. The 100×50 minimum remains unchanged; the test measures the intended primary logos rather than an unrelated compact logo.
- Test selectors and stable DOM hooks only; no production data/schema changes. Exact-head CI and a fresh live browser smoke are required before merge.

## Customer spend precision hardening — 3 December 2026

- Customer profile spend is returned as exact PostgreSQL BIGINT minor-unit decimal strings, grouped by currency and limited to completed payment transactions for the authenticated business/customer. The browser formats the integer minor units with BigInt rather than converting monetary totals to JavaScript Number.
- Added a PostgreSQL-backed acceptance test using a value larger than Number.MAX_SAFE_INTEGER to guard against silent rounding. No schema migration or production data change is required.
- Follow-up branch `fix/customer-spend-bigint-precision-20261203`; validation and review pending. The earlier PR #255 is not merged; this is a fresh implementation based on current main.


## Live browser smoke navigation correction — 3 December 2026

- The post-merge run on `9385dd60323dadc863e48347d1b41c4b8809782d` passed splash/onboarding branding, PWA assets, PIN setup/update, CRM customer/profile/photo/activity/CSV flows, inventory create/photo/stock movement/currency, mobile navigation/layout, and dashboard analytics-period checks.
- It then failed only in the final protected-dashboard reload assertion because the test reused a page that had intentionally completed the registration flow on `/business-onboarding`; that page correctly had no `/dashboard` anchor. The failure was in test navigation, not an application runtime assertion.
- The smoke now explicitly opens the intercepted PIN login route again, signs in with the visual fixture, confirms the protected dashboard/profile link, and only then performs the full-page reload-to-PIN assertion. It does not use a production account or write production data.
- This is test-only plus documentation. Require exact-head Backend CI, Work Management Build Checks and a fresh main-triggered live browser run before considering the smoke green.


## Continuation — exact Render commit synchronization, 3 December 2026

- PR #252 was not merged because its base was stale and GitHub marked it unmergeable. Its useful deployment-synchronization change has been ported to branch `fix/live-smoke-exact-render-commit-current-main-20261203`, based on current main `2982c6711ebc918f20304b9c284953eeef4376e0`.
- The live smoke workflow passes `github.sha` as `KAIRA_EXPECTED_COMMIT`. Vite emits `/kaira-build.json` with only Render's `RENDER_GIT_COMMIT`; the browser smoke waits up to ten minutes for an exact SHA match before any visual checks and logs `EXACT RENDER COMMIT VERIFIED` on success.
- This is a public commit marker, not runtime configuration or a secret. No production data, schema, auth or Render settings are changed. Keep the PR open until exact-head CI passes; after merge, require the live log marker before treating browser checks as evidence for that commit.


## Continuation — live smoke fixture follow-up, 3 December 2026

- PR #262 is merged and both Render services are live on `2982c6711ebc918f20304b9c284953eeef4376e0`. The post-merge browser run verified the returning-user PIN reauthentication and protected-dashboard reload, as well as CRM, inventory, mobile navigation/layout, dashboard analytics-period and CSV flows.
- The final strict fixture assertion exposed newly mounted read-only app-shell requests (work-time entries, team/invitations, customer summary, investment/savings, reports, activity, AI insights and notification preferences). PR #263 now supplies deterministic empty responses for these known GET-only endpoints. Unknown endpoints and unhandled mutations remain test failures.
- PR #263 also ports exact Render commit synchronization from stale PR #252. Keep PR #263 open until its exact-head CI passes; require the next main-triggered live smoke to log `EXACT RENDER COMMIT VERIFIED` and complete all browser checks.


## Verified release and security reconciliation — 2026-12-03

- Latest main: `871410bae55a675b7fade000ee4eeb5fd40dfcfd` (PR #264, investment create-action selector correction). Frontend and API Render deployments were both confirmed live on this exact commit.
- Main Backend CI run `47141947114` completed successfully: typecheck/build/test and Docker build jobs passed. Main live browser smoke run `47141947203` completed successfully. The smoke verified splash/onboarding branding, PIN and returning-user lock, CRM create/search/edit/photo/activity/CSV fixture flows, inventory and stock-movement fixture flows, profile/PIN UI, dashboard period control, transaction CSV export, PWA registration/install UI and mobile navigation/layout.
- Browser smoke uses deterministic fixtures for business records. It does not establish authenticated production customer CRUD, tenant isolation, real private-storage upload, real financial writes, real SMS/email delivery, or a real user's spend totals. Authenticated customer/financial E2E remains NOT VERIFIED.
- PR #261's customer spend-summary correction is already in current main; totals are grouped by currency and minor-unit arithmetic uses BigInt. Continue to require real authenticated verification before marking CRM financial behavior complete.
- **Authentication security release blocker:** current main's OTP response still gates development OTP disclosure on the production-mode flag. The hosted API was previously observed logging `NODE_ENV=development`; therefore the Render-hosted runtime may expose `devOtp` in its OTP response while using mock SMS. Treat this as a security issue, not an acceptable production behavior. PR #238 contains the hosted-runtime guard, OTP secret requirement, mock-SMS fail-closed behavior, and safe SMTP failure handling; its exact-head CI passed on its old base, but it is not rebased on current main and must not be merged as-is.
- PR #238 intentionally makes hosted OTP requests fail closed while SMS remains mock. Do not deploy that behavior until real Twilio credentials/provider configuration and required OTP secret are verified in Render, and SMTP is verified before relying on email flows. Never log or copy secret values. Keep this release blocker visible; do not claim SMS/email are live.
- Do not probe OTP by creating production OTP rows or sending test messages without an authorized controlled test account. No production records or environment variables were changed during this audit.
- Next engineering sequence: (1) rebase and review hosted-auth safeguards against current main, preserving meeting/task reminder schedulers; (2) coordinate real SMS/OTP and SMTP configuration before release; (3) add exact-current-main regression tests proving hosted runtime never returns development tokens and mock delivery fails closed; (4) continue authenticated CRM/inventory/finance verification with a controlled account or isolated test environment; (5) maintain mobile and desktop responsive QA.


## 2026-12-22 continuation — Data Intelligence desktop gate

- PR #278 (`feat: make data analysis workspaces desktop-only`) merged to main as `062606106dfb30b7b8db27f753dcebc3e1ccd8b2`.
- Exact-head CI passed: `typecheck-and-build`, `install-typecheck-build-test` (including typecheck, frontend/API build, fresh PostgreSQL migration validation, API acceptance tests and `/health` boot), and `docker-build`.
- Render frontend deployment `dep-dclfev0u01pc73drqclg` reached LIVE on the exact merge SHA. API code and database schema were unchanged; no API redeploy or migration was required for this frontend-only release.
- Routes gated below 1024 CSS px: `/data-intelligence`, `/analytics`, `/reports`, and `/ai-reports`. A friendly mobile message explains the desktop/laptop requirement and preserves access to other Kaira features. The analysis component is not mounted below the breakpoint, so its queries do not run on narrow screens. Viewport width is used rather than hardware detection.
- Still required: signed-in browser validation at mobile and desktop widths and physical-device confirmation. Do not mark those as passed based on CI/deployment.
- Phase 2 discovery: no existing generic data-import module or CSV/XLSX parser dependency was found in the inspected frontend/API packages. Existing CRM CSV functionality is export-only. Existing import scope should therefore be designed as a separate, business-scoped, staged workflow rather than writing uploaded rows directly into production finance/CRM tables.
- Current source models inspected: transactions store currency and integer minor units with a business-scoped unique reference; customers are business-scoped with optional profile JSON; ledger rows store minor units/currency/date; inventory products have business-scoped unique SKU and minor-unit cost/prices. API auth resolves server-side session and business membership; routes call `requireBusiness` and filter by `businessId`. Preserve these boundaries.
- No new import schema, storage bucket, parser dependency, or production data was added during this discovery. Before adding a staging table/storage path, inspect exact migration/RLS and API service-role patterns and use isolated tests; never expose or accept client-supplied business IDs.


## 2026-12-24 user clarification — correct mobile desktop-workspace notice target

- The user clarified that the requested branding change belongs inside the mobile-only desktop-workspace notice rendered by `DesktopOnlyNotice` in `artifacts/kaira-africa/src/App.tsx`, not in the real desktop analytics dashboard (`DataIntelligencePage.tsx`) or the main business dashboard.
- The intended improvement is a larger branded Kaira Africa computer/monitor illustration within the existing notice panel, with the official Kaira logo/brand visible on the monitor and small illustrative chart previews. Preserve the existing desktop-only gate and courteous explanation; do not change the main desktop dashboard, business records or analytics data.
- Branch `fix/branded-mobile-desktop-workspace-notice` adds this targeted UI revision. It uses the shared `KairaLogo` component and CSS-rendered illustrative chart panels; the mock screen is decorative and must not imply that sample figures are live business data.
- Required before release: exact-head frontend typecheck/build, full backend/workspace validation and Docker build; then merge only if required checks pass and verify Render frontend deployment on the exact merge SHA. User must confirm the updated mobile notice on their Android device. Do not claim physical-device verification before that.
- The screenshot confirms that the user is seeing the mobile notice at the expected narrow viewport. The previous revision only showed a small upload icon; the new change targets that exact card.

## Statistical collection, demographics and quality-control roadmap request — 2026-12-24

The user also requested a comprehensive statistical data collection and analysis system with demographic data, sample design, data-quality control, analytics and quality predictions. The existing documentation identifies Data Intelligence Phase 1 and Phase 2 discovery but does not clearly establish a numbered Phase 3. Record the request as a proposed statistical-analysis workstream after the safe staged-import foundation; confirm exact phase numbering against the roadmap before implementation.

Planned capabilities: configurable demographic variables with privacy/minimization safeguards; target population and sampling-frame design; sample-size/method/strata/weight/non-response metadata; collection instruments and source metadata; rule-based validation for missing, invalid, duplicate, inconsistent, outlier and coverage issues; quality scoring across completeness, validity, uniqueness, consistency, timeliness, accuracy/verification and representativeness; exception assignment/resolution and immutable audit history; descriptive/cross-tab analysis, appropriate confidence intervals, trend/control charts, anomaly detection and validated forecasts with uncertainty/assumptions. Workflow should preserve raw source data and require review/approval before analysis publication. Keep the system tenant-scoped and role-protected; avoid unnecessary sensitive demographic collection and guard against re-identification. This is a roadmap requirement only; no statistical collection or predictive feature is implemented yet.


## Sequential Data Intelligence phase tracker — 2026-12-24

The authoritative phase order is now documented in `docs/engineering/DATA-INTELLIGENCE-PHASE-ROADMAP.md` and linked from FEATURE_AUDIT.md:
- Phase 1 — read-only Data Intelligence foundation and desktop-only access policy: implemented/deployed. The mobile notice visual correction is pending PR #282 release and user device acceptance.
- Phase 2 — safe staged data import foundation: next active phase after PR #282 is complete. Discovery is complete; implementation is not started.
- Phase 3 — statistical data collection, privacy-conscious demographics, sampling design, quality scoring/control workflow, statistical analysis and qualified predictive quality-control: user-requested and recorded, not implemented. Start only after Phase 2 exit gate.
- Phase 4 — reconciliation, audit exceptions and approved reporting/publication: planned; start only after Phase 3 exit gate.

Continue one phase at a time. A phase exits only after implementation, tests, exact-head CI, security/tenant checks, docs and applicable Render exact-SHA verification. Never claim physical device acceptance without the user confirming it. Do not mix statistical Phase 3 implementation into Phase 2 import work.


## 2026-12-24 — User-approved six-phase Data Intelligence roadmap and release status

The user clarified the intended roadmap and explicitly provided the Phase 3–6 scope. The six-phase tracker in `docs/engineering/DATA-INTELLIGENCE-PHASE-ROADMAP.md` is authoritative and supersedes earlier provisional four-phase wording or tentative Phase 3 names.

| Phase | Agreed scope | Status |
|---|---|---|
| 1 — Data Intelligence foundation | Protected read-only analytics and desktop access policy | Implemented/deployed; mobile notice visual correction merged, Render verification pending |
| 2 — Safe staged data import foundation | Secure upload/preview, column mapping, row validation, duplicate/conflict detection, tenant staging, explicit approval | **Next; discovery complete, implementation not started** |
| 3 — Advanced statistical analysis | Descriptive statistics, variance, correlation, regression, trends, forecasting; demographic analysis/collection, sampling design and statistical data-quality checks support this phase | Planned |
| 4 — Audit and reconciliation | Transaction checks, duplicate detection, financial reconciliation, audit trails, risk flags | Planned |
| 5 — Reporting and intelligence | PDF/Excel reports, interactive charts, AI-assisted explanations, business recommendations | Planned |
| 6 — Quality assurance and deployment | Tenant isolation, financial accuracy, permissions, mobile/desktop layouts, migrations, full QA and production deployment | Planned |

User requires strict phase-by-phase execution: close the current phase's implementation, tests, documentation and deployment/acceptance gate before beginning the next. Do not skip ahead or blend phase scopes. Keep progress updated in this roadmap and feature audit.

### Mobile desktop-workspace notice correction
- PR #282 merged successfully as `47a58625c4f23b1de7eebc67b3d3073abe20abe5`.
- Exact-head typecheck/build, full workspace/API/database validation and Docker build all passed.
- Render frontend deployment `dep-dcmd0qrl550s73c5g0q0` was observed in `build_in_progress` on exact merge SHA at the last check. Do not tell the user it is live until a fresh Render check reports LIVE on that exact SHA.
- This change updates only the mobile instruction card with official Kaira branding and a larger decorative desktop monitor/chart preview. It must not alter the real desktop analytics dashboard, main dashboard or business records.
- User still needs to confirm the notice on their Android device after release.


## 2026-12-24 — Phase 2 implementation handover

- User approved Phase 2 and requires strict phase-by-phase completion, deployment and their acceptance before Phase 3. Keep memory and the six-phase roadmap current.
- PR #283 (six-phase plan) merged to main as `119aa17a968a1c5351fffef1f1e4e0bc2e810d6f`.
- Active Phase 2 branch: `feat/phase-2-safe-staged-data-import`. Work includes staging schema/migration, CSV parser, API, tests, OpenAPI contract and frontend import page. No PR yet; no deployment.
- Supported initial targets: CRM customers and inventory products. Transactions/ledger are excluded from Phase 2 commit pending Phase 4 reconciliation safeguards.
- Safety model: 1 MB CSV/5,000 rows/100 columns; staged source rows; explicit field mapping; row-level validation and duplicate detection; server-derived business scope; owner/admin commit only; transactional commit with replay protection; activity log. No production write before explicit confirmation.
- Tests added: parser unit coverage and PostgreSQL route acceptance for staged-only preview, cross-business 404, invalid/duplicate row handling, explicit commit and replay rejection. Need run exact-head CI and inspect failures before merge.
- Phase 2 exit gate remains: migration passes fresh PostgreSQL, route/parser tests and tenant isolation pass, full workspace typecheck/build and Docker pass, frontend/API deploy verified on exact merge SHA, authenticated smoke confirms actual flow, and user accepts. Do not begin Phase 3 early.


## 2026-12-24 — Phase 2 deployment handover

- PR #284 merged to main: `913e4eaf1aa649dfced55b9b01a180f0628eeb30`.
- Exact-head checks passed: typecheck/build, full backend/workspace validation including fresh PostgreSQL migration and import acceptance tests, and Docker build.
- Render frontend `dep-dcmdbbjl550s73c5u9u0` LIVE on merge SHA.
- Render API `dep-dcmdbbjl550s73c5u9gg` LIVE on merge SHA.
- API logs: migration 0030 applied successfully; server listening; Redis connected; /ready returned 200.
- Live import page: `https://kaira-africa-frontend.onrender.com/data-imports`.
- User acceptance is pending. Assistant has not authenticated into the user's account or performed a real customer-device browser test. User must sign in on desktop/laptop, test a small CSV in preview/mapping/validation and, only if intended, confirm import. Do not begin Phase 3 until user accepts Phase 2.
- Phase 2 initial import targets are CRM customers and inventory products; transactions and ledger remain deferred to Phase 4 reconciliation safeguards.


## 2026-12-24 — Phase 3 implementation started

The user explicitly authorized proceeding to Phase 3 while deferring their Phase 2 laptop walkthrough until later (temporary internet access constraint). Phase 2 remains deployed and technically validated; hands-on user acceptance is pending, not claimed. Phase 3 active branch: `feat/phase-3-advanced-statistical-analysis`. Initial backend statistical analysis endpoint and test foundation added for descriptive summaries, sample variance/standard deviation, linear trend projections, amount/count correlation, privacy-suppressed optional CRM demographic distributions, and CRM field completeness. Work remains in progress; complete diagnostics, backtesting/uncertainty, sampling and quality-control capabilities, frontend UI, tests, CI and deployment before closing Phase 3.


## 2026-12-24 — Dropdown, statistics navigation and temporary OTP-free signup

- PR #288 merged to main as `fe9467fc26b48f171204e69cc974f8843bb1d9c8`. Exact-head frontend typecheck/build, backend/workspace validation and Docker passed. Render frontend `dep-dcmfb7q9lscs73f4np40` and API `dep-dcmfb7q9lscs73f4nom0` are LIVE on the exact merge SHA.
- Currency picker Radix select menus now use a bounded, independently scrollable option viewport with touch scrolling and an elevated overlay layer. Android real-device scrolling still requires user confirmation.
- Added desktop-protected `/statistical-analysis` page and direct hamburger menu item under DATA & FINANCE. Existing Data Intelligence page retains its Phase 3 analysis panel.
- PR #289 `feat/temporary-otp-free-registration` is open and exact-head CI is pending. New phone numbers use a rate-limited no-OTP registration endpoint, then proceed directly to Full Name and mandatory Argon2id PIN setup. New records have `phone_verified_at = NULL`; migration 0032 backfills existing accounts as verified.
- Security boundary: endpoint rejects every existing phone identity; unique DB constraint closes concurrent registration races. Existing PIN users go to PIN login. Existing accounts without a PIN retain OTP recovery so they are not locked out. OTP requests for unknown/unregistered numbers return 410, preventing the old OTP route from bypassing the new signup flow. Admin auth remains separate.
- Temporary trade-off: a new account's phone ownership is not proven until SMS verification is restored. Do not describe the phone as verified. Review exact-head CI and migration tests before merge/deploy. Do not proceed to Phase 4 until PR #289 is validated and deployed.

- PR #289 now also includes international phone support: Gambia is preselected, other countries are alphabetical, country selection controls calling code and national digit validation, and PIN login shares the same country picker. The list aligns with countries represented in the currency registry, including Sierra Leone, Nigeria, US and Canada. API normalization supports international E.164 identities while retaining the existing phone-country-code and phone-number unique index.


## 2026-12-24 — Landscape WhatsApp social preview

- User uploaded the generated 1200×630 landscape banner to the repository root as `kaira-africa-social-preview-1200x630-1.png` (main upload commit `8068f866af8a94658285b8af70c80eda06025cb8`).
- The image is being promoted into the frontend public assets as `artifacts/kaira-africa/public/kaira-social-preview.png`; app logo/PWA assets remain unchanged.
- Social metadata will point og:image, og:image:secure_url and twitter:image to `https://kaira-africa-frontend.onrender.com/kaira-social-preview.png`, with explicit 1200×630 dimensions and descriptive alt text.
- Local PWA verifier and live branding smoke test now validate the exact landscape URL, PNG signature, and 1200×630 dimensions. Await exact-head CI and Render frontend deployment verification before declaring complete.


## 2026-12-24 — WhatsApp JPEG social-preview correction

- User uploaded the optimized 1200×630 JPEG to `artifacts/kaira-africa/public/kaira-social-preview-1200x630.jpg` (161,888 bytes; JPEG SOI signature verified).
- Root cause found after WhatsApp test: deployed HTML still advertised the previous PNG URL and `image/png`, so WhatsApp was not being directed to the new JPEG.
- Branch `fix/whatsapp-jpeg-social-preview` switches og:image, og:image:secure_url and twitter:image to `https://kaira-africa-frontend.onrender.com/kaira-social-preview-1200x630.jpg`, and declares `image/jpeg` with 1200×630 dimensions.
- Local PWA verification and live branding smoke test now validate JPEG signature and parse JPEG frame dimensions; app logo, manifest icons, splash and service-worker behavior remain unchanged.
- Await exact-head CI, merge and Render verification; then retest WhatsApp unfurling.


## Continuation checkpoint — 24 December 2026 (PR #305 release / Phase 3 forecast validation)

- PR #305 “Add reproducibility metadata to statistical analysis” merged to main as `74aa1649696c4f20c17c09626d3e5f1682b79722`.
- PR #305 exact-head checks passed on `88ae8cbcef87165ec4d9564998b64487f1a86cf0`: workspace typecheck/build; backend typechecks/builds/tests; fresh PostgreSQL migration validation; PostgreSQL-backed statistical-analysis acceptance tests; built API health; production Docker image build.
- Render frontend `dep-dcmk1sp5efls73b3t110` and API `dep-dcmk1sp5efls73b3t0eg` are both LIVE on the exact merge SHA. API startup confirmed migrations applied, Redis connected and `/ready` HTTP 200.
- Post-merge checks passed: Backend CI run `51619751780` including Docker build; Live API Access-Control Smoke Test `51619751744` verified anonymous business-data reads are rejected; Live Kaira Branding Smoke Test `51619752011` passed against the deployed frontend.
- PR #305 adds method version `kaira-statistics-1.3`, UTC date/filter/currency methodology, business-scoped customer/transaction record-count and latest-created-at watermarks, and a SHA-256 signature over deterministic aggregate analysis output and those watermarks. The signature is explicitly not an atomic database snapshot or checksum of individual source rows. No schema migration, CRM write or financial write was introduced.
- Phase 3 forecast review found that expanding-window one-step-ahead backtesting reported trend MAE/MAPE but did not compare the trend against a naïve last-observed-month baseline. PR #306 is open: https://github.com/RoyalFinTech/Kaira-Africa/pull/306, branch `feat/phase-3-forecast-baseline-validation`, current head `fcac0995ccf349209c00e714228ae07f350b3939`. It adds same-holdout naïve MAE, percentage MAE change versus baseline, UI disclosure and deterministic synthetic tests. Exact-head CI is pending; do not merge until frontend/backend checks, PostgreSQL acceptance tests and Docker pass on the final head.
- Forecast interpretation remains limited: three-step linear extrapolation, approximate finite-df Student-t prediction intervals, and diagnostic—not certification—of residual assumptions. Backtest comparison is one-step-ahead expanding-window, not evidence of future performance. Negative change versus naïve means the trend model performed worse; zero baseline MAE makes percentage comparison unavailable.
- Phase 3 remains IN PROGRESS. Remaining exit work includes diagnostics and forecast backtesting review, reproducibility/sampling methodology, synthetic/reference and edge-case coverage, tenant/privacy verification, UI/documentation and final exact-head CI/deployment. Phase 4 Audit and Reconciliation remains PLANNED and must not start until Phase 3 exit criteria are satisfied.
- Phase 2 Safe Data Imports remains deployed and technically validated, but the user's authenticated desktop acceptance is explicitly deferred until laptop internet is available; it is not marked user-accepted.


## Continuation checkpoint — 24 December 2026 (Phase 3 closeout / Phase 4 start)

- PR #306 passed exact-head Work Management Build Checks and Backend CI on head da0a58ca6055d8fcc31b693d688e95a2cac34258: workspace typecheck/build/API tests; shared/API/frontend typechecks; frontend/API builds; fresh PostgreSQL migration validation; PostgreSQL-backed acceptance tests; built-server health; production Docker image build.
- PR #306 merged as main commit 41fb31484c9a67c354386b21660ad1ba12171c2b.
- Render frontend deployment dep-dcmk6ms9v7es738gc1f0 and API deployment dep-dcmk6ms9v7es738gc160 both reached LIVE on exact SHA 41fb31484c9a67c354386b21660ad1ba12171c2b. Render API deployment event reports build and deploy succeeded.
- Phase 3 technical review confirmed descriptive/sample statistics, pairwise correlation, linear regression, Durbin–Watson residual screening, approximate three-step linear forecasts with finite-df Student-t prediction intervals, expanding-window one-step trend-vs-naïve baseline MAE backtesting, descriptive seasonality requiring 24 monthly observations, CRM missingness/duplicate/email/IQR quality flags, tenant-scoped acceptance tests, demographic small-cell suppression, currency separation, source watermarks and qualified aggregate SHA-256 reproducibility signature.
- Sampling provenance is explicitly a descriptive extract of all CRM customer records currently stored for the business, not a probability sample; target population is not independently defined and missing CRM entry/non-response may bias coverage. Forecast residual assumptions are not certified; seasonality is not a significance test; approximate intervals and backtesting limitations are disclosed.
- Phase 3 technical exit gate is CLOSED. Phase 4 Audit and Reconciliation is ACTIVE following the user's explicit instruction to finish Phase 3 technical work and begin Phase 4 immediately. Phases 2 and 3 authenticated desktop/mobile user acceptance remain pending until the user can test on their laptop/device; do not label them accepted.
- Phase 4 starts with read-only audit design and implementation: inventory transaction/ledger source fields and state transitions, define reconciliation keys and exact minor-unit/currency matching, design duplicate false-positive controls, tenant/role isolation, immutable audit events, exception review/resolution workflow, and PostgreSQL acceptance coverage. No silent source financial writes; correction actions must be separately authorized and traceable.


## 24 December 2026 — Phase 4 first implementation slice

- Phase 4 is active. Branch `feat/phase-4-readonly-financial-integrity` starts from current main `906dd6b321fcc09360265e29107c475aeb0d3d61`.
- Initial API route: owner/admin-only `GET /api/audit-reconciliation/integrity`; business ID is derived from the authenticated user. Read-only transaction and daily-ledger scans; no writes or migration.
- Report includes per-currency exact minor-unit totals, record counts, basic malformed amount/reference/description indicators, and conservative duplicate-payment review candidates.
- Candidate key requires same customer, currency, exact amount, transaction type and payment method, with records within 24 hours. These are review prompts only, never automatic duplicate decisions.
- Reconciliation is explicitly `not_linked`: daily ledger has no transaction ID/reference FK. Never match by amount/date alone.
- Added pure unit tests for duplicate safeguards, exclusion conditions, currency separation and integrity exceptions. Exact-head CI, PostgreSQL-backed route/tenant authorization tests, Docker and deployment have not yet been verified. No merge/deploy claim.
- Next: run exact-head checks; add PostgreSQL-backed authorization and tenant-isolation coverage if existing test harness supports it; resolve any CI failures before opening/merging PR. Then proceed to explicit reviewed link schema and formal append-only audit event store.


## Phase 4 PR #308 validation update — 24 December 2026

- Exact final PR head at this validation: `9d4c42c47a3dd41204dfe2ba13c88e952533f2f0`.
- Backend CI run `51627355343` passed: shared/API/frontend typechecks, frontend and API builds, fresh PostgreSQL migration validation, API unit and PostgreSQL-backed acceptance tests, built API health check, and production Docker image build.
- Work Management Build Checks run `51627355288` passed: workspace typecheck/build and API tests.
- The PostgreSQL route test exercises anonymous 401, staff 403, owner access, tenant-isolated transaction/ledger totals and duplicate candidate references, plus explicit no-write/no-link safeguards.
- PR #308 remains OPEN and unmerged. Render deployment verification is intentionally deferred until after merge; no production financial data or source records have been changed.
- The earlier pending-CI statements in this checkpoint are superseded by this validation update. Continue to require merge and exact-SHA Render verification as separate gates.


## Release checkpoint — Phase 4 closed / Phase 5 activated (24 December 2026)

- PR #315, “Add immutable reconciliation snapshots and Phase 4 risk review UI”, merged with an exact-head SHA guard. PR head: `3f63a5aa08ce1b1b1920c3a27844d9048ab74058`. Squash merge and current main at release: `99b473a3e921718a3c1be26f851c485fd7e3d8f4`.
- Exact-head Backend CI run `51637466716` passed, including shared/API/frontend typechecks, frontend and API builds, fresh PostgreSQL migration validation, PostgreSQL-backed acceptance tests, built API health and production Docker image build. Work Management Build Checks run `51637466513` passed.
- Render frontend deployment `dep-dcmlorjl550s73cio7jg` is LIVE on exact SHA `99b473a3e921718a3c1be26f851c485fd7e3d8f4`. Render API deployment `dep-dcmlorjl550s73cio730` is LIVE on the same exact SHA; API startup/request logs show `/ready` returning HTTP 200.
- PR #315 adds owner/admin-only, tenant-scoped explainable risk indicators; immutable reconciliation run snapshots and retrieval; REPEATABLE READ consistency; atomic snapshot/audit-event creation; risk review UI; and exception-case creation, notes, workflow progression and final decisions. The case creator cannot approve or dismiss their own case; a different owner/admin reviewer is required.
- Risk indicators are heuristic review prompts, not fraud findings. Currencies remain separate; exact minor units are preserved. No automated correction or source transaction/ledger mutation is introduced. Existing append-only database enforcement is reused; no new migration was required.
- **Phase 4 technical exit gate: CLOSED** after exact-head CI, PostgreSQL tenant/role/immutability and financial acceptance coverage, Docker, merge and both exact-SHA Render deployments were verified.
- **Hands-on acceptance remains separate:** an authenticated owner/admin browser walkthrough of the Phase 4 reconciliation, risk and case-review UI has not yet been performed. Phase 2 and Phase 3 user/device acceptance also remain deferred until the user can test on their laptop/device. Do not label these user-accepted.
- **Phase 5 — Reporting and intelligence: ACTIVE (planning/design gate).** Next implementation should deliver business-scoped PDF/Excel reports, interactive charts, report filters/date ranges/currency separation, source/methodology and watermark disclosures, and grounded AI-assisted explanations/business recommendations with explicit evidence and uncertainty. Export and reporting must respect tenant/role permissions, exact minor-unit arithmetic, privacy suppression and auditability. AI must not invent facts or silently change records. Begin with a scoped design and acceptance tests; do not claim features before implementation and deployment.
- Keep the six-phase roadmap authoritative. Phase 6 remains the final integrated QA/deployment-hardening phase. Do not confuse technical implementation closure with user acceptance.



## Current continuation checkpoint — 24 December 2026 (Phase 5 design)

- Current main verified after PR #316: `552d4e888bcc798132927160596015176af2bace`.
- Phase 4 is technically closed and deployed; owner/admin authenticated UI walkthrough remains pending. Phase 2 and Phase 3 user/device acceptance also remain deferred.
- Phase 5 Reporting and Intelligence is active. Repository inspection found existing `/reports` list/generate summary endpoints and a Reports page, but no real export pipeline: report `downloadUrl` remains null and the UI disables export. Existing analytics have period-based aggregates; some financial aggregates are explicitly GMD-only. Do not label summary persistence as PDF/Excel export.
- Read `docs/engineering/PHASE-5-REPORTING-INTELLIGENCE-DESIGN.md` before implementing. First code slice should add explicit date-range/timezone/currency-aware report definitions and tests, then produce real PDF/Excel artifacts with tenant-scoped access and audited downloads. Keep cross-currency totals separate and financial values exact in minor units.
- AI explanations are advisory and must be generated from the same displayed, provenance-bearing report snapshot; no fabricated data, sensitive row-level disclosure or financial writes.


## Phase 5 continuation checkpoint — 24 December 2026 (PR #322)

- PR #322, “feat: expand advanced statistical methods and worksheet exports”, merged to main as `095a5d753291fc4ec226f48a75800e3587fc7f85`. Exact PR head was `d9e0adc049c0fdd8534af1d2e6f7e7f98e51059c`; base was `f7bfdb3a0b3bfb7a25258fd685d79b301219cc0b`.
- The first exact-head CI attempt failed on a recursive TypeScript return-type inference error and an observation parser regex bug. Both were fixed in the final PR commit. Final exact-head Work Management Build Checks run `51680566358` and Backend CI run `51680566325` passed. Backend CI included shared/API/frontend typechecks, frontend/API builds, fresh PostgreSQL migration validation, API unit and PostgreSQL-backed acceptance tests, built API health and production Docker image build.
- Render frontend deployment `dep-dcmq3bom7kps73fgu33g` and API deployment `dep-dcmq3bom7kps73fgu2m0` were created for the exact merge SHA. At the time of this checkpoint both were still `build_in_progress`; do not mark the release LIVE until each deployment reports LIVE on the exact SHA.
- Delivered in the Advanced Statistical Analysis workspace: descriptive skewness and excess kurtosis (population-moment estimates, not bias-corrected); grouped frequency summaries; standard normal cumulative probability; cumulative binomial probability with boundary handling; Welch two-sample t-test; chi-square goodness-of-fit; one-way ANOVA; Pp/Ppk using overall sample variation; and XLSX calculation-result worksheet export.
- These are manual sample calculations and advisory statistics. Assumptions are disclosed; no customer, transaction or ledger records are changed. Print currently invokes the browser's page print and is not yet a dedicated worksheet-only print layout.
- **Remaining Phase 5 work:** X-bar/R and X-bar/S subgroup control charts with subgroup tables, centre/warning/control limits, signal detection and investigation prompts; dedicated worksheet print styling; evidence-grounded explanations; interactive report drill-downs; integrated QA. Control-chart signals must be described as investigation prompts, not confirmed causes.
- Phase 5 remains ACTIVE. Phase 6 remains the final integrated QA/release-hardening phase. Phase 2/3 user/device acceptance and Phase 4 authenticated owner/admin UI acceptance remain pending; automated CI and deployment do not imply user acceptance.


## Phase 5 continuation checkpoint — 24 December 2026 (PRs #319–#326)

- Main baseline: `0b4920bea77bf4e24ca5e2c9f4aa13bf76384603` (PR #326, subgroup chart exports and control-zone visualization).
- PR #319 delivered private on-demand PDF/XLSX exports for statistical analysis and summary reports, timezone/date/currency filters in statistical analysis, demographic/completeness charts, and timezone-aware half-open date filtering. Statistical/SPC exports contain analysis tables and chart series; the Reports page export remains a summary-metadata document, not a complete source-domain report export.
- PR #320 delivered saved report definitions and append-only export-generation history (migration 0036). Definition creation/archive is owner/admin-only; listing is authenticated and business-scoped. Full report sharing and independent view/export/download permission controls remain to be implemented and tested.
- PR #321 delivered descriptive, probability, capability and Pareto calculation tools. PR #322 added skewness/kurtosis, grouped frequencies, cumulative normal/binomial probabilities, Welch t-test, chi-square goodness-of-fit, one-way ANOVA, Pp/Ppk and calculation worksheet XLSX export.
- PR #324 delivered X-bar/R and X-bar/S subgroup control charts with subgroup tables, control/warning limits and investigation signals. PR #325 delivered isolated worksheet print styling. PR #326 delivered subgroup PDF/XLSX exports, symmetric five-zone visual classification, stricter subgroup parsing and corrected one-based signal indexes.
- Exact-head Work Management Build Checks and Backend CI passed for PR #326, including typechecks, frontend/API builds, fresh PostgreSQL migration validation, PostgreSQL-backed tests, built API health and production Docker image verification.
- Render frontend deployment `dep-dcmqf75ckfvc73856910` is LIVE on exact SHA `0b4920bea77bf4e24ca5e2c9f4aa13bf76384603`. API deployment `dep-dcmqf75ckfvc738568jg` build succeeded; logs show migrations applied successfully, server listening and Redis connected, but Render still reported `update_in_progress` at this checkpoint. Do not mark the API deployment fully LIVE until Render confirms the exact-SHA deploy has ended successfully and readiness is verified.
- Current Reports page catalogue contains revenue, transaction, customer, activity and team cards. Generate persists aggregate summary records; its PDF/XLSX buttons export the summary metadata currently available, not complete source rows or chart-rich domain reports. Statistical/SPC workspaces have the richer report exports. Existing AI Reports page shows live analytics and existing AI/rule-based insights; it is not yet the Phase 5E narrative bound to an immutable generated report snapshot and provenance.
- **Remaining Phase 5 work:** complete report catalogue/filter/source coverage across approved domains; report snapshot consistency and chart/table drill-downs using the same normalized filter contract; explicit report regeneration and role-controlled sharing/download; evidence-grounded explanations from stored aggregate snapshots with provenance and uncertainty; integrated tenant/role/privacy/export/accessibility QA. Do not imply that the current summary export or live AI Insights page completes these items.
- Phase 5 remains ACTIVE. Phase 6 remains the final integrated QA and deployment-hardening phase. Phase 2/3 user/device acceptance, Phase 4 authenticated owner/admin UI acceptance, and Phase 5 hands-on desktop/mobile acceptance remain pending; no user acceptance is inferred from CI or deployment.


## Continuation checkpoint — report snapshot inspection UI (25 December 2026)

- Current production main baseline: `ee3a4508189c9426e58856904e06bd6a5b1dbd89` after PR #330. PR #330 merged snapshot-backed PDF/XLSX exports; Render frontend `dep-dcmrb595efls73d0rd60` and API `dep-dcmrb595efls73d0rcog` both reported LIVE on that exact SHA. API logs show migration application succeeded. Do not overstate this as a signed-in end-to-end report acceptance test.
- New branch: `feat/report-snapshot-detail-view`. It adds a **View snapshot** control for each generated report and uses the existing authenticated `GET /reports/:id/snapshot` endpoint via `apiRequestJson`.
- Detail view displays immutable aggregate metrics and tables, capture timestamp, timezone, half-open UTC range, method version, source coverage, source-table watermarks, privacy/suppression metadata and SHA-256 content hash. It has loading/error states and horizontally scrollable tables for small screens.
- The UI intentionally exposes no customer/transaction-level records and clearly states chart-series/record-level drill-down is not yet implemented. Snapshot data currently includes aggregate table data; do not imply this is a full interactive analytical drill-down.
- Docs updated in the branch: Phase 5 reporting design, feature audit, engineering source of truth and this handover.
- Branch is not yet PR-verified, merged or deployed. Run exact-head frontend/backend checks, migration validation and Docker build; inspect failures and fix them; do not merge until required checks pass. After merge, verify both Render services on the exact merge SHA and run authenticated production smoke for opening each snapshot and downloading PDF/XLSX.
- Phase 5 remains ACTIVE. Remaining work includes chart-series drill-down, broader supported source catalogue, role-specific export/share permissions, snapshot-grounded AI and final integrated desktop/mobile, privacy, tenant-isolation and accessibility QA. Phase 6 remains final.




## Continuation checkpoint — Learning Centre and business analysis guides (25 December 2026)

- Main baseline at branch creation: `48ed4700d4d4f6f459089aa3405d498544c9cf55` (PR #331 merged; both Render services were confirmed LIVE on that SHA, with API `/ready` returning 200 in deployment logs).
- Branch: `feat/tutorial-navigation-and-business-guides`. The screenshot's course cards were already buttons, but their click handler only changed selected state; it did not move the page to the lesson section. The grid also rendered all course cards regardless of the search-filtered lesson list. The branch fixes both: cards use filtered courses and selecting a card scrolls to the corresponding course section and opens its first lesson.
- New tutorials use natural language and cover business analysis, performance review, careful cross-module checks, audit preparation, transaction-to-ledger reconciliation, statistical methods, currency exchange and rate caveats, multi-currency reporting, immutable report snapshots and PDF/XLSX exports, and safe spreadsheet imports.
- Repo inspection confirms `/data-intelligence` currently combines selected live analytics, the statistical analysis panel, financial reconciliation controls, data-preparation controls and the FX converter. The page is protected and currently behind a desktop-only route gate. It is not yet a complete business-analysis engine across every CRM, inventory, savings, investment and ledger source. The new tutorials disclose this boundary rather than promising full automatic synchronisation.
- Business analysis is the decision-focused interpretation of operational evidence; statistical analysis is the mathematical/statistical toolkit. Audit/reconciliation is a traceable evidence-review workflow and must not be presented as professional audit certification or proof of fraud.
- Docs updated: feature audit, engineering source of truth and this handover. This branch is not yet exact-head CI-verified, merged or deployed. Next gates: inspect diff; run frontend typecheck/build and full required backend checks; address failures; create PR; merge only after all required exact-head checks pass; verify both Render services on exact merge SHA; perform signed-in desktop/mobile acceptance. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA.


## Mobile Business Analysis Centre — 25 December 2026

- Added a dedicated /business-analysis protected route that is not behind the desktop-only analytics gate. It is designed to work on mobile and desktop.
- The first read-only review loads Daily Ledger, Inventory, Savings Tracker and Investment Planner independently through their existing business-scoped APIs. It reports per-source load/error state and lets the user refresh all sources.
- Business findings are transparent rules (ledger expenses versus sales, outstanding debt, inventory at/below reorder level, low-progress savings goals and negative recorded investment actuals). Findings are review prompts, not AI diagnosis, accounting certification or fraud determinations.
- Currency totals remain separate. Daily Ledger uses an explicitly selected currency; Savings and Investment values retain each record's currency. Expected investment profit is displayed separately from actual recorded net.
- This page does not write or reconcile records, does not claim background synchronisation, and does not replace owner/admin reconciliation controls. It explicitly states that a successful source load is not proof of cross-module reconciliation.
- Added navigation from Data Intelligence and updated the Business Analysis tutorial to point to the dedicated page. Exact-head frontend/backend checks, deployment and signed-in mobile/desktop acceptance are pending. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA.


## Business Analysis Centre — required follow-on scope (25 December 2026)

The initial mobile Business Analysis Centre is only the first read-only operational overview. The following capabilities are explicitly required before this area can be described as a complete business intelligence/audit experience. They are separate deliverables and must not be implied by the first release:

1. **CRM retention and customer analysis:** business-scoped customer cohorts, repeat-purchase/returning-customer indicators where transaction-customer links are reliable, inactive-customer follow-up lists, customer acquisition and retention trends, and optional customer lifecycle notes. Do not infer churn from missing/ambiguous customer links; expose cohort definitions, period boundaries and record coverage. Respect role permissions and avoid unnecessary PII in aggregate views.
2. **Cash-flow analysis and forecasting:** actual inflows/outflows from verified ledger categories and transaction/payment records, outstanding receivables/debt, due dates and recurring obligations only where represented in source data. Keep actuals separate from projections; show assumptions, forecast horizon, confidence/uncertainty and missing categories. Never call sales-minus-expenses cash flow or profit.
3. **Transaction-to-stock matching:** introduce a traceable matching workflow only after validating product/variant, quantity, unit, currency, discounts, returns, timing and transaction-to-inventory movement relationships. Support matched, unmatched, ambiguous and exception states; never auto-adjust stock or silently infer a match. Keep human review and append-only audit events for approvals/corrections.
4. **Unified audit report:** business-scoped evidence pack covering ledger, transaction/payment, inventory movement, CRM linkage coverage, savings/investment records and formal reconciliation runs. Include source counts, exclusions, period/timezone, currency partitions, unmatched/duplicate candidates, reviewer actions, immutable snapshot hash and export audit events. This is an operational audit trail/report, not an external statutory audit opinion or fraud verdict.
5. **Synchronization and provenance:** display per-source last-successful-fetch/sync timestamps, source errors, record counts, freshness and coverage. Do not label on-demand API reads as background sync. If background sync is later added, use idempotent jobs, cursor/watermark tracking, retry visibility and tenant-scoped permissions.

Implementation order: (a) inspect and test source schemas/joins and authorization; (b) CRM retention; (c) ledger cash-flow actuals and explainable forecast; (d) transaction/inventory matching in review-only mode; (e) unified immutable audit snapshots and source-backed exports; (f) integrated mobile/desktop acceptance. Each slice needs tests for tenant isolation, role access, currency separation, date boundaries, null/ambiguous links, immutable audit history and source failure states. Phase 5 remains ACTIVE until these product capabilities and their evidence are implemented and reviewed; Phase 6 remains final integrated QA and user acceptance.


## CRM retention analysis implementation — 25 December 2026

- PR #333 Business Analysis Centre merged to main as `eaf15ad7074c69ab4507bf4e27d142a9677d9af9` after exact-head Work Management Build Checks and Backend CI passed, including the production Docker build. Render frontend and API deploys were created for that exact merge SHA; at the checkpoint both were still `build_in_progress`, so do not mark them LIVE until Render confirms success.
- Follow-on branch: `feat/business-analysis-crm-retention`, based on the PR #333 merge commit.
- Added a business-scoped aggregate endpoint `GET /api/crm/retention`. Unlike the CRM overview preview, it aggregates the full customer history, not the most recent 100 rows. It uses only completed payment transactions and completedAt timestamps; pending/failed/cancelled, refunds, transfers, withdrawals and deposits are excluded.
- The response reports total customers, paying customers, customers with payments in the selected UTC date range, new paying customers (first-ever completed payment in range), returning customers (first completed payment before range plus a completed payment in range), repeat purchasers (at least two completed payments in range), and inactive paying customers (last completed payment older than a configurable 30–365 day threshold; default 90 days).
- It reports linked and unlinked payment transaction counts and link coverage. Null links and customer IDs that do not resolve to a customer in the same business are excluded from customer cohorts and counted as unlinked. It returns aggregate metrics only, not customer names/contact details. Inactivity is a follow-up signal, not churn or a prediction.
- Date inputs are UTC calendar dates with an inclusive end date implemented as a half-open timestamp interval. Currency is not combined because this endpoint returns customer counts rather than monetary totals.
- Remaining acceptance gate for this slice: add and run PostgreSQL-backed tests for first-purchase cohort boundaries, repeat counts, inactivity, null/cross-business links, invalid date inputs and tenant isolation; then run exact-head Work Management and Backend CI. Do not merge until both workflows pass.
- Next sequence remains: verified ledger cash-flow actuals and clearly-labelled forecast; review-only transaction-to-stock candidate workflow; unified immutable audit report extended from existing snapshots and export audit history; source freshness/provenance and Learning Centre coverage; integrated desktop/mobile QA. Phase 5 remains ACTIVE; Phase 6 remains final integrated QA and user acceptance.


## Business Analysis multi-currency selector — 25 December 2026

- The backend's shared currency registry supports a broad range of African and international ISO currency codes, with currency-specific minor-unit precision. Business Analysis now exposes that full list instead of only GMD, NGN and USD.
- African currencies are listed first; currency options reuse the shared `CurrencyPicker` labels and flags, consistent with Daily Ledger, Inventory, Savings and Investment Planner. Amounts remain partitioned by recorded currency; this selector does not perform FX conversion.
- The current registry uses SLE for Sierra Leone's current leone and ZWG for Zimbabwe Gold. Historical SLL is not used as the current Sierra Leone currency code.
- Currency UI work is tracked in PR #336 and requires exact-head CI and deployment verification before being marked live.


## Business Analysis cash-flow implementation — 25 December 2026

- Follow-on branch `feat/business-analysis-cashflow-after-multicurrency` starts from the merged multi-currency and CRM-retention mainline, preserving the shared currency picker and CRM panel.
- Adds `GET /api/daily-ledger/cash-flow`: recorded sales, received debt payments and other recorded income are inflows; recorded expenses are outflows. Unpaid debt is separately reported as receivables and overdue receivables.
- Uses Daily Ledger only. General Transactions are not added without a reliable explicit ledger link, avoiding double counting. Net cash flow is not described as profit or closing cash balance.
- Forecast is a transparent straight-line historical baseline for 7–90 days (default 30), only when at least seven calendar days and three activity records across three distinct dates are available. Assumptions and exclusions are returned by the API.
- Business Analysis displays actual inflows/outflows/net flow, receivables and a 30-day baseline for the selected currency. All currency amounts remain partitioned.
- PostgreSQL acceptance covers GMD/SLE separation, tenant isolation, unpaid debt exclusion, receivable totals, baseline calculations and date validation. Do not mark complete until exact-head CI and both Render deployments are verified.


## Phase 5 transaction-to-inventory matching continuation — 25 December 2026

- Main baseline is `d6bfeb0722d20310e34fadbcc28cb639cc3d5bff`; PR #338 cash-flow is merged and confirmed LIVE on both frontend and API Render services at that exact SHA. Post-merge Backend CI, live API access-control smoke and live branding smoke passed.
- Active branch: `feat/transaction-inventory-reconciliation`. This branch is a focused next Phase 5 slice; it is not merged/deployed yet.
- Existing Daily Ledger inventory sales already update product quantity and insert a stock movement atomically. New migration 0038 adds `inventory_movements.daily_ledger_entry_id` as a nullable, unique, same-business reference to the source Daily Ledger sale. No historical movement is auto-backfilled.
- The sale write now inserts the Daily Ledger source row and movement reference in one transaction. A database trigger validates sale type, product identity and exact negative quantity. The frontend review panel surfaces linked/unlinked records and owner/admin explicit link/reversal actions; each decision is audited, and stock and financial source values remain unchanged.
- General payment transactions have no product/quantity columns. Use the already-existing explicit transaction-to-ledger reconciliation first; do not imply that a generic payment can independently identify a stock movement.
- PostgreSQL-backed tests have been added for source-link creation and for owner/admin matching, tenant isolation, exact quantity, reversal and no stock mutation. Await exact-head CI; inspect and fix any failures before merge. No production deployment until both required workflows pass.
- Remaining Phase 5 sequence after this release: unified audit/reconciliation evidence report; source freshness/provenance and Learning Centre acceptance; integrated QA. Phase 6 remains final acceptance, not started.


## PR #344 Learning Centre refinement release — 25 December 2026

- PR #344 merged to main as `5431d906765fb00ae3b02f097ae355511aa8dcb3`; exact PR head was `26452e9951718b45b8912bcc0df87eef11763442`.
- Exact-head Backend CI and Work Management Build Checks passed. Post-merge Backend CI run `51829600068` is now fully complete and successful, including both the main typecheck/build/test job and production Docker build. Post-merge live branding browser smoke `51829600089` passed.
- Render frontend deployment `dep-dcnbcp142hec73c11ru0` and API deployment `dep-dcnbcp142hec73c11rkg` are both LIVE on the exact merge SHA.
- The refinement aligns Business Analysis lesson wording with the sidebar, clarifies that source coverage/latest recorded activity do not prove synchronization or completeness, includes lesson tips in search, and programmatically labels the search input. It does not add backend features or video content.
- Written Learning Centre content is implemented. Video lessons remain planned because no reviewed video assets are supplied. Authenticated production acceptance remains outstanding: /tutorials access and sidebar navigation, search across titles/instructions/tips, course-card jump/scroll, lesson expand/collapse, no-results state, mobile/desktop readability, and accuracy against the live UI.
- The passed branding smoke is not authenticated Tutorials acceptance. Do not mark the Learning Centre accepted from CI or deployment alone. Phase 5 remains ACTIVE; Phase 6 remains gated until signed-in acceptance and final integrated verification.


## AI Reports currency-safety hardening — 25 December 2026

- Branch `fix/ai-insights-currency-safe-20261225` is based on main `b2b89e79cb87f81e794eadb6d4f719a23f850c50`.
- The existing AI insight generator previously aggregated Daily Ledger cash activity and unpaid receivables across all currencies, then labelled the totals GMD. Inventory cost values were also summed across product currencies using a fixed two-decimal divisor. These calculations are unsafe for the platform's zero-, two- and three-decimal currencies.
- The correction groups Daily Ledger recorded sales, expenses, debt payments and other income by currency, includes only `status=recorded` actuals, and keeps unpaid debt as a separate receivable by currency. Inventory cost value is grouped by product currency and retained as exact integer minor-unit strings. A BigInt-based ISO exponent formatter is covered for zero-, two- and three-decimal currencies and large values.
- Existing GMD-only revenue and transaction-volume dashboard metrics are explicitly labelled as GMD-only. Model instructions and the AI Reports UI now explain the currency boundary; no unlike currencies are added, converted or relabelled. No source records or balances are modified.
- Added formatter tests for GMD/NGN/SLE, XOF/JPY, TND/BHD, large integers, negative values and invalid input. Exact-head Work Management and Backend CI, PostgreSQL acceptance and production Docker build remain pending. Do not merge or deploy before required CI passes.
- This hardens the existing AI Reports & Insights feature; it does not yet deliver snapshot-grounded AI explanations inside the Reports catalogue. Phase 5 remains ACTIVE and Phase 6 remains gated.


## Evidence-grounded AI explanations — implementation slice in progress

- The Reports detail view requests an explanation using the authenticated report ID. The API resolves the saved immutable snapshot using the session business ID and never accepts client-supplied metrics or business IDs.
- Explanation input is an allowlisted, bounded projection of aggregate snapshot metrics/tables, filters, method version, source coverage and watermarks. The endpoint rejects snapshots not marked complete, aggregate-only and personal-data-free. It never queries live source tables and does not modify the snapshot.
- When OpenAI is configured, the model receives only that approved aggregate projection and must return separate observations, interpretations, suggested actions and limitations. Invalid or unavailable model output falls back to deterministic evidence-based wording. The response carries the exact snapshot SHA-256 hash and private/no-store caching.
- PostgreSQL acceptance is extended for deterministic fallback, exact snapshot-hash binding and cross-business denial. This slice is not yet merged or deployed; exact-head CI and production verification remain required. Phase 5 remains ACTIVE; Phase 6 remains gated.


## Daily Ledger report catalogue slice — implementation in progress (2026-12-25)

- Added a first source-backed operational report type, `daily_ledger`, to the database enum, OpenAPI contract and generated request/response validators. Migration `0039_daily_ledger_report_type.sql` also expands the immutable snapshot type constraint without rewriting existing snapshots.
- The report is generated from business-scoped `daily_ledger_entries` inside the existing repeatable-read snapshot transaction. It groups actual recorded cash activity by currency, entry type and status, and presents `debt` receivables in a separate table. Receivables are never included in cash activity; customer names, descriptions and other row-level personal details are not exported.
- Currency filtering is supported for Daily Ledger reports and remains grouped by source currency. Date filtering uses the ledger's recorded calendar date and includes the selected end date. Snapshot watermarks identify the ledger source table.
- The Reports page now exposes a Daily Ledger card, and PDF/XLSX exports continue to use the exact immutable snapshot tables. PostgreSQL acceptance coverage was added for cash-versus-receivable separation, cross-business isolation and NGN currency filtering.
- This is only the first operational-domain report. Inventory valuation/movement, savings and investment reports, sharing permissions, chart parity and full integrated QA remain open. Exact-head CI, fresh-database migration validation, PostgreSQL acceptance, production Docker build and deployment are still required; do not merge or deploy before all required checks pass.


## 2026-12-26 continuation — inventory report and actionable credit ledger

- PR #353 Inventory report merged as 5fe1026a564f2d9deb6d5d0091281ff9f1c21c8c; both Render services confirmed LIVE on that exact SHA. Required Work Management, Backend CI/PostgreSQL acceptance and Docker build passed.
- User approved actionable Daily Ledger and Inventory records. Ledger: open a credit entry, review original credit / linked repayments / balance, record full or partial payment with method/date/reference, keep each repayment as its own linked ledger row, reject overpayment and preserve original credit. Older unlinked repayments are not guessed into a specific credit.
- Work in progress branch: feat/daily-ledger-credit-payment-details-20261226. Adds schema/migration 0041, GET credit details, POST targeted payment, UI detail/payment panel and PostgreSQL acceptance coverage. Not yet PR-validated, merged or deployed.
- After ledger acceptance, implement Inventory movement history and explicit stock-out reasons sold, damaged, expired, lost, returned and other. Sales link to ledger where applicable; write-offs reduce stock but must never count as sales revenue. Preserve correction/reversal history and responsible user.
- Continue remaining Phase 5 work: savings and investment reports (actuals distinct from forecasts), report sharing with granular view/export/download permissions and revocation/audit, chart/export parity, then Phase 6 integrated QA. Keep FEATURE_AUDIT.md and ENGINEERING_SOURCE_OF_TRUTH.md synchronized. Do not sign off Phase 6 prematurely.


## 2026-12-26 evening continuation — ledger payments live; inventory movement workflow underway

- PR #354 feat(ledger): add credit details and partial payment tracking merged as 3ef100e5fa1f1ed277089524e923939e10d220b1. Both frontend and API Render services are LIVE on the exact merge SHA (dep-dcnvujbbc2fs73fps3a0, dep-dcnvujbbc2fs73fps2sg). Required exact-head Work Management, Backend CI including fresh migration/PostgreSQL acceptance, and production Docker build passed.
- Credit rows now open a details panel with original amount, linked repayment history and outstanding balance. Full/partial payment records a new linked debt_payment row, rejects overpayment, and updates the original credit balance without overwriting the original amount. Historical customer-level repayments remain unlinked unless their exact allocation is known.
- Current branch feat/inventory-movement-history-stock-out-20261226 is based on the deployed PR #354 mainline. It adds migration 0042_inventory_movement_history.sql, preserving historical movement dates, return-to-original-sale reference, product detail/movement history with staff attribution, returnable sale selection and explicit stock movement outcomes. Direct inventory sale creation is rejected; sales must continue through Daily Ledger to preserve the existing atomic revenue/stock/movement path.
- New PostgreSQL acceptance coverage exercises damaged/expired/lost write-offs, return links and cumulative limits, no-negative-stock, direct sale rejection, staff attribution and business isolation. Implementation and validation are still in progress; no PR or production deployment yet.
- Next remaining Phase 5 items after Inventory: savings and investment reports (actuals separate from forecasts), granular report sharing and revocation/audit, chart/export parity and immutable snapshot consistency. Phase 6 remains the final integrated QA/release gate. Keep all three engineering documents synchronized and do not mark Phase 5/6 complete prematurely.


## PR #355 inventory release and live smoke follow-up — 2026-12-26

- PR #355 merged as `d73c19ade15ba7e70dbafa8ae1cd6ca06f135c5e`; frontend deployment `dep-dco0370m7kps738r2l4g` and API deployment `dep-dco0370m7kps738r2krg` are both confirmed LIVE on that exact SHA.
- Exact-head Work Management checks, Backend CI (including migration validation and PostgreSQL acceptance), production Docker build, and anonymous business-data access check passed. The PostgreSQL suite covers stock write-offs, linked returns and over-return prevention, no-negative stock, direct-sale rejection, staff attribution and tenant isolation.
- The first post-merge real-browser branding smoke verified the exact deployed commit, official logo, social preview, PWA assets, splash/onboarding, phone/PIN login, dashboard, profile and CRM flows, then failed at the inventory assertion because the smoke script still expected the retired quick-action button `Receive one bag of Rice 25 kg bag`. The current product UI correctly uses **Details & movements**, a movement-type selector and **Save stock movement**.
- A focused follow-up branch updates only the browser fixture and assertions to exercise the current product details GET endpoint and POST movement endpoint. It records a purchase movement and verifies the returned quantity/history. This is a test-harness correction, not a production behavior change. Re-run exact-head CI and the live browser smoke before calling the full release smoke green.
- Phase 5 remains ACTIVE. Savings and investment source-backed reports, report-sharing grants/revocation/audit, chart/export parity, and final integrated acceptance remain open. Phase 6 is not signed off.


### PR #356 validation correction — 2026-12-26

- Initial exact-head CI caught an over-escaped slash in the two new inventory route-matcher regex literals during the smoke script syntax check. No production code was affected; the script syntax check stopped before builds or API tests ran.
- Corrected both regex literals on follow-up head `d15f46e1e1d4723bc8e7ac8d7d4332d54ef500a9`. The new exact-head Work Management and Backend CI runs must pass before merge; the post-deploy browser smoke must then confirm the current stock-movement workflow end to end.


### Inventory browser smoke selector follow-up — 2026-12-26

- PR #356 merged as `5f10279a257b91c0e4c9cc4313be19a499ca0682`; both Render services are LIVE on the exact SHA and Backend CI passed.
- The updated browser smoke now reaches the inventory details card but the assertion used `getByRole('heading')`; the shared CardTitle component renders the visible title without exposing the expected heading role. The UI itself is present. A follow-up test-only branch `fix/smoke-inventory-panel-selector-20261226` changes this locator to exact visible text, retaining the strict title check and movement workflow assertions.
- The smoke run passed splash/logo, onboarding, returning-user PIN routing, phone login, mobile login layout, PWA registration/install prompts, authenticated footer, dashboard, profile/PIN and CRM create/search/edit/photo/activity/CSV checks. It failed only at this inventory title locator before exercising movement submission. Re-run the exact-head smoke after the focused locator correction; do not mark full browser acceptance green until it passes.


### Inventory movement smoke visible-state assertion — 2026-12-26

- PR #357 merged as `191607f99d0e73c4b470729ec6986239e8ddc13b`; frontend and API Render deployments are both LIVE on that exact SHA.
- The post-merge real-browser smoke now opens the inventory details card, submits a purchase movement and reaches the updated stock assertion. It fails because the previous assertion selected a responsive product-list badge (`13 bag`) that is hidden at the desktop viewport; the movement form itself had submitted. A new focused test-only branch `fix/smoke-inventory-visible-quantity-check-20261226` asserts the visible details-panel quantity text and explicit purchase-success notice, while retaining the request type/quantity and movement-history checks.
- Browser smoke remains not green until this locator-only correction passes the exact-head CI and a new post-merge production browser run.


## Savings and investment report implementation — 2026-12-26

- Phase 5 implementation branch `feat/savings-investment-report-snapshots-rebased-20261226` is based on current mainline after PR #360 merge `fd515a57baff6690daaefda6b5ae445a02e65826` (inventory smoke visible-state assertion correction). PR #360 is deployed to frontend and API; the new live browser smoke run is still in progress.
- Savings snapshots aggregate selected-period deposits/withdrawals and current goal targets plus lifetime recorded deposits, withdrawals and net balances by currency. They query the full savings ledger, not the 500-row activity preview, and do not claim external wallet balances.
- Investment snapshots separate selected-period recorded daily sales/expenses/net result from current plan forecasts (initial capital, additional costs, expected revenue and expected profit). Forecasts are not reported as achieved actuals.
- Both types are business-scoped, currency-filterable, backed by immutable snapshots and source watermarks, and exported from the same saved snapshot to PDF/XLSX. PostgreSQL acceptance tests exercise GMD and NGN grouping/filtering, tenant isolation, calculations and export hash parity.
- Migration `0043_savings_investment_report_types.sql` adds the enum values and updates the existing `report_snapshots_report_type_check` allowlist. On the prior exact head, shared/API/frontend typechecks, frontend/API builds, fresh migration validation, PostgreSQL acceptance and `/health` all passed after this correction. The production Docker build also completed successfully; its job was finishing cleanup at the last poll.
- PR #359 remains open pending fresh exact-head CI after this docs rebase. Phase 5 remains ACTIVE; granular report sharing/revocation/audit, chart-series parity and integrated acceptance remain open. Phase 6 is not signed off.


### Inventory smoke acceptance completed — 2026-12-26

- Superseding the earlier pending-smoke notes: PR #360 merged as `fd515a57baff6690daaefda6b5ae445a02e65826`; both frontend deployment `dep-dco3u0q9lscs73cfqof0` and API deployment `dep-dco3u0q9lscs73cfqo60` are confirmed LIVE on the exact SHA.
- Post-merge Live Kaira Branding Smoke Test run `52017939600` completed successfully. The browser test verified the inventory product details panel, purchase movement submission, visible updated quantity, success notice and refreshed movement history, alongside the prior branding, splash/onboarding, login/PIN, PWA, dashboard, profile and CRM checks.


## Current continuation checkpoint — 27 December 2026 (PR #359 deployed; report sharing underway)

### Verified release
- PR #359 merged as 93ce454ba388f41b4020290dbf3359d7e076fa4b.
- Frontend Render deployment dep-dco59sh42hec73cuh810 and API deployment dep-dco59sh42hec73cuh7j0 both LIVE on that exact SHA.
- Exact-head Work Management Build Checks 52018174088 and Backend CI 52018174070 passed. Post-merge Backend CI 52028407503 passed including Docker; Live API Access-Control Smoke Test 52028407459 passed; Live Kaira Branding Smoke Test 52028407555 passed.
- Source-backed report snapshots now cover revenue, transaction, customer, activity, Daily Ledger, inventory, savings and investment. Savings reports separate period deposits/withdrawals from current goals and lifetime recorded balances by currency. Investment reports distinguish selected-period recorded daily actuals from current plan forecasts. PDF/XLSX exports use the same immutable snapshot with content hash and provenance.

### Active next slice — controlled report sharing
- Branch: feat/report-sharing-permissions-20261227, based on merge SHA 93ce454ba388f41b4020290dbf3359d7e076fa4b.
- Migration 0044 adds per-user report grants (can_view, can_download) and append-only access events. Direct PUBLIC/anon/authenticated table privileges are revoked and RLS is enabled.
- Owner/admin-only endpoints list, grant/update and revoke access for active same-business managers/staff. Grant changes and audit events are transactional. Report list, snapshot, explanation and snapshot-backed PDF/XLSX download paths enforce the independent permissions. Existing legacy payload export remains owner/admin-only.
- Branch currently has implementation and acceptance-test changes in progress. Exact-head CI, fresh migration validation, PostgreSQL acceptance, Docker and PR creation are still pending. Do not merge until all required checks pass.
- Share-management UI and authenticated owner/admin/recipient user acceptance remain follow-on work. Phase 5 remains active; Phase 6 is not started.

### Remaining Phase 5 scope
- Complete controlled sharing UI, test view-only/download-only/revoke behavior, manager/staff restrictions and cross-business denial.
- Complete chart/table drill-down parity against immutable snapshot totals and normalized filters.
- Verify filter/timezone semantics across report types, export integrity, permissions, append-only audit history and tenant/privacy isolation.
- Do not infer signed-in user acceptance from CI, deployment or unauthenticated smoke tests.


## Current checkpoint — 27 December 2026 (PR #361 live; Phase 5 UI close-out underway)

### Deployed sharing foundation
- PR #361 merged as `77b7e7cdbbd876cf1d1343494092ff6fe86b98a5`.
- Frontend `dep-dco66peq1p3s73cnj1t0` and API `dep-dco66p6q1p3s73cnj1fg` both LIVE on exact SHA.
- Exact-head Work Management run `52034368196` and Backend CI `52034368310` passed. Backend CI included shared/API/frontend typechecks, frontend/API builds, fresh migration validation, PostgreSQL acceptance, API `/health` and production Docker. Post-merge anonymous API access-control smoke `52035198986` passed. Post-merge Backend CI `52035198953` was still running its Docker job at this checkpoint.
- Sharing supports per-report independent view/download grants for active same-business managers/staff; owner/admin-only grant/update/revoke; append-only permission-change history; enforcement on list, snapshot, explanation and snapshot-backed PDF/XLSX routes.

### Active follow-up branch
- Branch `feat/report-sharing-ui-20261227`, based on `77b7e7cdbbd876cf1d1343494092ff6fe86b98a5`.
- Adds owner/admin sharing controls on Reports page (team recipient selection, independent view/download checkboxes, revoke, audit history) and snapshot-derived bar charts linked to exact aggregate table rows. No record-level personal data drill-down.
- Exact-head CI, PR creation and deployment pending. Do not mark Phase 5 complete until this is deployed and its checks pass.

### Phase 5 exit checklist
- [x] All eight report sources and immutable snapshots.
- [x] PDF/XLSX from same snapshot; source watermarks, hashes, currency separation and small-cell protection.
- [x] Snapshot-grounded explanations with deterministic fallback and limitations.
- [x] Controlled sharing API, view/download separation, revoke and audit history.
- [ ] Sharing UI and aggregate chart/table drill-down deployed.
- [ ] Exact-head CI and post-deploy API/browser smoke for the UI/chart follow-up.
- [ ] Verify filters/timezone, PDF/XLSX content parity and chart/table totals across report types.
- [ ] Authorized owner/admin/recipient acceptance if a signed-in test session is available; do not infer acceptance from CI.

Phase 5 remains ACTIVE; Phase 6 has not started. Phases 2/3 user/device acceptance and Phase 4 authenticated UI acceptance remain pending independently.


## Current continuation — PR #362 final Phase 5 UI close-out (27 December 2026)

- PR #361 sharing API is merged as `77b7e7cdbbd876cf1d1343494092ff6fe86b98a5`; frontend deployment `dep-dco66peq1p3s73cnj1t0` and API deployment `dep-dco66p6q1p3s73cnj1fg` both LIVE on exact SHA. Exact-head Work Management and Backend CI including PostgreSQL acceptance and Docker passed. Post-merge anonymous API access-control smoke run `52035198986` passed; post-merge Backend CI `52035198953` fully passed including Docker.
- PR #362 is open at `01966f25558876ceeb479ecab5eebeda58b65fda` on branch `feat/report-sharing-ui-20261227`. It includes owner/admin sharing UI, separate view/download-aware list/actions, saved definitions UI for all eight report types, creator download permission, snapshot-derived chart/table selection, and docs.
- Current exact-head CI runs: Backend CI `52035824385`, Work Management Build Checks `52035824406`. Both were pending at this checkpoint. Do not merge before both pass.
- After merge, verify both Render services on the exact merge SHA, post-merge Backend CI/Docker and live API access-control smoke, plus deployed browser smoke where supported. Then perform the Phase 5 final gap checklist and close Phase 5 only if every technical criterion has evidence.
- Phase 6 next: integrated release hardening across Phases 1–5, including tenant/role/privacy, financial accuracy and multi-currency, migration/recovery, desktop/mobile responsiveness and accessibility, API auth/access control, production observability, deployment rollback/readiness, and regression smoke. Do not mark user acceptance complete without signed-in user testing.
