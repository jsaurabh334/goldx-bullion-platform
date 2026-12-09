import React, { useEffect, useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useApp, DEFAULT_COMMISSION_RATES } from '../../context/AppContext';
import { useCommissionRatesQuery } from '../../hooks/useApiQueries';
import {
  Percent,
  TrendingUp,
  Save,
  CheckCircle,
  Calculator,
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Check,
  X,
  FileSpreadsheet,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { formatUSDT } from '../../utils/formatters';

const DEFAULT_RATES = DEFAULT_COMMISSION_RATES;

const DEFAULT_LEVELS = DEFAULT_RATES.map((pct, i) => ({
  level: i + 1,
  pct,
  desc:
    i === 0
      ? 'Direct Sponsor Commission'
      : i < 4
      ? `Core Level ${i + 1} Override`
      : i < 10
      ? `Mid-Tier Level ${i + 1}`
      : i < 15
      ? `Deep Network Level ${i + 1}`
      : `Executive Depth Level ${i + 1}`,
}));

export const AdminCommissions = () => {
  const { commissions, commissionRates, settleAgentCommissions, updateCommissionRates } = useApp();
  const [levels, setLevels] = useState(DEFAULT_LEVELS);
  const [simAmount, setSimAmount] = useState('1000');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmSettleItem, setConfirmSettleItem] = useState(null);
  const [isSettlingCommission, setIsSettlingCommission] = useState(false);
  const [settleAgreed, setSettleAgreed] = useState(false);

  // Table filters and pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const queryClient = useQueryClient();
  const { data: ratesData, isError: ratesLoadFailed } = useCommissionRatesQuery();
  const ratesError = ratesLoadFailed ? 'Could not load live commission rates. Showing last known values.' : '';

  useEffect(() => {
    const activeRates = Array.isArray(ratesData?.rates)
      ? ratesData.rates
      : Array.isArray(commissionRates)
      ? commissionRates
      : null;
    if (!activeRates) return;
    setLevels((prev) =>
      prev.map((lvl, i) => ({
        ...lvl,
        pct: typeof activeRates[i] === 'number' ? activeRates[i] : lvl.pct,
      }))
    );
  }, [ratesData, commissionRates]);

  const handleUpdate = (idx, val) => {
    setLevels((prev) =>
      prev.map((lvl, i) => (i === idx ? { ...lvl, pct: val === '' ? '' : Math.max(0, Number(val)) } : lvl))
    );
  };

  const handleResetStandard = () => {
    setLevels((prev) =>
      prev.map((lvl, i) => ({ ...lvl, pct: DEFAULT_RATES[i] ?? 0 }))
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    const nextRates = levels.map((lvl) => Math.max(0, Number(lvl.pct) || 0));
    const result = await updateCommissionRates(nextRates);
    if (result.success) {
      queryClient.setQueryData(['commissionRates'], { rates: nextRates });
    }
    setFeedback(result.success ? '21-Level Commission Matrix saved to database & active for rewards.' : result.error || 'Could not save rates.');
    setSaving(false);
    setTimeout(() => setFeedback(''), 4000);
  };

  const numSim = Math.max(0, parseFloat(simAmount) || 0);
  const totalOutflowPct = levels.reduce((s, l) => s + (Number(l.pct) || 0), 0);

  // Filtered and sorted commissions
  const filteredCommissions = useMemo(() => {
    let list = (commissions || []).filter((c) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        c.id?.toLowerCase().includes(q) ||
        c.agentName?.toLowerCase().includes(q) ||
        c.agentId?.toLowerCase().includes(q) ||
        c.fromUserName?.toLowerCase().includes(q);

      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'SETTLED' ? c.status === 'settled' : c.status !== 'settled');

      const matchesLevel =
        levelFilter === 'ALL' || c.level === Number(levelFilter);

      return matchesSearch && matchesStatus && matchesLevel;
    });

    list.sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];

      if (sortBy === 'earnedAmount' || sortBy === 'investmentSum' || sortBy === 'level' || sortBy === 'percentage') {
        valA = Number(valA || 0);
        valB = Number(valB || 0);
      } else {
        valA = (valA || '').toString().toLowerCase();
        valB = (valB || '').toString().toLowerCase();
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
  }, [commissions, searchTerm, statusFilter, levelFilter, sortBy, sortOrder]);

  const totalItems = filteredCommissions.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const paginatedCommissions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCommissions.slice(start, start + pageSize);
  }, [filteredCommissions, currentPage, pageSize]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  const unsettledTotal = (commissions || [])
    .filter((c) => c.status !== 'settled')
    .reduce((sum, c) => sum + Number(c.earnedAmount || 0), 0);

  const settledTotal = (commissions || [])
    .filter((c) => c.status === 'settled')
    .reduce((sum, c) => sum + Number(c.earnedAmount || 0), 0);

  const handleSettle = (commission) => {
    if (!commission || !commission.agentId) return;
    setConfirmSettleItem(commission);
    setSettleAgreed(false);
  };

  const executeSettle = async () => {
    if (!confirmSettleItem || !confirmSettleItem.agentId || !settleAgreed || isSettlingCommission) return;
    setIsSettlingCommission(true);
    const res = await settleAgentCommissions(confirmSettleItem.agentId);
    setIsSettlingCommission(false);
    if (res.success) {
      setFeedback(
        Number(res.settled) > 0
          ? `Settled ${res.settled} commission(s) for ${confirmSettleItem.agentName || confirmSettleItem.agentId} (${formatUSDT(res.amount || 0)}).`
          : `No pending commissions for ${confirmSettleItem.agentName || confirmSettleItem.agentId}.`
      );
      setConfirmSettleItem(null);
    } else {
      setFeedback(res.error || 'Settlement failed.');
    }
    setTimeout(() => setFeedback(''), 5000);
  };

  const handleExportCSV = () => {
    const headers = [
      'Commission ID',
      'Agent Leader',
      'Agent ID',
      'From Investor',
      'Generation Level',
      'Contract Capital (USDT)',
      'Commission Rate (%)',
      'Earned Amount (USDT)',
      'Status',
      'Timestamp',
    ];
    const rows = filteredCommissions.map((c) => [
      c.id,
      `"${c.agentName || ''}"`,
      c.agentId || '',
      `"${c.fromUserName || ''}"`,
      `Level ${c.level}`,
      c.investmentSum || 0,
      c.percentage || 0,
      c.earnedAmount || 0,
      c.status === 'settled' ? 'Settled' : 'Pending',
      `"${c.createdAt || ''}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `goldfx_commissions_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Commissions &amp; Tier Rules
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Generation slab percentages and commission ledger
          </p>
        </div>
        {feedback && (
          <span className="px-3 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium flex items-center gap-1.5 self-start sm:self-auto">
            <CheckCircle size={14} /> {feedback}
          </span>
        )}
      </div>

      {ratesError && (
        <div className="px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
          {ratesError}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5 tabular-nums">
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Total Commission</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono mt-1">{totalOutflowPct.toFixed(2)}%</p>
          <p className="text-[11px] text-amber-800 mt-1">Across {levels.length} unilevel tiers (unlimited width)</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs font-semibold uppercase text-slate-500">Unsettled Commissions</p>
          <p className="text-2xl font-bold text-amber-600 font-mono mt-1">{formatUSDT(unsettledTotal)}</p>
          <p className="text-xs text-slate-400 mt-1">Awaiting batch IMPS dispatch</p>
        </div>
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Settled To Date</p>
          <p className="text-2xl font-bold text-emerald-700 font-mono mt-1">{formatUSDT(settledTotal)}</p>
          <p className="text-xs text-slate-400 mt-1">Paid to partner wallets</p>
        </div>
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold uppercase text-slate-500">Commission Records</p>
          <p className="text-2xl font-bold text-slate-900 font-mono mt-1">{commissions?.length || 0}</p>
          <p className="text-xs text-slate-400 mt-1">Indexed in ledger</p>
        </div>
      </div>

      {/* 21-Level Commission Hierarchy Configuration */}
      <form onSubmit={handleSave} className="bg-white p-6 rounded-2xl border border-[#e7dec7] shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Percent size={18} className="text-amber-600" />
            <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
              21-Level Unilevel Commission Matrix (Unlimited Width Per Level)
            </h3>
          </div>
          <span className="text-xs text-slate-600 font-mono font-semibold bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
            Total Level Income: {totalOutflowPct.toFixed(2)}%
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {levels.map((lvl, idx) => (
            <div key={lvl.level} className="p-3 rounded-xl bg-[#fcfaf5] border border-[#e7dec7] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded">
                  Level {lvl.level}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate" title={lvl.desc}>{lvl.desc}</p>
              <div className="pt-1">
                <label className="sr-only">Level {lvl.level} Commission %</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="50"
                    value={lvl.pct}
                    onChange={(e) => handleUpdate(idx, e.target.value)}
                    className="w-full px-2.5 py-1.5 pr-6 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 font-bold">%</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={handleResetStandard}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition"
          >
            Reset Standard (12.10%)
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-xs transition flex items-center gap-2 disabled:opacity-60"
          >
            <Save size={15} /> {saving ? 'Saving...' : 'Save Commission Rules'}
          </button>
        </div>
      </form>

      {/* Live Commission Simulation Engine */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Calculator size={18} className="text-blue-600" />
          <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
            Live Commission Simulation Engine
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <div className="w-full sm:w-1/2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Hypothetical Gold Investment Amount (USDT)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-xs">USDT</span>
              <input
                type="number"
                value={simAmount}
                onChange={(e) => setSimAmount(e.target.value)}
                className="w-full pl-14 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 font-bold font-mono text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
              />
            </div>
          </div>
          <div className="w-full sm:w-1/2 text-xs text-slate-600 flex items-start gap-2">
            <TrendingUp size={16} className="text-emerald-600 shrink-0 mt-0.5" />
            <span>
              For an investment of <strong className="text-slate-900">{formatUSDT(numSim)}</strong>, total 21-level reward outflow is{' '}
              <strong className="text-emerald-700">{formatUSDT((numSim * totalOutflowPct) / 100)}</strong> ({totalOutflowPct.toFixed(2)}%).
            </span>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left text-xs sm:text-sm min-w-[800px]">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-xs border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Generation Level</th>
                <th className="py-3 px-4">Rate</th>
                <th className="py-3 px-4">Payout Recipient</th>
                <th className="py-3 px-4 text-right">Calculated Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {levels.map((lvl) => (
                <tr key={lvl.level} className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 font-bold text-slate-800">Level {lvl.level}</td>
                  <td className="py-3 px-4 font-mono font-semibold text-amber-700">{Number(lvl.pct || 0).toFixed(2)}%</td>
                  <td className="py-3 px-4 text-slate-600">{lvl.desc}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                    {formatUSDT((numSim * (Number(lvl.pct) || 0)) / 100)}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold text-slate-900">
                <td colSpan={3} className="py-3.5 px-4 text-right">Total Commission Payout:</td>
                <td className="py-3.5 px-4 text-right font-mono text-emerald-700 text-sm sm:text-base">
                  {formatUSDT((numSim * totalOutflowPct) / 100)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Commission Audit Trail & Ledger Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden space-y-0">
        <div className="p-6 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 font-['Space_Grotesk']">
              Commission Transactions &amp; Settlement Ledger
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Itemized audit trail of downline investment commissions credited across agent hierarchies.
            </p>
          </div>

          <button
            onClick={handleExportCSV}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition flex items-center gap-2 self-start md:self-auto shadow-xs"
          >
            <Download size={14} /> Export CSV ({totalItems})
          </button>
        </div>

        {/* Filter bar */}
        <div className="p-4 bg-slate-50/60 border-b border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 w-full md:w-80 px-3 py-2 rounded-xl bg-white border border-slate-200 focus-within:ring-2 focus-within:ring-slate-900/10 focus-within:border-slate-900 transition">
            <Search size={16} className="text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by agent, user, or commission ID..."
              className="w-full bg-transparent border-none text-slate-900 focus:outline-none placeholder:text-slate-400 text-xs sm:text-sm"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-600">
                <X size={15} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
            <span className="text-slate-500 font-semibold uppercase text-xs">Level:</span>
            <select
              aria-label="Filter commissions by level"
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-200 focus:outline-none focus:border-amber-600"
            >
              <option value="ALL">All Levels (1–21)</option>
              {Array.from({ length: 21 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={String(n)}>
                  Level {n}
                </option>
              ))}
            </select>

            <span className="text-slate-500 font-semibold uppercase text-xs ml-2">Status:</span>
            {['ALL', 'PENDING', 'SETTLED'].map((st) => (
              <button
                key={st}
                onClick={() => {
                  setStatusFilter(st);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[800px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs tracking-wider font-semibold">
              <tr>
                <th
                  onClick={() => handleSort('id')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Commission ID</span>
                    <ArrowUpDown size={13} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('agentName')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Recipient Leader</span>
                    <ArrowUpDown size={13} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4">From Investor</th>
                <th className="py-3.5 px-4 text-center">Tier</th>
                <th
                  onClick={() => handleSort('investmentSum')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition select-none text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Contract Capital</span>
                    <ArrowUpDown size={13} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4 text-right">Commission %</th>
                <th
                  onClick={() => handleSort('earnedAmount')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition select-none text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Amount</span>
                    <ArrowUpDown size={13} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedCommissions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500 text-sm">
                    No commission transactions found matching your criteria.
                  </td>
                </tr>
              ) : (
                paginatedCommissions.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-4 px-4 font-mono font-semibold text-slate-800 text-sm">{c.id}</td>
                    <td className="py-4 px-4">
                      <div className="font-bold text-slate-900 text-sm">{c.agentName || 'Agent'}</div>
                      <div className="text-xs text-slate-500 font-mono">{c.agentId}</div>
                    </td>
                    <td className="py-4 px-4 font-semibold text-slate-800">{c.fromUserName || 'Investor'}</td>
                    <td className="py-4 px-4 text-center">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        Level {c.level}
                      </span>
                    </td>
                    <td className="py-4 px-4 font-mono font-semibold text-slate-900 text-sm text-right">
                      {formatUSDT(c.investmentSum || 0)}
                    </td>
                    <td className="py-4 px-4 font-mono font-semibold text-amber-700 text-sm text-right">
                      {c.percentage ?? levels.find((l) => l.level === c.level)?.pct ?? 0}%
                    </td>
                    <td className="py-4 px-4 font-mono font-bold text-emerald-700 text-sm sm:text-base text-right">
                      +{formatUSDT(c.earnedAmount || 0)}
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                          c.status === 'settled'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {c.status === 'settled' ? 'Settled' : 'Pending'}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right">
                      {c.status !== 'settled' ? (
                        <button
                          onClick={() => handleSettle(c)}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition shadow-xs inline-flex items-center gap-1"
                          title="Review and authorize commission settlement"
                        >
                          <ShieldCheck size={13} /> Settle
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 text-slate-400 font-medium text-xs border border-slate-200/60 inline-flex items-center gap-1">
                          <Check size={12} className="text-slate-300" /> Settled
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-600">
          <div className="flex items-center gap-3">
            <span>
              Showing <span className="font-semibold text-slate-900">{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> to{' '}
              <span className="font-semibold text-slate-900">{Math.min(currentPage * pageSize, totalItems)}</span> of{' '}
              <span className="font-semibold text-slate-900">{totalItems}</span> records
            </span>

            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            >
              <option value={5}>5 per page</option>
              <option value={10}>10 per page</option>
              <option value={25}>25 per page</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition flex items-center gap-1"
            >
              <ChevronLeft size={14} /> Previous
            </button>
            <span className="px-3 py-1.5 text-xs font-bold text-slate-900">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition flex items-center gap-1"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Financial Settlement Confirmation Modal */}
      {confirmSettleItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 font-bold">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                    Authorize Commission Settlement
                  </h3>
                  <p className="text-xs text-slate-500">Audit ledger reconciliation before fund transfer</p>
                </div>
              </div>
              <button
                onClick={() => setConfirmSettleItem(null)}
                disabled={isSettlingCommission}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 font-medium">Agent Name</span>
                <span className="font-bold text-slate-900">{confirmSettleItem.agentName || 'Agent Partner'}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 font-medium">Agent ID</span>
                <span className="font-mono font-semibold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                  {confirmSettleItem.agentId}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 font-medium">From Investor</span>
                <span className="font-semibold text-slate-800">{confirmSettleItem.fromUserName || confirmSettleItem.fromUserId}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 font-medium">Generation Level</span>
                <span className="font-semibold text-slate-800">Level {confirmSettleItem.level || 1}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-emerald-800 font-bold text-sm">Disbursement Amount</span>
                <span className="font-mono font-bold text-emerald-700 text-base">
                  {formatUSDT(confirmSettleItem.earnedAmount || 0)}
                </span>
              </div>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Financial Safeguard:</span> This settlement will credit the agent's earnings wallet immediately and write an immutable financial ledger entry.
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100 transition select-none">
              <input
                type="checkbox"
                checked={settleAgreed}
                onChange={(e) => setSettleAgreed(e.target.checked)}
                disabled={isSettlingCommission}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 mt-0.5"
              />
              <span className="text-xs font-semibold text-slate-800">
                I confirm that I have reviewed this transaction and authorize the disbursement of {formatUSDT(confirmSettleItem.earnedAmount || 0)}.
              </span>
            </label>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmSettleItem(null)}
                disabled={isSettlingCommission}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeSettle}
                disabled={!settleAgreed || isSettlingCommission}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm shadow-xs transition flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ShieldCheck size={16} />
                <span>{isSettlingCommission ? 'Executing...' : 'Confirm & Authorize Payout'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
