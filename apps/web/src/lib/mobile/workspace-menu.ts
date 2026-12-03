import { memberHasOrgPermission } from "@/lib/permissions/role-matrix";
import type { AppSession } from "@/lib/auth/session";
import type { MobileWorkspaceKind, MobileWorkspaceLink } from "@estatedesk/contracts/mobile";
import { SIDEBAR_LINKS } from "@/components/layout/org-sidebar-links";
import { getPlatformNavItems } from "@/app/(app)/platform/_lib/nav";
import { WORKSPACE_NAVIGATION } from "@/lib/navigation/workspace-navigation";
import { canAccessWorkspacePath } from "@/lib/permissions/workspace-access";

export function mobileWorkspaceAllowed(session: Pick<AppSession, "platformRole" | "activeOrgId" | "activeOrgRole">, kind: MobileWorkspaceKind) {
  if (kind === "platform") return ["SUPER_ADMIN", "PLATFORM_ADMIN"].includes(session.platformRole);
  if (kind === "landlord") return !!session.activeOrgId && session.activeOrgRole === "LANDLORD";
  return !!session.activeOrgId && ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"].includes(session.activeOrgRole ?? "");
}

const presentation: Record<string, [string, string]> = {
  demos: ["📅", "Demo requests, client contacts, appointments and trial follow-up."],
  collections: ["💰", "Overdue rent, assigned follow-ups, payment reviews and approved reminders."],
  crm: ["🤝", "Customers, leads, conversations, follow-ups and analytics."],
  "review-queue": ["📋", "Pending decisions, waiting times, responsible teams and next actions."],
  "operating-queue": ["📋", "Proofs, readings, unsigned leases, arrears, overdue issues and move-outs."],
  bills: ["🧾", "Issue the month, send balances, and close each bill."],
  insights: ["💡", "Review portfolio trends and insights."], profile: ["👤", "Review your profile and contact details."], airbnb: ["🛎️", "Manage short-stay accommodation."],
  "identity-verification": ["🪪", "Review identity verification requests."], "service-providers": ["🧰", "Manage service providers and registrations."],
  "finance-requests": ["💰", "Review finance requests and approvals."], "vacancy-inquiries": ["📨", "Follow up on vacancy inquiries."], "verify-tenant": ["🔎", "Review tenant verification records."],
  imports: ["📥", "Import and review workspace records."], agreements: ["🤝", "Review service agreements and signing."], gate: ["🚧", "Manage gate access and visitor passes."],
  permissions: ["🛡️", "Review roles and access permissions."], "support-access": ["🎧", "Manage audited support access."], broadcasts: ["📣", "Manage platform announcements."],
  onboarding: ["🚀", "Review new organization onboarding."], marketing: ["📢", "Manage marketing and outreach."], messages: ["✉️", "Review platform messages."],
  "payment-ops": ["🔄", "Review payment processing operations."], developer: ["💻", "Open developer tools and documentation."],
  "api-explorer": ["🔌", "Review API and webhook integrations."], "feature-flags": ["🚩", "Manage organization capabilities."],
  "rate-limits": ["⏱️", "Review rate limits and abuse protection."], "data-management": ["🗄️", "Manage exports, retention and records."],
  properties: ["🏘️", "Manage properties and your portfolio."], buildings: ["🏢", "Manage buildings across your properties."], units: ["🚪", "Browse units and review occupancy."],
  tenants: ["👥", "Manage tenant details and tenancies."], leases: ["📝", "Review agreements and lease status."], payments: ["💳", "Review payment records and collections."],
  accounting: ["📒", "Review accounting records and requests."], charges: ["🧾", "Manage charges and billing."], "water-bills": ["💧", "Review water usage and bills."],
  expenditures: ["📊", "Manage expenses and approvals."], taxes: ["🏛️", "Review tax charges and records."], reports: ["📈", "Explore reports and performance."],
  issues: ["🛠️", "Track maintenance and completion reports."], inspections: ["📋", "Manage inspections and reports."], "move-outs": ["📦", "Review notices and handovers."],
  notifications: ["🔔", "Read and manage workspace updates."], community: ["📣", "Publish official community notices."], staff: ["👔", "Manage your team and access."],
  security: ["🔐", "Review account security and access."], settings: ["⚙️", "Manage workspace configuration."], help: ["💬", "Find workspace guidance."], support: ["💬", "Get help and manage support requests."],
  organizations: ["🏢", "Review organizations and workspace status."], users: ["👥", "Review platform accounts."], admins: ["🛡️", "Manage platform operators."],
  billing: ["🧾", "Review subscription billing."], subscriptions: ["💼", "Manage plans and subscriptions."], "audit-logs": ["🕘", "Review audited platform activity."],
  "system-health": ["🩺", "Review system and integration health."], backups: ["💾", "Review backup readiness."], jobs: ["⏱️", "Review background jobs and queues."],
  "api-keys": ["🔑", "Manage API credentials."], control: ["🎛️", "Manage website controls."], search: ["🔎", "Search your workspace."],
};

export function mobileWorkspaceLinks(session: AppSession, kind: MobileWorkspaceKind): MobileWorkspaceLink[] {
  if (!mobileWorkspaceAllowed(session, kind)) return [];
  const candidates = kind === "organization" ? [...SIDEBAR_LINKS.filter(item => item.native !== false).map(item => ({ title: item.label, path: item.href, description: "" })),
    { title: "Vendor bills", path: "/dashboard/org/accounting/vendor-bills", description: "Review balances and record vendor payments." },
    { title: "Journals", path: "/dashboard/org/accounting/journals", description: "Review, post and reverse manual journals." },
    { title: "Accounting periods", path: "/dashboard/org/accounting/periods", description: "Review the month-end checklist and close periods." },
    ...(session.membershipScope?.scopeType === "ORG" && memberHasOrgPermission(session, "payments.manage")
      ? [{ title: "Bank payment exceptions", path: "/dashboard/org/payments/exceptions", description: "Review unmatched bank statement rows." }] : []),
    { title: "Account statements", path: "/dashboard/org/collections/account-statement", description: "Review charges, payments and unapplied credit for a collection account." },
    { title: "Rent statements", path: "/dashboard/org/collections/statement", description: "Open a collection account to review its rent charges and allocations." },
    { title: "BnB bookings & guest access", path: "/dashboard/org/airbnb/bookings", description: "Manage stays, guest access and requests in the app." },
    { title: "Help & guides", path: "/dashboard/org/help", description: "Find guides for all organization workflows." },
    { title: "Workspace search", path: "/dashboard/org/search", description: "Search records across your organization." },
    { title: "Staff permissions", path: "/dashboard/org/staff/permissions", description: "Manage staff access and mandates." },
    { title: "API keys", path: "/api-keys", description: "Manage organization API credentials." },
  ] : kind === "landlord" ? [
    { title: "Overview", path: "/dashboard/landlord", description: "Review assigned properties, occupancy and rent collection." },
    { title: "Assigned property detail", path: "/dashboard/landlord/property", description: "Open your assigned property portfolio and unit records." },
    { title: "Assigned unit detail", path: "/dashboard/landlord/unit", description: "Review the tenancy and property details for an assigned unit." },
    { title: "Owner statements", path: "/dashboard/landlord/statements", description: "Review income, expenses and distributions." },
    { title: "Payouts", path: "/dashboard/landlord/payouts", description: "Review owner distributions recorded for your portfolio." },
    { title: "Help & guides", path: "/dashboard/landlord/help", description: "Read landlord workflow guides." },
    { title: "Account security", path: "/dashboard/security", description: "Manage your password and signed-in devices." },
  ] : [...getPlatformNavItems({ isSuperAdmin: session.platformRole === "SUPER_ADMIN" }).filter(item => item.native !== false).map(item => ({ title: item.label, path: item.href, description: item.description ?? "" })),
      { title: "Notification queue", path: "/platform/jobs/notifications", description: "Inspect queued and failed deliveries and retry failed notifications." },
      { title: "Landlord property selection", path: "/platform/landlords/properties", description: "Search properties in the selected customer organization." },
      { title: "Provider reports", path: "/platform/service-providers/reports", description: "Review and resolve reported provider accounts." },
    ];
  if (kind !== "landlord") {
    const base = kind === "platform" ? "/platform/crm" : "/dashboard/org/crm";
    candidates.push(...[
      ...(kind === "platform" ? [{ title: "CRM customers", path: `${base}/customers`, description: "Customer organizations and subscriptions." }] : []),
      { title: "CRM tasks", path: `${base}/tasks`, description: "Open, overdue and assigned follow-ups." },
      { title: "CRM reports", path: `${base}/reports`, description: "Sales, customer and communication analytics." },
      { title: "CRM activity history", path: `${base}/history`, description: "Customer interactions and message history." },
    ]);
  }
  const navigation = kind === "organization" ? WORKSPACE_NAVIGATION.org : kind === "landlord" ? WORKSPACE_NAVIGATION.landlord : WORKSPACE_NAVIGATION["platform-admin"];
  return [...new Map(candidates.map(item => [item.path, item])).values()]
    .filter(item => item.path !== "/dashboard/today" && canAccessWorkspacePath(session, item.path))
    .map(item => {
      const key = item.path.split("/")[kind === "organization" ? 3 : 2] ?? "";
      const [emoji, description] = presentation[key] ?? ["🗂️", `Open ${item.title.toLowerCase()} and manage your workspace.`];
      return { ...item, emoji, description: item.description || description, group: navigation.find(group => group.hrefs.includes(item.path.includes("/crm/") ? item.path.split("/crm/")[0] + "/crm" : item.path === "/platform/service-providers/reports" ? "/platform/service-providers" : item.path === "/platform/jobs/notifications" ? "/platform/jobs" : item.path))?.label ?? "Workspace tools" };
    });
}

/** Exact authorized menu entries only; arbitrary paths and open redirects fail. */
export function mobileWorkspaceEntry(links: MobileWorkspaceLink[], value: string | null, kind: MobileWorkspaceKind) {
  const home = kind === "platform" ? "/platform" : kind === "landlord" ? "/dashboard/landlord" : "/dashboard/org";
  return links.find(item => item.path === value)?.path ?? links.find(item => item.path === home)?.path ?? null;
}
