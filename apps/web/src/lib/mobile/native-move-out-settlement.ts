import "server-only";
import type { NativeActionDefinition, NativeActionField, NativeActionLink } from "@estatedesk/contracts/mobile";
import type { AppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { latestArrearsApproval } from "@/lib/move-outs/arrears-approval";
import { calculateSettlement, moneyCents, parseCostItems } from "@/lib/move-outs/settlement";
import { nairobiDate, parseMoveOutDate } from "@/lib/move-outs/validation";
import { encodePublicId } from "@/lib/public-id";
import { latestMoveOutSettlementReport } from "@/lib/move-outs/settlement-report";
import { settlementApprovalKey } from "@/lib/move-outs/arrears-approval-key";

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function reportSettlement(metadata: unknown) {
  const report = record(metadata);
  if (typeof report.handoverDate !== "string") return null;
  return {
    date: report.handoverDate,
    ...calculateSettlement(moneyCents(report.depositHeld, "deposit"), moneyCents(report.outstandingBills, "bills"), parseCostItems(JSON.stringify(report.itemisedCosts))),
  };
}

const checkbox = (name: string, label: string, required = true): NativeActionField => ({ name, label, type: "checkbox", required });
const hidden = (name: string, defaultValue: string): NativeActionField => ({ name, label: name, type: "hidden", required: true, defaultValue });
const notes = (name: string, label: string): NativeActionField => ({ name, label, type: "multiline", required: true, maxLength: 2000 });

export function pendingRefundAmount(value: unknown): number | null {
  const closeout = record(value);
  const amount = Number(closeout.refundDue);
  return closeout.refundStatus === "PENDING" && Number.isFinite(amount) && amount > 0 ? amount : null;
}

function settlementSummary(settlement: ReturnType<typeof calculateSettlement>, currency: string) {
  return [
    `Final bills: ${currency} ${settlement.outstandingBills.toFixed(2)}`,
    `Deposit held: ${currency} ${settlement.depositHeld.toFixed(2)}`,
    ...settlement.itemisedCosts.map(item => `${item.description}: ${currency} ${item.amount.toFixed(2)}`),
    `Refund due: ${currency} ${settlement.refundDue.toFixed(2)}`,
    `Remaining arrears: ${currency} ${settlement.amountOwed.toFixed(2)}`,
  ].join("\n");
}

export async function nativeMoveOutFinancialDefinition(input: {
  action: NativeActionLink; noticeId: string; orgId: string; moveOutDate: Date; closeout: unknown; currency: string; description: string;
}): Promise<NativeActionDefinition | null> {
  const { action, noticeId, orgId, moveOutDate, closeout, currency, description } = input;
  const base = { ...action, submitLabel: action.title, description, confirmation: `${action.title}?` };
  if (action.id === "move-out.prepare-settlement") return { ...base, groups: [
    { id: "handover", title: "Proposed handover", description: "The report includes current bills, the posted deposit, and any final billing checks.",
      fields: [{ name: "actualMoveOutDate", label: "Handover date", type: "date", required: true, defaultValue: nairobiDate(moveOutDate > new Date() ? new Date() : moveOutDate) }] },
    { id: "costs", title: "Itemized costs", description: "Add damage, cleaning, or other agreed costs. Existing bill balances are included automatically.", repeat: true, fields: [
      { name: "costDescription", label: "Cost description", type: "text", required: true, maxLength: 200 },
      { name: "costAmount", label: "Cost amount", type: "decimal", required: true, maxLength: 13 },
    ] },
  ] };
  if (action.id === "move-out.record-refund") {
    const refund = pendingRefundAmount(closeout);
    if (refund === null) return null;
    return { ...base, description: `${description}\nRefund due: ${currency} ${refund.toFixed(2)}`,
      groups: [{ id: "proof", title: "Refund payment evidence", fields: [
        hidden("expectedRefundAmount", refund.toFixed(2)),
        { name: "refundReference", label: "Payment reference", type: "text", required: true, maxLength: 200 },
        { name: "refundMethod", label: "Payment method", type: "select", required: true,
          options: [{ value: "BANK", label: "Bank" }, { value: "MPESA", label: "M-Pesa" }, { value: "CASH", label: "Cash" }] },
        { name: "proof", label: "Proof of payment", type: "photo", required: true },
        checkbox("refundPaid", "I confirm the refund was paid"),
      ] }] };
  }
  const approval = await latestArrearsApproval(prisma, orgId, noticeId);
  if (action.id === "move-out.review-arrears") {
    if (approval?.action !== "MOVE_OUT_ARREARS_REQUESTED") return null;
    const reviewed = reportSettlement({ ...approval.metadata, handoverDate: approval.metadata.date });
    if (!reviewed) return null;
    return { ...base, description: `${description}\nHandover: ${reviewed.date}\n${settlementSummary(reviewed, currency)}\nRequest: ${String(approval.metadata.reason ?? "")}`, groups: [
      { id: "decision", title: "Arrears decision", fields: [
        hidden("requestId", approval.id),
        { name: "decision", label: "Decision", type: "select", required: true,
          options: [{ value: "APPROVED", label: "Approve handover with arrears" }, { value: "REJECTED", label: "Reject request" }] },
        notes("reason", "Review note"),
      ] },
    ] };
  }
  const report = await latestMoveOutSettlementReport(prisma, orgId, noticeId);
  const settlement = report && reportSettlement(report.metadata);
  if (!report || !settlement) return null;
  const reviewed = `${description}\nHandover: ${settlement.date}\n${settlementSummary(settlement, currency)}`;
  if (action.id === "move-out.request-arrears") {
    const key = settlementApprovalKey(settlement, settlement.date);
    if (settlement.amountOwed <= 0 || (approval?.metadata.key === key && approval.action !== "MOVE_OUT_ARREARS_REJECTED")) return null;
    return { ...base, description: reviewed, groups: [
      { id: "request", title: "Arrears request", fields: [hidden("expectedReportId", report.id), notes("approvalReason", "Reason for handover with arrears")] },
    ] };
  }
  const issues = record(report.metadata).issues;
  return { ...base, description: reviewed, groups: [
    { id: "handover", title: "Confirm handover", description: Array.isArray(issues) && issues.length ? issues.map(String).join("\n") : undefined,
      fields: [hidden("expectedReportId", report.id),
        checkbox("reportReviewed", "I opened and reviewed the current settlement PDF"),
        checkbox("keysReturned", "Keys were returned"),
        checkbox("balancesReviewed", "I reviewed the final balances"),
        checkbox("finalBillingConfirmed", "Final utility bills and rent adjustments were posted"),
        checkbox("unitReady", "The unit is ready to let", false), notes("notes", "Handover notes and deductions"),
      ] },
  ] };
}

export async function executeNativeMoveOutFinancialAction(request: Request, session: AppSession, actionId: string, noticeId: string, form: FormData) {
  const orgId = session.activeOrgId!;
  const { closeMoveOutAction, recordMoveOutRefundAction } = await import("@/app/(app)/move-outs/_lib/actions");
  const { requestArrearsApproval, decideArrearsApproval } = await import("@/features/move-outs/arrears-approval-actions");
  if (actionId === "move-out.prepare-settlement") {
    const date = String(form.get("actualMoveOutDate") ?? "");
    let costs;
    try {
      if (nairobiDate(parseMoveOutDate(date)) > nairobiDate()) return { error: "Choose a handover date no later than today." };
      const amounts = form.getAll("costAmount");
      costs = parseCostItems(JSON.stringify(form.getAll("costDescription").map((description, i) => ({ description, amount: amounts[i] }))));
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Check the proposed date and costs." };
    }
    const publicId = encodePublicId(noticeId, "move-out-notice");
    const url = new URL(`/api/move-outs/${publicId}/report`, request.url);
    url.searchParams.set("costItems", JSON.stringify(costs));
    const { renderMoveOutReport } = await import("@/lib/move-outs/render-report");
    const response = await renderMoveOutReport(new Request(url), session, noticeId, date);
    if (response.status === 400) return { error: "Choose a handover date within the active lease and no later than today." };
    if (response.status === 413) return { error: "The settlement PDF is too large to open on mobile. Open the report on the web before continuing." };
    if (!response.ok || !response.headers.get("content-type")?.includes("application/pdf")) return { error: "Could not generate the settlement report." };
    const bytes = Buffer.from(await response.arrayBuffer());
    return { ok: true as const, message: "Open and review the settlement PDF before confirming handover.", document: { filename: `move-out-${publicId}.pdf`, content: bytes.toString("base64") } };
  }
  if (actionId === "move-out.review-arrears") {
    const result = await decideArrearsApproval(form);
    return result.ok ? { ok: true as const, message: "Arrears decision saved." } : { error: result.error ?? "Could not save the decision." };
  }
  if (actionId === "move-out.record-refund") {
    const data = String(form.get("proof") ?? "");
    if (data.length > 350200 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(data)) return { error: "Attach a valid JPEG payment proof." };
    const proof = Buffer.from(data.slice(data.indexOf(",") + 1), "base64");
    if (proof.length > 250_000) return { error: "Choose a payment proof under 250 KB." };
    form.set("proof", new File([proof], "refund-proof.jpg", { type: "image/jpeg" }));
    const { RefundPaymentError } = await import("@/lib/move-outs/refund");
    try { await recordMoveOutRefundAction(form); }
    catch (error) {
      if (!(error instanceof RefundPaymentError)) throw error;
      return { error: error.message };
    }
    return { ok: true as const, message: "Paid refund and its evidence recorded." };
  }
  const report = await latestMoveOutSettlementReport(prisma, orgId, noticeId);
  const settlement = report && reportSettlement(report.metadata);
  if (!report || report.id !== form.get("expectedReportId") || !settlement) return { error: "The settlement report changed. Prepare and review the current report." };
  form.set("actualMoveOutDate", settlement.date);
  form.set("costItems", JSON.stringify(settlement.itemisedCosts));
  if (actionId === "move-out.request-arrears") {
    const result = await requestArrearsApproval(form);
    return result.ok ? { ok: true as const, message: "Arrears approval requested." } : { error: result.error ?? "Could not request approval." };
  }
  if (actionId !== "move-out.close") return { error: "Move-out action unavailable." };
  form.set("expectedOutstandingBills", settlement.outstandingBills.toFixed(2));
  form.set("depositHeld", settlement.depositHeld.toFixed(2));
  form.set("refundStatus", settlement.refundDue > 0 ? "PENDING" : "NOT_DUE");
  const result = await closeMoveOutAction(form);
  return result.ok ? { ok: true as const, message: "Handover confirmed and move-out closed." } : { error: result.error };
}
