import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Activity } from "@/components/shared/colored-icons";
import { LiveSystemStatus } from "@/components/marketing/live-system-status";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";
import { publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: "System Status",
  description:
    "EstateDesk system status and production health check information for public pages, dashboards, API health, and operational monitoring.",
  path: "/status",
});

export default function StatusPage() {
  const externalStatusUrl = process.env.NEXT_PUBLIC_STATUS_PAGE_URL;

  return (
    <main className="ed-theme-page ed-mobile-surface min-h-dvh w-full min-w-0 overflow-x-hidden bg-background text-foreground">
      <PublicAccessHeader />
      <section className="border-b border-slate-200 bg-slate-50 py-12 dark:border-white/10 dark:bg-slate-950">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-100">
            <Activity className="h-3.5 w-3.5" />
            Status
          </div>
          <h1 className="mt-5 max-w-3xl text-3xl font-semibold tracking-[-0.03em] sm:text-5xl">
            EstateDesk system status
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-8 text-slate-600 dark:text-slate-300">
            Check whether the public application is responding and find help with an interruption.
          </p>
        </div>
      </section>

      <section className="py-10">
        <div className="mx-auto grid max-w-5xl gap-4 px-4 sm:px-6 lg:px-8">
          <LiveSystemStatus />
          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="text-lg font-semibold">Incident history</h2>
            {externalStatusUrl ? (
              <Link href={externalStatusUrl} className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
                View incidents and uptime history<ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Public incident history is currently unavailable.</p>
            )}
            <Link href="/contact" className="mt-2 flex min-h-11 w-fit items-center gap-2 font-semibold underline underline-offset-4">
              Contact support<ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </section>
        </div>
      </section>

      <PublicAccessFooter />
    </main>
  );
}
