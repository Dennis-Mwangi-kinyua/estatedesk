import "server-only";

import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hashOpaqueToken } from "@/lib/crypto/tokens";
import { lockAccount } from "@/lib/auth/account-lock";
import { accountLoginUrl } from "@/lib/notifications/account-login-url";

export const RESET_WINDOW_MS = 60 * 60 * 1000;
// Pending links cannot be redeemed while the email provider is handling delivery.
const PENDING_DELIVERY_EXPIRY = new Date(0);
const DELIVERY_LEASE_MS = 5 * 60 * 1000;

export async function deliverResetLink(
  userId: string,
  email: string,
  send: (message: { to: string; resetUrl: string }) => Promise<void>,
) {
  const token = randomBytes(32).toString("hex");
  const resetUrl = new URL("/reset-password", accountLoginUrl());
  resetUrl.searchParams.set("token", token);
  const accountTokens = { OR: [{ userId }, { userId: null, email }] };

  const pending = await prisma.$transaction(async tx => {
    await lockAccount(tx, userId);
    const account = await tx.user.findFirst({
      where: { id: userId, email, deletedAt: null, status: "ACTIVE" },
      select: { id: true },
    });
    if (!account) return null;

    const pendingDelivery = { userId, expiresAt: PENDING_DELIVERY_EXPIRY };
    const staleBefore = new Date(Date.now() - DELIVERY_LEASE_MS);
    const inFlight = await tx.passwordResetToken.findFirst({
      where: { ...pendingDelivery, createdAt: { gt: staleBefore } },
      select: { id: true },
    });
    if (inFlight) return null;

    await tx.passwordResetToken.deleteMany({
      where: { ...pendingDelivery, createdAt: { lte: staleBefore } },
    });
    return tx.passwordResetToken.create({
      data: { userId, email, token: hashOpaqueToken(token, "password-reset"), expiresAt: PENDING_DELIVERY_EXPIRY },
      select: { id: true },
    });
  });
  if (!pending) return;

  try {
    await send({ to: email, resetUrl: resetUrl.toString() });
  } catch {
    console.warn("Password reset email delivery failed.");
    await prisma.passwordResetToken.deleteMany({ where: { id: pending.id, expiresAt: PENDING_DELIVERY_EXPIRY } });
    return;
  }

  await prisma.$transaction(async tx => {
    await lockAccount(tx, userId);
    const activated = await tx.passwordResetToken.updateMany({
      where: { id: pending.id, expiresAt: PENDING_DELIVERY_EXPIRY },
      data: { expiresAt: new Date(Date.now() + RESET_WINDOW_MS) },
    });
    if (activated.count === 0) return;
    await tx.passwordResetToken.deleteMany({
      where: { ...accountTokens, id: { not: pending.id }, usedAt: null },
    });
  });
}
