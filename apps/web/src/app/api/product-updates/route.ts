import { getUserSession } from "@/lib/auth/session";
import { unreadProductUpdates } from "@/features/updates/service";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  const session = await getUserSession();
  if (!session || session.mustChangePassword || session.requiresTermsAcceptance) {
    return Response.json({ updates: [] }, { status: 401, headers });
  }
  return Response.json({ updates: await unreadProductUpdates(session.userId) }, { headers });
}
