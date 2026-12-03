import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeTransactionReference } from "./transaction-reference";

type StatementRow = {
  amount: Prisma.Decimal;
  transactionRef: string;
  payerName: string;
  statementDate: Date;
};

export function eligibleBankPayment(orgId: string, amount: Prisma.Decimal) {
  return {
    orgId, amount, method: "BANK", verificationStatus: { in: ["VERIFIED", "NOT_REQUIRED"] },
    gatewayStatus: "SUCCESS", reversedAt: null,
  } satisfies Prisma.PaymentWhereInput;
}

const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" });
const displayDate = new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeZone: "Africa/Nairobi" });
const normalizeName = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

export async function suggestBankPayments(orgId: string, row: StatementRow, limit: number) {
  const where = eligibleBankPayment(orgId, row.amount);
  const reference = normalizeTransactionReference(row.transactionRef);
  const exact = { equals: reference, mode: "insensitive" as const };
  const select = {
    id: true, reference: true, externalReference: true, paidAt: true, payerName: true,
    payerTenant: { select: { fullName: true } },
  } satisfies Prisma.PaymentSelect;
  const [referenced, before, after] = await Promise.all([
    reference ? prisma.payment.findMany({
      where: { ...where, OR: [{ reference: exact }, { externalReference: exact }] },
      take: limit, select, orderBy: [{ paidAt: { sort: "desc", nulls: "last" } }, { id: "asc" }],
    }) : [],
    prisma.payment.findMany({
      where: { ...where, OR: [{ paidAt: { lte: row.statementDate } }, { paidAt: null }] },
      take: limit, select, orderBy: [{ paidAt: { sort: "desc", nulls: "last" } }, { id: "asc" }],
    }),
    prisma.payment.findMany({
      where: { ...where, paidAt: { gt: row.statementDate } },
      take: limit, select, orderBy: [{ paidAt: "asc" }, { id: "asc" }],
    }),
  ]);
  const candidates = new Map([...referenced, ...before, ...after].map(payment => [payment.id, payment]));
  const linked = await prisma.bankPaymentException.findMany({
    where: { orgId, paymentId: { in: [...candidates.keys()] } }, select: { paymentId: true },
  });
  for (const { paymentId } of linked) {
    if (paymentId) candidates.delete(paymentId);
  }
  const statementDay = day.format(row.statementDate);
  const statementPayer = normalizeName(row.payerName);

  return [...candidates.values()].map(payment => {
    const payer = payment.payerName || payment.payerTenant?.fullName || "";
    const referenceMatches = !!reference && [payment.externalReference, payment.reference]
      .some(value => value && normalizeTransactionReference(value) === reference);
    const payerMatches = !!statementPayer && [payer, payment.payerTenant?.fullName]
      .some(value => value && normalizeName(value) === statementPayer);
    const dateMatches = !!payment.paidAt && day.format(payment.paidAt) === statementDay;
    const reasons = [
      ...(referenceMatches ? ["Reference matches"] : []),
      ...(payerMatches ? ["Payer name matches"] : []),
      ...(dateMatches ? ["Same payment date"] : []),
    ];
    return {
      value: payment.id,
      label: [
        payment.externalReference ?? payment.reference ?? payment.id,
        payer || "Unidentified payer",
        payment.paidAt ? displayDate.format(payment.paidAt) : "Payment date unavailable",
        reasons.join(", ") || "Amount matches only",
      ].join(" · "),
      rank: Number(referenceMatches) * 4 + Number(payerMatches) * 2 + Number(dateMatches),
      distance: payment.paidAt ? Math.abs(payment.paidAt.getTime() - row.statementDate.getTime()) : Infinity,
    };
  }).sort((a, b) => b.rank - a.rank || a.distance - b.distance || a.value.localeCompare(b.value))
    .slice(0, limit)
    .map(({ value, label }) => ({ value, label }));
}
