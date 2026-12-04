"use client";

import type { ReactNode } from "react";
import type { OrgRole } from "@prisma/client";
import type { OrgDashboardSummary } from "@/features/dashboard/server/get-org-dashboard-summary";
import { VacancyInquiryAlert } from "@/features/dashboard/components/vacancy-inquiry-alert";
import type { VacancyInquiryAlert as VacancyInquiryAlertItem } from "@/features/dashboard/server/get-vacancy-inquiry-alerts";
import { OrgDashboardHeader } from "./org-dashboard-header";
import { OrgDashboardSnapshot } from "./org-dashboard-snapshot";
import { OrgDashboardStats } from "./org-dashboard-stats";
import { OrgFeatureGrid } from "./org-feature-grid";
import type { MobileWorkspaceLink } from "@estatedesk/contracts/mobile";

export function OrgDashboardWorkspace({
  initialData,
  initialVacancyInquiries,
  organizationName,
  orgId,
  orgRole,
  featureLinks = [],
  workflow = null,
  metrics = null,
}: {
  initialData: OrgDashboardSummary;
  initialVacancyInquiries: VacancyInquiryAlertItem[];
  organizationName: string;
  orgId: string;
  orgRole?: OrgRole | null;
  featureLinks?: MobileWorkspaceLink[];
  workflow?: ReactNode;
  metrics?: ReactNode;
}) {
  return (
    <div className="org-theme-content mx-auto w-full max-w-7xl space-y-5 pb-12 sm:space-y-6">
      <VacancyInquiryAlert inquiries={initialVacancyInquiries} orgId={orgId} />
      <OrgDashboardHeader
        organizationName={organizationName}
        orgRole={orgRole}
      />
      {workflow}
      {metrics}
      <OrgDashboardStats data={initialData} />
      <div className="min-w-0 space-y-5">
        <OrgDashboardSnapshot data={initialData} />
      </div>
      <OrgFeatureGrid features={featureLinks} />
    </div>
  );
}
