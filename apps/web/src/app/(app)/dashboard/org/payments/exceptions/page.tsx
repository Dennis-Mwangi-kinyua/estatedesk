import { collectionQueueHref } from "@/features/collections/policy";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { memberHasOrgPermission } from "@/lib/permissions/role-matrix";
import { suggestBankPayments } from "@/lib/payments/bank-payment-suggestions";
import { requirePaymentManager } from "@/lib/payments/payment-action-shared";
import { updatePaymentException } from "./actions";

export default async function BankExceptionsPage({ searchParams }: {
  searchParams: Promise<{ page?: string; message?: string; tenant?: string; q?: string; collectionView?: string; collectionQuery?: string; collectionPage?: string }>;
}) {
  const session = await requirePaymentManager();
  if (session.membershipScope?.scopeType !== "ORG") redirect("/dashboard/org/payments");
  const orgId = session.activeOrgId!;
  const { page, message, tenant, q, collectionView, collectionQuery, collectionPage } = await searchParams;
  const back = collectionView ? collectionQueueHref({ view: collectionView, q: collectionQuery, page: collectionPage }) : null;
  const returnFields: Record<string, string> = back ? { collectionView: String(collectionView).slice(0, 30), collectionQuery: String(collectionQuery ?? "").slice(0, 100), collectionPage: String(collectionPage ?? "").slice(0, 5) } : {};
  const returnInputs = Object.entries(returnFields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />);
  const pageNumber = Math.min(1000, Math.max(1, Math.trunc(Number(page) || 1)));
  const search = tenant?.trim().slice(0, 100) ?? "";
  const statementSearch = q?.trim().slice(0, 100) ?? "";
  const contains = { contains: statementSearch, mode: "insensitive" as const };
  const canAllocate = memberHasOrgPermission(session, "payments.record") && memberHasOrgPermission(session, "payments.verify");
  const [rows, team, org, leases] = await Promise.all([
    prisma.bankPaymentException.findMany({ where: { orgId, resolvedAt: null, ...(statementSearch ? { OR: [{ transactionRef: contains }, { payerName: contains }] } : {}) }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], skip: (pageNumber - 1) * 15, take: 16 }),
    prisma.membership.findMany({ where: { orgId, scopeType: "ORG", role: { in: ["ADMIN", "MANAGER", "ACCOUNTANT", "OFFICE"] },
      employmentEndedAt: null, deactivatedAt: null, user: { status: "ACTIVE", deletedAt: null } },
      distinct: ["userId"], select: { userId: true, user: { select: { fullName: true } } } }),
    prisma.organization.findUniqueOrThrow({ where: { id: orgId }, select: { currencyCode: true } }),
    canAllocate && search.length >= 2 ? prisma.lease.findMany({ where: { orgId, deletedAt: null, status: { in: ["ACTIVE", "TERMINATED"] },
      tenant: { orgId, deletedAt: null, fullName: { contains: search, mode: "insensitive" } } }, take: 25, orderBy: [{ startDate: "desc" }, { id: "asc" }],
      select: { id: true, tenant: { select: { fullName: true } }, unit: { select: { houseNo: true, property: { select: { name: true } } } } } }) : [],
  ]);
  const shown = rows.slice(0, 15);
  const suggestions = await Promise.all(shown.map(row => suggestBankPayments(orgId, row, 15)));
  const money = new Intl.NumberFormat("en-KE", { currency: org.currencyCode, style: "currency" });
  const date = new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeZone: "Africa/Nairobi" });
  const control = "min-h-11 rounded-lg border bg-background px-3";
  const button = "min-h-11 rounded-lg border px-3 font-semibold";
  const currentInputs = <><input type="hidden" name="page" value={pageNumber} /><input type="hidden" name="tenant" value={search} /><input type="hidden" name="q" value={statementSearch} /></>;
  const pageLink = (p: number) => `?${new URLSearchParams({ ...returnFields, page: String(p), ...(search ? { tenant: search } : {}), ...(statementSearch ? { q: statementSearch } : {}) })}`;
  return (
    <section className="mx-auto max-w-5xl space-y-5 pb-16">
      <Link href={back ?? "/dashboard/org/payments"} className="inline-flex min-h-11 items-center text-sm font-semibold underline">{back ? "Back to filtered collections" : "Back to payments"}</Link>
      <h1 className="text-3xl font-semibold">Bank payment exceptions</h1>
      <p className="text-sm text-muted-foreground">Review statement rows that could not be matched automatically.</p>
      {message && <p role="status" className="rounded-lg border p-3">{message.slice(0, 300)}</p>}
      <form className="flex flex-wrap items-end gap-2">
        {returnInputs}
        <label className="grid gap-1 text-sm">Statement reference or payer
          <input className={control} name="q" defaultValue={statementSearch} maxLength={100} />
        </label>
        {canAllocate && <label className="grid gap-1 text-sm">Find a tenant lease
          <input className={control} name="tenant" defaultValue={search} maxLength={100} />
        </label>}
        <button className={button}>Search</button>
        {statementSearch && <Link href={`?${new URLSearchParams({ ...returnFields, ...(search ? { tenant: search } : {}) })}`}
          className="inline-flex min-h-11 items-center text-sm font-semibold underline">Clear statement search</Link>}
      </form>
      {shown.map((row, index) => <article key={row.id} className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <h2 className="break-words font-semibold">{row.transactionRef} · {money.format(Number(row.amount))}</h2>
        <p className="text-sm text-muted-foreground">{date.format(row.statementDate)} · {row.payerName || "Payer not supplied"} · {row.reason === "AMBIGUOUS" ? "Multiple possible matches" : "No automatic match"}</p>
        <form action={updatePaymentException} className="flex flex-wrap items-end gap-2">
          {returnInputs}{currentInputs}
          <input type="hidden" name="exceptionId" value={row.id} /><input type="hidden" name="operation" value="assign" />
          <label className="grid gap-1 text-sm">Assigned to
            <select className={control} name="owner" defaultValue={row.ownerUserId} required>
              {!team.some(member => member.userId === row.ownerUserId) && <option value="">Choose an active owner</option>}
              {team.map(member => <option key={member.userId} value={member.userId}>{member.user.fullName}</option>)}
            </select>
          </label>
          <button className={button}>Save owner</button>
        </form>
        <form action={updatePaymentException} className="grid gap-2 border-t pt-3 text-sm">
          {returnInputs}{currentInputs}
          <input type="hidden" name="exceptionId" value={row.id} />
          <label className="grid gap-1">Existing bank payment
            <select className={control} name="paymentId" defaultValue="">
              <option value="">Choose a payment with the same amount</option>
              {suggestions[index].map(payment => <option key={payment.value} value={payment.value}>{payment.label}</option>)}
            </select>
          </label>
          {leases.length > 0 && <label className="grid gap-1">Lease for a new payment
            <select className={control} name="leaseId" defaultValue=""><option value="">Choose the tenant and unit</option>
              {leases.map(lease => <option value={lease.id} key={lease.id}>{lease.tenant.fullName} · {lease.unit.property.name} · {lease.unit.houseNo}</option>)}
            </select>
          </label>}
          <label className="grid gap-1">Review note<input className={control} name="note" maxLength={2000} minLength={5} required /></label>
          <label className="flex gap-2"><input name="confirm" type="checkbox" required />I reviewed the statement row and the payment or lease.</label>
          <div className="flex flex-wrap gap-2">
            {suggestions[index].length > 0 && <button className={button} name="operation" value="match">Match existing payment</button>}
            {leases.length > 0 && <button className={button} name="operation" value="allocate">Post and allocate new payment</button>}
          </div>
        </form>
      </article>)}
      {!shown.length && <p>{statementSearch ? "No outstanding bank rows match this search." : "No outstanding bank payment exceptions."}</p>}
      <nav className="flex gap-4 text-sm">
        {pageNumber > 1 && <Link href={pageLink(pageNumber - 1)}>Previous</Link>}
        {rows.length > 15 && <Link href={pageLink(pageNumber + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
