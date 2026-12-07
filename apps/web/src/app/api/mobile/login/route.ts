import { signInWithPassword } from "@/lib/auth/sign-in";
import { isNativeRequest, mobileError, mobileJson } from "@/lib/mobile/api";
import { mobileLoginSchema } from "@estatedesk/contracts/mobile";
import { PayloadTooLargeError, readBoundedJson } from "@/lib/security/bounded-json";

export async function POST(request: Request) {
  if (!isNativeRequest(request)) return mobileJson({ error: "Native client required." }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return mobileJson({ error: "JSON required." }, 415);
  }
  let body: unknown;
  try {
    body = await readBoundedJson(request, 4096);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) return mobileJson({ error: "Request too large." }, 413);
    return mobileJson({ error: "Invalid request." }, 400);
  }
  const parsed = mobileLoginSchema.safeParse(body);
  if (!parsed.success) return mobileJson({ error: "Enter your email or username and password." }, 400);
  try {
    const form = new FormData();
    form.set("email", parsed.data.email);
    form.set("password", parsed.data.password);
    if (parsed.data.authenticatorCode) form.set("authenticatorCode", parsed.data.authenticatorCode);

    const result = await signInWithPassword(form);
    if (!result.success) {
      return mobileJson({
        error: result.error ?? "Sign-in could not be completed. Please check your account on the website.",
        authenticatorRequired: result.authenticatorRequired,
      }, result.status ?? 401);
    }

    return mobileJson({ sessionCookie: result.sessionCookie });
  } catch (error) {
    return mobileError(error);
  }
}
