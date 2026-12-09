export type UpdateAudience = "ALL" | "SECURITY" | "ADMIN" | "MANAGER" | "OFFICE" | "ACCOUNTANT" | "CARETAKER" | "TENANT" | "LANDLORD" | "PLATFORM_ADMIN" | "SUPER_ADMIN" | "PROVIDER";
export type ProductUpdate = { id: string; date: string; title: string; description: string; audiences: readonly UpdateAudience[] };
// Append a new stable ID for each released feature; never reuse an acknowledged ID.
export const PRODUCT_UPDATES: readonly ProductUpdate[] = [
  { id: "2026-12-09-app-experience", date: "2026-12-09", title: "Simpler sign-in and a clearer workspace", description: "EstateDesk uses a white or dark workspace with clearer progress messages. On installed apps, find Forgot password below Log in.", audiences: ["ALL"] },
  { id: "2026-12-09-global-membership-role", date: "2026-12-09", title: "Change organization roles from Platform Users", description: "Super admins can update a user’s organization role from their platform user profile.", audiences: ["SUPER_ADMIN"] },
  { id: "2026-10-14-provider-marketplace", date: "2026-10-14", title: "Service provider marketplace", description: "Find local providers, compare portfolios, post jobs, hire and rate confirmed work. Providers can apply for jobs from multiple organisations.", audiences: ["ADMIN", "MANAGER", "OFFICE", "PROVIDER"] },
  { id: "2026-10-14-provider-oversight", date: "2026-10-14", title: "Provider oversight and reports", description: "Monitor registrations and online activity, review organisation reports, flag profiles, suspend access or remove provider profiles with an audit trail.", audiences: ["PLATFORM_ADMIN", "SUPER_ADMIN"] },
  { id: "2026-10-14-id-authentication", date: "2026-10-14", title: "Unique IDs and verified account linking", description: "Duplicate ID registration is blocked across the system. Organisations can request platform authentication and link the approved existing account.", audiences: ["ADMIN", "MANAGER", "OFFICE", "PLATFORM_ADMIN", "SUPER_ADMIN"] },
  { id: "2026-10-14-tenant-reinstatement", date: "2026-10-14", title: "Reinstate retained tenants", description: "Allocate a vacant unit, including the tenant’s previous unit, with a new lease while keeping earlier payments and tenancy records.", audiences: ["ADMIN", "MANAGER", "OFFICE"] },
  { id: "2026-10-14-tenant-history", date: "2026-10-14", title: "Your history stays with your account", description: "After move-out, view your own previous leases, payments, bills, inspections and communications. Current tenants can see earlier unit occupants’ names and stay durations only.", audiences: ["TENANT"] },
  { id: "2026-10-14-visitors", date: "2026-10-14", title: "Visitor QR passes", description: "Tenants can share expiring visitor passes. Assigned gate staff verify each pass and record one-time admission.", audiences: ["ADMIN", "MANAGER", "OFFICE", "CARETAKER", "TENANT"] },
  { id: "2026-10-14-community", date: "2026-10-14", title: "Official community notices", description: "Property staff publish official messages to current occupants, including linked BnB stays, with delivery and read acknowledgements.", audiences: ["ADMIN", "MANAGER", "OFFICE", "TENANT"] },
  { id: "2026-10-14-short-stays", date: "2026-10-14", title: "BnB availability and temporary guests", description: "Manage bookings and extensions, show public availability dates and provide guest access that ends at checkout.", audiences: ["ADMIN", "MANAGER"] },
  { id: "2026-10-14-clearer-interface", date: "2026-10-14", title: "Clearer profiles and report printing", description: "Profile pictures stay circular. Inspection printouts use dark text on white paper, and return links follow your permitted workspace.", audiences: ["ADMIN", "MANAGER", "OFFICE", "ACCOUNTANT", "CARETAKER", "TENANT", "LANDLORD", "PLATFORM_ADMIN", "SUPER_ADMIN", "PROVIDER"] },
];


export const LEGACY_PRODUCT_UPDATES_DISMISSAL = "product-updates-dismissed-permanently";

export function updatesForAudiences(audiences: Iterable<string>) {
  const roles = new Set(audiences);
  return PRODUCT_UPDATES.filter(update => update.audiences.some(audience => audience === "ALL" || roles.has(audience)));
}

export function unreadUpdates(updates: readonly ProductUpdate[], readIds: Iterable<string>) {
  const seen = new Set(readIds);
  const dismissedLegacy = seen.has(LEGACY_PRODUCT_UPDATES_DISMISSAL);
  return updates.filter(update => !seen.has(update.id) && !(dismissedLegacy && update.id.startsWith("2026-10-14-")));
}
