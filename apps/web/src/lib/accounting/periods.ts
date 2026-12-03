import "server-only";

import type { Prisma, PrismaClient } from "@prisma/client";
import { buildMonthlyPeriods } from "@/lib/accounting/period-policy";

export {
  buildMonthlyPeriods,
  nextPeriodStatus,
  periodMonthLabel,
} from "@/lib/accounting/period-policy";

type AccountingDb = PrismaClient | Prisma.TransactionClient;

export type PeriodCloseChecklist = {
  draftJournals: number;
  unpostedPayments: number;
  openBills: number;
  canClose: boolean;
  blockers: string[];
};

export async function ensureFiscalYearPeriods(
  db: AccountingDb,
  orgId: string,
  year: number,
  fiscalYearStartMonth: number,
) {
  const periods = buildMonthlyPeriods(year, fiscalYearStartMonth);

  for (const period of periods) {
    await db.accountingPeriod.upsert({
      where: {
        orgId_startsAt_endsAt: {
          orgId,
          startsAt: period.startsAt,
          endsAt: period.endsAt,
        },
      },
      update: { name: period.name },
      create: {
        orgId,
        name: period.name,
        startsAt: period.startsAt,
        endsAt: period.endsAt,
      },
    });
  }

  return periods;
}

type ClosePeriod = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: "OPEN" | "LOCKED" | "CLOSED";
};

export async function getPeriodCloseReadiness(db: AccountingDb, orgId: string, periods: ClosePeriod[]) {
  const dateRanges = periods.map(period => ({ gte: period.startsAt, lte: period.endsAt }));
  const [drafts, verifiedPayments] = dateRanges.length ? await Promise.all([
    db.accountingJournalEntry.findMany({
      where: { orgId, status: "DRAFT", OR: dateRanges.map(entryDate => ({ entryDate })) },
      select: { id: true, entryNumber: true, entryDate: true },
      orderBy: [{ entryDate: "desc" }, { id: "desc" }],
    }),
    db.payment.findMany({
      where: {
        orgId,
        verificationStatus: { in: ["VERIFIED", "NOT_REQUIRED"] },
        OR: dateRanges.map(paidAt => ({ paidAt })),
      },
      select: { id: true, reference: true, paidAt: true },
      orderBy: [{ paidAt: "desc" }, { id: "desc" }],
    }),
  ]) : [[], []];
  const postedPaymentJournals = verifiedPayments.length
    ? await db.accountingJournalEntry.findMany({
        where: { orgId, sourceType: "PAYMENT", sourceId: { in: verifiedPayments.map(payment => payment.id) } },
        select: { sourceId: true },
      })
    : [];
  const postedPaymentIds = new Set(postedPaymentJournals.map(entry => entry.sourceId));
  const unposted = verifiedPayments.filter(payment => !postedPaymentIds.has(payment.id));

  return new Map(periods.map(period => {
    const inPeriod = (date: Date | null) => date && date >= period.startsAt && date <= period.endsAt;
    const draftRecords = drafts.filter(entry => inPeriod(entry.entryDate));
    const paymentRecords = unposted.filter(payment => inPeriod(payment.paidAt));
    const draftJournals = draftRecords.length;
    const unpostedPayments = paymentRecords.length;
    const blockers = [
      ...(draftJournals ? [`${draftJournals} draft journal${draftJournals === 1 ? "" : "s"}`] : []),
      ...(unpostedPayments ? [`${unpostedPayments} unposted verified payment${unpostedPayments === 1 ? "" : "s"}`] : []),
    ];
    return [period.id, {
      draftJournals,
      unpostedPayments,
      blockers,
      canClose: blockers.length === 0 && period.status !== "CLOSED",
      draftRecords,
      paymentRecords,
    }] as const;
  }));
}

export async function getPeriodCloseChecklist(
  db: AccountingDb,
  orgId: string,
  periodId: string,
): Promise<PeriodCloseChecklist> {
  const period = await db.accountingPeriod.findFirst({
    where: { id: periodId, orgId },
    select: { id: true, startsAt: true, endsAt: true, status: true },
  });
  if (!period) throw new Error("Accounting period was not found.");

  const [readiness, openBills] = await Promise.all([
    getPeriodCloseReadiness(db, orgId, [period]),
    countOpenPeriodBills(db, orgId, period),
  ]);
  const { draftJournals, unpostedPayments, canClose, blockers } = readiness.get(period.id)!;
  return { draftJournals, unpostedPayments, canClose, blockers, openBills };
}

export function countOpenPeriodBills(db: AccountingDb, orgId: string, period: Pick<ClosePeriod, "startsAt" | "endsAt">) {
  return db.accountingVendorBill.count({
    where: {
      orgId,
      status: { in: ["APPROVED", "PARTIAL"] },
      billDate: { gte: period.startsAt, lte: period.endsAt },
    },
  });
}
