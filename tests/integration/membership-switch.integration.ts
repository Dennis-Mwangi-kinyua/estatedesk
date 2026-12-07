import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { build } from "esbuild";
import { hash } from "bcryptjs";
import { configureTestDatabase } from "./database-safety";
const url = configureTestDatabase();

test("login, membership switching, and renewal respect active access and expiry", { skip: !url }, async () => {
  const [{ prisma }, { createSessionCookieValue }, { hashOpaqueToken }] = await Promise.all([import("../../apps/web/src/lib/prisma"), import("../../apps/web/src/lib/auth/cookies"), import("../../apps/web/src/lib/crypto/tokens")]);
  const org = await prisma.organization.create({ data: { name: "Switch test", slug: `switch-${Date.now()}` } });
  const password = "auth-integration-fixture";
  const email = `switch-${randomBytes(8).toString("hex")}@example.com`;
  const user = await prisma.user.create({ data: {
    email, fullName: "Switch account", passwordHash: await hash(password, 4), status: "ACTIVE", termsAcceptedAt: new Date(),
  } });
  const outsider = await prisma.user.create({ data: { fullName: "Other switch account", passwordHash: "not-a-password" } });
  const own = await prisma.membership.create({ data: { orgId: org.id, userId: user.id, role: "OFFICE" } });
  const blocked = await prisma.membership.create({ data: { orgId: org.id, userId: user.id, role: "MANAGER", deactivatedAt: new Date(), createdAt: new Date(Date.now() + 60000) } });
  const foreign = await prisma.membership.create({ data: { orgId: org.id, userId: outsider.id, role: "ADMIN" } });
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashOpaqueToken(token, "session");
  await prisma.userSession.create({ data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 60000) } });
  let cookieExpiry: Date | undefined;
  const global = globalThis as typeof globalThis & { switchTestCookies?: object };
  global.switchTestCookies = { get: () => ({ value: createSessionCookieValue(token) }), set: (_name: string, _value: string, options: { expires?: Date }) => { cookieExpiry = options.expires; }, delete: () => {} };
  try {
    const bundle = await build({ stdin: {
      contents: 'export { switchActiveMembership, renewUserSession } from "./apps/web/src/lib/auth/session"; export { signInWithPassword } from "./apps/web/src/lib/auth/sign-in";',
      resolveDir: process.cwd(),
    }, bundle: true, write: false, platform: "node", format: "cjs", packages: "external", tsconfig: "apps/web/tsconfig.json", plugins: [{ name: "request-context", setup(b) {
      b.onResolve({ filter: /^next\/(headers|navigation)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      b.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ contents: args.path === "next/navigation" ? 'export const redirect = () => { throw new Error("NEXT_REDIRECT"); };' : 'export const cookies = async () => globalThis.switchTestCookies; export const headers = async () => new Headers();', loader: "js" }));
    } }] });
    const module = { exports: {} as { switchActiveMembership: (id: string) => Promise<void>; renewUserSession: (id: string) => Promise<boolean>; signInWithPassword: typeof import("../../apps/web/src/lib/auth/sign-in").signInWithPassword } };
    new Function("require", "module", "exports", bundle.outputFiles[0].text)(createRequire(path.resolve("package.json")), module, module.exports);
    await assert.rejects(module.exports.switchActiveMembership(foreign.id), /not found/i);
    await assert.rejects(module.exports.switchActiveMembership(blocked.id), /not found/i);
    await module.exports.switchActiveMembership(own.id);
    assert.equal((await prisma.userSession.findUniqueOrThrow({ where: { tokenHash } })).activeMembershipId, own.id);
    assert.equal(await module.exports.renewUserSession(outsider.id), false);
    assert.equal(await module.exports.renewUserSession(user.id), true);
    const renewed = await prisma.userSession.findUniqueOrThrow({ where: { tokenHash } });
    assert.deepEqual(cookieExpiry, renewed.expiresAt);
    assert.ok(renewed.expiresAt.getTime() > Date.now() + 29 * 86_400_000);
    cookieExpiry = undefined;
    assert.equal(await module.exports.renewUserSession(user.id), true);
    assert.deepEqual(cookieExpiry, renewed.expiresAt, "Retry reissues the renewed cookie from the stored expiry");
    await prisma.userSession.update({ where: { tokenHash }, data: { expiresAt: new Date(0) } });
    assert.equal(await module.exports.renewUserSession(user.id), false);
    await assert.rejects(module.exports.switchActiveMembership(own.id), /NEXT_REDIRECT/);

    const signIn = new FormData();
    signIn.set("email", email);
    signIn.set("password", password);
    const result = await module.exports.signInWithPassword(signIn);
    assert.ok(result.success, "The active membership should allow sign-in");
    assert.equal(result.redirectTo, "/dashboard/org/tenants");
    assert.equal((await prisma.userSession.findFirstOrThrow({ where: { userId: user.id } })).activeMembershipId, own.id);
  } finally {
    delete global.switchTestCookies;
    await prisma.organization.delete({ where: { id: org.id } });
    await prisma.auditLog.deleteMany({ where: { actorUserId: user.id, action: "ACCOUNT_SIGNED_IN" } });
    await prisma.user.deleteMany({ where: { id: { in: [user.id, outsider.id] } } });
    await prisma.$disconnect();
  }
});
