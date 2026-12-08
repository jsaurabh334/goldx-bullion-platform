import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp, withdrawalFee } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { isValidUPI, isValidTRC20 } from '../../utils/validators';
import {
  X,
  ArrowUpCircle,
  Building,
  QrCode,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Info,
  Coins,
} from 'lucide-react';

export const WithdrawModal = ({ isOpen, onClose }) => {
  const { currentUser, gatewaySettings, bankAccounts, createWithdrawal } = useApp();

  const [amount, setAmount] = useState('100');
  const [method, setMethod] = useState('bank'); // 'bank', 'upi', 'crypto'
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [upiId, setUpiId] = useState(currentUser?.upiId || '');
  const [cryptoAddress, setCryptoAddress] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const linkedAccounts = (bankAccounts || []).filter((a) => a.userId === currentUser?.id);
  const selectedAccount =
    linkedAccounts.find((a) => a.id === selectedAccountId) || linkedAccounts[0] || null;
  const numAmount = parseFloat(amount) || 0;
  const feePct = gatewaySettings?.withdrawalFeePct || 5;
  const feeAmount = withdrawalFee(numAmount, feePct);
  const netPayout = Math.max(0, numAmount - feeAmount);
  const availableBal = currentUser?.earningsWallet || 0;

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const minW = gatewaySettings?.minWithdrawal || 5;
    if (numAmount < minW) {
      setErrorMsg(`Minimum withdrawal amount is ${formatUSDT(minW, false)}`);
      return;
    }
    if (availableBal < numAmount) {
      setErrorMsg(`Insufficient balance in your Earnings Wallet (${formatUSDT(availableBal)} available).`);
      return;
    }
    if (method === 'bank' && !selectedAccount) {
      setErrorMsg('Link a verified bank account before requesting a bank payout.');
      return;
    }
    if (method === 'upi' && !isValidUPI(upiId)) {
      setErrorMsg('Please enter a valid UPI ID (e.g. name@okhdfcbank, mobile@upi).');
      return;
    }
    if (method === 'crypto') {
      if (!cryptoAddress.trim()) {
        setErrorMsg('Please enter your TRON (TRC-20) wallet address.');
        return;
      }
      if (!isValidTRC20(cryptoAddress.trim())) {
        setErrorMsg('Invalid TRC-20 address! Must start with "T" and contain exactly 34 Base58 characters.');
        return;
      }
    }

    setIsSubmitting(true);
    const res = await createWithdrawal({
      amount: numAmount,
      method: method === 'bank' ? 'Bank Transfer' : method === 'upi' ? 'UPI' : 'USDT TRC-20',
      bankName: method === 'bank' ? selectedAccount.bankName : '',
      accountNo: method === 'bank' ? selectedAccount.accountNo : method === 'crypto' ? cryptoAddress.trim() : '',
      ifsc: method === 'bank' ? selectedAccount.ifsc : '',
      upiId: method === 'upi' ? upiId : '',
    });

    setIsSubmitting(false);
    if (res.success) {
      setSuccessMsg(
        `Withdrawal request submitted! ${formatUSDT(netPayout)} will be dispatched to ${
          method === 'bank'
            ? `${selectedAccount.bankName} ••••${selectedAccount.accountNo.slice(-4)}`
            : method === 'upi'
            ? upiId
            : `TRC-20: ${cryptoAddress.slice(0, 6)}...${cryptoAddress.slice(-4)}`
        }.`
      );
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 2200);
    } else {
      setErrorMsg(res.error || 'Failed to submit withdrawal.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="relative w-full sm:max-w-lg bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto animate-in slide-in-from-bottom-6 sm:slide-in-from-bottom-0">
        {/* Mobile Drag Sheet Handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-slate-50/60">
          <div className="w-12 h-1.5 bg-slate-300 rounded-full"></div>
        </div>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
              <ArrowUpCircle size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                Withdraw Money to Bank / UPI
              </h3>
              <p className="text-xs text-slate-500">Fast payout transfer to your verified account</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {successMsg ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <h4 className="text-lg font-bold text-slate-900">Withdrawal Request Received</h4>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">{successMsg}</p>
            </div>
          ) : (
            <form onSubmit={handleWithdraw} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Balance Banner */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Available Payout Balance:</span>
                <span className="font-bold text-emerald-700 font-mono text-sm">
                  {formatUSDT(availableBal)}
                </span>
              </div>

              {/* Amount Input */}
              <div className="space-y-1.5">
                <label htmlFor="withdraw-amount-input" className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Amount to Withdraw (USDT)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-sm">
                    USDT
                  </span>
                  <input
                    id="withdraw-amount-input"
                    name="withdrawAmount"
                    type="number"
                    inputMode="decimal"
                    pattern="[0-9]*[.,]?[0-9]*"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="100"
                    className="w-full pl-16 pr-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold text-xl font-mono focus:outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              {/* Destination Mode */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Payout Destination
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setMethod('bank')}
                    className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                      method === 'bank'
                        ? 'border-blue-600 bg-blue-50/70 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Building size={14} />
                    <span>Bank (IMPS)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod('upi')}
                    className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                      method === 'upi'
                        ? 'border-blue-600 bg-blue-50/70 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <QrCode size={14} />
                    <span>UPI VPA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod('crypto')}
                    className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                      method === 'crypto'
                        ? 'border-blue-600 bg-blue-50/70 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Coins size={14} />
                    <span>TRC-20</span>
                  </button>
                </div>
              </div>

              {/* Linked bank accounts — payouts can only go to an account on file */}
              {method === 'bank' && (
                <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                  {linkedAccounts.length ? (
                    <>
                      <label htmlFor="withdraw-bank-account-select" className="text-slate-500 font-medium block text-[11px] mb-1">
                        Linked Bank Account
                      </label>
                      <select
                        id="withdraw-bank-account-select"
                        name="withdrawAccountId"
                        value={selectedAccount?.id || ''}
                        onChange={(e) => setSelectedAccountId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 font-medium text-slate-900"
                      >
                        {linkedAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.bankName} ••••{String(acc.accountNo || '').slice(-4)} ({acc.ifsc})
                            {acc.isVerified ? '' : ' — pending verification'}
                          </option>
                        ))}
                      </select>
                      {selectedAccount && (
                        <p className="text-[11px] text-slate-500">
                          {selectedAccount.accountHolder || currentUser?.name} · {selectedAccount.bankName} ·{' '}
                          {selectedAccount.ifsc}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-rose-600">
                      No bank account linked.{' '}
                      <Link
                        to="/agent/bank-accounts"
                        onClick={onClose}
                        className="font-bold underline"
                      >
                        Add one first
                      </Link>
                      .
                    </p>
                  )}
                </div>
              )}

              {/* UPI Input */}
              {method === 'upi' && (
                <div className="space-y-1.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                  <label htmlFor="withdraw-upi-input" className="text-slate-500 font-medium block text-[11px]">
                    Enter Your UPI ID (VPA)
                  </label>
                  <input
                    id="withdraw-upi-input"
                    name="withdrawUpiId"
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="name@okaxis"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 font-mono text-slate-900 font-semibold"
                  />
                </div>
              )}

              {/* TRC-20 Crypto Address Input (Work 3.1) */}
              {method === 'crypto' && (
                <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="flex items-center justify-between">
                    <label htmlFor="withdraw-crypto-address-input" className="text-slate-700 font-semibold text-[11px]">
                      Your USDT (TRC-20) Destination Address *
                    </label>
                    {cryptoAddress.trim() && (
                      <span
                        className={`text-[10px] font-bold flex items-center gap-1 ${
                          isValidTRC20(cryptoAddress.trim())
                            ? 'text-emerald-700'
                            : 'text-rose-600'
                        }`}
                      >
                        {isValidTRC20(cryptoAddress.trim()) ? (
                          <>
                            <CheckCircle2 size={12} /> Valid TRC-20
                          </>
                        ) : (
                          <>
                            <AlertCircle size={12} /> Invalid Address
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <input
                    id="withdraw-crypto-address-input"
                    name="withdrawCryptoAddress"
                    type="text"
                    value={cryptoAddress}
                    onChange={(e) => setCryptoAddress(e.target.value)}
                    placeholder="e.g. TXyz1234567890abcdefghijklmnopqrstuv"
                    className={`w-full px-3 py-2 rounded-lg bg-white border font-mono text-xs text-slate-900 font-semibold focus:outline-none ${
                      cryptoAddress.trim()
                        ? isValidTRC20(cryptoAddress.trim())
                          ? 'border-emerald-400 focus:border-emerald-600'
                          : 'border-rose-400 focus:border-rose-600'
                        : 'border-slate-300 focus:border-blue-600'
                    }`}
                  />
                  <p className="text-[10px] text-slate-400">
                    Must be a TRON TRC-20 address starting with 'T'. Cross-chain deposits to other networks are not recoverable.
                  </p>
                </div>
              )}

              {/* Fee & Net Payout Calculation Summary */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1.5 font-mono">
                <div className="flex items-center justify-between text-slate-500">
                  <span>Requested Amount:</span>
                  <span>{formatUSDT(numAmount)}</span>
                </div>
                <div className="flex items-center justify-between text-rose-600">
                  <span>TDS / Banking Charge ({feePct}%):</span>
                  <span>-{formatUSDT(feeAmount)}</span>
                </div>
                <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between text-slate-900 font-bold text-sm">
                  <span>Net Payout You Will Receive:</span>
                  <span className="text-emerald-700">{formatUSDT(netPayout)}</span>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <span>Processing Payout...</span>
                ) : (
                  <>
                    <span>Confirm & Withdraw {formatUSDT(netPayout)}</span>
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
