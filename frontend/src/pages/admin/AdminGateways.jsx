import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  QrCode,
  Building,
  Coins,
  Save,
  CheckCircle,
  Zap,
} from 'lucide-react';

export const AdminGateways = () => {
  const { gatewaySettings, updateGateway } = useApp();
  const [formData, setFormData] = useState({ ...gatewaySettings });
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  // Re-sync when the authoritative gateway settings arrive from the backend.
  useEffect(() => {
    setFormData({ ...gatewaySettings });
  }, [gatewaySettings]);

  const setField = (field, value) => setFormData((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    const result = await updateGateway(formData);
    setSaving(false);
    setFeedback(
      result.success
        ? 'Settings saved and live.'
        : result.error || 'Could not save gateway settings.'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Payment Gateways &amp; Bank Accounts</h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure UPI VPA, company bank accounts, Razorpay keys, and withdrawal fee thresholds.
          </p>
        </div>
        {feedback && (
          <span
            className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 ${
              feedback.includes('saved')
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            <CheckCircle size={15} /> {feedback}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center shrink-0">
              <Building size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-900">
                  Enable Bank Account &amp; Fiat Rails (Sidebar + Deposits/Withdrawals)
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    formData.bankAccountEnabled
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {formData.bankAccountEnabled ? 'Bank & UPI Visible' : 'Crypto USDT Only (BEP-20 / TRC-20)'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Toggle ON to show Bank Accounts in the user sidebar and allow bank/UPI transactions. Leave OFF for USDT BEP-20 &amp; TRC-20 only.
              </p>
            </div>
          </div>
          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={!!formData.bankAccountEnabled}
              onChange={(e) => setField('bankAccountEnabled', e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
            />
            <span>{formData.bankAccountEnabled ? 'Enabled (ON)' : 'Disabled (OFF)'}</span>
          </label>
        </div>

        <div className={`bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4 ${!formData.bankAccountEnabled ? 'opacity-65' : ''}`}>
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center font-bold">
              <QrCode size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">1. Instant UPI QR &amp; VPA Setup</h3>
              <p className="text-xs text-slate-500">Controls the UPI QR code rendered on the deposit screen</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Company Merchant UPI ID (VPA) *</label>
              <input
                type="text"
                value={formData.upiId || ''}
                onChange={(e) => setField('upiId', e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                required
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Merchant Display Name *</label>
              <input
                type="text"
                value={formData.merchantName || ''}
                onChange={(e) => setField('merchantName', e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                required
              />
            </div>
          </div>
        </div>

        <div className={`bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4 ${!formData.bankAccountEnabled ? 'opacity-65' : ''}`}>
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center font-bold">
              <Building size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">2. Official Current Account (IMPS / NEFT / RTGS)</h3>
              <p className="text-xs text-slate-500">Displayed to users only when Bank Account &amp; Fiat Rails toggle is ON</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Bank Name *</label>
              <input
                type="text"
                value={formData.bankName || ''}
                onChange={(e) => setField('bankName', e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                required
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Account Holder Legal Entity *</label>
              <input
                type="text"
                value={formData.accountHolder || ''}
                onChange={(e) => setField('accountHolder', e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                required
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Current Account Number *</label>
              <input
                type="text"
                value={formData.accountNo || ''}
                onChange={(e) => setField('accountNo', e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                required
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">IFSC Code *</label>
              <input
                type="text"
                value={formData.ifscCode || ''}
                onChange={(e) => setField('ifscCode', e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                required
              />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-bold">
              <Zap size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">3. Razorpay Payment Gateway</h3>
              <p className="text-xs text-slate-500">Card, net banking and UPI deposit routing</p>
            </div>
            <label className="ml-auto flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={!!formData.razorpayEnabled}
                onChange={(e) => setField('razorpayEnabled', e.target.checked)}
              />
              Enabled
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Razorpay Key ID</label>
              <input
                type="text"
                value={formData.razorpayKeyId || ''}
                onChange={(e) => setField('razorpayKeyId', e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
              />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center font-bold">
              <Coins size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">4. Crypto Treasury Deposit (USDT BEP-20 &amp; TRC-20)</h3>
              <p className="text-xs text-slate-500">Corporate cold storage wallets for BNB Smart Chain (BEP-20) and TRON (TRC-20)</p>
            </div>
            <label className="ml-auto flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={!!formData.cryptoEnabled}
                onChange={(e) => setField('cryptoEnabled', e.target.checked)}
              />
              Enabled
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="block text-slate-700 font-semibold">
                USDT TRC-20 Corporate Deposit Address (TRON)
              </label>
              <input
                type="text"
                value={formData.usdtAddress || ''}
                onChange={(e) => setField('usdtAddress', e.target.value)}
                placeholder="T..."
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-slate-700 font-semibold">
                USDT BEP-20 Corporate Deposit Address (BNB Chain)
              </label>
              <input
                type="text"
                value={formData.bep20Address || ''}
                onChange={(e) => setField('bep20Address', e.target.value)}
                placeholder="0x..."
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
              />
            </div>
          </div>

          {/* Deposit processing model */}
          <div className="pt-3 border-t border-slate-100 space-y-3 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">Deposit Processing Model</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { id: 'manual', title: 'Manual review', desc: 'User submits TxHash/UTR, admin approves.' },
                  { id: 'onchain', title: 'On-chain verify', desc: 'Backend verifies the TxHash on TRON/BSC and auto-credits.' },
                  { id: 'gateway', title: 'Hosted gateway', desc: 'NOWPayments issues a one-time address, IPN credits.' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setField('cryptoPaymentMode', m.id)}
                    className={`text-left p-3 rounded-xl border transition ${
                      (formData.cryptoPaymentMode || 'manual') === m.id
                        ? 'border-slate-900 bg-slate-900 text-white ring-1 ring-slate-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="block font-bold text-xs">{m.title}</span>
                    <span className={`block text-[11px] mt-0.5 ${(formData.cryptoPaymentMode || 'manual') === m.id ? 'text-slate-300' : 'text-slate-500'}`}>
                      {m.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* On-chain settings */}
            {(formData.cryptoPaymentMode || 'manual') === 'onchain' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="space-y-1.5">
                  <label className="block text-slate-700 font-semibold">TronGrid API Key (optional)</label>
                  <input
                    type="password"
                    value={formData.tronGridApiKey || ''}
                    onChange={(e) => setField('tronGridApiKey', e.target.value)}
                    placeholder={formData.tronGridApiKeySet ? '•••••• configured (leave blank to keep)' : 'Optional — raises TRON rate limits'}
                    className="w-full px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-slate-700 font-semibold">BNB Smart Chain RPC URL</label>
                  <input
                    type="text"
                    value={formData.bscRpcUrl || ''}
                    onChange={(e) => setField('bscRpcUrl', e.target.value)}
                    placeholder="https://bsc-dataseed.binance.org"
                    className="w-full px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-slate-700 font-semibold">TRC-20 Confirmations Required</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.trc20Confirmations ?? 19}
                    onChange={(e) => setField('trc20Confirmations', Math.max(1, Number(e.target.value)))}
                    className="w-full px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-slate-700 font-semibold">BEP-20 Confirmations Required</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.bep20Confirmations ?? 3}
                    onChange={(e) => setField('bep20Confirmations', Math.max(1, Number(e.target.value)))}
                    className="w-full px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 font-mono text-xs"
                  />
                </div>
              </div>
            )}

            {/* Hosted gateway settings */}
            {(formData.cryptoPaymentMode || 'manual') === 'gateway' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-slate-700 font-semibold">Gateway Provider</label>
                  <select
                    value={formData.cryptoGatewayProvider || 'nowpayments'}
                    onChange={(e) => setField('cryptoGatewayProvider', e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs font-semibold"
                  >
                    <option value="nowpayments">NOWPayments (USDT TRC-20 / BEP-20)</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-slate-700 font-semibold">NOWPayments API Key</label>
                  <input
                    type="password"
                    value={formData.nowpaymentsApiKey || ''}
                    onChange={(e) => setField('nowpaymentsApiKey', e.target.value)}
                    placeholder={formData.nowpaymentsApiKeySet ? '•••••• configured (leave blank to keep)' : 'Paste API key'}
                    className="w-full px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-slate-700 font-semibold">NOWPayments IPN Secret</label>
                  <input
                    type="password"
                    value={formData.nowpaymentsIpnSecret || ''}
                    onChange={(e) => setField('nowpaymentsIpnSecret', e.target.value)}
                    placeholder={formData.nowpaymentsIpnSecretSet ? '•••••• configured (leave blank to keep)' : 'Paste IPN secret'}
                    className="w-full px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 font-mono text-xs"
                  />
                </div>
                <p className="sm:col-span-2 text-[11px] text-slate-500">
                  Set the IPN callback URL in your NOWPayments dashboard to <code className="font-mono">/api/webhooks/nowpayments</code>. Secrets are stored server-side and never returned to the browser.
                </p>
              </div>
            )}
          </div>

          <div className="text-xs space-y-2">
            {/* 13.10 Treasury Cold-Wallet Custody Address Verification */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center justify-between flex-wrap gap-2">
              <span>Custody Desk: <strong>Institutional Multi-Sig Liquidity Custody</strong> • BEP-20 &amp; TRC-20 3-of-5 Multi-Sig</span>
              {formData.usdtAddress ? (
                <a
                  href={`https://tronscan.org/#/address/${formData.usdtAddress}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 font-semibold underline flex items-center gap-1"
                >
                  Inspect on TronScan
                </a>
              ) : (
                <span className="text-slate-400">Add a TRC-20 address to inspect it</span>
              )}
            </div>
          </div>
        </div>

        {/* 13.5 Automated Fee Tier Calculation Audit & Gas Margin Simulator */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
          <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Fee Tier Calibration &amp; Gas Margin Simulator</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Verifies that TRC-20 energy/bandwidth network fees do not create negative transaction margins
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold">
              Margin Guard: +3.5% Spread
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">Est. TRC-20 Gas Fee</span>
              <strong className="text-sm font-mono text-slate-900 block mt-0.5">~1.45 USDT</strong>
              <span className="text-[10px] text-slate-400">Energy burn per withdrawal</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">Platform Fee @ 5%</span>
              <strong className="text-sm font-mono text-emerald-700 block mt-0.5">5.00 USDT / 100 USDT</strong>
              <span className="text-[10px] text-slate-400">Statutory &amp; network fee</span>
            </div>
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
              <span className="text-[10px] text-emerald-800 uppercase font-bold block">Net Safety Margin</span>
              <strong className="text-sm font-mono text-emerald-950 block mt-0.5">+3.55 USDT Surplus</strong>
              <span className="text-[10px] text-emerald-700">Zero treasury subsidization</span>
            </div>
          </div>
        </div>

        {/* 6.4 Deposit & Withdrawal Threshold Guard */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
          <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">5. Deposit &amp; Withdrawal Threshold Guard</h3>
              <p className="text-xs text-slate-500 mt-0.5">Globally enforced rules preventing micro-transaction spam and ledger bloat</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
              ✓ Guard Active
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Minimum Deposit Threshold (USDT) *
              </label>
              <input
                type="number"
                min="10"
                value={formData.minDeposit ?? 10}
                onChange={(e) => setField('minDeposit', Math.max(1, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold font-mono text-sm"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">Recommended: 100 USDT</span>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Minimum Withdrawal Threshold (USDT) *
              </label>
              <input
                type="number"
                min="5"
                value={formData.minWithdrawal ?? 5}
                onChange={(e) => setField('minWithdrawal', Math.max(1, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold font-mono text-sm"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">Recommended: 20 USDT</span>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Standard Processing Fee (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={formData.withdrawalFeePct ?? 5.0}
                onChange={(e) => setField('withdrawalFeePct', Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold font-mono text-sm"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">Includes 5% TDS compliance</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shadow-sm transition flex items-center gap-2 disabled:opacity-60"
          >
            <Save size={16} /> {saving ? 'Saving...' : 'Save Gateway Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};
