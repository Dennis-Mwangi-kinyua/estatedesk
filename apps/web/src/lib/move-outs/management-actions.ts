"use server";

import { saveRefundProof } from "@/lib/move-outs/refund-proof";
import { recordMoveOutRefund, refundPaymentContext } from "@/lib/move-outs/refund";
import { canInspectUnit } from "@/lib/move-outs/inspection-scope";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireManagementAccess } from "@/lib/permissions/guards";
import { revalidatePublicVacancies } from "@/lib/public-vacancy-cache";
import { closeMoveOut } from "@/lib/move-outs/closeout";
import { encodePublicId } from "@/lib/public-id";
import { parseInspectionDate } from "@/lib/move-outs/validation";
import { notifyInAppAndPush } from "@/lib/notifications/notify";
import { createEstateDeskReference } from "@/lib/estatedesk-reference";
import { safeServerActionError } from "@/lib/errors/server-error-log";
import { scopedUnitWhere } from "@/lib/permissions/record-scope";

class ScheduleInspectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScheduleInspectionError";
  }
}

export async function scheduleInspectionAction(formData: FormData) {
  "use server";

  const session = await requireManagementAccess();
  const noticeId = String(formData.get("noticeId") ?? "").trim();
  const inspectorUserId = String(formData.get("inspectorUserId") ?? "").trim();
  const scheduledAtRaw = String(formData.get("scheduledAt") ?? "").trim();
  const expectedInspectionVersion = formData.get("expectedInspectionVersion");

  if (!noticeId || !inspectorUserId || !scheduledAtRaw) {
    return { ok: false as const, error: "Choose an inspection date, time, and inspector." };
  }

  let scheduledAt: Date;
  try {
    scheduledAt = parseInspectionDate(scheduledAtRaw);
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Choose a valid inspection date and time.",
    };
  }
  if (Number.isNaN(scheduledAt.getTime())) {
    return { ok: false as const, error: "Choose a valid inspection date and time." };
  }

  try {
    await prisma.$transaction(async (tx) => {
    const notice = await tx.moveOutNotice.findFirst({
      where: {
        id: noticeId,
        status: { in: ["SUBMITTED", "INSPECTION_SCHEDULED"] },
        lease: {
          orgId: session.activeOrgId!,
          unit: scopedUnitWhere(session.activeOrgId!, session.membershipScope),
        },
      },
      select: {
        id: true,
        tenantId: true,
        lease: { select: { unit: { select: { id: true, propertyId: true, buildingId: true } } } },
        inspection: {
          select: { id: true, status: true, updatedAt: true },
        },
      },
    });

    if (!notice || (notice.inspection && notice.inspection.status !== "SCHEDULED")) {
      throw new ScheduleInspectionError("This move-out notice can no longer be scheduled. Refresh the page and try again.");
    }
    if (expectedInspectionVersion !== null && expectedInspectionVersion !== (notice.inspection?.updatedAt.toISOString() ?? "unscheduled")) {
      throw new ScheduleInspectionError("The inspection changed. Refresh the move-out notice and try again.");
    }

    const inspector = await tx.membership.findMany({
      where: {
        orgId: session.activeOrgId!,
        employmentEndedAt: null,
        deactivatedAt: null,
        userId: inspectorUserId,
        role: { not: "TENANT" },
        user: {
          deletedAt: null,
          status: "ACTIVE",
        },
      },
      select: { userId: true, role: true, scopeType: true, scopeId: true },
    });

    if (!canInspectUnit(inspector, notice.lease.unit)) {
      throw new ScheduleInspectionError("Selected inspector is not available for this unit. Choose another inspector.");
    }

    const inspection = await tx.inspection.upsert({
      where: { noticeId: notice.id },
      update: { inspectorUserId, scheduledAt },
      create: {
        referenceCode: createEstateDeskReference(),
        noticeId: notice.id,
        inspectorUserId,
        scheduledAt,
        status: "SCHEDULED",
      },
    });

    await tx.moveOutNotice.update({
      where: { id: notice.id },
      data: { status: "INSPECTION_SCHEDULED" },
    });

    await notifyInAppAndPush({ actorUserId: session.userId, db: tx, orgId: session.activeOrgId!, recipients: [{ userId: inspectorUserId }], actionUrl: `/inspections/${encodePublicId(inspection.id, "inspection")}`, type: "GENERAL", title: "Move-out inspection scheduled", message: `Your inspection is scheduled for ${scheduledAt.toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })} (Nairobi time). Report: /inspections/${encodePublicId(inspection.id, "inspection")}` });

    await notifyInAppAndPush({ actorUserId: session.userId, db: tx, orgId: session.activeOrgId!, recipients: [{ tenantId: notice.tenantId }], type: "GENERAL", title: "Move-out inspection scheduled", message: `Your inspection is scheduled for ${scheduledAt.toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })} (Nairobi time).`, actionUrl: "/dashboard/tenant/notices" });

    await tx.auditLog.create({
      data: {
        orgId: session.activeOrgId!,
        actorUserId: session.userId,
        action: "INSPECTION_SCHEDULED",
        entityType: "MoveOutNotice",
        entityId: notice.id,
        metadata: {
          inspectorUserId,
          scheduledAt: scheduledAt.toISOString(),
        },
      },
    });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof ScheduleInspectionError) {
      return { ok: false as const, error: error.message };
    }
    console.error("[move-outs] schedule inspection failed", error);
    return {
      ok: false as const,
      error: "The inspection could not be scheduled. Please try again, or contact support if this continues.",
    };
  }

  revalidatePath("/move-outs");
  revalidatePath("/dashboard/org/move-outs");
  revalidatePath(`/dashboard/org/move-outs/${encodePublicId(noticeId, "move-out-notice")}`);
  revalidatePath("/dashboard/org");
  revalidatePath("/dashboard/org/inspections");
  revalidatePath("/dashboard/org/notifications");
  revalidatePath("/dashboard/caretaker/inspections");
  revalidatePath("/dashboard/tenant/inspections");
  revalidatePath("/dashboard/tenant/notices");
  return { ok: true as const };
}

export async function closeMoveOutAction(formData: FormData) {
  "use server";

  const session = await requireManagementAccess();
  const noticeId = String(formData.get("noticeId") ?? "").trim();

  if (!noticeId) {
    return { ok: false as const, error: "Move-out notice is required." };
  }

  try {
  await prisma.$transaction((tx) => closeMoveOut(tx, { noticeId, orgId: session.activeOrgId!, actorUserId: session.userId, form: formData, unitScope: scopedUnitWhere(session.activeOrgId!, session.membershipScope) }), { isolationLevel: "Serializable", timeout: 15000 });
  } catch (error) {
    return {
      ok: false as const,
      error: safeServerActionError(
        "move-outs.closeout",
        error,
        "Could not close this move-out. Refresh the settlement and report, then try again. If it continues, contact support.",
      ),
    };
  }

  revalidatePath("/move-outs");
  revalidatePath("/dashboard/org/move-outs");
  revalidatePath(`/dashboard/org/move-outs/${encodePublicId(noticeId, "move-out-notice")}`);
  revalidatePath("/dashboard/org");
  revalidatePath("/dashboard/org/notifications");
  revalidatePath("/dashboard/org/verify-tenant");
  revalidatePath("/dashboard/org/units");
  revalidatePath("/dashboard/org/properties");
  revalidatePath("/dashboard/org/tenants");
  revalidatePath("/dashboard/tenant");
  revalidatePublicVacancies();
  return { ok: true as const };
}



export async function recordMoveOutRefundAction(form: FormData) {
  const session = await requireManagementAccess();
  const noticeId = String(form.get("noticeId") ?? "").trim();
  const reference = String(form.get("refundReference") ?? "").trim();
  if (!reference || reference.length > 200 || form.get("refundPaid") !== "on") throw new Error("Confirm payment and enter a refund reference (up to 200 characters).");
  const proof = form.get("proof");
  if (!(proof instanceof File) || proof.size <= 0 || proof.size > 2 * 1024 * 1024) throw new Error("Attach refund payment proof (image, up to 2MB).");
  const method = String(form.get("refundMethod") ?? "");
  if (!["CASH", "BANK", "MPESA"].includes(method)) throw new Error("Select the refund payment method.");
  const orgId = session.activeOrgId!;
  const unitScope = scopedUnitWhere(orgId, session.membershipScope);
  const reviewed = form.get("expectedRefundAmount");
  const payment = { noticeId, orgId, reference, method, unitScope, expectedAmount: typeof reviewed === "string" ? reviewed : undefined };
  const { notice } = await refundPaymentContext(prisma, payment);
  const proofAssetId = await saveRefundProof(proof, { noticeId, orgId, unitId: notice.lease.unitId, actorUserId: session.userId });
  try {
    await prisma.$transaction(tx => recordMoveOutRefund(tx, { ...payment, actorUserId: session.userId, proofAssetId }), { isolationLevel: "Serializable" });
  } catch (error) {
    // An ambiguous commit may already reference this asset. Keep the evidence in that case.
    await prisma.asset.updateMany({
      where: { id: proofAssetId, orgId, deletedAt: null, unitId: notice.lease.unitId,
        unit: { leases: { none: { moveOutNotices: { some: { closeout: { path: ["refundProofAssetId"], equals: proofAssetId } } } } } } },
      data: { deletedAt: new Date() },
    }).catch(() => {});
    throw error;
  }
  revalidatePath("/move-outs");
  revalidatePath("/dashboard/org/move-outs");
  revalidatePath(`/dashboard/org/move-outs/${encodePublicId(noticeId, "move-out-notice")}`);
  revalidatePath("/dashboard/tenant/notices");
}

export async function releaseMoveOutUnitAction(form: FormData) {
  const session = await requireManagementAccess();
  const noticeId = String(form.get("noticeId") ?? "").trim();
  if (form.get("readyConfirmed") !== "on") throw new Error("Confirm repairs and cleaning are complete.");
  await prisma.$transaction(async tx => {
    const notice = await tx.moveOutNotice.findFirst({ where: { id: String(form.get("noticeId") ?? ""), status: "CLOSED", lease: { orgId: session.activeOrgId!, unit: scopedUnitWhere(session.activeOrgId!, session.membershipScope) } }, include: { lease: true } });
    if (!notice) throw new Error("Closed move-out not found.");
    if (await tx.lease.findFirst({ where: { unitId: notice.lease.unitId, status: { in: ["ACTIVE", "PENDING"] }, deletedAt: null } })) throw new Error("Unit has another active or pending lease.");
    const changed = await tx.unit.updateMany({ where: { id: notice.lease.unitId, status: "UNDER_MAINTENANCE" }, data: { status: "VACANT" } });
    if (changed.count !== 1) throw new Error("Unit is no longer awaiting maintenance.");
    await tx.auditLog.create({ data: { orgId: session.activeOrgId!, actorUserId: session.userId, action: "MOVE_OUT_UNIT_READY", entityType: "Unit", entityId: notice.lease.unitId, metadata: { noticeId: notice.id } } });
  }, { isolationLevel: "Serializable" });
  revalidatePath("/move-outs");
  revalidatePath("/dashboard/org/move-outs");
  revalidatePath(`/dashboard/org/move-outs/${encodePublicId(noticeId, "move-out-notice")}`);
  revalidatePath("/dashboard/org/units");
  revalidatePublicVacancies();
}
