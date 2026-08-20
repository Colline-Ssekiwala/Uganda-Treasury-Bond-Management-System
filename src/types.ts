export interface Bond {
  id: string;
  name: string; // e.g., "UG11M1401311" or "15-Year Treasure Bond"
  isin: string; // e.g., UG11M1401311
  faceValue: number; // Principal in UGX, e.g. 10000000
  couponRate: number; // e.g. 16.25 (for 16.25%)
  issueDate: string; // YYYY-MM-DD
  maturityDate: string; // YYYY-MM-DD
  purchasePricePercent: number; // e.g. 100 for par, 98.5 for discount, 102.3 for premium
  purchaseCost: number; // Paid amount in UGX
  whtRate: number; // Withholding tax: e.g. 10 or 20 (%)
  couponFrequency: number; // e.g., 2 (semi-annual)
  tradedYield: number; // mandatory traded yield percent, e.g. 15.5 for 15.5%
  broker?: string; // Settlement Bank (optional text field)
}

export interface Cashflow {
  bondId: string;
  bondName: string;
  date: string; // YYYY-MM-DD
  type: 'Coupon' | 'Maturity';
  grossAmount: number;
  whtAmount: number;
  netAmount: number;
  principalAmount: number;
  totalAmount: number;
  status: 'past' | 'upcoming';
}

export interface PortfolioSummary {
  totalFaceValue: number;
  totalCost: number;
  totalAnnualCouponGross: number;
  totalAnnualCouponNet: number;
  averageCouponRate: number;
  averageTradedYield: number;
  nextCashflow?: Cashflow;
  nextCashflows?: Cashflow[];
}
