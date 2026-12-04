import { ReactNode } from "react";
import { CaretakerDashboardSidebar } from "@/components/layout/caretaker-dashboard-sidebar";
import { CaretakerDashboardHeader } from "@/components/layout/caretaker-dashboard-header";

type CaretakerDashboardShellProps = {
  fullName: string;
  children: ReactNode;
};

export function CaretakerDashboardShell({
  fullName,
  children,
}: CaretakerDashboardShellProps) {
  return (
    <div data-workspace="caretaker" data-sidebar-layout className="app-mobile-canvas ed-mobile-surface h-dvh w-full min-w-0 overflow-hidden">
      <div className="flex h-full min-h-0 w-full">
        <CaretakerDashboardSidebar />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <CaretakerDashboardHeader fullName={fullName} />

          <main tabIndex={-1} className="mobile-bottom-safe min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-3 py-3 sm:px-5 sm:py-5 md:px-6 lg:px-8">
            <div className="app-content-shell w-full min-w-0 space-y-4 sm:space-y-6">

              {children}
            </div>
          </main>

        </div>
      </div>
    </div>
  );
}
