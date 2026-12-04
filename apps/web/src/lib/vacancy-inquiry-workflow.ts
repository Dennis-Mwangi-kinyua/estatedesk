import type { Prisma } from "@prisma/client";
import { scopedUnitWhere, type RecordScope } from "@/lib/permissions/record-scope";

export const vacancyStaffRoles = ["ADMIN", "MANAGER", "OFFICE"] as const;
export const editableInquiryStatuses = ["NEW", "CONTACTED", "VIEWING_SCHEDULED", "CLOSED"] as const;

export function vacancyInquiryWhere(orgId: string, scope: RecordScope, id: string): Prisma.VacancyInquiryWhereInput {
  return { id, orgId, unit: scopedUnitWhere(orgId, scope) };
}

export function viewingStaffWhere(orgId: string): Prisma.MembershipWhereInput {
  return {
    orgId, role: { in: [...vacancyStaffRoles] }, employmentEndedAt: null,
    deactivatedAt: null, user: { status: "ACTIVE", deletedAt: null },
  };
}

export function viewingDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}+03:00`);
  if (!Number.isFinite(date.getTime())) return null;
  return viewingDateInput(date) === value ? date : null;
}

export function viewingDateInput(date: Date | null) {
  return date ? new Date(date.getTime() + 3 * 3600000).toISOString().slice(0, 16) : "";
}

export function formatViewingDate(date: Date) {
  return `${new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi",
  }).format(date)} EAT`;
}
