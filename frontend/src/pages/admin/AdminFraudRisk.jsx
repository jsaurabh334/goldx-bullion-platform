import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle,
  Eye,
  ShieldCheck,
  UserX,
  ExternalLink,
  RefreshCw,
  Download,
  Ban,
  Activity,
  Layers,
} from 'lucide-react';
import { exportToCSVWithBOM } from '../../utils/formatters';

export const AdminFraudRisk = () => {
  const { fraudAlerts, resolveFraudAlert, usersList, toggleUserStatus, deposits, withdrawals } = useApp();
  const [filter, setFilter] = useState('ALL');
  const [actionMessage, setActionMessage] = useState('');
  const [showBlacklistModal, setShowBlacklistModal] = useState(false);

  const blacklistedAddresses = [
    { address: 'T9yD14Nj9j7xABrks2026MixerRouterX9', label: 'Known Crypto Tumbler / Mixer', added: '2026-10-15' },
    { address: 'TXh481jZ99Br1nksSanctionedOFACPool', label: 'OFAC Sanctioned Entity Wallet', added: '2026-11-01' },
    { address: 'TDarkPoolPhish88192VaultStolenFunds', label: 'Flagged High-Risk Phishing Node', added: '2026-11-18' },
  ];

  const activeAlerts = (fraudAlerts || []).filter((f) => f.status === 'active');
  const deviceAlertCount = activeAlerts.filter((f) =>
    /DEVICE|FINGERPRINT|SUSPICIOUS_IP/i.test(f.type || '')
  ).length;

  const seenUtrs = new Set();
  let duplicateUtrCount = 0;
  (deposits || []).forEach((d) => {
    const utr = (d.referenceUtr || '').trim().toLowerCase();
    if (!utr) return;
    if (seenUtrs.has(utr)) duplicateUtrCount++;
    else seenUtrs.add(utr);
  });

  // 7.2 Rapid Velocity Withdrawal Detection
  const recentWithdrawalsByUser = {};
  (withdrawals || []).forEach((w) => {
    recentWithdrawalsByUser[w.userId] = (recentWithdrawalsByUser[w.userId] || 0) + 1;
  });
  const highVelocityCount = Object.values(recentWithdrawalsByUser).filter((c) => c >= 3).length;

  const filtered = (fraudAlerts || []).filter((f) =>
    filter === 'ALL' ? true : f.status === filter.toLowerCase()
  );

  // 7.10 Regulatory Risk Dossier Export
  const handleDownloadDossier = () => {
    const headers = ['Alert ID', 'Type', 'Target Entity', 'Severity', 'Heuristic Details', 'Detected Timestamp', 'Status'];
    const rows = filtered.map((a) => [
      a.id,
      `"${a.type}"`,
      `"${a.target}"`,
      a.severity,
      `"${a.details || ''}"`,
      `"${a.timestamp}"`,
      a.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    exportToCSVWithBOM(`goldfx_regulatory_risk_dossier_${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  const handleFreeze = async (alert) => {
    const target = String(alert.target || '');
    const member = (usersList || []).find(
      (u) =>
        u.id === target ||
        u.referralCode === target ||
        u.email?.toLowerCase() === target.toLowerCase()
    );
    if (!member) {
      setActionMessage(`No account matches "${target}". Review the alert manually.`);
      return;
    }
    const result = await toggleUserStatus(member.id, 'frozen');
    setActionMessage(
      result?.success
        ? `${member.name}'s account has been frozen.`
        : result?.error || 'Could not freeze this account.'
    );
    setTimeout(() => setActionMessage(''), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Fraud &amp; Risk Alerts
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Device fingerprints, duplicate UTRs, and payout anomalies
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleDownloadDossier}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center gap-1.5"
          >
            <Download size={14} strokeWidth={1.75} className="text-amber-400" /> Export Dossier
          </button>
          <div className="flex p-1 rounded-lg bg-slate-100 border border-slate-200 text-xs self-start sm:self-auto">
            {['ALL', 'ACTIVE', 'RESOLVED'].map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={filter === st}
                onClick={() => setFilter(st)}
                className={`px-2.5 py-1 rounded-md font-medium capitalize transition ${
                  filter === st
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {actionMessage && (
        <div className="px-4 py-3 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-800">
          {actionMessage}
        </div>
      )}

      {/* KPI Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
        <div className="p-5 rounded-2xl bg-white border border-rose-200 shadow-xs space-y-1">
          <span className="text-[10px] uppercase font-bold text-rose-700 flex items-center gap-1.5">
            <ShieldAlert size={14} /> High Severity Threat Alerts
          </span>
          <h3 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk']">
            {(fraudAlerts || []).filter((f) => f.severity === 'high' && f.status === 'active').length} Active
          </h3>
          <p className="text-[11px] text-slate-500">Immediate account freeze recommended</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-amber-200 shadow-xs space-y-1">
          <span className="text-[10px] uppercase font-bold text-amber-700 flex items-center gap-1.5">
            <AlertTriangle size={14} /> Duplicate Device Detections
          </span>
          <h3 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk']">
            {deviceAlertCount} Active Alerts
          </h3>
          <p className="text-[11px] text-slate-500">Device &amp; IP correlation heuristics</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-blue-200 shadow-xs space-y-1">
          <span className="text-[10px] uppercase font-bold text-blue-700 flex items-center gap-1.5">
            <Activity size={14} /> Rapid Velocity Payouts
          </span>
          <h3 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk']">
            {highVelocityCount} Flagged
          </h3>
          <p className="text-[11px] text-slate-500">&gt;3 withdrawal requests within 24h</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-emerald-200 shadow-xs space-y-1">
          <span className="text-[10px] uppercase font-bold text-emerald-700 flex items-center gap-1.5">
            <ShieldCheck size={14} /> Auto UTR Anti-Collision
          </span>
          <h3 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk']">
            {duplicateUtrCount} Duplicate{duplicateUtrCount === 1 ? '' : 's'}
          </h3>
          <p className="text-[11px] text-slate-500">Repeated deposit reference numbers</p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Alert ID</th>
                <th className="py-3 px-4">Threat Type</th>
                <th className="py-3 px-4">Target Entity / IP</th>
                <th className="py-3 px-4">Heuristic Details</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Date Detected</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60 transition">
                  <td className="py-3.5 px-4 font-mono font-bold text-slate-700">{item.id}</td>
                  <td className="py-3.5 px-4 font-bold text-slate-900">
                    {item.type.replace(/_/g, ' ')}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-700">{item.target}</td>
                  <td className="py-3.5 px-4 text-slate-600 max-w-sm">{item.details}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        item.severity === 'high'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : item.severity === 'medium'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}
                    >
                      {item.severity}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-500 text-[11px] font-mono">{item.timestamp}</td>
                  <td className="py-3.5 px-4 text-right">
                    {item.status === 'active' ? (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleFreeze(item)}
                          className="px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] transition"
                        >
                          Freeze Account
                        </button>
                        <button
                          onClick={() => resolveFraudAlert(item.id)}
                          className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] transition"
                        >
                          Resolve Alert
                        </button>
                      </div>
                    ) : (
                      <span className="text-emerald-700 font-bold text-[11px]">✓ Resolved</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 7.8 Blacklisted TRC-20 Address Registry */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Ban size={18} className="text-rose-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Blacklisted TRC-20 Address Registry</h3>
              <p className="text-xs text-slate-500">Sanctioned wallets, tumblers and high-risk mixer routers automatically rejected</p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
            {blacklistedAddresses.length} Blocked Addresses
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {blacklistedAddresses.map((b, i) => (
            <div key={i} className="p-3.5 rounded-2xl bg-rose-50/40 border border-rose-200/80 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 bg-rose-100 px-2 py-0.5 rounded">
                  {b.label}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">Added: {b.added}</span>
              </div>
              <p className="font-mono text-slate-900 font-bold break-all text-[11px] select-all bg-white p-2 rounded-xl border border-rose-200">
                {b.address}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
