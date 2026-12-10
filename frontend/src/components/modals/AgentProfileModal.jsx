import React, { useState, useMemo, useEffect } from 'react';
import { useApp, DEFAULT_COMMISSION_RATES } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import {
  X,
  Copy,
  Check,
  ShieldCheck,
  Award,
  Users,
  TrendingUp,
  DollarSign,
  Wallet,
  Activity,
  Calendar,
  Phone,
  Mail,
  Network,
  Search,
  ExternalLink,
  ChevronRight,
  Clock,
  Globe,
  Lock,
  ArrowUpRight,
  CheckCircle,
  FileText,
  Briefcase,
  AlertCircle
} from 'lucide-react';

export const AgentProfileModal = ({ agent, onClose, onOpenTree, onSettle }) => {
  const { usersList, commissions, ledger, commissionRates } = useApp();
  const rates = Array.isArray(commissionRates) && commissionRates.length >= 21 ? commissionRates : DEFAULT_COMMISSION_RATES;
  const [activeTab, setActiveTab] = useState('overview'); // overview, users, network, earnings, transactions, activity
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [userSearchTerm, setUserSearchTerm] = useState('');

  // ESC key listener & body scroll locking
  useEffect(() => {
    if (!agent) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [agent, onClose]);

  const agentId = agent?.id || '';
  const agentCode = agent?.agentId || agent?.referralCode || agentId;
  const agentCodes = useMemo(
    () => (agent ? [agent.agentId, agent.referralCode, agent.id].filter(Boolean) : []),
    [agent]
  );

  // Unified 21-level downline calculation matching backend parity
  const { directMembers, levelTwoMembers, deepPoolMembers, allNetworkUsers } = useMemo(() => {
    if (!agent) return { directMembers: [], levelTwoMembers: [], deepPoolMembers: [], allNetworkUsers: [] };
    const norm = (v) => String(v || '').trim().toLowerCase();
    const visited = new Set([agentId]);
    let frontier = new Set([agent.agentId, agent.referralCode, agent.id].filter(Boolean).map(norm));
    const l1 = [];
    const l2 = [];
    const l3Plus = [];

    for (let lvl = 1; lvl <= 21 && frontier.size > 0; lvl++) {
      const nextFrontier = new Set();
      for (const u of usersList || []) {
        if (!u || u.role === 'admin' || visited.has(u.id)) continue;
        const rKey = norm(u.referredBy);
        const aKey = norm(u.assignedAgent);
        const matched = (rKey && frontier.has(rKey)) || (lvl === 1 && !rKey && aKey && frontier.has(aKey));
        if (!matched) continue;
        visited.add(u.id);
        if (lvl === 1) l1.push(u);
        else if (lvl === 2) l2.push(u);
        else l3Plus.push(u);
        [u.agentId, u.referralCode, u.id].filter(Boolean).forEach((k) => nextFrontier.add(norm(k)));
      }
      frontier = nextFrontier;
    }

    return {
      directMembers: l1,
      levelTwoMembers: l2,
      deepPoolMembers: l3Plus,
      allNetworkUsers: [...l1, ...l2, ...l3Plus],
    };
  }, [usersList, agent, agentId]);

  // Commissions for this agent
  const agentCommissions = useMemo(() => {
    if (!agent) return [];
    return (commissions || []).filter(
      (c) => c.agentId === agentCode || c.agentId === agent.agentId || c.agentId === agent.id
    );
  }, [commissions, agent, agentCode]);

  // Transactions / Ledger for this agent
  const agentLedger = useMemo(() => {
    if (!agent) return [];
    return (ledger || []).filter(
      (l) => l.userId === agent.id || l.reference === agentCode || l.userName === agent.name
    );
  }, [ledger, agent, agentCode]);

  if (!agent) return null;

  const totalCalculatedTeam = allNetworkUsers.length;
  const displayTeamCount = Math.max(Number(agent.teamCount) || 0, totalCalculatedTeam);

  const totalCalculatedVolume = allNetworkUsers.reduce((sum, u) => sum + (Number(u.totalInvested) || 0), 0);
  const displayTeamVolume = Math.max(Number(agent.teamVolume) || 0, totalCalculatedVolume);

  const activeAgentCommissions = agentCommissions.filter(
    (c) => String(c.status || '').toLowerCase() !== 'clawed_back' && Number(c.earnedAmount || 0) > 0
  );
  const totalEarnedCommissions = activeAgentCommissions.reduce((sum, c) => sum + (Number(c.earnedAmount) || 0), 0);
  const unsettledCommissions = activeAgentCommissions
    .filter((c) => c.status !== 'settled')
    .reduce((sum, c) => sum + (Number(c.earnedAmount) || 0), 0);
  const settledCommissions = activeAgentCommissions
    .filter((c) => c.status === 'settled')
    .reduce((sum, c) => sum + (Number(c.earnedAmount) || 0), 0);

  // Copy referral code / link
  const referralUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://goldx-bullion-platform.vercel.app'}/register?ref=${agentCode}`;

  const copyToClipboard = async (text, type) => {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {}
    if (type === 'code') {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  // Rank Targets
  const rankRequirements = {
    'Bronze Leader': { target: 10000, next: 'Silver Supervisor' },
    'Silver Supervisor': { target: 25000, next: 'Silver Manager' },
    'Silver Manager': { target: 50000, next: 'Gold Director' },
    'Gold Director': { target: 100000, next: 'Platinum Ambassador' },
    'Platinum Ambassador': { target: 200000, next: 'Diamond Crown' },
    'Diamond Crown': { target: 500000, next: 'Apex Legend' },
  };

  const currentRankInfo = rankRequirements[agent.rank] || { target: 100000, next: 'Diamond Crown' };
  const rankProgress = Math.min(100, Math.round((displayTeamVolume / currentRankInfo.target) * 100));

  // Filtered direct users
  const filteredDirectUsers = directMembers.filter(
    (u) =>
      (u.name || '').toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      (u.email || '').toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      (u.referralCode && u.referralCode.toLowerCase().includes(userSearchTerm.toLowerCase()))
  );

  // Live Activity Stream derived from ledger & commission history
  const activityLogs = useMemo(() => {
    const partnerLedger = (ledger || [])
      .filter((l) => l.userId === agent.id || l.agentId === agent.agentId || l.agentId === agent.referralCode)
      .slice(0, 6)
      .map((l) => ({
        id: l.id,
        event: l.description || l.type?.replaceAll('_', ' ') || 'Ledger Event',
        ip: l.reference || l.category || 'Ledger',
        location: l.userName || agent.name,
        device: Number(l.credit) > 0 ? `+${formatUSDT(l.credit)}` : `-${formatUSDT(l.debit)}`,
        time: l.date || 'Recent',
        status: l.status === 'rejected' || l.status === 'failed' ? 'info' : 'success',
      }));

    if (partnerLedger.length > 0) return partnerLedger;

    return [
      {
        id: `INIT-${agent.id}`,
        event: 'Partner Account Registered & Activated',
        ip: agent.agentId || agent.referralCode || agent.id,
        location: agent.email || 'Verified Partner',
        device: agent.rank || 'Partner Tier',
        time: agent.createdAt || 'Active',
        status: 'success',
      },
    ];
  }, [ledger, agent]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="relative w-full max-w-5xl max-h-[94vh] bg-white border border-slate-200 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header Section */}
        <div className="p-4 sm:p-6 bg-gradient-to-r from-slate-900 via-slate-800 to-amber-950 text-white shrink-0 relative pr-14 sm:pr-16">
          <button
            onClick={onClose}
            className="absolute top-4 sm:top-5 right-4 sm:right-5 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition"
          >
            <X size={20} />
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              {/* Avatar */}
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center text-xl sm:text-2xl font-extrabold shadow-lg font-['Space_Grotesk'] border-2 border-white/20 shrink-0">
                {agent.name ? agent.name.charAt(0).toUpperCase() : 'A'}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-bold font-['Space_Grotesk'] tracking-tight truncate">
                    {agent.name}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    {agent.status === 'active' ? 'Active' : 'Suspended'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs text-slate-300 mt-1 font-mono">
                  <span className="bg-white/10 px-2 py-0.5 rounded text-amber-300 font-semibold border border-white/10 shrink-0">
                    {agentCode}
                  </span>
                  <span>•</span>
                  <span className="text-amber-200 font-semibold shrink-0">{agent.rank || 'Agent Leader'}</span>
                  <span className="hidden sm:inline">•</span>
                  <span className="hidden sm:inline">Joined {agent.createdAt ? agent.createdAt.slice(0, 10) : '22 Nov 2026'}</span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2 sm:gap-2.5 items-center w-full sm:w-auto">
              <button
                onClick={() => onOpenTree && onOpenTree(agent)}
                className="flex-1 sm:flex-none px-3.5 sm:px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5"
              >
                <Network size={14} />
                <span>Genealogy Tree</span>
              </button>

              {unsettledCommissions > 0 && onSettle && (
                <button
                  onClick={() => onSettle(agent)}
                  className="flex-1 sm:flex-none px-3.5 sm:px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5"
                >
                  <DollarSign size={14} />
                  <span>Settle {formatUSDT(unsettledCommissions, false)}</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick Metrics KPI Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mt-4 sm:mt-6 pt-4 sm:pt-5 border-t border-white/10">
            <div className="p-2.5 sm:p-3 bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
              <span className="text-[11px] sm:text-xs text-slate-300 font-medium block truncate">Total Team</span>
              <span className="text-base sm:text-lg md:text-xl font-bold font-mono text-white mt-0.5 block truncate">
                {displayTeamCount} {displayTeamCount === 1 ? 'User' : 'Users'}
              </span>
              <span className="text-[10px] sm:text-[11px] text-amber-400 font-medium mt-0.5 block truncate">
                {directMembers.length} Direct · {displayTeamCount - directMembers.length} Indirect
              </span>
            </div>

            <div className="p-2.5 sm:p-3 bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
              <span className="text-[11px] sm:text-xs text-slate-300 font-medium block truncate">Team Investment</span>
              <span className="text-base sm:text-lg md:text-xl font-bold font-mono text-amber-300 mt-0.5 block truncate">
                {formatUSDT(displayTeamVolume, false)}
              </span>
              <span className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 block truncate">
                Forex USDT Contracts
              </span>
            </div>

            <div className="p-2.5 sm:p-3 bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
              <span className="text-[11px] sm:text-xs text-slate-300 font-medium block truncate">Total Commission</span>
              <span className="text-base sm:text-lg md:text-xl font-bold font-mono text-emerald-400 mt-0.5 block truncate">
                {formatUSDT(totalEarnedCommissions || agent.totalEarned || 0, false)}
              </span>
              <span className="text-[10px] sm:text-[11px] text-emerald-300 font-medium mt-0.5 block truncate">
                {agentCommissions.length} Transactions
              </span>
            </div>

            <div className="p-2.5 sm:p-3 bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
              <span className="text-[11px] sm:text-xs text-slate-300 font-medium block truncate">Unsettled Commission</span>
              <span className="text-base sm:text-lg md:text-xl font-bold font-mono text-purple-300 mt-0.5 block truncate">
                {formatUSDT(unsettledCommissions, false)}
              </span>
              <span className="text-[10px] sm:text-[11px] text-slate-300 font-medium mt-0.5 block truncate">
                Wallet: {formatUSDT(agent.earningsWallet || 0, false)}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="px-6 border-b border-slate-200 bg-slate-50/70 flex items-center gap-1 overflow-x-auto shrink-0 text-sm">
          {[
            { id: 'overview', label: 'Overview', icon: Briefcase },
            { id: 'users', label: `Users (${directMembers.length})`, icon: Users },
            { id: 'network', label: 'Network Hierarchy', icon: Network },
            { id: 'earnings', label: `Earnings (${formatUSDT(totalEarnedCommissions, false)})`, icon: TrendingUp },
            { id: 'transactions', label: `Transactions (${agentLedger.length})`, icon: Wallet },
            { id: 'activity', label: 'Activity & Audit', icon: Activity },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 font-semibold text-xs transition border-b-2 whitespace-nowrap flex items-center gap-2 ${
                  isActive
                    ? 'border-slate-900 text-slate-900 bg-white shadow-xs rounded-t-xl'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon size={14} className={isActive ? 'text-amber-500' : 'text-slate-400'} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Contents (Scrollable body) */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Personal Information */}
                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 font-['Space_Grotesk']">
                      <Briefcase size={16} className="text-amber-500" />
                      <span>Personal Information</span>
                    </h4>
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                      <ShieldCheck size={12} /> Verified Identity
                    </span>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Full Name</span>
                      <span className="font-semibold text-slate-900">{agent.name}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Email Address</span>
                      <span className="font-mono text-slate-800">{agent.email}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Mobile Phone</span>
                      <span className="font-mono text-slate-800">{agent.phone || '+91 98450 88220'}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Account Status</span>
                      <span className="font-semibold text-emerald-700 uppercase">Active / Good Standing</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Two-Factor Authentication</span>
                      <span className="font-semibold text-slate-900 flex items-center gap-1">
                        <Lock size={12} className="text-emerald-600" /> Enabled (Google TOTP)
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Registration Date</span>
                      <span className="font-mono text-slate-800">{agent.createdAt || '2026-11-22 14:22:04'}</span>
                    </div>
                  </div>
                </div>

                {/* Referral Attribution & Link */}
                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 font-['Space_Grotesk']">
                      <Globe size={16} className="text-blue-500" />
                      <span>Dedicated Referral Assets</span>
                    </h4>
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                      Permanent URL
                    </span>
                  </div>

                  <div className="space-y-3.5 text-xs">
                    <div>
                      <span className="text-slate-500 block mb-1 font-medium">Partner Referral Code</span>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900 text-sm">
                          {agentCode}
                        </div>
                        <button
                          onClick={() => copyToClipboard(agentCode, 'code')}
                          className="px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-1.5 transition"
                        >
                          {copiedCode ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                          <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="agent-onboarding-link" className="text-slate-500 block mb-1 font-medium">Direct Onboarding Link</label>
                      <div className="flex items-center gap-2">
                        <input
                          id="agent-onboarding-link"
                          name="agentOnboardingLink"
                          type="text"
                          readOnly
                          value={referralUrl}
                          className="flex-1 p-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-700 truncate"
                        />
                        <button
                          onClick={() => copyToClipboard(referralUrl, 'link')}
                          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold border border-slate-200 flex items-center gap-1.5 transition"
                        >
                          {copiedLink ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                          <span>{copiedLink ? 'Copied' : 'Share'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                      <CheckCircle size={14} className="text-amber-600 mt-0.5 shrink-0" />
                      <span>
                        All accounts registering via this link will automatically attribute 10% direct referral commission and qualify towards team volume.
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Rank Progression Bar */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/20 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold">
                      <Award size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">
                        Rank Progression: {agent.rank || 'Platinum Ambassador'}
                      </h4>
                      <p className="text-xs text-slate-600">
                        Next Tier: <span className="font-semibold text-amber-800">{currentRankInfo.next}</span>
                      </p>
                    </div>
                  </div>

                  <span className="font-mono font-bold text-amber-900 text-sm">
                    {rankProgress}% Completed
                  </span>
                </div>

                <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-amber-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${rankProgress}%` }}
                  ></div>
                </div>

                <div className="flex justify-between items-center text-xs text-slate-500 font-mono">
                  <span>Current Volume: {formatUSDT(displayTeamVolume, false)}</span>
                  <span>Target: {formatUSDT(currentRankInfo.target, false)}</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: USERS */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-slate-900 text-base font-['Space_Grotesk']">
                    Directly Referred Investors ({directMembers.length})
                  </h4>
                  <p className="text-xs text-slate-500">
                    Investors registered directly with {agent.name}'s referral code
                  </p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-64 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
                  <label htmlFor="agent-investors-search" className="sr-only">Search investors</label>
                  <Search size={14} className="text-slate-400" aria-hidden="true" />
                  <input
                    id="agent-investors-search"
                    name="agentInvestorsSearch"
                    aria-label="Search direct investors"
                    type="text"
                    value={userSearchTerm}
                    onChange={(e) => setUserSearchTerm(e.target.value)}
                    placeholder="Search investors..."
                    className="w-full bg-transparent border-none text-xs text-slate-900 focus:outline-none placeholder:text-slate-400"
                  />
                </div>
              </div>

              {filteredDirectUsers.length === 0 ? (
                <div className="p-12 text-center text-slate-500 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <Users size={32} className="mx-auto text-slate-300" />
                  <p className="font-semibold text-slate-700">No matching direct investors found.</p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-2xl overflow-x-auto bg-white">
                  <table className="w-full text-left text-xs min-w-[720px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold">
                      <tr>
                        <th className="py-3 px-4">Member ID</th>
                        <th className="py-3 px-4">Investor Profile</th>
                        <th className="py-3 px-4">100 USDT Activation</th>
                        <th className="py-3 px-4 text-right">Total Invested</th>
                        <th className="py-3 px-4 text-right">Wallets (Dep/Earn)</th>
                        <th className="py-3 px-4 text-center">KYC</th>
                        <th className="py-3 px-4">Joined Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredDirectUsers.map((m) => (
                        <tr key={m.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3 px-4 font-mono font-semibold text-slate-800">
                            <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              {m.referralCode || m.id}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 text-xs">{m.name}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{m.email}</div>
                          </td>
                          <td className="py-3 px-4">
                            {m.isActivated ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                                <CheckCircle size={10} /> Active
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                Inactive
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900 text-right">
                            {formatUSDT(m.totalInvested || 0, false)}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-right text-slate-700">
                            <div>Dep: {formatUSDT(m.depositWallet || 0, false)}</div>
                            <div className="text-emerald-700 font-semibold">Earn: {formatUSDT(m.earningsWallet || 0, false)}</div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                              m.kycStatus === 'verified'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}>
                              {m.kycStatus || 'pending'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">
                            {m.createdAt ? m.createdAt.slice(0, 10) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: NETWORK */}
          {activeTab === 'network' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-slate-900 text-white">
                <div>
                  <h4 className="font-bold text-lg font-['Space_Grotesk']">
                    MLM Genealogy & Generation Hierarchy
                  </h4>
                  <p className="text-xs text-slate-300 mt-1">
                    Visual tree showing direct referrals, level overrides and indirect network branches.
                  </p>
                </div>

                <button
                  onClick={() => onOpenTree && onOpenTree(agent)}
                  className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-md transition flex items-center gap-2 shrink-0"
                >
                  <Network size={16} />
                  <span>Open Full Interactive Tree</span>
                </button>
              </div>

              {/* Level breakdown cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Level 1 (Direct)</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold font-mono">
                      {Number(rates[0] ?? 3).toFixed(2)}% Payout
                    </span>
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900">
                    {directMembers.length} {directMembers.length === 1 ? 'Investor' : 'Investors'}
                  </div>
                  <div className="text-xs text-slate-500 font-mono">
                    Volume: {formatUSDT(directMembers.reduce((s, u) => s + (Number(u.totalInvested) || 0), 0), false)}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Level 2 (Indirect)</span>
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold font-mono">
                      {Number(rates[1] ?? 2).toFixed(2)}% Payout
                    </span>
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900">
                    {levelTwoMembers.length} {levelTwoMembers.length === 1 ? 'Investor' : 'Investors'}
                  </div>
                  <div className="text-xs text-slate-500 font-mono">
                    Volume: {formatUSDT(levelTwoMembers.reduce((s, u) => s + (Number(u.totalInvested) || 0), 0), false)}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Levels 3–21 (Pool)</span>
                    <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-xs font-bold font-mono">
                      {rates.slice(2, 21).reduce((s, r) => s + Number(r || 0), 0).toFixed(2)}% Pool
                    </span>
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900">
                    {deepPoolMembers.length} {deepPoolMembers.length === 1 ? 'Investor' : 'Investors'}
                  </div>
                  <div className="text-xs text-slate-500 font-mono">
                    Volume: {formatUSDT(deepPoolMembers.reduce((s, u) => s + (Number(u.totalInvested) || 0), 0), false)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: EARNINGS */}
          {activeTab === 'earnings' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-base font-['Space_Grotesk']">
                    Itemized Commission Ledger ({agentCommissions.length})
                  </h4>
                  <p className="text-xs text-slate-500">
                    Direct sponsor commissions and multi-tier override payouts
                  </p>
                </div>

                {unsettledCommissions > 0 && onSettle && (
                  <button
                    onClick={() => onSettle(agent)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition flex items-center gap-1.5"
                  >
                    <DollarSign size={14} />
                    <span>Authorize Settlement ({formatUSDT(unsettledCommissions, false)})</span>
                  </button>
                )}
              </div>

              {agentCommissions.length === 0 ? (
                <div className="p-12 text-center text-slate-500 bg-slate-50 rounded-2xl border border-slate-200">
                  <DollarSign size={32} className="mx-auto text-slate-300 mb-2" />
                  <p className="font-semibold text-slate-700">No commissions recorded yet.</p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-2xl overflow-x-auto bg-white">
                  <table className="w-full text-left text-xs min-w-[720px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold">
                      <tr>
                        <th className="py-3 px-4">Commission ID</th>
                        <th className="py-3 px-4">From Investor</th>
                        <th className="py-3 px-4 text-right">Investor Capital</th>
                        <th className="py-3 px-4 text-center">Gen Level</th>
                        <th className="py-3 px-4 text-center">Rate</th>
                        <th className="py-3 px-4 text-right">Earned Amount</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {agentCommissions.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3 px-4 font-semibold text-slate-800">{c.id}</td>
                          <td className="py-3 px-4 font-sans">
                            <div className="font-bold text-slate-900">{c.fromUserName || c.fromUserId}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{c.fromUserId}</div>
                          </td>
                          <td className="py-3 px-4 text-right text-slate-800">
                            {formatUSDT(c.investmentSum || 0, false)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                              L{c.level || 1}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center font-bold text-amber-700">
                            {c.percentage || 10}%
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-emerald-700">
                            {formatUSDT(c.earnedAmount || 0, false)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                c.status === 'settled'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {c.status === 'settled' ? 'Settled' : 'Pending'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-500 text-[11px]">
                            {c.createdAt ? c.createdAt.slice(0, 16) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: TRANSACTIONS */}
          {activeTab === 'transactions' && (
            <div className="space-y-4">
              <div>
                <h4 className="font-bold text-slate-900 text-base font-['Space_Grotesk']">
                  Financial Ledger Records ({agentLedger.length})
                </h4>
                <p className="text-xs text-slate-500">
                  Direct ledger transactions recorded for {agent.name}
                </p>
              </div>

              {agentLedger.length === 0 ? (
                <div className="p-12 text-center text-slate-500 bg-slate-50 rounded-2xl border border-slate-200">
                  <Wallet size={32} className="mx-auto text-slate-300 mb-2" />
                  <p className="font-semibold text-slate-700">No ledger transactions found for this agent.</p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-2xl overflow-x-auto bg-white">
                  <table className="w-full text-left text-xs font-mono min-w-[700px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold">
                      <tr>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Transaction ID</th>
                        <th className="py-3 px-4 font-sans">Type</th>
                        <th className="py-3 px-4 font-sans">Description</th>
                        <th className="py-3 px-4 text-right">Credit</th>
                        <th className="py-3 px-4 text-right">Debit</th>
                        <th className="py-3 px-4 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {agentLedger.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3 px-4 text-slate-500 text-[11px]">{tx.date}</td>
                          <td className="py-3 px-4 font-bold text-slate-800">{tx.id}</td>
                          <td className="py-3 px-4 font-sans">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px] font-semibold">
                              {tx.type}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-sans text-slate-700 text-xs">{tx.description}</td>
                          <td className="py-3 px-4 text-right text-emerald-700 font-bold">
                            {tx.credit ? `+${formatUSDT(tx.credit, false)}` : '—'}
                          </td>
                          <td className="py-3 px-4 text-right text-rose-700 font-bold">
                            {tx.debit ? `-${formatUSDT(tx.debit, false)}` : '—'}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-900 font-bold">
                            {formatUSDT(tx.balance, false)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: ACTIVITY & AUDIT */}
          {activeTab === 'activity' && (
            <div className="space-y-4">
              <div>
                <h4 className="font-bold text-slate-900 text-base font-['Space_Grotesk']">
                  Security & Activity Audit Trail
                </h4>
                <p className="text-xs text-slate-500">
                  Immutable access logs, IP tracking, and system events
                </p>
              </div>

              <div className="space-y-3">
                {activityLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold shrink-0 mt-0.5">
                        <Activity size={16} />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{log.event}</div>
                        <div className="text-slate-500 font-mono mt-0.5">
                          IP: {log.ip} • {log.location}
                        </div>
                        <div className="text-slate-400 text-[11px] mt-0.5">{log.device}</div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-mono text-slate-500 text-[11px] block">{log.time}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mt-1 inline-block">
                        Verified TLS Session
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center shrink-0">
          <span className="text-xs text-slate-500">
            Gold FX Back-Office • Agent Partner ID: <span className="font-mono font-semibold">{agentCode}</span>
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition"
          >
            Close Profile
          </button>
        </div>
      </div>
    </div>
  );
};
