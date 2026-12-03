import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserSession } from "@/lib/auth/session";
import { DesktopAuthPage } from "../_components/desktop-auth-page";
import { ArrowRight, FileText, LockKeyhole, MessageSquare } from "lucide-react";
import { BellRing as Bell, Building2, CircleCheck as CheckCircle2, ClipboardCheck, Droplets, House as Home, KeyRound, Landmark, ShieldCheck, Wrench } from "@/components/shared/colored-icons";
import { RegisterRequestForm } from "./register-request-form";
import { RegisterStatusToast } from "./register-status-toast";
import { publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: "Start a workspace - EstateDesk",
  description:
    "Start a Free EstateDesk workspace, or request a reviewed Pro, Plus, or Custom rollout for property management, billing, and team onboarding.",
  path: "/register",
});

const features = [
  {
    title: "Property and unit control",
    description:
      "Keep properties, buildings, units, occupancy, deposits, vacancy status, and unit details in one structured workspace.",
    icon: Building2,
  },
  {
    title: "Tenant and lease records",
    description:
      "Maintain tenant profiles, lease terms, due dates, documents, and move-in or move-out activity without fragmented files.",
    icon: KeyRound,
  },
  {
    title: "Rent, water, and tax billing",
    description:
      "Generate charges, capture meter readings, track balances, and keep billing status visible to the right team members.",
    icon: Droplets,
  },
  {
    title: "Payments and receipts",
    description:
      "Record payments, verify transactions, preserve references, and support receipt workflows across rent and service charges.",
    icon: FileText,
  },
  {
    title: "Maintenance coordination",
    description:
      "Log issues, assign caretakers, attach supporting details, prioritize urgent work, and monitor resolution progress.",
    icon: Wrench,
  },
  {
    title: "Inspections and move-outs",
    description:
      "Coordinate notices, inspections, checklists, approvals, and closure steps with a clear operational trail.",
    icon: ClipboardCheck,
  },
  {
    title: "Role-based access",
    description:
      "Give managers, accountants, office teams, caretakers, tenants, landlords, and platform admins the right permissions.",
    icon: ShieldCheck,
  },
  {
    title: "Notifications and audit trails",
    description:
      "Keep people informed through in-app, SMS, WhatsApp, or email updates while recording key platform actions.",
    icon: Bell,
  },
];

const operatingHighlights = [
  "Built for property managers, landlords, and operations teams",
  "Supports multi-role teams with controlled access",
  "Designed for daily billing, maintenance, and tenant workflows",
];

const workflow = [
  {
    title: "Start free",
    description: "Create a Free workspace and sign in during the same visit.",
  },
  {
    title: "Or request a reviewed plan",
    description: "Pro, Plus, and Custom stay with the team so billing and rollout are agreed first.",
  },
  {
    title: "Set up the first unit",
    description: "Add a property, a tenant, and a lease. Import a spreadsheet when the portfolio is already listed.",
  },
  {
    title: "Work from the month",
    description: "Issue the bill, then clear proofs, readings, arrears, issues, and move-outs from one queue.",
  },
];

type SearchParams = Promise<{
  source?: string;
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
  if (params.source === "desktop") {
    if (await getUserSession()) redirect("/dashboard");
    return (
      <DesktopAuthPage title="Create a free workspace">
        <div className="space-y-4 p-5 sm:p-6">
          <RegisterRequestForm referralCode={(params.ref ?? params.referral ?? "").trim()} desktop />
          <p className="text-sm text-muted-foreground">
            Already have an account? <Link href="/login?source=desktop" className="font-semibold text-primary underline underline-offset-4">Sign in</Link>
          </p>
        </div>
      </DesktopAuthPage>
    );
  }

  const demo = params.intent === "demo";
  const message = requestMessage(params.request);
  const referralCode = (params.ref ?? params.referral ?? "").trim();
  const initialPlan = (params.plan ?? (demo ? "PRO" : "free")).toUpperCase() === "CUSTOM" ? "ENTERPRISE" : (params.plan ?? (demo ? "PRO" : "FREE")).toUpperCase();

  return (
    <main className="ed-theme-page ed-mobile-surface min-h-dvh w-full min-w-0 overflow-x-hidden bg-background text-foreground">
      <RegisterStatusToast message={message} />
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-950 text-white">
              <Home className="h-4 w-4" />
            </span>
            <span className="text-base font-semibold tracking-tight">
              EstateDesk
            </span>
          </Link>

          <nav aria-label="Workspace registration" className="flex items-center justify-end gap-1 sm:gap-2">
            <Link
              href="/vacancies"
              className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-1.5 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2 sm:px-3 sm:text-sm"
            >
              <Home aria-hidden="true" className="h-4 w-4" />
              Vacancies
            </Link>
            <Link
              href="/login"
              className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2 sm:px-3 sm:text-sm"
            >
              Sign in
            </Link>
            <a
              href="#request-access"
              className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-neutral-950 px-1.5 text-xs font-semibold text-white transition hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 focus-visible:ring-offset-2 sm:gap-2 sm:px-3 sm:text-sm"
            >
              {demo ? "Book a demo" : "Start free"}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </a>
          </nav>
        </div>
      </header>

      <section className="border-b border-neutral-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_440px] lg:px-8 lg:py-16 xl:grid-cols-[minmax(0,1fr)_480px]">
          <div className="order-2 min-w-0 lg:order-1">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-700">
              <Landmark className="h-3.5 w-3.5" />
              Professional property management platform
            </div>

            <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.04] tracking-tight text-neutral-950 sm:text-5xl lg:text-6xl">
              {demo ? "See your next working day in EstateDesk." : "A controlled operating system for serious property teams."}
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-7 text-neutral-600 sm:text-lg">
              EstateDesk helps property managers and landlords bring tenant
              records, leases, billing, payments, maintenance, inspections, and
              staff accountability into one reliable workspace.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <a
                href="#request-access"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-neutral-950 px-5 text-sm font-semibold text-white transition hover:bg-neutral-800"
              >
                {demo ? "Request my free demo" : "Request onboarding"}
                <ArrowRight className="h-4 w-4" />
              </a>

              <a
                href="#features"
                className="inline-flex h-12 items-center justify-center rounded-lg border border-neutral-200 bg-white px-5 text-sm font-semibold text-neutral-800 transition hover:bg-neutral-50"
              >
                Review capabilities
              </a>
            </div>

            <div className="mt-8 grid gap-3">
              {operatingHighlights.map((item) => (
                <div key={item} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <p className="text-sm leading-6 text-neutral-700">{item}</p>
                </div>
              ))}
            </div>

            <div className="mt-10 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50">
              <div className="grid gap-px bg-neutral-200 sm:grid-cols-3">
                {[
                  ["Portfolio visibility", "Properties, units, tenants, leases"],
                  ["Financial control", "Rent, water, receipts, balances"],
                  ["Operational accountability", "Tasks, inspections, audit trails"],
                ].map(([title, description]) => (
                  <div key={title} className="bg-white p-4">
                    <p className="text-sm font-semibold text-neutral-950">
                      {title}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-neutral-500">
                      {description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div
            id="request-access"
            className="order-1 min-w-0 scroll-mt-40 rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm sm:p-5 lg:order-2"
          >
            <div className="mb-5 flex items-start gap-3 border-b border-neutral-200 pb-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-neutral-950 text-white">
                <MessageSquare className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-neutral-950">
                  {demo ? "Book your free demo" : "Start your workspace"}
                </h2>
                <p className="mt-1 text-sm leading-6 text-neutral-500">
                  {demo ? "30–45 minutes. Sample data. A walkthrough shaped around your portfolio." : "Free signs you in today. Pro and Plus offer a guided 14-day trial; Custom rollout is agreed with the team."}
                </p>
              </div>
            </div>

            <RegisterRequestForm referralCode={referralCode} initialPlan={initialPlan} demo={demo} />

            <p className="mt-4 text-center text-sm text-neutral-500">
              Already have an account?{" "}
              <Link href="/login" className="inline-flex min-h-11 items-center font-semibold text-neutral-950">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </section>

      <section id="features" className="border-b border-neutral-200 bg-[#f6f7f9]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-sm font-semibold text-neutral-600">
                Platform capabilities
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl">
                Built around the work your team repeats every day.
              </h2>
              <p className="mt-4 text-base leading-7 text-neutral-600">
                EstateDesk is designed to reduce operational delay, clarify
                accountability, and keep core property data reliable as your
                portfolio grows.
              </p>
              <div className="mt-5 rounded-lg border border-neutral-200 bg-white p-4 text-sm leading-6 text-neutral-600">
                <LockKeyhole className="mb-3 h-5 w-5 text-neutral-950" />
                Role-aware access keeps sensitive operational, tenant, and
                financial information available only to the right people.
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-100 text-neutral-800">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-neutral-950">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-neutral-600">
                      {feature.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div>
              <p className="text-sm font-semibold text-neutral-600">
                From request to rollout
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl">
                A clear path from request to workspace.
              </h2>
              <p className="mt-4 text-base leading-7 text-neutral-600">
                The request process helps us understand your portfolio,
                operational structure, and priorities before your workspace is
                prepared.
              </p>
            </div>

            <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
              {workflow.map((item, index) => (
                <div key={item.title} className="flex gap-4 p-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-950 text-sm font-semibold text-white">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-950">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-neutral-600">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-neutral-200 bg-neutral-950">
        <div className="mx-auto max-w-7xl px-4 py-14 text-center sm:px-6 lg:px-8 lg:py-16">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-white text-neutral-950">
            <Landmark className="h-6 w-6" />
          </div>
          <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Ready to bring structure to your property operations?
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-neutral-300 sm:text-base">
            Start on Free today, or send a Pro, Plus, or Custom request for a
            reviewed rollout.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href="#request-access"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-neutral-950 transition hover:bg-neutral-100"
            >
              Start free
              <ArrowRight className="h-4 w-4" />
            </a>

            <Link
              href="/login"
              className="inline-flex h-12 items-center justify-center rounded-lg border border-white/15 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
