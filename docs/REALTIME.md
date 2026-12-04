# Workspace live updates

Production release, 22 October 2026: deployed as `dpl_421aMiM2SctJN5Ji7XH1dyEz7mrB` on `https://estatedesk.co.ke`. The approved sensitive realtime connection is configured and direct LISTEN/NOTIFY was verified. All 87 migrations are applied and 69 table triggers are installed. The migration initially encountered an existing view; it was corrected to select base tables only, regression-tested locally, marked rolled back and reapplied successfully. The deployed endpoint rejects an invalid session. Authenticated multi-user realtime/device smoke tests remain pending.

Authenticated web workspaces use one Server-Sent Events stream per visible tab at `/api/realtime`. PostgreSQL triggers send scope-only invalidations after commits; the browser groups signals and refreshes the current page through its existing authorized server reads. Hidden/offline tabs disconnect. Changes wait while an input is focused, and reconnects reconcile missed signals when the scoped revision has changed. This is invalidation, not offline replication or financial settlement confirmation.

## Deployment

1. Review and apply `20261022140000_workspace_realtime_signals` with the normal migration process.
2. Configure server-only `REALTIME_DATABASE_URL`, or `DIRECT_URL`, with a direct PostgreSQL connection supporting session-level `LISTEN`. Do not use a transaction pooler. The listener shares one connection per active application process and closes it after its last subscriber leaves.
3. Deploy web code with streaming responses enabled. For local web development, enable `NEXT_PUBLIC_DEV_BACKGROUND_REFRESH=true`. The route has a 60-second runtime budget and rotates streams after 50 seconds to renew authentication. Verify the host supports that duration; each open stream consumes runtime resources. Estimate connection/runtime capacity before scaling.
4. With two authorized accounts, update a unit/payment/issue in one tab and confirm the other updates after commit. Check another organization's account receives no scoped update. Exercise typing, hidden tabs, offline recovery, session expiry and logout.

If streaming is unavailable, the client retries with jittered exponential backoff and uses a 90-second visible-tab refresh fallback. That fallback is not realtime. Heartbeats perform no database queries, but connection establishment authenticates the session, and a reconnect with changed or uncertain state refreshes the current page. Broad organization invalidations can still refresh an unrelated page within the same organization; this implementation does not claim that all database traffic is eliminated.

Triggers cover existing organization/user-scoped tables, organization/user roots, platform controls/onboarding/messages/job runs, and provider job applications/payments/reviews through their parent job. The provider portal subscribes too; marketplace invalidations require a server-verified active provider. Read-side audit, session heartbeat, push transport and export rows are excluded to prevent refresh loops. Add corresponding triggers when introducing new tables, especially child tables without organization or user identifiers. Public marketing pages remain outside the authenticated stream. Native push delivery is independent of the foreground stream.

Signals contain no records. Server-side session resolution selects the active organization/user; only platform administrators viewing the platform workspace receive the platform signal. Record visibility and mutation authorization remain enforced by existing reads/actions. Scope signals are organization-level, so scoped members may receive an invalidation for a record they cannot read; they receive no contents or identifiers from it.

`LISTEN`/`NOTIFY` does not retain events for disconnected clients. The first read after subscription and every reconnect reconcile current data. PostgreSQL delivers notifications only after successful transaction commit and folds identical notifications within one transaction: [NOTIFY documentation](https://www.postgresql.org/docs/current/sql-notify.html), [LISTEN setup semantics](https://www.postgresql.org/docs/current/sql-listen.html).

Verification: `node --import tsx --test tests/unit/realtime-*.test.ts`. The transaction integration test requires an explicitly configured disposable local `TEST_DATABASE_URL` and runs from `tests/integration/realtime-signals.integration.ts`.

## Authenticated native workspaces

Current native builds subscribe to `/api/mobile/realtime` while signed in and in the foreground. Today, dashboard summaries, record workspaces and opened service lists re-read their authorized API data when a committed change arrives. Refreshes are grouped and wait during keyboard entry and mutations. Record workspaces keep the current search and page, and pause record refresh while an action form is open. The app reconciles on resume or reconnect, with a 90-second refresh fallback when streaming is unavailable. Older builds continue to use their existing refresh behavior.

Apply `20261204123000_realtime_workflow_scopes` after the existing workspace triggers. It covers newer CRM, renewals, recruitment, support and export-request records. Support changes invalidate the case owner and platform operators. Audit and transport writes remain excluded from the trigger inventory to avoid read-driven refresh loops.

Verify foreground and background behavior on installed iOS and Android builds using two accounts. Check that an update from one account reaches the authorized screen on the other, that a different organization receives no scoped event, and that reconnect preserves drafts, active filters and pagination. Gate and payment submissions continue to check current server state when requested.

## Database load and caching

A successful stream rotation can resume from an opaque checkpoint. The server authenticates the request again and checks the checkpoint against its current scoped revision. If the revision matches, the client keeps its current view without rereading its records. The server groups bursts of changes before notifying clients. A changed scope, a new process, or lost listener history causes a full reconciliation. Today also refreshes time-derived deadlines and ages periodically.

Organization dashboard summaries, operating and review queues, and personal badge counts share bounded, in-process read caches. Concurrent requests for the same key share one in-flight read. Healthy listener revisions invalidate entries on committed changes. Cached results expire after 5–15 seconds to limit staleness for time-dependent data. Without a healthy listener, concurrent reads still coalesce, and completed results expire immediately. Organization summaries and queues are keyed by organization. Platform review data requires a platform administrator, and badge counts are scoped to the user, organization and role. Session verification, permission decisions and financial writes continue to use the authoritative paths.

The organization dashboard uses realtime and its degraded-mode fallback for refresh, so a healthy tab makes no separate 30-second dashboard poll. The operating queue reads one extra preview row per group and runs an exact count only when the preview overflows. Platform Today selects each job’s latest completed run in PostgreSQL before sending rows to the application.

Measure authenticated database reads per page view and per committed update before sizing production infrastructure. Idle tests should cover stream rotation, an active write burst, a listener outage and requests routed to different application processes.

## Cross-instance revisions and topic subscriptions

Deploy the updated web code before applying `20261204143000_shared_realtime_revisions`. The updated listener accepts both the original scope-only signals and the new scope-and-topic signals. The migration persists scope and topic revisions in the same transaction as the change, with sharded revision rows for high-volume scopes. It stores no customer records in the revision table.

After applying the migration, set `REALTIME_SHARED_REVISIONS=true` consistently across the app instances. They must use the same PostgreSQL primary and signing secret. Revision reads batch across simultaneous connections and reuse a short-lived revision while the instance’s listener remains healthy. A failed lookup falls back to that instance’s checkpoint. Confirm cross-instance reconnects and monitor write latency before enabling the setting broadly.

Set `REALTIME_SHARED_READ_CACHE=true` when the application’s Next.js Data Cache is shared across hosts. Use a shared Next.js cache handler if the deployment’s default cache is instance-local. Organization summaries, operating queues, and review queues use the shared revision as part of their cache key and retain their local in-flight coalescing. Keep request authentication and role checks in front of these reads.

Inventory lists subscribe to inventory, leasing, and maintenance changes. Inbox and support views subscribe to their own relevant topics. Unmapped changes still invalidate subscribed views, and multi-area pages such as Today continue to receive the full authorized stream.
