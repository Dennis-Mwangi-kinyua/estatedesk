"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { resolveBankPaymentException } from "@/lib/payments/bank-payment-exceptions";
import { requirePaymentManager } from "@/lib/payments/payment-action-shared";

export async function updatePaymentException(form: FormData) {
  const result = await resolveBankPaymentException(await requirePaymentManager(), form);
  const path = "/dashboard/org/payments/exceptions";
  revalidatePath(path);
  revalidatePath("/dashboard/org/payments");
  revalidatePath("/dashboard/org/collections");
  redirect(`${path}?message=${encodeURIComponent(result.error ?? result.message ?? "")}`);
}
