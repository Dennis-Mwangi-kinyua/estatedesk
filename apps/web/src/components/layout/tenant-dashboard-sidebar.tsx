import { useWorkspaceAccess } from "@/components/navigation/workspace-link";
import { canDiscoverWorkspaceHref } from "@/lib/permissions/workspace-access";
import { SidebarSticker } from "@/components/shared/sidebar-sticker";

import { useCallback, useMemo, useRef } from "react";
import { useNavigationDialog } from "@/components/navigation/use-navigation-dialog";
import { usePathname } from "next/navigation";
import { NavigationSections } from "@/components/navigation/navigation-sections";
import { activeNavigationHref, WORKSPACE_NAVIGATION } from "@/lib/navigation/workspace-navigation";
import { X, ChevronRight } from "lucide-react";
import { House as Home } from "@/components/shared/colored-icons";
import { HoverPrefetchLink } from "@/components/navigation/app-links";
import { InAppHelpNav } from "@/components/help/in-app-help-nav";
import { LogoutButton } from "./org-sidebar-parts";
import {
  getTenantSidebarLinks,
  type TenantSidebarLink,
} from "./tenant-sidebar-links";

type TenantDashboardSidebarProps = {
  organizationName: string;
  hasActiveLease: boolean;
  hasVisitorAccess?: boolean;
  mobileOpen: boolean;
  setMobileOpen: (value: boolean) => void;
};

function TenantSidebarBrand({
  organizationName,
}: {
  organizationName: string;
}) {
  return (
    <HoverPrefetchLink href="/dashboard/tenant" className="flex items-center gap-3">
      <div className="ed-brand-mark flex h-10 w-10 items-center justify-center rounded-lg shadow-sm">
        <Home className="h-5 w-5" />
      </div>

      <div className="min-w-0">
        <p className="ed-full-name whitespace-normal break-words [overflow-wrap:anywhere] text-sm font-semibold text-slate-950 dark:text-white">
          {organizationName}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">Tenant portal</p>
      </div>
    </HoverPrefetchLink>
  );
}

function TenantSidebarNavItem({
  item,
  active,
  mobile = false,
  onNavigate,
}: {
  item: TenantSidebarLink;
  active: boolean;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  if (mobile) {
    return (
      <HoverPrefetchLink
        href={item.href}
        aria-current={active ? "page" : undefined}
        onClick={onNavigate}
        className={[
          "flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium transition-colors duration-150",
          active ? "ed-nav-item-active" : "ed-nav-item",
        ].join(" ")}
      >
        <span
          className={[
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-md",
            active ? "ed-nav-icon-active" : "ed-nav-icon",
          ].join(" ")}
        >
          <SidebarSticker href={item.href} />
        </span>

        <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
          <span className="truncate">{item.label}</span>
          <ChevronRight
            className={
              "h-4 w-4 shrink-0 text-current opacity-50"
            }
          />
        </div>
      </HoverPrefetchLink>
    );
  }

  return (
    <HoverPrefetchLink
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={[
        "group flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium transition-colors",
        active ? "ed-nav-item-active" : "ed-nav-item",
      ].join(" ")}
    >
      <span
        className={[
          "flex h-9 w-9 items-center justify-center rounded-md",
          active ? "ed-nav-icon-active" : "ed-nav-icon",
        ].join(" ")}
      >
        <SidebarSticker href={item.href} />
      </span>

      <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
        <span className="truncate">{item.label}</span>
        <ChevronRight className={"h-4 w-4 shrink-0 text-current opacity-50"} />
      </div>
    </HoverPrefetchLink>
  );
}

export function TenantDashboardSidebar({
  organizationName,
  hasActiveLease,
  hasVisitorAccess = false,
  mobileOpen,
  setMobileOpen,
}: TenantDashboardSidebarProps) {
  const pathname = usePathname();
  const drawerRef = useRef<HTMLDivElement>(null);
  const access = useWorkspaceAccess();
  const visibleLinks = useMemo(
    () => getTenantSidebarLinks(hasActiveLease, hasVisitorAccess).filter(item => !access || canDiscoverWorkspaceHref(access, item.href)),
    [hasActiveLease, hasVisitorAccess, access],
  );

  const activeHref = activeNavigationHref(pathname, visibleLinks);

  const closeMobile = useCallback(() => {
    setMobileOpen(false);
  }, [setMobileOpen]);

  useNavigationDialog(mobileOpen, drawerRef, closeMobile);

  return (
    <>
      <aside id="tenant-desktop-sidebar" data-desktop-sidebar className="ed-shell-panel fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r lg:flex">
        <div className="flex h-[65px] shrink-0 items-center border-b border-border px-5">
          <TenantSidebarBrand organizationName={organizationName} />
        </div>

        <nav aria-label="Tenant navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <NavigationSections items={visibleLinks} sections={WORKSPACE_NAVIGATION.tenant}
            renderItem={item => <TenantSidebarNavItem item={item} active={item.href === activeHref} />} />
        </nav>

        <div className="space-y-2 p-4">
          <InAppHelpNav workspace="tenant" />
          <LogoutButton />
        </div>
      </aside>

      <div
        inert={!mobileOpen}
        aria-hidden={!mobileOpen}
        className={[
          "fixed inset-0 z-[120] lg:hidden transition-all duration-300 ease-out",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none",
        ].join(" ")}
      >
        <button data-workspace-action="true"
          type="button"
          aria-label="Close navigation overlay"
          onClick={closeMobile}
          className={[
            "workspace-navigation-backdrop absolute inset-0 bg-slate-950/25 backdrop-blur-md transition-opacity duration-300 ease-out",
            mobileOpen ? "opacity-100" : "opacity-0",
          ].join(" ")}
        />

        <div
          ref={drawerRef}
          role="dialog"
          aria-modal={mobileOpen ? true : undefined}
          aria-label="Workspace navigation"
          tabIndex={-1}
          className={[
            "workspace-navigation-panel workspace-navigation-panel--left system-glass-sidebar absolute inset-y-0 left-0 flex w-[90%] max-w-[390px] flex-col border-r border-slate-200 bg-white/86 shadow-2xl backdrop-blur-2xl transition-transform duration-300 ease-out dark:border-white/10 dark:bg-slate-950/86",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          ].join(" ")}
        >
          <div className="flex h-full min-h-0 flex-col">
            <div className="shrink-0">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 pb-4 pt-safe dark:border-white/10">
                <div className="min-w-0">
                  <TenantSidebarBrand organizationName={organizationName} />
                </div>

                <button data-workspace-action="true"
                  type="button"
                  onClick={closeMobile}
                  aria-label="Close navigation"
                  className="ios-button ed-soft-button touch-target inline-flex items-center justify-center border shadow-sm"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <nav aria-label="Tenant navigation" className="ios-scroll min-h-0 flex-1 overflow-y-auto px-3 py-4 overscroll-contain">
              <div className="space-y-2 pb-2">
                <NavigationSections items={visibleLinks} sections={WORKSPACE_NAVIGATION.tenant}
                  renderItem={item => <TenantSidebarNavItem item={item} active={item.href === activeHref} mobile onNavigate={closeMobile} />} />
              </div>
            </nav>

            <div className="shrink-0 space-y-2 border-t border-slate-200 p-4 dark:border-white/10">
              <InAppHelpNav workspace="tenant" compact />
              <LogoutButton mobile onClick={closeMobile} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}