import { useState, useEffect } from 'react';
import { Bond, Cashflow } from '../types';
import { generateBondCashflows, formatUGX } from '../utils/bondMath';
import { Calendar, CheckCircle2, Clock } from 'lucide-react';
import { OverlapCashFlowAnalyzer } from './OverlapCashFlowAnalyzer';
import { motion, AnimatePresence } from 'motion/react';

interface CashflowScheduleProps {
  bonds: Bond[];
  todayStr: string;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export function CashflowSchedule({ bonds, todayStr }: CashflowScheduleProps) {
  const [filterType, setFilterType] = useState<'upcoming' | 'upcoming-6m' | 'upcoming-12m' | 'past' | 'all'>('upcoming-12m');

  // Make cohesive cashflow timeline
  const allCashflows: Cashflow[] = [];
  bonds.forEach((bond) => {
    const bondCfs = generateBondCashflows(bond, todayStr);
    allCashflows.push(...bondCfs);
  });

  // Extract all available years from cashflow dates
  const gridYears = Array.from(
    new Set(
      allCashflows.flatMap((cf) => {
        const match = cf.date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return match ? [parseInt(match[1])] : [];
      })
    )
  ).sort((a, b) => a - b);

  const currentCalendarYear = new Date(todayStr).getFullYear();
  const defaultYear = gridYears.length > 0 
    ? (gridYears.includes(currentCalendarYear) ? currentCalendarYear : gridYears[0]) 
    : currentCalendarYear;

  const [selectedGridYear, setSelectedGridYear] = useState<number>(defaultYear);
  const [flippedGridMonths, setFlippedGridMonths] = useState<Record<number, boolean>>({});

  // Reset flipped cards on year swap
  useEffect(() => {
    setFlippedGridMonths({});
  }, [selectedGridYear]);

  const toggleGridMonthFlip = (idx: number) => {
    setFlippedGridMonths(prev => ({
      ...prev,
      [idx]: !prev[idx]
    }));
  };

  // Sort chronologically
  allCashflows.sort((a, b) => a.date.localeCompare(b.date));

  // Filter cashflows based on selected state
  const today = new Date(todayStr);

  const filteredCashflows = allCashflows.filter((cf) => {
    const cfDate = new Date(cf.date);
    const diffTime = cfDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    switch (filterType) {
      case 'upcoming':
        return cf.status === 'upcoming';
      case 'upcoming-6m':
        return cf.status === 'upcoming' && diffDays <= 183;
      case 'upcoming-12m':
        return cf.status === 'upcoming' && diffDays <= 365;
      case 'past':
        return cf.status === 'past';
      case 'all':
      default:
        return true;
    }
  });

  return (
    <div className="space-y-6">

      {/* (The Cashflow Density Grid) Section */}
      <div id="cashflow-density-grid" className="scroll-mt-[150px] md:scroll-mt-[130px] bg-card-gray dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-sm p-4 sm:p-6 shadow-xs space-y-5">
        
        {/* Header and Year Selection */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-nile-blue dark:bg-slate-800 text-[#E5A93B] rounded-sm">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-nile-blue dark:text-refined-gold uppercase tracking-tight">The Cashflow Density Grid</h3>
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-semibold font-sans">
                Track your bond maturities and coupon release windows for {selectedGridYear}
              </p>
            </div>
          </div>

          {/* Year selector */}
          {gridYears.length > 0 && (
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Select Calendar Year:</span>
              <select
                value={selectedGridYear}
                onChange={(e) => setSelectedGridYear(parseInt(e.target.value))}
                className="text-xs font-black font-sans bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded p-1.5 text-slate-800 dark:text-slate-105 focus:outline-none focus:border-refined-gold cursor-pointer"
              >
                {gridYears.map((yr) => (
                  <option key={yr} value={yr}>{yr} Fiscal Year</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 font-sans tracking-wide">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-250 dark:border-slate-750"></span>
            <span>ZERO DISTRIBUTIONS</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-nile-blue"></span>
            <span className="text-nile-blue dark:text-refined-gold">COUPON RELEASES</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-emerald-600"></span>
            <span className="text-emerald-700 dark:text-emerald-400">Bond Maturity & Principal Release</span>
          </div>
        </div>

        {/* 12 Months Grid */}
        <motion.div 
          variants={{
            hidden: { opacity: 0 },
            show: {
              opacity: 1,
              transition: {
                staggerChildren: 0.02
              }
            }
          }}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
        >
          {MONTH_NAMES.map((monthName, monthIdx) => {
            // Get cashflows for this year and this month index
            const monthCashflows = allCashflows.filter((cf) => {
              const match = cf.date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
              if (!match) return false;
              const cfYear = parseInt(match[1]);
              const cfMonth = parseInt(match[2]) - 1;
              return cfYear === selectedGridYear && cfMonth === monthIdx;
            });

            const hasPayout = monthCashflows.length > 0;
            const hasMaturity = monthCashflows.some((cf) => cf.type === 'Maturity');
            const totalMonthlyPayout = monthCashflows.reduce((sum, cf) => sum + cf.totalAmount, 0);

            // Colored block styling depending on payout status
            let blockBgClass = "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500";
            let frontTextHeaderClass = "text-nile-blue dark:text-slate-300";

            if (hasPayout) {
              if (hasMaturity) {
                // Maturity green highlight
                blockBgClass = "bg-gradient-to-br from-emerald-950 to-emerald-900 text-white border-emerald-800 shadow-sm";
                frontTextHeaderClass = "text-refined-gold";
              } else {
                // Nile Blue coupon highlight
                blockBgClass = "bg-gradient-to-br from-[#0E2F44] to-[#123B54] text-white border-[#1A415C] shadow-sm";
                frontTextHeaderClass = "text-[#E5A93B]";
              }
            }

            const isFlipped = !!flippedGridMonths[monthIdx];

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
                      stiffness: 150,
                      damping: 18
                    }
                  }
                }}
                key={monthIdx}
                onClick={() => hasPayout && toggleGridMonthFlip(monthIdx)}
                className={`w-full h-44 relative transition-all rounded-sm border ${
                  hasPayout 
                    ? 'cursor-pointer hover:scale-[1.02] hover:shadow-md' 
                    : 'cursor-default opacity-85'
                }`}
                style={{ 
                  perspective: '1000px',
                  border: 'none' // handle border inside cards to prevent dual border lines
                }}
              >
                <div
                  className="w-full h-full relative transition-transform duration-500"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: isFlipped ? 'rotateY(180deg)' : 'none'
                  }}
                >
                  {/* Front Side */}
                  <div
                    className={`absolute inset-0 w-full h-full rounded-sm border p-4 flex flex-col justify-between ${blockBgClass}`}
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-sm font-black uppercase tracking-wider ${frontTextHeaderClass}`}>
                        {monthName}
                      </span>
                      {hasPayout ? (
                        hasMaturity ? (
                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 bg-emerald-700/60 text-emerald-150 border border-emerald-600 rounded">
                            Maturity
                          </span>
                        ) : (
                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 bg-sky-950/40 text-sky-200 border border-sky-800/40 rounded">
                            Coupons
                          </span>
                        )
                      ) : (
                        <span className="text-[8px] font-bold uppercase text-slate-400 dark:text-slate-600">
                          Locked
                        </span>
                      )}
                    </div>

                    <div className="my-2.5">
                      {hasPayout ? (
                        <div className="space-y-1">
                          <span className="text-[8.5px] font-bold tracking-wider text-slate-300 dark:text-slate-450 block uppercase">
                            Releasing Net pay:
                          </span>
                          <span className="text-sm font-black font-mono text-white tracking-tight">
                            {formatUGX(totalMonthlyPayout)}
                          </span>
                        </div>
                      ) : (
                        <div className="text-center py-2">
                          <span className="text-[10px] font-bold italic text-slate-400 dark:text-slate-500">
                            Locked & Secure 🔒
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-white/10 dark:border-slate-800/25 pt-2 text-[9px]">
                      {hasPayout ? (
                        <>
                          <span className="font-extrabold text-[#E5A93B] uppercase tracking-wide text-[9.5px]">
                            {monthCashflows.length} {monthCashflows.length === 1 ? 'Payout' : 'Payouts'}
                          </span>
                          <span className="font-bold flex items-center gap-1 text-slate-300 hover:text-white animate-pulse">
                            Tap to Flip ⟲
                          </span>
                        </>
                      ) : (
                        <span className="text-[8.5px] font-semibold text-slate-400 dark:text-slate-605 mx-auto">
                          No scheduled payouts
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Back Side (Active details flipped) */}
                  {hasPayout && (
                    <div
                      className={`absolute inset-0 w-full h-full rounded-sm border p-3 flex flex-col justify-between ${blockBgClass}`}
                      style={{
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)'
                      }}
                    >
                      <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                        <span className="text-[10px] font-black uppercase text-[#E5A93B]">
                          {monthName} Clearing
                        </span>
                        <span className="text-[8px] font-mono font-bold text-slate-300">
                          {selectedGridYear} Calendar
                        </span>
                      </div>

                      {/* Small list of cashflow events */}
                      <div className="flex-grow my-2 overflow-y-auto pr-1 space-y-1.5 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                        {monthCashflows.map((cf, cIdx) => {
                          const bond = bonds.find(b => b.id === cf.bondId);
                          const bondIsin = bond?.isin || "UG11M...";
                          const brokerName = bond?.broker || "";
                          const dayLabel = cf.date.split('-')[2] || "";
                          const shortBondName = cf.bondName.replace(/Treasury Bond/gi, 'T-Bond');
                          return (
                            <div 
                              key={cIdx} 
                              className="bg-black/20 border border-white/5 rounded p-1.5 text-[9px] font-mono leading-relaxed"
                              onClick={(e) => {
                                // prevent closing panel when clicking inner items
                                e.stopPropagation();
                              }}
                            >
                              <div className="flex justify-between items-center gap-1 font-bold">
                                <span className="text-white truncate max-w-[105px]" title={cf.bondName}>
                                  Day {dayLabel} · {shortBondName}
                                </span>
                                <span className={`text-[8px] font-bold px-1 rounded ${cf.type === 'Maturity' ? 'bg-emerald-500/30 text-emerald-300 text-[8px]' : 'bg-slate-500/30 text-slate-300 text-[8px]'}`}>
                                  {cf.type === 'Maturity' ? 'MAT' : 'CUP'}
                                </span>
                              </div>
                              <div className="flex justify-between items-center text-[8.5px] text-slate-300 mt-0.5">
                                <span className="text-slate-400 font-semibold truncate max-w-[110px]" title={bondIsin + (brokerName ? ` · ${brokerName}` : '')}>
                                  {bondIsin}{brokerName ? ` · ${brokerName}` : ''}
                                </span>
                                <span className="text-refined-gold font-bold">+{formatUGX(cf.totalAmount)}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="border-t border-white/10 pt-1 flex items-center justify-between text-[8px] text-slate-300 font-bold">
                        <span>Tap to flip back</span>
                        <span>⟲</span>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </motion.div>

      </div>

      {/* Overlap Cash Flow Analyzer */}
      <OverlapCashFlowAnalyzer bonds={bonds} />

      {/* Ledger and Table List */}
      <div className="bg-card-gray dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-sm shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 id="subtitle-ledger-header" className="text-sm sm:text-[15px] font-bold text-nile-blue dark:text-refined-gold uppercase tracking-tight">Bond Cashflow Ledger</h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-semibold font-sans">Chronological cash inflows of interest and principal repayments</p>
          </div>
          
          {/* Filters tabs with Nile Blue background */}
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded gap-1 border border-slate-200 dark:border-slate-700 flex-wrap">
            <button
              onClick={() => setFilterType('upcoming-6m')}
              className={`text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider px-2 sm:px-3.5 py-1.5 rounded transition-all cursor-pointer ${filterType === 'upcoming-6m' ? 'bg-nile-blue dark:bg-refined-gold text-white dark:text-nile-blue shadow-xs' : 'text-slate-500 dark:text-slate-400 hover:text-nile-blue dark:hover:text-refined-gold hover:bg-slate-50 dark:hover:bg-slate-800'}`}
            >
              6 Months
            </button>
            <button
              onClick={() => setFilterType('upcoming-12m')}
              className={`text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider px-2 sm:px-3.5 py-1.5 rounded transition-all cursor-pointer ${filterType === 'upcoming-12m' ? 'bg-nile-blue dark:bg-refined-gold text-white dark:text-nile-blue shadow-xs' : 'text-slate-500 dark:text-slate-400 hover:text-nile-blue dark:hover:text-refined-gold hover:bg-slate-50 dark:hover:bg-slate-800'}`}
            >
              1 Year
            </button>
            <button
              onClick={() => setFilterType('upcoming')}
              className={`text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider px-2 sm:px-3.5 py-1.5 rounded transition-all cursor-pointer ${filterType === 'upcoming' ? 'bg-nile-blue dark:bg-refined-gold text-white dark:text-nile-blue shadow-xs' : 'text-slate-500 dark:text-slate-400 hover:text-nile-blue dark:hover:text-refined-gold hover:bg-slate-50 dark:hover:bg-slate-800'}`}
            >
              Upcoming
            </button>
            <button
              onClick={() => setFilterType('past')}
              className={`text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider px-2 sm:px-3.5 py-1.5 rounded transition-all cursor-pointer ${filterType === 'past' ? 'bg-nile-blue dark:bg-refined-gold text-white dark:text-nile-blue shadow-xs' : 'text-slate-500 dark:text-slate-400 hover:text-nile-blue dark:hover:text-refined-gold hover:bg-slate-50 dark:hover:bg-slate-800'}`}
            >
              Past Received
            </button>
            <button
              onClick={() => setFilterType('all')}
              className={`text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider px-2 sm:px-3.5 py-1.5 rounded transition-all cursor-pointer ${filterType === 'all' ? 'bg-nile-blue dark:bg-refined-gold text-white dark:text-nile-blue shadow-xs' : 'text-slate-500 dark:text-slate-400 hover:text-nile-blue dark:hover:text-refined-gold hover:bg-slate-50 dark:hover:bg-slate-800'}`}
            >
              All History
            </button>
          </div>
        </div>

        {filteredCashflows.length === 0 ? (
          <div className="p-12 text-center bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
            <Calendar className="h-10 w-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-600 dark:text-slate-350 font-sans">No scheduled cashflows meet the active filter.</p>
            <p className="text-xs text-slate-400 mt-1 font-semibold">Try changing filters or adding bonds with active maturities.</p>
          </div>
        ) : (
          <div className="overflow-x-auto w-full bg-white dark:bg-slate-900">
            <table className="w-full min-w-[950px] text-left text-sm" id="tbl-cashflow-ledger">
              <thead>
                <tr className="bg-slate-100/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 font-extrabold text-slate-500 dark:text-slate-400 text-[10px] tracking-widest uppercase font-sans">
                  <th className="px-5 py-3.5">Scheduled Date</th>
                  <th className="px-5 py-3.5">Type</th>
                  <th className="px-5 py-3.5">Associated Bond Asset</th>
                  <th className="px-5 py-3.5 text-right">Gross Coupon</th>
                  <th className="px-5 py-3.5 text-right">WHT (Taxed)</th>
                  <th className="px-5 py-3.5 text-right">Net Interest (Est.)</th>
                  <th className="px-5 py-3.5 text-right">Principal Refund</th>
                  <th className="px-5 py-3.5 text-right">Total Payout</th>
                  <th className="px-5 py-3.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredCashflows.map((cf, idx) => {
                  const itemKey = `${cf.bondId}-${cf.date}-${cf.type}-${idx}`;
                  const isRedemption = cf.type === 'Maturity';
                  return (
                    <tr key={itemKey} id={`cashflow-row-${cf.bondId}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-all font-mono text-slate-700 dark:text-slate-300">
                      <td className="px-5 py-4 font-bold text-nile-blue dark:text-slate-200 text-sm">
                        {cf.date}
                      </td>
                      <td className="px-5 py-4 font-sans">
                        <span className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded border ${isRedemption ? 'bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-400 border-amber-200 dark:border-amber-900/40' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-350 border-slate-200 dark:border-slate-700'}`}>
                          {isRedemption ? 'Principal Redemption' : 'Semi-Annual Coupon'}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-sans font-bold text-slate-700 dark:text-slate-300 max-w-xs truncate">
                        <div>{cf.bondName}</div>
                        {(() => {
                          const bond = bonds.find(b => b.id === cf.bondId);
                          return bond?.broker ? (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5 flex items-center gap-1">
                              <span className="text-slate-400 font-medium">Bank:</span>
                              <span className="text-slate-700 dark:text-slate-300 font-mono text-[9px] bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded-sm">{bond.broker}</span>
                            </div>
                          ) : null;
                        })()}
                      </td>
                      <td className="px-5 py-4 text-right text-slate-500 dark:text-slate-400">
                        {formatUGX(cf.grossAmount)}
                      </td>
                      <td className="px-5 py-4 text-right text-red-500 font-semibold">
                        -{cf.whtAmount > 0 ? formatUGX(cf.whtAmount) : '—'}
                      </td>
                      <td className="px-5 py-4 text-right text-emerald-600 dark:text-emerald-450 font-extrabold">
                        {cf.netAmount > 0 ? formatUGX(cf.netAmount) : '—'}
                      </td>
                      <td className="px-5 py-4 text-right text-emerald-600 dark:text-emerald-450 font-extrabold">
                        {cf.principalAmount > 0 ? formatUGX(cf.principalAmount) : '—'}
                      </td>
                      <td className="px-5 py-4 text-right text-nile-blue dark:text-refined-gold font-black font-mono">
                        {formatUGX(cf.totalAmount)}
                      </td>
                      <td className="px-5 py-4 text-center font-sans">
                        {cf.status === 'past' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded border border-emerald-100 dark:border-emerald-900/40 uppercase">
                            Paid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/20 px-2 py-0.5 rounded border border-amber-100 dark:border-amber-900/40 uppercase">
                            <Clock className="h-3 w-3 animate-pulse" /> Pending
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
