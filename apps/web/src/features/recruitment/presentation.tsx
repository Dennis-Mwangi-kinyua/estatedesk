import type { ReactNode } from "react";
import Link from "@/components/navigation/workspace-link";
import { ArrowRight, BriefcaseBusiness, CalendarDays, MapPin } from "lucide-react";
import { label } from "./policy";

export const hiringInput = "min-h-11 min-w-0 w-full rounded-xl border border-border bg-background px-3 py-2 text-base";
export const hiringButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-[var(--ed-brandHover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
export const hiringSecondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring";
export const hiringDate = (value: Date) => new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeZone: "Africa/Nairobi" }).format(value);

export function HiringHero({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: ReactNode }) {
  return <header className="relative isolate overflow-hidden rounded-3xl border border-indigo-200 bg-indigo-950 p-5 text-white dark:border-indigo-800 sm:p-8">
    <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 -z-10 h-64 w-64 rounded-full border-[40px] border-indigo-400/10" />
    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-indigo-200"><BriefcaseBusiness aria-hidden="true" className="size-4" />{eyebrow}</p>
    <h1 data-heading-icon="custom" className="mt-4 max-w-3xl break-words text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{title}</h1>
    <p className="mt-3 max-w-2xl text-sm leading-7 text-indigo-100 sm:text-base">{description}</p>
    {children && <div className="mt-6 flex flex-wrap gap-3">{children}</div>}
  </header>;
}

export function HiringPanel({ title, description, children, id }: { title: string; description?: string; children: ReactNode; id?: string }) {
  return <section id={id} className="min-w-0 scroll-mt-6 rounded-2xl border border-border bg-card p-4 sm:p-6">
    <div className="mb-5 border-b border-border pb-4"><h2 className="text-lg font-semibold">{title}</h2>{description && <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>}</div>{children}
  </section>;
}

export function HiringStatus({ status }: { status: string }) {
  const tone = status === "OPEN" || status === "HIRED" ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : status === "DRAFT" ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" : "bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200";
  return <span className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-semibold ${tone}`}>{status === "OPEN" ? "Accepting applications" : label(status)}</span>;
}

export function HiringSteps() {
  return <ol aria-label="Hiring process" className="grid gap-3 sm:grid-cols-3">{[
    ["01", "Advertise a role", "Prepare the responsibilities, requirements and deadline."],
    ["02", "Review candidates", "Read applications and CVs in a private applicant workspace."],
    ["03", "Make your next hire", "Track shortlisting, interviews and offer decisions."],
  ].map(([number, title, body]) => <li key={number} className="flex gap-3 rounded-2xl border border-border bg-card p-4"><span className="text-sm font-bold tabular-nums text-indigo-600 dark:text-indigo-300">{number}</span><div className="min-w-0"><p className="text-sm font-semibold">{title}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{body}</p></div></li>)}</ol>;
}

type PublicJobCardData = {
  slug: string;
  title: string;
  location: string;
  employmentType: string;
  workplace: string;
  description: string;
  closesAt: Date;
  org: { name: string } | null;
};

export function CareerJobCard({ job }: { job: PublicJobCardData }) {
  const employer = job.org?.name ?? "EstateDesk";
  return (
    <article className="grid min-w-0 gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/50 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-start sm:p-5">
      <span aria-hidden="true" className="hidden size-11 shrink-0 place-items-center rounded-xl bg-accent font-semibold text-accent-foreground sm:grid">{employer.slice(0, 1).toUpperCase()}</span>
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <p className="text-sm font-medium text-muted-foreground">{employer}</p>
        <h3 className="mt-1 text-lg font-semibold leading-tight sm:text-xl">
          <Link href={`/careers/${job.slug}`} className="rounded-sm hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">{job.title}</Link>
        </h3>
        <ul aria-label="Role details" className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
          <li className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" className="size-4 shrink-0" />{job.location}</li>
          {[label(job.employmentType), label(job.workplace)].map(detail => <li key={detail} className="rounded-md bg-muted px-2 py-1">{detail}</li>)}
        </ul>
        <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted-foreground">{job.description}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
        <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"><CalendarDays aria-hidden="true" className="size-4 shrink-0" />Closes <time dateTime={job.closesAt.toISOString()}>{hiringDate(job.closesAt)}</time></p>
        <Link href={`/careers/${job.slug}`} aria-label={`View role: ${job.title}`} className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          View role <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </article>
  );
}
