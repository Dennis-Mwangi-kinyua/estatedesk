"use server";

import { requireManagementAccess } from "@/lib/permissions/guards";
import {
  getCachedOrgDashboardSummary,
  type OrgDashboardSummary,
} from "@/features/dashboard/server/get-org-dashboard-summary";

export async function getLiveOrgDashboardSummaryAction(): Promise<OrgDashboardSummary> {
  const session = await requireManagementAccess();
  if (!session.activeOrgId || session.membershipScope?.scopeType !== "ORG") {
    throw new Error("Organization-wide access is required.");
  }
  return getCachedOrgDashboardSummary(session.activeOrgId);
}
