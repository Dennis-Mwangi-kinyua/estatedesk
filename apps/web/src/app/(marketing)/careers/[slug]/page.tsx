import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, CalendarDays, MapPin, Monitor } from "lucide-react";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { PublicApplicationForm } from "@/features/recruitment/forms";
import { label } from "@/features/recruitment/policy";
import { hiringButton, hiringDate } from "@/features/recruitment/presentation";
import { jobStructuredData } from "@/features/recruitment/seo";
import { publicJob } from "@/features/recruitment/service";
import { serializeJsonForHtml } from "@/lib/security/safe-json";
import { publicPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
const getJob = cache(publicJob);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const job = await getJob((await params).slug);
  if (!job) return { title: "Job unavailable", robots: { index: false, follow: false } };
  return publicPageMetadata({
    title: `${job.title} at ${job.org?.name ?? "EstateDesk"}`,
    description: job.description.slice(0, 160),
    path: `/careers/${job.slug}`,
  });
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const job = await getJob((await params).slug);
  if (!job) notFound();
  const employer = job.org?.name ?? "EstateDesk";
  const money = (value: { toString(): string }) => new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: job.currencyCode,
  }).format(Number(value));
  const salary = job.salaryMin && job.salaryMax
    ? `${money(job.salaryMin)} – ${money(job.salaryMax)} per ${label(job.salaryPeriod).toLowerCase()}`
    : null;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonForHtml(jobStructuredData(job)) }} />
      <PublicAccessHeader active="careers" />
      <main className="flex-1">
        <header className="border-b border-border bg-accent/60">
          <div className="mx-auto max-w-6xl px-4 pb-8 pt-4 sm:px-6 sm:pb-12 sm:pt-6">
            <Link href="/careers" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">
              <ArrowLeft aria-hidden="true" className="size-4" />All job opportunities
            </Link>
            <p className="mt-4 max-w-4xl text-sm font-semibold text-indigo-700 [overflow-wrap:anywhere] dark:text-indigo-300">{employer}</p>
            <h1 data-heading-icon="custom" className="mt-2 max-w-4xl text-3xl font-semibold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-5xl">{job.title}</h1>
            <dl className="mt-5 grid gap-x-6 gap-y-3 text-sm sm:flex sm:flex-wrap">
              {[
                { icon: MapPin, title: "Location", value: job.location },
                { icon: BriefcaseBusiness, title: "Employment type", value: label(job.employmentType) },
                { icon: Monitor, title: "Workplace", value: label(job.workplace) },
                { icon: CalendarDays, title: "Apply by", value: <time dateTime={job.closesAt.toISOString()}>{hiringDate(job.closesAt)}</time> },
              ].map(({ icon: Icon, title, value }) => (
                <div key={title} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2.5 [overflow-wrap:anywhere]">
                  <Icon aria-hidden="true" className="row-span-2 mt-0.5 size-4 text-primary" />
                  <dt className="text-xs text-muted-foreground">{title}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <a href="#apply" className={`${hiringButton} mt-6 w-full sm:w-auto`}>Apply for this role<ArrowRight aria-hidden="true" className="size-4" /></a>
          </div>
        </header>

        <div className="mx-auto grid max-w-6xl items-start gap-6 px-4 py-7 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-8">
          <article aria-label="Job description" className="min-w-0 divide-y divide-border rounded-2xl border border-border bg-card [overflow-wrap:anywhere]">
            <section aria-labelledby="role-description" className="p-5 sm:p-7">
              <h2 id="role-description" className="text-xl font-semibold tracking-tight">About the role</h2>
              <p className="mt-3 whitespace-pre-wrap text-base leading-7 text-muted-foreground">{job.description}</p>
            </section>
            <section aria-labelledby="role-requirements" className="p-5 sm:p-7">
              <h2 id="role-requirements" className="text-xl font-semibold tracking-tight">Requirements</h2>
              <p className="mt-3 whitespace-pre-wrap text-base leading-7 text-muted-foreground">{job.requirements}</p>
            </section>
          </article>

          <aside aria-labelledby="employer-details" className="min-w-0 rounded-2xl border border-border bg-card p-5 [overflow-wrap:anywhere] lg:sticky lg:top-24 lg:row-span-2">
            <h2 id="employer-details" className="text-lg font-semibold">About this posting</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">Posted by {job.postedByName} for {employer}</p>
            {(job.department || salary) && (
              <dl className="mt-4 space-y-3 text-sm">
                {job.department && <div><dt className="text-muted-foreground">Department</dt><dd className="font-medium">{job.department}</dd></div>}
                {salary && <div><dt className="text-muted-foreground">Salary range</dt><dd className="font-medium">{salary}</dd></div>}
              </dl>
            )}
            <Link href={`/careers?${new URLSearchParams({ employer: job.org?.slug ?? "platform" })}#open-roles`} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">
              More roles from this employer<ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
          </aside>

          <section id="apply" aria-label="Submit your application" tabIndex={-1} className="min-w-0 scroll-mt-24 lg:col-start-1">
            <PublicApplicationForm slug={job.slug} employer={employer} />
          </section>
        </div>
      </main>
      <PublicAccessFooter />
    </div>
  );
}
