import { Bond, Cashflow, PortfolioSummary } from '../types';

/**
 * Calculates the Ugandan withholding tax (WHT) rate based on standard rules:
 * - 10% for bonds with a maturity period of 10 years and above
 * - 20% for bonds with a maturity period of less than 10 years
 */
export function calculateWhtRate(issueDateStr: string, maturityDateStr: string): number {
  if (!issueDateStr || !maturityDateStr) return 20;

  const issue = new Date(issueDateStr);
  const maturity = new Date(maturityDateStr);

  if (isNaN(issue.getTime()) || isNaN(maturity.getTime())) return 20;

  // Difference in years
  const diffTime = Math.abs(maturity.getTime() - issue.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  const diffYears = diffDays / 365.25;

  // In Uganda, 10-year, 15-year, 20-year issues get 10% WHT
  // 2-year, 3-year, 5-year get 20% WHT.
  // We use 9.5 as a threshold to avoid rounding/leap year issues.
  return diffYears >= 9.5 ? 10 : 20;
}

export const SPECIFIC_ISIN_COUPON_DATES: Record<string, string[]> = {
  "UG12M0707507": [
    "2026-02-05",
    "2026-08-06",
    "2027-02-04",
    "2027-08-05",
    "2028-02-03",
    "2028-08-03",
    "2029-02-01",
    "2029-08-02",
    "2030-01-31",
    "2030-08-01",
    "2031-01-30",
    "2031-07-31",
    "2032-01-29",
    "2032-07-29",
    "2033-01-27",
    "2033-07-28",
    "2034-01-26",
    "2034-07-27",
    "2035-01-25",
    "2035-07-26",
    "2036-01-24",
    "2036-07-24",
    "2037-01-22",
    "2037-07-23",
    "2038-01-21",
    "2038-07-22",
    "2039-01-20",
    "2039-07-21",
    "2040-01-19",
    "2040-07-19",
    "2041-01-17",
    "2041-07-18",
    "2042-01-16",
    "2042-07-17",
    "2043-01-15",
    "2043-07-16",
    "2044-01-14",
    "2044-07-14",
    "2045-01-12",
    "2045-07-13",
    "2046-01-11",
    "2046-07-12",
    "2047-01-10",
    "2047-07-11",
    "2048-01-09",
    "2048-07-09",
    "2049-01-07",
    "2049-07-08",
    "2050-01-06",
    "2050-07-07"
  ],
  "UG12K2306393": [
    "2026-01-08",
    "2026-07-09",
    "2027-01-07",
    "2027-07-08",
    "2028-01-06",
    "2028-07-06",
    "2029-01-04",
    "2029-07-05",
    "2030-01-03",
    "2030-07-04",
    "2031-01-02",
    "2031-07-03",
    "2032-01-01",
    "2032-07-01",
    "2032-12-30",
    "2033-06-30",
    "2033-12-29",
    "2034-06-29",
    "2034-12-28",
    "2035-06-28",
    "2035-12-27",
    "2036-06-26",
    "2036-12-25",
    "2037-06-25",
    "2037-12-24",
    "2038-06-24",
    "2038-12-23",
    "2039-06-23"
  ],
  "UG12L1806433": [
    "2026-01-08",
    "2026-07-09",
    "2027-01-07",
    "2027-07-08",
    "2028-01-06",
    "2028-07-06",
    "2029-01-04",
    "2029-07-05",
    "2030-01-03",
    "2030-07-04",
    "2031-01-02",
    "2031-07-03",
    "2032-01-01",
    "2032-07-01",
    "2032-12-30",
    "2033-06-30",
    "2033-12-29",
    "2034-06-29",
    "2034-12-28",
    "2035-06-28",
    "2035-12-27",
    "2036-06-26",
    "2036-12-25",
    "2037-06-25",
    "2037-12-24",
    "2038-06-24",
    "2038-12-23",
    "2039-06-23",
    "2039-12-22",
    "2040-06-21",
    "2040-12-20",
    "2041-06-20",
    "2041-12-19",
    "2042-06-19",
    "2042-12-18",
    "2043-06-18"
  ],
  "UG12K0811352": [
    "2026-05-21",
    "2026-11-19",
    "2027-05-20",
    "2027-11-18",
    "2028-05-18",
    "2028-11-16",
    "2029-05-17",
    "2029-11-15",
    "2030-05-16",
    "2030-11-14",
    "2031-05-15",
    "2031-11-13",
    "2032-05-13",
    "2032-11-11",
    "2033-05-12",
    "2033-11-10",
    "2034-05-11",
    "2034-11-09",
    "2035-05-10",
    "2035-11-08"
  ]
};

/**
 * Generates all cashflow dates (coupons & final principal maturity)
 * starting from the issue date to the maturity date.
 */
export function generateBondCashflows(bond: Bond, todayStr: string): Cashflow[] {
  const cashflows: Cashflow[] = [];

  const start = new Date(bond.issueDate);
  const end = new Date(bond.maturityDate);

  if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end) {
    return [];
  }

  // Check if predefined manual dates exist for this ISIN (comparing case-insensitively and trimmed)
  const isinKey = (bond.isin || '').trim().toUpperCase();
  const predefinedDates = SPECIFIC_ISIN_COUPON_DATES[isinKey];

  if (predefinedDates && predefinedDates.length > 0) {
    predefinedDates.forEach((dateStr, idx) => {
      const isMaturity = dateStr === bond.maturityDate || idx === predefinedDates.length - 1;
      const grossCoupon = (bond.faceValue * (bond.couponRate / 100)) / bond.couponFrequency;
      const wht = (grossCoupon * bond.whtRate) / 100;
      const netCoupon = grossCoupon - wht;

      cashflows.push({
        bondId: bond.id,
        bondName: bond.name,
        date: dateStr,
        type: isMaturity ? 'Maturity' : 'Coupon',
        grossAmount: grossCoupon,
        whtAmount: wht,
        netAmount: netCoupon,
        principalAmount: isMaturity ? bond.faceValue : 0,
        totalAmount: isMaturity ? (netCoupon + bond.faceValue) : netCoupon,
        status: dateStr < todayStr ? 'past' : 'upcoming',
      });
    });

    return cashflows.sort((a, b) => a.date.localeCompare(b.date));
  }

  // Strictly return empty for any unregistered ISIN to ensure no inaccurate dynamic math fallback is used
  return [];
}

/**
 * Summarizes the portfolio of bonds
 */
export function getPortfolioSummary(bonds: Bond[], todayStr: string): PortfolioSummary {
  let totalFaceValue = 0;
  let totalCost = 0;
  let totalAnnualCouponGross = 0;
  let totalAnnualCouponNet = 0;
  let weightedCouponRateSum = 0;
  let weightedTradedYieldSum = 0;

  const allUpcomingCashflows: Cashflow[] = [];

  bonds.forEach((bond) => {
    totalFaceValue += bond.faceValue;
    totalCost += bond.purchaseCost;

    // Annual coupon
    const annualGross = bond.faceValue * (bond.couponRate / 100);
    const annualWht = annualGross * (bond.whtRate / 100);
    const annualNet = annualGross - annualWht;

    totalAnnualCouponGross += annualGross;
    totalAnnualCouponNet += annualNet;

    // For average coupon rate weighted by face value
    weightedCouponRateSum += bond.couponRate * bond.faceValue;
    const tYield = bond.tradedYield !== undefined && bond.tradedYield !== null ? bond.tradedYield : 0;
    weightedTradedYieldSum += tYield * bond.faceValue;

    // Generate cashflows to find nearest upcoming
    const cashflows = generateBondCashflows(bond, todayStr);
    const upcoming = cashflows.filter((cf) => cf.status === 'upcoming');
    allUpcomingCashflows.push(...upcoming);
  });

  const averageCouponRate = totalFaceValue > 0 ? weightedCouponRateSum / totalFaceValue : 0;
  const averageTradedYield = totalFaceValue > 0 ? weightedTradedYieldSum / totalFaceValue : 0;

  // Sort upcoming cashflows to find the next nearest one
  allUpcomingCashflows.sort((a, b) => a.date.localeCompare(b.date));
  const nextCashflow = allUpcomingCashflows[0] || undefined;
  const nextCashflows = nextCashflow
    ? allUpcomingCashflows.filter((cf) => cf.date === nextCashflow.date)
    : [];

  return {
    totalFaceValue,
    totalCost,
    totalAnnualCouponGross,
    totalAnnualCouponNet,
    averageCouponRate,
    averageTradedYield,
    nextCashflow,
    nextCashflows,
  };
}

/**
 * Pre-populated mock data of historic/current Bank of Uganda T-Bonds for easy onboarding
 */
export const MOCK_UGANDAN_BONDS: Bond[] = [];

/**
 * Currency formatter for Ugandan Shillings (UGX)
 */
export function formatUGX(amount: number): string {
  const formatted = new Intl.NumberFormat('en-UG', {
    style: 'currency',
    currency: 'UGX',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
  return formatted.replace(/US[hH]\.?/g, 'UGX');
}
