# EstateDesk Operations Runbook

This runbook defines the minimum production operating standard for EstateDesk.

## Health Checks

- `GET /api/health` is a cheap liveness check. It verifies the app process and required environment configuration without touching the database.
- `GET /api/health?deep=1` is a readiness check for signed-in platform or super administrators. It runs a database query and checks operational backlog counts.
- Use the liveness check for frequent uptime monitoring.
- Use the deep check during deployment, after database maintenance, and from lower-frequency platform monitors.

Expected responses:

- `200` with `status: "ok"` when required configuration is present and, for deep checks, the database responds.
- `503` with `status: "degraded"` when required configuration is missing or the deep database check fails.

## Release Checklist

- Run `npm run lint`.
- Run `npx tsc --noEmit`.
- Run `npx prisma migrate deploy` against the target database.
- Confirm `/api/health?deep=1` returns `200`.
- Smoke-test login, organization dashboard, tenant dashboard, caretaker dashboard, payments, water billing, and public vacancies.
- Submit or refresh the sitemap index after public page changes.

## Incident Checklist

- Confirm whether `/api/health` or `/api/health?deep=1` is failing.
- Check hosting logs for request errors and cold-start/runtime failures.
- Check database availability, connection limits, and recent migrations.
- Check notification queues and payment callbacks for backlogs.
- Identify whether impact is public marketing, authentication, organization dashboard, tenant dashboard, caretaker dashboard, or platform admin.
- Record incident start time, affected users, suspected cause, mitigation, and follow-up tasks.
- For a suspected privacy incident, preserve the affected records and audit evidence in restricted storage. Record the decision owner, affected data categories and organizations, notification decision and timestamps in the incident record. Use the approved privacy procedure for recipients and deadlines.

## Backup And Recovery Standard

- Keep automated PostgreSQL backups enabled in the production database provider.
- Retain daily backups for at least 30 days.
- Retain weekly backups for at least 90 days for paid production environments.
- Run a restore drill before launch and at least once per quarter.
- Document the latest successful restore drill date, operator, database snapshot, and recovery time.
- Treat file storage as production data. Confirm S3 bucket versioning or provider-level object recovery is enabled where available.

## Security Operating Standard

- Rotate platform admin passwords and API keys when staff access changes.
- Review platform audit logs weekly during early production.
- Review failed login spikes and rate-limit activity after incidents.
- Keep private dashboards, platform routes, API routes, print routes, reset flows, and invite flows marked `noindex`.
- Require strong secrets for `AUTH_SECRET`, `CRON_SECRET`, and platform admin controls.

## Monitoring Targets

- Uptime: 99.9% for production once paid customers rely on the system.
- Liveness check: every 1-5 minutes.
- Target deep readiness checks every 5-15 minutes through an authorized platform session or a separately configured private monitor.
- Alert on two consecutive deep readiness failures.
- Alert on failed notification cron runs, failed payment callbacks, and repeated database connection failures.
- Configure `SENTRY_DSN` or an equivalent provider before production launch.
- The public `/status` page checks `/api/health` from the visitor’s browser. Configure `NEXT_PUBLIC_STATUS_PAGE_URL` to link to incident and uptime history on a separately hosted public status page that stays reachable during application outages.
- Configure `ALERT_WEBHOOK_URL` only for trusted internal alerting destinations.

## Authenticated Load Testing

- Use `docs/LOAD_TESTING.md` before promising authenticated capacity targets such as 5,000 requests per minute.
- Run stages in order: `smoke`, `baseline`, `stage1000`, `stage2500`, then `stage5000`.
- Do not advance when p95 latency, 5xx rates, Prisma retries, or database connection usage are unstable.
- Capture the load-test summary together with hosting and database metrics for every run.

## GitHub Uptime Workflow

- `.github/workflows/uptime.yml` runs every 15 minutes and can also be triggered manually. Set repository variable `HEALTHCHECK_ENABLED=false` to disable it; it runs by default otherwise.
- Set repository variable `HEALTHCHECK_URL` to the deployed origin, for example `https://estatedesk.co.ke`. The workflow checks liveness and verifies that detailed health remains private.
- GitHub Actions marks a failed run, but this workflow does not send a dedicated alert to an on-call channel. Configure an external uptime monitor with alert delivery and keep it as the primary production alert path.

## Scheduled Production Jobs

- Notification processing has an optional GitHub workflow in `.github/workflows/notifications.yml`, disabled unless repository variable `NOTIFICATIONS_SCHEDULE_ENABLED=true`. Configure repository variable `ESTATEDESK_APP_URL` with the deployed HTTPS origin and repository secret `CRON_SECRET` matching the server. Deploy the endpoint and apply required migrations before enabling it. Vercel schedules the organization retention endpoint daily.
- Configure an external scheduler with the deployed app URL and a bearer token matching the application’s `CRON_SECRET`, if automated processing is needed.
- Hosting-provider cron is preferred when it offers stronger delivery guarantees; do not enable two schedulers without accepting duplicate idempotent calls.
- A cron execution error records a failed job and emits `CRON_JOB_FAILED`. The notification job also records partial failures and emits `CRON_JOB_ITEM_FAILURES` with a job ID and aggregate failure count. Configure `SECURITY_ALERT_WEBHOOK_URL` and verify reception with the responsible operator. Match the scheduler invocation to the job row and review the per-channel results.

## Deployment monitoring evidence on 4 December 2026

- The deployed public liveness endpoint returned HTTP 200. Unauthenticated deep health returned 401. GitHub's latest inspected Uptime run passed. Authenticated deep probes and operator alert receipt remain open. [Uptime run](https://github.com/Dennis-Mwangi-kinyua/estatedesk/actions/runs/47265890906)
- On the restored fictional dataset, 60 signed-in realtime clients connected and 50 clients in the affected organization received the update. The other ten received no event. A second connection round produced the same result. Browser tests covered reconnect behavior. Repeat against a staging deployment across an instance restart and track missed-event reconciliation.
- The all-services capacity warmup initially failed because the fictional manager role cannot open taxes. With the corrected administrator fixture, warmup reached all 18 routes. The 50-session smoke failed on two local app processes, first with 20% errors and then with 12% errors on a standalone repeat. The repeat measured 15.0 seconds p95 response time and 27.3 seconds p95 scheduling delay. Failures occurred on charges, accounting and properties. The busiest fictional organization had 6,050 rent charges. The runner stopped before the 1,000-session stage. Profile the failing routes and repeat on a dedicated staging runner with hosting and database telemetry.
- Three read-only connection checks against the configured database completed in 1.63–1.90 seconds, with probe queries taking 254–314 ms. Each reported the pending authenticator migration. This sample leaves intermittent timeout risk open. For deployment capacity, record the revision, route and role mix, data sizes, throughput, route p95s, scheduling delay, error rates, database retries and active connections under sustained signed-in traffic.

## Backup And Restore Commands

- `npm run backup:database` creates a custom-format PostgreSQL dump plus SHA-256 checksum.
- `npm run restore:drill` refuses to run unless a disposable restore URL and explicit confirmation are supplied.
- Complete `docs/RESTORE_DRILL_EVIDENCE.md`; scripts do not constitute a completed production drill by themselves.

## Test Standard

- `npm test` runs the TypeScript unit tests through Node's built-in test runner and `tsx`.
- Add tests beside the domain risk: ledger, payment allocation, permissions, public SEO helpers, and M-Pesa callbacks should receive coverage before large changes.
- Every pull request should pass lint, typecheck, and tests through `.github/workflows/quality.yml`.
- CI sets `ESTATEDESK_BUILD_WITHOUT_DATABASE=true` only for the `npm run build` lifecycle. This keeps vacancy prerendering deterministic by using an empty listing dataset without contacting PostgreSQL. The bypass also checks that npm is currently running the `build` lifecycle, so the flag cannot suppress listings on a running server; production builds omit it and continue prerendering live public listings.

## Next Maturity Steps

- Add Sentry or OpenTelemetry-backed error tracking.
- Add Playwright smoke tests for role-based workflows.
- Add ledger and permission integration tests.
- Add M-Pesa callback replay/idempotency tests.
- Add a public trust center with privacy, terms, security, and status pages.

## Live eTIMS and WhatsApp acceptance

Record environment, backend revision, UTC event time, masked correlation reference, provider status and EstateDesk outcome. Keep credentials, payloads and customer information out of release evidence.

| Integration | Operator exercise | Evidence required |
| --- | --- | --- |
| eTIMS/KRA | With an onboarded control unit, submit an approved test transaction through the configured environment. Confirm token acquisition, accepted submission and associated receipt or control-unit reference. Exercise signed callback handling and reconcile an ambiguous result before resubmitting. | Matching provider and EstateDesk references, successful callback processing and confirmation that replay did not duplicate the transaction. |
| WhatsApp | Verify the Meta webhook subscription, send an approved template to a controlled number, then send an inbound message from that number. Check the signed webhook, intended reply and delivery status. | Matching outbound message ID, inbound confirmation and delivered status. An unrelated number must receive no private account data. |

Keep bank feeds, multi-currency accounting, UAE payments and tenancy integrations, and external screening as separate roadmap items. External provider verification or screening requires provider onboarding and approved data handling. Escrow and fractional investment are outside the core release.
