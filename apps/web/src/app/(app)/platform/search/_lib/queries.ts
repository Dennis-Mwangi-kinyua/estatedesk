import "server-only";
import { prisma } from "@/lib/prisma";
import type { AppSession } from "@/lib/auth/session";

export async function getGlobalSearchResults(session: AppSession, q: string) {
  q = q.trim().slice(0, 100);
  const hasQuery = q.length >= 2 && !session.mustChangePassword && !session.requiresTermsAcceptance
    && ["SUPER_ADMIN", "PLATFORM_ADMIN"].includes(session.platformRole);
  const textFilter = { contains: q, mode: "insensitive" as const };

  if (!hasQuery) {
    return {
      hasQuery: false,
      orgs: [],
      users: [],
      tenants: [],
      payments: [],
      units: [],
      support: [],
      subscriptions: [],
      audit: [],
    };
  }

  const [orgs, users, tenants, payments, units, support, subscriptions, audit] = await Promise.all([
    prisma.organization.findMany({
      where: {
        deletedAt: null,
        OR: [
          { name: textFilter },
          { slug: textFilter },
          { email: textFilter },
          { phone: textFilter },
        ],
      },
      take: 10,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        updatedAt: true,
      },
    }),
    prisma.user.findMany({
      where: {
        deletedAt: null,
        OR: [
          { fullName: textFilter },
          { email: textFilter },
          { phone: textFilter },
          { username: textFilter },
        ],
      },
      take: 10,
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        slug: true,
        fullName: true,
        email: true,
        username: true,
        phone: true,
        platformRole: true,
        updatedAt: true,
      },
    }),
    prisma.tenant.findMany({
      where: {
        deletedAt: null,
        OR: [
          { fullName: textFilter },
          { email: textFilter },
          { phone: textFilter },
          { nationalId: textFilter },
          { kraPin: textFilter },
        ],
      },
      take: 10,
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        fullName: true,
        phone: true,
        status: true,
        updatedAt: true,
        org: { select: { id: true, name: true, slug: true } },
      },
    }),
    prisma.payment.findMany({
      where: {
        OR: [
          { reference: textFilter },
          { externalReference: textFilter },
          { checkoutRequestId: textFilter },
          { merchantRequestId: textFilter },
          { phoneUsed: textFilter },
          { payerName: textFilter },
        ],
      },
      take: 10,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        reference: true,
        externalReference: true,
        checkoutRequestId: true,
        amount: true,
        targetType: true,
        gatewayStatus: true,
        createdAt: true,
        org: { select: { id: true, name: true, slug: true } },
      },
    }),
    prisma.unit.findMany({
      where: {
        deletedAt: null,
        OR: [{ houseNo: textFilter }, { property: { name: textFilter } }],
      },
      take: 10,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        houseNo: true,
        status: true,
        updatedAt: true,
        property: {
          select: {
            name: true,
            org: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    }),
    prisma.supportTicket.findMany({
      where: { OR: [{ id: q }, { subject: textFilter }, { owner: { fullName: textFilter } }] },
      select: { id: true, subject: true, category: true, status: true, updatedAt: true },
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take: 10,
    }),
    prisma.subscription.findMany({
      where: { org: { deletedAt: null }, OR: [{ id: q }, { billingEmail: textFilter }, { org: { OR: [{ name: textFilter }, { slug: textFilter }] } }] },
      select: { id: true, plan: true, status: true, updatedAt: true, org: { select: { name: true, slug: true } } },
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take: 10,
    }),
    prisma.auditLog.findMany({
      where: { OR: [{ id: q }, { action: textFilter }, { entityType: textFilter }, { entityId: q }] },
      select: { id: true, action: true, entityType: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 10,
    }),
  ]);

  return {
    hasQuery: true,
    orgs,
    users,
    tenants,
    payments,
    units,
    support,
    subscriptions,
    audit,
  };
}
