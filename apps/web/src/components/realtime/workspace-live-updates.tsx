"use client";

import { useEffect, useTransition } from "react";
import { workspaceTopicsForPath } from "@estatedesk/contracts/workspace-topics";
import { usePathname, useRouter } from "next/navigation";
import { isBackgroundRefreshEnabled } from "@/lib/dev/background-refresh";

/** One stream for the workspace; full records still use existing authorized reads. */
export function WorkspaceLiveUpdates() {
  const router = useRouter();
  const pathname = usePathname();
  const platform = pathname.startsWith("/platform");
  const provider = pathname.startsWith("/provider");
  const topics = workspaceTopicsForPath(pathname).join(",");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (process.env.NODE_ENV === "development" && !isBackgroundRefreshEnabled()) return;
    let source: EventSource | null = null;
    let disposed = false;
    let connected = false;
    let attempts = 0;
    let checkpoint = "";
    let dirty = false;
    let lastRefresh = 0;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    const active = () => document.visibilityState === "visible" && navigator.onLine;
    const editing = () => {
      const element = document.activeElement;
      return element instanceof HTMLElement && (element.matches("input, textarea, select") || element.isContentEditable);
    };
    const flush = () => {
      refreshTimer = undefined;
      if (!dirty || !active()) return;
      if (editing()) { refreshTimer = setTimeout(flush, 2000); return; }
      const wait = 3000 - (Date.now() - lastRefresh);
      if (wait > 0) { refreshTimer = setTimeout(flush, wait); return; }
      dirty = false; lastRefresh = Date.now();
      startTransition(() => router.refresh());
      window.dispatchEvent(new Event("estatedesk:workspace-updated"));
    };
    const changed = () => {
      dirty = true;
      if (!refreshTimer) refreshTimer = setTimeout(flush, 750);
    };
    const stop = () => {
      connected = false;
      source?.close(); source = null;
      clearTimeout(reconnectTimer);
    };
    const connect = () => {
      if (disposed || !active() || source || !("EventSource" in window)) return;
      const params = new URLSearchParams();
      if (platform || provider) params.set("workspace", platform ? "platform" : "provider");
      if (checkpoint) params.set("resume", checkpoint);
      if (topics) params.set("topics", topics);
      const stream = new EventSource(`/api/realtime${params.size ? `?${params}` : ""}`);
      source = stream;
      const receive = (event: MessageEvent) => {
        if (source !== stream) return;
        checkpoint = event.lastEventId || "";
        connected = true;
        attempts = 0;
        if (event.type !== "resumed") changed();
      };
      stream.addEventListener("ready", receive);
      stream.addEventListener("resumed", receive);
      stream.addEventListener("change", receive);
      stream.onerror = () => {
        if (source !== stream) return;
        stop();
        const delay = Math.min(30000, 1000 * 2 ** Math.min(attempts++, 5)) + Math.random() * 1000;
        reconnectTimer = setTimeout(connect, delay);
      };
    };
    const resume = () => {
      if (!active()) { stop(); return; }
      connect();
      if (dirty) changed();
    };
    // Only a degraded connection uses periodic refresh. Healthy idle streams
    // send heartbeats without database reads or page reloads.
    const fallback = setInterval(() => {
      if (!active()) return;
      if (!connected) { checkpoint = ""; changed(); }
      // Today includes deadlines and ages that can change without a write.
      else if (/(?:^|\/)today(?:\/|$)/.test(window.location.pathname) && Date.now() - lastRefresh >= 300_000) changed();
    }, 90_000);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    window.addEventListener("offline", resume);
    connect();
    return () => {
      disposed = true; stop(); clearTimeout(refreshTimer); clearInterval(fallback);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", resume);
    };
  }, [router, startTransition, platform, provider, topics]);

  // React retains component/form state during the server refresh.
  return pending ? <span className="sr-only" role="status">Updating workspace data…</span> : null;
}
