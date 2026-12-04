import { fetch } from "expo/fetch";
import { useEffect, useRef } from "react";
import { AppState, Keyboard } from "react-native";
import { backendOrigin } from "./api";
import { readSessionCookie } from "./session-storage";

/** Reconcile through the existing API reads when the server invalidates this workspace. */
export function useWorkspaceRealtime(enabled: boolean, busy: boolean, refresh: () => boolean | void, sessionExpired: () => void, timeSensitive = false, topics = "") {
  const current = useRef({ busy, refresh, sessionExpired, timeSensitive });
  current.current = { busy, refresh, sessionExpired, timeSensitive };
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let controller: AbortController | undefined;
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    let flush: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    let lastRefresh = 0;
    let ready = false;
    let checkpoint = "";
    const active = () => !stopped && (AppState.currentState === "active" || AppState.currentState === null);

    function changed() {
      if (flush || !active()) return;
      flush = setTimeout(() => {
        flush = undefined;
        if (!active()) return;
        if (current.current.busy || Keyboard.isVisible()) { changed(); return; }
        if (current.current.refresh() === false) { changed(); return; }
        lastRefresh = Date.now();
      }, Math.max(750, 3000 - (Date.now() - lastRefresh)));
    }

    async function connect() {
      if (!active() || controller) return;
      const connection = new AbortController();
      controller = connection;
      const deadline = setTimeout(() => connection.abort(), 60_000);
      let terminal = false;
      try {
        const cookie = await readSessionCookie();
        if (!cookie || connection.signal.aborted) { terminal = true; return; }
        const query = new URLSearchParams();
        if (checkpoint) query.set("resume", checkpoint);
        if (topics) query.set("topics", topics);
        const response = await fetch(`${backendOrigin()}/api/mobile/realtime${query.toString() ? `?${query}` : ""}`, {
          credentials: "omit",
          redirect: "error",
          headers: { Accept: "text/event-stream", Cookie: cookie, "X-EstateDesk-Client": "native" },
          signal: connection.signal,
        });
        if ([401, 403, 404].includes(response.status)) {
          terminal = true;
          if (response.status === 401 && active() && controller === connection) current.current.sessionExpired();
          return;
        }
        if (!response.ok || !response.headers.get("content-type")?.includes("text/event-stream") || !response.body) return;
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let pending = "";
        try {
          while (!connection.signal.aborted) {
            const { value, done } = await reader.read();
            if (done || connection.signal.aborted) break;
            pending += decoder.decode(value, { stream: true });
            if (pending.length > 16_384) break;
            const frames = pending.split("\n\n");
            pending = frames.pop() ?? "";
            for (const frame of frames) {
              const event = /^event: (ready|resumed|change)\n/.exec(frame)?.[1];
              if (!event) continue;
              checkpoint = /^id: ([A-Za-z0-9_-]{43})$/m.exec(frame)?.[1] ?? "";
              ready = true;
              attempts = 0;
              if (event !== "resumed") changed();
            }
          }
        } finally {
          void reader.cancel().catch(() => {});
          reader.releaseLock();
        }
      } catch {
        // Retry a transient network or streaming error below.
      } finally {
        clearTimeout(deadline);
        if (controller === connection) {
          controller = undefined;
          ready = false;
          if (!terminal && active()) {
            reconnect = setTimeout(() => void connect(), Math.min(30_000, 1000 * 2 ** Math.min(attempts++, 5)) + Math.random() * 1000);
          }
        }
      }
    }

    const state = AppState.addEventListener("change", next => {
      if (next === "active") void connect();
      else {
        clearTimeout(reconnect);
        if (flush) checkpoint = "";
        clearTimeout(flush);
        flush = undefined;
        controller?.abort();
        controller = undefined;
        ready = false;
      }
    });
    const fallback = setInterval(() => {
      if (!active()) return;
      if (!ready) { checkpoint = ""; changed(); }
      else if (current.current.timeSensitive && Date.now() - lastRefresh >= 300_000) changed();
    }, 90_000);
    void connect();
    return () => {
      stopped = true;
      clearInterval(fallback);
      clearTimeout(reconnect);
      clearTimeout(flush);
      controller?.abort();
      state.remove();
    };
  }, [enabled, topics]);
}
