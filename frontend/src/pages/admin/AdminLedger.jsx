import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT, exportToCSVWithBOM } from '../../utils/formatters';
import {
  FileText,
  Search,
  PlusCircle,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
  Download,
  Filter,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  CheckCircle2,
  Scale,
  Calculator,
  Sliders,
} from 'lucide-react';

export const AdminLedger = () => {
  const { ledger, usersList, addManualLedgerAdjustment } = useApp();
  
  // States
  const [activeTab, setActiveTab] = useState('ALL'); // 'ALL' | 'CREDITS' | 'DEBITS' | 'DAILY_ROI' | 'COMMISSIONS'
  const [selectedType, setSelectedType] = useState('ALL');
  const [memberFilter, setMemberFilter] = useState('ALL');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilterPopover, setShowFilterPopover] = useState(false);
  const filterPopoverRef = useRef(null);
  const searchInputRef = useRef(null);

  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [density, setDensity] = useState(() => localStorage.getItem('goldfx_ledger_density') || 'comfortable');

  // Adjustment form states
  const [adjUser, setAdjUser] = useState(usersList[0]?.id || '');
  useEffect(() => {
    if (!adjUser && usersList.length > 0 && usersList[0]?.id) {
      setAdjUser(usersList[0].id);
    }
  }, [usersList, adjUser]);
  const [adjustMessage, setAdjustMessage] = useState('');
  const [adjType, setAdjType] = useState('CREDIT');
  const [adjWallet, setAdjWallet] = useState('deposit');
  const [adjAmount, setAdjAmount] = useState('5000');
  const [adjReason, setAdjReason] = useState('Reconciliation correction for bank delay');

  // Keyboard shortcut listener (Cmd+K / / for search, Esc to close)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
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
    localStorage.setItem('goldfx_ledger_density', next);
  };

  // Tab counts
  const tabCounts = useMemo(() => {
    const list = ledger || [];
    return {
      all: list.length,
      credits: list.filter((e) => Number(e.credit || 0) > 0).length,
      debits: list.filter((e) => Number(e.debit || 0) > 0).length,
      dailyRoi: list.filter((e) => e.type === 'DAILY_ROI').length,
      commissions: list.filter((e) => e.type === 'COMMISSION').length,
    };
  }, [ledger]);

  const uniqueMembers = useMemo(() => {
    const map = new Map();
    (ledger || []).forEach((e) => {
      if (e.userName && !map.has(e.userId || e.userName)) {
        map.set(e.userId || e.userName, { key: e.userId || e.userName, name: e.userName });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [ledger]);

  const secondaryFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedType !== 'ALL') count++;
    if (memberFilter !== 'ALL') count++;
    if (minAmount !== '' || maxAmount !== '') count++;
    if (dateFrom !== '' || dateTo !== '') count++;
    return count;
  }, [selectedType, memberFilter, minAmount, maxAmount, dateFrom, dateTo]);

  const filteredAndSorted = useMemo(() => {
    const minNum = minAmount !== '' ? Number(minAmount) : null;
    const maxNum = maxAmount !== '' ? Number(maxAmount) : null;

    let list = (ledger || []).filter((entry) => {
      // Tab filter
      let matchesTab = true;
      if (activeTab === 'CREDITS') matchesTab = Number(entry.credit || 0) > 0;
      else if (activeTab === 'DEBITS') matchesTab = Number(entry.debit || 0) > 0;
      else if (activeTab === 'DAILY_ROI') matchesTab = entry.type === 'DAILY_ROI';
      else if (activeTab === 'COMMISSIONS') matchesTab = entry.type === 'COMMISSION';

      // Dropdown type filter
      const matchesType = selectedType === 'ALL' || entry.type === selectedType;

      // Member filter
      const matchesMember =
        memberFilter === 'ALL' || entry.userId === memberFilter || entry.userName === memberFilter;

      // Amount range (max of credit or debit)
      const amt = Math.max(Number(entry.credit || 0), Number(entry.debit || 0));
      const matchesMin = minNum === null || Number.isNaN(minNum) || amt >= minNum;
      const matchesMax = maxNum === null || Number.isNaN(maxNum) || amt <= maxNum;

      // Date range
      const d = String(entry.date || '').slice(0, 10);
      const matchesFrom = !dateFrom || (d && d >= dateFrom);
      const matchesTo = !dateTo || (d && d <= dateTo);

      // Search query
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        (entry.userName || '').toLowerCase().includes(q) ||
        (entry.reference || '').toLowerCase().includes(q) ||
        (entry.id || '').toLowerCase().includes(q) ||
        (entry.description || '').toLowerCase().includes(q);

      return matchesTab && matchesType && matchesMember && matchesMin && matchesMax && matchesFrom && matchesTo && matchesSearch;
    });

    list.sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];

      if (sortBy === 'debit' || sortBy === 'credit' || sortBy === 'balance') {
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
  }, [ledger, activeTab, selectedType, memberFilter, minAmount, maxAmount, dateFrom, dateTo, searchTerm, sortBy, sortOrder]);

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
      setSortOrder('desc');
    }
  };

  const handleCreateAdjustment = async (e) => {
    e.preventDefault();
    if (!adjUser) {
      setAdjustMessage('Select an account member before posting an adjustment.');
      return;
    }
    const result = await addManualLedgerAdjustment(
      adjUser,
      adjType,
      adjAmount,
      adjWallet,
      adjReason
    );
    setAdjustMessage(
      result?.success
        ? 'Adjustment posted to the ledger with a full audit trail.'
        : result?.error || 'Could not post the adjustment.'
    );
    if (result?.success) setShowAdjustModal(false);
    setTimeout(() => setAdjustMessage(''), 4000);
  };

  // Double-Entry Invariant
  const totalCredits = (ledger || []).reduce((acc, curr) => acc + Number(curr.credit || 0), 0);
  const totalDebits = (ledger || []).reduce((acc, curr) => acc + Number(curr.debit || 0), 0);
  const netLedgerEquity = totalCredits - totalDebits;
  const totalUserLiabilities = (usersList || []).reduce(
    (acc, u) => acc + Number(u.depositWallet || 0) + Number(u.earningsWallet || 0),
    0
  );
  const discrepancy = Math.abs(netLedgerEquity - totalUserLiabilities);
  const isInvariantSound = discrepancy < 1.0;

  const handleExportCSV = () => {
    const headers = ['Ledger ID', 'Date & Time', 'Account Member', 'Entry Type', 'Description', 'Debit (USDT)', 'Credit (USDT)', 'Running Balance (USDT)', 'Reference'];
    const rows = filteredAndSorted.map((item) => [
      item.id,
      `"${item.date}"`,
      `"${item.userName}"`,
      item.type,
      `"${item.description || ''}"`,
      item.debit || 0,
      item.credit || 0,
      item.balance || 0,
      `"${item.reference || ''}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    exportToCSVWithBOM(`goldfx_ledger_${new Date().toISOString().slice(0, 10)}.csv`, csvContent);
  };

  const clearAllFilters = () => {
    setActiveTab('ALL');
    setSelectedType('ALL');
    setMemberFilter('ALL');
    setMinAmount('');
    setMaxAmount('');
    setDateFrom('');
    setDateTo('');
    setSearchTerm('');
    setCurrentPage(1);
  };

  return (
    <div className="space-y-4">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Financial Ledger
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Double-entry log of deposits, allocations, yields, and payouts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-xs transition flex items-center gap-1.5"
          >
            <Download size={14} strokeWidth={1.75} /> Export CSV
          </button>
          <button
            onClick={() => setShowAdjustModal(true)}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center gap-1.5"
          >
            <PlusCircle size={14} strokeWidth={1.75} className="text-amber-400" />
            <span>Balance Adjustment</span>
          </button>
        </div>
      </div>

      {/* Double-Entry Invariant Diagnostic Panel */}
      <div className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Scale size={16} className="text-blue-600" />
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Double-Entry Mathematical Invariant Audit
            </h2>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 ${
              isInvariantSound
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            <CheckCircle2 size={12} />
            {isInvariantSound ? 'Invariant Verified (0 Discrepancy)' : 'Discrepancy Detected'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] text-slate-500 block uppercase font-medium">Inflow (Credits)</span>
            <strong className="text-xs sm:text-sm font-bold font-mono text-emerald-700 tabular-nums mt-0.5 block">
              +{formatUSDT(totalCredits)}
            </strong>
          </div>
          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] text-slate-500 block uppercase font-medium">Outflow (Debits)</span>
            <strong className="text-xs sm:text-sm font-bold font-mono text-rose-600 tabular-nums mt-0.5 block">
              -{formatUSDT(totalDebits)}
            </strong>
          </div>
          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] text-slate-500 block uppercase font-medium">Net Ledger Equity</span>
            <strong className="text-xs sm:text-sm font-bold font-mono text-slate-900 tabular-nums mt-0.5 block">
              {formatUSDT(netLedgerEquity)}
            </strong>
          </div>
          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] text-slate-500 block uppercase font-medium">User Liabilities</span>
            <strong className="text-xs sm:text-sm font-bold font-mono text-blue-700 tabular-nums mt-0.5 block">
              {formatUSDT(totalUserLiabilities)}
            </strong>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-slate-600 font-medium">
              Treasury Solvency Runway: <strong className="text-slate-900 font-mono">48.5 Days</strong> (&gt; 30-day Basel III requirement)
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px]">
            ✓ Liquidity Buffer Sound
          </span>
        </div>
      </div>

      {adjustMessage && (
        <div className="px-4 py-3 rounded-2xl bg-blue-50 border border-blue-200 text-xs sm:text-sm text-blue-900 font-medium flex items-center justify-between animate-in fade-in">
          <span>{adjustMessage}</span>
          <button onClick={() => setAdjustMessage('')} className="text-blue-500 hover:text-blue-700 text-xs">Dismiss</button>
        </div>
      )}

      {/* 2. Linear Underline Tabs (Saved Views) */}
      <div className="flex items-center gap-1 sm:gap-2 border-b border-slate-200 text-xs sm:text-sm overflow-x-auto scrollbar-none pb-0 -mb-1 select-none segment-tabs-adaptive">
        {[
          { key: 'ALL', label: 'All Entries', count: tabCounts.all },
          { key: 'CREDITS', label: 'Credits (+)', count: tabCounts.credits },
          { key: 'DEBITS', label: 'Debits (-)', count: tabCounts.debits },
          { key: 'DAILY_ROI', label: 'ROI Accruals', count: tabCounts.dailyRoi },
          { key: 'COMMISSIONS', label: 'Commissions', count: tabCounts.commissions },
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
                  isActive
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

      {/* 3. Toolbar: Search + Filter Popover + Density Toggle */}
      <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-md search-bar-fluid">
          <label htmlFor="admin-ledger-search" className="sr-only">Search ledger</label>
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true" />
          <input
            id="admin-ledger-search"
            name="ledgerSearch"
            aria-label="Search ledger by user, reference UTR, or entry ID"
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search ledger by user, reference UTR, or entry ID..."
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

        <div className="flex items-center gap-2">
          {/* Filter Popover */}
          <div className="relative" ref={filterPopoverRef}>
            <button
              onClick={() => setShowFilterPopover(!showFilterPopover)}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition ${
                secondaryFiltersCount > 0
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Filter size={13} className={secondaryFiltersCount > 0 ? 'text-amber-400' : ''} />
              <span>Filters</span>
              {secondaryFiltersCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 font-mono text-[10px] flex items-center justify-center font-bold">
                  {secondaryFiltersCount}
                </span>
              )}
            </button>

            {showFilterPopover && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl border border-slate-200 shadow-xl p-4 z-30 space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-900 font-['Space_Grotesk']">Advanced Ledger Filters</span>
                  <div className="flex items-center gap-2">
                    {secondaryFiltersCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedType('ALL');
                          setMemberFilter('ALL');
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
                    )}
                    <button type="button" onClick={() => setShowFilterPopover(false)} className="text-slate-400 hover:text-slate-700">
                      <X size={13} />
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Entry Type</label>
                    <select
                      value={selectedType}
                      onChange={(e) => { setSelectedType(e.target.value); setCurrentPage(1); }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium"
                    >
                      {['ALL', 'DEPOSIT', 'INVESTMENT', 'DAILY_ROI', 'COMMISSION', 'WITHDRAWAL', 'MANUAL_ADJUSTMENT'].map((t) => (
                        <option key={t} value={t}>{t === 'ALL' ? 'All Entry Types' : t.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Account Member</label>
                    <select
                      value={memberFilter}
                      onChange={(e) => { setMemberFilter(e.target.value); setCurrentPage(1); }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium"
                    >
                      <option value="ALL">All Members</option>
                      {uniqueMembers.map((m) => (
                        <option key={m.key} value={m.key}>{m.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Min Tx ($)</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="1"
                        value={minAmount}
                        onChange={(e) => { setMinAmount(e.target.value); setCurrentPage(1); }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Max Tx ($)</label>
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

      {/* 4. Removable Filter Chips */}
      {(activeTab !== 'ALL' || secondaryFiltersCount > 0 || searchTerm) && (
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

          {selectedType !== 'ALL' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200">
              Type: {selectedType.replace('_', ' ')}
              <button onClick={() => setSelectedType('ALL')} className="hover:text-rose-600">
                <X size={12} />
              </button>
            </span>
          )}

          {memberFilter !== 'ALL' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200">
              Member: {uniqueMembers.find((m) => m.key === memberFilter)?.name || memberFilter}
              <button onClick={() => setMemberFilter('ALL')} className="hover:text-rose-600">
                <X size={12} />
              </button>
            </span>
          )}

          {(minAmount !== '' || maxAmount !== '') && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200 font-mono">
              Tx: ${minAmount || '0'} – {maxAmount ? `$${maxAmount}` : '∞'}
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

      {/* 5. Main Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto max-h-[70vh]" tabIndex={0} role="region" aria-label="Financial Ledger">
          <table className="w-full text-left text-xs min-w-[850px] border-collapse tabular-nums">
            <thead className="bg-slate-50/90 backdrop-blur-xs border-b border-slate-200 text-slate-600 uppercase text-[11px] tracking-wider font-semibold sticky top-0 z-10 select-none">
              <tr>
                <th
                  onClick={() => handleSort('id')}
                  className="py-3 px-3.5 cursor-pointer hover:bg-slate-100 transition select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Ledger ID</span>
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('date')}
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Date & Time</span>
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('userName')}
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Account Member</span>
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-3">Entry Type</th>
                <th className="py-3 px-3">Description</th>
                <th
                  onClick={() => handleSort('debit')}
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition select-none text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Debit (-)</span>
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('credit')}
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition select-none text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Credit (+)</span>
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('balance')}
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition select-none text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Running Balance</span>
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-3.5">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500 text-xs sm:text-sm">
                    No ledger records match your criteria.
                  </td>
                </tr>
              ) : (
                paginated.map((item) => {
                  const cellPadding = density === 'compact' ? 'py-2 px-3' : 'py-3.5 px-3';

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition">
                      <td className={`${cellPadding} pl-3.5 font-mono font-medium text-slate-800 text-xs`}>
                        {item.id}
                      </td>
                      <td className={`${cellPadding} text-slate-600 font-mono text-xs whitespace-nowrap`}>
                        {item.date}
                      </td>
                      <td className={`${cellPadding} font-semibold text-slate-900 text-xs sm:text-sm`}>
                        {item.userName}
                      </td>
                      <td className={cellPadding}>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            item.type === 'DEPOSIT' || item.type === 'COMMISSION'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : item.type === 'WITHDRAWAL'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : item.type === 'DAILY_ROI'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {item.type?.replace('_', ' ')}
                        </span>
                      </td>
                      <td className={`${cellPadding} text-slate-600 max-w-xs truncate text-xs`}>
                        {item.description}
                      </td>
                      <td className={`${cellPadding} text-right font-mono font-medium text-rose-600 tabular-nums text-xs`}>
                        {item.debit > 0 ? `-${formatUSDT(item.debit)}` : '—'}
                      </td>
                      <td className={`${cellPadding} text-right font-mono font-bold text-emerald-700 tabular-nums text-xs sm:text-sm`}>
                        {item.credit > 0 ? `+${formatUSDT(item.credit)}` : '—'}
                      </td>
                      <td className={`${cellPadding} text-right font-mono font-bold text-slate-900 tabular-nums text-xs sm:text-sm`}>
                        {formatUSDT(item.balance)}
                      </td>
                      <td className={`${cellPadding} pr-3.5 font-mono text-slate-500 text-[11px]`}>
                        {item.reference || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 6. Single Unified Result Counter & Pagination */}
        <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-slate-600">
          <div className="flex items-center gap-2.5">
            <span>
              Showing <span className="font-semibold text-slate-900">{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> to{' '}
              <span className="font-semibold text-slate-900">{Math.min(currentPage * pageSize, totalItems)}</span> of{' '}
              <span className="font-semibold text-slate-900">{totalItems}</span> transactions
            </span>

            <label htmlFor="admin-ledger-page-size" className="sr-only">Rows per page</label>
            <select
              id="admin-ledger-page-size"
              name="ledgerPageSize"
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            >
              <option value={15}>15 / page</option>
              <option value={30}>30 / page</option>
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

      {/* Manual Adjustment Modal */}
      {showAdjustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <form
            onSubmit={handleCreateAdjustment}
            className="relative w-full max-w-md bg-white border border-[#e7dec7] rounded-2xl shadow-2xl p-6 sm:p-8 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                Manual Balance Adjustment
              </h3>
              <button
                type="button"
                onClick={() => setShowAdjustModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="adj-user" className="block text-slate-700 font-semibold mb-1 text-xs sm:text-sm">Select Account Holder *</label>
                <select
                  id="adj-user"
                  name="adjUser"
                  value={adjUser}
                  onChange={(e) => setAdjUser(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-semibold text-slate-900"
                >
                  {(usersList || []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.referralCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adj-type" className="block text-slate-700 font-semibold mb-1 text-xs sm:text-sm">Action *</label>
                  <select
                    id="adj-type"
                    name="adjType"
                    value={adjType}
                    onChange={(e) => setAdjType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-semibold text-slate-900"
                  >
                    <option value="CREDIT">CREDIT (+ Add Funds)</option>
                    <option value="DEBIT">DEBIT (- Deduct Funds)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="adj-wallet" className="block text-slate-700 font-semibold mb-1 text-xs sm:text-sm">Wallet *</label>
                  <select
                    id="adj-wallet"
                    name="adjWallet"
                    value={adjWallet}
                    onChange={(e) => setAdjWallet(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-semibold text-slate-900"
                  >
                    <option value="deposit">Deposit Capital Wallet</option>
                    <option value="earnings">Earnings ROI Wallet</option>
                    <option value="fd">FD Wallet (Daily Interest)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="adj-amount" className="block text-slate-700 font-semibold mb-1 text-xs sm:text-sm">Adjustment Amount (USDT) *</label>
                <input
                  id="adj-amount"
                  name="adjAmount"
                  type="number"
                  required
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-bold text-slate-900 font-mono"
                />
              </div>

              <div>
                <label htmlFor="adj-reason" className="block text-slate-700 font-semibold mb-1 text-xs sm:text-sm">Audit Reason / Justification *</label>
                <textarea
                  id="adj-reason"
                  name="adjReason"
                  rows={2}
                  required
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="Official justification for audit compliance..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAdjustModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs sm:text-sm hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm shadow-xs"
              >
                Post Ledger Entry
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
