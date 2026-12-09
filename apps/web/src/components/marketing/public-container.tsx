import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const containerWidths = {
  narrow: "max-w-4xl",
  default: "max-w-6xl",
  wide: "max-w-7xl",
};

export function PublicContainer({
  width = "default",
  className,
  ...props
}: ComponentProps<"div"> & { width?: keyof typeof containerWidths }) {
  return (
    <div
      className={cn("mx-auto w-full min-w-0 px-4 sm:px-6 lg:px-8", containerWidths[width], className)}
      {...props}
    />
  );
}
