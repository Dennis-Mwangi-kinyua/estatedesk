import { redirect } from "next/navigation";
import Link from "@/components/navigation/workspace-link";
import { requireUserSession } from "@/lib/auth/session";
import { privatePageMetadata } from "@/lib/seo";
import { getWorkspaceSearchGroups } from "./queries";

export const dynamic = "force-dynamic";
export const metadata = { ...privatePageMetadata, title: "Search your workspace" };

export default async function WorkspaceSearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requireUserSession();
  if (session.mustChangePassword || session.requiresTermsAcceptance) redirect("/change-password");
  const { q: raw } = await searchParams;
  const q = typeof raw === "string" ? raw.trim().slice(0, 100) : "";
  const suffix = q ? `?q=${encodeURIComponent(q)}` : "";
  if (session.activeOrgRole === "CARETAKER") redirect(`/dashboard/caretaker/search${suffix}`);
  if (session.activeOrgRole && ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"].includes(session.activeOrgRole)) redirect(`/dashboard/org/search${suffix}`);
  if (!session.activeOrgId && ["SUPER_ADMIN", "PLATFORM_ADMIN"].includes(session.platformRole)) redirect(`/platform/search${suffix}`);
  const groups = q.length >= 2 ? await getWorkspaceSearchGroups(session, q) : [];

  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
    <h1 className="text-2xl font-semibold">Search your workspace</h1>
    <form role="search" className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 flex-1">Search terms
        <input name="q" defaultValue={q} maxLength={100} className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-card px-3" />
      </label>
      <button className="min-h-11 rounded-lg bg-primary px-4 text-primary-foreground">Search</button>
    </form>
    {q.length < 2 ? <p>Enter at least two characters.</p> : groups.length === 0 ? <p role="status">No results found.</p> :
      groups.map(group => <section key={group.title} className="rounded-xl border border-border p-4">
        <h2 className="font-semibold">{group.title}</h2>
        <ul className="mt-2 space-y-1">{group.rows.map(row => <li key={row.id}>
          <Link className="block min-h-11 break-words rounded-lg p-2 text-primary underline focus-visible:outline-2" href={row.href}>{row.label}</Link>
        </li>)}</ul>
        {group.rows.length === 15 && <p>Showing the first 15 results.</p>}
      </section>)}
  </main>;
}
