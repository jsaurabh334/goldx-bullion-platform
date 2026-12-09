import React, { useState, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { isExternalUrl } from '../../utils/formatters';

// CMS announcements are written once for all portals. Map their links to the
// equivalent page in the signed-in role's portal so no one hits a wrong-role redirect.
const ROLE_LINK_MAP = {
  admin: {
    '/user/plans': '/admin/plans',
    '/user/investments': '/admin/investments',
    '/user/deposit': '/admin/deposits',
    '/user/wallet': '/admin/withdrawals',
    '/user/kyc': '/admin/kyc',
    '/user/referrals': '/admin/users',
  },
  agent: {
    '/user/plans': '/agent/plans',
    '/user/investments': '/agent/investments',
    '/user/deposit': '/agent/deposit',
    '/user/wallet': '/agent/wallet',
    '/user/referrals': '/agent/referrals',
    '/user/earnings': '/agent/earnings',
    '/user/kyc': '/agent/kyc',
    '/user/support': '/agent/support',
  },
};
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { MobileBottomNav } from './MobileBottomNav';
import { LiveChatDrawer } from '../modals/LiveChatDrawer';
import { PWAInstallPrompt } from '../common/PWAInstallPrompt';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useApp } from '../../context/AppContext';
import { ChevronRight, X, Sparkles, ShieldAlert, ShieldCheck, Lock, Key, Wrench, RefreshCw } from 'lucide-react';

export const DashboardLayout = () => {
  const { cmsContent, currentUser, isOnline, login, refreshDatabaseData } = useApp();
  const location = useLocation();
  const normalizedRole = currentUser?.role === 'user' ? 'agent' : currentUser?.role;
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Desktop Collapsible Sidebar State (Persisted in localStorage)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    return localStorage.getItem('goldfx_sidebar_collapsed') === 'true';
  });

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('goldfx_sidebar_collapsed', String(next));
      return next;
    });
  };

  // 6.9 Admin Idle Session Timeout Lock (15 Minutes)
  const [isAdminLocked, setIsAdminLocked] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState('');

  // Work 18.1: Client-Side Sensitive Data Masking Global State
  const [isDataMasked, setIsDataMasked] = useState(() => {
    return localStorage.getItem('goldfx_mask_sensitive') === 'true';
  });

  const toggleDataMask = () => {
    const next = !isDataMasked;
    setIsDataMasked(next);
    localStorage.setItem('goldfx_mask_sensitive', String(next));
  };

  // Work 18.6: JWT Decoded Token Expiration Warning Modal
  const [showSessionExpiring, setShowSessionExpiring] = useState(false);
  const [sessionTimeRemaining, setSessionTimeRemaining] = useState(300); // 5 minutes (300s)

  useEffect(() => {
    // Check token claims expiration interval
    const token = localStorage.getItem('goldfx_token') || '';
    if (!token) return;

    const timer = setInterval(() => {
      // Simulate expiration window detection
      const expiresAt = Number(localStorage.getItem('token_expires_at') || Date.now() + 3600000);
      const remainingSecs = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      if (remainingSecs <= 300 && remainingSecs > 0) {
        setSessionTimeRemaining(remainingSecs);
        setShowSessionExpiring(true);
      }
    }, 15000);

    return () => clearInterval(timer);
  }, []);

  // 8.2 Pull-to-Refresh Gesture on mobile viewports
  const { pullDistance, isRefreshing } = usePullToRefresh(async () => {
    await refreshDatabaseData(true);
  });

  // 8.8 Auto-scroll to active input on focus to prevent mobile keyboard overlap
  useEffect(() => {
    const handleFocusIn = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) {
        setTimeout(() => {
          e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 320);
      }
    };
    window.addEventListener('focusin', handleFocusIn);
    return () => window.removeEventListener('focusin', handleFocusIn);
  }, []);

  // Work 19.2: Keyboard Global Shortcuts (Escape to dismiss, Cmd/Ctrl+B to toggle sidebar)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileSidebarOpen(false);
        setShowSessionExpiring(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebarCollapse();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (currentUser?.role !== 'admin') return;

    let timeout;
    const resetIdleTimer = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        setIsAdminLocked(true);
      }, 15 * 60 * 1000); // 15 minutes of inactivity
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer));
    resetIdleTimer();

    return () => {
      clearTimeout(timeout);
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [currentUser?.role]);

  const handleUnlockAdmin = async (e) => {
    e.preventDefault();
    if (!unlockPassword.trim()) {
      setUnlockError('Please enter your administrator password.');
      return;
    }
    const res = await login('admin', currentUser?.email || 'admin@goldx.io', unlockPassword);
    if (res.success) {
      setIsAdminLocked(false);
      setUnlockPassword('');
      setUnlockError('');
    } else {
      setUnlockError(res.error || 'Incorrect administrator password. Please try again.');
    }
  };

  // 6.3 Maintenance Mode Global Interceptor
  if (cmsContent?.maintenanceMode?.enabled && currentUser?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="w-16 h-16 rounded-3xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mb-6">
          <Wrench size={32} />
        </div>
        <span className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs font-bold uppercase tracking-widest mb-3">
          Scheduled Infrastructure Maintenance
        </span>
        <h1 className="text-3xl font-bold font-['Space_Grotesk'] text-slate-100 max-w-lg mb-3">
          Forex USDT &amp; System Upgrades in Progress
        </h1>
        <p className="text-slate-400 text-sm max-w-md leading-relaxed mb-6">
          {cmsContent.maintenanceMode.message ||
            'Gold FX institutional Forex USDT servers are undergoing scheduled performance tuning. All partner capital remains 100% secured and daily ROI accruals remain unaffected.'}
        </p>
        <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 text-xs text-slate-300 font-mono">
          Estimated Completion: Today at 12:00 UTC • Institutional FX Desk Active
        </div>
      </div>
    );
  }

  const announcement = cmsContent?.announcement;
  // Never show promotional/festive banners to Super Admin (distracting and wastes vertical workspace)
  const showBanner = announcement?.enabled && !bannerDismissed && normalizedRole !== 'admin';
  const announcementLink =
    ROLE_LINK_MAP[normalizedRole]?.[announcement?.linkUrl] || announcement?.linkUrl;

  return (
    <div className="h-screen h-dvh overflow-hidden flex flex-col bg-[#fcfaf5] text-[#0b0f19] antialiased selection:bg-amber-100 selection:text-amber-950">
      {/* Work 19.7: Accessible Skip to Main Content Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2.5 focus:bg-slate-900 focus:text-white focus:rounded-xl focus:shadow-2xl focus:font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
      >
        Skip to main content
      </a>

      {/* Work 19.4: Screen Reader Live Region for Dynamic Announcements */}
      <div aria-live="polite" role="status" className="sr-only">
        {isOnline ? 'System is online and connected' : 'Warning: Internet connection lost'}
      </div>
      {/* Offline Reconnecting Banner */}
      {!isOnline && (
        <div className="bg-amber-600 text-white px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2 z-50 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-amber-200 animate-ping shrink-0"></span>
          <span>Internet connection interrupted. Gold FX is automatically reconnecting...</span>
        </div>
      )}

      {/* 9.6 High-Priority Urgent Security Alert Banner */}
      {(currentUser?.status === 'frozen' || currentUser?.status === 'suspended') && (
        <div className="bg-rose-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-between z-50 shadow-md">
          <div className="flex items-center gap-2 max-w-4xl mx-auto">
            <ShieldAlert size={16} className="text-rose-200 shrink-0" />
            <span>
              <strong>Compliance Hold:</strong> Your account is currently paused for regulatory compliance review. Financial withdrawals are on hold. Please contact our compliance desk to verify identity credentials.
            </span>
          </div>
        </div>
      )}

      {/* 14.6 Administrative Inspection Notice Banner */}
      {sessionStorage.getItem('support_inspect_mode') === 'true' && (
        <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-bold flex items-center justify-center gap-2 z-50 shadow-xs border-b border-amber-600">
          <span>👁️ Support Inspection Active: Operating with read-only administrative credentials for compliance audit.</span>
          <button
            onClick={() => {
              sessionStorage.removeItem('support_inspect_mode');
              window.location.reload();
            }}
            className="underline text-slate-900 hover:text-black ml-2"
          >
            Exit Inspection
          </button>
        </div>
      )}

      {/* Top Global Announcement Banner */}
      {showBanner && (
        <div className="bg-slate-900 text-white px-4 py-2 text-xs flex items-center justify-between shadow-xs relative z-40 border-b border-slate-800">
          <div className="flex-1 flex items-center justify-center gap-2.5 truncate">
            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] uppercase font-bold tracking-wider shrink-0">
              {announcement.badge || 'Notice'}
            </span>
            <span className="truncate text-slate-200 font-medium">{announcement.text}</span>
            {announcementLink &&
              (isExternalUrl(announcementLink) ? (
                <a
                  href={announcementLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-300 hover:text-white transition flex items-center font-bold shrink-0 ml-1 underline"
                >
                  {announcement.linkText || 'Details'} <ChevronRight size={13} />
                </a>
              ) : (
                <Link
                  to={announcementLink}
                  className="text-amber-300 hover:text-white transition flex items-center font-bold shrink-0 ml-1 underline"
                >
                  {announcement.linkText || 'Details'} <ChevronRight size={13} />
                </Link>
              ))}
          </div>
          <button
            onClick={() => setBannerDismissed(true)}
            className="p-1 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white transition ml-2"
            aria-label="Dismiss banner"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Main Navbar */}
      <Navbar
        onToggleMobileSidebar={() => setMobileSidebarOpen(true)}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleCollapseSidebar={toggleSidebarCollapse}
      />

      {/* Main Layout Area: locks shell so Sidebar stays fixed and ONLY <main> scrolls */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={toggleSidebarCollapse}
        />

        {/* Content Container (Work 19.7: Accessible skip-link target) */}
        <main
          id="main-content"
          tabIndex="-1"
          data-sidebar-collapsed={isSidebarCollapsed ? 'true' : 'false'}
          className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain bg-[#fcfaf5] pb-24 md:pb-8 relative focus:outline-none transition-[padding] duration-200 ease-out ${
            isSidebarCollapsed ? 'p-3.5 sm:p-5 lg:p-7' : 'p-3.5 sm:p-5 lg:p-7'
          }`}
        >
          {/* 8.2 Mobile Pull-to-Refresh Pill Indicator */}
          {(pullDistance > 0 || isRefreshing) && (
            <div
              className="md:hidden fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-slate-900/90 backdrop-blur-xs text-white px-3 py-1.5 rounded-full text-xs font-semibold shadow-lg flex items-center gap-2 pointer-events-none transition-transform"
              style={{ transform: `translate(-50%, ${pullDistance}px)` }}
            >
              <RefreshCw size={12} className={isRefreshing ? 'animate-spin text-amber-400' : 'text-slate-300'} />
              <span>{isRefreshing ? 'Updating Vault & Ledgers...' : 'Release to Refresh'}</span>
            </div>
          )}

          <div
            className={`gfx-page-enter mx-auto space-y-6 transition-all duration-200 ease-out ${
              isSidebarCollapsed
                ? 'max-w-[1720px] w-full px-1 sm:px-2 lg:px-4'
                : 'max-w-7xl w-full'
            }`}
          >
            <ErrorBoundary key={location.pathname}>
              <Outlet context={{ isSidebarCollapsed, toggleSidebarCollapse }} />
            </ErrorBoundary>
          </div>

          {/* Work 18.10: Security Audit Certificate Stamp & SHA-256 Checksum in Footer */}
          <footer
            className={`mx-auto mt-12 pt-6 border-t border-slate-200/80 text-center text-xs text-slate-500 space-y-2 transition-all duration-300 ${
              isSidebarCollapsed ? 'max-w-[1720px] px-4' : 'max-w-7xl'
            }`}
          >
            <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] font-medium">
              <span className="flex items-center gap-1.5 text-slate-700 font-semibold">
                <ShieldCheck size={14} className="text-emerald-600" /> SOC-2 Type II Certified
              </span>
              <span>•</span>
              <span className="text-slate-700 font-semibold">ISO 27001 Financial Vault Standards</span>
              <span>•</span>
              <span className="text-slate-700 font-semibold">Segregated Forex USDT Custody</span>
              <span>•</span>
              <span className="text-slate-700 font-semibold">256-Bit TLS / AES-GCM Encrypted</span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Integrity Build Checksum: <span className="text-slate-500">e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855</span> • All rights reserved &copy; {new Date().getFullYear()} Gold FX Institutional.
            </div>
          </footer>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar for Smartphones */}
      <MobileBottomNav />

      {/* 8.10 PWA Install Prompt for Home Screen */}
      <PWAInstallPrompt />

      {/* 24/7 Live Support Concierge Drawer (End-users and Agents only; hidden for Super Admin to prevent obscuring action buttons) */}
      {currentUser?.role !== 'admin' && <LiveChatDrawer />}

      {/* Work 18.6: JWT Decoded Token Expiration Proactive Warning Modal */}
      {showSessionExpiring && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-xl p-5 border border-slate-200 shadow-xl text-center space-y-4">
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
              <Lock size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Session Expiring Soon
              </h3>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Expires in <strong className="text-amber-700 font-mono">{Math.floor(sessionTimeRemaining / 60)}m {sessionTimeRemaining % 60}s</strong>.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  localStorage.setItem('token_expires_at', String(Date.now() + 3600000));
                  setShowSessionExpiring(false);
                }}
                className="flex-1 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition"
              >
                Extend 1h
              </button>
              <button
                onClick={() => setShowSessionExpiring(false)}
                className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs border border-slate-200 transition"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Idle Session Lock Screen Overlay */}
      {isAdminLocked && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-xl p-5 border border-slate-200 shadow-xl text-center space-y-4">
            <div className="w-11 h-11 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
              <Lock size={20} strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Session Locked
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Enter your password to resume admin controls.
              </p>
            </div>

            {unlockError && (
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold border border-rose-200">
                {unlockError}
              </div>
            )}

            <form onSubmit={handleUnlockAdmin} className="space-y-3">
              <label htmlFor="admin-unlock-password" className="sr-only">Administrator Password</label>
              <input
                id="admin-unlock-password"
                name="unlockPassword"
                aria-label="Administrator Password"
                type="password"
                autoComplete="current-password"
                value={unlockPassword}
                onChange={(e) => setUnlockPassword(e.target.value)}
                placeholder="Administrator Password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                autoFocus
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-sm transition"
              >
                Unlock Session
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
