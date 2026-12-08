import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, ShieldCheck, Printer, CheckCircle2, Sparkles, BadgeCheck, XCircle, Download } from 'lucide-react';
import { formatUSDT } from '../../utils/formatters';
import { API_BASE } from '../../context/AppContext';
import { useVerifyCertificateQuery } from '../../hooks/useApiQueries';

export const InvestmentCertificateModal = ({ isOpen, onClose, investment }) => {
  const certNo = investment ? (investment.certNo || `GX-CERT-2026-${investment.id}`) : '';
  const verifyURL = `${API_BASE}/verify/${encodeURIComponent(certNo)}`;
  const [verifyRequested, setVerifyRequested] = useState(false);
  const [isExportingPDF, setIsExportingPDF] = useState(false);

  const verifyQuery = useVerifyCertificateQuery(certNo, Boolean(isOpen && investment && verifyRequested));

  useEffect(() => {
    setVerifyRequested(false);
  }, [certNo, isOpen]);

  if (!isOpen || !investment) return null;

  const verifyState = !verifyRequested
    ? null
    : verifyQuery.isFetching
      ? { checking: true }
      : verifyQuery.data?.valid
        ? { valid: true }
        : { valid: false };

  const verifyCertificate = () => {
    setVerifyRequested(true);
    if (verifyRequested) {
      verifyQuery.refetch();
    }
  };

  const handleDownloadPDF = async () => {
    setIsExportingPDF(true);
    try {
      const { generateInvestmentCertificatePDF } = await import('../../utils/pdfGenerator');
      await generateInvestmentCertificatePDF(investment);
    } catch (err) {
      console.error('Failed to generate PDF:', err);
    } finally {
      setIsExportingPDF(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Top Control Bar */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
            <Sparkles size={14} className="text-amber-600" /> Official Forex USDT Contract Certificate
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={verifyCertificate}
              className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-700 transition text-xs font-semibold flex items-center gap-1"
            >
              <BadgeCheck size={14} /> Verify
            </button>
            <button
              onClick={handleDownloadPDF}
              disabled={isExportingPDF}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white transition text-xs font-semibold flex items-center gap-1 shadow-sm disabled:opacity-60"
            >
              <Download size={14} /> {isExportingPDF ? 'Generating...' : 'Download PDF'}
            </button>
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 transition text-xs font-semibold flex items-center gap-1 shadow-sm"
            >
              <Printer size={14} /> Print
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Certificate Body (Prestige Clean Bond Aesthetic) */}
        <div className="p-8 sm:p-10 bg-white relative overflow-hidden text-center space-y-6">
          {/* Subtle Guilloche / Gold border inside */}
          <div className="absolute inset-3 border-2 border-amber-600/20 rounded-xl pointer-events-none" />
          <div className="absolute inset-5 border border-dashed border-slate-200 rounded-lg pointer-events-none" />

          {/* Seal & Logo */}
          <div className="space-y-2 relative z-10">
            <div className="w-14 h-14 rounded-xl bg-slate-900 mx-auto flex items-center justify-center shadow-md">
              <span className="font-black text-amber-400 text-2xl tracking-tight">GFX</span>
            </div>
            <h2 className="text-2xl font-black text-slate-900 tracking-wider uppercase font-['Space_Grotesk']">
              GOLD <span className="text-amber-600">FX</span> HOLDINGS
            </h2>
            <p className="text-[11px] text-slate-500 uppercase tracking-widest font-semibold">
              Institutional Forex USDT Managed Liquidity &amp; Deposit Bond
            </p>
          </div>

          {/* Certificate Number & Legal Verification */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 text-xs font-mono">
            <span className="px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-800 font-bold">
              Cert No: {certNo}
            </span>
            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-1">
              <ShieldCheck size={13} /> 100% USDT Liquidity Verified
            </span>
            {verifyState?.valid && (
              <span className="px-3 py-1 rounded-full bg-emerald-600 text-white font-bold flex items-center gap-1">
                <CheckCircle2 size={13} /> Verified
              </span>
            )}
            {verifyState && !verifyState.checking && !verifyState.valid && (
              <span className="px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold flex items-center gap-1">
                <XCircle size={13} /> Not found
              </span>
            )}
          </div>

          {/* Declaration Statement */}
          <div className="relative z-10 space-y-1">
            <p className="text-xs text-slate-500">This certifies that</p>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {investment.userName}
            </h3>
            <p className="text-xs text-slate-600 max-w-lg mx-auto pt-1 leading-relaxed">
              is the registered legal beneficiary of <strong className="text-slate-900 font-bold">{formatUSDT(investment.amount)}</strong> allocated in institutional Forex USDT liquidity under the <strong className="text-slate-900">{investment.planName}</strong> contract.
            </p>
          </div>

          {/* Specification Grid */}
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-left">
            <div>
              <span className="text-[10px] text-slate-500 uppercase font-semibold">Capital Allocation:</span>
              <p className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                {formatUSDT(investment.amount)}
              </p>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase font-semibold">Daily Accrual Yield:</span>
              <p className="text-sm font-bold text-emerald-700 font-mono mt-0.5">
                +{formatUSDT(investment.dailyReturn)}/day
              </p>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase font-semibold">Deposit Date:</span>
              <p className="text-xs font-semibold text-slate-800 mt-0.5">{investment.startDate}</p>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase font-semibold">Maturity Date:</span>
              <p className="text-xs font-semibold text-slate-800 mt-0.5">{investment.maturityDate}</p>
            </div>
          </div>

          {/* Signatures & QR Code */}
          <div className="relative z-10 pt-4 flex flex-col sm:flex-row items-center justify-between gap-6 border-t border-slate-200">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-lg border border-slate-200 shadow-sm">
                <QRCodeSVG
                  value={verifyURL}
                  size={64}
                  bgColor="#ffffff"
                  fgColor="#0f172a"
                />
              </div>
              <div className="text-left text-[11px] text-slate-500">
                <p className="font-bold text-slate-800">Scan to Verify Contract Bond</p>
                <p>Segregated Forex USDT Institutional Pool</p>
              </div>
            </div>

            <div className="text-center sm:text-right text-xs">
              <div className="font-serif italic text-base text-slate-800 font-bold border-b border-slate-300 pb-1">
                K. R. Singhania
              </div>
              <p className="text-[10px] uppercase tracking-wider text-slate-500 mt-1 font-semibold">
                Authorized Vault Custodian & Trustee
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-900 text-white font-semibold text-xs shadow-sm"
          >
            Close Certificate
          </button>
        </div>
      </div>
    </div>
  );
};
