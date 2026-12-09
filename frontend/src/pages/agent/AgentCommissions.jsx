import React, { useState, useMemo } from 'react';
import { useApp, DEFAULT_COMMISSION_RATES } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import {
  TrendingUp,
  Percent,
  ArrowUpRight,
  Award,
  Calendar,
  Layers,
  ChevronRight,
  X,
  Calculator,
  CheckCircle2,
  Sparkles,
  Info,
  DollarSign,
  ShieldCheck,
} from 'lucide-react';

export const AgentCommissions = () => {
  const { currentUser, commissions, usersList, earningsRanks, commissionRates } = useApp();
  const rates = Array.isArray(commissionRates) && commissionRates.length >= 21 ? commissionRates : DEFAULT_COMMISSION_RATES;
  const r1 = Number(rates[0] ?? 3);
  const r2 = Number(rates[1] ?? 2);
  const r3 = Number(rates[2] ?? 1.5);
  const r4 = Number(rates[3] ?? 1);
  const r21 = Number(rates[20] ?? 0.1);
  const totalRatePct = rates.reduce((sum, r) => sum + Number(r || 0), 0);
  const [selectedCommission, setSelectedCommission] = useState(null);
  // Work 15.6: Override Earning Potential Live Simulator State
  const [simVolL1, setSimVolL1] = useState(10000);
  const [simVolL2, setSimVolL2] = useState(25000);
  const [simVolL3, setSimVolL3] = useState(50000);

  const agentCode = currentUser?.agentId || currentUser?.referralCode || '';
  const agentCommissions = useMemo(
    () => (commissions || []).filter((c) => String(c.agentId || '').toLowerCase() === String(agentCode || '').toLowerCase()),
    [commissions, agentCode]
  );

  const totalCommissionsEarned = agentCommissions.reduce(
    (acc, curr) => acc + (Number(curr.earnedAmount) || 0),
    0
  );

  const rootKeys = useMemo(
    () => new Set([agentCode, currentUser?.referralCode, currentUser?.id].filter(Boolean).map((k) => String(k).toLowerCase())),
    [agentCode, currentUser]
  );

  const myDirects = useMemo(
    () =>
      (usersList || []).filter(
        (u) => u.id !== currentUser?.id && u.isActivated && u.status === 'active' && u.referredBy && rootKeys.has(String(u.referredBy).toLowerCase())
      ),
    [usersList, currentUser?.id, rootKeys]
  );

  const activeInvestorsCount = myDirects.length;
  const teamVolume = Number(currentUser?.totalInvested || 0) + Number(currentUser?.teamVolume || 0);

  const sortedRanks = useMemo(
    () =>
      (earningsRanks || [])
        .filter((r) => r.active !== false)
        .slice()
        .sort((a, b) => (Number(a.order || 0) - Number(b.order || 0)) || (Number(a.requiredVolume || 0) - Number(b.requiredVolume || 0))),
    [earningsRanks]
  );

  const nextRankConfig = useMemo(() => {
    if (sortedRanks.length === 0) return { name: 'Platinum Ambassador', requiredVolume: 50000, requiredDirects: 15, fixedReward: 1000, rewardPercent: 10 };
    return (
      sortedRanks.find(
        (r) => teamVolume < Number(r.requiredVolume || 0) || activeInvestorsCount < Number(r.requiredDirects || 0)
      ) || sortedRanks[sortedRanks.length - 1]
    );
  }, [sortedRanks, teamVolume, activeInvestorsCount]);

  const currentRank = currentUser?.rank || 'Bronze Partner';
  const nextRank = nextRankConfig.name;
  const targetVolume = Math.max(1, Number(nextRankConfig.requiredVolume || 50000));
  const targetInvestors = Math.max(0, Number(nextRankConfig.requiredDirects || 0));

  const volumeProgress = Math.min(100, Math.round((teamVolume / targetVolume) * 100));
  const investorsProgress = targetInvestors > 0 ? Math.min(100, Math.round((activeInvestorsCount / targetInvestors) * 100)) : 100;
  const overallProgress = targetInvestors > 0 ? Math.round((volumeProgress + investorsProgress) / 2) : volumeProgress;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
              Commissions &amp; Rank
            </h1>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
              {currentRank}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Direct {r1}% sponsor payouts &amp; L2–L21 cascading team overrides ({totalRatePct.toFixed(2)}% total · unlimited width)
          </p>
        </div>

        <div className="px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center gap-3 shrink-0 tabular-nums">
          <div>
            <span className="text-[11px] text-slate-500 font-medium block">Total Credited</span>
            <span className="text-lg font-semibold text-emerald-700 font-mono">
              {formatUSDT(totalCommissionsEarned)}
            </span>
          </div>
        </div>
      </div>

      {/* Rank Qualification Milestone Tracker */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
              <Award size={16} strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 text-sm">
                Next Rank Target: <span className="text-amber-700">{nextRank}</span>
              </h3>
              <p className="text-xs text-slate-500">
                {Number(nextRankConfig?.fixedReward || 0) > 0
                  ? `${Number(nextRankConfig.fixedReward).toLocaleString()} USDT milestone bonus when target reached`
                  : `${nextRankConfig?.rewardPercent || 2}% rank reward tier`}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-md text-xs font-mono font-semibold tabular-nums bg-slate-900 text-white self-start sm:self-auto">
            {overallProgress}% Qualified
          </span>
        </div>

        {/* Dual Progress Bars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 tabular-nums">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-600">Team Volume</span>
              <span className="font-mono text-slate-900">
                {formatUSDT(teamVolume, false)} / {formatUSDT(targetVolume, false)} ({volumeProgress}%)
              </span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
              <div
                className="bg-amber-600 h-2 rounded-full transition-all duration-500"
                style={{ width: `${volumeProgress}%` }}
              ></div>
            </div>
            <p className="text-[11px] text-slate-500">
              Remaining: {formatUSDT(Math.max(0, targetVolume - teamVolume), false)}
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-600">Active Investors</span>
              <span className="font-mono text-slate-900">
                {activeInvestorsCount} / {targetInvestors} ({investorsProgress}%)
              </span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
              <div
                className="bg-emerald-600 h-2 rounded-full transition-all duration-500"
                style={{ width: `${investorsProgress}%` }}
              ></div>
            </div>
            <p className="text-[11px] text-slate-500">
              Remaining: {Math.max(0, targetInvestors - activeInvestorsCount)} funded members
            </p>
          </div>
        </div>
      </div>

      {/* Override Earning Potential Live Simulator */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center">
              <Calculator size={16} strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 text-sm">
                Commission Simulator
              </h3>
              <p className="text-xs text-slate-500">
                Direct {r1}% L1 + overrides ({r2}% L2, {r3}% L3)
              </p>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-medium bg-slate-50 text-slate-700 border border-slate-200 self-start sm:self-auto">
            Forecast
          </span>
        </div>

        {/* Sliders for Level 1, 2, 3 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex justify-between items-center text-xs font-medium">
              <span className="text-emerald-700">Level 1 (Direct {r1}%)</span>
              <span className="font-mono text-slate-900">{formatUSDT(simVolL1, false)}</span>
            </div>
            <input
              type="range"
              aria-label="Simulate Level 1 Volume"
              min="1000"
              max="100000"
              step="1000"
              value={simVolL1}
              onChange={(e) => setSimVolL1(Number(e.target.value))}
              className="w-full accent-slate-900 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Payout</span>
              <span className="font-mono font-semibold text-emerald-700">+{formatUSDT((simVolL1 * r1) / 100, false)}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex justify-between items-center text-xs font-medium">
              <span className="text-slate-700">Level 2 (Override {r2}%)</span>
              <span className="font-mono text-slate-900">{formatUSDT(simVolL2, false)}</span>
            </div>
            <input
              type="range"
              aria-label="Simulate Level 2 Volume"
              min="1000"
              max="250000"
              step="5000"
              value={simVolL2}
              onChange={(e) => setSimVolL2(Number(e.target.value))}
              className="w-full accent-slate-900 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Payout</span>
              <span className="font-mono font-semibold text-slate-900">+{formatUSDT((simVolL2 * r2) / 100, false)}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex justify-between items-center text-xs font-medium">
              <span className="text-slate-700">Level 3 (Override {r3}%)</span>
              <span className="font-mono text-slate-900">{formatUSDT(simVolL3, false)}</span>
            </div>
            <input
              type="range"
              aria-label="Simulate Level 3 Volume"
              min="5000"
              max="500000"
              step="10000"
              value={simVolL3}
              onChange={(e) => setSimVolL3(Number(e.target.value))}
              className="w-full accent-slate-900 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Payout</span>
              <span className="font-mono font-semibold text-slate-900">+{formatUSDT((simVolL3 * r3) / 100, false)}</span>
            </div>
          </div>
        </div>

        {/* Projected Total Banner */}
        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 tabular-nums">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Projected Earnings (L1–L3)</div>
            <div className="text-xl font-semibold font-mono text-emerald-700">
              {formatUSDT((simVolL1 * r1 + simVolL2 * r2 + simVolL3 * r3) / 100)}
            </div>
          </div>
          <div className="text-xs text-slate-500 max-w-sm">
            Additional L4 through L21 unilevel overrides ({r4}% down to {r21}%) accrue automatically with unlimited members at every tier ({totalRatePct.toFixed(2)}% total).
          </div>
        </div>
      </div>

      {/* Commission Ledger Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Commission Ledger
            </h3>
            <p className="text-xs text-slate-500">
              Click any row for rate slab breakdown
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {agentCommissions.length} records
          </span>
        </div>

        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Commission Ledger">
          <table className="w-full text-left text-xs min-w-[800px] tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider font-semibold sticky top-0 z-10">
              <tr>
                <th scope="col" className="py-3 px-4">Ledger Ref</th>
                <th scope="col" className="py-3 px-4">Downline Member</th>
                <th scope="col" className="py-3 px-4">Tier</th>
                <th scope="col" className="py-3 px-4 text-right">Capital</th>
                <th scope="col" className="py-3 px-4 text-center">Rate</th>
                <th scope="col" className="py-3 px-4 text-right">Commission</th>
                <th scope="col" className="py-3 px-4 text-center">Status</th>
                <th scope="col" className="py-3 px-4 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {agentCommissions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <p className="font-medium text-slate-700">No commission records yet</p>
                    <p className="text-slate-400 text-xs mt-0.5">Credits appear automatically when downline members invest.</p>
                  </td>
                </tr>
              ) : (
                agentCommissions.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setSelectedCommission(c)}
                    className="hover:bg-slate-50 transition cursor-pointer group"
                    title="Click to inspect calculation sheet"
                  >
                    <td className="py-3.5 px-4 font-mono font-medium text-slate-700">{c.id}</td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 group-hover:text-amber-700 transition">
                        {c.fromUserName || 'Downline Member'}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">{c.fromUserId || 'USER'}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                          Number(c.level) === 1
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        L{c.level}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-medium text-slate-800 text-right">
                      {formatUSDT(c.investmentSum || 0)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-md font-mono font-medium bg-slate-50 text-slate-700 border border-slate-200">
                        {c.percentage || ({ 1: 8, 2: 4, 3: 2, 4: 1, 5: 0.5 }[Number(c.level)] || 0.5)}%
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-emerald-700 font-mono text-right">
                      +{formatUSDT(c.earnedAmount || 0)}
                    </td>
                    <td className="py-4 px-4 text-center">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 capitalize">
                        {c.status || 'credited'}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right text-slate-600 font-mono whitespace-nowrap">
                      {c.createdAt || 'Recent'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Commission Calculation Sheet Modal (Work 2.7) */}
      {selectedCommission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center font-bold">
                  <Calculator size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                    Commission Calculation Sheet
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">Ref: {selectedCommission.id}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedCommission(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {/* Calculation Audit Sheet */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Downline Investor:</span>
                <strong className="text-slate-900 font-bold">{selectedCommission.fromUserName || 'Investor'}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Network Tier Level:</span>
                <span className="font-bold text-slate-800">Level {selectedCommission.level} Downline</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Investor Contract Capital:</span>
                <span className="font-mono font-bold text-slate-900">
                  {formatUSDT(selectedCommission.investmentSum || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Applicable Commission Slab:</span>
                <span className="font-mono font-bold text-amber-700">
                  {selectedCommission.percentage || (Number(selectedCommission.level) === 1 ? 8 : 3)}%
                </span>
              </div>

              {/* Math Equation Formula */}
              <div className="pt-2 border-t border-slate-200 bg-white p-3 rounded-xl border border-dashed border-slate-300">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block mb-1">
                  Formula Verification:
                </span>
                <div className="font-mono text-xs text-slate-800">
                  {formatUSDT(selectedCommission.investmentSum || 0)} ×{' '}
                  {selectedCommission.percentage || (Number(selectedCommission.level) === 1 ? 8 : 3)}% ={' '}
                  <strong className="text-emerald-700 font-bold">
                    +{formatUSDT(selectedCommission.earnedAmount || 0)}
                  </strong>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px]">
                <span className="text-slate-500">Settlement Destination:</span>
                <span className="font-medium text-emerald-800 flex items-center gap-1">
                  <ShieldCheck size={12} className="text-emerald-600" /> Commission Earnings Wallet
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedCommission(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800 transition"
              >
                Close Audit Sheet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
