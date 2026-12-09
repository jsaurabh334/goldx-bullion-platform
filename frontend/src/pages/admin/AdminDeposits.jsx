import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import {
  ArrowDownCircle,
  Check,
  X,
  Search,
  ExternalLink,
  Image as ImageIcon,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Copy,
  AlertTriangle,
  ShieldAlert,
  FileSpreadsheet,
  CheckCircle2,
  RefreshCw,
  Filter,
  Sliders,
  CheckSquare,
  Square,
  Clock,
  MoreHorizontal,
} from 'lucide-react';

export const AdminDeposits = () => {
  const { deposits, approveDeposit, rejectDeposit } = useApp();
  const [showReconcileModal, setShowReconcileModal] = useState(false);
  const [bankStatementText, setBankStatementText] = useState('');
  const [reconcileMatches, setReconcileMatches] = useState([]);
  const [reconcileStats, setReconcileStats] = useState(null);

  // Filter & Preset States
  const [activeTab, setActiveTab] = useState('ALL'); // 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CRYPTO'
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showOnlyDuplicates, setShowOnlyDuplicates] = useState(false);
  const [showFilterPopover, setShowFilterPopover] = useState(false);
  const filterPopoverRef = useRef(null);
  const searchInputRef = useRef(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const [copiedUtr, setCopiedUtr] = useState(null);
  const [processingId, setProcessingId] = useState(null);
  const [actionFeedback, setActionFeedback] = useState(null);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [density, setDensity] = useState(() => localStorage.getItem('goldfx_deposits_density') || 'comfortable');

  // Bulk Selection
  const [selectedDepositIds, setSelectedDepositIds] = useState(new Set());

  // Global Keyboard Shortcuts (Cmd+K / / for search, Esc to deselect)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setSelectedDepositIds(new Set());
        setShowFilterPopover(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Outside click listener for filter popover
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(e.target)) {
        setShowFilterPopover(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleToggleDensity = () => {
    const next = density === 'comfortable' ? 'compact' : 'comfortable';
    setDensity(next);
    localStorage.setItem('goldfx_deposits_density', next);
  };

  // 13.1 Bank Statement UTR Matcher
  const handleRunReconcile = () => {
    if (!bankStatementText.trim()) return;
    const text = bankStatementText;
    const pending = (deposits || []).filter((d) => d.status === 'pending');
    const matched = [];

    pending.forEach((d) => {
      const utr = (d.referenceUtr || '').trim();
      if (utr && utr.length >= 6 && text.toLowerCase().includes(utr.toLowerCase())) {
        matched.push(d);
      }
    });

    setReconcileMatches(matched);
    setReconcileStats({
      totalScannedPending: pending.length,
      matchedCount: matched.length,
      totalMatchedUSDT: matched.reduce((acc, d) => acc + Number(d.amount || 0), 0),
    });
  };

  const handleApproveAllMatched = async () => {
    for (const d of reconcileMatches) {
      await approveDeposit(d.id);
    }
    setShowReconcileModal(false);
    setBankStatementText('');
    setReconcileMatches([]);
  };

  const duplicateUtrMap = useMemo(() => {
    const counts = {};
    (deposits || []).forEach((d) => {
      const ref = (d.referenceUtr || '').trim();
      if (ref && ref !== 'N/A' && ref !== '-') {
        counts[ref] = (counts[ref] || 0) + 1;
      }
    });
    return counts;
  }, [deposits]);

  const handleCopyUtr = async (e, utr) => {
    e.stopPropagation();
    try {
      await navigator.clipboard?.writeText(utr);
    } catch {}
    setCopiedUtr(utr);
    setTimeout(() => setCopiedUtr(null), 2000);
  };

  const secondaryFiltersCount = useMemo(() => {
    let count = 0;
    if (methodFilter !== 'ALL') count++;
    if (minAmount !== '' || maxAmount !== '') count++;
    if (dateFrom !== '' || dateTo !== '') count++;
    if (showOnlyDuplicates) count++;
    return count;
  }, [methodFilter, minAmount, maxAmount, dateFrom, dateTo, showOnlyDuplicates]);

  const filteredAndSorted = useMemo(() => {
    const minNum = minAmount !== '' ? Number(minAmount) : null;
    const maxNum = maxAmount !== '' ? Number(maxAmount) : null;

    let list = (deposits || []).filter((d) => {
      // Preset tab filter
      let matchesTab = true;
      if (activeTab === 'PENDING') matchesTab = d.status === 'pending';
      else if (activeTab === 'APPROVED') matchesTab = d.status === 'approved';
      else if (activeTab === 'REJECTED') matchesTab = d.status === 'rejected';
      else if (activeTab === 'CRYPTO') {
        matchesTab =
          d.method?.toLowerCase().includes('usdt') ||
          d.method?.toLowerCase().includes('trc') ||
          d.method?.toLowerCase().includes('bep');
      }

      // Secondary filters
      const dm = String(d.method || '').toLowerCase();
      const mf = methodFilter.toLowerCase();
      const matchesMethod =
        methodFilter === 'ALL' ||
        dm === mf ||
        (mf === 'usdt (bep20)' && (dm.includes('bep20') || dm.includes('bep-20'))) ||
        (mf === 'usdt (trc20)' && (dm.includes('trc20') || dm.includes('trc-20')));
      const amt = Number(d.amount || 0);
      const matchesMin = minNum === null || Number.isNaN(minNum) || amt >= minNum;
      const matchesMax = maxNum === null || Number.isNaN(maxNum) || amt <= maxNum;
      const created = String(d.createdAt || '').slice(0, 10);
      const matchesFrom = !dateFrom || (created && created >= dateFrom);
      const matchesTo = !dateTo || (created && created <= dateTo);
      const refUtr = (d.referenceUtr || '').trim();
      const matchesDuplicates = !showOnlyDuplicates || (refUtr && duplicateUtrMap[refUtr] > 1);

      // Search query
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        d.userName?.toLowerCase().includes(q) ||
        d.id?.toLowerCase().includes(q) ||
        d.referenceUtr?.toLowerCase().includes(q) ||
        d.method?.toLowerCase().includes(q);

      return matchesTab && matchesMethod && matchesMin && matchesMax && matchesFrom && matchesTo && matchesDuplicates && matchesSearch;
    });

    list.sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];

      if (sortBy === 'amount') {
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
  }, [deposits, activeTab, methodFilter, minAmount, maxAmount, dateFrom, dateTo, showOnlyDuplicates, searchTerm, sortBy, sortOrder, duplicateUtrMap]);

  const totalItems = filteredAndSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, currentPage, pageSize]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'amount' ? 'desc' : 'asc');
    }
  };

  const handleSelectAllVisible = () => {
    if (selectedDepositIds.size === paginated.length && paginated.length > 0) {
      setSelectedDepositIds(new Set());
    } else {
      const next = new Set(selectedDepositIds);
      paginated.forEach((d) => next.add(d.id));
      setSelectedDepositIds(next);
    }
  };

  const handleToggleSelectRow = (e, id) => {
    e.stopPropagation();
    const next = new Set(selectedDepositIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedDepositIds(next);
  };

  const handleBulkApprove = async () => {
    const pendingSelected = (deposits || []).filter(
      (d) => selectedDepositIds.has(d.id) && d.status === 'pending'
    );
    for (const d of pendingSelected) {
      await approveDeposit(d.id);
    }
    setSelectedDepositIds(new Set());
  };

  const handleExportCSV = () => {
    const headers = ['Deposit ID', 'Investor Name', 'Amount (USDT)', 'Payment Method', 'Bank UTR Ref', 'Date & Time', 'Status'];
    const rows = filteredAndSorted.map((d) => [
      d.id,
      `"${d.userName || ''}"`,
      d.amount,
      d.method,
      d.referenceUtr || '',
      `"${d.createdAt}"`,
      d.status,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `goldfx_deposits_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const pendingCount = (deposits || []).filter((d) => d.status === 'pending').length;
  const approvedCount = (deposits || []).filter((d) => d.status === 'approved').length;
  const rejectedCount = (deposits || []).filter((d) => d.status === 'rejected').length;
  const cryptoCount = (deposits || []).filter((d) =>
    d.method?.toLowerCase().includes('usdt') ||
    d.method?.toLowerCase().includes('trc') ||
    d.method?.toLowerCase().includes('bep')
  ).length;

  return (
    <div className="space-y-4">
      {/* Page Header - Clean, Institutional */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 font-['Space_Grotesk'] tracking-tight">
            Deposits
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Verify UPI QR transfers and bank slips. Approving instantly credits the investor&apos;s wallet.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Density Toggle */}
          <button
            onClick={handleToggleDensity}
            className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition border border-slate-200 shadow-2xs"
            title={`Switch to ${density === 'comfortable' ? 'Compact' : 'Comfortable'} density`}
          >
            <Sliders size={13} className="text-slate-500" />
            <span className="capitalize">{density}</span>
          </button>

          {/* Bank UTR Matcher */}
          <button
            onClick={() => setShowReconcileModal(true)}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-medium text-xs transition flex items-center gap-1.5 shadow-2xs"
          >
            <FileSpreadsheet size={13} className="text-blue-600" />
            <span>Bank Matcher</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-xs transition flex items-center gap-1.5"
          >
            <Download size={13} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {actionFeedback && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            actionFeedback.type === 'error'
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
          }`}
        >
          <span>{actionFeedback.text}</span>
          <button type="button" onClick={() => setActionFeedback(null)} className="text-current opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Linear-Style Underline Segment Tabs */}
      <div className="flex items-center gap-1 sm:gap-2 border-b border-slate-200 text-xs sm:text-sm overflow-x-auto scrollbar-none pb-0 -mb-1 select-none segment-tabs-adaptive">
        {[
          { id: 'ALL', label: 'All', count: (deposits || []).length },
          { id: 'PENDING', label: 'Pending Review', count: pendingCount, highlight: pendingCount > 0 },
          { id: 'APPROVED', label: 'Approved', count: approvedCount },
          { id: 'REJECTED', label: 'Rejected', count: rejectedCount },
          { id: 'CRYPTO', label: 'Crypto USDT', count: cryptoCount },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setCurrentPage(1);
            }}
            className={`pb-2.5 px-2.5 sm:px-3.5 font-medium transition flex items-center gap-1.5 border-b-2 shrink-0 text-xs sm:text-sm ${
              activeTab === tab.id
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span className="whitespace-nowrap">{tab.label}</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] sm:text-[11px] font-semibold ${
                tab.highlight
                  ? 'bg-amber-100 text-amber-900 font-bold'
                  : activeTab === tab.id
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-400'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Human-Crafted Search & Filters Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3 text-xs bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
        {/* Search Bar with Shortcut */}
        <div className="flex items-center gap-2 w-full sm:w-72 md:w-80 lg:w-96 search-bar-fluid px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 focus-within:ring-1 focus-within:ring-slate-900 focus-within:border-slate-900 transition">
          <label htmlFor="admin-deposits-search" className="sr-only">Search deposits</label>
          <Search size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
          <input
            id="admin-deposits-search"
            name="depositsSearch"
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search investor, ID, or bank UTR..."
            aria-label="Search investor, ID, or bank UTR"
            className="w-full bg-transparent border-none text-slate-900 focus:outline-none placeholder:text-slate-400 text-xs sm:text-sm"
          />
          {searchTerm ? (
            <button onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-600 text-xs">
              ✕
            </button>
          ) : (
            <span className="hidden sm:inline-block px-1.5 py-0.2 rounded bg-slate-200/80 text-slate-500 font-mono text-[10px]">
              ⌘K
            </span>
          )}
        </div>

        {/* Filters Popover */}
        <div className="relative" ref={filterPopoverRef}>
          <button
            onClick={() => setShowFilterPopover((p) => !p)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition border shadow-2xs ${
              secondaryFiltersCount > 0
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <Filter size={13} className={secondaryFiltersCount > 0 ? 'text-amber-400' : 'text-slate-500'} />
            <span>Filters</span>
            {secondaryFiltersCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-400 text-slate-950 font-bold ml-0.5">
                {secondaryFiltersCount}
              </span>
            )}
          </button>

          {showFilterPopover && (
            <div className="absolute right-0 top-10 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-30 space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-900">Filter Deposits</span>
                {secondaryFiltersCount > 0 && (
                  <button
                    onClick={() => {
                      setMethodFilter('ALL');
                      setMinAmount('');
                      setMaxAmount('');
                      setDateFrom('');
                      setDateTo('');
                      setShowOnlyDuplicates(false);
                      setCurrentPage(1);
                    }}
                    className="text-[11px] font-semibold text-amber-700 hover:text-amber-900"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label htmlFor="admin-deposits-method" className="block text-slate-500 text-[11px] font-medium mb-1">Payment Method</label>
                  <select
                    id="admin-deposits-method"
                    name="methodFilter"
                    value={methodFilter}
                    onChange={(e) => {
                      setMethodFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="ALL">All Methods</option>
                    <option value="USDT (BEP20)">USDT (BEP-20)</option>
                    <option value="USDT (TRC20)">USDT (TRC-20)</option>
                    <option value="UPI">UPI / QR Code</option>
                    <option value="IMPS / NEFT">IMPS / NEFT Wire</option>
                    <option value="Direct Top-Up (No Gateway)">Direct Top-Up</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-500 text-[11px] font-medium mb-1">Min Amount ($)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="100"
                      value={minAmount}
                      onChange={(e) => { setMinAmount(e.target.value); setCurrentPage(1); }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 text-[11px] font-medium mb-1">Max Amount ($)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="50000"
                      value={maxAmount}
                      onChange={(e) => { setMaxAmount(e.target.value); setCurrentPage(1); }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-500 text-[11px] font-medium mb-1">From Date</label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => { setDateFrom(e.target.value); setCurrentPage(1); }}
                      className="w-full px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 text-[11px] font-medium mb-1">To Date</label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => { setDateTo(e.target.value); setCurrentPage(1); }}
                      className="w-full px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                    />
                  </div>
                </div>

                <div className="pt-1 border-t border-slate-100">
                  <label className="flex items-center gap-2 px-1 py-1 rounded hover:bg-slate-50 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showOnlyDuplicates}
                      onChange={(e) => setShowOnlyDuplicates(e.target.checked)}
                      className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    <span className="text-slate-700 text-xs">Show only Duplicate UTRs / TxHashes</span>
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Removable Active Filter Chips */}
      {(secondaryFiltersCount > 0 || searchTerm.trim() !== '') && (
        <div className="flex items-center gap-1.5 flex-wrap text-xs pt-1">
          <span className="text-slate-400 text-[11px] font-medium mr-1">Active filters:</span>

          {searchTerm.trim() !== '' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
              <span>Query: &quot;{searchTerm}&quot;</span>
              <button
                onClick={() => setSearchTerm('')}
                className="text-slate-400 hover:text-slate-700 transition"
                aria-label="Remove search filter"
              >
                ✕
              </button>
            </span>
          )}

          {methodFilter !== 'ALL' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
              <span>Method: {methodFilter}</span>
              <button
                onClick={() => setMethodFilter('ALL')}
                className="text-slate-400 hover:text-slate-700 transition"
              >
                ✕
              </button>
            </span>
          )}

          {(minAmount !== '' || maxAmount !== '') && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200 font-mono">
              <span>Amount: ${minAmount || '0'} – {maxAmount ? `$${maxAmount}` : '∞'}</span>
              <button onClick={() => { setMinAmount(''); setMaxAmount(''); }} className="text-slate-400 hover:text-slate-700 transition">✕</button>
            </span>
          )}

          {(dateFrom !== '' || dateTo !== '') && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200 font-mono">
              <span>Dates: {dateFrom || '...'} → {dateTo || '...'}</span>
              <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="text-slate-400 hover:text-slate-700 transition">✕</button>
            </span>
          )}

          {showOnlyDuplicates && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-medium border border-amber-200">
              <span>Duplicate UTRs Only</span>
              <button
                onClick={() => setShowOnlyDuplicates(false)}
                className="text-amber-600 hover:text-amber-900 transition"
              >
                ✕
              </button>
            </span>
          )}

          <button
            onClick={() => {
              setSearchTerm('');
              setMethodFilter('ALL');
              setMinAmount('');
              setMaxAmount('');
              setDateFrom('');
              setDateTo('');
              setShowOnlyDuplicates(false);
            }}
            className="text-xs text-slate-500 hover:text-slate-900 underline ml-1 font-medium"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Sticky Bulk Action Command Bar */}
      {selectedDepositIds.size > 0 && (
        <div className="sticky top-2 z-20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-2.5 bg-slate-900 text-white rounded-xl shadow-lg border border-slate-800 animate-in fade-in slide-in-from-top-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 border border-amber-400/30">
              {selectedDepositIds.size} selected
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline">•</span>
            <span className="text-xs text-slate-300 hidden sm:inline">Bulk actions for selected deposits</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleBulkApprove}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5 transition shadow-xs"
            >
              <CheckCircle2 size={12} />
              <span>Batch Approve Pending</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <Download size={12} />
              <span>Export</span>
            </button>
            <button
              onClick={() => setSelectedDepositIds(new Set())}
              className="px-2.5 py-1 rounded-lg hover:bg-slate-800 text-xs text-slate-400 hover:text-white transition"
            >
              Deselect
            </button>
          </div>
        </div>
      )}

      {/* Deposits Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" role="table">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-500 uppercase text-[11px] tracking-wider font-semibold sticky top-0 z-10 select-none">
              <tr>
                {/* Selection Checkbox */}
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={paginated.length > 0 && selectedDepositIds.size === paginated.length}
                    onChange={handleSelectAllVisible}
                    aria-label="Select all visible deposits"
                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                  />
                </th>

                <th
                  onClick={() => handleSort('id')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition whitespace-nowrap min-w-[130px]"
                >
                  <div className="flex items-center gap-1">
                    <span>Transaction ID</span>
                    <ArrowUpDown size={12} className={sortBy === 'id' ? 'text-slate-900' : 'text-slate-400'} />
                  </div>
                </th>

                <th
                  onClick={() => handleSort('userName')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition whitespace-nowrap min-w-[160px]"
                >
                  <div className="flex items-center gap-1">
                    <span>Investor</span>
                    <ArrowUpDown size={12} className={sortBy === 'userName' ? 'text-slate-900' : 'text-slate-400'} />
                  </div>
                </th>

                <th
                  onClick={() => handleSort('amount')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition text-right whitespace-nowrap w-36"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Amount (USDT)</span>
                    <ArrowUpDown size={12} className={sortBy === 'amount' ? 'text-slate-900' : 'text-slate-400'} />
                  </div>
                </th>

                <th className="py-3 px-3 whitespace-nowrap w-32">Method</th>
                <th className="py-3 px-4 whitespace-nowrap min-w-[180px]">Bank UTR Ref</th>
                <th className="py-3 px-3 text-center whitespace-nowrap w-24">Slip Proof</th>
                <th
                  onClick={() => handleSort('createdAt')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition whitespace-nowrap w-36"
                >
                  <div className="flex items-center gap-1">
                    <span>Date &amp; Time</span>
                    <ArrowUpDown size={12} className={sortBy === 'createdAt' ? 'text-slate-900' : 'text-slate-400'} />
                  </div>
                </th>
                <th className="py-3 px-3 whitespace-nowrap w-28">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap w-36">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-14 text-center">
                    <div className="max-w-sm mx-auto space-y-3">
                      <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                        <ArrowDownCircle size={24} />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-slate-800">No matching deposit records</h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Try resetting your query &quot;{searchTerm || activeTab}&quot;.
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          setActiveTab('ALL');
                          setSearchTerm('');
                          setMethodFilter('ALL');
                          setMinAmount('');
                          setMaxAmount('');
                          setDateFrom('');
                          setDateTo('');
                          setShowOnlyDuplicates(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-medium text-xs hover:bg-slate-800 transition"
                      >
                        Reset Filters
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                paginated.map((d) => {
                  const refUtr = (d.referenceUtr || '').trim();
                  const isDuplicate = refUtr && duplicateUtrMap[refUtr] > 1;
                  const isCrypto =
                    d.method?.toLowerCase().includes('usdt') ||
                    d.method?.toLowerCase().includes('trc') ||
                    d.method?.toLowerCase().includes('bep');
                  const isSelected = selectedDepositIds.has(d.id);
                  const rowPadding = density === 'compact' ? 'py-2 px-3' : 'py-3 px-4';

                  return (
                    <tr
                      key={d.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isSelected ? 'bg-amber-50/30' : ''
                      }`}
                    >
                      {/* Selection Checkbox */}
                      <td className={`${rowPadding} text-center`} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => handleToggleSelectRow(e, d.id)}
                          aria-label={`Select ${d.id}`}
                          className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                        />
                      </td>

                      {/* Transaction ID */}
                      <td className={`${rowPadding} font-mono font-medium text-slate-700 select-all`}>
                        {d.id}
                      </td>

                      {/* Investor Name */}
                      <td className={`${rowPadding} font-semibold text-slate-900 truncate max-w-[180px]`}>
                        {d.userName}
                      </td>

                      {/* Amount */}
                      <td className={`${rowPadding} font-mono font-semibold text-slate-900 text-right tabular-nums`}>
                        {formatUSDT(d.amount, false)}
                      </td>

                      {/* Payment Method */}
                      <td className={`${rowPadding} whitespace-nowrap`}>
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          {d.method}
                        </span>
                      </td>

                      {/* UTR / TxHash */}
                      <td className={`${rowPadding} whitespace-nowrap`}>
                        <div className="flex items-center gap-1.5 font-mono text-[11px]">
                          <span className="bg-slate-50 px-2 py-0.5 rounded text-slate-800 border border-slate-200 font-semibold select-all">
                            {d.referenceUtr || 'N/A'}
                          </span>
                          {d.referenceUtr && (
                            <button
                              onClick={(e) => handleCopyUtr(e, d.referenceUtr)}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                              title={copiedUtr === d.referenceUtr ? 'Copied UTR!' : 'Copy UTR / TxHash'}
                            >
                              {copiedUtr === d.referenceUtr ? (
                                <Check size={12} className="text-emerald-600" />
                              ) : (
                                <Copy size={12} />
                              )}
                            </button>
                          )}
                          {isCrypto && d.referenceUtr && (
                            <a
                              href={
                                String(d.method || '').toLowerCase().includes('bep')
                                  ? `https://bscscan.com/tx/${d.referenceUtr}`
                                  : `https://tronscan.org/#/transaction/${d.referenceUtr}`
                              }
                              target="_blank"
                              rel="noreferrer"
                              className="p-1 rounded text-blue-600 hover:text-blue-800 hover:bg-blue-50 transition"
                              title={
                                String(d.method || '').toLowerCase().includes('bep')
                                  ? 'Verify on BscScan'
                                  : 'Verify on TronScan'
                              }
                            >
                              <ExternalLink size={12} />
                            </a>
                          )}
                          {isDuplicate && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 ml-1">
                              <AlertTriangle size={10} className="text-amber-600" /> Dup
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Slip Proof */}
                      <td className={`${rowPadding} text-center`}>
                        {d.receiptUrl ? (
                          <button
                            onClick={() => setPreviewImage(d.receiptUrl)}
                            className="px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-medium transition inline-flex items-center gap-1 border border-blue-200"
                          >
                            <ImageIcon size={12} /> Slip
                          </button>
                        ) : (
                          <span className="text-slate-400 text-[11px]">No Slip</span>
                        )}
                      </td>

                      {/* Date & Time */}
                      <td className={`${rowPadding} text-slate-500 font-mono text-[11px] whitespace-nowrap`}>
                        {d.createdAt}
                      </td>

                      {/* Status ("Silence is clean" rule) */}
                      <td className={`${rowPadding} whitespace-nowrap`}>
                        {d.status === 'approved' ? (
                          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Approved</span>
                          </div>
                        ) : d.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                            <Clock size={11} className="text-amber-600" /> Pending Review
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                            <X size={11} className="text-rose-600" /> Rejected
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className={`${rowPadding} text-right whitespace-nowrap w-36`} onClick={(e) => e.stopPropagation()}>
                        {d.status === 'pending' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={processingId === d.id}
                              onClick={async () => {
                                setProcessingId(d.id);
                                setActionFeedback(null);
                                const res = await approveDeposit(d.id);
                                setProcessingId(null);
                                setActionFeedback({
                                  type: res?.success ? 'success' : 'error',
                                  text: res?.success
                                    ? `Deposit ${d.id} approved cleanly.`
                                    : res?.error || 'Could not approve deposit.',
                                });
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium text-xs flex items-center gap-1 shadow-xs transition"
                              title="Confirm Deposit & Credit Wallet"
                            >
                              <Check size={12} /> {processingId === d.id ? '...' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              disabled={processingId === d.id}
                              onClick={async () => {
                                setProcessingId(d.id);
                                setActionFeedback(null);
                                const res = await rejectDeposit(d.id, 'Invalid UTR reference');
                                setProcessingId(null);
                                setActionFeedback({
                                  type: res?.success ? 'success' : 'error',
                                  text: res?.success
                                    ? `Deposit ${d.id} rejected.`
                                    : res?.error || 'Could not reject deposit.',
                                });
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 font-medium text-xs border border-rose-200 transition flex items-center gap-1"
                              title="Reject Deposit"
                            >
                              <X size={12} /> Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs font-mono">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar - Single Result Counter */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-3">
            <span>
              Showing <strong className="text-slate-900 font-mono">{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1}</strong> to{' '}
              <strong className="text-slate-900 font-mono">{Math.min(currentPage * pageSize, totalItems)}</strong> of{' '}
              <strong className="text-slate-900 font-mono">{totalItems}</strong> entries
            </span>

            <div className="flex items-center gap-1 ml-2">
              <label htmlFor="admin-deposits-page-size" className="text-slate-500">Rows:</label>
              <select
                id="admin-deposits-page-size"
                name="depositsPageSize"
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800"
              >
                <option value={5}>5 per page</option>
                <option value={10}>10 per page</option>
                <option value={25}>25 per page</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition flex items-center gap-1"
            >
              <ChevronLeft size={13} /> Previous
            </button>
            <span className="px-3 py-1.5 font-bold text-slate-900 font-mono">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition flex items-center gap-1"
            >
              Next <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Slip Preview Modal */}
      {previewImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base font-['Space_Grotesk']">Payment Screenshot Slip Proof</h3>
              <button
                onClick={() => setPreviewImage(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center max-h-96">
              <img src={previewImage} alt="Payment Slip" className="object-contain w-full h-full" />
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setPreviewImage(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 13.1 Bank Statement Automated UTR Reconciliation Modal */}
      {showReconcileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-2xl w-full space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center font-bold">
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base font-['Space_Grotesk']">
                    Automated Bank Statement &amp; UTR Reconciliation Desk
                  </h3>
                  <p className="text-xs text-slate-500">
                    Paste raw statement export or CSV text to auto-match pending deposits
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowReconcileModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-deposits-statement" className="text-xs font-bold text-slate-700">Paste Bank Statement Export Text:</label>
              <textarea
                id="admin-deposits-statement"
                name="bankStatementText"
                rows={5}
                value={bankStatementText}
                onChange={(e) => setBankStatementText(e.target.value)}
                placeholder="e.g. 24-Nov-2026 UPI/432891048192/CR/500.00/Karan ... OR raw CSV rows"
                className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleRunReconcile}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-xs transition flex items-center gap-1.5"
                >
                  <RefreshCw size={14} /> Scan &amp; Cross-Reference UTRs
                </button>
              </div>
            </div>

            {reconcileStats && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">
                    Scanned <strong>{reconcileStats.totalScannedPending}</strong> pending deposit records:
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 font-bold text-xs">
                    {reconcileStats.matchedCount} Exact Matches Found
                  </span>
                </div>

                {reconcileMatches.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {reconcileMatches.map((m) => (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-xl bg-white border border-emerald-200 flex items-center justify-between text-xs shadow-2xs"
                      >
                        <div>
                          <strong className="text-slate-900">{m.userName}</strong>
                          <span className="text-slate-500 font-mono ml-2">UTR: {m.referenceUtr}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <strong className="font-mono text-emerald-700">{formatUSDT(m.amount)}</strong>
                          <span className="text-emerald-600 font-bold text-[10px]">VERIFIED MATCH</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 text-center py-2">
                    No matching UTR references found in the pasted statement text.
                  </p>
                )}

                {reconcileMatches.length > 0 && (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                    <span className="text-xs text-slate-700 font-bold">
                      Total Creditable: {formatUSDT(reconcileStats.totalMatchedUSDT)}
                    </span>
                    <button
                      type="button"
                      onClick={handleApproveAllMatched}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5"
                    >
                      <CheckCircle2 size={14} /> 1-Click Approve All {reconcileMatches.length} Matches
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
