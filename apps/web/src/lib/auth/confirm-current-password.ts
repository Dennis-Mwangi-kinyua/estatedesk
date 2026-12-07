import "server-only";

import { verifyLoginPassword } from "@/lib/auth/verify-login-password";
import { checkRateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";

export class CurrentPasswordError extends Error {}

export async function confirmCurrentPassword(userId: string, password: FormDataEntryValue | null) {
  if (typeof password !== "string" || !password || password.length > 1024) {
    throw new CurrentPasswordError("Enter your current account password.");
  }

  const limit = await checkRateLimit({ key: `confirm-current-password:${userId}`, limit: 5, windowMs: 15 * 60_000 });
  if (!limit.allowed) {
    throw new CurrentPasswordError("Too many password attempts. Wait a few minutes and try again.");
  }

  const account = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null, status: "ACTIVE" },
    select: { passwordHash: true },
  });
  if (!await verifyLoginPassword(password, account?.passwordHash)) {
    throw new CurrentPasswordError("Your current account password is incorrect.");
  }
}
