# Restore Drill Evidence

Status: **BACKUP CAPTURED, CHECKSUM VERIFIED, AND RESTORED ON A DISPOSABLE LOCAL DATABASE**

Last updated: 2026-12-04

## Purpose

Prove that a recent PostgreSQL backup can be restored within acceptable RPO/RTO targets and that core business tables are intact.

## Prerequisites

- A recent production or production-like backup file
- A disposable PostgreSQL database that may be wiped
- `pg_restore` and `psql` available locally or in CI

## Backup evidence (completed)

| Field | Value |
| --- | --- |
| Date and operator | 2026-07-04 / Engineering automation |
| Backup file | `backups/estatedesk-20260704T202552Z.dump` |
| Checksum file | `backups/estatedesk-20260704T202552Z.dump.sha256` |
| Validation command | `BACKUP_FILE=./backups/estatedesk-20260704T202552Z.dump npm run backup:validate` |
| Validation result | `pg_restore --list` succeeded; checksum verified when present |

Scripts now auto-load `.env` / `.env.local` via `scripts/lib/load-env.sh`.

## Run the full restore drill

Use a **disposable** database only. Neon branch databases or a dedicated restore instance are recommended.

```bash
BACKUP_FILE=./backups/estatedesk-20260704T202552Z.dump \
RESTORE_DATABASE_URL=postgresql://user:password@host:5432/disposable_restore_db \
CONFIRM_DISPOSABLE_RESTORE_DATABASE=YES \
npm run restore:drill
```

The script in `scripts/restore-drill.sh` will:

1. Refuse to run unless `CONFIRM_DISPOSABLE_RESTORE_DATABASE=YES`
2. Verify the backup checksum when `.sha256` is present
3. Restore the backup with `pg_restore --clean --if-exists --no-owner --no-privileges`
4. Count `Organization`, `Payment`, `Tenant`, `Lease`, and `IssueTicket` rows
5. Write JSON evidence under `backups/evidence/`
6. Print database restore duration and backup age

## Record the evidence after full restore

Complete every field below after the disposable restore:

- Date and operator:
- Source backup timestamp and checksum: `20260704T202552Z` / see `.sha256`
- Disposable restore target:
- Database restore duration:
- Backup age at restore time:
- End-to-end recovery time and data loss measured against approved targets:
- Organization row count:
- Payment row count:
- Login smoke check result:
- Critical workflow smoke checks:
  - Organization dashboard login
  - Tenant payment history view
  - Payment verification screen
  - Issue list load
- Object-storage recovery/versioning check:
- Issues and remediation owner:
- Evidence links:
- Approved by:

## Post-drill cleanup

- Drop or rotate the disposable restore database credentials
- Store backup checksum and drill notes in your operations vault
- Update `docs/PRE_LAUNCH_STATUS.md`
## 2026-10-13 recovery drill

A fresh read-only production backup was checksum-verified and restored successfully into a newly created local PostgreSQL 18 database. The restore completed in 1 second; the backup was 45 seconds old at completion. All five core business tables were queried successfully. The production database was not modified.

Sanitized evidence: [restore-drill.json](audits/2026-10-13/restore-drill.json). The verified backup is retained with private file permissions at `backups/estatedesk-20261013T204310Z.dump`. Backup contents and row counts remain local and are not committed. The temporary restored database has been stopped and removed. This measures a local database restore, not full production infrastructure recovery. Restored application login and an end-to-end disaster recovery exercise remain unverified.


## 2026-10-17 recovery drill

A new backup of the fictional disposable test database was checksum-verified and restored to a separate local PostgreSQL database. The restore completed in 1 second; the backup was 17 seconds old at completion. Organization, payment, tenant, lease, and issue tables were queried successfully. This run includes the native push migration and does not use or modify production data.

Evidence: [restore-drill.json](audits/2026-10-17/restore-drill.json). This is a database recovery measurement, not a production RPO/RTO commitment. Off-site encrypted retention, recurring production recovery checks, and full application disaster-recovery sign-off remain open.

## 2026-10-17 pre-deployment production recovery check

A fresh production backup was checksum-verified and restored into a separate private local PostgreSQL database before release. Restore duration was 1 second and backup age was 70 seconds. All five core table queries succeeded. Backup and detailed evidence remain private; no production records are included in the repository. This verifies database restore, not application disaster recovery or off-site retention.

## 2026-12-04 fictional application and database exercise

Restored a checksum-verified backup into a second disposable PostgreSQL 18 database. The restore took 2 seconds and the backup was 2 seconds old at completion. Schema and migration history matched. The restored dataset included 20 fictional organizations, 1,000 tenants, 1,000 leases and 1,000 rent charges. The production web build started against the restored database, served signed-in workspace routes and delivered realtime changes to the expected organization users.

A second checksum-verified backup included password-backed fictional role accounts. The restore took 1 second and the backup was 2 seconds old at completion. Against that restored database, the rebuilt web app passed fresh Chromium sign-in for a platform administrator, organization administrator and tenant. Authenticated deep health returned 200 and the organization and tenant payment pages loaded. The fixture had no payments. Recovery of existing transaction records, receipts and stored documents remains open.

## Production recovery evidence to record

| Gate | Evidence required |
| --- | --- |
| Encrypted off-site retention | Backup timestamps and checksums, storage region and separate access boundary, encryption and key recovery evidence, restore access test and observed lifecycle expiry. Reconcile the retention schedule with approved policy. |
| Object recovery | Restore a historical version of a fictional private attachment into isolated storage. Match the checksum and database reference, verify an authorized download and confirm that cross-organization access is denied. Record how deletion and backup expiry apply to versioned objects. |
| Full application recovery | Restore the database, object store, secrets and selected deployment into an isolated environment. Exercise fresh sign-in, lease and payment history, receipt retrieval, permissions and job health using disposable recipients and accounts. |
| Recovery objectives | Record approved maximum data loss and time to restore usable service. Measure data loss from the outage cutoff to the latest recoverable committed data. Measure recovery time through application smoke completion and compare both results with the approved targets. |

Keep controlled evidence and sign-off in the operations record. The local restore durations measure database recovery only.
