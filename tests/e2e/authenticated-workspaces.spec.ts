import { readFile, chmod } from "node:fs/promises";
import { test, expect } from "playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { configureTestDatabase } from "../integration/database-safety";

type Account = { id: string; email: string; password: string; home: string };
async function fixture() { return JSON.parse(await readFile(process.env.ROLE_WORKSPACE_FIXTURE!, "utf8")) as { orgId: string; accounts: Record<string, Account>; invitationToken: string }; }
test.beforeEach(() => { test.skip(!process.env.ROLE_WORKSPACE_FIXTURE, "Requires seeded disposable local workspaces"); });
// Keep the subscription mutation last while reporting each sign-in independently.
test.describe.configure({ mode: "default" });
test.setTimeout(120_000);
test.use({ actionTimeout: 15_000 });

for (const role of ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT", "CARETAKER", "TENANT", "LANDLORD", "SECURITY", "PLATFORM_ADMIN", "PROVIDER"]) {
  test(`${role} signs in to its work area and keeps private data uncached`, async ({ page }) => {
    configureTestDatabase();
    const { accounts } = await fixture();
    const account = accounts[role];
    await page.goto("/login");
    // Confirm hydration before filling credentials on a cold development route.
    await page.getByRole("button", { name: "Show password", exact: true }).click();
    await expect(page.locator("#password")).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password", exact: true }).click();
    await page.getByLabel("Email or username").fill(account.email);
    await page.getByLabel("Password", { exact: true }).fill(account.password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${account.home.replaceAll("/", "\\/")}(?:\\?|$)`), { timeout: 30_000 });
    // The URL changes before the full-document login navigation completes.
    await page.waitForLoadState("networkidle");
    const response = await page.goto(account.home, { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);
    if (role !== "PROVIDER") expect(response?.headers()["cache-control"]).toContain("no-store");
    expect(response?.headers()["referrer-policy"]).toBe("same-origin");
    await expect(page.locator("main").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    const updates = page.getByRole("button", { name: "Close what’s new", exact: true });
    if (await page.locator("[data-product-updates]").count()) {
      await expect(updates).toBeVisible();
      await updates.click();
      await expect(updates).toHaveCount(0, { timeout: 15_000 });
      await page.waitForLoadState("networkidle");
      await page.goto(account.home, { waitUntil: "networkidle" });
    }
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to main content", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName === "MAIN" || document.activeElement?.id === "main-content")).toBe(true);
    // Real signed-in state is kept only in private temporary files for local benchmarks.
    const statePath = `/tmp/estatedesk-role-state-${role}.json`;
    await page.context().storageState({ path: statePath });
    await chmod(statePath, 0o600);
    if (role === "ADMIN") {
      const sidebar = page.getByRole("navigation", { name: "Organisation navigation" });
      await sidebar.getByRole("link", { name: "Today", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard\/org\/today$/);
      await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
      await expect(sidebar.getByRole("link", { name: "Today", exact: true })).toHaveAttribute("aria-current", "page");
      await page.getByRole("link", { name: "Messages", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard\/org\/today\?view=messages$/);
      await page.waitForLoadState("networkidle");
      await expect(sidebar).toBeVisible();

      const main = page.locator('[data-workspace="org"] main');
      const expandedLeft = (await main.boundingBox())!.x;
      await page.getByRole("button", { name: "Collapse sidebar" }).click();
      await expect(sidebar).toBeHidden();
      await expect.poll(async () => (await main.boundingBox())!.x).toBeLessThan(expandedLeft);
      await page.getByRole("link", { name: "Overdue", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard\/org\/today\?view=overdue$/);
      await expect(sidebar).toBeHidden();
      await page.getByRole("button", { name: "Expand sidebar" }).click();
      await expect(sidebar).toBeVisible();
      await expect.poll(async () => (await main.boundingBox())!.x).toBe(expandedLeft);
    }
    if (["TENANT", "CARETAKER", "SECURITY", "PROVIDER"].includes(role)) {
      const forbidden = await page.request.get("/dashboard/org/tenants", { maxRedirects: 0 });
      if (forbidden.status() === 200) {
        // A flushed loading shell carries the server guard's denial as a meta redirect.
        expect(await forbidden.text()).toMatch(/<meta id="__next-page-redirect" http-equiv="refresh" content="[^;]+;url=\/(?:access-denied|dashboard\/(?:tenant|caretaker|gate))/);
      } else {
        expect([302, 303, 307, 308, 401, 403, 404]).toContain(forbidden.status());
      }
    }
  });
}

test("password change, invitation replay, expired sessions and subscriptions enforce their gates", async ({ page, browser, baseURL }) => {
  const dbUrl = configureTestDatabase()!;
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: dbUrl }) });
  const f = await fixture();
  try {
    const account = f.accounts.PASSWORD_CHANGE;
    await page.goto("/login");
    // Confirm hydration before filling credentials on a cold development route.
    await page.getByRole("button", { name: "Show password", exact: true }).click();
    await expect(page.locator("#password")).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password", exact: true }).click();
    await page.getByLabel("Email or username").fill(account.email);
    await page.getByLabel("Password", { exact: true }).fill(account.password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page).toHaveURL(/\/change-password/, { timeout: 30_000 });
    await page.getByLabel("Temporary password", { exact: true }).fill(account.password);
    await page.getByLabel("New password", { exact: true }).fill("Updated-local-pass-2026!");
    await page.getByLabel("Confirm new password", { exact: true }).fill("Updated-local-pass-2026!");
    const terms = page.locator('input[name="acceptedTerms"]');
    if (await terms.isVisible()) await terms.check();
    await page.getByRole("button", { name: /save|update|continue|change password/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/org\/tenants/, { timeout: 30_000 });
    const invitation = await page.request.post("/api/auth/accept-invite", { data: { token: f.invitationToken }, headers: { origin: baseURL! } });
    expect(invitation.status()).toBe(200);
    // This invite belongs to an existing user other than the signed-in account.
    expect((await invitation.json()).redirectTo).toBe("/login");
    expect(await db.membership.findFirst({
      where: { orgId: f.orgId, userId: f.accounts.INVITEE.id, role: "OFFICE" },
      select: { id: true },
    })).not.toBeNull();
    expect((await page.request.post("/api/auth/accept-invite", { data: { token: f.invitationToken }, headers: { origin: baseURL! } })).status()).toBe(409);
    const isolated = await browser.newContext();
    const expired = await isolated.newPage();
    await expired.goto(`${baseURL}/login`);
    await expired.getByLabel("Email or username").fill(f.accounts.EXPIRED_SESSION.email);
    await expired.getByLabel("Password", { exact: true }).fill(f.accounts.EXPIRED_SESSION.password);
    await expired.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(expired).toHaveURL(/\/dashboard\/org\/tenants/);
    await db.userSession.updateMany({ where: { userId: f.accounts.EXPIRED_SESSION.id }, data: { expiresAt: new Date(0) } });
    await expired.goto(`${baseURL}/dashboard/org/tenants`);
    await expect(expired).toHaveURL(/\/login/);
    await isolated.close();
    await db.subscription.update({ where: { orgId: f.orgId }, data: { status: "EXPIRED", currentPeriodEnd: new Date(0) } });
    await page.goto("/dashboard/org/tenants");
    await expect(page).toHaveURL(/\/dashboard\/billing-required/, { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "Your trial and grace period have expired" })).toBeVisible();
  } finally {
    await db.subscription.update({ where: { orgId: f.orgId }, data: { status: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 30 * 86400000) } });
    await db.$disconnect();
  }
});
