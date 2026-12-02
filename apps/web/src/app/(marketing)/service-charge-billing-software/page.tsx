import type { Metadata } from "next";
import { SeoLandingPage } from "@/components/marketing/seo-landing-page";
import { productSeoLandings } from "@/lib/product-seo-landings";
import { publicPageMetadata } from "@/lib/seo";

const content = productSeoLandings.serviceCharges;

export const metadata: Metadata = publicPageMetadata({
  title: content.title,
  description: content.summary,
  path: content.path,
});

export default function Page() {
  return <SeoLandingPage content={content} />;
}
