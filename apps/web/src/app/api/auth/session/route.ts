import { isSameOriginBrowserMutation } from "@/lib/security/browser-origin";
import { getUserSession, renewUserSession } from "@/lib/auth/session";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (request.headers.get("x-estatedesk-session") !== "refresh" || !isSameOriginBrowserMutation(request)) {
    return new Response(null, { status: 403, headers });
  }

  const session = await getUserSession();
  if (!session || !await renewUserSession(session.userId)) {
    return new Response(null, { status: 401, headers });
  }
  return new Response(null, { status: 204, headers });
}
