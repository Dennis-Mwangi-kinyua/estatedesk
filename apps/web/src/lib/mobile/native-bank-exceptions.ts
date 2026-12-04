import "server-only";
import { revalidatePath } from "next/cache";
import type { NativeActionDefinition } from "@estatedesk/contracts/mobile";
import type { AppSession } from "@/lib/auth/session";
import { memberHasOrgPermission } from "@/lib/permissions/role-matrix";
import { prisma } from "@/lib/prisma";
import { card } from "./native-records-display";

export const BANK_EXCEPTIONS_PATH = "/dashboard/org/payments/exceptions";
export const canReviewBankExceptions = (session: AppSession) =>
  !!session.activeOrgId && session.membershipScope?.scopeType === "ORG" && memberHasOrgPermission(session, "payments.manage");

export async function nativeBankExceptionRecords(session: AppSession, q: string, page: number, id?: string) {
  if (!canReviewBankExceptions(session)) return { records: [], searchable: false };
  const contains = { contains: q, mode: "insensitive" as const };
  const rows = await prisma.bankPaymentException.findMany({
    where: { orgId: session.activeOrgId!, resolvedAt: null, ...(id ? { id } : {}), ...(q ? { OR: [{ transactionRef: contains }, { payerName: contains }] } : {}) },
    skip: id ? 0 : (page - 1) * 25, take: id ? 1 : 26, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, transactionRef: true, amount: true, statementDate: true, payerName: true, reason: true, ownerUserId: true, org: { select: { currencyCode: true } } },
  });
  const owners = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.map(row => row.ownerUserId))] },
    memberships: { some: { orgId: session.activeOrgId!, deactivatedAt: null, employmentEndedAt: null } } }, select: { id: true, fullName: true } });
  return { records: rows.map(row => ({
    ...card(row.id, row.transactionRef, row.reason, { Amount: `${row.org.currencyCode} ${row.amount}`, Date: row.statementDate,
      Payer: row.payerName || "Not supplied", Owner: owners.find(owner => owner.id === row.ownerUserId)?.fullName ?? "Choose an active owner" }),
    actions: [{ id: "bank-exception.assign", title: "Assign owner" }, { id: "bank-exception.match", title: "Match existing bank payment" }],
  })) };
}

export async function nativeBankExceptionDefinition(session: AppSession, path: string, actionId: string, recordId?: string): Promise<NativeActionDefinition | null> {
  if (path !== BANK_EXCEPTIONS_PATH || !recordId || !canReviewBankExceptions(session) ||
      !["bank-exception.assign", "bank-exception.match"].includes(actionId)) return null;
  const orgId = session.activeOrgId!;
  const row = await prisma.bankPaymentException.findFirst({ where: { id: recordId, orgId, resolvedAt: null }, select: { amount: true, transactionRef: true } });
  if (!row) return null;
  const assign = actionId === "bank-exception.assign";
  const options = assign ? (await prisma.membership.findMany({
    where: { orgId, scopeType: "ORG", role: { in: ["ADMIN", "MANAGER", "ACCOUNTANT", "OFFICE"] },
      deactivatedAt: null, employmentEndedAt: null, user: { status: "ACTIVE", deletedAt: null } },
    distinct: ["userId"], select: { userId: true, user: { select: { fullName: true } } },
  })).map(member => ({ value: member.userId, label: member.user.fullName })) : (await prisma.payment.findMany({
    where: { orgId, method: "BANK", amount: row.amount, verificationStatus: { in: ["VERIFIED", "NOT_REQUIRED"] }, gatewayStatus: "SUCCESS", reversedAt: null },
    take: 25, orderBy: [{ paidAt: "desc" }, { id: "asc" }],
    select: { id: true, reference: true, externalReference: true, payerTenant: { select: { fullName: true } } },
  })).map(payment => ({ value: payment.id, label: `${payment.externalReference ?? payment.reference ?? payment.id} · ${payment.payerTenant?.fullName ?? "Unidentified payer"}` }));
  const title = assign ? "Assign owner" : "Match existing bank payment";
  return { id: actionId, title, description: `${row.transactionRef} · ${row.amount}${!options.length ? "\nNo eligible options. Review this row on the web." : ""}`,
    submitLabel: title, confirmation: `${title}?`, groups: [{ id: "review", title, fields: [
      { name: assign ? "owner" : "paymentId", label: assign ? "Owner" : "Payment", type: "select", required: true, options },
      ...(!assign ? [{ name: "note", label: "Review note", type: "multiline" as const, required: true, maxLength: 2000 },
        { name: "confirm", label: "I reviewed the statement row and payment", type: "checkbox" as const, required: true }] : []),
    ] }] };
}

export async function executeNativeBankException(session: AppSession, actionId: string, recordId: string | undefined, form: FormData) {
  if (!recordId) return { error: "Choose a bank exception." };
  form.set("exceptionId", recordId);
  form.set("operation", actionId === "bank-exception.assign" ? "assign" : "match");
  const { resolveBankPaymentException } = await import("@/lib/payments/bank-payment-exceptions");
  const result = await resolveBankPaymentException(session, form);
  revalidatePath(BANK_EXCEPTIONS_PATH);
  revalidatePath("/dashboard/org/payments");
  revalidatePath("/dashboard/org/collections");
  return result;
}
