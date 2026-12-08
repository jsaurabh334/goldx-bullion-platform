import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { isValidIFSC } from '../../utils/validators';
import { Building, Plus, CheckCircle2, Clock, Star, X, Trash2, Coins } from 'lucide-react';

const BANK_IFSC_MAP = {
  HDFC: 'HDFC Bank Ltd.',
  SBIN: 'State Bank of India (SBI)',
  ICIC: 'ICICI Bank Ltd.',
  PUNB: 'Punjab National Bank',
  UTIB: 'Axis Bank Ltd.',
  KKBK: 'Kotak Mahindra Bank',
  BARB: 'Bank of Baroda',
  YESB: 'Yes Bank Ltd.',
  IDFB: 'IDFC FIRST Bank',
  INDB: 'IndusInd Bank',
  CNRB: 'Canara Bank',
  UBIN: 'Union Bank of India',
};

export const UserBankAccounts = () => {
  const { bankAccounts, addBankAccount, setPrimaryBankAccount, deleteBankAccount, currentUser, gatewaySettings } = useApp();
  const bankAccountEnabled = Boolean(gatewaySettings?.bankAccountEnabled);
  const [busyId, setBusyId] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [bankName, setBankName] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [holderName, setHolderName] = useState(currentUser?.name || '');
  const [message, setMessage] = useState('');

  const handleIfscChange = (val) => {
    const clean = val.toUpperCase().trim();
    setIfsc(clean);
    const prefix = clean.slice(0, 4);
    if (BANK_IFSC_MAP[prefix]) {
      setBankName(BANK_IFSC_MAP[prefix]);
    }
  };

  const myAccounts = (bankAccounts || []).filter((a) => a.userId === currentUser?.id);

  const handleAddAccount = async (e) => {
    e.preventDefault();
    setMessage('');
    if (!bankName.trim() || !accountNo.trim() || !ifsc.trim()) {
      setMessage('Fill in all account details.');
      return;
    }
    if (!isValidIFSC(ifsc)) {
      setMessage('Please enter a valid 11-character Indian IFSC code (e.g. HDFC0001234, SBIN0000456).');
      return;
    }

    const result = await addBankAccount({
      bankName: bankName.trim(),
      accountHolder: holderName.trim() || currentUser?.name,
      accountNo: accountNo.trim(),
      ifsc: ifsc.trim().toUpperCase(),
      isPrimary: myAccounts.length === 0,
    });

    if (!result.success) {
      setMessage(result.error || 'Could not link the account.');
      return;
    }
    setShowAddModal(false);
    setBankName('');
    setAccountNo('');
    setIfsc('');
    setMessage('Account linked. Verification is pending — payouts become available once approved.');
  };

  if (!bankAccountEnabled) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3">
        <div className="w-11 h-11 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
          <Coins size={20} />
        </div>
        <h1 className="text-lg font-semibold text-slate-900">
          Bank Account Management Disabled
        </h1>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Deposits and withdrawals are currently restricted to Crypto USDT (BEP-20 &amp; TRC-20). Bank account linking becomes available once enabled by Super Admin in Settings.
        </p>
        <div className="pt-2">
          <Link
            to="/agent/wallet"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition"
          >
            Go to All Transactions
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Bank Accounts &amp; Payouts
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Linked IMPS/NEFT settlement accounts
          </p>
        </div>
        <button
          onClick={() => { setMessage(''); setShowAddModal(true); }}
          className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus size={15} strokeWidth={1.75} className="text-amber-400" />
          <span>Link Bank Account</span>
        </button>
      </div>

      {message && (
        <div className="px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 tabular-nums">
        {myAccounts.length === 0 && (
          <div className="md:col-span-2 p-8 rounded-xl bg-white border border-slate-200 text-center text-xs text-slate-500">
            No bank accounts linked yet. Link one to enable payouts.
          </div>
        )}
        {myAccounts.map((acc) => (
          <div
            key={acc.id}
            className={`p-5 rounded-xl bg-white border transition space-y-4 hover:border-slate-300 ${
              acc.isPrimary ? 'border-slate-900' : 'border-slate-200'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center">
                  <Building size={18} strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{acc.bankName}</h3>
                  <p className="text-xs text-slate-500">{acc.accountHolder}</p>
                </div>
              </div>
              {acc.isPrimary && (
                <span className="px-2 py-0.5 rounded-md bg-slate-900 text-amber-400 text-[11px] font-medium flex items-center gap-1">
                  <Star size={11} fill="currentColor" /> Primary
                </span>
              )}
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Account Number</span>
                <span className="font-mono font-semibold text-slate-900">
                  •••• {String(acc.accountNo || '').slice(-4)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">IFSC Code</span>
                <span className="font-mono font-semibold text-slate-800 uppercase">{acc.ifsc}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                {acc.isVerified ? (
                  <span className="text-emerald-700 font-medium flex items-center gap-1">
                    <CheckCircle2 size={13} /> Verified
                  </span>
                ) : (
                  <span className="text-amber-700 font-medium flex items-center gap-1">
                    <Clock size={13} /> Pending
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {!acc.isPrimary && (
                <button
                  type="button"
                  disabled={busyId === acc.id}
                  onClick={async () => {
                    setBusyId(acc.id);
                    const res = await setPrimaryBankAccount(acc.id);
                    setBusyId(null);
                    setMessage(
                      res?.success
                        ? `${acc.bankName} set as primary payout account.`
                        : res?.error || 'Could not update primary account.'
                    );
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-semibold transition"
                >
                  Set Primary
                </button>
              )}
              <button
                type="button"
                disabled={busyId === acc.id}
                onClick={async () => {
                  setBusyId(acc.id);
                  const res = await deleteBankAccount(acc.id);
                  setBusyId(null);
                  setMessage(
                    res?.success
                      ? 'Bank account removed.'
                      : res?.error || 'Could not remove bank account.'
                  );
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1 transition"
              >
                <Trash2 size={13} /> Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <form
            onSubmit={handleAddAccount}
            className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 sm:p-8 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 font-['Space_Grotesk']">
                Link Recipient Bank Account
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="user-bank-name" className="block text-slate-700 font-semibold mb-1 text-sm">Bank Name *</label>
                <input
                  id="user-bank-name"
                  name="bankName"
                  type="text"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. ICICI Bank Ltd."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label htmlFor="user-bank-holder" className="block text-slate-700 font-semibold mb-1 text-sm">Account Holder Name *</label>
                <input
                  id="user-bank-holder"
                  name="accountHolderName"
                  type="text"
                  required
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label htmlFor="user-bank-account-no" className="block text-slate-700 font-semibold mb-1 text-sm">Account Number *</label>
                <input
                  id="user-bank-account-no"
                  name="accountNumber"
                  type="text"
                  required
                  placeholder="e.g. 000105019284"
                  value={accountNo}
                  onChange={(e) => setAccountNo(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="user-bank-ifsc" className="text-slate-700 font-semibold text-sm">IFSC Code *</label>
                  {ifsc && isValidIFSC(ifsc) && (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      ✓ Valid Format
                    </span>
                  )}
                </div>
                <input
                  id="user-bank-ifsc"
                  name="ifscCode"
                  type="text"
                  required
                  placeholder="e.g. ICIC0000001"
                  value={ifsc}
                  onChange={(e) => handleIfscChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono uppercase text-slate-900 focus:outline-none focus:border-slate-900"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  First 4 letters automatically identify your bank branch.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-semibold text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-xs"
              >
                Link Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
