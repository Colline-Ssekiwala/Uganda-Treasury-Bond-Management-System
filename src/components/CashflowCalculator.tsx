import { useState } from 'react';
import { formatUGX } from '../utils/bondMath';
import { Calculator, Table2, TrendingUp, Sparkles } from 'lucide-react';

export function CashflowCalculator() {
  const [calcFaceValue, setCalcFaceValue] = useState(10000000); // Default 10M UGX
  const [calcCouponRate, setCalcCouponRate] = useState(15.5); // 15.5%
  const [calcTenureYears, setCalcTenureYears] = useState(10); // 10 years
  const [calcPricePercent, setCalcPricePercent] = useState(98.5); // 98.5 (under par / discount)
  const [calcWhtRate, setCalcWhtRate] = useState(10); // 10% standard tax

  // Simple Bond calculations over life structure
  const purchaseCost = (calcFaceValue * calcPricePercent) / 100;
  
  // Total coupons = tenure * frequency (2)
  const totalCouponPaymentsCount = calcTenureYears * 2;
  const singleGrossCoupon = (calcFaceValue * (calcCouponRate / 100)) / 2;
  const singleWht = (singleGrossCoupon * calcWhtRate) / 100;
  const singleNetCoupon = singleGrossCoupon - singleWht;

  const totalGrossCoupons = singleGrossCoupon * totalCouponPaymentsCount;
  const totalWht = singleWht * totalCouponPaymentsCount;
  const totalNetCoupons = singleNetCoupon * totalCouponPaymentsCount;

  // Capital gain or loss at maturity
  const capitalGainLoss = calcFaceValue - purchaseCost;
  const totalNetPayout = totalNetCoupons + calcFaceValue;
  const totalNetProfit = totalNetPayout - purchaseCost;

  // Simple Annualized Yield Estimate = (Annual Net Coupon + (Capital Gain or Loss / Years)) / Average Investment Cost
  const annualNetCoupon = singleNetCoupon * 2;
  const simpleAnnualYieldPct = purchaseCost > 0 
    ? ((annualNetCoupon + (capitalGainLoss / calcTenureYears)) / purchaseCost) * 100
    : 0;

  // Generating hypothetical scheduled table items
  const hypotheticalInstallments = [];
  for (let s = 1; s <= totalCouponPaymentsCount; s++) {
    const isMaturity = s === totalCouponPaymentsCount;
    hypotheticalInstallments.push({
      period: `Yr ${(s / 2).toFixed(1)} (Pmt ${s})`,
      type: isMaturity ? 'Maturity & Coupon' : 'Semi-Annual Coupon',
      gross: singleGrossCoupon,
      wht: singleWht,
      net: singleNetCoupon,
      principal: isMaturity ? calcFaceValue : 0,
      total: singleNetCoupon + (isMaturity ? calcFaceValue : 0),
    });
  }

  // Auto tax decider helper
  const handleTenureChange = (years: number) => {
    setCalcTenureYears(years);
    if (years >= 10) {
      setCalcWhtRate(10);
    } else {
      setCalcWhtRate(20);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      
      {/* Configuration Card */}
      <div className="lg:col-span-5 bg-card-gray dark:bg-slate-905 border border-slate-200 dark:border-slate-800 rounded-sm p-6 shadow-xs space-y-5 h-fit">
        <h3 className="text-sm font-bold text-nile-blue dark:text-refined-gold uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <Calculator className="h-4.5 w-4.5 text-refined-gold" />
          <span>Yield Sandbox Calculator</span>
        </h3>

        <div className="space-y-4">
          <div>
            <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-350 uppercase tracking-wider mb-1.5">Target Face Value (UGX)</label>
            <input
              type="number"
              min="100000"
              step="500000"
              value={calcFaceValue}
              onWheel={(e) => e.currentTarget.blur()}
              onChange={(e) => setCalcFaceValue(parseInt(e.target.value) || 0)}
              className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm p-3 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-refined-gold font-mono font-bold"
            />
          </div>

          <div>
            <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-350 uppercase tracking-wider mb-1.5">Annual Coupon Rate (%)</label>
            <input
              type="number"
              min="1"
              max="25"
              step="0.05"
              value={calcCouponRate}
              onWheel={(e) => e.currentTarget.blur()}
              onChange={(e) => setCalcCouponRate(parseFloat(e.target.value) || 0)}
              className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm p-3 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-refined-gold font-mono font-bold"
            />
          </div>

          <div>
            <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-350 uppercase tracking-wider mb-1.5">Bond Tenure Term (Years)</label>
            <select
              value={calcTenureYears}
              onChange={(e) => handleTenureChange(parseInt(e.target.value))}
              className="w-full text-xs bg-white dark:bg-slate-805 border border-slate-200 dark:border-slate-700 rounded-sm p-3 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-refined-gold font-extrabold cursor-pointer"
            >
              <option value="2" className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">2 Years (Short-term Bond)</option>
              <option value="3" className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">3 Years (Short-term Bond)</option>
              <option value="5" className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">5 Years (Medium-term Bond)</option>
              <option value="10" className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">10 Years (Long-term Bond)</option>
              <option value="15" className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">15 Years (Long-term Bond)</option>
              <option value="20" className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">20 Years (Long-term Bond)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-350 uppercase tracking-wider mb-1.5">Acquisition Buy Price (%)</label>
            <input
              type="number"
              min="30"
              max="150"
              step="0.01"
              value={calcPricePercent}
              onWheel={(e) => e.currentTarget.blur()}
              onChange={(e) => setCalcPricePercent(parseFloat(e.target.value) || 100)}
              className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm p-3 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-refined-gold font-mono font-bold"
            />
            <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1.5 block font-semibold leading-normal">
              100% represents Par value buy. Discount is &lt; 100% and Premium is &gt; 100%.
            </span>
          </div>

          <div>
            <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-350 uppercase tracking-wider mb-1.5">Withholding Tax (WHT) %</label>
            <select
              value={calcWhtRate}
              onChange={(e) => setCalcWhtRate(parseInt(e.target.value))}
              className="w-full text-xs bg-white dark:bg-slate-805 border border-slate-200 dark:border-slate-700 rounded-sm p-3 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-refined-gold font-extrabold cursor-pointer"
            >
              <option value="10" className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">10% (T-Bond 10+ Years)</option>
              <option value="20" className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">20% (T-Bond Less than 10 Years)</option>
              <option value="0" className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">0% (Tax Exempt Account)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Yield and Returns Outputs */}
      <div className="lg:col-span-7 space-y-6">
        
        {/* Metric Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-card-gray dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm p-4 shadow-xs">
            <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Acquisition Cost</span>
            <div className="text-sm font-bold text-nile-blue dark:text-slate-200 font-mono">{formatUGX(purchaseCost)}</div>
            <span className="text-[9.5px] text-slate-400 dark:text-slate-500 font-semibold block mt-1.5 leading-normal">
              {calcPricePercent < 100 
                ? `Discount of ${formatUGX(calcFaceValue - purchaseCost)}`
                : calcPricePercent > 100 
                ? `Premium of ${formatUGX(purchaseCost - calcFaceValue)}`
                : 'Purchased at standard par'}
            </span>
          </div>

          <div className="bg-card-gray dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm p-4 shadow-xs">
            <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Total Net Coupons</span>
            <div className="text-sm font-extrabold text-nile-blue dark:text-slate-200 font-mono">{formatUGX(totalNetCoupons)}</div>
            <span className="text-[9.5px] text-red-500 dark:text-red-400 block mt-1.5 font-bold">
              -{formatUGX(totalWht)} taxes deducted
            </span>
          </div>

          <div className="bg-card-gray dark:bg-slate-900 border border-refined-gold/40 rounded-sm p-4 shadow-xs bg-amber-50/20 dark:bg-amber-955/10">
            <span className="text-[10px] font-extrabold text-nile-blue dark:text-refined-gold uppercase tracking-wider block mb-1">Estimated Simple yield</span>
            <div className="text-md sm:text-lg font-black text-emerald-600 dark:text-emerald-450 font-mono">
              {simpleAnnualYieldPct.toFixed(2)}% <span className="text-slate-500 dark:text-slate-400 text-xs">/ Yr</span>
            </div>
            <span className="text-[9.5px] text-emerald-600 dark:text-emerald-450 block mt-1.5 font-bold">
              Net yield considering purchase price
            </span>
          </div>
        </div>

        {/* Life-of-Bond detailed summary */}
        <div className="bg-card-gray dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm p-6 shadow-xs">
          <h4 className="text-xs font-bold text-nile-blue dark:text-refined-gold uppercase tracking-wider mb-4 flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
            <TrendingUp className="h-4 w-4 text-refined-gold" />
            <span>Financial Return Analysis ({calcTenureYears} Years)</span>
          </h4>

          <div className="space-y-2.5 text-xs font-medium font-mono text-slate-650 dark:text-slate-350">
            <div className="flex justify-between border-b border-slate-100 dark:border-slate-800 py-1.5">
              <span className="font-sans text-slate-450 dark:text-slate-500 font-bold">Investment Period (Tenure)</span>
              <span className="text-nile-blue dark:text-refined-gold font-extrabold">{calcTenureYears} Years ({totalCouponPaymentsCount} semi-annual events)</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 dark:border-slate-800 py-1.5">
              <span className="font-sans text-slate-450 dark:text-slate-500 font-bold">Gross Coupon Earnings</span>
              <span className="text-slate-700 dark:text-slate-300">{formatUGX(totalGrossCoupons)} ({formatUGX(singleGrossCoupon)} / period)</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 dark:border-slate-800 py-1.5">
              <span className="font-sans text-red-500 dark:text-red-400 font-bold">Withholding Taxes At Source</span>
              <span className="text-red-500 dark:text-red-400">-{formatUGX(totalWht)} ({formatUGX(singleWht)} / period)</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 dark:border-slate-800 py-1.5">
              <span className="font-sans text-slate-450 dark:text-slate-500 font-bold">Total Net Coupon Dividends</span>
              <span className="text-emerald-600 dark:text-emerald-450 font-bold">{formatUGX(totalNetCoupons)} ({formatUGX(singleNetCoupon)} net)</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 dark:border-slate-800 py-1.5">
              <span className="font-sans text-slate-450 dark:text-slate-500 font-bold">Maturity Repayment (Face Value)</span>
              <span className="text-slate-700 dark:text-slate-300">{formatUGX(calcFaceValue)}</span>
            </div>
            <div className="flex justify-between border-b border-slate-250 dark:border-slate-800/80 py-2 bg-slate-100 dark:bg-slate-950/40 p-2.5 rounded">
              <span className="font-sans text-nile-blue dark:text-slate-300 font-bold">Total Net cash distributions</span>
              <span className="text-nile-blue dark:text-refined-gold font-black text-sm">{formatUGX(totalNetPayout)}</span>
            </div>
            <div className="flex justify-between pt-2.5 font-bold">
              <span className="font-sans text-emerald-600 dark:text-emerald-450 uppercase tracking-wider font-extrabold text-sm flex items-center gap-1">
                Net Profit Spread
              </span>
              <span className="text-emerald-700 dark:text-emerald-400 font-black text-lg">{formatUGX(totalNetProfit)}</span>
            </div>
          </div>
        </div>

        {/* Coupon schedule simulation */}
        <div className="bg-card-gray dark:bg-slate-905 border border-slate-200 dark:border-slate-800 rounded-sm shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <h4 className="text-xs font-bold text-nile-blue dark:text-refined-gold uppercase tracking-widest flex items-center gap-1.5">
              <Table2 className="h-4.5 w-4.5 text-refined-gold" />
              <span>Projected Sandbox Cashflow Timeline</span>
            </h4>
          </div>

          <div className="max-h-48 overflow-y-auto bg-white dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950/40 text-[9px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-extrabold border-b border-slate-200 dark:border-slate-800 font-sans">
                <tr>
                  <th className="px-4 py-3">Installment Period</th>
                  <th className="px-4 py-3 text-right">Gross Coupon</th>
                  <th className="px-4 py-3 text-right">WHT (Tax)</th>
                  <th className="px-4 py-3 text-right">Net Coupon</th>
                  <th className="px-4 py-3 text-right">Principal</th>
                  <th className="px-4 py-3 text-right">Total Cashflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                {hypotheticalInstallments.map((inst, index) => (
                  <tr key={index} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-2 text-nile-blue dark:text-slate-200 font-bold font-sans">{inst.period}</td>
                    <td className="px-4 py-2 text-right text-slate-500 dark:text-slate-505">{formatUGX(inst.gross)}</td>
                    <td className="px-4 py-2 text-right text-red-500 dark:text-red-400 font-medium">-{formatUGX(inst.wht)}</td>
                    <td className="px-4 py-2 text-right text-emerald-600 dark:text-emerald-450 font-bold">{formatUGX(inst.net)}</td>
                    <td className="px-4 py-2 text-right text-emerald-600 dark:text-emerald-450 font-bold">{inst.principal > 0 ? formatUGX(inst.principal) : '—'}</td>
                    <td className="px-4 py-2 text-right font-black text-nile-blue dark:text-refined-gold">{formatUGX(inst.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-950/20 border-t border-slate-200 dark:border-slate-800 text-[10px] text-slate-400 dark:text-slate-500 text-center font-bold font-sans">
            Simulation starting sequentially from date of trading.
          </div>
        </div>

      </div>

    </div>
  );
}
