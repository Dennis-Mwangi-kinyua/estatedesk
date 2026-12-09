import { PwaLoadingCard } from "@/components/pwa/pwa-launch-screen";

export default function RouteLoading() {
  return (
    <div
      className="app-route-loading"
      role="status"
      aria-live="polite"
      aria-label="EstateDesk is loading"
    >
      <PwaLoadingCard title="Loading EstateDesk" />
      <span className="sr-only">Loading EstateDesk</span>
    </div>
  );
}
