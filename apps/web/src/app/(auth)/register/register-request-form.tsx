"use client";

import { useActionState, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ReferralCodeField } from "@/components/marketing/referral-code-field";
import { PasswordField } from "@/components/auth/password-field";
import { registerAction, type OnboardingRequestState } from "./actions";

import { DEMO_DURATION } from "@/lib/sales/demo-policy";

const initialState: OnboardingRequestState = {};
const plans = [
  { value: "FREE", label: "Free", detail: "Start now. One property, five units, two users." },
  { value: "PRO", label: "Pro", detail: "14-day trial with guided setup." },
  { value: "PLUS", label: "Plus", detail: "14-day trial for a growing portfolio." },
  { value: "ENTERPRISE", label: "Custom", detail: "Talk with the team about a guided rollout." },
] as const;

export function RegisterRequestForm({ referralCode, initialPlan = "FREE", demo = false, desktop = false }: { referralCode: string; initialPlan?: string; demo?: boolean; desktop?: boolean }) {
  const [state, formAction, pending] = useActionState(registerAction, initialState);
  const [accountType, setAccountType] = useState("PROPERTY_MANAGER");
  const [plan, setPlan] = useState(plans.some((item) => item.value === initialPlan && (!demo || item.value !== "FREE")) ? initialPlan : demo ? "PRO" : "FREE");
  const free = desktop || (!demo && plan === "FREE");
  const inputClass = desktop
    ? "h-11 w-full rounded-lg border border-border bg-background px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-primary"
    : "h-12 w-full rounded-lg border border-neutral-200 bg-white px-3 text-base outline-none transition focus:border-neutral-400 focus:ring-4 focus:ring-neutral-100";
  const passwordClass = desktop
    ? "flex h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 text-foreground"
    : "flex h-11 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3";
  return <div>
    {!desktop && <p className="mb-4 text-sm text-muted-foreground">{demo ? `Book a free ${DEMO_DURATION} walkthrough using sample data. We will contact you to agree a time. Your trial starts only when your workspace is opened with you.` : free ? "Free creates your workspace and signs you in on this visit. Pro, Plus, and Custom stay with the EstateDesk team." : "This is an access request. Our team will review it and contact you to arrange your workspace and sign-in details."}</p>}
    <form action={formAction} onReset={(event) => event.preventDefault()} onSubmit={(event) => { if (pending) event.preventDefault(); }} className="space-y-3">
      <input type="hidden" name="intent" value={!desktop && demo ? "demo" : "access"} />
      <div className="hidden" aria-hidden="true"><label>Website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label></div>
      {desktop ? <input type="hidden" name="plan" value="FREE" /> : <fieldset className="space-y-2"><legend className="text-sm font-semibold">{demo ? "Which plan interests you?" : "Choose a plan"}</legend>
        <div className="grid gap-3 sm:grid-cols-2">{plans.filter((option) => !demo || option.value !== "FREE").map((option) => <label key={option.value} className={`cursor-pointer rounded-xl border p-3 ${plan === option.value ? "border-primary bg-primary/5" : "border-border"}`}><input type="radio" name="plan" value={option.value} checked={plan === option.value} onChange={() => setPlan(option.value)} className="mr-2" /><span className="text-sm font-semibold">{option.label}</span><span className="mt-1 block text-xs text-muted-foreground">{option.detail}</span></label>)}</div>
      </fieldset>}
      {desktop ? <Field label="Account type">
        <select name="accountType" className={inputClass} value={accountType} onChange={event => setAccountType(event.target.value)}>
          <option value="PROPERTY_MANAGER">Agency</option>
          <option value="LANDLORD">Landlord</option>
        </select>
      </Field> : <fieldset className="space-y-2"><legend className="text-sm font-semibold">Choose your account type</legend>
        <div className="grid gap-3 sm:grid-cols-2">{[{ value: "PROPERTY_MANAGER", label: "Agency", detail: "Manage clients’ properties" }, { value: "LANDLORD", label: "Landlord", detail: "Manage your own properties" }].map((option) => <label key={option.value} className={`cursor-pointer rounded-xl border p-3 ${accountType === option.value ? "border-primary bg-primary/5" : "border-border"}`}><input type="radio" name="accountType" value={option.value} checked={accountType === option.value} onChange={() => setAccountType(option.value)} className="mr-2" /><span className="text-sm font-semibold">{option.label}</span><span className="mt-1 block text-xs text-muted-foreground">{option.detail}</span></label>)}</div>
      </fieldset>}
      {state.error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-950 dark:text-red-200"><p>{state.error}</p>{state.fieldErrors && <ul className="mt-2 list-disc pl-4">{Object.values(state.fieldErrors).flatMap((errors) => errors ?? []).map((error, index) => <li key={index}>{error}</li>)}</ul>}</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name"><input name="fullName" aria-invalid={Boolean(state.fieldErrors?.fullName)} type="text" required minLength={2} maxLength={120} autoComplete="name" className={inputClass} placeholder="Jane Wanjiku" /></Field>
        <Field label={accountType === "LANDLORD" ? "Your name or portfolio name" : "Agency name"}><input name="companyName" aria-invalid={Boolean(state.fieldErrors?.companyName)} type="text" required minLength={2} maxLength={160} autoComplete="organization" className={inputClass} placeholder={accountType === "LANDLORD" ? "Jane Wanjiku Properties" : "Acme Properties"} /></Field>
      </div>
      <Field label="Email address"><input name="workEmail" aria-invalid={Boolean(state.fieldErrors?.workEmail)} type="email" required maxLength={160} autoComplete="email" className={inputClass} placeholder="name@company.com" /></Field>
      {!desktop && <Field label="Phone number (optional)"><input name="phone" aria-invalid={Boolean(state.fieldErrors?.phone)} type="tel" maxLength={40} autoComplete="tel" className={inputClass} placeholder="+254 700 000 000" /></Field>}
      {desktop ? <input type="hidden" name="referralCode" value={referralCode} /> : <ReferralCodeField defaultCode={referralCode} />}
      <Field label="What do you manage?"><select name="managedPropertyType" aria-invalid={Boolean(state.fieldErrors?.managedPropertyType)} required className={inputClass}><option value="Residential properties">Residential properties</option><option value="Commercial properties">Commercial properties</option><option value="Mixed-use properties">Mixed-use properties</option><option value="Warehouses / godowns">Warehouses / godowns</option><option value="Multiple property types">Multiple property types</option></select></Field>
      {!desktop && <Field label={demo ? "What would you like to see? (optional)" : "Tell us about your portfolio (optional)"}><textarea name="message" aria-invalid={Boolean(state.fieldErrors?.message)} rows={4} maxLength={1200} className="w-full resize-y rounded-lg border border-neutral-200 bg-white px-3 py-3 text-base outline-none transition focus:border-neutral-400 focus:ring-4 focus:ring-neutral-100" placeholder="Number of units, team size, billing pain points, or rollout timeline" /></Field>}
      {free ? <>
        <PasswordField label="Password" name="password" autoComplete="new-password" required minLength={12} placeholder="At least 12 characters" shellClassName={passwordClass} />
        <PasswordField label="Confirm password" name="confirmPassword" autoComplete="new-password" required minLength={12} shellClassName={passwordClass} />
        <label className="flex items-start gap-2 text-sm leading-6 text-neutral-700 dark:text-slate-200"><input name="acceptTerms" value="yes" type="checkbox" required className="mt-1" /><span>I agree to the <Link href="/terms" className="font-semibold underline">terms of service</Link> and <Link href="/privacy" className="font-semibold underline">privacy policy</Link>.</span></label>
      </> : null}
      <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50">
        {pending ? "Working…" : free ? "Create workspace and sign in" : demo ? "Request my free demo" : "Submit access request"}
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  </div>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="mb-2 block text-sm font-medium text-neutral-700 dark:text-slate-200">{label}</span>{children}</label>;
}
