import type { loadPaymentsPageData } from "./queries";

export type PaymentsPageProps = {
  searchParams?: Promise<{ q?: string; paymentId?: string; collectionView?: string; collectionQuery?: string; collectionPage?: string }>;
};

export type PaymentsPageData = Awaited<ReturnType<typeof loadPaymentsPageData>>;