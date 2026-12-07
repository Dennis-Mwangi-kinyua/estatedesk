"use server";

import { lockAccount } from "@/lib/auth/account-lock";
import { confirmCurrentPassword } from "@/lib/auth/confirm-current-password";
import { activeMembershipFilter } from "@/lib/auth/active-membership";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireOrgPermission } from "@/lib/permissions/guards";
import { isStaffRole } from "@/features/staff/constants/role-meta";
import { requireCurrentOrgId } from "@/lib/auth/org";
import { isSupportedCurrency } from "@/lib/currencies";

export async function updateMembership(memberId: string, formData: FormData) {
  const session = await requireOrgPermission("org.users.manage");
  const orgId = await requireCurrentOrgId();

  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const role = String(formData.get("role") ?? "").trim();
  const salaryText = String(formData.get("salaryAmount") ?? "")
    .trim()
    .replace(/,/g, "");
  const salaryAmount = salaryText ? Number(salaryText) : null;
  const salaryCurrency =
    String(formData.get("salaryCurrency") ?? "").trim().toUpperCase() || "KES";
  const educationLevel =
    String(formData.get("educationLevel") ?? "").trim() || null;
  const jobTitle = String(formData.get("jobTitle") ?? "").trim() || null;
  const nationalId = String(formData.get("nationalId") ?? "").trim() || null;
  const emergencyContact =
    String(formData.get("emergencyContact") ?? "").trim() || null;
  const staffProfileNotes =
    String(formData.get("staffProfileNotes") ?? "").trim() || null;

  if (
    salaryText &&
    (salaryAmount === null || !Number.isFinite(salaryAmount) || salaryAmount < 0)
  ) {
    throw new Error("Salary must be a valid positive number.");
  }
  if (!isSupportedCurrency(salaryCurrency)) {
    throw new Error("Select a supported East African or UAE currency.");
  }

  const membership = await prisma.membership.findFirst({
    where: {
      id: memberId,
      orgId,
      ...activeMembershipFilter,
    },
    select: {
      id: true,
      role: true,
      userId: true,
      user: { select: { email: true } },
    },
  });

  if (!membership) {
    throw new Error("Member not found");
  }

  if (!isStaffRole(role)) throw new Error("Choose a valid staff role.");
  if (session.activeOrgRole !== "ADMIN" && (membership.role === "ADMIN" || role !== membership.role)) throw new Error("Only an organisation admin can change staff roles or edit admin accounts.");
  const emailChanged = (email || null) !== membership.user.email;
  if (role !== membership.role || emailChanged) {
    await confirmCurrentPassword(session.userId, formData.get("currentPassword"));
  }

  await prisma.$transaction(async (tx) => {
    if (emailChanged) await lockAccount(tx, membership.userId);
    await tx.user.update({
      where: { id: membership.userId, AND: [{ email: membership.user.email }] },
      data: {
        fullName,
        email: email || null,
        phone: phone || null,
      },
    });

    if (emailChanged) {
      const previousEmail = membership.user.email;
      await tx.passwordResetToken.deleteMany({
        where: { OR: [{ userId: membership.userId }, ...(previousEmail ? [{ userId: null, email: previousEmail }] : [])] },
      });
    }

    await tx.membership.update({
      where: { id: membership.id, role: membership.role, ...activeMembershipFilter },
      data: {
        grantedPermissions: role === membership.role ? undefined : [],
        role: role as
          | "ADMIN"
          | "MANAGER"
          | "OFFICE"
          | "ACCOUNTANT"
          | "CARETAKER"
          | "TENANT",
      },
    });

    await tx.staffProfile.upsert({
      where: {
        membershipId: membership.id,
      },
      create: {
        membershipId: membership.id,
        salaryAmount,
        salaryCurrency,
        educationLevel,
        jobTitle,
        nationalId,
        emergencyContact,
        notes: staffProfileNotes,
      },
      update: {
        salaryAmount,
        salaryCurrency,
        educationLevel,
        jobTitle,
        nationalId,
        emergencyContact,
        notes: staffProfileNotes,
      },
    });
  });

  revalidatePath("/staff");
  revalidatePath(`/staff/${membership.role.toLowerCase()}`);
  revalidatePath(`/staff/${String(role).toLowerCase()}`);
}
