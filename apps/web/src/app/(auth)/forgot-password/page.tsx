import { AuthSubmitButton } from "../auth-submit-button";
import type { Metadata } from "next";
import Link from "next/link";
import { forgotPasswordAction } from "@/app/(auth)/forgot-password/actions";
import { noIndexPageMetadata } from "@/lib/seo";

export const metadata: Metadata = noIndexPageMetadata({
  title: "Forgot Password",
  description:
    "Request a secure password reset link for your EstateDesk account.",
  path: "/forgot-password",
});

type ForgotPasswordPageProps = {
  searchParams: Promise<{
    status?: string;
    source?: string;
  }>;
};

function getStatusMessage(status?: string) {
  switch (status) {
    case "sent":
      return {
        type: "success" as const,
        text: "If an account exists for that email, a password reset link has been sent.",
      };
    case "invalid_email":
      return {
        type: "error" as const,
        text: "Please enter a valid email address.",
      };
    case "limited":
      return {
        type: "error" as const,
        text: "Too many password reset attempts. Please wait a while and try again.",
      };
    default:
      return null;
  }
}

export default async function ForgotPasswordPage({
  searchParams,
}: ForgotPasswordPageProps) {
  const { status, source } = await searchParams;
  const appSource = source === "desktop" || source === "pwa" ? source : undefined;
  const feedback = getStatusMessage(status);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-foreground">Forgot Password</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter your email address and we&apos;ll send you a password reset
            link.
          </p>
        </div>

        <form action={forgotPasswordAction} className="space-y-4">
          {appSource && <input type="hidden" name="source" value={appSource} />}
          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-sm font-medium text-foreground"
            >
              Email address
            </label>

            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-foreground"
            />
          </div>

          {feedback ? (
            <div
              className={`rounded-lg border px-4 py-3 text-sm ${
                feedback.type === "success"
                  ? "border-green-200 bg-green-50 text-green-700"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {feedback.text}
            </div>
          ) : null}

          <AuthSubmitButton label="Send Reset Link" pendingLabel="Sending reset link…" />
        </form>

        <div className="mt-6 text-center">
          <Link
            href={appSource ? `/login?source=${appSource}` : "/login"}
            className="inline-flex min-h-11 items-center text-sm text-foreground underline hover:text-primary"
          >
            Back to Login
          </Link>
        </div>
      </div>
    </main>
  );
}
