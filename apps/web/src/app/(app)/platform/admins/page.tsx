import { refreshPlatformAdmins } from "./_lib/actions";
import { SubmitButton } from "./_components/submit-button";
import type { Metadata } from "next";
import { requirePlatformRole } from "@/lib/permissions/guards";
import { privatePageMetadata } from "@/lib/seo";
import { AdminsWorkspace } from "./_components/admins-workspace";
import { getPlatformAdmins } from "./_lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = privatePageMetadata;

export default async function PlatformAdminsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requirePlatformRole(["SUPER_ADMIN", "PLATFORM_ADMIN"], {
    redirectTo: "/dashboard",
  });

  let admins: Awaited<ReturnType<typeof getPlatformAdmins>> | null = null;
  let loadFailed = false;

  try {
    admins = await getPlatformAdmins();
  } catch (error) {
    console.error("[PlatformAdminsPage] failed to load admins", error);
    loadFailed = true;
  }

  if (loadFailed || !admins) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Platform Admins
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage verified admin accounts and platform permissions.
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-50">
          <p className="font-semibold">Could not load platform admins right now</p>
          <p className="mt-1">
            We couldn’t retrieve the admin directory. Please try again in a moment.
          </p>
          <form action={refreshPlatformAdmins} className="mt-3">
            <SubmitButton pendingLabel="Retrying…" className="min-h-11 rounded-xl border border-current px-4 text-sm font-medium">Try again</SubmitButton>
          </form>
        </div>
      </div>
    );
  }

  const { error } = await searchParams;
  return <>
    {error === "account-password" ? (
      <p role="alert" className="rounded-xl border border-destructive/40 p-3 text-sm">Enter your current account password. If you made several attempts, wait a few minutes.</p>
    ) : null}
    <AdminsWorkspace admins={admins} />
  </>;
}
