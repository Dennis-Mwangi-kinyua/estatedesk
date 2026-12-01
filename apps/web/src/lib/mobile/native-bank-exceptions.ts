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

const canRecordBankException = (session: AppSession) =>
  memberHasOrgPermission(session, "payments.record") && memberHasOrgPermission(session, "payments.verify");

const operations = {
  "bank-exception.assign": "assign",
  "bank-exception.match": "match",
  "bank-exception.allocate": "allocate",
} as const;

function bankExceptionOperation(actionId: string) {
  return Object.hasOwn(operations, actionId) ? operations[actionId as keyof typeof operations] : undefined;
}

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
    actions: [
      { id: "bank-exception.assign", title: "Assign owner" },
      { id: "bank-exception.match", title: "Match existing bank payment" },
      ...(canRecordBankException(session) && row.statementDate <= new Date()
        ? [{ id: "bank-exception.allocate", title: "Record bank payment" }] : []),
    ],
  })) };
}

export async function nativeBankExceptionDefinition(session: AppSession, path: string, actionId: string, recordId?: string, search = ""): Promise<NativeActionDefinition | null> {
  const operation = bankExceptionOperation(actionId);
  if (path !== BANK_EXCEPTIONS_PATH || !recordId || !canReviewBankExceptions(session) ||
      !operation) return null;
  const orgId = session.activeOrgId!;
  const row = await prisma.bankPaymentException.findFirst({ where: { id: recordId, orgId, resolvedAt: null }, select: { amount: true, transactionRef: true, statementDate: true, org: { select: { currencyCode: true } } } });
  if (!row) return null;
  if (operation === "allocate") {
    if (!canRecordBankException(session) || row.statementDate > new Date()) return null;
    const query = search.trim().slice(0, 100);
    const leases = query.length < 2 ? [] : await prisma.lease.findMany({
      where: { orgId, deletedAt: null, status: { in: ["ACTIVE", "TERMINATED"] },
        tenant: { orgId, deletedAt: null, fullName: { contains: query, mode: "insensitive" } } },
      take: 25, orderBy: [{ startDate: "desc" }, { id: "asc" }],
      select: { id: true, startDate: true, status: true, tenant: { select: { fullName: true } },
        unit: { select: { houseNo: true, property: { select: { name: true } } } } },
    });
    return {
      id: actionId, title: "Record bank payment", submitLabel: "Record and reconcile",
      description: `${row.transactionRef} · ${row.org.currencyCode} ${row.amount} · ${row.statementDate.toISOString().slice(0, 10)}`,
      confirmation: "Record this statement payment against the selected lease and reconcile the bank row?",
      groups: [{ id: "review", title: "Payment details", fields: [
        { name: "leaseId", label: "Tenant lease", type: "select", searchable: true, required: true, maxLength: 100,
          options: leases.map(lease => ({ value: lease.id, label: `${lease.tenant.fullName} · ${lease.unit.property.name} / ${lease.unit.houseNo} · ${lease.startDate.toISOString().slice(0, 10)} · ${lease.status === "ACTIVE" ? "Active" : "Ended"}` })) },
        { name: "note", label: "Review note (at least 5 characters)", type: "multiline", required: true, maxLength: 2000 },
        { name: "confirm", label: "I reviewed this bank row and the selected lease", type: "checkbox", required: true },
      ] }],
    };
  }
  const assign = operation === "assign";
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
  const operation = bankExceptionOperation(actionId);
  if (!recordId || !operation) return { error: "Choose a valid bank exception action." };
  form.set("exceptionId", recordId);
  form.set("operation", operation);
  const { resolveBankPaymentException } = await import("@/lib/payments/bank-payment-exceptions");
  const result = await resolveBankPaymentException(session, form);
  revalidatePath(BANK_EXCEPTIONS_PATH);
  revalidatePath("/dashboard/org/payments");
  revalidatePath("/dashboard/org/collections");
  return result;
}
