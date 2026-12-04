import Link from "@/components/navigation/workspace-link";
import { requireManagementAccess } from "@/lib/permissions/guards";
import { canAccessWorkspacePath } from "@/lib/permissions/workspace-access";
import { prisma } from "@/lib/prisma";
import { buildIssueDetailHref } from "@/app/(app)/dashboard/org/issues/_lib/helpers";
import { encodePublicId } from "@/lib/public-id";
import { scopedIssueWhere, scopedPaymentWhere, scopedPropertyWhere, scopedUnitWhere } from "@/lib/permissions/record-scope";

export default async function OrganisationSearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requireManagementAccess();
  const { q: raw } = await searchParams;
  const q = typeof raw === "string" ? raw.trim().slice(0, 100) : "";
  const orgId = session.activeOrgId!;
  const text = { contains: q, mode: "insensitive" as const };
  const role = session.activeOrgRole;
  const scope = session.membershipScope;
  const unitScope = scopedUnitWhere(orgId, scope);
  const propertyScope = scopedPropertyWhere(orgId, scope);
  const portfolioAccess = ["ADMIN", "MANAGER", "OFFICE"].includes(role ?? "");
  const canSearch = (section: string) => canAccessWorkspacePath(session, `/dashboard/org/${section}`);
  const showProperties = portfolioAccess && canSearch("properties") && canSearch("properties/record");
  const showUnits = portfolioAccess && canSearch("units");
  const showTenants = portfolioAccess && canSearch("tenants");
  const showIssues = portfolioAccess && canSearch("issues");
  const showLeases = portfolioAccess && canSearch("leases");
  const showPayments = canSearch("payments");
  const [properties, units, tenants] = q.length < 2 ? [[], [], []] : await Promise.all([
    showProperties ? prisma.property.findMany({ where: { AND: [propertyScope, { name: text }] }, select: { id: true, name: true }, take: 20, orderBy: { name: "asc" } }) : [],
    showUnits ? prisma.unit.findMany({ where: { AND: [unitScope, { houseNo: text }] }, select: { id: true, houseNo: true, property: { select: { name: true } } }, take: 20, orderBy: { houseNo: "asc" } }) : [],
    showTenants ? prisma.tenant.findMany({ where: { orgId, deletedAt: null, leases: { some: { deletedAt: null, unit: unitScope } }, OR: [{ fullName: text }, { email: text }, { phone: text }] }, select: { id: true, slug: true, fullName: true }, take: 20, orderBy: { fullName: "asc" } }) : [],
  ]);
  const [payments, issues, leases] = q.length < 2 ? [[], [], []] : await Promise.all([
    showPayments ? prisma.payment.findMany({ where: { AND: [scopedPaymentWhere(orgId, scope), { OR: [{ reference: text }, { externalReference: text }] }] }, select: { id: true, reference: true, externalReference: true }, take: 20, orderBy: { createdAt: "desc" } }) : [],
    showIssues ? prisma.issueTicket.findMany({ where: { AND: [scopedIssueWhere(orgId, scope), { title: text }] }, select: { id: true, title: true }, take: 20, orderBy: { createdAt: "desc" } }) : Promise.resolve([]),
    showLeases ? prisma.lease.findMany({ where: { orgId, deletedAt: null, tenant: { deletedAt: null }, unit: unitScope, OR: [{ tenant: { fullName: text } }, { unit: { houseNo: text } }] }, select: { id: true, tenant: { select: { fullName: true } }, unit: { select: { houseNo: true } } }, take: 20, orderBy: { createdAt: "desc" } }) : Promise.resolve([]),
  ]);
  const groups = [
    { title: "Payments", allowed: showPayments, rows: payments.map(p => ({ label: p.reference || p.externalReference || p.id, href: `/dashboard/org/payments?q=${encodeURIComponent(p.reference || p.externalReference || p.id)}` })) },
    { title: "Issues", allowed: showIssues, rows: issues.map(i => ({ label: i.title, href: buildIssueDetailHref(i.id, i.title) })) },
    { title: "Leases", allowed: showLeases, rows: leases.map(l => ({ label: `${l.tenant.fullName} · ${l.unit.houseNo}`, href: `/dashboard/org/leases/${encodePublicId(l.id, "lease")}` })) },
    { title: "Properties", allowed: showProperties, rows: properties.map(p => ({ label: p.name, href: `/dashboard/org/properties/${encodePublicId(p.id, "property")}` })) },
    { title: "Units", allowed: showUnits, rows: units.map(u => ({ label: `${u.houseNo} · ${u.property.name}`, href: `/dashboard/org/units/${u.id}` })) },
    { title: "Tenants", allowed: showTenants, rows: tenants.map(t => ({ label: t.fullName, href: `/dashboard/org/tenants/${encodeURIComponent(t.slug ?? t.id)}` })) },
  ].filter(group => group.allowed);
  return <div className="space-y-5"><h1 className="text-2xl font-semibold">Search organisation</h1><form className="flex gap-2"><label className="flex-1"><span className="sr-only">Search your organisation</span><input name="q" defaultValue={q} maxLength={100} placeholder="Search names, units, issues, or payment references…" className="min-h-12 w-full rounded-xl border border-border bg-card px-4" /></label><button data-workspace-action="true" className="rounded-xl bg-primary px-4 text-primary-foreground">Search</button></form>{q.length < 2 ? <p className="text-muted-foreground">Enter at least two characters.</p> : <>{groups.every(g => !g.rows.length) && <p role="status">No results found. Try a name, unit number, email, or phone.</p>}{groups.map(g => <section key={g.title} className="rounded-xl border border-border bg-card p-4"><h2 className="font-semibold">{g.title} ({g.rows.length})</h2><ul className="mt-3 space-y-2">{g.rows.map(r => <li key={r.href}><Link className="block break-words rounded-lg p-2 text-primary hover:bg-muted" href={r.href}>{r.label}</Link></li>)}</ul>{g.rows.length === 20 && <p className="text-sm text-muted-foreground">Showing the first 20 results. Refine your search.</p>}</section>)}</>}</div>;
}
