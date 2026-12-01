import { requireUserSession } from "@/lib/auth/session";
import { decodePublicId } from "@/lib/public-id";
import { renderMoveOutReport } from "@/lib/move-outs/render-report";

export async function GET(request: Request, { params }: { params: Promise<{ noticeId: string }> }) {
  const session = await requireUserSession();
  const { noticeId } = await params;
  return renderMoveOutReport(request, session, decodePublicId(noticeId, "move-out-notice"));
}
