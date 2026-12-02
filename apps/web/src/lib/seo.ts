import type { Metadata } from "next";

export const SITE_NAME = "EstateDesk";
export const SITE_TITLE = "Property Management Software in Kenya | EstateDesk";
export const SITE_DESCRIPTION =
  "EstateDesk helps Kenyan landlords and agents manage M-Pesa rent, tenant portals, service charges, property accounting, maintenance and short stays.";
export const DEFAULT_SITE_URL = "https://estatedesk.co.ke";

export const PUBLIC_LOCALES = [
  "en",
  "en-KE",
  "en-UG",
  "en-TZ",
  "en-RW",
  "en-AE",
  "en-US",
  "en-GB",
  "en-CA",
  "en-AU",
  "en-ZA",
  "en-IN",
] as const;

export function getSiteUrl() {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    DEFAULT_SITE_URL;

  try {
    const url = new URL(raw.trim());
    if (!["https:", "http:"].includes(url.protocol)) return DEFAULT_SITE_URL;
    if (["estatedesk.co.ke", "www.estatedesk.co.ke"].includes(url.hostname)) {
      return DEFAULT_SITE_URL;
    }
    // Site configuration is an origin; paths and queries must not leak into canonicals.
    return url.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function absoluteUrl(path = "/") {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getSiteUrl()}${normalizedPath}`;
}

export function publicPageMetadata({
  title,
  description,
  path = "/",
  keywords = [],
  type = "website",
}: {
  title: string;
  description: string;
  path?: string;
  keywords?: readonly string[];
  type?: "website" | "article";
}): Metadata {
  const url = absoluteUrl(path);
  const resolvedTitle = title.includes(SITE_NAME) ? title : `${title} - ${SITE_NAME}`;
  return {
    title: {
      absolute: resolvedTitle,
    },
    applicationName: SITE_NAME,
    publisher: SITE_NAME,
    creator: SITE_NAME,
    category: "Property management software",
    description,
    keywords: keywords.length ? [...new Set(keywords)] : undefined,
    alternates: {
      canonical: url,
      languages: {
        en: url,
        "x-default": url,
      },
    },
    openGraph: {
      title: resolvedTitle,
      description,
      url,
      siteName: SITE_NAME,
      type,
      locale: "en_KE",
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: resolvedTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: resolvedTitle,
      description,
      images: ["/opengraph-image"],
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
  };
}

export function noIndexPageMetadata({
  title,
  description,
  path = "/",
}: {
  title: string;
  description: string;
  path?: string;
}): Metadata {
  const url = absoluteUrl(path);
  const resolvedTitle = title.includes(SITE_NAME) ? title : `${title} - ${SITE_NAME}`;

  return {
    title: {
      absolute: resolvedTitle,
    },
    applicationName: SITE_NAME,
    publisher: SITE_NAME,
    creator: SITE_NAME,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: resolvedTitle,
      description,
      url,
      siteName: SITE_NAME,
      type: "website",
      locale: "en_KE",
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: resolvedTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: resolvedTitle,
      description,
      images: ["/opengraph-image"],
    },
    robots: {
      index: false,
      follow: true,
      googleBot: {
        index: false,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
  };
}

export const privatePageMetadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export const authPageMetadata: Metadata = {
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
};
