import Link from "next/link";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Search } from "lucide-react";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { careerMetadata, careerSearch, type CareerSearch } from "@/features/recruitment/seo";
import { publicJobs } from "@/features/recruitment/service";
import { CareerJobCard, hiringButton, hiringInput, hiringSecondary } from "@/features/recruitment/presentation";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<CareerSearch> }) {
  return careerMetadata(await searchParams);
}

export default async function Page({ searchParams }: { searchParams: Promise<CareerSearch> }) {
  const { q, location, employer, page } = careerSearch(await searchParams);
  const { jobs, total } = await publicJobs(q, location, employer, page);
  const filtered = Boolean(q || location || employer);
  const pages = Math.max(1, Math.ceil(total / 20));
  const href = (n: number) => {
    const params = new URLSearchParams({ page: String(n) });
    if (q) params.set("q", q);
    if (location) params.set("location", location);
    if (employer) params.set("employer", employer);
    return `/careers?${params}#open-roles`;
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PublicAccessHeader active="careers" />
      <main className="flex-1">
        <section className="border-b border-border bg-accent/60">
          <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-14">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold text-primary">EstateDesk Careers</p>
              <h1 data-heading-icon="custom" className="mt-2 text-3xl font-semibold tracking-tight sm:text-5xl">Find your next role in property.</h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">Explore openings at EstateDesk and property organizations. Apply directly to the hiring team without creating an account.</p>
            </div>
            <form action="/careers#open-roles" role="search" aria-label="Search job advertisements" className="mt-6 grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 sm:p-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <label className="grid min-w-0 gap-2 text-sm font-medium">
                Role or department
                <input type="search" name="q" defaultValue={q} maxLength={100} placeholder="e.g. Property manager" className={hiringInput} />
              </label>
              <label className="grid min-w-0 gap-2 text-sm font-medium">
                Location
                <input type="search" name="location" defaultValue={location} maxLength={100} placeholder="e.g. Nairobi" className={hiringInput} />
              </label>
              <label className="grid min-w-0 gap-2 text-sm font-medium">
                Employer
                <select name="employer" defaultValue={employer} className={hiringInput}>
                  <option value="">All employers</option>
                  <option value="platform">EstateDesk</option>
                  {employer && employer !== "platform" && <option value={employer}>{jobs[0]?.org?.name ?? "Selected employer"}</option>}
                </select>
              </label>
              <button type="submit" className={`${hiringButton} self-end`}><Search className="size-4" aria-hidden="true" />Find jobs</button>
            </form>
          </div>
        </section>

        <section id="open-roles" aria-labelledby="open-roles-title" className="mx-auto max-w-6xl scroll-mt-24 space-y-5 px-4 py-7 sm:px-6 sm:py-10">
          <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="open-roles-title" className="text-2xl font-semibold tracking-tight">Open roles</h2>
              <p className="mt-1 text-sm text-muted-foreground">{total} {total === 1 ? "role" : "roles"} {filtered ? "matching your filters" : "accepting applications"}</p>
            </div>
            {filtered && <Link href="/careers#open-roles" className={hiringSecondary}>Clear filters</Link>}
          </header>

          {jobs.length ? (
            <ul className="space-y-3">
              {jobs.map(job => <li key={job.id}><CareerJobCard job={job} /></li>)}
            </ul>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center sm:p-10">
              <BriefcaseBusiness aria-hidden="true" className="mx-auto size-6 text-primary" />
              <h3 className="mt-3 text-lg font-semibold">{total > 0 ? "No jobs on this page" : filtered ? "No matching roles" : "No open roles right now"}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{total > 0 ? "Return to the first page to see available roles." : filtered ? "Try a different role or location, or clear your filters." : "Check back for new job postings."}</p>
              {total > 0 && <Link href={href(1)} className={`${hiringSecondary} mt-4`}>Go to first page</Link>}
            </div>
          )}

          {pages > 1 && page <= pages && (
            <nav aria-label="Job results pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
              <div className="flex flex-wrap gap-2">
                {page > 1 && <Link href={href(page - 1)} className={hiringSecondary}><ArrowLeft aria-hidden="true" className="size-4" />Previous</Link>}
                {page < pages && <Link href={href(page + 1)} className={hiringSecondary}>Next<ArrowRight aria-hidden="true" className="size-4" /></Link>}
              </div>
            </nav>
          )}
        </section>
      </main>
      <PublicAccessFooter />
    </div>
  );
}
