import React, { useState, useEffect } from 'react';
import { Bond } from '../types';
import { calculateWhtRate, formatUGX, generateBondCashflows } from '../utils/bondMath';
import { Plus, Trash2, Landmark, Sparkles, Loader2, Check, AlertTriangle, TrendingUp, RefreshCw, Pencil, X, MoreVertical } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { DataService, InflationRecord } from '../utils/DataService';
import { motion, AnimatePresence } from 'motion/react';

interface BondsListProps {
  bonds: Bond[];
  onAddBond: (bond: Bond) => void;
  onRemoveBond: (id: string) => void;
  onUpdateFaceValue?: (id: string, newFaceValue: number) => void;
  onUpdatePurchaseCost?: (id: string, newPurchaseCost: number) => void;
  onUpdateTradedYield?: (id: string, newTradedYield: number) => void;
  onUpdateName?: (id: string, newName: string) => void;
  onUpdateBond?: (id: string, updatedFields: Partial<Bond>) => void;
}

export function BondsList({ bonds, onAddBond, onRemoveBond, onUpdateFaceValue, onUpdatePurchaseCost, onUpdateTradedYield, onUpdateName, onUpdateBond }: BondsListProps) {
  // Real-Time Inflation state
  const [inflationData, setInflationData] = useState<InflationRecord[]>([]);
  const [inflationUpdated, setInflationUpdated] = useState<string>('');
  const [isInflationLoading, setIsInflationLoading] = useState<boolean>(true);
  const [inflationError, setInflationError] = useState<string | null>(null);

  const loadTEWidget = () => {
    const scriptId = 'trading-economics-widget-script';
    const existingScript = document.getElementById(scriptId);
    if (existingScript) {
      existingScript.remove();
    }

    const script = document.createElement('script');
    script.id = scriptId;
    script.src = 'https://embed.tradingeconomics.com/widget.js';
    script.async = true;
    document.body.appendChild(script);
  };

  const fetchInflation = async (force = false) => {
    setIsInflationLoading(true);
    setInflationError(null);
    try {
      const res = await DataService.fetchInflationData(force);
      setInflationData(res.data);
      setInflationUpdated(res.lastUpdated);
      if (force) {
        loadTEWidget();
      }
    } catch (err: any) {
      setInflationError(err?.message || 'Failed to load inflation metrics');
      console.error('Inflation fetch error:', err);
    } finally {
      setIsInflationLoading(false);
    }
  };

  useEffect(() => {
    fetchInflation();
  }, []);

  // Load / Reload Trading Economics Widget Script on mount and clean up on unmount
  useEffect(() => {
    loadTEWidget();
    return () => {
      const scriptId = 'trading-economics-widget-script';
      const existingScript = document.getElementById(scriptId);
      if (existingScript) {
        existingScript.remove();
      }
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = () => {
      setActiveMenuId(null);
    };
    window.addEventListener('click', handleOutsideClick);
    return () => {
      window.removeEventListener('click', handleOutsideClick);
    };
  }, []);
  
  // Dynamic inflation remarks helper
  const renderInflationRemarks = () => {
    if (bonds.length === 0) {
      return null;
    }

    const totalFace = bonds.reduce((sum, b) => sum + b.faceValue, 0);
    const totalPurchaseCost = bonds.reduce((sum, b) => sum + (b.purchaseCost || 0), 0);
    const weightedPurchasePricePercent = totalFace > 0 ? (totalPurchaseCost / totalFace) * 100 : 100;

    const todayStr = new Date().toISOString().split('T')[0];

    let totalNetCoupons = 0;
    let pastNetCoupons = 0;
    let weightedNetYtmSum = 0;
    let weightedNetCouponSum = 0;

    bonds.forEach((bond) => {
      const cfs = generateBondCashflows(bond, todayStr);
      const couponCfs = cfs.filter((cf) => cf.type === 'Coupon');
      
      const tYield = bond.tradedYield !== undefined && bond.tradedYield !== null ? bond.tradedYield : bond.couponRate;
      const whtRate = bond.whtRate !== undefined && bond.whtRate !== null ? bond.whtRate : calculateWhtRate(bond.issueDate, bond.maturityDate);
      const netYield = tYield * (1 - whtRate / 100);
      const netCoupon = bond.couponRate * (1 - whtRate / 100);

      weightedNetYtmSum += netYield * bond.faceValue;
      weightedNetCouponSum += netCoupon * bond.faceValue;

      if (couponCfs.length > 0) {
        couponCfs.forEach((cf) => {
          totalNetCoupons += cf.netAmount;
          if (cf.status === 'past') {
            pastNetCoupons += cf.netAmount;
          }
        });
      } else {
        // Fallback calculation for unregistered ISINs
        const start = new Date(bond.issueDate);
        const end = new Date(bond.maturityDate);
        const diffYears = (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end > start)
          ? (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 365.25)
          : 10;
        
        const freq = bond.couponFrequency || 2;
        const totalPeriods = Math.max(1, Math.round(diffYears * freq));
        const annualGross = bond.faceValue * (bond.couponRate / 100);
        const annualNet = annualGross * (1 - bond.whtRate / 100);
        const netPerPeriod = annualNet / freq;
        const bNetCoupons = netPerPeriod * totalPeriods;
        totalNetCoupons += bNetCoupons;

        const now = new Date();
        const elapsedYears = now > start ? Math.min(diffYears, (now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 365.25)) : 0;
        const pastPeriods = Math.floor(elapsedYears * freq);
        pastNetCoupons += netPerPeriod * pastPeriods;
      }
    });

    const averageNetYtm = totalFace > 0 ? weightedNetYtmSum / totalFace : 0;
    const averageNetCoupon = totalFace > 0 ? weightedNetCouponSum / totalFace : 0;
    const totalInflow = totalNetCoupons + totalFace;
    const totalNetProfit = totalInflow - totalPurchaseCost;
    const recoupedPercent = totalPurchaseCost > 0 ? (pastNetCoupons / totalPurchaseCost) * 100 : 0;

    let pricingRemark = '';
    const discountAmount = totalFace - totalPurchaseCost;
    const cardStyle = "bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700/80 text-emerald-900 dark:text-emerald-100 animate-pulse-slow shadow-xs";
    const titleStyle = "text-emerald-800 dark:text-emerald-300";

    const yieldSuffix = ` Portfolio average weighted net yield: ${averageNetYtm.toFixed(2)}%, weighted net coupon rate: ${averageNetCoupon.toFixed(2)}% (across ${bonds.length} registered paper${bonds.length === 1 ? '' : 's'}).`;

    if (weightedPurchasePricePercent < 99.99) {
      pricingRemark = `On a weighted basis, your portfolio was acquired at a discount of ${(100 - weightedPurchasePricePercent).toFixed(2)}% (paying UGX ${Math.round(totalPurchaseCost).toLocaleString()} for UGX ${totalFace.toLocaleString()} face value).${yieldSuffix}`;
    } else if (weightedPurchasePricePercent > 100.01) {
      pricingRemark = `On a weighted basis, your portfolio was acquired at a premium of ${(weightedPurchasePricePercent - 100).toFixed(2)}% (paying UGX ${Math.round(totalPurchaseCost).toLocaleString()} for UGX ${totalFace.toLocaleString()} face value).${yieldSuffix}`;
    } else {
      pricingRemark = `On a weighted basis, your portfolio was acquired at par (100% of face value, paying UGX ${Math.round(totalPurchaseCost).toLocaleString()}).${yieldSuffix}`;
    }

    return (
      <div className={`text-[10.5px] sm:text-[11px] leading-relaxed p-3.5 rounded-sm border mt-auto transition-all duration-500 ${cardStyle}`} id="inflation-remarks">
        <p className="font-medium font-sans">
          <span className={`font-bold ${titleStyle}`}>Acquisition Profile & Returns Impact:</span> {pricingRemark}
        </p>
      </div>
    );
  };

  // Row-level editing state and handlers
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [editFields, setEditFields] = useState<{
    name: string;
    isin: string;
    faceValue: number;
    couponRate: number;
    tradedYield: number;
    issueDate: string;
    maturityDate: string;
    purchaseCost: number;
    whtRate: number;
    broker: string;
  } | null>(null);

  const startEditingRow = (bond: Bond) => {
    setEditingRowId(bond.id);
    setEditFields({
      name: bond.name,
      isin: bond.isin || '',
      faceValue: bond.faceValue,
      couponRate: bond.couponRate,
      tradedYield: bond.tradedYield !== undefined && bond.tradedYield !== null ? bond.tradedYield : bond.couponRate,
      issueDate: bond.issueDate,
      maturityDate: bond.maturityDate,
      purchaseCost: bond.purchaseCost,
      whtRate: bond.whtRate,
      broker: bond.broker || '',
    });
  };

  const cancelEditingRow = () => {
    setEditingRowId(null);
    setEditFields(null);
  };

  const saveEditingRow = (bondId: string) => {
    if (!editFields) return;
    if (!editFields.name.trim()) {
      alert('Security description cannot be empty.');
      return;
    }
    if (!editFields.isin.trim()) {
      alert('ISIN code cannot be empty.');
      return;
    }
    if (!editFields.broker.trim()) {
      alert('Settlement Bank cannot be empty.');
      return;
    }
    if (editFields.faceValue <= 0) {
      alert('Face value must be positive.');
      return;
    }
    if (editFields.couponRate < 0) {
      alert('Coupon rate cannot be negative.');
      return;
    }
    if (editFields.tradedYield < 0) {
      alert('Traded yield cannot be negative.');
      return;
    }
    if (editFields.purchaseCost <= 0) {
      alert('Purchase cost must be positive.');
      return;
    }

    if (onUpdateBond) {
      onUpdateBond(bondId, {
        name: editFields.name.trim(),
        isin: editFields.isin.trim().toUpperCase(),
        faceValue: editFields.faceValue,
        couponRate: editFields.couponRate,
        tradedYield: editFields.tradedYield,
        issueDate: editFields.issueDate,
        maturityDate: editFields.maturityDate,
        purchaseCost: editFields.purchaseCost,
        whtRate: editFields.whtRate,
        broker: editFields.broker.trim(),
      });
    }
    setEditingRowId(null);
    setEditFields(null);
  };
  
  // Manual form state
  const [name, setName] = useState('');
  const [isin, setIsin] = useState('');
  const [faceValue, setFaceValue] = useState<number | ''>('');
  const [couponRate, setCouponRate] = useState<number | ''>('');
  const [tradedYield, setTradedYield] = useState<number | ''>('');
  const [issueDate, setIssueDate] = useState('2024-01-15');
  const [maturityDate, setMaturityDate] = useState('2034-01-15');
  const [purchaseCostInput, setPurchaseCostInput] = useState<number | ''>('');
  const [whtRate, setWhtRate] = useState(10);
  const [isWhtOverridden, setIsWhtOverridden] = useState(false);
  const [broker, setBroker] = useState('');

  const [aiSuccessMsg, setAiSuccessMsg] = useState<string | null>(null);

  // hardcoded evaluation year for maturity checks (matching context date 2026)
  const currentYear = 2026;

  // Auto-set WHT when issue Date or maturity Date changes
  useEffect(() => {
    if (!isWhtOverridden && issueDate && maturityDate) {
      const computedWht = calculateWhtRate(issueDate, maturityDate);
      setWhtRate(computedWht);
    }
  }, [issueDate, maturityDate, isWhtOverridden]);

  const [formError, setFormError] = useState<string | null>(null);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    
    const faceValNum = faceValue === '' ? 0 : Number(faceValue);
    const couponRateNum = couponRate === '' ? 0 : Number(couponRate);
    const tradedYieldNum = tradedYield === '' ? 0 : Number(tradedYield);
    const purchaseCostNum = purchaseCostInput === '' ? 0 : Number(purchaseCostInput);

    if (!name.trim()) {
      setFormError('Please enter a Bond Description Name.');
      return;
    }
    if (!broker.trim()) {
      setFormError('Please enter or select a Settlement Bank.');
      return;
    }
    if (faceValNum <= 0) {
      setFormError('Face Value Amount must be greater than zero.');
      return;
    }
    if (couponRateNum < 0) {
      setFormError('Coupon Rate cannot be negative.');
      return;
    }
    if (tradedYieldNum < 0) {
      setFormError('Traded Yield cannot be negative.');
      return;
    }
    if (purchaseCostNum <= 0) {
      setFormError('Purchase Cost Amount must be greater than zero.');
      return;
    }
    if (!issueDate || !maturityDate) {
      setFormError('Please specify valid Issue and Maturity dates.');
      return;
    }

    const calculatedPricePercent = faceValNum > 0 ? (purchaseCostNum / faceValNum) * 100 : 100;
    const finalIsin = isin.trim() ? isin.trim().toUpperCase() : `UG${Date.now().toString().slice(-8)}`;

    const newBond: Bond = {
      id: finalIsin,
      name: name.trim(),
      isin: finalIsin,
      faceValue: faceValNum,
      couponRate: couponRateNum,
      issueDate,
      maturityDate,
      purchasePricePercent: calculatedPricePercent,
      purchaseCost: purchaseCostNum,
      whtRate,
      couponFrequency: 2, // Standard semi-annual
      tradedYield: tradedYieldNum,
      broker: broker.trim(),
    };

    try {
      await onAddBond(newBond);
      triggerSuccessFeedback(`Successfully added: ${newBond.name} (${newBond.broker})`);
      resetManualForm();
    } catch (err: any) {
      console.error('Error adding bond:', err);
      setFormError(err?.message || 'Failed to add bond holding. Please try again.');
    }
  };

  const resetManualForm = () => {
    setName('');
    setIsin('');
    setFaceValue('');
    setCouponRate('');
    setTradedYield('');
    setIssueDate('2024-01-15');
    setMaturityDate('2034-01-15');
    setPurchaseCostInput('');
    setIsWhtOverridden(false);
    setBroker('');
    setFormError(null);
  };

  const triggerSuccessFeedback = (msg: string) => {
    setAiSuccessMsg(msg);
    setTimeout(() => setAiSuccessMsg(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Portfolio Table */}
      <div className="bg-card-gray dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-sm shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
          <div>
            <h2 id="title-bonds-inventory" className="text-sm sm:text-[15px] font-bold text-nile-blue dark:text-refined-gold uppercase tracking-tight">Active Bond Holdings</h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium">Bonds currently held in your active tracking list</p>
          </div>
        </div>

        {bonds.length === 0 ? (
          <div className="p-8 sm:p-12 text-center bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
            <Landmark className="h-10 w-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
            <p className="text-sm text-slate-600 dark:text-slate-300 font-bold">No bonds currently tracked in your cloud account.</p>
            <p className="text-xs text-slate-400 mt-2 max-w-sm mx-auto font-medium mb-4">
              Get started by adding a new bond!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto w-full bg-white dark:bg-slate-900">
            <table className="w-full min-w-[1020px] text-left text-sm border-collapse" id="tbl-active-bonds">
              <thead>
                <tr className="bg-slate-100/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 font-extrabold text-slate-500 dark:text-slate-400 text-[10px] tracking-widest uppercase font-sans">
                  <th className="px-5 py-3.5">Security Description</th>
                  <th className="px-5 py-3.5">ISIN Code</th>
                  <th className="px-5 py-3.5 text-right">Face Value</th>
                  <th className="px-5 py-3.5 text-right">Coupon Rate</th>
                  <th className="px-5 py-3.5 text-right">Yield To Maturity</th>
                  <th className="px-5 py-3.5">Issue {'->'} Maturity</th>
                  <th className="px-5 py-3.5 text-right">Purchase Cost</th>
                  <th className="px-5 py-3.5 text-center">Tax WHT</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs text-slate-700 dark:text-slate-300">
                <AnimatePresence initial={false}>
                  {bonds.map((bond) => {
                    const today = new Date();
                    const maturity = new Date(bond.maturityDate);
                    const diffTime = maturity.getTime() - today.getTime();
                    const approachingMaturity = diffTime <= 182.5 * 24 * 60 * 60 * 1000;
                    const isEditing = editingRowId === bond.id;

                    return (
                      <motion.tr 
                        key={bond.id} 
                        id={`row-${bond.id}`} 
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.15 }}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                      <td className="px-5 py-4">
                        {isEditing && editFields ? (
                          <div className="flex flex-col gap-1.5 min-w-[160px]">
                            <input
                              type="text"
                              value={editFields.name}
                              onChange={(e) => setEditFields(prev => prev ? { ...prev, name: e.target.value } : null)}
                              className="text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded p-1.5 focus:outline-none focus:border-refined-gold w-full"
                              placeholder="Bond Description"
                              autoFocus
                            />
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-slate-400 shrink-0 font-medium">Bank:</span>
                              <input
                                type="text"
                                value={editFields.broker}
                                onChange={(e) => setEditFields(prev => prev ? { ...prev, broker: e.target.value } : null)}
                                className="text-[10px] font-mono bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5 focus:outline-none focus:border-refined-gold w-full"
                                placeholder="e.g. Stanbic, Baroda..."
                              />
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-nile-blue dark:text-slate-100 text-sm">{bond.name}</div>
                            {bond.broker ? (
                              <div className="text-[10px] text-slate-500 font-semibold mt-0.5 flex items-center gap-1">
                                <span className="text-slate-400 font-medium">Bank:</span>
                                <span className="text-slate-700 dark:text-slate-300 font-mono">{bond.broker}</span>
                              </div>
                            ) : (
                              <div className="text-[10px] text-slate-400 font-medium mt-0.5 italic">
                                No Bank assigned
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {isEditing && editFields ? (
                          <input
                            type="text"
                            value={editFields.isin}
                            onChange={(e) => setEditFields(prev => prev ? { ...prev, isin: e.target.value } : null)}
                            className="text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded p-1.5 focus:outline-none focus:border-refined-gold w-full max-w-[120px]"
                          />
                        ) : (
                          <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300 px-2 py-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded font-bold">
                            {bond.isin || 'N/A'}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {isEditing && editFields ? (
                          <input
                            type="number"
                            value={editFields.faceValue}
                            onChange={(e) => setEditFields(prev => prev ? { ...prev, faceValue: Number(e.target.value) } : null)}
                            className="text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded p-1.5 focus:outline-none focus:border-refined-gold text-right w-full max-w-[120px]"
                          />
                        ) : (
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                            {formatUGX(bond.faceValue)}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right font-mono">
                        {isEditing && editFields ? (
                          <div className="flex items-center gap-1 justify-end">
                            <input
                              type="number"
                              step="any"
                              value={editFields.couponRate}
                              onChange={(e) => setEditFields(prev => prev ? { ...prev, couponRate: Number(e.target.value) } : null)}
                              className="text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded p-1.5 focus:outline-none focus:border-refined-gold text-right w-full max-w-[65px]"
                            />
                            <span>%</span>
                          </div>
                        ) : (
                          <span className="font-extrabold text-refined-gold text-sm">{bond.couponRate.toFixed(2)}%</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right font-mono">
                        {isEditing && editFields ? (
                          <div className="flex items-center gap-1 justify-end">
                            <input
                              type="number"
                              step="any"
                              value={editFields.tradedYield}
                              onChange={(e) => setEditFields(prev => prev ? { ...prev, tradedYield: Number(e.target.value) } : null)}
                              className="text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded p-1.5 focus:outline-none focus:border-refined-gold text-right w-full max-w-[65px]"
                            />
                            <span>%</span>
                          </div>
                        ) : (
                          <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-sm">
                            {bond.tradedYield !== undefined && bond.tradedYield !== null ? `${bond.tradedYield.toFixed(2)}%` : '0.00%'}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs font-semibold text-slate-600 dark:text-slate-400">
                        {isEditing && editFields ? (
                          <div className="flex flex-col gap-1.5 min-w-[140px]">
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-slate-400 shrink-0 w-8">Issue:</span>
                              <input
                                type="date"
                                value={editFields.issueDate}
                                onChange={(e) => setEditFields(prev => prev ? { ...prev, issueDate: e.target.value } : null)}
                                className="text-[10px] font-mono bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded px-1 py-0.5 focus:outline-none focus:border-refined-gold w-full"
                              />
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-slate-400 shrink-0 w-8">Mat:</span>
                              <input
                                type="date"
                                value={editFields.maturityDate}
                                onChange={(e) => setEditFields(prev => prev ? { ...prev, maturityDate: e.target.value } : null)}
                                className="text-[10px] font-mono bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded px-1 py-0.5 focus:outline-none focus:border-refined-gold w-full"
                              />
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="font-mono text-slate-700 dark:text-slate-300">{bond.issueDate}</div>
                            <div className="text-[10px] flex items-center gap-1 mt-0.5">
                              <span className="text-slate-400">Maturity:</span>
                              <span className={`font-mono text-[10px] ${approachingMaturity ? 'text-red-600 dark:text-red-450 font-bold bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/40 px-1 rounded' : 'text-slate-500 dark:text-slate-400'}`}>
                                {bond.maturityDate}
                              </span>
                            </div>
                          </>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {isEditing && editFields ? (
                          <input
                            type="number"
                            value={editFields.purchaseCost}
                            onChange={(e) => setEditFields(prev => prev ? { ...prev, purchaseCost: Number(e.target.value) } : null)}
                            className="text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded p-1.5 focus:outline-none focus:border-refined-gold text-right w-full max-w-[120px]"
                          />
                        ) : (
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                            {formatUGX(bond.purchaseCost)}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-center">
                        {isEditing && editFields ? (
                          <select
                            value={editFields.whtRate}
                            onChange={(e) => setEditFields(prev => prev ? { ...prev, whtRate: Number(e.target.value) } : null)}
                            className="text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded p-1 focus:outline-none focus:border-refined-gold cursor-pointer font-bold"
                          >
                            <option value={10}>10% WHT</option>
                            <option value={20}>20% WHT</option>
                          </select>
                        ) : (
                          <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-sm border ${bond.whtRate === 10 ? 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/40' : 'text-orange-700 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-900/40'}`}>
                            {bond.whtRate}% Tax
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => saveEditingRow(bond.id)}
                              title="Save Changes"
                              className="p-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 rounded cursor-pointer"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              onClick={cancelEditingRow}
                              title="Cancel"
                              className="p-1.5 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 rounded cursor-pointer"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end overflow-hidden">
                            <AnimatePresence mode="wait">
                              {activeMenuId === bond.id ? (
                                <motion.div
                                  key="actions-active"
                                  initial={{ opacity: 0, x: 30, width: 0 }}
                                  animate={{ opacity: 1, x: 0, width: 'auto' }}
                                  exit={{ opacity: 0, x: 30, width: 0 }}
                                  transition={{ type: 'spring', stiffness: 350, damping: 26 }}
                                  className="flex items-center gap-1.5 whitespace-nowrap"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    onClick={() => {
                                      startEditingRow(bond);
                                      setActiveMenuId(null);
                                    }}
                                    className="px-2 py-1 text-[11px] font-bold bg-emerald-500/10 hover:bg-emerald-600 text-emerald-600 dark:text-emerald-400 hover:text-white border border-emerald-500/20 rounded flex items-center gap-1 transition-all cursor-pointer"
                                    title="Edit Details"
                                  >
                                    <Pencil className="h-3 w-3" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      onRemoveBond(bond.id);
                                      setActiveMenuId(null);
                                    }}
                                    className="px-2 py-1 text-[11px] font-bold bg-rose-500/10 hover:bg-rose-600 text-rose-600 dark:text-rose-400 hover:text-white border border-rose-500/20 rounded flex items-center gap-1 transition-all cursor-pointer"
                                    title="Delete"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    <span>Delete</span>
                                  </button>
                                  <button
                                    onClick={() => setActiveMenuId(null)}
                                    className="p-1 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50 rounded cursor-pointer transition-colors"
                                    title="Cancel"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </motion.div>
                              ) : (
                                <motion.button
                                  key="actions-trigger"
                                  initial={{ opacity: 0, scale: 0.8 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.8 }}
                                  transition={{ duration: 0.12 }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveMenuId(bond.id);
                                  }}
                                  className="text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50 p-1.5 rounded transition-all cursor-pointer flex items-center justify-center"
                                  title="Actions"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </motion.button>
                              )}
                            </AnimatePresence>
                          </div>
                        )}
                      </td>
                    </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inputs Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        
        {/* ADD NEW BOND HOLDING Form Container */}
        <div id="add-bond-form-container" className="scroll-mt-[150px] md:scroll-mt-[130px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm shadow-xs overflow-hidden flex flex-col h-full">
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 p-4">
            <h3 className="text-xs font-extrabold text-nile-blue dark:text-refined-gold flex items-center gap-2 uppercase tracking-widest">
              <Plus className="h-4 w-4 text-refined-gold shrink-0" /> ADD NEW BOND HOLDING
            </h3>
          </div>

          <div className="p-4 sm:p-6">
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-300 uppercase tracking-widest mb-1.5">Bond Description Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="15-Year Treasury Bond"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-sm p-3 focus:outline-none focus:border-refined-gold font-medium placeholder-slate-400 dark:placeholder-slate-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-300 uppercase tracking-widest mb-1.5">ISIN / Security Code *</label>
                  <select
                    required
                    value={isin}
                    onChange={(e) => {
                      const selectedIsin = e.target.value;
                      setIsin(selectedIsin);
                      
                      // Auto-populate associated name and date parameters based on selected ISIN to simplify user's effort
                      if (selectedIsin === 'UG12M0707507') {
                        setMaturityDate('2050-07-07');
                        setIssueDate('2025-07-10');
                      } else if (selectedIsin === 'UG12K2306393') {
                        setMaturityDate('2039-06-23');
                        setIssueDate('2024-06-27');
                      } else if (selectedIsin === 'UG12L1806433') {
                        setMaturityDate('2043-06-18');
                        setIssueDate('2023-06-22');
                      } else if (selectedIsin === 'UG12K0811352') {
                        setMaturityDate('2035-11-08');
                        setIssueDate('2025-11-20');
                      }
                    }}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-sm p-3 focus:outline-none focus:border-refined-gold font-mono transition-colors cursor-pointer font-bold"
                  >
                    <option value="" disabled className="bg-white dark:bg-slate-900">Select ISIN</option>
                    <option value="UG12M0707507" className="bg-white dark:bg-slate-900">UG12M0707507</option>
                    <option value="UG12K2306393" className="bg-white dark:bg-slate-900">UG12K2306393</option>
                    <option value="UG12L1806433" className="bg-white dark:bg-slate-900">UG12L1806433</option>
                    <option value="UG12K0811352" className="bg-white dark:bg-slate-900">UG12K0811352</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-300 uppercase tracking-widest mb-1.5">Face Value Amount (UGX) *</label>
                  <input
                    type="number"
                    required
                    step="any"
                    value={faceValue}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) => {
                      const val = e.target.value;
                      const parsed = parseInt(val);
                      setFaceValue(val === '' ? '' : (isNaN(parsed) ? 0 : parsed));
                    }}
                    placeholder="10000000"
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-sm p-3 focus:outline-none focus:border-refined-gold font-mono transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-300 uppercase tracking-widest mb-1.5">Coupon Rate % (Annual) *</label>
                  <input
                    type="number"
                    required
                    step="any"
                    value={couponRate}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) => {
                      const val = e.target.value;
                      const parsed = parseFloat(val);
                      setCouponRate(val === '' ? '' : (isNaN(parsed) ? 0 : parsed));
                    }}
                    placeholder="15.0"
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-sm p-3 focus:outline-none focus:border-refined-gold font-mono transition-colors"
                  />
                </div>

                 <div>
                  <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-300 uppercase tracking-widest mb-1.5">Traded Yield % (Annual) *</label>
                  <input
                    type="number"
                    required
                    step="any"
                    value={tradedYield}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) => {
                      const val = e.target.value;
                      const parsed = parseFloat(val);
                      setTradedYield(val === '' ? '' : (isNaN(parsed) ? 0 : parsed));
                    }}
                    placeholder="15.5"
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-sm p-3 focus:outline-none focus:border-refined-gold font-mono transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-300 uppercase tracking-widest mb-1.5">Issue / Value Date *</label>
                  <input
                    type="date"
                    required
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-sm p-3 focus:outline-none focus:border-refined-gold font-medium transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-300 uppercase tracking-widest mb-1.5">Maturity Date *</label>
                  <input
                    type="date"
                    required
                    value={maturityDate}
                    onChange={(e) => setMaturityDate(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-sm p-3 focus:outline-none focus:border-refined-gold font-medium transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-300 uppercase tracking-widest mb-1.5">Purchase Cost Amount (UGX) *</label>
                  <input
                    type="number"
                    required
                    step="any"
                    value={purchaseCostInput}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) => {
                      const val = e.target.value;
                      const parsed = parseFloat(val);
                      setPurchaseCostInput(val === '' ? '' : (isNaN(parsed) ? 0 : parsed));
                    }}
                    placeholder="9800000"
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-sm p-3 focus:outline-none focus:border-refined-gold font-mono transition-colors"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-300 uppercase tracking-widest">Withholding Tax %</label>
                    <button
                      type="button"
                      onClick={() => setIsWhtOverridden(!isWhtOverridden)}
                      className="text-[9px] font-extrabold uppercase tracking-widest text-[#B45309] hover:underline cursor-pointer"
                    >
                      {isWhtOverridden ? 'Auto-Set' : 'Override'}
                    </button>
                  </div>
                  <select
                    value={whtRate}
                    disabled={!isWhtOverridden}
                    onChange={(e) => setWhtRate(parseInt(e.target.value))}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-80b text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-sm p-3 focus:outline-none focus:border-refined-gold disabled:opacity-55 disabled:cursor-not-allowed font-semibold transition-colors cursor-pointer"
                  >
                    <option value="10" className="bg-white dark:bg-slate-900">10% (T-Bond 10+ Years)</option>
                    <option value="20" className="bg-white dark:bg-slate-900">20% (T-Bond Less than 10 Years / T-Bills)</option>
                    <option value="0" className="bg-white dark:bg-slate-900">0% (Tax Exempt Entity)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-nile-blue dark:text-slate-300 uppercase tracking-widest mb-1.5">Settlement Bank *</label>
                  <input
                    type="text"
                    value={broker}
                    list="bank-suggestions"
                    onChange={(e) => setBroker(e.target.value)}
                    placeholder="Stanbic Bank, ABSA Bank, NCBA Bank, Bank of Baroda..."
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-sm p-3 focus:outline-none focus:border-refined-gold font-medium transition-colors placeholder-slate-400 dark:placeholder-slate-500"
                    required
                  />
                  <datalist id="bank-suggestions">
                    <option value="Stanbic Bank" />
                    <option value="ABSA Bank" />
                    <option value="Bank of Baroda" />
                    <option value="Centenary Bank" />
                    <option value="dfcu Bank" />
                    <option value="Equity Bank" />
                    <option value="KCB Bank" />
                    <option value="NCBA Bank" />
                    <option value="Standard Chartered" />
                  </datalist>
                </div>
              </div>

              {formError && (
                <div className="bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 rounded-sm p-3 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-red-650" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="pt-3">
                <button
                  type="submit"
                  className="w-full bg-refined-gold hover:bg-[#d0952d] text-nile-blue font-extrabold text-xs uppercase tracking-widest py-3.5 px-4 rounded-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <Plus className="h-4 w-4" /> Add Bond Securities
                </button>
              </div>
            </form>

            {aiSuccessMsg && (
              <div className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/60 rounded-sm p-3.5 mt-4 text-xs font-bold flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-650 font-bold" />
                {aiSuccessMsg}
              </div>
            )}
          </div>
        </div>

        {/* Real-Time Inflation Monitor */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm shadow-xs p-4 sm:p-6 flex flex-col justify-between h-full space-y-4">
          <div className="flex flex-col space-y-4 flex-1">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-xs font-bold text-nile-blue flex items-center gap-2 uppercase tracking-widest">
                <span className="w-1.5 h-3.5 bg-refined-gold inline-block"></span>
                Real-Time Inflation Graph
              </h3>
              <button
                type="button"
                onClick={() => fetchInflation(true)}
                disabled={isInflationLoading}
                className="text-slate-400 hover:text-nile-blue transition-colors cursor-pointer disabled:opacity-40 p-1 rounded-sm hover:bg-slate-50"
                title="Refresh Inflation Data"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isInflationLoading ? 'animate-spin text-refined-gold' : ''}`} />
              </button>
            </div>

            {/* Trading Economics Embed replaces the old graph */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-sm overflow-hidden bg-slate-50 dark:bg-slate-950 p-2 flex justify-center items-center min-h-[410px]">
              <div className="w-full flex justify-center">
                <div 
                  className="te-embed" 
                  data-height="400" 
                  data-width="600" 
                  data-url="/uganda/inflation-cpi"
                  style={{ width: '100%', maxWidth: '600px' }}
                ></div>
              </div>
            </div>
          </div>

          {renderInflationRemarks()}
        </div>

      </div>
    </div>
  );
}
