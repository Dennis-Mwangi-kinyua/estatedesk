"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { isStandaloneDisplayMode } from "@/lib/pwa/client";

type InstallPrompt = Event & {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function DownloadInstallButton() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    function capture(event: Event) {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    }

    function markInstalled() {
      setInstalled(true);
      setPrompt(null);
    }

    if (isStandaloneDisplayMode()) markInstalled();
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", markInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", markInstalled);
    };
  }, []);

  async function install() {
    if (!prompt || pending) return;
    setPending(true);
    setFailed(false);
    try {
      const result = await prompt.prompt();
      if (result.outcome === "accepted") setInstalled(true);
    } catch {
      setFailed(true);
    } finally {
      setPrompt(null);
      setPending(false);
    }
  }

  if (installed) return <p role="status" className="text-sm font-semibold text-primary">EstateDesk web app installed</p>;
  if (!prompt) return failed ? <p role="status" className="text-sm">Use the browser installation steps below.</p> : null;

  return (
    <button type="button" onClick={install} disabled={pending} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60">
      <Download aria-hidden="true" className="size-4" />
      {pending ? "Opening installer…" : "Install web app"}
    </button>
  );
}
