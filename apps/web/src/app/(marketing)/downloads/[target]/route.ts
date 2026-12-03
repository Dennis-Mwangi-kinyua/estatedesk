import { publicDownloadResponse } from "@/lib/public-downloads";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ target: string }> }) {
  const { target } = await params;
  return publicDownloadResponse(target);
}
