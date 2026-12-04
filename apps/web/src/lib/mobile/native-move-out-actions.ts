import "server-only";
import type { NativeActionDefinition } from "@estatedesk/contracts/mobile";
import type { AppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { memberHasOrgPermission } from "@/lib/permissions/role-matrix";
import { executeNativeMoveOutFinancialAction, nativeMoveOutFinancialDefinition, pendingRefundAmount } from "./native-move-out-settlement";
import { nativeMoveOutRecordActions, nativeUnitScope } from "./native-workspace-policy";

const MOVE_OUTS_PATH = "/dashboard/org/move-outs";

export async function nativeMoveOutDefinition(session: AppSession, path: string, actionId: string, recordId?: string): Promise<NativeActionDefinition | null> {
  const orgId = session.activeOrgId;
  if (path !== MOVE_OUTS_PATH || !orgId || !recordId) return null;
  const notice = await prisma.moveOutNotice.findFirst({
    where: { id: recordId, lease: { orgId, deletedAt: null, unit: nativeUnitScope(orgId, session.membershipScope) } },
    select: {
      referenceCode: true, status: true, moveOutDate: true, closeout: true,
      inspection: { select: { status: true, scheduledAt: true, inspectorUserId: true, updatedAt: true } },
      lease: { select: { org: { select: { currencyCode: true } }, unit: { select: { id: true, propertyId: true, buildingId: true, status: true, houseNo: true } } } },
    },
  });
  if (!notice) return null;
  const unit = notice.lease.unit;
  const action = nativeMoveOutRecordActions(session.activeOrgRole, notice.status, notice.inspection?.status, unit.status, pendingRefundAmount(notice.closeout) !== null ? "PENDING" : undefined,
    memberHasOrgPermission(session, "move-outs.arrears.approve")).find(item => item.id === actionId);
  if (!action) return null;
  const base = { id: actionId, title: action.title, description: `Move-out ${notice.referenceCode} · Unit ${unit.houseNo}`, submitLabel: action.title, confirmation: `${action.title} for unit ${unit.houseNo}?` };
  if (actionId === "move-out.release-unit") {
    return { ...base, groups: [{ id: "release", title: "Confirm unit readiness", fields: [
      { name: "readyConfirmed", label: "Repairs and cleaning are complete", type: "checkbox", required: true },
    ] }] };
  }
  if (actionId !== "move-out.schedule-inspection") return nativeMoveOutFinancialDefinition({
    action, noticeId: recordId, orgId, moveOutDate: notice.moveOutDate, closeout: notice.closeout,
    currency: notice.lease.org.currencyCode, description: base.description,
  });
  const inspectors = await prisma.user.findMany({
    where: { status: "ACTIVE", deletedAt: null, memberships: { some: {
      orgId, employmentEndedAt: null, deactivatedAt: null, role: { not: "TENANT" },
      OR: [
        { scopeType: "ORG" }, { scopeType: "PROPERTY", scopeId: unit.propertyId }, { scopeType: "UNIT", scopeId: unit.id },
        ...(unit.buildingId ? [{ scopeType: "BUILDING" as const, scopeId: unit.buildingId }] : []),
      ],
    } } },
    orderBy: [{ fullName: "asc" }, { id: "asc" }],
    select: { id: true, fullName: true },
  });
  return { ...base, groups: [{ id: "inspection", title: "Inspection appointment", fields: [
    { name: "inspectorUserId", label: "Inspector", type: "select", required: true, options: inspectors.map(user => ({ value: user.id, label: user.fullName })), defaultValue: notice.inspection?.inspectorUserId },
    { name: "scheduledAt", label: "Inspection date and time", type: "datetime", required: true, defaultValue: notice.inspection?.scheduledAt?.toISOString() },
    { name: "expectedInspectionVersion", label: "Inspection version", type: "hidden", required: true, defaultValue: notice.inspection?.updatedAt.toISOString() ?? "unscheduled" },
  ] }] };
}

export async function executeNativeMoveOutAction(request: Request, session: AppSession, path: string, actionId: string, recordId: string | undefined, form: FormData) {
  if (!recordId || !await nativeMoveOutDefinition(session, path, actionId, recordId)) return { error: "This move-out action is no longer available." };
  form.set("noticeId", recordId);
  if (!["move-out.release-unit", "move-out.schedule-inspection"].includes(actionId)) {
    return executeNativeMoveOutFinancialAction(request, session, actionId, recordId, form);
  }
  const { releaseMoveOutUnitAction, scheduleInspectionAction } = await import("@/lib/move-outs/management-actions");
  if (actionId === "move-out.release-unit") {
    await releaseMoveOutUnitAction(form);
    return { ok: true as const, message: "Unit released for rental." };
  }
  const entered = String(form.get("scheduledAt") ?? "");
  const date = new Date(entered);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/.test(entered) || !Number.isFinite(date.getTime()) || date.toISOString() !== entered) {
    return { error: "Choose a valid inspection date and time." };
  }
  const nairobi = new Date(date.getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 16);
  form.set("scheduledAt", nairobi);
  const result = await scheduleInspectionAction(form);
  return result.ok ? { ok: true as const, message: "Inspection appointment saved." } : { error: result.error };
}
