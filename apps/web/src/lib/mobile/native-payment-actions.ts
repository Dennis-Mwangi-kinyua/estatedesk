import "server-only";
import type { NativeActionDefinition, NativeActionLink } from "@estatedesk/contracts/mobile";
import type { AppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { memberHasOrgPermission } from "@/lib/permissions/role-matrix";
import { paymentReconciliationBlocker } from "@/lib/payments/reconciliation-policy";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { getURLFromRedirectError } from "next/dist/client/components/redirect";

const path = "/dashboard/org/payments";

export function nativePaymentActions(session: AppSession, payment?: { verificationStatus: string; gatewayStatus: string; reconciliationStatus: string; reversedAt: Date | null; remittedToKra: boolean }): NativeActionLink[] {
  if (session.membershipScope?.scopeType !== "ORG" || !memberHasOrgPermission(session, "payments.manage")) return [];
  if (!payment) return [{ id: "payment.import-statement", title: "Match bank statement" }];
  const actions: NativeActionLink[] = [];
  if (!paymentReconciliationBlocker(payment) && payment.reconciliationStatus !== "RECONCILED") actions.push({ id: "payment.reconcile", title: "Mark reconciled" });
  if (!payment.reversedAt && !["DISPUTED", "REVERSED"].includes(payment.reconciliationStatus) && payment.verificationStatus !== "REVERSED") actions.push({ id: "payment.dispute", title: "Flag for reconciliation review" });
  if (payment.verificationStatus === "VERIFIED" && !payment.reversedAt && !payment.remittedToKra) actions.push({ id: "payment.reverse", title: "Reverse verified payment", destructive: true });
  return actions;
}

export async function nativePaymentDefinition(session: AppSession, workspacePath: string, id: string, recordId?: string): Promise<NativeActionDefinition | null> {
  if (workspacePath !== path || !session.activeOrgId || !nativePaymentActions(session).length) return null;
  const payment = recordId ? await prisma.payment.findFirst({
    where: { id: recordId, orgId: session.activeOrgId },
    select: { verificationStatus: true, gatewayStatus: true, reconciliationStatus: true, reversedAt: true, remittedToKra: true, amount: true, reference: true, externalReference: true, org: { select: { currencyCode: true } } },
  }) : undefined;
  if (recordId && !payment) return null;
  const action = nativePaymentActions(session, payment ?? undefined).find(action => action.id === id);
  if (!action) return null;
  const reverse = id === "payment.reverse";
  const statement = id === "payment.import-statement";
  return {
    ...action, submitLabel: action.title,
    description: payment ? `${payment.org.currencyCode} ${payment.amount} · ${payment.externalReference ?? payment.reference ?? "Payment"}`
      : "Choose or paste a bank statement CSV with the columns transactionId, amount, paidAt and optional payerName.",
    confirmation: reverse ? "Reverse the payment and correct its allocations and ledger entries?" : `${action.title}?`,
    groups: [{ id: "payment", title: action.title, fields: [{
      name: statement ? "csv" : reverse ? "reason" : "notes",
      label: statement ? "Bank statement CSV" : reverse ? "Reversal reason (at least 10 characters)" : "Reconciliation notes",
      type: "multiline", fileType: statement ? "csv" : undefined, required: statement || reverse, maxLength: statement ? 100_000 : 2_000,
    }] }],
  };
}

export async function executeNativePaymentAction(id: string, recordId: string | undefined, form: FormData) {
  const { disputePaymentReconciliationAction, importBankStatementAction, reconcilePaymentAction } = await import("@/app/(app)/dashboard/org/payments/_lib/reconciliation-actions");
  const { reverseVerifiedPaymentAction } = await import("@/app/(app)/dashboard/org/payments/_lib/reverse-payment-actions");
  const actions = { "payment.reverse": reverseVerifiedPaymentAction, "payment.reconcile": reconcilePaymentAction, "payment.dispute": disputePaymentReconciliationAction, "payment.import-statement": importBankStatementAction };
  const execute = actions[id as keyof typeof actions];
  if (!execute || !Object.hasOwn(actions, id)) return { error: "Payment action unavailable." };
  if (recordId) form.set("paymentId", recordId);
  if (id === "payment.import-statement") form.set("statement", new File([String(form.get("csv") ?? "")], "statement.csv", { type: "text/csv" }));
  try { await execute(form); }
  catch (error) {
    if (!isRedirectError(error)) throw error;
    const target = new URL(getURLFromRedirectError(error) ?? "/", "https://estatedesk.invalid");
    const message = target.searchParams.get("message");
    if (target.origin !== "https://estatedesk.invalid" || target.pathname !== path || !message) throw error;
    return target.searchParams.get("messageType") === "success" ? { ok: true as const, message } : { error: message };
  }
  return { error: "Unable to verify the result. Refresh the payments before retrying." };
}
