import { publicPrimaryAction, publicSecondaryAction } from "@/components/marketing/public-action";
import Link from "@/components/navigation/workspace-link";
import { ArrowRight, ChevronDown, ChevronRight } from "lucide-react";
import { CircleCheck as CheckCircle2 } from "@/components/shared/colored-icons";
import { ContentDepthStack } from "@/components/marketing/content-depth-sections";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";
import { type FaqItem, faqJsonLd } from "@/components/marketing/seo-faq";
import { getLandingContentDepth } from "@/lib/content-depth/landing-depth";
import { productSeoLandings } from "@/lib/product-seo-landings";
import { regionalMarketLinks } from "@/lib/seo-index";
import { absoluteUrl } from "@/lib/seo";
import { serializeJsonForHtml } from "@/lib/security/safe-json";

export type SeoLandingPageContent = {
  path: string;
  eyebrow: string;
  title: string;
  summary: string;
  intro: readonly string[];
  audienceTitle: string;
  audiences: readonly { title: string; body: string }[];
  featureTitle: string;
  features: readonly { title: string; body: string }[];
  benefitsTitle: string;
  benefits: readonly string[];
  howItWorksTitle: string;
  howItWorks: readonly { title: string; body: string }[];
  faq: readonly FaqItem[];
  ctaTitle: string;
  ctaBody: string;
  serviceType: string;
};

export function SeoLandingPage({ content }: { content: SeoLandingPageContent }) {
  const contentDepth = getLandingContentDepth(content.path);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${absoluteUrl(content.path)}#webpage`,
        name: content.title,
        url: absoluteUrl(content.path),
        description: content.summary,
        isPartOf: {
          "@type": "WebSite",
          name: "EstateDesk",
          url: absoluteUrl("/"),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "EstateDesk",
            item: absoluteUrl("/"),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Services",
            item: absoluteUrl("/services"),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: content.serviceType,
            item: absoluteUrl(content.path),
          },
        ],
      },
      {
        "@type": "Service",
        "@id": `${absoluteUrl(content.path)}#service`,
        name: content.title,
        serviceType: content.serviceType,
        url: absoluteUrl(content.path),
        provider: {
          "@type": "Organization",
          name: "EstateDesk",
          url: absoluteUrl("/"),
        },
        description: content.summary,
      },
      faqJsonLd(content.faq),
    ],
  };

  return (
    <div className="ed-theme-page ed-mobile-surface min-w-0">
      <PublicAccessHeader active="services" />
      <main id="main-content">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonForHtml(jsonLd) }}
        />
        <section aria-labelledby="landing-title" className="border-b border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 pb-10 pt-6 sm:px-6 sm:pb-14 lg:px-8 lg:pb-16">
            <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
              <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <li><Link href="/" className="underline-offset-4 hover:underline">EstateDesk</Link></li>
                <li className="flex items-center gap-2">
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
                  <Link href="/services" className="underline-offset-4 hover:underline">Services</Link>
                </li>
                <li aria-current="page" className="flex items-center gap-2 font-medium text-foreground">
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
                  {content.serviceType}
                </li>
              </ol>
            </nav>
            <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.45fr)] lg:items-center lg:gap-12">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-primary">{content.eyebrow}</p>
                <h1 id="landing-title" className="mt-3 max-w-3xl text-balance text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
                  {content.title}
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
                  {content.summary}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/register" data-workspace-action="true" className={publicPrimaryAction}>
                    Request access <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                  <Link href="/pricing" className={publicSecondaryAction}>View pricing</Link>
                </div>
              </div>
              <nav aria-label="On this page" className="ed-theme-muted-panel rounded-2xl p-5">
                <p className="text-sm font-semibold">On this page</p>
                <ul className="mt-2 divide-y divide-border">
                  {[
                    { id: "audience", label: content.audienceTitle },
                    { id: "features", label: content.featureTitle },
                    { id: "workflow", label: content.howItWorksTitle },
                    { id: "questions", label: "Frequently asked questions" },
                  ].map(({ id, label }) => (
                    <li key={id}>
                      <a href={`#${id}`} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
                        {label}
                        <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </div>
        </section>

        <section aria-label="Overview" className="bg-background py-8 sm:py-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid max-w-3xl gap-5 text-base leading-8 text-muted-foreground">
              {content.intro.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </div>
        </section>

        <section id="audience" tabIndex={-1} className="scroll-mt-24 border-y border-border bg-muted/35 py-10 sm:py-12 lg:py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {content.audienceTitle}
            </h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {content.audiences.map((item) => (
                <article key={item.title} className="ed-theme-card rounded-2xl border p-5">
                  <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="features" tabIndex={-1} className="scroll-mt-24 bg-background py-10 sm:py-12 lg:py-14">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:px-8">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {content.featureTitle}
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {content.features.map((feature) => (
                <article key={feature.title} className="ed-theme-card rounded-2xl border p-5">
                  <h3 className="text-base font-semibold text-foreground">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">{feature.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="ed-theme-band-inverse border-y border-white/10 py-10 sm:py-12 lg:py-14">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:px-8">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {content.benefitsTitle}
              </h2>
              <div className="mt-6 grid gap-3">
                {content.benefits.map((benefit) => (
                  <div key={benefit} className="flex gap-3 rounded-2xl border border-white/14 bg-white/[0.08] p-4">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                    <p className="text-sm leading-7 text-[#e5e7eb]">{benefit}</p>
                  </div>
                ))}
              </div>
            </div>
            <div id="workflow" tabIndex={-1} className="seo-steps-panel scroll-mt-24 rounded-2xl p-5 shadow-[0_22px_70px_rgba(0,0,0,0.28)]">
              <h3 className="seo-steps-heading text-lg font-semibold">{content.howItWorksTitle}</h3>
              <div className="mt-5 grid gap-3">
                {content.howItWorks.map((step, index) => (
                  <div
                    key={step.title}
                    className="seo-step-card flex gap-4 rounded-2xl p-4"
                  >
                    <span className="seo-step-number flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
                      {index + 1}
                    </span>
                    <div>
                      <p className="seo-step-title text-sm font-semibold">{step.title}</p>
                      <p className="seo-step-body mt-1 text-sm leading-7">{step.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl space-y-4 px-4 py-10 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-semibold">Explore EstateDesk by market</h2>
          <p className="text-muted-foreground">Choose the operating market for your property or explore remote owner oversight.</p>
          <nav aria-label="Property management markets" className="flex flex-wrap gap-4">
            {regionalMarketLinks.filter((item) => item.href !== content.path).map((item) => (
              <Link key={item.href} href={item.href} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">{item.title}</Link>
            ))}
            <Link href="/guides/manage-kenyan-rentals-from-uae" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">Guide to overseeing Kenyan rentals from the UAE</Link>
            <Link href="/pricing" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">Compare plans and pricing</Link>
          </nav>
        </section>

        <nav aria-label="Related property workflows" className="mx-auto flex max-w-6xl flex-wrap gap-x-5 px-4 pb-10 sm:px-6 lg:px-8">
          <Link href="/features" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">All EstateDesk features</Link>
          {Object.values(productSeoLandings).filter(landing => landing.path !== content.path).map(landing => (
            <Link key={landing.path} href={landing.path} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">{landing.serviceType}</Link>
          ))}
        </nav>

        {contentDepth ? <ContentDepthStack {...contentDepth} /> : null}

        <section id="questions" tabIndex={-1} className="scroll-mt-24 bg-background py-10 sm:py-12 lg:py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Questions about {content.serviceType.toLowerCase()}
            </h2>
            <div className="mt-7 grid gap-3">
              {content.faq.map((item) => (
                <details key={item.question} className="group ed-theme-card rounded-2xl border p-5">
                  <summary className="cursor-pointer list-none text-base font-semibold text-foreground">
                    <span className="inline-flex w-full items-start justify-between gap-4">
                      <span>{item.question}</span>
                      <ChevronDown aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground group-open:rotate-180" />
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-muted/35 py-10 sm:py-12 lg:py-14">
          <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {content.ctaTitle}
            </h2>
            <p className="mx-auto mt-3 max-w-3xl text-base leading-7 text-muted-foreground">
              {content.ctaBody}
            </p>
            <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Link data-workspace-action="true"
                href="/register"
                className={publicPrimaryAction}
              >
                Request access
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link data-workspace-action="true"
                href="/contact"
                className={publicSecondaryAction}
              >
                Talk to the team
              </Link>
            </div>
          </div>
        </section>

      </main>
      <PublicAccessFooter />
    </div>
  );
}
