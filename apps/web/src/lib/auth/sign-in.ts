import "server-only";

import { z } from "zod";
import { AuthenticatorRequiredError } from "@/lib/auth/authenticator";
import { verifyLoginPassword } from "@/lib/auth/verify-login-password";
import { headers } from "next/headers";
import { activeMembershipFilter, activeOrganizationFilter } from "@/lib/auth/active-membership";
import { prisma } from "@/lib/prisma";
import { assertUserNotBlacklisted } from "@/lib/organizations/blacklist";
import { OrganizationBlacklistedError } from "@/lib/organizations/blacklist-policy";
import { ActiveSessionLimitError, setUserSession, SignInCredentialsChangedError } from "@/lib/auth/session";
import { getRedirectAfterLogin } from "@/lib/auth/redirect-after-login";

import {
  isTransientDatabaseError,
  retryTransientDatabaseOperation,
} from "@/lib/db/retry";
import { trustedLoginIp, loginRateLimits, accountLoginRateLimit } from "@/lib/auth/login-policy";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendSecurityAlert } from "@/lib/security/alerts";
import { isLoginTimingEnabled } from "@/lib/dev/background-refresh";
import { safeReturnTo } from "@/lib/auth/safe-return-to";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email or username is required")
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1, "Password is required").max(1024),
  authenticatorCode: z.string().trim().max(32),
});

export type LoginActionState = {
  success: boolean;
  redirectTo?: string;
  authenticatorRequired?: boolean;
  error?: string;
  fieldErrors?: {
    email?: string[];
    password?: string[];
  };
};

type SignInResult =
  | { success: true; redirectTo: string; sessionCookie: string }
  | (Omit<LoginActionState, "success"> & { success: false; status?: number });

const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password.";
const GENERIC_LOGIN_ERROR_MESSAGE =
  "Unable to sign in right now. Please try again.";
const DATABASE_UNAVAILABLE_MESSAGE =
  "The database is taking too long to respond. Please try again in a moment.";
const LOGIN_RATE_LIMIT_TIMEOUT_MS = 8_000;

class LoginRateLimitTimeoutError extends Error {}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(new LoginRateLimitTimeoutError(`${label} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

async function retryTransientLoginDbOperation<T>(
  label: string,
  operation: () => Promise<T>,
): Promise<T> {
  return retryTransientDatabaseOperation(operation, {
    attempts: 2,
    delayMs: 350,
    label,
  });
}

async function getLoginRateLimitError({
  identifier,
  ipAddress,
}: {
  identifier: string;
  ipAddress: string;
}): Promise<Extract<SignInResult, { success: false }> | null> {
  try {
    const limiter = await withTimeout(
      Promise.all(loginRateLimits(identifier, ipAddress).map(checkRateLimit))
        .then(results => results.find(result => !result.allowed) ?? results[0]),
      LOGIN_RATE_LIMIT_TIMEOUT_MS,
      "login rate limit check",
    );

    if (!limiter.allowed) {
      await sendSecurityAlert({
        event: "LOGIN_RATE_LIMITED",
        severity: "warning",
        summary: "Login attempts were rate limited.",
        metadata: {
          identifier,
          ipAddress,
          retryAfterSeconds: limiter.retryAfterSeconds,
        },
      });

      return {
        success: false,
        status: 429,
        error: `Too many sign-in attempts. Please wait ${limiter.retryAfterSeconds} seconds and try again.`,
      };
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "login rate limit check failed";
    console.warn("login rate limit unavailable:", message);
    throw error;
  }

  return null;
}

function makeLabel(prefix: string, requestId: string) {
  return `${prefix}-${requestId}`;
}


async function timed<T>(label: string, fn: () => Promise<T>): Promise<T> {
  if (!isLoginTimingEnabled()) {
    return fn();
  }

  console.time(label);
  try {
    return await fn();
  } finally {
    console.timeEnd(label);
  }
}

export async function signInWithPassword(formData: FormData): Promise<SignInResult> {
  const returnTo = safeReturnTo(formData.get("returnTo"));
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    authenticatorCode: formData.get("authenticatorCode") ?? "",
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { email: identifier, password, authenticatorCode } = parsed.data;
  const headerStore = await headers();
  const ipAddress = trustedLoginIp(headerStore);
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const totalLabel = makeLabel("loginAction-total", requestId);
  if (isLoginTimingEnabled()) {
    console.time(totalLabel);
  }

  try {
    const rateLimitError = await timed(
      makeLabel("login-rate-limit", requestId),
      async () => getLoginRateLimitError({ identifier, ipAddress }),
    );

    if (rateLimitError) {
      return rateLimitError;
    }

    const user = await timed(
      makeLabel("login-find-user", requestId),
      async () => {
        return retryTransientLoginDbOperation("login-find-user", () =>
          prisma.user.findUnique({
            where: identifier.includes("@")
              ? { email: identifier }
              : { username: identifier },
            select: {
              id: true,
              email: true,
              fullName: true,
              platformRole: true,
              status: true,
              passwordHash: true,
              mustChangePassword: true,
              termsAcceptedAt: true,
              deletedAt: true,
            },
          }),
        );
      },
    );

    if (user) {
      const accountLimit = await withTimeout(checkRateLimit(accountLoginRateLimit(user.id)), LOGIN_RATE_LIMIT_TIMEOUT_MS, "account login rate limit");
      if (!accountLimit.allowed) return { success: false, status: 429, error: "Too many sign-in attempts. Please try again later." };
    }

    const passwordMatches = await timed(
      makeLabel("login-bcrypt-compare", requestId),
      () => verifyLoginPassword(password, user?.deletedAt ? null : user?.passwordHash),
    );

    if (!user || user.deletedAt || !user.passwordHash || !passwordMatches) {
      return { success: false, error: INVALID_CREDENTIALS_MESSAGE };
    }

    // Reveal account status only after the caller proves knowledge of its password.
    if (user.status === "SUSPENDED" || user.status === "DISABLED") {
      return { success: false, status: 403, redirectTo: `/account-suspended?status=${encodeURIComponent(user.status)}` };
    }
    if (user.status !== "ACTIVE") return { success: false, status: 403, redirectTo: "/account-suspended" };

    await retryTransientLoginDbOperation("login-check-organization-blacklist", () => assertUserNotBlacklisted(user.id));

    // Platform admins do not need org membership or tenant profile
    if (
      user.platformRole === "PLATFORM_ADMIN" ||
      user.platformRole === "SUPER_ADMIN"
    ) {
      const sessionCookie = await timed(makeLabel("login-set-session", requestId), () =>
        retryTransientLoginDbOperation("login-set-session", () =>
          setUserSession({
            userId: user.id,
            activeMembershipId: null,
            replaceExistingSessions: true,
            authenticatorCode,
            verifiedPasswordHash: user.passwordHash,
          }),
        ),
      );

      void prisma.user
        .update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        })
        .catch((error) => {
          console.error("lastLoginAt update failed:", error);
        });

      const destination = await timed(
        makeLabel("login-get-destination", requestId),
        async () =>
          getRedirectAfterLogin({
            platformRole: user.platformRole,
            activeOrgRole: null,
            activeOrgId: null,
              hasTenantProfile: false,
          }),
      );

      const redirectTo = returnTo ?? destination;
      return { success: true, redirectTo, sessionCookie };
    }

    const primaryMembership = await timed(
      makeLabel("login-load-membership", requestId),
      async () => {
        return retryTransientLoginDbOperation("login-load-membership", () =>
          prisma.membership.findFirst({
            where: {
              userId: user.id,
              ...activeMembershipFilter,
              org: activeOrganizationFilter,
            },
            select: {
              id: true,
              orgId: true,
              role: true,
            },
            orderBy: {
              createdAt: "desc",
            },
          }),
        );
      },
    );

    let tenant: { id: string; org: { name: string; status: string } } | null = null;

    if (!primaryMembership) {
      tenant = await timed(
        makeLabel("login-load-tenant", requestId),
        async () => {
          return retryTransientLoginDbOperation("login-load-tenant", () =>
            prisma.tenant.findFirst({
              where: {
                userId: user.id,
              },
              select: {
                id: true,
                org: {
                  select: {
                    name: true,
                    status: true,
                  },
                },
              },
            }),
          );
        },
      );
    }

    const provider = !primaryMembership && !tenant ? await prisma.serviceProvider.findUnique({ where: { userId: user.id }, select: { status: true, user: { select: { emailVerified: true } } } }) : null;
    if (provider && ["SUSPENDED", "DELETED"].includes(provider.status)) return { success: false, status: 403, redirectTo: "/account-suspended" };
    if (provider?.status === "PENDING" && !provider.user.emailVerified) {
      return {
        success: false,
        error: "Verify your email from the link we sent before your service provider application can be reviewed.",
      };
    }

    if (!primaryMembership && !tenant && !provider) {
      // If the account isn't linked to any organization or tenant yet,
      // send the user to the register/onboarding request page so they
      // can request access or start onboarding instead of showing an error.
      const unavailableMembership = await prisma.membership.findFirst({
        where: { userId: user.id, ...activeMembershipFilter },
        select: { org: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      });
      const redirectTo = unavailableMembership
        ? `/service-terminated?organization=${encodeURIComponent(unavailableMembership.org.name)}`
        : "/register?request=needs-access#request-access";
      return { success: false, status: 403, redirectTo };
    }

    if (tenant && tenant.org.status !== "ACTIVE") {
      const organizationName = tenant.org.name;
      return { success: false, status: 403, redirectTo: `/service-terminated?organization=${encodeURIComponent(organizationName)}` };
    }

    const sessionCookie = await timed(makeLabel("login-set-session", requestId), () =>
      retryTransientLoginDbOperation("login-set-session", () =>
        setUserSession({
          userId: user.id,
          activeMembershipId: primaryMembership?.id ?? null,
          replaceExistingSessions: true,
          authenticatorCode,
          verifiedPasswordHash: user.passwordHash,
        }),
      ),
    );

    void prisma.user
      .update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      })
      .catch((error) => {
        console.error("lastLoginAt update failed:", error);
      });

    const destination = await timed(
      makeLabel("login-get-destination", requestId),
      async () =>
        user.mustChangePassword
        || !user.termsAcceptedAt
          ? "/change-password"
          : getRedirectAfterLogin({
              platformRole: user.platformRole,
              activeOrgRole: primaryMembership?.role ?? null,
              activeOrgId: primaryMembership?.orgId ?? null,
              hasTenantProfile: Boolean(tenant),
              hasServiceProvider: Boolean(provider),
            }),
    );

    const redirectTo = user.mustChangePassword || !user.termsAcceptedAt ? destination : returnTo ?? destination;
    return { success: true, redirectTo, sessionCookie };
  } catch (error) {
    if (error instanceof SignInCredentialsChangedError) return { success: false, error: INVALID_CREDENTIALS_MESSAGE };

    if (error instanceof AuthenticatorRequiredError) return { success: false, authenticatorRequired: true, error: error.message };

    if (error instanceof OrganizationBlacklistedError) return { success: false, error: error.message };

    if (error instanceof ActiveSessionLimitError) {
      return {
        success: false,
        error: error.message,
      };
    }

    if (error instanceof LoginRateLimitTimeoutError || isTransientDatabaseError(error)) {
      console.error("loginAction database unavailable:", error);

      return {
        success: false,
        status: 503,
        error: DATABASE_UNAVAILABLE_MESSAGE,
      };
    }

    console.error("loginAction error:", error);

    return {
      success: false,
      status: 503,
      error: GENERIC_LOGIN_ERROR_MESSAGE,
    };
  } finally {
    if (isLoginTimingEnabled()) {
      console.timeEnd(totalLabel);
    }
  }
}
