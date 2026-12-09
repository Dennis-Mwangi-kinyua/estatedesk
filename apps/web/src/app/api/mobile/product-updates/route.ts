import { z } from "zod";
import { markProductUpdatesRead, unreadProductUpdates } from "@/features/updates/service";
import { mobileJson } from "@/lib/mobile/api";
import { nativeBody, nativeRoute } from "@/lib/mobile/route";

const acknowledgement = z.object({ ids: z.array(z.string().min(1).max(120)).max(100) });

export function GET(request: Request) {
  return nativeRoute(request, async session => mobileJson({ updates: await unreadProductUpdates(session.userId) }));
}

export function POST(request: Request) {
  return nativeRoute(request, async session => {
    const { ids } = await nativeBody(request, acknowledgement);
    await markProductUpdatesRead(session.userId, ids);
    return mobileJson({ ok: true });
  });
}
