import type { ReactNode } from "react";

export function PublicFaqItem({ question, children }: { question: string; children: ReactNode }) {
  return (
    <details className="rounded-xl border border-border bg-card text-card-foreground">
      <summary className="min-h-11 cursor-pointer rounded-xl px-5 py-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        {question}
      </summary>
      <p className="px-5 pb-5 text-sm leading-7 text-muted-foreground">{children}</p>
    </details>
  );
}
