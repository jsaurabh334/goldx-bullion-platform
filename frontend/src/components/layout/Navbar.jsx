import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { DEMO_MODE } from '../../config';
import { UserDetailDrawer } from '../common/UserDetailDrawer';
import { NotificationCenter } from '../common/NotificationCenter';
import {
  ShieldAlert,
  Briefcase,
  User,
  LogOut,
  ChevronDown,
  Menu,
  X,
  Search,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';

export const Navbar = ({ onToggleMobileSidebar, isSidebarCollapsed = false, onToggleCollapseSidebar }) => {
  const { currentUser, switchDemoRole, logout, usersList } = useApp();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [selectedUserForDrawer, setSelectedUserForDrawer] = useState(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);
  const profileRef = useRef(null);

  // Close search & profile dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSearchResults(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Shortcut focus (/ or Cmd/Ctrl+K) & Escape to dismiss dropdowns
  useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        setShowSearchResults(false);
        setShowProfileMenu(false);
        if (document.activeElement === searchInputRef.current) {
          searchInputRef.current.blur();
        }
        return;
      }

      if ((e.key === '/' && !isEditable) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        if (searchInputRef.current) {
          e.preventDefault();
          searchInputRef.current.focus();
          setShowSearchResults(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const cleanRoleName =
    currentUser?.role === 'admin'
      ? 'Super Admin'
      : 'Partner & Investor';

  const getRoleBadge = (role) => {
    if (role === 'admin') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-[#0f172a] text-white">
          <ShieldAlert size={13} strokeWidth={1.75} className="text-amber-400" />
          <span>Super Admin</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-[#f9fafb] text-[#0b0f19] border border-[#e5e7eb]">
        <Briefcase size={13} strokeWidth={1.75} className="text-[#b45309]" />
        <span>Partner &amp; Investor</span>
      </span>
    );
  };

  // Search filter across User/Partner ID, Name, Email, and Phone
  const q = searchQuery.trim().toLowerCase();
  const matchedUsers = q
    ? (usersList || []).filter(
        (u) =>
          u.name?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.referralCode?.toLowerCase().includes(q) ||
          u.agentId?.toLowerCase().includes(q) ||
          u.phone?.includes(q)
      )
    : [];

  const handleSelectUser = (u) => {
    setSelectedUserForDrawer(u);
    setShowSearchResults(false);
    setSearchQuery('');
  };

  const handleRoleSwitch = async (newRole) => {
    setShowProfileMenu(false);
    await switchDemoRole(newRole);
    if (newRole === 'admin') navigate('/admin');
    else navigate('/agent');
  };

  const handleLogout = () => {
    setShowProfileMenu(false);
    logout();
    navigate('/login');
  };

  return (
    <>
      <header className="sticky top-0 z-30 w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="flex h-14 items-center justify-between px-4 sm:px-6 gap-4">
          {/* Brand, Mobile Hamburger & Desktop Sidebar Collapse Button */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleMobileSidebar}
              className="md:hidden p-1.5 rounded-lg text-slate-600 hover:text-[#0b0f19] hover:bg-slate-100 transition-colors"
              aria-label="Toggle navigation menu"
            >
              <Menu size={19} strokeWidth={1.75} />
            </button>

            {/* Desktop Sidebar Collapse Toggle Button */}
            {onToggleCollapseSidebar && (
              <button
                type="button"
                onClick={onToggleCollapseSidebar}
                className="hidden md:flex p-1.5 rounded-lg text-slate-500 hover:text-[#0b0f19] hover:bg-slate-100 transition-colors cursor-pointer"
                title={isSidebarCollapsed ? 'Expand sidebar (⌘B)' : 'Collapse sidebar (⌘B)'}
                aria-label="Toggle sidebar collapse"
              >
                {isSidebarCollapsed ? (
                  <PanelLeftOpen size={18} strokeWidth={1.75} className="text-[#0f172a]" />
                ) : (
                  <PanelLeftClose size={18} strokeWidth={1.75} />
                )}
              </button>
            )}

            <Link to="/" className="flex items-center gap-2 group">
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#0f172a] text-white font-bold text-sm tracking-tight shrink-0">
                <span className="text-amber-400">G</span>FX
              </div>
              <span className="font-bold text-[15px] tracking-tight text-[#0b0f19]">
                GOLD <span className="text-[#b45309]">FX</span>
              </span>
            </Link>
          </div>

          {/* Global Search Bar (User ID, Agent ID, Name, Phone) */}
          <div ref={searchRef} className="relative flex-1 max-w-md hidden sm:block">
            <div className="relative flex items-center">
              <label htmlFor="navbar-global-search" className="sr-only">
                Search User ID, Agent ID, name, or phone
              </label>
              <Search
                size={15}
                strokeWidth={1.75}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                ref={searchInputRef}
                id="navbar-global-search"
                name="globalSearchQuery"
                aria-label="Search User ID, Agent ID, name, or phone"
                type="text"
                value={searchQuery}
                onFocus={() => setShowSearchResults(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchResults(true);
                }}
                placeholder="Search User ID, Agent ID, name, or phone..."
                className="w-full pl-9 pr-10 py-1.5 bg-[#f9fafb] border border-[#e5e7eb] rounded-lg text-[13px] text-[#0b0f19] placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f172a]/10 focus:border-[#0f172a] transition-colors"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded"
                >
                  <X size={14} strokeWidth={1.75} />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 hidden md:inline-flex items-center rounded border border-[#e5e7eb] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-400">
                  /
                </kbd>
              )}
            </div>

            {/* Instant Search Dropdown Results */}
            {showSearchResults && q && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl border border-[#e5e7eb] shadow-lg p-2 z-50 max-h-80 overflow-y-auto space-y-2">
                {matchedUsers.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    No partners or users found matching &quot;{searchQuery}&quot;
                  </div>
                ) : (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2 block">
                      Partners &amp; Users ({matchedUsers.length})
                    </span>
                    {matchedUsers.map((u) => (
                      <div
                        key={u.id}
                        onClick={() => handleSelectUser(u)}
                        className="p-2 rounded-lg hover:bg-[#f6f7f9] cursor-pointer flex items-center justify-between text-xs transition-colors border border-transparent hover:border-[#e5e7eb]"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0b0f19] text-[13px] truncate">{u.name}</p>
                          <p className="text-slate-500 font-mono tabular-nums truncate">
                            {u.agentId || u.referralCode} · {u.rank || 'Bronze Partner'} · {u.phone || u.email}
                          </p>
                        </div>
                        <span className="text-[#0f172a] font-medium text-xs flex items-center gap-1 shrink-0 ml-2">
                          Profile <ExternalLink size={12} strokeWidth={1.75} />
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Section: Role Chip, Notifications & Profile Menu */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Single Clean Role Chip */}
            <div className="hidden sm:block">
              {getRoleBadge(currentUser?.role)}
            </div>

            {/* Multi-Category Notification Center */}
            <NotificationCenter />

            {/* Profile Dropdown (keep trigger / Sign Out as the LAST <button> in <header>) */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setShowProfileMenu((prev) => !prev)}
                aria-expanded={showProfileMenu}
                aria-haspopup="menu"
                className="flex items-center gap-2 p-1 pr-1.5 rounded-lg border border-transparent hover:border-[#e5e7eb] hover:bg-[#f9fafb] transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-lg bg-[#0f172a] text-white font-semibold flex items-center justify-center text-xs shrink-0">
                  {currentUser?.name?.charAt(0) || 'U'}
                </div>
                <div className="hidden lg:block text-left">
                  <p className="text-[13px] font-semibold text-[#0b0f19] truncate max-w-[120px] leading-tight">
                    {currentUser?.name}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums leading-tight">
                    {currentUser?.agentId || currentUser?.referralCode || cleanRoleName}
                  </p>
                </div>
                <ChevronDown size={14} strokeWidth={1.75} className="text-slate-400" />
              </button>

              {/* Profile Dropdown Menu */}
              {showProfileMenu && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white border border-[#e5e7eb] shadow-lg p-1.5 z-50 text-xs space-y-1"
                >
                  <div className="px-2.5 py-2 border-b border-slate-100">
                    <p className="font-semibold text-[#0b0f19] text-[13px] truncate">{currentUser?.name}</p>
                    <p className="text-slate-500 truncate">{currentUser?.email}</p>
                  </div>

                  {/* Role switching is a demo-only affordance; production users
                      sign in with the credentials for their own portal. */}
                  {DEMO_MODE && (
                    <div className="py-0.5 space-y-0.5">
                      <div className="px-2.5 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Switch Role (Demo)
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRoleSwitch('admin')}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between text-[#0b0f19] hover:bg-[#f6f7f9] transition-colors font-medium cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <ShieldAlert size={14} strokeWidth={1.75} className="text-[#0f172a]" /> Super Admin
                        </span>
                        {currentUser?.role === 'admin' && <span className="text-[#059669] font-semibold">✓</span>}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRoleSwitch('agent')}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between text-[#0b0f19] hover:bg-[#f6f7f9] transition-colors font-medium cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Briefcase size={14} strokeWidth={1.75} className="text-[#b45309]" /> Partner (Rajeshwar)
                        </span>
                        {currentUser?.role !== 'admin' && currentUser?.email === 'agent@goldx.io' && (
                          <span className="text-[#059669] font-semibold">✓</span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRoleSwitch('user')}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between text-[#0b0f19] hover:bg-[#f6f7f9] transition-colors font-medium cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <User size={14} strokeWidth={1.75} className="text-slate-600" /> Partner (Amitabh)
                        </span>
                        {currentUser?.role !== 'admin' && currentUser?.email === 'user@goldx.io' && (
                          <span className="text-[#059669] font-semibold">✓</span>
                        )}
                      </button>
                    </div>
                  )}

                  <div className="pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-[#dc2626] hover:bg-rose-50 transition-colors font-semibold cursor-pointer"
                    >
                      <LogOut size={14} strokeWidth={1.75} /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* User Detail Side Drawer */}
      {selectedUserForDrawer && (
        <UserDetailDrawer
          isOpen={Boolean(selectedUserForDrawer)}
          onClose={() => setSelectedUserForDrawer(null)}
          user={selectedUserForDrawer}
        />
      )}
    </>
  );
};
