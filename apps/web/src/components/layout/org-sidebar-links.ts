import { TODAY_PATHS } from "@/features/today/paths";
import { workspaceIconFor } from "@/components/shared/workspace-icon";
import { ORG_WORKSPACE_ROLES } from "@/lib/permissions/workspace-access";

export type OrgRole =
  | "ADMIN"
  | "MANAGER"
  | "OFFICE"
  | "ACCOUNTANT"
  | "CARETAKER"
  | "TENANT"
  | "SECURITY";

type SidebarLink = {
  native?: boolean;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: readonly OrgRole[];
};

export const SIDEBAR_LINKS: readonly SidebarLink[] = [
  { label: "Guided setup", href: "/dashboard/org/setup", icon: workspaceIconFor("/dashboard/org/imports"), roles: ["ADMIN", "MANAGER", "OFFICE"], native: false },
  { label: "Job advertisements", href: "/dashboard/org/recruitment", icon: workspaceIconFor("/dashboard/org/staff"), roles: ["ADMIN", "MANAGER"], native: false },
  { label: "Approval centre", href: "/dashboard/org/approvals", icon: workspaceIconFor("/dashboard/org/accounting"), roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"], native: false },
  { label: "Collections today", href: "/dashboard/org/collections", icon: workspaceIconFor("/dashboard/org/payments"), roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"] },
  { label: "Lease renewals", href: "/dashboard/org/renewals", icon: workspaceIconFor("/dashboard/org/leases"), roles: ["ADMIN", "MANAGER", "OFFICE"], native: false },
  { label: "Organization activity", href: "/dashboard/org/activity", icon: workspaceIconFor("/dashboard/org/security"), roles: ["ADMIN", "MANAGER"], native: false },
  { label: "Staff handovers", href: "/dashboard/org/handovers", icon: workspaceIconFor("/dashboard/org/staff"), roles: ["ADMIN", "MANAGER"], native: false },
  { label: "Property performance", href: "/dashboard/org/performance", icon: workspaceIconFor("/dashboard/org/reports"), roles: ["ADMIN", "MANAGER", "ACCOUNTANT"], native: false },
  { label: "Today", href: TODAY_PATHS.org, icon: workspaceIconFor("/dashboard/org"), roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT", "CARETAKER", "SECURITY"] },
  { label: "Customer CRM", href: "/dashboard/org/crm", icon: workspaceIconFor("/dashboard/org/tenants"), roles: ["ADMIN", "MANAGER", "OFFICE"] },
  { label: "Landlords", href: "/dashboard/org/landlords", icon: workspaceIconFor("/dashboard/org/properties"), roles: ["ADMIN", "MANAGER"] },
  { label: "Identity verification", href: "/dashboard/org/identity-verification", icon: workspaceIconFor("/dashboard/org/security"), roles: ["ADMIN", "MANAGER", "OFFICE"] },
  { label: "Service providers", href: "/dashboard/org/service-providers", icon: workspaceIconFor("/dashboard/org/issues"), roles: ["ADMIN", "MANAGER", "OFFICE"] },
  { label: "Community board", href: "/dashboard/org/community", icon: workspaceIconFor("/dashboard/org/community"), roles: ["ADMIN", "MANAGER", "OFFICE"] },
  { label: "Account security", href: "/dashboard/security", icon: workspaceIconFor("/dashboard/security"), roles: ["SECURITY"] },
  { label: "Gate access", href: "/dashboard/gate", icon: workspaceIconFor("/dashboard/gate"), roles: ["ADMIN", "MANAGER", "OFFICE", "CARETAKER", "SECURITY"] },
  {
    label: "Overview",
    href: "/dashboard/org",
    icon: workspaceIconFor("/dashboard/org"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT", "CARETAKER"],
  },
  {
    label: "Smart Insights",
    href: "/dashboard/org/insights",
    icon: workspaceIconFor("/dashboard/org/insights"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"],
  },
  {
    label: "My Profile",
    href: "/dashboard/org/profile",
    icon: workspaceIconFor("/dashboard/org/profile"),
    roles: ["MANAGER", "OFFICE", "ACCOUNTANT"],
  },
  {
    label: "Properties",
    href: "/dashboard/org/properties",
    icon: workspaceIconFor("/dashboard/org/properties"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "CARETAKER", "SECURITY"],
  },
  {
    label: "Airbnb",
    href: "/dashboard/org/airbnb",
    icon: workspaceIconFor("/dashboard/org/airbnb"),
    roles: ["ADMIN", "MANAGER"],
  },
  {
    label: "Buildings",
    href: "/dashboard/org/buildings",
    icon: workspaceIconFor("/dashboard/org/buildings"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "CARETAKER", "SECURITY"],
  },
  {
    label: "Units",
    href: "/dashboard/org/units",
    icon: workspaceIconFor("/dashboard/org/units"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "CARETAKER", "SECURITY"],
  },
  {
    label: "Tenants",
    href: "/dashboard/org/tenants",
    icon: workspaceIconFor("/dashboard/org/tenants"),
    roles: ["ADMIN", "MANAGER", "OFFICE"],
  },
  {
    label: "Verify Tenant",
    href: "/dashboard/org/verify-tenant",
    icon: workspaceIconFor("/dashboard/org/verify-tenant"),
    roles: ["ADMIN"],
  },
  {
    label: "Leases",
    href: "/dashboard/org/leases",
    icon: workspaceIconFor("/dashboard/org/leases"),
    roles: ["ADMIN", "MANAGER", "OFFICE"],
  },
  {
    label: "Payments",
    href: "/dashboard/org/payments",
    icon: workspaceIconFor("/dashboard/org/payments"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"],
  },
  {
    label: "Accounting",
    href: "/dashboard/org/accounting",
    icon: workspaceIconFor("/dashboard/org/accounting"),
    roles: ["ADMIN", "MANAGER", "ACCOUNTANT"],
  },
  {
    label: "Vacancy inquiries",
    href: "/dashboard/org/vacancy-inquiries",
    icon: workspaceIconFor("/dashboard/org/vacancy-inquiries"),
    roles: ["ADMIN", "MANAGER", "OFFICE"],
  },
  {
    label: "Finance requests",
    href: "/dashboard/org/finance-requests",
    icon: workspaceIconFor("/dashboard/org/finance-requests"),
    roles: ["ADMIN", "MANAGER", "OFFICE"],
  },
  {
    label: "Accounting requests",
    href: "/dashboard/org/accounting/requests",
    icon: workspaceIconFor("/dashboard/org/accounting/requests"),
    roles: ["ADMIN", "MANAGER", "ACCOUNTANT"],
  },
  {
    label: "Move-outs",
    href: "/dashboard/org/move-outs",
    icon: workspaceIconFor("/dashboard/org/move-outs"),
    roles: ["ADMIN", "MANAGER", "OFFICE"],
  },
  {
    label: "Inspections",
    href: "/dashboard/org/inspections",
    icon: workspaceIconFor("/dashboard/org/inspections"),
    roles: ["ADMIN", "MANAGER", "OFFICE"],
  },
  {
    label: "Water bills",
    href: "/dashboard/org/water-bills",
    icon: workspaceIconFor("/dashboard/org/water-bills"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"],
  },
  {
    label: "Expenditures",
    href: "/dashboard/org/expenditures",
    icon: workspaceIconFor("/dashboard/org/expenditures"),
    roles: ["ADMIN", "MANAGER", "ACCOUNTANT"],
  },
  {
    label: "Charges",
    href: "/dashboard/org/charges",
    icon: workspaceIconFor("/dashboard/org/charges"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"],
  },
  {
    label: "This month",
    href: "/dashboard/org/charges/bills",
    icon: workspaceIconFor("/dashboard/org/charges/bills"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"],
  },
  {
    label: "Work queue",
    href: "/dashboard/org/operating-queue",
    icon: workspaceIconFor("/dashboard/org/operating-queue"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"],
  },
  {
    label: "Issues",
    href: "/dashboard/org/issues",
    icon: workspaceIconFor("/dashboard/org/issues"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "CARETAKER", "SECURITY"],
  },
  {
    label: "Completion reports",
    href: "/dashboard/org/issues/resolution-reports",
    icon: workspaceIconFor("/dashboard/org/issues/resolution-reports"),
    roles: ["ADMIN", "MANAGER", "OFFICE"],
  },
  {
    label: "Staff",
    href: "/dashboard/org/staff",
    icon: workspaceIconFor("/dashboard/org/staff"),
    roles: ["ADMIN", "MANAGER"],
  },
  {
    label: "Notifications",
    href: "/dashboard/org/notifications",
    icon: workspaceIconFor("/dashboard/org/notifications"),
    roles: ["ADMIN", "MANAGER", "OFFICE"],
  },
  {
    label: "Reports",
    href: "/dashboard/org/reports",
    icon: workspaceIconFor("/dashboard/org/reports"),
    roles: ["ADMIN", "MANAGER", "ACCOUNTANT"],
  },
  {
    label: "Imports",
    href: "/dashboard/org/imports",
    icon: workspaceIconFor("/dashboard/org/imports"),
    roles: ["ADMIN", "MANAGER", "OFFICE"],
  },
  {
    label: "Taxes",
    href: "/dashboard/org/taxes",
    icon: workspaceIconFor("/dashboard/org/taxes"),
    roles: ["ADMIN", "ACCOUNTANT"],
  },
  {
    label: "Service agreements",
    href: "/dashboard/org/agreements",
    icon: workspaceIconFor("/dashboard/org/agreements"),
    roles: ["ADMIN", "MANAGER"],
  },
  {
    label: "Settings",
    href: "/dashboard/org/settings",
    icon: workspaceIconFor("/dashboard/org/settings"),
    roles: ["ADMIN"],
  },
  {
    label: "Security",
    href: "/dashboard/org/security",
    icon: workspaceIconFor("/dashboard/org/security"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"],
  },
  {
    label: "Support",
    href: "/dashboard/org/support",
    icon: workspaceIconFor("/dashboard/org/support"),
    roles: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"],
  },
].map((item) => ({
  ...item,
  roles: (item.href.startsWith("/dashboard/org")
    ? ORG_WORKSPACE_ROLES[item.href.split("/")[3]] ?? ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT"]
    : item.roles) as readonly OrgRole[],
}));

export type { SidebarLink };

export function isActivePath(pathname: string, href: string) {
  if (href === "/dashboard/org") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}
