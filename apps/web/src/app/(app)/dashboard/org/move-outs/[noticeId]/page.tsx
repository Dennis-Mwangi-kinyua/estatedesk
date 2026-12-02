import { ScheduleForm } from "@/features/move-outs/components/schedule-form";
import { ReleaseUnitForm } from "@/features/move-outs/components/release-unit-form";
import { RefundForm } from "@/features/move-outs/components/refund-form";
import { canInspectUnit } from "@/lib/move-outs/inspection-scope";
import { getMoveOutInspectors } from "@/app/(app)/move-outs/_lib/queries";
import { formatDate, formatDateTime } from "@/app/(app)/move-outs/_lib/helpers";
import { memberHasOrgPermission } from "@/lib/permissions/role-matrix";
import { notFound } from "next/navigation";
import Link from "@/components/navigation/workspace-link";
import { prisma } from "@/lib/prisma";
import { requireManagementAccess } from "@/lib/permissions/guards";
import { decodePublicId, encodePublicId } from "@/lib/public-id";
import { latestArrearsApproval } from "@/lib/move-outs/arrears-approval";
import { nairobiDate } from "@/lib/move-outs/validation";
import { CloseoutForm } from "@/features/move-outs/components/closeout-form";
import { ArrearsReview } from "@/features/move-outs/components/arrears-review";
import { MoveOutProgress } from "@/features/move-outs/components/progress";
import { SettlementSummary } from "@/features/move-outs/components/settlement-summary";
import { closeMoveOutAction } from "@/lib/move-outs/management-actions";
import { hasRefundAuthorization } from "@/lib/move-outs/refund";
import { canAccessWorkspacePath } from "@/lib/permissions/workspace-access";
import { scopedUnitWhere } from "@/lib/permissions/record-scope";

export const dynamic = "force-dynamic";
export default async function HandoverPage({ params }: { params: Promise<{ noticeId: string }> }) {
  const session = await requireManagementAccess();
  const noticeId = decodePublicId((await params).noticeId, "move-out-notice");
  const notice = await prisma.moveOutNotice.findFirst({ where: { id: noticeId, lease: { orgId: session.activeOrgId!, deletedAt: null, unit: scopedUnitWhere(session.activeOrgId!, session.membershipScope) } }, include: { tenant: true, inspection: { include: { inspector: { select: { fullName: true } } } }, lease: { include: { unit: { include: { property: true } } } } } });
  if (!notice) notFound();
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: session.activeOrgId! }, select: { currencyCode: true } });
  const approval = await latestArrearsApproval(prisma, session.activeOrgId!, notice.id);
  const inspectors = ["SUBMITTED", "INSPECTION_SCHEDULED"].includes(notice.status)
    ? (await getMoveOutInspectors(session.activeOrgId!)).filter(inspector => canInspectUnit([inspector], notice.lease.unit)) : [];
  const inspectorOptions = Array.from(new Map(inspectors.map(inspector => [inspector.userId, { id: inspector.userId, label: `${inspector.user.fullName} (${inspector.role})` }])).values());
  const closeout = notice.closeout && typeof notice.closeout === "object" && !Array.isArray(notice.closeout) ? notice.closeout : {};
  const inspectionUrl = notice.inspection ? `/dashboard/org/inspections/${encodePublicId(notice.inspection.id, "inspection")}` : "#inspection";
  const closed = notice.status === "CLOSED";
  const inspected = closed || notice.status === "INSPECTION_COMPLETED";
  const approvalPending = approval?.action === "MOVE_OUT_ARREARS_REQUESTED";
  const unitStatus = notice.lease.unit.status;
  const anotherLease = closed && await prisma.lease.findFirst({
    where: { orgId: session.activeOrgId!, unitId: notice.lease.unitId, deletedAt: null, status: { in: ["ACTIVE", "PENDING"] } },
    select: { id: true },
  });
  const refundPending = closed && closeout.refundStatus === "PENDING";
  const refundAmount = Number(closeout.refundDue);
  const refundAuthorized = refundPending && Number.isFinite(refundAmount) && refundAmount > 0 &&
    await hasRefundAuthorization(prisma, session.activeOrgId!, notice.id, refundAmount, closeout);
  const ready = closed && unitStatus === "VACANT" && !anotherLease;
  const checklist = [
    { title: "Inspection", complete: inspected, detail: inspected ? "Inspection complete" :
      notice.inspection ? `${notice.inspection.inspector.fullName} · ${formatDateTime(notice.inspection.scheduledAt)}` : "Property team · Schedule inspection", href: notice.inspection || !inspected ? inspectionUrl : null },
    { title: "Settlement and handover", complete: closed, detail: closed ? "Handover confirmed" : approvalPending ?
      "Authorised approver · Review the arrears request" : inspected ? "Property team · Review deposit, bills and deductions" : "Waiting for inspection", href: !closed && approvalPending ? "#arrears-review" : "#handover" },
    { title: "Deposit refund", complete: closed && ["REFUNDED", "NOT_DUE"].includes(String(closeout.refundStatus)), detail: !closed ?
      "Waiting for handover" : refundPending ? (refundAuthorized ? "Property team · Record the paid refund and attach proof" : "Approver · Authorize the deposit refund") :
      closeout.refundStatus === "REFUNDED" ? "Refund recorded as paid" : closeout.refundStatus === "NOT_DUE" ? "No refund due" : "Review the recorded settlement",
      href: !closed ? null : closeout.refundStatus === "PENDING" ? "#refund" : "#handover" },
    { title: "Ready to let", complete: ready, detail: !closed ? "Waiting for handover" : ready ? "Unit is vacant and ready to let." :
      anotherLease ? "Unit has an active or pending lease" : unitStatus === "UNDER_MAINTENANCE" ?
      "Property team · Confirm repairs and cleaning before release" : `Unit status: ${unitStatus.toLowerCase().replaceAll("_", " ")}`, href: closed ? "#unit-readiness" : null },
  ];
  return <div className="org-theme-content mx-auto w-full max-w-7xl min-w-0 space-y-6 px-4 py-6 pb-28 text-foreground sm:px-6 lg:px-8">
    <Link href="/dashboard/org/move-outs" className="inline-flex min-h-11 items-center text-sm font-medium text-primary">← Back to move-outs</Link>
    <header className="space-y-3 rounded-3xl border border-border bg-card p-5 sm:p-8"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tenant move-out and clearance</p><h1 className="text-2xl font-semibold sm:text-3xl">{notice.tenant.fullName} — move-out notice</h1><p className="text-sm text-muted-foreground">{notice.lease.unit.property.name} · Unit {notice.lease.unit.houseNo}</p><MoveOutProgress status={notice.status} closeout={notice.closeout} approvalStatus={approval?.action} /></header>
    {notice.status !== "CANCELLED" && <section className="space-y-3" aria-labelledby="closeout-checklist">
      <h2 id="closeout-checklist" className="text-lg font-semibold">Closeout checklist</h2>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {checklist.map(step => <li key={step.title} className="rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{step.title}</h3>
            {step.complete && <span className="text-xs font-medium text-primary">Complete</span>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{step.detail}</p>
          {step.href?.startsWith("/") ? <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline" href={step.href}>Open inspection</Link> :
            step.href && (inspected || step.href === "#inspection") &&
            <a className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline" href={step.href}>View {step.title.toLowerCase()}</a>}
        </li>)}
      </ol>
    </section>}
    <section className="rounded-3xl border border-border bg-card p-5 sm:p-8" aria-labelledby="notice-details-heading">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="notice-details-heading" className="text-lg font-semibold">Notice details</h2><a href={`/api/move-outs/${encodePublicId(notice.id, "move-out-notice")}/report`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary">{notice.status === "CLOSED" ? "Download final statement" : "Download move-out report"}</a></div>
      <dl className="mt-5 grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-4"><div><dt className="text-muted-foreground">Notice received</dt><dd className="mt-1 font-semibold">{formatDate(notice.noticeDate)}</dd></div><div><dt className="text-muted-foreground">Move-out date</dt><dd className="mt-1 font-semibold">{formatDate(notice.moveOutDate)}</dd></div><div><dt className="text-muted-foreground">Inspection</dt><dd className="mt-1 font-semibold">{notice.inspection ? formatDateTime(notice.inspection.scheduledAt) : "Not scheduled"}</dd></div><div><dt className="text-muted-foreground">Inspector</dt><dd className="mt-1 font-semibold">{notice.inspection?.inspector.fullName ?? "Not assigned"}</dd></div></dl>
    </section>
    {["SUBMITTED", "INSPECTION_SCHEDULED"].includes(notice.status) ? <section id="inspection" className="scroll-mt-24 space-y-4 rounded-3xl border border-border bg-card p-5 sm:p-8"><h2 className="text-lg font-semibold">{notice.inspection ? "Manage inspection" : "Schedule inspection"}</h2><p className="text-sm text-muted-foreground">Choose an inspector and a suitable date before proceeding to settlement and handover.</p>{inspectorOptions.length ? <ScheduleForm noticeId={notice.id} reschedule={Boolean(notice.inspection)} inspectors={inspectorOptions} /> : <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Add active staff in this unit’s scope before scheduling an inspection.</p>}{notice.inspection && <Link href={inspectionUrl} className="inline-flex min-h-11 items-center text-sm font-medium text-primary">Open inspection report</Link>}</section> : null}
    {closed && <section id="unit-readiness" className="scroll-mt-24 space-y-5 rounded-3xl border border-border bg-card p-5 sm:p-8">
      <h2 className="text-lg font-semibold">Unit readiness and deposit refund</h2>
      <p role="status" className="text-sm text-muted-foreground">{checklist[3].detail}</p>
      {unitStatus === "UNDER_MAINTENANCE" && !anotherLease && <ReleaseUnitForm noticeId={notice.id} />}
      {refundPending && <div id="refund" className="scroll-mt-24 border-t pt-4">
        <h3 className="font-semibold">Refund due {Number.isFinite(refundAmount) && new Intl.NumberFormat("en-KE", { style: "currency", currency: org.currencyCode }).format(refundAmount)}</h3>
        {refundAuthorized ? <RefundForm noticeId={notice.id} expectedAmount={refundAmount.toFixed(2)} /> :
          <p className="mt-2 text-sm text-muted-foreground">Refund authorization is required before payment can be recorded.
            {canAccessWorkspacePath(session, "/dashboard/org/approvals") && <><br /><Link className="inline-flex min-h-11 items-center font-semibold text-primary underline" href="/dashboard/org/approvals">Open approval centre</Link></>}
          </p>}
      </div>}
    </section>}
    {approval && <section id="arrears-review" className="scroll-mt-24 space-y-4 rounded-3xl border border-border bg-card p-5 sm:p-8"><h2 className="text-lg font-semibold">Arrears approval review</h2><p className="text-sm font-medium">{approval.action === "MOVE_OUT_ARREARS_REQUESTED" ? "Awaiting approval" : approval.action === "MOVE_OUT_ARREARS_APPROVED" ? "Approved for the reviewed settlement" : "Request rejected"}</p><dl className="grid gap-4 text-sm sm:grid-cols-3"><div><dt className="text-muted-foreground">Remaining amount owed</dt><dd className="mt-1 font-semibold">{Number(approval.metadata.amountOwed ?? 0).toFixed(2)} {org.currencyCode}</dd></div><div><dt className="text-muted-foreground">Requested handover date</dt><dd className="mt-1">{String(approval.metadata.date ?? "")}</dd></div><div><dt className="text-muted-foreground">Request reason</dt><dd className="mt-1 whitespace-pre-wrap break-words">{String(approval.metadata.reason ?? "")}</dd></div></dl><SettlementSummary closeout={approval.metadata} />{approval.metadata.reviewNote && <p className="text-sm">Approver note: {String(approval.metadata.reviewNote)}</p>}{approval.action === "MOVE_OUT_ARREARS_REQUESTED" && notice.status === "INSPECTION_COMPLETED" && (memberHasOrgPermission(session, "move-outs.arrears.approve") ? <ArrearsReview noticeId={notice.id} requestId={approval.id} /> : <p className="text-sm text-muted-foreground">An admin or authorised approver has been notified. Handover remains blocked until approval.</p>)}</section>}
    <div id="handover" className="scroll-mt-24">
    {notice.status === "INSPECTION_COMPLETED" ? <CloseoutForm approvalRevision={approval?.id} noticeId={notice.id} dateLimit={nairobiDate()} action={closeMoveOutAction} /> : notice.status === "CLOSED" ? <section className="rounded-3xl border border-border bg-card p-5"><h2 className="mb-4 text-lg font-semibold">Handover completed</h2><SettlementSummary closeout={notice.closeout} /></section> : notice.status === "CANCELLED" ? <section className="rounded-3xl border border-border bg-card p-5 sm:p-8"><h2 className="text-lg font-semibold">Notice withdrawn</h2><p className="mt-2 text-sm text-muted-foreground">The lease continues. No handover is required for this notice.</p></section> : !["SUBMITTED", "INSPECTION_SCHEDULED"].includes(notice.status) ? <section className="space-y-4 rounded-3xl border border-border bg-card p-5"><h2 className="text-lg font-semibold">Complete inspection before handover</h2><p className="text-sm text-muted-foreground">Schedule and complete the inspection from the move-out desk, then return here to review the settlement.</p>{notice.inspection && <Link href={inspectionUrl} className="inline-flex min-h-11 items-center text-primary">Open inspection</Link>}</section> : null}
    </div>
  </div>;
}
