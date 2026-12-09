import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import {
  X,
  CreditCard,
  QrCode,
  Building,
  Coins,
  Copy,
  Check,
  Upload,
  AlertCircle,
  Zap,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Info,
  Clock,
  ExternalLink,
} from 'lucide-react';

export const DepositModal = ({ isOpen, onClose, initialAmount = null }) => {
  const {
    currentUser,
    gatewaySettings,
    earningsConfig,
    createDeposit,
    verifyCryptoDeposit,
    createCryptoCheckout,
    getCryptoDepositStatus,
  } = useApp();
  const bankAccountEnabled = Boolean(gatewaySettings?.bankAccountEnabled);

  const [amount, setAmount] = useState('250');
  const [activeTab, setActiveTab] = useState('crypto'); // 'instant', 'upi', 'bank', 'crypto'
  const [cryptoNetwork, setCryptoNetwork] = useState('BEP20'); // 'TRC20' | 'BEP20'
  const [copiedField, setCopiedField] = useState(null);
  const [utr, setUtr] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [checkout, setCheckout] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [timeLeft, setTimeLeft] = useState(900); // 15 minutes = 900s

  const isAdmin = currentUser?.role === 'admin';
  const cryptoMode = String(gatewaySettings?.cryptoPaymentMode || 'manual').toLowerCase();
  const onchainCrypto = cryptoMode === 'onchain';
  const gatewayCrypto = cryptoMode === 'gateway';

  useEffect(() => {
    if (!isOpen) {
      setTimeLeft(900);
      setReceiptUrl('');
      setErrorMsg('');
      setSuccessMsg('');
      setUtr('');
      setCheckout(null);
      setCheckingStatus(false);
      return;
    }
    if (initialAmount && Number(initialAmount) > 0) {
      setAmount(String(initialAmount));
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, initialAmount]);

  // Poll the gateway checkout so the wallet reflects the credit automatically
  // once NOWPayments confirms the transfer via IPN or status sync.
  useEffect(() => {
    if (!checkout?.depositId || successMsg) return undefined;
    let cancelled = false;
    const poll = async () => {
      const res = await getCryptoDepositStatus(checkout.depositId);
      if (cancelled || !res.success || !res.data) return;
      const pStatus = String(res.data.paymentStatus || '').toLowerCase();
      if (res.data.status === 'approved') {
        setSuccessMsg(`${formatUSDT(res.data.amount)} confirmed and credited to your Deposit Wallet.`);
        setCheckout(null);
        setTimeout(() => { setSuccessMsg(''); onClose(); }, 2600);
        return;
      }
      if (pStatus) {
        setCheckout((prev) => (prev ? {
          ...prev,
          status: pStatus,
          actuallyPaid: res.data.actuallyPaid ?? prev.actuallyPaid,
        } : prev));
        if (pStatus === 'expired' || pStatus === 'failed') {
          setErrorMsg(`Gateway quote ${pStatus}. Please generate a fresh payment address.`);
        }
      }
    };
    const interval = setInterval(poll, 8000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [checkout?.depositId, successMsg]);

  useEffect(() => {
    if (!bankAccountEnabled && (activeTab === 'upi' || activeTab === 'bank')) {
      setActiveTab('crypto');
    }
  }, [bankAccountEnabled, activeTab]);

  if (!isOpen) return null;

  const effectiveTabBase = !bankAccountEnabled && (activeTab === 'upi' || activeTab === 'bank') ? 'crypto' : activeTab;
  const effectiveTab = !isAdmin && effectiveTabBase === 'instant' ? 'crypto' : effectiveTabBase;

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const timerDisplay = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const isUnactivated = currentUser?.role !== 'admin' && currentUser?.isActivated === false;
  const activationFee = Number(earningsConfig?.activationFee || 100);
  const baseMinDeposit = Number(gatewaySettings?.minDeposit || 10);
  const effectiveMinDeposit = isUnactivated ? Math.max(baseMinDeposit, activationFee) : baseMinDeposit;

  const quickAmounts = isUnactivated ? ['100', '250', '500', '1000'] : ['50', '100', '250', '500', '1000'];

  const rawTrc = String(gatewaySettings?.usdtAddress || '').trim();
  const trc20Address = rawTrc.startsWith('T') ? rawTrc : '';
  const rawBep = String(gatewaySettings?.bep20Address || '').trim();
  const bep20Address = /^0x[0-9a-fA-F]{40}$/.test(rawBep) ? rawBep : '';
  const currentCryptoAddress = cryptoNetwork === 'TRC20' ? trc20Address : bep20Address;
  const gatewayPayAddress = gatewayCrypto ? String(checkout?.payAddress || '') : '';

  const cryptoModeLabel =
    onchainCrypto
      ? 'On-chain verification'
      : gatewayCrypto
      ? 'Hosted crypto gateway'
      : 'Manual review';

  const handleCopy = async (text, field) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.prompt('Copy this value:', text);
    }
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSubmitDeposit = async (methodOverride, forceInstant = null) => {
    setErrorMsg('');
    const isInstantTab = effectiveTab === 'instant';
    const shouldInstantCredit =
      forceInstant !== null ? forceInstant : isInstantTab;

    const chosenMethod =
      methodOverride ||
      (isInstantTab
        ? 'Direct Top-Up (No Gateway)'
        : effectiveTab === 'upi'
        ? 'UPI'
        : effectiveTab === 'bank'
        ? 'Bank Transfer'
        : cryptoNetwork === 'BEP20'
        ? 'USDT (BEP20)'
        : 'USDT (TRC20)');

    const numAmount = parseFloat(amount) || 0;
    const minD = effectiveMinDeposit;

    if (numAmount < minD) {
      setErrorMsg(
        isUnactivated
          ? `Minimum ${formatUSDT(minD, false)} transaction is required for new account activation.`
          : `Minimum deposit amount is ${formatUSDT(minD, false)}`
      );
      return;
    }

    const finalRef =
      utr.trim() ||
      (shouldInstantCredit
        ? `DIRECT-${Date.now().toString().slice(-8)}`
        : '');

    if (!finalRef) {
      setErrorMsg('Please enter the payment reference / UTR number (or enable Instant Credit).');
      return;
    }

    setIsSubmitting(true);
    const result = await createDeposit({
      amount: numAmount,
      method: chosenMethod,
      referenceUtr: finalRef,
      receiptUrl: receiptUrl.trim(),
      instantCredit: shouldInstantCredit,
    });

    setIsSubmitting(false);
    if (!result.success) {
      setErrorMsg(result.error || 'Deposit could not be submitted.');
      return;
    }
    setUtr('');
    setReceiptUrl('');
    setSuccessMsg(
      shouldInstantCredit
        ? `${formatUSDT(numAmount)} has been instantly credited to your Deposit Capital Wallet (Ref: ${finalRef}). You can now deploy Forex USDT Plans immediately.`
        : `Deposit request submitted for ${formatUSDT(numAmount)}. Funds will be credited after admin verification of reference ${finalRef}.`
    );

    setTimeout(() => {
      setSuccessMsg('');
      onClose();
    }, 2200);
  };

  const handleVerifyCrypto = async () => {
    setErrorMsg('');
    const txHash = utr.trim();
    if (!txHash) {
      setErrorMsg('Paste the transaction hash (TxID) from your wallet or block explorer.');
      return;
    }
    setIsSubmitting(true);
    const result = await verifyCryptoDeposit({ network: cryptoNetwork, txHash });
    setIsSubmitting(false);
    if (!result.success) {
      setErrorMsg(result.error || 'We could not verify this transaction yet.');
      return;
    }
    const credited = result.data?.creditedAmount ?? 0;
    setSuccessMsg(
      `${formatUSDT(credited)} verified on ${cryptoNetwork} and credited to your Deposit Capital Wallet.`
    );
    setUtr('');
    setTimeout(() => {
      setSuccessMsg('');
      onClose();
    }, 2600);
  };

  const handleGatewayCheckout = async () => {
    setErrorMsg('');
    const numAmount = parseFloat(amount) || 0;
    if (numAmount < effectiveMinDeposit) {
      setErrorMsg(
        isUnactivated
          ? `Minimum ${formatUSDT(effectiveMinDeposit, false)} transaction is required for new account activation.`
          : `Minimum deposit amount is ${formatUSDT(effectiveMinDeposit, false)}`
      );
      return;
    }
    setIsSubmitting(true);
    const result = await createCryptoCheckout({ amount: numAmount, network: cryptoNetwork });
    setIsSubmitting(false);
    if (!result.success) {
      setErrorMsg(result.error || 'Could not generate a crypto payment address.');
      return;
    }
    setCheckout(result.data);
  };

  const handleCheckGatewayStatus = async () => {
    if (!checkout?.depositId) return;
    setErrorMsg('');
    setCheckingStatus(true);
    const res = await getCryptoDepositStatus(checkout.depositId);
    setCheckingStatus(false);
    const pStatus = String(res.data?.paymentStatus || res.data?.status || '').toLowerCase();
    if (res.success && res.data?.status === 'approved') {
      setSuccessMsg(`${formatUSDT(res.data.amount)} confirmed and credited to your Deposit Wallet.`);
      setCheckout(null);
      setTimeout(() => { setSuccessMsg(''); onClose(); }, 2600);
      return;
    }
    if (res.success && pStatus) {
      setCheckout((prev) => (prev ? {
        ...prev,
        status: pStatus,
        actuallyPaid: res.data?.actuallyPaid ?? prev.actuallyPaid,
      } : prev));
    }
    if (pStatus === 'expired' || pStatus === 'failed') {
      setErrorMsg(`Gateway payment ${pStatus}. Generate a fresh deposit address to retry.`);
    } else if (pStatus === 'partially_paid') {
      setErrorMsg(`Partial payment detected (${res.data?.actuallyPaid || 0} USDT). Send the remaining balance to confirm.`);
    } else {
      setErrorMsg(`Gateway status: ${pStatus || 'waiting'}. Waiting for blockchain confirmations — auto-refreshing every 8s.`);
    }
  };

  const handlePrimaryAction = () => {
    if (effectiveTab === 'crypto') {
      if (onchainCrypto) return handleVerifyCrypto();
      if (gatewayCrypto) return handleGatewayCheckout();
    }
    return handleSubmitDeposit();
  };

  const upiUri = `upi://pay?pa=${encodeURIComponent(
    gatewaySettings?.upiId || 'goldfx.official@icici'
  )}&pn=${encodeURIComponent(
    gatewaySettings?.merchantName || 'GOLD FX HOLDINGS'
  )}&am=${amount}&cu=USDT&tn=Deposit_GoldFX_${currentUser?.id || 'User'}`;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="relative w-full sm:max-w-2xl bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col animate-in slide-in-from-bottom-6 sm:slide-in-from-bottom-0">
        {/* Mobile Drag Sheet Handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-slate-50/60">
          <div className="w-12 h-1.5 bg-slate-300 rounded-full"></div>
        </div>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <CreditCard size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                Add Money to Wallet (Deposit)
              </h3>
              <p className="text-xs text-slate-500">
                Top up your capital wallet to deploy Forex USDT investment contracts
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* 3.6 15-Minute Countdown Session Lock */}
          <div className="p-3 rounded-2xl bg-slate-900 text-white flex items-center justify-between text-xs shadow-xs">
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-amber-400 animate-pulse" />
              <span>Session &amp; 1:1 USDT Valuation Locked</span>
            </div>
            <div className="flex items-center gap-1.5 font-mono font-bold text-amber-400 bg-slate-800/80 px-2.5 py-1 rounded-lg">
              <span>{timerDisplay}</span>
            </div>
          </div>

          {isUnactivated && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <ShieldCheck size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>New Account Activation Rule:</strong> Minimum <strong>{formatUSDT(effectiveMinDeposit, false)}</strong> transaction is required to activate your account. Zero extra fee is deducted — 100% stays in your wallet to invest.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <h4 className="text-lg font-bold text-slate-900">Deposit Submitted</h4>
              <p className="text-xs text-slate-600 max-w-md mx-auto">{successMsg}</p>
            </div>
          ) : (
            <>
              {/* Step 1: Amount Selection */}
              <div className="space-y-2">
                <label htmlFor="deposit-amount-input" className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  1. Enter Amount (USDT)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-sm">
                    USDT
                  </span>
                  <input
                    id="deposit-amount-input"
                    name="depositAmount"
                    type="number"
                    inputMode="decimal"
                    pattern="[0-9]*[.,]?[0-9]*"
                    value={amount}
                    onChange={(e) => { setAmount(e.target.value); if (errorMsg) setErrorMsg(''); }}
                    placeholder="250"
                    className="w-full pl-16 pr-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold text-xl font-mono focus:outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {quickAmounts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setAmount(q)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        amount === q
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 border border-slate-200'
                      }`}
                    >
                      +{q} USDT
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 2: Payment Method Tabs */}
              <div className="space-y-2 pt-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  2. Select Payment Method
                </label>

                <div className={`grid gap-2 ${bankAccountEnabled ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1'}`}>
                  <button
                    type="button"
                    onClick={() => setActiveTab('crypto')}
                    className={`p-3 rounded-xl border text-xs font-bold text-left transition flex flex-col gap-1 ${
                      effectiveTab === 'crypto'
                        ? 'border-amber-600 bg-amber-50/60 text-amber-900 ring-1 ring-amber-500/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Coins size={18} className="text-amber-600" />
                    <span>USDT Crypto</span>
                    <span className="text-[10px] text-slate-500 font-normal">BEP-20 &amp; TRC-20</span>
                  </button>

                  {bankAccountEnabled && (
                    <>
                      <button
                        type="button"
                        onClick={() => setActiveTab('upi')}
                        className={`p-3 rounded-xl border text-xs font-bold text-left transition flex flex-col gap-1 ${
                          effectiveTab === 'upi'
                            ? 'border-blue-600 bg-blue-50/60 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <QrCode size={18} className="text-blue-600" />
                        <span>UPI QR Code</span>
                        <span className="text-[10px] text-slate-500 font-normal">GPay / PhonePe</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('bank')}
                        className={`p-3 rounded-xl border text-xs font-bold text-left transition flex flex-col gap-1 ${
                          effectiveTab === 'bank'
                            ? 'border-blue-600 bg-blue-50/60 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Building size={18} className="text-slate-700" />
                        <span>Bank IMPS/NEFT</span>
                        <span className="text-[10px] text-slate-500 font-normal">Direct Transfer</span>
                      </button>
                    </>
                  )}

                </div>
              </div>

              {/* Step 3: Tab Specific Details */}
              {effectiveTab === 'upi' && bankAccountEnabled && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-xs shrink-0">
                      <QRCodeSVG value={upiUri} size={135} level="M" />
                    </div>
                    <div className="space-y-2 text-xs w-full">
                      <div>
                        <span className="text-slate-500 block text-[11px]">Official Merchant UPI ID:</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="font-mono font-bold text-slate-900 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                            {gatewaySettings?.upiId || 'goldfx.official@icici'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(gatewaySettings?.upiId || 'goldfx.official@icici', 'upi')
                            }
                            className="p-1 rounded-lg hover:bg-white text-slate-600"
                          >
                            {copiedField === 'upi' ? (
                              <Check size={14} className="text-emerald-600" />
                            ) : (
                              <Copy size={14} />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="text-slate-500 text-[11px] space-y-0.5">
                        <p>1. Open Google Pay, PhonePe, or Paytm.</p>
                        <p>2. Scan this QR code or transfer to UPI ID above.</p>
                        <p>3. Copy the 12-digit UPI Transaction / UTR number and paste below.</p>
                      </div>
                    </div>
                  </div>

                  {/* UTR Input */}
                  <div className="space-y-1 pt-2 border-t border-slate-200">
                    <label htmlFor="deposit-upi-utr" className="text-xs font-bold text-slate-700">
                      Enter 12-Digit UPI Transaction ID / UTR Number:
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="deposit-upi-utr"
                        name="depositUpiUtr"
                        type="text"
                        value={utr}
                        onChange={(e) => setUtr(e.target.value)}
                        placeholder="e.g. 432891048192"
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setUtr(`UTR${Math.floor(100000000000 + Math.random() * 900000000000)}`)}
                        className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-[11px] font-bold text-slate-700"
                      >
                        Sample UTR
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {effectiveTab === 'bank' && bankAccountEnabled && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                  <h4 className="font-bold text-slate-900">Official Company Bank Account:</h4>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-slate-400 block text-[10px]">Bank Name</span>
                      <strong className="text-slate-900">{gatewaySettings?.bankName || 'ICICI Bank Ltd.'}</strong>
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-slate-400 block text-[10px]">Account Holder</span>
                      <strong className="text-slate-900">{gatewaySettings?.accountHolder || 'Gold FX Holdings Pvt Ltd'}</strong>
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-slate-400 block text-[10px]">Account Number</span>
                      <strong className="text-slate-900 font-mono">{gatewaySettings?.accountNo || '001205019842'}</strong>
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-slate-400 block text-[10px]">IFSC Code</span>
                      <strong className="text-slate-900 font-mono">{gatewaySettings?.ifscCode || 'ICIC0000012'}</strong>
                    </div>
                  </div>

                  <div className="space-y-1 pt-2 border-t border-slate-200">
                    <label htmlFor="deposit-bank-utr" className="text-xs font-bold text-slate-700">
                      Enter Bank IMPS / NEFT Reference UTR:
                    </label>
                    <input
                      id="deposit-bank-utr"
                      name="depositBankUtr"
                      type="text"
                      value={utr}
                      onChange={(e) => setUtr(e.target.value)}
                      placeholder="e.g. CMS2819204812"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              )}

              {effectiveTab === 'crypto' && (
                <div className="p-4 rounded-2xl bg-amber-50/40 border border-amber-200 space-y-4 text-xs">
                  {/* Network Selector */}
                  <div className="flex items-center justify-between pb-2 border-b border-amber-200/60">
                    <span className="text-amber-950 font-bold uppercase tracking-wider text-[11px]">Select Deposit Network:</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => { setCryptoNetwork('TRC20'); setCheckout(null); }}
                        className={`px-3 py-1 rounded-lg font-bold text-xs transition ${
                          cryptoNetwork === 'TRC20'
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        TRC-20 (Tron)
                      </button>
                      <button
                        type="button"
                        onClick={() => { setCryptoNetwork('BEP20'); setCheckout(null); }}
                        className={`px-3 py-1 rounded-lg font-bold text-xs transition ${
                          cryptoNetwork === 'BEP20'
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        BEP-20 (BNB)
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-600">
                      Processing: <strong className="text-slate-900">{cryptoModeLabel}</strong>
                    </span>
                    {gatewayCrypto && checkout?.status && (
                      <span className={`px-2 py-0.5 rounded-full border font-semibold uppercase ${
                        ['confirming', 'confirmed', 'sending', 'finished'].includes(String(checkout.status).toLowerCase())
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : ['expired', 'failed', 'partially_paid'].includes(String(checkout.status).toLowerCase())
                            ? 'bg-rose-100 text-rose-800 border-rose-300'
                            : 'bg-amber-100 text-amber-800 border-amber-300'
                      }`}>
                        {checkout.status}
                      </span>
                    )}
                  </div>

                  {/* Direct platform address — used for manual and on-chain modes */}
                  {!gatewayCrypto && (
                    currentCryptoAddress ? (
                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        <div className="p-3 bg-white rounded-2xl border-2 border-slate-900 shadow-sm shrink-0">
                          <QRCodeSVG value={currentCryptoAddress} size={135} level="H" includeMargin />
                        </div>
                        <div className="space-y-2 text-xs w-full">
                          <div>
                            <span className="text-slate-500 block text-[11px]">
                              Official USDT {cryptoNetwork} Deposit Address:
                            </span>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="font-mono font-bold text-slate-900 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 break-all text-[11px] select-all flex-1">
                                {currentCryptoAddress}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(currentCryptoAddress, 'crypto')}
                                className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white transition shrink-0"
                                title="Copy Wallet Address"
                              >
                                {copiedField === 'crypto' ? (
                                  <Check size={14} className="text-emerald-400" />
                                ) : (
                                  <Copy size={14} />
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="text-[11px] text-amber-900/80 space-y-0.5 bg-amber-100/50 p-2.5 rounded-xl border border-amber-200/60">
                            <p className="font-semibold text-amber-950">⚡ Deposit Instructions:</p>
                            <p>1. Send only USDT via {cryptoNetwork} to the address above.</p>
                            <p>2. Minimum deposit: {formatUSDT(effectiveMinDeposit, false)}.</p>
                            <p>3. Copy the transaction hash (TxID) and paste it below.</p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
                        The {cryptoNetwork} deposit address has not been configured by the administrator yet. Please contact support.
                      </div>
                    )
                  )}

                  {/* TxHash input for manual + on-chain modes */}
                  {!gatewayCrypto && currentCryptoAddress && (
                    <div className="space-y-1 pt-1 border-t border-amber-200/60">
                      <label htmlFor="deposit-crypto-txhash" className="text-xs font-bold text-slate-800">
                        Blockchain Transaction Hash (TxID):
                      </label>
                      <input
                        id="deposit-crypto-txhash"
                        name="depositCryptoTxHash"
                        type="text"
                        value={utr}
                        onChange={(e) => setUtr(e.target.value)}
                        placeholder={cryptoNetwork === 'TRC20' ? 'e.g. 5f83b4c1...' : 'e.g. 0x9b2a1c...'}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:border-amber-600"
                      />
                      {onchainCrypto && (
                        <p className="text-[11px] text-slate-500">
                          We verify the transfer on-chain (recipient, token contract and confirmations) before crediting your wallet.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Hosted gateway: generate then display the one-time address */}
                  {gatewayCrypto && !checkout && (
                    <div className="text-[11px] text-amber-900/80 space-y-1 bg-amber-100/50 p-2.5 rounded-xl border border-amber-200/60">
                      <p className="font-semibold text-amber-950">Hosted crypto checkout</p>
                      <p>The gateway will generate a one-time {cryptoNetwork} deposit address for the exact amount above.</p>
                      <p>Press “Generate payment address” below, then send the quoted amount.</p>
                    </div>
                  )}

                  {gatewayCrypto && checkout && (
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        <div className="p-3 bg-white rounded-2xl border-2 border-slate-900 shadow-sm shrink-0">
                          <QRCodeSVG value={gatewayPayAddress} size={135} level="H" includeMargin />
                        </div>
                        <div className="space-y-2 text-xs w-full">
                          <div>
                            <span className="text-slate-500 block text-[11px]">Send exactly:</span>
                            <strong className="font-mono text-lg text-slate-900">
                              {checkout.payAmount} {String(checkout.payCurrency || '').toUpperCase()}
                            </strong>
                            <span className="block text-[11px] text-slate-500">to the {cryptoNetwork} address below</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 break-all text-[11px] select-all flex-1">
                              {gatewayPayAddress}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(gatewayPayAddress, 'gateway')}
                              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white transition shrink-0"
                              title="Copy Gateway Address"
                            >
                              {copiedField === 'gateway' ? (
                                <Check size={14} className="text-emerald-400" />
                              ) : (
                                <Copy size={14} />
                              )}
                            </button>
                          </div>
                          {Number(checkout.actuallyPaid || 0) > 0 && (
                            <span className="block text-[11px] font-semibold text-emerald-800">
                              Detected received: {checkout.actuallyPaid} {String(checkout.payCurrency || 'USDT').toUpperCase()}
                            </span>
                          )}
                          {checkout.expiresAt && (
                            <span className="block text-[11px] text-amber-800">Quote expires: {checkout.expiresAt}</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCheckGatewayStatus}
                        disabled={checkingStatus}
                        className="w-full py-2.5 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold text-xs hover:bg-amber-100 transition disabled:opacity-60"
                      >
                        {checkingStatus ? 'Syncing with NOWPayments...' : 'I have paid — sync status now'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Review mode switch + receipt proof + submit button */}
              {effectiveTab !== 'instant' && (
                <div className="space-y-3">
                  {/* Receipt proof is only meaningful for manual/fiat review */}
                  {!(effectiveTab === 'crypto' && (onchainCrypto || gatewayCrypto)) && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                      <label htmlFor="deposit-receipt-url" className="font-bold text-slate-800 block">
                        Payment Receipt / Slip Proof (Optional URL or Screenshot Upload)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          id="deposit-receipt-url"
                          name="depositReceiptUrl"
                          type="text"
                          value={receiptUrl.startsWith('data:') ? 'Uploaded Screenshot Attached' : receiptUrl}
                          onChange={(e) => setReceiptUrl(e.target.value)}
                          placeholder="https://... or upload image slip"
                          className="flex-1 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                        />
                        <label className="px-3 py-2 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-semibold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0">
                          <Upload size={13} />
                          <span>Upload Slip</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              if (file.size > 512000) {
                                setErrorMsg('Receipt image must be under 500 KB (or paste an image URL).');
                                return;
                              }
                              const reader = new FileReader();
                              reader.onload = () => {
                                if (typeof reader.result === 'string') setReceiptUrl(reader.result);
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {errorMsg && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2 font-medium">
                      <AlertCircle size={15} className="shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {!(effectiveTab === 'crypto' && gatewayCrypto && checkout) && (
                    <button
                      type="button"
                      onClick={handlePrimaryAction}
                      disabled={
                        isSubmitting ||
                        (effectiveTab === 'crypto' && !gatewayCrypto && !currentCryptoAddress)
                      }
                      className="w-full py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {isSubmitting ? (
                        <span>Processing...</span>
                      ) : (
                        <>
                          <span>
                            {effectiveTab === 'crypto'
                              ? onchainCrypto
                                ? `Verify & Credit ${formatUSDT(amount || 0)}`
                                : gatewayCrypto
                                ? `Generate Payment Address (${formatUSDT(amount || 0)})`
                                : `Submit Deposit for Admin Approval (${formatUSDT(amount || 0)})`
                              : `Submit Deposit for Admin Approval (${formatUSDT(amount || 0)})`}
                          </span>
                          <ArrowRight size={15} />
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
