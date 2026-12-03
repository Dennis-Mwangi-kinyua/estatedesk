import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Download, Laptop, Monitor, Smartphone, Terminal } from "lucide-react";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";
import { DownloadInstallButton } from "@/components/pwa/download-install-button";
import { serializeJsonForHtml } from "@/lib/security/safe-json";
import { DOWNLOADS_DESCRIPTION, DOWNLOADS_TITLE, publicDownloadPath } from "@/lib/public-downloads";
import { absoluteUrl, publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: DOWNLOADS_TITLE,
  description: DOWNLOADS_DESCRIPTION,
  path: "/downloads",
  keywords: ["EstateDesk Windows download", "property management desktop app", "offline caretaker meter readings"],
});

export const dynamic = "force-dynamic";

export default function DownloadsPage() {
  const windowsDownload = publicDownloadPath("windows");
  const platforms = [
    {
      id: "windows", installId: "install-chromium", name: "Windows", icon: Monitor, description: "EstateDesk desktop setup for Windows",
      downloads: [{ label: "Download Windows installer (.exe)", url: windowsDownload }],
    },
    {
      id: "macos", installId: "install-macos", name: "macOS", icon: Laptop, description: "Mac disk image",
      downloads: [{ label: "Download macOS installer (.dmg)", url: publicDownloadPath("macos") }],
    },
    {
      id: "linux", installId: "install-chromium", name: "Ubuntu & Linux", icon: Terminal, description: "Debian package for Ubuntu or portable AppImage",
      downloads: [
        { label: "Download .deb", url: publicDownloadPath("linux-deb") },
        { label: "Download AppImage", url: publicDownloadPath("linux-appimage") },
      ],
    },
    {
      id: "ios", installId: "install-ios", name: "iPhone & iPad", icon: Smartphone, description: "Install on iPhone or iPad",
      downloads: [{ label: "Open App Store", url: publicDownloadPath("ios") }],
    },
    {
      id: "android", installId: "install-android", name: "Android", icon: Smartphone, description: "Google Play or direct installation",
      downloads: [
        { label: "Open Google Play", url: publicDownloadPath("android") },
        { label: "Download Android installer (.apk)", url: publicDownloadPath("android-apk") },
      ],
    },
  ];

  const downloadPageUrl = absoluteUrl("/downloads");
  const downloadPageSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${downloadPageUrl}#webpage`,
    url: downloadPageUrl,
    name: DOWNLOADS_TITLE,
    description: DOWNLOADS_DESCRIPTION,
    isPartOf: { "@id": absoluteUrl("/#website") },
    about: { "@id": absoluteUrl("/#software") },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: platforms.flatMap(({ name, downloads }) =>
        downloads.flatMap(({ label, url }) => url ? [{ name: `${name}: ${label}`, url: url.startsWith("/") ? absoluteUrl(url) : url }] : []),
      ).map((download, index) => ({ "@type": "ListItem", position: index + 1, ...download })),
    },
  };

  return (
    <div className="ed-theme-page ed-mobile-surface min-h-dvh bg-background text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonForHtml(downloadPageSchema) }} />
      <PublicAccessHeader active="downloads" />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
        <header className="max-w-2xl">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Download EstateDesk</h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg">Install EstateDesk from your browser or choose a native installer where available. Use the same EstateDesk account on every device.</p>
          {windowsDownload && (
            <a href={windowsDownload} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
              <Download aria-hidden="true" className="size-4 shrink-0" /> Download for Windows (.exe)
            </a>
          )}
        </header>

        <section aria-labelledby="web-app" className="mt-8 grid gap-7 rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-8 lg:grid-cols-2 lg:gap-12">
          <div>
            <Image src="/icons/icon-192.png" width={56} height={56} className="rounded-2xl" alt="" />
            <h2 id="web-app" className="mt-4 text-2xl font-semibold tracking-tight">EstateDesk web app</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Use the full EstateDesk workspace in a supported browser or install it on your home screen or desktop.</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <DownloadInstallButton />
              <Link href="/login" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4">
                Open in browser <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </div>
          <dl className="grid content-center gap-4 border-t border-primary/15 pt-5 text-sm lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div id="install-chromium" className="scroll-mt-24"><dt className="font-semibold">Chrome or Edge on desktop</dt><dd className="mt-1 text-muted-foreground">Use the install icon in the address bar or the app install option in the browser menu.</dd></div>
            <div id="install-macos" className="scroll-mt-24"><dt className="font-semibold">Safari on Mac</dt><dd className="mt-1 text-muted-foreground">Choose File → Add to Dock where available.</dd></div>
            <div id="install-ios" className="scroll-mt-24"><dt className="font-semibold">Safari on iPhone or iPad</dt><dd className="mt-1 text-muted-foreground">Tap Share → Add to Home Screen, then enable Open as Web App if shown.</dd></div>
            <div id="install-android" className="scroll-mt-24"><dt className="font-semibold">Chrome on Android</dt><dd className="mt-1 text-muted-foreground">Open the browser menu and tap Install app or Add to Home screen.</dd></div>
          </dl>
        </section>

        <section aria-labelledby="device-apps" className="mt-10">
          <h2 id="device-apps" className="text-2xl font-semibold tracking-tight">Desktop and mobile apps</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {platforms.map(({ id, installId, name, icon: Icon, description, downloads }) => {
              const available = downloads.flatMap(({ label, url }) => url ? [{ label, url }] : []);
              return (
                <article key={id} aria-labelledby={id} className="flex scroll-mt-24 flex-col rounded-xl border border-border bg-card p-5">
                  <div className="flex items-start gap-3">
                    <span className="rounded-lg bg-primary/10 p-2.5 text-primary"><Icon aria-hidden="true" className="size-5" /></span>
                    <div>
                      <h3 id={id} className="text-lg font-semibold">{name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{available.length ? description : "Install EstateDesk from a supported browser."}</p>
                    </div>
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2 pt-5">
                    {available.length ? available.map(({ label, url }) => (
                      <a key={label} href={url} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2">
                        <Download aria-hidden="true" className="size-4 shrink-0" /> {label}
                      </a>
                    )) : (
                      <a href={`#${installId}`} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2">
                        <Download aria-hidden="true" className="size-4 shrink-0" /> Install web app on {name}
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="offline-work" className="mt-10 max-w-3xl">
          <h2 id="offline-work" className="text-2xl font-semibold tracking-tight">Working offline in EstateDesk</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Sign in and open the caretaker meter reading or maintenance report form while connected.
            If the connection drops, use Save offline to keep the reading or report with photo evidence on your device.
            EstateDesk syncs the queue when the signed-in caretaker workspace reconnects or reopens online.
            Live balances, payment posting and other server records require an internet connection.
          </p>
        </section>
      </main>
      <PublicAccessFooter />
    </div>
  );
}
