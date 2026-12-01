import type { Prisma } from "@prisma/client";

export function latestMoveOutSettlementReport(db: Pick<Prisma.TransactionClient, "auditLog">, orgId: string, noticeId: string) {
  return db.auditLog.findFirst({
    where: {
      orgId, entityType: "MoveOutNotice", entityId: noticeId, action: "MOVE_OUT_REPORT_GENERATED",
      createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, metadata: true },
  });
}
