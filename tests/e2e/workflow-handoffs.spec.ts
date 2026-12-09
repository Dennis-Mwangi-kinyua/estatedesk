import { PRODUCT_UPDATES } from "../../apps/web/src/features/updates/catalog";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { PrismaClient, type OrgRole } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { expect as baseExpect, test, type BrowserContext } from "playwright/test";
import { configureTestDatabase } from "../integration/database-safety";

test.setTimeout(180_000);
test.use({ actionTimeout: 45_000 });
const expect = baseExpect.configure({ timeout: 45_000 });

function database() {
  const url = configureTestDatabase();
  test.skip(!url, "Requires disposable local PostgreSQL");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url! }) });
}

async function workspace(db: PrismaClient) {
  const tag = randomUUID();
  return db.organization.create({ data: {
    slug: `workflow-${tag}`, name: `Workflow ${tag}`,
    subscription: { create: { plan: "ENTERPRISE", status: "ACTIVE", currentPeriodStart: new Date(), currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000) } },
  } });
}

async function signIn(db: PrismaClient, context: BrowserContext, origin: string, orgId: string, role: OrgRole | "PLATFORM_ADMIN") {
  const user = await db.user.create({ data: {
    fullName: `Workflow ${role}`, passwordHash: "fixture-only", termsAcceptedAt: new Date(),
    platformRole: role === "PLATFORM_ADMIN" ? role : "USER",
  } });
  await db.productUpdateRead.createMany({ data: PRODUCT_UPDATES.map(update => ({ userId: user.id, updateId: update.id })), skipDuplicates: true });
  const membership = role === "PLATFORM_ADMIN" ? null : await db.membership.create({ data: { orgId, userId: user.id, role } });
  const token = randomBytes(32).toString("hex");
  await db.userSession.create({ data: { userId: user.id, activeMembershipId: membership?.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 3_600_000) } });
  const name = process.env.TEST_SESSION_COOKIE_NAME ?? "estatedesk_session";
  await context.addCookies([{ name, value: token, url: origin, httpOnly: true, secure: name.startsWith("__Host-") }]);
  return { user };
}

test("staff schedules a viewing and converts the inquiry into the linked tenant and lease", async ({ page, context, baseURL }) => {
  const db = database();
  try {
    const org = await workspace(db);
    const { user } = await signIn(db, context, baseURL!, org.id, "MANAGER");
    const property = await db.property.create({ data: { orgId: org.id, name: "Inquiry property" } });
    const unit = await db.unit.create({ data: { propertyId: property.id, houseNo: "V1", rentAmount: 15000, depositAmount: 5000, status: "VACANT" } });
    const unique = Date.now().toString();
    const inquiry = await db.vacancyInquiry.create({ data: {
      orgId: org.id, unitId: unit.id, fullName: "Workflow Prospect", phone: `2548${unique.slice(-8)}`,
      email: `prospect-${unique}@example.test`, message: "I would like to view the unit.",
    } });

    await page.goto("/dashboard/org/vacancy-inquiries");
    await page.getByRole("combobox", { name: "Inquiry status" }).selectOption("VIEWING_SCHEDULED");
    const futureEAT = new Date(Date.now() + 2 * 86_400_000 + 3 * 3_600_000).toISOString().slice(0, 16);
    await page.getByLabel("Viewing date and time (EAT)").filter({ visible: true }).fill(futureEAT);
    await page.getByRole("combobox", { name: "Assigned staff" }).selectOption(user.id);
    const saveStatus = page.getByRole("button", { name: "Save status", exact: true });
    const [saveResponse] = await Promise.all([
      page.waitForResponse(response => response.request().method() === "POST" && response.url().endsWith("/dashboard/org/vacancy-inquiries")),
      saveStatus.click(),
    ]);
    expect(saveResponse.ok()).toBe(true);
    await expect.poll(async () => (await db.vacancyInquiry.findUniqueOrThrow({ where: { id: inquiry.id } })).viewingAssigneeId).toBe(user.id);

    await expect(page.getByText(/EAT.*Workflow MANAGER/).filter({ visible: true })).toBeVisible();
    const convert = page.getByRole("link", { name: "Convert to tenant and lease" });
    await expect(convert).toHaveAttribute("href", `/dashboard/org/tenants/new?inquiryId=${inquiry.id}`);
    await convert.click();
    await expect(page.locator('[name="fullName"]')).toHaveValue(inquiry.fullName);
    await expect(page.locator('[name="phone"]')).toHaveValue(inquiry.phone);
    await expect(page.locator('[name="email"]')).toHaveValue(inquiry.email!);
    const kinName = page.locator('[name="nextOfKinName"]');
    const next = () => page.getByRole("button", { name: "Continue", exact: true }).click();
    // Server-rendered values are visible before the Continue handler hydrates.
    await expect(async () => {
      if (!await kinName.isVisible()) await next();
      await expect(kinName).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 45_000 });
    await kinName.fill("Kin Example");
    await page.locator('[name="nextOfKinRelationship"]').fill("Sibling");
    await page.locator('[name="nextOfKinPhone"]').fill("254700000001");
    await next();
    await expect(page.locator('[name="unitId"]')).toHaveValue(unit.id);
    await expect(page.locator('[name="monthlyRent"]')).toHaveValue("15000");
    await next();
    await page.locator('[name="username"]').fill(`prospect${unique}`);
    await page.locator('[name="password"]').fill("Temporary-pass-2026!");
    await page.locator('[name="confirmPassword"]').fill("Temporary-pass-2026!");
    await next();
    await page.locator('#new-tenant-form button[type="submit"]:visible').click();
    await expect.poll(async () => (await db.vacancyInquiry.findUniqueOrThrow({ where: { id: inquiry.id } })).status).toBe("CONVERTED");
    const record = await db.vacancyInquiry.findUniqueOrThrow({
      where: { id: inquiry.id }, include: { convertedTenant: true, convertedLease: true },
    });
    expect(record.convertedLease?.tenantId).toBe(record.convertedTenant?.id);
    expect(record.convertedLease?.unitId).toBe(unit.id);
    expect(await db.unit.findUniqueOrThrow({ where: { id: unit.id }, select: { status: true } })).toEqual({ status: "OCCUPIED" });
    await page.goto("/dashboard/org/vacancy-inquiries");
    await expect(page.getByRole("link", { name: "Open lease" })).toHaveAttribute("href", `/dashboard/org/leases/${record.convertedLeaseId}`);
  } finally {
    await db.$disconnect();
  }
});

const roles = [
  ["TENANT", "/dashboard/tenant/today", "Review bill", "/dashboard/tenant/invoice"],
  ["CARETAKER", "/dashboard/caretaker/today/summary", "Review maintenance", "/dashboard/caretaker/issues"],
  ["LANDLORD", "/dashboard/landlord/today", "Open workspace", "/dashboard/landlord"],
  ["SECURITY", "/dashboard/gate/today", "Open workspace", "/dashboard/gate"],
  ["PLATFORM_ADMIN", "/platform/today", "Review task", "/platform/crm/tasks?mine=yes"],
] as const;

for (const [role, path, action, target] of roles) {
  test(`Today opens the ${role} workspace and links to its work`, async ({ page, context, baseURL }) => {
    const db = database();
    try {
      const org = await workspace(db);
      const { user } = await signIn(db, context, baseURL!, org.id, role);
      if (role === "PLATFORM_ADMIN") {
        const lead = await db.onboardingRequest.create({ data: { fullName: "Today Prospect", companyName: org.name, workEmail: "today-prospect@example.test", managedPropertyType: "Residential" } });
        await db.crmActivity.create({ data: { leadId: lead.id, assigneeId: user.id, authorId: user.id, kind: "TASK", body: "Review the Today fixture", dueAt: new Date() } });
      }
      if (role === "TENANT" || role === "CARETAKER") {
        const property = await db.property.create({ data: { orgId: org.id, name: "Today property" } });
        const unit = await db.unit.create({ data: { propertyId: property.id, houseNo: "Today 1", rentAmount: 15000, status: "OCCUPIED" } });
        if (role === "TENANT") {
          const tenant = await db.tenant.create({ data: { orgId: org.id, userId: user.id, fullName: user.fullName, phone: "0700000000" } });
          const lease = await db.lease.create({ data: { orgId: org.id, unitId: unit.id, tenantId: tenant.id, monthlyRent: 15000, startDate: new Date() } });
          await db.rentCharge.create({ data: { orgId: org.id, leaseId: lease.id, period: new Date().toISOString().slice(0, 7), chargeType: "RENT", amountDue: 15000, balance: 15000, dueDate: new Date() } });
        } else {
          await db.issueTicket.create({ data: { orgId: org.id, unitId: unit.id, assignedToUserId: user.id, reportedByUserId: user.id, title: "Repair door", description: "Today fixture" } });
        }
      }
      await page.setViewportSize({ width: 375, height: 760 });
      await page.goto("/dashboard/today?view=messages");
      await expect(page).toHaveURL(`${path}?view=messages`);
      await expect(page.getByRole("heading", { name: "Nothing waiting in this view" })).toBeVisible();
      await page.getByRole("link", { name: "Everything", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
      const link = page.getByRole("link", { name: action, exact: true }).first();
      await expect(link).toHaveAttribute("href", target);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await link.click();
      await expect(page).toHaveURL(target);
      if (role === "SECURITY") {
        const anotherOrg = await workspace(db);
        const office = await db.membership.create({ data: { orgId: anotherOrg.id, userId: user.id, role: "OFFICE" } });
        const switched = await page.request.post("/api/mobile/memberships", {
          headers: { "X-EstateDesk-Client": "native" },
          data: { membershipId: office.id },
        });
        expect(switched.status()).toBe(200);
        await page.goto("/dashboard/today");
        await expect(page).toHaveURL("/dashboard/org/today");
        await expect(page.getByText(anotherOrg.name, { exact: false }).first()).toBeVisible();
      }
    } finally {
      await db.$disconnect();
    }
  });
}

test("saving and clearing a public demo appointment queues customer emails", async ({ page, context, baseURL }) => {
  const db = database();
  try {
    const org = await workspace(db);
    await signIn(db, context, baseURL!, org.id, "PLATFORM_ADMIN");
    const lead = await db.onboardingRequest.create({ data: {
      fullName: "Demo Prospect", companyName: "Demo workflow verification", workEmail: "demo-workflow@example.test",
      managedPropertyType: "Residential", source: "DEMO_REQUEST",
    } });
    await page.goto(`/platform/crm/${lead.id}`);
    const date = page.locator('input[name="demoAt"]');
    const save = page.getByRole("button", { name: "Save deal", exact: true });
    const future = (days: number) => new Date(Date.now() + days * 86_400_000 + 3 * 3_600_000).toISOString().slice(0, 16);
    const queued = (subject: string) => db.demoCommunication.count({ where: { leadId: lead.id, subject: { contains: subject }, status: "QUEUED" } });
    for (const [value, subject] of [[future(2), "confirmed"], [future(3), "rescheduled"], ["", "cancelled"]]) {
      await date.fill(value);
      await save.click();
      await expect.poll(() => queued(subject)).toBe(1);
      await expect(save).toBeEnabled();
    }
    await page.goto("/platform/demos?q=Demo+workflow+verification");
    await expect(page.getByText("Your EstateDesk demo was cancelled · Queued")).toBeVisible();
    expect(await db.demoCommunication.count({ where: { leadId: lead.id, status: "SKIPPED" } })).toBe(2);
    await db.onboardingRequest.delete({ where: { id: lead.id } });
  } finally {
    await db.$disconnect();
  }
});

test("native staff convert a vacancy inquiry with the same lease workflow", async ({ page, context, baseURL }) => {
  const db = database();
  try {
    const org = await workspace(db);
    await signIn(db, context, baseURL!, org.id, "MANAGER");
    const property = await db.property.create({ data: { orgId: org.id, name: "Native inquiry property" } });
    const unit = await db.unit.create({ data: { propertyId: property.id, houseNo: "N1", rentAmount: 12000, status: "VACANT" } });
    const suffix = Date.now().toString();
    const inquiry = await db.vacancyInquiry.create({ data: {
      orgId: org.id, unitId: unit.id, fullName: "Native Prospect", phone: `2546${suffix.slice(-8)}`, message: "Native inquiry fixture",
    } });
    const url = "/api/mobile/workspace/action";
    const action = { kind: "organization", path: "/dashboard/org/vacancy-inquiries", actionId: "vacancy-inquiry.convert", recordId: inquiry.id };
    const headers = { "X-EstateDesk-Client": "native" };
    const definition = await page.request.get(url, { params: action, headers });
    expect(definition.status(), await definition.text()).toBe(200);
    expect((await definition.json()).groups[0].fields[0].defaultValue).toBe(inquiry.fullName);
    const response = await page.request.post(url, { headers, data: { ...action, values: {
      fullName: inquiry.fullName, phone: inquiry.phone, status: "ACTIVE", unitId: unit.id,
      nextOfKinName: "Next of Kin", nextOfKinRelationship: "Sibling", nextOfKinPhone: "254700000001",
      username: `nativeprospect${suffix}`, password: "Temporary-pass-2026!", confirmPassword: "Temporary-pass-2026!",
      monthlyRent: "12000", deposit: "0",
    } } });
    expect(response.status(), response.ok() ? undefined : await response.text()).toBe(200);
    const converted = await db.vacancyInquiry.findUniqueOrThrow({ where: { id: inquiry.id } });
    expect(converted.status).toBe("CONVERTED");
    expect(converted.convertedTenantId).toBeTruthy();
    expect(converted.convertedLeaseId).toBeTruthy();
    expect((await page.request.get(url, { params: action, headers })).status()).toBe(403);
  } finally {
    await db.$disconnect();
  }
});
