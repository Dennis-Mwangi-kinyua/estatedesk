import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { configureTestDatabase } from "./database-safety";

const url = configureTestDatabase();

test("reset delivery preserves the previous link on failure and activates one link under concurrency", { skip: !url }, async () => {
  const [{ prisma }, { deliverResetLink }, { hashOpaqueToken }, { redeemPasswordLink }] = await Promise.all([
    import("../../apps/web/src/lib/prisma"),
    import("../../apps/web/src/lib/auth/deliver-reset-link"),
    import("../../apps/web/src/lib/crypto/tokens"),
    import("../../apps/web/src/lib/auth/redeem-password-link"),
  ]);
  const email = `reset-${randomUUID()}@example.com`;
  const user = await prisma.user.create({ data: { email, fullName: "Reset fixture", status: "ACTIVE", passwordHash: "fixture" } });
  const oldToken = randomUUID();
  await prisma.passwordResetToken.create({
    data: { email, token: oldToken, expiresAt: new Date(Date.now() + 60_000) },
  });
  try {
    await deliverResetLink(user.id, email, async () => {
      throw new Error("Test email provider failure");
    });
    assert.deepEqual((await prisma.passwordResetToken.findMany({ where: { email } })).map(row => row.token), [oldToken]);

    let delivered = 0;
    let sentToken: string | null = null;
    const { promise: providerStarted, resolve: markStarted } = Promise.withResolvers<void>();
    const { promise: providerAccepted, resolve: accept } = Promise.withResolvers<void>();
    const firstRequest = deliverResetLink(user.id, email, async message => {
      delivered++;
      sentToken = new URL(message.resetUrl).searchParams.get("token");
      markStarted();
      await providerAccepted;
    });
    await Promise.race([providerStarted, firstRequest]);
    try {
      await deliverResetLink(user.id, email, async () => { delivered++; });
      const redeemable = await prisma.passwordResetToken.findMany({ where: { email, usedAt: null, expiresAt: { gt: new Date() } } });
      assert.deepEqual(redeemable.map(row => row.token), [oldToken]);
    } finally {
      accept();
      await firstRequest;
    }

    assert.equal(delivered, 1);
    assert.ok(sentToken);
    const tokens = await prisma.passwordResetToken.findMany({ where: { email } });
    assert.equal(tokens.length, 1);
    assert.equal(tokens[0].token, hashOpaqueToken(sentToken, "password-reset"));
    assert.ok(tokens[0].expiresAt > new Date());

    await prisma.user.update({ where: { id: user.id }, data: { email: `changed-${email}` } });
    await assert.rejects(
      prisma.$transaction(tx => redeemPasswordLink(tx, {
        tokenId: tokens[0].id, userId: user.id, email, passwordHash: "replacement",
      })),
      { code: "P2025" },
    );
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).passwordHash, "fixture");
  } finally {
    await prisma.passwordResetToken.deleteMany({ where: { email } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});
