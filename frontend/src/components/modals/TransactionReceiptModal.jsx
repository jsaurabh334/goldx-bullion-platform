import React from 'react';
import { X, CheckCircle, Printer, Download, ShieldCheck, CreditCard } from 'lucide-react';
import { formatUSDT } from '../../utils/formatters';

export const TransactionReceiptModal = ({ isOpen, onClose, transaction }) => {
  if (!isOpen || !transaction) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden text-xs">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2">
            <CreditCard size={18} className="text-slate-700" />
            <h3 className="font-bold text-slate-900 text-sm">Official Transaction Voucher</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>

        {/* Receipt Content */}
        <div className="p-6 space-y-4">
          <div className="text-center pb-2 border-b border-slate-100 space-y-1">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center mx-auto text-xl font-bold">
              ✓
            </div>
            <h4 className="text-base font-bold text-slate-900">
              Payment Status: {transaction.status?.toUpperCase() || 'COMPLETED'}
            </h4>
            <p className="text-[11px] text-slate-500 font-mono">Ref ID: {transaction.id}</p>
          </div>

          <div className="space-y-2.5 text-slate-600">
            <div className="flex justify-between">
              <span className="text-slate-500">Account Holder:</span>
              <span className="font-bold text-slate-900">{transaction.userName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Payment Channel:</span>
              <span className="font-semibold text-slate-800">{transaction.method}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Transaction Reference (UTR):</span>
              <span className="font-mono text-slate-900 font-semibold">{transaction.referenceUtr || transaction.utr || 'CMS-AUTO-99120'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Execution Timestamp:</span>
              <span className="text-slate-700">{transaction.createdAt || new Date().toISOString().substring(0, 19)}</span>
            </div>
            {transaction.fee > 0 && (
              <div className="flex justify-between text-rose-600 font-medium">
                <span>TDS & Bank Fee (5%):</span>
                <span>-{formatUSDT(transaction.fee)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-100 flex justify-between font-bold text-sm">
              <span className="text-slate-900">Total Net Amount:</span>
              <span className="font-extrabold text-emerald-700 font-mono text-base">
                {formatUSDT(transaction.netAmount || transaction.amount)}
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 space-y-1">
            <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
              <ShieldCheck size={14} /> 256-bit AML & Tax Compliant
            </div>
            <p>Issued by Gold FX Holdings Private Limited under Institutional Forex USDT Regulations.</p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-3 border-t border-slate-100 bg-slate-50">
          <button
            onClick={() => window.print()}
            className="px-4 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
          >
            <Printer size={14} /> Print Receipt
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-sm"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
