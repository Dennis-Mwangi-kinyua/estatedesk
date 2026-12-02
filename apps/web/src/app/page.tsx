import type { Metadata } from "next";
import MarketingHomePage from "@/components/marketing/marketing-home-page";
import { publicPageMetadata, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/seo";

export const revalidate = 60;

export const metadata: Metadata = publicPageMetadata({
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  path: "/",
  keywords: ["property management software Kenya", "landlord software Kenya", "rental property management Kenya"],
});

export default MarketingHomePage;
