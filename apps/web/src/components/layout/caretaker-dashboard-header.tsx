"use client";

import { TODAY_PATHS } from "@/features/today/paths";
import { DesktopSidebarToggle } from "@/components/layout/desktop-sidebar-toggle";
import { TodayLink } from "@/components/shared/today-link";
import { WorkspaceIdentity } from "@/components/shared/metric-sticker";
import { Menu } from "lucide-react";
import { BellRing as Bell } from "@/components/shared/colored-icons";
import { useCallback, useRef, useState } from "react";
import { DeferredLink } from "@/components/navigation/app-links";
import { CaretakerMobileSidebar } from "@/components/layout/caretaker-mobile-nav";
import { HeaderThemeToggle } from "@/components/theme/workspace-theme-toggle";
import { CaretakerLocaleToggle } from "@/app/(app)/dashboard/caretaker/_components/caretaker-locale-toggle";
import { CaretakerSearchBar } from "@/app/(app)/dashboard/caretaker/_components/caretaker-search-bar";
import { OfflineQueuePanel } from "@/app/(app)/dashboard/caretaker/_components/offline-queue-panel";

type CaretakerDashboardHeaderProps = {
  fullName: string;
};

export function CaretakerDashboardHeader({
  fullName,
}: CaretakerDashboardHeaderProps) {
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setOpen(false), []);

  return (
    <>
      <header className="ed-shell-panel sticky top-0 z-40 shrink-0 border-b shadow-sm">
        <div className="flex h-auto min-h-[72px] flex-col gap-3 px-3 py-3 sm:min-h-[68px] xl:h-[68px] xl:py-0 sm:flex-row sm:items-center sm:justify-between sm:px-6 xl:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <DesktopSidebarToggle sidebarId="caretaker-desktop-sidebar" breakpoint="xl" />
            <button data-workspace-action="true"
              ref={menuButtonRef}
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={open}
              aria-controls="caretaker-mobile-drawer"
              className="ios-button ed-soft-button inline-flex h-11 w-11 shrink-0 items-center justify-center border shadow-sm xl:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground sm:text-[11px]">
                  EstateDesk
                </p>
                <span className="hidden h-1 w-1 rounded-full bg-border sm:inline-block" />
                <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
                  Field operations
                </span>
              </div>

              <h1 className="mt-0.5 ed-full-name whitespace-normal break-words [overflow-wrap:anywhere] text-sm font-semibold text-foreground sm:text-base lg:text-lg">
                Workspace
              </h1>
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 sm:max-w-xl">
            <CaretakerSearchBar className="hidden min-w-0 flex-1 sm:block" />
            <DeferredLink href="/dashboard/gate" className="inline-flex min-h-11 items-center rounded-xl border px-3 text-sm">Gate access</DeferredLink>
            <CaretakerLocaleToggle />
            <OfflineQueuePanel compact />
            <TodayLink href={TODAY_PATHS.caretaker} compact />
            <HeaderThemeToggle />
            <WorkspaceIdentity name={fullName} role="Caretaker" />

            <DeferredLink data-workspace-action="true"
              href="/dashboard/caretaker/notifications"
              aria-label="View notifications"
              className="ios-button ed-soft-button relative inline-flex h-11 w-11 shrink-0 items-center justify-center border shadow-sm"
            >
              <Bell className="h-5 w-5" />
            </DeferredLink>
          </div>

          <CaretakerSearchBar className="w-full sm:hidden" />
        </div>
      </header>

      <CaretakerMobileSidebar
        open={open}
        onClose={closeMenu}
        returnFocusRef={menuButtonRef}
      />
    </>
  );
}
