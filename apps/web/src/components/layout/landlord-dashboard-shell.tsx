"use client";

import { TODAY_PATHS } from "@/features/today/paths";
import { DesktopSidebarToggle } from "@/components/layout/desktop-sidebar-toggle";
import { TodayLink } from "@/components/shared/today-link";
import { useWorkspaceAccess } from "@/components/navigation/workspace-link";
import { canDiscoverWorkspaceHref } from "@/lib/permissions/workspace-access";
import { SidebarSticker } from "@/components/shared/sidebar-sticker";


import { NavigationSections } from "@/components/navigation/navigation-sections";
import { WORKSPACE_NAVIGATION, activeNavigationHref } from "@/lib/navigation/workspace-navigation";
import { useNavigationDialog } from "@/components/navigation/use-navigation-dialog";
import { usePathname } from "next/navigation";
import { HoverPrefetchLink } from "@/components/navigation/app-links";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, Menu, Receipt, X } from "lucide-react";
import { Building2, House as Home, LogOut, ShieldCheck, UsersRound as Users } from "@/components/shared/colored-icons";
import { logoutAction } from "@/features/auth/actions/logout-action";
import { InAppHelpNav } from "@/components/help/in-app-help-nav";
import { WorkspaceIdentity } from "@/components/shared/metric-sticker";
import { HeaderThemeToggle } from "@/components/theme/workspace-theme-toggle";

type LandlordDashboardShellProps = {
  children: ReactNode;
  displayName: string;
  organizationName: string;
};

const navItems = [
  { label: "Today", href: TODAY_PATHS.landlord, icon: Home },
  {
    label: "Overview",
    href: "/dashboard/landlord",
    icon: Home,
  },
  {
    label: "Statements",
    href: "/dashboard/landlord/statements",
    icon: BarChart3,
  },
  {
    label: "Payouts",
    href: "/dashboard/landlord/payouts",
    icon: Receipt,
  },
  {
    label: "Properties",
    href: "/dashboard/landlord#properties",
    icon: Building2,
  },
  {
    label: "Tenants",
    href: "/dashboard/landlord#tenants",
    icon: Users,
  },
  {
    label: "Security",
    href: "/dashboard/security",
    icon: ShieldCheck,
  },
] as const;

function LandlordNav({
  onNavigate,
}: {
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const [activeHash, setActiveHash] = useState("#overview");

  useEffect(() => {
    const updateHash = () => setActiveHash(window.location.hash || "#overview");

    updateHash();
    window.addEventListener("hashchange", updateHash);
    return () => window.removeEventListener("hashchange", updateHash);
  }, []);

  const access = useWorkspaceAccess();
  const visibleItems = navItems.filter(item => !access || canDiscoverWorkspaceHref(access, item.href));
  const activeHref = activeNavigationHref(pathname, visibleItems, activeHash);

  return (
    <nav className="space-y-2" aria-label="Landlord navigation">
      <NavigationSections items={visibleItems} sections={WORKSPACE_NAVIGATION.landlord} renderItem={item => {
        const active = activeHref === item.href;

        return (
          <HoverPrefetchLink
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={event => {
              if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
              setActiveHash(item.href.includes("#") ? `#${item.href.split("#")[1]}` : "#overview");
              onNavigate?.();
            }}
            className={[
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "ed-nav-item-active"
                : "ed-nav-item",
            ].join(" ")}
          >
            <span
              className={[
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-md",
                active
                  ? "ed-nav-icon-active"
                  : "ed-nav-icon",
              ].join(" ")}
            >
              <SidebarSticker href={item.href} />
            </span>
            <span className="truncate">{item.label}</span>
          </HoverPrefetchLink>
        );
      }} />
    </nav>
  );
}

export function LandlordDashboardShell({
  children,
  displayName,
  organizationName,
}: LandlordDashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setMobileOpen(false), []);
  useNavigationDialog(mobileOpen, drawerRef, closeMenu);
  const currentYear = useMemo(() => new Date().getFullYear(), []);

  return (
    <div data-workspace="landlord" data-sidebar-layout className="app-mobile-canvas ed-mobile-surface min-h-dvh w-full min-w-0 overflow-x-hidden">
      <aside id="landlord-desktop-sidebar" data-desktop-sidebar className="ed-shell-panel fixed inset-y-0 left-0 z-[100] hidden w-72 flex-col border-r lg:flex">
        <HoverPrefetchLink href="/dashboard/landlord" className="flex h-[65px] shrink-0 items-center gap-3 border-b border-border px-5">
          <div className="ed-brand-mark flex h-10 w-10 items-center justify-center rounded-lg shadow-sm">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="ed-full-name whitespace-normal break-words [overflow-wrap:anywhere] text-sm font-semibold text-foreground">
              {organizationName}
            </p>
            <p className="text-xs text-muted-foreground">Landlord workspace</p>
          </div>
        </HoverPrefetchLink>

        <div className="mx-4 mt-4 rounded-lg border border-border bg-muted/30 p-3">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Signed in as
          </p>
          <p className="mt-1 ed-full-name whitespace-normal break-words [overflow-wrap:anywhere] text-sm font-semibold text-foreground">
            {displayName}
          </p>
        </div>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-3">
          <LandlordNav />
        </div>

        <div className="mx-4 shrink-0 border-t border-border pb-2 pt-3">
          <InAppHelpNav workspace="landlord" compact />
        </div>

        <form data-logout-form action={logoutAction} className="shrink-0 px-4 pb-4">
          <button data-action-kind="destructive" data-workspace-action="true"
            type="submit"
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-red-50 text-red-600">
              <LogOut className="h-4 w-4" />
            </span>
            Logout
          </button>
        </form>
      </aside>

      <header data-sidebar-offset="inset" className="ed-shell-panel fixed left-0 right-0 top-0 z-[90] border-b lg:left-72">
        <div className="flex h-[72px] items-center justify-between gap-3 px-3 sm:px-6 lg:h-16 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <DesktopSidebarToggle sidebarId="landlord-desktop-sidebar" />
            <button data-workspace-action="true"
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="ios-button ed-soft-button flex h-11 w-11 shrink-0 items-center justify-center border shadow-sm lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
                Landlord Dashboard
              </h1>
              <p className="truncate text-xs text-muted-foreground sm:text-sm">
                Monitor mapped properties, tenants, rent, and balances.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <TodayLink href={TODAY_PATHS.landlord} compact />
            <HeaderThemeToggle />
            <WorkspaceIdentity name={displayName} role="Landlord" />
          </div>
        </div>
      </header>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[110] lg:hidden">
          <button data-workspace-action="true"
            type="button"
            aria-label="Close navigation overlay"
            className="absolute inset-0 bg-slate-950/35 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div ref={drawerRef} role="dialog" aria-modal="true" aria-label="Landlord navigation" tabIndex={-1} className="ed-shell-panel absolute inset-x-3 top-4 mx-auto max-h-[calc(100vh-2rem)] max-w-[430px] overflow-y-auto rounded-[28px] border p-4 shadow-[0_24px_80px_rgba(15,23,42,0.28)]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
                  Menu
                </p>
                <h2 className="mt-1 text-xl font-semibold text-foreground">
                  Landlord workspace
                </h2>
              </div>
              <button data-workspace-action="true"
                type="button"
                onClick={() => setMobileOpen(false)}
                className="ios-button ed-soft-button inline-flex h-11 w-11 items-center justify-center border shadow-sm"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-lg border border-border bg-muted p-3">
              <p className="ed-full-name whitespace-normal break-words [overflow-wrap:anywhere] text-sm font-semibold text-foreground">
                {displayName}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{organizationName}</p>
            </div>

            <div className="mt-4">
              <LandlordNav onNavigate={() => setMobileOpen(false)} />
            </div>

            <div className="mt-4">
              <InAppHelpNav workspace="landlord" compact />
            </div>

            <form data-logout-form action={logoutAction} className="mt-4">
              <button data-action-kind="destructive" data-workspace-action="true"
                type="submit"
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-red-600 transition hover:bg-red-50"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-red-50 text-red-600">
                  <LogOut className="h-4 w-4" />
                </span>
                Logout
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <div data-sidebar-offset="padding" className="lg:pl-72">
        <div className="flex min-h-screen flex-col pt-[72px] lg:pt-16">
          <main tabIndex={-1} className="workspace-main flex-1 pt-3 pb-20 sm:pt-4">
            <div className="app-content-shell workspace-content">
              {children}
            </div>
          </main>

          <footer className="fixed bottom-0 left-0 right-0 z-[85] border-t border-border bg-card/80 backdrop-blur-2xl lg:left-72">
            <div className="flex min-h-10 items-center justify-between gap-4 py-2 px-4 sm:px-6 lg:px-8">
              <p className="ed-full-name whitespace-normal break-words [overflow-wrap:anywhere] text-[11px] text-muted-foreground">
                © {currentYear} {organizationName}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <Receipt className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mapped portfolio reports</span>
                <span className="sm:hidden">Reports</span>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
