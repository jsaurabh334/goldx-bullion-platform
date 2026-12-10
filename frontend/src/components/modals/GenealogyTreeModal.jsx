import React, { useState, useMemo, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import {
  X,
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Users,
  Layers,
  ExternalLink,
  FolderPlus,
  FolderMinus,
  GitBranch,
  ListTree,
  Focus,
  ArrowLeft,
} from 'lucide-react';

const normCode = (val) => String(val || '').trim().toLowerCase();

const getLevelTheme = (level) => {
  switch (level) {
    case 0:
      return {
        border: 'border-l-4 border-l-amber-500 border-[#e7dec7]',
        badge: 'bg-amber-50 text-amber-900 border-amber-200',
        avatar: 'bg-[#0f172a] text-amber-300 border border-amber-500/40',
        label: 'Root Sponsor',
        pill: 'Root',
      };
    case 1:
      return {
        border: 'border-l-4 border-l-emerald-500 border-slate-200',
        badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        avatar: 'bg-emerald-600 text-white',
        label: 'Level 1 (Direct)',
        pill: 'L1',
      };
    case 2:
      return {
        border: 'border-l-4 border-l-sky-500 border-slate-200',
        badge: 'bg-sky-50 text-sky-800 border-sky-200',
        avatar: 'bg-sky-600 text-white',
        label: 'Level 2 (Indirect)',
        pill: 'L2',
      };
    default:
      return {
        border: 'border-l-4 border-l-amber-700/70 border-slate-200',
        badge: 'bg-slate-100 text-slate-700 border-slate-200',
        avatar: 'bg-slate-800 text-amber-200',
        label: `Level ${level}`,
        pill: `L${level}`,
      };
  }
};

export const GenealogyTreeModal = ({ agent, onClose, onSelectUser }) => {
  const { usersList } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'outline' : 'graph'
  );
  const [zoomLevel, setZoomLevel] = useState(0.9);
  const [isCompactMode, setIsCompactMode] = useState(false);
  const [collapsedNodes, setCollapsedNodes] = useState({});
  const [selectedNodeDetails, setSelectedNodeDetails] = useState(null);
  const [focusedBranchId, setFocusedBranchId] = useState(null);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });

  // Canvas pan / drag state (Graph view)
  const containerRef = useRef(null);
  const treeContentRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  // Reset modal transient states when root agent changes
  useEffect(() => {
    setFocusedBranchId(null);
    setSelectedNodeDetails(null);
    setSearchTerm('');
  }, [agent?.id]);

  // ESC key listener & body scroll locking
  useEffect(() => {
    if (!agent) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (selectedNodeDetails) setSelectedNodeDetails(null);
        else onClose();
      }
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [agent, onClose, selectedNodeDetails]);

  const agentCode = agent ? (agent.agentId || agent.referralCode || agent.id) : '';

  // Build unified 21-level tree matching backend collectDownlineFromGraph parity
  const fullTreeData = useMemo(() => {
    if (!agent) return { id: '', name: '', children: [], path: [] };

    const visited = new Set([agent.id]);

    // Pre-index candidate members so lookups stay O(N) across deep 21-level graphs
    const nonAdminUsers = (usersList || []).filter((u) => u && u.role !== 'admin' && u.id !== agent.id);
    const byRef = new Map();
    const byAssigned = new Map();
    for (const u of nonAdminUsers) {
      const rKey = normCode(u.referredBy);
      const aKey = normCode(u.assignedAgent);
      if (rKey) {
        if (!byRef.has(rKey)) byRef.set(rKey, []);
        byRef.get(rKey).push(u);
      }
      if (aKey) {
        if (!byAssigned.has(aKey)) byAssigned.set(aKey, []);
        byAssigned.get(aKey).push(u);
      }
    }

    const collectChildren = (parentUser, parentLevel, pathTrail) => {
      if (parentLevel >= 21) return [];
      const parentKeys = [parentUser.agentId, parentUser.referralCode, parentUser.id]
        .filter(Boolean)
        .map(normCode);

      const children = [];
      const seenHere = new Set();
      for (const pKey of parentKeys) {
        for (const cand of byRef.get(pKey) || []) {
          if (!visited.has(cand.id) && !seenHere.has(cand.id)) {
            seenHere.add(cand.id);
            children.push(cand);
          }
        }
        // Mirror backend: fall back to assignedAgent at Level 1 when referredBy is blank
        if (parentLevel === 0) {
          for (const cand of byAssigned.get(pKey) || []) {
            if (!visited.has(cand.id) && !seenHere.has(cand.id) && !normCode(cand.referredBy)) {
              seenHere.add(cand.id);
              children.push(cand);
            }
          }
        }
      }

      children.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
      children.forEach((c) => visited.add(c.id));

      return children.map((child) => {
        const nextLevel = parentLevel + 1;
        const childCode = child.agentId || child.referralCode || child.id;
        const nextPath = [...pathTrail, { id: child.id, name: child.name, code: childCode }];
        const subChildren = collectChildren(child, nextLevel, nextPath);
        const subDescendantCount = subChildren.reduce((s, c) => s + 1 + c.descendantCount, 0);
        const subTreeVolume =
          (Number(child.totalInvested) || 0) +
          subChildren.reduce((s, c) => s + (c.branchVolume || 0), 0);

        return {
          id: child.id,
          name: child.name || 'Member',
          email: child.email,
          phone: child.phone,
          memberId: childCode,
          level: nextLevel,
          totalInvested: Number(child.totalInvested) || 0,
          branchVolume: Math.round(subTreeVolume * 100) / 100,
          descendantCount: subDescendantCount,
          isActivated: Boolean(child.isActivated),
          status: child.status || 'active',
          kycStatus: child.kycStatus || 'pending',
          rank: child.rank || 'Bronze Partner',
          path: nextPath,
          children: subChildren,
        };
      });
    };

    const rootPath = [{ id: agent.id, name: agent.name || 'Root', code: agentCode }];
    const directChildren = collectChildren(agent, 0, rootPath);
    const totalDescendants = directChildren.reduce((s, c) => s + 1 + c.descendantCount, 0);
    const computedBranchVolume =
      (Number(agent.totalInvested) || 0) +
      directChildren.reduce((s, c) => s + (c.branchVolume || 0), 0);

    return {
      id: agent.id,
      name: agent.name || 'Partner',
      email: agent.email,
      phone: agent.phone,
      memberId: agentCode,
      level: 0,
      isRoot: true,
      totalInvested: Number(agent.totalInvested) || 0,
      branchVolume: Math.round(computedBranchVolume * 100) / 100,
      descendantCount: totalDescendants,
      isActivated: agent.isActivated !== false,
      status: agent.status || 'active',
      kycStatus: agent.kycStatus || 'verified',
      rank: agent.rank || 'Apex Leader',
      path: rootPath,
      children: directChildren,
    };
  }, [agent, agentCode, usersList]);

  // Flatten lookup map + resolve focused subtree cleanly with relative levels 0..N
  const { activeTree, focusedPath } = useMemo(() => {
    if (!focusedBranchId || focusedBranchId === fullTreeData.id) {
      return { activeTree: fullTreeData, focusedPath: fullTreeData.path || [] };
    }
    const findNode = (node) => {
      if (node.id === focusedBranchId) return node;
      for (const ch of node.children || []) {
        const res = findNode(ch);
        if (res) return res;
      }
      return null;
    };
    const found = findNode(fullTreeData);
    if (!found) return { activeTree: fullTreeData, focusedPath: fullTreeData.path || [] };

    const rebase = (node, relLevel) => ({
      ...node,
      level: relLevel,
      originalLevel: node.level,
      isRoot: relLevel === 0,
      children: (node.children || []).map((c) => rebase(c, relLevel + 1)),
    });
    return {
      activeTree: rebase(found, 0),
      focusedPath: found.path || [],
    };
  }, [fullTreeData, focusedBranchId]);

  // Default collapse deep L3+ nodes only when tree is large (> 25 nodes) so initial view opens clean
  useEffect(() => {
    const total = activeTree.descendantCount || 0;
    if (total <= 25) {
      setCollapsedNodes({});
      return;
    }
    const initialCollapsed = {};
    const markDeep = (node) => {
      if (node.level >= 2 && node.children?.length > 0) {
        initialCollapsed[node.id] = true;
      }
      (node.children || []).forEach(markDeep);
    };
    markDeep(activeTree);
    setCollapsedNodes(initialCollapsed);
  }, [activeTree.id, activeTree.descendantCount]);

  // Level user counts & volumes
  const levelStats = useMemo(() => {
    const counts = {};
    const volumes = {};
    let maxDepth = 0;
    const walk = (nodes) => {
      for (const n of nodes || []) {
        counts[n.level] = (counts[n.level] || 0) + 1;
        volumes[n.level] = (volumes[n.level] || 0) + (Number(n.totalInvested) || 0);
        if (n.level > maxDepth) maxDepth = n.level;
        if (n.children?.length) walk(n.children);
      }
    };
    walk(activeTree.children || []);
    return { counts, volumes, maxDepth, totalDownline: activeTree.descendantCount || 0 };
  }, [activeTree]);

  // Search filter + auto-expand ancestor branches for matched nodes
  const matchedNodes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    const hits = [];
    const parentIds = new Set();

    const search = (node, ancestors) => {
      const isHit =
        node.name?.toLowerCase().includes(q) ||
        node.memberId?.toLowerCase().includes(q) ||
        node.email?.toLowerCase().includes(q) ||
        node.phone?.toLowerCase().includes(q);
      if (isHit) {
        hits.push(node);
        ancestors.forEach((pid) => parentIds.add(pid));
      }
      (node.children || []).forEach((ch) => search(ch, [...ancestors, node.id]));
    };
    search(activeTree, []);
    return { hits, ancestorIds: parentIds };
  }, [activeTree, searchTerm]);

  const matchedHits = Array.isArray(matchedNodes) ? [] : matchedNodes.hits;

  useEffect(() => {
    if (!searchTerm.trim() || Array.isArray(matchedNodes) || matchedNodes.ancestorIds.size === 0) return;
    setCollapsedNodes((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const pid of matchedNodes.ancestorIds) {
        if (next[pid]) {
          delete next[pid];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [searchTerm, matchedNodes]);

  // Measure natural SVG/Flex layout dimensions so zoom wraps layout cleanly without clipping
  useLayoutEffect(() => {
    if (viewMode !== 'graph' || !treeContentRef.current) return undefined;
    const el = treeContentRef.current;
    const measure = () => {
      const w = el.scrollWidth;
      const h = el.scrollHeight;
      setNaturalSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [viewMode, activeTree, collapsedNodes, isCompactMode]);

  // Auto Fit-to-Screen for Graph View
  const fitToScreen = useCallback(() => {
    if (viewMode !== 'graph' || !containerRef.current || !treeContentRef.current) return;
    const container = containerRef.current;
    const tree = treeContentRef.current;

    const availableWidth = Math.max(200, container.clientWidth - 48);
    const availableHeight = Math.max(200, container.clientHeight - 48);
    const treeWidth = tree.scrollWidth;
    const treeHeight = tree.scrollHeight;
    if (treeWidth <= 0 || treeHeight <= 0) return;

    const scaleX = availableWidth / treeWidth;
    const scaleY = availableHeight / treeHeight;
    const calculatedScale = Math.min(1.0, Math.max(0.28, Math.min(scaleX, scaleY)));
    const nextZoom = Number(calculatedScale.toFixed(2));
    setZoomLevel(nextZoom);

    requestAnimationFrame(() => {
      if (containerRef.current) {
        const centerLeft = (containerRef.current.scrollWidth - containerRef.current.clientWidth) / 2;
        containerRef.current.scrollLeft = Math.max(0, centerLeft);
        containerRef.current.scrollTop = 0;
      }
    });
  }, [viewMode]);

  useEffect(() => {
    if (viewMode !== 'graph') return undefined;
    const timer = setTimeout(fitToScreen, 120);
    return () => clearTimeout(timer);
  }, [viewMode, activeTree.id, fitToScreen]);

  // Scroll matched node into view
  useEffect(() => {
    if (matchedHits.length > 0) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`tree-node-${matchedHits[0].id}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      }, 80);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [matchedHits]);

  if (!agent) return null;

  const toggleCollapse = (nodeId) => {
    setCollapsedNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }));
  };

  const handleExpandAll = () => {
    setCollapsedNodes({});
    if (viewMode === 'graph') setTimeout(fitToScreen, 120);
  };

  const handleCollapseAll = () => {
    const newCollapsed = {};
    const traverse = (node) => {
      if (node.level >= 1 && node.children?.length > 0) {
        newCollapsed[node.id] = true;
      }
      (node.children || []).forEach(traverse);
    };
    (activeTree.children || []).forEach(traverse);
    setCollapsedNodes(newCollapsed);
    if (viewMode === 'graph') setTimeout(fitToScreen, 120);
  };

  // Drag-to-Pan Mouse Handlers
  const handleMouseDown = (e) => {
    if (e.target.closest('button') || e.target.closest('.tree-node-card')) return;
    setIsDragging(true);
    setDragStart({
      x: e.clientX,
      y: e.clientY,
      scrollLeft: containerRef.current?.scrollLeft || 0,
      scrollTop: containerRef.current?.scrollTop || 0,
    });
  };

  const handleMouseMove = (e) => {
    if (!isDragging || !containerRef.current) return;
    containerRef.current.scrollLeft = dragStart.scrollLeft - (e.clientX - dragStart.x);
    containerRef.current.scrollTop = dragStart.scrollTop - (e.clientY - dragStart.y);
  };

  const handleMouseUp = () => setIsDragging(false);

  // Render Node Card (Graph View)
  const renderGraphNode = (node) => {
    const hasChildren = node.children && node.children.length > 0;
    const isCollapsed = !!collapsedNodes[node.id];
    const isMatched = matchedHits.some((m) => m.id === node.id);
    const theme = getLevelTheme(node.level);

    return (
      <div key={node.id} className="flex flex-col items-center">
        <div
          id={`tree-node-${node.id}`}
          onClick={() => setSelectedNodeDetails(node)}
          className={`tree-node-card relative z-10 transition-all duration-150 cursor-pointer text-left select-none rounded-xl bg-white border hover:shadow-md shadow-xs ${
            isCompactMode ? 'w-44 p-2.5' : 'w-52 p-3'
          } ${theme.border} ${
            isMatched ? 'ring-2 ring-amber-500 shadow-lg bg-amber-50/70' : ''
          }`}
        >
          {/* Header: Avatar + Name + Status */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2 min-w-0">
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-semibold text-xs shrink-0 ${theme.avatar}`}>
                {(node.name || '?').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-semibold text-xs text-slate-900 truncate block">
                    {node.name}
                  </span>
                  {node.status === 'active' && node.isActivated && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Activated" />
                  )}
                </div>
                <span className="font-mono text-[10px] text-slate-500 block truncate">
                  {node.memberId}
                </span>
              </div>
            </div>

            {node.status !== 'active' ? (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                {node.status}
              </span>
            ) : !node.isActivated ? (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                Unfunded
              </span>
            ) : null}
          </div>

          {/* Metrics Row */}
          <div className="grid grid-cols-2 gap-1.5 mt-2 text-[11px] tabular-nums">
            <div>
              <span className="text-[10px] text-slate-500 block">Self Invested</span>
              <span className="font-mono font-semibold text-slate-900">
                {formatUSDT(node.totalInvested, false)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-500 block">Branch Total</span>
              <span className="font-mono font-semibold text-emerald-700">
                {formatUSDT(node.branchVolume, false)}
              </span>
            </div>
          </div>

          {/* Footer Row */}
          <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100 text-[10px]">
            <span className={`px-1.5 py-0.5 rounded font-medium border ${theme.badge}`}>
              {theme.label}
            </span>
            <span className="font-mono text-slate-500 flex items-center gap-1">
              <Users size={10} />
              {node.children.length}
            </span>
          </div>

          {/* Collapse/Expand Button */}
          {hasChildren && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleCollapse(node.id);
              }}
              className="absolute -bottom-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#0f172a] text-white flex items-center gap-1 text-[10px] font-semibold shadow-sm border-2 border-white hover:bg-slate-800 transition z-20"
              title={isCollapsed ? `Expand ${node.children.length} direct member(s)` : 'Collapse branch'}
            >
              <span>{node.children.length}</span>
              <ChevronDown
                size={11}
                className={`transition-transform duration-150 ${isCollapsed ? '' : 'rotate-180'}`}
              />
            </button>
          )}
        </div>

        {/* Children Subtrees & Orthogonal Connectors */}
        {hasChildren && !isCollapsed && (
          <div className="flex flex-col items-center">
            <div className="w-px h-6 bg-slate-300" />
            <div className="flex justify-center items-start">
              {node.children.map((child, idx) => {
                const totalSiblings = node.children.length;
                const isOnly = totalSiblings === 1;
                const isFirst = idx === 0;
                const isLast = idx === totalSiblings - 1;

                return (
                  <div key={child.id} className="relative flex flex-col items-center px-2.5 sm:px-3.5">
                    {!isOnly && (
                      <>
                        {isFirst && <div className="absolute top-0 right-0 w-1/2 h-px bg-slate-300" />}
                        {isLast && <div className="absolute top-0 left-0 w-1/2 h-px bg-slate-300" />}
                        {!isFirst && !isLast && <div className="absolute top-0 left-0 w-full h-px bg-slate-300" />}
                      </>
                    )}
                    <div className="w-px h-5 bg-slate-300" />
                    {renderGraphNode(child)}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Render Hierarchical Outline Node (Responsive Mobile & High-Density View)
  const renderOutlineNode = (node) => {
    const hasChildren = node.children && node.children.length > 0;
    const isCollapsed = !!collapsedNodes[node.id];
    const isMatched = matchedHits.some((m) => m.id === node.id);
    const theme = getLevelTheme(node.level);

    return (
      <div key={node.id} className="space-y-1.5">
        <div
          id={`tree-node-${node.id}`}
          onClick={() => setSelectedNodeDetails(node)}
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-white border cursor-pointer transition hover:border-slate-300 ${theme.border} ${
            isMatched ? 'ring-2 ring-amber-500 bg-amber-50/50' : ''
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCollapse(node.id);
                }}
                className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 transition"
                aria-label={isCollapsed ? 'Expand downline' : 'Collapse downline'}
              >
                {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
              </button>
            ) : (
              <span className="w-6 h-6 flex items-center justify-center text-slate-300 shrink-0 text-xs">•</span>
            )}

            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-semibold text-xs shrink-0 ${theme.avatar}`}>
              {(node.name || '?').charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${theme.badge}`}>
                  {theme.pill}
                </span>
                <span className="font-semibold text-xs sm:text-sm text-slate-900 truncate">
                  {node.name}
                </span>
                <span className="text-[11px] font-mono text-slate-500">{node.memberId}</span>
                {node.status !== 'active' ? (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-rose-50 text-rose-700 border border-rose-200 capitalize">
                    {node.status}
                  </span>
                ) : !node.isActivated ? (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                    Unfunded
                  </span>
                ) : null}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                <span>{node.rank}</span>
                {hasChildren && (
                  <span className="font-mono text-slate-600">
                    {node.children.length} direct • {node.descendantCount} total branch
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 pl-8 sm:pl-0 tabular-nums shrink-0 text-xs">
            <div className="sm:text-right">
              <span className="text-[10px] text-slate-500 block">Self Invested</span>
              <span className="font-mono font-semibold text-slate-900">{formatUSDT(node.totalInvested, false)}</span>
            </div>
            <div className="sm:text-right">
              <span className="text-[10px] text-slate-500 block">Branch Capital</span>
              <span className="font-mono font-semibold text-emerald-700">{formatUSDT(node.branchVolume, false)}</span>
            </div>
            {!node.isRoot && hasChildren && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFocusedBranchId(node.id);
                }}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                title="Focus tree on this member"
              >
                <Focus size={13} />
              </button>
            )}
          </div>
        </div>

        {hasChildren && !isCollapsed && (
          <div className="ml-4 sm:ml-6 pl-3 sm:pl-4 border-l-2 border-slate-200 space-y-1.5">
            {node.children.map((child) => renderOutlineNode(child))}
          </div>
        )}
      </div>
    );
  };

  const scaledW = naturalSize.width > 0 ? Math.max(naturalSize.width * zoomLevel, 240) : undefined;
  const scaledH = naturalSize.height > 0 ? Math.max(naturalSize.height * zoomLevel, 200) : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-7xl h-full sm:h-[92vh] bg-[#f6f7f9] border border-slate-200 sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Control Bar */}
        <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center justify-between gap-3 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#0f172a] border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
                <Layers size={17} strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                    Network Tree: {activeTree.name}
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                    {activeTree.memberId}
                  </span>
                </div>
                {focusedBranchId && focusedPath.length > 1 ? (
                  <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500 mt-0.5">
                    <button
                      type="button"
                      onClick={() => setFocusedBranchId(null)}
                      className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:underline"
                    >
                      <ArrowLeft size={11} /> Back to {agent.name}
                    </button>
                    <span className="text-slate-300">/</span>
                    <span className="truncate">{focusedPath.map((p) => p.name).join(' › ')}</span>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {levelStats.totalDownline} downline member(s) across {Math.max(levelStats.maxDepth, 1)} level(s)
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 shrink-0"
              aria-label="Close tree"
            >
              <X size={16} />
            </button>
          </div>

          {/* Responsive Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input */}
            <div className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex-1 min-w-[170px] sm:w-52 sm:flex-none">
              <Search size={14} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name or code..."
                className="w-full bg-transparent border-none text-xs text-slate-900 focus:outline-none placeholder:text-slate-400"
              />
              {searchTerm && (
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] font-mono font-semibold text-slate-600 bg-slate-200 px-1.5 rounded">
                    {matchedHits.length}
                  </span>
                  <button type="button" onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-700 text-xs">
                    ✕
                  </button>
                </div>
              )}
            </div>

            {/* Dual Mode Switcher: Org Graph vs Outline Explorer */}
            <div className="flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setViewMode('graph')}
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition ${
                  viewMode === 'graph' ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GitBranch size={13} />
                <span>Graph</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('outline')}
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition ${
                  viewMode === 'outline' ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ListTree size={13} />
                <span>Outline</span>
              </button>
            </div>

            {/* Expand / Collapse All */}
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg p-0.5">
              <button
                type="button"
                onClick={handleExpandAll}
                className="p-1.5 rounded-md hover:bg-slate-200 text-slate-700 transition"
                title="Expand All Subtrees"
              >
                <FolderPlus size={14} />
              </button>
              <button
                type="button"
                onClick={handleCollapseAll}
                className="p-1.5 rounded-md hover:bg-slate-200 text-slate-700 transition"
                title="Collapse to Level 1"
              >
                <FolderMinus size={14} />
              </button>
            </div>

            {/* Graph-only Zoom & Density Controls */}
            {viewMode === 'graph' && (
              <>
                <button
                  type="button"
                  onClick={() => setIsCompactMode((v) => !v)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200 transition hidden sm:inline-flex"
                >
                  {isCompactMode ? 'Compact' : 'Standard'}
                </button>
                <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(0.28, Number((z - 0.1).toFixed(2))))}
                    className="p-1.5 rounded-md hover:bg-slate-200 text-slate-700 transition"
                    title="Zoom Out"
                  >
                    <ZoomOut size={13} />
                  </button>
                  <span className="px-1.5 font-mono text-[11px] text-slate-700 min-w-[38px] text-center tabular-nums">
                    {Math.round(zoomLevel * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
                    className="p-1.5 rounded-md hover:bg-slate-200 text-slate-700 transition"
                    title="Zoom In"
                  >
                    <ZoomIn size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={fitToScreen}
                    className="px-2 py-1 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition ml-0.5 flex items-center gap-1 text-[11px]"
                    title="Auto-Fit Tree"
                  >
                    <Maximize2 size={11} />
                    <span>Fit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomLevel(1)}
                    className="p-1.5 rounded-md hover:bg-slate-200 text-slate-700 transition ml-0.5"
                    title="100% Zoom"
                  >
                    <RotateCcw size={12} />
                  </button>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className="hidden lg:flex px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition items-center gap-1.5 border border-slate-200"
              title="Close (Esc)"
            >
              <X size={15} />
              <span className="text-[10px] font-mono font-semibold bg-slate-100 px-1 rounded">Esc</span>
            </button>
          </div>
        </div>

        {/* Scrollable Horizontal Level Summary Strip */}
        <div className="px-4 py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-4 text-xs text-slate-600 shrink-0">
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-0.5">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              L1: <strong className="text-slate-900 tabular-nums">{levelStats.counts[1] || 0}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium">
              <span className="w-2 h-2 rounded-full bg-sky-500" />
              L2: <strong className="text-slate-900 tabular-nums">{levelStats.counts[2] || 0}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium">
              <span className="w-2 h-2 rounded-full bg-slate-700" />
              L3–L21:{' '}
              <strong className="text-slate-900 tabular-nums">
                {Array.from({ length: 19 }, (_, idx) => levelStats.counts[idx + 3] || 0).reduce((a, b) => a + b, 0)}
              </strong>
            </span>
          </div>
          <div className="font-mono text-[11px] sm:text-xs whitespace-nowrap tabular-nums">
            Branch Capital:{' '}
            <strong className="text-slate-900">{formatUSDT(activeTree.branchVolume, false)}</strong>
          </div>
        </div>

        {/* Viewport Region */}
        {viewMode === 'graph' ? (
          <div
            ref={containerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className={`flex-1 overflow-auto touch-pan-x touch-pan-y p-6 sm:p-10 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px] select-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div
              style={{
                width: scaledW ? `${scaledW}px` : 'max-content',
                height: scaledH ? `${scaledH}px` : 'auto',
                margin: '0 auto',
                position: 'relative',
              }}
            >
              <div
                ref={treeContentRef}
                style={{
                  transform: `scale(${zoomLevel})`,
                  transformOrigin: 'top left',
                  width: 'max-content',
                }}
              >
                {renderGraphNode(activeTree)}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-2">
            {renderOutlineNode(activeTree)}
          </div>
        )}

        {/* Selected Node Detail Floating Card / Mobile Sheet */}
        {selectedNodeDetails && (
          <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 sm:w-96 p-4 bg-white border border-slate-200 rounded-2xl shadow-2xl text-xs space-y-3 z-30 max-h-[65vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-lg font-semibold flex items-center justify-center text-xs shrink-0 ${getLevelTheme(selectedNodeDetails.level).avatar}`}>
                  {(selectedNodeDetails.name || '?').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h4 className="font-semibold text-slate-900 text-sm truncate">{selectedNodeDetails.name}</h4>
                  <span className="text-[11px] font-mono text-slate-500">{selectedNodeDetails.memberId}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNodeDetails(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700"
              >
                <X size={15} />
              </button>
            </div>

            <div className="space-y-2 text-slate-600 tabular-nums">
              <div className="flex justify-between">
                <span>Generation</span>
                <span className="font-semibold text-slate-900">
                  {selectedNodeDetails.isRoot ? 'Root Sponsor' : `Level ${selectedNodeDetails.level}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Account Status</span>
                <span className={`font-semibold ${selectedNodeDetails.isActivated ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {selectedNodeDetails.isActivated ? 'Activated (100+ USDT)' : 'Unfunded / Pending'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Personal Investment</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatUSDT(selectedNodeDetails.totalInvested, false)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Branch Capital</span>
                <span className="font-mono font-semibold text-emerald-700">
                  {formatUSDT(selectedNodeDetails.branchVolume, false)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Downline Reach</span>
                <span className="font-mono font-semibold text-slate-900">
                  {selectedNodeDetails.children?.length || 0} direct • {selectedNodeDetails.descendantCount || 0} total
                </span>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-100 flex flex-wrap justify-end items-center gap-2">
              {!selectedNodeDetails.isRoot && (selectedNodeDetails.children?.length || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFocusedBranchId(selectedNodeDetails.id);
                    setSelectedNodeDetails(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-[11px] flex items-center gap-1 transition"
                >
                  <Focus size={12} />
                  <span>Focus Branch</span>
                </button>
              )}
              {onSelectUser && !selectedNodeDetails.isRoot && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectUser(selectedNodeDetails);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-[11px] border border-amber-200 flex items-center gap-1 transition"
                >
                  <span>Inspect User</span>
                  <ExternalLink size={11} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedNodeDetails(null)}
                className="px-3 py-1.5 rounded-lg bg-[#0f172a] hover:bg-slate-800 text-white font-semibold text-[11px] transition"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
