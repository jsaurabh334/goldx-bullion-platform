import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import {
  Bell,
  CheckCheck,
  ShieldAlert,
  Coins,
  Users,
  Info,
  X,
  Volume2,
  VolumeX,
  ExternalLink,
  Smartphone,
  Send,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { playSuccessChime, playAlertTone } from '../../utils/audioChime';

const READ_STORAGE_KEY = 'goldfx_notifications_read_ids_v2';
const DND_KEY = 'goldfx_notifications_dnd';

export const NotificationCenter = () => {
  const { currentUser, deposits, withdrawals, investments, commissions, kycRequests, showToast } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'financial' | 'system' | 'network'
  const [readIds, setReadIds] = useState(() => {
    try {
      const saved = localStorage.getItem(READ_STORAGE_KEY);
      if (saved) return new Set(JSON.parse(saved));
    } catch {}
    return new Set();
  });
  const [dismissedIds, setDismissedIds] = useState(new Set());

  const [dndEnabled, setDndEnabled] = useState(() => {
    return localStorage.getItem(DND_KEY) === 'true';
  });

  const [showSimulateModal, setShowSimulateModal] = useState(false);
  const [selectedSimulateNotif, setSelectedSimulateNotif] = useState(null);
  const dropdownRef = useRef(null);

  const notifications = useMemo(() => {
    if (!currentUser) return [];
    const items = [];
    const isAdmin = currentUser.role === 'admin';
    const uid = currentUser.id;
    const myCode = String(currentUser.agentId || currentUser.referralCode || '').toLowerCase();

    for (const d of (deposits || []).filter((x) => isAdmin || x.userId === uid).slice(0, 6)) {
      items.push({
        id: `dep-${d.id}-${d.status}`,
        category: 'financial',
        title: d.status === 'pending' ? 'Pending Deposit Verification' : d.status === 'approved' ? 'Deposit Credited' : 'Deposit Rejected',
        message: `${d.userName || 'Investor'} deposit of ${formatUSDT(d.amount)} (${d.method}) is ${d.status}.`,
        timestamp: String(d.createdAt || '').slice(0, 16) || 'Recent',
        read: readIds.has(`dep-${d.id}-${d.status}`),
      });
    }

    for (const w of (withdrawals || []).filter((x) => isAdmin || x.userId === uid).slice(0, 6)) {
      items.push({
        id: `wdr-${w.id}-${w.status}`,
        category: 'financial',
        title: w.status === 'pending' ? 'Withdrawal Queued' : w.status === 'approved' ? 'Payout Settled' : 'Withdrawal Rejected',
        message: `${w.userName || 'Investor'} payout of ${formatUSDT(w.amount)} via ${w.method} (${w.sourceWallet === 'fd' ? 'FD Wallet' : 'Earnings'}) is ${w.status}.`,
        timestamp: String(w.createdAt || '').slice(0, 16) || 'Recent',
        read: readIds.has(`wdr-${w.id}-${w.status}`),
      });
    }

    for (const inv of (investments || []).filter((x) => isAdmin || x.userId === uid).slice(0, 4)) {
      items.push({
        id: `inv-${inv.id}`,
        category: 'financial',
        title: inv.status === 'active' ? 'FD Contract Active' : 'FD Contract Matured',
        message: `${inv.planName} (${formatUSDT(inv.amount)}) earning +${formatUSDT(inv.dailyReturn)}/day in FD Wallet.`,
        timestamp: inv.startDate || 'Active',
        read: readIds.has(`inv-${inv.id}`),
      });
    }

    for (const c of (commissions || []).filter((x) => isAdmin || String(x.agentId || '').toLowerCase() === myCode).slice(0, 4)) {
      items.push({
        id: `comm-${c.id}`,
        category: 'network',
        title: `Level ${c.level} Reward (${c.percentage}%)`,
        message: `${formatUSDT(c.earnedAmount)} earned from ${c.fromUserName || 'Partner'}'s ${formatUSDT(c.investmentSum)} FD.`,
        timestamp: String(c.createdAt || '').slice(0, 16) || 'Recent',
        read: readIds.has(`comm-${c.id}`),
      });
    }

    for (const k of (kycRequests || []).filter((x) => isAdmin || x.userId === uid).slice(0, 3)) {
      items.push({
        id: `kyc-${k.id}-${k.status}`,
        category: 'system',
        title: k.status === 'pending' ? 'KYC Pending Review' : k.status === 'verified' ? 'KYC Verified' : 'KYC Action Needed',
        message: `${k.userName || 'Member'} identity verification (${k.documentType}) is ${k.status}.`,
        timestamp: String(k.submittedAt || '').slice(0, 16) || 'Recent',
        read: readIds.has(`kyc-${k.id}-${k.status}`),
      });
    }

    return items
      .filter((i) => !dismissedIds.has(i.id))
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
      .slice(0, 30);
  }, [currentUser, deposits, withdrawals, investments, commissions, kycRequests, readIds, dismissedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(READ_STORAGE_KEY, JSON.stringify([...readIds].slice(-80)));
    } catch {}
  }, [readIds]);

  // Outside click handler
  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  // Mark All as Read Single-Tap Action
  const handleMarkAllRead = () => {
    setReadIds((prev) => new Set([...prev, ...notifications.map((n) => n.id)]));
    if (!dndEnabled) playSuccessChime();
    showToast?.('All notifications marked as read.', 'info');
  };

  const handleToggleRead = (id) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleClearAll = () => {
    setDismissedIds((prev) => new Set([...prev, ...notifications.map((n) => n.id)]));
  };

  const handleToggleDND = () => {
    const next = !dndEnabled;
    setDndEnabled(next);
    localStorage.setItem(DND_KEY, String(next));
  };

  // 9.5 Browser Push Notification Opt-in
  const handleRequestPush = async () => {
    if ('Notification' in window) {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        new Notification('Gold FX Alerts Enabled', {
          body: 'You will now receive instant push alerts on deposits, payouts, and team growth.',
          icon: '/icon-192.svg',
        });
        playSuccessChime();
      }
    }
  };

  const filteredNotifs = useMemo(() => {
    if (activeTab === 'all') return notifications;
    return notifications.filter((n) => n.category === activeTab);
  }, [notifications, activeTab]);

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition active:scale-95"
        aria-label="View notifications"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notification Dropdown Panel */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-[#e7dec7] shadow-2xl z-50 overflow-hidden flex flex-col max-h-[82vh] animate-in fade-in slide-in-from-top-2">
          {/* Header */}
          <div className="p-4 bg-[#fcfaf5] border-b border-[#efe7d3] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-slate-900 font-['Space_Grotesk']">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {/* 9.10 Do Not Disturb Toggle */}
              <button
                type="button"
                onClick={handleToggleDND}
                title={dndEnabled ? 'Quiet Hours ON (Muted)' : 'Quiet Hours OFF'}
                className={`p-1.5 rounded-lg text-xs font-semibold transition ${
                  dndEnabled ? 'bg-amber-100 text-amber-800' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/60'
                }`}
              >
                {dndEnabled ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>

              {/* 9.3 Mark All Read */}
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-amber-800 hover:bg-amber-50 transition flex items-center gap-1"
                >
                  <CheckCheck size={13} /> Mark Read
                </button>
              )}
            </div>
          </div>

          {/* 9.1 Filter Tabs */}
          <div className="px-3 pt-2.5 pb-2 bg-white border-b border-slate-100 flex items-center gap-1 overflow-x-auto text-xs">
            {[
              { id: 'all', label: 'All' },
              { id: 'financial', label: 'Financial' },
              { id: 'system', label: 'System' },
              { id: 'network', label: 'Network' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* List Body */}
          <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
            {filteredNotifs.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 space-y-1">
                <Bell size={28} className="mx-auto text-slate-300 mb-1" />
                <p className="font-semibold text-slate-600">No notifications in this tab</p>
                <p className="text-[11px]">All your financial &amp; system alerts will appear here.</p>
              </div>
            ) : (
              filteredNotifs.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleToggleRead(item.id)}
                  className={`p-3.5 hover:bg-slate-50/80 cursor-pointer transition flex items-start gap-3 text-xs ${
                    !item.read ? 'bg-blue-50/20' : ''
                  }`}
                >
                  {/* Category Icon */}
                  <div className="mt-0.5 shrink-0">
                    {item.category === 'financial' ? (
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                        <Coins size={15} />
                      </div>
                    ) : item.category === 'system' ? (
                      <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
                        <ShieldAlert size={15} />
                      </div>
                    ) : (
                      <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center">
                        <Users size={15} />
                      </div>
                    )}
                  </div>

                  {/* Body Content */}
                  <div className="flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className={`text-xs ${!item.read ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>
                        {item.title}
                      </h4>
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">
                        {item.timestamp}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-snug">{item.message}</p>

                    <div className="pt-1 flex items-center justify-between text-[10px] text-slate-400">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedSimulateNotif(item);
                          setShowSimulateModal(true);
                        }}
                        className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1"
                      >
                        <Smartphone size={11} /> Preview SMS / WhatsApp
                      </button>
                      {!item.read && (
                        <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={handleRequestPush}
              className="text-slate-600 hover:text-slate-900 font-semibold text-[11px] flex items-center gap-1"
            >
              Enable Browser Push
            </button>
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="text-rose-600 hover:text-rose-800 font-semibold text-[11px] flex items-center gap-1"
              >
                <Trash2 size={12} /> Clear History
              </button>
            )}
          </div>
        </div>
      )}

      {/* 9.8 SMS / WhatsApp Notification Simulator Modal */}
      {showSimulateModal && selectedSimulateNotif && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                  WA
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 font-['Space_Grotesk']">
                    Dispatch Simulator
                  </h4>
                  <p className="text-[10px] text-slate-500">Investor Mobile Dispatch Preview</p>
                </div>
              </div>
              <button
                onClick={() => setShowSimulateModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X size={16} />
              </button>
            </div>

            {/* Simulated Chat Bubble */}
            <div className="p-4 rounded-2xl bg-[#e5ddd5]/30 border border-[#25d366]/20 font-sans space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] text-[#075e54] font-bold">
                <span>Gold FX Official Verified Bot</span>
                <span className="text-emerald-600 text-xs">✓</span>
              </div>
              <div className="p-3 bg-white rounded-xl shadow-xs text-xs text-slate-800 space-y-1.5 border border-slate-100">
                <p className="font-bold text-slate-900">{selectedSimulateNotif.title}</p>
                <p className="text-[11px] leading-relaxed text-slate-600">
                  {selectedSimulateNotif.message}
                </p>
                <div className="pt-1 border-t border-slate-100 text-[9px] text-slate-400 text-right font-mono">
                  Delivered 12:00 PM • Gold FX Institutional Alert
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                setShowSimulateModal(false);
                playSuccessChime();
              }}
              className="w-full py-2 bg-slate-900 text-white rounded-xl font-bold text-xs hover:bg-slate-800 transition"
            >
              Dismiss Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
