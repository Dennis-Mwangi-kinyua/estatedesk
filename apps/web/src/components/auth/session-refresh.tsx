"use client";

import { useEffect } from "react";

const REFRESH_INTERVAL_MS = 30 * 60 * 1000;

export function SessionRefresh() {
  useEffect(() => {
    let lastAttempt = 0;
    function refresh() {
      if (document.visibilityState !== "visible" || Date.now() - lastAttempt < REFRESH_INTERVAL_MS) return;
      lastAttempt = Date.now();
      void fetch("/api/auth/session", {
        method: "POST",
        headers: { "X-EstateDesk-Session": "refresh" },
      }).then(response => {
        if (response.status >= 500) lastAttempt = 0;
      }).catch(() => {
        lastAttempt = 0;
      });
    }
    refresh();
    const timer = window.setInterval(refresh, REFRESH_INTERVAL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return null;
}
