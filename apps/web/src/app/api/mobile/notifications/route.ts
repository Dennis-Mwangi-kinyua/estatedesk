import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { notificationScopeForSession, readPersonalNotification } from "@/lib/notifications/read";
import { mobileJson } from "@/lib/mobile/api";
import { nativeRoute, nativeBody } from "@/lib/mobile/route";

export async function GET(request: Request) {
  return nativeRoute(request, async session => {
    if (!session.activeOrgId) return mobileJson([]);
    const scope = await notificationScopeForSession(session);
    const id = new URL(request.url).searchParams.get("id");
    if (id && id.length > 200) return mobileJson({ error: "Invalid notification reference." }, 400);
    const where = { ...scope, channel: "IN_APP" as const, status: "SENT" as const };
    const select = { id: true, title: true, message: true, readAt: true, createdAt: true } as const;
    const items = await prisma.notification.findMany({ where, select, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 });
    if (id) {
      const index = items.findIndex(item => item.id === id);
      const selected = index >= 0 ? items.splice(index, 1)[0] : await prisma.notification.findFirst({ where: { ...where, id }, select });
      if (selected) items.unshift(selected);
    }
    return mobileJson(items.slice(0, 100).map(item => ({ ...item, createdAt: item.createdAt.toISOString(), readAt: item.readAt?.toISOString() ?? null })));
  });
}

export async function POST(request: Request) {
  return nativeRoute(request, async session => {
    const { id } = await nativeBody(request, z.object({ id: z.string().min(1).max(200) }));
    const scope = await notificationScopeForSession(session);
    if (!await prisma.notification.findFirst({ where: { ...scope, id }, select: { id: true } })) return mobileJson({ error: "Notification unavailable." }, 404);
    await readPersonalNotification(session, id);
    return mobileJson({ ok: true });
  });
}
