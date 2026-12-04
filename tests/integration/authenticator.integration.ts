import assert from "node:assert/strict";
import test from "node:test";
import { configureTestDatabase } from "./database-safety";

const databaseUrl = configureTestDatabase();

test("authenticator recovery and TOTP counters are consumed once under the session lock", {
  skip: databaseUrl ? false : "TEST_DATABASE_URL is not configured",
}, async () => {
  const [{ prisma }, { consumeAuthenticatorCode }, { encryptSecret }, { recoveryCodeHash }, { Prisma }] = await Promise.all([
    import("../../apps/web/src/lib/prisma"),
    import("../../apps/web/src/lib/auth/authenticator"),
    import("../../apps/web/src/lib/crypto/secrets"),
    import("../../apps/web/src/lib/auth/authenticator-code"),
    import("@prisma/client"),
  ]);
  const recovery = "abcdef-012345-6789ab-cdef01";
  const user = await prisma.user.create({ data: {
    fullName: "Authenticator test",
    passwordHash: "test-only",
    authenticator: { create: {
      secretCiphertext: encryptSecret("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")!,
      lastCounter: BigInt(0),
      recoveryCodeHashes: [recoveryCodeHash(recovery)!],
    } },
  } });
  async function consume(code: string, now?: number) {
    return prisma.$transaction(async tx => {
      await tx.$queryRaw(Prisma.sql`select 1::int from pg_advisory_xact_lock(hashtext(${user.id}))`);
      const credential = await tx.userAuthenticator.findUniqueOrThrow({ where: { userId: user.id } });
      return consumeAuthenticatorCode(tx, credential, code, now);
    });
  }
  try {
    assert.deepEqual((await Promise.all([consume(recovery), consume(recovery)])).sort(), [false, true]);
    assert.deepEqual((await Promise.all([consume("287082", 59_000), consume("287082", 59_000)])).sort(), [false, true]);
    assert.equal(await consume("000000", 59_000), false);
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});
