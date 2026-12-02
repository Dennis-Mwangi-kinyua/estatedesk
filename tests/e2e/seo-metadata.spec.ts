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
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).toMatch(/<loc>https?:\/\/[^<]+\/downloads<\/loc>/);

  const installer = await request.get("/downloads/windows", { maxRedirects: 0 });
  expect(installer.status()).toBe(307);
  expect(installer.headers()["x-robots-tag"]).toBe("noindex");
  expect(installer.headers().location).toMatch(/^\/downloads$|^https:\/\/[^?#]+\.exe(?:[?#]|$)/i);
});
