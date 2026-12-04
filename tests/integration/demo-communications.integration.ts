import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { configureTestDatabase } from "./database-safety";

const url = configureTestDatabase();

test("demo notifications deliver the latest appointment, retry failures and remind once per trial", { skip: !url }, async () => {
  const [{ prisma }, { dispatchDemoCommunications, queueDemoAppointmentEmail }, { DEMO_SOURCE }] = await Promise.all([
    import("../../apps/web/src/lib/prisma"),
    import("../../apps/web/src/lib/sales/demo-communications"),
    import("../../apps/web/src/lib/sales/demo-policy"),
  ]);
  const now = new Date();
  const tag = randomUUID();
  const workEmail = `demo-${tag}@example.test`;
  const billingEmail = `billing-${tag}@example.test`;
  const org = await prisma.organization.create({ data: {
    name: "Demo communication fixture", slug: `demo-${tag}`,
    subscription: { create: {
      plan: "PRO", status: "TRIALING", billingEmail,
      currentPeriodStart: now, currentPeriodEnd: new Date(now.getTime() + 86_400_000),
      trialEndsAt: new Date(now.getTime() + 86_400_000),
    } },
  } });
  const lead = await prisma.onboardingRequest.create({ data: {
    fullName: "Demo prospect", companyName: org.name, workEmail, managedPropertyType: "Residential", source: DEMO_SOURCE,
    customerOrgId: org.id,
  } });
  const sent: { to: string; subject: string; key?: string }[] = [];
  const send = async (to: string, subject: string, _body: string, _attachments?: unknown, options?: { idempotencyKey?: string }) => {
    sent.push({ to, subject, key: options?.idempotencyKey });
    return { provider: "test", status: "accepted" };
  };
  const messages = () => prisma.demoCommunication.findMany({ where: { leadId: lead.id } });
  try {
    const first = new Date(now.getTime() + 3 * 3_600_000);
    const second = new Date(now.getTime() + 4 * 3_600_000);

    await prisma.$transaction(async tx => {
      await queueDemoAppointmentEmail(tx, lead, first, now);
      await queueDemoAppointmentEmail(tx, { ...lead, demoAt: first }, second, new Date(now.getTime() + 1));
      await tx.onboardingRequest.update({ where: { id: lead.id }, data: { demoAt: second } });
    });

    await dispatchDemoCommunications({ now: new Date(now.getTime() + 10_000), send: async to => {
      if (to === workEmail) throw new Error("Simulated provider error");
      return send(to, "Your EstateDesk trial is ending soon", "");
    } });
    const pending = await messages();
    assert.equal(pending.find(row => row.expectedDemoAt?.getTime() === first.getTime())?.status, "SKIPPED");
    assert.equal(pending.find(row => row.expectedDemoAt?.getTime() === second.getTime())?.attempts, 1);
    assert.equal(pending.find(row => row.trialOrgId === org.id)?.status, "SENT");

    const retryTime = new Date(now.getTime() + 6 * 60_000);
    await Promise.all([dispatchDemoCommunications({ now: retryTime, send }), dispatchDemoCommunications({ now: retryTime, send })]);
    assert.equal(sent.filter(row => row.to === billingEmail).length, 1);
    const [reschedule] = sent.filter(row => row.to === workEmail);
    assert.equal(sent.filter(row => row.to === workEmail).length, 1);
    assert.match(reschedule.subject, /rescheduled/);
    assert.ok(reschedule.key);

    await prisma.$transaction(async tx => {
      await queueDemoAppointmentEmail(tx, { ...lead, demoAt: second }, null, retryTime);
      await tx.onboardingRequest.update({ where: { id: lead.id }, data: { demoAt: null } });
    });
    await dispatchDemoCommunications({ now: retryTime, send });
    assert.equal(sent.filter(row => row.to === workEmail && row.subject.includes("cancelled")).length, 1);
    assert.equal((await messages()).filter(row => row.trialOrgId === org.id).length, 1);
  } finally {
    await prisma.onboardingRequest.delete({ where: { id: lead.id } });
    await prisma.organization.delete({ where: { id: org.id } });
    await prisma.$disconnect();
  }
});
