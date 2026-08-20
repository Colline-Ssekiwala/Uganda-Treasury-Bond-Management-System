import React, { Fragment, useMemo } from 'react';
import { PortfolioSummary, Bond } from '../types';
import { formatUGX } from '../utils/bondMath';
import { Wallet, Landmark, Scale, ArrowUpRight, Filter, PieChart } from 'lucide-react';
import { motion } from 'motion/react';

interface DashboardStatsProps {
  summary: PortfolioSummary;
  todayStr: string;
  bonds: Bond[];
  selectedBroker: string;
  onSelectedBrokerChange: (broker: string) => void;
}

export function DashboardStats({ 
  summary, 
  todayStr, 
  bonds, 
  selectedBroker, 
  onSelectedBrokerChange 
}: DashboardStatsProps) {
  // Extract unique brokers list
  const uniqueBrokers = useMemo(() => {
    return Array.from(new Set(bonds.map(b => b.broker?.trim()).filter(Boolean))) as string[];
  }, [bonds]);

  // Group bonds by broker
  const brokerGroups = useMemo(() => {
    const groups: { [brokerName: string]: { bondsCount: number; totalFaceValue: number; totalCost: number; totalAnnualCouponNet: number } } = {};
    
    bonds.forEach(bond => {
      const brokerName = bond.broker?.trim() || 'Unassigned';
      if (!groups[brokerName]) {
        groups[brokerName] = {
          bondsCount: 0,
          totalFaceValue: 0,
          totalCost: 0,
          totalAnnualCouponNet: 0
        };
      }
      
      const g = groups[brokerName];
      g.bondsCount += 1;
      g.totalFaceValue += bond.faceValue;
      g.totalCost += bond.purchaseCost;
      
      // Calculate Net annual coupon estimation
      const whtMultiplier = (100 - bond.whtRate) / 100;
      const annualCouponNet = bond.faceValue * (bond.couponRate / 100) * whtMultiplier;
      g.totalAnnualCouponNet += annualCouponNet;
    });
    
    return Object.entries(groups).map(([name, data]) => ({
      name,
      ...data
    })).sort((a, b) => b.totalFaceValue - a.totalFaceValue);
  }, [bonds]);
  const nextCashflows = summary.nextCashflows && summary.nextCashflows.length > 0
    ? summary.nextCashflows
    : (summary.nextCashflow ? [summary.nextCashflow] : []);

  const totalNetPayout = nextCashflows.reduce((sum, cf) => sum + cf.totalAmount, 0);

  // Calculate days to next cashflow
  let daysToNext = 0;
  if (nextCashflows.length > 0) {
    const today = new Date(todayStr);
    const nextDate = new Date(nextCashflows[0].date);
    const diffTime = nextDate.getTime() - today.getTime();
    daysToNext = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  }

  // Render upcoming bond names compactly with styled plus signs, e.g., "15 Year Bond + 20 Year Bond"
  const renderUpcomingBondNames = () => {
    if (nextCashflows.length === 0) return null;
    
    const parsedYears = nextCashflows.map((cf) => {
      const name = cf.bondName.trim();
      
      // 1. Matches patterns like "20-Year", "20 Year", "20yr", "20 year", "20-yr", "20Y", etc.
      const yearMatch = name.match(/\b(\d+)\s*-?\s*(?:year|yr|y)\b/i);
      if (yearMatch) {
        return { year: yearMatch[1], original: name, hasNum: true };
      }
      
      // 2. Fallback to common Ugandan bond tenors as standalone words
      const tenorMatch = name.match(/\b(2|3|5|10|15|20|25|30)\b/);
      if (tenorMatch) {
        return { year: tenorMatch[1], original: name, hasNum: true };
      }
      
      // 3. Match any standalone number that isn't a 4-digit year (like 2021 or 2023)
      const anyNumMatch = name.match(/\b(\d+)\b/);
      if (anyNumMatch && anyNumMatch[1].length !== 4) {
        return { year: anyNumMatch[1], original: name, hasNum: true };
      }
      
      return { year: name, original: name, hasNum: false };
    });

    const allHaveNumbers = parsedYears.every(item => item.hasNum);
    
    if (allHaveNumbers) {
      const uniqueYears = Array.from(new Set(parsedYears.map(item => item.year)));
      return (
        <span className="inline-flex items-center gap-1.5 flex-wrap">
          {uniqueYears.map((year, idx) => (
            <Fragment key={year}>
              {idx > 0 && (
                <span className="text-refined-gold font-extrabold px-1 font-sans">+</span>
              )}
              <span>{year} Year Bond</span>
            </Fragment>
          ))}
        </span>
      );
    } else {
      const uniqueNames = Array.from(new Set(parsedYears.map(item => item.original)));
      return (
        <span className="inline-flex items-center gap-1.5 flex-wrap">
          {uniqueNames.map((name, idx) => (
            <Fragment key={name}>
              {idx > 0 && (
                <span className="text-refined-gold font-extrabold px-1 font-sans">+</span>
              )}
              <span>{name}</span>
            </Fragment>
          ))}
        </span>
      );
    }
  };

  const statItems = [
    {
      id: "stat-total-face-value",
      name: 'Total Face Value',
      value: formatUGX(summary.totalFaceValue),
      icon: Wallet,
      borderStyle: 'border-l-4 border-refined-gold',
      iconStyle: 'text-nile-blue',
      valueStyle: 'text-nile-blue',
      description: '',
      isCustom: false,
      averageCouponRate: 0,
      averageTradedYield: 0,
    },
    {
      id: "stat-total-cost",
      name: 'Total Purchase Cost',
      value: formatUGX(summary.totalCost),
      icon: ArrowUpRight,
      borderStyle: 'border-l-4 border-slate-300',
      iconStyle: 'text-slate-400',
      valueStyle: 'text-slate-700',
      description: '',
      isCustom: false,
      averageCouponRate: 0,
      averageTradedYield: 0,
    },
    {
      id: "stat-annual-coupon-net",
      name: 'Annual Net Coupon (Est.)',
      value: formatUGX(summary.totalAnnualCouponNet),
      icon: Landmark,
      borderStyle: 'border-l-4 border-emerald-500',
      iconStyle: 'text-emerald-500',
      valueStyle: 'text-emerald-600', // Positive yields in Emerald green
      description: '',
      isCustom: false,
      averageCouponRate: 0,
      averageTradedYield: 0,
    },
    {
      id: "stat-average-coupon-rate",
      name: 'Avg. Coupon & Yield (YTM)',
      value: `${summary.averageCouponRate.toFixed(2)}% / ${summary.averageTradedYield.toFixed(2)}%`,
      icon: Scale,
      borderStyle: 'border-l-4 border-refined-gold',
      iconStyle: 'text-refined-gold',
      valueStyle: 'text-nile-blue',
      description: '',
      isCustom: true,
      averageCouponRate: summary.averageCouponRate,
      averageTradedYield: summary.averageTradedYield,
    },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05,
      }
    }
  } as const;

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { 
      opacity: 1, 
      y: 0,
      transition: {
        type: 'spring' as const,
        stiffness: 110,
        damping: 15
      }
    }
  } as const;

  return (
    <div className="space-y-6 mb-6">
      {/* Dynamic Filter bar for Settlement Bank */}
      <div className="bg-white dark:bg-slate-900/90 backdrop-blur-xs border border-slate-200 dark:border-slate-800 rounded-sm p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-refined-gold/10 text-refined-gold rounded-sm shrink-0">
            <Filter className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-nile-blue dark:text-slate-200 uppercase tracking-wider">Dashboard Filter</h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-sans font-medium">Filter all portfolio statistics dynamically by Settlement Bank</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 font-sans">Settlement Bank:</span>
          <select
            id="select-broker-filter"
            value={selectedBroker}
            onChange={(e) => onSelectedBrokerChange(e.target.value)}
            className="text-xs bg-slate-50 dark:bg-slate-850 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-sm py-2 px-3 focus:outline-none focus:border-refined-gold font-bold transition-colors cursor-pointer min-w-[180px]"
          >
            <option value="all">All Banks / Brokers</option>
            {uniqueBrokers.map(b => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Primary Statistics Grid */}
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {statItems.map((item) => (
          <motion.div 
            variants={itemVariants}
            key={item.id} 
            id={item.id} 
            className={`bg-card-gray dark:bg-slate-900/40 ${item.borderStyle} border border-slate-200 dark:border-slate-800 rounded-sm p-4 sm:p-5 shadow-xs transition-all hover:bg-white dark:hover:bg-slate-900 hover:shadow-md hover:-translate-y-0.5 duration-250`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-extrabold">{item.name}</span>
              <div className={`p-1 ${item.iconStyle} dark:text-refined-gold`}>
                <item.icon className="h-4 w-4" />
              </div>
            </div>
            {item.isCustom ? (
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xl font-mono font-bold tracking-tight text-refined-gold">
                  {item.averageCouponRate.toFixed(2)}%
                </span>
                <span className="text-slate-300 dark:text-slate-700 font-medium text-sm font-sans">/</span>
                <span className="text-xl font-mono font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                  {item.averageTradedYield.toFixed(2)}%
                </span>
              </div>
            ) : (
              <div className={`text-xl font-mono font-bold tracking-tight ${item.valueStyle} dark:text-slate-100`}>
                {item.value}
              </div>
            )}
            {item.description && (
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold font-sans mt-1">{item.description}</p>
            )}
          </motion.div>
        ))}

        {/* Hero Stat: Next Cashflow */}
        {nextCashflows.length > 0 && (
          <motion.div variants={itemVariants} className="md:col-span-2 lg:col-span-4">
            {/* Desktop/Tablet version */}
            <div id="stat-hero-next-cashflow-desktop" className="hidden md:flex bg-card-gray dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-sm p-5 sm:p-6 md:p-7 lg:p-8 shadow-xs flex-col md:flex-row md:items-center md:justify-between gap-6 transition-all hover:shadow-md duration-250">
              <div className="space-y-5 sm:space-y-6 flex-1">
                <div className="flex items-center gap-3 mb-1.5 flex-wrap">
                  <span className="bg-gradient-to-br from-[#0E2F44] to-[#123B54] text-white border border-[#1A415C]/50 text-[9px] font-black px-2.5 py-1 rounded-sm uppercase tracking-widest shadow-xs">
                    {nextCashflows.length > 1 ? "Upcoming Coupon Redemptions (Co-occurring)" : "Upcoming Coupon Redemption"}
                  </span>
                  <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-sm border bg-emerald-500/10 dark:bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 dark:border-emerald-500/15 animate-pulse">
                    {nextCashflows[0].date} ({daysToNext} days remaining)
                  </span>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <h3 className="text-md sm:text-base md:text-lg font-bold text-nile-blue dark:text-refined-gold tracking-tight">
                      {renderUpcomingBondNames()}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 max-w-2xl mt-2 sm:mt-2.5 leading-relaxed sm:leading-loose">
                      Payout Category: <strong className="text-nile-blue dark:text-amber-200 uppercase tracking-widest text-[10px]">
                        {Array.from(new Set(nextCashflows.map((cf) => cf.type))).join(" & ")}
                      </strong> • 
                      Gross: <span className="font-mono text-slate-700 dark:text-slate-300 font-semibold">
                        {formatUGX(nextCashflows.reduce((sum, cf) => sum + cf.grossAmount, 0))}
                      </span>
                      <span className="md:block md:mt-1.5 lg:inline lg:mt-0">
                        <span className="inline md:hidden lg:inline"> • </span>
                        Withholding Tax: <span className="font-mono text-red-500 dark:text-red-400 font-semibold">
                          -{formatUGX(nextCashflows.reduce((sum, cf) => sum + cf.whtAmount, 0))}
                        </span>
                      </span>
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="flex flex-row items-end justify-between md:justify-start gap-4 pt-4 md:pt-0 font-mono">
                <div className="text-left md:text-right">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-sans font-extrabold tracking-widest mb-1">
                    Net Coupon Expected
                  </span>
                  <span className="text-2xl md:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight font-mono">
                    {formatUGX(totalNetPayout)}
                  </span>
                </div>
              </div>
            </div>

            {/* Mobile-Only Version (Screenshot Style) */}
            <div id="stat-hero-next-cashflow-mobile" className="block md:hidden bg-card-gray dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-sm overflow-hidden shadow-xs">
              {/* Header Block */}
              <div className="bg-gradient-to-br from-[#0E2F44] to-[#123B54] border-b border-[#1A415C]/50 px-5 py-4 flex items-center justify-between">
                <span className="text-[10px] sm:text-[11px] uppercase font-extrabold tracking-widest text-slate-100">
                  Upcoming Coupon Redemption
                </span>
                <span className="bg-white/10 dark:bg-slate-800 text-white text-[11px] px-3 py-1 rounded-full font-bold">
                  {daysToNext} days
                </span>
              </div>

              {/* Card Body */}
              <div className="p-5 space-y-4 text-left">
                {/* Date & Category Pill Row */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight font-mono">
                    {nextCashflows[0].date}
                  </span>
                  <div className="bg-emerald-600 dark:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-sm flex items-center gap-2 w-fit shadow-sm">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 dark:bg-emerald-200 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                    </span>
                    {nextCashflows.length > 1 ? "Co-occurring Coupon" : "Coupon Payout"}
                  </div>
                </div>

                {/* Bond Name Label */}
                <h3 className="text-base font-bold text-nile-blue dark:text-refined-gold tracking-tight leading-snug">
                  {renderUpcomingBondNames()}
                </h3>

                <div className="border-t border-slate-100 dark:border-slate-800/80 my-3"></div>

                {/* financial details */}
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400 font-semibold text-xs sm:text-sm">Gross payout</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      {formatUGX(nextCashflows.reduce((sum, cf) => sum + cf.grossAmount, 0))}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-rose-600 dark:text-rose-400">
                    <span className="font-semibold text-xs sm:text-sm">
                      Withholding tax
                    </span>
                    <span className="font-mono font-bold">
                      -{formatUGX(nextCashflows.reduce((sum, cf) => sum + cf.whtAmount, 0))}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800/80 my-3"></div>

                {/* net expected */}
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-widest block">
                    Net Coupon Expected
                  </span>
                  <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight font-mono">
                    {formatUGX(totalNetPayout)}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </motion.div>

      {/* Grouped Analytics: Settlement Bank Holdings Breakdown */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-2.5 mb-4 border-b border-slate-100 dark:border-slate-800/60 pb-3">
          <PieChart className="h-5 w-5 text-refined-gold shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-nile-blue dark:text-slate-200 tracking-tight">Holdings Summary by Settlement Bank</h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-sans font-medium">Aggregated allocations and yield streams grouped by depository institution</p>
          </div>
        </div>

        {brokerGroups.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3">Settlement Institution</th>
                  <th className="py-2.5 px-3 text-center">Bonds Held</th>
                  <th className="py-2.5 px-3 text-right">Total Face Value (UGX)</th>
                  <th className="py-2.5 px-3 text-right">Total Purchase Cost (UGX)</th>
                  <th className="py-2.5 px-3 text-right text-emerald-600 dark:text-emerald-400">Annual Net Payout (Est.)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                {brokerGroups.map((bg) => (
                  <tr 
                    key={bg.name} 
                    className={`hover:bg-slate-50/50 dark:hover:bg-slate-850/30 transition-colors ${selectedBroker !== 'all' && selectedBroker.toLowerCase() === bg.name.toLowerCase() ? 'bg-refined-gold/5 dark:bg-refined-gold/5 font-semibold' : ''}`}
                  >
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <Landmark className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                        <span>{bg.name}</span>
                        {bg.name === 'Unassigned' && (
                          <span className="text-[8px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded font-bold uppercase tracking-widest">
                            Draft
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-600 dark:text-slate-400">
                      {bg.bondsCount}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                      {formatUGX(bg.totalFaceValue)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-slate-500 dark:text-slate-400">
                      {formatUGX(bg.totalCost)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {formatUGX(bg.totalAnnualCouponNet)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-6 text-slate-400 dark:text-slate-500 italic text-xs font-medium">
            No depository brokers or settlement banks registered yet. Add a settlement institution to your bond holdings to generate aggregated group statistics.
          </div>
        )}
      </div>
    </div>
  );
}
