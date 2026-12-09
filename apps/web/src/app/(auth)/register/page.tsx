import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Building2 } from "lucide-react";
import { HeaderThemeToggle } from "@/components/theme/theme-toggle";
import { VisualSticker } from "@/components/shared/visual-sticker";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { PublicContainer } from "@/components/marketing/public-container";
import { getUserSession } from "@/lib/auth/session";
import { DEMO_DURATION } from "@/lib/sales/demo-policy";
import { RegisterRequestForm } from "./register-request-form";
import { RegisterStatusToast } from "./register-status-toast";
import { publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: "Start a workspace - EstateDesk",
  description:
    "Start a Free EstateDesk workspace, or request a reviewed Pro, Plus, or Custom rollout for property management, billing, and team onboarding.",
  path: "/register",
});

const capabilities = [
  { label: "Property portfolio", title: "Properties and leases", description: "Track units, occupancy, tenant records, and lease dates." },
  { label: "Rent payments", title: "Billing and collections", description: "Manage rent, water charges, receipts, and outstanding balances." },
  { label: "Maintenance", title: "Maintenance and inspections", description: "Assign repairs, document inspections, and follow up on work." },
  { label: "Team access", title: "Access for each role", description: "Set permissions for managers, accountants, caretakers, and tenants." },
];

type SearchParams = Promise<{
  intent?: string;
  request?: string;
  ref?: string;
  referral?: string;
  plan?: string;
}>;

type RequestMessage = {
  tone: "success" | "warning";
  title: string;
  text: string;
};

function requestMessage(status?: string): RequestMessage | null {
  if (status === "demo-sent") return { tone: "success", title: "Demo request received", text: "We will contact you to agree a time for your free 30–45 minute walkthrough. No trial has started." };
  if (status === "sent") {
    return {
      tone: "success",
      title: "Onboarding request received",
      text: "Thank you. The EstateDesk team has received your request and will follow up with the right onboarding path.",
    };
  }

  if (status === "limited") {
    return {
      tone: "warning",
      title: "Request limit reached",
      text: "We received several requests from this contact recently. Please wait a little before submitting again.",
    };
  }

  if (status === "invalid") {
    return {
      tone: "warning",
      title: "Some details need attention",
      text: "Please confirm your name, company, work email, and property type before submitting again.",
    };
  }

  if (status === "needs-access") {
    return {
      tone: "warning",
      title: "Access required",
      text: "This account isn't linked to an organization yet. Please request access so we can connect your workspace.",
    };
  }

  if (status === "disabled") {
    return {
      tone: "warning",
      title: "New access requests paused",
      text: "Public onboarding is temporarily disabled by platform control. Please try again later or contact EstateDesk support.",
    };
  }

  return null;
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const demo = params.intent === "demo";
  const session = demo ? await getUserSession() : null;
  const isPlatformAdmin = session?.platformRole === "PLATFORM_ADMIN" || session?.platformRole === "SUPER_ADMIN";
  const returnHref = isPlatformAdmin ? "/platform/demos" : "/dashboard";
  const message = requestMessage(params.request);
  const referralCode = (params.ref ?? params.referral ?? "").trim();
  const plan = (params.plan ?? (demo ? "PRO" : "FREE")).toUpperCase();
  const initialPlan = plan === "CUSTOM" ? "ENTERPRISE" : plan;

  return (
    <div className="flex min-h-dvh min-w-0 flex-col bg-background text-foreground">
      <RegisterStatusToast message={message} />
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-xl">
        <PublicContainer width="wide" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5 lg:px-6">
          <Link href="/" className="inline-flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg font-semibold tracking-tight">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
              <Building2 aria-hidden="true" className="size-5" />
            </span>
            EstateDesk
          </Link>
          <nav aria-label="Workspace registration" className="flex flex-wrap items-center gap-2">
            <HeaderThemeToggle />
            {session ? (
              <Link href={returnHref} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold hover:bg-muted">
                <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
                {isPlatformAdmin ? "Back to demo requests" : "Back to workspace"}
              </Link>
            ) : (
              <Link href="/login" className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-3 text-sm font-semibold hover:bg-muted">Sign in</Link>
            )}
          </nav>
        </PublicContainer>
      </header>

      <main className="flex-1">
        <section className="border-b border-border bg-gradient-to-b from-accent/60 to-background">
          <PublicContainer width="wide" className="grid items-start gap-7 py-7 sm:py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12 lg:px-6 lg:py-14">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-primary">{demo ? "Guided EstateDesk demo" : "EstateDesk workspace"}</p>
              <h1 data-heading-icon="custom" className="mt-2 max-w-xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
                {demo ? "See how EstateDesk fits your portfolio." : "Set up your property workspace."}
              </h1>
              <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
                {demo
                  ? "Walk through the tasks your team handles every day, from collecting rent to assigning repairs."
                  : "Bring your properties, tenants, billing, and maintenance together in one workspace."}
              </p>
              <a href="#request-access" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-[var(--ed-brandHover)] lg:hidden">
                {demo ? "Go to demo form" : "Go to registration form"} <ArrowRight aria-hidden="true" className="size-4" />
              </a>

              {demo ? (
                <ul className="mt-6 grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-1">
                  {[
                    { icon: "Calendar", title: DEMO_DURATION, description: "We’ll contact you to agree on a time." },
                    { icon: "Property portfolio", title: "Sample portfolio", description: "See a walkthrough without sharing tenant records." },
                    { icon: "Team access", title: "Bring your team", description: "Ask about workflows, roles, and rollout." },
                  ].map(({ icon, title, description }) => (
                    <li key={title} className="flex min-w-0 items-start gap-3 rounded-xl border border-border bg-card p-3">
                      <VisualSticker label={icon} size="xs" />
                      <div><p className="font-semibold">{title}</p><p className="mt-0.5 leading-5 text-muted-foreground">{description}</p></div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-5 max-w-xl rounded-xl border border-border bg-card p-4 text-sm leading-6 text-muted-foreground">Start on Free and sign in during this visit. For Pro, Plus, or Custom, send a request and we’ll help plan your rollout.</p>
              )}
            </div>

            <section id="request-access" aria-labelledby="request-title" tabIndex={-1} className="min-w-0 scroll-mt-32 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
              <header className="mb-5 flex items-start gap-3 border-b border-border pb-4">
                <VisualSticker label={demo ? "Schedule a demo" : "Workspace settings"} />
                <div>
                  <h2 id="request-title" className="text-xl font-semibold tracking-tight sm:text-2xl">{demo ? "Book your free demo" : "Start your workspace"}</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{demo ? "Tell us what you manage and what you’d like to see." : "Choose a plan and tell us about your portfolio."}</p>
                </div>
              </header>
              <RegisterRequestForm referralCode={referralCode} initialPlan={initialPlan} demo={demo} />
            </section>
          </PublicContainer>
        </section>

        <section aria-labelledby="registration-capabilities">
          <PublicContainer width="wide" className="py-8 sm:py-12 lg:px-6">
            <h2 id="registration-capabilities" className="text-2xl font-semibold tracking-tight">{demo ? "What we can cover" : "What you can manage"}</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {capabilities.map(({ label, title, description }) => (
                <li key={title} className="rounded-xl border border-border bg-card p-4">
                  <VisualSticker label={label} size="xs" />
                  <h3 className="mt-3 font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
                </li>
              ))}
            </ul>
            <Link href="/services" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-primary hover:underline">
              Explore the platform <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </PublicContainer>
        </section>
      </main>
      <PublicAccessFooter compact />
    </div>
  );
}
