"use client";
import { hiringButton, hiringInput, hiringSecondary } from "./presentation";
import { useActionState, useState, type ReactNode } from "react";
import Link from "next/link";
import { applyForJob, hiringAction } from "./actions";
import { allowedStages, applicationSources, employmentTypes, label, workplaces } from "./policy";
import type { HiringScope } from "./access";
const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-base";
function Field({ title, children }: { title: string; children: ReactNode }) { return <label className="grid gap-1 text-sm font-medium">{title}{children}</label>; }
export function HiringForm({ scope, operation, id = "", version = "", jobId, children, button = "Save" }: { scope: HiringScope; operation: string; id?: string; version?: string; jobId?: string; children?: ReactNode; button?: string }) {
  const [state, action, pending] = useActionState(hiringAction, {});
  return <form action={action} className="space-y-4"><input type="hidden" name="scope" value={scope} /><input type="hidden" name="operation" value={operation} /><input type="hidden" name="id" value={id} /><input type="hidden" name="version" value={version} />{jobId && <input type="hidden" name="jobId" value={jobId} />}{children}{state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}{state.message && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{state.message}</p>}{operation === "saveJob" && !id && state.jobId && <Link className="inline-flex min-h-11 items-center underline" href={`${scope === "platform" ? "/platform/recruitment" : "/dashboard/org/recruitment"}/${state.jobId}`}>Open job draft</Link>}<button disabled={pending} className={`${hiringButton} disabled:opacity-60`}>{pending ? "Saving…" : button}</button></form>;
}
export type JobDraft = { id: string; title: string; department: string | null; location: string; employmentType: string; workplace: string; description: string; requirements: string; salaryMin: string; salaryMax: string; currencyCode: string; salaryPeriod: string; closingDate: string; version: string };
export function JobForm({ scope, draft, publisher }: { scope: HiringScope; draft?: JobDraft; publisher: string }) {
  return <HiringForm scope={scope} operation="saveJob" id={draft?.id} version={draft?.version} button={draft ? "Save job details" : "Create job draft"}><p className="text-sm text-muted-foreground">Publisher: {publisher}. Your name is displayed publicly as the poster when you publish. New jobs start as private drafts.</p><Field title="Job title"><input name="title" className={field} required minLength={3} maxLength={160} defaultValue={draft?.title} /></Field><div className="grid gap-4 sm:grid-cols-2"><Field title="Department (optional)"><input name="department" className={field} maxLength={100} defaultValue={draft?.department ?? ""} /></Field><Field title="Location"><input name="location" className={field} required maxLength={160} defaultValue={draft?.location} placeholder="Nairobi, Kenya" /></Field><Field title="Employment type"><select name="employmentType" className={field} defaultValue={draft?.employmentType ?? "FULL_TIME"}>{employmentTypes.map(v => <option key={v} value={v}>{label(v)}</option>)}</select></Field><Field title="Workplace"><select name="workplace" className={field} defaultValue={draft?.workplace ?? "ON_SITE"}>{workplaces.map(v => <option key={v} value={v}>{label(v)}</option>)}</select></Field></div><Field title="Responsibilities and job description"><textarea name="description" className={field} rows={7} required minLength={30} maxLength={12000} defaultValue={draft?.description} /></Field><Field title="Requirements and qualifications"><textarea name="requirements" className={field} rows={5} required minLength={10} maxLength={8000} defaultValue={draft?.requirements} /></Field><div className="grid gap-4 sm:grid-cols-2"><Field title="Minimum salary (optional)"><input name="salaryMin" className={field} type="number" min="0" step="0.01" defaultValue={draft?.salaryMin} /></Field><Field title="Maximum salary (optional)"><input name="salaryMax" className={field} type="number" min="0" step="0.01" defaultValue={draft?.salaryMax} /></Field><Field title="Salary currency"><input name="currencyCode" className={field} pattern="[A-Z]{3}" maxLength={3} required defaultValue={draft?.currencyCode ?? "KES"} /></Field><Field title="Salary period"><select name="salaryPeriod" className={field} defaultValue={draft?.salaryPeriod ?? "MONTH"}>{["HOUR", "MONTH", "YEAR"].map(v => <option key={v} value={v}>{label(v)}</option>)}</select></Field><Field title="Application closing date (Nairobi)"><input name="closingDate" className={field} type="date" required defaultValue={draft?.closingDate} /></Field></div></HiringForm>;
}
export function JobStatusForm({ scope, id, version, status }: { scope: HiringScope; id: string; version: string; status: string }) {
  return <HiringForm scope={scope} id={id} version={version} operation="changeJobStatus" button="Update publishing"><Field title="Publishing status"><select name="status" className={field} defaultValue={status}><option value="DRAFT">Draft · private</option><option value="OPEN">Published · accepting applications</option><option value="CLOSED">Closed · applications stopped</option></select></Field></HiringForm>;
}
export function ApplicationReviewForm({ scope, id, jobId, version, status }: { scope: HiringScope; id: string; jobId: string; version: string; status: string }) {
  const [stage, setStage] = useState(status);
  return <HiringForm scope={scope} operation="reviewApplication" id={id} jobId={jobId} version={version} button="Save applicant review"><Field title="Application stage"><select name="status" className={field} value={stage} onChange={e => setStage(e.target.value)}><option value={status}>{label(status)} · keep stage</option>{allowedStages(status).map(v => <option key={v} value={v}>{label(v)}</option>)}</select></Field>{stage === "INTERVIEW" && <><Field title="Interview appointment (Nairobi time)"><input className={field} type="datetime-local" name="interviewAt" required /></Field><Field title="Interview location or meeting link and hiring contact"><textarea className={field} name="interviewDetails" required minLength={5} maxLength={1000} rows={3} /></Field></>}<Field title="Internal review note"><textarea className={field} name="note" required minLength={3} maxLength={3000} rows={3} /></Field><p className="text-xs text-muted-foreground">Review notes remain internal. Shortlist, interview, offer and rejection reviews create a message draft. Review and approve it below before delivery.</p></HiringForm>;
}
export function DeleteApplicationForm({ scope, id, jobId }: { scope: HiringScope; id: string; jobId: string }) {
  return <HiringForm scope={scope} operation="deleteApplication" id={id} jobId={jobId} button="Permanently delete application"><Field title="Deletion reason"><input name="reason" className={field} required minLength={5} maxLength={1000} /></Field><Field title="Type DELETE to confirm"><input name="confirmation" className={field} required pattern="DELETE" autoComplete="off" /></Field><p className="text-sm text-muted-foreground">Removes the applicant record, review history and attached CV. An audit event records the deletion.</p></HiringForm>;
}
export function PublicApplicationForm({ slug, employer }: { slug: string; employer: string }) {
  const [state, action, pending] = useActionState(applyForJob, {});
  const [values, setValues] = useState({
    fullName: "", email: "", phone: "", coverLetter: "", source: "UNSPECIFIED", portfolioUrl: "",
  });
  const [hasResume, setHasResume] = useState(false);

  function input(name: keyof typeof values) {
    return {
      name,
      value: values[name],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const value = event.currentTarget.value;
        setValues(previous => ({ ...previous, [name]: value }));
      },
    };
  }

  if (state.message) {
    return (
      <div role="status" className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100 sm:p-7">
        <h2 className="text-xl font-semibold">Application received</h2>
        <p className="mt-2 text-sm leading-6">{state.message}</p>
        <Link href="/careers" className={`${hiringSecondary} mt-4 text-foreground`}>Browse open roles</Link>
      </div>
    );
  }

  return (
    <form action={action} className="min-w-0 space-y-6 rounded-2xl border border-border bg-card p-5 [overflow-wrap:anywhere] sm:p-7">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">Apply for this job</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Your application goes directly to {employer}. No EstateDesk account is needed. We’ll queue an email receipt with your application reference.</p>
        <p className="mt-2 text-sm text-muted-foreground">All fields are required unless marked optional.</p>
      </header>
      <input type="hidden" name="slug" value={slug} />
      <div className="hidden" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>

      <fieldset className="min-w-0 space-y-3 border-t border-border">
        <legend className="pr-3 text-sm font-semibold">Contact details</legend>
        <Field title="Full name"><input {...input("fullName")} className={hiringInput} required minLength={2} maxLength={120} autoComplete="name" /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field title="Email address"><input {...input("email")} className={hiringInput} type="email" required maxLength={160} autoComplete="email" /></Field>
          <Field title="Phone number"><input {...input("phone")} className={hiringInput} type="tel" required minLength={6} maxLength={40} autoComplete="tel" /></Field>
        </div>
      </fieldset>

      <fieldset className="min-w-0 space-y-3 border-t border-border">
        <legend className="pr-3 text-sm font-semibold">Your application</legend>
        <Field title="Tell us about your experience and interest">
          <textarea {...input("coverLetter")} className={hiringInput} required rows={5} minLength={30} maxLength={6000} aria-describedby="career-experience-hint" />
        </Field>
        <p id="career-experience-hint" className="text-xs leading-5 text-muted-foreground">Summarize your relevant experience and what interests you about this role. Enter at least 30 characters.</p>
        <Field title="Portfolio or professional profile URL (optional)"><input {...input("portfolioUrl")} className={hiringInput} type="url" maxLength={500} placeholder="https://" /></Field>
        <Field title="CV (optional · PDF, up to 1MB)">
          <input name="resume" className={`${hiringInput} text-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5 file:font-medium file:text-foreground`} type="file" accept="application/pdf,.pdf" onChange={event => setHasResume(Boolean(event.currentTarget.files?.length))} />
        </Field>
        <Field title="How did you hear about this role? (optional)">
          <select {...input("source")} className={hiringInput}>
            {applicationSources.map(source => <option key={source} value={source}>{source === "UNSPECIFIED" ? "Prefer not to say" : label(source)}</option>)}
          </select>
        </Field>
      </fieldset>

      <div className="space-y-4 border-t border-border pt-5">
        <label className="flex items-start gap-3 text-sm leading-6">
          <input name="consent" type="checkbox" required className="mt-1 size-4 shrink-0" />
          <span>I agree to share my application and optional CV with {employer} for recruitment. I have read the <Link href="/privacy" className="font-medium underline underline-offset-2">privacy notice</Link>. I can contact the employer about my application or request removal.</span>
        </label>

        {state.error && (
          <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm leading-6 text-destructive">
            <p>{state.error}</p>
            <p>Confirm your consent again before resubmitting.</p>
            {hasResume && <p>Reattach your CV if the file field was cleared.</p>}
          </div>
        )}
        <button disabled={pending} className={`${hiringButton} w-full disabled:opacity-60 sm:w-auto`}>{pending ? "Submitting…" : "Submit application"}</button>
      </div>
    </form>
  );
}
