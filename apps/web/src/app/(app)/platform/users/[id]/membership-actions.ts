"use server";

import { revalidatePath } from "next/cache";
import { requirePlatformRole } from "@/lib/permissions/guards";
import { changeMembershipRole, MembershipRoleError } from "@/features/platform-users/change-membership-role";

export async function updateOrganizationMembership(_state: { error?: string; message?: string }, form: FormData): Promise<{ error?: string; message?: string }> {
  const actor = await requirePlatformRole(["SUPER_ADMIN"]);
  try {
    const message = await changeMembershipRole(actor, form);
    revalidatePath("/platform/users/[id]", "page");
    revalidatePath("/platform/users");
    return { message };
  } catch (error) {
    if (error instanceof MembershipRoleError) return { error: error.message };
    console.error("[Platform membership] role update failed", error);
    return { error: "Could not change this organization role." };
  }
}
