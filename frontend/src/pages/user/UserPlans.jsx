import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { InvestModal } from '../../components/modals/InvestModal';
import {
  Layers,
  Sparkles,
  TrendingUp,
  Calendar,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Clock,
  Calculator,
  Coins,
} from 'lucide-react';

export const UserPlans = () => {
  const { plans, currentUser } = useApp();
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [showInvestModal, setShowInvestModal] = useState(false);

  // Live Calculator States (Work 3.3)
  const activePlans = useMemo(() => (plans || []).filter((p) => p.status === 'active'), [plans]);
  const defaultPlan = activePlans[0] || null;
  const [calcPlanId, setCalcPlanId] = useState(defaultPlan?.id || '');
  const [calcAmount, setCalcAmount] = useState('500');

  const activeCalcPlan = useMemo(
    () => activePlans.find((p) => p.id === calcPlanId) || activePlans[0] || null,
    [activePlans, calcPlanId]
  );

  const numCalcAmount = parseFloat(calcAmount) || 0;
  const effectiveMonthlyPct = activeCalcPlan
    ? Number(activeCalcPlan.monthlyRoi || (activeCalcPlan.dailyRoi * 30).toFixed(2))
    : 0;
  const dailyReturnUsdt = activeCalcPlan ? (numCalcAmount * (activeCalcPlan.dailyRoi / 100)) : 0;
  const monthlyReturnUsdt = activeCalcPlan ? (numCalcAmount * (effectiveMonthlyPct / 100)) : 0;
  const totalReturnUsdt = activeCalcPlan ? (dailyReturnUsdt * activeCalcPlan.tenureDays) : 0;
  const totalMaturityPayout = numCalcAmount + totalReturnUsdt;

  const maturityDateStr = useMemo(() => {
    if (!activeCalcPlan) return '';
    const d = new Date();
    d.setDate(d.getDate() + (activeCalcPlan.tenureDays || 90));
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }, [activeCalcPlan]);

  const handleOpenInvest = (plan) => {
    setSelectedPlan(plan);
    setShowInvestModal(true);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            USDT Fixed Deposit (FD) Plans
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Minimum 100 USDT · Daily FD interest credited automatically to your FD Wallet every day
          </p>
        </div>

        <div className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center gap-2.5 shrink-0 tabular-nums">
          <span className="text-slate-500 font-medium">Deposit Balance</span>
          <span className="font-semibold text-slate-900 font-mono text-sm">
            {formatUSDT(currentUser?.depositWallet || 0)}
          </span>
        </div>
      </div>

      {/* Live Investment Maturity & ROI Calculator */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center">
              <Calculator size={16} strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 text-sm">
                Yield &amp; Maturity Calculator
              </h3>
              <p className="text-xs text-slate-500">
                Estimate daily and total contract return
              </p>
            </div>
          </div>
          {activeCalcPlan && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-slate-50 text-slate-700 border border-slate-200 font-mono tabular-nums">
              {activeCalcPlan.name} · {Number(activeCalcPlan.monthlyRoi || (activeCalcPlan.dailyRoi * 30).toFixed(2))}%/mo
            </span>
          )}
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="user-calc-amount" className="text-[11px] font-medium text-slate-600 uppercase tracking-wider block">
              Amount (USDT)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-slate-400 text-xs font-mono">
                USDT
              </span>
              <input
                id="user-calc-amount"
                name="calcAmount"
                type="number"
                min={activeCalcPlan?.minAmount || 100}
                max={activeCalcPlan?.maxAmount || 50000}
                value={calcAmount}
                onChange={(e) => setCalcAmount(e.target.value)}
                placeholder="500"
                className="w-full pl-14 pr-4 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-mono font-semibold text-sm focus:outline-none focus:border-slate-900 tabular-nums"
              />
            </div>
            <div className="flex items-center gap-1.5 pt-1 tabular-nums">
              {['100', '250', '500', '1000', '2500'].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setCalcAmount(val)}
                  className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-mono font-medium transition"
                >
                  {val}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="user-calc-plan-id" className="text-[11px] font-medium text-slate-600 uppercase tracking-wider block">
              Plan &amp; Tenure
            </label>
            <select
              id="user-calc-plan-id"
              name="calcPlanId"
              value={activeCalcPlan?.id || ''}
              onChange={(e) => setCalcPlanId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-900"
            >
              {activePlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {Number(p.monthlyRoi || (p.dailyRoi * 30).toFixed(2))}%/mo ({Math.round((p.tenureDays || 90) / 30)} Months · Min $100)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Projection Results Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 tabular-nums">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wider block">Daily FD Credit</span>
            <span className="text-base font-semibold font-mono text-emerald-700 block mt-0.5">
              +{formatUSDT(dailyReturnUsdt, false)}/day
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wider block">Monthly Interest</span>
            <span className="text-base font-semibold font-mono text-slate-900 block mt-0.5">
              +{formatUSDT(monthlyReturnUsdt, false)}/mo
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wider block">Total Net ROI</span>
            <span className="text-base font-semibold font-mono text-amber-700 block mt-0.5">
              +{formatUSDT(totalReturnUsdt, false)}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wider block">Maturity</span>
            <span className="text-sm font-semibold font-mono text-slate-900 block mt-1">
              {maturityDateStr}
            </span>
          </div>
        </div>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 tabular-nums">
        {activePlans.map((plan) => (
          <div
            key={plan.id}
            className={`p-5 rounded-xl bg-white border transition-all flex flex-col justify-between hover:border-slate-300 relative ${
              plan.popular ? 'border-slate-900' : 'border-slate-200'
            }`}
          >
            {plan.popular && (
              <span className="absolute -top-2.5 right-4 px-2.5 py-0.5 rounded-md bg-slate-900 text-amber-400 font-semibold text-[10px] uppercase tracking-wider">
                Most Popular
              </span>
            )}

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 text-[11px] font-medium uppercase rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                  {plan.category}
                </span>
                <span className="text-[11px] font-medium text-emerald-700 flex items-center gap-1">
                  <ShieldCheck size={13} strokeWidth={1.75} /> USDT Backed
                </span>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-slate-900">{plan.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{plan.description}</p>
              </div>

              {/* Yield metrics box */}
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between items-baseline">
                  <span className="text-slate-500 font-medium">Monthly Interest</span>
                  <span className="text-xl font-semibold text-emerald-700 font-mono">
                    {Number(plan.monthlyRoi || (plan.dailyRoi * 30).toFixed(2))}% / mo
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Daily FD Wallet Credit</span>
                  <span className="font-semibold text-emerald-700 font-mono">{plan.dailyRoi}% / day</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">FD Tenure</span>
                  <span className="font-semibold text-slate-900 font-mono">
                    {Math.round((plan.tenureDays || 90) / 30)} Months ({plan.tenureDays} Days)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Interest at Maturity</span>
                  <span className="font-semibold text-amber-700 font-mono">
                    {(Number(plan.monthlyRoi || (plan.dailyRoi * 30)) * ((plan.tenureDays || 90) / 30)).toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Investment range */}
              <div className="space-y-2 text-sm text-slate-700 border-t border-slate-100 pt-3">
                <div className="flex justify-between">
                  <span className="text-slate-500">Min Investment:</span>
                  <strong className="font-mono text-slate-900">{formatUSDT(plan.minAmount)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Max Investment:</span>
                  <strong className="font-mono text-slate-900">{formatUSDT(plan.maxAmount)}</strong>
                </div>
              </div>
            </div>

            <div className="pt-6">
              <button
                onClick={() => handleOpenInvest(plan)}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-xs transition flex items-center justify-center gap-2 group"
              >
                <span>Invest in This Plan</span>
                <ArrowRight size={16} className="group-hover:translate-x-1 transition" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Invest Modal */}
      {showInvestModal && selectedPlan && (
        <InvestModal
          isOpen={showInvestModal}
          onClose={() => setShowInvestModal(false)}
          selectedPlan={selectedPlan}
        />
      )}
    </div>
  );
};
