import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { rolePolicyBlocksPath, readOrgRolePolicies } from "@/lib/permissions/org-role-policy";
import { applyFeatureAccess, featureBlocksPath } from "@/lib/org/features";
import { resolveOrgFeatures } from "@/lib/org/features-server";
import { applyOrganizationPlanAccess } from "@/lib/billing/organization-plan-policy";
import { checkRateLimit } from "@/lib/rate-limit";
import { notifyInAppAndPush } from "@/lib/notifications/notify";
import { transactionalSubmission, submissionIdentity } from "@/lib/workflow/submissions";
import { uploadPrivateCloudflareImage } from "@/lib/uploads/cloudflare-images";
import { validateImageBytes } from "@/lib/uploads/secure-image";
import { toWhatsappPhone } from "./meta";
import type { InboundWhatsappMessage } from "./inbound-bot";

const path = "/dashboard/tenant/issues";
const photoLimit = 4 * 1024 * 1024;

export async function verifiedWhatsappLease(sender: string) {
  const phone = toWhatsappPhone(sender);
  if (!/^\d{8,15}$/.test(phone)) return null;
  const candidates = [phone, `+${phone}`, ...(phone.startsWith("254") ? [`0${phone.slice(3)}`] : [])];
  const users = await prisma.user.findMany({ where: { phone: { in: candidates }, phoneVerified: { not: null },
    deletedAt: null, status: "ACTIVE", termsAcceptedAt: { not: null }, mustChangePassword: false }, take: 2, select: { id: true } });
  if (users.length !== 1) return null;
  const leases = await prisma.lease.findMany({
    where: { status: "ACTIVE", deletedAt: null, tenant: { userId: users[0].id, deletedAt: null, status: "ACTIVE" },
      unit: { deletedAt: null, property: { deletedAt: null } },
      org: { deletedAt: null, status: "ACTIVE", memberships: { some: { userId: users[0].id, role: "TENANT", deactivatedAt: null, employmentEndedAt: null } } } },
    take: 2, select: { id: true, orgId: true, unitId: true, tenantId: true,
      unit: { select: { propertyId: true, buildingId: true } }, tenant: { select: { fullName: true } } },
  });
  return leases.length === 1 ? { ...leases[0], userId: users[0].id } : null;
}

async function readImage(mediaId: string) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const version = process.env.WHATSAPP_GRAPH_VERSION?.trim() || "v20.0";
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!token || !phoneNumberId || !/^\d{5,40}$/.test(phoneNumberId) || !/^v\d+\.\d+$/.test(version) || !/^\d{5,40}$/.test(mediaId)) return null;
  const options = { headers: { Authorization: `Bearer ${token}` }, redirect: "error" as const, cache: "no-store" as const, signal: AbortSignal.timeout(10_000) };
  const metadataResponse = await fetch(`https://graph.facebook.com/${version}/${mediaId}?phone_number_id=${phoneNumberId}`, options);
  if (!metadataResponse.ok) return null;
  const metadata = await metadataResponse.json() as { url?: string; file_size?: number; mime_type?: string };
  if (!metadata.url || !metadata.file_size || metadata.file_size > photoLimit || !["image/jpeg", "image/png"].includes(metadata.mime_type ?? "")) return null;
  const url = new URL(metadata.url);
  if (url.protocol !== "https:" || url.host !== "lookaside.fbsbx.com" || url.username || url.password) return null;
  const response = await fetch(url, options);
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > photoLimit) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > photoLimit) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return validateImageBytes(Buffer.concat(chunks), { maxBytes: photoLimit });
}

export type WhatsappTenant = NonNullable<Awaited<ReturnType<typeof verifiedWhatsappLease>>>;

export async function whatsappMaintenanceReply(message: InboundWhatsappMessage, tenant: WhatsappTenant | null, appUrl: string) {
  const portal = `${appUrl}${path}`;
  const match = /^(?:report|repair)(?:[\s:]+([\s\S]*))?$/i.exec(message.text);
  const status = /^status(?:[\s:]+([a-z0-9-]{8,60}))?$/i.exec(message.text);
  if (!match && !status) return null;
  if (!tenant) return `Use your verified EstateDesk number with one active lease, or sign in to report or check a repair.\n${portal}`;
  const [settings, subscription] = await Promise.all([
    prisma.organizationSettings.findUnique({ where: { orgId: tenant.orgId }, select: { roleAccess: true, features: true } }),
    prisma.subscription.findUnique({ where: { orgId: tenant.orgId }, select: { plan: true, metadata: true } }),
  ]);
  const features = await resolveOrgFeatures(settings?.features);
  const policy = applyFeatureAccess(applyOrganizationPlanAccess(readOrgRolePolicies(settings?.roleAccess).TENANT, subscription?.plan ?? "FREE", subscription?.metadata), features);
  if (rolePolicyBlocksPath(policy, path) || featureBlocksPath(features, path)) return `Maintenance is unavailable through WhatsApp for this account.\n${portal}`;
  if (status) {
    const issue = await prisma.issueTicket.findFirst({
      where: { orgId: tenant.orgId, unitId: tenant.unitId, reportedByUserId: tenant.userId, ...(status[1] ? { id: status[1] } : {}) },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { title: true, status: true, id: true },
    });
    return issue ? `${issue.title}\nStatus: ${issue.status.replaceAll("_", " ")}\nReference: ${issue.id}\n${portal}` : `No matching maintenance ticket.\n${portal}`;
  }
  const description = match?.[1]?.trim();
  if (!description || description.length < 8 || description.length > 2000 || !message.messageId) {
    return `Send REPORT followed by a description of 8–2,000 characters. To include a photo, use the same text as its caption. Send STATUS to check your latest ticket.\n${portal}`;
  }
  const digest = createHash("sha256").update(message.messageId).digest("hex");
  const token = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-${digest.slice(12, 16)}-${digest.slice(16, 20)}-${digest.slice(20, 32)}`;
  const identity = submissionIdentity(tenant.userId, `${tenant.orgId}:whatsapp-maintenance`, token, [tenant.id, description, message.mediaId]);
  const previous = await prisma.workflowSubmission.findUnique({ where: { id: identity.id }, select: { status: true, fingerprint: true, resourceId: true } });
  if (previous?.status === "SUCCEEDED" && previous.fingerprint === identity.fingerprint) return `Maintenance ticket received. Reference: ${previous.resourceId}\n${portal}`;
  if (previous) return `Check the tenant workspace for this report.\n${portal}`;
  const rate = await checkRateLimit({ key: `whatsapp-maintenance:${tenant.userId}`, limit: 5, windowMs: 60_000 });
  if (!rate.allowed) return `Please wait before sending another report.\n${portal}`;
  let photo: { imageId: string; size: number; mimeType: string } | undefined;
  if (message.mediaId) {
    try {
      const image = await readImage(message.mediaId);
      const uploaded = image ? await uploadPrivateCloudflareImage(image, `issue-${randomUUID()}${image.extension}`) : null;
      if (!image || !uploaded) return `The photo could not be attached. Send the report without a photo or use the signed-in issue form.\n${portal}/report`;
      photo = { imageId: uploaded.imageId, size: image.size, mimeType: image.mimeType };
    } catch {
      return `The photo could not be attached. Send the report without a photo or use the signed-in issue form.\n${portal}/report`;
    }
  }
  const id = await transactionalSubmission(prisma, identity, async tx => {
    const lease = await tx.lease.findFirst({ where: { id: tenant.id, orgId: tenant.orgId, status: "ACTIVE", deletedAt: null,
      tenant: { userId: tenant.userId, deletedAt: null },
      org: { status: "ACTIVE", deletedAt: null, memberships: { some: { userId: tenant.userId, role: "TENANT", deactivatedAt: null, employmentEndedAt: null } } } },
      select: { id: true } });
    if (!lease) throw new Error("Tenant lease no longer active.");
    const issueId = randomUUID();
    const asset = photo ? await tx.asset.create({ data: { orgId: tenant.orgId, unitId: tenant.unitId,
      uploadedByUserId: tenant.userId, fileName: "whatsapp-issue-photo", fileType: "image", mimeType: photo.mimeType,
      key: `/api/maintenance/evidence/${issueId}`, size: photo.size, assetType: "PHOTO",
      metadata: { purpose: "whatsapp_issue_evidence", storage: "cloudflare-private", imageId: photo.imageId } }, select: { id: true } }) : null;
    const title = description.slice(0, 100);
    const issue = await tx.issueTicket.create({ data: { id: issueId, orgId: tenant.orgId, propertyId: tenant.unit.propertyId, unitId: tenant.unitId,
      reportedByUserId: tenant.userId, title, description, photoAssetId: asset?.id }, select: { id: true } });
    const reviewers = await tx.membership.findMany({ where: { orgId: tenant.orgId, role: { in: ["ADMIN", "MANAGER", "OFFICE"] },
      deactivatedAt: null, employmentEndedAt: null, OR: [
        { scopeType: "ORG" }, { scopeType: "UNIT", scopeId: tenant.unitId }, { scopeType: "PROPERTY", scopeId: tenant.unit.propertyId },
        ...(tenant.unit.buildingId ? [{ scopeType: "BUILDING" as const, scopeId: tenant.unit.buildingId }] : []),
      ] }, select: { userId: true }, distinct: ["userId"] });
    await notifyInAppAndPush({ db: tx, orgId: tenant.orgId, actorUserId: tenant.userId, recipients: reviewers,
      type: "ISSUE_CREATED", title: "New tenant maintenance ticket", message: `${tenant.tenant.fullName} submitted a maintenance request.`,
      actionUrl: "/dashboard/org/issues" });
    await tx.auditLog.create({ data: { orgId: tenant.orgId, actorUserId: tenant.userId, action: "ISSUE_CREATED", entityType: "IssueTicket", entityId: issue.id,
      metadata: { source: "whatsapp", tenantId: tenant.tenantId, unitId: tenant.unitId } } });
    return issue.id;
  });
  return `Maintenance ticket received. Reference: ${id}\nReply STATUS ${id} to check progress.\n${portal}`;
}
