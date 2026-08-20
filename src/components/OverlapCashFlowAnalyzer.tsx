import React from 'react';
import { Bond } from '../types';
import { formatUGX, SPECIFIC_ISIN_COUPON_DATES, generateBondCashflows } from '../utils/bondMath';
import { CalendarDays, Coins, ArrowUpRight, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';

interface OverlapCashFlowAnalyzerProps {
  bonds: Bond[];
}

const MONTHS = [
  { id: 1, name: 'January' },
  { id: 2, name: 'February' },
  { id: 3, name: 'March' },
  { id: 4, name: 'April' },
  { id: 5, name: 'May' },
  { id: 6, name: 'June' },
  { id: 7, name: 'July' },
  { id: 8, name: 'August' },
  { id: 9, name: 'September' },
  { id: 10, name: 'October' },
  { id: 11, name: 'November' },
  { id: 12, name: 'December' },
];

export function OverlapCashFlowAnalyzer({ bonds }: OverlapCashFlowAnalyzerProps) {
  const currentYear = new Date().getFullYear();
  const todayStr = new Date().toISOString().split('T')[0];

  // Build representation of 12 months with their associated active bonds and total payout sums FOR THE CURRENT YEAR ONLY
  const monthsData = MONTHS.map((month) => {
    const bondsWithCashflowsInMonth = bonds.map((bond) => {
      const allCashflows = generateBondCashflows(bond, todayStr);
      // Filter cashflows matching this month AND the current year
      const monthlyCashflows = allCashflows.filter((cf) => {
        const parts = cf.date.split('-');
        if (parts.length >= 2) {
          const year = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10);
          return year === currentYear && m === month.id;
        }
        return false;
      });

      if (monthlyCashflows.length > 0) {
        const totalNet = monthlyCashflows.reduce((sum, cf) => sum + cf.netAmount, 0);
        return {
          bond,
          netAmount: totalNet,
          count: monthlyCashflows.length,
        };
      }
      return null;
    }).filter((item): item is { bond: Bond; netAmount: number; count: number } => item !== null);

    const totalPayout = bondsWithCashflowsInMonth.reduce((sum, item) => sum + item.netAmount, 0);

    return {
      ...month,
      bondsWithCashflows: bondsWithCashflowsInMonth,
      totalPayout,
    };
  });

  // Filter out months that do not have active holdings or payouts scheduled for the current year
  const activeMonthsData = monthsData.filter((month) => month.bondsWithCashflows.length > 0);

  // Identify heaviest cash flow periods
  const maxPayout = Math.max(...monthsData.map((m) => m.totalPayout), 0);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm p-4 sm:p-6 shadow-xs space-y-5 h-full flex flex-col">
      
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-[#0E2F44] dark:bg-slate-800 text-[#E5A93B] dark:text-refined-gold rounded-sm">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-nile-blue dark:text-refined-gold uppercase tracking-tight">Overlap Cash Flow Analyzer</h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold font-sans">
              Map your scheduled coupon arrivals and heaviest cash flow periods for {currentYear}
            </p>
          </div>
        </div>
        
        {maxPayout > 0 && (
          <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 rounded px-2.5 py-1 text-[10.5px] font-bold text-emerald-800 dark:text-emerald-400 self-start sm:self-auto font-sans">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span>Peak Month Flow: <span className="font-mono">{formatUGX(maxPayout)}</span></span>
          </div>
        )}
      </div>

      {bonds.length === 0 ? (
        <div className="flex-grow flex flex-col items-center justify-center text-center bg-slate-50 dark:bg-slate-900/30 border border-dashed border-slate-200 dark:border-slate-800 rounded p-6 min-h-[200px]">
          <Coins className="h-8 w-8 text-slate-300 dark:text-slate-700 mb-2" />
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">No active assets detected</p>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 max-w-xs font-medium">
            Please add or seed Ugandan treasury bond assets to view your multi-asset payout overlap overlaps.
          </p>
        </div>
      ) : activeMonthsData.length === 0 ? (
        <div className="flex-grow flex flex-col items-center justify-center text-center bg-slate-50 dark:bg-slate-900/30 border border-dashed border-slate-200 dark:border-slate-800 rounded p-6 min-h-[200px]">
          <Coins className="h-8 w-8 text-slate-300 dark:text-slate-700 mb-2" />
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">No cash flows found in {currentYear}</p>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 max-w-xs font-medium">
            None of your registered bonds have scheduled payouts landing in the year {currentYear}.
          </p>
        </div>
      ) : (
        <motion.div 
          variants={{
            hidden: { opacity: 0 },
            show: {
              opacity: 1,
              transition: {
                staggerChildren: 0.03
              }
            }
          }}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 flex-grow"
        >
          {activeMonthsData.map((month) => {
            const isPeak = maxPayout > 0 && month.totalPayout === maxPayout;
            const hasPayments = month.bondsWithCashflows.length > 0;

            return (
              <motion.div 
                variants={{
                  hidden: { opacity: 0, scale: 0.96, y: 10 },
                  show: { 
                    opacity: 1, 
                    scale: 1, 
                    y: 0,
                    transition: {
                      type: 'spring',
                      stiffness: 140,
                      damping: 18
                    }
                  }
                }}
                key={month.id}
                id={`flow-month-${month.id}`}
                className={`border rounded-sm flex flex-col justify-between transition-all min-h-[160px] p-4 hover:shadow-xs hover:scale-[1.02] duration-250 ${
                  isPeak 
                    ? 'bg-emerald-50/20 dark:bg-emerald-950/10 border-emerald-300 dark:border-emerald-800/80 shadow-xs text-slate-100' 
                    : 'bg-slate-50/50 dark:bg-slate-950/10 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div>
                  {/* Card Title & Tag */}
                  <div className="flex items-center justify-between gap-1 border-b border-dashed border-slate-200/60 dark:border-slate-800 pb-1.5 mb-2.5">
                    <span className={`text-xs font-black uppercase tracking-wider ${isPeak ? 'text-emerald-950 dark:text-emerald-450 font-extrabold' : 'text-nile-blue dark:text-refined-gold font-bold'}`}>
                      {month.name}
                    </span>
                    {hasPayments && (
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                        isPeak 
                          ? 'bg-emerald-200 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-900/50' 
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-350'
                      }`}>
                        {month.bondsWithCashflows.length} {month.bondsWithCashflows.length === 1 ? 'Bond' : 'Bonds'}
                      </span>
                    )}
                  </div>

                  {/* Bond stack */}
                  {hasPayments ? (
                    <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                      {month.bondsWithCashflows.map(({ bond, netAmount }) => {
                        return (
                          <div 
                            key={`${month.id}-${bond.id}`}
                            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded p-2 text-[10px] space-y-1 hover:border-slate-300 dark:hover:border-slate-700 transition-colors shadow-2xs"
                          >
                            <div className="flex justify-between items-start gap-2">
                              <span className="font-bold text-nile-blue dark:text-slate-200 truncate max-w-[120px]" title={bond.name}>
                                {bond.name}
                              </span>
                              <span className="shrink-0 text-[8px] font-semibold text-slate-400 dark:text-slate-500 font-mono">
                                {bond.isin}
                              </span>
                            </div>
                            <div className="flex justify-between items-center text-slate-500 dark:text-slate-400 font-medium">
                              <span>FV: {(bond.faceValue / 1000000).toFixed(1)}M</span>
                              <span className="text-emerald-700 dark:text-emerald-450 font-semibold font-mono" title="Net coupon payout for this month">
                                +{formatUGX(netAmount)}
                              </span>
                            </div>
                            {bond.broker && (
                              <div className="text-[8px] text-slate-400 dark:text-slate-500 font-medium font-sans flex items-center justify-between border-t border-slate-150 dark:border-slate-800/60 pt-1 mt-1">
                                <span>Bank:</span>
                                <span className="font-mono text-slate-600 dark:text-slate-400 font-semibold">{bond.broker}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="h-10 flex items-center justify-center text-[10px] text-slate-400 dark:text-slate-500 italic">
                      No payouts scheduled
                    </div>
                  )}
                </div>

                {/* Total Overlap payout block */}
                {hasPayments && (
                  <div className={`mt-3 pt-2 border-t flex flex-col gap-0.5 leading-none ${isPeak ? 'border-emerald-200 dark:border-emerald-900/50' : 'border-slate-200/60'}`}>
                    <span className="text-[8px] font-bold tracking-widest text-[#0E2F44] dark:text-slate-400 uppercase select-none">
                      Total Overlap Payout
                    </span>
                    <span className={`text-[12.5px] font-black font-mono tracking-tight ${isPeak ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#0E2F44] dark:text-refined-gold'}`}>
                      {formatUGX(month.totalPayout)}
                    </span>
                  </div>
                )}
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
