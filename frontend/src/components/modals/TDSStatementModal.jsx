import React from 'react';
import { X, Download, ShieldCheck, Printer, CheckCircle, Building, FileSpreadsheet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';

export const TDSStatementModal = ({ isOpen, onClose }) => {
  const { currentUser, withdrawals } = useApp();

  if (!isOpen) return null;

  const totalWithdrawn = (withdrawals || [])
    .filter((w) => w.userId === currentUser?.id && w.status === 'approved')
    .reduce((sum, w) => sum + Number(w.amount || 0), 0);

  const grossEarnings = Number(currentUser?.totalEarned || 0);
  const tdsDeducted = Math.round(grossEarnings * 0.05 * 100) / 100; // 5% standard Section 194H / TDS
  const netPaidOut = Math.round((grossEarnings - tdsDeducted) * 100) / 100;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl space-y-6 max-h-[92vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
        >
          <X size={18} />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
            <ShieldCheck size={26} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">
                Annual TDS & Tax Certificate (Form 16A)
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                FY 2025-26
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Tax Deducted at Source certificate compliant with Income Tax Act, Section 194H / Forex USDT Yield.
            </p>
          </div>
        </div>

        {/* Certificate Card Preview */}
        <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 space-y-5 print:border-black text-slate-700">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-200 pb-3">
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-mono tracking-wider font-semibold">Deductor Details</p>
              <h3 className="text-sm font-bold text-slate-900">GOLD FX FOREX &amp; WEALTH TECHNOLOGIES PVT LTD</h3>
              <p className="text-xs text-slate-500">TAN: MUMG88291F | CIN: U74999MH2026PTC10992</p>
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] text-slate-500 uppercase font-mono tracking-wider font-semibold">Deductee PAN</p>
              <p className="text-xs font-mono font-bold text-slate-900">ABCDE1234F (Verified)</p>
              <p className="text-xs text-slate-500">Status: Resident Individual</p>
            </div>
          </div>

          {/* Member Details */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-white p-3.5 rounded-lg border border-slate-200">
            <div>
              <span className="text-slate-500 block text-[10px]">Investor Name</span>
              <strong className="text-slate-900">{currentUser?.name || 'Member'}</strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">Member ID</span>
              <strong className="text-slate-900 font-mono">{currentUser?.referralCode || currentUser?.id || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">Assessment Year</span>
              <strong className="text-slate-900 font-mono">2026 - 2027</strong>
            </div>
          </div>

          {/* Tax Breakdown Table */}
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-600 text-[10px] uppercase font-mono">
                <tr>
                  <th className="p-2.5">Component</th>
                  <th className="p-2.5">Section</th>
                  <th className="p-2.5 text-right">Gross Amount</th>
                  <th className="p-2.5 text-right">TDS (5%)</th>
                  <th className="p-2.5 text-right">Net Credited</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                <tr>
                  <td className="p-2.5 text-slate-900 font-medium">Daily Forex USDT Yield Return</td>
                  <td className="p-2.5 font-mono text-slate-500">Sec 194A</td>
                  <td className="p-2.5 text-right font-mono font-semibold">{formatUSDT(grossEarnings)}</td>
                  <td className="p-2.5 text-right font-mono text-rose-600 font-semibold">{formatUSDT(tdsDeducted)}</td>
                  <td className="p-2.5 text-right font-mono text-emerald-700 font-bold">{formatUSDT(netPaidOut)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <CheckCircle size={15} className="text-emerald-600" /> Digitally certified by Tax Deductions Portal
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={async () => {
                const { generateTDSStatementPDF } = await import('../../utils/pdfGenerator');
                generateTDSStatementPDF(currentUser, withdrawals);
              }}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm"
            >
              <Download size={14} className="text-amber-400" /> Download PDF
            </button>
            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition shadow-sm"
            >
              <Printer size={14} /> Print
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
