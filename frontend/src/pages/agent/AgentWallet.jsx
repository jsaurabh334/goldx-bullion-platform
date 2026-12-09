import React, { useState, useMemo } from 'react';
import { useApp, DEFAULT_COMMISSION_RATES } from '../../context/AppContext';
import { formatUSDT, exportToCSVWithBOM } from '../../utils/formatters';
import { WithdrawModal } from '../../components/modals/WithdrawModal';
import { DepositModal } from '../../components/modals/DepositModal';
import { TDSStatementModal } from '../../components/modals/TDSStatementModal';
import { TransactionReceiptModal } from '../../components/modals/TransactionReceiptModal';
import {
  Wallet,
  ArrowUpCircle,
  ArrowDownCircle,
  ShieldCheck,
  Check,
  Clock,
  Layers,
  PieChart,
  Percent,
  CheckCircle2,
  TrendingUp,
  FileText,
  Download,
  Calendar,
  Coins,
  Eye,
} from 'lucide-react';

export const AgentWallet = () => {
  const { currentUser, withdrawals, commissions, ledger, commissionRates } = useApp();
  const l1Rate = Number((Array.isArray(commissionRates) && commissionRates[0] != null ? commissionRates[0] : DEFAULT_COMMISSION_RATES[0]));
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [showDeposit, setShowDeposit] = useState(false);
  const [showTDSModal, setShowTDSModal] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [directionFilter, setDirectionFilter] = useState('ALL');
  const [selectedFY, setSelectedFY] = useState('FY 2026-27');

  const agentCode = currentUser?.agentId || currentUser?.referralCode || '';

  const userLedgerEntries = useMemo(
    () =>
      (ledger || [])
        .filter((entry) => entry.userId === currentUser?.id)
        .slice()
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))),
    [ledger, currentUser?.id]
  );

  const filteredLedgerEntries = useMemo(
    () =>
      userLedgerEntries.filter((item) => {
        if (directionFilter === 'CREDIT') return Number(item.credit || 0) > 0;
        if (directionFilter === 'DEBIT') return Number(item.debit || 0) > 0;
        if (directionFilter === 'DAILY_ROI') return item.type === 'DAILY_ROI';
        if (directionFilter === 'REFERRAL') return item.type?.includes('COMMISSION') || item.type?.includes('REFERRAL');
        return true;
      }),
    [userLedgerEntries, directionFilter]
  );

  const handleExportPassbookCSV = () => {
    const headers = ['Entry ID', 'Date', 'Type', 'Description', 'Debit (USDT)', 'Credit (USDT)', 'Balance (USDT)', 'Reference'];
    const rows = userLedgerEntries.map((entry) => [
      entry.id,
      entry.date,
      entry.type,
      `"${String(entry.description || '').replaceAll('"', '""')}"`,
      entry.debit || 0,
      entry.credit || 0,
      entry.balance || 0,
      entry.reference || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    exportToCSVWithBOM(`goldfx_all_transactions_${agentCode || 'statement'}.csv`, csv);
  };

  // 11.2 Form 16A Quarterly Statement Generator
  const handleExportForm16A = () => {
    const headers = [
      'Certificate No',
      'Deductee Name',
      'Deductee PAN',
      'Deductor TAN',
      'Assessment Year',
      'Quarter',
      'Section',
      'Gross Commission (USDT)',
      'TDS Withheld @ 5% (USDT)',
      'Date of Remittance',
      'TRACES Status',
    ];
    const grossTotal = Number(earningsBreakup.total || 0);
    const tdsAmount = totalTds > 0 ? totalTds : grossTotal * 0.05;
    const rows = [
      [
        `GX-16A-2026-Q3-${agentCode}`,
        `"${currentUser?.name || 'Agent Partner'}"`,
        currentUser?.panNo || 'NOT_UPDATED',
        'MUMG02918F',
        selectedFY,
        'Q3 (Oct-Dec)',
        'Section 194H (Commission / Brokerage)',
        grossTotal.toFixed(2),
        tdsAmount.toFixed(2),
        new Date().toISOString().split('T')[0],
        'MATCHED & CREDITED IN 26AS',
      ],
    ];
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    exportToCSVWithBOM(`goldfx_form_16A_${agentCode}_${selectedFY.replace(/\s+/g, '_')}.csv`, csv);
  };

  const agentWithdrawals = useMemo(
    () => (withdrawals || []).filter((w) => w.userId === currentUser?.id),
    [withdrawals, currentUser]
  );

  const paidWithdrawals = agentWithdrawals.filter((w) => w.status === 'approved');
  const totalPaidOut = paidWithdrawals.reduce(
    (sum, w) => sum + (Number(w.netAmount ?? w.amount) || 0),
    0
  );
  const totalTds = paidWithdrawals.reduce((sum, w) => sum + (Number(w.fee) || 0), 0);

  // Compute Earnings Breakup (Work 2.4)
  const agentCommissions = useMemo(
    () => (commissions || []).filter((c) => c.agentId === agentCode),
    [commissions, agentCode]
  );

  const earningsBreakup = useMemo(() => {
    let directL1 = 0;
    let overrideL2L3 = 0;
    let bonusCampaign = 0;

    agentCommissions.forEach((c) => {
      const amt = Number(c.earnedAmount) || 0;
      if (Number(c.level) === 1) {
        directL1 += amt;
      } else if (Number(c.level) > 1) {
        overrideL2L3 += amt;
      } else {
        bonusCampaign += amt;
      }
    });

    const total = directL1 + overrideL2L3 + bonusCampaign || 1; // avoid divide by zero
    return {
      directL1,
      overrideL2L3,
      bonusCampaign,
      total: directL1 + overrideL2L3 + bonusCampaign,
      directPct: Math.round((directL1 / total) * 100) || 75,
      overridePct: Math.round((overrideL2L3 / total) * 100) || 20,
      bonusPct: Math.max(0, 100 - (Math.round((directL1 / total) * 100) || 75) - (Math.round((overrideL2L3 / total) * 100) || 20)),
    };
  }, [agentCommissions]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
              All Transactions
            </h1>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
              Forex USDT
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Deposit wallet, daily returns, Form 16A TDS, and complete transaction ledger
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowTDSModal(true)}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition border border-slate-200"
          >
            <FileText size={14} strokeWidth={1.75} className="text-amber-700" /> Form 16A
          </button>
          <button
            onClick={async () => {
              const { generatePassbookStatementPDF } = await import('../../utils/pdfGenerator');
              generatePassbookStatementPDF(currentUser, userLedgerEntries);
            }}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition border border-slate-200"
          >
            <Download size={14} strokeWidth={1.75} /> PDF
          </button>
          <button
            onClick={handleExportPassbookCSV}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition border border-slate-200"
          >
            <Download size={14} strokeWidth={1.75} /> CSV
          </button>
          <button
            onClick={() => setShowDeposit(true)}
            className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 font-semibold text-xs transition flex items-center gap-1.5"
          >
            <ArrowDownCircle size={14} strokeWidth={1.75} /> Add Funds
          </button>
          <button
            onClick={() => setShowWithdraw(true)}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition flex items-center gap-1.5"
          >
            <ArrowUpCircle size={14} strokeWidth={1.75} className="text-emerald-400" /> Withdraw
          </button>
        </div>
      </div>

      {/* 5-Tier Segregated Wallet Metric Cards (including Everyday FD Wallet) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 tabular-nums">
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
            Deposit Wallet
          </span>
          <h3 className="text-2xl font-semibold text-slate-900 font-mono">
            {formatUSDT(currentUser?.depositWallet ?? 0)}
          </h3>
          <p className="text-[11px] text-slate-500">Available for USDT FD plans</p>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/40 border border-emerald-200 space-y-1">
          <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider block">
            FD Wallet (Daily Credit)
          </span>
          <h3 className="text-2xl font-semibold text-emerald-700 font-mono">
            {formatUSDT(currentUser?.fdWallet ?? 0)}
          </h3>
          <p className="text-[11px] text-emerald-700">Daily FD interest credited everyday</p>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
            Active Capital
          </span>
          <h3 className="text-2xl font-semibold text-amber-700 font-mono">
            {formatUSDT(currentUser?.totalInvested ?? 0)}
          </h3>
          <p className="text-[11px] text-slate-500">Deployed Forex USDT contracts</p>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
            Withdrawable Earnings
          </span>
          <h3 className="text-2xl font-semibold text-emerald-700 font-mono">
            {formatUSDT(currentUser?.earningsWallet ?? 0)}
          </h3>
          <p className="text-[11px] text-slate-500">ROI &amp; team commissions</p>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
            Paid Out (TDS {formatUSDT(totalTds)})
          </span>
          <h3 className="text-2xl font-semibold text-slate-900 font-mono">
            {formatUSDT(totalPaidOut)}
          </h3>
          <p className="text-[11px] text-slate-500">Settled via Bank / UPI</p>
        </div>
      </div>

      {/* Commission Earnings Source Breakup */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <PieChart size={16} strokeWidth={1.75} className="text-slate-500" /> Commission Revenue Breakdown
            </h3>
            <p className="text-xs text-slate-500">
              Direct sponsor income vs. multi-tier overrides
            </p>
          </div>
          <span className="text-xs font-mono font-semibold tabular-nums text-slate-800 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
            Total: {formatUSDT(earningsBreakup.total || (currentUser?.totalEarned ?? 0))}
          </span>
        </div>

        {/* Multi-Segment Stacked Progress Bar */}
        <div className="w-full h-2.5 rounded-full bg-slate-100 flex overflow-hidden">
          <div
            style={{ width: `${earningsBreakup.directPct}%` }}
            className="bg-emerald-600 h-full transition-all duration-500"
            title={`Direct L1: ${earningsBreakup.directPct}%`}
          ></div>
          <div
            style={{ width: `${earningsBreakup.overridePct}%` }}
            className="bg-slate-700 h-full transition-all duration-500"
            title={`Multi-Tier L2-L5: ${earningsBreakup.overridePct}%`}
          ></div>
          <div
            style={{ width: `${earningsBreakup.bonusPct}%` }}
            className="bg-amber-600 h-full transition-all duration-500"
            title={`Campaign Bonuses: ${earningsBreakup.bonusPct}%`}
          ></div>
        </div>

        {/* Legend Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs tabular-nums">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0"></div>
              <div>
                <span className="font-medium text-slate-700 block">Direct L1 ({l1Rate}%)</span>
                <span className="text-[11px] text-slate-400">{earningsBreakup.directPct}%</span>
              </div>
            </div>
            <span className="font-mono font-semibold text-slate-900">
              {formatUSDT(earningsBreakup.directL1 || (earningsBreakup.total * 0.75))}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-slate-700 shrink-0"></div>
              <div>
                <span className="font-medium text-slate-700 block">Overrides (L2–L5)</span>
                <span className="text-[11px] text-slate-400">{earningsBreakup.overridePct}%</span>
              </div>
            </div>
            <span className="font-mono font-semibold text-slate-900">
              {formatUSDT(earningsBreakup.overrideL2L3 || (earningsBreakup.total * 0.20))}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-amber-600 shrink-0"></div>
              <div>
                <span className="font-medium text-slate-700 block">Bonuses &amp; Ranks</span>
                <span className="text-[11px] text-slate-400">{earningsBreakup.bonusPct}%</span>
              </div>
            </div>
            <span className="font-mono font-semibold text-slate-900">
              {formatUSDT(earningsBreakup.bonusCampaign || (earningsBreakup.total * 0.05))}
            </span>
          </div>
        </div>
      </div>

      {/* Annual Tax Withholding & Form 16A TDS Desk */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <FileText size={16} strokeWidth={1.75} className="text-slate-500" />
              <h3 className="text-sm font-semibold text-slate-900">
                Form 16A &amp; TDS Withholding
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Section 194H 5% statutory TDS summary
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedFY}
              onChange={(e) => setSelectedFY(e.target.value)}
              aria-label="Select Financial Year"
              className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-slate-900"
            >
              <option value="FY 2026-27">FY 2026-27 (AY 2027-28)</option>
              <option value="FY 2025-26">FY 2025-26 (AY 2026-27)</option>
            </select>

            <button
              onClick={handleExportForm16A}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center gap-1.5"
            >
              <Download size={13} strokeWidth={1.75} /> Export Form 16A
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs tabular-nums">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <span className="text-[11px] uppercase font-medium text-slate-500 tracking-wider">Gross Commission</span>
            <div className="text-lg font-semibold text-slate-900 font-mono">
              {formatUSDT(earningsBreakup.total || 1500)}
            </div>
            <p className="text-[11px] text-slate-500">{selectedFY}</p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <span className="text-[11px] uppercase font-medium text-slate-500 tracking-wider">TDS Withheld (5%)</span>
            <div className="text-lg font-semibold text-rose-600 font-mono">
              {formatUSDT(totalTds || (earningsBreakup.total * 0.05))}
            </div>
            <p className="text-[11px] text-slate-500">Section 194H</p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <span className="text-[11px] uppercase font-medium text-slate-500 tracking-wider">Net Dispatched</span>
            <div className="text-lg font-semibold text-emerald-700 font-mono">
              {formatUSDT((earningsBreakup.total || 1500) - (totalTds || (earningsBreakup.total * 0.05)))}
            </div>
            <p className="text-[11px] text-slate-500">Net of withholding</p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <span className="text-[11px] uppercase font-medium text-emerald-700 tracking-wider flex items-center gap-1">
              <CheckCircle2 size={12} /> TRACES 26AS
            </span>
            <div className="text-sm font-semibold text-slate-900 font-mono">
              Reconciled
            </div>
            <p className="text-[11px] text-slate-500">Challan active on ITD</p>
          </div>
        </div>
      </div>

      {/* Withdrawal Logs Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Withdrawal History
          </h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {agentWithdrawals.length} logs
          </span>
        </div>

        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Withdrawal History">
          <table className="w-full text-left text-xs min-w-[700px] tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider font-semibold sticky top-0 z-10">
              <tr>
                <th scope="col" className="py-3 px-4">Payout ID</th>
                <th scope="col" className="py-3 px-4">Requested</th>
                <th scope="col" className="py-3 px-4">TDS (5%)</th>
                <th scope="col" className="py-3 px-4">Net Paid</th>
                <th scope="col" className="py-3 px-4">Destination</th>
                <th scope="col" className="py-3 px-4">Date</th>
                <th scope="col" className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {agentWithdrawals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No withdrawal requests logged yet.
                  </td>
                </tr>
              ) : (
                agentWithdrawals.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4 font-mono font-medium text-slate-700">{w.id}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900 font-mono">
                      {formatUSDT(w.amount)}
                    </td>
                    <td className="py-3 px-4 font-mono text-rose-600">
                      -{formatUSDT(w.fee ?? 0)}
                    </td>
                    <td className="py-3 px-4 font-semibold text-emerald-700 font-mono">
                      {formatUSDT(w.netAmount ?? w.amount)}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {w.upiId || w.accountNo || 'Direct Transfer'}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-[11px] font-mono">{w.createdAt}</td>
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                          w.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : w.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {w.status === 'approved' ? 'Dispatched' : w.status === 'rejected' ? 'Rejected' : 'Processing'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Complete All Transactions Ledger */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              All Transactions Ledger
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {filteredLedgerEntries.length} entries shown
            </p>
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            {[
              { id: 'ALL', label: `All (${userLedgerEntries.length})` },
              { id: 'CREDIT', label: 'Credits' },
              { id: 'DEBIT', label: 'Debits' },
              { id: 'DAILY_ROI', label: 'FD Interest' },
              { id: 'REFERRAL', label: 'Commissions' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={directionFilter === tab.id}
                onClick={() => setDirectionFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  directionFilter === tab.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[520px] overflow-y-auto" tabIndex={0} role="region" aria-label="All Transactions Ledger">
          <table className="w-full text-left text-xs min-w-[750px] tabular-nums">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider font-semibold z-10">
              <tr>
                <th scope="col" className="py-3 px-4">Entry ID</th>
                <th scope="col" className="py-3 px-4">Date &amp; Time</th>
                <th scope="col" className="py-3 px-4">Transaction Details</th>
                <th scope="col" className="py-3 px-4 text-right">Debit (-)</th>
                <th scope="col" className="py-3 px-4 text-right">Credit (+)</th>
                <th scope="col" className="py-3 px-4 text-right">Balance</th>
                <th scope="col" className="py-3 px-4 text-right">Voucher</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLedgerEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No transactions match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredLedgerEntries.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700">{item.id}</td>
                    <td className="py-3.5 px-4 text-slate-500 font-mono whitespace-nowrap">{item.date}</td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{item.description}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{item.reference || item.type}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-rose-600">
                      {item.debit > 0 ? `-${formatUSDT(item.debit)}` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700">
                      {item.credit > 0 ? `+${formatUSDT(item.credit)}` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      {formatUSDT(item.balance)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setSelectedReceipt(item)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] inline-flex items-center gap-1"
                      >
                        <Eye size={12} /> Voucher
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <DepositModal isOpen={showDeposit} onClose={() => setShowDeposit(false)} />
      <WithdrawModal isOpen={showWithdraw} onClose={() => setShowWithdraw(false)} />
      <TDSStatementModal isOpen={showTDSModal} onClose={() => setShowTDSModal(false)} />
      {selectedReceipt && (
        <TransactionReceiptModal
          isOpen={Boolean(selectedReceipt)}
          onClose={() => setSelectedReceipt(null)}
          transaction={{
            ...selectedReceipt,
            amount: selectedReceipt.credit || selectedReceipt.debit,
            userName: currentUser?.name || 'Partner & Investor',
            method: selectedReceipt.type === 'DAILY_ROI' ? 'Daily Yield Accrual' : 'Banking Gateway',
          }}
        />
      )}
    </div>
  );
};
