import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useApp, DEFAULT_COMMISSION_RATES } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { WithdrawModal } from '../../components/modals/WithdrawModal';
import { DepositModal } from '../../components/modals/DepositModal';
import { BrandLogo } from '../../components/common/BrandLogo';
import {
  Users,
  Wallet,
  QrCode,
  Copy,
  Check,
  Share2,
  Award,
  ArrowUpRight,
  ChevronRight,
  ArrowDownCircle,
  Layers,
  Coins,
  X,
  Download,
  ShieldCheck,
  Building,
  HelpCircle,
} from 'lucide-react';

export const AgentDashboard = () => {
  const { currentUser, commissions, usersList, investments, earningsRanks, gatewaySettings, plans, commissionRates, showToast } = useApp();
  const l1Rate = Number((Array.isArray(commissionRates) && commissionRates[0] != null ? commissionRates[0] : DEFAULT_COMMISSION_RATES[0]));
  const bankAccountEnabled = Boolean(gatewaySettings?.bankAccountEnabled);
  const [copied, setCopied] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [showDeposit, setShowDeposit] = useState(false);
  const [dismissPulseBanner, setDismissPulseBanner] = useState(false);
  const [showRankCert, setShowRankCert] = useState(false);
  const [activityTab, setActivityTab] = useState('investments'); // 'investments' | 'team'

  const agentCode = currentUser?.agentId || currentUser?.referralCode || '';
  const referralLink = `${window.location.origin}/register?ref=${agentCode}`;
  const firstName = currentUser?.name?.trim().split(/\s+/)[0] || 'Investor';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      showToast('Referral link copied to clipboard.', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(
      `Explore Forex USDT investment plans with daily returns. Register using my invite link: ${referralLink}`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  const agentCommissions = useMemo(
    () => (commissions || []).filter((c) => c.agentId === agentCode),
    [commissions, agentCode]
  );

  // Resolve full 21-level downline team via BFS so dashboard My Team matches L1–L21 Team Directory
  const assignedUsers = useMemo(() => {
    const norm = (val) => String(val || '').trim().toLowerCase();
    const rootCode = norm(agentCode);
    if (!rootCode) return [];
    const visited = new Set([currentUser?.id].filter(Boolean));
    let frontier = new Set([rootCode, norm(currentUser?.referralCode), norm(currentUser?.id)].filter(Boolean));
    const list = [];
    for (let depth = 1; depth <= 21 && frontier.size > 0; depth++) {
      const nextFrontier = new Set();
      for (const u of usersList || []) {
        if (visited.has(u.id)) continue;
        const refKey = norm(u.referredBy);
        const agKey = norm(u.assignedAgent);
        const matched = frontier.has(refKey) || (depth === 1 && !refKey && frontier.has(agKey));
        if (!matched) continue;
        visited.add(u.id);
        list.push({ ...u, resolvedLevel: depth });
        [norm(u.referralCode), norm(u.agentId), norm(u.id)].filter(Boolean).forEach((k) => nextFrontier.add(k));
      }
      frontier = nextFrontier;
    }
    return list;
  }, [usersList, agentCode, currentUser]);

  const myInvestments = useMemo(
    () =>
      (investments || [])
        .filter((i) => i.userId === currentUser?.id)
        .sort((a, b) => String(b.startDate || b.createdAt || '').localeCompare(String(a.startDate || a.createdAt || ''))),
    [investments, currentUser?.id]
  );

  const myActiveContracts = useMemo(
    () => myInvestments.filter((i) => i.status === 'active').length,
    [myInvestments]
  );

  const unsettledCommission = agentCommissions
    .filter((c) => c.status !== 'settled')
    .reduce((sum, c) => sum + (Number(c.earnedAmount) || 0), 0);

  const commissionFor = (userId) =>
    agentCommissions
      .filter((c) => c.fromUserId === userId)
      .reduce((sum, c) => sum + (Number(c.earnedAmount) || 0), 0);

  const depositWallet = Number(currentUser?.depositWallet ?? 0);
  const fdWallet = Number(currentUser?.fdWallet ?? 0);
  const totalInvested = Number(currentUser?.totalInvested ?? 0);
  const earningsWallet = Number(currentUser?.earningsWallet ?? 0);
  const withdrawableBalance = earningsWallet + fdWallet;
  const totalBalance = depositWallet + fdWallet + totalInvested + earningsWallet;

  const latestCommission = agentCommissions[0];
  const teamVolume = Number(currentUser?.teamVolume ?? 0);
  const qualifyingVolume = totalInvested + teamVolume;
  const activeDirectCount = useMemo(() => {
    const rootKeys = new Set([agentCode, currentUser?.referralCode, currentUser?.id].filter(Boolean).map((k) => String(k).toLowerCase()));
    return (usersList || []).filter(
      (u) => u.id !== currentUser?.id && u.isActivated && u.status === 'active' && u.referredBy && rootKeys.has(String(u.referredBy).toLowerCase())
    ).length;
  }, [usersList, agentCode, currentUser]);

  const sortedRanks = useMemo(
    () =>
      (earningsRanks || [])
        .filter((r) => r.active !== false)
        .slice()
        .sort((a, b) => (Number(a.order || 0) - Number(b.order || 0)) || (Number(a.requiredVolume || 0) - Number(b.requiredVolume || 0))),
    [earningsRanks]
  );

  const nextRankTarget = useMemo(() => {
    if (sortedRanks.length === 0) return { name: 'Platinum Partner', requiredVolume: 250000, requiredDirects: 0, fixedReward: 0 };
    return (
      sortedRanks.find(
        (r) => qualifyingVolume < Number(r.requiredVolume || 0) || activeDirectCount < Number(r.requiredDirects || 0)
      ) || sortedRanks[sortedRanks.length - 1]
    );
  }, [sortedRanks, qualifyingVolume, activeDirectCount]);

  const rankTargetUsdt = Math.max(1, Number(nextRankTarget.requiredVolume || 250000));
  const rankProgressPct = Math.min(100, Math.round((qualifyingVolume / rankTargetUsdt) * 100));
  const partnerRank = currentUser?.rank || 'Bronze Partner';
  const isActivated = Boolean(currentUser?.isActivated);
  const isKycVerified = currentUser?.kycStatus === 'verified';
  const showSetupChecklist = !isActivated || myActiveContracts === 0 || !isKycVerified;

  const setupSteps = [
    {
      label: 'Add 100+ USDT to activate',
      done: isActivated,
      action: () => setShowDeposit(true),
      cta: 'Add Money',
    },
    {
      label: 'Start a Forex USDT plan',
      done: myActiveContracts > 0,
      to: '/agent/plans',
      cta: 'Browse Plans',
    },
    {
      label: 'Verify identity (KYC) for payouts',
      done: isKycVerified,
      to: '/agent/kyc',
      cta: 'Verify KYC',
    },
  ];

  return (
    <main className="space-y-5 text-[#0b0f19] antialiased">
      {/* 1. Latest Commission Alert (dismissible, clean hairline) */}
      {latestCommission && !dismissPulseBanner && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-white border border-[#e5e7eb] border-l-2 border-l-[#059669] flex items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#059669] shrink-0" aria-hidden="true" />
            <div className="truncate text-[#64748b]">
              <span className="font-medium text-[#0b0f19]">New payout credited</span>{' '}
              <span className="font-mono tabular-nums font-semibold text-[#059669]">
                +{formatUSDT(latestCommission.earnedAmount || 0)}
              </span>{' '}
              <span className="hidden sm:inline">
                from {latestCommission.fromUserName || 'Member'} (Level {latestCommission.level})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/agent/commissions"
              className="text-[#0b0f19] hover:text-[#059669] font-medium inline-flex items-center gap-1 transition-colors"
            >
              Ledger <ArrowUpRight size={13} strokeWidth={1.75} />
            </Link>
            <button
              type="button"
              onClick={() => setDismissPulseBanner(true)}
              className="p-1 rounded-md text-[#64748b] hover:text-[#0b0f19] hover:bg-[#f8fafc] transition-colors"
              aria-label="Dismiss notification"
            >
              <X size={14} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      {/* 2. Clear Portfolio Hero & Everyday Actions */}
      <section
        aria-label="Account overview"
        className="bg-white rounded-xl border border-[#e7dec7] overflow-hidden"
      >
        <div className="h-[2px] w-full bg-gradient-to-r from-[#b45309]/70 via-[#f59e0b] to-[#b45309]/70" />
        <div className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-medium bg-[#fcfaf5] text-[#0b0f19] border border-[#e7dec7]">
                <Award size={13} strokeWidth={1.75} className="text-[#b45309]" />
                {partnerRank}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-medium border ${
                  isActivated
                    ? 'bg-[#ecfdf5] text-[#059669] border-[#a7f3d0]'
                    : 'bg-[#fffbeb] text-[#b45309] border-[#fde68a]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${isActivated ? 'bg-[#059669]' : 'bg-[#d97706]'}`}
                  aria-hidden="true"
                />
                {isActivated ? 'Active Account' : 'Activation Needed'}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md font-medium bg-amber-50/70 text-amber-900 border border-amber-200/70">
                21-Level Unilevel
              </span>
              {isActivated && (
                <button
                  type="button"
                  onClick={() => setShowRankCert(true)}
                  className="text-[#64748b] hover:text-[#b45309] underline decoration-dotted font-medium transition-colors"
                >
                  Certificate
                </button>
              )}
            </div>

            <div className="pt-1">
              <p className="text-xs font-medium text-[#64748b]">
                Welcome, {firstName} · Total Portfolio Value
              </p>
              <h1 className="text-3xl sm:text-4xl font-semibold text-[#0b0f19] font-mono tabular-nums tracking-tight mt-0.5">
                {formatUSDT(totalBalance)}
              </h1>
              <p className="text-xs text-[#64748b] font-mono tabular-nums mt-1">
                Deposit {formatUSDT(depositWallet, false)} · FD Wallet{' '}
                <span className="text-[#059669] font-medium">{formatUSDT(fdWallet, false)}</span> · Invested{' '}
                {formatUSDT(totalInvested, false)} · Earnings{' '}
                <span className="text-amber-800 font-medium">{formatUSDT(earningsWallet, false)}</span>
              </p>
            </div>
          </div>

          {/* 3 Primary User-Friendly Actions */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#efe7d3]">
            <div className="lg:text-right">
              <span className="text-[11px] uppercase tracking-wider font-medium text-[#64748b] block">
                Available to Withdraw (Earnings + FD)
              </span>
              <span className="text-xl sm:text-2xl font-semibold text-[#059669] font-mono tabular-nums block">
                {formatUSDT(withdrawableBalance)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDeposit(true)}
                className="px-4 py-2 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] text-white font-medium text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.99]"
              >
                <ArrowDownCircle size={15} strokeWidth={1.75} className="text-amber-400" />
                Add Money
              </button>
              <Link
                to="/agent/plans"
                className="px-4 py-2 rounded-lg bg-white hover:bg-[#fcfaf5] text-[#0b0f19] border border-[#e7dec7] hover:border-amber-400/70 font-medium text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Layers size={15} strokeWidth={1.75} className="text-[#b45309]" />
                Explore Plans
              </Link>
              <button
                type="button"
                onClick={() => setShowWithdraw(true)}
                className="px-4 py-2 rounded-lg bg-white hover:bg-[#fcfaf5] text-[#0b0f19] border border-[#e7dec7] hover:border-amber-400/70 font-medium text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Wallet size={15} strokeWidth={1.75} className="text-[#64748b]" />
                Withdraw
              </button>
            </div>
          </div>
        </div>

        {/* Guided 3-Step Onboarding Strip for New / Unverified Users */}
        {showSetupChecklist && (
          <div className="pt-4 border-t border-[#e5e7eb] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0b0f19]">Quick Account Setup</span>
              <span className="text-[#64748b] font-mono tabular-nums">
                {setupSteps.filter((s) => s.done).length}/3 complete
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {setupSteps.map((step, i) => (
                <div
                  key={step.label}
                  className={`px-3.5 py-2.5 rounded-lg border flex items-center justify-between gap-2 text-xs ${
                    step.done
                      ? 'bg-[#f9fafb] border-[#e5e7eb] text-[#64748b]'
                      : 'bg-white border-[#e5e7eb] text-[#0b0f19]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono font-semibold shrink-0 ${
                        step.done
                          ? 'bg-[#ecfdf5] text-[#059669] border border-[#a7f3d0]'
                          : 'bg-[#0f172a] text-white'
                      }`}
                    >
                      {step.done ? <Check size={12} strokeWidth={2.2} /> : i + 1}
                    </span>
                    <span className={`truncate ${step.done ? 'line-through' : 'font-medium'}`}>
                      {step.label}
                    </span>
                  </div>
                  {!step.done &&
                    (step.to ? (
                      <Link
                        to={step.to}
                        className="text-[#0b0f19] hover:text-[#b45309] font-medium shrink-0 inline-flex items-center gap-0.5"
                      >
                        {step.cta} <ChevronRight size={13} />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={step.action}
                        className="text-[#0b0f19] hover:text-[#b45309] font-medium shrink-0 inline-flex items-center gap-0.5"
                      >
                        {step.cta} <ChevronRight size={13} />
                      </button>
                    ))}
                </div>
              ))}
            </div>
          </div>
        )}
        </div>
      </section>

      {/* 3. Four Core Wallet & FD Cards */}
      <section aria-label="Wallets and portfolio" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white border border-[#e7dec7] fintech-card-hover flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#64748b] block">
              Deposit Capital Wallet
            </span>
            <div className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-[#0b0f19] truncate">
              {formatUSDT(depositWallet)}
            </div>
            <p className="text-xs text-[#64748b]">Ready for $100+ FD plans</p>
          </div>
          <button
            type="button"
            onClick={() => setShowDeposit(true)}
            className="px-3.5 py-2 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <ArrowDownCircle size={14} strokeWidth={1.75} className="text-amber-400" /> Add Funds
          </button>
        </div>

        <div className="p-5 rounded-xl bg-gradient-to-br from-white to-emerald-50/35 border border-emerald-200 fintech-card-hover flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#059669] block">
              FD Wallet (Daily Interest)
            </span>
            <div className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-[#059669] truncate">
              {formatUSDT(fdWallet)}
            </div>
            <p className="text-xs text-[#64748b]">
              +{formatUSDT(myInvestments.filter((i) => i.status === 'active').reduce((s, i) => s + Number(i.dailyReturn || 0), 0), false)}/day credited daily
            </p>
          </div>
          <Link
            to="/agent/wallet"
            className="px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-medium inline-flex items-center gap-1 shrink-0 transition-colors"
          >
            FD Log
          </Link>
        </div>

        <div className="p-5 rounded-xl bg-white border border-[#e7dec7] fintech-card-hover flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#64748b] block">
              Active Forex Portfolio
            </span>
            <div className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-[#0b0f19] truncate">
              {formatUSDT(totalInvested)}
            </div>
            <Link
              to="/agent/investments"
              className="text-xs text-[#64748b] hover:text-[#b45309] inline-flex items-center gap-1 transition-colors"
            >
              <span className="tabular-nums">
                {myActiveContracts} active {myActiveContracts === 1 ? 'plan' : 'plans'}
              </span>
              <ArrowUpRight size={12} strokeWidth={1.75} />
            </Link>
          </div>
          <Link
            to="/agent/plans"
            className="px-3.5 py-2 rounded-lg bg-[#fcfaf5] hover:bg-amber-50/70 text-[#0b0f19] border border-[#e7dec7] text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <Layers size={14} strokeWidth={1.75} className="text-[#b45309]" /> Forex Plans
          </Link>
        </div>

        <div className="p-5 rounded-xl bg-white border border-[#e7dec7] fintech-card-hover flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#64748b] block">
              Account &amp; KYC Status
            </span>
            <div
              className={`text-xl font-semibold truncate ${
                isKycVerified ? 'text-[#059669]' : 'text-[#b45309]'
              }`}
            >
              {isKycVerified
                ? 'Verified'
                : currentUser?.kycStatus === 'pending'
                ? 'Under Review'
                : 'KYC Required'}
            </div>
            <p className="text-xs text-[#64748b] tabular-nums">
              Level {currentUser?.currentLevel || 1} · {bankAccountEnabled ? 'Bank + Crypto' : 'BEP-20 / TRC-20'}
            </p>
          </div>
          <Link
            to={isKycVerified ? '/agent/wallet' : '/agent/kyc'}
            className="px-3.5 py-2 rounded-lg bg-[#fcfaf5] hover:bg-amber-50/70 text-[#0b0f19] border border-[#e7dec7] text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <ShieldCheck size={14} strokeWidth={1.75} className="text-[#b45309]" />
            {isKycVerified ? 'All Transactions' : 'Verify KYC'}
          </Link>
        </div>
      </section>

      {/* 3b. Active $100+ USDT Fixed Deposit Plans Strip */}
      {(plans || []).length > 0 && (
        <section
          aria-label="USDT Fixed Deposit plans"
          className="bg-white rounded-xl border border-[#e7dec7] p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#0b0f19]">USDT Fixed Deposit Plans ($100+ Minimum)</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                Daily Interest &rarr; FD Wallet
              </span>
            </div>
            <Link
              to="/agent/plans"
              className="text-xs font-medium text-[#b45309] hover:text-[#92400e] inline-flex items-center gap-1 transition-colors"
            >
              <span>Invest in FD Plans</span>
              <ChevronRight size={14} />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 tabular-nums">
            {(plans || []).slice(0, 3).map((p) => {
              const monthlyPct = Number(p.monthlyRoi || ((Number(p.dailyRoi || 0) * 30).toFixed(2)));
              const months = Math.max(1, Math.round((Number(p.tenureDays || 90)) / 30));
              return (
                <Link
                  key={p.id}
                  to="/agent/plans"
                  className="p-3.5 rounded-lg bg-[#fcfaf5] border border-[#e7dec7] fintech-card-hover flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#0b0f19] truncate">{p.name}</div>
                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                      {months}M ({p.tenureDays}d) · Min {formatUSDT(Math.max(100, Number(p.minAmount || 100)), false)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold font-mono text-emerald-700">{monthlyPct}%/mo</div>
                    <div className="text-[10px] font-mono text-amber-800">{p.dailyRoi}%/day</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Two-Column Main Workspace: My Activity + Referral Invite */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left (7 cols): Tabbed Active Plans & Referral Team Table */}
        <section
          aria-label="Recent investments and referral team"
          className="lg:col-span-7 bg-white rounded-xl border border-[#e7dec7] overflow-hidden flex flex-col"
        >
          <div className="px-5 py-3.5 border-b border-[#e5e7eb] flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Dashboard activity views"
              className="inline-flex p-1 rounded-lg bg-[#f6f7f9] border border-[#e5e7eb] text-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activityTab === 'investments'}
                onClick={() => setActivityTab('investments')}
                className={`px-3 py-1.5 rounded-md font-medium transition ${
                  activityTab === 'investments'
                    ? 'bg-white text-[#0b0f19] shadow-2xs border border-[#e5e7eb]'
                    : 'text-[#64748b] hover:text-[#0b0f19]'
                }`}
              >
                My Plans ({myInvestments.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activityTab === 'team'}
                onClick={() => setActivityTab('team')}
                className={`px-3 py-1.5 rounded-md font-medium transition ${
                  activityTab === 'team'
                    ? 'bg-white text-[#0b0f19] shadow-2xs border border-[#e5e7eb]'
                    : 'text-[#64748b] hover:text-[#0b0f19]'
                }`}
              >
                My Team ({assignedUsers.length})
              </button>
            </div>

            <Link
              to={activityTab === 'investments' ? '/agent/investments' : '/agent/team'}
              className="text-xs font-medium text-[#0b0f19] hover:text-[#b45309] inline-flex items-center gap-1 transition-colors"
            >
              <span>View all</span>
              <ChevronRight size={14} strokeWidth={1.75} />
            </Link>
          </div>

          <div className="overflow-x-auto flex-1">
            {activityTab === 'investments' ? (
              <table aria-label="My investments" className="w-full text-left text-xs min-w-[540px]">
                <thead className="bg-[#f9fafb] border-b border-[#e5e7eb] text-[#64748b] text-[11px] font-medium uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="py-2.5 px-5">Plan</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Amount</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Daily ROI</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Earned</th>
                    <th scope="col" className="py-2.5 px-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb]">
                  {myInvestments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 px-5 text-center text-[#64748b] space-y-2">
                        <p>You do not have any active Forex USDT plans yet.</p>
                        <Link
                          to="/agent/plans"
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#0f172a] text-white font-medium text-xs"
                        >
                          Browse Forex Plans <ChevronRight size={13} />
                        </Link>
                      </td>
                    </tr>
                  ) : (
                    myInvestments.slice(0, 6).map((inv) => {
                      const effDailyPct =
                        Number(inv.dailyRoi || 0) > 0
                          ? Number(inv.dailyRoi)
                          : Number(inv.amount || 0) > 0 && Number(inv.dailyReturn || 0) > 0
                          ? (Number(inv.dailyReturn) / Number(inv.amount)) * 100
                          : 0;
                      return (
                      <tr key={inv.id} className="hover:bg-[#fcfaf5] transition-colors">
                        <td className="py-3 px-5">
                          <div className="font-medium text-[#0b0f19]">{inv.planName}</div>
                          <div className="text-[11px] text-[#64748b] font-mono">
                            {String(inv.startDate || '').slice(0, 10)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#0b0f19]">
                          {formatUSDT(inv.amount || 0, false)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#64748b]">
                          <div>{effDailyPct.toFixed(2)}%</div>
                          {Number(inv.dailyReturn || 0) > 0 && (
                            <div className="text-[10px] text-[#059669]">+{formatUSDT(inv.dailyReturn, false)}/d</div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#059669]">
                          +{formatUSDT(inv.totalEarned || 0, false)}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium capitalize border ${
                              inv.status === 'active'
                                ? 'bg-[#ecfdf5] text-[#059669] border-[#a7f3d0]'
                                : 'bg-[#f6f7f9] text-[#64748b] border-[#e5e7eb]'
                            }`}
                          >
                            {inv.status || 'active'}
                          </span>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : (
              <table aria-label="Team activity" className="w-full text-left text-xs min-w-[540px]">
                <thead className="bg-[#f9fafb] border-b border-[#e5e7eb] text-[#64748b] text-[11px] font-medium uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="py-2.5 px-5">Member</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Invested</th>
                    <th scope="col" className="py-2.5 px-3 text-center">KYC</th>
                    <th scope="col" className="py-2.5 px-5 text-right">Your Bonus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb]">
                  {assignedUsers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 px-5 text-center text-[#64748b]">
                        Share your invite link on the right to start building your team.
                      </td>
                    </tr>
                  ) : (
                    assignedUsers.slice(0, 6).map((u) => (
                      <tr key={u.id} className="hover:bg-[#fcfaf5] transition-colors">
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-[#0b0f19]">{u.name}</span>
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-amber-50 text-amber-900 border border-amber-200">
                              L{u.resolvedLevel || 1}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#64748b] font-mono tabular-nums">
                            {u.phone || u.email}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums font-medium text-[#0b0f19] text-right">
                          {formatUSDT(u.totalInvested || 0, false)}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                              u.kycStatus === 'verified'
                                ? 'bg-[#ecfdf5] text-[#059669] border-[#a7f3d0]'
                                : 'bg-[#fffbeb] text-[#b45309] border-[#fde68a]'
                            }`}
                          >
                            {u.kycStatus === 'verified' ? 'Verified' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums font-medium text-[#059669]">
                          +{formatUSDT(commissionFor(u.id), false)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Right (5 cols): Invite Friends & Partner Progress */}
        <div className="lg:col-span-5 space-y-5">
          <section
            aria-label="Referral link and partner stats"
            className="bg-white rounded-xl border border-[#e7dec7] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#0b0f19]">Invite &amp; Earn across 21 Levels</h2>
                <p className="text-xs text-[#64748b] font-mono tabular-nums mt-0.5">
                  Code: <strong className="text-amber-900">{agentCode}</strong> · {l1Rate}% L1 + Unlimited Width
                </p>
              </div>
              <Link
                to="/agent/referrals"
                className="text-xs font-medium text-[#64748b] hover:text-[#b45309] inline-flex items-center gap-1 transition-colors"
              >
                <QrCode size={14} strokeWidth={1.75} /> QR Poster
              </Link>
            </div>

            <div className="px-3 py-2 rounded-lg bg-[#fcfaf5] border border-[#e7dec7] text-[#0b0f19] font-mono text-xs truncate select-all">
              {referralLink}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 py-2 rounded-lg bg-white hover:bg-[#f8fafc] text-[#0b0f19] font-medium text-xs transition-colors inline-flex items-center justify-center gap-1.5 border border-[#e5e7eb]"
              >
                {copied ? (
                  <Check size={14} strokeWidth={1.75} className="text-[#059669]" />
                ) : (
                  <Copy size={14} strokeWidth={1.75} className="text-[#64748b]" />
                )}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={handleWhatsAppShare}
                className="px-3 py-2 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] text-white font-medium text-xs transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <Share2 size={14} strokeWidth={1.75} /> WhatsApp Share
              </button>
            </div>

            {/* Clean Partner Summary Strip */}
            <div className="pt-3 border-t border-[#e5e7eb] grid grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[#f9fafb] border border-[#e5e7eb] min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-[#64748b] block truncate">
                  Team Volume
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#0b0f19] mt-0.5 block truncate">
                  {formatUSDT(teamVolume, false)}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#f9fafb] border border-[#e5e7eb] min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-[#64748b] block truncate">
                  Earned Total
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#059669] mt-0.5 block truncate">
                  {formatUSDT(currentUser?.totalEarned ?? 0, false)}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#f9fafb] border border-[#e5e7eb] min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-[#64748b] block truncate">
                  Pending
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#0b0f19] mt-0.5 block truncate">
                  {formatUSDT(unsettledCommission, false)}
                </span>
              </div>
            </div>

            {/* Dynamic Rank Milestone Bar */}
            <div className="pt-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#64748b]">
                <span>Next Target: {nextRankTarget.name}</span>
                <span className="font-mono tabular-nums text-[#0b0f19] font-medium">
                  {rankProgressPct}%
                </span>
              </div>
              <div
                className="w-full h-1.5 rounded-full bg-[#f1f5f9] overflow-hidden"
                role="progressbar"
                aria-valuenow={rankProgressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Rank progression"
              >
                <div
                  style={{ width: `${rankProgressPct}%` }}
                  className="h-full bg-gradient-to-r from-[#b45309] to-[#f59e0b] rounded-full transition-all duration-500"
                />
              </div>
              <p className="text-[11px] text-[#64748b] font-mono tabular-nums">
                {qualifyingVolume >= rankTargetUsdt && activeDirectCount >= Number(nextRankTarget.requiredDirects || 0)
                  ? `Achieved ${nextRankTarget.name}`
                  : `${formatUSDT(Math.max(0, rankTargetUsdt - qualifyingVolume), false)} needed for ${nextRankTarget.name}${
                      Number(nextRankTarget.fixedReward || 0) > 0 ? ` (+${formatUSDT(nextRankTarget.fixedReward, false)} bonus)` : ''
                    }`}
              </p>
            </div>
          </section>

          {/* Everyday Shortcuts */}
          <section
            aria-label="Quick shortcuts"
            className="bg-white rounded-xl border border-[#e7dec7] grid grid-cols-3 divide-x divide-[#e7dec7] text-xs"
          >
            <Link
              to={bankAccountEnabled ? '/agent/bank-accounts' : '/agent/plans'}
              className="p-3.5 hover:bg-[#fcfaf5] flex flex-col items-center justify-center gap-1.5 text-[#0b0f19] font-medium transition-colors"
            >
              {bankAccountEnabled ? (
                <>
                  <Building size={16} strokeWidth={1.75} className="text-[#b45309]" />
                  <span>Bank Setup</span>
                </>
              ) : (
                <>
                  <Layers size={16} strokeWidth={1.75} className="text-[#b45309]" />
                  <span>FD Plans</span>
                </>
              )}
            </Link>
            <Link
              to="/agent/earnings"
              className="p-3.5 hover:bg-[#fcfaf5] flex flex-col items-center justify-center gap-1.5 text-[#0b0f19] font-medium transition-colors"
            >
              <Coins size={16} strokeWidth={1.75} className="text-[#b45309]" />
              <span>Earnings</span>
            </Link>
            <Link
              to="/agent/support"
              className="p-3.5 hover:bg-[#fcfaf5] flex flex-col items-center justify-center gap-1.5 text-[#0b0f19] font-medium transition-colors"
            >
              <HelpCircle size={16} strokeWidth={1.75} className="text-[#64748b]" />
              <span>Support</span>
            </Link>
          </section>
        </div>
      </div>

      {/* Typographic Rank Certificate Modal */}
      {showRankCert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rank-cert-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f172a]/50 backdrop-blur-xs"
        >
          <div className="bg-white rounded-xl p-6 max-w-lg w-full space-y-5 border border-[#e7dec7] shadow-lg">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-amber-800">
                Partner Credential
              </span>
              <button
                type="button"
                onClick={() => setShowRankCert(false)}
                className="p-1.5 rounded-lg text-[#64748b] hover:text-[#0b0f19] hover:bg-[#fcfaf5] transition-colors"
                aria-label="Close certificate"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>

            <div className="p-6 sm:p-8 rounded-lg border border-[#e7dec7] bg-[#fcfaf5] space-y-5 text-center">
              <div className="flex justify-center">
                <BrandLogo variant="mark" size="md" />
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-medium tracking-widest text-[#64748b] uppercase block">
                  Certificate of Rank Recognition
                </span>
                <h3
                  id="rank-cert-title"
                  className="text-xl font-semibold font-['Space_Grotesk'] text-[#0b0f19]"
                >
                  {partnerRank}
                </h3>
              </div>

              <p className="text-xs text-[#64748b] leading-relaxed max-w-sm mx-auto">
                Issued to <strong className="text-[#0b0f19] font-semibold">{currentUser?.name || 'Partner'}</strong>{' '}
                <span className="font-mono">({agentCode})</span> in recognition of verified Forex USDT
                team leadership and compliance standing.
              </p>

              <div className="pt-4 border-t border-[#e5e7eb] flex items-center justify-between text-[11px] font-mono tabular-nums text-[#64748b]">
                <span>Issued {String(currentUser?.activatedAt || currentUser?.createdAt || new Date().toISOString()).slice(0, 10)}</span>
                <span className="text-[#059669] font-medium inline-flex items-center gap-1 font-sans">
                  <ShieldCheck size={13} strokeWidth={1.75} /> Verified Standing
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRankCert(false)}
                className="px-4 py-2 rounded-lg bg-white hover:bg-[#f8fafc] text-[#0b0f19] border border-[#e5e7eb] font-medium text-xs transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] text-white font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <Download size={14} strokeWidth={1.75} /> Download Certificate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deposit & Withdrawal Modals */}
      <DepositModal isOpen={showDeposit} onClose={() => setShowDeposit(false)} />
      <WithdrawModal isOpen={showWithdraw} onClose={() => setShowWithdraw(false)} />
    </main>
  );
};
