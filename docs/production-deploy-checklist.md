# Production Deploy Checklist

Use this checklist for every EstateDesk production release.

Also see **`docs/PRODUCTION_GO_LIVE.md`** for soft-launch vs full commercial scale gates.

0. Run offline env check:

   ```bash
   npm run production:check
   ```

1. Pull the intended release commit.
2. Confirm environment variables are present and point to production services.
   - Configure `NEXT_PUBLIC_APP_URL` / `APP_URL` for the canonical domain.
   - Configure Search Console / Webmaster verification tokens when available.
   - Configure analytics/ad IDs only after consent and privacy review.
   - Enable `NEXT_PUBLIC_ENABLE_WEB_VITALS` when production performance reporting is desired.
   - Configure `SECURITY_ALERT_WEBHOOK_URL` or confirm security alerts will only go to logs.
3. Install dependencies with the lockfile.
4. Apply database migrations:

   ```bash
   npx prisma migrate deploy
   ```

5. Regenerate Prisma Client:

   ```bash
   npx prisma generate
   ```

6. Build the application:

   ```bash
   npm run build
   ```

7. Restart the Next.js process.
8. Smoke test:
   - Login with a platform admin.
   - Login with an organization admin.
   - Confirm suspended users see `/account-suspended`.
   - Confirm first-login users reach `/change-password`.
   - Open `/platform/users`.
   - Open `/dashboard/org`.
   - Confirm public pages send expected security headers.
   - Confirm `/robots.txt`, `/sitemap-index.xml`, and vacancy detail metadata render correctly.
   - Confirm analytics, ad tags, and Web Vitals reporting are either intentionally active or intentionally disabled.
   - Run the report-only retention check in Platform Admin → Jobs. The scheduled `/api/cron/retention` endpoint purges eligible deleted organizations.
   - Confirm security alert delivery for API key, data export, and platform-user changes.
   - For capacity-sensitive releases, run the relevant load-test stage from `docs/LOAD_TESTING.md`.
9. Check production logs for server component digests, database timeouts, and failed audit writes.

## December 4, 2026 P0 release candidate

- The candidate is the unpublished working tree based on `4ee3a40ec9762947148c4b5c1c9b236072d8d456`, which matches the local `origin/main` reference. Web and desktop declare `0.2.1`. Android and iOS declare `0.1.0`. Before deployment, record the immutable release revision, artifact identifiers, and distributed app versions. Include both migration directories in that revision.
- Web source fingerprint `c9a0a750735b9cec154f38e4e7734ae176545cba20fbc3e551436e89230fb296`. Mobile source fingerprint `dfaca83db8eb87efe6ee9c7ac0ea3afb080f75d85941cf8f093acc3be7d77e69`. Both use workflow protocol 1. Recompute if the release sources change.
- The read-only check of the configured database reported exactly one pending migration, `20261204104000_user_authenticators`, with no modified or unfinished migrations. Apply and recheck the selected release migrations before switching traffic. Keep both the vacancy/demo and authenticator migrations with their matching code.
- Deploy authenticator-aware web and mobile sign-in before enrolling users on those clients. Enrollment requires a stable production `AUTH_SECRET`. Once accounts are enrolled, keep rollback targets on an authenticator-aware backend. An older backend can issue a password-only session for an enrolled account.
- Disposable PostgreSQL tests cover manual payment verification, duplicate settlement, partial and excess gateway payments, credits, receipt stability, reversal migration, and accounting. Provider acceptance is separate. Use authorized test accounts and amounts to verify M-Pesa and KCB initiation or deposit, callback matching, late delivery, unapplied funds, reversal or refund where supported, and the final ledger, receipt, and owner-statement entries. Preserve provider references and reconciliation outcomes in restricted release evidence.
- Candidate verification passed 761 unit tests and 74 disposable-database integration tests. The Chromium test verified platform authenticator enrollment, rejection of a reused recovery code, and native API sign-in. Both mobile bundles exported successfully.
- A clean Node 24 checkout with a fresh locked dependency install passed all 761 unit tests, including mobile UI bundling. The restricted run reported 19 failed files. The artifact check matched the current web and mobile fingerprints and found all 55 native API routes.
- After the notification failure-monitoring changes, the full unit suite passed 762 tests. Web lint, typecheck, build and matched-artifact verification passed.
- A fresh disposable PostgreSQL database accepted all candidate migrations. Backup checksum validation, restore to a second disposable database, and schema and migration checks on the restored database passed. The restored database had an empty business dataset. Six targeted integration tests passed for authenticator code consumption, payment lifecycle, M-Pesa credit, payment reversal migration, and accounting.
- Keep the release gated on CI for the selected revision, mandatory MFA coverage for platform administrators and finance operators including support access, a recorded rollback artifact and recovery drill, and provider acceptance in the [production go-live checklist](PRODUCTION_GO_LIVE.md). Authenticator enrollment is currently optional.
