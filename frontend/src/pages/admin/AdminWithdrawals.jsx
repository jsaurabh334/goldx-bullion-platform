import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import {
  ArrowUpCircle,
  Check,
  X,
  Search,
  Building,
  QrCode,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  CheckSquare,
  Square,
  Layers,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  FileText,
  Printer,
  ShieldCheck,
  Sliders,
  Filter,
  Coins,
} from 'lucide-react';

const getWithdrawalDestination = (w) => {
  const m = String(w?.method || '');
  const lower = m.toLowerCase();
  const isCrypto = lower.includes('usdt') || lower.includes('bep') || lower.includes('trc');
  const isUpi = lower.includes('upi') || Boolean(w?.upiId || w?.bankDetails?.upiId);
  if (isCrypto) {
    return {
      kind: 'crypto',
      label: m || 'USDT Crypto',
      account: w?.accountNo || w?.bankDetails?.accountNumber || '—',
    };
  }
  if (isUpi) {
    return {
      kind: 'upi',
      label: m || 'UPI VPA',
      account: w?.upiId || w?.bankDetails?.upiId || w?.accountNo || '—',
    };
  }
  return {
    kind: 'bank',
    label: w?.bankName || w?.bankDetails?.bankName || m || 'Bank Transfer',
    account: w?.accountNo || w?.bankDetails?.accountNumber || '—',
  };
};

export const AdminWithdrawals = () => {
  const { withdrawals, approveWithdrawal, rejectWithdrawal } = useApp();
  
  // Presets & Filter states
  const [activeTab, setActiveTab] = useState('ALL'); // 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'HIGH_VALUE'
  const [methodFilter, setMethodFilter] = useState('ALL'); // 'ALL' | 'BANK' | 'UPI' | 'CRYPTO'
  const [walletSourceFilter, setWalletSourceFilter] = useState('ALL'); // 'ALL' | 'earnings' | 'fd'
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilterPopover, setShowFilterPopover] = useState(false);
  const filterPopoverRef = useRef(null);
  const searchInputRef = useRef(null);

  const [utrInput, setUtrInput] = useState({});
  const [selectedPayoutIds, setSelectedPayoutIds] = useState([]);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchRefInput, setBatchRefInput] = useState('');
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [sortBy, setSortBy] = useState('amount');
  const [sortOrder, setSortOrder] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [actionMessage, setActionMessage] = useState('');
  const [selectedVoucher, setSelectedVoucher] = useState(null);
  const [density, setDensity] = useState(() => localStorage.getItem('goldfx_withdrawals_density') || 'comfortable');

  // Keyboard shortcut listener (Cmd+K / / for search, Esc to deselect)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setSelectedPayoutIds([]);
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
    localStorage.setItem('goldfx_withdrawals_density', next);
  };

  const secondaryFiltersCount = useMemo(() => {
    let count = 0;
    if (methodFilter !== 'ALL') count++;
    if (walletSourceFilter !== 'ALL') count++;
    if (minAmount !== '' || maxAmount !== '') count++;
    if (dateFrom !== '' || dateTo !== '') count++;
    return count;
  }, [methodFilter, walletSourceFilter, minAmount, maxAmount, dateFrom, dateTo]);

  // Counts for top preset tabs
  const tabCounts = useMemo(() => {
    const list = withdrawals || [];
    return {
      all: list.length,
      pending: list.filter((w) => w.status === 'pending').length,
      approved: list.filter((w) => w.status === 'approved').length,
      rejected: list.filter((w) => w.status === 'rejected').length,
      highValue: list.filter((w) => Number(w.amount || 0) >= 1000).length,
    };
  }, [withdrawals]);

  const filteredAndSorted = useMemo(() => {
    const minNum = minAmount !== '' ? Number(minAmount) : null;
    const maxNum = maxAmount !== '' ? Number(maxAmount) : null;

    let list = (withdrawals || []).filter((w) => {
      // Tab filter
      let matchesTab = true;
      if (activeTab === 'PENDING') matchesTab = w.status === 'pending';
      else if (activeTab === 'APPROVED') matchesTab = w.status === 'approved';
      else if (activeTab === 'REJECTED') matchesTab = w.status === 'rejected';
      else if (activeTab === 'HIGH_VALUE') matchesTab = Number(w.amount || 0) >= 1000;

      // Method filter
      const dest = getWithdrawalDestination(w);
      let matchesMethod = true;
      if (methodFilter === 'BANK') matchesMethod = dest.kind === 'bank';
      else if (methodFilter === 'UPI') matchesMethod = dest.kind === 'upi';
      else if (methodFilter === 'CRYPTO') matchesMethod = dest.kind === 'crypto';

      // Wallet Source filter
      const src = String(w.sourceWallet || 'earnings').toLowerCase();
      const matchesSource = walletSourceFilter === 'ALL' || src === walletSourceFilter;

      // Amount range
      const amt = Number(w.amount || 0);
      const matchesMin = minNum === null || Number.isNaN(minNum) || amt >= minNum;
      const matchesMax = maxNum === null || Number.isNaN(maxNum) || amt <= maxNum;

      // Date range
      const created = String(w.createdAt || '').slice(0, 10);
      const matchesFrom = !dateFrom || (created && created >= dateFrom);
      const matchesTo = !dateTo || (created && created <= dateTo);

      // Search query
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        w.userName?.toLowerCase().includes(q) ||
        w.id?.toLowerCase().includes(q) ||
        w.utr?.toLowerCase().includes(q) ||
        w.method?.toLowerCase().includes(q) ||
        dest.label.toLowerCase().includes(q) ||
        dest.account.toLowerCase().includes(q) ||
        w.ifsc?.toLowerCase().includes(q);

      return matchesTab && matchesMethod && matchesSource && matchesMin && matchesMax && matchesFrom && matchesTo && matchesSearch;
    });

    list.sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];

      if (sortBy === 'amount' || sortBy === 'netAmount' || sortBy === 'fee') {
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
  }, [withdrawals, activeTab, methodFilter, walletSourceFilter, minAmount, maxAmount, dateFrom, dateTo, searchTerm, sortBy, sortOrder]);

  const totalItems = filteredAndSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, currentPage, pageSize]);

  const selectedPayoutsList = useMemo(
    () => (withdrawals || []).filter((w) => selectedPayoutIds.includes(w.id)),
    [withdrawals, selectedPayoutIds]
  );

  const selectedTotalNet = useMemo(
    () => selectedPayoutsList.reduce((sum, w) => sum + Number(w.netAmount || Math.round(w.amount * 0.95) || 0), 0),
    [selectedPayoutsList]
  );

  const handleToggleSelectAllPending = () => {
    const visiblePendingIds = paginated.filter((w) => w.status === 'pending').map((w) => w.id);
    const allSelected = visiblePendingIds.length > 0 && visiblePendingIds.every((id) => selectedPayoutIds.includes(id));
    if (allSelected) {
      setSelectedPayoutIds((prev) => prev.filter((id) => !visiblePendingIds.includes(id)));
    } else {
      setSelectedPayoutIds((prev) => Array.from(new Set([...prev, ...visiblePendingIds])));
    }
  };

  const handleToggleSelectRow = (id) => {
    setSelectedPayoutIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleOpenBatchModal = () => {
    const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    setBatchRefInput(`BATCH-PAY-${datePrefix}-${rand}`);
    setShowBatchModal(true);
  };

  const handleExecuteBatchApprove = async () => {
    if (!batchRefInput.trim() || selectedPayoutIds.length === 0) return;
    setIsProcessingBatch(true);
    let successCount = 0;
    for (let i = 0; i < selectedPayoutIds.length; i++) {
      const pId = selectedPayoutIds[i];
      const seqRef = `${batchRefInput.trim()}-${String(i + 1).padStart(2, '0')}`;
      const res = await approveWithdrawal(pId, seqRef);
      if (res?.success) successCount++;
    }
    setIsProcessingBatch(false);
    setShowBatchModal(false);
    setSelectedPayoutIds([]);
    setActionMessage(`Batch payout execution complete: ${successCount} withdrawal(s) approved and disbursed.`);
    setTimeout(() => setActionMessage(''), 5000);
  };

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'amount' || field === 'netAmount' ? 'desc' : 'asc');
    }
  };

  const [processingId, setProcessingId] = useState(null);

  const handleApproveWithUtr = async (id, beneficiary) => {
    const enteredUtr = (utrInput[id] || '').trim();
    if (!enteredUtr) {
      setActionMessage(`Enter a TxHash or reference UTR before approving ${beneficiary}'s payout.`);
      return;
    }
    setActionMessage('');
    setProcessingId(id);
    const result = await approveWithdrawal(id, enteredUtr);
    setProcessingId(null);
    setActionMessage(
      result?.success
        ? `Payout approved for ${beneficiary}.`
        : result?.error || 'Could not approve this payout.'
    );
    setTimeout(() => setActionMessage(''), 4000);
  };

  const handleRejectWithdrawal = async (id, beneficiary) => {
    setActionMessage('');
    setProcessingId(id);
    const result = await rejectWithdrawal(id, 'Bank details mismatch');
    setProcessingId(null);
    setActionMessage(
      result?.success
        ? `Withdrawal ${id} for ${beneficiary} rejected & refunded cleanly.`
        : result?.error || 'Could not reject this withdrawal.'
    );
    setTimeout(() => setActionMessage(''), 4000);
  };

  const handleExportCSV = () => {
    const headers = ['Payout ID', 'Beneficiary', 'Role', 'Gross Amount (USDT)', 'Fee (USDT)', 'Net Payout (USDT)', 'Destination', 'UTR / TxHash', 'Status'];
    const rows = filteredAndSorted.map((w) => {
      const dest = getWithdrawalDestination(w);
      return [
        w.id,
        `"${String(w.userName || '').replaceAll('"', '""')}"`,
        w.userRole || 'agent',
        w.amount,
        w.fee || Math.round(w.amount * 0.05),
        w.netAmount || Math.round(w.amount * 0.95),
        `"${dest.label} - ${dest.account}"`,
        w.utr || '',
        w.status,
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `goldfx_withdrawals_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const clearAllFilters = () => {
    setActiveTab('ALL');
    setMethodFilter('ALL');
    setWalletSourceFilter('ALL');
    setMinAmount('');
    setMaxAmount('');
    setDateFrom('');
    setDateTo('');
    setSearchTerm('');
    setCurrentPage(1);
  };

  return (
    <div className="space-y-4">
      {/* 1. Header with title and primary actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Withdrawal Queue
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Authorize Bank/UPI payouts with automatic 5% TDS deduction
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-xs transition flex items-center gap-1.5"
          >
            <Download size={14} strokeWidth={1.75} /> Export CSV
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="px-4 py-3 rounded-2xl bg-blue-50 border border-blue-200 text-xs sm:text-sm text-blue-900 font-medium flex items-center justify-between animate-in fade-in">
          <span>{actionMessage}</span>
          <button onClick={() => setActionMessage('')} className="text-blue-500 hover:text-blue-700 text-xs">Dismiss</button>
        </div>
      )}

      {/* 2. Linear-Style Underline Segment Tabs (Saved Views) */}
      <div className="flex items-center gap-1 sm:gap-2 border-b border-slate-200 text-xs sm:text-sm overflow-x-auto scrollbar-none pb-0 -mb-1 select-none segment-tabs-adaptive">
        {[
          { key: 'ALL', label: 'All Payouts', count: tabCounts.all },
          { key: 'PENDING', label: 'Pending Review', count: tabCounts.pending, alert: tabCounts.pending > 0 },
          { key: 'APPROVED', label: 'Approved & Paid', count: tabCounts.approved },
          { key: 'REJECTED', label: 'Rejected', count: tabCounts.rejected },
          { key: 'HIGH_VALUE', label: 'High Value (≥1k USDT)', count: tabCounts.highValue },
        ].map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => {
                setActiveTab(tab.key);
                setCurrentPage(1);
              }}
              className={`flex items-center gap-2 px-3 sm:px-4 py-2.5 font-medium whitespace-nowrap transition border-b-2 -mb-px ${
                isActive
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full font-mono ${
                  tab.alert
                    ? 'bg-amber-100 text-amber-900 font-bold'
                    : isActive
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Unified Toolbar: Search + Filters Popover + Density Toggle */}
      <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
        {/* Search Input with ⌘K Badge */}
        <div className="relative flex-1 min-w-[220px] max-w-md search-bar-fluid">
          <label htmlFor="admin-withdrawals-search" className="sr-only">Search withdrawals</label>
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true" />
          <input
            id="admin-withdrawals-search"
            name="withdrawalsSearch"
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by beneficiary, payout ID, or bank account..."
            aria-label="Search by beneficiary, payout ID, or bank account"
            className="w-full pl-9 pr-14 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition"
          />
          {searchTerm ? (
            <button
              onClick={() => {
                setSearchTerm('');
                setCurrentPage(1);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={14} />
            </button>
          ) : (
            <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white border border-slate-200 rounded">
              ⌘K
            </kbd>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Filters Popover Trigger */}
          <div className="relative" ref={filterPopoverRef}>
            <button
              onClick={() => setShowFilterPopover(!showFilterPopover)}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition ${
                secondaryFiltersCount > 0
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Filter size={13} />
              <span>Filters</span>
              {secondaryFiltersCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 font-mono text-[10px] flex items-center justify-center font-bold">
                  {secondaryFiltersCount}
                </span>
              )}
            </button>

            {/* Filter Popover Dropdown */}
            {showFilterPopover && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl border border-slate-200 shadow-xl p-4 z-30 space-y-3.5 animate-in fade-in">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-900 font-['Space_Grotesk']">Refine Withdrawals</span>
                  <button
                    onClick={() => {
                      setMethodFilter('ALL');
                      setWalletSourceFilter('ALL');
                      setMinAmount('');
                      setMaxAmount('');
                      setDateFrom('');
                      setDateTo('');
                      setCurrentPage(1);
                    }}
                    className="text-[11px] font-semibold text-amber-700 hover:text-amber-900"
                  >
                    Reset
                  </button>
                </div>

                {/* Method Filter */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    Payout Channel
                  </label>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl">
                    {[
                      { key: 'ALL', label: 'All' },
                      { key: 'CRYPTO', label: 'USDT' },
                      { key: 'BANK', label: 'Bank' },
                      { key: 'UPI', label: 'UPI' },
                    ].map((m) => (
                      <button
                        key={m.key}
                        onClick={() => {
                          setMethodFilter(m.key);
                          setCurrentPage(1);
                        }}
                        className={`py-1 text-xs font-medium rounded-lg transition ${
                          methodFilter === m.key
                            ? 'bg-white text-slate-900 shadow-xs font-semibold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Source Wallet Filter */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    Source Wallet
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                    {[
                      { key: 'ALL', label: 'All' },
                      { key: 'fd', label: 'FD Wallet' },
                      { key: 'earnings', label: 'Earnings' },
                    ].map((src) => (
                      <button
                        key={src.key}
                        onClick={() => {
                          setWalletSourceFilter(src.key);
                          setCurrentPage(1);
                        }}
                        className={`py-1 text-xs font-medium rounded-lg transition ${
                          walletSourceFilter === src.key
                            ? 'bg-white text-slate-900 shadow-xs font-semibold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {src.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Min Amount ($)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="10"
                      value={minAmount}
                      onChange={(e) => { setMinAmount(e.target.value); setCurrentPage(1); }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Max Amount ($)</label>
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
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">From Date</label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => { setDateFrom(e.target.value); setCurrentPage(1); }}
                      className="w-full px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">To Date</label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => { setDateTo(e.target.value); setCurrentPage(1); }}
                      className="w-full px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex justify-end">
                  <button
                    onClick={() => setShowFilterPopover(false)}
                    className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Density Toggle */}
          <button
            onClick={handleToggleDensity}
            title={`Switch to ${density === 'comfortable' ? 'compact' : 'comfortable'} view`}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition"
          >
            <Sliders size={14} className={density === 'compact' ? 'rotate-90 text-amber-600 transition-transform' : 'transition-transform'} />
          </button>
        </div>
      </div>

      {/* 4. Removable Filter Chips Bar */}
      {(secondaryFiltersCount > 0 || activeTab !== 'ALL' || searchTerm) && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400 text-[11px] font-medium mr-1">Active:</span>

          {activeTab !== 'ALL' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200">
              View: {activeTab}
              <button onClick={() => setActiveTab('ALL')} className="hover:text-rose-600">
                <X size={12} />
              </button>
            </span>
          )}

          {methodFilter !== 'ALL' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200">
              Channel: {methodFilter}
              <button onClick={() => setMethodFilter('ALL')} className="hover:text-rose-600">
                <X size={12} />
              </button>
            </span>
          )}

          {walletSourceFilter !== 'ALL' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-medium border border-emerald-200">
              Wallet: {walletSourceFilter === 'fd' ? 'FD Wallet' : 'Earnings'}
              <button onClick={() => setWalletSourceFilter('ALL')} className="hover:text-rose-600">
                <X size={12} />
              </button>
            </span>
          )}

          {(minAmount !== '' || maxAmount !== '') && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200 font-mono">
              Amount: ${minAmount || '0'} – {maxAmount ? `$${maxAmount}` : '∞'}
              <button onClick={() => { setMinAmount(''); setMaxAmount(''); }} className="hover:text-rose-600">
                <X size={12} />
              </button>
            </span>
          )}

          {(dateFrom !== '' || dateTo !== '') && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200 font-mono">
              Dates: {dateFrom || '...'} → {dateTo || '...'}
              <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="hover:text-rose-600">
                <X size={12} />
              </button>
            </span>
          )}

          {searchTerm && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200">
              Query: &quot;{searchTerm}&quot;
              <button onClick={() => setSearchTerm('')} className="hover:text-rose-600">
                <X size={12} />
              </button>
            </span>
          )}

          <button
            onClick={clearAllFilters}
            className="text-[11px] text-amber-700 hover:text-amber-800 font-semibold ml-1 underline decoration-dotted"
          >
            Clear all
          </button>
        </div>
      )}

      {/* 5. Sticky Top Bulk Action Bar */}
      {selectedPayoutIds.length > 0 && (
        <div className="sticky top-2 z-20 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-lg border border-slate-800 flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-bold font-mono text-xs flex items-center justify-center">
              {selectedPayoutIds.length}
            </span>
            <span className="font-medium text-slate-200">selected</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-300 font-mono text-xs">
              Net: <strong className="text-emerald-400 font-semibold">{formatUSDT(selectedTotalNet)}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenBatchModal}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs shadow-xs transition flex items-center gap-1.5"
            >
              <Check size={13} /> Batch Authorize ({selectedPayoutIds.length})
            </button>
            <button
              onClick={() => setSelectedPayoutIds([])}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition"
            >
              Deselect
            </button>
          </div>
        </div>
      )}

      {/* 6. Main Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto max-h-[70vh]" tabIndex={0} role="region" aria-label="Withdrawal Queue">
          <table className="w-full text-left text-xs min-w-[950px] border-collapse tabular-nums">
            <thead className="bg-slate-50/90 backdrop-blur-xs border-b border-slate-200 text-slate-600 uppercase text-[11px] tracking-wider font-semibold sticky top-0 z-10 select-none">
              <tr>
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    id="admin-withdrawals-select-all"
                    name="selectAllPending"
                    type="checkbox"
                    aria-label="Select or deselect all pending withdrawals on this page"
                    checked={
                      paginated.filter((w) => w.status === 'pending').length > 0 &&
                      paginated
                        .filter((w) => w.status === 'pending')
                        .every((w) => selectedPayoutIds.includes(w.id))
                    }
                    onChange={handleToggleSelectAllPending}
                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                    title="Select/Deselect all pending on this page"
                  />
                </th>
                <th
                  onClick={() => handleSort('id')}
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Payout ID</span>
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('userName')}
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Beneficiary</span>
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('amount')}
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition select-none text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Requested</span>
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-3 text-right">TDS (5%)</th>
                <th
                  onClick={() => handleSort('netAmount')}
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition select-none text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Net Payout</span>
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-3">Destination</th>
                <th className="py-3 px-3">Ref UTR / TxHash</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-500 text-xs sm:text-sm">
                    No withdrawal requests match your filter.
                  </td>
                </tr>
              ) : (
                paginated.map((w) => {
                  const isSelected = selectedPayoutIds.includes(w.id);
                  const isPending = w.status === 'pending';
                  const isApproved = w.status === 'approved';
                  const cellPadding = density === 'compact' ? 'py-2 px-3' : 'py-3.5 px-3';
                  const dest = getWithdrawalDestination(w);

                  return (
                    <tr
                      key={w.id}
                      className={`hover:bg-slate-50/70 transition ${
                        isSelected ? 'bg-amber-50/40' : ''
                      }`}
                    >
                      <td className={`${cellPadding} text-center`}>
                        {isPending ? (
                          <input
                            id={`select-payout-${w.id}`}
                            name={`selectPayout_${w.id}`}
                            aria-label={`Select payout ${w.id}`}
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectRow(w.id)}
                            className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                          />
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>
                      <td className={`${cellPadding} font-mono font-medium text-slate-800 text-xs`}>
                        {w.id}
                      </td>
                      <td className={cellPadding}>
                        <div className="font-semibold text-slate-900 text-xs sm:text-sm">{w.userName}</div>
                        <span className="text-[10px] text-slate-500 font-mono uppercase">{w.userRole || 'User'}</span>
                      </td>
                      <td className={`${cellPadding} font-medium text-slate-700 font-mono text-right tabular-nums text-xs sm:text-sm`}>
                        {formatUSDT(w.amount)}
                      </td>
                      <td className={`${cellPadding} font-mono text-rose-600 font-medium text-right tabular-nums text-xs`}>
                        -{formatUSDT(w.fee || Math.round(w.amount * 0.05))}
                      </td>
                      <td className={`${cellPadding} font-bold text-emerald-800 font-mono text-right tabular-nums text-xs sm:text-sm`}>
                        {formatUSDT(w.netAmount || Math.round(w.amount * 0.95))}
                      </td>
                      <td className={cellPadding}>
                        <div className="font-medium text-slate-800 text-xs flex items-center gap-1.5">
                          {dest.kind === 'crypto' ? (
                            <Coins size={13} className="text-amber-600 shrink-0" />
                          ) : dest.kind === 'upi' ? (
                            <QrCode size={13} className="text-purple-600 shrink-0" />
                          ) : (
                            <Building size={13} className="text-slate-500 shrink-0" />
                          )}
                          <span>{dest.label}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono truncate max-w-[180px]" title={dest.account}>
                          {dest.account}
                        </div>
                      </td>
                      <td className={cellPadding}>
                        {isPending ? (
                          <input
                            id={`payout-utr-${w.id}`}
                            name={`utr_${w.id}`}
                            aria-label={`Bank reference UTR for payout ${w.id}`}
                            type="text"
                            placeholder="e.g. CMS-982104"
                            value={utrInput[w.id] || ''}
                            onChange={(e) => setUtrInput({ ...utrInput, [w.id]: e.target.value })}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-mono w-28 sm:w-32 focus:border-slate-900 focus:outline-none"
                          />
                        ) : (
                          <span className="font-mono text-xs font-medium text-slate-700">{w.utr || 'DISPATCHED'}</span>
                        )}
                      </td>
                      <td className={cellPadding}>
                        {/* Silence is clean: quiet green dot for normal approved state, prominent chips for pending/rejected */}
                        {isApproved ? (
                          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            <span>Disbursed</span>
                          </div>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            Pending Review
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            Rejected
                          </span>
                        )}
                      </td>
                      <td className={`${cellPadding} text-right`}>
                        {isPending ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={processingId === w.id}
                              onClick={() => handleApproveWithUtr(w.id, w.userName || 'this member')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-1 shadow-xs transition"
                              title="Dispatch Payout"
                            >
                              <Check size={12} /> {processingId === w.id ? '...' : 'Dispatch'}
                            </button>
                            <button
                              type="button"
                              disabled={processingId === w.id}
                              onClick={() => handleRejectWithdrawal(w.id, w.userName || 'this member')}
                              className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 font-semibold text-xs border border-rose-200 transition flex items-center gap-1"
                              title="Reject"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setSelectedVoucher(w)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition inline-flex items-center gap-1"
                              title="View / Print Official Settlement Receipt"
                            >
                              <FileText size={12} className="text-amber-600" /> Voucher
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 7. Single Unified Result Counter & Pagination */}
        <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-slate-600">
          <div className="flex items-center gap-2.5">
            <span>
              Showing <span className="font-semibold text-slate-900">{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> to{' '}
              <span className="font-semibold text-slate-900">{Math.min(currentPage * pageSize, totalItems)}</span> of{' '}
              <span className="font-semibold text-slate-900">{totalItems}</span> entries
            </span>

            <label htmlFor="admin-withdrawals-page-size" className="sr-only">Rows per page</label>
            <select
              id="admin-withdrawals-page-size"
              name="withdrawalsPageSize"
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition flex items-center gap-1"
            >
              <ChevronLeft size={13} /> Prev
            </button>
            <span className="px-2.5 py-1 text-xs font-bold text-slate-900">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition flex items-center gap-1"
            >
              Next <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Batch Approval Modal */}
      {showBatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center font-bold">
                  <DollarSign size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                    Confirm Batch Payout Approval
                  </h3>
                  <p className="text-xs text-slate-500">
                    Executing payouts for {selectedPayoutIds.length} verified beneficiary accounts
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowBatchModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Selected Transactions:</span>
                <strong className="text-slate-900 font-bold">{selectedPayoutIds.length}</strong>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Total Net Disbursement:</span>
                <strong className="font-mono text-emerald-700 text-sm font-bold">
                  {formatUSDT(selectedTotalNet)}
                </strong>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-withdrawals-batch-ref" className="block text-xs font-semibold text-slate-700">
                Master Banking Batch Reference (UTR / IMPS Batch ID) *
              </label>
              <input
                id="admin-withdrawals-batch-ref"
                name="batchRef"
                type="text"
                value={batchRefInput}
                onChange={(e) => setBatchRefInput(e.target.value)}
                placeholder="e.g. CMS-AXIS-BATCH-8902"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
              />
              <p className="text-[11px] text-slate-400">
                Each withdrawal will be stamped with this batch reference with sequential suffix.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteBatchApprove}
                disabled={isProcessingBatch || !batchRefInput.trim()}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition disabled:opacity-50 flex items-center gap-1.5"
              >
                {isProcessingBatch ? (
                  'Disbursing Batch...'
                ) : (
                  <>
                    <CheckCircle2 size={14} /> Authorize & Disburse All
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settlement Receipt Generator Modal */}
      {selectedVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center font-bold">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base font-['Space_Grotesk']">
                    Official Treasury Settlement Voucher
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">
                    VOUCHER ID: GX-SETTLE-{selectedVoucher.id}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedVoucher(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {/* Voucher Body (High-Trust Seal Design) */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 font-sans text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500 uppercase tracking-wider font-bold text-[10px]">Beneficiary Name</span>
                <strong className="text-slate-900 text-sm">{selectedVoucher.userName}</strong>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500">Gross Withdrawal Amount</span>
                <span className="font-mono text-slate-900 font-bold">{formatUSDT(selectedVoucher.amount)}</span>
              </div>

              <div className="flex items-center justify-between text-rose-600">
                <span>Statutory 5% TDS Withheld</span>
                <span className="font-mono font-bold">
                  -{formatUSDT(selectedVoucher.fee || Math.round(selectedVoucher.amount * 0.05))}
                </span>
              </div>

              <div className="flex items-center justify-between text-sm font-bold border-t border-slate-200 pt-2 text-emerald-800">
                <span>Net Disbursed to Bank</span>
                <span className="font-mono text-base font-black">
                  {formatUSDT(selectedVoucher.netAmount || Math.round(selectedVoucher.amount * 0.95))}
                </span>
              </div>

              <div className="pt-2 border-t border-slate-200/80 space-y-1 font-mono text-[11px] text-slate-600">
                <div>Reference UTR / TxHash: <strong>{selectedVoucher.utr || 'CMS-SETTLED-DIRECT'}</strong></div>
                <div>Destination: {(() => { const d = getWithdrawalDestination(selectedVoucher); return `${d.label} • ${d.account}`; })()}</div>
                <div>Timestamp: {selectedVoucher.createdAt || '—'} • Institutional FX Treasury Core</div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <span className="text-[10px] text-slate-400 font-mono">NSDL TRACES &amp; PMLA Compliant</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs flex items-center gap-1.5 transition"
                >
                  <Printer size={14} /> Print Voucher
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedVoucher(null)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
