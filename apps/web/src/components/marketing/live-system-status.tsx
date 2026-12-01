"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type Check =
  | { state: "checking" }
  | { state: "operational" | "degraded" | "unknown"; time: string };

const labels = {
  checking: "Checking application health…",
  operational: "Public application is responding normally",
  degraded: "Public application reports degraded health",
  unknown: "Application health could not be verified",
};

export function LiveSystemStatus() {
  const [check, setCheck] = useState<Check>({ state: "checking" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    const timeout = window.setTimeout(() => request.abort(), 8_000);
    let active = true;

    async function refresh() {
      let state: "operational" | "degraded" | "unknown" = "unknown";
      try {
        const response = await fetch("/api/health", {
          cache: "no-store",
          signal: request.signal,
        });
        const result = await response.json();
        if (result?.service === "estatedesk") {
          if (response.ok && result.status === "ok") state = "operational";
          if (response.status === 503 && result.status === "degraded") state = "degraded";
        }
      } catch {
        // The endpoint may be unreachable or return a hosting error page.
      } finally {
        window.clearTimeout(timeout);
        if (active) setCheck({ state, time: new Date().toISOString() });
      }
    }

    void refresh();
    return () => {
      active = false;
      window.clearTimeout(timeout);
      request.abort();
    };
  }, [attempt]);

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">Live application check</h2>
      <div role="status" className="mt-2 space-y-1">
        <p className="font-medium">{labels[check.state]}</p>
        {check.state !== "checking" && (
          <p className="text-sm text-muted-foreground">
            Checked at <time dateTime={check.time}>{new Date(check.time).toLocaleTimeString()}</time> (your local time)
          </p>
        )}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">This checks the public application and its required configuration. Database, payments and messaging have separate checks.</p>
      <Button
        type="button"
        variant="outline"
        className="mt-4 min-h-11"
        disabled={check.state === "checking"}
        onClick={() => {
          setCheck({ state: "checking" });
          setAttempt(attempt + 1);
        }}
      >
        Check again
      </Button>
    </section>
  );
}
