# Production go-live (full-scale)

Engineering can ship product capability. **Commercial full-scale** still needs the operator gates below.

## Automated / in-app (already in product)

| Check | Where |
| --- | --- |
| Env + queue + payment failure snapshot | `/platform/system-health` → Production readiness |
| Deep health (authorized) | `GET /api/health?deep=1` with an active platform or super administrator session |
| Offline env script | `npm run production:check` |
| Plan limits + upgrade queue | Org settings billing + `/platform/billing` |
| Payment action permissions | `payments.verify` / `payments.manage` on org payment mutations |

## Deploy sequence

1. `npx prisma migrate deploy`
2. `npx prisma generate`
3. `npm run build` (or platform CI)
4. `npm run production:check` (fix env fails)
5. Smoke: login platform admin, org admin, tenant, caretaker
6. Live STK on production callback URL
7. Verify the platform manual jobs, including notifications and native push; tenant-credit remains scheduled; notifications require manual execution.

## Operator gates (human)

Copy into your launch ticket and tick:

- [ ] Kenya counsel sign-off (`docs/KENYA_LEGAL_REVIEW.md`)
- [x] Disposable local restore drill evidence (`docs/RESTORE_DRILL_EVIDENCE.md`)
- [ ] Production off-site encrypted retention and recurring recovery verification
- [ ] Operator process established for platform manual jobs: notifications, retention, owner-statements
- [ ] External uptime on `/api/health` and deep health
- [ ] `SECURITY_ALERT_WEBHOOK_URL` delivers to Slack/Discord/Pager
- [ ] M-Pesa Daraja production acceptance complete
- [ ] KCB IPN production acceptance complete if enabled
- [ ] GSC/Bing: submit `https://estatedesk.co.ke/sitemap-index.xml`
- [ ] Manual a11y matrix on login + org + tenant + caretaker (`docs/ACCESSIBILITY_QA.md`)
- [ ] Pilot org soft-launch before open registration scale

## Soft launch vs full commercial scale

| Mode | Requirements |
| --- | --- |
| Soft launch (1–5 pilot orgs) | Env pass, migrate, crons, live payments E2E, platform-managed billing |
| Full commercial scale | Soft launch + legal sign-off + restore drill + uptime + GSC + a11y sign-off |

## Payment acceptance

Use an authorized pilot account and approved amounts. Record the release revision, gateway, provider reference, expected amount, transaction and receipt IDs, and reconciliation results in restricted release evidence.

| Case | Evidence to capture |
| --- | --- |
| M-Pesa STK and KCB deposit | Provider confirmation and callback match the intended organization, payment reference and amount. |
| Duplicate and late callbacks | The same provider reference posts once. A delayed callback settles the intended payment or enters the exception queue for review. Compare posting and receipt counts before and after delivery. |
| Unmatched, partial and excess funds | Unmatched funds remain unapplied pending review. Confirm each allocation and any remaining credit against the tenant balance. |
| Reversal or refund where supported | Match the provider reversal to the original payment. Confirm the accounting entries, reopened balance where applicable and receipt history. |
| End-to-end reconciliation | Match provider totals to payments, allocations, receipts, ledger journals and the owner statement. Record the disposition of each variance. |

## Rollback

1. Redeploy the recorded, schema-compatible artifact. Once any account is enrolled in authenticator sign-in, the rollback backend must enforce the same challenge.
2. Keep applied migrations in place for code rollback. Rehearse backup restoration to a disposable database before the release and record the observed recovery time and recovery point.
3. Disable public registration via Website Control if incident is customer-facing.
4. Post status via `NEXT_PUBLIC_STATUS_PAGE_URL` if configured.
