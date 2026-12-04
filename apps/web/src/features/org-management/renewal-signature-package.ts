import "server-only";
import type { AppSession } from "@/lib/auth/session";
import { createProfessionalPdf } from "@/lib/documents/professional-pdf";
import { prisma } from "@/lib/prisma";
import { assertManagementSession } from "./policy";

export async function getRenewalSignaturePackage(session: AppSession, id: string) {
  const orgId = assertManagementSession(session, "renewals");
  const offer = await prisma.leaseRenewal.findFirst({
    where: {
      id, orgId, status: { in: ["ACCEPTED", "APPLIED"] }, respondedAt: { not: null },
      lease: { orgId, deletedAt: null, tenant: { orgId, deletedAt: null } },
    },
    include: {
      lease: { include: { org: true, tenant: true, unit: { include: { property: true } } } },
    },
  });
  if (!offer?.respondedAt) return null;

  const { lease } = offer;
  const date = new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeZone: "Africa/Nairobi" });
  const currency = new Intl.NumberFormat("en-KE", { style: "currency", currency: lease.org.currencyCode });
  const pdf = await createProfessionalPdf({
    title: "Lease renewal addendum",
    documentTitle: "Lease renewal addendum",
    serialNumber: offer.id,
    organizationName: lease.org.name,
    issuedAt: offer.respondedAt,
  });
  pdf.details([
    ["Organization", lease.org.name],
    ["Tenant", lease.tenant.fullName],
    ["Premises", `${lease.unit.property.name} / Unit ${lease.unit.houseNo}`],
    ["Original lease reference", lease.id],
    ["Offer accepted", date.format(offer.respondedAt)],
    ["Original term end", date.format(offer.originalEndDate)],
    ["Renewed term end", date.format(offer.proposedEndDate)],
    ["Original monthly rent", currency.format(Number(offer.originalRent))],
    ["Accepted monthly rent", currency.format(Number(offer.proposedRent))],
  ]);
  pdf.section("Accepted renewal terms");
  for (const paragraph of offer.notice.split(/\r?\n/)) pdf.paragraph(paragraph);
  if (offer.responseNote) {
    pdf.section("Tenant response");
    for (const paragraph of offer.responseNote.split(/\r?\n/)) pdf.paragraph(paragraph);
  }
  pdf.section("Signatures");
  for (const party of ["Organization representative", "Tenant"]) {
    pdf.paragraph(`${party}: ________________________________`);
    pdf.paragraph("Signature: ________________________    Date: __________________");
  }
  return pdf.save();
}
