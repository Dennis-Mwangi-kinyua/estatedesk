import "server-only";
import type { AppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { canAccessWorkspacePath } from "@/lib/permissions/workspace-access";
import { nativeTenantSection } from "@/lib/mobile/tenant-section";

type SearchRow = { id: string; label: string; href: string };
type Group = { title: string; rows: SearchRow[] };
const take = 15;

export async function getWorkspaceSearchGroups(session: AppSession, q: string): Promise<Group[]> {
  if (session.mustChangePassword || session.requiresTermsAcceptance || q.length < 2) return [];
  const { activeOrgId: orgId, activeOrgRole: role, userId } = session;
  const text = { contains: q.slice(0, 100), mode: "insensitive" as const };
  const tickets = await prisma.supportTicket.findMany({
    where: { ownerId: userId, subject: text }, select: { id: true, subject: true },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take,
  });
  const groups: Group[] = [{ title: "Your support cases", rows: tickets.map(ticket => ({
    id: ticket.id, label: ticket.subject, href: `/dashboard/support/${encodeURIComponent(ticket.id)}`,
  })) }];

  if (orgId && role === "TENANT") {
    const issuesPath = "/dashboard/tenant/issues";
    const paymentsPath = "/dashboard/tenant/payments";
    const [issues, payments] = await Promise.all([
      nativeTenantSection(session, issuesPath).then(allowed => allowed ? prisma.issueTicket.findMany({
        where: { orgId, reportedByUserId: userId, title: text }, select: { id: true, title: true },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }], take,
      }) : []),
      nativeTenantSection(session, paymentsPath).then(allowed => allowed ? prisma.payment.findMany({
        where: { orgId, payerTenant: { orgId, userId, deletedAt: null }, OR: [{ reference: text }, { externalReference: text }] },
        select: { id: true, reference: true, externalReference: true }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], take,
      }) : []),
    ]);
    groups.push(
      { title: "Your maintenance requests", rows: issues.map(issue => ({ id: issue.id, label: issue.title, href: issuesPath })) },
      { title: "Your payments", rows: payments.map(payment => ({ id: payment.id, label: payment.reference ?? payment.externalReference ?? "Payment", href: paymentsPath })) },
    );
  }

  if (orgId && role === "LANDLORD" && canAccessWorkspacePath(session, "/dashboard/landlord")) {
    const assignment = { orgId, active: true, endedAt: null, landlord: { orgId, userId, isActive: true, deletedAt: null } };
    const properties = await prisma.property.findMany({
      where: {
        orgId, isActive: true, deletedAt: null,
        AND: [
          { OR: [{ name: text }, { location: text }] },
          { OR: [{ landlordAssignments: { some: assignment } },
            { units: { some: { isActive: true, deletedAt: null, landlordAssignments: { some: assignment } } } }] },
        ],
      },
      select: { id: true, name: true, location: true }, orderBy: [{ name: "asc" }, { id: "asc" }], take,
    });
    groups.push({ title: "Your assigned properties", rows: properties.map(property => ({
      id: property.id, label: `${property.name} · ${property.location}`, href: "/dashboard/landlord",
    })) });
  }

  if (canAccessWorkspacePath(session, "/provider")) {
    const jobs = await prisma.serviceJob.findMany({
      where: { provider: { userId, status: "ACTIVE" }, org: { deletedAt: null }, title: text },
      select: { id: true, title: true, status: true }, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take,
    });
    groups.push({ title: "Your service jobs", rows: jobs.map(job => ({
      id: job.id, label: `${job.title} · ${job.status.replaceAll("_", " ")}`, href: "/provider#jobs",
    })) });
  }

  return groups.filter(group => group.rows.length > 0);
}
