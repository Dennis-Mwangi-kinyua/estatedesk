import "server-only";
import { prisma } from "@/lib/prisma";
import { LEGACY_PRODUCT_UPDATES_DISMISSAL, unreadUpdates, updatesForAudiences, type ProductUpdate } from "./catalog";

async function updatesForUser(userId: string): Promise<ProductUpdate[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId, status: "ACTIVE", deletedAt: null },
    select: {
      platformRole: true,
      serviceProvider: { select: { status: true } },
      memberships: {
        where: { deactivatedAt: null, employmentEndedAt: null, org: { deletedAt: null, status: "ACTIVE" } },
        select: { role: true },
      },
    },
  });
  if (!user) return [];
  const audiences = new Set<string>([user.platformRole, ...user.memberships.map(membership => membership.role)]);
  if (user.serviceProvider && ["ACTIVE", "FLAGGED"].includes(user.serviceProvider.status)) audiences.add("PROVIDER");
  return updatesForAudiences(audiences);
}

export async function unreadProductUpdates(userId: string) {
  const relevant = await updatesForUser(userId);
  if (!relevant.length) return [];
  const reads = await prisma.productUpdateRead.findMany({
    where: { userId, updateId: { in: [LEGACY_PRODUCT_UPDATES_DISMISSAL, ...relevant.map(update => update.id)] } },
    select: { updateId: true },
  });
  return unreadUpdates(relevant, reads.map(read => read.updateId)).slice(0, 50)
    .map(({ id, date, title, description }) => ({ id, date, title, description }));
}

export async function markProductUpdatesRead(userId: string, ids: string[]) {
  const requested = new Set(ids);
  const relevant = await updatesForUser(userId);
  const data = relevant.filter(update => requested.has(update.id)).map(update => ({ userId, updateId: update.id }));
  if (data.length) await prisma.productUpdateRead.createMany({ data, skipDuplicates: true });
}
