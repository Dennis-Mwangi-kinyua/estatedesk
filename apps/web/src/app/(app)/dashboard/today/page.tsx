import Link from "next/link";
import { redirect, RedirectType } from "next/navigation";
import { requireAuthenticated, requireOrgMembership } from "@/lib/permissions/guards";
import { ORG_ROLE_TODAY_PATHS, TODAY_PATHS } from "@/features/today/paths";
import { TodayView, type TodayPageProps } from "@/features/today/today-page";

export const metadata = { title: "Today" };

export default async function TodayPage({ searchParams }: TodayPageProps) {
  const session = await requireAuthenticated();
  if (session.activeOrgId) await requireOrgMembership();
  const platform = session.platformRole === "PLATFORM_ADMIN" || session.platformRole === "SUPER_ADMIN";
  const pathname = session.activeOrgRole && session.activeOrgId
    ? ORG_ROLE_TODAY_PATHS[session.activeOrgRole]
    : platform ? TODAY_PATHS.platform : null;

  if (pathname) {
    const { view } = await searchParams;
    redirect(typeof view === "string" ? `${pathname}?${new URLSearchParams({ view })}` : pathname, RedirectType.replace);
  }

  return (
    <main>
      <nav aria-label="Personal workspace" className="mx-auto w-full max-w-5xl px-4 pt-6 sm:px-6">
        <Link className="inline-flex min-h-11 items-center rounded-lg border px-4" href="/dashboard">Back to workspace</Link>
      </nav>
      <TodayView session={session} searchParams={searchParams} pathname="/dashboard/today" />
    </main>
  );
}
