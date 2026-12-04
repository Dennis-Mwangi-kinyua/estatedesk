import { mobileJson } from "@/lib/mobile/api";
import { nativeRoute } from "@/lib/mobile/route";
import { mobileWorkspaceAllowed, mobileWorkspaceLinks } from "@/lib/mobile/workspace-menu";
import { nativeUnitScope, nativeWorkspaceEntry } from "@/lib/mobile/native-workspace-policy";
import { inspectionReportInclude, inspectionReportPdf } from "@/lib/move-outs/inspection-report-pdf";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, { params }: { params: Promise<{ inspectionId: string }> }) {
  return nativeRoute(request, async session => {
    const path = "/dashboard/org/inspections";
    const orgId = session.activeOrgId;
    if (!orgId || !mobileWorkspaceAllowed(session, "organization") ||
      !nativeWorkspaceEntry(mobileWorkspaceLinks(session, "organization"), path)) {
      return mobileJson({ error: "Inspection access is unavailable." }, 403);
    }

    const { inspectionId } = await params;
    const report = await prisma.inspection.findFirst({
      where: { id: inspectionId, status: "COMPLETED", notice: { lease: {
        orgId, deletedAt: null, unit: nativeUnitScope(orgId, session.membershipScope),
      } } },
      include: inspectionReportInclude,
    });
    return report ? inspectionReportPdf(report, orgId) : mobileJson({ error: "Completed inspection not found." }, 404);
  });
}
