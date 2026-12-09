"use server";

import { requireUserSession } from "@/lib/auth/session";
import { markProductUpdatesRead } from "./service";

export async function acknowledgeProductUpdates(_state: { message?: string; error?: string }, form: FormData): Promise<{ error?: string; message?: string }> {
  const session = await requireUserSession();
  const ids = form.getAll("updateId").filter((value): value is string => typeof value === "string");
  try {
    await markProductUpdatesRead(session.userId, ids);
    return { message: "Updates marked as read." };
  } catch (error) {
    console.error("[ProductUpdates] acknowledgement failed", error);
    return { error: "Could not mark updates as read. Try again." };
  }
}
