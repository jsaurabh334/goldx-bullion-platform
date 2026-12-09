import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import {
  LayoutDashboard,
  Users,
  Layers,
  ArrowDownCircle,
  ArrowUpCircle,
  Wallet,
  CheckSquare,
} from 'lucide-react';

export const MobileBottomNav = () => {
  const { currentUser, deposits, withdrawals } = useApp();
  const location = useLocation();

  if (!currentUser) return null;

  const role = currentUser.role === 'user' ? 'agent' : currentUser.role;
  const pendingApprovals =
    (deposits || []).filter((d) => d.status === 'pending').length +
    (withdrawals || []).filter((w) => w.status === 'pending').length;

  const adminTabs = [
    { name: 'Home', to: '/admin', icon: LayoutDashboard },
    { name: 'Users', to: '/admin/users', icon: Users },
    { name: 'Approvals', to: '/admin/deposits', icon: CheckSquare, badge: pendingApprovals },
    { name: 'FD Plans', to: '/admin/plans', icon: Layers },
    { name: 'Ledger', to: '/admin/ledger', icon: ArrowUpCircle },
  ];

  const agentTabs = [
    { name: 'Home', to: '/agent', icon: LayoutDashboard },
    { name: 'FD Plans', to: '/agent/plans', icon: Layers },
    { name: 'Deposit', to: '/agent/deposit', icon: ArrowDownCircle },
    { name: 'Transactions', to: '/agent/wallet', icon: Wallet },
    { name: 'L1–21 Team', to: '/agent/team', icon: Users },
  ];

  const tabs = role === 'admin' ? adminTabs : agentTabs;

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#e7dec7] px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-lg select-none">
      <div className="flex items-center justify-around">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = location.pathname === tab.to;

          return (
            <NavLink
              key={tab.name}
              to={tab.to}
              className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-transform active:scale-90 duration-150 relative ${
                isActive
                  ? 'text-[#b45309] bg-amber-50/70 font-bold'
                  : 'text-slate-500 hover:text-[#0b0f19] font-medium'
              }`}
            >
              <div className="relative">
                <Icon size={20} strokeWidth={isActive ? 2.4 : 1.8} />
                {tab.badge > 0 && (
                  <span className="absolute -top-1 -right-2 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] mt-0.5 tracking-tight">{tab.name}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
