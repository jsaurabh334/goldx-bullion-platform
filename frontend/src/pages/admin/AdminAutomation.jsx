import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Cpu, Play, CheckCircle, Clock, Database, RefreshCw, Sparkles, ShieldCheck } from 'lucide-react';

export const AdminAutomation = () => {
  const { systemHealth, triggerAutomation } = useApp();
  const [runningJob, setRunningJob] = useState(null);
  const [logs, setLogs] = useState(
    systemHealth?.lastBackup
      ? [
          {
            id: 'backup-seed',
            job: 'Database Snapshot',
            status: 'COMPLETED',
            time: systemHealth.lastBackup,
            affected: 'Scheduled backup',
          },
        ]
      : []
  );

  const handleRunJob = async (jobKey, jobName) => {
    setRunningJob(jobKey);
    const result = await triggerAutomation(jobKey);
    setRunningJob(null);
    setLogs((prev) => [
      {
        id: `${jobKey}-${Date.now()}`,
        job: jobName,
        status: result.success ? 'COMPLETED' : 'FAILED',
        time: new Date().toLocaleString(),
        affected: result.success
          ? result.processed !== undefined
            ? `${result.processed} records processed`
            : result.message || 'Completed'
          : result.error || 'Job failed',
      },
      ...prev,
    ]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Automation &amp; Batch Jobs
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Daily ROI distributions, reconciliation, and encrypted snapshots
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs shrink-0 tabular-nums">
          <span className="w-2 h-2 rounded-full bg-emerald-600" />
          <span className="text-slate-500 font-medium">Daemon:</span>
          <span className="font-semibold text-emerald-700 font-mono">Active</span>
        </div>
      </div>

      {/* Manual / Scheduled Trigger Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="p-2 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 w-fit">
              <Sparkles size={17} strokeWidth={1.75} />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Daily ROI Runner</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Credits daily interest across active Forex USDT contracts.
            </p>
            <div className="text-[11px] text-slate-400 font-mono">00:00 UTC daily</div>
          </div>
          <button
            onClick={() => handleRunJob('daily_roi', 'Daily Yield Accrual')}
            disabled={runningJob === 'daily_roi'}
            className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center justify-center gap-1.5"
          >
            <Play size={13} className="text-emerald-400" />
            <span>{runningJob === 'daily_roi' ? 'Running...' : 'Run Now'}</span>
          </button>
        </div>

        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="p-2 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 w-fit">
              <RefreshCw size={17} strokeWidth={1.75} />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Gateway Reconciliation</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Matches webhooks against bank UTR settlement logs.
            </p>
            <div className="text-[11px] text-slate-400 font-mono">Hourly at :00</div>
          </div>
          <button
            onClick={() => handleRunJob('reconciliation', 'Payment Gateway Reconciliation')}
            disabled={runningJob === 'reconciliation'}
            className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center justify-center gap-1.5"
          >
            <Play size={13} className="text-amber-400" />
            <span>{runningJob === 'reconciliation' ? 'Running...' : 'Run Now'}</span>
          </button>
        </div>

        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="p-2 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 w-fit">
              <Database size={17} strokeWidth={1.75} />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Encrypted Backup</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Snapshots transactional ledger and user state.
            </p>
            <div className="text-[11px] text-slate-400 font-mono">
              Last: {systemHealth?.lastBackup || 'Today, 03:00:00'}
            </div>
          </div>
          <button
            onClick={() => handleRunJob('db_backup', 'Encrypted Database Snapshot')}
            disabled={runningJob === 'db_backup'}
            className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center justify-center gap-1.5"
          >
            <Play size={13} className="text-emerald-400" />
            <span>{runningJob === 'db_backup' ? 'Running...' : 'Run Now'}</span>
          </button>
        </div>
      </div>

      {/* Execution History Log Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Execution History</h3>
        </div>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Execution History">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th scope="col" className="py-3 px-4">Automated Task</th>
                <th scope="col" className="py-3 px-4">Status</th>
                <th className="py-3.5 px-4">Timestamp</th>
                <th className="py-3.5 px-4 text-right">Records Synced</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 transition">
                  <td className="py-4 px-4 font-bold text-slate-900">{log.job}</td>
                  <td className="py-4 px-4">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                        log.status === 'FAILED'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      <CheckCircle size={13} /> {log.status}
                    </span>
                  </td>
                  <td className="py-4 px-4 font-mono text-slate-600 text-xs sm:text-sm">{log.time}</td>
                  <td className="py-4 px-4 text-right font-mono text-slate-800 font-semibold text-xs sm:text-sm">{log.affected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
