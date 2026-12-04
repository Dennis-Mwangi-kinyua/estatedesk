# Kenya Legal And Privacy Review Handoff

Status: **QUALIFIED KENYAN COUNSEL SIGN-OFF REQUIRED**

Last updated: 2026-12-04 (technical handoff)

This is a review checklist, not legal advice or legal approval.

## Counsel packet

- Technical alignment memo: `docs/KENYA_LEGAL_TECHNICAL_ALIGNMENT.md`
- Environment and retention controls: `docs/ENVIRONMENT.md`, `docs/OPERATIONS.md`
- Integration readiness and provider boundaries: `docs/INTEGRATION_READINESS.md`
- Public API and data exposure: `docs/API.md`

## Published policy pages to review

| Document | Route | Source |
| --- | --- | --- |
| Privacy notice | `/privacy` | `src/app/(marketing)/privacy/page.tsx`, `src/lib/legal/trust-content.ts` |
| Terms of service | `/terms` | `src/app/(marketing)/terms/page.tsx`, `src/lib/terms.ts` |
| Security overview | `/security` | `src/app/(marketing)/security/page.tsx` |
| Data processing and retention | `/data-processing` | `src/app/(marketing)/data-processing/page.tsx` |
| Terms PDF | `/api/legal/terms.pdf` | `src/app/api/legal/terms.pdf/route.ts` |

## Review checklist

- Confirm EstateDesk/customer controller and processor roles under the Data Protection Act, 2019
- Review privacy notice, terms, security claims, DPA, subprocessors, cross-border transfers, and breach process
- Confirm lawful bases and notices for tenants, staff, caretakers, applicants, and vacancy enquiries
- Confirm retention periods for leases, identity data, payments, receipts, inspections, issues, audit logs, and backups
- Review M-Pesa/bank reference processing, reconciliation evidence, reversals, KRA/eTIMS records, and data-subject requests
- Confirm direct-marketing consent and communication rules for email, SMS, and WhatsApp
- Confirm ODPC registration/notification obligations and customer contract clauses
- Review production incident, deletion, export, and government/law-enforcement request procedures
- Confirm public marketing claims match actual product behavior and integration readiness

## Counsel sign-off

- Reviewer and firm:
- Date and jurisdiction:
- Documents/version reviewed:
- Required amendments:
- Residual risks accepted by:
- Final approval evidence:

When complete, update `docs/PRE_LAUNCH_STATUS.md`.

## Technical verification on 4 December 2026

| Procedure | Repository behavior | Approval evidence required |
| --- | --- | --- |
| Record retention | The manual retention report lists soft-deleted records beyond the organization’s configured period. The scheduled retention endpoint also performs a separate organization purge. | A signed schedule for live records, exports, backups and stored files, with a policy version, accountable owner and exceptions. |
| Organization deletion | A disabled organization becomes eligible after 30 days when its deletion-request audit entry also meets the cutoff. The job cleans referenced files in batches before purging organization data and preserves shared accounts. Disposable tests exercised organization isolation and resumable cleanup. | Confirm the approved deletion period and how authorized staff apply and verify legal holds before purge. No legal-hold check was found in the purge eligibility query. Confirm how object versions and backups age out and how deletions are reapplied after restoration. |
| Data export and other rights requests | Platform operators can approve, reject and retry delivery of organization export requests. The public notice directs individuals to their organization privacy contact. | Approve requester verification, eligible scope, secure delivery, correction and restriction handling, response timelines and an auditable closure process. Record a scoped test export and its expiry. |
| Incident response | The published notice describes containment, evidence preservation, impact assessment and notification. The operations runbook records incident scope and mitigation. | Record the approved notification decision process, people responsible, contact paths, response deadlines and a completed incident tabletop with timestamps. |

Reconcile these findings with the signed policy set before closing the gate. The handoff has no recorded counsel approval.

## Mobile implementation review addendum

Counsel should also review the native mobile sign-in/session flow, Expo SecureStore, notification permission/withdrawal flows, Expo/APNs/FCM involvement and transfers, store privacy disclosures, payment evidence, and account/deletion procedures. Push payloads use a generic update notice and fetch authorized content after opening. Device registrations are tied to live server sessions and removed on logout/revocation. Confirm these statements against physical-device behavior before approving published disclosures.
