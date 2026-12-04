import { requireOrgManagement } from "@/features/org-management/access";
import { getRenewalSignaturePackage } from "@/features/org-management/renewal-signature-package";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireOrgManagement("renewals");
  const { id } = await params;
  const bytes = await getRenewalSignaturePackage(session, id);
  if (!bytes) return new Response("Renewal signature package unavailable.", { status: 404 });
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="lease-renewal-addendum.pdf"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
