import { requireUserSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { AuthenticatorForm } from "./authenticator-form";

export default async function AuthenticatorPage() {
  const session = await requireUserSession();
  const credential = await prisma.userAuthenticator.findUnique({ where: { userId: session.userId }, select: { userId: true } });
  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Authenticator sign-in</h1>
      <p>Protect your EstateDesk account with a time-based code. Save the recovery codes so you can sign in if you lose your device.</p>
      <AuthenticatorForm enabled={Boolean(credential)} />
    </main>
  );
}
