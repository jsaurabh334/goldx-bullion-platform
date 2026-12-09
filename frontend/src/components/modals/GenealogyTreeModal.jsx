import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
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
  ChevronUp,
  Users,
  Award,
  Layers,
  Info,
  ExternalLink,
  ChevronRight,
  FolderPlus,
  FolderMinus,
  Sparkles,
  LayoutGrid,
  List
} from 'lucide-react';

export const GenealogyTreeModal = ({ agent, onClose, onSelectUser }) => {
  const { usersList } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [zoomLevel, setZoomLevel] = useState(0.85);
  const [collapsedNodes, setCollapsedNodes] = useState({});
  const [selectedNodeDetails, setSelectedNodeDetails] = useState(null);
  const [isCompactMode, setIsCompactMode] = useState(false);

  // Canvas pan / drag state
  const containerRef = useRef(null);
  const treeContentRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  // ESC key listener & body scroll locking
  useEffect(() => {
    if (!agent) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [agent, onClose]);

  const agentCode = agent ? (agent.agentId || agent.referralCode || agent.id) : '';
  const agentCodes = useMemo(
    () => (agent ? [agent.agentId, agent.referralCode, agent.id].filter(Boolean) : []),
    [agent]
  );

  // Build recursive MLM tree structure
  const treeData = useMemo(() => {
    if (!agent) return { id: '', name: '', children: [] };
    const visited = new Set([agent.id]);
    const getChildren = (parentCodes, currentLevel) => {
      if (currentLevel > 21) return []; // supports up to 21 generations deep
      const children = (usersList || []).filter(
        (u) => u.role !== 'admin' && !visited.has(u.id) && parentCodes.includes(u.referredBy)
      );
      children.forEach((c) => visited.add(c.id));

      return children.map((child) => {
        const childCode = child.referralCode || child.id;
        const subChildren = getChildren([child.referralCode, child.id].filter(Boolean), currentLevel + 1);

        const subTreeVolume =
          (Number(child.totalInvested) || 0) +
          subChildren.reduce((sum, c) => sum + (c.branchVolume || 0), 0);

        return {
          id: child.id,
          name: child.name,
          email: child.email,
          phone: child.phone,
          memberId: childCode,
          level: currentLevel,
          totalInvested: Number(child.totalInvested) || 0,
          branchVolume: subTreeVolume,
          isActivated: child.isActivated,
          status: child.status || 'active',
          kycStatus: child.kycStatus || 'verified',
          rank: child.rank || 'Investor',
          children: subChildren,
        };
      });
    };

    const directChildren = getChildren(agentCodes, 1);
    const totalBranchVolume =
      (Number(agent.totalInvested) || 0) +
      directChildren.reduce((sum, c) => sum + (c.branchVolume || 0), 0);

    return {
      id: agent.id,
      name: agent.name,
      email: agent.email,
      phone: agent.phone,
      memberId: agent.agentId || agent.referralCode || agent.id,
      level: 0,
      isRoot: true,
      totalInvested: Number(agent.totalInvested) || 0,
      branchVolume: Math.max(Number(agent.teamVolume) || 0, totalBranchVolume),
      isActivated: true,
      status: agent.status || 'active',
      kycStatus: agent.kycStatus || 'verified',
      rank: agent.rank || 'Apex Leader',
      children: directChildren,
    };
  }, [agent, agentCodes, usersList]);

  // Level user counts & volumes across Levels 0..21
  const levelCounts = useMemo(() => {
    const counts = { 0: 1 };
    const volumes = { 0: treeData.totalInvested };
    for (let l = 1; l <= 21; l++) {
      counts[l] = 0;
      volumes[l] = 0;
    }

    const countNodes = (nodes) => {
      nodes.forEach((n) => {
        if (counts[n.level] !== undefined) {
          counts[n.level]++;
          volumes[n.level] += n.totalInvested;
        } else {
          counts[n.level] = 1;
          volumes[n.level] = n.totalInvested;
        }
        if (n.children && n.children.length > 0) {
          countNodes(n.children);
        }
      });
    };

    countNodes(treeData.children || []);
    return { counts, volumes };
  }, [treeData]);

  // Search match finder
  const matchedNodes = useMemo(() => {
    if (!searchTerm.trim()) return [];
    const term = searchTerm.toLowerCase();
    const matches = [];

    const traverse = (node) => {
      if (
        node.name?.toLowerCase().includes(term) ||
        node.memberId?.toLowerCase().includes(term) ||
        node.email?.toLowerCase().includes(term)
      ) {
        matches.push(node);
      }
      if (node.children) {
        node.children.forEach(traverse);
      }
    };

    traverse(treeData);
    return matches;
  }, [treeData, searchTerm]);

  // Auto Fit-to-Screen calculation
  const fitToScreen = useCallback(() => {
    if (!containerRef.current || !treeContentRef.current) return;
    const container = containerRef.current;
    const tree = treeContentRef.current;

    const availableWidth = container.clientWidth - 64;
    const availableHeight = container.clientHeight - 64;
    const treeWidth = tree.scrollWidth;
    const treeHeight = tree.scrollHeight;

    if (treeWidth <= 0 || treeHeight <= 0) return;

    // Calculate best scale to fit both horizontally and vertically
    const scaleX = availableWidth / treeWidth;
    const scaleY = availableHeight / treeHeight;
    const calculatedScale = Math.min(1.0, Math.max(0.4, Math.min(scaleX, scaleY)));

    setZoomLevel(Number(calculatedScale.toFixed(2)));

    // Scroll container so tree root is horizontally centered
    setTimeout(() => {
      if (containerRef.current) {
        const centerLeft = (containerRef.current.scrollWidth - containerRef.current.clientWidth) / 2;
        containerRef.current.scrollLeft = Math.max(0, centerLeft);
        containerRef.current.scrollTop = 0;
      }
    }, 60);
  }, []);

  // Trigger auto-fit on initial mount
  useEffect(() => {
    const timer = setTimeout(fitToScreen, 150);
    return () => clearTimeout(timer);
  }, [fitToScreen]);

  // Auto-scroll / pan to matched node when searching
  useEffect(() => {
    if (matchedNodes.length > 0) {
      const targetNode = matchedNodes[0];
      const el = document.getElementById(`tree-node-${targetNode.id}`);
      if (el && containerRef.current) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      }
    }
  }, [matchedNodes]);

  if (!agent) return null;

  // Toggle single collapse state
  const toggleCollapse = (nodeId) => {
    setCollapsedNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }));
  };

  // Expand All / Collapse All
  const handleExpandAll = () => {
    setCollapsedNodes({});
    setTimeout(fitToScreen, 100);
  };

  const handleCollapseAll = () => {
    const newCollapsed = {};
    const traverse = (node) => {
      if (node.children && node.children.length > 0) {
        newCollapsed[node.id] = true;
        node.children.forEach(traverse);
      }
    };
    if (treeData.children) {
      treeData.children.forEach(traverse);
    }
    setCollapsedNodes(newCollapsed);
    setTimeout(fitToScreen, 100);
  };

  // Drag-to-Pan Canvas Handlers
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
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    containerRef.current.scrollLeft = dragStart.scrollLeft - dx;
    containerRef.current.scrollTop = dragStart.scrollTop - dy;
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Level theme accent generator (matching summary bar legend)
  const getLevelTheme = (level) => {
    switch (level) {
      case 0:
        return {
          border: 'border-l-4 border-l-amber-500 border-slate-200',
          badge: 'bg-amber-50 text-amber-900 border-amber-200',
          avatar: 'bg-amber-500 text-slate-950 ring-2 ring-amber-400/50',
          label: 'Apex Sponsor',
          dot: 'bg-amber-500',
        };
      case 1:
        return {
          border: 'border-l-4 border-l-emerald-500 border-slate-200',
          badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          avatar: 'bg-emerald-600 text-white ring-2 ring-emerald-400/30',
          label: 'Level 1 (Direct)',
          dot: 'bg-emerald-500',
        };
      case 2:
        return {
          border: 'border-l-4 border-l-blue-500 border-slate-200',
          badge: 'bg-blue-50 text-blue-800 border-blue-200',
          avatar: 'bg-blue-600 text-white ring-2 ring-blue-400/30',
          label: 'Level 2 (Indirect)',
          dot: 'bg-blue-500',
        };
      default:
        return {
          border: 'border-l-4 border-l-purple-500 border-slate-200',
          badge: 'bg-purple-50 text-purple-800 border-purple-200',
          avatar: 'bg-purple-600 text-white ring-2 ring-purple-400/30',
          label: `Level ${level}`,
          dot: 'bg-purple-500',
        };
    }
  };

  // Recursive Tree Node Component
  const renderTreeNode = (node) => {
    const hasChildren = node.children && node.children.length > 0;
    const isCollapsed = !!collapsedNodes[node.id];
    const isMatched = matchedNodes.some((m) => m.id === node.id);
    const theme = getLevelTheme(node.level);

    return (
      <div key={node.id} className="flex flex-col items-center">
        {/* Node Card */}
        <div
          id={`tree-node-${node.id}`}
          onClick={() => setSelectedNodeDetails(node)}
          className={`tree-node-card relative z-10 transition-all duration-200 cursor-pointer text-left select-none shadow-md rounded-2xl bg-white hover:shadow-lg ${
            isCompactMode ? 'w-52 p-3' : 'w-64 p-3.5'
          } ${theme.border} ${
            isMatched
              ? 'ring-4 ring-amber-400 shadow-xl bg-amber-50/70 scale-[1.02]'
              : 'hover:border-slate-300'
          }`}
        >
          {/* Top Row: Avatar + Name + Exception Badges */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 font-['Space_Grotesk'] ${theme.avatar}`}
              >
                {(node.name || '?').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs font-sans text-slate-900 truncate block">
                    {node.name}
                  </span>
                  {/* Subtle active status indicator dot */}
                  {node.status === 'active' && node.isActivated && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Active Account" />
                  )}
                </div>
                <span className="font-mono text-[10px] text-slate-400 block tracking-tight">
                  {node.memberId}
                </span>
              </div>
            </div>

            {/* Exception Status Badges (shown ONLY when notable) */}
            {node.status === 'frozen' ? (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                Frozen
              </span>
            ) : node.kycStatus === 'pending' ? (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                KYC Pending
              </span>
            ) : !node.isActivated ? (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-100 text-slate-500 border border-slate-200 shrink-0">
                Unfunded
              </span>
            ) : node.isRoot ? (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-300 shrink-0">
                {agent.rank || 'Apex Leader'}
              </span>
            ) : null}
          </div>

          {/* Node Metrics Body */}
          <div className="grid grid-cols-2 gap-2 mt-2 pt-1">
            <div>
              <span className="text-[10px] font-sans text-slate-500 font-medium block">
                Personal Investment
              </span>
              <span className="font-mono font-bold text-slate-900 text-xs block mt-0.5">
                {formatUSDT(node.totalInvested, false)}
              </span>
            </div>

            <div className="text-right">
              <span
                className="text-[10px] font-sans text-slate-500 font-medium block cursor-help"
                title="Branch Capital (Self + Downline): Total verified Forex USDT investments across this member and all subordinates in this branch."
              >
                Branch Capital ⓘ
              </span>
              <span className="font-mono font-bold text-emerald-700 text-xs block mt-0.5">
                {formatUSDT(node.branchVolume, false)}
              </span>
            </div>
          </div>

          {/* Consistent Card Footer across ALL nodes */}
          <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-100 text-[10px]">
            <span className={`px-2 py-0.5 rounded font-semibold text-[10px] border ${theme.badge}`}>
              {theme.label}
            </span>

            <span className="font-semibold text-slate-500 flex items-center gap-1 font-mono text-[10px]">
              <Users size={11} className="text-slate-400" />
              <span>{hasChildren ? node.children.length : 0} Direct</span>
            </span>
          </div>

          {/* Expand / Collapse Control Pill (High-contrast with child count) */}
          {hasChildren && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleCollapse(node.id);
              }}
              className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-slate-900 text-white flex items-center gap-1 text-[10px] font-bold shadow-md border-2 border-white hover:bg-slate-800 transition hover:scale-105 z-20"
              title={
                isCollapsed
                  ? `Expand ${node.children.length} downline member(s)`
                  : `Collapse ${node.children.length} downline member(s)`
              }
            >
              <span>{node.children.length}</span>
              <ChevronDown
                size={12}
                className={`transition-transform duration-200 ${isCollapsed ? 'rotate-0' : 'rotate-180'}`}
              />
            </button>
          )}
        </div>

        {/* Children Subtrees & Orthogonal Connectors */}
        {hasChildren && !isCollapsed && (
          <div className="flex flex-col items-center">
            {/* Vertical stem down from parent card bottom center */}
            <div className="w-0.5 h-6 bg-slate-300"></div>

            {/* Subtree Row */}
            <div className="flex justify-center items-start">
              {node.children.map((child, idx) => {
                const totalSiblings = node.children.length;
                const isOnly = totalSiblings === 1;
                const isFirst = idx === 0;
                const isLast = idx === totalSiblings - 1;

                return (
                  <div key={child.id} className="relative flex flex-col items-center px-4 sm:px-6">
                    {/* Horizontal connecting bus segments (strictly connects child centers without overhang) */}
                    {!isOnly && (
                      <>
                        {isFirst && (
                          <div className="absolute top-0 right-0 w-1/2 h-0.5 bg-slate-300"></div>
                        )}
                        {isLast && (
                          <div className="absolute top-0 left-0 w-1/2 h-0.5 bg-slate-300"></div>
                        )}
                        {!isFirst && !isLast && (
                          <div className="absolute top-0 left-0 w-full h-0.5 bg-slate-300"></div>
                        )}
                      </>
                    )}

                    {/* Vertical drop line landing at exactly 50% (card top-center) */}
                    <div className="w-0.5 h-6 bg-slate-300"></div>

                    {/* Recursive Child Node */}
                    {renderTreeNode(child)}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-md animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-7xl h-[94vh] sm:h-[92vh] max-h-[96vh] bg-slate-100 border border-slate-300 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Control Bar */}
        <div className="p-3 sm:p-4 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 font-bold shrink-0">
              <Layers size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 font-['Space_Grotesk'] flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="truncate">Genealogy Hierarchy: {agent.name}</span>
                <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-slate-100 text-slate-800 border border-slate-200 whitespace-nowrap">
                  {agentCode}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 whitespace-nowrap">
                  {agent.rank || 'Apex Leader'}
                </span>
              </h3>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 justify-between sm:justify-end w-full sm:w-auto">
            {/* Search Input with Match Indicator */}
            <div className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex-1 sm:w-60 sm:flex-none">
              <label htmlFor="tree-search-input" className="sr-only">Search genealogy network</label>
              <Search size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
              <input
                id="tree-search-input"
                name="treeSearch"
                aria-label="Find investor by name or ID in tree"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Find investor by name or ID..."
                className="w-full bg-transparent border-none text-xs text-slate-900 focus:outline-none placeholder:text-slate-400 font-sans"
              />
              {searchTerm && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-mono font-semibold text-slate-500 bg-slate-200 px-1.5 py-0.2 rounded">
                    {matchedNodes.length}
                  </span>
                  <button
                    onClick={() => setSearchTerm('')}
                    className="text-slate-400 hover:text-slate-600 text-xs"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>

            {/* View Mode Toggle */}
            <button
              onClick={() => setIsCompactMode(!isCompactMode)}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition border border-slate-200"
              title={isCompactMode ? 'Switch to Detailed Card View' : 'Switch to Compact Card View'}
            >
              {isCompactMode ? <LayoutGrid size={14} /> : <List size={14} />}
              <span className="hidden sm:inline">{isCompactMode ? 'Compact' : 'Detailed'}</span>
            </button>

            {/* Expand / Collapse All */}
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl p-0.5">
              <button
                onClick={handleExpandAll}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-700 transition"
                title="Expand All Subtrees"
              >
                <FolderPlus size={14} />
              </button>
              <button
                onClick={handleCollapseAll}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-700 transition"
                title="Collapse to Level 1"
              >
                <FolderMinus size={14} />
              </button>
            </div>

            {/* Zoom Controls + Fit Button */}
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl p-0.5 text-xs font-semibold shrink-0">
              <button
                onClick={() => setZoomLevel((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))))}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-700 transition"
                title="Zoom Out"
              >
                <ZoomOut size={14} />
              </button>
              <span className="px-1.5 font-mono text-[11px] text-slate-700 min-w-[36px] text-center">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                onClick={() => setZoomLevel((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-700 transition"
                title="Zoom In"
              >
                <ZoomIn size={14} />
              </button>
              <button
                onClick={fitToScreen}
                className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition ml-0.5 flex items-center gap-1 font-semibold text-[11px]"
                title="Auto-Fit Tree to Viewport"
              >
                <Maximize2 size={12} />
                <span>Fit</span>
              </button>
              <button
                onClick={() => setZoomLevel(1)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-700 transition ml-0.5"
                title="Reset to 100%"
              >
                <RotateCcw size={12} />
              </button>
            </div>

            {/* Close Button with ESC badge hint */}
            <button
              onClick={onClose}
              className="px-2.5 py-1.5 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition flex items-center gap-1.5 border border-slate-200"
              title="Close modal (Esc)"
            >
              <X size={16} />
              <span className="hidden sm:inline text-[10px] font-mono font-bold bg-slate-100 px-1 rounded text-slate-500">
                Esc
              </span>
            </button>
          </div>
        </div>

        {/* Level Stats Bar with Matching Color Legend */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-slate-600 shrink-0">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-1.5 whitespace-nowrap text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></span>
              <span>Root: <strong className="text-slate-900">{agent.name}</strong></span>
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
              <span>Level 1: <strong className="text-slate-900">{levelCounts.counts[1] || 0} Members</strong> ({formatUSDT(levelCounts.volumes[1] || 0, false)})</span>
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0"></span>
              <span>Level 2: <strong className="text-slate-900">{levelCounts.counts[2] || 0} Members</strong> ({formatUSDT(levelCounts.volumes[2] || 0, false)})</span>
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500 shrink-0"></span>
              <span>
                Levels 3–21:{' '}
                <strong className="text-slate-900">
                  {Array.from({ length: 19 }, (_, idx) => levelCounts.counts[idx + 3] || 0).reduce((a, b) => a + b, 0)} Members
                </strong>{' '}
                (Unlimited Width)
              </span>
            </div>
          </div>

          <div className="font-mono text-xs whitespace-nowrap">
            Total Downline Capital: <span className="font-bold text-slate-900">{formatUSDT(treeData.branchVolume, false)}</span>
          </div>
        </div>

        {/* Tree Canvas Area (Drag-to-pan & Auto-fit) */}
        <div
          ref={containerRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className={`flex-1 overflow-auto p-8 sm:p-12 flex justify-center items-start bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px] select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div
            ref={treeContentRef}
            className="transition-transform duration-150 origin-top pb-16"
            style={{ transform: `scale(${zoomLevel})` }}
          >
            {renderTreeNode(treeData)}
          </div>
        </div>

        {/* Selected Node Detail Floating Popover */}
        {selectedNodeDetails && (
          <div className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-88 max-w-full p-4 bg-white border border-slate-200 rounded-3xl shadow-2xl text-xs space-y-3 z-30 animate-in slide-in-from-bottom-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-8 h-8 rounded-xl font-bold flex items-center justify-center text-xs font-['Space_Grotesk'] ${
                    getLevelTheme(selectedNodeDetails.level).avatar
                  }`}
                >
                  {(selectedNodeDetails.name || '?').charAt(0).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 font-sans text-sm">{selectedNodeDetails.name}</h4>
                  <span className="text-[10px] font-mono text-slate-500">{selectedNodeDetails.memberId}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedNodeDetails(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-slate-600 font-sans text-xs">
              <div className="flex justify-between items-center">
                <span>Tier Hierarchy</span>
                <span className="font-semibold text-slate-900">
                  {selectedNodeDetails.isRoot ? 'Apex Sponsor (Root)' : `Level ${selectedNodeDetails.level} Referral`}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>100 USDT Activation</span>
                <span className="font-semibold text-emerald-700">
                  {selectedNodeDetails.isActivated ? 'Verified & Activated' : 'Unfunded'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Personal Investment</span>
                <span className="font-mono font-bold text-slate-900">
                  {formatUSDT(selectedNodeDetails.totalInvested, false)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Branch Capital (Self + Team)</span>
                <span className="font-mono font-bold text-emerald-700">
                  {formatUSDT(selectedNodeDetails.branchVolume, false)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Direct Sponsored Users</span>
                <span className="font-semibold text-slate-900 font-mono">
                  {selectedNodeDetails.children ? selectedNodeDetails.children.length : 0} Member(s)
                </span>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-100 flex justify-between items-center gap-2">
              <span className="text-[10px] text-slate-400 font-mono">
                KYC: {selectedNodeDetails.kycStatus?.toUpperCase() || 'VERIFIED'}
              </span>
              <div className="flex items-center gap-2">
                {onSelectUser && !selectedNodeDetails.isRoot && (
                  <button
                    onClick={() => {
                      onSelectUser(selectedNodeDetails);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-[11px] transition border border-amber-200 flex items-center gap-1"
                  >
                    <span>View User</span>
                    <ExternalLink size={11} />
                  </button>
                )}
                <button
                  onClick={() => setSelectedNodeDetails(null)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-[11px] transition"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
