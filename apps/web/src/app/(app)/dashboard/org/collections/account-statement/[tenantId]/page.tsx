import Link from "next/link";
import { notFound } from "next/navigation";
import { accountStatementDisplay, tenantAccountStatement } from "@/features/collections/statement";
import { requireOrgManagement } from "@/features/org-management/access";

export default async function AccountStatementPage({ params, searchParams }: {
  params: Promise<{ tenantId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await requireOrgManagement("collections");
  const [{ tenantId }, query] = await Promise.all([params, searchParams]);
  const account = await tenantAccountStatement(session, tenantId, Number(query.page ?? 1));
  if (!account) notFound();
  const data = accountStatementDisplay(account, tenantId, session.activeOrgId!);
  return (
    <section className="mx-auto max-w-5xl space-y-6 pb-16">
      <Link href="/dashboard/org/collections" className="text-sm font-semibold underline">Collections today</Link>
      <h1 className="text-3xl font-semibold">Account statement · {account.tenant.fullName}</h1>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.totals.map(total => <div key={total.label} className="rounded-xl border bg-card p-4">
          <dt className="text-sm text-muted-foreground">{total.label}</dt><dd className="mt-1 font-semibold">{total.value}</dd>
        </div>)}
      </dl>
      <div className="space-y-3">
        {data.records.map(record => <article key={record.id} className="rounded-xl border bg-card p-4">
          <h2 className="font-semibold">{record.title}</h2>
          {record.status && <p className="text-sm text-muted-foreground">{record.status.replaceAll("_", " ")}</p>}
          <dl className="mt-2 grid gap-2 sm:grid-cols-3">
            {record.fields.map((field, index) => <div key={index}><dt className="text-xs text-muted-foreground">{field.label}</dt><dd>{field.value}</dd></div>)}
          </dl>
        </article>)}
        {!data.records.length && <p>No posted account activity on this page.</p>}
      </div>
      <nav aria-label="Statement pages" className="flex gap-4">
        {account.page > 1 && <Link href={`?page=${account.page - 1}`}>Previous</Link>}
        <span>Page {account.page}</span>
        {account.hasMore && <Link href={`?page=${account.page + 1}`}>Next</Link>}
      </nav>
    </section>
  );
}
