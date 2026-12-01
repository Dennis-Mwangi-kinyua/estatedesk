import type { Metadata } from "next";
import Link from "next/link";
import { Download, Monitor, Smartphone } from "lucide-react";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";
import { publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: "Download EstateDesk",
  description: "Get EstateDesk for Windows, iOS, or Android, or sign in from your browser.",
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
      id: "windows", name: "Windows", icon: Monitor, action: "Download for Windows",
      url: publicDownloadUrl(process.env.WINDOWS_DESKTOP_INSTALLER_URL, url => /\.exe$/i.test(url.pathname)),
    },
    {
      id: "ios", name: "iOS", icon: Smartphone, action: "Download on the App Store",
      url: publicDownloadUrl(process.env.IOS_APP_STORE_URL, url => url.host === "apps.apple.com" &&
        /\/app\/(?:[^/]+\/)?id\d+\/?$/.test(url.pathname)),
    },
    {
      id: "android", name: "Android", icon: Smartphone, action: "Get it on Google Play",
      url: publicDownloadUrl(process.env.ANDROID_GOOGLE_PLAY_URL, url => url.host === "play.google.com" &&
        url.pathname === "/store/apps/details" && url.searchParams.get("id") === "ke.co.estatedesk.mobile"),
    },
  ];

  return (
    <main className="ed-theme-page ed-mobile-surface min-h-dvh bg-background text-foreground">
      <PublicAccessHeader active="downloads" />
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">Download EstateDesk</h1>
        <p className="mt-3 text-base text-muted-foreground">Use your EstateDesk account across your devices.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {platforms.map(({ id, name, icon: Icon, action, url }) => (
            <section key={id} aria-labelledby={id} className="rounded-xl border border-border bg-card p-5 sm:p-6">
              <Icon aria-hidden="true" className="h-6 w-6 text-primary" />
              <h2 id={id} className="mt-4 text-xl font-semibold">{name}</h2>
              {url ? (
                <a href={url} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2">
                  <Download aria-hidden="true" className="h-4 w-4 shrink-0" /> {action}
                </a>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">Coming soon</p>
              )}
            </section>
          ))}
        </div>
        <Link href="/login" className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4">
          Sign in from your browser
        </Link>
      </div>
      <PublicAccessFooter />
    </main>
  );
}
