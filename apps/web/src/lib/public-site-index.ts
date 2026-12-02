import { guidePublicIndexItems } from "@/lib/guides";
import { DOWNLOADS_DESCRIPTION, DOWNLOADS_TITLE } from "@/lib/public-downloads";
import { productSeoLandings } from "@/lib/product-seo-landings";
import { absoluteUrl, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/seo";

export type PublicSiteIndexItem = {
  title: string;
  path: string;
  description: string;
  priority: string;
  changefreq: "daily" | "weekly" | "monthly";
  lastmod?: string;
};

export const publicSiteIndexItems: readonly PublicSiteIndexItem[] = [
  ...Object.values(productSeoLandings).map(landing => ({
    title: landing.title,
    path: landing.path,
    description: landing.summary,
    priority: "0.8",
    changefreq: "monthly" as const,
    lastmod: "2026-12-02",
  })),
  { title: "EstateDesk features and device support", path: "/features", description: "Explore tenant portals, rent and service charges, property accounting, maintenance, BnB operations, CRM, recruitment and supported devices.", priority: "0.9", changefreq: "monthly", lastmod: "2026-12-02" },
  {"title": "Move property records from spreadsheets into EstateDesk", "path": "/property-management-onboarding", "description": "Set up your property workspace with a guided checklist and reviewed CSV imports for properties, units and tenants.", "priority": "0.8", "changefreq": "monthly", "lastmod": "2026-11-11"},
  {"title": "Rent collection software for property teams in Kenya", "path": "/rent-collection-software", "description": "Turn overdue rent into a clear daily follow-up queue. Review balances, assign ownership, track promises to pay and check payment evidence in EstateDesk.", "priority": "0.8", "changefreq": "monthly", "lastmod": "2026-11-11"},
  { title: "Careers and job opportunities", path: "/careers", description: "Find public jobs posted by EstateDesk and property organizations, and apply directly online.", priority: "0.7", changefreq: "daily" },
  { title: "Middle East property teams", path: "/property-management-software-middle-east", description: "Evaluate rental operations and remote oversight for Middle East owners and teams.", priority: "0.8", changefreq: "monthly", lastmod: "2026-10-21" },
  { title: "Data Processing Agreement", path: "/data-processing-agreement", description: "Unsigned organization-specific DPA template for Afrisilicon Technology Limited, trading as EstateDesk.", priority: "0.5", changefreq: "monthly" },
  { path: "/service-providers", title: "Service providers", description: "Find plumbers, electricians and maintenance professionals by location, compare portfolios and hire for property jobs.", priority: "0.8", changefreq: "daily" },
  { title: "Property teams in Africa", path: "/property-management-software-africa", description: "Evaluate EstateDesk for African property teams, including connectivity and market-specific requirements.", priority: "0.8", changefreq: "monthly" },
  { title: "Remote and diaspora landlords", path: "/remote-property-management-software", description: "Coordinate overseas owner oversight with local management records and statements.", priority: "0.8", changefreq: "monthly" },
  {
    title: "BnB & short stays",
    path: "/stays",
    description: "Browse furnished BnBs, see availability and occupied-until dates, compare nightly rates, and enquire directly with hosts.",
    priority: "0.9",
    changefreq: "daily",
  },
  {
    title: SITE_TITLE,
    path: "/",
    description: SITE_DESCRIPTION,
    lastmod: "2026-12-02",
    priority: "1.0",
    changefreq: "daily",
  },
  {
    title: "FAQ",
    path: "/faq",
    lastmod: "2026-12-02",
    description:
      "Answers about EstateDesk plans, tenant and caretaker workflows, M-Pesa rent, water billing, vacancies and regional availability.",
    priority: "0.95",
    changefreq: "weekly",
  },
  {
    title: "Rental property management for Kenyan landlords and agencies",
    lastmod: "2026-12-02",
    path: "/property-management-software-kenya",
    description:
      "Review Kenyan rental workflows for M-Pesa collection, service charges, water metering, double-entry books, tax records and vacancy listings.",
    priority: "0.98",
    changefreq: "weekly",
  },
  {
    title: "Property Management Markets",
    path: "/property-management-markets",
    description:
      "Public index of EstateDesk property management software pages by market, workflow, and search intent.",
    priority: "0.9",
    changefreq: "weekly",
  },
  ...guidePublicIndexItems.map((item) => ({
    title: item.title,
    path: item.path,
    description: item.description,
    priority: item.priority,
    changefreq: item.changefreq,
    lastmod: item.lastmod,
  })),
  {
    title: "Pricing",
    path: "/pricing",
    description:
      "EstateDesk plans: Free, Pro at KES 3,000 per month, Plus at KES 6,500 per month, and Custom plans.",
    priority: "0.9",
    changefreq: "weekly",
  },
  {
    title: "Services",
    path: "/services",
    description:
      "Property management system features for tenants, rent, leases, water billing, caretakers, inspections, maintenance, staff access, reports, and records.",
    priority: "0.9",
    changefreq: "weekly",
  },
  {
    title: "Vacancies",
    path: "/vacancies",
    description:
      "Public vacancy discovery pages for tenants searching available houses, apartments, bedsitters, shops, offices, and rental spaces.",
    priority: "0.9",
    changefreq: "weekly",
  },
  {
    title: "Landlord Software",
    path: "/landlord-software",
    description:
      "Public page for landlords comparing online rental operations, tenants, leases, rent tracking, water billing, caretaker work, vacancies, and portfolio reporting.",
    priority: "0.85",
    changefreq: "weekly",
  },
  {
    title: "Rent Tracking Software",
    path: "/rent-tracking-software",
    description:
      "Public page for rent tracking, balances, unpaid rent follow-up, tenant ledgers, payments, and reporting workflows.",
    priority: "0.85",
    changefreq: "weekly",
  },
  {
    title: "Water Billing Software",
    path: "/water-billing-software",
    description:
      "Public page for rental water billing, meter readings, tenant water bills, billing history, balances, and reports.",
    priority: "0.85",
    changefreq: "weekly",
  },
  {
    title: "Remote property management for Dubai and UAE owners",
    path: "/property-management-software-dubai",
    lastmod: "2026-12-02",
    description:
      "Oversee Kenyan rentals from Dubai or the UAE, and confirm local requirements before evaluating EstateDesk for properties in the UAE.",
    priority: "0.8",
    changefreq: "weekly",
  },
  {
    title: "Contact",
    path: "/contact",
    description:
      "Contact EstateDesk for onboarding, sales, support, and custom rollout questions.",
    priority: "0.75",
    changefreq: "weekly",
  },
  {
    title: "Login",
    path: "/login",
    description:
      "Sign in to EstateDesk to manage properties, tenants, leases, rent, water billing, inspections, and team access.",
    priority: "0.7",
    changefreq: "monthly",
  },
  {
    title: "Register",
    path: "/register",
    description:
      "Create an EstateDesk account or request workspace access for property management, billing, maintenance, and team onboarding.",
    priority: "0.7",
    changefreq: "monthly",
  },
  {
    title: "Security",
    path: "/security",
    description:
      "Security overview for EstateDesk access controls, organization isolation, auditability, private routes, monitoring, and responsible disclosure.",
    priority: "0.65",
    changefreq: "monthly",
  },
  {
    title: "Privacy",
    path: "/privacy",
    description:
      "Privacy policy for account data, organization records, tenant records, staff records, vacancy enquiries, and operational data handling.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    title: "Terms",
    path: "/terms",
    description:
      "EstateDesk terms for account access, subscriptions, acceptable use, customer data, and service responsibilities.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    title: "Data Processing",
    path: "/data-processing",
    description:
      "Data processing and retention overview for customer-controlled property, tenant, lease, billing, audit, export, backup, and deletion workflows.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    title: DOWNLOADS_TITLE,
    path: "/downloads",
    description: DOWNLOADS_DESCRIPTION,
    priority: "0.8",
    changefreq: "weekly",
    lastmod: "2026-12-02",
  },
  {
    title: "Status",
    path: "/status",
    description:
      "Live EstateDesk application health and a link to public incident history when configured.",
    priority: "0.5",
    changefreq: "monthly",
  },
];

export function publicSiteIndexWithUrls() {
  return publicSiteIndexItems.map((item) => ({
    ...item,
    url: absoluteUrl(item.path),
  }));
}
