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
  const query = new URLSearchParams({ message: result.error ?? result.message ?? "" });
  for (const [key, limit] of [["collectionView", 30], ["collectionQuery", 100], ["collectionPage", 5], ["tenant", 100], ["q", 100], ["page", 4]] as const) {
    const value = form.get(key);
    if (typeof value === "string" && value) query.set(key, value.slice(0, limit));
  }
  redirect(`${path}?${query}`);
}
