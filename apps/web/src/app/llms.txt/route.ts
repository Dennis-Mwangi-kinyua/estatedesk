import { guidePublicIndexItems } from "@/lib/guides";
import { productFeatures } from "@/lib/product-features";
import { publicSiteIndexWithUrls } from "@/lib/public-site-index";
import { SITE_DESCRIPTION, SITE_NAME, absoluteUrl } from "@/lib/seo";

export async function GET() {
  const pages = publicSiteIndexWithUrls().filter((page) => !page.path.startsWith("/guides"));
  const content = [
    `# ${SITE_NAME}`,
    "",
    SITE_DESCRIPTION,
    "",
    "## Primary Public Pages",
    ...pages.flatMap((page) => [
      "",
      `- ${page.title}: ${page.url}`,
      `  ${page.description}`,
    ]),
    "",
    "## Property Management Guides",
    ...guidePublicIndexItems.flatMap((guide) => [
      "",
      `- ${guide.title}: ${absoluteUrl(guide.path)}`,
      `  ${guide.description}`,
    ]),
    "",
    "## Market Scope",
    "Kenya is EstateDesk's home operating market. Owners abroad can review records shared by their Kenyan managing team. For properties operating elsewhere in Africa or the Middle East, confirm currency, payments, statutory reporting and language requirements before rollout. English regional pages do not imply local integrations or Arabic application support.",
    "",
    "## What EstateDesk Does",
    ...productFeatures.map(feature => `- ${feature.title}: ${feature.description}`),
    "",
    "## Indexing Notes",
    "- Public marketing, pricing, guides, careers, service providers, rental listings, short stays and sign-in pages are available for search discovery.",
    "- Login-required dashboards (org, tenant, caretaker, landlord, platform), API routes, and /print work orders are noindex and disallowed in robots.txt.",
    "- Utility pages such as offline, account suspension notices, invite acceptance, and are-you-lost remain out of the index.",
    "- LLM crawlers (GPTBot, Google-Extended, CCBot) are blocked from private operational routes via robots.txt.",
  ].join("\n");

  return new Response(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
