import { TODAY_PATHS } from "@/features/today/paths";
import { requirePlatformRole } from "@/lib/permissions/guards";
import { TodayView, type TodayPageProps } from "@/features/today/today-page";

export const metadata = { title: "Today" };

export default async function TodayPage(props: TodayPageProps) {
  const session = await requirePlatformRole(["SUPER_ADMIN", "PLATFORM_ADMIN"]);
  return <TodayView {...props} pathname={TODAY_PATHS.platform} session={{
    ...session, activeOrgId: null, activeOrgRole: null, membershipScope: null,
    orgFeatures: undefined, orgRolePolicy: undefined, grantedPermissions: undefined,
  }} />;
}
