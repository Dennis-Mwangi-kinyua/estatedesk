"use server";

import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { requireActiveSubscription } from "@/lib/billing/subscription-access";
import { offlineQueueItemSchema } from "./offline-payload";
import { revalidatePath } from "next/cache";
import { safeServerActionError } from "@/lib/errors/server-error-log";
import { prisma } from "@/lib/prisma";
import { getCaretakerAllowedUnitIds } from "@/lib/caretaker/access";
import { requireCaretakerAccess } from "@/lib/permissions/guards";
import { saveImagePayloadAsset } from "@/lib/uploads/image-payload";
import type {
  OfflineInspectionItem,
  OfflineIssueItem,
  OfflineMeterReadingItem,
  OfflineQueueItem,
} from "./offline-queue";

type SyncResult = {
  ok: boolean;
  syncedIds: string[];
  errors: Array<{ id: string; message: string }>;
};

export async function syncOfflineQueueAction(
  items: OfflineQueueItem[],
): Promise<SyncResult> {
  const session = await requireCaretakerAccess();
  const orgId = session.activeOrgId!;
  await requireActiveSubscription(orgId);
  const syncedIds: string[] = [];
  const errors: Array<{ id: string; message: string }> = [];

  const allowedUnitIds = await getCaretakerAllowedUnitIds({
    orgId,
    caretakerUserId: session.userId,
    membershipScope: session.membershipScope,
  });

  for (const submitted of items) {
    try {
      const item = offlineQueueItemSchema.parse(submitted);
      if (item.owner.orgId !== orgId || item.owner.userId !== session.userId) {
        throw new Error("This draft belongs to another workspace.");
      }

      const identity = { orgId, userId: session.userId, clientId: item.id };
      const kind = `caretaker-${item.kind}`;
      const payloadHash = createHash("sha256").update(JSON.stringify(item)).digest("hex");
      const receipt = await prisma.offlineSubmission.findUnique({ where: { orgId_userId_clientId: identity } });
      if (receipt) {
        if (receipt.kind !== kind || receipt.payloadHash !== payloadHash) {
          throw new Error("This draft ID was already used for different content.");
        }
      } else {
        await prisma.$transaction(async tx => {
          await tx.offlineSubmission.create({ data: { ...identity, kind, payloadHash, result: { ok: true } } });
          if (item.kind === "meter_reading") {
            await syncMeterReadingItem({ tx, item, allowedUnitIds, orgId, submittedByUserId: session.userId });
          } else if (item.kind === "inspection") {
            await syncInspectionItem({ tx, item, allowedUnitIds, orgId, userId: session.userId });
          } else {
            await syncIssueItem({ tx, item, allowedUnitIds, orgId, userId: session.userId });
          }
        }, { timeout: 30_000 });
      }
      syncedIds.push(item.id);
    } catch (error) {
      errors.push({
        id: submitted?.id ?? "",
        message: safeServerActionError(
          "syncOfflineQueueAction",
          error,
          "Could not sync this item.",
        ),
      });
    }
  }

  revalidatePath("/dashboard/caretaker/water-bills");
  revalidatePath("/dashboard/caretaker/issues");
  revalidatePath("/dashboard/caretaker/today");

  return {
    ok: errors.length === 0,
    syncedIds,
    errors,
  };
}

async function syncMeterReadingItem({
  tx,
  item,
  allowedUnitIds,
  orgId,
  submittedByUserId,
}: {
  tx: Prisma.TransactionClient;
  item: OfflineMeterReadingItem;
  allowedUnitIds: string[];
  orgId: string;
  submittedByUserId: string;
}) {
  if (!allowedUnitIds.includes(item.unitId)) {
    throw new Error("Unit is outside your assignment scope.");
  }

  const unit = item.leaseId && await tx.unit.findFirst({
    where: {
      id: item.unitId,
      deletedAt: null,
      isActive: true,
      status: "OCCUPIED",
      property: { orgId, deletedAt: null },
      leases: { some: { id: item.leaseId, status: "ACTIVE" } },
    },
    select: { id: true },
  });
  if (!unit) throw new Error("The unit or active lease changed before this reading synced.");

  const existing = await tx.meterReading.findUnique({
    where: {
      unitId_period: {
        unitId: item.unitId,
        period: item.period,
      },
    },
    select: { id: true },
  });

  if (existing) {
    throw new Error("A reading already exists for this unit and period.");
  }

  const unitsUsed = item.currentReading - item.prevReading;
  let photoAssetId: string | undefined;

  if (item.photoPayload) {
    photoAssetId = await saveImagePayloadAsset({
      db: tx,
      payload: item.photoPayload,
      uploadDir: "meters",
      filePrefix: `${item.unitId}-${item.period}`,
      orgId,
      unitId: item.unitId,
      submittedByUserId,
      purpose: "meter_reading_evidence",
      metadata: {
        period: item.period,
      },
    });
  }

  await tx.meterReading.create({
    data: {
      unitId: item.unitId,
      period: item.period,
      prevReading: item.prevReading,
      currentReading: item.currentReading,
      unitsUsed,
      submittedByUserId,
      notes: item.notes ?? null,
      photoAssetId,
    },
  });
}

async function syncIssueItem({
  tx,
  item,
  orgId,
  userId,
  allowedUnitIds,
}: {
  tx: Prisma.TransactionClient;
  item: OfflineIssueItem;
  orgId: string;
  userId: string;
  allowedUnitIds: string[];
}) {
  let propertyId: string | undefined;
  const unitId = item.unitId;

  if (unitId && !allowedUnitIds.includes(unitId)) {
    throw new Error("Unit is outside your assignment scope.");
  }

  if (unitId) {
    const unit = await tx.unit.findFirst({
      where: { id: unitId, deletedAt: null, property: { orgId, deletedAt: null } },
      select: { propertyId: true },
    });
    if (!unit) throw new Error("The assigned unit is no longer available.");
    propertyId = unit.propertyId;
  }

  let photoAssetId: string | undefined;

  if (item.photoPayload) {
    photoAssetId = await saveImagePayloadAsset({
      db: tx,
      payload: item.photoPayload,
      uploadDir: "issues",
      filePrefix: unitId ?? "general",
      orgId,
      unitId,
      submittedByUserId: userId,
      purpose: "issue_evidence",
    });
  }

  await tx.issueTicket.create({
    data: {
      orgId,
      reportedByUserId: userId,
      title: item.title,
      description: item.description,
      priority: item.priority,
      propertyId,
      unitId,
      photoAssetId,
      status: "OPEN",
    },
  });
}

/** Offline inspection logs sync as medium-priority issues until a dedicated store exists. */
async function syncInspectionItem({
  tx,
  item,
  orgId,
  userId,
  allowedUnitIds,
}: {
  tx: Prisma.TransactionClient;
  item: OfflineInspectionItem;
  orgId: string;
  userId: string;
  allowedUnitIds: string[];
}) {
  let propertyId: string | undefined;
  const unitId = item.unitId;

  if (unitId && !allowedUnitIds.includes(unitId)) {
    throw new Error("Unit is outside your assignment scope.");
  }

  if (unitId) {
    const unit = await tx.unit.findFirst({
      where: { id: unitId, deletedAt: null, property: { orgId, deletedAt: null } },
      select: { propertyId: true },
    });
    if (!unit) throw new Error("The assigned unit is no longer available.");
    propertyId = unit.propertyId;
  }

  const roomSummary =
    item.roomStatuses && item.roomStatuses.length > 0
      ? `\nRooms: ${item.roomStatuses.map((r) => `${r.room}=${r.status}`).join(", ")}`
      : "";

  let photoAssetId: string | undefined;
  if (item.photoPayload) {
    photoAssetId = await saveImagePayloadAsset({
      db: tx,
      payload: item.photoPayload,
      uploadDir: "inspections",
      filePrefix: unitId ?? "inspection",
      orgId,
      unitId,
      submittedByUserId: userId,
      purpose: "inspection_evidence",
    });
  }

  await tx.issueTicket.create({
    data: {
      orgId,
      reportedByUserId: userId,
      title: "Offline inspection log",
      description: `${item.notes}${roomSummary}`.trim(),
      priority: "MEDIUM",
      propertyId,
      unitId,
      photoAssetId,
      status: "OPEN",
    },
  });
}