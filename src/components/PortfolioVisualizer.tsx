import React, { useState } from 'react';
import { Bond } from '../types';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, AreaChart, Area, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { formatUGX } from '../utils/bondMath';
import { PieChart as PieIcon, Coins, TrendingUp, Calendar, Info, Sparkles, Check, Percent, Plus } from 'lucide-react';

interface PortfolioVisualizerProps {
  bonds: Bond[];
  onAddBond?: (bond: Bond) => void;
}

const COLORS = [
  '#0E2F44', // Nile Blue
  '#E5A93B', // Refined Gold
  '#10B981', // Emerald green
  '#06B6D4', // Cyan
  '#6366F1', // Indigo
  '#8B5CF6', // Purple
  '#F43F5E'  // Rose
];

export function PortfolioVisualizer({ bonds, onAddBond }: PortfolioVisualizerProps) {
  // Navigation & slider states for NAV Projection
  const [projectionYears, setProjectionYears] = useState<number>(5);
  const [reinvestCoupons, setReinvestCoupons] = useState<boolean>(true);
  const [customYearsInput, setCustomYearsInput] = useState<string>('15');
  const [allocationType, setAllocationType] = useState<'bond' | 'bank'>('bond');
  
  // Total Portfolio Face Value
  const totalValue = bonds.reduce((sum, b) => sum + b.faceValue, 0);

  // Aggregate data for Concentration Pie Chart (Individual Bonds)
  const pieData = bonds.map((bond) => ({
    name: bond.name.length > 25 ? `${bond.name.slice(0, 25)}...` : bond.name,
    value: bond.faceValue,
    isin: bond.isin || 'N/A'
  }));

  // Aggregate data for Bank-level allocation Pie Chart
  const bankPieData = React.useMemo(() => {
    const groups: { [name: string]: { value: number; count: number } } = {};
    bonds.forEach(bond => {
      const bankName = bond.broker?.trim() || 'Unassigned';
      if (!groups[bankName]) {
        groups[bankName] = { value: 0, count: 0 };
      }
      groups[bankName].value += bond.faceValue;
      groups[bankName].count += 1;
    });
    return Object.entries(groups).map(([name, data]) => ({
      name,
      value: data.value,
      count: data.count
    })).sort((a, b) => b.value - a.value);
  }, [bonds]);

  // Calculate annual net coupons across active holdings
  const annualNetCoupons = bonds.reduce((sum, bond) => {
    // Semi-annual coupon net factored for annual calculation
    const grossCoupon = bond.faceValue * (bond.couponRate / 100);
    const wht = (grossCoupon * bond.whtRate) / 100;
    return sum + (grossCoupon - wht);
  }, 0);

  // Exact weighted net interest/yield calculation based on each bond's actual tax rate and face value weighting
  const weightedNetYield = totalValue > 0
    ? bonds.reduce((sum, b) => {
        const tYield = b.tradedYield !== undefined && b.tradedYield !== null ? b.tradedYield : b.couponRate;
        const netYield = tYield * (1 - b.whtRate / 100);
        return sum + (netYield * b.faceValue);
      }, 0) / totalValue
    : 14.28;

  // Weighted average coupon rate of portfolio
  const weightedCouponRate = totalValue > 0
    ? bonds.reduce((sum, b) => sum + (b.faceValue * b.couponRate), 0) / totalValue
    : 14;

  // Custom tooltips
  const CustomPieTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const pct = totalValue > 0 ? ((data.value / totalValue) * 100).toFixed(1) : '0';
      return (
        <div className="bg-nile-blue text-white p-3 rounded-sm border border-[#1A415C] text-xs shadow-md font-mono">
          <p className="font-bold font-sans text-refined-gold mb-1">{data.name}</p>
          {data.isin && <p className="text-slate-300">ISIN: {data.isin}</p>}
          {data.count !== undefined && <p className="text-slate-300">Bonds: {data.count}</p>}
          <p className="text-slate-200 mt-1">Value: {formatUGX(data.value)}</p>
          <p className="text-emerald-400 font-bold">Allocation: {pct}%</p>
        </div>
      );
    }
    return null;
  };

  const CustomNAVTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-nile-blue text-white p-3 rounded-sm border border-[#1A415C] text-xs shadow-md font-mono space-y-1">
          <p className="font-bold font-sans text-refined-gold border-b border-white/15 pb-1 select-none">Year {data.year} Projection</p>
          <p className="text-slate-300">Total Face Value: <span className="text-white font-bold">{formatUGX(data.capital)}</span></p>
          <p className="text-emerald-400">Coupon Cash: <span className="font-bold">+{formatUGX(data.coupons)}</span></p>
          <p className="text-white font-extrabold border-t border-white/10 pt-1 mt-1 text-[13px]">
            Total Asset Value: <span className="text-refined-gold">{formatUGX(data.nav)}</span>
          </p>
        </div>
      );
    }
    return null;
  };

  // Generate projections year-by-year from Yr 0 to projectionYears
  const projectionData = Array.from({ length: projectionYears + 1 }, (_, index) => {
    const year = index;
    let accumulatedCoupons = 0;

    const r = weightedNetYield / 100;

    if (reinvestCoupons) {
      if (year > 0) {
        if (r > 0) {
          accumulatedCoupons = annualNetCoupons * ((Math.pow(1 + r, year) - 1) / r);
        } else {
          accumulatedCoupons = annualNetCoupons * year;
        }
      }
    } else {
      accumulatedCoupons = annualNetCoupons * year;
    }

    const roundedCoupons = Math.round(accumulatedCoupons);

    return {
      yearLabel: `Year ${year}`,
      year: year,
      capital: totalValue,
      coupons: roundedCoupons,
      nav: totalValue + roundedCoupons,
    };
  });

  const finalProjectedNAV = projectionData[projectionData.length - 1]?.nav || totalValue;
  const finalCouponsYield = projectionData[projectionData.length - 1]?.coupons || 0;

  const handleCustomYearsChange = (val: string) => {
    setCustomYearsInput(val);
    const parsed = parseInt(val, 10);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 100) {
      setProjectionYears(parsed);
    }
  };

  if (bonds.length === 0) {
    return (
      <div id="portfolio-allocation-section" className="scroll-mt-[150px] md:scroll-mt-[130px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm p-6 sm:p-8 shadow-xs h-full flex flex-col justify-center items-center text-center">
        <Coins className="h-10 w-10 text-slate-300 dark:text-slate-700 mb-2.5" />
        <h3 className="text-sm font-bold text-nile-blue dark:text-refined-gold uppercase tracking-tight">Portfolio Allocation</h3>
        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 max-w-xs mt-1">No active holdings detected</p>
        <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 max-w-md font-medium mb-6">
          Please add Ugandan treasury bonds to generate concentration insights and Total Asset Value projections.
        </p>

        {/* Action buttons */}
        <div className="flex justify-center mb-6 w-full max-w-xs">
          <button
            onClick={() => {
              const elem = document.getElementById('add-bond-form-container');
              elem?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-300 dark:border-slate-700 hover:border-refined-gold text-xs font-bold text-nile-blue dark:text-refined-gold uppercase rounded-sm transition-all cursor-pointer shadow-xs"
          >
            <Plus className="h-3.5 w-3.5 text-refined-gold" /> Add New Bond Holding
          </button>
        </div>
      </div>
    );
  }

  return (
    <div id="portfolio-allocation-section" className="scroll-mt-[150px] md:scroll-mt-[130px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm p-4 sm:p-6 shadow-xs space-y-6">
      
      {/* Grid Layout Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        
        {/* Left Column: Portfolio Allocation (Pie Chart + List) */}
        <div className="lg:col-span-5 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-100 dark:border-slate-800 pb-6 lg:pb-0 lg:pr-8">
          <div>
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-[#0E2F44] dark:bg-slate-805 text-[#E5A93B] rounded-sm">
                  <PieIcon className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-nile-blue dark:text-refined-gold uppercase tracking-tight">Portfolio Allocation</h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold font-sans">Asset concentration and density distribution</p>
                </div>
              </div>

              {/* Toggle Selector */}
              <div className="flex bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded p-0.5 shadow-2xs">
                <button
                  onClick={() => setAllocationType('bond')}
                  className={`px-2 py-0.5 text-[9px] font-bold uppercase transition-all rounded-xs cursor-pointer ${
                    allocationType === 'bond'
                      ? 'bg-[#0E2F44] dark:bg-refined-gold text-white dark:text-nile-blue'
                      : 'text-slate-600 dark:text-slate-400 hover:text-nile-blue dark:hover:text-refined-gold'
                  }`}
                >
                  By Bond
                </button>
                <button
                  onClick={() => setAllocationType('bank')}
                  className={`px-2 py-0.5 text-[9px] font-bold uppercase transition-all rounded-xs cursor-pointer ${
                    allocationType === 'bank'
                      ? 'bg-[#0E2F44] dark:bg-refined-gold text-white dark:text-nile-blue'
                      : 'text-slate-600 dark:text-slate-400 hover:text-nile-blue dark:hover:text-refined-gold'
                  }`}
                >
                  By Bank
                </button>
              </div>
            </div>

            <div className="h-48 w-full flex justify-center mb-4">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={allocationType === 'bond' ? pieData : bankPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {(allocationType === 'bond' ? pieData : bankPieData).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="#fff" strokeWidth={1.5} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomPieTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="max-h-48 overflow-y-auto pr-1">
            {allocationType === 'bond' ? (
              <ul className="space-y-1.5 text-[11px] font-sans">
                {bonds.map((bond, idx) => {
                  const pct = totalValue > 0 ? ((bond.faceValue / totalValue) * 100).toFixed(1) : '0';
                  return (
                    <li key={bond.id} className="flex items-center justify-between p-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded border border-transparent hover:border-slate-100 dark:hover:border-slate-800 transition-colors">
                      <div className="flex items-center gap-2 truncate pr-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></span>
                        <div className="truncate">
                          <span className="font-bold text-nile-blue dark:text-slate-200 truncate block" title={bond.name}>{bond.name}</span>
                          {bond.broker && (
                            <span className="text-[9px] text-slate-400 dark:text-slate-500 font-mono font-medium block mt-0.5">
                              {bond.broker}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono font-bold text-slate-700 dark:text-slate-300">
                        {pct}% <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">({(bond.faceValue / 1000000).toFixed(1)}M)</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul className="space-y-1.5 text-[11px] font-sans">
                {bankPieData.map((group, idx) => {
                  const pct = totalValue > 0 ? ((group.value / totalValue) * 100).toFixed(1) : '0';
                  return (
                    <li key={group.name} className="flex items-center justify-between p-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded border border-transparent hover:border-slate-100 dark:hover:border-slate-800 transition-colors">
                      <div className="flex items-center gap-2 truncate pr-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></span>
                        <div>
                          <span className="font-bold text-nile-blue dark:text-slate-200 truncate block">{group.name}</span>
                          <span className="text-[9px] text-slate-400 dark:text-slate-500 font-semibold block mt-0.5">
                            {group.count} {group.count === 1 ? 'bond' : 'bonds'} registered
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono font-bold text-slate-700 dark:text-slate-300">
                        {pct}% <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">({(group.value / 1000000).toFixed(1)}M)</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Right Column: Net Asset Value Over Years Projection */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
          
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-emerald-50 dark:bg-emerald-950/25 text-emerald-700 dark:text-emerald-400 rounded-sm">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-nile-blue dark:text-refined-gold uppercase tracking-tight">TOTAL ASSET VALUE OVER YEARS</h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold font-sans">Projected total asset value over customizable years, compounding using Net YTM.</p>
              </div>
            </div>
          </div>

          {/* Controls Block */}
          <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 rounded-sm p-3.5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Preset Years Selection & Rate Basis Badge */}
              <div className="flex items-center gap-3.5 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 select-none">Period:</span>
                  <div className="flex bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded p-0.5 shadow-2xs">
                    {[1, 5, 10].map((yr) => (
                      <button
                        key={yr}
                        onClick={() => {
                          setProjectionYears(yr);
                        }}
                        className={`px-2.5 py-1 text-[10px] font-bold uppercase transition-all rounded-xs cursor-pointer ${
                          projectionYears === yr
                            ? 'bg-nile-blue dark:bg-refined-gold text-white dark:text-nile-blue'
                            : 'text-slate-600 dark:text-slate-300 hover:text-nile-blue dark:hover:text-refined-gold hover:bg-slate-50 dark:hover:bg-slate-750'
                        }`}
                      >
                        {yr} Yr
                      </button>
                    ))}
                    <button
                      onClick={() => {
                        let val = parseInt(customYearsInput, 10) || 15;
                        if ([1, 5, 10].includes(val)) {
                          val = 15;
                          setCustomYearsInput('15');
                        }
                        setProjectionYears(val);
                      }}
                      className={`px-2.5 py-1 text-[10px] font-bold uppercase transition-all rounded-xs cursor-pointer ${
                        ![1, 5, 10].includes(projectionYears)
                          ? 'bg-nile-blue dark:bg-refined-gold text-white dark:text-nile-blue'
                          : 'text-slate-600 dark:text-slate-300 hover:text-nile-blue dark:hover:text-refined-gold hover:bg-slate-50 dark:hover:bg-slate-750'
                      }`}
                    >
                      Custom
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 select-none">Rate Basis:</span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-450 border border-amber-200 dark:border-amber-800/60">
                    Net YTM {weightedNetYield.toFixed(2)}%
                  </span>
                </div>
              </div>

              {/* Toggle Reinvestment */}
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={reinvestCoupons}
                  onChange={(e) => setReinvestCoupons(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="relative w-8 h-4 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600"></div>
                <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-tight flex items-center gap-1">
                  Reinvest Coupons
                  <Sparkles className="h-3 w-3 text-emerald-600 animate-pulse" />
                </span>
              </label>
            </div>

            {/* Custom Years Input Area */}
            {![1, 5, 10].includes(projectionYears) && (
              <div className="flex items-center gap-3 bg-white dark:bg-slate-950/45 border border-slate-200 dark:border-slate-800 rounded p-2 text-xs">
                <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">Years</span>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={projectionYears}
                  onChange={(e) => handleCustomYearsChange(e.target.value)}
                  className="flex-grow accent-refined-gold h-1.5 bg-slate-150 dark:bg-slate-800 rounded"
                />
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={customYearsInput}
                  onChange={(e) => handleCustomYearsChange(e.target.value)}
                  className="w-14 font-mono font-bold text-center border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded p-1 text-slate-800 dark:text-slate-100 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Quick Metrics & Projection Chart */}
          <div className="space-y-4">
            
            {/* Value comparison metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/10 p-2.5 rounded-sm">
                <span className="text-[8px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">TOTAL FACE VALUE</span>
                <p className="text-[12.5px] font-bold text-nile-blue dark:text-slate-100 font-mono mt-0.5">{formatUGX(totalValue)}</p>
              </div>
              <div className="border border-emerald-100 dark:border-emerald-900/30 bg-emerald-50/20 dark:bg-emerald-950/10 p-2.5 rounded-sm">
                <span className="text-[8px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-500">Projected Coupons Yield</span>
                <p className="text-[12.5px] font-bold text-emerald-700 dark:text-emerald-400 font-mono mt-0.5">+{formatUGX(finalCouponsYield)}</p>
              </div>
              <div className="border border-refined-gold/45 dark:border-refined-gold/20 bg-amber-50/30 dark:bg-amber-950/10 p-2.5 rounded-sm">
                <span className="text-[8px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-550">PROJECTED TOTAL ASSET VALUE ({projectionYears} Yrs)</span>
                <p className="text-[12.5px] font-bold text-nile-blue dark:text-refined-gold font-mono mt-0.5">{formatUGX(finalProjectedNAV)}</p>
              </div>
            </div>

            {/* Recharts Area Chart for cumulative growth */}
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={projectionData}
                  margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorCapital" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0E2F44" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#0E2F44" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorCoupons" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" className="opacity-30 dark:opacity-5" />
                  <XAxis 
                    dataKey="yearLabel" 
                    tick={{ fontSize: 9, fill: '#64748b', fontWeight: 'semibold' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                  />
                  <YAxis 
                    tickFormatter={(val) => `${(val / 1000000).toFixed(0)}M`}
                    tick={{ fontSize: 9, fill: '#64748b', fontFamily: 'monospace' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                  />
                  <Tooltip content={<CustomNAVTooltip />} />
                  <Area 
                    type="monotone" 
                    dataKey="capital" 
                    stackId="1" 
                    stroke="#0E2F44" 
                    fillOpacity={1} 
                    fill="url(#colorCapital)" 
                    name="Capital"
                  />
                  <Area 
                    type="monotone" 
                    dataKey="coupons" 
                    stackId="2" 
                    stroke="#10B981" 
                    fillOpacity={1} 
                    fill="url(#colorCoupons)" 
                    name="Coupons Yield"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}
