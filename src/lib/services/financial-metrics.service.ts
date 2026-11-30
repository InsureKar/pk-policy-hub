import Decimal from "decimal.js";

export interface FinancialDealInput {
  id: string;
  grossPremium: string | number;
  netPremium: string | number;
  basePercentage?: string | number | null;
  taggedPremium?: string | number | null;
  commissionPercentage?: string | number | null;
  isWon: boolean;
  isLost: boolean;
  paymentSchedule?: string | null;
}

export interface FinancialInstallmentInput {
  dealId: string;
  grossPremium: string | number;
  netPremium: string | number;
  paidAmount: string | number;
  paymentStatus: string;
}

export interface FinancialMetricsSummary {
  wonGrossPremium: string;
  wonNetPremium: string;
  wonTaggedPremium: string;
  activeGrossPremium: string;
  activeTaggedPremium: string;
  wonCount: number;
  activeCount: number;
  lostCount: number;
}

/**
 * Bug #2 Fix: Single Source of Truth for Won Business & Tagged Premium.
 * Uses Decimal.js to guarantee 0.00 variance between Won Net Premium * Base %
 * and reported Tagged Premium across plain and installment-based deals.
 */
export function computeUnifiedFinancialMetrics(
  dealsList: FinancialDealInput[],
  installmentsByDeal: Map<string, FinancialInstallmentInput[]>,
  defaultBasePercentage = "13",
): FinancialMetricsSummary {
  let wonGross = new Decimal(0);
  let wonNet = new Decimal(0);
  let wonTagged = new Decimal(0);
  let activeGross = new Decimal(0);
  let activeTagged = new Decimal(0);

  let wonCount = 0;
  let activeCount = 0;
  let lostCount = 0;

  for (const deal of dealsList) {
    if (deal.isLost) {
      lostCount++;
      continue;
    }

    const basePct = new Decimal(
      deal.basePercentage ?? defaultBasePercentage,
    ).div(100);
    const dealInstallments = installmentsByDeal.get(deal.id) ?? [];

    // Compute deal-level gross, net, and tagged deterministically
    let dealGross = new Decimal(deal.grossPremium || 0);
    let dealNet = new Decimal(deal.netPremium || 0);
    let dealTagged = dealNet.times(basePct);

    // For active/won installment plans, recognize paid installments consistently
    if (dealInstallments.length > 0) {
      let paidGross = new Decimal(0);
      let paidNet = new Decimal(0);
      for (const inst of dealInstallments) {
        const isPaid =
          inst.paymentStatus === "paid" ||
          new Decimal(inst.paidAmount || 0).gt(0);
        if (isPaid) {
          paidGross = paidGross.plus(
            new Decimal(inst.grossPremium || inst.paidAmount || 0),
          );
          paidNet = paidNet.plus(new Decimal(inst.netPremium || 0));
        }
      }
      if (deal.isWon) {
        dealGross = paidGross.gt(0) ? paidGross : dealGross;
        dealNet = paidNet.gt(0) ? paidNet : dealNet;
        dealTagged = dealNet.times(basePct);
      }
    }

    activeGross = activeGross.plus(dealGross);
    activeTagged = activeTagged.plus(dealTagged);

    if (deal.isWon) {
      wonCount++;
      wonGross = wonGross.plus(dealGross);
      wonNet = wonNet.plus(dealNet);
      wonTagged = wonTagged.plus(dealTagged);
    } else {
      activeCount++;
    }
  }

  return {
    wonGrossPremium: wonGross.toFixed(2),
    wonNetPremium: wonNet.toFixed(2),
    wonTaggedPremium: wonTagged.toFixed(2),
    activeGrossPremium: activeGross.toFixed(2),
    activeTaggedPremium: activeTagged.toFixed(2),
    wonCount,
    activeCount,
    lostCount,
  };
}
