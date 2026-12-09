import Link from "@/components/navigation/workspace-link";
import { Button } from "@/components/ui/button";
import { ShieldAlert } from "lucide-react";

export default function AccessDeniedPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center p-4 text-foreground">
      <section className="w-full max-w-xl rounded-3xl bg-card p-6 text-center shadow-sm ring-1 ring-border">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-muted text-foreground">
          <ShieldAlert className="size-7" aria-hidden="true" />
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight">
          This area is not available to your account
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          EstateDesk protects each workspace by role. You can only view pages and
          data assigned to your account.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button asChild size="lg">
            <Link href="/dashboard">Go to my dashboard</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/">Back to homepage</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
