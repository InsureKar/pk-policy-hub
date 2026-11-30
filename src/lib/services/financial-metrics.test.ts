import { describe, expect, it } from "vitest";
import Decimal from "decimal.js";
import {
  computeUnifiedFinancialMetrics,
  type FinancialDealInput,
  type FinancialInstallmentInput,
} from "./financial-metrics.service";

describe("Bug #2 Fix: Won Business vs Tagged Premium Parity", () => {
  it("maintains exact mathematical parity (Tagged === Net * Base%) with 0.00 variance", () => {
    const deals: FinancialDealInput[] = [
      {
        id: "d1",
        grossPremium: "115000.00",
        netPremium: "100000.00",
        basePercentage: "13",
        isWon: true,
        isLost: false,
      },
      {
        id: "d2",
        grossPremium: "57500.50",
        netPremium: "50000.25",
        basePercentage: "15",
        isWon: true,
        isLost: false,
      },
      {
        id: "d3",
        grossPremium: "20000.00",
        netPremium: "18000.00",
        basePercentage: "13",
        isWon: false,
        isLost: false,
      },
      {
        id: "d4",
        grossPremium: "99999.00",
        netPremium: "80000.00",
        basePercentage: "13",
        isWon: false,
        isLost: true,
      },
    ];

    const summary = computeUnifiedFinancialMetrics(deals, new Map());

    // d1 tagged = 100000 * 0.13 = 13000.00
    // d2 tagged = 50000.25 * 0.15 = 7500.0375
    const expectedWonTagged = new Decimal("13000")
      .plus(new Decimal("50000.25").times("0.15"))
      .toFixed(2);

    expect(summary.wonCount).toBe(2);
    expect(summary.lostCount).toBe(1);
    expect(summary.wonGrossPremium).toBe("172500.50");
    expect(summary.wonNetPremium).toBe("150000.25");
    expect(summary.wonTaggedPremium).toBe(expectedWonTagged);
  });

  it("recognizes paid installments uniformly for won gross and tagged business", () => {
    const deals: FinancialDealInput[] = [
      {
        id: "inst-deal",
        grossPremium: "100000.00",
        netPremium: "80000.00",
        basePercentage: "13",
        isWon: true,
        isLost: false,
      },
    ];

    const installments = new Map<string, FinancialInstallmentInput[]>([
      [
        "inst-deal",
        [
          {
            dealId: "inst-deal",
            grossPremium: "50000.00",
            netPremium: "40000.00",
            paidAmount: "50000.00",
            paymentStatus: "paid",
          },
          {
            dealId: "inst-deal",
            grossPremium: "50000.00",
            netPremium: "40000.00",
            paidAmount: "0.00",
            paymentStatus: "pending",
          },
        ],
      ],
    ]);

    const summary = computeUnifiedFinancialMetrics(deals, installments);
    expect(summary.wonGrossPremium).toBe("50000.00");
    expect(summary.wonNetPremium).toBe("40000.00");
    expect(summary.wonTaggedPremium).toBe("5200.00"); // 40000 * 13%
  });
});
