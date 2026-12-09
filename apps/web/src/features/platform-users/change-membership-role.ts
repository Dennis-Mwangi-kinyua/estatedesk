import "server-only";
import { OrgRole, Prisma } from "@prisma/client";
import { compare } from "bcryptjs";
import { z } from "zod";
import type { AppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

export const organizationRoleChoices = Object.values(OrgRole);

const inputSchema = z.object({
  userId: z.string().min(1).max(120),
  membership: z.string().max(160).regex(/^[a-z0-9_-]+:[A-Z_]+$/i),
  role: z.enum(OrgRole),
  currentPassword: z.string().min(1).max(1024),
});

export class MembershipRoleError extends Error {}

export async function changeMembershipRole(actor: AppSession, form: FormData) {
  if (actor.platformRole !== "SUPER_ADMIN") throw new MembershipRoleError("Super admin access is required.");
  const input = inputSchema.safeParse(Object.fromEntries(form));
  if (!input.success) throw new MembershipRoleError("Choose a membership and a valid role, then enter your current password.");
  const { userId, membership, role, currentPassword } = input.data;
  if (actor.userId === userId) throw new MembershipRoleError("Ask another super admin to change your membership.");
  const limit = await checkRateLimit({ key: `global-membership-role:${actor.userId}`, limit: 12, windowMs: 15 * 60_000 });
  if (!limit.allowed) throw new MembershipRoleError("Too many attempts. Try again later.");
  const actorWhere = { id: actor.userId, platformRole: "SUPER_ADMIN" as const, status: "ACTIVE" as const, deletedAt: null };
  const admin = await prisma.user.findFirst({ where: actorWhere, select: { passwordHash: true } });
  if (!admin || !await compare(currentPassword, admin.passwordHash)) throw new MembershipRoleError("The current password is incorrect.");

  const [membershipId, expectedRole] = membership.split(":");
  try {
    return await prisma.$transaction(async tx => {
      const stillAuthorized = await tx.user.count({ where: { ...actorWhere, passwordHash: admin.passwordHash } });
      if (!stillAuthorized) throw new MembershipRoleError("Your authorization changed. Sign in again.");
      const current = await tx.membership.findFirst({
        where: {
          id: membershipId, userId, deactivatedAt: null, employmentEndedAt: null,
          org: { status: "ACTIVE", deletedAt: null },
          user: { status: "ACTIVE", deletedAt: null, isRootSuperAdmin: false },
        },
      });
      if (!current || current.role !== expectedRole) throw new MembershipRoleError("The membership changed or is unavailable. Refresh and try again.");
      if (current.role === role) return "This membership already has the selected role.";

      const { orgId, scopeType, scopeId } = current;
      if (role === "ADMIN" && scopeType !== "ORG") throw new MembershipRoleError("An organization admin requires an organization-wide membership.");
      if (current.role === "ADMIN" && scopeType === "ORG") {
        const otherAdmin = await tx.membership.findFirst({
          where: { orgId, id: { not: current.id }, userId: { not: userId }, role: "ADMIN", scopeType: "ORG", deactivatedAt: null, employmentEndedAt: null, user: { status: "ACTIVE", deletedAt: null } },
          select: { id: true },
        });
        if (!otherAdmin) throw new MembershipRoleError("Assign another active organization admin before changing this role.");
      }
      const duplicate = await tx.membership.findFirst({ where: { orgId, userId, role, scopeType, scopeId }, select: { id: true } });
      if (duplicate) throw new MembershipRoleError("This role already exists for the user at this scope. Review their memberships first.");
      if (role === "TENANT" && !await tx.tenant.findFirst({ where: { orgId, userId, status: "ACTIVE", deletedAt: null, archivedAt: null }, select: { id: true } })) {
        throw new MembershipRoleError("Link an active tenant profile in this organization before assigning Tenant.");
      }
      if (role === "LANDLORD" && !await tx.landlordProfile.findFirst({ where: { orgId, userId, isActive: true, deletedAt: null }, select: { id: true } })) {
        throw new MembershipRoleError("Link an active landlord profile in this organization before assigning Landlord.");
      }
      await tx.membership.update({ where: { id: current.id }, data: { role, grantedPermissions: [] } });
      await tx.userSession.deleteMany({ where: { userId, activeMembershipId: current.id } });
      await tx.auditLog.create({
        data: {
          orgId, actorUserId: actor.userId, action: "PLATFORM_MEMBERSHIP_ROLE_CHANGED", entityType: "Membership", entityId: current.id,
          beforeState: { role: current.role, grantedPermissions: current.grantedPermissions },
          afterState: { role, grantedPermissions: [] },
          metadata: { userId, scopeType, scopeId },
        },
      });
      await tx.notification.create({
        data: {
          orgId, userId, type: "GENERAL", channel: "IN_APP", status: "SENT", sentAt: new Date(),
          title: "Your organization role changed",
          message: `Your role changed from ${current.role.toLowerCase()} to ${role.toLowerCase()}. Sign in to open your updated workspace.`,
        },
      });
      return "Organization role updated. Sessions using this membership must sign in again.";
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
      throw new MembershipRoleError("Memberships changed while you were editing. Refresh and try again.");
    }
    throw error;
  }
}
