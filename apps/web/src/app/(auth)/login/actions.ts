"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { signInWithPassword, type LoginActionState } from "@/lib/auth/sign-in";

export type { LoginActionState } from "@/lib/auth/sign-in";

export async function loginAction(
  _previousState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const result = await signInWithPassword(formData);
  if (!result.success) {
    if (result.redirectTo) redirect(result.redirectTo);
    return { success: false, error: result.error, fieldErrors: result.fieldErrors, authenticatorRequired: result.authenticatorRequired };
  }

  // Let the client finish the action before navigating to a layout that reads the new session.
  if ((await headers()).has("next-action")) return { success: true, redirectTo: result.redirectTo };
  redirect(result.redirectTo);
}
