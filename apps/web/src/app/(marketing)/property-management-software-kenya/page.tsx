import type { Metadata } from "next";
import { kenyaLandingContent } from "@/components/marketing/seo-landing-content";
import { SeoLandingPage } from "@/components/marketing/seo-landing-page";
import { publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: "Rental Property Management for Kenyan Landlords",
  description: kenyaLandingContent.summary,
  path: kenyaLandingContent.path,
  keywords: [
    "property management software Kenya",
    "M-Pesa rent collection software",
    "KRA eTIMS property management",
    "landlord software Kenya",
    "tenant management system Kenya",
    "rent tracking software Kenya",
    "water billing software Kenya",
    "vacant houses Kenya",
    "property manager software Nairobi",
    "Excel alternative for landlords Kenya",
  ],
});

export default function PropertyManagementSoftwareKenyaPage() {
  return <SeoLandingPage content={kenyaLandingContent} />;
}
