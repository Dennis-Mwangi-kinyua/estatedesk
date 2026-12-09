import { requirePlatformRole } from "@/lib/permissions/guards";
import { organizationRoleChoices } from "@/features/platform-users/change-membership-role";
import { OrganizationRoleForm } from "./_components/organization-role-form";
import { getNotice } from "./_lib/helpers";
import { getPlatformUserDetails } from "./_lib/queries";
import type { PlatformUserDetailsPageProps } from "./_lib/types";
import { UserDetailWorkspace } from "./_components/user-detail-workspace";

export const dynamic = "force-dynamic";

export default async function PlatformUserDetailsPage({ params, searchParams }: PlatformUserDetailsPageProps) {
  const { id } = await params;
  const paramsValue = await searchParams;
  const actor = await requirePlatformRole(["PLATFORM_ADMIN", "SUPER_ADMIN"]);
  const details = await getPlatformUserDetails(id);
  const notice = getNotice(paramsValue);

  const { user } = details;
  const memberships = user.memberships.filter(m => !m.deactivatedAt && !m.employmentEndedAt && m.org.status === "ACTIVE" && !m.org.deletedAt).map(m => ({
    value: `${m.id}:${m.role}`,
    label: `${m.org.name} · ${m.role} · ${m.scopeType === "ORG" ? "Organization-wide" : `${m.scopeType} ${m.scopeId}`}`,
  }));
  return <>
    <UserDetailWorkspace details={details} notice={notice} />
    {actor.platformRole === "SUPER_ADMIN" && actor.userId !== user.id && !user.isRootSuperAdmin && user.status === "ACTIVE" &&
      <OrganizationRoleForm userId={user.id} memberships={memberships} roles={organizationRoleChoices} />}
  </>;
}
