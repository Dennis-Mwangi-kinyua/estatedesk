import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserSession } from "@/lib/auth/session";
import { decodePublicId } from "@/lib/public-id";
import { inspectionReportInclude, inspectionReportPdf } from "@/lib/move-outs/inspection-report-pdf";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ inspectionId: string }> },
) {
  const session = await requireUserSession();
  if (!session.userId || !session.activeOrgId) {
    return new NextResponse("Not found", { status: 404 });
  }

  const { inspectionId: publicInspectionId } = await params;
  let inspectionId: string;
  try {
    inspectionId = decodePublicId(publicInspectionId, "inspection");
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }

  const inspection = await prisma.inspection.findFirst({
    where: {
      id: inspectionId,
      notice: {
        tenant: {
          userId: session.userId,
          orgId: session.activeOrgId,
          deletedAt: null,
        },
      },
    },
    include: inspectionReportInclude,
  });

  if (!inspection) return new NextResponse("Not found", { status: 404 });

  return inspectionReportPdf(inspection, session.activeOrgId);
}
