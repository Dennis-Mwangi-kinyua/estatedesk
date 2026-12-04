import "server-only";
import type { CronJobStatus } from "@prisma/client";
import type { TodayItem } from "@estatedesk/contracts/mobile";
import type { AppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { waitingAge } from "@/lib/workflow/review-queue";

export async function getPlatformExceptions(session: AppSession, now: Date) {
  if (session.activeOrgId || session.mustChangePassword || session.requiresTermsAcceptance
    || !["SUPER_ADMIN", "PLATFORM_ADMIN"].includes(session.platformRole)) return [];

  const [runs, payments, tickets] = await Promise.all([
    prisma.$queryRaw<Array<{ id: string; jobName: string; status: CronJobStatus; startedAt: Date; failedCount: number }>>`
      SELECT DISTINCT ON ("jobName") id, "jobName", status, "startedAt", "failedCount"
      FROM "CronJobRun"
      WHERE status IN ('SUCCESS', 'FAILED') AND "startedAt" >= ${new Date(now.getTime() - 7 * 86_400_000)}
      ORDER BY "jobName", "startedAt" DESC, id ASC
    `,
    prisma.payment.findMany({
      where: { payerTenantId: null, payerUserId: null, reversedAt: null, gatewayStatus: "SUCCESS", verificationStatus: "PENDING", org: { deletedAt: null } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 26,
      select: { id: true, reference: true, externalReference: true, createdAt: true, org: { select: { name: true, slug: true } } },
    }),
    prisma.supportTicket.findMany({
      where: { status: { not: "RESOLVED" } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 26,
      select: { id: true, subject: true, createdAt: true, category: true },
    }),
  ]);

  const item = (id: string, title: string, owner: string, since: Date, href: string, action: string): TodayItem => ({
    id, title, detail: `${owner} · waiting ${waitingAge(since, now)}`, href, action, dueAt: null, urgency: "normal", native: null,
  });
  return [
    { id: "platform-integrations", title: "Job and integration failures", items: runs.filter(run => run.status === "FAILED" || run.failedCount > 0)
      .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime()).map(run =>
      item(`run:${run.id}`, run.jobName, "Platform operations", run.startedAt, "/platform/jobs", "Review the latest run and retry eligible failures")) },
    { id: "platform-unmatched-payments", title: "Unmatched recorded payments", items: payments.map(payment =>
      item(`payment:${payment.id}`, `${payment.org.name} · ${payment.reference ?? payment.externalReference ?? "Payment without a reference"}`,
        "Platform finance", payment.createdAt, `/platform/payment-ops?orgId=${encodeURIComponent(payment.org.slug)}`, "Match payer and reconcile")) },
    { id: "platform-support", title: "Unresolved support cases", items: tickets.map(ticket =>
      item(`ticket:${ticket.id}`, ticket.subject, "Platform support", ticket.createdAt, `/dashboard/support/${encodeURIComponent(ticket.id)}`, "Review and reply")) },
  ];
}
