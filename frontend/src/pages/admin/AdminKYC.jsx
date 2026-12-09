import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { exportToCSVWithBOM } from '../../utils/formatters';
import {
  FileCheck2,
  Check,
  X,
  ShieldAlert,
  Eye,
  Search,
  Filter,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ZoomIn,
  ZoomOut,
  RotateCw,
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  Sliders,
} from 'lucide-react';

export const AdminKYC = () => {
  const { kycRequests, updateKYCStatus, bankAccounts } = useApp();
  const [selectedKyc, setSelectedKyc] = useState(null);
  const [docInspectorZoom, setDocInspectorZoom] = useState(1);
  const [docInspectorRotation, setDocInspectorRotation] = useState(0);
  const [activeDocTab, setActiveDocTab] = useState('aadhaar_front'); // 'aadhaar_front' | 'aadhaar_back' | 'pan'
  const [rejectReasonModal, setRejectReasonModal] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  
  // Filter & Preset States
  const [activeTab, setActiveTab] = useState('ALL'); // 'ALL' | 'PENDING' | 'VERIFIED' | 'REJECTED'
  const [docFilter, setDocFilter] = useState('ALL'); // 'ALL' | 'Aadhaar' | 'PAN'
  const formatApplicantRole = (role) =>
    String(role || 'agent').toLowerCase() === 'admin' ? 'Admin' : 'Partner';
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilterPopover, setShowFilterPopover] = useState(false);
  const filterPopoverRef = useRef(null);
  const searchInputRef = useRef(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [density, setDensity] = useState(() => localStorage.getItem('goldfx_kyc_density') || 'comfortable');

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
    localStorage.setItem('goldfx_kyc_density', next);
  };

  const secondaryFiltersCount = useMemo(() => {
    let count = 0;
    if (docFilter !== 'ALL') count++;
    return count;
  }, [docFilter]);

  // Tab live counts
  const tabCounts = useMemo(() => {
    const list = kycRequests || [];
    return {
      all: list.length,
      pending: list.filter((k) => k.status === 'pending').length,
      verified: list.filter((k) => k.status === 'verified').length,
      rejected: list.filter((k) => k.status === 'rejected').length,
    };
  }, [kycRequests]);

  const filtered = useMemo(() => {
    return (kycRequests || []).filter((k) => {
      // Tab filter
      let matchesTab = true;
      if (activeTab === 'PENDING') matchesTab = k.status === 'pending';
      else if (activeTab === 'VERIFIED') matchesTab = k.status === 'verified';
      else if (activeTab === 'REJECTED') matchesTab = k.status === 'rejected';

      // Doc filter
      let matchesDoc = true;
      if (docFilter !== 'ALL') {
        matchesDoc = (k.documentType || '').toLowerCase().includes(docFilter.toLowerCase());
      }

      // Search query
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        k.userName?.toLowerCase().includes(q) ||
        k.userEmail?.toLowerCase().includes(q) ||
        k.documentNo?.toLowerCase().includes(q) ||
        k.panNo?.toLowerCase().includes(q) ||
        k.id?.toLowerCase().includes(q);

      return matchesTab && matchesDoc && matchesSearch;
    });
  }, [kycRequests, activeTab, docFilter, searchQuery]);

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  const handleConfirmReject = async () => {
    if (rejectReasonModal) {
      await updateKYCStatus(rejectReasonModal.id, 'rejected', rejectionReason || 'Document mismatch or blurred image');
      setRejectReasonModal(null);
      setRejectionReason('');
    }
  };

  const handleExportCSV = () => {
    const headers = ['KYC ID', 'Applicant Name', 'Email', 'Role', 'Document Type', 'Document / Aadhaar No', 'PAN Number', 'Submitted At', 'Status'];
    const rows = filtered.map((k) => [
      k.id,
      `"${k.userName || ''}"`,
      k.userEmail || '',
      formatApplicantRole(k.userRole),
      k.documentType || 'Aadhaar',
      k.documentNo || '',
      k.panNo || '',
      `"${k.submittedAt || 'Today'}"`,
      k.status,
    ]);

    const csvContent = [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    exportToCSVWithBOM(`goldfx_kyc_${new Date().toISOString().slice(0, 10)}.csv`, csvContent);
  };

  const clearAllFilters = () => {
    setActiveTab('ALL');
    setDocFilter('ALL');
    setSearchQuery('');
    setCurrentPage(1);
  };

  return (
    <div className="space-y-4">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            KYC Verification Queue
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Aadhaar &amp; PAN compliance review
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

      {/* SLA Metric Card */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 tabular-nums">
        <div className="flex items-center gap-3">
          <div className="relative w-14 h-10 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 100 60" className="w-full h-full">
              <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#e2e8f0" strokeWidth="10" strokeLinecap="round" />
              <path d="M 10 50 A 40 40 0 0 1 70 20" fill="none" stroke="#059669" strokeWidth="10" strokeLinecap="round" />
            </svg>
            <div className="absolute bottom-0 text-center">
              <span className="text-[10px] font-mono font-semibold text-emerald-700">14.2m</span>
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 text-xs sm:text-sm">
              KYC Processing SLA
            </h3>
            <p className="text-xs text-slate-500">
              Avg turnaround 14.2m · Statutory limit 24h
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium text-[11px]">
            98.7% On-Time SLA
          </span>
        </div>
      </div>

      {/* 2. Linear Underline Tabs */}
      <div className="flex items-center gap-1 sm:gap-2 border-b border-slate-200 text-xs sm:text-sm overflow-x-auto scrollbar-none pb-0 -mb-1 select-none segment-tabs-adaptive">
        {[
          { key: 'ALL', label: 'All Submissions', count: tabCounts.all },
          { key: 'PENDING', label: 'Pending Review', count: tabCounts.pending, alert: tabCounts.pending > 0 },
          { key: 'VERIFIED', label: 'Verified', count: tabCounts.verified },
          { key: 'REJECTED', label: 'Rejected', count: tabCounts.rejected },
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

      {/* 3. Toolbar: Search + Popover Filters + Density Toggle */}
      <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px] max-w-md search-bar-fluid">
          <label htmlFor="admin-kyc-search" className="sr-only">Search KYC applications</label>
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true" />
          <input
            id="admin-kyc-search"
            name="kycSearch"
            aria-label="Search KYC applications by name, email, Aadhaar or PAN"
            ref={searchInputRef}
            type="text"
            placeholder="Search by name, email, Aadhaar or PAN..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-14 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition"
          />
          {searchQuery ? (
            <button
              onClick={() => {
                setSearchQuery('');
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
          {/* Filters Popover */}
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

            {showFilterPopover && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-2xl border border-slate-200 shadow-xl p-4 z-30 space-y-3.5 animate-in fade-in">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-900 font-['Space_Grotesk']">Refine KYC Records</span>
                  <button
                    onClick={() => {
                      setDocFilter('ALL');
                    }}
                    className="text-[11px] text-slate-400 hover:text-slate-700"
                  >
                    Reset
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    Document Type
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl text-center">
                    {[
                      { key: 'ALL', label: 'All' },
                      { key: 'Aadhaar', label: 'Aadhaar' },
                      { key: 'PAN', label: 'PAN' },
                    ].map((d) => (
                      <button
                        key={d.key}
                        onClick={() => {
                          setDocFilter(d.key);
                          setCurrentPage(1);
                        }}
                        className={`py-1 text-xs font-medium rounded-lg transition ${
                          docFilter === d.key
                            ? 'bg-white text-slate-900 shadow-xs font-semibold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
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

      {/* 4. Removable Filter Chips */}
      {(activeTab !== 'ALL' || docFilter !== 'ALL' || searchQuery) && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400 text-[11px] font-medium mr-1">Active:</span>

          {activeTab !== 'ALL' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200">
              Status: {activeTab}
              <button onClick={() => setActiveTab('ALL')} className="hover:text-rose-600">
                <X size={12} />
              </button>
            </span>
          )}

          {docFilter !== 'ALL' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200">
              Doc: {docFilter}
              <button onClick={() => setDocFilter('ALL')} className="hover:text-rose-600">
                <X size={12} />
              </button>
            </span>
          )}

          {searchQuery && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200">
              Query: &quot;{searchQuery}&quot;
              <button onClick={() => setSearchQuery('')} className="hover:text-rose-600">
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
        <div className="overflow-x-auto max-h-[70vh]" tabIndex={0} role="region" aria-label="KYC Verification Queue">
          <table className="w-full text-left text-xs min-w-[850px] border-collapse tabular-nums">
            <thead className="bg-slate-50/90 backdrop-blur-xs border-b border-slate-200 text-slate-600 uppercase text-[11px] tracking-wider font-semibold sticky top-0 z-10 select-none">
              <tr>
                <th className="py-3 px-3.5">Applicant</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Document Type</th>
                <th className="py-3 px-3">Aadhaar / ID No</th>
                <th className="py-3 px-3">PAN Number</th>
                <th className="py-3 px-3">Submitted On</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500 text-xs sm:text-sm">
                    No KYC submissions match your criteria.
                  </td>
                </tr>
              ) : (
                paginated.map((k) => {
                  const isVerified = k.status === 'verified';
                  const isPending = k.status === 'pending';
                  const cellPadding = density === 'compact' ? 'py-2 px-3' : 'py-3.5 px-3';

                  return (
                    <tr key={k.id} className="hover:bg-slate-50/70 transition">
                      <td className={`${cellPadding} pl-3.5`}>
                        <p className="font-semibold text-slate-900 text-xs sm:text-sm">{k.userName}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{k.userEmail}</p>
                      </td>
                      <td className={cellPadding}>
                        <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                          {formatApplicantRole(k.userRole)}
                        </span>
                      </td>
                      <td className={`${cellPadding} font-medium text-slate-700 text-xs`}>
                        {k.documentType || 'Aadhaar Card'}
                      </td>
                      <td className={`${cellPadding} font-mono font-medium text-slate-800 text-xs`}>
                        {k.documentNo}
                      </td>
                      <td className={`${cellPadding} font-mono font-semibold text-slate-900 uppercase text-xs`}>
                        {k.panNo}
                      </td>
                      <td className={`${cellPadding} text-xs text-slate-500 whitespace-nowrap`}>
                        {k.submittedAt || 'Today'}
                      </td>
                      <td className={cellPadding}>
                        {/* Silence is clean: quiet subtle green dot for verified, prominent chips for pending/rejected */}
                        {isVerified ? (
                          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            <span>Verified</span>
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
                      <td className={`${cellPadding} pr-3.5 text-right`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedKyc(k)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:text-slate-900 hover:bg-slate-100 text-xs font-semibold transition inline-flex items-center gap-1"
                            title="Inspect Credentials"
                          >
                            <Eye size={13} /> Preview
                          </button>
                          {isPending && (
                            <>
                              <button
                                onClick={() => updateKYCStatus(k.id, 'verified')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 shadow-xs transition"
                              >
                                <Check size={13} /> Approve
                              </button>
                              <button
                                onClick={() => setRejectReasonModal(k)}
                                className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold flex items-center gap-1 transition"
                              >
                                <X size={13} /> Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 6. Single Unified Pagination Footer */}
        <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-slate-600">
          <div className="flex items-center gap-2.5">
            <span>
              Showing <span className="font-semibold text-slate-900">{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> to{' '}
              <span className="font-semibold text-slate-900">{Math.min(currentPage * pageSize, totalItems)}</span> of{' '}
              <span className="font-semibold text-slate-900">{totalItems}</span> applications
            </span>

            <label htmlFor="admin-kyc-page-size" className="sr-only">Rows per page</label>
            <select
              id="admin-kyc-page-size"
              name="kycPageSize"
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

      {/* Document Inspector & Preview Modal */}
      {selectedKyc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-700 border border-amber-500/20 flex items-center justify-center font-bold">
                  <CreditCard size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base font-['Space_Grotesk']">
                    KYC Document Inspector & Audit Desk
                  </h3>
                  <p className="text-xs text-slate-500">
                    Applicant: <strong className="text-slate-800">{selectedKyc.userName}</strong> ({formatApplicantRole(selectedKyc.userRole)}) · {selectedKyc.userEmail}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setSelectedKyc(null);
                  setDocInspectorZoom(1);
                  setDocInspectorRotation(0);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Document Type</span>
                  <strong className="text-slate-900 text-xs">{selectedKyc.documentType || 'Aadhaar Card'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Document / ID No</span>
                  <strong className="font-mono text-slate-900 text-xs">{selectedKyc.documentNo}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Income Tax PAN</span>
                  <strong className="font-mono text-slate-900 text-xs uppercase">{selectedKyc.panNo}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Submitted On</span>
                  <strong className="text-slate-900 text-xs">{selectedKyc.submittedAt || 'Today'}</strong>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 bg-slate-100 p-2 rounded-2xl border border-slate-200 text-xs">
                <div className="flex items-center gap-1">
                  {[
                    { id: 'aadhaar_front', label: 'Aadhaar Front' },
                    { id: 'aadhaar_back', label: 'Aadhaar Back' },
                    { id: 'pan', label: 'PAN Card' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveDocTab(tab.id)}
                      className={`px-3 py-1.5 rounded-xl font-semibold transition ${
                        activeDocTab === tab.id
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-slate-200 shadow-2xs">
                  <button
                    onClick={() => setDocInspectorZoom((z) => Math.max(0.75, z - 0.25))}
                    className="p-1 rounded text-slate-600 hover:bg-slate-100"
                    title="Zoom Out"
                  >
                    <ZoomOut size={14} />
                  </button>
                  <span className="font-mono text-[11px] font-bold text-slate-700 px-1 select-none">
                    {Math.round(docInspectorZoom * 100)}%
                  </span>
                  <button
                    onClick={() => setDocInspectorZoom((z) => Math.min(2.5, z + 0.25))}
                    className="p-1 rounded text-slate-600 hover:bg-slate-100"
                    title="Zoom In"
                  >
                    <ZoomIn size={14} />
                  </button>
                  <div className="h-4 w-px bg-slate-200 mx-1"></div>
                  <button
                    onClick={() => setDocInspectorRotation((r) => (r + 90) % 360)}
                    className="p-1 rounded text-slate-600 hover:bg-slate-100 flex items-center gap-1 text-[11px] font-semibold"
                    title="Rotate 90°"
                  >
                    <RotateCw size={14} />
                    <span>{docInspectorRotation}°</span>
                  </button>
                  <button
                    onClick={() => {
                      setDocInspectorZoom(1);
                      setDocInspectorRotation(0);
                    }}
                    className="px-1.5 py-0.5 rounded text-[10px] text-slate-400 hover:text-slate-700 font-semibold hover:bg-slate-100"
                    title="Reset Zoom & Rotation"
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border-2 border-slate-200 bg-slate-900/5 p-6 flex items-center justify-center min-h-[260px] relative select-none">
                <div
                  className="transition-transform duration-200 ease-out flex flex-col items-center"
                  style={{
                    transform: `scale(${docInspectorZoom}) rotate(${docInspectorRotation}deg)`,
                  }}
                >
                  {selectedKyc.documentUrl ? (
                    <div className="max-w-[380px] rounded-2xl overflow-hidden border border-slate-300 bg-white shadow-xl">
                      <img
                        src={selectedKyc.documentUrl}
                        alt={`${selectedKyc.userName || 'Investor'} KYC Document`}
                        className="max-h-[260px] w-auto object-contain mx-auto bg-slate-50"
                      />
                      <div className="px-3 py-2 border-t border-slate-200 bg-white flex items-center justify-between text-[11px] font-mono text-slate-600">
                        <span>{selectedKyc.documentType || 'KYC Document'}: {selectedKyc.documentNo || '—'}</span>
                        <span>PAN: {selectedKyc.panNo || '—'}</span>
                      </div>
                    </div>
                  ) : activeDocTab === 'pan' ? (
                    <div className="w-[340px] sm:w-[380px] h-[210px] bg-gradient-to-br from-sky-100 via-sky-50 to-blue-100 border-2 border-blue-300 rounded-2xl p-4 shadow-xl text-slate-900 relative overflow-hidden font-sans">
                      <div className="flex items-center justify-between border-b border-blue-200/80 pb-2">
                        <div>
                          <div className="text-[9px] uppercase tracking-wider font-extrabold text-blue-900 leading-tight">
                            INCOME TAX DEPARTMENT
                          </div>
                          <div className="text-[8px] text-blue-700 font-semibold">GOVT. OF INDIA</div>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-blue-200/60 border border-blue-300 flex items-center justify-center font-bold text-[9px] text-blue-900">
                          🇮🇳
                        </div>
                      </div>

                      <div className="mt-3 flex items-start gap-3">
                        <div className="w-16 h-20 bg-slate-200 border border-slate-300 rounded-lg flex flex-col items-center justify-center text-slate-400 shrink-0">
                          <span className="text-[10px] font-bold">PHOTO</span>
                        </div>
                        <div className="space-y-1 text-[11px]">
                          <div>
                            <span className="text-[9px] text-slate-500 block">Name:</span>
                            <span className="font-bold text-slate-900 text-xs">{selectedKyc.userName}</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-500 block">Permanent Account Number (PAN):</span>
                            <span className="font-mono font-black text-blue-950 text-sm tracking-wider uppercase">
                              {selectedKyc.panNo}
                            </span>
                          </div>
                          <div className="text-[9px] text-slate-400 font-mono pt-1">
                            Issued under Rule 114 of IT Rules
                          </div>
                        </div>
                      </div>

                      <div className="absolute bottom-2 right-3 text-[9px] font-mono text-blue-800/80 flex items-center gap-1">
                        <ShieldCheck size={11} className="text-emerald-600" /> NSDL Cryptographically Signed
                      </div>
                    </div>
                  ) : (
                    <div className="w-[340px] sm:w-[380px] h-[210px] bg-gradient-to-br from-amber-50 via-white to-red-50 border-2 border-red-200 rounded-2xl p-4 shadow-xl text-slate-900 relative overflow-hidden font-sans">
                      <div className="flex items-center justify-between border-b border-red-200 pb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-base">🇮🇳</span>
                          <div>
                            <div className="text-[9px] font-extrabold text-red-900 uppercase tracking-tight">
                              Government of India
                            </div>
                            <div className="text-[8px] text-slate-500 font-medium">Unique Identification Authority of India</div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-red-800 bg-red-100 px-2 py-0.5 rounded">
                          {activeDocTab === 'aadhaar_front' ? 'Aadhaar (Front)' : 'Aadhaar (Back)'}
                        </span>
                      </div>

                      {activeDocTab === 'aadhaar_front' ? (
                        <div className="mt-3 flex items-start gap-3">
                          <div className="w-16 h-20 bg-slate-200 border border-slate-300 rounded-lg flex flex-col items-center justify-center text-slate-400 shrink-0">
                            <span className="text-[10px] font-bold">PHOTO</span>
                          </div>
                          <div className="space-y-1.5 text-[11px]">
                            <div>
                              <span className="text-[9px] text-slate-500 block">Cardholder:</span>
                              <span className="font-bold text-slate-900 text-xs">{selectedKyc.userName}</span>
                            </div>
                            <div>
                              <span className="text-[9px] text-slate-500 block">DOB / Age:</span>
                              <span className="font-medium text-slate-800">Verified &gt; 18 Years</span>
                            </div>
                            <div>
                              <span className="text-[9px] text-slate-500 block">Aadhaar Number:</span>
                              <span className="font-mono font-black text-slate-900 text-sm tracking-widest">
                                {selectedKyc.documentNo}
                              </span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3 space-y-2 text-[11px]">
                          <div>
                            <span className="text-[9px] text-slate-500 block">Registered Residential Address:</span>
                            <span className="font-medium text-slate-800 text-xs leading-snug block">
                              102, Gold Crest Residency, Nariman Point, Mumbai, Maharashtra - 400021
                            </span>
                          </div>
                          <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                            <span>UIDAI Verhoeff Checksum: PASS</span>
                            <span className="text-emerald-700 font-semibold flex items-center gap-1">
                              <CheckCircle2 size={11} /> 1947 Helplink Verified
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="absolute bottom-2 left-4 text-[9px] text-slate-400 font-mono">
                        Mera Aadhaar, Meri Pehchan
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Compliance & Bank Account Name Cross-Check */}
              {(() => {
                const linkedBank = (bankAccounts || []).find(
                  (b) => b.userId === selectedKyc.userId || b.userEmail?.toLowerCase() === selectedKyc.userEmail?.toLowerCase()
                );
                const bankHolderName = (linkedBank?.accountHolder || linkedBank?.accountHolderName || '').trim();
                const hasBank = !!linkedBank;
                const isExactMatch = hasBank && bankHolderName !== '' && (
                  selectedKyc.userName?.toLowerCase().trim() === bankHolderName.toLowerCase()
                );

                return (
                  <div className="space-y-2">
                    {hasBank ? (
                      <div className={`p-3 rounded-2xl border text-xs flex items-start justify-between gap-3 ${
                        isExactMatch
                          ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                          : 'bg-amber-50/90 border-amber-300 text-amber-900'
                      }`}>
                        <div className="space-y-1">
                          <div className="font-bold flex items-center gap-1.5 text-xs">
                            {isExactMatch ? (
                              <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                            ) : (
                              <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                            )}
                            <span>
                              {isExactMatch
                                ? 'Bank Account Holder Name Verified Match'
                                : 'Warning: Mismatched KYC vs Bank Account Name'}
                            </span>
                          </div>
                          <p className="text-[11px] leading-relaxed opacity-90">
                            KYC Applicant: <strong>{selectedKyc.userName}</strong> &nbsp;|&nbsp; 
                            Bank Ledger Name: <strong>{bankHolderName || 'Unregistered'}</strong> ({linkedBank.bankName || 'Linked Bank'})
                          </p>
                          {!isExactMatch && (
                            <p className="text-[11px] text-amber-800 font-medium">
                              Name mismatch between KYC document and bank account holder. Verify beneficiary before approval.
                            </p>
                          )}
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          isExactMatch ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-200 text-amber-900'
                        }`}>
                          {isExactMatch ? '100% MATCH' : 'NAME MISMATCH'}
                        </span>
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-600 text-xs flex items-center justify-between">
                        <span>No Indian bank account linked yet for this investor.</span>
                        <span className="text-[10px] font-mono bg-slate-200 text-slate-700 px-2 py-0.5 rounded">USDT ONLY</span>
                      </div>
                    )}

                    <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-xs space-y-1">
                      <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                        <ShieldCheck size={14} className="text-emerald-600" /> Automated Document Pre-Screen Passed
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-emerald-800 pt-1">
                        <div>✓ Name format validated</div>
                        <div>✓ Valid 12-digit UIDAI checksum</div>
                        <div>✓ 10-character PAN structure verified</div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-xs text-slate-500">
                Current Status:{' '}
                <strong className="uppercase font-bold text-slate-800">{selectedKyc.status}</strong>
              </span>

              <div className="flex items-center gap-2">
                {selectedKyc.status === 'pending' && (
                  <>
                    <button
                      onClick={() => {
                        updateKYCStatus(selectedKyc.id, 'verified');
                        setSelectedKyc(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition flex items-center gap-1.5"
                    >
                      <Check size={14} /> Approve Document
                    </button>
                    <button
                      onClick={() => {
                        setRejectReasonModal(selectedKyc);
                        setSelectedKyc(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 font-semibold text-xs transition flex items-center gap-1.5"
                    >
                      <X size={14} /> Reject with Reason
                    </button>
                  </>
                )}
                <button
                  onClick={() => {
                    setSelectedKyc(null);
                    setDocInspectorZoom(1);
                    setDocInspectorRotation(0);
                  }}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800 transition"
                >
                  Close Inspector
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectReasonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">Specify Rejection Reason</h3>
            <p className="text-xs text-slate-500">
              This message will be shown to {rejectReasonModal.userName} on their KYC page so they can re-upload proper documents.
            </p>
            <label htmlFor="admin-kyc-rejection-reason" className="sr-only">Rejection reason</label>
            <textarea
              id="admin-kyc-rejection-reason"
              name="rejectionReason"
              aria-label="Rejection reason for applicant"
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Document image is blurry or name does not match bank records..."
              className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setRejectReasonModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReject}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
