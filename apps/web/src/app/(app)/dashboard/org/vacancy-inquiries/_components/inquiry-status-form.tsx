"use client";

import { useActionState, useState } from "react";
import { editableInquiryStatuses } from "@/lib/vacancy-inquiry-workflow";
import { updateVacancyInquiryStatusAction } from "../actions";
import { formatInquiryStatus } from "../_lib/helpers";

const fieldClass = "mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground";

export function InquiryStatusForm({ id, status, viewingAt, assigneeId, staff }: {
  id: string;
  status: string;
  viewingAt: string;
  assigneeId: string | null;
  staff: { id: string; name: string }[];
}) {
  const [nextStatus, setNextStatus] = useState(status);
  const [date, setDate] = useState(viewingAt);
  const [owner, setOwner] = useState(assigneeId ?? "");
  const [result, submit, pending] = useActionState<{ error?: string; ok?: true }, FormData>(
    async (_previous, form) => updateVacancyInquiryStatusAction(form),
    {},
  );

  return (
    <form action={submit} className="grid min-w-0 gap-2">
      <input type="hidden" name="inquiryId" value={id} />
      <label className="text-xs font-medium text-muted-foreground">Inquiry status
        <select name="status" value={nextStatus} onChange={event => setNextStatus(event.target.value)} className={fieldClass}>
          {editableInquiryStatuses.map(value => <option key={value} value={value}>{formatInquiryStatus(value)}</option>)}
        </select>
      </label>
      {nextStatus === "VIEWING_SCHEDULED" && <>
        <label className="text-xs font-medium text-muted-foreground">Viewing date and time (EAT)
          <input name="viewingAt" type="datetime-local" required value={date} onChange={event => setDate(event.target.value)} className={fieldClass} />
        </label>
        <label className="text-xs font-medium text-muted-foreground">Assigned staff
          <select name="viewingAssigneeId" required value={owner} onChange={event => setOwner(event.target.value)} className={fieldClass}>
            <option value="">Choose staff</option>
            {staff.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </label>
      </>}
      <button type="submit" data-workspace-action="true" disabled={pending}>{pending ? "Saving…" : "Save status"}</button>
      {result.error && <p role="alert" className="text-sm text-destructive">{result.error}</p>}
      {result.ok && <p role="status" className="text-sm">Inquiry updated.</p>}
    </form>
  );
}
