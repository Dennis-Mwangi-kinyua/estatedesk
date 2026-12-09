"use client";

import { useEffect, useState } from "react";
import { productUpdatesSchema, type ProductUpdateNotice } from "@estatedesk/contracts/mobile";
import { ProductUpdatesDialog } from "./dialog";

export function ProductUpdatesFeed({ initialUpdates }: { initialUpdates: ProductUpdateNotice[] }) {
  const [updates, setUpdates] = useState(initialUpdates);
  useEffect(() => {
    let controller: AbortController | undefined;
    async function refresh() {
      if (document.visibilityState !== "visible" || controller) return;
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch("/api/product-updates", { cache: "no-store", signal: request.signal });
        if (response.ok) {
          const result = productUpdatesSchema.safeParse(await response.json());
          if (!request.signal.aborted && result.success) setUpdates(result.data.updates);
        }
      } catch {
        // Keep previously loaded updates visible while disconnected.
      } finally {
        controller = undefined;
      }
    }
    const timer = window.setInterval(refresh, 5 * 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return updates.length ? <ProductUpdatesDialog key={updates.map(update => update.id).join(",")} updates={updates} /> : null;
}
