import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { configureTestDatabase } from "./database-safety";
import type { AppSession } from "../../apps/web/src/lib/auth/session";

const databaseUrl = configureTestDatabase();
test("Today isolates personal work, recipient messages and organizations, and never completes work on reads", { skip: !databaseUrl }, async () => {
  const { prisma } = await import("../../apps/web/src/lib/prisma");
  const { getTodaySummary } = await import("../../apps/web/src/features/today/service");
  const { todaySummarySchema } = await import("../../packages/contracts/src/mobile");
  const tag = randomUUID();
  const user = await prisma.user.create({ data: { fullName: "Today office user", passwordHash: "fixture-only", termsAcceptedAt: new Date() } });
  const other = await prisma.user.create({ data: { fullName: "Other Today user", passwordHash: "fixture-only" } });
  const org = await prisma.organization.create({ data: { name: "Today organization", slug: `today-${tag}` } });
  const foreign = await prisma.organization.create({ data: { name: "Foreign organization", slug: `today-foreign-${tag}` } });
  const session: AppSession = { userId: user.id, fullName: user.fullName, email: null, platformRole: "USER", activeOrgId: org.id, activeOrgRole: "OFFICE", membershipScope: { scopeType: "PROPERTY", scopeId: "unassigned-property" }, mustChangePassword: false, requiresTermsAcceptance: false };
  try {
    const a = await prisma.tenant.create({ data: { orgId: org.id, fullName: "Own customer", phone: "0700000000" } });
    const b = await prisma.tenant.create({ data: { orgId: foreign.id, fullName: "Foreign customer", phone: "0700000001" } });
    const activity = (scopeOrgId: string, tenantId: string, assigneeId: string, body: string) => prisma.crmActivity.create({ data: { scopeOrgId, tenantId, assigneeId, authorId: user.id, body, kind: "TASK", dueAt: new Date("2026-11-09T10:00:00Z") } });
    const own = await activity(org.id, a.id, user.id, "Call my customer");
    await activity(org.id, a.id, other.id, "Other person's follow-up");
    await activity(foreign.id, b.id, user.id, "Foreign organization follow-up");
    const message = await prisma.notification.create({ data: { orgId: org.id, userId: user.id, channel: "IN_APP", status: "SENT", type: "GENERAL", title: "Personal message", message: "Own recipient content" } });
    await prisma.notification.create({ data: { orgId: org.id, userId: other.id, channel: "IN_APP", status: "SENT", type: "GENERAL", title: "Private other message", message: "Do not disclose" } });
    await prisma.notification.create({ data: { orgId: foreign.id, userId: user.id, channel: "IN_APP", status: "SENT", type: "GENERAL", title: "Foreign message", message: "Do not disclose" } });
    const now = new Date("2026-11-10T09:00:00Z");
    const scoped = todaySummarySchema.parse(await getTodaySummary(session, now));
    assert.deepEqual(scoped.sections.find(section => section.id === "tasks")?.items ?? [], [], "Property scope cannot expose other property customer records");
    assert.deepEqual(scoped.sections.find(section => section.id === "messages")?.items.map(item => item.title), ["Personal message"]);
    const wide = await getTodaySummary({ ...session, membershipScope: { scopeType: "ORG", scopeId: org.id } }, now);
    assert.deepEqual(wide.sections.find(section => section.id === "tasks")?.items.map(item => item.title), ["Call my customer"]);
    assert.equal(wide.sections.find(section => section.id === "tasks")?.items[0].urgency, "overdue");
    assert.equal((await prisma.crmActivity.findUniqueOrThrow({ where: { id: own.id } })).completedAt, null);
    assert.equal((await prisma.notification.findUniqueOrThrow({ where: { id: message.id } })).readAt, null);
    const switched = await getTodaySummary({ ...session, activeOrgId: foreign.id, membershipScope: { scopeType: "ORG", scopeId: foreign.id } }, now);
    assert.deepEqual(switched.sections.find(section => section.id === "tasks")?.items.map(item => item.title), ["Foreign organization follow-up"]);
    const blocked = await getTodaySummary({ ...session, mustChangePassword: true }, now);
    assert.deepEqual(blocked.sections, []);
    await prisma.crmActivity.create({ data: { customerOrgId: foreign.id, authorId: user.id, assigneeId: user.id, kind: "TASK", body: "Archived customer follow-up", dueAt: now } });
    await prisma.organization.update({ where: { id: foreign.id }, data: { deletedAt: now } });
    const platformToday = await getTodaySummary({ ...session, platformRole: "PLATFORM_ADMIN", activeOrgId: null, activeOrgRole: null, membershipScope: null }, now);
    assert.deepEqual(platformToday.sections.find(section => section.id === "tasks")?.items ?? [], []);
    const pending = await prisma.supportTicket.create({ data: { ownerId: user.id, subject: `Support open ${tag}`, category: "ACCOUNT", createdAt: new Date("2026-11-09T09:00:00Z") } });
    const resolved = await prisma.supportTicket.create({ data: { ownerId: other.id, subject: `Support resolved ${tag}`, category: "ACCOUNT", status: "RESOLVED" } });
    const summary = await getTodaySummary({ ...session, platformRole: "PLATFORM_ADMIN", activeOrgId: null, activeOrgRole: null, membershipScope: null }, now);
    const support = summary.sections.find(section => section.id === "platform-support")?.items ?? [];
    assert.ok(support.some(item => item.href.endsWith(pending.id) && item.detail.includes("Platform support") && item.detail.includes("1 day")));
    assert.ok(!support.some(item => item.href.endsWith(resolved.id)));
    assert.ok(!wide.sections.some(section => section.id === "platform-support"));
    assert.equal((await prisma.supportTicket.findUniqueOrThrow({ where: { id: pending.id } })).status, "OPEN");
  } finally {
    await prisma.organization.deleteMany({ where: { id: { in: [org.id, foreign.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [user.id, other.id] } } });
    await prisma.$disconnect();
  }
});

test("Today bills and maintenance belong to the current tenant, and provider jobs belong to their owner", { skip: !databaseUrl }, async () => {
  const { prisma } = await import("../../apps/web/src/lib/prisma");
  const { getTodaySummary } = await import("../../apps/web/src/features/today/service");
  const { getWorkspaceSearchGroups } = await import("../../apps/web/src/app/(app)/dashboard/search/queries");
  const tag = randomUUID();
  const user = await prisma.user.create({ data: { fullName: "Today tenant", passwordHash: "fixture-only" } });
  const other = await prisma.user.create({ data: { fullName: "Another owner", passwordHash: "fixture-only" } });
  const org = await prisma.organization.create({ data: { name: "Tenant Today", slug: `tenant-today-${tag}` } });
  const now = new Date("2026-11-10T09:00:00Z");
  const session: AppSession = { userId: user.id, fullName: user.fullName, email: null, platformRole: "USER", activeOrgId: org.id, activeOrgRole: "TENANT", membershipScope: { scopeType: "ORG", scopeId: org.id }, mustChangePassword: false, requiresTermsAcceptance: false };
  try {
    const property = await prisma.property.create({ data: { orgId: org.id, name: "Today property" } });
    const unit = await prisma.unit.create({ data: { propertyId: property.id, houseNo: "A1", rentAmount: 100 } });
    const tenant = await prisma.tenant.create({ data: { orgId: org.id, userId: user.id, fullName: "Current tenant", phone: "0700000000" } });
    const lease = await prisma.lease.create({ data: { orgId: org.id, tenantId: tenant.id, unitId: unit.id, monthlyRent: 100, startDate: new Date("2026-10-01") } });
    await prisma.rentCharge.create({ data: { orgId: org.id, leaseId: lease.id, period: "2026-11", chargeType: "RENT", amountDue: 100, amountPaid: 0, balance: 100, dueDate: new Date("2026-11-10T00:00:00Z") } });
    await prisma.issueTicket.create({ data: { orgId: org.id, unitId: unit.id, reportedByUserId: user.id, title: "My maintenance request", description: "Own issue" } });
    await prisma.issueTicket.create({ data: { orgId: org.id, unitId: unit.id, reportedByUserId: other.id, title: "Someone else's request", description: "Private issue" } });
    const tenantToday = await getTodaySummary(session, now);
    assert.ok(tenantToday.sections.find(section => section.id === "payments")?.items.some(item => item.urgency === "today"));
    assert.deepEqual(tenantToday.sections.find(section => section.id === "work")?.items.map(item => item.title), ["My maintenance request"]);
    await prisma.supportTicket.createMany({ data: [
      { ownerId: user.id, subject: "Request owned by current tenant", category: "ACCOUNT" },
      { ownerId: other.id, subject: "Request owned by someone else", category: "ACCOUNT" },
    ] });
    const searchLabels = async (scope: AppSession, query: string) =>
      (await getWorkspaceSearchGroups(scope, query)).flatMap(group => group.rows.map(row => row.label));
    assert.deepEqual(await searchLabels(session, "request"), ["Request owned by current tenant", "My maintenance request"]);
    assert.deepEqual(await searchLabels({ ...session, requiresTermsAcceptance: true }, "request"), []);
    await prisma.lease.update({ where: { id: lease.id }, data: { status: "TERMINATED" } });
    const inactive = await getTodaySummary(session, now);
    assert.equal(inactive.sections.some(section => ["payments", "work"].includes(section.id)), false);
    assert.deepEqual(await searchLabels(session, "maintenance"), []);
    const provider = await prisma.serviceProvider.create({ data: { userId: user.id, businessName: "Own provider", category: "Plumbing", location: "Nairobi", bio: "Fixture" } });
    const foreignProvider = await prisma.serviceProvider.create({ data: { userId: other.id, businessName: "Other provider", category: "Plumbing", location: "Nairobi", bio: "Fixture" } });
    await prisma.serviceJob.createMany({ data: [{ orgId: org.id, providerId: provider.id, title: "My assigned repair", category: "Plumbing", location: "Nairobi", description: "Own job", status: "ASSIGNED" }, { orgId: org.id, providerId: foreignProvider.id, title: "Another provider's repair", category: "Plumbing", location: "Nairobi", description: "Foreign job", status: "ASSIGNED" }] });
    const providerToday = await getTodaySummary({ ...session, activeOrgId: null, activeOrgRole: null, membershipScope: null }, now);
    assert.deepEqual(providerToday.sections.find(section => section.id === "work")?.items.map(item => item.title), ["My assigned repair"]);
    assert.deepEqual(await searchLabels({ ...session, activeOrgId: null, activeOrgRole: null, membershipScope: null }, "repair"), ["My assigned repair · ASSIGNED"]);
  } finally {
    await prisma.organization.delete({ where: { id: org.id } });
    await prisma.serviceProvider.deleteMany({ where: { userId: { in: [user.id, other.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [user.id, other.id] } } });
    await prisma.$disconnect();
  }
});

test("platform search and Today use the authorized records and hide recovered jobs", { skip: !databaseUrl }, async () => {
  const { prisma } = await import("../../apps/web/src/lib/prisma");
  const { getTodaySummary } = await import("../../apps/web/src/features/today/service");
  const { getGlobalSearchResults } = await import("../../apps/web/src/app/(app)/platform/search/_lib/queries");
  const { getWorkspaceSearchGroups } = await import("../../apps/web/src/app/(app)/dashboard/search/queries");
  const tag = randomUUID();
  const now = new Date();
  const earlier = new Date(now.getTime() - 48 * 3600_000);
  const user = await prisma.user.create({ data: { fullName: "Platform search operator", passwordHash: "fixture-only" } });
  const other = await prisma.user.create({ data: { fullName: "Support case owner", passwordHash: "fixture-only" } });
  const org = await prisma.organization.create({ data: { name: tag, slug: tag } });
  const session: AppSession = { userId: user.id, fullName: user.fullName, email: null, platformRole: "PLATFORM_ADMIN", activeOrgId: null, activeOrgRole: null, membershipScope: null, mustChangePassword: false, requiresTermsAcceptance: false };
  const jobs = [`failed-${tag}`, `recovered-${tag}`];
  try {
    const ticket = await prisma.supportTicket.create({ data: { ownerId: other.id, subject: tag, category: "GENERAL", createdAt: earlier } });
    const subscription = await prisma.subscription.create({ data: { orgId: org.id, currentPeriodStart: earlier, currentPeriodEnd: now } });
    const audit = await prisma.auditLog.create({ data: { orgId: org.id, actorUserId: user.id, action: tag, entityType: "Organization", entityId: org.id } });
    const review = await prisma.dataExportRequest.create({ data: { orgId: org.id, requestedByUserId: other.id, createdAt: earlier } });
    await prisma.cronJobRun.createMany({ data: [
      ...jobs.map(jobName => ({ jobName, triggerSource: "test", status: "FAILED" as const, startedAt: earlier })),
      { jobName: jobs[0], triggerSource: "test", status: "RUNNING", startedAt: now },
      { jobName: jobs[1], triggerSource: "test", status: "SUCCESS", startedAt: now },
    ] });

    const globalResults = await getGlobalSearchResults(session, tag);
    assert.deepEqual(globalResults.support.map(item => item.id), [ticket.id]);
    assert.deepEqual(globalResults.subscriptions.map(item => item.id), [subscription.id]);
    assert.deepEqual(globalResults.audit.map(item => item.id), [audit.id]);
    const ordinaryUser = { ...session, platformRole: "USER" as const };
    assert.equal((await getGlobalSearchResults(ordinaryUser, tag)).hasQuery, false);
    assert.equal((await getGlobalSearchResults({ ...session, requiresTermsAcceptance: true }, tag)).hasQuery, false);
    assert.deepEqual(await getWorkspaceSearchGroups(ordinaryUser, tag), []);
    assert.equal((await getWorkspaceSearchGroups({ ...ordinaryUser, userId: other.id }, tag))[0]?.rows[0]?.id, ticket.id);

    const today = await getTodaySummary(session, now);
    assert.ok(today.sections.find(section => section.id === "platform-integrations")?.items.some(item => item.title === jobs[0]));
    assert.ok(!today.sections.some(section => section.items.some(item => item.title === jobs[1])));
    assert.ok(today.sections.find(section => section.id === "platform-support")?.items.some(item => item.id === `ticket:${ticket.id}`));
    assert.ok(today.sections.find(section => section.id === "review:exports:overdue")?.items.some(item => item.id === `exports:${review.id}`));
    assert.ok(!(await getTodaySummary(ordinaryUser, now)).sections.some(section => section.id.startsWith("platform-")));
  } finally {
    await prisma.cronJobRun.deleteMany({ where: { jobName: { in: jobs } } });
    await prisma.organization.delete({ where: { id: org.id } });
    await prisma.user.deleteMany({ where: { id: { in: [user.id, other.id] } } });
  }
});
