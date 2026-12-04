import { createHmac, randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { expect, test } from "playwright/test";
import { configureTestDatabase } from "../integration/database-safety";

function authenticatorCode(secret: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = Array.from(secret, symbol => alphabet.indexOf(symbol).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map(octet => parseInt(octet, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  return ((hash.readUInt32BE(hash[hash.length - 1] & 15) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

test("platform sign-in requires the enrolled authenticator and rejects recovery code replay", async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== "chromium" || testInfo.project.name !== "chromium" || !process.env.TEST_DATABASE_URL, "Requires a disposable seeded browser environment");
  test.setTimeout(180_000);
  const databaseUrl = configureTestDatabase()!;
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const account = { email: `authenticator-test-${randomUUID()}@example.test`, password: `Test-${randomUUID()}!` };
  const passwordHash = await hash(account.password, 12);
  const created = await prisma.user.create({
    data: { email: account.email, fullName: "Authenticator test operator", platformRole: "PLATFORM_ADMIN", passwordHash, termsAcceptedAt: new Date() },
    select: { id: true },
  });

  async function passwordSignIn() {
    await page.goto("/login?returnTo=%2Fdashboard%2Fsecurity%2Fauthenticator");
    await page.getByRole("button", { name: "Show password", exact: true }).click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
    await page.getByLabel("Email or username").fill(account.email);
    await page.getByLabel("Password", { exact: true }).fill(account.password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
  }

  try {
    await passwordSignIn();
    await expect(page).toHaveURL(/\/dashboard\/security\/authenticator$/, { timeout: 45_000 });
    await page.getByLabel("Current password").fill(account.password);
    await page.getByRole("button", { name: "Set up authenticator" }).click();
    const setupKey = page.getByText(/^[A-Z2-7]{32}$/);
    await expect(setupKey).toBeVisible({ timeout: 15_000 });
    await page.getByLabel("Authenticator code", { exact: true }).fill(authenticatorCode(await setupKey.innerText()));
    await page.getByRole("button", { name: "Verify and enable" }).click();
    await expect(page.getByRole("heading", { name: "Save your recovery codes" })).toBeVisible({ timeout: 15_000 });
    const [recoveryCode, mobileRecoveryCode] = await page.getByText(/^[a-f0-9]{6}(-[a-f0-9]{6}){3}$/).allTextContents();

    await page.context().clearCookies();
    await passwordSignIn();
    const challenge = page.getByLabel("Authenticator or recovery code");
    await expect(challenge).toBeVisible();
    await challenge.fill(recoveryCode);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/security\/authenticator$/, { timeout: 45_000 });

    await page.context().clearCookies();
    await passwordSignIn();
    await challenge.fill(recoveryCode);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "already been used" })).toBeVisible();
    await expect(page).toHaveURL(/\/login\?/);

    const headers = { "X-EstateDesk-Client": "native" };
    const nativeChallenge = await page.request.post("/api/mobile/login", { headers, data: account });
    expect(nativeChallenge.status()).toBe(401);
    expect((await nativeChallenge.json()).authenticatorRequired).toBe(true);
    const nativeLogin = await page.request.post("/api/mobile/login", {
      headers, data: { ...account, authenticatorCode: mobileRecoveryCode },
    });
    expect(nativeLogin.ok()).toBe(true);
    expect(typeof (await nativeLogin.json()).sessionCookie).toBe("string");
  } finally {
    await prisma.auditLog.deleteMany({ where: { actorUserId: created.id } });
    await prisma.user.delete({ where: { id: created.id } });
    await prisma.$disconnect();
  }
});
