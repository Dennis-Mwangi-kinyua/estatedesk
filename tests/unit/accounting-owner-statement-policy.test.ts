import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  aggregateOwnerStatementRows,
  ownerStatementTotals,
  ownerStatementRange,
} from "../../apps/web/src/lib/accounting/owner-statement-policy";

describe("owner statement policy", () => {
  it("includes all entries on the closing date and handles malformed filters", () => {
    const start = new Date("2026-01-01T00:00:00.000Z");
    const now = new Date("2026-12-03T12:00:00.000Z");
    const range = ownerStatementRange({ from: "2026-11-01", to: "2026-11-30" }, start, now);
    assert.equal(range.from.toISOString(), "2026-11-01T00:00:00.000Z");
    assert.equal(range.to.toISOString(), "2026-11-30T23:59:59.999Z");
    assert.deepEqual(ownerStatementRange({ from: "2026-02-30", to: "invalid" }, start, now), { from: start, to: now });
  });

  it("aggregates income, expenses, and distributions by property", () => {
    const rows = aggregateOwnerStatementRows([
      {
        propertyId: "p1",
        propertyName: "Sunrise Apartments",
        accountType: "INCOME",
        systemKey: "RENT_INCOME",
        sourceType: "PAYMENT",
        debit: 0,
        credit: 50000,
      },
      {
        propertyId: "p1",
        propertyName: "Sunrise Apartments",
        accountType: "EXPENSE",
        systemKey: "REPAIRS_EXPENSE",
        sourceType: "MANUAL",
        debit: 5000,
        credit: 0,
      },
      {
        propertyId: "p1",
        propertyName: "Sunrise Apartments",
        accountType: "ASSET",
        systemKey: "BANK",
        sourceType: "OWNER_DISTRIBUTION",
        debit: 0,
        credit: 20000,
      },
      {
        propertyId: "p2",
        propertyName: "Lakeview House",
        accountType: "INCOME",
        systemKey: "RENT_INCOME",
        sourceType: "PAYMENT",
        debit: 0,
        credit: 30000,
      },
    ]);

    assert.equal(rows.length, 2);
    const sunrise = rows.find((row) => row.propertyName === "Sunrise Apartments");
    assert.equal(sunrise?.income, 50000);
    assert.equal(sunrise?.expenses, 5000);
    assert.equal(sunrise?.distributions, 20000);
    assert.equal(sunrise?.netToOwner, 25000);

    const totals = ownerStatementTotals(rows);
    assert.equal(totals.netToOwner, 55000);
  });
});