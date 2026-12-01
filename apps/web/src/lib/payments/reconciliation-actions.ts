"use server";

import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import {
  paymentsMessageUrl,
  readString,
  requirePaymentManager,
  revalidatePaymentSurfaces,
} from "./payment-action-shared";
import { writeAuditLog } from "@/lib/audit/security";
import { prisma } from "@/lib/prisma";
import { paymentReconciliationBlocker } from "@/lib/payments/reconciliation-policy";
import { parseBankStatement } from "@/lib/payments/bank-statement";

export async function importBankStatementAction(formData: FormData) {
  const session = await requirePaymentManager();
  const file = formData.get("statement");
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Choose a bank statement CSV file.");
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error("Bank statement CSV must be 2 MB or smaller.");
  }

  const rows = parseBankStatement(await file.text());
  if (session.membershipScope?.scopeType !== "ORG") throw new Error("Bank statement matching requires organization-wide access.");
  if (rows.some(row => row.transactionId.length > 100 || row.payerName.length > 200 ||
      row.amount > 9999999999.99 || !new Prisma.Decimal(row.amount).equals(new Prisma.Decimal(row.amount).toDecimalPlaces(2)))) {
    throw new Error("Use references up to 100 characters, payer names up to 200, and amounts with at most two decimal places.");
  }
  let matched = 0;
  let unmatched = 0;
  let ambiguous = 0;

  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      const rowKey = { orgId: session.activeOrgId!, transactionRef: row.transactionId,
        amount: new Prisma.Decimal(row.amount), statementDate: row.paidAt };
      const saved = await tx.bankPaymentException.findUnique({
        where: { orgId_transactionRef_amount_statementDate: rowKey }, select: { resolvedAt: true },
      });
      if (saved?.resolvedAt) { matched += 1; continue; }
      const matches = await tx.payment.findMany({
        where: {
          orgId: session.activeOrgId!,
          method: "BANK",
          externalReference: { equals: row.transactionId, mode: "insensitive" },
          amount: new Prisma.Decimal(row.amount),
          verificationStatus: { in: ["VERIFIED", "NOT_REQUIRED"] },
          gatewayStatus: "SUCCESS",
          reversedAt: null,
        },
        select: { id: true, reconciliationStatus: true },
        take: 2,
      });
      const [payment] = matches;
      const assigned = payment && matches.length === 1 ? await tx.bankPaymentException.findUnique({
        where: { paymentId: payment.id }, select: { transactionRef: true, statementDate: true },
      }) : null;
      const alreadyLinked = assigned && (assigned.transactionRef !== row.transactionId || assigned.statementDate.getTime() !== row.paidAt.getTime());
      if (matches.length !== 1 || alreadyLinked) {
        const reason = matches.length ? "AMBIGUOUS" : "UNMATCHED";
        if (reason === "AMBIGUOUS") ambiguous += 1;
        else unmatched += 1;
        await tx.bankPaymentException.upsert({
          where: { orgId_transactionRef_amount_statementDate: rowKey },
          create: { ...rowKey, payerName: row.payerName, sourceLine: row.line, reason, ownerUserId: session.userId },
          update: {},
        });
        continue;
      }
      const resolution = { paymentId: payment.id, resolvedAt: new Date() };
      await tx.bankPaymentException.upsert({
        where: { orgId_transactionRef_amount_statementDate: rowKey },
        create: { ...rowKey, ...resolution, payerName: row.payerName, sourceLine: row.line, reason: "MATCHED", ownerUserId: session.userId },
        update: resolution,
      });

      if (payment.reconciliationStatus !== "RECONCILED") {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            reconciliationStatus: "RECONCILED",
            reconciledAt: new Date(),
            reconciledByUserId: session.userId,
            reconciliationNotes: `Matched by bank statement import, line ${row.line}.`,
          },
        });
        await tx.auditLog.create({
          data: {
            orgId: session.activeOrgId!,
            actorUserId: session.userId,
            action: "PAYMENT_RECONCILED_BY_BANK_IMPORT",
            entityType: "Payment",
            entityId: payment.id,
            metadata: {
              line: row.line,
              transactionId: row.transactionId,
              amount: row.amount,
              paidAt: row.paidAt.toISOString(),
              payerName: row.payerName,
            },
          },
        });
      }
      matched += 1;
    }
  }, { isolationLevel: "Serializable" });

  revalidatePaymentSurfaces();
  redirect(
    paymentsMessageUrl(
      `Bank statement processed: ${matched} matched, ${unmatched} unmatched, ${ambiguous} ambiguous.`,
    ),
  );
}

export async function reconcilePaymentAction(formData: FormData) {
  const session = await requirePaymentManager();
  const paymentId = readString(formData, "paymentId");
  const notes = readString(formData, "notes");

  if (!paymentId) {
    redirect(paymentsMessageUrl("Payment id is required.", "error"));
  }

  await prisma.$transaction(async tx => {
    const payment = await tx.payment.findFirst({
      where: {
        id: paymentId,
        orgId: session.activeOrgId!,
      },
      select: {
        id: true,
        verificationStatus: true,
        gatewayStatus: true,
        reversedAt: true,
        reconciliationStatus: true,
        amount: true,
        reference: true,
        externalReference: true,
        checkoutRequestId: true,
      },
    });

    if (!payment) {
      redirect(paymentsMessageUrl("Payment not found in this organisation.", "error"));
    }

    const blocker = paymentReconciliationBlocker(payment);
    if (blocker) redirect(paymentsMessageUrl(blocker, "error"));
    if (payment.reconciliationStatus === "RECONCILED") return;

    // Recheck eligibility in the write so a stale page cannot reconcile a payment
    // that has been rejected or reversed since it was loaded.
    const updated = await tx.payment.updateMany({
      where: {
        id: payment.id,
        orgId: session.activeOrgId!,
        verificationStatus: { in: ["VERIFIED", "NOT_REQUIRED"] },
        gatewayStatus: "SUCCESS",
        reversedAt: null,
        reconciliationStatus: payment.reconciliationStatus,
      },
      data: {
        reconciliationStatus: "RECONCILED",
        reconciledAt: new Date(),
        reconciledByUserId: session.userId,
        reconciliationNotes: notes || "Matched against source statement.",
      },
    });

    if (updated.count !== 1) {
      redirect(paymentsMessageUrl("Payment status changed. Refresh and review it before reconciliation.", "error"));
    }

    await writeAuditLog({
      orgId: session.activeOrgId!,
      actorUserId: session.userId,
      action: "PAYMENT_RECONCILED",
      entityType: "Payment",
      entityId: payment.id,
      metadata: {
        amount: Number(payment.amount),
        reference:
          payment.externalReference ?? payment.reference ?? payment.checkoutRequestId,
        previousStatus: payment.reconciliationStatus,
      },
    }, tx);
  }, { isolationLevel: "Serializable" });

  revalidatePaymentSurfaces();
  redirect(paymentsMessageUrl("Payment reconciled successfully."));
}

export async function disputePaymentReconciliationAction(formData: FormData) {
  const session = await requirePaymentManager();
  const paymentId = readString(formData, "paymentId");
  const notes = readString(formData, "notes");

  if (!paymentId) {
    throw new Error("Payment id is required.");
  }

  await prisma.$transaction(async tx => {
    const payment = await tx.payment.findFirst({
      where: {
        id: paymentId,
        orgId: session.activeOrgId!,
      },
      select: {
        id: true,
        reconciliationStatus: true,
        reversedAt: true,
        verificationStatus: true,
        amount: true,
        reference: true,
        externalReference: true,
        checkoutRequestId: true,
      },
    });

    if (!payment) {
      throw new Error("Payment not found.");
    }

    if (payment.reversedAt || payment.verificationStatus === "REVERSED") throw new Error("Reversed payments cannot be flagged for reconciliation.");
    if (payment.reconciliationStatus === "DISPUTED") return;

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        reconciliationStatus: "DISPUTED",
        reconciledAt: null,
        reconciledByUserId: null,
        reconciliationNotes:
          notes || "Flagged for reconciliation review by finance.",
      },
    });

    await writeAuditLog({
      orgId: session.activeOrgId!,
      actorUserId: session.userId,
      action: "PAYMENT_RECONCILIATION_DISPUTED",
      entityType: "Payment",
      entityId: payment.id,
      metadata: {
        amount: Number(payment.amount),
        reference:
          payment.externalReference ?? payment.reference ?? payment.checkoutRequestId,
        previousStatus: payment.reconciliationStatus,
        notes: notes || null,
      },
    }, tx);
  }, { isolationLevel: "Serializable" });

  revalidatePaymentSurfaces();
  redirect(paymentsMessageUrl("Payment flagged for reconciliation review."));
}
