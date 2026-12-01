const { workspaceUrl } = require("./policy.cjs");

function installDesktopNotifications({ Notification, origin, session, openWorkspace }) {
  let interval;
  let current;
  let generation = 0;
  let pending = false;
  let notification;

  async function check() {
    if (pending) return;
    const attempt = generation;
    const request = new URL("/api/desktop/notifications", origin);
    if (current) request.searchParams.set("after", current.cursor);
    pending = true;
    try {
      const response = await session.fetch(request.href, {
        credentials: "include", redirect: "error", signal: AbortSignal.timeout(15_000),
      });
      if (attempt !== generation) return;
      if (response.status === 401 || response.status === 403) { current = undefined; notification?.close(); return; }
      if (!response.ok) return;
      const next = await response.json();
      if (attempt !== generation || typeof next.scope !== "string" || typeof next.cursor !== "string" || !Array.isArray(next.links)) return;
      const sameScope = current?.scope === next.scope;
      current = { scope: next.scope, cursor: next.cursor };
      if (!sameScope) { notification?.close(); return; }
      if (next.links.length === 0) return;
      const target = next.links.length === 1 ? workspaceUrl(next.links[0], origin) : null;
      notification?.close();
      notification = new Notification({
        title: "EstateDesk",
        body: next.links.length === 1 ? "You have a new notification." : "You have new notifications.",
      });
      notification.on("click", () => {
        if (attempt === generation && current?.scope === next.scope) {
          openWorkspace(target ?? new URL("/dashboard", origin).href);
        }
      });
      notification.show();
    } catch { /* The next scheduled check can recover from a connection failure. */ }
    finally { pending = false; }
  }

  return enabled => {
    clearInterval(interval);
    generation++;
    current = undefined;
    notification?.close();
    if (enabled) {
      interval = setInterval(() => void check(), 60_000);
      interval.unref();
      void check();
    }
  };
}

module.exports = { installDesktopNotifications };
