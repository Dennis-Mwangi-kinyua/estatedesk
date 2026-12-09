import { activeNavigationHref } from "@/lib/navigation/workspace-navigation";
import { useWorkspaceAccess } from "@/components/navigation/workspace-link";
import { canDiscoverWorkspaceHref } from "@/lib/permissions/workspace-access";
import { usePathname } from "next/navigation";
import { WorkspaceMobileDock } from "@/components/navigation/workspace-mobile-dock";
import { getTenantSidebarLinks } from "./tenant-sidebar-links";

export function TenantMobileNav({ hasActiveLease, hasVisitorAccess = false, onMenuClick, menuOpen = false }: { hasActiveLease: boolean; hasVisitorAccess?: boolean; onMenuClick: () => void; menuOpen?: boolean }) {
  const access = useWorkspaceAccess();
  const pathname = usePathname();
  const order = hasActiveLease
    ? ["/dashboard/tenant", "/dashboard/tenant/payments", "/dashboard/tenant/issues", "/dashboard/tenant/profile"]
    : ["/dashboard/tenant", "/dashboard/tenant/history", "/dashboard/tenant/profile"];
  const links = getTenantSidebarLinks(hasActiveLease, hasVisitorAccess)
    .filter(item => order.includes(item.href) && (!access || canDiscoverWorkspaceHref(access, item.href)))
    .sort((a, b) => order.indexOf(a.href) - order.indexOf(b.href));

  return (
    <WorkspaceMobileDock
      label="Tenant quick navigation"
      menuLabel="Open tenant navigation"
      links={links.map(({ href, label }) => ({ href, label: label === "Overview" ? "Home" : label === "Maintenance & repairs" ? "Repairs" : label }))}
      activeHref={activeNavigationHref(pathname, links)}
      menuOpen={menuOpen}
      onMenuClick={onMenuClick}
    />
  );
}
