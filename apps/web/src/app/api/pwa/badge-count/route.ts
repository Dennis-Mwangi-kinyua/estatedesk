import { NextResponse } from "next/server";
import { getUserSession } from "@/lib/auth/session";
import { liveListener } from "@/lib/realtime/listener";
import { createReadCache } from "@/lib/realtime/read-cache";
import { resolveUnreadBadgeCount } from "@/lib/notifications/unread-count";

export const dynamic = "force-dynamic";

const readBadge = createReadCache<number>(512, 5_000);

/**
 * App-badge polling is best-effort. Unauthenticated (or expired) sessions
 * return count 0 with HTTP 200 so public pages and background polls do not
 * spam the browser console with 401 noise.
 */
export async function GET() {
  try {
    const session = await getUserSession();

    if (!session?.activeOrgId || session.mustChangePassword || session.requiresTermsAcceptance) {
      return NextResponse.json({ count: 0 });
    }

    const key = JSON.stringify([session.activeOrgId, session.userId, session.activeOrgRole]);
    const revision = liveListener.checkpoint([`org:${session.activeOrgId}`, `user:${session.userId}`]);
    const count = await readBadge(key, revision, () => resolveUnreadBadgeCount(session));
    return NextResponse.json({ count });
  } catch (error) {
    console.error("[pwa/badge-count] failed to resolve unread count", error);
    return NextResponse.json({ count: 0 });
  }
}