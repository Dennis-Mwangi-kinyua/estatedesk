import { CollectionPaymentReview } from "./_components/collection-payment-review";
import { collectionQueueHref } from "@/features/collections/policy";
import { RecordOrgPayment } from "@/features/charges/components/record-org-payment";
import { memberHasOrgPermission } from "@/lib/permissions/role-matrix";
import { requireOrgRole } from "@/lib/permissions/guards";
import { loadPaymentsPageData } from "./_lib/queries";
import type { PaymentsPageProps } from "./_lib/types";
import { PaymentsWorkspace } from "./_components/payments-workspace";

export const dynamic = "force-dynamic";

export default async function PaymentsPage({ searchParams }: PaymentsPageProps) {
  const session = await requireOrgRole(["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"]);

  if (!session.activeOrgId) {
    throw new Error("Missing active organization id in session");
  }

  const params = await searchParams;
  const q = typeof params?.q === "string" ? params.q.trim().slice(0, 100) : "";
  const paymentId = typeof params?.paymentId === "string" ? params.paymentId.trim().slice(0, 120) : undefined;
  const data = await loadPaymentsPageData(session.activeOrgId, q, session.membershipScope, paymentId);
  const back = collectionQueueHref({ q: params?.collectionQuery, view: params?.collectionView, page: params?.collectionPage });

  return (
    <>
      {paymentId && <CollectionPaymentReview payment={data.focusedPayment} back={back} currency={data.currencyCode}
        canVerify={data.pendingPayments.length > 0} canReconcile={data.reconciliationQueue.length > 0} />}
      <PaymentsWorkspace grantedPermissions={session.grantedPermissions} data={data} orgRole={session.activeOrgRole}
        recordPayment={memberHasOrgPermission(session, "payments.verify") ? <RecordOrgPayment orgId={session.activeOrgId} /> : null}
      />
    </>
  );
}
