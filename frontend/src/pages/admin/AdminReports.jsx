import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { FileSpreadsheet, Download, FileText, ShieldCheck, Check, TrendingUp } from 'lucide-react';
import { formatUSDT } from '../../utils/formatters';
import { generatePassbookStatementPDF } from '../../utils/pdfGenerator';

const toCSV = (rows) =>
  rows
    .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');

const downloadCSV = (filename, rows) => {
  const url = URL.createObjectURL(new Blob([toCSV(rows)], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const AdminReports = () => {
  const { deposits, withdrawals, investments, ledger, showToast } = useApp();
  const [message, setMessage] = useState('');

  const handleExport = (type) => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (type === 'ledger') {
      downloadCSV(`goldfx-financial-ledger-${stamp}.csv`, [
        ['Record ID', 'Date', 'Type', 'User', 'Amount', 'Status', 'Reference'],
        ...(deposits || []).map((d) => [d.id, d.createdAt, 'DEPOSIT', d.userName, d.amount, d.status, d.referenceUtr || '']),
        ...(withdrawals || []).map((w) => [w.id, w.createdAt, 'WITHDRAWAL', w.userName, w.amount, w.status, w.referenceUtr || w.utr || w.id]),
        ...(investments || []).map((i) => [i.id, i.startDate, 'INVESTMENT', i.userName, i.amount, i.status, i.certNo || '']),
      ]);
      setMessage('Financial ledger exported as CSV.');
      showToast('Financial ledger CSV downloaded.', 'success');
    } else if (type === 'audit') {
      downloadCSV(`goldfx-platform-audit-${stamp}.csv`, [
        ['Metric', 'Value'],
        ['Report Date', stamp],
        ['Total Deposits', (deposits || []).length],
        ['Approved Deposit Value (USDT)', (deposits || []).filter((d) => d.status === 'approved').reduce((s, d) => s + Number(d.amount || 0), 0)],
        ['Total Withdrawals', (withdrawals || []).length],
        ['Approved Withdrawal Value (USDT)', (withdrawals || []).filter((w) => w.status === 'approved').reduce((s, w) => s + Number(w.amount || 0), 0)],
        ['Active Investments', (investments || []).filter((i) => i.status === 'active').length],
        ['Total Capital Under Management (USDT)', (investments || []).filter((i) => i.status === 'active').reduce((s, i) => s + Number(i.amount || 0), 0)],
        ['Ledger Entries', (ledger || []).length],
      ]);
      setMessage('Platform audit summary exported as CSV.');
      showToast('Platform audit CSV downloaded.', 'success');
    } else if (type === 'tax') {
      const approved = (withdrawals || []).filter((w) => w.status === 'approved');
      downloadCSV(`goldfx-tds-audit-${stamp}.csv`, [
        ['Withdrawal ID', 'Date', 'User', 'Gross Amount', 'TDS (5%)', 'Net Paid', 'UTR'],
        ...approved.map((w) => {
          const gross = Number(w.amount || 0);
          const tds = Math.round(gross * 0.05 * 100) / 100;
          return [w.id, w.createdAt, w.userName, gross, tds, gross - tds, w.referenceUtr || w.utr || ''];
        }),
      ]);
      const msg = `TDS audit exported for ${approved.length} processed payouts.`;
      setMessage(msg);
      showToast(msg, 'success');
    } else if (type === 'capital_gains') {
      downloadCSV(`goldfx-investor-capital-gains-${stamp}.csv`, [
        ['Certificate No', 'Investor Name', 'Plan Name', 'Principal Investment (USDT)', 'Accrued Yield Earned (USDT)', 'Start Date', 'Maturity Date', 'Status'],
        ...(investments || []).map((i) => [
          i.certNo || `GX-CERT-${i.id}`,
          i.userName || 'Investor',
          i.planName || '3-Month USDT Fixed Deposit (FD)',
          i.amount || 0,
          Number(i.totalEarned || 0).toFixed(2),
          i.startDate || '',
          i.maturityDate || '',
          i.status || 'active',
        ]),
      ]);
      setMessage('Investor Capital Gains statement exported as CSV.');
      showToast('Capital Gains CSV statement downloaded.', 'success');
    }
    setTimeout(() => setMessage(''), 3000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Reports &amp; Financial Statements</h1>
        <p className="text-sm text-slate-500 mt-1">
          Export full audit trails, financial ledgers, member tax statements and platform summaries.
        </p>
      </div>

      {message && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <Check size={15} /> {message}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="p-6 rounded-xl bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
            <FileSpreadsheet size={24} />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Financial Ledger Reports</h3>
            <p className="text-xs text-slate-500 mt-1">Complete deposit, withdrawal and investment records.</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => handleExport('ledger')}
              className="flex-1 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition flex items-center justify-center gap-1.5 border border-slate-200"
            >
              <Download size={14} /> CSV
            </button>
            <button
              onClick={() => {
                generatePassbookStatementPDF({ name: 'Gold FX Master Treasury', referralCode: 'GX-TREASURY' }, ledger);
                showToast('Master Treasury passbook PDF generated.', 'success');
              }}
              className="flex-1 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Download size={14} className="text-amber-400" /> PDF
            </button>
          </div>
        </div>

        <div className="p-6 rounded-xl bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
            <FileText size={24} />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Platform Audit Summary (.CSV)</h3>
            <p className="text-xs text-slate-500 mt-1">Vault reserves, capital under management and transaction totals.</p>
          </div>
          <button
            onClick={() => handleExport('audit')}
            className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition flex items-center justify-center gap-2 shadow-sm"
          >
            <Download size={14} /> Download Audit Summary
          </button>
        </div>

        <div className="p-6 rounded-xl bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">TDS &amp; Tax Payout Ledger (.CSV)</h3>
            <p className="text-xs text-slate-500 mt-1">Detailed 5% tax deductions for all processed payouts.</p>
          </div>
          <button
            onClick={() => handleExport('tax')}
            className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition flex items-center justify-center gap-2 shadow-sm"
          >
            <Download size={14} /> Export Tax Audit
          </button>
        </div>

        {/* 11.6 Investor Capital Gains & Yield Report */}
        <div className="p-6 rounded-xl bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center">
            <TrendingUp size={24} />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Capital Gains Statement (.CSV)</h3>
            <p className="text-xs text-slate-500 mt-1">Principal return vs taxable Forex USDT yield classification.</p>
          </div>
          <button
            onClick={() => handleExport('capital_gains')}
            className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition flex items-center justify-center gap-2 shadow-sm"
          >
            <Download size={14} /> Export Capital Gains
          </button>
        </div>
      </div>
    </div>
  );
};
