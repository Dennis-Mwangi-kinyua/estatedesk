import { getUserSession } from "@/lib/auth/session";
import { workspaceEventStream } from "@/lib/realtime/stream";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const session = await getUserSession();
  if (!session) return new Response(null, { status: 401 });
  if (session.mustChangePassword || session.requiresTermsAcceptance) return new Response(null, { status: 403 });
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403 });
  const workspace = new URL(request.url).searchParams.get("workspace");
  const provider = workspace === "provider" ? await prisma.serviceProvider.findUnique({ where: { userId: session.userId }, select: { status: true } }) : null;
  const scope = { ...session, platformRole: workspace === "platform" ? session.platformRole : "NONE", provider: provider?.status === "ACTIVE" };

  return workspaceEventStream(request, scope);
}
