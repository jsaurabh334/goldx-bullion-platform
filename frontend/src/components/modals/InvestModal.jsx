import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { X, Sparkles, CheckCircle2, ArrowRight, AlertCircle, Zap, Plus } from 'lucide-react';

export const InvestModal = ({ isOpen, onClose, selectedPlan, plan }) => {
  const activePlan = selectedPlan || plan;
  const { currentUser, earningsConfig, createInvestment, createDeposit, activateUserAccount } = useApp();
  const [amount, setAmount] = useState(activePlan ? String(activePlan.minAmount) : '250');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isToppingUp, setIsToppingUp] = useState(false);

  // The modal stays mounted between opens, so reset the form whenever it is
  // opened for a (possibly different) plan.
  useEffect(() => {
    if (isOpen && activePlan) {
      setAmount(String(activePlan.minAmount));
      setErrorMsg('');
      setSuccessMsg('');
      setIsSubmitting(false);
      setIsToppingUp(false);
    }
  }, [isOpen, activePlan?.id]);

  const numAmount = parseFloat(amount) || 0;
  const depositBal = Number(currentUser?.depositWallet || 0);

  useEffect(() => {
    if (errorMsg && errorMsg.startsWith('Insufficient') && depositBal >= numAmount) {
      setErrorMsg('');
    }
  }, [depositBal, numAmount, errorMsg]);

  if (!isOpen || !activePlan) return null;

  const dailyReturn = numAmount * (activePlan.dailyRoi / 100);
  const totalReturn = dailyReturn * activePlan.tenureDays;
  const totalMaturityPayout = numAmount + totalReturn;
  const isActivated = currentUser?.isActivated !== false;
  const activationThreshold = Number(earningsConfig?.activationFee || 100);
  const qualifiesForActivation =
    isActivated ||
    depositBal >= activationThreshold ||
    Number(currentUser?.totalInvested || 0) >= activationThreshold;
  const minQualifyingAmount = !isActivated && depositBal < activationThreshold
    ? Math.max(activationThreshold, numAmount)
    : numAmount;
  const shortfall = Math.max(0, Math.ceil((minQualifyingAmount - depositBal) * 100) / 100);
  const topUpAmount = shortfall > 0 ? (!isActivated ? Math.max(activationThreshold, shortfall) : Math.max(10, shortfall)) : 0;

  const handleQuickTopUp = async (addAmount) => {
    if (isToppingUp) return;
    setErrorMsg('');
    setIsToppingUp(true);
    const minTopUp = !isActivated ? activationThreshold : 10;
    const res = await createDeposit({
      amount: Math.max(minTopUp, addAmount),
      method: 'Direct Top-Up (No Gateway)',
      referenceUtr: `DIRECT-${Date.now().toString().slice(-8)}`,
      instantCredit: true,
    });
    setIsToppingUp(false);
    if (!res.success) {
      setErrorMsg(res.error || 'Could not top up deposit wallet.');
    }
  };

  const handleActivateNow = async () => {
    if (isToppingUp) return;
    setErrorMsg('');
    setIsToppingUp(true);
    if (depositBal < activationThreshold) {
      const topRes = await createDeposit({
        amount: Math.max(activationThreshold, minQualifyingAmount - depositBal),
        method: 'Direct Top-Up (No Gateway)',
        referenceUtr: `ACT-TOPUP-${Date.now().toString().slice(-6)}`,
        instantCredit: true,
      });
      setIsToppingUp(false);
      if (!topRes.success) {
        setErrorMsg(topRes.error || 'Top-up failed.');
      }
      return;
    }
    const actRes = await activateUserAccount();
    setIsToppingUp(false);
    if (!actRes.success) {
      setErrorMsg(actRes.error || 'Activation failed.');
    }
  };

  const handleInvest = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const minRequiredAmt = Math.max(100, Number(activePlan.minAmount || 100));
    if (numAmount < minRequiredAmt) {
      setErrorMsg(`Minimum investment for this USDT FD plan is ${formatUSDT(minRequiredAmt, false)}`);
      return;
    }
    if (numAmount > activePlan.maxAmount) {
      setErrorMsg(`Maximum investment for this plan is ${formatUSDT(activePlan.maxAmount, false)}`);
      return;
    }
    if (!isActivated && numAmount < activationThreshold && depositBal < activationThreshold) {
      setErrorMsg(
        `New account activation requires at least ${formatUSDT(activationThreshold, false)} deposit or investment (zero extra fee is deducted — full amount stays yours).`
      );
      return;
    }
    if (depositBal < numAmount) {
      setErrorMsg(`Insufficient deposit balance (${formatUSDT(depositBal)} available). Add ${formatUSDT(topUpAmount || shortfall)} directly below to invest instantly.`);
      return;
    }

    setIsSubmitting(true);
    const res = await createInvestment(activePlan.id, numAmount);
    setIsSubmitting(false);

    if (res.success) {
      setSuccessMsg(
        `Successfully invested ${formatUSDT(numAmount)} in ${activePlan.name}! Your gold contract is active and upline commissions have been synced.`
      );
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 2200);
    } else {
      setErrorMsg(res.error || 'Failed to complete investment.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
              <Sparkles size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                Invest in Forex USDT Plan
              </h3>
              <p className="text-xs text-amber-800 font-semibold">{activePlan.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {successMsg ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <h4 className="text-lg font-bold text-slate-900">Contract Activated</h4>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">{successMsg}</p>
            </div>
          ) : (
            <form onSubmit={handleInvest} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Activation Banner if user has not yet met $100 qualifying threshold */}
              {!qualifiesForActivation && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-amber-950">Min {formatUSDT(activationThreshold, false)} Transaction Needed for Activation</p>
                    <p className="text-amber-800 text-[11px]">No extra charge is deducted — 100% of your deposit stays yours to invest.</p>
                  </div>
                  <button
                    type="button"
                    disabled={isToppingUp}
                    onClick={handleActivateNow}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] shrink-0 transition"
                  >
                    {isToppingUp ? 'Activating...' : depositBal >= activationThreshold ? 'Activate ID' : `Add ${formatUSDT(activationThreshold, false)}`}
                  </button>
                </div>
              )}

              {/* Deposit Balance Info + Shortfall-Only Top-Up */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-slate-500 font-medium block text-[11px]">Deposit Capital Wallet</span>
                  <span className="font-bold text-slate-900 font-mono text-sm">
                    {formatUSDT(depositBal)}
                  </span>
                  {!isActivated && depositBal < activationThreshold && (
                    <span className="block text-[10px] text-amber-700 font-semibold mt-0.5">
                      Min {formatUSDT(minQualifyingAmount)} deposit/investment activates account (0 extra fee)
                    </span>
                  )}
                </div>
                {shortfall > 0 ? (
                  <button
                    type="button"
                    disabled={isToppingUp}
                    onClick={() => handleQuickTopUp(topUpAmount)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs transition disabled:opacity-60"
                  >
                    <Zap size={12} />
                    <span>{isToppingUp ? 'Adding...' : `+ Add Funds (${formatUSDT(topUpAmount, false)})`}</span>
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px]">
                    ✓ Ready ({!isActivated ? 'Qualifies & Activates' : 'Sufficient Balance'})
                  </span>
                )}
              </div>

              {/* Amount Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="invest-amount-input" className="font-bold text-slate-700 uppercase tracking-wider">
                    Investment Amount (USDT)
                  </label>
                  <span className="text-slate-500 text-[11px]">
                    Min: {formatUSDT(Math.max(100, Number(activePlan.minAmount || 100)), false)} • Max: {formatUSDT(activePlan.maxAmount, false)}
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-sm">
                    USDT
                  </span>
                  <input
                    id="invest-amount-input"
                    name="investAmount"
                    type="number"
                    value={amount}
                    onChange={(e) => { setAmount(e.target.value); if (errorMsg) setErrorMsg(''); }}
                    placeholder={`Enter amount (min ${activePlan.minAmount})`}
                    className="w-full pl-16 pr-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold text-xl font-mono focus:outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              {/* Projected Profit Breakdown Table */}
              <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-2 text-xs">
                <span className="font-bold text-amber-900 uppercase text-[10px] tracking-wider block">
                  Projected Return Summary
                </span>
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                  <div>
                    <span className="text-slate-500 block">Monthly / Daily FD Rate</span>
                    <strong className="text-emerald-700 font-mono text-sm">
                      {Number(activePlan.monthlyRoi || (activePlan.dailyRoi * 30).toFixed(2))}%/mo ({activePlan.dailyRoi}%/day)
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Daily Credit to FD Wallet</span>
                    <strong className="text-emerald-700 font-mono text-sm">
                      +{formatUSDT(dailyReturn)} / day
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">FD Tenure</span>
                    <strong className="text-slate-900">{Math.round((activePlan.tenureDays || 90) / 30)} Months ({activePlan.tenureDays} Days)</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Total Profit Earned</span>
                    <strong className="text-amber-800 font-mono text-sm">
                      {formatUSDT(totalReturn)}
                    </strong>
                  </div>
                </div>
                <div className="pt-2 border-t border-amber-200/80 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Total Capital + Profit:</span>
                  <strong className="text-slate-900 font-mono font-bold text-sm">
                    {formatUSDT(totalMaturityPayout)}
                  </strong>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting || isToppingUp}
                className="w-full py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isToppingUp ? (
                  <span>Crediting Deposit Wallet...</span>
                ) : isSubmitting ? (
                  <span>Activating Forex USDT Contract...</span>
                ) : (
                  <>
                    <span>Confirm &amp; Activate Contract ({formatUSDT(numAmount)})</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
