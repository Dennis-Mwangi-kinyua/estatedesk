import "server-only";
import type { AppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { memberHasOrgPermission } from "@/lib/permissions/role-matrix";
import { normalizeTransactionReference } from "@/lib/payments/transaction-reference";
import { getCurrentPeriod } from "@/lib/ledger-utils";
import { verifyPayment } from "@/app/(app)/dashboard/org/payments/_lib/verify-payment";

export async function resolveBankPaymentException(session: AppSession, form: FormData) {
  if (!session.activeOrgId || session.membershipScope?.scopeType !== "ORG" || !memberHasOrgPermission(session, "payments.manage")) return { error: "Organization-wide payment access is required." };
  const orgId = session.activeOrgId!;
  const id = String(form.get("exceptionId") ?? "");
  const operation = String(form.get("operation") ?? "");
  const note = String(form.get("note") ?? "").trim();
  let message = "Bank exception updated.";

  try {
    await prisma.$transaction(async tx => {
      const row = await tx.bankPaymentException.findFirst({ where: { id, orgId, resolvedAt: null } });
      if (!row) throw new Error("This exception has already been resolved or is unavailable.");
      if (operation === "assign") {
        const owner = String(form.get("owner") ?? "");
        const membership = await tx.membership.findFirst({
          where: { orgId, userId: owner, scopeType: "ORG", role: { in: ["ADMIN", "MANAGER", "ACCOUNTANT", "OFFICE"] },
            employmentEndedAt: null, deactivatedAt: null, user: { status: "ACTIVE", deletedAt: null } },
          select: { userId: true },
        });
        if (!membership) throw new Error("Choose an active organization-wide team member.");
        await tx.bankPaymentException.update({ where: { id: row.id }, data: { ownerUserId: owner } });
        await tx.auditLog.create({ data: { orgId, actorUserId: session.userId, entityType: "BankPaymentException", entityId: row.id,
          action: "BANK_PAYMENT_EXCEPTION_ASSIGNED", metadata: { from: row.ownerUserId, to: owner } } });
        return;
      }
      if (note.length < 5 || note.length > 2000) throw new Error("Enter a reason between 5 and 2,000 characters.");
      if (form.get("confirm") !== "on") throw new Error("Confirm that you reviewed the bank row and proposed match.");
      let paymentId: string;
      if (operation === "match") {
        const payment = await tx.payment.findFirst({ where: { id: String(form.get("paymentId") ?? ""), orgId, method: "BANK",
          amount: row.amount, verificationStatus: { in: ["VERIFIED", "NOT_REQUIRED"] }, gatewayStatus: "SUCCESS", reversedAt: null }, select: { id: true } });
        if (!payment) throw new Error("Choose a successful bank payment with the exact statement amount.");
        paymentId = payment.id;
      } else if (operation === "allocate") {
        if (!memberHasOrgPermission(session, "payments.record") || !memberHasOrgPermission(session, "payments.verify")) {
          throw new Error("Recording and verifying payments both require permission.");
        }
        if (row.statementDate > new Date()) throw new Error("A future-dated statement row cannot be posted.");
        const lease = await tx.lease.findFirst({ where: { id: String(form.get("leaseId") ?? "").trim(), orgId, deletedAt: null,
          status: { in: ["ACTIVE", "TERMINATED"] }, tenant: { orgId, deletedAt: null } }, select: { id: true, tenantId: true, tenant: { select: { userId: true, fullName: true } } } });
        if (!lease) throw new Error("Choose an eligible lease in this organization.");
        const reference = normalizeTransactionReference(row.transactionRef);
        const duplicate = await tx.payment.findFirst({ where: { orgId, method: "BANK",
          OR: [{ externalReference: { equals: reference, mode: "insensitive" } }, { reference: { equals: reference, mode: "insensitive" } }] }, select: { id: true } });
        if (duplicate) throw new Error("A bank payment already uses this reference. Review and match the existing record.");
        const period = getCurrentPeriod(row.statementDate);
        const payment = await tx.payment.create({ data: {
          orgId, payerTenantId: lease.tenantId, payerUserId: lease.tenant.userId, payerName: lease.tenant.fullName,
          method: "BANK", amount: row.amount, paidAt: row.statementDate, externalReference: reference, reference,
          transactionReferenceKey: `BANK:${orgId}:${reference}`, targetType: "COMBINED",
          gatewayStatus: "PENDING", verificationStatus: "PENDING",
          callbackRaw: { source: "bank_payment_exception", exceptionId: row.id, combined: true, leaseId: lease.id, period },
        }, select: { id: true } });
        paymentId = payment.id;
        await verifyPayment(tx, session, paymentId, note);
      } else {
        throw new Error("Choose a valid reconciliation action.");
      }
      const other = await tx.bankPaymentException.findFirst({ where: { orgId, paymentId, id: { not: row.id } }, select: { id: true } });
      if (other) throw new Error("This payment is already linked to another bank row.");
      await tx.payment.update({ where: { id: paymentId }, data: { reconciliationStatus: "RECONCILED", reconciledAt: new Date(),
        reconciledByUserId: session.userId, reconciliationNotes: note } });
      await tx.bankPaymentException.update({ where: { id: row.id }, data: { paymentId, resolvedAt: new Date() } });
      await tx.auditLog.create({ data: { orgId, actorUserId: session.userId, entityType: "BankPaymentException", entityId: row.id,
        action: "BANK_PAYMENT_EXCEPTION_RESOLVED", metadata: { paymentId, operation, note, reference: row.transactionRef } } });
      message = "Bank payment matched and reconciliation saved.";
    }, { isolationLevel: "Serializable" });
  } catch (cause) {
    // Do not forward database or provider diagnostics into the URL.
    return { error: cause instanceof Error && cause.constructor === Error ? cause.message : "Could not update this bank exception. Refresh and verify its state before retrying." };
  }
  return { ok: true as const, message };
}
