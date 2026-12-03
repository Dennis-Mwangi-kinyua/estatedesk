import { publicDownloadResponse } from "@/lib/public-downloads";

export const dynamic = "force-dynamic";

export function GET() {
  return publicDownloadResponse("windows");
}
