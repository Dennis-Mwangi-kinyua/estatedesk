import { PayloadTooLargeError, readBoundedText } from "@/lib/security/bounded-json";
import { logServerError } from "@/lib/errors/server-error-log";
import { prisma } from "@/lib/prisma";
import {
  buildWhatsappBotReply,
  parseMetaWhatsappWebhook,
  type TenantBillingContext,
} from "@/lib/whatsapp/inbound-bot";
import { verifiedWhatsappLease, whatsappMaintenanceReply, type WhatsappTenant } from "@/lib/whatsapp/maintenance";
import { sendMetaWhatsappText } from "@/lib/whatsapp/meta";
import { getCurrentPeriod } from "@/lib/ledger-utils";
import { getPeriodBillForTenant } from "@/lib/billing/period-bill";
import {
  verifyMetaWhatsappSignature,
  verifyMetaWhatsappToken,
} from "@/lib/whatsapp/webhook-signature";

/**
 * Meta WhatsApp Cloud API webhook.
 * GET — subscription verification.
 * POST — inbound messages → billing chatbot intents.
 */

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_VERIFY_TOKEN?.trim();

  if (mode === "subscribe" && expected && verifyMetaWhatsappToken(token, expected) && challenge) {
    return new Response(challenge, { status: 200 });
  }

  return Response.json({ ok: false, error: "Verification failed" }, { status: 403 });
}

async function resolveTenantContext(lease: WhatsappTenant | null, appUrl: string): Promise<TenantBillingContext | null> {
  if (!lease) return null;
  const tenant = { id: lease.tenantId, orgId: lease.orgId, fullName: lease.tenant.fullName };
  const period = getCurrentPeriod();
  const bill = await getPeriodBillForTenant({
    db: prisma,
    orgId: tenant.orgId,
    tenantId: tenant.id,
    period,
  });

  let serviceBalance = 0;
  let rentBalance = 0;
  let waterBalance = 0;
  if (bill) {
    for (const line of bill.lines) {
      if (line.kind === "RENT") rentBalance += line.balance;
      else if (line.kind === "WATER") waterBalance += line.balance;
      else serviceBalance += line.balance;
    }
  }

  const latestReceipt = await prisma.payment.findFirst({
    where: { orgId: tenant.orgId, payerTenantId: tenant.id, gatewayStatus: "SUCCESS", reversedAt: null,
      verificationStatus: { in: ["VERIFIED", "NOT_REQUIRED"] }, receipt: { document: { status: "ISSUED" } } },
    orderBy: [{ paidAt: "desc" }, { id: "desc" }], select: { id: true },
  });

  return {
    tenantName: tenant.fullName,
    propertyName: bill?.propertyName ?? null,
    unitLabel: bill?.unitHouseNo ?? null,
    period: bill?.period ?? period,
    balanceKes: bill?.balance ?? 0,
    rentBalanceKes: rentBalance,
    waterBalanceKes: waterBalance,
    serviceBalanceKes: serviceBalance,
    portalUrl: `${appUrl}/dashboard/tenant`,
    latestReceiptUrl: latestReceipt ? `${appUrl}/dashboard/tenant/documents` : null,
  };
}

export async function POST(request: Request) {
  try {
    const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
    if (process.env.NODE_ENV === "production" && !appSecret) {
      return Response.json({ ok: false, error: "Webhook authentication is not configured" }, { status: 503 });
    }

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > 1_000_000) {
      return Response.json({ ok: false, error: "Webhook payload is too large" }, { status: 413 });
    }
    const rawBody = await readBoundedText(request, 1_000_000);
    if (Buffer.byteLength(rawBody, "utf8") > 1_000_000) {
      return Response.json({ ok: false, error: "Webhook payload is too large" }, { status: 413 });
    }
    if (appSecret && !verifyMetaWhatsappSignature(rawBody, request.headers.get("x-hub-signature-256"), appSecret)) {
      return Response.json({ ok: false, error: "Invalid webhook signature" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return Response.json({ ok: false, error: "Invalid webhook payload" }, { status: 400 });
    }
    const messages = parseMetaWhatsappWebhook(body);

    if (messages.length === 0) {
      return Response.json({ ok: true, handled: 0 });
    }

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.APP_URL?.trim() || "https://estatedesk.co.ke").replace(/\/$/, "");
    let handled = 0;
    for (const message of messages) {
      const tenant = appSecret ? await verifiedWhatsappLease(message.from) : null;
      const maintenance = appSecret ? await whatsappMaintenanceReply(message, tenant, appUrl) : null;
      const reply = maintenance ? { intent: "maintenance", body: maintenance }
        : buildWhatsappBotReply(message, await resolveTenantContext(tenant, appUrl));

      try {
        await sendMetaWhatsappText({
          to: message.from,
          body: reply.body,
        });
        handled += 1;
      } catch (error) {
        logServerError("whatsapp-inbound-send", error);
        // Still acknowledge webhook so Meta does not retry forever when
        // outbound is misconfigured — log for ops.
      }

      try {
        await prisma.platformWebhookEvent.create({
          data: {
            provider: "whatsapp",
            path: "/api/webhooks/whatsapp",
            statusCode: 200,
            summary: `intent=${reply.intent}`,
            payload: { intent: reply.intent },
          },
        });
      } catch {
        // Optional debug table.
      }
    }

    return Response.json({ ok: true, handled });
  } catch (error) {
    if (error instanceof PayloadTooLargeError) return Response.json({ error: "Webhook payload is too large" }, { status: 413 });
    logServerError("whatsapp-webhook", error);
    return Response.json({ ok: false }, { status: 500 });
  }
}
