import type { OrgRole } from "@prisma/client";

export const TODAY_PATHS = {
  org: "/dashboard/org/today",
  tenant: "/dashboard/tenant/today",
  caretaker: "/dashboard/caretaker/today/summary",
  landlord: "/dashboard/landlord/today",
  gate: "/dashboard/gate/today",
  platform: "/platform/today",
} as const;

export const ORG_ROLE_TODAY_PATHS = {
  ADMIN: TODAY_PATHS.org,
  MANAGER: TODAY_PATHS.org,
  OFFICE: TODAY_PATHS.org,
  ACCOUNTANT: TODAY_PATHS.org,
  TENANT: TODAY_PATHS.tenant,
  CARETAKER: TODAY_PATHS.caretaker,
  LANDLORD: TODAY_PATHS.landlord,
  SECURITY: TODAY_PATHS.gate,
} satisfies Record<OrgRole, string>;
