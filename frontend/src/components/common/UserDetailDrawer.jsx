import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import {
  X,
  User,
  ShieldCheck,
  Briefcase,
  Wallet,
  PiggyBank,
  ArrowDownCircle,
  ArrowUpCircle,
  Clock,
  CheckCircle2,
  AlertTriangle,
  History,
  FileText,
  Smartphone,
  ExternalLink,
} from 'lucide-react';

export const UserDetailDrawer = ({ isOpen, onClose, user, onReassignClick }) => {
  const {
    investments,
    deposits,
    withdrawals,
    ledger,
    commissions,
    usersList,
    commissionRates,
    toggleUserStatus,
  } = useApp();

  const [activeTab, setActiveTab] = useState('overview'); // 'overview', 'investments', 'finances', 'ledger'

  // ESC key listener & body scroll locking
  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

  const userInvestments = (investments || []).filter((i) => i.userId === user.id);
  const userDeposits = (deposits || []).filter((d) => d.userId === user.id);
  const userWithdrawals = (withdrawals || []).filter((w) => w.userId === user.id);
  const userLedger = (ledger || [])
    .filter((l) => l.userId === user.id)
    .slice()
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const userCommissionsGenerated = (commissions || []).filter(
    (c) => c.fromUserId === user.id || c.fromUserName === user.name
  );

  const totalApprovedInvestments = userInvestments
    .filter((i) => i.status === 'active' || i.status === 'matured')
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

  const totalVerifiedDeposits = userDeposits
    .filter((d) => d.status === 'approved')
    .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

  const totalProcessedWithdrawals = userWithdrawals
    .filter((w) => w.status === 'approved')
    .reduce((sum, w) => sum + (Number(w.amount) || 0), 0) || 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/60 backdrop-blur-xs animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden text-sm">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-[#e7dec7] bg-[#fcfaf5] flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-[#0f172a] border border-amber-500/40 text-amber-300 flex items-center justify-center font-bold text-base sm:text-lg shadow-sm shrink-0">
              {user.name?.charAt(0) || 'U'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 truncate">{user.name}</h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                    user.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {user.status === 'active' ? 'Active' : 'Frozen'}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5 truncate">
                ID: {user.referralCode || user.id} • Registered: {user.createdAt || '2026-03-15'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition shrink-0 ml-2"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-slate-200 px-4 sm:px-6 bg-white gap-2 text-xs sm:text-sm font-semibold overflow-x-auto whitespace-nowrap">
          {[
            { id: 'overview', label: 'User Overview' },
            { id: 'investments', label: `Investments (${userInvestments.length})` },
            { id: 'finances', label: `Deposits & Withdrawals` },
            { id: 'ledger', label: `Ledger History (${userLedger.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-3 sm:py-3.5 px-2.5 sm:px-3 border-b-2 transition whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-slate-900 text-slate-900 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#fcfaf5]">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Financial Metrics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-white border border-[#e7dec7] shadow-xs space-y-1">
                  <span className="text-xs text-slate-500 font-semibold uppercase">Total Invested</span>
                  <p className="text-lg font-bold text-slate-900 font-mono">
                    {formatUSDT(totalApprovedInvestments)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-white border border-emerald-200 shadow-xs space-y-1">
                  <span className="text-xs text-emerald-800 font-semibold uppercase">FD Wallet (Daily)</span>
                  <p className="text-lg font-bold text-emerald-700 font-mono">
                    {formatUSDT(user.fdWallet || 0)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-white border border-[#e7dec7] shadow-xs space-y-1">
                  <span className="text-xs text-slate-500 font-semibold uppercase">Total Deposits</span>
                  <p className="text-lg font-bold text-slate-900 font-mono">
                    {formatUSDT(totalVerifiedDeposits)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-white border border-[#e7dec7] shadow-xs space-y-1">
                  <span className="text-xs text-slate-500 font-semibold uppercase">Liquid Wallets</span>
                  <p className="text-lg font-bold text-slate-900 font-mono">
                    {formatUSDT((user.depositWallet || 0) + (user.earningsWallet || 0) + (user.fdWallet || 0))}
                  </p>
                </div>
              </div>

              {/* Contact & KYC Info */}
              <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
                <h3 className="font-bold text-slate-900 text-base">Profile & Contact Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-xs text-slate-500 block">Email Address</span>
                    <strong className="text-slate-800">{user.email}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Mobile Number</span>
                    <strong className="text-slate-800">{user.phone || '+91 98765 43210'}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">KYC Verification</span>
                    <span
                      className={`inline-flex items-center gap-1 mt-0.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        user.kycStatus === 'verified'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      <ShieldCheck size={14} />
                      {user.kycStatus === 'verified' ? 'Aadhaar & PAN Verified' : 'Pending Verification'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">AML Risk Flag</span>
                    <span className="text-xs font-semibold text-slate-700 uppercase bg-slate-100 px-2 py-0.5 rounded">
                      {user.riskFlag || 'Normal'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Sponsor Attribution Box */}
              <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <Briefcase size={18} className="text-amber-600" /> Sponsoring Agent Attribution
                  </h3>
                  {onReassignClick && (
                    <button
                      onClick={() => onReassignClick(user)}
                      className="text-xs font-bold text-blue-600 hover:underline"
                    >
                      Reassign Sponsor →
                    </button>
                  )}
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-sm">
                  {(() => {
                    const sponsorCode = (user.referredBy || user.assignedAgent || '').toLowerCase();
                    const sponsor = (usersList || []).find(
                      (u) =>
                        String(u.referralCode || '').toLowerCase() === sponsorCode ||
                        String(u.agentId || '').toLowerCase() === sponsorCode
                    );
                    const l1Rate = Number(commissionRates?.[0] ?? 3);
                    return (
                      <>
                        <div>
                          <p className="text-xs text-slate-500">Assigned Sponsor Code</p>
                          <strong className="text-slate-900 font-mono text-base">
                            {user.referredBy || user.assignedAgent || '—'}
                          </strong>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {sponsor ? `${sponsor.name} (${sponsor.rank || 'Partner'})` : 'Direct Network Sponsor'}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-500">L1 Direct Rate</p>
                          <span className="text-sm font-bold text-emerald-700 font-mono">{l1Rate.toFixed(2)}% Direct</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => toggleUserStatus(user.id)}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition ${
                    user.status === 'active'
                      ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                  }`}
                >
                  {user.status === 'active' ? 'Freeze User Account' : 'Activate User Account'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'investments' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 text-base">All Approved Investment Contracts</h3>
                <span className="text-xs text-slate-500 font-medium">Total: {formatUSDT(totalApprovedInvestments)}</span>
              </div>

              {userInvestments.length === 0 ? (
                <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-500">
                  No investments recorded for this user yet.
                </div>
              ) : (
                userInvestments.map((inv) => (
                  <div key={inv.id} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-slate-900 text-base">{inv.planName}</h4>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {inv.status?.toUpperCase() || 'ACTIVE'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
                      <div>
                        <span className="text-slate-500 block">Capital:</span>
                        <strong className="font-mono text-sm text-slate-900">{formatUSDT(inv.amount)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Daily Yield:</span>
                        <strong className="font-mono text-sm text-emerald-700">+{formatUSDT(inv.dailyReturn)}/day</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Deposit Date:</span>
                        <span className="text-slate-700">{inv.startDate}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Maturity Date:</span>
                        <span className="text-slate-700">{inv.maturityDate}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'finances' && (
            <div className="space-y-6">
              {/* Deposits */}
              <div className="space-y-3">
                <h3 className="font-bold text-slate-900 text-base">Deposits History</h3>
                <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[500px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                      <tr>
                        <th className="py-2.5 px-3">Deposit ID</th>
                        <th className="py-2.5 px-3">Amount</th>
                        <th className="py-2.5 px-3">Method</th>
                        <th className="py-2.5 px-3">UTR / Ref</th>
                        <th className="py-2.5 px-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {userDeposits.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-slate-500">No deposits recorded</td>
                        </tr>
                      ) : (
                        userDeposits.map((d) => (
                          <tr key={d.id}>
                            <td className="py-3 px-3 font-mono font-bold text-slate-700">{d.id}</td>
                            <td className="py-3 px-3 font-mono font-bold text-slate-900">{formatUSDT(d.amount)}</td>
                            <td className="py-3 px-3">{d.method}</td>
                            <td className="py-3 px-3 font-mono">{d.referenceUtr}</td>
                            <td className="py-3 px-3 text-right">
                              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {d.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Withdrawals */}
              <div className="space-y-3">
                <h3 className="font-bold text-slate-900 text-base">Withdrawals History</h3>
                <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[500px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                      <tr>
                        <th className="py-2.5 px-3">Payout ID</th>
                        <th className="py-2.5 px-3">Amount</th>
                        <th className="py-2.5 px-3">Net Payout</th>
                        <th className="py-2.5 px-3">Bank UTR</th>
                        <th className="py-2.5 px-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {userWithdrawals.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-slate-500">No withdrawals requested yet</td>
                        </tr>
                      ) : (
                        userWithdrawals.map((w) => (
                          <tr key={w.id}>
                            <td className="py-3 px-3 font-mono font-bold text-slate-700">{w.id}</td>
                            <td className="py-3 px-3 font-mono font-bold text-slate-900">{formatUSDT(w.amount)}</td>
                            <td className="py-3 px-3 font-mono text-emerald-700 font-semibold">{formatUSDT(w.netAmount || w.amount * 0.95)}</td>
                            <td className="py-3 px-3 font-mono">{w.utr || 'Pending'}</td>
                            <td className="py-3 px-3 text-right">
                              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                {w.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ledger' && (
            <div className="space-y-3">
              <h3 className="font-bold text-slate-900 text-base">Complete User Ledger Statement</h3>
              <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[500px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {userLedger.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-4 text-center text-slate-500">No ledger entries for this user</td>
                      </tr>
                    ) : (
                      userLedger.map((l) => (
                        <tr key={l.id}>
                          <td className="py-3 px-3 text-slate-600 font-mono">{l.date}</td>
                          <td className="py-3 px-3 font-medium text-slate-900">{l.description}</td>
                          <td
                            className={`py-3 px-3 text-right font-mono font-bold ${
                              l.credit > 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {l.credit > 0 ? `+${formatUSDT(l.credit)}` : `-${formatUSDT(l.debit)}`}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-semibold text-slate-800">
                            {formatUSDT(l.balance)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-sm shadow-xs"
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
};
