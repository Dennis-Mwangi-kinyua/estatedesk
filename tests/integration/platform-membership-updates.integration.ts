import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { hash } from "bcryptjs";
import type { AppSession } from "../../apps/web/src/lib/auth/session";
import { configureTestDatabase } from "./database-safety";

const databaseUrl = configureTestDatabase();

test("global membership changes require a super admin, preserve scope and revoke only affected sessions", { skip: !databaseUrl }, async () => {
  const { prisma } = await import("../../apps/web/src/lib/prisma");
  const { changeMembershipRole } = await import("../../apps/web/src/features/platform-users/change-membership-role");
  const { markProductUpdatesRead, unreadProductUpdates } = await import("../../apps/web/src/features/updates/service");
  const suffix = randomUUID();
  const currentPassword = "Integration admin password";
  const passwordHash = await hash(currentPassword, 4);
  const admin = await prisma.user.create({ data: { fullName: "Test super admin", platformRole: "SUPER_ADMIN", passwordHash } });
  const user = await prisma.user.create({ data: { fullName: "Test member", passwordHash } });
  const org = await prisma.organization.create({ data: { name: "Role test", slug: `role-test-${suffix}` } });
  const otherOrg = await prisma.organization.create({ data: { name: "Other role test", slug: `other-role-test-${suffix}` } });
  const actor: AppSession = {
    userId: admin.id, fullName: admin.fullName, email: null, platformRole: "SUPER_ADMIN",
    activeOrgId: null, activeOrgRole: null, mustChangePassword: false, requiresTermsAcceptance: false, membershipScope: null,
  };

  try {
    const membership = await prisma.membership.create({ data: { userId: user.id, orgId: org.id, role: "ACCOUNTANT", grantedPermissions: ["org.users.manage"] } });
    const other = await prisma.membership.create({ data: { userId: user.id, orgId: otherOrg.id, role: "LANDLORD" } });
    const session = async (activeMembershipId: string) => prisma.userSession.create({ data: { userId: user.id, activeMembershipId, tokenHash: randomUUID(), expiresAt: new Date(Date.now() + 60_000) } });
    const changedSession = await session(membership.id);
    const unaffectedSession = await session(other.id);

    const form = new FormData();
    form.set("userId", user.id);
    form.set("membership", `${membership.id}:ACCOUNTANT`);
    form.set("role", "CARETAKER");
    form.set("currentPassword", currentPassword);
    await assert.rejects(changeMembershipRole({ ...actor, platformRole: "PLATFORM_ADMIN" }, form), /Super admin/);
    form.set("role", "TENANT");
    await assert.rejects(changeMembershipRole(actor, form), /active tenant profile/);
    form.set("role", "CARETAKER");
    await changeMembershipRole(actor, form);
    await assert.rejects(changeMembershipRole(actor, form), /changed or is unavailable/);

    const row = await prisma.membership.findUniqueOrThrow({ where: { id: membership.id } });
    assert.deepEqual([row.role, row.scopeType, row.scopeId, row.grantedPermissions], ["CARETAKER", "ORG", "ORG_SCOPE", []]);
    assert.equal(await prisma.userSession.count({ where: { id: changedSession.id } }), 0);
    assert.equal(await prisma.userSession.count({ where: { id: unaffectedSession.id } }), 1);
    assert.equal(await prisma.auditLog.count({ where: { action: "PLATFORM_MEMBERSHIP_ROLE_CHANGED", entityId: row.id, actorUserId: admin.id } }), 1);
    assert.equal(await prisma.notification.count({ where: { orgId: org.id, userId: user.id, title: "Your organization role changed" } }), 1);

    const globalNotice = "2026-12-09-app-experience";
    const adminNotice = "2026-12-09-global-membership-role";
    assert.ok((await unreadProductUpdates(user.id)).some(update => update.id === globalNotice));
    assert.ok((await unreadProductUpdates(admin.id)).some(update => update.id === adminNotice));
    await markProductUpdatesRead(user.id, [globalNotice, adminNotice]);
    assert.deepEqual(await prisma.productUpdateRead.findMany({ where: { userId: user.id }, select: { updateId: true } }), [{ updateId: globalNotice }]);
    assert.ok(!(await unreadProductUpdates(user.id)).some(update => update.id === globalNotice));
  } finally {
    await prisma.organization.deleteMany({ where: { id: { in: [org.id, otherOrg.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [admin.id, user.id] } } });
    await prisma.$disconnect();
  }
});
