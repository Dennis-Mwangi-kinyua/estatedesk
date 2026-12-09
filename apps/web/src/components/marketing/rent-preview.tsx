"use client";

import { PublicContainer } from "@/components/marketing/public-container";
import { useState } from "react";
import { Button } from "@/components/ui/button";

const rent = 24_000;
const payment = 18_000;
const money = new Intl.NumberFormat("en-KE");

export function RentPreview() {
  const [recorded, setRecorded] = useState(false);
  const balance = rent - (recorded ? payment : 0);

  return (
    <section id="rent-preview" aria-labelledby="rent-preview-title" className="scroll-mt-24">
      <PublicContainer className="grid gap-8 py-14 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 id="rent-preview-title" className="text-3xl font-semibold tracking-tight">See what happens when rent comes in</h2>
          <p className="mt-4 max-w-md leading-7 text-muted-foreground">Record a sample M-Pesa payment and see how the outstanding balance changes on the tenant’s rent statement.</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold text-primary">Sample rent statement</p>
          <h3 className="mt-2 text-xl font-semibold">Mwangaza Court · Unit B4</h3>
          <dl aria-live="polite" aria-atomic="true" className="my-5 divide-y divide-border text-sm tabular-nums">
            <div className="flex justify-between gap-2 py-3"><dt>Monthly rent</dt><dd>KES {money.format(rent)}</dd></div>
            <div className="flex justify-between gap-2 py-3"><dt>M-Pesa payment recorded</dt><dd>KES {money.format(recorded ? payment : 0)}</dd></div>
            <div className="flex justify-between gap-2 pt-3 font-semibold"><dt>Outstanding balance</dt><dd>KES {money.format(balance)}</dd></div>
          </dl>
          <Button type="button" className="min-h-11 whitespace-normal" onClick={() => setRecorded(!recorded)}>
            {recorded ? "Reset sample" : "Record KES 18,000 sample payment"}
          </Button>
        </div>
      </PublicContainer>
    </section>
  );
}
