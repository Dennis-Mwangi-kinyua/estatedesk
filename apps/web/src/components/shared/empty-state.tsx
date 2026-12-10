import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  message,
  children,
  className,
}: {
  message: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("px-4 py-8 text-center text-sm leading-6 text-muted-foreground sm:py-10", className)}>
      <p>{message}</p>
      {children ? <div className="mt-4 flex justify-center">{children}</div> : null}
    </div>
  );
}
