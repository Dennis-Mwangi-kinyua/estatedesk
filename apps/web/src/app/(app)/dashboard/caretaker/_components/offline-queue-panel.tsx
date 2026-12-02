"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { CloudOff, RefreshCw } from "lucide-react";
import { CaretakerI18nFormat } from "./caretaker-i18n-format";
import { CaretakerI18nLabel } from "./caretaker-i18n-label";
import { useOfflineQueueScope } from "../_lib/offline-queue-context";
import { clearOfflinePhotoForItem } from "../_lib/offline-form";
import { offlinePhotoToPayload } from "../_lib/offline-photo-store";
import { syncOfflineQueueAction } from "../_lib/sync-offline-queue-action";
import {
  clearOfflineQueue,
  getOfflineQueueItems,
  removeOfflineQueueItem,
  type OfflineQueueItem,
} from "../_lib/offline-queue";

async function prepareItemsForSync(items: OfflineQueueItem[]) {
  return Promise.all(
    items.map(async (item) => {
      if (!item.photoKey) {
        return item;
      }

      const photoPayload = await offlinePhotoToPayload(item.photoKey);
      if (!photoPayload) throw new Error("The saved photo is unavailable.");
      return { ...item, photoPayload };
    }),
  );
}

export function OfflineQueuePanel({ compact = false }: { compact?: boolean }) {
  const scope = useOfflineQueueScope();
  const [items, setItems] = useState<OfflineQueueItem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [online, setOnline] = useState(false);
  const [isPending, startTransition] = useTransition();
  const syncing = useRef(false);

  const refresh = useCallback(() => {
    setItems(getOfflineQueueItems(scope));
  }, [scope]);

  const runSync = useCallback(
    (queueItems: OfflineQueueItem[]) => {
      if (!navigator.onLine || queueItems.length === 0 || syncing.current) return;

      syncing.current = true;
      startTransition(async () => {
        let synced = 0;
        try {
          // Send one item at a time so several photos cannot exceed the action body limit.
          for (const item of queueItems) {
            const prepared = await prepareItemsForSync([item]).catch(() => []);
            if (!prepared.length) continue;
            const result = await syncOfflineQueueAction(prepared);
            if (!result.syncedIds.includes(item.id)) continue;

            removeOfflineQueueItem(scope, item.id);
            await clearOfflinePhotoForItem(item.photoKey).catch(() => {});
            synced++;
          }

          setMessage(`Synced ${synced}. ${queueItems.length - synced} item(s) still need attention.`);
        } catch {
          setMessage("Could not reach EstateDesk. Saved items will be retried when you reconnect.");
        } finally {
          syncing.current = false;
          refresh();
        }
      });
    },
    [refresh, scope],
  );

  useEffect(() => {
    function handleConnectionChange() {
      const queued = getOfflineQueueItems(scope);
      setItems(queued);
      setOnline(navigator.onLine);
      runSync(queued);
    }

    function handleServiceWorkerMessage(event: MessageEvent) {
      if (event.data?.type === "SYNC_CARETAKER_OFFLINE_QUEUE") handleConnectionChange();
    }

    window.addEventListener("caretaker-offline-queue-change", refresh);
    window.addEventListener("online", handleConnectionChange);
    window.addEventListener("offline", handleConnectionChange);
    navigator.serviceWorker?.addEventListener("message", handleServiceWorkerMessage);
    handleConnectionChange();
    return () => {
      window.removeEventListener("caretaker-offline-queue-change", refresh);
      window.removeEventListener("online", handleConnectionChange);
      window.removeEventListener("offline", handleConnectionChange);
      navigator.serviceWorker?.removeEventListener("message", handleServiceWorkerMessage);
    };
  }, [refresh, runSync, scope]);

  function handleSync() {
    runSync(items);
  }

  if (compact) {
    if (items.length === 0) return message ? <span role="status" className="sr-only">{message}</span> : null;

    return (
      <button data-workspace-action="true"
        type="button"
        onClick={handleSync}
        disabled={!online || isPending}
        className="ios-button ed-soft-button relative inline-flex h-11 items-center gap-2 rounded-2xl border px-3 text-xs font-semibold shadow-sm"
        aria-label="Sync offline queue"
        title={message ?? "Sync offline queue"}
      >
        <CloudOff className="h-4 w-4" aria-hidden="true" />
        <span aria-hidden="true">{items.length}</span>
      </button>
    );
  }

  if (items.length === 0) {
    return (
      <div
        className="rounded-2xl border border-dashed border-border bg-muted/10 p-4 text-sm text-muted-foreground"
        role="status"
      >
        <CaretakerI18nLabel labelKey="offlineQueueEmpty" />
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-500/10"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">
            <CaretakerI18nFormat
              labelKey="offlineQueueWaiting"
              values={{ count: items.length }}
            />
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            <CaretakerI18nLabel labelKey="offlineQueueHint" />
          </p>
        </div>
        <button data-workspace-action="true"
          type="button"
          onClick={handleSync}
          disabled={!online || isPending}
          aria-label="Sync offline queue now"
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <CaretakerI18nLabel labelKey="syncNow" />
        </button>
      </div>

      <ul className="mt-3 space-y-2 text-xs text-muted-foreground" aria-label="Queued offline items">
        {items.slice(0, 5).map((item) => (
          <li key={item.id} className="rounded-xl border border-border bg-background px-3 py-2">
            {item.kind === "meter_reading"
              ? `Meter reading · ${item.period}${item.photoKey ? " · photo" : ""}`
              : item.kind === "inspection"
                ? `Inspection · ${(item.notes || "log").slice(0, 40)}${item.photoKey ? " · photo" : ""}`
                : `Issue · ${item.title}${item.photoKey ? " · photo" : ""}`}
          </li>
        ))}
      </ul>

      {message ? (
        <p className="mt-3 text-xs text-foreground" role="status">
          {message}
        </p>
      ) : null}

      <button data-workspace-action="true"
        type="button"
        onClick={() => {
          clearOfflineQueue(scope);
          refresh();
          setMessage(null);
        }}
        className="mt-3 text-xs font-semibold text-muted-foreground underline-offset-2 hover:underline"
      >
        <CaretakerI18nLabel labelKey="clearQueue" />
      </button>
    </div>
  );
}