import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { useDebounce } from '../../utils/useDebounce';
import { GenealogyTreeModal } from '../../components/modals/GenealogyTreeModal';
import {
  Network,
  Search,
  UserCheck,
  Phone,
  Mail,
  Award,
  CheckCircle,
  ShieldCheck,
  ShieldAlert,
  Zap,
  Download,
  Copy,
  Check,
  Layers,
  ArrowRight,
  MessageSquare,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';

export const AgentTeam = () => {
  const { currentUser, usersList, commissions } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 200);
  const [selectedLevel, setSelectedLevel] = useState('ALL'); // 'ALL', '1'..'21'
  const [copiedId, setCopiedId] = useState(null);
  const [showTreeModal, setShowTreeModal] = useState(false);

  const agentCode = currentUser?.agentId || currentUser?.referralCode || '';
  const MAX_LEVELS = 21;

  // Multi-tier BFS hierarchy resolution across all 21 levels with unlimited members per level
  const hierarchyData = useMemo(() => {
    const norm = (val) => String(val || '').trim().toLowerCase();
    const rootCode = norm(agentCode);
    const levels = {};
    const emptyVols = {};
    for (let l = 1; l <= MAX_LEVELS; l++) {
      levels[l] = [];
      emptyVols[l] = 0;
    }
    if (!rootCode) {
      return { all: [], ...levels, vols: emptyVols, totalVolume: 0 };
    }

    const visitedIds = new Set([currentUser?.id].filter(Boolean));
    let frontierCodes = new Set([rootCode]);
    let codeToMember = new Map([[rootCode, { name: 'You', path: ['You'] }]]);

    for (let depth = 1; depth <= MAX_LEVELS; depth++) {
      const nextFrontier = new Set();
      const nextMap = new Map();
      for (const u of usersList || []) {
        if (visitedIds.has(u.id)) continue;
        const refKey = norm(u.referredBy);
        const agentKey = norm(u.assignedAgent);
        const matchedKey = frontierCodes.has(refKey) ? refKey : depth === 1 && !refKey && frontierCodes.has(agentKey) ? agentKey : '';
        if (!matchedKey) continue;

        visitedIds.add(u.id);
        const parentInfo = codeToMember.get(matchedKey) || { name: `Level ${depth - 1}`, path: ['You'] };
        const breadcrumb = [...parentInfo.path, u.name];
        const memberCode = norm(u.referralCode || u.agentId || u.id);

        levels[depth].push({
          ...u,
          resolvedLevel: depth,
          sponsorName: depth === 1 ? currentUser?.name || 'Direct (You)' : parentInfo.name,
          breadcrumb,
        });

        for (const k of [norm(u.referralCode), norm(u.agentId), norm(u.id)].filter(Boolean)) {
          nextFrontier.add(k);
          nextMap.set(k, { name: u.name, path: breadcrumb });
        }
        if (memberCode && !nextMap.has(memberCode)) {
          nextFrontier.add(memberCode);
          nextMap.set(memberCode, { name: u.name, path: breadcrumb });
        }
      }
      frontierCodes = nextFrontier;
      codeToMember = nextMap;
      if (frontierCodes.size === 0) break;
    }

    const allMembers = [];
    const vols = {};
    const sumVol = (arr) => arr.reduce((sum, u) => sum + (Number(u.totalInvested) || 0), 0);
    for (let l = 1; l <= MAX_LEVELS; l++) {
      allMembers.push(...levels[l]);
      vols[l] = sumVol(levels[l]);
    }

    return {
      all: allMembers,
      ...levels,
      vols,
      totalVolume: sumVol(allMembers),
    };
  }, [usersList, agentCode, currentUser]);

  const agentCommissions = (commissions || []).filter(
    (c) => String(c.agentId || '').toLowerCase() === String(agentCode || '').toLowerCase()
  );
  const commissionFor = (userId) =>
    agentCommissions
      .filter((c) => c.fromUserId === userId)
      .reduce((sum, c) => sum + (Number(c.earnedAmount) || 0), 0);

  // Filter by search and selected level
  const filteredTeam = useMemo(() => {
    let list = selectedLevel === 'ALL' ? hierarchyData.all : hierarchyData[selectedLevel] || [];
    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase();
      list = list.filter(
        (u) =>
          u.name?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.phone?.toLowerCase().includes(q) ||
          u.referralCode?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [hierarchyData, selectedLevel, debouncedSearch]);

  const handleCopy = async (e, text) => {
    e.stopPropagation();
    try {
      await navigator.clipboard?.writeText(text);
    } catch {}
    setCopiedId(text);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExportCSV = () => {
    const headers = [
      'Member ID',
      'Name',
      'Level Tier',
      'Sponsor Path',
      'Mobile Phone',
      'Email',
      'Total Invested (USDT)',
      'Earned Commission (USDT)',
      'ID Activation',
      'KYC Status',
    ];

    const rows = filteredTeam.map((m) => [
      m.referralCode || m.id,
      `"${m.name || ''}"`,
      `Level ${m.resolvedLevel}`,
      `"${m.breadcrumb.join(' -> ')}"`,
      m.phone || '',
      m.email || '',
      m.totalInvested || 0,
      commissionFor(m.id),
      m.isActivated ? 'Activated' : 'Pending',
      m.kycStatus || 'pending',
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `goldfx_downline_network_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activatedMembers = hierarchyData.all.filter((u) => u.isActivated).length;

  // Work 15.4: Top Performer Network Leaderboard
  const topPerformers = useMemo(() => {
    return [...hierarchyData.all]
      .sort((a, b) => (Number(b.totalInvested) || 0) - (Number(a.totalInvested) || 0))
      .slice(0, 3);
  }, [hierarchyData.all]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
              Downline Network
            </h1>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
              Levels 1–21 • Unlimited Width
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Sponsor code <span className="font-mono font-medium text-slate-700">{agentCode}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 tabular-nums">
          <div className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs shrink-0">
            <span className="text-slate-500 font-medium">Activated: </span>
            <span className="font-semibold text-emerald-700 font-mono">
              {activatedMembers}/{hierarchyData.all.length}
            </span>
          </div>
          <div className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs shrink-0">
            <span className="text-slate-500 font-medium">Team Volume: </span>
            <span className="font-semibold text-slate-900 font-mono">
              {formatUSDT(hierarchyData.totalVolume)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowTreeModal(true)}
            className="px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-medium text-xs transition flex items-center gap-1.5"
          >
            <Network size={14} strokeWidth={1.75} className="text-[#b45309]" /> Visual Tree
          </button>
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center gap-1.5"
          >
            <Download size={14} strokeWidth={1.75} className="text-amber-400" /> Export CSV ({filteredTeam.length})
          </button>
        </div>
      </div>

      {/* Top Performer Downline Leaderboard */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">
              Top Producers
            </h3>
            <p className="text-xs text-slate-500">Highest volume contributors across Levels 1–21</p>
          </div>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-50 text-slate-700 border border-slate-200">
            By Volume
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {topPerformers.map((performer, idx) => {
            const badges = ['Champion', 'Runner-up', 'Rising'];
            return (
              <div
                key={performer.id}
                className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-slate-900 text-amber-400 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                    #{idx + 1}
                  </span>
                  <div>
                    <div className="font-bold text-slate-900 text-xs truncate max-w-[110px]">
                      {performer.name}
                    </div>
                    <div className="text-[10px] text-amber-700 font-medium">
                      Level {performer.resolvedLevel} • {badges[idx]}
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-xs font-bold font-mono text-slate-900">
                    {formatUSDT(performer.totalInvested || 0, false)}
                  </div>
                  <div className="text-[9px] text-slate-400 font-mono">Vol Invested</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Level Depth Navigator & Search Toolbar */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-4">
        {/* Level Quick Jump Tabs (L1–L21) + Direct Dropdown */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 font-semibold uppercase text-[10px] tracking-wider mr-1">
              Level:
            </span>
            {[
              { id: 'ALL', label: 'All (L1–L21)', count: hierarchyData.all.length, vol: hierarchyData.totalVolume },
              ...Array.from({ length: 21 }, (_, idx) => idx + 1)
                .filter((lvl) => lvl <= 5 || (hierarchyData[lvl]?.length || 0) > 0 || selectedLevel === String(lvl))
                .map((lvl) => ({
                  id: String(lvl),
                  label: lvl === 1 ? 'Level 1 (Direct)' : `Level ${lvl}`,
                  count: hierarchyData[lvl]?.length || 0,
                  vol: hierarchyData.vols[lvl] || 0,
                })),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={selectedLevel === tab.id}
                onClick={() => setSelectedLevel(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5 tabular-nums ${
                  selectedLevel === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-amber-50/70'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold ${
                    selectedLevel === tab.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white text-slate-800 border border-slate-200'
                  }`}
                >
                  {tab.count}
                </span>
                <span className="text-[11px] opacity-75 font-mono">({formatUSDT(tab.vol, false)})</span>
              </button>
            ))}
          </div>
          <select
            aria-label="Jump to level 1 to 21"
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 focus:outline-none focus:border-amber-600"
          >
            <option value="ALL">All 21 Levels</option>
            {Array.from({ length: 21 }, (_, idx) => idx + 1).map((lvl) => (
              <option key={lvl} value={String(lvl)}>
                Level {lvl} ({hierarchyData[lvl]?.length || 0})
              </option>
            ))}
          </select>
        </div>

        {/* Search Bar with Debounce & Clear */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 w-full sm:w-96 px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 focus-within:border-slate-900 transition">
            <Search size={15} className="text-slate-400 shrink-0" />
            <input
              type="text"
              aria-label="Search downline members"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, email, phone, or ID..."
              className="w-full bg-transparent border-none text-slate-900 focus:outline-none placeholder:text-slate-400 text-xs"
            />
            {searchTerm && (
              <button type="button" onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-600 text-xs">
                Clear
              </button>
            )}
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            Showing <strong className="text-slate-900 font-semibold">{filteredTeam.length}</strong> of{' '}
            <strong className="text-slate-900 font-semibold">{hierarchyData.all.length}</strong> members
          </div>
        </div>
      </div>

      {/* Downline Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Downline Team Members">
          <table className="w-full text-left text-xs min-w-[900px] tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider font-semibold sticky top-0 z-10">
              <tr>
                <th scope="col" className="py-3 px-4">Member ID</th>
                <th scope="col" className="py-3 px-4">Profile &amp; Path</th>
                <th scope="col" className="py-3 px-4">Tier</th>
                <th scope="col" className="py-3 px-4">Contact</th>
                <th scope="col" className="py-3 px-4 text-right">Invested</th>
                <th scope="col" className="py-3 px-4 text-center">Status</th>
                <th scope="col" className="py-3 px-4 text-center">KYC</th>
                <th scope="col" className="py-3 px-4 text-right">Earned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredTeam.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <Network size={32} className="mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-700">No downline members found matching your search.</p>
                    <p className="text-slate-400 text-xs mt-0.5">Try clearing filters or switching level tabs.</p>
                  </td>
                </tr>
              ) : (
                filteredTeam.map((m) => {
                  const mId = m.referralCode || m.id;
                  const isZeroCapital = Number(m.totalInvested || 0) === 0;
                  const isMatchingSearch =
                    debouncedSearch.trim() &&
                    (m.name?.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
                      mId.toLowerCase().includes(debouncedSearch.toLowerCase()));

                  return (
                    <tr
                      key={m.id}
                      className={`hover:bg-slate-50/80 transition ${
                        isMatchingSearch ? 'bg-amber-50/50 ring-1 ring-amber-300' : ''
                      }`}
                    >
                      {/* 1. Member ID + Copy */}
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                        <div className="flex items-center gap-1.5">
                          <span className="bg-slate-100 px-2.5 py-1 rounded-md text-slate-900 border border-slate-200 font-bold select-all text-xs">
                            {mId}
                          </span>
                          <button
                            onClick={(e) => handleCopy(e, mId)}
                            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
                            title={copiedId === mId ? 'Copied Member ID!' : 'Copy Member ID'}
                          >
                            {copiedId === mId ? (
                              <Check size={12} className="text-emerald-600" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* 2. Investor Profile + Breadcrumb Trail */}
                      <td className="py-3.5 px-4 min-w-[220px]">
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                            <span>{m.name}</span>
                            {m.resolvedLevel === 1 && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Direct
                              </span>
                            )}
                          </div>
                          {/* Breadcrumb Path to Root */}
                          <div className="flex items-center gap-1 text-[11px] text-slate-400 font-mono mt-0.5 truncate">
                            {m.breadcrumb.map((crumb, idx) => (
                              <React.Fragment key={idx}>
                                {idx > 0 && <ArrowRight size={10} className="text-slate-300 shrink-0" />}
                                <span className={idx === m.breadcrumb.length - 1 ? 'font-bold text-slate-600' : ''}>
                                  {crumb}
                                </span>
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      </td>

                      {/* 3. Level Tier Badge */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            m.resolvedLevel === 1
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                              : m.resolvedLevel === 2
                              ? 'bg-blue-50 text-blue-800 border border-blue-300'
                              : 'bg-purple-50 text-purple-800 border border-purple-300'
                          }`}
                        >
                          Level {m.resolvedLevel}
                        </span>
                      </td>

                      {/* 4. Contact & WhatsApp */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-600">
                        <div className="flex items-center gap-2">
                          <div>
                            <div className="font-medium text-slate-800">{m.phone || 'Phone not set'}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{m.email}</div>
                          </div>
                          {m.phone && (
                            <a
                              href={`https://api.whatsapp.com/send?phone=91${m.phone.replace(/[^0-9]/g, '')}&text=${encodeURIComponent(
                                `Hello ${m.name}, this is your Gold FX sponsor partner. Let me know if you need assistance activating your Forex USDT investment plan!`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition border border-emerald-200"
                              title="Message on WhatsApp"
                            >
                              <MessageSquare size={13} />
                            </a>
                          )}
                        </div>
                      </td>

                      {/* 5. Total Invested (USDT) */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 text-right whitespace-nowrap text-sm">
                        {formatUSDT(m.totalInvested || 0, false)}
                      </td>

                      {/* 6. Status / Inactive Alert Follow-up (Work 15.9: Early-Warning Flag & Nudge) */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {isZeroCapital ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200"
                              title="Dormant member with 0 active capital"
                            >
                              <AlertTriangle size={11} className="text-amber-600" /> Inactive
                            </span>
                            {m.phone && (
                              <a
                                href={`https://api.whatsapp.com/send?phone=91${m.phone.replace(/[^0-9]/g, '')}&text=${encodeURIComponent(
                                  `Hi ${m.name}, we noticed your Gold FX account has 0 USDT active contracts. Our Forex USDT plans offer daily yield. Can I help you activate today?`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-[11px] transition"
                                title="Send WhatsApp reminder"
                              >
                                Nudge
                              </a>
                            )}
                          </div>
                        ) : m.isActivated ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle size={11} className="text-emerald-600" /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                            Registered
                          </span>
                        )}
                      </td>

                      {/* 7. KYC State */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase ${
                            m.kycStatus === 'verified'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {m.kycStatus === 'verified' ? 'Verified' : 'Pending KYC'}
                        </span>
                      </td>

                      {/* 8. Earned Commission */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700 text-sm whitespace-nowrap">
                        +{formatUSDT(commissionFor(m.id), false)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {showTreeModal && currentUser && (
        <GenealogyTreeModal
          agent={currentUser}
          onClose={() => setShowTreeModal(false)}
        />
      )}
    </div>
  );
};
