import "server-only";
import { Client } from "pg";
import { parseWorkspaceSignal, type WorkspaceTopic } from "@estatedesk/contracts/workspace-topics";
import { createScopeRevisions } from "./revisions";
import { normalizeDatabaseUrlSslMode } from "@/lib/config/env";

type Subscriber = { change: (scope: string, topic: WorkspaceTopic | "general") => void; disconnected: () => void };

/** One dedicated LISTEN connection per active application process, shared by tabs. */
class LiveListener {
  private client: Client | null = null;
  private connecting: Promise<void> | null = null;
  private subscribers = new Set<Subscriber>();
  private readonly revisions = createScopeRevisions();
  private idle: ReturnType<typeof setTimeout> | undefined;

  checkpoint(scopes: readonly string[]) {
    return this.client && !this.connecting ? this.revisions.checkpoint(scopes) : null;
  }

  async subscribe(subscriber: Subscriber) {
    clearTimeout(this.idle);
    this.subscribers.add(subscriber);
    try { await this.connect(); }
    catch (error) { this.subscribers.delete(subscriber); throw error; }
    return () => {
      this.subscribers.delete(subscriber);
      if (!this.subscribers.size) this.idle = setTimeout(() => {
        if (this.subscribers.size) return;
        const client = this.client; this.client = null;
        this.revisions.reset();
        void client?.end().catch(() => {});
      }, 5000);
    };
  }

  private async connect() {
    if (this.connecting) return this.connecting;
    if (this.client) return;
    this.connecting = (async () => {
      // Transaction poolers cannot retain LISTEN session state.
      const connectionString = process.env.REALTIME_DATABASE_URL || process.env.DIRECT_URL;
      if (!connectionString) throw new Error("Realtime direct connection is not configured");
      const client = new Client({ connectionString: normalizeDatabaseUrlSslMode(connectionString), connectionTimeoutMillis: 8000, query_timeout: 8000, keepAlive: true });
      this.revisions.reset();
      this.client = client;
      const disconnect = () => {
        if (this.client !== client) return;
        this.client = null;
        this.revisions.reset();
        for (const subscriber of this.subscribers) subscriber.disconnected();
        this.subscribers.clear();
        void client.end().catch(() => {});
      };
      client.on("error", disconnect);
      client.on("end", disconnect);
      client.on("notification", message => {
        if (message.channel !== "estatedesk_workspace" || !message.payload) return;
        const { scope, topic } = parseWorkspaceSignal(message.payload);
        this.revisions.change(scope);
        this.revisions.change(`${scope}|${topic}`);
        for (const subscriber of this.subscribers) subscriber.change(scope, topic);
      });
      try { await client.connect(); await client.query("LISTEN estatedesk_workspace"); }
      catch (error) { disconnect(); throw error; }
    })().finally(() => { this.connecting = null; });
    return this.connecting;
  }
}

const globals = globalThis as typeof globalThis & { estateDeskLiveListener?: LiveListener };
export const liveListener = globals.estateDeskLiveListener ??= new LiveListener();
