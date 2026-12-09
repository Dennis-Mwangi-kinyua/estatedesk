import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicContainer } from "@/components/marketing/public-container";
import { PublicFaqItem } from "@/components/marketing/public-faq-item";
import { PublicPage } from "@/components/marketing/public-page";
import { publicPrimaryAction, publicSecondaryAction } from "@/components/marketing/public-action";
import { ContentDepthStack } from "@/components/marketing/content-depth-sections";
import { serializeJsonForHtml } from "@/lib/security/safe-json";
import {
  faqJsonLd,
  marketingFaqItems,
  pricingFaqItems,
  regionalFaqItems,
  searchIntentFaqItems,
} from "@/components/marketing/seo-faq";
import { guideTopicLink, sharedWorkflowScenarios } from "@/lib/content-depth/site-topics";
import { absoluteUrl, publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: "Property Management Software FAQ for Kenya, East Africa and Dubai",
  description:
    "Detailed EstateDesk FAQ for landlords and property managers in Kenya, East Africa, Dubai, and global rental markets: tenant records, rent tracking, water billing, vacancies, caretakers, inspections, reports, pricing, and searchable property operations.",
  path: "/faq",
  keywords: [
    "EstateDesk FAQ",
    "property management software FAQ Kenya",
    "landlord software questions Kenya",
    "tenant management system FAQ",
    "rent management software FAQ",
    "water billing software questions Kenya",
    "caretaker management software Kenya",
    "vacant houses system Kenya",
    "property management software East Africa FAQ",
    "property management software Dubai FAQ",
    "property management software UAE FAQ",
    "diaspora landlord property management software",
    "remote landlord software",
    "best property management software Kenya",
    "Excel alternative for landlords",
    "unpaid rent tracking software",
    "property maintenance software Kenya",
    "cloud property management software",
  ],
});

const faqSections = [
  {
    title: "Using EstateDesk",
    description: "Product, operations, tenant, billing, and team access questions.",
    items: marketingFaqItems,
  },
  {
    title: "Regions and remote management",
    description: "Worldwide, East Africa, Dubai, UAE, and diaspora landlord questions.",
    items: regionalFaqItems,
  },
  {
    title: "Search questions landlords ask",
    description: "High-intent questions about software, rent, vacancies, and remote work.",
    items: searchIntentFaqItems,
  },
  {
    title: "Plans and pricing",
    description: "What is included in Free, Pro, Plus, and Custom.",
    items: pricingFaqItems,
  },
] as const;

export default function FaqPage() {
  const allItems = faqSections.flatMap((section) => section.items);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${absoluteUrl("/faq")}#webpage`,
        name: "EstateDesk property management software FAQ for Kenya, East Africa and Dubai",
        url: absoluteUrl("/faq"),
        description:
          "Detailed answers about EstateDesk property management software for landlords, property managers, caretakers, tenants, pricing, rent tracking, water billing, vacancies, inspections, and reports across Kenya, East Africa, Dubai, UAE, and global rental markets.",
        isPartOf: {
          "@type": "WebSite",
          name: "EstateDesk",
          url: absoluteUrl("/"),
        },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${absoluteUrl("/faq")}#software`,
        name: "EstateDesk",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: absoluteUrl("/"),
        description:
          "Cloud property management software for landlords, property managers, caretakers, tenants, real estate teams, and remote property owners.",
        areaServed: [
          { "@type": "Country", name: "Kenya" },
          { "@type": "Country", name: "Uganda" },
          { "@type": "Country", name: "Tanzania" },
          { "@type": "Country", name: "Rwanda" },
          { "@type": "Country", name: "United Arab Emirates" },
        ],
        audience: [
          { "@type": "Audience", audienceType: "Landlords" },
          { "@type": "Audience", audienceType: "Property managers" },
          { "@type": "Audience", audienceType: "Real estate agencies" },
          { "@type": "Audience", audienceType: "Caretakers" },
          { "@type": "Audience", audienceType: "Diaspora landlords" },
        ],
        offers: [
          { "@type": "Offer", name: "Free", price: "0", priceCurrency: "KES" },
          { "@type": "Offer", name: "Pro", price: "3000", priceCurrency: "KES" },
          { "@type": "Offer", name: "Plus", price: "6500", priceCurrency: "KES" },
          { "@type": "Offer", name: "Custom", price: "0", priceCurrency: "KES" },
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: absoluteUrl("/"),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "FAQ",
            item: absoluteUrl("/faq"),
          },
        ],
      },
      faqJsonLd(allItems),
    ],
  };

  return (
    <PublicPage active="faq">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonForHtml(jsonLd) }}
      />

      <section className="border-b border-border bg-card">
        <PublicContainer className="py-10 sm:py-14 lg:py-16">
          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
            EstateDesk property management software FAQ for Kenya, East Africa and Dubai
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            Detailed answers for landlords, property managers, caretakers,
            tenants, diaspora landlords, and real estate teams comparing
            property management software in Kenya, East Africa, Dubai, the
            UAE, and other rental markets. Learn how EstateDesk handles rent
            tracking, tenant records, water billing, vacancies, inspections,
            staff access, reports, remote management, and pricing.
          </p>
          <Link href="/contact" className={`${publicPrimaryAction} mt-5`}>
            Contact support
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </PublicContainer>
      </section>

      <section className="py-10 sm:py-12 lg:py-14">
        <PublicContainer className="grid gap-6">
          <nav aria-label="FAQ sections" className="grid gap-2 sm:grid-cols-2">
            {faqSections.map((section) => (
              <a
                key={section.title}
                href={`#${section.title.toLowerCase().replaceAll(" ", "-")}`}
                className={publicSecondaryAction}
              >
                {section.title}
              </a>
            ))}
          </nav>

          {faqSections.map((section) => (
            <section
              key={section.title}
              id={section.title.toLowerCase().replaceAll(" ", "-")}
              className="grid scroll-mt-24 gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5 lg:grid-cols-[280px_minmax(0,1fr)] lg:p-6"
            >
              <div>
                <h2 className="text-xl font-semibold tracking-tight">{section.title}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{section.description}</p>
              </div>
              <div className="grid min-w-0 gap-3">
                {section.items.map((item) => (
                  <PublicFaqItem key={item.question} question={item.question}>
                    {item.answer}
                  </PublicFaqItem>
                ))}
              </div>
            </section>
          ))}
        </PublicContainer>
      </section>

      <ContentDepthStack
        scenarios={[...sharedWorkflowScenarios]}
        scenariosTitle="Workflow scenarios behind the FAQ"
        guidesTitle="Long-form guides and product paths"
        guides={[
          guideTopicLink("kenya-rental-operations"),
          guideTopicLink("rent-tracking-workflow"),
          guideTopicLink("tenant-issue-tracking"),
          {
            title: "Property management guides hub",
            href: "/guides",
            description:
              "Browse all EstateDesk workflow guides for rent, water billing, caretakers, vacancies, and move-outs.",
          },
        ]}
      />
    </PublicPage>
  );
}
