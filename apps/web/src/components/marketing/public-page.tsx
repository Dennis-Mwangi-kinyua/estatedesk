import type { ComponentProps, ReactNode } from "react";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";

export function PublicPage({
  active,
  children,
}: {
  active: ComponentProps<typeof PublicAccessHeader>["active"];
  children: ReactNode;
}) {
  return (
    <div className="public-page ed-mobile-surface min-h-dvh min-w-0 bg-background text-foreground">
      <PublicAccessHeader active={active} />
      <main>{children}</main>
      <PublicAccessFooter />
    </div>
  );
}
