import { Loader2 } from "lucide-react";

type LoadingProps = {
  label?: string;
};

export function AppLoading({ label = "Loading" }: LoadingProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-4"
      role="status"
      aria-live="polite"
    >
      <div className="inline-flex min-h-11 items-center gap-3 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-card-foreground shadow-sm">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground motion-reduce:animate-none" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export default AppLoading;
