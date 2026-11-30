import { publicPrimaryAction } from "@/components/marketing/public-action";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, MessageSquare } from "lucide-react";
import { Building2, CircleCheck as CheckCircle2, ClipboardList, Landmark, Mail, ShieldCheck, UsersRound } from "@/components/shared/colored-icons";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";
import { ReferralCodeField } from "@/components/marketing/referral-code-field";
import { publicPageMetadata } from "@/lib/seo";
import { marketplaceContactTopic } from "./topics";
import { contactSalesAction } from "./actions";

export const metadata: Metadata = publicPageMetadata({
  title: "Contact & Support",
  description:
    "Get EstateDesk help for onboarding, property management workflows, tenant records, billing, caretaker operations, reports, and rollout support.",
  path: "/contact",
});

type SearchParams = Promise<{
  request?: string;
  topic?: string;
  ref?: string;
  referral?: string;
}>;

type RequestMessage = {
  tone: "success" | "warning";
  title: string;
  text: string;
};

const fitPoints = [
  "Large portfolios that need guided rollout",
  "Teams moving billing, issues, and inspections into one workspace",
  "Organizations that need custom onboarding and governance support",
];

const responseSteps = [
  {
    title: "Share your rollout goals",
    description:
      "Tell us about your portfolio, team structure, and operational priorities.",
    icon: MessageSquare,
  },
  {
    title: "Sales review",
    description:
      "The EstateDesk team reviews the request and confirms the best setup path.",
    icon: ClipboardList,
  },
  {
    title: "Enterprise onboarding",
    description:
      "We align configuration, access, and support around your organization.",
    icon: ShieldCheck,
  },
];

function requestMessage(status: string | undefined, marketplace: boolean): RequestMessage | null {
  if (status === "sent") {
    return {
      tone: "success",
      title: marketplace ? "Enquiry received" : "Sales request received",
      text: "Thank you. The EstateDesk team has received your request and will follow up with the right next step.",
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
      text: marketplace
        ? "Check your name, email address and message before submitting again."
        : "Please confirm your name, company, work email, and property type before submitting again.",
    };
  }

  return null;
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-[#f8fafc]">
        {label}
      </span>
      {children}
    </label>
  );
}

function StatusMessage({ message }: { message: RequestMessage | null }) {
  if (!message) return null;

  const classes =
    message.tone === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-400/12 dark:text-emerald-100"
      : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-300/30 dark:bg-amber-300/12 dark:text-amber-100";

  return (
    <div role={message.tone === "success" ? "status" : "alert"} className={`mb-4 rounded-2xl border px-4 py-3 ${classes}`}>
      <p className="text-sm font-semibold">{message.title}</p>
      <p className="mt-1 text-sm leading-6">{message.text}</p>
    </div>
  );
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const topic = marketplaceContactTopic(params.topic);
  const message = requestMessage(params.request, Boolean(topic));
  const referralCode = (params.ref ?? params.referral ?? "").trim();
  const inputClassName =
    "h-12 w-full rounded-2xl border border-slate-200/85 bg-white/90 px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-4 focus:ring-slate-200/70 dark:border-white/[0.16] dark:bg-[#171b22] dark:text-[#f8fafc] dark:placeholder:text-[#9ca3af] dark:focus:border-white/40 dark:focus:ring-white/10";

  return (
    <main className="ed-theme-page ed-mobile-surface min-h-dvh w-full min-w-0 overflow-x-hidden bg-background text-foreground">
      <PublicAccessHeader active="contact" />

      <section className="relative border-b border-slate-200/80 dark:border-white/10">
        <div className="relative mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-10 lg:px-8 lg:py-14 xl:grid-cols-[minmax(0,1fr)_480px]">
          <div className="min-w-0">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-slate-200/80 bg-white/82 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur-2xl dark:border-white/14 dark:bg-white/[0.10] dark:text-[#f3f4f6]">
              <Landmark className="h-3.5 w-3.5" />
              Contact & support
            </div>

            <h1 className="mt-5 max-w-3xl text-[clamp(2.15rem,10vw,4.75rem)] font-semibold leading-[0.98] tracking-tight text-slate-950 dark:text-white">
              Let’s find the right next step.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600 dark:text-[#d1d5db] sm:text-lg">
              Planning a rollout? Use the sales form below. If you already use EstateDesk or have a listing enquiry, choose the relevant route here.
            </p>

            <nav aria-label="Choose a contact route" className="mt-6 grid gap-3">
              {[
                { title: "Existing customer", text: "Sign in to use the help and support available in your workspace.", href: "/login" },
                { title: "Cannot sign in?", text: "Reset your password to recover access to your account.", href: "/forgot-password" },
                { title: "Rental or short-stay enquiry", text: "Open the listing and use its enquiry form or host contact details.", href: "/vacancies" },
                { title: "General product questions", text: "Read answers about plans, features and onboarding.", href: "/faq" },
              ].map((route) => <Link key={route.href} href={route.href} className="rounded-xl border border-border bg-card p-4 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="font-semibold">{route.title}</span><span className="mt-1 block text-sm leading-6 text-muted-foreground">{route.text}</span></Link>)}
              <Link href="/stays" className="inline-flex min-h-11 items-center text-sm font-semibold underline">Browse short-stay listings</Link>
            </nav>
            <div className="mt-6 grid gap-2.5 rounded-[1.5rem] border border-slate-200/80 bg-white/78 p-3 shadow-[0_18px_50px_rgba(15,23,42,0.07)] backdrop-blur-2xl dark:border-white/10 dark:bg-white/[0.08] dark:shadow-none sm:p-4">
              {fitPoints.map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-3 rounded-2xl border border-slate-200/75 bg-white/86 p-3 dark:border-white/10 dark:bg-white/[0.07]"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-300" />
                  <p className="text-sm leading-6 text-slate-700 dark:text-[#e5e7eb]">{item}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-3">
              {responseSteps.map((step) => {
                const Icon = step.icon;

                return (
                  <article
                    key={step.title}
                    className="rounded-[1.35rem] border border-slate-200/80 bg-white/78 p-4 shadow-[0_14px_36px_rgba(15,23,42,0.06)] backdrop-blur-2xl dark:border-white/10 dark:bg-white/[0.08] dark:shadow-none"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-900 dark:border-white/14 dark:bg-white/[0.10] dark:text-[#f8fafc]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h2 className="mt-4 text-sm font-semibold text-slate-950 dark:text-[#f8fafc]">
                      {step.title}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-[#d1d5db]">
                      {step.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>

          <div
            id="contact-sales"
            className="rounded-[1.75rem] border border-slate-200/85 bg-white/84 p-4 shadow-[0_28px_80px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl dark:border-white/[0.16] dark:bg-[#0b0f16]/95 dark:shadow-[0_28px_80px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] sm:p-5"
          >
            <StatusMessage message={message} />

            <div className="mb-5 flex items-start gap-3 border-b border-slate-200/80 pb-5 dark:border-white/10">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-sm dark:bg-white dark:text-[#0b0f16]">
                <Mail className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-[#f8fafc]">
                  {topic?.title ?? "Contact sales"}
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-[#d1d5db]">
                  {topic?.prompt ?? "Send your details and the EstateDesk team will follow up using the contact information you provide."}
                </p>
              </div>
            </div>

            <form
              action={contactSalesAction}
              className="space-y-3"
              data-conversion-event={topic ? undefined : "contact_sales_submit"}
            >
              {topic && <input type="hidden" name="topic" value={topic.key} />}
              <div className="hidden" aria-hidden="true">
                <label>
                  Website
                  <input
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </label>
              </div>

              <div className={topic ? "grid gap-3" : "grid gap-3 sm:grid-cols-2"}>
                <Field label="Full name">
                  <input
                    name="fullName"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    autoComplete="name"
                    className={inputClassName}
                    placeholder="Jane Wanjiku"
                  />
                </Field>

                {!topic && (
                  <Field label="Company">
                    <input
                      name="companyName"
                      type="text"
                      required
                      minLength={2}
                      maxLength={160}
                      autoComplete="organization"
                      className={inputClassName}
                      placeholder="Acme Properties"
                    />
                  </Field>
                )}
              </div>

              <Field label={topic ? "Email" : "Work email"}>
                <input
                  name="workEmail"
                  type="email"
                  required
                  maxLength={160}
                  autoComplete="email"
                  className={inputClassName}
                  placeholder="name@company.com"
                />
              </Field>

              <Field label="Phone number">
                <input
                  name="phone"
                  type="tel"
                  maxLength={40}
                  autoComplete="tel"
                  className={inputClassName}
                  placeholder="+254 700 000 000"
                />
              </Field>

              {!topic && <ReferralCodeField defaultCode={referralCode} />}

              {!topic && (
                <Field label="What do you manage?">
                  <select
                    name="managedPropertyType"
                    required
                    className={inputClassName}
                  >
                    <option value="Residential properties">
                      Residential properties
                    </option>
                    <option value="Commercial properties">
                      Commercial properties
                    </option>
                    <option value="Mixed-use properties">
                      Mixed-use properties
                    </option>
                    <option value="Warehouses / godowns">
                      Warehouses / godowns
                    </option>
                    <option value="Multiple property types">
                      Multiple property types
                    </option>
                  </select>
                </Field>
              )}

              <Field label="Message">
                <textarea
                  name="message"
                  required={Boolean(topic)}
                  rows={4}
                  maxLength={1200}
                  className="w-full resize-none rounded-2xl border border-slate-200/85 bg-white/90 px-3 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-4 focus:ring-slate-200/70 dark:border-white/[0.16] dark:bg-[#171b22] dark:text-[#f8fafc] dark:placeholder:text-[#9ca3af] dark:focus:border-white/40 dark:focus:ring-white/10"
                  placeholder={topic ? undefined : "Number of units, team size, billing pain points, or rollout timeline"}
                />
              </Field>

              <button
                type="submit"
                className={`${publicPrimaryAction} w-full`}
              >
                {topic ? "Send enquiry" : "Send sales request"}
                <ArrowRight className="h-4 w-4" />
              </button>
              <p className="text-xs leading-6 text-muted-foreground">We use these details to respond to your request. Read our <Link href="/privacy" className="font-semibold underline">privacy policy</Link>.</p>
            </form>

            <div className="mt-4 grid gap-2 rounded-2xl border border-slate-200/80 bg-white/78 p-3 text-sm text-slate-600 dark:border-white/14 dark:bg-white/[0.08] dark:text-[#e5e7eb]">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-slate-950 dark:text-[#f8fafc]" />
                <span>Best for enterprise or guided setup conversations.</span>
              </div>
              <div className="flex items-center gap-2">
                <UsersRound className="h-4 w-4 text-slate-950 dark:text-[#f8fafc]" />
                <span>For standard workspace onboarding, submit an access request.</span>
              </div>
            </div>

            <p className="mt-4 text-center text-sm text-slate-500 dark:text-[#d1d5db]">
              Ready to request workspace access?{" "}
              <Link href="/register" className="inline-flex min-h-11 items-center font-semibold text-slate-950 dark:text-[#f8fafc]">
                Request access
              </Link>
            </p>
          </div>
        </div>
      </section>
      <PublicAccessFooter />
    </main>
  );
}
