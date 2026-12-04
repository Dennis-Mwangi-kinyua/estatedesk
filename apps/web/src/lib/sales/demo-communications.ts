import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendTransactionalEmail } from "@/lib/notifications/email";
import { accountLoginUrl } from "@/lib/notifications/account-login-url";
import { DEMO_DURATION, DEMO_SOURCE } from "./demo-policy";

const day = 86_400_000;
const dateFormat = new Intl.DateTimeFormat("en-KE", {
  dateStyle: "long", timeStyle: "short", timeZone: "Africa/Nairobi",
});
const contactUrl = () => new URL("/contact#contact-sales", accountLoginUrl()).toString();
const dateText = (date: Date) => `${dateFormat.format(date)} EAT`;

export async function queueDemoAppointmentEmail(
  tx: Prisma.TransactionClient,
  lead: { id: string; source: string; workEmail: string; demoAt: Date | null },
  demoAt: Date | null,
  version: Date,
) {
  if (lead.source !== DEMO_SOURCE || demoAt?.getTime() === lead.demoAt?.getTime()) return;

  const subject = demoAt
    ? lead.demoAt ? "Your EstateDesk demo was rescheduled" : "Your EstateDesk demo is confirmed"
    : "Your EstateDesk demo was cancelled";
  const body = demoAt
    ? `Your ${DEMO_DURATION} EstateDesk demo is scheduled for ${dateText(demoAt)}.${lead.demoAt ? ` This replaces the appointment on ${dateText(lead.demoAt)}.` : ""}\n\nContact the EstateDesk team if you need joining details or a different time.`
    : `Your EstateDesk demo on ${dateText(lead.demoAt!)} was cancelled. Contact the EstateDesk team to arrange a new appointment.`;

  await tx.demoCommunication.create({
    data: { leadId: lead.id, recipient: lead.workEmail, subject, body: `${body}\n\n${contactUrl()}`, expectedDemoAt: demoAt,
      dedupeKey: `demo:${lead.id}:${version.toISOString()}` },
  });
}

async function queueTrialExpiryEmails(now: Date) {
  const trials = await prisma.subscription.findMany({
    where: {
      status: "TRIALING",
      trialEndsAt: { gt: now, lte: new Date(now.getTime() + 2 * day) },
      org: { deletedAt: null, blacklistedAt: null, status: "ACTIVE", salesLeads: { some: { source: DEMO_SOURCE } } },
    },
    select: {
      id: true, orgId: true, trialEndsAt: true, plan: true, billingEmail: true,
      org: { select: { name: true, salesLeads: {
        where: { source: DEMO_SOURCE }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1,
        select: { id: true, workEmail: true },
      } } },
    },
  });

  if (!trials.length) return 0;
  const queued = await prisma.demoCommunication.createMany({
    skipDuplicates: true,
    data: trials.flatMap(trial => {
      const lead = trial.org.salesLeads[0];
      const end = trial.trialEndsAt;
      if (!lead || !end) return [];
      return [{
        leadId: lead.id, trialOrgId: trial.orgId, trialEndsAt: end,
        dedupeKey: `trial-expiry:${trial.id}:${end.toISOString()}`,
        recipient: trial.billingEmail?.trim() || lead.workEmail,
        subject: "Your EstateDesk trial is ending soon",
        body: `The EstateDesk ${trial.plan} trial for ${trial.org.name} ends on ${dateText(end)}. Sign in to review your subscription and payment options, or contact the EstateDesk team for help.\n\n${accountLoginUrl()}`,
        scheduledAt: now,
      }];
    }),
  });
  return queued.count;
}

export async function dispatchDemoCommunications(options: { now?: Date; send?: typeof sendTransactionalEmail } = {}) {
  const now = options.now ?? new Date();
  const send = options.send ?? sendTransactionalEmail;
  const queued = await queueTrialExpiryEmails(now);
  const staleLock = new Date(now.getTime() - 15 * 60_000);
  const due: Prisma.DemoCommunicationWhereInput = {
    OR: [
      { status: "QUEUED", scheduledAt: { lte: now } },
      { status: "SENDING", lockedAt: { lt: staleLock } },
    ],
  };
  const messages = await prisma.demoCommunication.findMany({
    where: due, orderBy: [{ scheduledAt: "asc" }, { id: "asc" }], take: 20,
    select: { id: true },
  });

  const result = { queued, sent: 0, failed: 0, skipped: 0 };
  async function deliver(candidate: { id: string }) {
    const claim = await prisma.demoCommunication.updateMany({
      where: { id: candidate.id, ...due }, data: { status: "SENDING", lockedAt: now, attempts: { increment: 1 } },
    });
    if (!claim.count) return;
    const lock = { id: candidate.id, status: "SENDING", lockedAt: now };
    const message = await prisma.demoCommunication.findFirst({
      where: lock,
      include: { lead: { select: {
        demoAt: true, customerOrgId: true, workEmail: true,
        customerOrg: { select: { deletedAt: true, blacklistedAt: true, status: true, subscription: {
          select: { status: true, trialEndsAt: true, billingEmail: true },
        } } },
      } } },
    });
    if (!message) return;
    const { lead } = message;
    const org = lead.customerOrg;
    const trial = org?.subscription;
    const current = message.trialOrgId
      ? lead.customerOrgId === message.trialOrgId && org?.status === "ACTIVE" && !org.deletedAt && !org.blacklistedAt
        && trial?.status === "TRIALING" && trial.trialEndsAt?.getTime() === message.trialEndsAt?.getTime()
        && !!message.trialEndsAt && message.trialEndsAt > now && message.trialEndsAt <= new Date(now.getTime() + 2 * day)
        && message.recipient === (trial.billingEmail?.trim() || lead.workEmail)
      : lead.demoAt?.getTime() === message.expectedDemoAt?.getTime()
        && (!message.expectedDemoAt || message.expectedDemoAt > now) && message.recipient === lead.workEmail;
    if (!current) {
      await prisma.demoCommunication.updateMany({ where: lock, data: { status: "SKIPPED", lockedAt: null } });
      result.skipped++;
      return;
    }
    try {
      await send(message.recipient, message.subject, message.body, undefined, { idempotencyKey: message.dedupeKey });
    } catch {
      const attempt = message.attempts;
      await prisma.demoCommunication.updateMany({
        where: lock,
        data: { status: attempt >= 5 ? "FAILED" : "QUEUED", lockedAt: null,
          scheduledAt: new Date(now.getTime() + 5 * 2 ** (attempt - 1) * 60_000) },
      });
      result.failed++;
      return;
    }
    await prisma.demoCommunication.updateMany({ where: lock, data: { status: "SENT", sentAt: now, lockedAt: null } });
    result.sent++;
  }
  for (let offset = 0; offset < messages.length; offset += 5) {
    await Promise.all(messages.slice(offset, offset + 5).map(deliver));
  }
  return result;
}
