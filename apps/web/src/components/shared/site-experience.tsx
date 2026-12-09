"use client";

import { useEffect } from "react";
import { workspaceHeadingIcon } from "./workspace-heading-icons";
import { usePathname } from "next/navigation";

/** Adds presentation metadata without replacing controls, content, or table structure. */
export function SiteExperience() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname?.startsWith("/print")) return;
    const root = document.getElementById("main-content");
    if (!root) return;
    let scheduleTimer = 0;
    let idleCallback = 0;
    const enhance = () => {
      const heading = root.querySelector<HTMLElement>("h1");
      const isWorkspace = Boolean(heading?.closest(".estate-workspace"));
      if (isWorkspace) {
        if (heading) delete heading.dataset.pageIcon;
        if (heading && heading.dataset.headingIcon !== "custom" && !heading.closest("header, .page-header")) {
          const icon = workspaceHeadingIcon(pathname ?? "dashboard");
          heading.dataset.workspaceHeadingIcon = icon.name;
          delete heading.dataset.stickerEmoji;
          heading.style.setProperty("--workspace-heading-icon", icon.mask);
          heading.style.setProperty("--workspace-heading-image", icon.image);
        }
      }
      if (heading?.dataset.headingIcon === "custom") delete heading.dataset.pageIcon;
      if (!isWorkspace && heading && heading.dataset.headingIcon !== "custom" && !heading.querySelector(".workspace-page-marker, .visual-sticker, svg") && !/\p{Extended_Pictographic}/u.test(heading.textContent ?? "")) {
        const icon = workspaceHeadingIcon(pathname ?? "dashboard");
        heading.dataset.pageIcon = icon.name;
        heading.style.setProperty("--workspace-heading-icon", icon.mask);
          heading.style.setProperty("--workspace-heading-image", icon.image);
      }
      root.querySelectorAll<HTMLElement>(".workspace-metric").forEach(metric => {
        if (metric.querySelector(".workspace-metric-sticker, .visual-sticker, svg")) {
          delete metric.dataset.metricIcon;
          metric.style.removeProperty("--workspace-metric-icon");
          metric.style.removeProperty("--workspace-metric-image");
          return;
        }
        const label = metric.querySelector("h2, h3, [data-metric-label], p")?.textContent;
        if (label) {
          delete metric.dataset.metricEmoji;
          metric.dataset.metricIcon = workspaceHeadingIcon(label).name;
          metric.style.setProperty("--workspace-metric-icon", workspaceHeadingIcon(label).mask);
          metric.style.setProperty("--workspace-metric-image", workspaceHeadingIcon(label).image);
        }
      });
      root.querySelectorAll<HTMLTableElement>("table").forEach(table => {
        const headerRows = table.tHead?.rows;
        if (!headerRows || headerRows.length !== 1 || table.tFoot) return;
        if (table.dataset.tableLayout === "comparison" || table.dataset.tableLayout === "desktop") return;
        const headers = Array.from(headerRows[0].cells);
        if (!headers.length || headers.some(cell => cell.colSpan > 1 || cell.rowSpan > 1)) return;
        const rows = Array.from(table.tBodies).flatMap(body => Array.from(body.rows));
        // Complex matrix and grouped tables retain their authored layout.
        if (rows.some(row => row.cells.length > 1 && (row.cells.length !== headers.length || Array.from(row.cells).some(cell => cell.colSpan > 1 || cell.rowSpan > 1)))) { delete table.dataset.mobileCards; return; }
        table.dataset.mobileCards = "true";
        if (!table.hasAttribute("role")) table.setAttribute("role", "table");
        Array.from(table.rows).forEach(row => {
          if (!row.hasAttribute("role")) row.setAttribute("role", "row");
        });
        headers.forEach(header => {
          if (!header.hasAttribute("scope")) header.scope = "col";
          if (!header.hasAttribute("role")) header.setAttribute("role", "columnheader");
        });
        rows.forEach(row => {
          const full = row.cells.length === 1 && headers.length > 1;
          row.dataset.fullWidth = String(full);
          Array.from(row.cells).forEach((cell, index) => {
            if (!cell.hasAttribute("role")) cell.setAttribute("role", "cell");
            cell.dataset.columnLabel = full ? "" : (headers[index]?.textContent?.replace(/\s+/g, " ").trim() || headers[index]?.getAttribute("aria-label") || "Actions");
          });
        });
      });
    };
    const schedule = () => {
      if (scheduleTimer) return;
      scheduleTimer = window.setTimeout(() => {
        scheduleTimer = 0;
        const idleWindow = window as Window & {
          requestIdleCallback?: (callback: IdleRequestCallback, options?: IdleRequestOptions) => number;
        };
        if (idleWindow.requestIdleCallback) {
          idleCallback = idleWindow.requestIdleCallback(() => {
            idleCallback = 0;
            enhance();
          }, { timeout: 1200 });
        } else {
          enhance();
        }
      }, 120);
    };
    // This adds decorative and mobile table metadata. Let the first content
    // paint finish before scanning potentially large workspace pages.
    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (scheduleTimer) window.clearTimeout(scheduleTimer);
      if (idleCallback) {
        const idleWindow = window as Window & {
          cancelIdleCallback?: (handle: number) => void;
        };
        idleWindow.cancelIdleCallback?.(idleCallback);
      }
    };
  }, [pathname]);
  return null;
}
