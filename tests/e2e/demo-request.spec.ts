import { expect, test } from "playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { configureTestDatabase } from "../integration/database-safety";

test("demo requests are distinct from free signup and fit narrow screens", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/register?intent=demo");
  await expect(page.getByRole("heading", { name: "Book your free demo" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Request my free demo" })).toBeVisible();
  await expect(page.locator('input[name="intent"]')).toHaveValue("demo");
  await expect(page.getByRole("radio", { name: /Pro/ })).toBeChecked();
  await expect(page.locator('input[name="password"]')).toHaveCount(0);
  await expect(page.getByText(/Your trial starts only/)).toBeVisible();
  await page.getByLabel("Full name", { exact: true }).fill("Demo Visitor");
  await page.getByRole("radio", { name: /Plus/ }).check();
  await expect(page.getByLabel("Full name", { exact: true })).toHaveValue("Demo Visitor");
  for (const theme of ["light", "dark"]) {
    const themeToggle = page.getByRole("button", { name: `Switch to ${theme} mode` });
    if (await themeToggle.isVisible()) await themeToggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 850 });
      const size = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: innerWidth }));
      expect(size.content).toBeLessThanOrEqual(size.viewport);
    }
  }
  await page.goto("/register?intent=demo&request=demo-sent");
  await expect(page.getByText("No trial has started.", { exact: false }).first()).toBeVisible();
  await page.goto("/register");
  await expect(page.getByRole("button", { name: "Create workspace and sign in" })).toBeVisible();
  await expect(page.locator('input[name="password"]')).toBeVisible();
});

test("homepage highlights the guided demo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your portfolio. Your questions. A guided demo." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Book my free demo", exact: true })).toHaveAttribute("href", "/register?intent=demo");
});

test("demo administration requires platform authentication", async ({ page }) => {
  await page.goto("/platform/demos");
  await expect(page).toHaveURL(/\/login/);
});

test("platform admins can open and submit the public demo form without losing their session", async ({ page, context }) => {
  test.skip(!process.env.ROLE_WORKSPACE_FIXTURE || !process.env.TEST_DATABASE_URL, "Requires a disposable local platform account");
  configureTestDatabase();
  test.setTimeout(120_000);
  const fixture = JSON.parse(await readFile(process.env.ROLE_WORKSPACE_FIXTURE!, "utf8"));
  const admin = fixture.accounts.PLATFORM_ADMIN as { email: string; password: string };

  await page.goto("/login");
  await page.getByRole("button", { name: "Show password", exact: true }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
  await page.getByLabel("Email or username").fill(admin.email);
  await page.getByLabel("Password", { exact: true }).fill(admin.password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/platform$/, { timeout: 30_000 });
  await page.goto("/platform/demos");
  const session = (await context.cookies()).find(cookie => cookie.name.endsWith("estatedesk_session"));
  expect(session).toBeDefined();

  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: /Open public demo form/ }).click();
  const preview = await opened;
  await expect(preview).toHaveURL(/\/register\?intent=demo$/);
  await expect(preview.getByRole("link", { name: "Back to demo requests" })).toBeVisible();
  await expect(preview.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);

  const email = `demo-${randomUUID()}@example.invalid`;
  await preview.getByLabel("Full name", { exact: true }).fill("Demo browser visitor");
  await preview.getByLabel("Agency name").fill("Demo browser company");
  await preview.getByLabel("Email address", { exact: true }).fill(email);
  await preview.getByRole("button", { name: "Request my free demo" }).click();
  await expect(preview.getByRole("status").filter({ hasText: "Demo request received" })).toBeVisible();
  expect((await context.cookies()).find(cookie => cookie.name === session?.name)?.value).toBe(session?.value);
  await expect(page).toHaveURL(/\/platform\/demos$/);
  await preview.getByRole("link", { name: "Back to demo requests" }).click();
  await expect(preview).toHaveURL(/\/platform\/demos$/);
  await expect(preview.getByRole("heading", { name: "Demo requests", exact: true })).toBeVisible();
  await expect(preview.getByText(email, { exact: true })).toBeVisible();
});
