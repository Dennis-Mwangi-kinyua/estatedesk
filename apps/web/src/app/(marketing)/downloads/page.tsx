import type { Metadata } from "next";
import Link from "next/link";
import { Download, Monitor } from "lucide-react";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";
import { publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: "Download EstateDesk",
  description: "Get the EstateDesk desktop app for Windows or sign in from your browser.",
  path: "/downloads",
});

function windowsInstallerUrl() {
  try {
    const url = new URL(process.env.WINDOWS_DESKTOP_INSTALLER_URL ?? "");
    if (url.protocol === "https:" && !url.username && !url.password && /\.exe$/i.test(url.pathname)) return url.href;
  } catch {
    // A missing or invalid release URL leaves the public download unavailable.
  }
  return null;
}

export default function DownloadsPage() {
  const installer = windowsInstallerUrl();

  return (
    <main className="ed-theme-page ed-mobile-surface min-h-dvh bg-background text-foreground">
      <PublicAccessHeader active="downloads" />
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">Download EstateDesk</h1>
        <p className="mt-3 text-base text-muted-foreground">Use your existing EstateDesk account on Windows or in your browser.</p>
        <section aria-labelledby="windows-download" className="mt-8 max-w-2xl rounded-xl border border-border bg-card p-5 sm:p-8">
          <Monitor aria-hidden="true" className="h-6 w-6 text-primary" />
          <h2 id="windows-download" className="mt-4 text-xl font-semibold">EstateDesk for Windows</h2>
          {installer ? (
            <>
              <p className="mt-2 text-sm text-muted-foreground">Download the installer, run the setup file, then sign in to EstateDesk.</p>
              <a href={installer} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2">
                <Download aria-hidden="true" className="h-4 w-4" /> Download for Windows
              </a>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">The public Windows installer is coming soon.</p>
          )}
          <Link href="/login" className="mt-4 flex min-h-11 w-fit items-center text-sm font-semibold text-primary underline underline-offset-4">
            Sign in from your browser
          </Link>
        </section>
      </div>
      <PublicAccessFooter />
    </main>
  );
}
