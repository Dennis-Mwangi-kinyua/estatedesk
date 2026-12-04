import { nativeRoute } from "@/lib/mobile/route";
import { prisma } from "@/lib/prisma";
import { workspaceEventStream } from "@/lib/realtime/stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403 });
  return nativeRoute(request, async session => {
    const provider = !session.activeOrgId && session.platformRole === "USER" ? await prisma.serviceProvider.findUnique({
      where: { userId: session.userId }, select: { status: true },
    }) : null;
    return workspaceEventStream(request, { ...session, provider: provider?.status === "ACTIVE" });
  });
}
