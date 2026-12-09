import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { InvestmentCertificateModal } from '../../components/modals/InvestmentCertificateModal';
import {
  Layers,
  Search,
  PiggyBank,
  TrendingUp,
  Clock,
  ShieldCheck,
  CheckCircle2,
  FileCheck2,
  Download,
  Filter,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  Sliders,
  ArrowUpDown,
} from 'lucide-react';

export const AdminInvestments = () => {
  const { investments } = useApp();
  
  // State
  const [activeTab, setActiveTab] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'MATURED' | 'LIQUIDATED'
  const [planFilter, setPlanFilter] = useState('ALL');
  const [investorFilter, setInvestorFilter] = useState('ALL');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('startDate');
  const [sortOrder, setSortOrder] = useState('desc');
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilterPopover, setShowFilterPopover] = useState(false);
  const filterPopoverRef = useRef(null);
  const searchInputRef = useRef(null);

  const [selectedCert, setSelectedCert] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [density, setDensity] = useState(() => localStorage.getItem('goldfx_investments_density') || 'comfortable');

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
    localStorage.setItem('goldfx_investments_density', next);
  };

  // Extract unique plan names and investors for filter
  const uniquePlans = useMemo(() => {
    const plans = new Set();
    (investments || []).forEach((inv) => {
      if (inv.planName) plans.add(inv.planName);
    });
    return Array.from(plans);
  }, [investments]);

  const uniqueInvestors = useMemo(() => {
    const map = new Map();
    (investments || []).forEach((inv) => {
      if (inv.userName && !map.has(inv.userId || inv.userName)) {
        map.set(inv.userId || inv.userName, { key: inv.userId || inv.userName, name: inv.userName });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [investments]);

  const secondaryFiltersCount = useMemo(() => {
    let count = 0;
    if (planFilter !== 'ALL') count++;
    if (investorFilter !== 'ALL') count++;
    if (minAmount !== '' || maxAmount !== '') count++;
    if (dateFrom !== '' || dateTo !== '') count++;
    return count;
  }, [planFilter, investorFilter, minAmount, maxAmount, dateFrom, dateTo]);

  // Tab counts
  const tabCounts = useMemo(() => {
    const list = investments || [];
    return {
      all: list.length,
      active: list.filter((i) => (i.status || '').toLowerCase() === 'active').length,
      matured: list.filter((i) => (i.status || '').toLowerCase() === 'matured').length,
      liquidated: list.filter((i) => {
        const st = (i.status || '').toLowerCase();
        return st === 'early_closed' || st === 'liquidated';
      }).length,
    };
  }, [investments]);

  const activeInvestments = useMemo(
    () => (investments || []).filter((i) => (i.status || '').toLowerCase() === 'active'),
    [investments]
  );

  const totalActiveCapital = useMemo(
    () => activeInvestments.reduce((sum, i) => sum + (Number(i.amount) || 0), 0),
    [activeInvestments]
  );

  const totalDailyLiability = useMemo(
    () => activeInvestments.reduce((sum, i) => sum + (Number(i.dailyReturn) || 0), 0),
    [activeInvestments]
  );

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'userName' ? 'asc' : 'desc');
    }
    setCurrentPage(1);
  };

  const filteredInvestments = useMemo(() => {
    const minNum = minAmount !== '' ? Number(minAmount) : null;
    const maxNum = maxAmount !== '' ? Number(maxAmount) : null;

    const list = (investments || []).filter((inv) => {
      // Tab filter
      let matchesTab = true;
      const st = (inv.status || '').toLowerCase();
      if (activeTab === 'ACTIVE') matchesTab = st === 'active';
      else if (activeTab === 'MATURED') matchesTab = st === 'matured';
      else if (activeTab === 'LIQUIDATED') matchesTab = st === 'early_closed' || st === 'liquidated';

      // Plan filter
      let matchesPlan = true;
      if (planFilter !== 'ALL') {
        matchesPlan = inv.planName?.toLowerCase() === planFilter.toLowerCase();
      }

      // Investor filter
      const matchesInvestor =
        investorFilter === 'ALL' ||
        inv.userId === investorFilter ||
        inv.userName === investorFilter;

      // Principal range
      const amt = Number(inv.amount || 0);
      const matchesMin = minNum === null || Number.isNaN(minNum) || amt >= minNum;
      const matchesMax = maxNum === null || Number.isNaN(maxNum) || amt <= maxNum;

      // Date range
      const start = (inv.startDate || '').slice(0, 10);
      const matchesFrom = !dateFrom || (start && start >= dateFrom);
      const matchesTo = !dateTo || (start && start <= dateTo);

      // Search query
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        inv.userName?.toLowerCase().includes(q) ||
        inv.planName?.toLowerCase().includes(q) ||
        inv.certNo?.toLowerCase().includes(q) ||
        inv.id?.toLowerCase().includes(q);

      return matchesTab && matchesPlan && matchesInvestor && matchesMin && matchesMax && matchesFrom && matchesTo && matchesSearch;
    });

    list.sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];
      if (sortBy === 'amount' || sortBy === 'dailyReturn') {
        valA = Number(valA || 0);
        valB = Number(valB || 0);
      } else {
        valA = String(valA || '').toLowerCase();
        valB = String(valB || '').toLowerCase();
      }
      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
  }, [investments, activeTab, planFilter, investorFilter, minAmount, maxAmount, dateFrom, dateTo, searchTerm, sortBy, sortOrder]);

  const totalItems = filteredInvestments.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const paginatedList = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredInvestments.slice(start, start + pageSize);
  }, [filteredInvestments, currentPage, pageSize]);

  const handleExportCSV = () => {
    const rows = filteredInvestments.map((i) => [
      i.id,
      i.userName,
      i.planName,
      i.amount,
      i.dailyReturn,
      i.startDate,
      i.maturityDate,
      i.status,
    ]);
    const header = [
      'Contract ID',
      'Investor Name',
      'Plan Name',
      'Amount (USDT)',
      'Daily Return (USDT)',
      'Start Date',
      'Maturity Date',
      'Status',
    ];
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `goldfx_investments_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const clearAllFilters = () => {
    setActiveTab('ALL');
    setPlanFilter('ALL');
    setInvestorFilter('ALL');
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
            Portfolio &amp; Contract Registry
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Active Forex USDT positions, daily yield liabilities, and maturities
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-xs transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Download size={14} strokeWidth={1.75} /> Export CSV
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 tabular-nums">
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wider block">
            Active Capital
          </span>
          <div className="text-xl font-semibold text-slate-900 font-mono">
            {formatUSDT(totalActiveCapital)}
          </div>
          <p className="text-[11px] text-emerald-700 font-medium">Forex USDT Liquidity</p>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wider block">
            Daily Yield Liability
          </span>
          <div className="text-xl font-semibold text-amber-700 font-mono">
            +{formatUSDT(totalDailyLiability)}/day
          </div>
          <p className="text-[11px] text-slate-500">Midnight batch settlement</p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block">
            Total Active Contracts
          </span>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {activeInvestments.length} Active
          </div>
          <p className="text-xs text-slate-600 font-medium">Zero contract default rate</p>
        </div>
      </div>

      {/* 2. Linear Underline Tabs (Saved Views) */}
      <div className="flex items-center gap-1 sm:gap-2 border-b border-slate-200 text-xs sm:text-sm overflow-x-auto scrollbar-none pb-0 -mb-1 select-none segment-tabs-adaptive">
        {[
          { key: 'ALL', label: 'All Contracts', count: tabCounts.all },
          { key: 'ACTIVE', label: 'Active Yielding', count: tabCounts.active },
          { key: 'MATURED', label: 'Matured / Completed', count: tabCounts.matured },
          { key: 'LIQUIDATED', label: 'Liquidated', count: tabCounts.liquidated },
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

      {/* 3. Toolbar: Search + Filters Popover + Density Toggle */}
      <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-md search-bar-fluid">
          <label htmlFor="admin-investments-search" className="sr-only">Search investment contracts</label>
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true" />
          <input
            id="admin-investments-search"
            name="investmentsSearch"
            aria-label="Search contracts by investor, plan, or contract ID"
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by investor, plan, or contract ID..."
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
          {/* Advanced Filters Popover */}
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
              <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-xl p-4 z-30 space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-900 font-['Space_Grotesk']">Advanced Contract Filters</span>
                  <div className="flex items-center gap-2">
                    {secondaryFiltersCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlanFilter('ALL');
                          setInvestorFilter('ALL');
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">FD Plan</label>
                    <select
                      value={planFilter}
                      onChange={(e) => {
                        setPlanFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium"
                    >
                      <option value="ALL">All FD Plans</option>
                      {uniquePlans.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Investor</label>
                    <select
                      value={investorFilter}
                      onChange={(e) => {
                        setInvestorFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium"
                    >
                      <option value="ALL">All Investors</option>
                      {uniqueInvestors.map((inv) => (
                        <option key={inv.key} value={inv.key}>{inv.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Min Amount (USDT)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="100"
                      value={minAmount}
                      onChange={(e) => {
                        setMinAmount(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Max Amount (USDT)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="50000"
                      value={maxAmount}
                      onChange={(e) => {
                        setMaxAmount(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                    />
                  </div>

                  <div className="sm:col-span-2 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-slate-400 font-medium">Presets:</span>
                    {[
                      { label: '$100–$999', min: '100', max: '999' },
                      { label: '$1,000+', min: '1000', max: '' },
                      { label: '$5,000+', min: '5000', max: '' },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => {
                          setMinAmount(pr.min);
                          setMaxAmount(pr.max);
                          setCurrentPage(1);
                        }}
                        className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono text-[10px] font-medium"
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Start From</label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => {
                        setDateFrom(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="w-full px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Start To</label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => {
                        setDateTo(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="w-full px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                    />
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
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 text-[11px] font-medium mr-1">Active:</span>

            {activeTab !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200">
                Status: {activeTab}
                <button onClick={() => setActiveTab('ALL')} className="hover:text-rose-600">
                  <X size={12} />
                </button>
              </span>
            )}

            {planFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200">
                Plan: {planFilter}
                <button onClick={() => setPlanFilter('ALL')} className="hover:text-rose-600">
                  <X size={12} />
                </button>
              </span>
            )}

            {investorFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200">
                Investor: {uniqueInvestors.find((i) => i.key === investorFilter)?.name || investorFilter}
                <button onClick={() => setInvestorFilter('ALL')} className="hover:text-rose-600">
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

          <div className="text-[11px] font-mono text-slate-500">
            <span className="font-semibold text-slate-800">{filteredInvestments.length}</span> contracts · Capital{' '}
            <span className="font-semibold text-slate-900">
              {formatUSDT(filteredInvestments.reduce((s, i) => s + Number(i.amount || 0), 0), false)}
            </span>
          </div>
        </div>
      )}

      {/* 5. Main Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto max-h-[70vh]" tabIndex={0} role="region" aria-label="Portfolio Registry">
          <table className="w-full text-left text-xs min-w-[850px] border-collapse tabular-nums">
            <thead className="bg-slate-50/90 backdrop-blur-xs border-b border-slate-200 text-slate-600 uppercase text-[11px] tracking-wider font-semibold sticky top-0 z-10 select-none">
              <tr>
                <th className="py-3 px-3.5">Contract ID</th>
                <th onClick={() => handleSort('userName')} className="py-3 px-3 cursor-pointer hover:bg-slate-100/70 transition">
                  <div className="flex items-center gap-1">
                    <span>Investor Name</span>
                    <ArrowUpDown size={11} className={sortBy === 'userName' ? 'text-slate-900' : 'text-slate-400'} />
                  </div>
                </th>
                <th className="py-3 px-3">Plan Name</th>
                <th onClick={() => handleSort('amount')} className="py-3 px-3 text-right cursor-pointer hover:bg-slate-100/70 transition">
                  <div className="flex items-center justify-end gap-1">
                    <span>Invested Capital</span>
                    <ArrowUpDown size={11} className={sortBy === 'amount' ? 'text-slate-900' : 'text-slate-400'} />
                  </div>
                </th>
                <th onClick={() => handleSort('dailyReturn')} className="py-3 px-3 text-right cursor-pointer hover:bg-slate-100/70 transition">
                  <div className="flex items-center justify-end gap-1">
                    <span>Daily Yield</span>
                    <ArrowUpDown size={11} className={sortBy === 'dailyReturn' ? 'text-slate-900' : 'text-slate-400'} />
                  </div>
                </th>
                <th onClick={() => handleSort('startDate')} className="py-3 px-3 cursor-pointer hover:bg-slate-100/70 transition">
                  <div className="flex items-center gap-1">
                    <span>Start Date</span>
                    <ArrowUpDown size={11} className={sortBy === 'startDate' ? 'text-slate-900' : 'text-slate-400'} />
                  </div>
                </th>
                <th onClick={() => handleSort('maturityDate')} className="py-3 px-3 cursor-pointer hover:bg-slate-100/70 transition">
                  <div className="flex items-center gap-1">
                    <span>Maturity Date</span>
                    <ArrowUpDown size={11} className={sortBy === 'maturityDate' ? 'text-slate-900' : 'text-slate-400'} />
                  </div>
                </th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500 text-xs sm:text-sm">
                    No investment records matching your search criteria.
                  </td>
                </tr>
              ) : (
                paginatedList.map((inv) => {
                  const isActive = (inv.status || '').toLowerCase() === 'active';
                  const isMatured = (inv.status || '').toLowerCase() === 'matured';
                  const cellPadding = density === 'compact' ? 'py-2 px-3' : 'py-3.5 px-3';

                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70 transition">
                      <td className={`${cellPadding} pl-3.5 font-mono font-medium text-slate-700 text-xs`}>
                        {inv.id}
                      </td>
                      <td className={`${cellPadding} font-semibold text-slate-900 text-xs sm:text-sm`}>
                        {inv.userName}
                      </td>
                      <td className={`${cellPadding} font-medium text-slate-800 text-xs`}>
                        {inv.planName}
                      </td>
                      <td className={`${cellPadding} font-mono font-bold text-slate-900 text-right tabular-nums text-xs sm:text-sm`}>
                        {formatUSDT(inv.amount)}
                      </td>
                      <td className={`${cellPadding} font-mono font-bold text-emerald-700 text-right tabular-nums text-xs sm:text-sm`}>
                        +{formatUSDT(inv.dailyReturn)}/d
                      </td>
                      <td className={`${cellPadding} text-slate-600 font-mono text-xs whitespace-nowrap`}>
                        {inv.startDate}
                      </td>
                      <td className={`${cellPadding} text-slate-600 font-mono text-xs whitespace-nowrap`}>
                        {inv.maturityDate}
                      </td>
                      <td className={cellPadding}>
                        {/* Silence is clean: quiet green dot for active, quiet grey for matured */}
                        {isActive ? (
                          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            <span>Active</span>
                          </div>
                        ) : isMatured ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                            Matured
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                            {inv.status || 'Liquidated'}
                          </span>
                        )}
                      </td>
                      <td className={`${cellPadding} pr-3.5 text-right`}>
                        <button
                          onClick={() => setSelectedCert(inv)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition"
                          title="View Official Certificate"
                        >
                          <FileCheck2 size={13} className="text-amber-600" />
                          <span>Certificate</span>
                        </button>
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
              <span className="font-semibold text-slate-900">{totalItems}</span> contracts
            </span>

            <label htmlFor="admin-investments-page-size" className="sr-only">Rows per page</label>
            <select
              id="admin-investments-page-size"
              name="investmentsPageSize"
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

      {/* Certificate Modal */}
      {selectedCert && (
        <InvestmentCertificateModal
          isOpen={Boolean(selectedCert)}
          onClose={() => setSelectedCert(null)}
          investment={selectedCert}
        />
      )}
    </div>
  );
};
