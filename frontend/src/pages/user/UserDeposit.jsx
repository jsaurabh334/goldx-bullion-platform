import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { DepositModal } from '../../components/modals/DepositModal';
import { Coins, Plus, QrCode, Building, Zap } from 'lucide-react';

export const UserDeposit = () => {
  const { deposits, currentUser, gatewaySettings } = useApp();
  const location = useLocation();
  const prefillAmount = location.state?.prefillAmount ? Number(location.state.prefillAmount) : null;
  const [showDepositModal, setShowDepositModal] = useState(Boolean(prefillAmount && prefillAmount > 0));
  useEffect(() => {
    if (prefillAmount && prefillAmount > 0) {
      setShowDepositModal(true);
    }
  }, [prefillAmount]);
  const bankAccountEnabled = Boolean(gatewaySettings?.bankAccountEnabled);
  const cryptoMode = String(gatewaySettings?.cryptoPaymentMode || 'manual').toLowerCase();
  const cryptoModeCard =
    cryptoMode === 'onchain'
      ? {
          title: 'On-chain Verified USDT',
          body: 'Send USDT on BEP-20 or TRC-20 and paste the transaction hash. We verify recipient, token and confirmations before crediting.',
        }
      : cryptoMode === 'gateway'
      ? {
          title: 'Hosted Crypto Checkout',
          body: 'Generate a one-time USDT deposit address through our crypto gateway. Funds credit automatically after network confirmation.',
        }
      : {
          title: 'Admin-Verified Deposit',
          body: 'Send USDT on BEP-20 or TRC-20, then submit the transaction hash for verification by our settlement desk.',
        };

  const userDeposits = (deposits || []).filter((d) => d.userId === currentUser?.id);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 font-['Space_Grotesk'] tracking-tight">
            Add Money (Deposit Funds)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {bankAccountEnabled
              ? 'Add funds via Crypto USDT (BEP-20 / TRC-20), UPI QR, or Bank Transfer.'
              : 'Deposit USDT using BEP-20 (BNB Smart Chain) or TRC-20 (TRON).'}
          </p>
        </div>
        <button
          onClick={() => setShowDepositModal(true)}
          className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-xs transition flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus size={16} className="text-amber-400" />
          <span>Add Money Now</span>
        </button>
      </div>

      {/* Direct & Gateway Options Preview */}
      <div className={`grid grid-cols-1 gap-4 ${bankAccountEnabled ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        <div
          onClick={() => setShowDepositModal(true)}
          className="p-5 rounded-2xl bg-amber-50/50 border border-amber-200 hover:border-amber-300 hover:shadow-xs transition cursor-pointer space-y-2"
        >
          <div className="p-2.5 rounded-xl bg-amber-100 text-amber-800 border border-amber-200 w-fit">
            <Coins size={22} />
          </div>
          <h3 className="text-base font-bold text-slate-900">USDT Crypto (BEP-20 &amp; TRC-20)</h3>
          <p className="text-xs sm:text-sm text-slate-600">
            Transfer USDT securely via BNB Smart Chain (BEP-20) or TRON (TRC-20) custody vaults.
          </p>
        </div>

        <div
          onClick={() => setShowDepositModal(true)}
          className="p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200 hover:border-emerald-300 hover:shadow-xs transition cursor-pointer space-y-2"
        >
          <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200 w-fit">
            <Zap size={22} />
          </div>
          <h3 className="text-base font-bold text-slate-900">{cryptoModeCard.title}</h3>
          <p className="text-xs sm:text-sm text-slate-600">{cryptoModeCard.body}</p>
        </div>

        {bankAccountEnabled && (
          <div
            onClick={() => setShowDepositModal(true)}
            className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 hover:shadow-xs transition cursor-pointer space-y-2"
          >
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-100 w-fit">
              <QrCode size={22} />
            </div>
            <h3 className="text-base font-bold text-slate-900">UPI QR &amp; Bank IMPS</h3>
            <p className="text-xs sm:text-sm text-slate-600">
              Scan official merchant UPI QR or transfer via corporate bank wire with UTR verification.
            </p>
          </div>
        )}
      </div>

      {/* Deposit History */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 font-['Space_Grotesk']">
              Deposit History & Payment Logs
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">All capital deposits submitted to your account.</p>
          </div>
          <span className="text-xs sm:text-sm text-slate-600 font-medium">
            {userDeposits.length} Records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[650px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs tracking-wider font-semibold">
              <tr>
                <th className="py-3.5 px-4">Transaction ID</th>
                <th className="py-3.5 px-4">Amount Deposited</th>
                <th className="py-3.5 px-4">Payment Method</th>
                <th className="py-3.5 px-4">Reference UTR</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {userDeposits.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/70 transition">
                  <td className="py-4 px-4 font-mono font-semibold text-slate-700 text-xs sm:text-sm">{d.id}</td>
                  <td className="py-4 px-4 font-bold text-slate-900 font-mono text-sm sm:text-base">
                    {formatUSDT(d.amount)}
                  </td>
                  <td className="py-4 px-4">
                    <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      {d.method}
                    </span>
                  </td>
                  <td className="py-4 px-4 font-mono text-slate-800 font-semibold text-xs sm:text-sm">{d.referenceUtr || d.utr || '—'}</td>
                  <td className="py-4 px-4 text-slate-600 text-xs sm:text-sm font-mono">{d.createdAt || d.date || '—'}</td>
                  <td className="py-4 px-4 text-right">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        d.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : d.status === 'rejected'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {d.status === 'approved'
                        ? '✓ Approved & Credited'
                        : d.status === 'rejected'
                        ? '✕ Rejected'
                        : '● Awaiting Verification'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DepositModal
        isOpen={showDepositModal}
        onClose={() => setShowDepositModal(false)}
        initialAmount={prefillAmount}
      />
    </div>
  );
};
