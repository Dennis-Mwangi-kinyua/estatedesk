import Link from "@/components/navigation/workspace-link";
import { Button } from "@/components/ui/button";
import { redirect } from "next/navigation";
import { requireOrgMembership } from "@/lib/permissions/guards";
import {
  formatBillingAmount,
  getSubscriptionAccessState,
} from "@/lib/billing/subscription-access";
import { logoutAction } from "@/features/auth/actions/logout-action";

export default async function BillingRequiredPage() {
  const session = await requireOrgMembership();
  const access = await getSubscriptionAccessState(session.activeOrgId!);

  if (access.status !== "blocked") {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-dvh items-center justify-center p-4 text-foreground">
      <section className="w-full max-w-xl rounded-3xl bg-card p-6 text-center shadow-sm ring-1 ring-border">
        <h1 className="text-2xl font-bold tracking-tight">
          Your trial and grace period have expired
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          You can sign in, but system access is locked until your organization
          pays{" "}
          <span className="font-semibold text-foreground">
            {formatBillingAmount(access.amountDue)}
          </span>{" "}
          for the {access.plan} plan.
        </p>

        <div className="mt-5 rounded-2xl bg-muted p-4 text-left text-sm text-muted-foreground">
          <p>
            Pay the outstanding subscription fee, then ask a platform operator to
            activate your plan. Organizations cannot self-assign paid plans.
          </p>
          <p className="mt-2">
            Trial ended: {access.trialEndsAt?.toLocaleDateString("en-KE") ?? "—"}
          </p>
          <p>
            Grace ended: {access.graceEndsAt?.toLocaleDateString("en-KE") ?? "—"}
          </p>
          <p className="mt-2">
            Admins can open{" "}
            <Link
              href="/dashboard/org/settings#billing"
              className="font-semibold text-foreground underline underline-offset-2"
            >
              Settings → Billing
            </Link>{" "}
            to submit an upgrade request after payment.
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild size="lg" variant="outline">
            <a href="/contact">Contact support</a>
          </Button>
          <form data-logout-form action={logoutAction}>
            <Button type="submit" size="lg" variant="destructive" className="w-full sm:w-auto">
              Logout
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
