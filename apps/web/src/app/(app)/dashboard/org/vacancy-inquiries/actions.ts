"use server";

import { revalidatePath } from "next/cache";
import { requireOrgRole } from "@/lib/permissions/guards";
import { prisma } from "@/lib/prisma";
import { safeServerActionError } from "@/lib/errors/server-error-log";
import { editableInquiryStatuses, vacancyInquiryWhere, vacancyStaffRoles, viewingDate, viewingStaffWhere } from "@/lib/vacancy-inquiry-workflow";
import { scopedUnitWhere } from "@/lib/permissions/record-scope";

export async function updateVacancyInquiryStatusAction(formData: FormData): Promise<{ ok: true; error?: never } | { error: string; ok?: never }> {
  const session = await requireOrgRole([...vacancyStaffRoles], { redirectTo: "/dashboard" });
  const inquiryId = String(formData.get("inquiryId") ?? "");
  const status = String(formData.get("status") ?? "");
  const orgId = session.activeOrgId;
  if (!orgId || !inquiryId || !editableInquiryStatuses.some(value => value === status)) {
    return { error: "Choose a valid inquiry status." };
  }

  try {
    const result = await prisma.$transaction(async tx => {
      const where = vacancyInquiryWhere(orgId, session.membershipScope, inquiryId);
      const inquiry = await tx.vacancyInquiry.findFirst({
        where,
        select: { status: true, unitId: true, viewingAt: true, viewingAssigneeId: true, updatedAt: true },
      });
      if (!inquiry || inquiry.status === "CONVERTED") return { error: "This inquiry is unavailable for editing." };

      let viewingAt = inquiry.viewingAt;
      let viewingAssigneeId = inquiry.viewingAssigneeId;
      if (status === "VIEWING_SCHEDULED") {
        const date = String(formData.get("viewingAt") ?? "");
        const owner = String(formData.get("viewingAssigneeId") ?? "");
        if (date) viewingAt = viewingDate(date);
        if (owner) viewingAssigneeId = owner;
        if (!viewingAt || (viewingAt.getTime() !== inquiry.viewingAt?.getTime() && viewingAt <= new Date())) {
          return { error: "Enter a future viewing date and time (EAT)." };
        }
        const memberships = viewingAssigneeId && await tx.membership.findMany({
          where: { ...viewingStaffWhere(orgId), userId: viewingAssigneeId },
          select: { scopeId: true, scopeType: true },
        });
        if (!memberships || !memberships.length || !await tx.unit.findFirst({
          where: { id: inquiry.unitId, OR: memberships.map(scope => scopedUnitWhere(orgId, scope)) },
          select: { id: true },
        })) return { error: "Choose an active staff member with access to this unit." };
      } else if (status === "NEW" || status === "CONTACTED") {
        viewingAt = null;
        viewingAssigneeId = null;
      }
      const updated = await tx.vacancyInquiry.updateMany({
        where: { ...where, updatedAt: inquiry.updatedAt, status: { not: "CONVERTED" } },
        data: { status, viewingAt, viewingAssigneeId },
      });
      if (!updated.count) return { error: "This inquiry changed. Refresh it and try again." };
      await tx.auditLog.create({ data: {
        orgId, actorUserId: session.userId, entityType: "VacancyInquiry", entityId: inquiryId,
        action: "VACANCY_INQUIRY_STATUS_UPDATED",
        beforeState: { status: inquiry.status, viewingAt: inquiry.viewingAt?.toISOString() ?? null, viewingAssigneeId: inquiry.viewingAssigneeId },
        afterState: { status, viewingAt: viewingAt?.toISOString() ?? null, viewingAssigneeId },
      } });
      return { ok: true as const };
    });
    if (!result.ok) return { error: result.error ?? "Could not save the inquiry." };
    revalidatePath("/dashboard/org/vacancy-inquiries");
    revalidatePath("/dashboard/org");
    return result;
  } catch (error) {
    return { error: safeServerActionError("vacancyInquiry.update", error, "Could not save the inquiry.") };
  }
}
