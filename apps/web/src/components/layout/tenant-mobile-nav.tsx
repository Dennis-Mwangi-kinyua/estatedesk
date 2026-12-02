import { useWorkspaceAccess } from "@/components/navigation/workspace-link";
import { canDiscoverWorkspaceHref } from "@/lib/permissions/workspace-access";
import { usePathname } from "next/navigation";
import { WorkspaceIcon } from "@/components/shared/workspace-icon";
import { DeferredLink } from "@/components/navigation/app-links";
import { getTenantSidebarLinks, isTenantActivePath } from "./tenant-sidebar-links";

export function TenantMobileNav({ hasActiveLease, onMenuClick, menuOpen = false }: { hasActiveLease: boolean; onMenuClick: () => void; menuOpen?: boolean }) {
  const access = useWorkspaceAccess();
  const pathname = usePathname();
  const order = hasActiveLease
    ? ["/dashboard/tenant", "/dashboard/tenant/payments", "/dashboard/tenant/issues", "/dashboard/tenant/profile"]
    : ["/dashboard/tenant", "/dashboard/tenant/history", "/dashboard/tenant/profile"];
  const links = getTenantSidebarLinks(hasActiveLease)
    .filter(item => order.includes(item.href) && (!access || canDiscoverWorkspaceHref(access, item.href)))
    .sort((a, b) => order.indexOf(a.href) - order.indexOf(b.href));

  return (
    <nav aria-label="Tenant quick navigation" className="tenant-mobile-dock fixed inset-x-0 bottom-0 z-[85] lg:hidden">
      {links.map(({ href, label }) => {
        const active = isTenantActivePath(pathname, href);
        return <DeferredLink key={href} href={href} aria-current={active ? "page" : undefined} className="tenant-mobile-dock__item">
          <span className="tenant-mobile-dock__icon"><WorkspaceIcon label={href} className="size-5 sm:size-6" /></span>
          <span>{label === "Maintenance & repairs" ? "Repairs" : label === "Overview" ? "Home" : label}</span>
        </DeferredLink>;
      })}
      <button type="button" onClick={onMenuClick} aria-label="Open tenant navigation" aria-controls="tenant-workspace-navigation" aria-expanded={menuOpen} className="tenant-mobile-dock__item">
        <span className="tenant-mobile-dock__icon"><WorkspaceIcon label="more" className="size-5 sm:size-6" /></span>
        <span>More</span>
      </button>
    </nav>
  );
}
