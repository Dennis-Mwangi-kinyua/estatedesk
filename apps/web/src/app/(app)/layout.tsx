import { Suspense } from "react";
import { ProductUpdatesBanner } from "@/features/updates/banner";
import { SessionRefresh } from "@/components/auth/session-refresh";
import Link from "next/link";
import type { Metadata } from "next";
import { getOrganizationSummary } from "@/lib/organizations/summary";
import { WorkspaceAccessProvider } from "@/components/navigation/workspace-link";
import { canAccessWorkspacePath } from "@/lib/permissions/workspace-access";
import { WorkspaceThemeScope } from "@/components/shared/workspace-theme-scope";
import { ProfilePictureProvider } from "@/components/uploads/profile-picture-context";
import "./workspace.css";
import "./workspace-controls.css";
import { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auditSensitivePageView } from "@/lib/audit/sensitive-pages";
import { isSecurityGatePathname } from "@/lib/auth/security-gate";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { prisma } from "@/lib/prisma";
import { privatePageMetadata } from "@/lib/seo";
import { isDevDebugLoggingEnabled } from "@/lib/dev/background-refresh";

import { PwaAppBadgeSync } from "@/components/pwa/pwa-app-badge-sync";
import { SensitiveDataWatermark } from "@/components/security/sensitive-data-watermark";
import { AppActionFeedback } from "@/components/shared/app-action-feedback";
import { WorkspaceLiveUpdates } from "@/components/realtime/workspace-live-updates";
import { DestructiveActionGuard } from "@/components/shared/destructive-action-guard";
import { tenantCanAccessWorkspacePath } from "@/lib/permissions/access";

export const metadata: Metadata = privatePageMetadata;

export default async function AppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireAuthenticated();
  const headerStore = await headers();
  const rawPath = headerStore.get("x-estatedesk-pathname") ?? "";
  const pathname = rawPath.replace(/\/+$/, "");

  if (pathname && session.activeOrgRole === "TENANT" && !tenantCanAccessWorkspacePath(pathname)) {
    redirect("/dashboard/tenant");
  }

  if (pathname && (pathname.startsWith("/platform") || pathname.startsWith("/dashboard/")) && !canAccessWorkspacePath(session, pathname)) {
    redirect("/dashboard");
  }

  // Only force password change / terms acceptance for non-platform users.
  const isPlatformAdmin =
    session.platformRole === "PLATFORM_ADMIN" || session.platformRole === "SUPER_ADMIN";

  const isSecurityGateRoute = isSecurityGatePathname(pathname);

  const shouldForceChange =
    Boolean(pathname) &&
    !isSecurityGateRoute &&
    (session.mustChangePassword || session.requiresTermsAcceptance) &&
    !isPlatformAdmin;

  if (shouldForceChange) {
    if (isDevDebugLoggingEnabled()) {
      console.log("[debug] AppLayout redirecting to /change-password from", rawPath);
    }

    redirect("/change-password");
  }

  const orgLabelFallback = !session.activeOrgId && (
    session.platformRole === "PLATFORM_ADMIN" ||
    session.platformRole === "SUPER_ADMIN"
  ) ? "Platform" : null;

  // These independent lookups used to run one after another on every page
  // navigation. Run them together so shell latency follows the slowest query.
  const [organization, user] = await Promise.all([
    session.activeOrgId
      ? getOrganizationSummary(session.activeOrgId).catch((error) => {
          if (isDevDebugLoggingEnabled()) {
            console.warn("[AppLayout] organization lookup failed", error);
          }
          return null;
        })
      : Promise.resolve(null),
    prisma.user.findUnique({
      where: { id: session.userId },
      select: { profileImageUrl: true },
    }),
    pathname
      ? auditSensitivePageView(session, pathname).catch((error) => {
          // Audit is best-effort — never block authenticated pages on logging failures.
          if (isDevDebugLoggingEnabled()) {
            console.warn("[AppLayout] auditSensitivePageView failed", error);
          }
        })
      : Promise.resolve(),
  ]);
  const orgLabel = organization?.name ?? orgLabelFallback;
  return (
    <WorkspaceAccessProvider access={{ orgFeatures: session.orgFeatures, userId: session.userId, orgRolePolicy: session.orgRolePolicy, grantedPermissions: session.grantedPermissions, platformRole: session.platformRole, activeOrgRole: session.activeOrgRole, activeOrgId: session.activeOrgId, membershipScope: session.membershipScope }}>
    <ProfilePictureProvider url={user?.profileImageUrl ?? null}>
    <div data-workspace-role={pathname.startsWith("/platform") ? "PLATFORM_ADMIN" : session.activeOrgRole ?? undefined} className="estate-workspace app-mobile-canvas app-sensitive-surface ed-mobile-surface relative min-h-dvh w-full min-w-0 overflow-x-hidden">
      <WorkspaceThemeScope />
      <SensitiveDataWatermark orgLabel={orgLabel} timestamp={new Date().toISOString()} />
      {isSecurityGateRoute ? null : <SessionRefresh />}
      {children}
      {!isSecurityGateRoute && <Suspense fallback={null}><ProductUpdatesBanner userId={session.userId} /></Suspense>}
      {isSecurityGateRoute ? null : (
        <div className="flex justify-end px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:px-8 lg:pb-6">
          <Link href="/dashboard/help" aria-label="Help and support for my workspace" className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground">Help</Link>
        </div>
      )}
      {isSecurityGateRoute ? null : <PwaAppBadgeSync />}
      {isSecurityGateRoute ? null : <AppActionFeedback />}
      <WorkspaceLiveUpdates key={`${session.userId}:${session.activeOrgId}:${session.platformRole}:${session.activeOrgRole}`} />
      {isSecurityGateRoute ? null : <DestructiveActionGuard />}
    </div>
    </ProfilePictureProvider>
    </WorkspaceAccessProvider>
  );
}
