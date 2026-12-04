import { getUserSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { canAccessWorkspacePath } from "@/lib/permissions/workspace-access";
import { scopedIssueWhere } from "@/lib/permissions/record-scope";
import { getCaretakerAllowedUnitIds } from "@/lib/caretaker/access";
import { readPrivateCloudflareImage } from "@/lib/uploads/cloudflare-images";

export async function GET(_request: Request, { params }: { params: Promise<{ issueId: string }> }) {
  const session = await getUserSession();
  const orgId = session?.activeOrgId;
  if (!session || !orgId || session.mustChangePassword || session.requiresTermsAcceptance) return new Response(null, { status: 404 });
  const role = session.activeOrgRole;
  const portal = role === "TENANT" ? "tenant" : role === "CARETAKER" ? "caretaker" : "org";
  if (!canAccessWorkspacePath(session, `/dashboard/${portal}/issues`)) return new Response(null, { status: 404 });
  const { issueId } = await params;
  const issue = await prisma.issueTicket.findFirst({
    where: { id: issueId, orgId, ...(role === "TENANT" ? { reportedByUserId: session.userId, unit: { leases: { some: { orgId, status: "ACTIVE", deletedAt: null, tenant: { userId: session.userId, deletedAt: null } } } } }
      : role === "CARETAKER" ? { unitId: { in: await getCaretakerAllowedUnitIds({ orgId, caretakerUserId: session.userId, membershipScope: session.membershipScope }) } }
        : scopedIssueWhere(orgId, session.membershipScope)) },
    select: { unitId: true, photoAsset: { select: { orgId: true, unitId: true, deletedAt: true, metadata: true, mimeType: true } } },
  });
  const asset = issue?.photoAsset;
  const metadata = asset?.metadata;
  if (!asset || asset.orgId !== orgId || asset.unitId !== issue?.unitId || asset.deletedAt ||
    !metadata || typeof metadata !== "object" || Array.isArray(metadata) ||
    metadata.purpose !== "whatsapp_issue_evidence" || typeof metadata.imageId !== "string") return new Response(null, { status: 404 });
  const bytes = await readPrivateCloudflareImage(metadata.imageId);
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": asset.mimeType ?? "application/octet-stream",
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
