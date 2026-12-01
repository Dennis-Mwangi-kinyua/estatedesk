import "server-only";
import type { AppSession } from "@/lib/auth/session";
import type { NativeActionDefinition } from "@estatedesk/contracts/mobile";
import { prisma } from "@/lib/prisma";
import { nativeIssueRecordActions, nativeIssueStatusOptions } from "./native-workspace-policy";
import { assignCaretakerAction, updateIssueStatusAction } from "@/app/(app)/dashboard/org/issues/actions";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { scopedIssueWhere } from "@/lib/permissions/record-scope";
import type { TicketStatus } from "@prisma/client";

export async function nativeIssueDefinition(session: AppSession, path: string, actionId: string, recordId?: string): Promise<NativeActionDefinition | null> {
  if (path !== "/dashboard/org/issues" || !recordId || !session.activeOrgId ||
      !session.membershipScope) return null;
  const issue = await prisma.issueTicket.findFirst({
    where: { AND: [scopedIssueWhere(session.activeOrgId, session.membershipScope), { id: recordId }] },
    select: { title: true, status: true, propertyId: true, assignedToUserId: true,
      unit: { select: { id: true, buildingId: true, propertyId: true } } },
  });
  if (!issue || !nativeIssueRecordActions(session.activeOrgRole, issue.status).some(action => action.id === actionId)) return null;
  const expectedStatus = { name: "expectedStatus", label: "Current status", type: "hidden" as const, defaultValue: issue.status, required: true };
  if (actionId === "issue.assign-caretaker") {
    const propertyId = issue.unit?.propertyId ?? issue.propertyId;
    const buildingId = issue.unit?.buildingId;
    const caretakers = await prisma.user.findMany({
      where: { deletedAt: null, status: "ACTIVE", memberships: { some: {
        orgId: session.activeOrgId, role: "CARETAKER", employmentEndedAt: null, deactivatedAt: null,
        OR: [
          { scopeType: "ORG" },
          ...(propertyId ? [{ scopeType: "PROPERTY" as const, scopeId: propertyId }] : []),
          ...(buildingId ? [{ scopeType: "BUILDING" as const, scopeId: buildingId }] : []),
          ...(issue.unit ? [{ scopeType: "UNIT" as const, scopeId: issue.unit.id }] : []),
        ],
      } } },
      orderBy: [{ fullName: "asc" }, { id: "asc" }],
      select: { id: true, fullName: true },
    });
    return {
      id: actionId, title: "Assign caretaker", description: caretakers.length ? issue.title : "No active caretakers have access to this issue's location.",
      submitLabel: "Assign caretaker", confirmation: "Assign this caretaker and move the issue to in progress?",
      groups: [{ id: "assignment", title: "Caretaker", fields: [
        { name: "caretakerUserId", label: "Caretaker", type: "select", required: true,
          options: caretakers.map(user => ({ value: user.id, label: user.fullName })), defaultValue: issue.assignedToUserId ?? undefined },
        expectedStatus,
        { name: "expectedCaretaker", label: "Current assignment", type: "hidden", required: true, defaultValue: issue.assignedToUserId ?? "unassigned" },
      ] }],
    };
  }
  return {
    id: actionId, title: "Update issue status", description: issue.title, submitLabel: "Save status",
    confirmation: "Save this status change and notify the people following the issue?",
    groups: [{ id: "status", title: "Status", fields: [
      { name: "status", label: "New status", type: "select", required: true, options: nativeIssueStatusOptions(issue.status) },
      expectedStatus,
    ] }],
  };
}

export async function executeNativeIssueAction(session: AppSession, path: string, actionId: string, recordId: string | undefined, form: FormData) {
  const assign = actionId === "issue.assign-caretaker";
  const selected = form.get(assign ? "caretakerUserId" : "status");
  const definition = await nativeIssueDefinition(session, path, actionId, recordId);
  if (!session.activeOrgId || !recordId || !definition?.groups[0].fields[0].options?.some(option => option.value === selected)) {
    return { error: "This issue or selection is unavailable." };
  }
  if (definition.groups[0].fields.slice(1).some(field => field.defaultValue !== form.get(field.name))) {
    return { error: "The issue changed. Refresh and review it again." };
  }
  if (assign && selected === form.get("expectedCaretaker")) return { error: "This caretaker is already assigned." };
  form.set("issueId", recordId);
  try { await (assign ? assignCaretakerAction : updateIssueStatusAction)(form); }
  catch (cause) { if (!isRedirectError(cause)) throw cause; }
  const saved = await prisma.issueTicket.findFirst({
    where: { AND: [scopedIssueWhere(session.activeOrgId, session.membershipScope), {
      id: recordId, ...(assign ? { assignedToUserId: selected as string, status: "IN_PROGRESS" as const } : { status: selected as TicketStatus }),
    }] },
    select: { id: true },
  });
  return saved ? { ok: true as const, message: assign ? "Caretaker assigned." : "Issue status updated." }
    : { error: "The change was not saved. Refresh the issue and try again." };
}
