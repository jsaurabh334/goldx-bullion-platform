import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { InvestmentCertificateModal } from '../../components/modals/InvestmentCertificateModal';
import {
  PiggyBank,
  Clock,
  TrendingUp,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Layers,
  Award,
  AlertTriangle,
  RotateCcw,
  FileCheck2,
  Sparkles,
} from 'lucide-react';

export const UserInvestments = () => {
  const { investments, currentUser, earlyCloseInvestment } = useApp();
  const [selectedCertificateInv, setSelectedCertificateInv] = useState(null);

  const userInvestments = (investments || []).filter((i) => i.userId === currentUser?.id);

  const statusLabel = (status) =>
    ({ active: 'ACTIVE', matured: 'MATURED', early_closed: 'EARLY CLOSED' }[status] || 'ACTIVE');
  const statusClasses = (status) =>
    status === 'active'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : status === 'matured'
      ? 'bg-blue-50 text-blue-700 border-blue-200'
      : 'bg-slate-100 text-slate-600 border-slate-200';

  const daysRemaining = (inv) => {
    if (inv.status !== 'active') return 0;
    if (inv.maturityDate) {
      const days = Math.ceil((new Date(inv.maturityDate) - new Date()) / 86400000);
      if (Number.isFinite(days)) return Math.max(0, days);
    }
    return Number(inv.daysLeft || 0);
  };

  const [feedback, setFeedback] = useState({ message: '', type: '' });

  const handleEarlyClose = async (inv) => {
    const penalty = inv.amount * 0.10;
    const netRefund = inv.amount - penalty;
    const confirmClose = window.confirm(
      `Early Liquidation Notice:\n\nContract: ${inv.planName} (${inv.id})\nPrincipal: ${formatUSDT(inv.amount)}\nEarly Liquidation Charge (10%): -${formatUSDT(penalty)}\nNet Refund to Deposit Wallet: ${formatUSDT(netRefund)}\n\nDo you want to proceed with early cancellation?`
    );

    if (!confirmClose) return;
    const result = await earlyCloseInvestment(inv.id);
    setFeedback({
      message: result.success
        ? `Contract liquidated. ${formatUSDT(netRefund)} has been refunded to your Deposit Wallet.`
        : result.error || 'Liquidation could not be completed.',
      type: result.success ? 'success' : 'error',
    });
    setTimeout(() => setFeedback({ message: '', type: '' }), 5000);
  };

  return (
    <div className="space-y-6">
      {feedback.message && (
        <div
          className={`p-4 rounded-2xl border text-sm font-semibold flex items-center justify-between ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Active Forex USDT Contracts
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Running positions, yield accruals, and certificates
          </p>
        </div>
        <Link
          to="/agent/plans"
          className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Layers size={15} strokeWidth={1.75} className="text-amber-400" />
          <span>New Plan</span>
        </Link>
      </div>

      {/* Forex USDT Strategy Allocation Breakdown */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">
              Liquidity Allocation
            </h3>
            <p className="text-xs text-slate-500">Managed Forex USDT desk split</p>
          </div>
          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-medium bg-slate-50 text-slate-700 border border-slate-200 self-start sm:self-auto">
            100% USDT Reserve
          </span>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-around gap-6 pt-1">
          {/* Pure SVG Donut Chart */}
          <div className="relative w-36 h-36 shrink-0">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="#b45309"
                strokeWidth="12"
                strokeDasharray="155 84"
                strokeDashoffset="0"
              />
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="#0f172a"
                strokeWidth="12"
                strokeDasharray="60 179"
                strokeDashoffset="-155"
              />
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="#059669"
                strokeWidth="12"
                strokeDasharray="24 215"
                strokeDashoffset="-215"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] text-slate-400 font-medium uppercase">Custody</span>
              <span className="text-xs font-semibold text-slate-900 font-mono">USDT</span>
            </div>
          </div>

          {/* Strategy Breakdown Legend */}
          <div className="space-y-2 w-full max-w-sm text-xs tabular-nums">
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-700"></span>
                <span className="font-medium text-slate-700">Major FX Liquidity (EUR/GBP)</span>
              </div>
              <span className="font-mono font-semibold text-slate-900">65%</span>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-900"></span>
                <span className="font-medium text-slate-700">Institutional Hedging Desk</span>
              </div>
              <span className="font-mono font-semibold text-slate-900">25%</span>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                <span className="font-medium text-slate-700">Instant Withdrawal Reserve</span>
              </div>
              <span className="font-mono font-semibold text-emerald-700">10%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Contracts List */}
      {userInvestments.length === 0 ? (
        <div className="p-10 text-center space-y-3 bg-white rounded-xl border border-slate-200">
          <PiggyBank size={36} strokeWidth={1.5} className="mx-auto text-slate-400" />
          <h3 className="text-base font-semibold text-slate-800">No active Forex USDT positions</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Select a plan to start accruing daily returns.
          </p>
          <Link
            to="/agent/plans"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition mt-1"
          >
            Browse Plans <ChevronRight size={14} />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {userInvestments.map((inv) => (
            <div
              key={inv.id}
              className="p-5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition space-y-4 tabular-nums"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center">
                    <TrendingUp size={18} strokeWidth={1.75} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">
                        {inv.planName}
                      </h3>
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${statusClasses(inv.status)}`}>
                        {statusLabel(inv.status)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">
                      {inv.id} · Principal {formatUSDT(inv.amount)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    onClick={() => setSelectedCertificateInv(inv)}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition flex items-center gap-1.5 border border-slate-200"
                  >
                    <FileCheck2 size={14} strokeWidth={1.75} className="text-amber-700" />
                    <span>Certificate</span>
                  </button>
                  {inv.status === 'active' && (
                    <button
                      onClick={() => handleEarlyClose(inv)}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium text-xs border border-rose-200 transition"
                      title="Liquidate before maturity with 10% early closing fee"
                    >
                      Liquidate
                    </button>
                  )}
                </div>
              </div>

              {/* Metrics strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-xs text-slate-500 uppercase font-semibold block">Capital Invested</span>
                  <span className="text-base sm:text-lg font-bold text-slate-900 font-mono mt-0.5 block">
                    {formatUSDT(inv.amount)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 uppercase font-semibold block">Daily FD Wallet Credit</span>
                  <span className="text-base sm:text-lg font-bold text-emerald-700 font-mono mt-0.5 block">
                    +{formatUSDT(inv.dailyReturn)}/day
                  </span>
                  <span className="text-[11px] text-emerald-700 font-mono">
                    Credited: {formatUSDT(inv.totalEarned || 0)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 uppercase font-semibold block">Maturity Date</span>
                  <span className="text-sm font-semibold text-slate-800 mt-0.5 block">
                    {inv.maturityDate}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 uppercase font-semibold block">Tenure Progress</span>
                  <span className="text-sm font-bold text-amber-800 font-mono mt-0.5 block">
                    {daysRemaining(inv)} Days Left
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Official Certificate Modal */}
      {selectedCertificateInv && (
        <InvestmentCertificateModal
          isOpen={Boolean(selectedCertificateInv)}
          onClose={() => setSelectedCertificateInv(null)}
          investment={selectedCertificateInv}
        />
      )}
    </div>
  );
};
