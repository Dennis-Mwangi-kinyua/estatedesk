import { getOrgLedger } from "@/lib/ledger";
import { prisma } from "@/lib/prisma";
import { scopedPaymentWhere, scopedUnitWhere, type RecordScope } from "@/lib/permissions/record-scope";

export async function loadPaymentsPageData(orgId: string, q = "", scope?: RecordScope, paymentId?: string) {
  const unitScope = scopedUnitWhere(orgId, scope);
  const paymentScope = scopedPaymentWhere(orgId, scope);
  const [ledger, organization, cashLeases] = await Promise.all([
    getOrgLedger(orgId, undefined, { unitScope, paymentScope }),

    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true, currencyCode: true },
    }),
    prisma.lease.findMany({ where: { orgId, deletedAt: null, status: { in: ["ACTIVE", "TERMINATED"] }, unit: unitScope, tenant: { deletedAt: null } }, orderBy: { tenant: { fullName: "asc" } }, select: { id: true, tenant: { select: { fullName: true } }, unit: { select: { houseNo: true, property: { select: { name: true } } } } } }),
  ]);
  const periodParams = new URLSearchParams({ period: ledger.period });
  const [yearValue, monthValue] = ledger.period.split("-").map(Number);
  const periodStart = new Date(yearValue, monthValue - 1, 1);
  const periodEnd = new Date(yearValue, monthValue, 1);

  const [
    pendingPayments,
    unreconciledCount,
    disputedCount,
    reconciledThisMonth,
    reconciliationQueue,
    focusedPayment,
  ] = await Promise.all([
    prisma.payment.findMany({
      where: { AND: [paymentScope, {
        orgId,
        verificationStatus: "PENDING",
        ...(paymentId ? { OR: [{ method: { not: "MPESA_STK" } }, { gatewayStatus: "SUCCESS" }] } : { method: { not: "MPESA_STK" } }),
        ...(paymentId ? { id: paymentId } : {}),
        reversedAt: null,
        ...(!paymentId && q
          ? {
              OR: [
                { externalReference: { contains: q, mode: "insensitive" } },
                { reference: { contains: q, mode: "insensitive" } },
                { checkoutRequestId: { contains: q, mode: "insensitive" } },
                { payerName: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      }] },
      orderBy: { createdAt: "desc" },
      take: 75,
      select: {
        id: true,
        amount: true,
        method: true,
        payerName: true,
        payerType: true,
        targetType: true,
        gatewayStatus: true,
        verificationStatus: true,
        reference: true,
        externalReference: true,
        checkoutRequestId: true,
        callbackRaw: true,
        paidAt: true,
        createdAt: true,
        payerTenant: { select: { fullName: true } },
        payerUser: { select: { fullName: true } },
      },
    }),
    prisma.payment.count({
      where: { AND: [paymentScope, {
        orgId,
        verificationStatus: { in: ["VERIFIED", "NOT_REQUIRED"] },
        gatewayStatus: "SUCCESS",
        reversedAt: null,
        reconciliationStatus: "UNRECONCILED",
      }] },
    }),
    prisma.payment.count({
      where: { AND: [paymentScope, {
        orgId,
        reconciliationStatus: "DISPUTED",
      }] },
    }),
    prisma.payment.count({
      where: { AND: [paymentScope, {
        orgId,
        reconciliationStatus: "RECONCILED",
        reconciledAt: {
          gte: periodStart,
          lt: periodEnd,
        },
      }] },
    }),
    prisma.payment.findMany({
      where: { AND: [paymentScope, {
        orgId,
        ...(paymentId ? { id: paymentId } : {}),
        OR: [
          {
            verificationStatus: { in: ["VERIFIED", "NOT_REQUIRED"] },
            gatewayStatus: "SUCCESS",
            reversedAt: null,
            reconciliationStatus: "UNRECONCILED",
          },
          { reconciliationStatus: "DISPUTED" },
        ],
      }] },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        amount: true,
        method: true,
        payerName: true,
        payerType: true,
        targetType: true,
        gatewayStatus: true,
        verificationStatus: true,
        reversedAt: true,
        reconciliationStatus: true,
        reconciliationNotes: true,
        reference: true,
        externalReference: true,
        checkoutRequestId: true,
        paidAt: true,
        createdAt: true,
        payerTenant: { select: { fullName: true } },
        payerUser: { select: { fullName: true } },
      },
    }),
    paymentId ? prisma.payment.findFirst({
      where: { AND: [paymentScope, { orgId, id: paymentId }] },
      select: { id: true, reference: true, externalReference: true, verificationStatus: true, reconciliationStatus: true, unappliedAmount: true, reversedAt: true },
    }) : null,
  ]);

  return {
    ledger,
    cashLeases: cashLeases.map(lease => ({ id: lease.id, label: `${lease.tenant.fullName} · ${lease.unit.property.name} / ${lease.unit.houseNo}` })),
    organizationName: organization?.name ?? "Organisation",
    currencyCode: organization?.currencyCode ?? "KES",
    q,
    pendingPayments,
    unreconciledCount,
    disputedCount,
    reconciledThisMonth,
    reconciliationQueue,
    focusedPayment,
    periodParams,
  };
}
