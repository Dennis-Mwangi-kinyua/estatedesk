import type { Prisma } from "@prisma/client";

export async function lockAccount(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT 1::int FROM pg_advisory_xact_lock(hashtext(${userId}))`;
}
