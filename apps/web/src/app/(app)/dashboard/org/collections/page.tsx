import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { memberHasOrgPermission } from "@/lib/permissions/role-matrix";
import { ManagementWorkspace, type ManagementQuery } from "@/features/org-management/workspace";
import { requireOrgManagement } from "@/features/org-management/access";
import { collectionsData, type CollectionQuery } from "@/features/collections/queries";
import { CollectionsView } from "@/features/collections/view";
import { canAccessWorkspacePath } from "@/lib/permissions/workspace-access";
export const dynamic = "force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<CollectionQuery & ManagementQuery>}) {
  const query=await searchParams;
  if(query.view==="promises"||query.status)return <ManagementWorkspace section="collections" query={query}/>;
  const session=await requireOrgManagement("collections");
  const canReview = session.membershipScope?.scopeType === "ORG" &&
    canAccessWorkspacePath(session, "/dashboard/org/payments") && memberHasOrgPermission(session, "payments.manage");
  const exceptions = canReview ? await prisma.bankPaymentException.count({ where: { orgId: session.activeOrgId!, resolvedAt: null } }) : 0;
  const data = await collectionsData(session, query);
  const exceptionQuery = new URLSearchParams({
    collectionView: data.view, collectionQuery: data.q, collectionPage: String(data.page),
  });
  return <>
    {canReview && <Link className="inline-flex min-h-11 items-center font-semibold underline" href={`/dashboard/org/payments/exceptions?${exceptionQuery}`}>
      Bank payment exceptions ({exceptions})
    </Link>}
    <CollectionsView
      data={data}
      canReviewPayments={canAccessWorkspacePath(session, "/dashboard/org/payments")}
      canRemind={canAccessWorkspacePath(session, "/dashboard/org/notifications")}
      canSetup={canAccessWorkspacePath(session, "/dashboard/org/setup")}
      canTenantRecords={canAccessWorkspacePath(session, "/dashboard/org/tenants")}
    />
  </>;
}
