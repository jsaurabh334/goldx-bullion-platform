import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { StatCard } from '../../components/common/StatCard';
import { UserDetailDrawer } from '../../components/common/UserDetailDrawer';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Users,
  FileCheck2,
  BarChart3,
  ChevronRight,
  Plus,
  UserPlus,
} from 'lucide-react';

const sumAmounts = (rows) =>
  rows.reduce((acc, row) => acc + (Number(row.amount) || 0), 0);

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(String(value).slice(0, 10));
  return Number.isNaN(date.getTime()) ? null : date;
};

export const AdminDashboard = () => {
  const {
    currentUser,
    deposits,
    withdrawals,
    investments,
    usersList,
    kycRequests,
    fraudAlerts,
    ledger,
    gatewaySettings,
    earningsRanks,
  } = useApp();
  const bankAccountEnabled = Boolean(gatewaySettings?.bankAccountEnabled);

  const [dateFilter, setDateFilter] = useState('all');
  const [selectedUserForDrawer, setSelectedUserForDrawer] = useState(null);

  const inRange = (value) => {
    if (dateFilter === 'all') return true;
    const date = toDate(value);
    if (!date) return false;
    const now = new Date();
    if (dateFilter === 'today') return date.toDateString() === now.toDateString();
    const ageDays = (now.getTime() - date.getTime()) / 86400000;
    if (dateFilter === 'week') return ageDays >= 0 && ageDays <= 7;
    if (dateFilter === 'month') {
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    }
    return true;
  };

  const scopedDeposits = (deposits || []).filter((d) => inRange(d.createdAt));
  const scopedWithdrawals = (withdrawals || []).filter((w) => inRange(w.createdAt));
  const scopedInvestments = (investments || []).filter((i) =>
    inRange(i.startDate || i.createdAt)
  );

  const paidWithdrawals = scopedWithdrawals.filter((w) => w.status === 'approved');
  const activeInvestments = scopedInvestments.filter((i) => i.status === 'active');

  const totalWithdrawals = sumAmounts(paidWithdrawals);
  const totalApprovedDeposits = sumAmounts(scopedDeposits.filter((d) => d.status === 'approved'));
  const totalActiveInvestments = sumAmounts(activeInvestments);
  const dailyFDLiability = (investments || [])
    .filter((i) => i.status === 'active')
    .reduce((sum, i) => sum + (Number(i.dailyReturn) || 0), 0);
  const totalPartnerFDWallet = (usersList || [])
    .filter((u) => u.role !== 'admin')
    .reduce((sum, u) => sum + (Number(u.fdWallet) || 0), 0);
  const activeRanksCount = (earningsRanks || []).filter((r) => r.active !== false).length;
  const totalUsersCount = (usersList || []).length;

  const pendingDeposits = (deposits || []).filter((d) => d.status === 'pending');
  const pendingWithdrawals = (withdrawals || []).filter((w) => w.status === 'pending');
  const pendingKYC = (kycRequests || []).filter((k) => k.status === 'pending');
  const activeFraud = (fraudAlerts || []).filter((f) => f.status === 'active');
  const totalPendingRequests =
    pendingDeposits.length + pendingWithdrawals.length + pendingKYC.length + activeFraud.length;

  // Live 6-month capital flows derived directly from database deposits & withdrawals
  const monthlyFlows = useMemo(() => {
    const now = new Date();
    const buckets = [];
    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      buckets.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        month: d.toLocaleString('en', { month: 'short' }),
        inflow: 0,
        outflow: 0,
      });
    }
    (deposits || [])
      .filter((d) => d.status === 'approved')
      .forEach((d) => {
        const key = String(d.createdAt || '').slice(0, 7);
        const bucket = buckets.find((b) => b.key === key);
        if (bucket) bucket.inflow += Number(d.amount) || 0;
      });
    (withdrawals || [])
      .filter((w) => w.status === 'approved')
      .forEach((w) => {
        const key = String(w.createdAt || '').slice(0, 7);
        const bucket = buckets.find((b) => b.key === key);
        if (bucket) bucket.outflow += Number(w.amount) || 0;
      });
    return buckets;
  }, [deposits, withdrawals]);

  const maxFlowValue = useMemo(
    () => Math.max(100, ...monthlyFlows.map((b) => Math.max(b.inflow, b.outflow))),
    [monthlyFlows]
  );

  const recentRegistrations = useMemo(() => {
    return (usersList || [])
      .filter((u) => u && u.id)
      .map((u) => ({
        id: u.id,
        name: u.name,
        code: u.agentId || u.referralCode || u.id,
        sponsor: u.referredBy || u.assignedAgent || 'Direct',
        date: u.createdAt,
        status: u.status || 'active',
        raw: u,
      }))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      .slice(0, 6);
  }, [usersList]);

  const recentTransactions = (ledger || [])
    .slice()
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    .slice(0, 6);

  const sortedPartners = useMemo(
    () =>
      [...(usersList || [])]
        .filter((u) => u.role !== 'admin')
        .sort(
          (a, b) =>
            (Number(b.teamVolume || 0) + Number(b.totalInvested || 0)) -
            (Number(a.teamVolume || 0) + Number(a.totalInvested || 0))
        ),
    [usersList]
  );

  const firstName = currentUser?.name?.trim().split(/\s+/)[0] || 'Admin';

  const portfolioStats = useMemo(() => {
    const all = usersList || [];
    const funded = all.filter((u) => Number(u.totalInvested || 0) > 0);
    const activatedCount = all.filter((u) => u.isActivated).length;
    const totalCapital = all.reduce((sum, u) => sum + Number(u.totalInvested || 0), 0);
    const avgPortfolio = funded.length > 0 ? totalCapital / funded.length : 0;
    const kycHolds = all.filter((u) => (u.kycStatus || 'pending') === 'pending' || u.status === 'frozen').length;
    return { fundedCount: funded.length, activatedCount, avgPortfolio, kycHolds };
  }, [usersList]);

  const inflowTotal = useMemo(
    () =>
      scopedDeposits
        .filter((d) => d.status === 'approved')
        .reduce((s, d) => s + Number(d.amount || 0), 0),
    [scopedDeposits]
  );
  const outflowTotal = totalWithdrawals || 0;
  const netBuffer = inflowTotal - outflowTotal;
  const flowTotalIn6M = monthlyFlows.reduce((s, d) => s + d.inflow, 0);
  const flowTotalOut6M = monthlyFlows.reduce((s, d) => s + d.outflow, 0);

  const dateFilters = [
    { id: 'today', label: 'Today' },
    { id: 'week', label: 'This Week' },
    { id: 'month', label: 'This Month' },
    { id: 'all', label: 'All Time' },
  ];

  const queueItems = [
    {
      to: '/admin/deposits',
      count: pendingDeposits.length,
      label: 'Pending Deposits',
      meta: 'Verify payment references',
      tone: pendingDeposits.length > 0 ? 'amber' : 'neutral',
    },
    {
      to: '/admin/withdrawals',
      count: pendingWithdrawals.length,
      label: 'Pending Withdrawals',
      meta: 'Process USDT payouts',
      tone: pendingWithdrawals.length > 0 ? 'amber' : 'neutral',
    },
    {
      to: '/admin/kyc',
      count: pendingKYC.length,
      label: 'KYC Verifications',
      meta: 'Review identity documents',
      tone: pendingKYC.length > 0 ? 'amber' : 'neutral',
    },
    {
      to: '/admin/fraud-risk',
      count: activeFraud.length,
      label: 'Risk & AML Flags',
      meta: 'Review flagged accounts',
      tone: activeFraud.length > 0 ? 'rose' : 'neutral',
    },
  ];

  const queueBadgeClass = (tone) => {
    if (tone === 'rose') return 'bg-rose-50 text-[#dc2626] border-rose-200';
    if (tone === 'amber') return 'bg-amber-50 text-[#b45309] border-amber-200';
    return 'bg-[#f6f7f9] text-[#64748b] border-[#e5e7eb]';
  };

  return (
    <main className="space-y-5 text-[#0b0f19] antialiased">
      {/* 1. Executive Header + Period Filter + Quick Actions */}
      <section
        aria-label="Executive header and controls"
        className="bg-white rounded-xl border border-[#e7dec7] overflow-hidden"
      >
        <div className="h-[2px] w-full bg-gradient-to-r from-[#b45309]/70 via-[#f59e0b] to-[#b45309]/70" />
        <div className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-amber-800/80 uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" aria-hidden="true" />
              <span>Admin Operations · 21-Level Treasury</span>
              <Link
                to="/admin/security"
                className={`px-2 py-0.5 rounded font-mono normal-case text-[10px] border transition-colors ${
                  bankAccountEnabled
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                }`}
              >
                {bankAccountEnabled ? 'Bank + Crypto Rail' : 'Crypto-Only (BEP-20 / TRC-20)'}
              </Link>
            </div>
            <h1 className="text-2xl sm:text-[26px] font-semibold text-[#0b0f19] tracking-tight text-balance">
              Welcome back, {firstName}
            </h1>
          </div>

          <div
            role="group"
            aria-label="Reporting period"
            className="inline-flex flex-wrap p-1 rounded-lg bg-[#fcfaf5] border border-[#e7dec7] text-xs self-start lg:self-auto"
          >
            {dateFilters.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDateFilter(t.id)}
                aria-pressed={dateFilter === t.id}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors duration-150 ${
                  dateFilter === t.id
                    ? 'bg-[#0f172a] text-amber-300 shadow-2xs'
                    : 'text-[#64748b] hover:text-[#0b0f19]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <nav
          aria-label="Quick actions"
          className="mt-4 pt-4 border-t border-[#efe7d3] flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/plans"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0f172a] hover:bg-slate-800 text-white text-xs sm:text-sm font-medium transition-colors active:scale-[0.99]"
            >
              <Plus size={15} strokeWidth={1.75} className="text-amber-400" />
              <span>New Plan</span>
            </Link>
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#e7dec7] hover:bg-[#fcfaf5] hover:border-amber-400/70 text-[#0b0f19] text-xs sm:text-sm font-medium transition-colors"
            >
              <UserPlus size={15} strokeWidth={1.75} className="text-[#b45309]" />
              <span>Partners &amp; Users</span>
            </Link>
            <Link
              to="/admin/commissions"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#e7dec7] hover:bg-[#fcfaf5] hover:border-amber-400/70 text-[#0b0f19] text-xs sm:text-sm font-medium transition-colors"
            >
              <span>21-Level Matrix</span>
            </Link>
            <Link
              to="/admin/earnings"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#e7dec7] hover:bg-[#fcfaf5] hover:border-amber-400/70 text-[#0b0f19] text-xs sm:text-sm font-medium transition-colors"
            >
              <span>Ranks ({activeRanksCount})</span>
            </Link>
            <Link
              to="/admin/ledger"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#e7dec7] hover:bg-[#fcfaf5] hover:border-amber-400/70 text-[#0b0f19] text-xs sm:text-sm font-medium transition-colors"
            >
              <span>All Transactions</span>
            </Link>
            <Link
              to="/admin/deposits"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#e7dec7] hover:bg-[#fcfaf5] hover:border-amber-400/70 text-[#0b0f19] text-xs sm:text-sm font-medium transition-colors"
            >
              <ArrowDownCircle size={15} strokeWidth={1.75} className="text-[#64748b]" />
              <span>Deposits</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums font-semibold border ${
                  pendingDeposits.length > 0
                    ? 'bg-amber-50 text-[#b45309] border-amber-200'
                    : 'bg-[#fcfaf5] text-[#64748b] border-[#e7dec7]'
                }`}
              >
                {pendingDeposits.length}
              </span>
            </Link>
            <Link
              to="/admin/withdrawals"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#e7dec7] hover:bg-[#fcfaf5] hover:border-amber-400/70 text-[#0b0f19] text-xs sm:text-sm font-medium transition-colors"
            >
              <ArrowUpCircle size={15} strokeWidth={1.75} className="text-[#64748b]" />
              <span>Withdrawals</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums font-semibold border ${
                  pendingWithdrawals.length > 0
                    ? 'bg-amber-50 text-[#b45309] border-amber-200'
                    : 'bg-[#fcfaf5] text-[#64748b] border-[#e7dec7]'
                }`}
              >
                {pendingWithdrawals.length}
              </span>
            </Link>
            <Link
              to="/admin/kyc"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#e7dec7] hover:bg-[#fcfaf5] hover:border-amber-400/70 text-[#0b0f19] text-xs sm:text-sm font-medium transition-colors"
            >
              <FileCheck2 size={15} strokeWidth={1.75} className="text-[#64748b]" />
              <span>KYC</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums font-semibold border ${
                  pendingKYC.length > 0
                    ? 'bg-amber-50 text-[#b45309] border-amber-200'
                    : 'bg-[#fcfaf5] text-[#64748b] border-[#e7dec7]'
                }`}
              >
                {pendingKYC.length}
              </span>
            </Link>
          </div>

          <span className="text-[11px] text-[#64748b] font-mono tabular-nums hidden xl:inline">
            {totalPendingRequests} actions awaiting review
          </span>
        </nav>
        </div>
      </section>

      {/* 2. Primary 4 KPI Row (Zero Duplicates) */}
      <section
        aria-label="Primary metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums"
      >
        <Link to="/admin/users" className="block transition group">
          <StatCard
            title="Partners & Users"
            value={totalUsersCount.toLocaleString('en-IN')}
            subtext={`${portfolioStats.activatedCount} activated · ${portfolioStats.fundedCount} funded`}
            icon={Users}
            color="navy"
            badge="Directory →"
          />
        </Link>
        <Link to="/admin/deposits" className="block transition group">
          <StatCard
            title="Approved Deposits"
            value={formatUSDT(totalApprovedDeposits, false)}
            subtext={`${pendingDeposits.length} pending verification`}
            icon={ArrowDownCircle}
            color="gold"
            badge="Deposits →"
          />
        </Link>
        <Link to="/admin/investments" className="block transition group">
          <StatCard
            title="Active Capital"
            value={formatUSDT(totalActiveInvestments, false)}
            subtext={`${activeInvestments.length} active plan${activeInvestments.length === 1 ? '' : 's'}`}
            icon={BarChart3}
            color="navy"
            badge="Plans →"
          />
        </Link>
        <Link to="/admin/withdrawals" className="block transition group">
          <StatCard
            title="Total Withdrawals"
            value={formatUSDT(totalWithdrawals, false)}
            subtext={`${paidWithdrawals.length} paid payout${paidWithdrawals.length === 1 ? '' : 's'}`}
            icon={ArrowUpCircle}
            color="emerald"
            badge="Payouts →"
          />
        </Link>
      </section>

      {/* 3. Action Queue + Treasury & Liquidity Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Action Queue */}
        <section
          aria-label="Action queue"
          className="bg-white rounded-xl border border-[#e7dec7] overflow-hidden flex flex-col"
        >
          <div className="px-5 py-4 border-b border-[#efe7d3] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0b0f19] text-balance">
              Action Queue
              <span className="font-normal text-[#64748b] ml-2 text-xs tabular-nums">
                · {totalPendingRequests} pending
              </span>
            </h2>
          </div>

          <div className="divide-y divide-[#f2ecdc] flex-1">
            {queueItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#fcfaf5] transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-lg border font-mono tabular-nums font-semibold text-xs flex items-center justify-center shrink-0 ${queueBadgeClass(
                      item.tone
                    )}`}
                  >
                    {item.count}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-[#0b0f19] truncate">{item.label}</h3>
                    <p className="text-xs text-[#64748b] truncate">{item.meta}</p>
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="text-[#64748b] group-hover:text-[#b45309] group-hover:translate-x-0.5 transition shrink-0"
                />
              </Link>
            ))}
          </div>
        </section>

        {/* Treasury & Portfolio Health (live data only) */}
        <section
          aria-label="Treasury and portfolio health"
          className="bg-white rounded-xl border border-[#e7dec7] p-5 flex flex-col justify-between gap-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#efe7d3]">
            <h2 className="text-sm font-semibold text-[#0b0f19] text-balance">
              Treasury &amp; Portfolio Health
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#64748b]">
              Period: <strong className="text-amber-900 font-medium capitalize">{dateFilter}</strong>
            </span>
          </div>

          <div className="bg-[#fcfaf5] border border-[#e7dec7] rounded-lg grid grid-cols-3 divide-x divide-[#e7dec7]">
            <div className="p-3.5">
              <span className="text-[10px] text-[#64748b] uppercase tracking-wider font-medium block">
                Approved Inflow
              </span>
              <span className="font-mono tabular-nums font-semibold text-[#0b0f19] text-xs sm:text-sm mt-0.5 block truncate">
                {formatUSDT(inflowTotal)}
              </span>
            </div>
            <div className="p-3.5">
              <span className="text-[10px] text-[#64748b] uppercase tracking-wider font-medium block">
                Paid Outflow
              </span>
              <span className="font-mono tabular-nums font-semibold text-[#dc2626] text-xs sm:text-sm mt-0.5 block truncate">
                {formatUSDT(outflowTotal)}
              </span>
            </div>
            <div className="p-3.5">
              <span className="text-[10px] text-[#64748b] uppercase tracking-wider font-medium block">
                Net Cashflow
              </span>
              <span
                className={`font-mono tabular-nums font-semibold text-xs sm:text-sm mt-0.5 block truncate ${
                  netBuffer >= 0 ? 'text-[#059669]' : 'text-[#dc2626]'
                }`}
              >
                {netBuffer >= 0 ? '+' : ''}
                {formatUSDT(netBuffer)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
            <div className="p-3 rounded-lg border border-[#e7dec7] bg-[#fcfaf5]/60">
              <span className="text-[11px] text-[#64748b] block">Avg Funded Plan</span>
              <span className="font-mono tabular-nums font-semibold text-[#0b0f19] mt-0.5 block">
                {formatUSDT(portfolioStats.avgPortfolio, false)}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-[#e7dec7] bg-[#fcfaf5]/60">
              <span className="text-[11px] text-[#64748b] block">Partner FD Wallets</span>
              <span className="font-mono tabular-nums font-semibold text-[#0b0f19] mt-0.5 block">
                {formatUSDT(totalPartnerFDWallet, false)}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/40">
              <span className="text-[11px] text-emerald-800 block">Daily FD Credit</span>
              <span className="font-mono tabular-nums font-semibold text-emerald-700 mt-0.5 block">
                {formatUSDT(dailyFDLiability, false)}/day
              </span>
            </div>
            <Link
              to="/admin/kyc"
              className="p-3 rounded-lg border border-[#e7dec7] hover:bg-[#fcfaf5] transition block"
            >
              <span className="text-[11px] text-[#64748b] block">KYC / Holds</span>
              <span
                className={`font-mono tabular-nums font-semibold mt-0.5 block ${
                  portfolioStats.kycHolds > 0 ? 'text-[#b45309]' : 'text-[#0b0f19]'
                }`}
              >
                {portfolioStats.kycHolds} accounts
              </span>
            </Link>
          </div>
        </section>
      </div>

      {/* 4. 12-Col Live Analytics: Capital Flows + Top Partners */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live 6M Capital Flows (7 cols) */}
        <section
          aria-label="Capital flows six month comparison"
          className="lg:col-span-7 bg-white rounded-xl border border-[#e7dec7] p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e5e7eb]">
            <h2 className="text-sm font-semibold text-[#0b0f19] text-balance">
              Capital Flows · 6M
            </h2>
            <div className="flex items-center gap-4 text-xs text-[#64748b]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" aria-hidden="true" />
                Inflow
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#dc2626]" aria-hidden="true" />
                Outflow
              </span>
            </div>
          </div>

          <div className="relative pt-6 pb-1">
            <div
              className="pointer-events-none absolute inset-x-0 top-6 bottom-7 flex flex-col justify-between"
              aria-hidden="true"
            >
              <div className="border-b border-dashed border-[#e5e7eb] flex justify-end">
                <span className="text-[10px] font-mono tabular-nums text-[#64748b] -mt-3 bg-white pl-1">
                  {Math.round(maxFlowValue)}
                </span>
              </div>
              <div className="border-b border-dashed border-[#e5e7eb] flex justify-end">
                <span className="text-[10px] font-mono tabular-nums text-[#64748b] -mt-3 bg-white pl-1">
                  {Math.round(maxFlowValue / 2)}
                </span>
              </div>
              <div className="border-b border-[#e5e7eb]" />
            </div>

            <div className="relative z-10 flex items-end justify-between gap-3 sm:gap-5 h-44 px-2 sm:px-4 pr-12">
              {monthlyFlows.map((d) => {
                const inH = d.inflow > 0 ? Math.max(4, Math.round((d.inflow / maxFlowValue) * 100)) : 2;
                const outH = d.outflow > 0 ? Math.max(4, Math.round((d.outflow / maxFlowValue) * 100)) : 2;
                const net = d.inflow - d.outflow;
                return (
                  <div
                    key={d.key}
                    className="flex-1 flex flex-col items-center gap-2 h-full justify-end group relative"
                  >
                    <div className="opacity-0 group-hover:opacity-100 pointer-events-none transition absolute -top-5 whitespace-nowrap z-20 text-[10px] font-mono tabular-nums font-semibold text-[#0b0f19] bg-white px-2 py-0.5 rounded border border-[#e5e7eb] shadow-xs">
                      <span className={net >= 0 ? 'text-[#059669]' : 'text-[#dc2626]'}>
                        {net >= 0 ? '+' : ''}
                        {formatUSDT(net, false)}
                      </span>
                    </div>
                    <div className="flex items-end gap-1.5 w-full justify-center max-w-[52px] h-36">
                      <div
                        style={{ height: `${inH}%` }}
                        className="w-1/2 bg-[#059669] rounded-t-sm group-hover:opacity-90 transition-all"
                        title={`Inflow: ${formatUSDT(d.inflow, false)}`}
                      />
                      <div
                        style={{ height: `${outH}%` }}
                        className="w-1/2 bg-[#dc2626]/85 rounded-t-sm group-hover:bg-[#dc2626] transition-all"
                        title={`Outflow: ${formatUSDT(d.outflow, false)}`}
                      />
                    </div>
                    <span className="text-xs font-medium text-[#64748b]">{d.month}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[#e5e7eb] flex flex-wrap justify-between items-center gap-2 text-[11px] text-[#64748b] font-mono tabular-nums">
            <span>
              6M Inflow: <strong className="text-[#059669] font-semibold">{formatUSDT(flowTotalIn6M, false)}</strong>
            </span>
            <span>
              6M Outflow: <strong className="text-[#dc2626] font-semibold">{formatUSDT(flowTotalOut6M, false)}</strong>
            </span>
          </div>
        </section>

        {/* Top Partners & Producers Leaderboard (5 cols, live from usersList) */}
        <section
          aria-label="Top performing partners"
          className="lg:col-span-5 bg-white rounded-xl border border-[#e7dec7] overflow-hidden flex flex-col"
        >
          <div className="px-5 py-4 border-b border-[#e5e7eb] flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0b0f19] text-balance">
              Top Partners
              <span className="font-normal text-[#64748b] ml-2 text-xs tabular-nums">
                · {sortedPartners.length} total
              </span>
            </h2>
            <Link
              to="/admin/users"
              className="text-xs font-medium text-[#0b0f19] hover:text-[#b45309] inline-flex items-center gap-1 transition"
            >
              <span>All Partners</span>
              <ChevronRight size={14} strokeWidth={1.75} />
            </Link>
          </div>

          {sortedPartners.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#64748b]">No partners on record.</p>
          ) : (
            <div className="divide-y divide-[#e5e7eb] flex-1">
              {sortedPartners.slice(0, 5).map((agent, idx) => (
                <div
                  key={agent.id}
                  onClick={() => setSelectedUserForDrawer(agent)}
                  className="px-5 py-3 hover:bg-[#f9fafb] transition cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-mono tabular-nums font-semibold border shrink-0 ${
                        idx === 0
                          ? 'bg-amber-50 text-[#b45309] border-amber-200'
                          : 'bg-[#f6f7f9] text-[#64748b] border-[#e5e7eb]'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#0b0f19] truncate">{agent.name}</div>
                      <div className="text-[11px] text-[#64748b] font-mono truncate">
                        {agent.agentId || agent.referralCode} · {agent.teamCount || 0} members
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums text-xs font-semibold text-[#0b0f19] shrink-0">
                    {formatUSDT(agent.teamVolume || 0, false)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 5. Recent Registrations & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section
          aria-label="Recent registrations"
          className="bg-white rounded-xl border border-[#e7dec7] overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[#e5e7eb] flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0b0f19] text-balance">
              Recent Registrations
            </h2>
            <Link
              to="/admin/users"
              className="text-xs font-medium text-[#0b0f19] hover:text-[#b45309] inline-flex items-center gap-1 transition"
            >
              <span>All Accounts</span>
              <ChevronRight size={14} strokeWidth={1.75} />
            </Link>
          </div>

          {recentRegistrations.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#64748b]">No registrations yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#f9fafb] border-b border-[#e5e7eb] text-[11px] font-medium uppercase tracking-wider text-[#64748b]">
                  <tr>
                    <th scope="col" className="py-2.5 pl-5 pr-3">Account</th>
                    <th scope="col" className="py-2.5 px-3">Status</th>
                    <th scope="col" className="py-2.5 pl-3 pr-5 text-right">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb] text-sm">
                  {recentRegistrations.map((reg) => (
                    <tr
                      key={reg.id}
                      onClick={() => reg.raw && setSelectedUserForDrawer(reg.raw)}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && reg.raw) {
                          e.preventDefault();
                          setSelectedUserForDrawer(reg.raw);
                        }
                      }}
                      tabIndex={reg.raw ? 0 : undefined}
                      className="hover:bg-[#f9fafb] transition cursor-pointer focus-visible:outline-none focus-visible:bg-[#f6f7f9]"
                    >
                      <td className="py-3 pl-5 pr-3 min-w-0">
                        <div className="font-medium text-[#0b0f19] truncate">{reg.name}</div>
                        <div className="text-xs text-[#64748b] font-mono truncate">
                          {reg.code} · {reg.sponsor}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] capitalize">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" aria-hidden="true" />
                          {reg.status}
                        </span>
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right text-xs font-mono tabular-nums text-[#64748b] whitespace-nowrap">
                        {String(reg.date || '').slice(0, 10)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          aria-label="Recent transactions"
          className="bg-white rounded-xl border border-[#e7dec7] overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[#e5e7eb] flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0b0f19] text-balance">
              Recent Transactions
            </h2>
            <Link
              to="/admin/ledger"
              className="text-xs font-medium text-[#0b0f19] hover:text-[#b45309] inline-flex items-center gap-1 transition"
            >
              <span>Full Ledger</span>
              <ChevronRight size={14} strokeWidth={1.75} />
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#64748b]">No transactions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#f9fafb] border-b border-[#e5e7eb] text-[11px] font-medium uppercase tracking-wider text-[#64748b]">
                  <tr>
                    <th scope="col" className="py-2.5 pl-5 pr-3">Entry</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Amount</th>
                    <th scope="col" className="py-2.5 pl-3 pr-5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb] text-sm">
                  {recentTransactions.map((tx) => {
                    const isCredit = Number(tx.credit) > 0;
                    return (
                      <tr key={tx.id} className="hover:bg-[#f9fafb] transition">
                        <td className="py-3 pl-5 pr-3 min-w-0">
                          <div className="font-medium text-[#0b0f19] truncate">{tx.description}</div>
                          <div className="text-xs text-[#64748b] font-mono truncate">
                            {tx.userName} · {tx.reference || tx.type}
                          </div>
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                            isCredit ? 'text-[#059669]' : 'text-[#0b0f19]'
                          }`}
                        >
                          {isCredit ? `+${formatUSDT(tx.credit)}` : `-${formatUSDT(tx.debit)}`}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right text-xs font-mono tabular-nums text-[#64748b] whitespace-nowrap">
                          {String(tx.date || '').slice(0, 10)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* User Detail Side Drawer */}
      {selectedUserForDrawer && (
        <UserDetailDrawer
          isOpen={Boolean(selectedUserForDrawer)}
          onClose={() => setSelectedUserForDrawer(null)}
          user={selectedUserForDrawer}
        />
      )}
    </main>
  );
};
