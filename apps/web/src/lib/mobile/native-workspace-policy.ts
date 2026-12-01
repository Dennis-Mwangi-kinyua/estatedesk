import type { Prisma } from "@prisma/client";
import type { NativeActionLink } from "@estatedesk/contracts/mobile";

type Scope = { scopeType: string; scopeId: string } | null | undefined;

/** Use the same unit boundary for every native portfolio resource. */
export function nativeUnitScope(orgId: string, scope: Scope): Prisma.UnitWhereInput {
  return { deletedAt: null, property: { orgId, deletedAt: null },
    ...(scope?.scopeType === "PROPERTY" ? { propertyId: scope.scopeId }
      : scope?.scopeType === "BUILDING" ? { buildingId: scope.scopeId }
      : scope?.scopeType === "UNIT" ? { id: scope.scopeId }
      : scope?.scopeType !== "ORG" ? { id: { in: [] } } : {}),
  };
}

export function nativeWorkspaceEntry<T extends { path: string }>(links: T[], path: string) {
  // Exact menu membership is required; no arbitrary detail paths or redirects.
  return links.find(link => link.path === path) ?? null;
}

export function nativeOrgWideAccess(scope: Scope) {
  return scope?.scopeType === "ORG";
}

const MANAGEMENT_ROLES = ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"];

export function nativeIssueStatusOptions(status: string) {
  switch (status) {
    case "OPEN": return [{ value: "IN_PROGRESS", label: "Move to in progress" }, { value: "CANCELLED", label: "Cancel issue" }];
    case "IN_PROGRESS": return [{ value: "CANCELLED", label: "Cancel issue" }];
    case "RESOLVED":
    case "CLOSED":
    case "CANCELLED": return [{ value: "OPEN", label: "Reopen issue" }];
    default: return [];
  }
}

export function nativeIssueRecordActions(role: string | null | undefined, status: string): NativeActionLink[] {
  if (!MANAGEMENT_ROLES.includes(role ?? "")) return [];
  const actions: NativeActionLink[] = [];
  if (nativeIssueStatusOptions(status).length) actions.push({ id: "issue.update-status", title: "Update issue status" });
  if (["ADMIN", "MANAGER", "OFFICE"].includes(role ?? "") && ["OPEN", "IN_PROGRESS"].includes(status)) {
    actions.push({ id: "issue.assign-caretaker", title: "Assign caretaker" });
  }
  return actions;
}

export function nativeMoveOutRecordActions(role: string | null | undefined, status: string, inspectionStatus?: string, unitStatus?: string, refundStatus?: string, canApprove = false): NativeActionLink[] {
  if (!MANAGEMENT_ROLES.includes(role ?? "")) return [];
  if (["SUBMITTED", "INSPECTION_SCHEDULED"].includes(status) && (!inspectionStatus || inspectionStatus === "SCHEDULED")) {
    return [{ id: "move-out.schedule-inspection", title: inspectionStatus ? "Reschedule inspection" : "Schedule inspection" }];
  }
  if (status === "INSPECTION_COMPLETED" && inspectionStatus === "COMPLETED") {
    return [
      { id: "move-out.prepare-settlement", title: "Prepare settlement report" },
      { id: "move-out.request-arrears", title: "Request arrears approval" },
      ...(canApprove ? [{ id: "move-out.review-arrears", title: "Review arrears request" }] : []),
      { id: "move-out.close", title: "Confirm handover and close move-out", destructive: true },
    ];
  }
  return [
    ...(status === "CLOSED" && unitStatus === "UNDER_MAINTENANCE" ? [{ id: "move-out.release-unit", title: "Release unit for rental" }] : []),
    ...(status === "CLOSED" && refundStatus === "PENDING" ? [{ id: "move-out.record-refund", title: "Record paid deposit refund" }] : []),
  ];
}
