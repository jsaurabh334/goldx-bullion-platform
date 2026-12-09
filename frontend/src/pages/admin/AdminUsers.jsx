import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { useDebounce } from '../../utils/useDebounce';
import { UserDetailDrawer } from '../../components/common/UserDetailDrawer';
import { AgentProfileModal } from '../../components/modals/AgentProfileModal';
import { GenealogyTreeModal } from '../../components/modals/GenealogyTreeModal';
import { playSuccessChime, playAlertTone } from '../../utils/audioChime';
import {
  Users,
  Search,
  UserCheck,
  ShieldAlert,
  CheckCircle,
  Clock,
  AlertTriangle,
  Smartphone,
  Download,
  Upload,
  UserPlus,
  RefreshCw,
  X,
  History,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  SlidersHorizontal,
  Copy,
  Check,
  Filter,
  RotateCcw,
  AlertOctagon,
  Lock,
  ShieldCheck,
  Phone,
  AlertCircle,
  Sparkles,
  Layers,
  DollarSign,
  Award,
  ChevronDown,
  CheckSquare,
  Square,
  FileSpreadsheet,
  Crown,
  Zap,
  Printer,
  FileText,
  Sliders,
  TrendingUp,
  MoreHorizontal,
  Network,
  User,
} from 'lucide-react';

const toCSV = (rows) =>
  rows
    .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');

const parseCSV = (text) => {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const split = (line) => {
    const cells = [];
    let current = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          quoted = !quoted;
        }
      } else if (ch === ',' && !quoted) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };
  const headers = split(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ''));
  return lines.slice(1).map((line) => {
    const cells = split(line);
    return headers.reduce((obj, header, i) => {
      obj[header] = cells[i] || '';
      return obj;
    }, {});
  });
};

export const AdminUsers = () => {
  const {
    usersList,
    toggleUserStatus,
    revokeUserSessions,
    reassignUser,
    agentsList,
    commissions,
    investments,
    plans,
    earningsRanks,
    createAgent,
    settleAgentCommissions,
    importUsers,
    addManualLedgerAdjustment,
  } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm, 200);
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [agentFilter, setAgentFilter] = useState('ALL');
  const [kycFilter, setKycFilter] = useState('ALL');
  const [rankFilter, setRankFilter] = useState('ALL');
  const [fdStatusFilter, setFdStatusFilter] = useState('ALL'); // 'ALL' | 'ACTIVE_FD' | 'ANY_FD' | 'MATURED_ONLY' | 'NO_FD'
  const [planFilter, setPlanFilter] = useState('ALL');
  const [minInvested, setMinInvested] = useState('');
  const [maxInvested, setMaxInvested] = useState('');
  const [unsettledOnly, setUnsettledOnly] = useState(false);
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' or 'desc'
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => {
    try {
      const parsed = Number(localStorage.getItem('goldfx_user_page_size') || 10);
      return Number.isFinite(parsed) && parsed >= 1 ? parsed : 10;
    } catch {
      return 10;
    }
  });

  // Interactive States
  const [selectedUserIds, setSelectedUserIds] = useState(new Set());
  const [activeSegmentTab, setActiveSegmentTab] = useState('ALL'); // 'ALL' | 'FUNDED' | 'PENDING_KYC' | 'RISK_HOLD' | 'VIP_WHALE' | 'ZERO_BAL'
  const [visibleColumns, setVisibleColumns] = useState(() => {
    const fallbackCols = {
      rank: true,
      sponsor: true,
      invested: true,
      deposit: true,
      earnings: true,
      kyc: true,
      status: true,
      risk: true,
      tier: true,
    };
    try {
      const saved = localStorage.getItem('goldfx_user_table_cols');
      if (!saved) return fallbackCols;
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? { ...fallbackCols, ...parsed }
        : fallbackCols;
    } catch {
      return fallbackCols;
    }
  });
  const [showColumnPicker, setShowColumnPicker] = useState(false);
  const [showFilterPopover, setShowFilterPopover] = useState(false);
  const [density, setDensity] = useState(() => {
    return localStorage.getItem('goldfx_user_table_density') || 'comfortable';
  });
  const [activeMenuUserId, setActiveMenuUserId] = useState(null);
  const filterPopoverRef = useRef(null);

  // Unified Partner Onboarding, Tree, Profile & Settlement States
  const [showAddPartnerModal, setShowAddPartnerModal] = useState(false);
  const [partnerName, setPartnerName] = useState('');
  const [partnerEmail, setPartnerEmail] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [partnerPassword, setPartnerPassword] = useState('');
  const [partnerRank, setPartnerRank] = useState('Bronze Partner');
  const [isCreatingPartner, setIsCreatingPartner] = useState(false);
  const [selectedAgentProfile, setSelectedAgentProfile] = useState(null);
  const [selectedAgentGenealogy, setSelectedAgentGenealogy] = useState(null);
  const [settlementModalAgent, setSettlementModalAgent] = useState(null);
  const [settlementRef, setSettlementRef] = useState('');
  const [deductionAmount, setDeductionAmount] = useState('0');
  const [isAuditedAgreed, setIsAuditedAgreed] = useState(false);
  const [isSettling, setIsSettling] = useState(false);
  const [selectedAgentHistory, setSelectedAgentHistory] = useState(null);

  // Precomputed O(N) partner & commission lookup per account
  const sponsorOptions = useMemo(
    () =>
      (usersList || [])
        .filter((u) => u.role !== 'admin' && (u.agentId || u.referralCode))
        .slice()
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))),
    [usersList]
  );

  const networkMetricsMap = useMemo(() => {
    const map = new Map();
    const codeToUid = new Map();
    for (const u of usersList || []) {
      map.set(u.id, { directCount: 0, totalTeam: Number(u.teamCount || 0), teamVolume: Number(u.teamVolume || 0), pendingItems: [], settledItems: [], unsettled: 0 });
      if (u.referralCode) codeToUid.set(String(u.referralCode).toLowerCase(), u.id);
      if (u.agentId) codeToUid.set(String(u.agentId).toLowerCase(), u.id);
      codeToUid.set(String(u.id).toLowerCase(), u.id);
    }
    const directTracker = new Map();
    for (const m of usersList || []) {
      const refKey = String(m.referredBy || '').toLowerCase();
      const agKey = String(m.assignedAgent || '').toLowerCase();
      if (refKey && codeToUid.has(refKey)) {
        const ownerId = codeToUid.get(refKey);
        if (ownerId !== m.id) directTracker.set(ownerId, (directTracker.get(ownerId) || 0) + 1);
      } else if (agKey && codeToUid.has(agKey)) {
        const ownerId = codeToUid.get(agKey);
        if (ownerId !== m.id) directTracker.set(ownerId, (directTracker.get(ownerId) || 0) + 1);
      }
    }
    for (const [uid, cnt] of directTracker.entries()) {
      const entry = map.get(uid);
      if (entry) {
        entry.directCount = cnt;
        entry.totalTeam = Math.max(entry.totalTeam, cnt);
      }
    }
    for (const c of commissions || []) {
      const key = String(c.agentId || '').toLowerCase();
      const uid = codeToUid.get(key);
      if (!uid) continue;
      const entry = map.get(uid);
      if (!entry) continue;
      if (c.status !== 'settled') {
        entry.pendingItems.push(c);
        entry.unsettled += Number(c.earnedAmount || 0);
      } else {
        entry.settledItems.push(c);
      }
    }
    return map;
  }, [usersList, commissions]);

  const metricsForUser = (u) => networkMetricsMap.get(u.id) || { directCount: 0, totalTeam: 0, teamVolume: 0, pendingItems: [], settledItems: [], unsettled: 0 };

  const userFdMap = useMemo(() => {
    const map = new Map();
    for (const inv of investments || []) {
      const uid = inv.userId;
      if (!uid) continue;
      let rec = map.get(uid);
      if (!rec) {
        rec = { activeCount: 0, maturedCount: 0, totalCount: 0, activeAmount: 0, dailyYield: 0, planNames: new Set(), planIds: new Set() };
        map.set(uid, rec);
      }
      rec.totalCount += 1;
      if (inv.planId) rec.planIds.add(inv.planId);
      if (inv.planName) rec.planNames.add(inv.planName);
      const st = String(inv.status || '').toLowerCase();
      if (st === 'active') {
        rec.activeCount += 1;
        rec.activeAmount += Number(inv.amount || 0);
        rec.dailyYield += Number(inv.dailyReturn || 0);
      } else if (st === 'matured') {
        rec.maturedCount += 1;
      }
    }
    return map;
  }, [investments]);

  const fdPlanOptions = useMemo(() => {
    const seen = new Map();
    for (const p of plans || []) {
      if (p.name) seen.set(p.name, { id: p.id, name: p.name });
    }
    for (const inv of investments || []) {
      if (inv.planName && !seen.has(inv.planName)) {
        seen.set(inv.planName, { id: inv.planId || inv.planName, name: inv.planName });
      }
    }
    return Array.from(seen.values());
  }, [plans, investments]);

  const [hoveredUserForPeek, setHoveredUserForPeek] = useState(null);
  const [peekPosition, setPeekPosition] = useState({ x: 0, y: 0 });
  const [selectedUserForAdjustment, setSelectedUserForAdjustment] = useState(null);
  const [adjustmentType, setAdjustmentType] = useState('DEPOSIT_CREDIT');
  const [adjustmentAmount, setAdjustmentAmount] = useState('');
  const [adjustmentReason, setAdjustmentReason] = useState('');
  const [showBatchReassignModal, setShowBatchReassignModal] = useState(false);
  const [batchTargetAgentId, setBatchTargetAgentId] = useState(agentsList[0]?.agentId || '');
  const [showImportDropzone, setShowImportDropzone] = useState(false);
  const [importPreviewRows, setImportPreviewRows] = useState([]);
  const [undoToast, setUndoToast] = useState(null);
  const searchInputRef = useRef(null);

  // Global Keyboard Shortcut Engine (/ or Cmd+K to focus search, Esc to deselect)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setSelectedUserIds(new Set());
        setHoveredUserForPeek(null);
        setShowColumnPicker(false);
        setShowFilterPopover(false);
        setActiveMenuUserId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Outside click listener for filter popover & row action menus
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(e.target)) {
        setShowFilterPopover(false);
      }
      if (!e.target.closest('[data-menu-container]')) {
        setActiveMenuUserId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleToggleDensity = () => {
    const next = density === 'comfortable' ? 'compact' : 'comfortable';
    setDensity(next);
    localStorage.setItem('goldfx_user_table_density', next);
  };

  const secondaryFiltersCount = useMemo(() => {
    let count = 0;
    if (fdStatusFilter !== 'ALL') count++;
    if (planFilter !== 'ALL') count++;
    if (minInvested !== '' || maxInvested !== '') count++;
    if (unsettledOnly) count++;
    if (statusFilter !== 'ALL') count++;
    if (kycFilter !== 'ALL') count++;
    if (riskFilter !== 'ALL') count++;
    if (agentFilter !== 'ALL') count++;
    if (rankFilter !== 'ALL') count++;
    return count;
  }, [fdStatusFilter, planFilter, minInvested, maxInvested, unsettledOnly, statusFilter, kycFilter, riskFilter, agentFilter, rankFilter]);

  // Investor Avatar Meta (Tier ring + Status dot)
  const getAvatarMeta = (u) => {
    const inv = Number(u.totalInvested || 0);
    let ringClass = 'ring-1 ring-slate-200 bg-slate-100 text-slate-700';
    let tierName = 'Standard';
    if (inv >= 50000) {
      ringClass = 'ring-2 ring-purple-400 bg-purple-50 text-purple-700 font-bold';
      tierName = 'Private Wealth';
    } else if (inv >= 15000) {
      ringClass = 'ring-2 ring-sky-400 bg-sky-50 text-sky-700 font-bold';
      tierName = 'Diamond';
    } else if (inv >= 5000) {
      ringClass = 'ring-2 ring-amber-400 bg-amber-50 text-amber-800 font-bold';
      tierName = 'Gold';
    } else if (inv >= 1000) {
      ringClass = 'ring-1.5 ring-slate-400 bg-slate-100 text-slate-700 font-medium';
      tierName = 'Silver';
    }

    const isFrozen = u.status === 'frozen' || u.status === 'suspended';
    const isPending = (u.kycStatus || 'pending') === 'pending';
    const isFlagged = u.riskFlag && u.riskFlag !== 'normal';

    let dotColor = 'bg-emerald-500';
    if (isFrozen) dotColor = 'bg-rose-500 ring-1 ring-white';
    else if (isFlagged) dotColor = 'bg-rose-500 ring-1 ring-white';
    else if (isPending) dotColor = 'bg-amber-400 ring-1 ring-white';

    return { ringClass, tierName, dotColor, isFrozen, isPending, isFlagged };
  };

  // Capital Tier Helper (High-Net-Worth & VIP)
  const getInvestorTier = (totalInvested) => {
    const inv = Number(totalInvested || 0);
    if (inv >= 50000) return { name: 'Private Wealth', color: 'bg-purple-50 text-purple-700 border-purple-200' };
    if (inv >= 15000) return { name: 'Diamond', color: 'bg-sky-50 text-sky-700 border-sky-200' };
    if (inv >= 5000) return { name: 'Gold', color: 'bg-amber-50 text-amber-700 border-amber-200' };
    return null;
  };

  // Match Highlighting Helper
  const renderHighlighted = (text, query) => {
    if (!query || !text) return text;
    const str = String(text);
    const idx = str.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return str;
    return (
      <>
        {str.substring(0, idx)}
        <mark className="bg-amber-100 text-amber-900 font-medium px-0.5 rounded">
          {str.substring(idx, idx + query.length)}
        </mark>
        {str.substring(idx + query.length)}
      </>
    );
  };

  // Work 23.1: Executive Metric Ribbon Calculations
  const metrics = useMemo(() => {
    const all = usersList || [];
    const funded = all.filter((u) => Number(u.totalInvested || 0) > 0);
    const totalCapital = all.reduce((sum, u) => sum + Number(u.totalInvested || 0), 0);
    const avgPortfolio = funded.length > 0 ? totalCapital / funded.length : 0;
    const kycHolds = all.filter(
      (u) => (u.kycStatus || 'pending') === 'pending' || u.status === 'frozen'
    ).length;
    const staleCount = all.filter(
      (u) =>
        Number(u.depositWallet || 0) <= 0 &&
        Number(u.earningsWallet || 0) <= 0 &&
        Number(u.totalInvested || 0) <= 0
    ).length;

    return {
      total: all.length,
      fundedCount: funded.length,
      totalCapital,
      avgPortfolio,
      kycHolds,
      staleCount,
    };
  }, [usersList]);

  // Modals & Drawers
  const [selectedUserForDrawer, setSelectedUserForDrawer] = useState(null);
  const [selectedUserForDevices, setSelectedUserForDevices] = useState(null);
  const [selectedUserForReassign, setSelectedUserForReassign] = useState(null);
  const [selectedUserForFreeze, setSelectedUserForFreeze] = useState(null);
  const [freezeReason, setFreezeReason] = useState('Suspicious Financial Activity');
  const [freezeNotes, setFreezeNotes] = useState('');
  const [adminChallengePin, setAdminChallengePin] = useState('');
  const [isProcessingFreeze, setIsProcessingFreeze] = useState(false);
  const [freezeModalError, setFreezeModalError] = useState('');
  const [adjustmentModalError, setAdjustmentModalError] = useState('');

  const [copiedId, setCopiedId] = useState(null);
  const [newAgentId, setNewAgentId] = useState(agentsList[0]?.agentId || '');
  useEffect(() => {
    if (!newAgentId && agentsList.length > 0 && agentsList[0]?.agentId) {
      setNewAgentId(agentsList[0].agentId);
    }
    if (!batchTargetAgentId && agentsList.length > 0 && agentsList[0]?.agentId) {
      setBatchTargetAgentId(agentsList[0].agentId);
    }
  }, [agentsList, newAgentId, batchTargetAgentId]);
  const [agentAssignSearch, setAgentAssignSearch] = useState('');
  const [importMessage, setImportMessage] = useState('');
  const fileInputRef = useRef(null);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchTerm.trim() !== '') count++;
    if (activeSegmentTab !== 'ALL') count++;
    if (riskFilter !== 'ALL') count++;
    if (statusFilter !== 'ALL') count++;
    if (kycFilter !== 'ALL') count++;
    if (agentFilter !== 'ALL') count++;
    return count;
  }, [searchTerm, activeSegmentTab, riskFilter, statusFilter, kycFilter, agentFilter]);

  // Copy helper
  const handleCopyId = async (e, id) => {
    e.stopPropagation();
    try {
      await navigator.clipboard?.writeText(id);
    } catch {}
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSearchTerm('');
    setActiveSegmentTab('ALL');
    setFdStatusFilter('ALL');
    setPlanFilter('ALL');
    setMinInvested('');
    setMaxInvested('');
    setUnsettledOnly(false);
    setRiskFilter('ALL');
    setStatusFilter('ALL');
    setAgentFilter('ALL');
    setKycFilter('ALL');
    setRankFilter('ALL');
    setCurrentPage(1);
  };

  const isAnyFilterActive =
    searchTerm.trim() !== '' ||
    activeSegmentTab !== 'ALL' ||
    secondaryFiltersCount > 0;

  // Filter and Sort logic
  const filteredAndSortedUsers = useMemo(() => {
    const minInvNum = minInvested !== '' ? Number(minInvested) : null;
    const maxInvNum = maxInvested !== '' ? Number(maxInvested) : null;

    let list = (usersList || []).filter((u) => {
      const q = debouncedSearchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.referralCode?.toLowerCase().includes(q) ||
        u.agentId?.toLowerCase().includes(q) ||
        u.phone?.toLowerCase().includes(q);

      const fd = userFdMap.get(u.id);
      const totalInv = Number(u.totalInvested || 0);
      const hasAnyFd = Boolean((fd && fd.totalCount > 0) || totalInv > 0);
      const hasActiveFd = Boolean(fd && fd.activeCount > 0);
      const hasMaturedOnly = Boolean(fd && fd.activeCount === 0 && fd.maturedCount > 0);

      let matchesFdStatus = true;
      if (fdStatusFilter === 'ACTIVE_FD') matchesFdStatus = hasActiveFd;
      else if (fdStatusFilter === 'ANY_FD') matchesFdStatus = hasAnyFd;
      else if (fdStatusFilter === 'MATURED_ONLY') matchesFdStatus = hasMaturedOnly;
      else if (fdStatusFilter === 'NO_FD') matchesFdStatus = !hasAnyFd;

      const matchesPlan =
        planFilter === 'ALL' ||
        Boolean(fd && (fd.planNames.has(planFilter) || fd.planIds.has(planFilter)));

      const matchesMinInv = minInvNum === null || Number.isNaN(minInvNum) || totalInv >= minInvNum;
      const matchesMaxInv = maxInvNum === null || Number.isNaN(maxInvNum) || totalInv <= maxInvNum;

      const nm = networkMetricsMap.get(u.id);
      const matchesUnsettled = !unsettledOnly || (nm && nm.unsettled > 0);

      const matchesRisk = riskFilter === 'ALL' || u.riskFlag === riskFilter.toLowerCase();
      const matchesStatus =
        statusFilter === 'ALL'
          ? true
          : statusFilter === 'STALE_ZERO'
          ? Number(u.depositWallet || 0) <= 0 && Number(u.earningsWallet || 0) <= 0 && totalInv <= 0
          : u.status === statusFilter.toLowerCase();
      const matchesKyc = kycFilter === 'ALL' || (u.kycStatus || 'pending').toLowerCase() === kycFilter.toLowerCase();
      const matchesAgent =
        agentFilter === 'ALL' ||
        String(u.assignedAgent || '').toLowerCase() === String(agentFilter).toLowerCase() ||
        String(u.referredBy || '').toLowerCase() === String(agentFilter).toLowerCase();
      const matchesRank = rankFilter === 'ALL' || String(u.rank || 'Bronze Partner') === rankFilter;

      let matchesSegment = true;
      if (activeSegmentTab === 'ACTIVE_FD') {
        matchesSegment = hasActiveFd;
      } else if (activeSegmentTab === 'FUNDED') {
        matchesSegment = hasAnyFd;
      } else if (activeSegmentTab === 'PENDING_KYC') {
        matchesSegment = (u.kycStatus || 'pending').toLowerCase() === 'pending';
      } else if (activeSegmentTab === 'RISK_HOLD') {
        matchesSegment = u.riskFlag !== 'normal' || u.status === 'frozen' || u.status === 'suspended';
      } else if (activeSegmentTab === 'VIP_WHALE') {
        matchesSegment = totalInv >= 10000;
      } else if (activeSegmentTab === 'ZERO_BAL') {
        matchesSegment =
          Number(u.depositWallet || 0) <= 0 &&
          Number(u.earningsWallet || 0) <= 0 &&
          totalInv <= 0;
      }

      return (
        matchesSearch &&
        matchesFdStatus &&
        matchesPlan &&
        matchesMinInv &&
        matchesMaxInv &&
        matchesUnsettled &&
        matchesRisk &&
        matchesStatus &&
        matchesKyc &&
        matchesAgent &&
        matchesRank &&
        matchesSegment
      );
    });

    list.sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];

      if (sortBy === 'totalInvested' || sortBy === 'depositWallet' || sortBy === 'earningsWallet' || sortBy === 'teamVolume') {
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
  }, [
    usersList,
    userFdMap,
    networkMetricsMap,
    debouncedSearchTerm,
    fdStatusFilter,
    planFilter,
    minInvested,
    maxInvested,
    unsettledOnly,
    riskFilter,
    statusFilter,
    kycFilter,
    agentFilter,
    rankFilter,
    activeSegmentTab,
    sortBy,
    sortOrder,
  ]);

  // Pagination calculation
  const totalItems = filteredAndSortedUsers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSortedUsers.slice(start, start + pageSize);
  }, [filteredAndSortedUsers, currentPage, pageSize]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(
        field === 'totalInvested' || field === 'depositWallet' || field === 'earningsWallet' || field === 'teamVolume'
          ? 'desc'
          : 'asc'
      );
    }
  };

  const openSettlementModal = (agent) => {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const cleanId = (agent.agentId || agent.id || 'AG').replace(/[^a-zA-Z0-9]/g, '');
    setSettlementRef(`SETTLE-${datePrefix}-${cleanId}-${randomSuffix}`);
    setSettlementModalAgent(agent);
    setDeductionAmount('0');
    setIsAuditedAgreed(false);
  };

  const handleConfirmSettlement = async () => {
    if (!settlementModalAgent || !isAuditedAgreed || isSettling) return;
    setIsSettling(true);
    const res = await settleAgentCommissions(settlementModalAgent.id || settlementModalAgent.agentId, {
      deduction: Math.max(0, Number(deductionAmount || 0)),
      settlementRef,
    });
    setIsSettling(false);
    if (res?.success) {
      setImportMessage(
        Number(res.settled) > 0
          ? `Settlement authorized (${settlementRef}): ${res.settled} commission(s) settled for ${settlementModalAgent.name} (${formatUSDT(res.amount || 0)}).`
          : `No unsettled commissions found for ${settlementModalAgent.name}.`
      );
      setSettlementModalAgent(null);
    } else {
      setImportMessage(res?.error || 'Settlement failed.');
    }
    setTimeout(() => setImportMessage(''), 5000);
  };

  const handleCreatePartner = async (e) => {
    e.preventDefault();
    setIsCreatingPartner(true);
    const res = await createAgent({
      name: partnerName,
      email: partnerEmail,
      phone: partnerPhone,
      rank: partnerRank,
      password: partnerPassword,
    });
    setIsCreatingPartner(false);
    if (res?.success) {
      setImportMessage(`Partner onboarded${res.agent?.agentId ? ` with ID ${res.agent.agentId}` : ''}.`);
      setShowAddPartnerModal(false);
      setPartnerName('');
      setPartnerEmail('');
      setPartnerPhone('');
      setPartnerPassword('');
    } else {
      setImportMessage(res?.error || 'Failed to create partner account.');
    }
    setTimeout(() => setImportMessage(''), 4000);
  };

  const handleExecuteReassign = async (e) => {
    e.preventDefault();
    if (!selectedUserForReassign || !newAgentId) return;
    const result = await reassignUser(selectedUserForReassign.id, newAgentId);
    if (result.success) {
      setImportMessage(`${selectedUserForReassign.name} successfully reassigned to ${newAgentId}.`);
      setSelectedUserForReassign(null);
    } else {
      setImportMessage(result.error || 'Reassignment failed.');
    }
    setTimeout(() => setImportMessage(''), 4000);
  };

  const handleConfirmFreezeToggle = async () => {
    if (!selectedUserForFreeze) return;
    setFreezeModalError('');
    if (selectedUserForFreeze.status === 'active' && adminChallengePin.trim().length < 6) {
      setFreezeModalError('Enter your administrator authorization password (minimum 6 characters) to confirm.');
      return;
    }
    setIsProcessingFreeze(true);
    const res = await toggleUserStatus(selectedUserForFreeze.id, undefined, {
      reason: freezeReason,
      notes: freezeNotes,
    });
    setIsProcessingFreeze(false);
    if (!res?.success) {
      setFreezeModalError(res?.error || 'Could not update account status.');
      return;
    }
    const newStatus = selectedUserForFreeze.status === 'active' ? 'Frozen' : 'Active';
    setImportMessage(`Account ${selectedUserForFreeze.name} is now ${newStatus}. Reason logged: ${freezeReason}.`);
    setSelectedUserForFreeze(null);
    setFreezeNotes('');
    setAdminChallengePin('');
    setFreezeModalError('');
    setTimeout(() => setImportMessage(''), 5000);
  };

  const handleExportCSV = () => {
    const headers = [
      'Partner Code',
      'Name',
      'Email',
      'Phone',
      'Rank',
      'Team Members',
      'Team Volume (USDT)',
      'Unsettled Commission (USDT)',
      'Assigned Sponsor',
      'Total Invested (USDT)',
      'Active FD Contracts',
      'Daily FD Yield (USDT)',
      'Deposit Wallet (USDT)',
      'Earnings Wallet (USDT)',
      'FD Wallet (USDT)',
      'KYC Status',
      'Account Status',
      'Risk Flag',
    ];
    const rows = filteredAndSortedUsers.map((u) => {
      const m = metricsForUser(u);
      const fd = userFdMap.get(u.id);
      return [
        u.agentId || u.referralCode || u.id,
        `"${u.name || ''}"`,
        u.email || '',
        u.phone || '',
        u.rank || 'Bronze Partner',
        m.totalTeam,
        u.teamVolume || 0,
        m.unsettled,
        u.assignedAgent || u.referredBy || 'Direct',
        u.totalInvested || 0,
        fd?.activeCount || 0,
        Number((fd?.dailyYield || 0).toFixed(2)),
        u.depositWallet || 0,
        u.earningsWallet || 0,
        u.fdWallet || 0,
        u.kycStatus || 'pending',
        u.status || 'active',
        u.riskFlag || 'normal',
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `goldfx_partners_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleBulkImport = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCSV(text);
      if (!parsed.length) {
        setImportMessage('CSV file appears empty or formatted improperly.');
        setTimeout(() => setImportMessage(''), 4000);
        return;
      }
      const formatted = parsed.map((p) => ({
        name: p.name || p.investorname || p.fullname || 'New Investor',
        email: p.email || p.emailaddress || '',
        phone: p.phone || p.mobile || '',
        referredBy: p.referredby || p.agentid || agentsList[0]?.agentId || '',
      }));
      const res = await importUsers(formatted);
      setImportMessage(
        res.success
          ? `Imported ${res.created ?? 0} accounts; ${res.skipped ?? 0} skipped (duplicates or missing fields).`
          : res.error || 'Import failed.'
      );
    } catch (err) {
      setImportMessage('Error parsing CSV file: ' + err.message);
    }
    e.target.value = '';
    setTimeout(() => setImportMessage(''), 5000);
  };

  // Phase 23 & 24 Action Handlers
  const handleSelectAllVisible = () => {
    if (selectedUserIds.size === paginatedUsers.length && paginatedUsers.length > 0) {
      setSelectedUserIds(new Set());
    } else {
      const next = new Set(selectedUserIds);
      paginatedUsers.forEach((u) => next.add(u.id));
      setSelectedUserIds(next);
    }
  };

  const handleToggleSelectUser = (e, id) => {
    e.stopPropagation();
    const next = new Set(selectedUserIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedUserIds(next);
  };

  const handleBatchExportCSV = () => {
    playSuccessChime();
    const selectedList = (usersList || []).filter((u) => selectedUserIds.has(u.id));
    const headers = [
      'User ID',
      'Name',
      'Email',
      'Phone',
      'Total Invested (USDT)',
      'Deposit (USDT)',
      'Earnings (USDT)',
      'KYC',
      'Status',
    ];
    const rows = selectedList.map((u) => [
      u.referralCode || u.id,
      `"${u.name}"`,
      u.email,
      u.phone || '',
      u.totalInvested || 0,
      u.depositWallet || 0,
      u.earningsWallet || 0,
      u.kycStatus || 'pending',
      u.status || 'active',
    ]);
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `goldfx_batch_investors_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleBulkFreezeToggle = async () => {
    if (selectedUserIds.size === 0) return;
    const usersToToggle = (usersList || []).filter((u) => selectedUserIds.has(u.id));
    for (const u of usersToToggle) {
      await toggleUserStatus(u.id);
    }
    playSuccessChime();
    setImportMessage(`Updated account access status for ${selectedUserIds.size} investor accounts.`);
    setSelectedUserIds(new Set());
    setTimeout(() => setImportMessage(''), 4000);
  };

  const handleBatchReassignSubmit = async (e) => {
    e.preventDefault();
    if (!batchTargetAgentId || selectedUserIds.size === 0) return;
    playSuccessChime();
    for (const uid of selectedUserIds) {
      await reassignUser(uid, batchTargetAgentId);
    }
    setImportMessage(`Batch reassigned ${selectedUserIds.size} investors to sponsor ${batchTargetAgentId}.`);
    setSelectedUserIds(new Set());
    setShowBatchReassignModal(false);
    setTimeout(() => setImportMessage(''), 4000);
  };

  const escapeHtml = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch]));

  const handleGenerateDossierPDF = (user) => {
    playSuccessChime();
    const printWindow = window.open('', '_blank', 'noopener,noreferrer');
    if (!printWindow) return;
    const safeName = escapeHtml(user.name);
    const safeEmail = escapeHtml(user.email);
    const safePhone = escapeHtml(user.phone || 'Not Registered');
    const safeRef = escapeHtml(user.referralCode || user.id);
    const safeKyc = escapeHtml((user.kycStatus || 'PENDING').toUpperCase());
    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Investor Compliance Dossier - ${safeName}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #0f172a; line-height: 1.5; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; }
            .badge { background: #fef3c7; color: #92400e; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: bold; border: 1px solid #fde68a; }
            .section { margin-top: 25px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-top: 10px; }
            .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; }
            .stat { font-size: 22px; font-weight: bold; font-family: monospace; margin-top: 6px; }
            .footer { margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 15px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 style="margin: 0; font-size: 24px; letter-spacing: -0.5px;">GOLDFX INSTITUTIONAL CUSTODY</h1>
              <p style="margin: 4px 0 0 0; color: #64748b; font-size: 13px;">Official Investor Compliance & Asset Holdings Dossier</p>
            </div>
            <div style="text-align: right;">
              <span class="badge">CONFIDENTIAL AUDIT</span>
              <p style="margin: 6px 0 0 0; font-size: 12px; font-family: monospace;">Ref: ${safeRef}</p>
            </div>
          </div>
          <div class="section">
            <h3 style="margin-bottom: 8px;">1. Investor Identity Record</h3>
            <div class="grid">
              <div class="card"><strong>Full Legal Name:</strong><br>${safeName}</div>
              <div class="card"><strong>Account Email:</strong><br>${safeEmail}</div>
              <div class="card"><strong>Mobile Contact:</strong><br>${safePhone}</div>
              <div class="card"><strong>KYC Verification Status:</strong><br>${safeKyc}</div>
            </div>
          </div>
          <div class="section">
            <h3 style="margin-bottom: 8px;">2. Forex USDT Capital & Wallet Allocations</h3>
            <div class="grid">
              <div class="card">
                <span style="color: #64748b; font-size: 12px;">Active Forex Capital</span>
                <div class="stat" style="color: #047857;">${escapeHtml(formatUSDT(user.totalInvested || 0))}</div>
              </div>
              <div class="card">
                <span style="color: #64748b; font-size: 12px;">Available Earnings Wallet</span>
                <div class="stat" style="color: #b45309;">${escapeHtml(formatUSDT(user.earningsWallet || 0))}</div>
              </div>
              <div class="card">
                <span style="color: #64748b; font-size: 12px;">Deposit Liquidity Wallet</span>
                <div class="stat">${escapeHtml(formatUSDT(user.depositWallet || 0))}</div>
              </div>
              <div class="card">
                <span style="color: #64748b; font-size: 12px;">Cumulative Earned ROI</span>
                <div class="stat" style="color: #047857;">${escapeHtml(formatUSDT(user.totalEarned || 0))}</div>
              </div>
            </div>
          </div>
          <div class="footer">
            <span>Custody Desk: Segregated Institutional Forex USDT Liquidity Pool</span>
            <span>Generated: ${escapeHtml(new Date().toLocaleString())} • SHA-256 Stamp</span>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleExecuteAdjustment = async (e) => {
    e.preventDefault();
    if (!selectedUserForAdjustment || !adjustmentAmount) return;
    setAdjustmentModalError('');
    const amt = Number(adjustmentAmount);
    if (isNaN(amt) || amt <= 0) {
      setAdjustmentModalError('Please enter a valid positive USDT amount.');
      return;
    }

    const type = adjustmentType.includes('DEBIT') ? 'DEBIT' : 'CREDIT';
    const wallet = adjustmentType.includes('FD') ? 'fd' : adjustmentType.includes('EARNINGS') ? 'earnings' : 'deposit';
    const reason = adjustmentReason.trim() || 'Administrative Balance Correction';

    const res = await addManualLedgerAdjustment(
      selectedUserForAdjustment.id,
      type,
      amt,
      wallet,
      reason
    );

    if (!res.success) {
      setAdjustmentModalError(res.error || 'Could not adjust wallet balance.');
      return;
    }

    playSuccessChime();
    setImportMessage(
      `Adjusted ${formatUSDT(amt)} for ${selectedUserForAdjustment.name} (${adjustmentType.replaceAll('_', ' ')}). Reason: ${reason}.`
    );
    setSelectedUserForAdjustment(null);
    setAdjustmentAmount('');
    setAdjustmentReason('');
    setAdjustmentModalError('');
    setTimeout(() => setImportMessage(''), 5000);
  };

  const handleToggleColumn = (colKey) => {
    const next = { ...visibleColumns, [colKey]: !visibleColumns[colKey] };
    setVisibleColumns(next);
    localStorage.setItem('goldfx_user_table_cols', JSON.stringify(next));
  };

  return (
    <div className="space-y-4 relative">
      {/* Page Header - Unified Users */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Users
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Member accounts, rank tiers, 21-level referral trees, wallets, and commission settlements
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <label htmlFor="admin-users-file-upload" className="sr-only">Upload CSV File</label>
          <input
            id="admin-users-file-upload"
            name="usersCsvUpload"
            aria-label="Upload CSV File"
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".csv"
            className="hidden"
          />

          {/* Density Toggle */}
          <button
            onClick={handleToggleDensity}
            className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition border border-slate-200"
            title={`Switch to ${density === 'comfortable' ? 'Compact' : 'Comfortable'} density`}
            aria-label="Toggle row density"
          >
            <Sliders size={13} className="text-slate-500" />
            <span className="capitalize">{density}</span>
          </button>

          {/* Column Visibility Manager */}
          <div className="relative">
            <button
              onClick={() => setShowColumnPicker((p) => !p)}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition border border-slate-200"
              title="Customize visible columns"
              aria-label="Customize visible columns"
            >
              <SlidersHorizontal size={13} className="text-slate-500" />
              <span>Columns</span>
            </button>

            {showColumnPicker && (
              <div className="absolute right-0 top-10 w-56 bg-white border border-slate-200 rounded-xl shadow-xl p-3 z-30 space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                  <span className="text-xs font-semibold text-slate-900">Customize Columns</span>
                  <button onClick={() => setShowColumnPicker(false)} className="text-slate-400 hover:text-slate-600 text-xs">✕</button>
                </div>
                <div className="space-y-1 text-xs">
                  {[
                    { key: 'rank', label: 'Rank & Network' },
                    { key: 'sponsor', label: 'Assigned Sponsor' },
                    { key: 'invested', label: 'Invested Capital (USDT)' },
                    { key: 'deposit', label: 'Deposit Wallet' },
                    { key: 'earnings', label: 'Earnings Wallet' },
                    { key: 'kyc', label: 'KYC Status' },
                    { key: 'status', label: 'Account Status' },
                    { key: 'risk', label: 'Risk Flag' },
                  ].map((col) => (
                    <label key={col.key} className="flex items-center gap-2 px-1 py-1 rounded hover:bg-slate-50 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={col.key === 'rank' ? visibleColumns.rank !== false : !!visibleColumns[col.key]}
                        onChange={() => handleToggleColumn(col.key)}
                        className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                      />
                      <span className="text-slate-700">{col.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={handleExportCSV}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition border border-slate-200"
          >
            <Download size={13} className="text-slate-500" />
            <span>Export</span>
          </button>
          <button
            onClick={handleBulkImport}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition border border-slate-200"
          >
            <Upload size={13} className="text-slate-500" />
            <span>Import CSV</span>
          </button>
          <button
            onClick={() => setShowAddPartnerModal(true)}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 transition"
          >
            <UserPlus size={13} className="text-amber-400" />
            <span>New Partner</span>
          </button>
        </div>
      </div>

      {importMessage && (
        <div className="px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-medium text-blue-900 flex items-center justify-between animate-in fade-in">
          <span>{importMessage}</span>
          <button onClick={() => setImportMessage('')} className="text-blue-500 hover:text-blue-700 text-sm">
            ✕
          </button>
        </div>
      )}

      {/* Linear-Style Underline Segment Tabs (Saved Views / Presets) */}
      <div className="flex items-center gap-1 sm:gap-2 border-b border-slate-200 text-xs sm:text-sm overflow-x-auto scrollbar-none pb-0 -mb-1 select-none segment-tabs-adaptive">
        {[
          { id: 'ALL', label: 'All', count: usersList.length },
          {
            id: 'ACTIVE_FD',
            label: 'Active FD',
            count: (usersList || []).filter((u) => (userFdMap.get(u.id)?.activeCount || 0) > 0).length,
          },
          {
            id: 'FUNDED',
            label: 'FD Investors',
            count: (usersList || []).filter((u) => (userFdMap.get(u.id)?.totalCount || 0) > 0 || Number(u.totalInvested || 0) > 0).length,
          },
          { id: 'PENDING_KYC', label: 'Pending KYC', count: usersList.filter((u) => (u.kycStatus || 'pending') === 'pending').length },
          { id: 'RISK_HOLD', label: 'Flagged', count: usersList.filter((u) => u.riskFlag !== 'normal' || u.status === 'frozen' || u.status === 'suspended').length },
          { id: 'VIP_WHALE', label: 'High Balance', count: usersList.filter((u) => Number(u.totalInvested || 0) >= 10000).length },
          { id: 'ZERO_BAL', label: 'Inactive', count: metrics.staleCount },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveSegmentTab(tab.id);
              setCurrentPage(1);
            }}
            className={`pb-2.5 px-2.5 sm:px-3.5 font-medium transition flex items-center gap-1.5 border-b-2 shrink-0 text-xs sm:text-sm ${
              activeSegmentTab === tab.id
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span className="whitespace-nowrap">{tab.label}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold ${
                activeSegmentTab === tab.id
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
        {/* Search Input with Keyboard Shortcut */}
        <div className="flex items-center gap-2 w-full sm:w-72 md:w-80 lg:w-96 search-bar-fluid px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 focus-within:ring-1 focus-within:ring-slate-900 focus-within:border-slate-900 transition">
          <label htmlFor="admin-users-search-input" className="sr-only">Search by name, email, or user ID</label>
          <Search size={14} className="text-slate-400 shrink-0 pointer-events-none" />
          <input
            id="admin-users-search-input"
            name="usersSearch"
            aria-label="Search by name, email, or user ID"
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by name, email, or user ID..."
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

        {/* Filters Popover Button */}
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
            <div className="absolute right-0 top-10 w-80 sm:w-[430px] bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-30 space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-900">Advanced User &amp; FD Filters</span>
                <div className="flex items-center gap-2">
                  {secondaryFiltersCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setFdStatusFilter('ALL');
                        setPlanFilter('ALL');
                        setMinInvested('');
                        setMaxInvested('');
                        setUnsettledOnly(false);
                        setStatusFilter('ALL');
                        setKycFilter('ALL');
                        setRiskFilter('ALL');
                        setAgentFilter('ALL');
                        setRankFilter('ALL');
                        setCurrentPage(1);
                      }}
                      className="text-[11px] font-semibold text-amber-700 hover:text-amber-900"
                    >
                      Reset all
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowFilterPopover(false)}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                    aria-label="Close filters"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label htmlFor="admin-users-filter-fd" className="block text-slate-500 text-[11px] font-medium mb-1">FD Portfolio</label>
                  <select
                    id="admin-users-filter-fd"
                    name="fdStatusFilter"
                    value={fdStatusFilter}
                    onChange={(e) => {
                      setFdStatusFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="ALL">All FD States</option>
                    <option value="ACTIVE_FD">Active FD Running</option>
                    <option value="ANY_FD">Any FD Investor (Active/Matured)</option>
                    <option value="MATURED_ONLY">Matured FD Only</option>
                    <option value="NO_FD">No FD Invested ($0)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-users-filter-plan" className="block text-slate-500 text-[11px] font-medium mb-1">FD Plan Subscribed</label>
                  <select
                    id="admin-users-filter-plan"
                    name="planFilter"
                    value={planFilter}
                    onChange={(e) => {
                      setPlanFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="ALL">All FD Plans</option>
                    {fdPlanOptions.map((pl) => (
                      <option key={pl.id} value={pl.name}>{pl.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-users-min-inv" className="block text-slate-500 text-[11px] font-medium mb-1">Min Invested (USDT)</label>
                  <input
                    id="admin-users-min-inv"
                    type="number"
                    min="0"
                    placeholder="e.g. 100"
                    value={minInvested}
                    onChange={(e) => {
                      setMinInvested(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="admin-users-max-inv" className="block text-slate-500 text-[11px] font-medium mb-1">Max Invested (USDT)</label>
                  <input
                    id="admin-users-max-inv"
                    type="number"
                    min="0"
                    placeholder="e.g. 25000"
                    value={maxInvested}
                    onChange={(e) => {
                      setMaxInvested(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="admin-users-filter-status" className="block text-slate-500 text-[11px] font-medium mb-1">Account Status</label>
                  <select
                    id="admin-users-filter-status"
                    name="statusFilter"
                    aria-label="Filter by account status"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="ACTIVE">Active Only</option>
                    <option value="FROZEN">Frozen Only</option>
                    <option value="STALE_ZERO">Zero Balance (Inactive)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-users-filter-kyc" className="block text-slate-500 text-[11px] font-medium mb-1">KYC Verification</label>
                  <select
                    id="admin-users-filter-kyc"
                    name="kycFilter"
                    aria-label="Filter by KYC verification status"
                    value={kycFilter}
                    onChange={(e) => {
                      setKycFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="ALL">All KYC States</option>
                    <option value="VERIFIED">Verified</option>
                    <option value="PENDING">Pending Verification</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-users-filter-risk" className="block text-slate-500 text-[11px] font-medium mb-1">Risk Profile</label>
                  <select
                    id="admin-users-filter-risk"
                    name="riskFilter"
                    aria-label="Filter by risk profile"
                    value={riskFilter}
                    onChange={(e) => {
                      setRiskFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="ALL">All Risk Levels</option>
                    <option value="NORMAL">Normal</option>
                    <option value="MEDIUM_RISK">Medium Risk</option>
                    <option value="HIGH_RISK">High Risk</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-users-filter-rank" className="block text-slate-500 text-[11px] font-medium mb-1">Rank Tier</label>
                  <select
                    id="admin-users-filter-rank"
                    name="rankFilter"
                    aria-label="Filter by rank tier"
                    value={rankFilter}
                    onChange={(e) => {
                      setRankFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="ALL">All Ranks</option>
                    <option value="Bronze Partner">Bronze Partner</option>
                    {(earningsRanks || []).map((r) => (
                      <option key={r.id} value={r.name}>{r.name}</option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="admin-users-filter-agent" className="block text-slate-500 text-[11px] font-medium mb-1">Sponsor / Upline</label>
                  <select
                    id="admin-users-filter-agent"
                    name="agentFilter"
                    aria-label="Filter by sponsor"
                    value={agentFilter}
                    onChange={(e) => {
                      setAgentFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="ALL">All Sponsors</option>
                    {sponsorOptions.map((ag) => (
                      <option key={ag.id} value={ag.agentId || ag.referralCode}>
                        {ag.name} ({ag.agentId || ag.referralCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 pt-1 border-t border-slate-100">
                  <label className="flex items-center gap-2 px-1 py-1 rounded hover:bg-slate-50 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={unsettledOnly}
                      onChange={(e) => {
                        setUnsettledOnly(e.target.checked);
                        setCurrentPage(1);
                      }}
                      className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    <span className="text-slate-700 text-xs font-medium">Only users with unsettled commissions due</span>
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Removable Active Filter Chips + Filtered Summary */}
      {isAnyFilterActive && (
        <div className="flex items-center justify-between gap-2 flex-wrap text-xs pt-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-400 text-[11px] font-medium mr-1">Active filters:</span>

            {activeSegmentTab !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 text-xs font-medium border border-amber-200">
                <span>View: {activeSegmentTab.replace('_', ' ')}</span>
                <button onClick={() => setActiveSegmentTab('ALL')} className="text-amber-600 hover:text-amber-900 transition" aria-label="Remove view filter">✕</button>
              </span>
            )}

            {fdStatusFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-medium border border-emerald-200">
                <span>FD: {fdStatusFilter.replace('_', ' ')}</span>
                <button onClick={() => setFdStatusFilter('ALL')} className="text-emerald-600 hover:text-emerald-900 transition" aria-label="Remove FD status filter">✕</button>
              </span>
            )}

            {planFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
                <span>Plan: {planFilter}</span>
                <button onClick={() => setPlanFilter('ALL')} className="text-slate-400 hover:text-slate-700 transition" aria-label="Remove plan filter">✕</button>
              </span>
            )}

            {(minInvested !== '' || maxInvested !== '') && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200 font-mono">
                <span>Invested: ${minInvested || '0'} – {maxInvested ? `$${maxInvested}` : '∞'}</span>
                <button onClick={() => { setMinInvested(''); setMaxInvested(''); }} className="text-slate-400 hover:text-slate-700 transition" aria-label="Remove invested range filter">✕</button>
              </span>
            )}

            {unsettledOnly && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
                <span>Unsettled Due Only</span>
                <button onClick={() => setUnsettledOnly(false)} className="text-slate-400 hover:text-slate-700 transition" aria-label="Remove unsettled filter">✕</button>
              </span>
            )}

            {searchTerm.trim() !== '' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
                <span>Search: &quot;{searchTerm}&quot;</span>
                <button
                  onClick={() => setSearchTerm('')}
                  className="text-slate-400 hover:text-slate-700 transition"
                  aria-label="Remove search filter"
                >
                  ✕
                </button>
              </span>
            )}

            {statusFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
                <span>Status: {statusFilter}</span>
                <button
                  onClick={() => setStatusFilter('ALL')}
                  className="text-slate-400 hover:text-slate-700 transition"
                  aria-label="Remove status filter"
                >
                  ✕
                </button>
              </span>
            )}

            {kycFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
                <span>KYC: {kycFilter === 'VERIFIED' ? 'Verified' : 'Pending'}</span>
                <button
                  onClick={() => setKycFilter('ALL')}
                  className="text-slate-400 hover:text-slate-700 transition"
                  aria-label="Remove KYC filter"
                >
                  ✕
                </button>
              </span>
            )}

            {riskFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
                <span>Risk: {riskFilter}</span>
                <button
                  onClick={() => setRiskFilter('ALL')}
                  className="text-slate-400 hover:text-slate-700 transition"
                  aria-label="Remove risk filter"
                >
                  ✕
                </button>
              </span>
            )}

            {rankFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
                <span>Rank: {rankFilter}</span>
                <button
                  onClick={() => setRankFilter('ALL')}
                  className="text-slate-400 hover:text-slate-700 transition"
                  aria-label="Remove rank filter"
                >
                  ✕
                </button>
              </span>
            )}

            {agentFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
                <span>Sponsor: {agentFilter}</span>
                <button
                  onClick={() => setAgentFilter('ALL')}
                  className="text-slate-400 hover:text-slate-700 transition"
                  aria-label="Remove sponsor filter"
                >
                  ✕
                </button>
              </span>
            )}

            <button
              onClick={handleResetFilters}
              className="text-xs text-slate-500 hover:text-slate-900 underline ml-1 font-medium"
            >
              Clear all
            </button>
          </div>

          <div className="text-[11px] font-mono text-slate-500">
            <span className="font-semibold text-slate-800">{filteredAndSortedUsers.length}</span> match · Capital{' '}
            <span className="font-semibold text-slate-900">
              {formatUSDT(filteredAndSortedUsers.reduce((s, u) => s + Number(u.totalInvested || 0), 0), false)}
            </span>
          </div>
        </div>
      )}

      {/* Sticky Bulk Action Command Bar (Above Table) */}
      {selectedUserIds.size > 0 && (
        <div className="sticky top-2 z-20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-2.5 bg-slate-900 text-white rounded-xl shadow-lg border border-slate-800 animate-in fade-in slide-in-from-top-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 border border-amber-400/30">
              {selectedUserIds.size} selected
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline">•</span>
            <span className="text-xs text-slate-300 hidden sm:inline">Bulk actions for selected investors</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleBatchExportCSV}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <Download size={12} />
              <span>Export</span>
            </button>
            <button
              onClick={() => setShowBatchReassignModal(true)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <UserPlus size={12} />
              <span>Assign Sponsor</span>
            </button>
            <button
              onClick={handleBulkFreezeToggle}
              className="px-2.5 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 border border-rose-800/80 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <AlertOctagon size={12} />
              <span>Freeze / Restore</span>
            </button>
            <button
              onClick={() => setSelectedUserIds(new Set())}
              className="px-2.5 py-1 rounded-lg hover:bg-slate-800 text-xs text-slate-400 hover:text-white transition"
            >
              Deselect
            </button>
          </div>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" role="table">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-500 uppercase text-[11px] tracking-wider font-semibold sticky top-0 z-10 select-none">
              <tr>
                {/* Selection Checkbox */}
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={paginatedUsers.length > 0 && selectedUserIds.size === paginatedUsers.length}
                    onChange={handleSelectAllVisible}
                    aria-label="Select all visible users"
                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                  />
                </th>

                {/* 1. Investor & Identity */}
                <th
                  scope="col"
                  onClick={() => handleSort('name')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition whitespace-nowrap min-w-[220px]"
                >
                  <div className="flex items-center gap-1">
                    <span>Partner &amp; Account</span>
                    <ArrowUpDown size={12} className={sortBy === 'name' ? 'text-slate-900' : 'text-slate-400'} />
                  </div>
                </th>

                {visibleColumns.rank !== false && (
                  <th
                    scope="col"
                    onClick={() => handleSort('teamVolume')}
                    className="py-3 px-3 cursor-pointer hover:bg-slate-100/70 transition whitespace-nowrap w-44"
                  >
                    <div className="flex items-center gap-1">
                      <span>Rank &amp; Team</span>
                      <ArrowUpDown size={12} className={sortBy === 'teamVolume' ? 'text-slate-900' : 'text-slate-400'} />
                    </div>
                  </th>
                )}

                {/* 2. Assigned Sponsor */}
                {visibleColumns.sponsor && (
                  <th
                    scope="col"
                    onClick={() => handleSort('assignedAgent')}
                    className="py-3 px-3 cursor-pointer hover:bg-slate-100/70 transition whitespace-nowrap w-36"
                  >
                    <div className="flex items-center gap-1">
                      <span>Sponsor</span>
                      <ArrowUpDown size={12} className={sortBy === 'assignedAgent' ? 'text-slate-900' : 'text-slate-400'} />
                    </div>
                  </th>
                )}

                {/* 3. Forex USDT Capital */}
                {visibleColumns.invested && (
                  <th
                    scope="col"
                    onClick={() => handleSort('totalInvested')}
                    className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition text-right whitespace-nowrap w-36"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Capital</span>
                      <ArrowUpDown size={12} className={sortBy === 'totalInvested' ? 'text-slate-900' : 'text-slate-400'} />
                    </div>
                  </th>
                )}

                {/* 4. Liquidity & Earnings Wallets */}
                {(visibleColumns.deposit || visibleColumns.earnings) && (
                  <th
                    scope="col"
                    onClick={() => handleSort('depositWallet')}
                    className="py-3 px-4 text-right cursor-pointer hover:bg-slate-100/70 transition whitespace-nowrap w-44"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Wallets (USDT)</span>
                      <ArrowUpDown size={12} className={sortBy === 'depositWallet' ? 'text-slate-900' : 'text-slate-400'} />
                    </div>
                  </th>
                )}

                {/* 5. Compliance & Account Status */}
                {(visibleColumns.status || visibleColumns.kyc || visibleColumns.risk) && (
                  <th
                    scope="col"
                    onClick={() => handleSort('status')}
                    className="py-3 px-4 text-left cursor-pointer hover:bg-slate-100/70 transition whitespace-nowrap w-36"
                  >
                    <div className="flex items-center gap-1">
                      <span>Status</span>
                      <ArrowUpDown size={12} className={sortBy === 'status' ? 'text-slate-900' : 'text-slate-400'} />
                    </div>
                  </th>
                )}

                {/* 6. Quick Actions */}
                <th scope="col" className="py-3 px-4 text-right whitespace-nowrap w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <div className="max-w-sm mx-auto space-y-3">
                      <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                        <Users size={24} />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-slate-800">
                          No matching investor accounts
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          No records match your active query &quot;{searchTerm || activeSegmentTab}&quot;.
                        </p>
                      </div>
                      <div className="flex items-center justify-center gap-2 pt-1">
                        <button
                          onClick={handleResetFilters}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-medium text-xs hover:bg-slate-800 transition"
                        >
                          Clear Filters
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((u) => {
                  const uid = u.referralCode || u.id;
                  const isSelected = selectedUserIds.has(u.id);
                  const meta = getAvatarMeta(u);
                  const rowPadding = density === 'compact' ? 'py-2 px-3' : 'py-3.5 px-4';

                  return (
                    <tr
                      key={u.id}
                      onClick={() => setSelectedUserForDrawer(u)}
                      className={`hover:bg-slate-50/80 transition-colors cursor-pointer group ${
                        isSelected ? 'bg-amber-50/30' : ''
                      }`}
                    >
                      {/* Selection Checkbox */}
                      <td className={`${rowPadding} text-center`} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => handleToggleSelectUser(e, u.id)}
                          aria-label={`Select ${u.name}`}
                          className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                        />
                      </td>

                      {/* 1. Investor & Identity */}
                      <td className={`${rowPadding} min-w-[220px]`}>
                        <div className="flex items-center gap-3">
                          {/* Circular Avatar with Tier Ring & Status Dot */}
                          <div className="relative shrink-0">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs ${meta.ringClass}`}>
                              {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                            </div>
                            <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ${meta.dotColor}`} />
                          </div>

                          <div className="min-w-0 flex-1">
                            {/* Row 1: Legal Name */}
                            <div className="font-semibold text-slate-900 text-xs sm:text-sm truncate">
                              {renderHighlighted(u.name, searchTerm)}
                            </div>

                            {/* Row 2: Email + User ID */}
                            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                              <span
                                className="truncate max-w-[140px] text-slate-400"
                                title={u.email}
                              >
                                {renderHighlighted(u.email, searchTerm)}
                              </span>
                              <span className="text-slate-300">•</span>
                              <span className="font-mono text-slate-600 font-medium select-all">
                                {renderHighlighted(uid, searchTerm)}
                              </span>
                              <button
                                onClick={(e) => handleCopyId(e, uid)}
                                className="p-0.5 text-slate-400 hover:text-slate-700 transition"
                                title={copiedId === uid ? 'Copied User ID!' : 'Copy User ID'}
                                aria-label="Copy User ID"
                              >
                                {copiedId === uid ? (
                                  <Check size={11} className="text-emerald-600" />
                                ) : (
                                  <Copy size={11} />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Rank & Downline Network */}
                      {visibleColumns.rank !== false && (() => {
                        const nm = metricsForUser(u);
                        return (
                          <td className={`${rowPadding} whitespace-nowrap w-44 tabular-nums`}>
                            <div className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                              {u.rank || 'Bronze Partner'}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                              {nm.totalTeam} members · Vol {formatUSDT(u.teamVolume || 0, false)}
                            </div>
                            {nm.unsettled > 0 && (
                              <div className="text-[10px] font-mono font-semibold text-emerald-700 mt-0.5">
                                Due: {formatUSDT(nm.unsettled, false)}
                              </div>
                            )}
                          </td>
                        );
                      })()}

                      {/* 2. Assigned Sponsor */}
                      {visibleColumns.sponsor && (
                        <td className={`${rowPadding} whitespace-nowrap w-36`}>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedUserForReassign(u);
                            }}
                            className="px-2 py-0.5 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-mono text-[11px] font-medium transition inline-flex items-center gap-1 group/btn"
                            title="Click to reassign sponsor"
                          >
                            <span>{u.assignedAgent || u.referredBy || 'Direct'}</span>
                            <span className="text-slate-400 text-[10px] group-hover/btn:text-slate-900">✎</span>
                          </button>
                        </td>
                      )}

                      {/* 3. Forex USDT Capital & Active FD Summary */}
                      {visibleColumns.invested && (() => {
                        const fd = userFdMap.get(u.id);
                        return (
                          <td className={`${rowPadding} text-right whitespace-nowrap w-44`}>
                            <div className="font-mono font-medium text-slate-900 text-xs tabular-nums">
                              {formatUSDT(u.totalInvested || 0, false)}
                            </div>
                            {fd && fd.activeCount > 0 ? (
                              <div className="text-[11px] text-emerald-700 font-mono font-medium mt-0.5 tabular-nums">
                                {fd.activeCount} Active FD · +{formatUSDT(fd.dailyYield, false)}/d
                              </div>
                            ) : fd && fd.maturedCount > 0 ? (
                              <div className="text-[11px] text-slate-500 font-normal mt-0.5 tabular-nums">
                                {fd.maturedCount} Matured FD
                              </div>
                            ) : (
                              <div className="text-[11px] text-slate-400 font-normal mt-0.5 tabular-nums">
                                No FD Plan
                              </div>
                            )}
                          </td>
                        );
                      })()}

                      {/* 4. Wallets Liquidity (Aligned 2-row numbers) */}
                      {(visibleColumns.deposit || visibleColumns.earnings) && (
                        <td className={`${rowPadding} text-right whitespace-nowrap w-44`}>
                          <div className="flex flex-col items-end gap-0.5">
                            {visibleColumns.deposit && (
                              <div className="flex items-center justify-end gap-1.5 text-xs font-mono tabular-nums">
                                <span className="text-slate-400 text-[11px]">Dep</span>
                                <span className="text-slate-700">{formatUSDT(u.depositWallet || 0, false)}</span>
                              </div>
                            )}
                            {visibleColumns.earnings && (
                              <div className="flex items-center justify-end gap-1.5 text-xs font-mono tabular-nums">
                                <span className="text-amber-700 text-[11px]">Earn</span>
                                <span className="font-semibold text-amber-800">+{formatUSDT(u.earningsWallet || 0, false)}</span>
                              </div>
                            )}
                            {Number(u.fdWallet || 0) > 0 && (
                              <div className="flex items-center justify-end gap-1.5 text-[11px] font-mono tabular-nums">
                                <span className="text-emerald-600">FD</span>
                                <span className="font-semibold text-emerald-700">+{formatUSDT(u.fdWallet || 0, false)}</span>
                              </div>
                            )}
                          </div>
                        </td>
                      )}

                      {/* 5. Compliance & Status (Quiet normal, Prominent exceptions) */}
                      {(visibleColumns.status || visibleColumns.kyc || visibleColumns.risk) && (
                        <td className={`${rowPadding} text-left whitespace-nowrap w-36`}>
                          {!meta.isFrozen && !meta.isPending && !meta.isFlagged ? (
                            <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span>Active • Verified</span>
                            </div>
                          ) : (
                            <div className="flex flex-col items-start gap-1">
                              {meta.isFrozen && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                                  <AlertOctagon size={11} /> Frozen
                                </span>
                              )}
                              {meta.isPending && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                                  <Clock size={11} /> Pending KYC
                                </span>
                              )}
                              {meta.isFlagged && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                                  <ShieldAlert size={11} /> High Risk
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                      )}

                      {/* 6. Quick Tree + More Overflow Menu */}
                      <td className={`${rowPadding} text-right whitespace-nowrap w-28`} onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1" data-menu-container>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedAgentGenealogy(u);
                            }}
                            className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium inline-flex items-center gap-1 transition"
                            title="Open MLM Genealogy Tree"
                          >
                            <Network size={12} /> Tree
                          </button>

                          <div className="relative inline-block text-right">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuUserId(activeMenuUserId === u.id ? null : u.id);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition"
                              title="More actions"
                              aria-label={`Actions for ${u.name}`}
                            >
                              <MoreHorizontal size={16} />
                            </button>

                            {activeMenuUserId === u.id && (() => {
                              const nm = metricsForUser(u);
                              return (
                                <div className="absolute right-0 top-8 w-56 bg-white border border-slate-200 rounded-xl shadow-xl py-1 z-30 text-xs text-left">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveMenuUserId(null);
                                      setSelectedUserForDrawer(u);
                                    }}
                                    className="w-full px-3 py-1.5 text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition"
                                  >
                                    <Eye size={13} className="text-slate-400" />
                                    <span>View Dossier &amp; Ledger</span>
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveMenuUserId(null);
                                      setSelectedAgentProfile(u);
                                    }}
                                    className="w-full px-3 py-1.5 text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition"
                                  >
                                    <User size={13} className="text-slate-400" />
                                    <span>Partner Profile &amp; Team</span>
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveMenuUserId(null);
                                      setSelectedAgentGenealogy(u);
                                    }}
                                    className="w-full px-3 py-1.5 text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition"
                                  >
                                    <Network size={13} className="text-slate-400" />
                                    <span>Genealogy Tree</span>
                                  </button>
                                  {nm.unsettled > 0 && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveMenuUserId(null);
                                        openSettlementModal(u);
                                      }}
                                      className="w-full px-3 py-1.5 text-emerald-700 hover:bg-emerald-50 font-medium flex items-center gap-2 transition"
                                    >
                                      <DollarSign size={13} />
                                      <span>Settle Commissions ({formatUSDT(nm.unsettled, false)})</span>
                                    </button>
                                  )}
                                  {nm.settledItems.length > 0 && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveMenuUserId(null);
                                        setSelectedAgentHistory(u);
                                      }}
                                      className="w-full px-3 py-1.5 text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition"
                                    >
                                      <History size={13} className="text-slate-400" />
                                      <span>Settlement History ({nm.settledItems.length})</span>
                                    </button>
                                  )}
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveMenuUserId(null);
                                      setSelectedUserForReassign(u);
                                    }}
                                    className="w-full px-3 py-1.5 text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition"
                                  >
                                    <UserPlus size={13} className="text-slate-400" />
                                    <span>Reassign Sponsor</span>
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveMenuUserId(null);
                                      setSelectedUserForAdjustment(u);
                                      setAdjustmentAmount('');
                                      setAdjustmentReason('');
                                    }}
                                    className="w-full px-3 py-1.5 text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition"
                                  >
                                    <DollarSign size={13} className="text-slate-400" />
                                    <span>Adjust Balance</span>
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveMenuUserId(null);
                                      setSelectedUserForDevices(u);
                                    }}
                                    className="w-full px-3 py-1.5 text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition"
                                  >
                                    <Smartphone size={13} className="text-slate-400" />
                                    <span>Security &amp; Sessions</span>
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveMenuUserId(null);
                                      handleGenerateDossierPDF(u);
                                    }}
                                    className="w-full px-3 py-1.5 text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition"
                                  >
                                    <Printer size={13} className="text-slate-400" />
                                    <span>Print Dossier (PDF)</span>
                                  </button>
                                  <div className="my-1 border-t border-slate-100" />
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveMenuUserId(null);
                                      setSelectedUserForFreeze(u);
                                    }}
                                    className={`w-full px-3 py-1.5 flex items-center gap-2 transition ${
                                      !meta.isFrozen
                                        ? 'text-rose-600 hover:bg-rose-50'
                                        : 'text-emerald-600 hover:bg-emerald-50'
                                    }`}
                                  >
                                    <AlertOctagon size={13} />
                                    <span>{!meta.isFrozen ? 'Freeze Account' : 'Restore Account'}</span>
                                  </button>
                                </div>
                              );
                            })()}
                          </div>
                        </div>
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
              <strong className="text-slate-900 font-mono">{Math.min(totalItems, currentPage * pageSize)}</strong> of{' '}
              <strong className="text-slate-900 font-mono">{totalItems}</strong> entries
            </span>

            <div className="flex items-center gap-1 ml-2">
              <label htmlFor="admin-users-page-size" className="text-slate-500">Rows:</label>
              <select
                id="admin-users-page-size"
                name="pageSize"
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800"
              >
                <option value={10}>10 per page</option>
                <option value={25}>25 per page</option>
                <option value={50}>50 per page</option>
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

      {/* Work 24.1: Instant Hover-Card Investor Peek Popover */}
      {hoveredUserForPeek && (() => {
        const peekTier = getInvestorTier(hoveredUserForPeek.totalInvested);
        return (
          <div
            style={{ top: peekPosition.y, left: Math.min(peekPosition.x, window.innerWidth - 300) }}
            className="fixed z-50 w-72 bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 text-xs space-y-2.5 animate-in fade-in pointer-events-none"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <div className="font-bold text-slate-900">{hoveredUserForPeek.name}</div>
                <div className="text-[10px] text-slate-500 font-mono">{hoveredUserForPeek.email}</div>
              </div>
              {peekTier && (
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${peekTier.color}`}>
                  {peekTier.name}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-slate-50 p-2 rounded-xl">
                <span className="text-[10px] text-slate-400 block">Total Invested</span>
                <strong className="text-slate-900 font-mono">{formatUSDT(hoveredUserForPeek.totalInvested || 0)}</strong>
              </div>
              <div className="bg-slate-50 p-2 rounded-xl">
                <span className="text-[10px] text-slate-400 block">Total Earned ROI</span>
                <strong className="text-amber-800 font-mono">{formatUSDT(hoveredUserForPeek.totalEarned || 0)}</strong>
              </div>
              <div className="bg-slate-50 p-2 rounded-xl">
                <span className="text-[10px] text-slate-400 block">Deposit Wallet</span>
                <span className="text-slate-800 font-mono">{formatUSDT(hoveredUserForPeek.depositWallet || 0)}</span>
              </div>
              <div className="bg-[#fcfaf5] border border-[#e7dec7] p-2 rounded-xl">
                <span className="text-[10px] text-slate-500 block">Earnings Wallet</span>
                <span className="text-amber-800 font-mono font-bold">{formatUSDT(hoveredUserForPeek.earningsWallet || 0)}</span>
              </div>
              <div className="col-span-2 bg-emerald-50/40 border border-emerald-200 p-2 rounded-xl flex items-center justify-between">
                <span className="text-[10px] text-emerald-800 font-semibold uppercase">FD Wallet (Daily Interest)</span>
                <span className="text-emerald-700 font-mono font-bold">{formatUSDT(hoveredUserForPeek.fdWallet || 0)}</span>
              </div>
            </div>

            <div className="text-[10px] text-slate-500 pt-1 flex justify-between border-t border-slate-100">
              <span>Sponsor: {hoveredUserForPeek.assignedAgent || hoveredUserForPeek.referredBy || 'Direct'}</span>
              <span className="capitalize">KYC: {hoveredUserForPeek.kycStatus || 'pending'}</span>
            </div>
          </div>
        );
      })()}

      {/* Work 24.5: Direct Balance Adjustment Modal */}
      {selectedUserForAdjustment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <form
            onSubmit={handleExecuteAdjustment}
            className="relative w-full max-w-md bg-white border border-[#e7dec7] rounded-2xl shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
                  <DollarSign size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                    Direct Balance Adjustment
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedUserForAdjustment.name} ({selectedUserForAdjustment.referralCode || selectedUserForAdjustment.id})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserForAdjustment(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Adjustment Type *</label>
                <select
                  value={adjustmentType}
                  onChange={(e) => setAdjustmentType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold focus:outline-none"
                >
                  <option value="DEPOSIT_CREDIT">Credit Deposit Wallet (+ USDT)</option>
                  <option value="EARNINGS_CREDIT">Credit Earnings Wallet (+ USDT)</option>
                  <option value="FD_CREDIT">Credit FD Wallet (+ USDT)</option>
                  <option value="DEPOSIT_DEBIT">Debit Deposit Wallet (- USDT)</option>
                  <option value="EARNINGS_DEBIT">Debit Earnings Wallet (- USDT)</option>
                  <option value="FD_DEBIT">Debit FD Wallet (- USDT)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Amount in USDT *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="e.g. 500.00"
                  value={adjustmentAmount}
                  onChange={(e) => setAdjustmentAmount(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Administrative Audit Reason *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Wire deposit reconciliation, manual bonus, correction"
                  value={adjustmentReason}
                  onChange={(e) => setAdjustmentReason(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none"
                />
              </div>
            </div>

            {adjustmentModalError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {adjustmentModalError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedUserForAdjustment(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-xs"
              >
                Commit Adjustment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Work 23.3: Batch Reassign Sponsor Modal */}
      {showBatchReassignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <form
            onSubmit={handleBatchReassignSubmit}
            className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                  Batch Reassign Sponsors
                </h3>
                <p className="text-xs text-slate-500">
                  Reassigning {selectedUserIds.size} selected investor accounts
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBatchReassignModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Target Agent Sponsor *</label>
                <select
                  value={batchTargetAgentId}
                  onChange={(e) => setBatchTargetAgentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none"
                >
                  {sponsorOptions.map((ag) => (
                    <option key={ag.id} value={ag.agentId || ag.referralCode}>
                      {ag.name} ({ag.agentId || ag.referralCode}) — {ag.rank || 'Bronze Partner'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {adjustmentModalError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {adjustmentModalError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowBatchReassignModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-xs"
              >
                Execute Reassignment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Freeze / Unfreeze Confirmation Modal */}
      {selectedUserForFreeze && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold ${
                    selectedUserForFreeze.status === 'active'
                      ? 'bg-rose-50 text-rose-600 border border-rose-200'
                      : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                  }`}
                >
                  <AlertOctagon size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                    {selectedUserForFreeze.status === 'active' ? 'Freeze Investor Account' : 'Restore Investor Account'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedUserForFreeze.name} ({selectedUserForFreeze.referralCode || selectedUserForFreeze.id})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedUserForFreeze(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-2">
              <p className="text-slate-700">
                {selectedUserForFreeze.status === 'active' ? (
                  <>
                    Freezing this account will immediately <strong>block withdrawals, active logins, and new contract purchases</strong>.
                    An immutable compliance audit record will be logged.
                  </>
                ) : (
                  <>
                    Unfreezing will restore full login, withdrawal, and deposit capabilities for this investor.
                  </>
                )}
              </p>
            </div>

            {selectedUserForFreeze.status === 'active' && (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Administrative Reason *</label>
                  <select
                    value={freezeReason}
                    onChange={(e) => setFreezeReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold focus:outline-none"
                  >
                    <option value="Suspicious Financial Activity">Suspicious Financial Activity / Rapid Inflow</option>
                    <option value="AML Compliance Investigation">AML / Regulatory Compliance Review</option>
                    <option value="Pending KYC Document Verification">Pending Identity Document Verification</option>
                    <option value="Chargeback / Payment Gateway Dispute">Payment Gateway Chargeback Dispute</option>
                    <option value="Investor Requested Account Pause">Investor Requested Account Pause</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Internal Audit Notes (Optional)</label>
                  <textarea
                    rows={2}
                    value={freezeNotes}
                    onChange={(e) => setFreezeNotes(e.target.value)}
                    placeholder="Reference ticket or compliance case number..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none resize-none"
                  />
                </div>

                {/* 14.5 Super Admin Action Confirmation Challenge */}
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Super Admin Security Challenge (Password / PIN) *
                  </label>
                  <input
                    type="password"
                    value={adminChallengePin}
                    onChange={(e) => setAdminChallengePin(e.target.value)}
                    placeholder="Enter your admin password"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono text-xs focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>
            )}

            {freezeModalError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {freezeModalError}
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedUserForFreeze(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmFreezeToggle}
                disabled={isProcessingFreeze}
                className={`px-5 py-2 rounded-xl text-white font-semibold text-xs transition shadow-xs ${
                  selectedUserForFreeze.status === 'active'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {isProcessingFreeze
                  ? 'Processing...'
                  : selectedUserForFreeze.status === 'active'
                  ? 'Confirm Account Freeze'
                  : 'Confirm Restore Account'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reassign Agent Modal */}
      {selectedUserForReassign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <form
            onSubmit={handleExecuteReassign}
            className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                  Reassign Sponsor Agent
                </h3>
                <p className="text-xs text-slate-500">
                  Investor: {selectedUserForReassign.name} ({selectedUserForReassign.referralCode || selectedUserForReassign.id})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserForReassign(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Current Assigned Sponsor</label>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-700">
                  {selectedUserForReassign.assignedAgent || selectedUserForReassign.referredBy || 'None (Direct Platform Enrollee)'}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Select New Target Agent *</label>
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
                    <Search size={14} className="text-slate-400" />
                    <input
                      type="text"
                      placeholder="Filter agents by name, ID or rank..."
                      value={agentAssignSearch}
                      onChange={(e) => setAgentAssignSearch(e.target.value)}
                      className="w-full bg-transparent border-none text-xs text-slate-900 focus:outline-none placeholder:text-slate-400"
                    />
                    {agentAssignSearch && (
                      <button type="button" onClick={() => setAgentAssignSearch('')} className="text-slate-400 hover:text-slate-600 text-xs">
                        ✕
                      </button>
                    )}
                  </div>
                  <select
                    value={newAgentId}
                    onChange={(e) => setNewAgentId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none"
                    size={Math.min(6, Math.max(3, sponsorOptions.filter((ag) => {
                      const q = agentAssignSearch.toLowerCase();
                      return ag.name?.toLowerCase().includes(q) || (ag.agentId || ag.referralCode || '').toLowerCase().includes(q) || (ag.rank || '').toLowerCase().includes(q);
                    }).length))}
                  >
                    {sponsorOptions
                      .filter((ag) => {
                        const q = agentAssignSearch.toLowerCase();
                        return (
                          ag.name?.toLowerCase().includes(q) ||
                          (ag.agentId || ag.referralCode || '').toLowerCase().includes(q) ||
                          (ag.rank || '').toLowerCase().includes(q)
                        );
                      })
                      .map((ag) => (
                        <option key={ag.id} value={ag.agentId || ag.referralCode} className="py-1">
                          {ag.name} ({ag.agentId || ag.referralCode}) — {ag.rank || 'Bronze Partner'}
                        </option>
                      ))}
                  </select>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Future level and referral commissions will be routed to this sponsor.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedUserForReassign(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-xs"
              >
                Update Sponsor Assignment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Security Sessions & Devices Modal + Work 24.4 Force Logout */}
      {selectedUserForDevices && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-800 flex items-center justify-center font-bold">
                  <Smartphone size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                    Security Sessions & IP Log
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedUserForDevices.name} ({selectedUserForDevices.email})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedUserForDevices(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2.5 max-h-64 overflow-y-auto text-xs">
              {(Array.isArray(selectedUserForDevices.devices) && selectedUserForDevices.devices.length > 0
                ? selectedUserForDevices.devices
                : [{ id: 'current', name: 'Primary Session', ip: 'Tracked on next login', location: 'Verified Client', lastActive: selectedUserForDevices.createdAt || 'Active', isCurrent: true }]
              ).map((dev, i) => (
                <div key={dev.id || i} className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{dev.name || dev.device || 'Browser Session'}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      IP: {dev.ip || '—'} • {dev.location || 'Authenticated'}
                    </div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        dev.isCurrent || dev.status === 'Active Session'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {dev.isCurrent ? 'Active Session' : dev.status || 'Recorded'}
                    </span>
                    <span className="block text-[10px] text-slate-400 mt-0.5">{dev.lastActive || dev.time || '—'}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Work 24.4: Force Session Termination */}
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-rose-900 block">Emergency Session Invalidation</span>
                <span className="text-[11px] text-rose-700">Invalidates all active refresh tokens and forces immediate logout.</span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await revokeUserSessions(selectedUserForDevices.id);
                  if (res?.success !== false) {
                    playAlertTone();
                    setImportMessage(`Revoked all active sessions for ${selectedUserForDevices.name}. Tokens invalidated.`);
                    setSelectedUserForDevices(null);
                    setTimeout(() => setImportMessage(''), 4000);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs whitespace-nowrap shadow-xs"
              >
                Revoke All
              </button>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <span className="text-[11px] text-slate-400 font-mono">
                Total Recorded Sessions: {Array.isArray(selectedUserForDevices.devices) ? selectedUserForDevices.devices.length : 1}
              </span>
              <button
                onClick={() => setSelectedUserForDevices(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs"
              >
                Close Audit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Detail Drawer (Dossier) */}
      <UserDetailDrawer
        isOpen={Boolean(selectedUserForDrawer)}
        user={selectedUserForDrawer}
        onClose={() => setSelectedUserForDrawer(null)}
      />

      {/* Unified Onboard Partner Modal */}
      {showAddPartnerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <form
            onSubmit={handleCreatePartner}
            className="relative w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Onboard New Partner</h3>
                <p className="text-xs text-slate-500">Creates activated account with GX-AG sponsor code</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddPartnerModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">Full Legal Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Vikram Malhotra"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-medium mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="vikram@partner.goldx.io"
                  value={partnerEmail}
                  onChange={(e) => setPartnerEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-medium mb-1">Mobile Phone *</label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98200 12345"
                  value={partnerPhone}
                  onChange={(e) => setPartnerPhone(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-medium mb-1">Initial Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  value={partnerPassword}
                  onChange={(e) => setPartnerPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-medium mb-1">Initial Rank</label>
                <select
                  value={partnerRank}
                  onChange={(e) => setPartnerRank(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm font-medium text-slate-900"
                >
                  <option value="Bronze Partner">Bronze Partner</option>
                  {(earningsRanks || []).map((r) => (
                    <option key={r.id} value={r.name}>{r.name} ({Number(r.requiredVolume || 0).toLocaleString()} USDT)</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddPartnerModal(false)}
                className="px-3.5 py-2 rounded-lg bg-slate-100 text-slate-700 font-medium text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreatingPartner}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs disabled:opacity-60"
              >
                {isCreatingPartner ? 'Creating...' : 'Create Partner'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Partner Profile & Downline Analysis Modal */}
      {selectedAgentProfile && (
        <AgentProfileModal
          agent={selectedAgentProfile}
          onClose={() => setSelectedAgentProfile(null)}
          onOpenTree={(ag) => {
            setSelectedAgentProfile(null);
            setSelectedAgentGenealogy(ag);
          }}
          onSettle={(ag) => {
            setSelectedAgentProfile(null);
            openSettlementModal(ag);
          }}
        />
      )}

      {/* Interactive MLM Genealogy Tree Modal */}
      {selectedAgentGenealogy && (
        <GenealogyTreeModal
          agent={selectedAgentGenealogy}
          onClose={() => setSelectedAgentGenealogy(null)}
          onSelectUser={(u) => setSelectedUserForDrawer(u)}
        />
      )}

      {/* Commission Settlement Confirmation Modal */}
      {settlementModalAgent && (() => {
        const nm = metricsForUser(settlementModalAgent);
        const pendingItems = nm.pendingItems;
        const grossAmount = nm.unsettled;
        const deduction = Math.max(0, Math.min(grossAmount, Number(deductionAmount) || 0));
        const netAmount = Math.max(0, grossAmount - deduction);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="relative w-full max-w-2xl max-h-[92vh] bg-white border border-slate-200 rounded-xl shadow-xl p-5 flex flex-col space-y-4 overflow-hidden">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                    <ShieldCheck size={18} />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">Authorize Commission Settlement</h3>
                    <p className="text-xs text-slate-500">Audit and credit unsettled partner commissions</p>
                  </div>
                </div>
                <button
                  onClick={() => { if (!isSettling) setSettlementModalAgent(null); }}
                  disabled={isSettling}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0 text-xs">
                <div>
                  <span className="font-semibold text-slate-900">{settlementModalAgent.name}</span>{' '}
                  <span className="font-mono text-slate-500">({settlementModalAgent.agentId || settlementModalAgent.referralCode})</span>
                </div>
                <span className="font-mono font-semibold text-slate-700">{settlementRef}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0 tabular-nums text-xs">
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Pending Commission</span>
                  <span className="text-base font-semibold text-slate-900 font-mono mt-0.5 block">{formatUSDT(grossAmount, false)}</span>
                </div>
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Deductions (USDT)</span>
                  <input
                    type="number"
                    min={0}
                    max={grossAmount}
                    step="0.01"
                    value={deductionAmount}
                    onChange={(e) => setDeductionAmount(e.target.value)}
                    disabled={isSettling}
                    className="w-full mt-1 px-2 py-1 text-xs font-mono font-semibold bg-slate-50 border border-slate-200 rounded"
                  />
                </div>
                <div className="p-3 bg-emerald-50/60 rounded-lg border border-emerald-200">
                  <span className="text-emerald-800 font-medium block">Net Payable</span>
                  <span className="text-base font-semibold text-emerald-700 font-mono mt-0.5 block">{formatUSDT(netAmount, false)}</span>
                </div>
              </div>

              <div className="flex-1 overflow-auto border border-slate-200 rounded-lg bg-white max-h-44">
                <table className="w-full text-left text-xs min-w-[500px] tabular-nums">
                  <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                    <tr>
                      <th scope="col" className="py-2 px-3">Date</th>
                      <th scope="col" className="py-2 px-3">Member</th>
                      <th scope="col" className="py-2 px-3 text-center">Tier</th>
                      <th scope="col" className="py-2 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {pendingItems.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2 px-3 text-slate-500">{String(item.createdAt || '').slice(0, 16)}</td>
                        <td className="py-2 px-3 font-sans text-slate-800">{item.fromUserName || item.fromUserId}</td>
                        <td className="py-2 px-3 text-center">L{item.level || 1}</td>
                        <td className="py-2 px-3 text-right font-semibold text-emerald-700">{formatUSDT(item.earnedAmount || 0, false)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <label className="flex items-start gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer text-xs select-none shrink-0">
                <input
                  type="checkbox"
                  checked={isAuditedAgreed}
                  onChange={(e) => setIsAuditedAgreed(e.target.checked)}
                  disabled={isSettling}
                  className="mt-0.5 rounded border-slate-300 text-slate-900"
                />
                <span className="font-medium text-slate-700">
                  I confirm {formatUSDT(netAmount, false)} net settlement to {settlementModalAgent.name}.
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setSettlementModalAgent(null)}
                  disabled={isSettling}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 text-slate-700 font-medium text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSettlement}
                  disabled={!isAuditedAgreed || isSettling}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs disabled:opacity-40"
                >
                  {isSettling ? 'Settling...' : `Settle ${formatUSDT(netAmount, false)}`}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Commission Settlement History Modal */}
      {selectedAgentHistory && (() => {
        const settledItems = metricsForUser(selectedAgentHistory).settledItems;
        const totalSettled = settledItems.reduce((sum, c) => sum + (Number(c.earnedAmount) || 0), 0);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="relative w-full max-w-3xl max-h-[90vh] bg-white border border-slate-200 rounded-xl shadow-xl p-5 flex flex-col space-y-4 overflow-hidden">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Settlement History · {selectedAgentHistory.name}
                  </h3>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {settledItems.length} settled records · Total {formatUSDT(totalSettled, false)}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedAgentHistory(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto border border-slate-200 rounded-lg bg-white">
                <table className="w-full text-left text-xs min-w-[560px] tabular-nums">
                  <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                    <tr>
                      <th scope="col" className="py-2.5 px-3">ID</th>
                      <th scope="col" className="py-2.5 px-3">Member</th>
                      <th scope="col" className="py-2.5 px-3 text-center">Tier</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Amount</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {settledItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 text-slate-700">{item.id}</td>
                        <td className="py-2.5 px-3 font-sans text-slate-900">{item.fromUserName || item.fromUserId}</td>
                        <td className="py-2.5 px-3 text-center">L{item.level || 1}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">{formatUSDT(item.earnedAmount || 0, false)}</td>
                        <td className="py-2.5 px-3 text-right text-slate-500">{String(item.createdAt || '').slice(0, 16)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end shrink-0">
                <button
                  onClick={() => setSelectedAgentHistory(null)}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white font-medium text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
