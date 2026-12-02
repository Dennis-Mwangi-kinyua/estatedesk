import { windowsInstallerUrl } from "@/lib/public-downloads";

export const dynamic = "force-dynamic";

export function GET() {
  const installer = windowsInstallerUrl();
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

  if (!installer) {
    return new Response(null, { status: 307, headers: { ...headers, Location: "/downloads" } });
  }

  return new Response(null, { status: 307, headers: { ...headers, Location: installer } });
}
