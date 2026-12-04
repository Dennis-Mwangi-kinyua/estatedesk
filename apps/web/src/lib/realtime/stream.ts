import "server-only";
import { parseWorkspaceTopics } from "@estatedesk/contracts/workspace-topics";
import { sharedWorkspaceRevision } from "./shared-revision";
import { liveListener } from "@/lib/realtime/listener";
import { liveRevisionKeys, liveScopeKeys, type LiveScope } from "./scope";

export async function workspaceEventStream(request: Request, scope: LiveScope) {
  const keys = liveScopeKeys(scope);
  const params = new URL(request.url).searchParams;
  const resume = params.get("resume");
  const topics = parseWorkspaceTopics(params.get("topics"));
  const localKeys = liveRevisionKeys(keys, topics);
  const checkpoint = async () => await sharedWorkspaceRevision(keys, topics) ?? liveListener.checkpoint(localKeys);
  let release: (() => void) | undefined;
  let finish = () => {};
  let pendingChange = false;
  let scheduleChange = () => { pendingChange = true; };
  // Establish LISTEN before sending ready, so the client's reconciliation read
  // covers any changes that happened while the connection was being opened.
  try {
    release = await liveListener.subscribe({
      change: (payload, topic = "general") => {
        if (keys.includes(payload) && (!topics.length || topic === "general" || topics.includes(topic))) scheduleChange();
      },
      disconnected: () => finish(),
    });
  } catch {
    return new Response(null, { status: 503, headers: { "Retry-After": "30", "Cache-Control": "no-store" } });
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let changeTimer: ReturnType<typeof setTimeout> | undefined;
      finish = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat); clearTimeout(expiry); clearTimeout(changeTimer);
        request.signal.removeEventListener("abort", finish);
        release?.();
        try { controller.close(); } catch { /* The consumer may already have cancelled. */ }
      };
      const emit = (event: "ready" | "resumed" | "change", cursor: string | null) => {
        if (closed) return;
        const id = cursor ? `id: ${cursor}\n` : "";
        controller.enqueue(encoder.encode(`event: ${event}\n${id}data: {}\n\n`));
      };
      let reading = true;
      scheduleChange = () => {
        pendingChange = true;
        if (closed || reading || changeTimer) return;
        changeTimer = setTimeout(() => {
          changeTimer = undefined;
          pendingChange = false;
          reading = true;
          void checkpoint().then(cursor => {
            reading = false;
            emit("change", cursor);
            if (pendingChange) scheduleChange();
          });
        }, 250);
      };
      const heartbeat = setInterval(() => {
        if (!closed && (controller.desiredSize ?? 0) > 0) controller.enqueue(encoder.encode(": heartbeat\n\n"));
      }, 15000);
      // Reconnect requires fresh authentication and membership resolution.
      const expiry = setTimeout(finish, 50000);
      request.signal.addEventListener("abort", finish, { once: true });
      if (request.signal.aborted) finish();
      else void checkpoint().then(cursor => {
        reading = false;
        emit(resume && resume === cursor ? "resumed" : "ready", cursor);
        if (pendingChange) scheduleChange();
      });
    },
    cancel() { finish(); },
  });
  return new Response(body, { headers: {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-store, no-transform",
    "X-Accel-Buffering": "no",
    "X-Content-Type-Options": "nosniff",
  } });
}
