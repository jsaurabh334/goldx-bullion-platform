import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import {
  LayoutDashboard,
  Users,
  Layers,
  ArrowDownCircle,
  ArrowUpCircle,
  FileCheck2,
  Percent,
  CreditCard,
  FileSpreadsheet,
  QrCode,
  Wallet,
  TrendingUp,
  HelpCircle,
  PiggyBank,
  ChevronDown,
  ShieldCheck,
  FileText,
  Cpu,
  Lock,
  Building,
  Megaphone,
  Sparkles,
  Coins,
  X,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  AlertTriangle,
  Award,
} from 'lucide-react';
import { formatUSDT } from '../../utils/formatters';

export const Sidebar = ({ mobileOpen, onCloseMobile, isCollapsed = false, onToggleCollapse }) => {
  const {
    currentUser,
    deposits,
    withdrawals,
    kycRequests,
    gatewaySettings,
    investments,
    fraudAlerts,
    earningsRanks,
    usersList,
  } = useApp();
  const bankAccountEnabled = Boolean(gatewaySettings?.bankAccountEnabled);

  // State to track collapsed/expanded groups
  const [collapsedGroups, setCollapsedGroups] = useState({});

  if (!currentUser) return null;

  const role = currentUser.role;

  const pendingDeposits = (deposits || []).filter((d) => d.status === 'pending').length;
  const pendingWithdrawals = (withdrawals || []).filter((w) => w.status === 'pending').length;
  const pendingKYC = (kycRequests || []).filter((k) => k.status === 'pending').length;
  const activeFraud = (fraudAlerts || []).filter((f) => f.status === 'active').length;
  const activeInvestmentsCount = (investments || []).filter((i) => i.status === 'active').length;
  const myActiveFDs = (investments || []).filter((i) => i.userId === currentUser.id && i.status === 'active').length;
  const activeRanksCount = (earningsRanks || []).filter((r) => r.active !== false).length;
  const fdWalletBal = Number(currentUser.fdWallet || 0);
  const myTeamCount = Math.max(Number(currentUser.teamCount || 0), (usersList || []).filter((u) => u.id !== currentUser.id).length);

  const toggleGroup = (groupTitle) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupTitle]: !prev[groupTitle],
    }));
  };

  // OVERVIEW, PARTNERS & NETWORK, FD & PORTFOLIO, FINANCE & LEDGER, RISK & SYSTEM
  const adminNavGroups = [
    {
      group: 'OVERVIEW',
      items: [
        { name: 'Dashboard', to: '/admin', icon: LayoutDashboard },
      ],
    },
    {
      group: 'PARTNERS & NETWORK',
      items: [
        { name: 'Partners & Users', to: '/admin/users', icon: Users },
        { name: '21-Level Matrix', to: '/admin/commissions', icon: Percent, pill: 'L1–L21' },
        { name: 'Ranks & Rewards', to: '/admin/earnings', icon: Award, pill: activeRanksCount > 0 ? `${activeRanksCount}` : undefined },
      ],
    },
    {
      group: 'FD & PORTFOLIO',
      items: [
        { name: 'FD Plans ($100+)', to: '/admin/plans', icon: Layers },
        { name: 'All Investments', to: '/admin/investments', icon: PiggyBank, pill: activeInvestmentsCount > 0 ? `${activeInvestmentsCount}` : undefined },
      ],
    },
    {
      group: 'FINANCE & LEDGER',
      items: [
        { name: 'Deposits', to: '/admin/deposits', icon: ArrowDownCircle, badge: pendingDeposits },
        { name: 'Withdrawals', to: '/admin/withdrawals', icon: ArrowUpCircle, badge: pendingWithdrawals },
        { name: 'All Transactions', to: '/admin/ledger', icon: FileText },
      ],
    },
    {
      group: 'RISK & SYSTEM',
      items: [
        { name: 'KYC & Verification', to: '/admin/kyc', icon: FileCheck2, badge: pendingKYC },
        { name: 'Fraud & Risk', to: '/admin/fraud-risk', icon: AlertTriangle, badge: activeFraud },
        { name: 'Reports & Analytics', to: '/admin/reports', icon: FileSpreadsheet },
        { name: 'Payment Gateways', to: '/admin/gateways', icon: CreditCard, pill: bankAccountEnabled ? 'Bank+FX' : 'USDT' },
        { name: 'Automation', to: '/admin/automation', icon: Cpu },
        { name: 'CMS & Banners', to: '/admin/cms', icon: Sparkles },
        { name: 'Settings', to: '/admin/security', icon: Settings },
      ],
    },
  ];

  const agentNavGroups = [
    {
      group: 'FD & PORTFOLIO',
      items: [
        { name: 'Dashboard', to: '/agent', icon: LayoutDashboard },
        { name: 'FD Plans ($100+)', to: '/agent/plans', icon: Layers },
        { name: 'My FD Contracts', to: '/agent/investments', icon: PiggyBank, badge: myActiveFDs },
      ],
    },
    {
      group: 'WALLETS & LEDGER',
      items: [
        { name: 'Add Money (USDT)', to: '/agent/deposit', icon: ArrowDownCircle },
        {
          name: 'All Transactions',
          to: '/agent/wallet',
          icon: Wallet,
          pill: fdWalletBal > 0 ? `FD ${formatUSDT(fdWalletBal, false)}` : undefined,
        },
        ...(bankAccountEnabled
          ? [{ name: 'Bank Accounts', to: '/agent/bank-accounts', icon: Building }]
          : []),
        { name: 'Ranks & Rewards', to: '/agent/earnings', icon: Coins },
      ],
    },
    {
      group: '21-LEVEL NETWORK',
      items: [
        { name: 'Downline Team', to: '/agent/team', icon: Users, pill: myTeamCount > 0 ? `${myTeamCount}` : 'L1–21' },
        { name: 'Referral & QR Suite', to: '/agent/referrals', icon: QrCode },
        { name: 'Marketing Campaigns', to: '/agent/campaigns', icon: Megaphone },
        { name: 'Commissions Ledger', to: '/agent/commissions', icon: TrendingUp },
      ],
    },
    {
      group: 'ACCOUNT & SECURITY',
      items: [
        { name: 'Identity & KYC', to: '/agent/kyc', icon: ShieldCheck, pill: currentUser.kycStatus === 'verified' ? undefined : 'Verify' },
        { name: 'Security & 2FA', to: '/agent/security', icon: Lock },
        { name: 'Help & Support', to: '/agent/support', icon: HelpCircle },
      ],
    },
  ];

  const activeGroups = role === 'admin' ? adminNavGroups : agentNavGroups;
  const isCompact = isCollapsed && !mobileOpen;
  const accountIdentifier = currentUser.agentId || currentUser.referralCode || currentUser.id || '—';

  const sidebarContent = (
    <div className="flex flex-col h-full min-h-0 overflow-hidden bg-white">
      {/* Top Fixed Sidebar Header & Profile */}
      <div className={`shrink-0 space-y-3 ${isCompact ? 'p-2 pb-1.5' : 'p-3 pb-2'}`}>
        {/* Mobile close button */}
        {mobileOpen && (
          <div className="flex items-center justify-between pb-2.5 border-b border-[#ebe3cf] md:hidden">
            <span className="font-semibold text-sm text-[#0b0f19]">Navigation</span>
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-slate-500 hover:text-[#0b0f19] hover:bg-amber-50/70 transition-colors"
              aria-label="Close menu"
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>
        )}

        {/* Desktop Collapse / Expand Header Row */}
        {!mobileOpen && (
          <div className={`hidden md:flex items-center pb-2 border-b border-[#f0e9d6] ${isCompact ? 'justify-center' : 'justify-between px-1'}`}>
            {!isCompact ? (
              <>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-800/75">
                  Workspace
                </span>
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  className="p-1 rounded-md text-slate-400 hover:text-amber-800 hover:bg-amber-50 transition-colors flex items-center justify-center cursor-pointer"
                  title="Collapse sidebar (⌘B)"
                  aria-label="Collapse sidebar"
                >
                  <PanelLeftClose size={16} strokeWidth={1.75} />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="p-1.5 rounded-lg text-amber-800 hover:bg-amber-50 transition-colors flex items-center justify-center cursor-pointer"
                title="Expand sidebar (⌘B)"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen size={17} strokeWidth={1.75} />
              </button>
            )}
          </div>
        )}

        {/* Compact User Profile Summary */}
        {!isCompact ? (
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-[#fdfaf2] to-[#f8f3e4] border border-[#e7dec7]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#0f172a] border border-amber-500/40 text-amber-300 flex items-center justify-center font-semibold text-xs shrink-0">
                {currentUser.name.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[#0b0f19] truncate leading-tight">
                  {currentUser.name}
                </p>
                <p className="text-[11px] font-medium text-amber-800/80 truncate mt-0.5">
                  {role === 'admin' ? 'Super Admin' : 'Partner & Investor'}
                </p>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t border-[#e7dec7] space-y-1 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Account ID</span>
                <span className="font-mono tabular-nums font-semibold text-[#0f172a] truncate ml-2">
                  {accountIdentifier}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">{role === 'admin' ? 'Payout Rail' : 'FD Wallet'}</span>
                <span className={`font-mono tabular-nums font-semibold truncate ml-2 ${role === 'admin' ? 'text-amber-800' : 'text-[#059669]'}`}>
                  {role === 'admin' ? (bankAccountEnabled ? 'Bank + Crypto' : 'BEP-20 / TRC-20') : formatUSDT(fdWalletBal)}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div
            className="flex flex-col items-center justify-center py-0.5 relative cursor-default"
            title={`${currentUser.name} (${role === 'admin' ? 'Super Admin' : 'Partner & Investor'})\nID: ${accountIdentifier}`}
          >
            <div className="w-8 h-8 rounded-lg bg-[#0f172a] border border-amber-500/40 text-amber-300 flex items-center justify-center font-semibold text-xs shrink-0 relative">
              {currentUser.name.charAt(0)}
              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-[#059669] rounded-full ring-2 ring-white" />
            </div>
          </div>
        )}
      </div>

      {/* Scrollable Navigation Region (bounded strictly to menu options, never drifts on page scroll) */}
      <nav
        aria-label="Sidebar navigation"
        className={`flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 ${isCompact ? 'px-2 pb-2' : 'px-3 pb-2'}`}
      >
          {activeGroups.map((groupObj, groupIdx) => {
            const isGroupCollapsed = Boolean(collapsedGroups[groupObj.group]);

            if (isCompact) {
              return (
                <div key={groupObj.group} className="space-y-1">
                  {groupIdx > 0 && <div className="border-t border-slate-100 my-1.5" />}
                  {groupObj.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={`${groupObj.group}-${item.name}`}
                        to={item.to}
                        end={item.to === '/admin' || item.to === '/agent' || item.to === '/user'}
                        title={item.name}
                        aria-label={item.name}
                        className={({ isActive }) =>
                          `group w-9 h-9 mx-auto flex items-center justify-center rounded-lg transition-colors duration-150 relative ${
                            isActive
                              ? 'bg-amber-50 text-amber-900 border border-amber-300/80 shadow-2xs'
                              : 'text-slate-500 hover:text-[#0f172a] hover:bg-amber-50/50'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <div className="relative flex items-center justify-center">
                            <Icon
                              size={17}
                              strokeWidth={1.75}
                              className={isActive ? 'text-[#0f172a]' : 'text-slate-500 group-hover:text-[#0f172a]'}
                            />
                            {item.badge > 0 && (
                              <span className="absolute -top-1.5 -right-1.5 min-w-[14px] h-3.5 px-1 rounded-full text-[9px] font-mono tabular-nums font-bold bg-[#b45309] text-white flex items-center justify-center ring-2 ring-white">
                                {item.badge > 9 ? '9+' : item.badge}
                              </span>
                            )}
                          </div>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              );
            }

            return (
              <div key={groupObj.group} className="space-y-0.5">
                {/* Group Title (Collapsible Header) */}
                <button
                  type="button"
                  onClick={() => toggleGroup(groupObj.group)}
                  aria-expanded={!isGroupCollapsed}
                  className="w-full flex items-center justify-between pt-2 pb-1 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                >
                  <span>{groupObj.group}</span>
                  <ChevronDown
                    size={13}
                    strokeWidth={1.75}
                    className={`transition-transform duration-150 ${
                      isGroupCollapsed ? '-rotate-90' : 'rotate-0'
                    }`}
                  />
                </button>

                {/* Group Items */}
                {!isGroupCollapsed && (
                  <div className="space-y-0.5">
                    {groupObj.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={`${groupObj.group}-${item.name}`}
                          to={item.to}
                          end={item.to === '/admin' || item.to === '/agent' || item.to === '/user'}
                          onClick={onCloseMobile}
                          className={({ isActive }) =>
                            `group relative flex items-center justify-between px-3 py-1.5 rounded-lg text-[13px] transition-colors duration-150 ${
                              isActive
                                ? 'bg-gradient-to-r from-amber-50 to-amber-50/30 text-[#0b0f19] font-semibold'
                                : 'text-slate-600 hover:text-[#0b0f19] hover:bg-amber-50/40 font-medium'
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive && (
                                <span
                                  aria-hidden="true"
                                  className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[#b45309]"
                                />
                              )}
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Icon
                                  size={16}
                                  strokeWidth={1.75}
                                  className={`shrink-0 transition-colors duration-150 ${
                                    isActive
                                      ? 'text-[#b45309]'
                                      : 'text-slate-400 group-hover:text-amber-700'
                                  }`}
                                />
                                <span className="truncate">{item.name}</span>
                              </div>
                              {item.badge > 0 ? (
                                <span
                                  className={`ml-2 px-1.5 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-semibold shrink-0 ${
                                    isActive
                                      ? 'bg-[#0f172a] text-white'
                                      : 'bg-amber-50 text-[#b45309] border border-amber-200/80'
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              ) : (
                                item.pill && (
                                  <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums font-medium shrink-0 bg-[#fcfaf5] text-slate-600 border border-[#e7dec7]">
                                    {item.pill}
                                  </span>
                                )
                              )}
                            </>
                          )}
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

      {/* Footer Info & Bottom Collapse Button (pinned at bottom of fixed sidebar) */}
      <div className={`shrink-0 border-t border-[#e7dec7] bg-[#fcfaf5]/90 ${isCompact ? 'p-2 space-y-2' : 'p-3 space-y-2'}`}>
        {!isCompact ? (
          <>
            <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
              <span>Security</span>
              <span className="flex items-center gap-1 font-semibold text-[#059669]">
                <ShieldCheck size={13} strokeWidth={1.75} /> 256-Bit SSL
              </span>
            </div>
            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="w-full hidden md:flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-[#e5e7eb] bg-white text-slate-600 hover:text-[#0f172a] hover:border-slate-300 transition-colors text-xs font-medium cursor-pointer"
                title="Collapse sidebar (⌘B)"
              >
                <PanelLeftClose size={14} strokeWidth={1.75} />
                <span>Collapse</span>
              </button>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span title="256-Bit SSL Protocol" className="inline-flex">
              <ShieldCheck size={16} strokeWidth={1.75} className="text-[#059669]" />
            </span>
            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#0f172a] hover:bg-slate-200/60 transition-colors flex items-center justify-center cursor-pointer"
                title="Expand sidebar (⌘B)"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen size={15} strokeWidth={1.75} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Fixed Sidebar */}
      <aside
        className={`shrink-0 border-r border-[#e7dec7] bg-white hidden md:flex flex-col h-full overflow-hidden transition-[width] duration-200 ease-out ${
          isCollapsed ? 'w-16 lg:w-18' : 'w-68'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full border-r border-[#e7dec7] shadow-xl z-10 overflow-hidden flex flex-col">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
