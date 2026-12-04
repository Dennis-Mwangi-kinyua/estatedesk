"use server";

import { Prisma } from "@prisma/client";
import { z } from "zod";
import { consumeAuthenticatorCode } from "@/lib/auth/authenticator";
import { createAuthenticatorSecret, createRecoveryCodes, matchAuthenticatorCounter, recoveryCodeHash } from "@/lib/auth/authenticator-code";
import { getCurrentSessionId, requireUserSession } from "@/lib/auth/session";
import { verifyLoginPassword } from "@/lib/auth/verify-login-password";
import { decryptSecret, encryptSecret, isEncryptedSecret } from "@/lib/crypto/secrets";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

type State = { error?: string; setup?: { secret: string; token: string }; recoveryCodes?: string[]; disabled?: boolean };
const setupSchema = z.object({
  userId: z.string(),
  sessionId: z.string(),
  version: z.string(),
  secret: z.string().regex(/^[A-Z2-7]{32}$/),
  expiresAt: z.number(),
});

function readSetupToken(token: string) {
  if (!isEncryptedSecret(token) || token.length > 2048) return null;
  try {
    const parsed = setupSchema.safeParse(JSON.parse(decryptSecret(token) ?? "null"));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function authenticatorAction(_state: State, form: FormData): Promise<State> {
  const session = await requireUserSession();
  const sessionId = await getCurrentSessionId();
  const action = form.get("intent");
  if (!sessionId) return { error: "Sign in again to change your authenticator." };
  if (!process.env.AUTH_SECRET?.trim()) return { error: "Authenticator setup is unavailable. Contact your administrator." };
  if (!["start", "enable", "disable"].includes(String(action))) return { error: "Invalid authenticator request." };
  const limit = await checkRateLimit({ key: `authenticator-settings:${session.userId}`, limit: 10, windowMs: 900_000 });
  if (!limit.allowed) return { error: "Too many attempts. Try again later." };

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { passwordHash: true, updatedAt: true, authenticator: { select: { userId: true } } },
  });
  if (!user) return { error: "Sign in again to change your authenticator." };

  if (action === "start" || action === "disable") {
    const password = form.get("password");
    if (typeof password !== "string" || password.length > 1024 || !await verifyLoginPassword(password, user.passwordHash)) {
      return { error: "Enter your current password." };
    }
  }

  if (action === "start") {
    if (user.authenticator) return { error: "An authenticator is already enabled." };
    const secret = createAuthenticatorSecret();
    const token = encryptSecret(JSON.stringify({
      userId: session.userId, sessionId, version: user.updatedAt.toISOString(), secret, expiresAt: Date.now() + 600_000,
    }));
    return token ? { setup: { secret, token } } : { error: "Could not start authenticator setup." };
  }

  const code = form.get("code");
  if (typeof code !== "string" || !code.trim() || code.length > 32) return { error: "Enter a valid code." };
  const rawToken = form.get("token");
  const setup = action === "enable" && typeof rawToken === "string" ? readSetupToken(rawToken) : null;
  if (action === "enable" && (!setup || setup.userId !== session.userId || setup.sessionId !== sessionId ||
    setup.version !== user.updatedAt.toISOString() || setup.expiresAt < Date.now())) {
    return { error: "This setup has expired. Start again." };
  }

  const counter = setup ? matchAuthenticatorCounter(setup.secret, code.trim()) : null;
  if (setup && counter === null) return { setup: { secret: setup.secret, token: String(rawToken) }, error: "That authenticator code is invalid." };

  return prisma.$transaction(async tx => {
    await tx.$queryRaw(Prisma.sql`select 1::int from pg_advisory_xact_lock(hashtext(${session.userId}))`);
    const current = await tx.user.findUnique({
      where: { id: session.userId },
      select: { status: true, deletedAt: true, updatedAt: true, authenticator: true },
    });
    const active = await tx.userSession.findFirst({ where: { id: sessionId, userId: session.userId, expiresAt: { gt: new Date() } }, select: { id: true } });
    if (!active || current?.status !== "ACTIVE" || current.deletedAt || current.updatedAt.getTime() !== user.updatedAt.getTime()) {
      return { error: "Your account changed. Reload this page and try again." };
    }

    let recoveryCodes: string[] | undefined;
    if (setup && counter !== null) {
      if (current.authenticator) return { error: "An authenticator is already enabled." };
      const secretCiphertext = encryptSecret(setup.secret);
      if (!secretCiphertext) return { error: "Could not save your authenticator." };
      recoveryCodes = createRecoveryCodes();
      await tx.userAuthenticator.create({
        data: { userId: session.userId, secretCiphertext, lastCounter: counter, recoveryCodeHashes: recoveryCodes.map(value => recoveryCodeHash(value)!) },
      });
    } else {
      if (!current.authenticator || !await consumeAuthenticatorCode(tx, current.authenticator, code.trim())) {
        return { error: "That code is invalid or has already been used." };
      }
      await tx.userAuthenticator.delete({ where: { userId: session.userId } });
    }

    await tx.user.update({ where: { id: session.userId }, data: { twoFactorEnabled: Boolean(setup) } });
    await tx.userSession.deleteMany({ where: { userId: session.userId, id: { not: sessionId } } });
    await tx.auditLog.create({
      data: { actorUserId: session.userId, action: setup ? "AUTHENTICATOR_ENABLED" : "AUTHENTICATOR_DISABLED", entityType: "User", entityId: session.userId },
    });
    return setup ? { recoveryCodes } : { disabled: true };
  });
}
