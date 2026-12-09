import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Coins,
  TrendingUp,
  Percent,
  Layers,
  Award,
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  Gift,
  Zap,
  ArrowRight,
  Wallet,
  Clock,
} from 'lucide-react';

export const UserEarnings = () => {
  const {
    currentUser,
    userEarningsSummary,
    earningsConfig,
    earningsLevels,
    earningsRanks,
    earningsBonanzas,
    commissionRates,
    activateUserAccount,
    upgradeUserLevel,
    claimBonanza,
    refreshDatabaseData,
  } = useApp();

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ message: '', type: '' });
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const showMsg = (msg, type = 'success') => {
    setFeedback({ message: msg, type });
    setTimeout(() => setFeedback({ message: '', type: '' }), 5000);
  };

  const handleActivate = async () => {
    setLoading(true);
    const res = await activateUserAccount();
    setLoading(false);
    if (res.success) {
      showMsg('Account ID activated successfully! You can now invest and earn full rewards.');
      refreshDatabaseData(true);
    } else {
      showMsg(res.error || 'Activation failed', 'error');
    }
  };

  const handleUpgrade = async () => {
    const nextLvl = (currentUser?.currentLevel || 1) + 1;
    setLoading(true);
    const res = await upgradeUserLevel();
    setLoading(false);
    setShowUpgradeModal(false);
    if (res.success) {
      showMsg(`Congratulations! Upgraded to Level ${nextLvl}!`);
      refreshDatabaseData(true);
    } else {
      showMsg(res.error || 'Level upgrade failed', 'error');
    }
  };

  const handleClaim = async (bonanzaId) => {
    setLoading(true);
    const res = await claimBonanza(bonanzaId);
    setLoading(false);
    if (res.success) {
      showMsg(res.data?.message || 'Bonanza claimed successfully!');
      refreshDatabaseData();
    } else {
      showMsg(res.error || 'Claim failed', 'error');
    }
  };

  const categories = userEarningsSummary?.categories || {
    passive: { earned: currentUser?.passiveEarned || 0, monthlyRate: 10, status: true, compliance: true },
    directReferral: { earned: currentUser?.directReferralEarned || 0, rate: Array.isArray(commissionRates) && commissionRates[0] != null ? commissionRates[0] : 3, status: true },
    levelIncome: { earned: currentUser?.levelIncomeEarned || 0, currentLevel: currentUser?.currentLevel || 1, upgradeFee: 1000 },
    rankRewards: { earned: currentUser?.rankRewardEarned || 0, currentRank: currentUser?.rank || 'Bronze Member', rewardPercent: 2 },
    bonanzaOffers: { earned: currentUser?.bonanzaEarned || 0, activeOffers: earningsBonanzas?.length || 0 },
  };

  const isActivated = currentUser?.isActivated || false;
  const currentLvl = currentUser?.currentLevel || 1;
  const nextLvlConfig = (earningsLevels || []).find((l) => l.levelNumber === currentLvl + 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Earnings & Rewards Hub</h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                isActivated
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-amber-100 text-amber-800 border border-amber-300'
              }`}
            >
              {isActivated ? 'ID Active' : 'ID Not Activated'}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Real-time breakdown of your 5 earning streams: Passive, Referral, Level, Rank, and Bonanza.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isActivated ? (
            <button
              onClick={handleActivate}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-linear-to-r from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 transition shadow-xs flex items-center gap-2"
            >
              <Zap size={15} /> Activate Account ID (100 USDT)
            </button>
          ) : (
            nextLvlConfig && (
              <button
                onClick={() => setShowUpgradeModal(true)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition shadow-xs flex items-center gap-2"
              >
                <ArrowUpRight size={15} /> Upgrade to Level {currentLvl + 1}
              </button>
            )
          )}
        </div>
      </div>

      {/* Activation Reminder Banner if unactivated */}
      {!isActivated && (
        <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500 text-white shrink-0">
              <ShieldAlert size={22} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Min 100 USDT Qualifying Transaction Required</h3>
              <p className="text-xs text-slate-600 mt-0.5 max-w-2xl">
                To activate your Gold FX Account ID, add or invest at least 100 USDT. Zero extra fee is deducted — 100% of your capital remains available to invest.
              </p>
            </div>
          </div>
          <button
            onClick={handleActivate}
            disabled={loading}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition shrink-0 shadow-xs"
          >
            Activate Now (100 USDT)
          </button>
        </div>
      )}

      {/* Feedback Message */}
      {feedback.message && (
        <div
          className={`p-4 rounded-xl border flex items-center gap-3 text-sm font-medium ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Earned (Lifetime)</span>
          <div className="text-2xl font-black text-slate-900 mt-2 font-mono">
            {Number(currentUser?.totalEarned || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USDT
          </div>
          <span className="text-xs text-emerald-600 font-semibold mt-1 block">Across all 5 income channels</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Withdrawable Balance</span>
          <div className="text-2xl font-black text-emerald-700 mt-2 font-mono">
            {Number(currentUser?.earningsWallet || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USDT
          </div>
          <span className="text-xs text-slate-500 font-medium mt-1 block">Separate from principal balance</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Current Tier & Level</span>
          <div className="text-2xl font-black text-indigo-700 mt-2">
            Level {currentLvl}
          </div>
          <span className="text-xs text-slate-500 font-medium mt-1 block">{currentUser?.rank || 'Bronze Member'}</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Deposit Wallet Balance</span>
          <div className="text-2xl font-black text-slate-900 mt-2 font-mono">
            {Number(currentUser?.depositWallet || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USDT
          </div>
          <span className="text-xs text-slate-500 font-medium mt-1 block">Available for fees & plans</span>
        </div>
      </div>

      {/* 5 Independent Earning Categories */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">5 Independent Earning Categories</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* 1. PASSIVE INCOME */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-xl bg-amber-100 text-amber-700">
                  <Coins size={20} />
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  {categories.passive.monthlyRate}% Monthly
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-3">1. Passive Income</h3>
              <p className="text-xs text-slate-500 mt-1">
                Recurring monthly investment-linked return. Calculated daily and withdrawable at any time without closing principal.
              </p>
              <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-500 block">Total Accrued</span>
                <span className="text-xl font-black text-slate-900 font-mono">
                  {Number(currentUser?.passiveEarned || 0).toFixed(2)} USDT
                </span>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Status: Active Accrual</span>
              <span className="text-emerald-700 font-semibold">Withdrawable</span>
            </div>
          </div>

          {/* 2. DIRECT REFERRAL INCOME */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
                  <Percent size={20} />
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {categories.directReferral.rate}% One-Time
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-3">2. Direct Referral Income</h3>
              <p className="text-xs text-slate-500 mt-1">
                One-time instant bonus on every eligible direct invite activation. Zero duplicate rewards, protected with attribution tracking.
              </p>
              <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-500 block">Referral Commissions</span>
                <span className="text-xl font-black text-slate-900 font-mono">
                  {Number(currentUser?.directReferralEarned || 0).toFixed(2)} USDT
                </span>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Trigger: User ID Activation</span>
              <span className="font-mono text-slate-700">Code: {currentUser?.referralCode}</span>
            </div>
          </div>

          {/* 3. LEVEL INCOME */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-xl bg-indigo-100 text-indigo-700">
                  <Layers size={20} />
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Tier {currentLvl}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-3">3. Level Income</h3>
              <p className="text-xs text-slate-500 mt-1">
                Fixed achievement rewards upon qualifying tier milestones with the 1,000 USDT level upgrade fee.
              </p>
              <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-500 block">Level Rewards Collected</span>
                <span className="text-xl font-black text-slate-900 font-mono">
                  {Number(currentUser?.levelIncomeEarned || 0).toFixed(2)} USDT
                </span>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Upgrade Fee: 1,000 USDT</span>
              {nextLvlConfig ? (
                <button
                  onClick={() => setShowUpgradeModal(true)}
                  className="font-bold text-indigo-700 hover:underline"
                >
                  Upgrade →
                </button>
              ) : (
                <span className="font-semibold text-emerald-700">Max Level</span>
              )}
            </div>
          </div>

          {/* 4. RANK & REWARDS */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-xl bg-purple-100 text-purple-700">
                  <Award size={20} />
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                  2% Volume Bonus
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-3">4. Rank & Rewards</h3>
              <p className="text-xs text-slate-500 mt-1">
                Progressive leadership ranks (Bronze to Apex) with configurable 2% business volume rewards and badges.
              </p>
              <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-500 block">Rank Rewards Earned</span>
                <span className="text-xl font-black text-slate-900 font-mono">
                  {Number(currentUser?.rankRewardEarned || 0).toFixed(2)} USDT
                </span>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Current: {currentUser?.rank || 'Bronze Builder'}</span>
              <span className="font-semibold text-purple-700">Verified</span>
            </div>
          </div>

          {/* 5. BONANZA OFFERS */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between md:col-span-2 lg:col-span-2">
            <div>
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-xl bg-rose-100 text-rose-700">
                  <Sparkles size={20} />
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  Festive & Special
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-3">5. Bonanza Offers & Campaigns</h3>
              <p className="text-xs text-slate-500 mt-1">
                Special occasion promotional incentives, festive Forex USDT bonuses, and milestone rewards with budget caps.
              </p>

              {/* Active Bonanza Campaigns */}
              <div className="mt-4 space-y-3">
                {(earningsBonanzas || []).map((bon) => (
                  <div
                    key={bon.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{bon.title}</span>
                        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800">
                          +{bon.bonusPercent}% Bonus
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{bon.description}</p>
                      <span className="text-[11px] text-slate-500 mt-1 block">
                        Min: {bon.minInvestment} USDT | Max Bonus: {bon.maxBonus} USDT
                      </span>
                    </div>

                    <button
                      onClick={() => handleClaim(bon.id)}
                      disabled={loading || !isActivated}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition shrink-0 disabled:bg-slate-300"
                    >
                      Claim Offer
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Total Bonanza Claimed: {Number(currentUser?.bonanzaEarned || 0).toFixed(2)} USDT</span>
              <span className="font-semibold text-rose-700">Live Campaigns</span>
            </div>
          </div>
        </div>
      </div>

      {/* Rank Progression & Target Roadmap */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Rank Progression &amp; Target Milestones</h2>
            <p className="text-xs text-slate-500">
              Qualifying volume: <span className="font-mono font-semibold text-slate-800">{((Number(currentUser?.totalInvested || 0)) + (Number(currentUser?.teamVolume || 0))).toFixed(2)} USDT</span> (self invested + team volume)
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 self-start sm:self-auto">
            Current: {currentUser?.rank || 'Bronze Partner'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 tabular-nums">
          {(earningsRanks || [])
            .filter((r) => r.active !== false)
            .slice()
            .sort((a, b) => (Number(a.order || 0) - Number(b.order || 0)) || (Number(a.requiredVolume || 0) - Number(b.requiredVolume || 0)))
            .map((rnk) => {
              const qualifyingVol = (Number(currentUser?.totalInvested || 0)) + (Number(currentUser?.teamVolume || 0));
              const reqVol = Math.max(1, Number(rnk.requiredVolume || 0));
              const pct = Math.min(100, Math.round((qualifyingVol / reqVol) * 100));
              const achieved = qualifyingVol >= Number(rnk.requiredVolume || 0) && String(currentUser?.rank || '').toLowerCase() === String(rnk.name || '').toLowerCase();
              const volMet = qualifyingVol >= Number(rnk.requiredVolume || 0);
              return (
                <div key={rnk.id} className={`p-4 rounded-lg border space-y-2.5 ${achieved ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/50'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Award size={15} strokeWidth={1.75} className={volMet ? 'text-emerald-600 shrink-0' : 'text-amber-700 shrink-0'} />
                      <span className="text-xs font-semibold text-slate-900 truncate">#{rnk.order} {rnk.name}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium border shrink-0 ${volMet ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white text-slate-600 border-slate-200'}`}>
                      {achieved ? 'Current Rank' : volMet ? 'Volume Met' : `${pct}%`}
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                    <div style={{ width: `${pct}%` }} className={`h-full rounded-full transition-all ${volMet ? 'bg-emerald-600' : 'bg-slate-900'}`} />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Target: <strong className="font-mono text-slate-900">{Number(rnk.requiredVolume || 0).toLocaleString()} USDT</strong></span>
                    <span className="font-mono font-semibold text-emerald-700">+{Number(rnk.fixedReward || 0).toLocaleString()} USDT</span>
                  </div>
                  {Number(rnk.requiredDirects || 0) > 0 && (
                    <div className="text-[10px] text-slate-500">Requires {rnk.requiredDirects} active direct referrals</div>
                  )}
                </div>
              );
            })}
        </div>
      </div>

      {/* UPGRADE MODAL */}
      {showUpgradeModal && nextLvlConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              Upgrade to Level {currentLvl + 1}: {nextLvlConfig.name}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Unlock higher network bonuses, fixed reward credits, and higher commission limits.
            </p>

            <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Required Upgrade Fee:</span>
                <span className="font-mono font-bold text-purple-700">
                  {nextLvlConfig.upgradeFee || 1000} USDT
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Achievement Reward Credited:</span>
                <span className="font-mono font-bold text-emerald-700">
                  +{nextLvlConfig.rewardAmount} USDT
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Your Deposit Wallet Balance:</span>
                <span className="font-mono font-bold text-slate-900">
                  {Number(currentUser?.depositWallet || 0).toFixed(2)} USDT
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-5">
              <button
                type="button"
                onClick={() => setShowUpgradeModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpgrade}
                disabled={loading || (currentUser?.depositWallet || 0) < (nextLvlConfig.upgradeFee || 1000)}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition disabled:bg-slate-300"
              >
                Confirm Upgrade (1,000 USDT)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
