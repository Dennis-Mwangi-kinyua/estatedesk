import assert from "node:assert/strict";
import test from "node:test";
import { nativeActionFormData } from "@estatedesk/contracts/mobile";
import type { AppSession } from "../../apps/web/src/lib/auth/session";
import { configureTestDatabase } from "./database-safety";

const databaseUrl = configureTestDatabase();

test("native bank recording finds scoped leases and reconciles the imported amount only once", { skip: !databaseUrl }, async () => {
  const { fixture } = await import("./move-out-fixture");
  const { BANK_EXCEPTIONS_PATH, nativeBankExceptionDefinition, nativeBankExceptionRecords } =
    await import("../../apps/web/src/lib/mobile/native-bank-exceptions");
  const { resolveBankPaymentException } = await import("../../apps/web/src/lib/payments/bank-payment-exceptions");
  const f = await fixture();
  const foreign = await fixture();
  try {
    const session: AppSession = {
      userId: f.actor.id, fullName: f.actor.fullName, email: null, platformRole: "USER",
      activeOrgId: f.org.id, activeOrgRole: "ADMIN", membershipScope: { scopeType: "ORG", scopeId: f.org.id },
      mustChangePassword: false, requiresTermsAcceptance: false,
    };
    const row = await f.prisma.bankPaymentException.create({ data: {
      orgId: f.org.id, transactionRef: "NATIVE-BANK-001", amount: 1000, statementDate: new Date(),
      payerName: f.tenant.fullName, sourceLine: 2, reason: "Unmatched", ownerUserId: f.actor.id,
    } });
    const paymentData = {
      orgId: f.org.id, method: "BANK" as const, amount: row.amount,
      targetType: "OTHER" as const, gatewayStatus: "SUCCESS" as const, verificationStatus: "VERIFIED" as const,
    };
    const referenceMatch = await f.prisma.payment.create({ data: {
      ...paymentData, reference: row.transactionRef, paidAt: new Date("2024-01-01T12:00:00Z"),
    } });
    const payerAndDateMatch = await f.prisma.payment.create({ data: {
      ...paymentData, reference: "OTHER-REF", paidAt: row.statementDate, payerName: row.payerName,
    } });
    const linkedPayment = await f.prisma.payment.create({ data: {
      ...paymentData, reference: "ALREADY-LINKED", paidAt: row.statementDate,
    } });
    await f.prisma.bankPaymentException.create({ data: {
      orgId: f.org.id, transactionRef: "ALREADY-LINKED", amount: row.amount, statementDate: row.statementDate,
      payerName: row.payerName, sourceLine: 3, reason: "Unmatched", ownerUserId: f.actor.id,
      paymentId: linkedPayment.id, resolvedAt: new Date(),
    } });
    const match = await nativeBankExceptionDefinition(session, BANK_EXCEPTIONS_PATH, "bank-exception.match", row.id);
    const options = match?.groups[0].fields[0].options;
    assert.deepEqual(options?.map(option => option.value), [referenceMatch.id, payerAndDateMatch.id]);
    assert.match(options![0].label, /Reference matches/);
    assert.match(options![1].label, /Payer name matches, Same payment date/);
    await f.prisma.payment.delete({ where: { id: referenceMatch.id } });

    const allocate = "bank-exception.allocate";
    const definition = (actor: AppSession, search?: string) =>
      nativeBankExceptionDefinition(actor, BANK_EXCEPTIONS_PATH, allocate, row.id, search);

    const records = await nativeBankExceptionRecords(session, "", 1);
    assert.ok(records.records[0].actions.some(action => action.id === allocate));
    const formDefinition = await definition(session, "Moveout tenant");
    assert.ok(formDefinition);
    assert.deepEqual(formDefinition.groups[0].fields[0].options?.map(option => option.value), [f.lease.id]);
    assert.deepEqual((await definition(session, "M"))?.groups[0].fields[0].options, []);
    assert.equal(await definition({ ...session, activeOrgRole: "TENANT" }, "Moveout"), null);
    assert.equal(await definition({ ...session, activeOrgId: foreign.org.id }, "Moveout"), null);
    assert.equal(await definition({ ...session, membershipScope: { scopeType: "UNIT", scopeId: f.unit.id } }), null);

    async function submit(leaseId: string, confirm = "on") {
      const form = nativeActionFormData(formDefinition!, { leaseId, confirm, note: "Verified from imported statement" });
      form.set("exceptionId", row.id);
      form.set("operation", "allocate");
      return resolveBankPaymentException(session, form);
    }
    assert.match((await submit(foreign.lease.id)).error!, /eligible lease/);
    assert.match((await submit(f.lease.id, "")).error!, /Confirm/);
    assert.ok((await submit(f.lease.id)).ok);
    assert.equal(await definition(session, "Moveout"), null);
    assert.match((await submit(f.lease.id)).error!, /already been resolved/);

    const payment = await f.prisma.payment.findFirstOrThrow({ where: { orgId: f.org.id, externalReference: row.transactionRef } });
    assert.equal(payment.amount.toNumber(), 1000);
    assert.equal(payment.payerTenantId, f.tenant.id);
    assert.equal(payment.verificationStatus, "VERIFIED");
    assert.equal(payment.reconciliationStatus, "RECONCILED");
    assert.equal(await f.prisma.payment.count({ where: { orgId: f.org.id, externalReference: row.transactionRef } }), 1);
  } finally {
    await foreign.cleanup();
    await f.cleanup();
  }
});
