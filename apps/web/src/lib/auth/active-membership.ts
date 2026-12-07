export const activeMembershipFilter = {
  employmentEndedAt: null,
  deactivatedAt: null,
} as const;

export const activeOrganizationFilter = {
  status: "ACTIVE",
  deletedAt: null,
  blacklistedAt: null,
} as const;
