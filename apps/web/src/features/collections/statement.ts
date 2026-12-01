import "server-only";
import type { AppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { assertManagementSession } from "@/features/org-management/policy";

/** Shared web/native statement, including identical access and rent-only rules. */
export async function rentStatement(session: AppSession, tenantId: string, requestedPage = 1) {
  const orgId = assertManagementSession(session, "collections");
  const page = Math.max(1, Math.min(10000, Math.trunc(requestedPage) || 1));
  const tenant = await prisma.tenant.findFirst({ where: { id: tenantId, orgId, deletedAt: null }, select: { fullName: true } });
  if (!tenant) return null;
  const where = { orgId, chargeType: "RENT" as const, lease: { orgId, tenantId, deletedAt: null }, status: { in: ["UNPAID", "PARTIAL", "PAID", "OVERDUE"] as ("UNPAID" | "PARTIAL" | "PAID" | "OVERDUE")[] } };
  const [charges, totals, count, org] = await Promise.all([
    prisma.rentCharge.findMany({ where, orderBy: [{ dueDate: "desc" }, { id: "desc" }], skip: (page - 1) * 25, take: 25, include: { lease: { select: { unit: { select: { houseNo: true, property: { select: { name: true } } } } } } } }),
    prisma.rentCharge.aggregate({ where, _sum: { amountDue: true, amountPaid: true, balance: true } }),
    prisma.rentCharge.count({ where }),
    prisma.organization.findUniqueOrThrow({ where: { id: orgId }, select: { currencyCode: true } }),
  ]);
  return { tenant, charges, totals, count, page, currency: org.currencyCode };
}

/** Account activity is grouped by ledger source. Historical rent-only statements remain available. */
export async function tenantAccountStatement(session: AppSession, tenantId: string, requestedPage = 1) {
  const orgId = assertManagementSession(session, "collections");
  const tenant = await prisma.tenant.findFirst({ where: { id: tenantId, orgId, deletedAt: null }, select: { fullName: true } });
  if (!tenant) return null;
  const page = Math.max(1, Math.min(10000, Math.trunc(requestedPage) || 1));
  const limit = { skip: (page - 1) * 8, take: 9 };
  const lease = { orgId, tenantId, deletedAt: null };
  const chargesWhere = { orgId, lease, status: { not: "WAIVED" as const } };
  const waterWhere = { orgId, tenantId, status: { in: ["ISSUED", "PAYMENT_PENDING", "PAID_PENDING_VERIFICATION", "PAID_VERIFIED", "DISPUTED"] as ("ISSUED" | "PAYMENT_PENDING" | "PAID_PENDING_VERIFICATION" | "PAID_VERIFIED" | "DISPUTED")[] } };
  const posted = { orgId, gatewayStatus: "SUCCESS" as const, verificationStatus: { in: ["VERIFIED", "NOT_REQUIRED"] as ("VERIFIED" | "NOT_REQUIRED")[] }, reversedAt: null };
  const paymentsWhere = { ...posted, OR: [
    { payerTenantId: tenantId },
    { payerTenantId: null, rentCharge: { orgId, lease } },
    { payerTenantId: null, waterBill: { orgId, tenantId } },
    { payerTenantId: null, allocations: { some: { orgId, rentCharge: { orgId, lease } } } },
  ] };
  const [org, charges, water, payments, chargeTotals, waterTotals, credit] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: orgId }, select: { currencyCode: true } }),
    prisma.rentCharge.findMany({ where: chargesWhere, ...limit, orderBy: [{ dueDate: "desc" }, { id: "desc" }],
      select: { id: true, chargeType: true, description: true, period: true, amountDue: true, amountPaid: true, balance: true, status: true } }),
    prisma.waterBill.findMany({ where: waterWhere, ...limit,
      orderBy: [{ dueDate: "desc" }, { id: "desc" }], select: { id: true, period: true, total: true, amountPaid: true, balance: true, status: true } }),
    prisma.payment.findMany({ where: paymentsWhere, ...limit, orderBy: [{ paidAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
      select: { id: true, amount: true, payerTenantId: true, reference: true, externalReference: true, method: true, paidAt: true, unappliedAmount: true,
        allocations: { where: { orgId, rentCharge: { orgId, lease } }, orderBy: [{ period: "asc" }, { id: "asc" }],
          select: { amount: true, period: true, rentCharge: { select: { chargeType: true } } } },
        waterBill: { select: { orgId: true, tenantId: true, period: true } },
      } }),
    prisma.rentCharge.groupBy({ where: chargesWhere, by: ["chargeType"], _sum: { amountDue: true, amountPaid: true, balance: true } }),
    prisma.waterBill.aggregate({ where: waterWhere,
      _sum: { total: true, amountPaid: true, balance: true } }),
    prisma.payment.aggregate({ where: { ...posted, payerTenantId: tenantId }, _sum: { unappliedAmount: true } }),
  ]);
  return { tenant, currency: org.currencyCode, page, charges: charges.slice(0, 8), water: water.slice(0, 8), payments: payments.slice(0, 8),
    chargeTotals, waterTotals: waterTotals._sum, unappliedCredit: credit._sum.unappliedAmount,
    hasMore: [charges, water, payments].some(rows => rows.length > 8) };
}

export function accountStatementDisplay(data: NonNullable<Awaited<ReturnType<typeof tenantAccountStatement>>>, tenantId: string, orgId: string) {
  const money = (amount: unknown) => new Intl.NumberFormat("en-KE", { currency: data.currency, style: "currency" }).format(Number(amount ?? 0));
  const date = new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeZone: "Africa/Nairobi" });
  const line = (id: string, title: string, status: string | undefined, details: [string, string][]) => ({
    id, title, status, subtitle: "", fields: details.map(([label, value]) => ({ label, value })),
  });
  return {
    totals: [
      ...data.chargeTotals.map(item => ({ label: item.chargeType.replaceAll("_", " "), value: `${money(item._sum.balance)} outstanding · ${money(item._sum.amountPaid)} paid` })),
      { label: "Water", value: `${money(data.waterTotals.balance)} outstanding · ${money(data.waterTotals.amountPaid)} paid` },
      { label: "Unapplied payment credit", value: money(data.unappliedCredit) },
    ],
    records: [
      ...data.charges.map(row => line(`charge:${row.id}`, `${row.period} · ${row.chargeType.replaceAll("_", " ")}`, row.status, [
        ["Charge", money(row.amountDue)], ["Allocated", money(row.amountPaid)], ["Balance", money(row.balance)],
      ])),
      ...data.water.map(row => line(`water:${row.id}`, `${row.period} · Water`, row.status, [
        ["Charge", money(row.total)], ["Allocated", money(row.amountPaid)], ["Balance", money(row.balance)],
      ])),
      ...data.payments.map(row => line(`payment:${row.id}`, row.externalReference ?? row.reference ?? "Posted payment", undefined, [
        ["Payment", money(row.amount)], ["Method", row.method.replaceAll("_", " ")],
        ...(row.paidAt ? [["Paid", date.format(row.paidAt)] as [string, string]] : []),
        ...(row.payerTenantId === tenantId ? [["Unapplied", money(row.unappliedAmount)] as [string, string]] : []),
        ...row.allocations.map(allocation => [`${allocation.period} · ${allocation.rentCharge.chargeType.replaceAll("_", " ")}`, money(allocation.amount)] as [string, string]),
        ...(row.waterBill?.orgId === orgId && row.waterBill.tenantId === tenantId ? [["Water bill", row.waterBill.period] as [string, string]] : []),
      ])),
    ],
  };
}
