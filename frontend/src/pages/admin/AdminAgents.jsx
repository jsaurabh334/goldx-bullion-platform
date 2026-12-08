import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { useDebounce } from '../../utils/useDebounce';
import {
  Briefcase,
  UserPlus,
  Search,
  QrCode,
  Shield,
  Check,
  Copy,
  X,
  TrendingUp,
  Users,
  Network,
  Award,
  DollarSign,
  Play,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  CheckCircle,
  History,
  AlertTriangle,
  ShieldCheck,
  FileText,
  User,
  AlertOctagon,
} from 'lucide-react';
import { AgentProfileModal } from '../../components/modals/AgentProfileModal';
import { GenealogyTreeModal } from '../../components/modals/GenealogyTreeModal';

export const AdminAgents = () => {
  const { agentsList, usersList, commissions, createAgent, settleAgentCommissions, toggleUserStatus } = useApp();
  const isAgentActive = (status = 'active') => String(status).toLowerCase() === 'active';
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm, 200);
  const [copiedId, setCopiedId] = useState(null);

  const handleCopyId = (e, id) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };
  const [rankFilter, setRankFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('teamVolume');
  const [sortOrder, setSortOrder] = useState('desc'); // 'asc' | 'desc'
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [feedback, setFeedback] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedAgentTree, setSelectedAgentTree] = useState(null);

  // Agent Profile Drawer & Interactive MLM Tree States
  const [selectedAgentProfile, setSelectedAgentProfile] = useState(null);
  const [selectedAgentGenealogy, setSelectedAgentGenealogy] = useState(null);

  // Settlement Confirmation & History States
  const [settlementModalAgent, setSettlementModalAgent] = useState(null);
  const [settlementRef, setSettlementRef] = useState('');
  const [deductionAmount, setDeductionAmount] = useState('0');
  const [isAuditedAgreed, setIsAuditedAgreed] = useState(false);
  const [isSettling, setIsSettling] = useState(false);
  const [selectedAgentHistory, setSelectedAgentHistory] = useState(null);

  // Agent Suspension Safety Modal States
  const [selectedAgentForSuspend, setSelectedAgentForSuspend] = useState(null);
  const [suspendReason, setSuspendReason] = useState('AML Compliance Audit');
  const [suspendNotes, setSuspendNotes] = useState('');
  const [isProcessingSuspend, setIsProcessingSuspend] = useState(false);

  const handleConfirmSuspendToggle = async () => {
    if (!selectedAgentForSuspend) return;
    setIsProcessingSuspend(true);
    const currentlyActive = isAgentActive(selectedAgentForSuspend.status);
    const nextStatus = currentlyActive ? 'suspended' : 'active';
    const res = await toggleUserStatus(selectedAgentForSuspend.id, nextStatus);
    setIsProcessingSuspend(false);
    if (res?.success) {
      setFeedback(
        `Agent ${selectedAgentForSuspend.name} status updated to ${currentlyActive ? 'Suspended' : 'Active'}. Reason: ${suspendReason}.`
      );
      setSelectedAgentForSuspend(null);
      setSuspendNotes('');
      setTimeout(() => setFeedback(''), 4000);
    } else {
      setFeedback(res?.error || 'Failed to update agent account status.');
      setTimeout(() => setFeedback(''), 4000);
    }
  };

  const [agentName, setAgentName] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [agentPhone, setAgentPhone] = useState('');
  const [agentPassword, setAgentPassword] = useState('');
  const [agentRank, setAgentRank] = useState('Gold Director');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const levelOneMembers = (agent) =>
    (usersList || []).filter(
      (u) =>
        (u.assignedAgent && (u.assignedAgent === agent.agentId || u.assignedAgent === agent.referralCode || u.assignedAgent === agent.id)) ||
        (u.referredBy && (u.referredBy === agent.agentId || u.referredBy === agent.referralCode || u.referredBy === agent.id))
    );

  const agentCommissionsList = (agent) =>
    (commissions || []).filter(
      (c) =>
        c.agentId === agent.agentId ||
        c.agentId === agent.id ||
        c.agentId === agent.referralCode
    );

  const unsettledFor = (agent) =>
    agentCommissionsList(agent)
      .filter((c) => c.status !== 'settled')
      .reduce((sum, c) => sum + (Number(c.earnedAmount) || 0), 0);

  const pendingCommissionsFor = (agent) =>
    agentCommissionsList(agent).filter((c) => c.status !== 'settled');

  const settledCommissionsFor = (agent) =>
    agentCommissionsList(agent).filter((c) => c.status === 'settled');

  const openSettlementModal = (agent) => {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const cleanId = (agent.agentId || agent.id || 'AG').replace(/[^a-zA-Z0-9]/g, '');
    const ref = `SETTLE-${datePrefix}-${cleanId}-${randomSuffix}`;
    setSettlementModalAgent(agent);
    setSettlementRef(ref);
    setDeductionAmount('0');
    setIsAuditedAgreed(false);
  };

  const sortValue = (agent, field) =>
    field === 'unsettled' ? unsettledFor(agent) : agent[field];

  // Filter and sort
  const filteredAndSortedAgents = useMemo(() => {
    let list = (agentsList || []).filter((a) => {
      const q = debouncedSearchTerm.toLowerCase();
      const matchesSearch =
        a.name?.toLowerCase().includes(q) ||
        a.email?.toLowerCase().includes(q) ||
        a.agentId?.toLowerCase().includes(q);

      const matchesRank = rankFilter === 'ALL' || a.rank === rankFilter;
      return matchesSearch && matchesRank;
    });

    list.sort((a, b) => {
      let valA = sortValue(a, sortBy);
      let valB = sortValue(b, sortBy);

      if (sortBy === 'teamVolume' || sortBy === 'teamCount' || sortBy === 'unsettled') {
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
  }, [agentsList, commissions, debouncedSearchTerm, rankFilter, sortBy, sortOrder]);

  const totalItems = filteredAndSortedAgents.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const paginatedAgents = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSortedAgents.slice(start, start + pageSize);
  }, [filteredAndSortedAgents, currentPage, pageSize]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'teamVolume' || field === 'teamCount' ? 'desc' : 'asc');
    }
  };

  const handleCreateAgent = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const res = await createAgent({
      name: agentName,
      email: agentEmail,
      phone: agentPhone,
      rank: agentRank,
      password: agentPassword,
    });
    setIsSubmitting(false);

    if (res.success) {
      setFeedback(
        `Agent created${res.agent?.agentId ? ` with ID ${res.agent.agentId}` : ''}.`
      );
      setShowAddModal(false);
      setAgentName('');
      setAgentEmail('');
      setAgentPhone('');
      setAgentPassword('');
      setTimeout(() => setFeedback(''), 4000);
    } else {
      setFeedback(res.error || 'Failed to create agent.');
      setTimeout(() => setFeedback(''), 4000);
    }
  };

  const handleConfirmSettlement = async () => {
    if (!settlementModalAgent || !isAuditedAgreed || isSettling) return;
    setIsSettling(true);
    const res = await settleAgentCommissions(settlementModalAgent.id || settlementModalAgent.agentId);
    setIsSettling(false);
    if (res.success) {
      setFeedback(
        Number(res.settled) > 0
          ? `Settlement authorized (${settlementRef}): ${res.settled} commission(s) settled for ${settlementModalAgent.name} (${formatUSDT(res.amount || 0)}).`
          : `No unsettled commissions found for ${settlementModalAgent.name}.`
      );
      setSettlementModalAgent(null);
    } else {
      setFeedback(res.error || 'Settlement failed.');
    }
    setTimeout(() => setFeedback(''), 5000);
  };

  const handleExportCSV = () => {
    const headers = ['Agent ID', 'Name', 'Email', 'Rank Tier', 'Downline Members', 'Team Capital (USDT)', 'Unsettled Commission (USDT)'];
    const rows = filteredAndSortedAgents.map((ag) => [
      ag.agentId,
      `"${ag.name}"`,
      ag.email,
      ag.rank || 'Gold Director',
      levelOneMembers(ag).length || ag.teamCount || 0,
      ag.teamVolume || 0,
      unsettledFor(ag),
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `goldfx_agents_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Partner Hierarchy &amp; Agents
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Sponsor codes, team volumes, and commission settlements
          </p>
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          {feedback && (
            <span className="px-3 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium flex items-center gap-1.5">
              <CheckCircle size={13} /> {feedback}
            </span>
          )}
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition border border-slate-200 tabular-nums"
          >
            <Download size={14} strokeWidth={1.75} /> Export CSV ({totalItems})
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center gap-1.5"
          >
            <UserPlus size={14} strokeWidth={1.75} className="text-amber-400" />
            <span>New Partner</span>
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-2 w-full md:w-96 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus-within:ring-2 focus-within:ring-slate-900/10 focus-within:border-slate-900 transition">
          <Search size={18} className="text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search agents by leader name, email, or agent ID..."
            className="w-full bg-transparent border-none text-slate-900 focus:outline-none placeholder:text-slate-400 text-sm"
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-600">
              <X size={16} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          <span className="text-slate-500 font-semibold uppercase text-xs">Rank Tier:</span>
          {['ALL', 'Bronze Leader', 'Silver Supervisor', 'Silver Manager', 'Gold Director', 'Platinum Ambassador', 'Diamond Crown'].map((r) => (
            <button
              key={r}
              onClick={() => {
                setRankFilter(r);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                rankFilter === r
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Partner Hierarchy">
          <table className="w-full text-left text-xs min-w-[950px] tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs tracking-wider font-semibold sticky top-0 z-10">
              <tr>
                <th
                  onClick={() => handleSort('agentId')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Agent ID</span>
                    <ArrowUpDown size={13} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('name')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Leader Profile & Status</span>
                    <ArrowUpDown size={13} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4">Rank Tier</th>
                <th
                  onClick={() => handleSort('teamCount')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition select-none text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Downline Network</span>
                    <ArrowUpDown size={13} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('teamVolume')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition select-none text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Team Capital</span>
                    <ArrowUpDown size={13} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('unsettled')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-slate-100 transition select-none text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Unsettled Dues</span>
                    <ArrowUpDown size={13} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4 text-center">Genealogy Tree</th>
                <th className="py-3.5 px-4 text-center">Primary Action</th>
                <th className="py-3.5 px-4 text-right">Settlement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedAgents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500 text-sm">
                    No agents match your criteria.
                  </td>
                </tr>
              ) : (
                paginatedAgents.map((ag) => {
                  const directCount = levelOneMembers(ag).length;
                  const totalTeam = Number(ag.teamCount) || directCount;

                  return (
                    <tr key={ag.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-4 px-4 font-mono font-semibold text-slate-800 text-sm whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="bg-slate-100 px-2.5 py-1 rounded-md text-slate-900 border border-slate-200">
                            {ag.agentId}
                          </span>
                          <button
                            onClick={(e) => handleCopyId(e, ag.agentId)}
                            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
                            title={copiedId === ag.agentId ? 'Copied Agent ID!' : 'Copy Agent ID'}
                            aria-label="Copy Agent ID"
                          >
                            {copiedId === ag.agentId ? (
                              <Check size={13} className="text-emerald-600" />
                            ) : (
                              <Copy size={13} />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div
                          onClick={() => setSelectedAgentProfile(ag)}
                          className="flex items-center gap-3 cursor-pointer group"
                          title="Click to view complete agent profile"
                        >
                          <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-700 flex items-center justify-center font-extrabold text-sm group-hover:bg-amber-500 group-hover:text-slate-950 transition font-['Space_Grotesk'] shrink-0">
                            {ag.name ? ag.name.charAt(0).toUpperCase() : 'A'}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 text-sm group-hover:text-amber-600 transition flex items-center gap-1.5">
                              <span>{ag.name}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedAgentForSuspend(ag);
                                }}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition border ${
                                  isAgentActive(ag.status)
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                                }`}
                                title="Click to manage agent activation or suspension"
                              >
                                {isAgentActive(ag.status) ? 'Active' : 'Suspended'}
                              </button>
                            </div>
                            <div className="text-xs text-slate-500 font-mono font-normal">{ag.email}</div>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                              Joined: {ag.createdAt ? ag.createdAt.slice(0, 10) : '22 Nov 2026'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 whitespace-nowrap">
                          {ag.rank || 'Gold Director'}
                        </span>
                      </td>
                      <td className="py-4 px-4 font-mono text-sm text-right">
                        <div className="font-bold text-slate-900">
                          {totalTeam} {totalTeam === 1 ? 'Member' : 'Members'}
                        </div>
                        {totalTeam > directCount && (
                          <div className="text-[11px] text-slate-500 font-normal mt-0.5">
                            {directCount} Direct · {totalTeam - directCount} Indirect
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 font-bold text-slate-900 font-mono text-sm sm:text-base text-right">
                        {formatUSDT(ag.teamVolume || 0, false)}
                      </td>
                      <td className="py-4 px-4 font-bold text-emerald-700 font-mono text-sm sm:text-base text-right">
                        {formatUSDT(unsettledFor(ag), false)}
                      </td>
                      <td className="py-4 px-4 text-center">
                        <button
                          onClick={() => setSelectedAgentGenealogy(ag)}
                          className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-xs transition inline-flex items-center gap-1.5 border border-amber-200"
                          title="Open Interactive Real-Time MLM Genealogy Tree"
                        >
                          <Network size={14} className="text-amber-600" /> Tree
                        </button>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <button
                          onClick={() => setSelectedAgentProfile(ag)}
                          className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-xs inline-flex items-center gap-1.5 transition"
                          title="View complete agent profile and downline analysis"
                        >
                          <User size={13} className="text-amber-400" /> View Profile
                        </button>
                      </td>
                      <td className="py-4 px-4 text-right">
                        {(() => {
                          const unsettled = unsettledFor(ag);
                          const settledItems = settledCommissionsFor(ag);

                          if (unsettled > 0) {
                            return (
                              <button
                                onClick={() => openSettlementModal(ag)}
                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition shadow-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                                title="Audit and execute financial commission settlement"
                              >
                                <DollarSign size={13} /> Settle Commission
                              </button>
                            );
                          }

                          if (settledItems.length > 0) {
                            return (
                              <button
                                onClick={() => setSelectedAgentHistory(ag)}
                                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition inline-flex items-center gap-1.5 border border-slate-200 whitespace-nowrap"
                                title="View past settled commission disbursements"
                              >
                                <History size={13} /> View History ({settledItems.length})
                              </button>
                            );
                          }

                          return (
                            <span
                              className="px-2.5 py-1 rounded-lg bg-slate-50 text-slate-400 font-medium text-xs border border-slate-200/60 inline-flex items-center gap-1 cursor-default select-none whitespace-nowrap"
                              title="Commission is 0.00 USDT — no pending dues"
                            >
                              <Check size={12} className="text-slate-300" /> Settled / No Dues
                            </span>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })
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
              <span className="font-semibold text-slate-900">{totalItems}</span> agents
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

      {/* Downline Tree & Members Modal */}
      {selectedAgentTree && (() => {
        const members = levelOneMembers(selectedAgentTree);
        const activeCount = members.filter((m) => m.isActivated).length;
        const totalInvestedByTeam = members.reduce((sum, m) => sum + (Number(m.totalInvested) || 0), 0);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
            <div className="relative w-full max-w-4xl max-h-[90vh] bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 flex flex-col space-y-4 overflow-hidden">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 font-bold">
                    <Users size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 font-['Space_Grotesk'] flex items-center gap-2">
                      <span>{selectedAgentTree.name}'s Downline Network</span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                        {selectedAgentTree.agentId}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      {selectedAgentTree.email} • {selectedAgentTree.rank || 'Agent Leader'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedAgentTree(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Stats Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                  <div className="text-xs text-slate-500 font-medium">Total Members</div>
                  <div className="text-xl font-bold text-slate-900 font-mono mt-0.5">
                    {members.length}
                  </div>
                </div>
                <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200">
                  <div className="text-xs text-emerald-700 font-medium">ID Activated (100 USDT)</div>
                  <div className="text-xl font-bold text-emerald-800 font-mono mt-0.5">
                    {activeCount}
                  </div>
                </div>
                <div className="p-3.5 bg-blue-50 rounded-2xl border border-blue-200">
                  <div className="text-xs text-blue-700 font-medium">Total Capital Invested</div>
                  <div className="text-xl font-bold text-blue-800 font-mono mt-0.5">
                    {formatUSDT(totalInvestedByTeam || selectedAgentTree.teamVolume || 0, false)}
                  </div>
                </div>
                <div className="p-3.5 bg-purple-50 rounded-2xl border border-purple-200">
                  <div className="text-xs text-purple-700 font-medium">Unsettled Commission</div>
                  <div className="text-xl font-bold text-purple-800 font-mono mt-0.5">
                    {formatUSDT(unsettledFor(selectedAgentTree), false)}
                  </div>
                </div>
              </div>

              {/* Members Table */}
              <div className="flex-1 overflow-y-auto border border-slate-200 rounded-2xl bg-white">
                {members.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 space-y-2">
                    <Users size={32} className="mx-auto text-slate-300" />
                    <p className="font-semibold text-slate-700">No members registered under this agent yet.</p>
                    <p className="text-xs text-slate-400">
                      When users register using referral code <span className="font-mono font-semibold">{selectedAgentTree.agentId}</span>, they will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm min-w-[750px]">
                    <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600 uppercase text-xs tracking-wider font-semibold">
                      <tr>
                        <th className="py-3 px-4">Member ID</th>
                        <th className="py-3 px-4">Investor Profile</th>
                        <th className="py-3 px-4">Mobile / Contact</th>
                        <th className="py-3 px-4">100 USDT Activation</th>
                        <th className="py-3 px-4 text-right">Total Invested</th>
                        <th className="py-3 px-4 text-right">Wallets (Dep / Earn)</th>
                        <th className="py-3 px-4 text-center">KYC</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {members.map((m) => (
                        <tr key={m.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3.5 px-4 font-mono font-semibold text-slate-800 text-xs">
                            <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-900 border border-slate-200">
                              {m.referralCode || m.id}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900 text-sm">{m.name}</div>
                            <div className="text-xs text-slate-500 font-mono">{m.email}</div>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono text-slate-600">
                            {m.phone || '—'}
                          </td>
                          <td className="py-3.5 px-4">
                            {m.isActivated ? (
                              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 w-fit">
                                <CheckCircle size={12} /> Activated
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 w-fit inline-block">
                                Inactive
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-900 font-mono text-right text-sm">
                            {formatUSDT(m.totalInvested || 0, false)}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-right text-slate-700">
                            <div>Dep: <span className="font-semibold text-slate-900">{formatUSDT(m.depositWallet || 0, false)}</span></div>
                            <div>Earn: <span className="font-semibold text-emerald-700">{formatUSDT(m.earningsWallet || 0, false)}</span></div>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${
                              m.kycStatus === 'verified'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}>
                              {m.kycStatus || 'pending'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center pt-2 shrink-0">
                <span className="text-xs text-slate-500">
                  Showing {members.length} direct team member(s) enrolled under {selectedAgentTree.name}
                </span>
                <button
                  onClick={() => setSelectedAgentTree(null)}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition"
                >
                  Close Network View
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Onboard Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <form
            onSubmit={handleCreateAgent}
            className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                  Onboard Agent Leader
                </h3>
                <p className="text-xs text-slate-500">Generates unique Agent ID and dedicated referral link</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Full Legal Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Vikram Malhotra"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Corporate Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="vikram@partner.goldx.io"
                  value={agentEmail}
                  onChange={(e) => setAgentEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Mobile Phone (WhatsApp) *</label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98200 12345"
                  value={agentPhone}
                  onChange={(e) => setAgentPhone(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Initial Login Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  value={agentPassword}
                  onChange={(e) => setAgentPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                />
                <p className="text-[11px] text-slate-500 mt-1">Share these credentials with the agent after creation.</p>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Initial Rank Tier</label>
                <select
                  value={agentRank}
                  onChange={(e) => setAgentRank(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900"
                >
                  <option value="Bronze Leader">Bronze Leader (5% direct)</option>
                  <option value="Silver Manager">Silver Manager (6.5% direct)</option>
                  <option value="Gold Director">Gold Director (8.0% direct)</option>
                  <option value="Platinum Ambassador">Platinum Ambassador (9.0% direct + 0.25% pool)</option>
                  <option value="Diamond Crown">Diamond Crown (10% + 0.5% pool)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-xs disabled:opacity-60"
              >
                {isSubmitting ? 'Creating...' : 'Create Agent Partner'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Financial Settlement Confirmation Modal */}
      {settlementModalAgent && (() => {
        const pendingItems = pendingCommissionsFor(settlementModalAgent);
        const grossAmount = unsettledFor(settlementModalAgent);
        const deduction = Math.max(0, Math.min(grossAmount, Number(deductionAmount) || 0));
        const netAmount = Math.max(0, grossAmount - deduction);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
            <div className="relative w-full max-w-2xl max-h-[92vh] bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 flex flex-col space-y-4 overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 font-bold">
                    <ShieldCheck size={22} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 font-['Space_Grotesk'] flex items-center gap-2">
                      <span>Authorize Commission Settlement</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Audit ledger reconciliation and execute disbursement to agent wallet
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (!isSettling) setSettlementModalAgent(null);
                  }}
                  disabled={isSettling}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition disabled:opacity-40"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Agent Profile & Reference Badge */}
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
                <div>
                  <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <span>{settlementModalAgent.name}</span>
                    <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-white border border-slate-200 text-slate-800">
                      {settlementModalAgent.agentId}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-200">
                      {settlementModalAgent.rank || 'Gold Director'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 font-mono mt-0.5">
                    {settlementModalAgent.email}
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[11px] text-slate-500 block">Settlement Reference</span>
                  <span className="text-xs font-mono font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                    {settlementRef}
                  </span>
                </div>
              </div>

              {/* Financial Calculation Breakdown Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
                <div className="p-3 bg-white rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-500 font-medium block">Pending Commission</span>
                  <span className="text-lg font-bold text-slate-900 font-mono mt-0.5 block">
                    {formatUSDT(grossAmount, false)}
                  </span>
                  <span className="text-[11px] text-slate-400 mt-0.5 block">
                    {pendingItems.length} commission item(s)
                  </span>
                </div>

                <div className="p-3 bg-white rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500 font-medium">Deductions / TDS</span>
                    <span className="text-[10px] text-slate-400">Optional</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1">
                    <span className="text-xs font-mono text-slate-500">USDT</span>
                    <input
                      type="number"
                      min={0}
                      max={grossAmount}
                      step="0.01"
                      value={deductionAmount}
                      onChange={(e) => setDeductionAmount(e.target.value)}
                      disabled={isSettling}
                      className="w-full px-2 py-1 text-sm font-mono font-semibold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
                      placeholder="0.00"
                    />
                  </div>
                  <span className="text-[11px] text-slate-400 mt-0.5 block">Tax / fee withholding</span>
                </div>

                <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200">
                  <span className="text-xs text-emerald-800 font-semibold block">Net Payable Amount</span>
                  <span className="text-xl font-bold text-emerald-700 font-mono mt-0.5 block">
                    {formatUSDT(netAmount, false)}
                  </span>
                  <span className="text-[11px] text-emerald-600 mt-0.5 block">
                    To Agent Earnings Wallet
                  </span>
                </div>
              </div>

              {/* Scrollable Itemized Commission Records */}
              <div className="flex-1 overflow-auto border border-slate-200 rounded-2xl bg-white max-h-48">
                <table className="w-full text-left text-xs min-w-[550px]">
                  <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600 uppercase font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">From Investor</th>
                      <th className="py-2.5 px-3 text-right">Investor Capital</th>
                      <th className="py-2.5 px-3 text-center">Gen Level</th>
                      <th className="py-2.5 px-3 text-right">Earned Commission</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {pendingItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                          {item.createdAt ? item.createdAt.slice(0, 16) : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-sans">
                          <div className="font-semibold text-slate-900">{item.fromUserName || item.fromUserId}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{item.fromUserId}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-800">
                          {formatUSDT(item.investmentSum || 0, false)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                            L{item.level || 1}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                          {formatUSDT(item.earnedAmount || 0, false)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Safeguard & Verification Checkbox */}
              <div className="space-y-2.5 pt-1 shrink-0">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-2.5 text-xs text-amber-900">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Financial Settlement Safeguard:</span> Accidental clicks are prohibited. Authorizing this settlement will immediately credit <span className="font-mono font-bold">{formatUSDT(netAmount, false)}</span> to the agent's earnings wallet and create an immutable audit record in the master financial ledger.
                  </div>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100 transition select-none">
                  <input
                    type="checkbox"
                    checked={isAuditedAgreed}
                    onChange={(e) => setIsAuditedAgreed(e.target.checked)}
                    disabled={isSettling}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 mt-0.5"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    I certify that these referral transactions have been audited, and I confirm the authorization of {formatUSDT(netAmount, false)} net payout to {settlementModalAgent.name}.
                  </span>
                </label>
              </div>

              {/* Footer Actions */}
              <div className="flex justify-between items-center pt-2 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setSettlementModalAgent(null)}
                  disabled={isSettling}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleConfirmSettlement}
                  disabled={!isAuditedAgreed || isSettling}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm shadow-xs transition flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ShieldCheck size={16} />
                  <span>
                    {isSettling ? 'Executing Ledger Settlement...' : `Confirm & Settle ${formatUSDT(netAmount, false)}`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Settlement History Modal */}
      {selectedAgentHistory && (() => {
        const settledItems = settledCommissionsFor(selectedAgentHistory);
        const totalSettled = settledItems.reduce((sum, c) => sum + (Number(c.earnedAmount) || 0), 0);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
            <div className="relative w-full max-w-3xl max-h-[90vh] bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 flex flex-col space-y-4 overflow-hidden">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 font-bold">
                    <History size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 font-['Space_Grotesk'] flex items-center gap-2">
                      <span>Settlement History: {selectedAgentHistory.name}</span>
                      <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                        {selectedAgentHistory.agentId}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Historical audit log of settled commission disbursements
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedAgentHistory(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Summary Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0">
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                  <span className="text-xs text-slate-500 font-medium block">Total Settled Records</span>
                  <span className="text-xl font-bold text-slate-900 font-mono mt-0.5 block">
                    {settledItems.length}
                  </span>
                </div>
                <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
                  <span className="text-xs text-emerald-700 font-medium block">Total Disbursed Capital</span>
                  <span className="text-xl font-bold text-emerald-800 font-mono mt-0.5 block">
                    {formatUSDT(totalSettled, false)}
                  </span>
                </div>
                <div className="p-3 bg-blue-50 rounded-2xl border border-blue-200 col-span-2 sm:col-span-1">
                  <span className="text-xs text-blue-700 font-medium block">Settlement Status</span>
                  <span className="text-xs font-bold text-blue-800 mt-1 inline-flex items-center gap-1">
                    <CheckCircle size={14} className="text-emerald-600" /> All Dues Reconciled
                  </span>
                </div>
              </div>

              {/* Table */}
              <div className="flex-1 overflow-y-auto border border-slate-200 rounded-2xl bg-white">
                {settledItems.length === 0 ? (
                  <div className="py-12 text-center text-slate-500">
                    <FileText size={32} className="mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-700">No settled commission records found.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[650px]">
                    <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600 uppercase font-semibold">
                      <tr>
                        <th className="py-3 px-4">Commission ID</th>
                        <th className="py-3 px-4">From Investor</th>
                        <th className="py-3 px-4 text-right">Investor Capital</th>
                        <th className="py-3 px-4 text-center">Gen Level</th>
                        <th className="py-3 px-4 text-right">Settled Amount</th>
                        <th className="py-3 px-4 text-center">Ledger State</th>
                        <th className="py-3 px-4">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {settledItems.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3 px-4 font-semibold text-slate-800">
                            {item.id}
                          </td>
                          <td className="py-3 px-4 font-sans">
                            <div className="font-bold text-slate-900">{item.fromUserName || item.fromUserId}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{item.fromUserId}</div>
                          </td>
                          <td className="py-3 px-4 text-right text-slate-800">
                            {formatUSDT(item.investmentSum || 0, false)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                              Level {item.level || 1}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-emerald-700">
                            {formatUSDT(item.earnedAmount || 0, false)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                              <CheckCircle size={10} /> Settled
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-500 text-[11px]">
                            {item.createdAt ? item.createdAt.slice(0, 16) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2 shrink-0">
                <button
                  onClick={() => setSelectedAgentHistory(null)}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm transition"
                >
                  Close History
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Enterprise Agent Profile Modal (6 Tabs) */}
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

      {/* Real-Time Interactive MLM Genealogy Tree Modal */}
      {selectedAgentGenealogy && (
        <GenealogyTreeModal
          agent={selectedAgentGenealogy}
          onClose={() => setSelectedAgentGenealogy(null)}
          onSelectUser={(user) => {
            // Can open user drawer if needed
          }}
        />
      )}

      {/* Agent Account Suspension Safety Modal */}
      {selectedAgentForSuspend && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold ${
                    isAgentActive(selectedAgentForSuspend.status)
                      ? 'bg-rose-50 text-rose-600 border border-rose-200'
                      : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                  }`}
                >
                  <AlertOctagon size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                    {isAgentActive(selectedAgentForSuspend.status)
                      ? 'Suspend Agent Account'
                      : 'Restore Agent Account'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Leader: {selectedAgentForSuspend.name} ({selectedAgentForSuspend.agentId || selectedAgentForSuspend.referralCode})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedAgentForSuspend(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-2">
              <p className="text-slate-700">
                {isAgentActive(selectedAgentForSuspend.status) ? (
                  <>
                    Suspending this agent will immediately <strong>freeze commission settlements and referral link onboarding</strong>.
                    Existing downline investors will remain active but attributed earnings are held for review.
                  </>
                ) : (
                  <>
                    Restoring this agent account will re-enable commission payouts and activate their direct recruitment link.
                  </>
                )}
              </p>
            </div>

            {isAgentActive(selectedAgentForSuspend.status) && (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Administrative Reason *</label>
                  <select
                    value={suspendReason}
                    onChange={(e) => setSuspendReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold focus:outline-none"
                  >
                    <option value="AML Compliance Audit">AML Compliance / Regulatory Investigation</option>
                    <option value="Unusual Referral Inflow Spike">Unusual Rapid Inflow Spike / Fraud Flag</option>
                    <option value="Pending KYC Verification">Pending Government KYC Verification</option>
                    <option value="Agent Requested Inactive State">Agent Voluntary Inactivity Request</option>
                    <option value="Disputed Commission Claims">Commission Claim / Downline Dispute</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Audit Notes (Optional)</label>
                  <textarea
                    rows={2}
                    value={suspendNotes}
                    onChange={(e) => setSuspendNotes(e.target.value)}
                    placeholder="Enter compliance case or ticket reference..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none resize-none"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedAgentForSuspend(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSuspendToggle}
                disabled={isProcessingSuspend}
                className={`px-5 py-2 rounded-xl text-white font-semibold text-xs transition shadow-xs ${
                  isAgentActive(selectedAgentForSuspend.status)
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {isProcessingSuspend
                  ? 'Updating...'
                  : isAgentActive(selectedAgentForSuspend.status)
                  ? 'Confirm Agent Suspension'
                  : 'Confirm Account Restoration'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
