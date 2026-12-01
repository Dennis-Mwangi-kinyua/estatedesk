import "server-only";
import type { AppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { canAccessWorkspacePath } from "@/lib/permissions/workspace-access";
import { scopedIssueWhere } from "@/lib/permissions/record-scope";
import { card } from "./native-records-display";
import { nativeOrgWideAccess, nativeUnitScope } from "./native-workspace-policy";

export async function nativeOrgSearch(session: AppSession, query: string, page: number) {
  const orgId = session.activeOrgId!;
  const q = query.trim();
  if (q.length < 2) return { records: [], notice: "Enter at least two characters to search your workspace." };
  const unit = nativeUnitScope(orgId, session.membershipScope);
  const wide = nativeOrgWideAccess(session.membershipScope);
  const contains = { contains: q, mode: "insensitive" as const };
  const pageSize = 5;
  const limit = { skip: (page - 1) * pageSize, take: pageSize + 1, orderBy: [{ createdAt: "desc" as const }, { id: "asc" as const }] };
  const allowed = (section: string) => canAccessWorkspacePath(session, `/dashboard/org/${section}`);
  const [units, tenants, leases, payments, issues] = await Promise.all([
    allowed("units") ? prisma.unit.findMany({ ...limit, where: { ...unit, OR: [{ houseNo: contains }, { property: { name: contains } }] }, select: { id: true, houseNo: true, property: { select: { name: true } } } }) : [],
    allowed("tenants") ? prisma.tenant.findMany({ ...limit, where: { orgId, deletedAt: null, fullName: contains, ...(wide ? {} : { leases: { some: { orgId, deletedAt: null, unit } } }) }, select: { id: true, fullName: true, status: true } }) : [],
    allowed("leases") ? prisma.lease.findMany({ ...limit, where: { orgId, deletedAt: null, unit, tenant: { deletedAt: null }, OR: [{ tenant: { fullName: contains } }, { unit: { houseNo: contains } }] }, select: { id: true, status: true, tenant: { select: { fullName: true } }, unit: { select: { houseNo: true } } } }) : [],
    wide && allowed("payments") ? prisma.payment.findMany({ ...limit, where: { orgId, OR: [{ reference: contains }, { externalReference: contains }] }, select: { id: true, reference: true, externalReference: true, verificationStatus: true } }) : [],
    allowed("issues") ? prisma.issueTicket.findMany({ ...limit, where: { AND: [scopedIssueWhere(orgId, session.membershipScope), { title: contains }] }, select: { id: true, title: true, status: true } }) : [],
  ]);
  function result(section: string, id: string, title: string, label: string, status?: string) {
    return {
      ...card(`${section}:${id}`, title, status, { Type: label }),
      links: [{ title: `Open ${label.toLowerCase()}`, path: `/dashboard/org/${section}`, recordId: id, emoji: "📋", description: title }],
    };
  }
  return { hasMore: [units, tenants, leases, payments, issues].some(rows => rows.length > pageSize), records: [
    ...units.slice(0, pageSize).map(row => result("units", row.id, `${row.property.name} · ${row.houseNo}`, "Unit")),
    ...tenants.slice(0, pageSize).map(row => result("tenants", row.id, row.fullName, "Tenant", row.status)),
    ...leases.slice(0, pageSize).map(row => result("leases", row.id, `${row.tenant.fullName} · ${row.unit.houseNo}`, "Lease", row.status)),
    ...payments.slice(0, pageSize).map(row => result("payments", row.id, row.externalReference ?? row.reference ?? "Payment", "Payment", row.verificationStatus)),
    ...issues.slice(0, pageSize).map(row => result("issues", row.id, row.title, "Maintenance ticket", row.status)),
  ] };
}
