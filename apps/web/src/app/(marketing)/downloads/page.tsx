import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Download, Laptop, Monitor, Smartphone, Terminal } from "lucide-react";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";
import { DownloadInstallButton } from "@/components/pwa/download-install-button";
import { publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: "Download EstateDesk",
  description: "Install the EstateDesk web app or get EstateDesk for Windows, macOS, Ubuntu, Linux, iPhone, and Android.",
  path: "/downloads",
});

function publicDownloadUrl(value: string | undefined, matchesPlatform: (url: URL) => boolean) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && !url.username && !url.password && matchesPlatform(url) ? url.href : null;
  } catch {
    return null;
  }
}

export default function DownloadsPage() {
  const platforms = [
    {
      id: "windows", name: "Windows", icon: Monitor, description: "Windows setup executable",
      downloads: [{ label: "Download .exe", url: publicDownloadUrl(process.env.WINDOWS_DESKTOP_INSTALLER_URL, url => /\.exe$/i.test(url.pathname)) }],
    },
    {
      id: "macos", name: "macOS", icon: Laptop, description: "Mac disk image",
      downloads: [{ label: "Download .dmg", url: publicDownloadUrl(process.env.MACOS_DESKTOP_INSTALLER_URL, url => /\.dmg$/i.test(url.pathname)) }],
    },
    {
      id: "linux", name: "Ubuntu & Linux", icon: Terminal, description: "Debian package for Ubuntu or portable AppImage",
      downloads: [
        { label: "Download .deb", url: publicDownloadUrl(process.env.LINUX_DESKTOP_DEB_URL, url => /\.deb$/i.test(url.pathname)) },
        { label: "Download AppImage", url: publicDownloadUrl(process.env.LINUX_DESKTOP_APPIMAGE_URL, url => /\.appimage$/i.test(url.pathname)) },
      ],
    },
    {
      id: "ios", name: "iPhone & iPad", icon: Smartphone, description: "Apple App Store",
      downloads: [{ label: "Open App Store", url: publicDownloadUrl(process.env.IOS_APP_STORE_URL, url => url.hostname === "apps.apple.com" && /\/app\/(?:[^/]+\/)?id\d+\/?$/.test(url.pathname)) }],
    },
    {
      id: "android", name: "Android", icon: Smartphone, description: "Google Play Store",
      downloads: [{ label: "Open Google Play", url: publicDownloadUrl(process.env.ANDROID_GOOGLE_PLAY_URL, url => url.hostname === "play.google.com" && url.pathname === "/store/apps/details" && url.searchParams.get("id") === "ke.co.estatedesk.mobile") }],
    },
  ];

  return (
    <div className="ed-theme-page ed-mobile-surface min-h-dvh bg-background text-foreground">
      <PublicAccessHeader active="downloads" />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
        <header className="max-w-2xl">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Download EstateDesk</h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg">Install the web app or choose a download for your device. Use the same EstateDesk account on every platform.</p>
        </header>

        <section aria-labelledby="web-app" className="mt-8 grid gap-7 rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-8 lg:grid-cols-2 lg:gap-12">
          <div>
            <Image src="/icons/icon-192.png" width={56} height={56} className="rounded-2xl" alt="" />
            <h2 id="web-app" className="mt-4 text-2xl font-semibold tracking-tight">EstateDesk web app</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Add EstateDesk to your home screen or desktop directly from a supported browser.</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <DownloadInstallButton />
              <Link href="/login" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4">
                Open in browser <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </div>
          <dl className="grid content-center gap-4 border-t border-primary/15 pt-5 text-sm lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div><dt className="font-semibold">Chrome or Edge on desktop</dt><dd className="mt-1 text-muted-foreground">Use the install icon in the address bar or the app install option in the browser menu.</dd></div>
            <div><dt className="font-semibold">Safari on Mac</dt><dd className="mt-1 text-muted-foreground">Choose File → Add to Dock where available.</dd></div>
            <div><dt className="font-semibold">Safari on iPhone or iPad</dt><dd className="mt-1 text-muted-foreground">Tap Share → Add to Home Screen, then enable Open as Web App if shown.</dd></div>
            <div><dt className="font-semibold">Chrome on Android</dt><dd className="mt-1 text-muted-foreground">Open the browser menu and tap Install app or Add to Home screen.</dd></div>
          </dl>
        </section>

        <section aria-labelledby="device-apps" className="mt-10">
          <h2 id="device-apps" className="text-2xl font-semibold tracking-tight">Desktop and mobile apps</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {platforms.map(({ id, name, icon: Icon, description, downloads }) => {
              const available = downloads.flatMap(({ label, url }) => url ? [{ label, url }] : []);
              return (
                <article key={id} aria-labelledby={id} className="flex flex-col rounded-xl border border-border bg-card p-5">
                  <div className="flex items-start gap-3">
                    <span className="rounded-lg bg-primary/10 p-2.5 text-primary"><Icon aria-hidden="true" className="size-5" /></span>
                    <div>
                      <h3 id={id} className="text-lg font-semibold">{name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
                    </div>
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2 pt-5">
                    {available.length ? available.map(({ label, url }) => (
                      <a key={label} href={url} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2">
                        <Download aria-hidden="true" className="size-4 shrink-0" /> {label}
                      </a>
                    )) : <p className="text-sm text-muted-foreground">Coming soon</p>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
      <PublicAccessFooter />
    </div>
  );
}
