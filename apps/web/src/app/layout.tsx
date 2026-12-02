import { LogoutFeedback } from "@/components/shared/logout-feedback";
import { ScheduledUpdateBanner } from "@/features/platform-updates/banner";
import { Suspense } from "react";
import { SiteExperience } from "@/components/shared/site-experience";
import type { Metadata, Viewport } from "next";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";
import { WebVitalsReporter } from "@/components/monitoring/web-vitals-reporter";
import { MobileSwipeBack } from "@/components/navigation/mobile-swipe-back";
import { PwaLaunchScreen } from "@/components/pwa/pwa-launch-screen";
import { PwaExperienceLoader } from "@/components/pwa/pwa-experience-loader";
import { ServiceWorkerRegistration } from "@/components/pwa/service-worker-registration";
import { ServiceWorkerUpdatePrompt } from "@/components/pwa/service-worker-update-prompt";
import { SkipToMain } from "@/components/layout/skip-to-main";
import { IncidentBanner } from "@/components/marketing/incident-banner";
import { ThemeProvider } from "@/components/theme/theme-provider";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
  getSiteUrl,
} from "@/lib/seo";
import "./globals.css";
import "./system-glass.css";
import "./modern-ui.css";
import "./site-experience.css";
import "./soft-ui.css";
import "./theme-controls.css";
import "./public-workspace.css";
import "./brand-tokens.css";
import "./brand-ui.css";
import "./mobile-compatibility.css";

const siteUrl = getSiteUrl();
const googleSiteVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
const bingSiteVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: SITE_NAME,
  manifest: "/manifest.webmanifest",
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "Property management software",
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    siteName: SITE_NAME,
    type: "website",
    locale: "en_KE",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "EstateDesk property management software",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/opengraph-image"],
  },
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-144.png", sizes: "144x144", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: {
    google: googleSiteVerification,
    other: bingSiteVerification
      ? {
          "msvalidate.01": bingSiteVerification,
        }
      : undefined,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#14634e" },
    { media: "(prefers-color-scheme: dark)", color: "#101c18" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {

  return (
    <html
      lang="en"
      className="antialiased"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        {/* Parser-blocking first-party script applies the saved theme before paint. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script id="estatedesk-theme-init" src="/theme-init.js" />
      </head>
      <body className="estate-glass-system ed-mobile-first min-h-dvh bg-background antialiased">
        <PwaLaunchScreen />
        <SkipToMain />
        <ThemeProvider>
          <MarketingAnalytics />
          <WebVitalsReporter />
          <MobileSwipeBack />
          <SiteExperience />
          <LogoutFeedback />
          <ServiceWorkerRegistration />
          <ServiceWorkerUpdatePrompt />
          <PwaExperienceLoader />
          <div id="main-content" tabIndex={-1} className="ed-mobile-first-root min-h-dvh w-full min-w-0">
            <Suspense fallback={null}><IncidentBanner /></Suspense>
            {children}
          </div>
          <ScheduledUpdateBanner />
        </ThemeProvider>
      </body>
    </html>
  );
}
