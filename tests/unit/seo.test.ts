import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  DEFAULT_SITE_URL,
  SITE_NAME,
  absoluteUrl,
  authPageMetadata,
  getSiteUrl,
  noIndexPageMetadata,
  publicPageMetadata,
} from "../../apps/web/src/lib/seo";
import { vacancyListPaginationMetadata } from "../../apps/web/src/lib/seo/vacancy-list-pagination-metadata";
import { marketCoverageItems } from "../../apps/web/src/lib/seo-index";
import { publicSiteIndexItems } from "../../apps/web/src/lib/public-site-index";

function assertRobotsObject(
  value: ReturnType<typeof publicPageMetadata>["robots"],
): asserts value is Exclude<typeof value, string | null | undefined> {
  assert.equal(typeof value, "object");
  assert.notEqual(value, null);
}

const originalAppUrl = process.env.APP_URL;
const originalPublicAppUrl = process.env.NEXT_PUBLIC_APP_URL;

afterEach(() => {
  if (originalAppUrl === undefined) {
    delete process.env.APP_URL;
  } else {
    process.env.APP_URL = originalAppUrl;
  }

  if (originalPublicAppUrl === undefined) {
    delete process.env.NEXT_PUBLIC_APP_URL;
  } else {
    process.env.NEXT_PUBLIC_APP_URL = originalPublicAppUrl;
  }
});

describe("seo helpers", () => {
  it("normalizes site URLs and prefers the public app URL", () => {
    process.env.APP_URL = "https://internal.example/";
    process.env.NEXT_PUBLIC_APP_URL = "https://www.estatedesk.co.ke/";

    assert.equal(getSiteUrl(), DEFAULT_SITE_URL);
    assert.equal(absoluteUrl("pricing"), `${DEFAULT_SITE_URL}/pricing`);
  });

  it("keeps canonical origins free of paths, queries and invalid schemes", () => {
    for (const raw of ["http://www.estatedesk.co.ke/path?tracking=1", "https://estatedesk.co.ke/path"]) {
      process.env.NEXT_PUBLIC_APP_URL = raw;
      assert.equal(getSiteUrl(), DEFAULT_SITE_URL);
    }
    process.env.NEXT_PUBLIC_APP_URL = " https://preview.example/path?tracking=1 ";
    assert.equal(absoluteUrl("/pricing"), "https://preview.example/pricing");
    for (const raw of ["not a URL", "javascript:alert(1)"]) {
      process.env.NEXT_PUBLIC_APP_URL = raw;
      assert.equal(getSiteUrl(), DEFAULT_SITE_URL);
    }
  });

  it("creates indexable public page metadata with canonical and social data", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example";

    const metadata = publicPageMetadata({
      title: "Water Billing Software",
      description: "Manage water billing for rental properties.",
      path: "/water-billing-software",
      keywords: ["meter reading software"],
    });

    assert.deepEqual(metadata.title, {
      absolute: `Water Billing Software - ${SITE_NAME}`,
    });
    assert.equal(
      metadata.alternates?.canonical,
      "https://app.example/water-billing-software",
    );
    assert.deepEqual(metadata.alternates?.languages, {
      en: "https://app.example/water-billing-software",
      "x-default": "https://app.example/water-billing-software",
    });
    assertRobotsObject(metadata.robots);

    assert.equal(metadata.openGraph?.url, "https://app.example/water-billing-software");
    assert.equal(metadata.openGraph?.siteName, SITE_NAME);
    assert.equal(metadata.robots?.index, true);
    assert.equal(metadata.robots?.follow, true);
    assert.ok(metadata.keywords?.includes("meter reading software"));
  });

  it("creates noindex metadata for utility pages without blocking link discovery", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example";

    const metadata = noIndexPageMetadata({
      title: "Login",
      description: "Sign in to EstateDesk.",
      path: "/login",
    });

    assert.deepEqual(metadata.title, {
      absolute: `Login - ${SITE_NAME}`,
    });
    assert.equal(metadata.alternates?.canonical, "https://app.example/login");
    assertRobotsObject(metadata.robots);
    const robots = metadata.robots;
    assert.equal(robots.index, false);
    assert.equal(robots.follow, true);

    assertRobotsObject(robots.googleBot);
    assert.equal(robots.googleBot.index, false);
    assert.equal(robots.googleBot.follow, true);
  });

  it("indexes auth layout pages that do not require a session", () => {
    assertRobotsObject(authPageMetadata.robots);
    assert.equal(authPageMetadata.robots.index, true);
    assert.equal(authPageMetadata.robots.follow, true);

    assertRobotsObject(authPageMetadata.robots.googleBot);
    assert.equal(authPageMetadata.robots.googleBot.index, true);
    assert.equal(authPageMetadata.robots.googleBot.follow, true);
  });

  it("indexes discovery and sign-in pages while excluding token and recovery utilities", () => {
    const publicPaths = publicSiteIndexItems.map((item) => item.path);

    assert.ok(publicPaths.includes("/property-management-markets"));
    assert.ok(publicPaths.includes("/guides"));
    assert.ok(publicPaths.includes("/guides/water-billing-workflow"));
    assert.ok(marketCoverageItems.some((item) => item.href === "/guides"));
    assert.ok(publicPaths.includes("/terms"));
    assert.ok(publicPaths.includes("/login"));
    assert.ok(publicPaths.includes("/register"));
    assert.ok(!publicPaths.includes("/forgot-password"));
    assert.ok(!publicPaths.includes("/reset-password"));
    assert.ok(!publicPaths.includes("/verify-email"));
    assert.ok(!publicPaths.some((path) => path.startsWith("/accept-invite")));
    assert.ok(!publicPaths.some((path) => path.startsWith("/dashboard")));
  });
});

describe("vacancy archive metadata", () => {
  const makeMetadata = (page: number, hasFilters = false) => vacancyListPaginationMetadata({
    page, totalItems: 27, title: "Rentals in Kenya", description: "Browse available rentals.",
    hasFilters, filterParams: hasFilters ? { location: "nairobi" } : {},
  });

  it("indexes valid browse pages with independent canonicals and discovery links", () => {
    const result = makeMetadata(2);
    assertRobotsObject(result.robots);
    assert.equal(result.robots.index, true);
    assert.equal(result.alternates?.canonical, absoluteUrl("/vacancies?page=2"));
    assert.equal(result.pagination?.previous, absoluteUrl("/vacancies"));
    assert.equal(result.pagination?.next, absoluteUrl("/vacancies?page=3"));
  });

  it("keeps filters and clamped duplicate pages out of the index", () => {
    const filtered = makeMetadata(1, true);
    assertRobotsObject(filtered.robots);
    assert.equal(filtered.robots.index, false);
    assert.equal(filtered.robots.follow, true);
    const duplicate = makeMetadata(999);
    assertRobotsObject(duplicate.robots);
    assert.equal(duplicate.robots.index, false);
    assert.equal(duplicate.alternates?.canonical, absoluteUrl("/vacancies?page=3"));
  });
});
