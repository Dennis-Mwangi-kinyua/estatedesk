"use client";

import { useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

export function DesktopSidebarToggle({
  sidebarId,
  breakpoint = "lg",
}: {
  sidebarId: string;
  breakpoint?: "lg" | "xl";
}) {
  const [expanded, setExpanded] = useState(true);
  const Icon = expanded ? PanelLeftClose : PanelLeftOpen;
  const label = expanded ? "Collapse sidebar" : "Expand sidebar";

  return (
    <button
      type="button"
      aria-controls={sidebarId}
      aria-expanded={expanded}
      aria-label={label}
      title={label}
      data-desktop-sidebar-toggle
      data-workspace-action="true"
      onClick={() => setExpanded(value => !value)}
      className={`ios-button ed-soft-button hidden h-11 w-11 shrink-0 items-center justify-center border shadow-sm ${breakpoint === "xl" ? "xl:inline-flex" : "lg:inline-flex"}`}
    >
      <Icon aria-hidden="true" className="h-5 w-5" />
    </button>
  );
}
