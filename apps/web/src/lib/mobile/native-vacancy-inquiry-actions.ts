import "server-only";

import type { AppSession } from "@/lib/auth/session";
import type { NativeActionDefinition } from "@estatedesk/contracts/mobile";
import { prisma } from "@/lib/prisma";
import { editableInquiryStatuses, vacancyInquiryWhere, vacancyStaffRoles, viewingDateInput, viewingStaffWhere } from "@/lib/vacancy-inquiry-workflow";
import { updateVacancyInquiryStatusAction } from "@/app/(app)/dashboard/org/vacancy-inquiries/actions";

export async function nativeVacancyInquiryDefinition(session: AppSession, path: string, actionId: string, id?: string): Promise<NativeActionDefinition | null> {
  const orgId = session.activeOrgId;
  if (path !== "/dashboard/org/vacancy-inquiries" || actionId !== "vacancy-inquiry.status" || !id || !orgId ||
    !vacancyStaffRoles.some(role => role === session.activeOrgRole)) return null;

  const inquiry = await prisma.vacancyInquiry.findFirst({
    where: { ...vacancyInquiryWhere(orgId, session.membershipScope, id), status: { not: "CONVERTED" } },
    select: { fullName: true, status: true, viewingAt: true, viewingAssigneeId: true,
      unit: { select: { id: true, buildingId: true, propertyId: true } } },
  });
  if (!inquiry) return null;
  const staff = await prisma.membership.findMany({
    where: { ...viewingStaffWhere(orgId), OR: [
      { scopeType: "ORG" },
      { scopeType: "UNIT", scopeId: inquiry.unit.id },
      { scopeType: "PROPERTY", scopeId: inquiry.unit.propertyId },
      ...(inquiry.unit.buildingId ? [{ scopeType: "BUILDING" as const, scopeId: inquiry.unit.buildingId }] : []),
    ] },
    select: { userId: true, user: { select: { fullName: true } } },
    orderBy: { user: { fullName: "asc" } },
  });
  const staffOptions = new Map(staff.map(member => [member.userId, { value: member.userId, label: member.user.fullName }]));
  return {
    id: actionId, title: "Update inquiry status", description: `Follow up with ${inquiry.fullName}.`, submitLabel: "Save status", confirmation: "Save these inquiry changes?",
    groups: [{ id: "status", title: "Follow-up", fields: [
      { name: "status", label: "Status", type: "select", required: true, defaultValue: inquiry.status,
        options: editableInquiryStatuses.map(value => ({ value, label: value.replaceAll("_", " ") })) },
      { name: "viewingAt", label: "Viewing date and time (required to schedule)", type: "datetime", required: true, when: { field: "status", equals: "VIEWING_SCHEDULED" }, defaultValue: inquiry.viewingAt?.toISOString() },
      { name: "viewingAssigneeId", label: "Assigned staff (required to schedule)", type: "select", required: true, when: { field: "status", equals: "VIEWING_SCHEDULED" }, defaultValue: inquiry.viewingAssigneeId ?? undefined,
        options: [...staffOptions.values()] },
    ] }],
  };
}

export async function executeNativeVacancyInquiryAction(session: AppSession, path: string, actionId: string, id: string | undefined, form: FormData) {
  if (!await nativeVacancyInquiryDefinition(session, path, actionId, id)) return { error: "This inquiry action is unavailable." };
  const date = String(form.get("viewingAt") ?? "");
  if (date && form.get("status") === "VIEWING_SCHEDULED") {
    const instant = new Date(date);
    if (!Number.isFinite(instant.getTime())) return { error: "Enter a valid viewing date and time." };
    form.set("viewingAt", viewingDateInput(instant));
  }
  form.set("inquiryId", id!);
  const result = await updateVacancyInquiryStatusAction(form);
  return result.ok ? { ok: true as const, message: "Inquiry updated." } : { error: result.error };
}
