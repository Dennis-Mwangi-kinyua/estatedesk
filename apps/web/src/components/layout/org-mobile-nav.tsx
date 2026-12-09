import { activeNavigationHref } from "@/lib/navigation/workspace-navigation";
import { usePathname } from "next/navigation";
import { WorkspaceMobileDock } from "@/components/navigation/workspace-mobile-dock";
import { useWorkspaceAccess } from "@/components/navigation/workspace-link";
import { canDiscoverWorkspaceHref } from "@/lib/permissions/workspace-access";
import { SIDEBAR_LINKS, type OrgRole } from "./org-sidebar-links";

const PRIORITY: Record<OrgRole, readonly string[]> = {
  ADMIN: ["/dashboard/org", "/dashboard/org/properties", "/dashboard/org/tenants", "/dashboard/org/payments"],
  MANAGER: ["/dashboard/org", "/dashboard/org/properties", "/dashboard/org/tenants", "/dashboard/org/payments"],
  OFFICE: ["/dashboard/org/tenants", "/dashboard/org/payments", "/dashboard/org/issues", "/dashboard/org/notifications"],
  ACCOUNTANT: ["/dashboard/org/accounting", "/dashboard/org/payments", "/dashboard/org/accounting/requests", "/dashboard/org/reports"],
  CARETAKER: ["/dashboard/caretaker/today"],
  TENANT: ["/dashboard/tenant"],
  SECURITY: ["/dashboard/gate", "/dashboard/security"],
};

export function OrgMobileNav({
  role,
  menuOpen = false,
  onMenuClick,
}: {
  role: OrgRole;
  menuOpen?: boolean;
  onMenuClick: () => void;
}) {
  const pathname = usePathname();
  const access = useWorkspaceAccess();
  const links = SIDEBAR_LINKS
    .filter(item => PRIORITY[role].includes(item.href))
    .filter(item => access ? canDiscoverWorkspaceHref(access, item.href) : item.roles.includes(role))
    .sort((a, b) => PRIORITY[role].indexOf(a.href) - PRIORITY[role].indexOf(b.href));

  const activeHref = activeNavigationHref(pathname, links);

  return (
    <WorkspaceMobileDock
      className="org-mobile-dock"
      label="Organisation quick navigation"
      menuLabel="Open organisation navigation"
      links={links.map(({ href, label }) => ({ href, label: label === "Overview" ? "Home" : label === "Accounting requests" ? "Requests" : label }))}
      activeHref={activeHref}
      menuOpen={menuOpen}
      onMenuClick={onMenuClick}
    />
  );
}
