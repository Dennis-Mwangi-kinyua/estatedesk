import { createHash, randomBytes, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { expect, test } from "playwright/test";
import type { NativeActionDefinition, NativeActionRequest, NativeWorkspacePage } from "../../packages/contracts/src/mobile";
import { configureTestDatabase } from "../integration/database-safety";

test("native accountants settle bills, post and reverse journals, and close only ready periods", async ({ request }, info) => {
  const databaseUrl = configureTestDatabase();
  test.skip(!databaseUrl || info.project.name !== "chromium", "Requires a disposable local database.");
  test.setTimeout(120_000);

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
  const tag = randomUUID();
  const now = new Date();
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(now);
  const user = await db.user.create({ data: { fullName: "Native accountant", passwordHash: "test-only", termsAcceptedAt: now } });
  const org = await db.organization.create({
    data: {
      name: "Native accounting acceptance", slug: `native-accounting-${tag}`,
      subscription: { create: { plan: "PRO", status: "ACTIVE", currentPeriodStart: now, currentPeriodEnd: new Date(now.getTime() + 86_400_000) } },
    },
  });
  const foreignOrg = await db.organization.create({ data: { name: "Other accounting organization", slug: `other-accounting-${tag}` } });

  try {
    const membership = await db.membership.create({ data: { orgId: org.id, userId: user.id, role: "ACCOUNTANT", scopeType: "ORG" } });
    const token = randomBytes(32).toString("hex");
    await db.userSession.create({
      data: { userId: user.id, activeMembershipId: membership.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(now.getTime() + 3_600_000) },
    });
    const cookieName = process.env.E2E_PRODUCTION_BACKEND === "1" ? "__Host-estatedesk_session" : "estatedesk_session";
    const headers = { Cookie: `${cookieName}=${token}`, "X-EstateDesk-Client": "native", "X-EstateDesk-Capabilities": "2026-10-18" };
    const base = "/dashboard/org/accounting";
    const bills = `${base}/vendor-bills`;
    const journals = `${base}/journals`;
    const periods = `${base}/periods`;
    const actionEndpoint = "/api/mobile/workspace/action";

    async function screen(path: string, recordId?: string) {
      const params = new URLSearchParams({ kind: "organization", path, ...(recordId ? { recordId } : {}) });
      const response = await request.get(`/api/mobile/workspace/screen?${params}`, { headers });
      expect(response.status(), await response.text()).toBe(200);
      return await response.json() as NativeWorkspacePage;
    }

    async function action(path: string, actionId: string, recordId?: string, changes?: NonNullable<NativeActionRequest["values"]>) {
      const params = { kind: "organization" as const, path, actionId, ...(recordId ? { recordId } : {}) };
      const response = await request.get(`${actionEndpoint}?${new URLSearchParams(params)}`, { headers });
      expect(response.status(), await response.text()).toBe(200);
      const definition = await response.json() as NativeActionDefinition;
      const defaults = Object.fromEntries(definition.groups.flatMap(group => group.fields.map(field => [field.name, group.repeat ? [] : field.defaultValue ?? ""])));
      if (actionId === "accounting.bill.pay") {
        expect(definition.vendorPayment).toEqual({ currencyCode: "KES", outstanding: defaults.amount });
      }
      return { ...params, values: { ...defaults, ...changes }, submissionId: randomUUID() };
    }

    async function submit(data: NativeActionRequest, status = 200) {
      const response = await request.post(actionEndpoint, { headers, data });
      expect(response.status(), await response.text()).toBe(status);
      return response.json();
    }

    const vendor = await db.accountingVendor.create({ data: { orgId: org.id, name: "Test contractor" } });
    const foreignVendor = await db.accountingVendor.create({ data: { orgId: foreignOrg.id, name: "Other contractor" } });
    const foreignBill = await db.accountingVendorBill.create({
      data: { orgId: foreignOrg.id, vendorId: foreignVendor.id, billNumber: "FOREIGN", billDate: new Date(date), dueDate: new Date(date), status: "APPROVED", subtotal: 100, total: 100 },
    });
    const expense = await db.accountingAccount.create({ data: { orgId: org.id, code: "5000", name: "Repairs", type: "EXPENSE", normalBalance: "DEBIT", systemKey: "REPAIRS_EXPENSE" } });
    await db.accountingAccount.create({ data: { orgId: org.id, code: "2000", name: "Accounts payable", type: "LIABILITY", normalBalance: "CREDIT", systemKey: "ACCOUNTS_PAYABLE" } });

    await submit(await action(base, "accounting.bill.create", undefined, {
      vendorId: vendor.id, accountId: expense.id, description: "Contractor repairs", amount: "100.25", billDate: date, dueDate: date, billNumber: "BILL-1",
    }));
    const bill = await db.accountingVendorBill.findFirstOrThrow({ where: { orgId: org.id, billNumber: "BILL-1" } });
    expect((await screen(bills)).records.map(record => record.id)).toEqual([bill.id]);
    expect((await screen(bills, foreignBill.id)).records).toHaveLength(0);
    const foreignAction = await request.get(`${actionEndpoint}?${new URLSearchParams({ kind: "organization", path: bills, actionId: "accounting.bill.pay", recordId: foreignBill.id })}`, { headers });
    expect(foreignAction.status()).toBe(403);

    const partial = await action(bills, "accounting.bill.pay", bill.id, { amount: "40.10", paymentDate: date });
    const competing = { ...partial, submissionId: randomUUID() };
    const payments = await Promise.all([partial, competing].map(data => request.post(actionEndpoint, { headers, data })));
    expect(payments.map(response => response.status()).sort()).toEqual([200, 400]);
    const winning = payments[0].ok() ? partial : competing;
    expect((await submit(winning)).ok).toBe(true);
    expect((await db.accountingVendorBill.findUniqueOrThrow({ where: { id: bill.id } })).amountPaid.toFixed(2)).toBe("40.10");

    await submit(await action(bills, "accounting.bill.pay", bill.id, { amount: "60.16", paymentDate: date }), 400);
    const finalPayment = await action(bills, "accounting.bill.pay", bill.id, { paymentDate: date });
    expect(finalPayment.values.amount).toBe("60.15");
    await submit(finalPayment);
    await submit(finalPayment);
    expect((await db.accountingVendorBill.findUniqueOrThrow({ where: { id: bill.id } })).status).toBe("PAID");
    const settled = (await screen(bills, bill.id)).records[0];
    expect(settled.fields.find(field => field.label === "Outstanding")?.value).toBe("KES 0.00");
    expect(settled.actions).toEqual([]);
    const paymentJournals = await db.accountingJournalEntry.findMany({ where: { orgId: org.id, sourceType: "BILL_PAYMENT" }, include: { lines: true } });
    expect(paymentJournals).toHaveLength(2);
    expect(paymentJournals.flatMap(entry => entry.lines).reduce((total, line) => total + Number(line.debit), 0)).toBeCloseTo(100.25);
    expect(paymentJournals.every(entry => Number(entry.lines[0].debit) + Number(entry.lines[1].debit) === Number(entry.lines[0].credit) + Number(entry.lines[1].credit))).toBe(true);

    const bank = await db.accountingAccount.findFirstOrThrow({ where: { orgId: org.id, systemKey: "BANK" } });
    const journalValues = { date, description: "Manual correction", mode: "draft", accountId: [expense.id, bank.id], debit: ["15", ""], credit: ["", "15"], lineDescription: ["", ""] };
    await submit(await action(journals, "accounting.journal.create", undefined, journalValues));
    const journal = await db.accountingJournalEntry.findFirstOrThrow({ where: { orgId: org.id, sourceType: "MANUAL", status: "DRAFT" } });
    const period = await db.accountingPeriod.findFirstOrThrow({ where: { orgId: org.id, startsAt: { lte: new Date(date) }, endsAt: { gte: new Date(date) } } });
    const unposted = await db.payment.create({ data: {
      orgId: org.id, method: "BANK", amount: 25, targetType: "OTHER",
      reference: "UNPOSTED-1", verificationStatus: "VERIFIED", paidAt: new Date(date),
    } });
    const blockedSummary = (await screen(periods)).records.find(record => record.id === period.id);
    expect(blockedSummary?.subtitle).toBe("Blocked · 1 draft journal · 1 unposted verified payment");
    const blocked = (await screen(periods, period.id)).records[0];
    expect(blocked.fields.find(field => field.label === "Close blockers")?.value).toContain("draft journal");
    expect(blocked.actions).toEqual([]);
    expect(blocked.links).toEqual([
      expect.objectContaining({ path: journals, recordId: journal.id }),
      expect.objectContaining({ path: "/dashboard/org/payments", recordId: unposted.id }),
    ]);
    for (const link of blocked.links ?? []) {
      expect((await screen(link.path, link.recordId)).records[0]?.id).toBe(link.recordId);
    }

    const post = await action(journals, "accounting.journal.post", journal.id);
    await submit(post);
    await submit(post);
    const reverse = await action(journals, "accounting.journal.reverse", journal.id, { reason: "Corrected the account allocation" });
    await submit(reverse);
    await submit(reverse);
    expect(await db.accountingJournalEntry.count({ where: { orgId: org.id, reversalOfId: journal.id } })).toBe(1);
    expect((await db.accountingJournalEntry.findUniqueOrThrow({ where: { id: journal.id } })).status).toBe("REVERSED");

    const paymentBlocked = (await screen(periods, period.id)).records[0];
    expect(paymentBlocked.subtitle).toBe("Blocked · 1 unposted verified payment");
    expect(paymentBlocked.actions).toEqual([]);
    await db.payment.delete({ where: { id: unposted.id } });

    const ready = (await screen(periods, period.id)).records[0];
    expect(ready.subtitle).toBe("Ready to close");
    expect(ready.links).toEqual([]);
    expect((await screen(periods)).records.find(record => record.id === period.id)?.subtitle).toBe("Ready to close");
    expect(ready.actions?.map(item => item.id)).toEqual(["accounting.period.close"]);
    const close = await action(periods, "accounting.period.close", period.id, { closeNotes: "Reviewed on mobile" });
    await submit(close);
    await submit(close);
    const closed = await db.accountingPeriod.findUniqueOrThrow({ where: { id: period.id } });
    expect(closed).toMatchObject({ status: "CLOSED", closedByUserId: user.id, closeNotes: "Reviewed on mobile" });
    expect((await screen(periods, period.id)).records[0]).toMatchObject({ status: "CLOSED", subtitle: "", actions: [] });
    const late = await action(journals, "accounting.journal.create", undefined, { ...journalValues, mode: "post", description: "Late posting" });
    expect((await submit(late, 400)).error).toContain("accounting period is closed");

    const payable = await db.accountingJournalLine.aggregate({
      where: { orgId: org.id, account: { systemKey: "ACCOUNTS_PAYABLE" } },
      _sum: { debit: true, credit: true },
    });
    expect(payable._sum.debit?.toFixed(2)).toBe("100.25");
    expect(payable._sum.credit?.toFixed(2)).toBe("100.25");

    const property = await db.property.create({ data: { orgId: org.id, name: "Scoped property" } });
    await db.membership.update({ where: { id: membership.id }, data: { scopeType: "PROPERTY", scopeId: property.id } });
    await submit(close, 403);
  } finally {
    const ids = [org.id, foreignOrg.id];
    await db.auditLog.deleteMany({ where: { orgId: { in: ids } } });
    await db.workflowSubmission.deleteMany({ where: { actorUserId: user.id } });
    await db.rateLimitBucket.deleteMany({ where: { key: { contains: user.id } } });
    await db.accountingVendorBill.deleteMany({ where: { orgId: { in: ids } } });
    await db.accountingJournalLine.deleteMany({ where: { orgId: { in: ids } } });
    await db.accountingJournalEntry.deleteMany({ where: { orgId: { in: ids } } });
    await db.accountingBankAccount.deleteMany({ where: { orgId: { in: ids } } });
    await db.organization.deleteMany({ where: { id: { in: ids } } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
