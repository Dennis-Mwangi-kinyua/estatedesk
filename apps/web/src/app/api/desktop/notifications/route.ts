import { NextRequest, NextResponse } from "next/server";
import { getUserSession } from "@/lib/auth/session";
import { notificationScopeForSession } from "@/lib/notifications/read";
import { readNotificationActionUrl, resolveNotificationActionUrl } from "@/lib/push/notification-links";
import { prisma } from "@/lib/prisma";
import { rolePolicyBlocksPath } from "@/lib/permissions/org-role-policy";

export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  const session = await getUserSession();
  if (!session?.activeOrgId || !session.activeOrgRole) {
    return NextResponse.json({ error: "Organization sign-in required." }, { status: 401, headers });
  }
  if (session.mustChangePassword || session.requiresTermsAcceptance ||
    rolePolicyBlocksPath(session.orgRolePolicy, "/api/mobile/notifications")) {
    return NextResponse.json({ error: "Notifications are unavailable." }, { status: 403, headers });
  }
  const scope = await notificationScopeForSession(session);
  const before = new Date();
  const after = new Date(request.nextUrl.searchParams.get("after") ?? before.toISOString());
  const recent = Number.isFinite(after.getTime()) && after <= before && before.getTime() - after.getTime() <= 600_000;
  const items = recent ? await prisma.notification.findMany({
    where: { AND: [
      { ...scope, channel: "IN_APP", status: "SENT", readAt: null },
      { OR: [{ sentAt: { gt: after, lte: before } }, { sentAt: null, createdAt: { gt: after, lte: before } }] },
    ] },
    orderBy: [{ sentAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }, { id: "desc" }],
    take: 25,
    select: { type: true, title: true, providerResponse: true },
  }) : [];
  const audience = session.activeOrgRole === "TENANT" ? "tenant" : session.activeOrgRole === "CARETAKER" ? "caretaker" : "org_staff";
  return NextResponse.json({
    scope: `${session.userId}:${session.activeOrgId}`,
    cursor: before.toISOString(),
    links: items.map(item => {
      const actionUrl = readNotificationActionUrl(item.providerResponse);
      const inspection = actionUrl?.match(/^\/inspections\/([a-z0-9-]+--ed_[\w-]+)$/);
      return resolveNotificationActionUrl({
        type: item.type, title: item.title, audience,
        actionUrl: inspection && audience !== "tenant"
          ? `/dashboard/${audience === "caretaker" ? "caretaker" : "org"}/inspections/${inspection[1]}`
          : actionUrl,
      });
    }),
  }, { headers });
}
