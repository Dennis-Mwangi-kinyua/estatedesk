import Link from "next/link";
import type { PaymentsPageData } from "../_lib/types";

export function CollectionPaymentReview({ payment, back, currency, canVerify, canReconcile }: {
  payment: PaymentsPageData["focusedPayment"];
  back: string;
  currency: string;
  canVerify: boolean;
  canReconcile: boolean;
}) {
  return (
    <section id="collection-payment" className="mb-4 scroll-mt-24 space-y-2 rounded-xl border bg-card p-4">
      <Link href={back} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">Back to filtered collections</Link>
      <h2 className="text-xl font-semibold">Collection payment review</h2>
      {payment ? <>
        <p className="break-words font-medium">{payment.externalReference || payment.reference || payment.id}</p>
        <p className="text-sm text-muted-foreground">{payment.reversedAt ? "Reversed" : `${payment.verificationStatus.toLowerCase().replaceAll("_", " ")} · ${payment.reconciliationStatus.toLowerCase().replaceAll("_", " ")}`}</p>
        {Number(payment.unappliedAmount) > 0 && <p className="text-sm">Unapplied credit {new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(Number(payment.unappliedAmount))}</p>}
        {(canVerify || canReconcile) && <div className="flex flex-wrap gap-x-5 text-sm font-semibold text-primary">
          {canVerify && <a className="inline-flex min-h-11 items-center underline" href="#pending-payments">Open verification</a>}
          {canReconcile && <a className="inline-flex min-h-11 items-center underline" href="#payment-reconciliation">Open reconciliation</a>}
        </div>}
      </> : <p className="text-sm text-muted-foreground">This payment is unavailable in your workspace.</p>}
    </section>
  );
}
