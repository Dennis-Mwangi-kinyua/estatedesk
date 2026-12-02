"use client";

import {
  idbDelete,
  idbGet,
  idbPut,
  OFFLINE_STORES,
} from "./offline-idb";

type OfflinePhotoRecord = {
  blob: Blob;
  fileName: string;
  mimeType: string;
  size: number;
};

export async function saveOfflinePhoto(key: string, file: File) {
  await idbPut<OfflinePhotoRecord>(OFFLINE_STORES.photos, key, {
    blob: file,
    fileName: file.name,
    mimeType: file.type,
    size: file.size,
  });
}

export async function loadOfflinePhoto(key: string) {
  return idbGet<OfflinePhotoRecord>(OFFLINE_STORES.photos, key);
}

export async function removeOfflinePhoto(key: string) {
  await idbDelete(OFFLINE_STORES.photos, key);
}

export async function offlinePhotoToPayload(key: string) {
  const record = await loadOfflinePhoto(key);
  if (!record) return null;

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(record.blob);
  });
  return {
    base64,
    fileName: record.fileName,
    mimeType: record.mimeType,
    size: record.size,
  };
}