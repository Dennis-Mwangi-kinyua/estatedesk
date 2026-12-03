import {test,expect} from "playwright/test";
test("public SEO has canonical metadata, indexable pages, PNG sharing and private crawl exclusions",async({page,request})=>{
  for(const route of ["/","/pricing","/services","/contact"]){const response=await page.goto(route);expect(response?.status()).toBe(200);await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href",new RegExp(route==="/"?'https?://[^/]+/?$':`${route}$`));await expect(page.locator('meta[name="description"]')).toHaveAttribute("content",/.+/);await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute("content",/noindex/);}
  const image=await request.get("/opengraph-image");expect(image.status()).toBe(200);expect(image.headers()["content-type"]).toContain("image/png");
  const robots=await request.get("/robots.txt");const text=await robots.text();for(const path of ["/dashboard","/platform","/profile"]){expect(text).toContain(`Disallow: ${path}`);}expect(text).toContain("Sitemap:");
});

test("the downloads page advertises supported offline workflows and is discoverable", async ({ page, request }) => {
  await page.goto("/downloads");
  await expect(page).toHaveTitle(/Download EstateDesk for Windows/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/downloads$/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Download EstateDesk/);
  await expect(page.getByRole("heading", { name: "Working offline in EstateDesk" })).toBeVisible();
  await expect(page.getByText("Coming soon", { exact: true })).toHaveCount(0);
  for (const [platform, installId] of [
    ["windows", "install-chromium"], ["macos", "install-macos"], ["linux", "install-chromium"],
    ["ios", "install-ios"], ["android", "install-android"],
  ]) {
    const card = page.locator(`article[aria-labelledby="${platform}"]`);
    const links = await card.getByRole("link").evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute("href")));
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) {
      if (href === `#${installId}`) {
        await expect(page.locator(href)).toBeVisible();
      } else {
        expect(href).toMatch(/^\/downloads\/[a-z-]+$/);
      }
    }
  }
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).toMatch(/<loc>https?:\/\/[^<]+\/downloads<\/loc>/);

  const installer = await request.get("/downloads/windows", { maxRedirects: 0 });
  expect(installer.status()).toBe(307);
  expect(installer.headers()["x-robots-tag"]).toBe("noindex");
  expect(installer.headers().location).toMatch(/^\/downloads$|^https:\/\/[^?#]+\.exe(?:[?#]|$)/i);
});

test("workflow landing pages are linked, indexable and present in the public sitemap", async ({ page, request }) => {
  await page.goto("/features");
  const workflows = [
    ["/property-accounting-software", "Property accounting software for Kenya"],
    ["/service-charge-billing-software", "Service charge billing software for properties"],
    ["/property-maintenance-software", "Property maintenance and inspection software"],
    ["/tenant-portal", "Tenant portal for rent, leases and maintenance"],
    ["/short-stay-management-software", "Short-stay and BnB management software for Kenya"],
  ];
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const discovery = await (await request.get("/llms.txt")).text();
  for (const [route] of workflows) {
    await expect(page.locator(`main article a[href="${route}"]`).first()).toBeVisible();
    expect(sitemap).toContain(`${route}</loc>`);
    expect(discovery).toContain(route);
  }
  await page.setViewportSize({ width: 320, height: 720 });
  for (const [route, title] of workflows) {
    expect((await page.goto(route))?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${route}$`));
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", `${title} - EstateDesk`);
    await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute("content", /noindex/);
    const data = JSON.parse((await page.locator('main script[type="application/ld+json"]').textContent())!);
    expect(data["@graph"]).toEqual(expect.arrayContaining([
      expect.objectContaining({ "@type": "WebPage", name: title }),
      expect.objectContaining({ "@type": "BreadcrumbList" }),
    ]));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
});
