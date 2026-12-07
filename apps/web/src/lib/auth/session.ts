import { activeMembershipFilter, activeOrganizationFilter } from "@/lib/auth/active-membership";
import "server-only";

import crypto from "node:crypto";
import { lockAccount } from "@/lib/auth/account-lock";
import { trustedLoginIp } from "@/lib/auth/login-policy";
import { OrganizationBlacklistedError } from "@/lib/organizations/blacklist-policy";
import { assertUserNotBlacklisted } from "@/lib/organizations/blacklist";
import { AuthenticatorRequiredError, consumeAuthenticatorCode } from "@/lib/auth/authenticator";
import { recordAccountSecurityEvent } from "@/lib/security/account-events";
import { Prisma } from "@prisma/client";
import type {
  OrgRole,
  PlatformRole,
  ScopeType,
} from "@prisma/client";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSessionCookieValue,
  getSessionCookieName,
  getSessionCookieOptions,
  parseSessionCookieValue,
} from "@/lib/auth/cookies";
import { getSessionHeartbeatBefore } from "@/lib/auth/presence";
import { hashOpaqueToken, legacyHashOpaqueToken } from "@/lib/crypto/tokens";
import { retryTransientDatabaseOperation } from "@/lib/db/retry";
import { isSecurityGatePathname } from "@/lib/auth/security-gate";
import { prisma } from "@/lib/prisma";
import { canAccessWorkspacePath } from "@/lib/permissions/workspace-access";
import { readOrgRolePolicies, rolePolicyBlocksPath, type OrgRolePolicy } from "@/lib/permissions/org-role-policy";
import { applyFeatureAccess, featureBlocksPath, type OrgFeatureMap } from "@/lib/org/features";
import { resolveOrgFeatures } from "@/lib/org/features-server";
import { applyOrganizationPlanAccess } from "@/lib/billing/organization-plan-policy";

export type { OrgRole, PlatformRole, ScopeType };

export type AppSession = {
  orgFeatures?: OrgFeatureMap;
  orgRolePolicy?: OrgRolePolicy;
  grantedPermissions?: string[];
  userId: string;
  email: string | null;
  fullName: string;
  platformRole: PlatformRole;
  activeOrgId: string | null;
  activeOrgRole: OrgRole | null;
  mustChangePassword: boolean;
  requiresTermsAcceptance: boolean;
  membershipScope:
    | {
        scopeType: ScopeType;
        scopeId: string;
      }
    | null;
};

export type ManagedUserSession = {
  id: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  isCurrent: boolean;
};

type SetUserSessionInput = {
  userId: string;
  activeMembershipId?: string | null;
  replaceExistingSessions?: boolean;
  authenticatorCode?: string;
  verifiedPasswordHash?: string;
};

export class SignInCredentialsChangedError extends Error {}

export class ActiveSessionLimitError extends Error {
  constructor() {
    super(
      "Limit reached. This account is already signed in on two devices. Please log out from another device first.",
    );
    this.name = "ActiveSessionLimitError";
  }
}

const MAX_ACTIVE_SESSIONS_PER_USER = 2;
// Keep normal web and installed-PWA sessions across browser/app restarts. This
// remains a sliding expiry: active sessions are renewed below, while sessions
// that are not used for 30 days expire in both the database and the browser.
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const SESSION_RENEWAL_THRESHOLD = 0.5;

function isProduction() {
  return process.env.NODE_ENV === "production";
}

function envFlagEnabled(name: string, defaultInProduction: boolean) {
  const raw = process.env[name]?.trim().toLowerCase();

  if (raw === "true" || raw === "1" || raw === "yes") return true;
  if (raw === "false" || raw === "0" || raw === "no") return false;

  return isProduction() && defaultInProduction;
}

// User-agent strings can change after browser updates and are shared by many
// browser versions. Treat this as an optional hardening check rather than a
// production default so routine client updates do not revoke valid sessions.
const ENFORCE_USER_AGENT_MATCH = envFlagEnabled("SESSION_BIND_USER_AGENT", false);
// Mobile clients routinely change public IPs as they move between Wi-Fi and
// cellular networks. Binding a session to that address turns those legitimate
// network changes into logouts. Deployments that have a stable trusted proxy
// can still explicitly opt in with SESSION_BIND_IP=true.
const ENFORCE_IP_MATCH = envFlagEnabled("SESSION_BIND_IP", false);

function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function hashSessionToken(token: string): string {
  return hashOpaqueToken(token, "session");
}

function getSessionMaxAgeSeconds(): number {
  return SESSION_MAX_AGE_SECONDS;
}

function getSessionExpiryDate(): Date {
  return new Date(Date.now() + getSessionMaxAgeSeconds() * 1000);
}

async function getRequestMeta() {
  const headerStore = await headers();
  const ip = trustedLoginIp(headerStore);
  return { ipAddress: ip === "unknown" ? null : ip, userAgent: headerStore.get("user-agent") };
}

async function readSessionTokenFromCookies() {
  const cookieStore = await cookies();
  const cookieName = getSessionCookieName();
  const rawValue = cookieStore.get(cookieName)?.value;

  return {
    cookieStore,
    cookieName,
    token: parseSessionCookieValue(rawValue),
    rawValue,
  };
}

/**
 * Session cookie writes are best-effort during Server Component renders.
 * Next only allows cookie mutation in Server Actions / Route Handlers; any
 * failure here must never take down the RSC tree (production digests hide the
 * real "Cookies can only be modified..." message).
 */
function setSessionCookie(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  token: string,
  maxAge = getSessionMaxAgeSeconds(),
  required = false,
) {
  try {
    cookieStore.set(
      getSessionCookieName(),
      createSessionCookieValue(token),
      getSessionCookieOptions(maxAge),
    );
  } catch (error) {
    if (required) throw error;
    // Intentionally ignored — renewal/upgrade can complete on the next
    // mutable request (action/route) without breaking page render.
  }
}

function clearSessionCookie(cookieStore: Awaited<ReturnType<typeof cookies>>) {
  try {
    cookieStore.set(getSessionCookieName(), "", {
      ...getSessionCookieOptions(0),
      expires: new Date(0),
      maxAge: 0,
    });
  } catch {
    // Intentionally ignored — same RSC cookie-mutation constraint as set.
  }
}

async function findSessionByToken(token: string) {
  const primaryHash = hashSessionToken(token);
  const legacyHash = legacyHashOpaqueToken(token);

  const primarySession = await retryTransientDatabaseOperation(
    () =>
      prisma.userSession.findUnique({
        where: { tokenHash: primaryHash },
        select: {
          id: true,
          userId: true,
          ipAddress: true,
          userAgent: true,
          expiresAt: true,
          lastSeenAt: true,
          activeMembershipId: true,
          tokenHash: true,
        },
      }),
    { label: "findSessionByToken-primary" },
  );

  if (primarySession) {
    return { session: primarySession, tokenHash: primaryHash };
  }

  if (legacyHash === primaryHash) {
    return { session: null, tokenHash: primaryHash };
  }

  const legacySession = await retryTransientDatabaseOperation(
    () =>
      prisma.userSession.findUnique({
        where: { tokenHash: legacyHash },
        select: {
          id: true,
          userId: true,
          ipAddress: true,
          userAgent: true,
          expiresAt: true,
          lastSeenAt: true,
          activeMembershipId: true,
          tokenHash: true,
        },
      }),
    { label: "findSessionByToken-legacy" },
  );

  if (!legacySession) {
    return { session: null, tokenHash: primaryHash };
  }

  await retryTransientDatabaseOperation(
    () =>
      prisma.userSession.update({
        where: { id: legacySession.id },
        data: { tokenHash: primaryHash },
      }),
    { label: "findSessionByToken-upgrade-hash" },
  );

  return {
    session: { ...legacySession, tokenHash: primaryHash },
    tokenHash: primaryHash,
  };
}

function sessionBindingMatches(
  dbSession: {
    ipAddress: string | null;
    userAgent: string | null;
  },
  requestMeta: {
    ipAddress: string | null;
    userAgent: string | null;
  },
) {
  if (
    ENFORCE_IP_MATCH &&
    dbSession.ipAddress &&
    requestMeta.ipAddress &&
    dbSession.ipAddress !== requestMeta.ipAddress
  ) {
    return false;
  }

  if (
    ENFORCE_USER_AGENT_MATCH &&
    dbSession.userAgent &&
    requestMeta.userAgent &&
    dbSession.userAgent !== requestMeta.userAgent
  ) {
    return false;
  }

  return true;
}

async function invalidateStoredSession(input: {
  tokenHash: string;
  cookieStore: Awaited<ReturnType<typeof cookies>>;
}) {
  await prisma.userSession.deleteMany({
    where: { tokenHash: input.tokenHash },
  });

  clearSessionCookie(input.cookieStore);
}

export async function getCurrentTokenHash() {
  const { token } = await readSessionTokenFromCookies();
  return token ? hashSessionToken(token) : null;
}

async function resolveMembershipForSession(
  tx: Prisma.TransactionClient,
  userId: string,
  activeMembershipId?: string | null,
) {
  if (activeMembershipId === null) {
    return null;
  }

  if (activeMembershipId) {
    const membership = await tx.membership.findFirst({
      where: {
        id: activeMembershipId,
        userId,
        ...activeMembershipFilter,
        org: activeOrganizationFilter,
      },
    });

    if (!membership) {
      throw new Error("Selected membership does not belong to the user.");
    }

    return membership;
  }

  return tx.membership.findFirst({
    where: { userId, ...activeMembershipFilter, org: activeOrganizationFilter },
    orderBy: { createdAt: "asc" },
  });
}

export async function setUserSession({
  userId,
  activeMembershipId,
  replaceExistingSessions = false,
  authenticatorCode,
  verifiedPasswordHash,
}: SetUserSessionInput): Promise<string> {
  await assertUserNotBlacklisted(userId);
  const { cookieStore, token: currentToken } = await readSessionTokenFromCookies();
  const currentTokenHash = currentToken ? hashSessionToken(currentToken) : null;
  const { ipAddress, userAgent } = await getRequestMeta();

  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = getSessionExpiryDate();

  await prisma.$transaction(async (tx) => {
    await lockAccount(tx, userId);
    if (verifiedPasswordHash) {
      const account = await tx.user.findFirst({
        where: { id: userId, passwordHash: verifiedPasswordHash, status: "ACTIVE", deletedAt: null },
        select: { id: true },
      });
      if (!account) throw new SignInCredentialsChangedError();
    }
    const membership = await resolveMembershipForSession(tx, userId, activeMembershipId);

    const authenticator = await tx.userAuthenticator.findUnique({ where: { userId } });
    if (authenticator) {
      // Password sign-ins always supply the field, including when it is empty.
      // Workspace switches may reuse a currently valid session for this user.
      const currentSession = authenticatorCode === undefined && currentTokenHash
        ? await tx.userSession.findFirst({ where: { userId, tokenHash: currentTokenHash, expiresAt: { gt: new Date() } }, select: { id: true } })
        : null;
      if (!currentSession && (!authenticatorCode || !await consumeAuthenticatorCode(tx, authenticator, authenticatorCode))) {
        throw new AuthenticatorRequiredError(Boolean(authenticatorCode));
      }
    }

    await tx.userSession.deleteMany({
      where: {
        userId,
        OR: [
          {
            expiresAt: {
              lte: new Date(),
            },
          },
          ...(currentTokenHash
            ? [
                {
                  tokenHash: currentTokenHash,
                },
              ]
            : []),
        ],
      },
    });

    const activeSessionCount = await tx.userSession.count({
      where: {
        userId,
        expiresAt: {
          gt: new Date(),
        },
      },
    });

    if (activeSessionCount >= MAX_ACTIVE_SESSIONS_PER_USER && !replaceExistingSessions) {
      throw new ActiveSessionLimitError();
    }

    if (activeSessionCount >= MAX_ACTIVE_SESSIONS_PER_USER) {
      const sessionsToRemove = await tx.userSession.findMany({
        where: {
          userId,
          expiresAt: {
            gt: new Date(),
          },
        },
        select: {
          id: true,
        },
        orderBy: {
          lastSeenAt: "asc",
        },
        take: activeSessionCount - MAX_ACTIVE_SESSIONS_PER_USER + 1,
      });

      if (sessionsToRemove.length > 0) {
        await tx.userSession.deleteMany({
          where: {
            id: {
              in: sessionsToRemove.map((session) => session.id),
            },
          },
        });
      }
    }

    await tx.userSession.create({
      data: {
        userId,
        tokenHash,
        ipAddress,
        userAgent,
        expiresAt,
        activeMembershipId: membership?.id ?? null,
      },
    });
  });

  setSessionCookie(cookieStore, token, getSessionMaxAgeSeconds(), true);
  await recordAccountSecurityEvent({ userId, action: "ACCOUNT_SIGNED_IN", ip: ipAddress, userAgent });
  return `${getSessionCookieName()}=${createSessionCookieValue(token)}`;
}

export const getUserSession = cache(async function getUserSession(): Promise<AppSession | null> {
  const { cookieStore, token, rawValue } = await readSessionTokenFromCookies();

  if (!token) {
    if (rawValue) {
      clearSessionCookie(cookieStore);
    }

    return null;
  }

  try {
    const { session: dbSession, tokenHash } = await findSessionByToken(token);

    if (!dbSession) return null;
    if (dbSession.expiresAt <= new Date()) return null;

    const requestMeta = await getRequestMeta();

    if (!sessionBindingMatches(dbSession, requestMeta)) {
      await invalidateStoredSession({ tokenHash, cookieStore });
      return null;
    }

    const [user, activeMembership] = await Promise.all([
      retryTransientDatabaseOperation(
        () =>
          prisma.user.findUnique({
            where: { id: dbSession.userId },
            select: {
              id: true,
              email: true,
              fullName: true,
              platformRole: true,
              mustChangePassword: true,
              termsAcceptedAt: true,
              status: true,
              deletedAt: true,
            },
          }),
        { label: "getUserSession-find-user" },
      ),
      dbSession.activeMembershipId
        ? retryTransientDatabaseOperation(
            () => prisma.membership.findFirst({
              where: {
                id: dbSession.activeMembershipId!,
                userId: dbSession.userId,
                ...activeMembershipFilter,
                org: activeOrganizationFilter,
              },
              select: {
                orgId: true, grantedPermissions: true, role: true,
                scopeType: true, scopeId: true,
              },
            }),
            { label: "getUserSession-find-membership" },
          )
        : Promise.resolve(null),
    ]);

    if (!user) return null;

    try { await assertUserNotBlacklisted(user.id); } catch (error) {
      if (error instanceof OrganizationBlacklistedError) {
        await invalidateStoredSession({ tokenHash, cookieStore });
        return null;
      }
      throw error;
    }

    if (user.status !== "ACTIVE" || user.deletedAt !== null) {
      await invalidateStoredSession({ tokenHash, cookieStore });
      return null;
    }

    const now = new Date();
    const pathname = ((await headers()).get("x-estatedesk-pathname") ?? "").replace(/\/+$/, "");
    const heartbeatBefore = getSessionHeartbeatBefore(now);
    if (dbSession.lastSeenAt < heartbeatBefore &&
        !isSecurityGatePathname(pathname)) {
      await retryTransientDatabaseOperation(
        () => prisma.userSession.updateMany({
          where: { tokenHash, lastSeenAt: { lt: heartbeatBefore }, expiresAt: { gt: now } },
          data: { lastSeenAt: now },
        }),
        { label: "getUserSession-heartbeat" },
      );
    }

    // These reads are independent. Keep permission data fresh for every request
    // while avoiding an extra sequential database round trip on every service.
    const [settings, subscription] = activeMembership ? await Promise.all([
      prisma.organizationSettings.findUnique({
        where: { orgId: activeMembership.orgId }, select: { roleAccess: true, features: true },
      }),
      prisma.subscription.findUnique({
        where: { orgId: activeMembership.orgId }, select: { plan: true, metadata: true },
      }),
    ]) : [null, null];
    const orgFeatures = activeMembership ? await resolveOrgFeatures(settings?.features) : undefined;
    const orgRolePolicy = activeMembership
      ? applyFeatureAccess(applyOrganizationPlanAccess(readOrgRolePolicies(settings?.roleAccess)[activeMembership.role], subscription?.plan ?? "FREE", subscription?.metadata), orgFeatures ?? {})
      : undefined;
    // API handlers that read sessions directly must honor blocked sections too.
    if (pathname.startsWith("/api/") && (rolePolicyBlocksPath(orgRolePolicy, pathname) || featureBlocksPath(orgFeatures, pathname))) return null;

    return {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      platformRole: user.platformRole,
      mustChangePassword: user.mustChangePassword,
      requiresTermsAcceptance: !user.termsAcceptedAt,
      activeOrgId: activeMembership?.orgId ?? null,
      activeOrgRole: activeMembership?.role ?? null,
      grantedPermissions: activeMembership?.grantedPermissions ?? [],
      orgRolePolicy,
      orgFeatures,
      membershipScope: activeMembership
        ? {
            scopeType: activeMembership.scopeType,
            scopeId: activeMembership.scopeId,
          }
        : null,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError ||
      error instanceof Prisma.PrismaClientInitializationError ||
      error instanceof Prisma.PrismaClientUnknownRequestError
    ) {
      console.error("getUserSession prisma error:", error);
      return null;
    }

    console.error("getUserSession unexpected error:", error);
    return null;
  }
});

/** Call from a route handler after validating the authenticated account. */
export async function renewUserSession(userId: string) {
  const { cookieStore, token, rawValue } = await readSessionTokenFromCookies();
  if (!token) return false;

  const { session, tokenHash } = await findSessionByToken(token);
  const now = new Date();
  if (!session || session.userId !== userId || session.expiresAt <= now) return false;

  const renewalBefore = new Date(now.getTime() + getSessionMaxAgeSeconds() * SESSION_RENEWAL_THRESHOLD * 1000);
  // Reissue from the persisted expiry on every refresh so clients can recover
  // if an earlier renewal response was interrupted or lost.
  let expiresAt = session.expiresAt;
  if (expiresAt < renewalBefore) {
    const nextExpiry = getSessionExpiryDate();
    const updated = await prisma.userSession.updateMany({
      where: { id: session.id, tokenHash, expiresAt: { gt: now, lt: renewalBefore } },
      data: { expiresAt: nextExpiry, lastSeenAt: now },
    });
    if (updated.count === 1) {
      expiresAt = nextExpiry;
    } else {
      const current = await prisma.userSession.findUnique({
        where: { id: session.id, tokenHash },
        select: { expiresAt: true },
      });
      if (!current) return false;
      expiresAt = current.expiresAt;
    }
  }
  if (expiresAt <= now) return false;

  cookieStore.set(getSessionCookieName(), rawValue?.startsWith("v1.") ? rawValue : createSessionCookieValue(token), {
    ...getSessionCookieOptions(Math.floor((expiresAt.getTime() - now.getTime()) / 1000)),
    expires: expiresAt,
  });
  return true;
}

export async function clearUserSession(): Promise<void> {
  const { cookieStore, token } = await readSessionTokenFromCookies();

  if (token) {
    const tokenHash = hashSessionToken(token);
    const { session: signingOut } = await findSessionByToken(token);

    await prisma.userSession.deleteMany({
      where: {
        OR: [
          { tokenHash },
          ...(legacyHashOpaqueToken(token) !== tokenHash
            ? [{ tokenHash: legacyHashOpaqueToken(token) }]
            : []),
        ],
      },
    });
    if (signingOut) await recordAccountSecurityEvent({ userId: signingOut.userId, action: "ACCOUNT_SIGNED_OUT", ip: signingOut.ipAddress, userAgent: signingOut.userAgent });
  }

  clearSessionCookie(cookieStore);
}

/** Resolve the current live login for session-bound native device registration. */
export async function getCurrentSessionId(): Promise<string | null> {
  const { token } = await readSessionTokenFromCookies();
  if (!token) return null;
  const { session } = await findSessionByToken(token);
  return session && session.expiresAt > new Date() ? session.id : null;
}

export async function getManagedUserSessions(
  userId: string,
): Promise<ManagedUserSession[]> {
  const currentTokenHash = await getCurrentTokenHash();

  const sessions = await prisma.userSession.findMany({
    where: {
      userId,
      expiresAt: {
        gt: new Date(),
      },
    },
    select: {
      id: true,
      tokenHash: true,
      createdAt: true,
      lastSeenAt: true,
      expiresAt: true,
      ipAddress: true,
      userAgent: true,
    },
    orderBy: [
      {
        lastSeenAt: "desc",
      },
      {
        createdAt: "desc",
      },
    ],
  });

  return sessions.map((session) => ({
    id: session.id,
    createdAt: session.createdAt,
    lastSeenAt: session.lastSeenAt,
    expiresAt: session.expiresAt,
    ipAddress: session.ipAddress,
    userAgent: session.userAgent,
    isCurrent: Boolean(currentTokenHash && session.tokenHash === currentTokenHash),
  }));
}

export async function revokeOtherUserSession({
  userId,
  sessionId,
}: {
  userId: string;
  sessionId: string;
}): Promise<boolean> {
  const currentTokenHash = await getCurrentTokenHash();

  const result = await prisma.userSession.deleteMany({
    where: {
      id: sessionId,
      userId,
      ...(currentTokenHash
        ? {
            tokenHash: {
              not: currentTokenHash,
            },
          }
        : {}),
    },
  });

  return result.count > 0;
}

export async function revokeOtherUserSessions(userId: string): Promise<number> {
  const currentTokenHash = await getCurrentTokenHash();

  const result = await prisma.userSession.deleteMany({
    where: {
      userId,
      ...(currentTokenHash
        ? {
            tokenHash: {
              not: currentTokenHash,
            },
          }
        : {}),
    },
  });

  return result.count;
}

export async function switchActiveMembership(
  membershipId: string,
): Promise<void> {
  const { cookieStore, token } = await readSessionTokenFromCookies();

  if (!token) {
    redirect("/login");
  }

  const { session: dbSession, tokenHash } = await findSessionByToken(token);

  if (!dbSession || dbSession.expiresAt <= new Date()) {
    clearSessionCookie(cookieStore);
    redirect("/login");
  }

  const requestMeta = await getRequestMeta();

  if (!sessionBindingMatches(dbSession, requestMeta)) {
    await invalidateStoredSession({ tokenHash, cookieStore });
    redirect("/login");
  }

  await assertUserNotBlacklisted(dbSession.userId);
  const membership = await prisma.membership.findFirst({
    where: {
      id: membershipId,
      userId: dbSession.userId,
      ...activeMembershipFilter,
    },
    include: {
      org: {
        select: {
          name: true,
          status: true,
          deletedAt: true,
        },
      },
    },
  });

  if (!membership) {
    throw new Error("Membership not found for this user.");
  }

  if (membership.org.deletedAt || membership.org.status !== "ACTIVE") {
    redirect(
      `/service-terminated?organization=${encodeURIComponent(membership.org.name)}`,
    );
  }

  const now = new Date();
  const remainingSeconds = Math.max(
    1,
    Math.floor((dbSession.expiresAt.getTime() - now.getTime()) / 1000),
  );

  await prisma.userSession.update({
    where: { tokenHash },
    data: {
      activeMembershipId: membership.id,
      lastSeenAt: now,
    },
  });

  setSessionCookie(cookieStore, token, remainingSeconds);
}

export async function requireUserSession(): Promise<AppSession> {
  const session = await getUserSession();

  if (!session) {
    redirect("/login");
  }

  const pathname = (await headers()).get("x-estatedesk-pathname");
  // APIs enforce their own resource permissions; page and action requests also
  // enforce the workspace boundary before callers can read or mutate data.
  const hasResourceGuard = pathname?.startsWith("/api/") || pathname === "/api" || pathname?.startsWith("/sign-lease/") || pathname?.startsWith("/print/");
  if (pathname && !hasResourceGuard && !canAccessWorkspacePath(session, pathname)) {
    redirect("/dashboard");
  }

  return session;
}
