import { randomUUID } from "node:crypto";
import { expect, test } from "playwright/test";
import { configureTestDatabase } from "../integration/database-safety";

test("desktop setup creates a workspace, signs in, and keeps returning users signed in", async ({ page, context }, info) => {
  test.skip(!configureTestDatabase() || info.project.name !== "chromium", "Requires a disposable local database.");
  test.setTimeout(90_000);
  const suffix = randomUUID();
  const email = `desktop-${suffix}@example.test`;
  const password = `Desk-${suffix}!`;

  await page.goto("/register?source=desktop");
  await expect(page.getByRole("heading", { name: "Create a free workspace" })).toBeVisible();
  await expect(page.getByText("Choose a plan", { exact: true })).toHaveCount(0);
  await page.getByLabel("Full name").fill("Desktop QA");
  await page.getByLabel("Agency name").fill(`Desktop QA ${suffix}`);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Create workspace and sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard\/org(?:[/?#]|$)/, { timeout: 45_000 });

  await page.goto("/register?source=desktop");
  await expect(page).toHaveURL(/\/dashboard\/org(?:[/?#]|$)/);

  await context.clearCookies();
  await page.goto("/register?source=desktop");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?source=desktop$/);
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Explore all services" })).toHaveCount(0);
  await page.getByLabel("Email or username").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/org(?:[/?#]|$)/, { timeout: 45_000 });
});
