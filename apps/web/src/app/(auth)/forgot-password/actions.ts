"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/notifications/email";
import { deliverResetLink, RESET_WINDOW_MS } from "@/lib/auth/deliver-reset-link";
import { trustedLoginIp } from "@/lib/auth/login-policy";
import { checkRateLimit } from "@/lib/rate-limit";

export async function forgotPasswordAction(formData: FormData) {
  const source = formData.get("source");
  const appSource = source === "pwa" || source === "desktop" ? `&source=${source}` : "";
  const emailValue = formData.get("email");
  const email = typeof emailValue === "string" ? emailValue.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect(`/forgot-password?status=invalid_email${appSource}`);
  }

  const ipAddress = trustedLoginIp(await headers());
  const ipLimiter = await checkRateLimit({ key: `forgot-password:ip:${ipAddress}`, limit: 12, windowMs: 15 * 60 * 1000 });
  if (!ipLimiter.allowed) redirect(`/forgot-password?status=limited${appSource}`);

  const recipient = createHash("sha256").update(email).digest("hex");
  const limits = await Promise.all([
    checkRateLimit({ key: `forgot-password:pair:${ipAddress}:${recipient}`, limit: 3, windowMs: RESET_WINDOW_MS }),
    checkRateLimit({ key: `forgot-password:recipient:${recipient}`, limit: 5, windowMs: RESET_WINDOW_MS }),
  ]);
  if (limits.some(limit => !limit.allowed)) redirect(`/forgot-password?status=limited${appSource}`);

  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null, status: "ACTIVE" },
    select: { id: true, email: true },
  });
  if (user?.email) {
    try {
      await deliverResetLink(user.id, user.email, sendPasswordResetEmail);
    } catch {
      console.warn("Password reset link could not be issued.");
    }
  }

  redirect(`/forgot-password?status=sent${appSource}`);
}
