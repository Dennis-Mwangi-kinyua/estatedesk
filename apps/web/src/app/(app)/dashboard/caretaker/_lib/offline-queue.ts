import { offlineScopeKey, type OfflineQueueScope, type OfflineQueueItem } from "./offline-payload";
export type { OfflineQueueItem, OfflineMeterReadingItem, OfflineIssueItem, OfflineInspectionItem } from "./offline-payload";

export const CARETAKER_OFFLINE_QUEUE_KEY = "estatedesk-caretaker-offline-queue";
/** Background Sync tag registered with the service worker */
export const CARETAKER_OFFLINE_SYNC_TAG = "caretaker-offline-queue-sync";

function queueKey(scope: OfflineQueueScope) {
  return `${CARETAKER_OFFLINE_QUEUE_KEY}:${offlineScopeKey(scope)}`;
}

function readQueue(scope: OfflineQueueScope): OfflineQueueItem[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(queueKey(scope));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(scope: OfflineQueueScope, items: OfflineQueueItem[]) {
  window.localStorage.setItem(
    queueKey(scope),
    JSON.stringify(items),
  );
  window.dispatchEvent(new CustomEvent("caretaker-offline-queue-change"));
  requestBackgroundSync();
}

/** Ask the service worker to flush the queue when connectivity returns. */
export function requestBackgroundSync() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  void navigator.serviceWorker.ready
    .then((reg) => {
      const syncManager = (
        reg as ServiceWorkerRegistration & {
          sync?: { register: (tag: string) => Promise<void> };
        }
      ).sync;
      if (syncManager?.register) {
        return syncManager.register(CARETAKER_OFFLINE_SYNC_TAG);
      }
      return undefined;
    })
    .catch(() => {
      // Background Sync unsupported or denied — online panel still works.
    });
}

export function getOfflineQueueItems(scope: OfflineQueueScope) {
  return readQueue(scope);
}

export function enqueueOfflineItem(item: OfflineQueueItem) {
  const items = readQueue(item.owner);
  writeQueue(item.owner, [item, ...items]);
}

export function removeOfflineQueueItem(scope: OfflineQueueScope, id: string) {
  writeQueue(scope, readQueue(scope).filter((item) => item.id !== id));
}

export function clearOfflineQueue(scope: OfflineQueueScope) {
  writeQueue(scope, []);
}

export function createOfflineId() {
  return crypto.randomUUID();
}