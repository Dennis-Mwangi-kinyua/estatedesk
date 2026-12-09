"use client";

import { useFormStatus } from "react-dom";

export function AuthSubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-lg bg-black py-3 text-sm font-medium text-white hover:opacity-90 disabled:opacity-70 dark:border dark:border-white"
    >
      <span role="status">{pending ? pendingLabel : label}</span>
    </button>
  );
}
