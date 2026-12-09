import React, { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { goldfxQueryClient } from '../lib/queryClient';
import { ToastContainer } from '../components/common/ToastContainer';
import { DEMO_MODE } from '../config';

const AppContext = createContext();

export { goldfxQueryClient };

export const API_BASE = import.meta.env.VITE_API_BASE || '/api';

export const DEFAULT_COMMISSION_RATES = [
  3.0, 2.0, 1.5, 1.0, 0.5,
  0.5, 0.5, 0.5, 0.5, 0.5,
  0.2, 0.2, 0.2, 0.2, 0.2,
  0.1, 0.1, 0.1, 0.1, 0.1, 0.1,
];

export const withdrawalFee = (amount, feePct) =>
  Math.round(Number(amount || 0) * (Number(feePct || 0) / 100) * 100) / 100;

export const broadcastAppEvent = (type, payload = {}) => {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    try {
      const channel = new BroadcastChannel('goldfx_sync_channel');
      channel.postMessage({ type, payload });
      channel.close();
    } catch {}
  }
};

const isVercelHost = () =>
  typeof window !== 'undefined' && window.location.hostname.endsWith('vercel.app');

const isServerlessMode = () => {
  try {
    return localStorage.getItem('goldfx_serverless') === '1' || isVercelHost();
  } catch {
    return isVercelHost();
  }
};

const readVercelDelta = () => {
  try {
    const raw = localStorage.getItem('goldfx_vercel_delta');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed._sig !== 'string' || !parsed._sig) {
      // Discard legacy unsigned deltas so UI never renders state the server rejects
      localStorage.removeItem('goldfx_vercel_delta');
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

const escapeJsonHeader = (val) =>
  JSON.stringify(val).replace(/[\u0080-\uffff]/g, (ch) =>
    `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`
  );

const sanitizeHeaders = (headers = {}) => {
  const clean = {};
  for (const [k, v] of Object.entries(headers)) {
    if (v === undefined || v === null) continue;
    const str = String(v);
    // HTTP Fetch RequestInit headers strictly permit ISO-8859-1 (0x00-0xFF)
    clean[k] = /[^\x00-\xff]/.test(str)
      ? str.replace(/[\u0100-\uffff]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`)
      : str;
  }
  return clean;
};

const attachDeltaHeader = (headers) => {
  if (!isServerlessMode()) return sanitizeHeaders(headers);
  const delta = readVercelDelta();
  if (!delta) return sanitizeHeaders(headers);
  try {
    const raw = escapeJsonHeader(delta);
    if (raw.length < 24000) {
      return sanitizeHeaders({ ...headers, 'X-Vercel-Delta': raw });
    }
  } catch {}
  return sanitizeHeaders(headers);
};

const writeVercelDelta = (delta) => {
  try {
    if (delta && typeof delta === 'object') {
      localStorage.setItem('goldfx_vercel_delta', JSON.stringify(delta));
    }
  } catch {}
};

const extractVercelDelta = (data) => {
  if (data && typeof data === 'object' && !Array.isArray(data) && data._vercelDelta) {
    writeVercelDelta(data._vercelDelta);
    delete data._vercelDelta;
  }
  return data;
};

const mergeDeltaArray = (baseArr, deltaArr) => {
  if (!Array.isArray(deltaArr) || deltaArr.length === 0) return baseArr;
  const deltaMap = new Map(deltaArr.filter((x) => x && x.id).map((x) => [x.id, x]));
  const kept = (Array.isArray(baseArr) ? baseArr : []).map((x) =>
    x?.id && deltaMap.has(x.id) ? deltaMap.get(x.id) : x
  );
  const existingIds = new Set(kept.map((x) => x?.id));
  const added = deltaArr.filter((x) => x?.id && !existingIds.has(x.id));
  return [...added, ...kept];
};

const mergeDeltaUser = (userObj, delta) => {
  if (!userObj) return userObj;
  const patch = delta?.userPatches?.[userObj.id];
  const created = Array.isArray(delta?.createdUsers)
    ? delta.createdUsers.find((u) => u.id === userObj.id)
    : null;
  const merged = created || patch ? { ...userObj, ...(created || {}), ...(patch || {}) } : { ...userObj };
  delete merged.password;
  delete merged.passwordHash;
  if (
    merged.role !== 'admin' &&
    merged.status === 'active' &&
    !merged.isActivated &&
    (Number(merged.depositWallet || 0) >= 100 || Number(merged.totalInvested || 0) >= 100)
  ) {
    merged.isActivated = true;
  }
  if (merged.role === 'user') merged.role = 'agent';
  return merged;
};

export const apiFetch = async (path, options = {}) => {
  const token = localStorage.getItem('goldfx_token') || '';
  let headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  headers = attachDeltaHeader(headers);

  let finalOptions = { ...options, headers };
  const method = String(options.method || 'GET').toUpperCase();
  if (
    isServerlessMode() &&
    (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') &&
    typeof options.body === 'string'
  ) {
    const delta = readVercelDelta();
    if (delta) {
      try {
        const parsed = JSON.parse(options.body);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          finalOptions.body = JSON.stringify({ ...parsed, __vercelDelta: delta });
        }
      } catch {}
    }
  }

  try {
    const res = await fetch(`${API_BASE}${path}`, finalOptions);
    if (res.headers?.get('X-Serverless-Mode') === '1') {
      try { localStorage.setItem('goldfx_serverless', '1'); } catch {}
    } else if (res.ok && !isVercelHost()) {
      try {
        localStorage.removeItem('goldfx_serverless');
        localStorage.removeItem('goldfx_vercel_delta');
      } catch {}
    }
    if (res.status === 401 && !path.includes('/auth/login')) {
      const currentToken = localStorage.getItem('goldfx_token') || '';
      // Only expire session if the active token matches the rejected request's token
      // (prevents an in-flight pre-logout request from clobbering a fresh re-login).
      if (token && currentToken === token) {
        localStorage.removeItem('goldfx_token');
        localStorage.removeItem('goldfx_user');
        localStorage.removeItem('token_expires_at');
        try {
          Object.keys(localStorage).forEach((k) => {
            if (k.startsWith('goldfx_swr_')) localStorage.removeItem(k);
          });
        } catch {}
        sessionStorage.setItem('goldfx_auth_toast', 'Your session has expired. Please sign in again to continue.');
        broadcastAppEvent('AUTH_STATE_CHANGE', { loggedIn: false });
        if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return res;
  } catch (err) {
    throw err;
  }
};

const initialGatewaySettings = {
  upiId: 'goldfx.official@icici',
  merchantName: 'GOLD FX HOLDINGS PRIVATE LIMITED',
  qrImageUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=upi://pay?pa=goldfx.official@icici&pn=GOLD%20FX&cu=USDT',
  bankName: 'ICICI Bank Ltd.',
  accountHolder: 'Gold FX Holdings Pvt Ltd',
  accountNo: '001205019842',
  ifscCode: 'ICIC0000012',
  bankAccountEnabled: false,
  razorpayEnabled: false,
  razorpayKeyId: 'rzp_live_GoldFX99Secured',
  cryptoEnabled: true,
  usdtAddress: '',
  bep20Address: '',
  cryptoPaymentMode: 'manual',
  tronGridApiKey: '',
  bscRpcUrl: '',
  trc20Confirmations: 19,
  bep20Confirmations: 3,
  cryptoGatewayProvider: 'nowpayments',
  nowpaymentsApiKeySet: false,
  nowpaymentsIpnSecretSet: false,
  tronGridApiKeySet: false,
  minDeposit: 10,
  minWithdrawal: 5,
  withdrawalFeePct: 5.0,
};

const initialSystemHealth = {
  status: '—',
  uptime: '—',
  apiLatencyMs: 0,
  activeWorkers: 0,
  lastBackup: '—',
  memoryUsedMB: 0,
  totalRequests: 0,
};

const initialCMSContent = {
  announcement: {
    enabled: true,
    text: '🌟 Special Forex USDT Campaign: Earn ~10% monthly assured yields on Managed Forex USDT & Institutional Liquidity plans!',
    linkText: 'Explore Plans →',
    linkUrl: '/agent/plans',
    badge: 'Limited Offer',
  },
  faqs: [
    {
      id: 'faq_1',
      question: 'How is the daily return on Forex USDT calculated?',
      answer: 'Daily ROI is calculated in USDT on your active Forex USDT contracts and credited automatically to your Earnings Wallet every 24 hours at 00:00 UTC.',
      category: 'Investments',
    },
    {
      id: 'faq_2',
      question: 'Can I liquidate my Forex Institutional Term contract before the 90-day maturity?',
      answer: 'Yes, early liquidation is supported under our Liquidity Guarantee. A standard 10% early liquidation fee applies, and remaining capital is instantly credited back to your Deposit Wallet.',
      category: 'Liquidations',
    },
    {
      id: 'faq_3',
      question: 'What are the withdrawal processing times and minimum limits?',
      answer: 'IMPS Bank transfers and UPI payouts are processed within 15 to 45 minutes for verified KYC accounts. The minimum payout threshold is 5 USDT.',
      category: 'Payouts',
    },
    {
      id: 'faq_4',
      question: 'How do MLM commission levels work?',
      answer: 'Our unilevel structure supports 21 levels deep with unlimited members at every level: Level 1 pays 8%, Level 2 pays 4%, Level 3 pays 2%, Level 4 pays 1%, Level 5 pays 0.5%, and Levels 6 through 21 pay tiered overrides directly into your Commission Ledger.',
      category: 'Affiliate & MLM',
    },
  ],
  goldTicker: {
    ratePerGram24K: 1.00,
    rateChange24h: '+1.42%',
    custodyVault: 'Tier-1 Forex Prime Liquidity Desk (Segregated USDT Custody)',
    purity: 'USDT BEP-20 / TRC-20 Institutional Pool',
  },
  seo: {
    metaTitle: 'Gold FX – Premier Multi-Tier Forex USDT Investment & Partner Ecosystem',
    metaDescription: 'Institutional grade Forex USDT investment contracts with automated daily yields, double-entry accounting ledgers, and multi-tier partner rewards.',
  },
};

const AppInnerProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('goldfx_user');
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      if (parsed && parsed.role === 'user') parsed.role = 'agent';
      return parsed;
    } catch {
      return null;
    }
  });

  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      refreshDatabaseData(true);
      syncCurrentUser();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // 5.4 Cross-Tab Real-Time Sync via BroadcastChannel
    let syncChannel;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        syncChannel = new BroadcastChannel('goldfx_sync_channel');
        syncChannel.onmessage = (event) => {
          const { type, payload } = event.data || {};
          if (type === 'AUTH_STATE_CHANGE') {
            if (payload?.user) {
              try {
                localStorage.setItem('goldfx_user', JSON.stringify(payload.user));
              } catch {}
              setCurrentUser(payload.user);
            } else if (payload?.loggedIn === false) {
              try {
                localStorage.removeItem('goldfx_user');
                localStorage.removeItem('goldfx_token');
              } catch {}
              setCurrentUser(null);
            } else {
              try {
                const saved = localStorage.getItem('goldfx_user');
                setCurrentUser(saved ? JSON.parse(saved) : null);
              } catch {
                setCurrentUser(null);
              }
            }
          } else if (type === 'DATA_MUTATED') {
            refreshDatabaseData(true);
          }
        };
      } catch {}
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (syncChannel) {
        try {
          syncChannel.close();
        } catch {}
      }
    };
  }, []);

  const [plans, setPlans] = useState([]);
  const [investments, setInvestments] = useState([]);
  const [deposits, setDeposits] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [commissions, setCommissions] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [userReferrals, setUserReferrals] = useState([]);
  const [agentsList, setAgentsList] = useState([]);
  const [kycRequests, setKycRequests] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [supportTickets, setSupportTickets] = useState([]);
  const [gatewaySettings, setGatewaySettings] = useState(initialGatewaySettings);
  const [systemHealth, setSystemHealth] = useState(initialSystemHealth);
  const [cmsContent, setCmsContent] = useState(initialCMSContent);

  // Centralized Earnings & Rewards Management State
  const [earningsConfig, setEarningsConfig] = useState({
    id: 'cfg_default',
    directReferralPercent: 3,
    directReferralMinTx: 10,
    directReferralMaxTx: 50000,
    directReferralEnabled: true,
    activationFee: 100,
    levelUpgradeFee: 1000,
    passiveMonthlyRate: 10,
    passiveMinRate: 8,
    passiveMaxRate: 12,
    passiveEnabled: true,
    passiveComplianceApproved: true,
    rankRewardPercent: 2,
    rankRewardEnabled: true,
  });
  const [earningsLevels, setEarningsLevels] = useState([]);
  const [earningsRanks, setEarningsRanks] = useState([]);
  const [earningsBonanzas, setEarningsBonanzas] = useState([]);
  const [commissionRates, setCommissionRates] = useState(DEFAULT_COMMISSION_RATES);
  const [userEarningsSummary, setUserEarningsSummary] = useState(null);
  const [agentEarningsSummary, setAgentEarningsSummary] = useState(null);
  const [adminEarningsSummary, setAdminEarningsSummary] = useState(null);

  const [notifications, setNotifications] = useState([]);
  const toastTimersRef = useRef(new Map());

  const dismissToast = (id) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setNotifications((prev) => prev.filter((t) => t.id !== id));
  };

  const showToast = (message, type = 'success', title = '') => {
    if (!message) return;
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setNotifications((prev) => [...prev.slice(-3), { id, message: String(message), type, title }]);
    const duration = type === 'error' ? 5200 : 3800;
    const timer = setTimeout(() => {
      toastTimersRef.current.delete(id);
      setNotifications((prev) => prev.filter((t) => t.id !== id));
    }, duration);
    toastTimersRef.current.set(id, timer);
  };

  const addNotification = (message, type = 'success', title = '') => showToast(message, type, title);

  // Broadcast state changes across open browser tabs
  const broadcastSync = () => {
    try {
      if (typeof window !== 'undefined') {
        if ('BroadcastChannel' in window) {
          const ch = new BroadcastChannel('goldfx_sync_channel');
          ch.postMessage({ type: 'REFRESH_DATA', timestamp: Date.now() });
          ch.close();
        }
        localStorage.setItem('goldfx_sync_trigger', String(Date.now()));
      }
    } catch {
      // Ignored if storage is blocked
    }
  };

  // Listen for cross-tab synchronization triggers
  useEffect(() => {
    let channel;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        channel = new BroadcastChannel('goldfx_sync_channel');
        channel.onmessage = (event) => {
          if (event.data?.type === 'REFRESH_DATA') {
            refreshDatabaseData(true);
            syncCurrentUser();
          }
        };
      }
    } catch {
      // BroadcastChannel unsupported
    }

    const handleStorage = (e) => {
      if (e.key === 'goldfx_sync_trigger') {
        refreshDatabaseData(true);
        syncCurrentUser();
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      if (channel) channel.close();
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Sync current user to localStorage
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('goldfx_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('goldfx_user');
    }
  }, [currentUser]);

  // In-memory ETag cache (304 Not Modified) and per-role Stale-While-Revalidate cache
  const etagCacheRef = useRef(new Map());
  const swrKeyForUser = (u) => (u?.id && u?.role ? `goldfx_swr_${u.role}_${u.id}` : null);

  const readSwrCache = (u) => {
    const key = swrKeyForUser(u);
    if (!key) return undefined;
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : undefined;
    } catch {
      return undefined;
    }
  };

  const writeSwrCache = (u, payload) => {
    const key = swrKeyForUser(u);
    if (!key || !payload || typeof payload !== 'object') return;
    try {
      // Bound ledger size in localStorage SWR snapshot so storage quota never overflows
      const compact = {
        ...payload,
        ledger: Array.isArray(payload.ledger) ? payload.ledger.slice(0, 120) : payload.ledger,
      };
      localStorage.setItem(key, JSON.stringify(compact));
    } catch {}
  };

  const clearAllSwrCaches = () => {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith('goldfx_swr_')) localStorage.removeItem(k);
      }
    } catch {}
  };

  const mergeBootstrapWithDelta = (rawData, userObj) => {
    if (!rawData || !isServerlessMode()) return rawData;
    const delta = readVercelDelta();
    if (!delta) return rawData;
    const next = { ...rawData };
    if (next.user) next.user = mergeDeltaUser(next.user, delta);
    const colKeys = ['plans', 'investments', 'deposits', 'withdrawals', 'commissions', 'kyc', 'ledger', 'campaigns', 'bankAccounts', 'supportTickets', 'earningsLevels', 'earningsRanks', 'earningsBonanzas'];
    for (const key of colKeys) {
      const deltaKey = key === 'supportTickets' ? 'tickets' : key === 'kyc' ? 'kyc' : key;
      if (Array.isArray(next[key]) && delta[deltaKey]) {
        next[key] = mergeDeltaArray(next[key], delta[deltaKey]);
      }
    }
    if (Array.isArray(next.plans) && Array.isArray(delta.deletedPlanIds)) {
      const delP = new Set(delta.deletedPlanIds);
      next.plans = next.plans.filter((p) => !delP.has(p.id));
    }
    if (Array.isArray(delta.commissionRates) && delta.commissionRates.length > 0) {
      next.commissionRates = delta.commissionRates;
    }
    if (Array.isArray(next.users)) {
      next.users = mergeDeltaArray(next.users, delta.createdUsers || []).map((u) => mergeDeltaUser(u, delta));
    }
    if (Array.isArray(next.userReferrals) && userObj?.referralCode) {
      const myRef = userObj.referralCode.toLowerCase();
      const extra = (delta.createdUsers || [])
        .filter((u) => String(u.referredBy || '').toLowerCase() === myRef)
        .map((u) => ({ ...mergeDeltaUser(u, delta), level: 1 }));
      next.userReferrals = mergeDeltaArray(next.userReferrals, extra).map((u) => mergeDeltaUser(u, delta));
    }
    return next;
  };

  const applyBootstrapPayload = (data) => {
    if (!data || typeof data !== 'object') return;
    if (Array.isArray(data.plans)) setPlans(data.plans);
    if (Array.isArray(data.deposits)) setDeposits(data.deposits);
    if (Array.isArray(data.withdrawals)) setWithdrawals(data.withdrawals);
    if (Array.isArray(data.kyc)) setKycRequests(data.kyc);
    if (data.gateway) setGatewaySettings(data.gateway);
    if (Array.isArray(data.ledger)) setLedger(data.ledger);
    if (data.cms) setCmsContent(data.cms);
    if (Array.isArray(data.investments)) setInvestments(data.investments);
    if (Array.isArray(data.commissions)) setCommissions(data.commissions);
    if (Array.isArray(data.bankAccounts)) setBankAccounts(data.bankAccounts);
    if (Array.isArray(data.supportTickets)) setSupportTickets(data.supportTickets);
    if (data.systemHealth) setSystemHealth(data.systemHealth);
    if (Array.isArray(data.users)) setUsersList(data.users);
    if (Array.isArray(data.agents)) setAgentsList(data.agents);
    if (Array.isArray(data.campaigns)) setCampaigns(data.campaigns);
    if (data.earningsConfig) setEarningsConfig(data.earningsConfig);
    if (Array.isArray(data.earningsLevels)) setEarningsLevels(data.earningsLevels);
    if (Array.isArray(data.earningsRanks)) setEarningsRanks(data.earningsRanks);
    if (Array.isArray(data.earningsBonanzas)) setEarningsBonanzas(data.earningsBonanzas);
    if (Array.isArray(data.commissionRates) && data.commissionRates.length > 0) setCommissionRates(data.commissionRates);
    if (data.adminEarningsSummary) setAdminEarningsSummary(data.adminEarningsSummary);
    if (data.agentEarningsSummary) setAgentEarningsSummary(data.agentEarningsSummary);
    if (data.userEarningsSummary) setUserEarningsSummary(data.userEarningsSummary);
    if (Array.isArray(data.userReferrals)) setUserReferrals(data.userReferrals);
  };

  const activeToken = typeof window !== 'undefined' ? localStorage.getItem('goldfx_token') || '' : '';
  const bootstrapQuery = useQuery({
    queryKey: ['bootstrap', currentUser?.id || 'guest', currentUser?.role || 'none'],
    enabled: Boolean(currentUser?.id && activeToken),
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    initialData: () => readSwrCache(currentUser),
    initialDataUpdatedAt: () => 0,
    queryFn: async () => {
      const tokenAtStart = localStorage.getItem('goldfx_token') || '';
      if (!tokenAtStart || !currentUser) return null;

      const url = `${API_BASE}/bootstrap`;
      const cached = etagCacheRef.current.get(url);
      let headers = attachDeltaHeader({ Authorization: `Bearer ${tokenAtStart}` });
      if (cached?.etag && !isServerlessMode()) {
        headers = sanitizeHeaders({ ...headers, 'If-None-Match': cached.etag });
      }

      const res = await fetch(url, { headers });
      if (localStorage.getItem('goldfx_token') !== tokenAtStart) return null;

      if (res.status === 304 && cached?.data) {
        return isServerlessMode() ? mergeBootstrapWithDelta(cached.data, currentUser) : cached.data;
      }
      if (res.status === 401) {
        if (localStorage.getItem('goldfx_token') === tokenAtStart) {
          localStorage.removeItem('goldfx_token');
          localStorage.removeItem('goldfx_user');
          localStorage.removeItem('token_expires_at');
          clearAllSwrCaches();
          sessionStorage.setItem('goldfx_auth_toast', 'Your session has expired. Please sign in again to continue.');
          broadcastAppEvent('AUTH_STATE_CHANGE', { loggedIn: false });
          if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
            window.location.href = '/login';
          }
        }
        throw new Error('Unauthorized');
      }
      if (!res.ok) throw new Error('Bootstrap hydration failed');

      if (res.headers?.get('X-Serverless-Mode') === '1') {
        try { localStorage.setItem('goldfx_serverless', '1'); } catch {}
      } else if (!isVercelHost()) {
        try {
          localStorage.removeItem('goldfx_serverless');
          localStorage.removeItem('goldfx_vercel_delta');
        } catch {}
      }

      const raw = await res.json();
      const etag = res.headers?.get('ETag');
      if (etag) etagCacheRef.current.set(url, { etag, data: raw });
      const merged = isServerlessMode() ? mergeBootstrapWithDelta(raw, currentUser) : raw;
      writeSwrCache(currentUser, merged);
      return merged;
    },
  });

  // Hydrate public CMS (gold rate, banner, FAQs) once for both guests and signed-in views
  const publicCmsQuery = useQuery({
    queryKey: ['cmsPublic'],
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/cms`);
      if (!res.ok) return null;
      return await res.json();
    },
  });

  useEffect(() => {
    if (publicCmsQuery.data && !bootstrapQuery.data?.cms) {
      setCmsContent(publicCmsQuery.data);
    }
  }, [publicCmsQuery.data, bootstrapQuery.data?.cms]);

  const publicRatesQuery = useQuery({
    queryKey: ['commissionRatesPublic'],
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/public/commission-rates`);
      if (!res.ok) return null;
      return await res.json();
    },
  });

  useEffect(() => {
    if (Array.isArray(publicRatesQuery.data?.rates) && !bootstrapQuery.data?.commissionRates) {
      setCommissionRates(publicRatesQuery.data.rates);
    }
  }, [publicRatesQuery.data, bootstrapQuery.data?.commissionRates]);

  // Hydrate React state whenever TanStack Query cache or SWR initialData updates
  useEffect(() => {
    const data = bootstrapQuery.data;
    if (!data || !currentUser) return;
    applyBootstrapPayload(data);
    if (data.user && data.user.id === currentUser.id) {
      setCurrentUser((prev) => {
        if (!prev) return data.user;
        if (
          prev.depositWallet === data.user.depositWallet &&
          prev.earningsWallet === data.user.earningsWallet &&
          prev.fdWallet === data.user.fdWallet &&
          prev.totalInvested === data.user.totalInvested &&
          prev.totalEarned === data.user.totalEarned &&
          prev.passiveEarned === data.user.passiveEarned &&
          prev.directReferralEarned === data.user.directReferralEarned &&
          prev.levelIncomeEarned === data.user.levelIncomeEarned &&
          prev.rankRewardEarned === data.user.rankRewardEarned &&
          prev.bonanzaEarned === data.user.bonanzaEarned &&
          prev.rank === data.user.rank &&
          prev.teamCount === data.user.teamCount &&
          prev.teamVolume === data.user.teamVolume &&
          prev.referredBy === data.user.referredBy &&
          prev.assignedAgent === data.user.assignedAgent &&
          prev.isActivated === data.user.isActivated &&
          prev.currentLevel === data.user.currentLevel &&
          prev.kycStatus === data.user.kycStatus &&
          prev.twoFactor === data.user.twoFactor &&
          prev.status === data.user.status &&
          JSON.stringify(prev.devices || []) === JSON.stringify(data.user.devices || [])
        ) {
          return prev;
        }
        return data.user;
      });
    }
  }, [bootstrapQuery.data, bootstrapQuery.dataUpdatedAt]);

  // Consolidated single-request refresh powered by TanStack Query + ETag
  const refreshDatabaseData = async (force = false) => {
    const token = localStorage.getItem('goldfx_token') || '';
    if (!token || !currentUser) return;
    if (force) {
      etagCacheRef.current.delete(`${API_BASE}/bootstrap`);
      await goldfxQueryClient.invalidateQueries({ queryKey: ['bootstrap'] });
      await goldfxQueryClient.refetchQueries({ queryKey: ['bootstrap'], type: 'active' });
    } else {
      await goldfxQueryClient.refetchQueries({ queryKey: ['bootstrap'], stale: true, type: 'active' });
    }
  };

  // Sync selective mutations directly into TanStack Query + localStorage SWR cache without extra HTTP calls
  const patchBootstrapCache = (updater) => {
    if (!currentUser?.id) return;
    const key = ['bootstrap', currentUser.id, currentUser.role];
    goldfxQueryClient.setQueryData(key, (prev) => {
      if (!prev || typeof prev !== 'object') return prev;
      const next = updater(prev);
      writeSwrCache(currentUser, next);
      return next;
    });
  };

  const login = async (role, email, password) => {
    try {
      const submitEmail = String(email || '').trim();
      const submitPassword = String(password || '');
      if (!submitEmail || !submitPassword) {
        const errMsg = 'Email and password are required.';
        showToast(errMsg, 'error', 'Missing Credentials');
        return { success: false, error: errMsg };
      }

      const sendLogin = async (includeDelta = true) => {
        const payload = { email: submitEmail, password: submitPassword, role };
        if (includeDelta && isServerlessMode()) {
          const delta = readVercelDelta();
          if (delta) payload.__vercelDelta = delta;
        }
        return fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      };

      let res = await sendLogin(true);
      let rawJson = await res.json().catch(() => ({}));
      if (res.status === 400 && String(rawJson?.error || '').toLowerCase().includes('signature')) {
        try { localStorage.removeItem('goldfx_vercel_delta'); } catch {}
        res = await sendLogin(false);
        rawJson = await res.json().catch(() => ({}));
      }

      if (res.headers?.get('X-Serverless-Mode') === '1') {
        try { localStorage.setItem('goldfx_serverless', '1'); } catch {}
      } else if (res.ok && !isVercelHost()) {
        try {
          localStorage.removeItem('goldfx_serverless');
          localStorage.removeItem('goldfx_vercel_delta');
        } catch {}
      }
      const data = extractVercelDelta(rawJson);
      if (res.ok && data.user) {
        const syncedUser = isServerlessMode() ? mergeDeltaUser(data.user, readVercelDelta()) : data.user;
        if (data.token) {
          localStorage.setItem('goldfx_token', data.token);
          let expMs = Date.now() + 7 * 24 * 3600000;
          try {
            const parts = String(data.token).split('.');
            if (parts.length >= 2) {
              const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
              if (payload?.exp) expMs = payload.exp > 1e12 ? Number(payload.exp) : Number(payload.exp) * 1000;
            }
          } catch {}
          localStorage.setItem('token_expires_at', String(expMs));
        }
        try {
          localStorage.setItem('goldfx_user', JSON.stringify(syncedUser));
          sessionStorage.removeItem('goldfx_auth_toast');
        } catch {}
        etagCacheRef.current.clear();
        goldfxQueryClient.cancelQueries();
        goldfxQueryClient.clear();
        setCurrentUser(syncedUser);
        broadcastAppEvent('AUTH_STATE_CHANGE', { loggedIn: true, user: syncedUser });
        showToast(`Welcome back, ${syncedUser.name}.`, 'success', 'Signed In');
        return { success: true, user: syncedUser };
      }
      const errMsg = data.error || 'Invalid credentials';
      showToast(errMsg, 'error', 'Sign In Failed');
      return { success: false, error: errMsg };
    } catch (err) {
      const errMsg = 'Cannot connect to authentication service. Please try again.';
      showToast(errMsg, 'error', 'Connection Error');
      return { success: false, error: errMsg };
    }
  };

  const switchDemoRole = async (role) => {
    if (!DEMO_MODE) {
      const errMsg = 'Role switcher is disabled in production. Please sign in with your account credentials.';
      showToast(errMsg, 'info', 'Sign In Required');
      return { success: false, error: errMsg };
    }
    const envCreds = {
      admin: {
        email: import.meta.env.VITE_DEMO_ADMIN_EMAIL || '',
        password: import.meta.env.VITE_DEMO_ADMIN_PASSWORD || '',
      },
      agent: {
        email: import.meta.env.VITE_DEMO_AGENT_EMAIL || '',
        password: import.meta.env.VITE_DEMO_AGENT_PASSWORD || '',
      },
      user: {
        email: import.meta.env.VITE_DEMO_USER_EMAIL || '',
        password: import.meta.env.VITE_DEMO_USER_PASSWORD || '',
      },
    }[role];
    if (!envCreds?.email || !envCreds?.password) {
      const errMsg = 'Demo credentials are not configured in environment.';
      showToast(errMsg, 'info', 'Sign In Required');
      return { success: false, error: errMsg };
    }
    return await login(role, envCreds.email, envCreds.password);
  };

  const logout = () => {
    localStorage.removeItem('goldfx_token');
    localStorage.removeItem('goldfx_user');
    localStorage.removeItem('token_expires_at');
    try { sessionStorage.removeItem('goldfx_auth_toast'); } catch {}
    etagCacheRef.current.clear();
    clearAllSwrCaches();
    goldfxQueryClient.cancelQueries({ predicate: (q) => q.queryKey?.[0] !== 'cmsPublic' });
    goldfxQueryClient.removeQueries({ predicate: (q) => q.queryKey?.[0] !== 'cmsPublic' });
    setCurrentUser(null);
    setUsersList([]);
    setAgentsList([]);
    setDeposits([]);
    setWithdrawals([]);
    setInvestments([]);
    setCommissions([]);
    setLedger([]);
    setKycRequests([]);
    setCampaigns([]);
    setBankAccounts([]);
    setSupportTickets([]);
    setUserReferrals([]);
    setUserEarningsSummary(null);
    setAgentEarningsSummary(null);
    setAdminEarningsSummary(null);
    broadcastAppEvent('AUTH_STATE_CHANGE', { loggedIn: false });
    showToast('You have been signed out safely.', 'info', 'Session Ended');
  };

  // Public sign-up always creates an investor user. Agents and admins can only
  // be created by an administrator through the protected admin endpoints.
  const registerUser = async (userData) => {
    try {
      const res = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ ...userData, role: 'agent' }),
      });
      const data = extractVercelDelta(await res.json().catch(() => ({})));
      if (!res.ok || !data.user) {
        return { success: false, error: data.error || 'Registration failed. Please try again.' };
      }
      const syncedUser = isServerlessMode() ? mergeDeltaUser(data.user, readVercelDelta()) : data.user;
      if (data.token) {
        localStorage.setItem('goldfx_token', data.token);
        let expMs = Date.now() + 7 * 24 * 3600000;
        try {
          const parts = String(data.token).split('.');
          if (parts.length >= 2) {
            const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
            if (payload?.exp) expMs = payload.exp > 1e12 ? Number(payload.exp) : Number(payload.exp) * 1000;
          }
        } catch {}
        localStorage.setItem('token_expires_at', String(expMs));
      }
      try {
        localStorage.setItem('goldfx_user', JSON.stringify(syncedUser));
        sessionStorage.removeItem('goldfx_auth_toast');
      } catch {}
      etagCacheRef.current.clear();
      goldfxQueryClient.cancelQueries();
      goldfxQueryClient.clear();
      setCurrentUser(syncedUser);
      setUsersList((prev) => [syncedUser, ...prev.filter((u) => u.id !== syncedUser.id)]);
      broadcastAppEvent('AUTH_STATE_CHANGE', { loggedIn: true, user: syncedUser });
      showToast(`Account created cleanly. Welcome to Gold FX, ${syncedUser.name}!`, 'success', 'Registration Complete');
      return { success: true, user: syncedUser };
    } catch {
      const errMsg = 'Cannot connect to the registration service. Please try again.';
      showToast(errMsg, 'error', 'Registration Failed');
      return { success: false, error: errMsg };
    }
  };

  // Actions — every money/status change is committed by the backend first.
  // The UI only reflects server responses, never optimistic fabricated balances.
  const syncCurrentUser = async () => {
    const tokenAtStart = localStorage.getItem('goldfx_token') || '';
    if (!tokenAtStart) return;
    try {
      const res = await apiFetch('/user/stats');
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      if (data?.user && localStorage.getItem('goldfx_token') === tokenAtStart) {
        const synced = isServerlessMode() ? mergeDeltaUser(data.user, readVercelDelta()) : data.user;
        setCurrentUser(synced);
      }
    } catch {
      // The next hydration pass will pick up the authoritative session.
    }
  };

  const apiMutation = useMutation({
    mutationFn: async ({ path, options = {} }) => {
      const method = String(options.method || 'GET').toUpperCase();
      const extraHeaders = {};
      if (method === 'POST' && !options.headers?.['X-Idempotency-Key']) {
        extraHeaders['X-Idempotency-Key'] =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      }
      const res = await apiFetch(path, {
        ...options,
        headers: { ...(options.headers || {}), ...extraHeaders },
      });
      const data = extractVercelDelta(await res.json().catch(() => ({})));
      return { ok: res.ok, data };
    },
  });

  const commitMutation = async (path, options = {}, { syncUser = true, refresh = true, backgroundRefresh = false, toastSuccess = '', toastError = true } = {}) => {
    try {
      const { ok, data } = await apiMutation.mutateAsync({ path, options });
      if (!ok) {
        if (String(data?.error || '').toLowerCase().includes('signature')) {
          try { localStorage.removeItem('goldfx_vercel_delta'); } catch {}
        }
        await syncCurrentUser();
        const errMsg = data?.error || 'The request could not be completed.';
        if (toastError) showToast(errMsg, 'error');
        return { success: false, error: errMsg };
      }
      if (isServerlessMode()) {
        const delta = readVercelDelta();
        if (delta && currentUser?.id) {
          setCurrentUser((prev) => (prev ? mergeDeltaUser(prev, delta) : prev));
        }
      }
      etagCacheRef.current.delete(`${API_BASE}/bootstrap`);
      if (refresh) {
        if (backgroundRefresh) {
          void refreshDatabaseData(true);
        } else {
          // Bootstrap already returns updated user + all role slices in 1 request
          await refreshDatabaseData(true);
        }
      } else if (syncUser) {
        await syncCurrentUser();
      }
      broadcastSync();
      if (toastSuccess) showToast(toastSuccess, 'success');
      return { success: true, data };
    } catch (err) {
      const errMsg = err?.message || 'Network error';
      if (toastError) showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }
  };

  const createDeposit = async (data) => {
    const result = await commitMutation('/deposits', {
      method: 'POST',
      body: JSON.stringify({
        amount: Number(data.amount),
        method: data.method,
        referenceUtr: data.referenceUtr,
        receiptUrl: data.receiptUrl || '',
        instantCredit: Boolean(data.instantCredit),
      }),
    }, { backgroundRefresh: true, toastSuccess: 'Deposit request submitted.' });
    if (result.success && result.data) {
      setDeposits((prev) => [result.data, ...(prev || [])]);
      if (result.data.status === 'approved' && !isServerlessMode()) {
        const amt = Number(result.data.amount || 0);
        setCurrentUser((prev) => {
          if (!prev) return prev;
          const nextDep = Math.round((Number(prev.depositWallet || 0) + amt) * 100) / 100;
          return {
            ...prev,
            depositWallet: nextDep,
            isActivated: prev.isActivated || nextDep >= Number(earningsConfig?.activationFee || 100),
          };
        });
      }
    }
    return result.success ? { ...result, deposit: result.data } : result;
  };

  const verifyCryptoDeposit = async (data) => {
    const result = await commitMutation('/deposits/crypto/verify', {
      method: 'POST',
      body: JSON.stringify({
        network: String(data.network || 'TRC20').toUpperCase(),
        txHash: String(data.txHash || '').trim(),
      }),
    }, { toastSuccess: 'Crypto payment verified. Your wallet has been credited.' });
    if (result.success && result.data?.deposit) {
      const dep = result.data.deposit;
      setDeposits((prev) => [dep, ...(prev || []).filter((d) => d.id !== dep.id)]);
      patchBootstrapCache((b) => ({ ...b, deposits: [dep, ...(b.deposits || []).filter((d) => d.id !== dep.id)] }));
    }
    return result;
  };

  const createCryptoCheckout = async (data) => {
    const result = await commitMutation('/deposits/crypto/checkout', {
      method: 'POST',
      body: JSON.stringify({
        amount: Number(data.amount),
        network: String(data.network || 'TRC20').toUpperCase(),
      }),
    }, { backgroundRefresh: true, toastSuccess: 'Crypto payment address generated.' });
    if (result.success && result.data?.deposit) {
      const dep = result.data.deposit;
      setDeposits((prev) => [dep, ...(prev || []).filter((d) => d.id !== dep.id)]);
      patchBootstrapCache((b) => ({ ...b, deposits: [dep, ...(b.deposits || []).filter((d) => d.id !== dep.id)] }));
    }
    return result;
  };

  const getCryptoDepositStatus = async (depositId) => {
    try {
      const res = await apiFetch(`/deposits/crypto/${encodeURIComponent(depositId)}/status`);
      const raw = await res.json().catch(() => ({}));
      const data = extractVercelDelta(raw);
      if (res.ok && data?.id) {
        setDeposits((prev) => {
          const list = Array.isArray(prev) ? prev : [];
          const exists = list.some((d) => d.id === data.id);
          return exists ? list.map((d) => (d.id === data.id ? { ...d, ...data } : d)) : [data, ...list];
        });
        if (data.status === 'approved') {
          setCurrentUser((prev) => {
            if (!prev) return prev;
            const nextDep = typeof data.wallet === 'number'
              ? Math.round(data.wallet * 100) / 100
              : Math.round((Number(prev.depositWallet || 0) + Number(data.amount || 0)) * 100) / 100;
            return {
              ...prev,
              depositWallet: nextDep,
              isActivated: Boolean(prev.isActivated || data.isActivated || nextDep >= Number(earningsConfig?.activationFee || 100)),
            };
          });
          patchBootstrapCache((b) => ({
            ...b,
            deposits: (b.deposits || []).map((d) => (d.id === data.id ? { ...d, ...data } : d)),
          }));
          void refreshDatabaseData(true);
        }
      }
      return { success: res.ok, data };
    } catch (err) {
      return { success: false, error: err?.message || 'Network error' };
    }
  };

  const approveDeposit = (depositId, remarks = '') =>
    commitMutation(`/admin/deposits/${depositId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'approved', remarks }),
    }, { toastSuccess: 'Deposit approved and credited to wallet.' });

  const rejectDeposit = (depositId, remarks = '') =>
    commitMutation(`/admin/deposits/${depositId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'rejected', remarks }),
    }, { toastSuccess: 'Deposit request rejected.' });

  const createWithdrawal = async (data) => {
    const result = await commitMutation('/withdrawals', {
      method: 'POST',
      body: JSON.stringify({
        amount: Number(data.amount),
        method: data.method,
        sourceWallet: data.sourceWallet || 'earnings',
        bankName: data.bankName || '',
        accountNo: data.accountNo || '',
        ifsc: data.ifsc || '',
        upiId: data.upiId || '',
      }),
    }, { toastSuccess: 'Withdrawal request queued for settlement.' });
    return result.success ? { ...result, withdrawal: result.data } : result;
  };

  const approveWithdrawal = (id, utr) =>
    commitMutation(`/admin/withdrawals/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'approved', utr }),
    }, { toastSuccess: 'Withdrawal marked paid and settled.' });

  const rejectWithdrawal = (id, remarks = '') =>
    commitMutation(`/admin/withdrawals/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'rejected', remarks }),
    }, { toastSuccess: 'Withdrawal rejected and balance refunded.' });

  const createInvestment = async (planId, amount) => {
    const result = await commitMutation('/investments', {
      method: 'POST',
      body: JSON.stringify({ planId, amount: Number(amount) }),
    }, { backgroundRefresh: true, toastSuccess: 'Fixed Deposit (FD) contract activated!' });
    if (result.success && result.data) {
      setInvestments((prev) => [result.data, ...(prev || [])]);
      patchBootstrapCache((b) => ({ ...b, investments: [result.data, ...(b.investments || [])] }));
      if (!isServerlessMode()) {
        const amt = Number(result.data.amount || amount || 0);
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                depositWallet: Math.max(0, Math.round((Number(prev.depositWallet || 0) - amt) * 100) / 100),
                totalInvested: Math.round((Number(prev.totalInvested || 0) + amt) * 100) / 100,
                isActivated: true,
              }
            : prev
        );
      }
    }
    return result.success ? { ...result, investment: result.data } : result;
  };

  const earlyCloseInvestment = async (invId) => {
    const result = await commitMutation('/investments/early-close', {
      method: 'POST',
      body: JSON.stringify({ investmentId: invId }),
    }, { toastSuccess: 'FD contract liquidated and proceeds credited to wallet.' });
    return result.success ? { ...result, ...(result.data || {}) } : result;
  };

  const submitKYC = async (data) => {
    const result = await commitMutation('/kyc', {
      method: 'POST',
      body: JSON.stringify(data),
    }, { toastSuccess: 'KYC verification documents submitted.' });
    return result.success ? { ...result, kyc: result.data } : result;
  };

  const updateKYCStatus = (id, status, remarks = '') =>
    commitMutation(`/admin/kyc/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, remarks }),
    }, { toastSuccess: status === 'verified' ? 'KYC approved & user verified.' : 'KYC verification rejected.' });

  const createPlan = async (planData) => {
    const result = await commitMutation('/plans', {
      method: 'POST',
      body: JSON.stringify(planData),
    }, { syncUser: false, refresh: false, toastSuccess: 'New FD plan created successfully.' });
    if (result.success && result.data) {
      setPlans((prev) => [...prev, result.data]);
      patchBootstrapCache((b) => ({ ...b, plans: [...(b.plans || []), result.data] }));
    }
    return result.success ? { ...result, plan: result.data } : result;
  };

  const updatePlan = async (planId, planData) => {
    const result = await commitMutation(`/plans/${planId}`, {
      method: 'PUT',
      body: JSON.stringify(planData),
    }, { syncUser: false, refresh: false, toastSuccess: 'FD plan updated successfully.' });
    if (result.success && result.data) {
      setPlans((prev) => prev.map((p) => (p.id === planId ? result.data : p)));
      patchBootstrapCache((b) => ({ ...b, plans: (b.plans || []).map((p) => (p.id === planId ? result.data : p)) }));
    }
    return result.success ? { ...result, plan: result.data } : result;
  };

  const deletePlan = async (planId) => {
    const result = await commitMutation(`/plans/${planId}`, {
      method: 'DELETE',
    }, { syncUser: false, refresh: false, toastSuccess: 'FD plan deleted.' });
    if (result.success) {
      setPlans((prev) => prev.filter((p) => p.id !== planId));
      patchBootstrapCache((b) => ({ ...b, plans: (b.plans || []).filter((p) => p.id !== planId) }));
    }
    return result;
  };

  const updateGateway = async (newGateway) => {
    const result = await commitMutation('/gateway', {
      method: 'PUT',
      body: JSON.stringify(newGateway),
    }, { syncUser: false, refresh: false, toastSuccess: 'Payment gateway settings saved.' });
    if (result.success && result.data) {
      setGatewaySettings(result.data);
      patchBootstrapCache((b) => ({ ...b, gateway: result.data }));
    }
    return result.success ? { ...result, gateway: result.data } : result;
  };

  const toggleUserStatus = (userId, newStatus, meta = {}) => {
    const status =
      newStatus ||
      (usersList.find((u) => u.id === userId)?.status === 'active' ? 'frozen' : 'active');
    return commitMutation(`/users/${userId}/status`, {
      method: 'PUT',
      body: JSON.stringify({
        status,
        ...(meta.reason ? { reason: meta.reason } : {}),
        ...(meta.notes ? { notes: meta.notes } : {}),
      }),
    }, { toastSuccess: status === 'active' ? 'User account restored.' : 'User account frozen.' });
  };

  const revokeUserSessions = (userId) =>
    commitMutation(`/admin/users/${userId}/revoke-sessions`, {
      method: 'POST',
      body: JSON.stringify({}),
    }, { syncUser: false, refresh: false, toastSuccess: 'All active sessions revoked.' });

  const reassignUser = (userId, newAgentId) =>
    commitMutation(`/users/${userId}/reassign`, {
      method: 'PUT',
      body: JSON.stringify({ newAgentId }),
    }, { toastSuccess: 'Sponsor reassigned cleanly.' });

  const addManualLedgerAdjustment = (userId, type, amount, wallet, reason) =>
    commitMutation('/admin/ledger/manual-adjust', {
      method: 'POST',
      body: JSON.stringify({ userId, type, amount: Number(amount), wallet, reason }),
    }, { toastSuccess: 'Manual ledger adjustment recorded.' });

  const createCampaign = async (campaignData) => {
    const result = await commitMutation('/agent/campaigns', {
      method: 'POST',
      body: JSON.stringify(campaignData),
    }, { syncUser: false, refresh: false, toastSuccess: 'Referral campaign launched.' });
    if (result.success && result.data) {
      setCampaigns((prev) => [result.data, ...prev]);
      patchBootstrapCache((b) => ({ ...b, campaigns: [result.data, ...(b.campaigns || [])] }));
    }
    return result.success ? { ...result, campaign: result.data } : result;
  };

  const addBankAccount = async (accData) => {
    const result = await commitMutation('/user/bank-accounts', {
      method: 'POST',
      body: JSON.stringify(accData),
    }, { syncUser: false, refresh: false, toastSuccess: 'Bank account added.' });
    if (result.success && result.data) {
      setBankAccounts((prev) => {
        const nextList = result.data.isPrimary
          ? prev.map((b) => (b.userId === result.data.userId ? { ...b, isPrimary: false } : b))
          : prev;
        return [...nextList, result.data];
      });
      patchBootstrapCache((b) => ({
        ...b,
        bankAccounts: [
          ...(result.data.isPrimary
            ? (b.bankAccounts || []).map((x) =>
                x.userId === result.data.userId ? { ...x, isPrimary: false } : x
              )
            : b.bankAccounts || []),
          result.data,
        ],
      }));
    }
    return result.success ? { ...result, bankAccount: result.data } : result;
  };

  const setPrimaryBankAccount = async (accountId) => {
    const result = await commitMutation(
      `/user/bank-accounts/${accountId}/primary`,
      { method: 'PUT', body: JSON.stringify({}) },
      { syncUser: false, refresh: false, toastSuccess: 'Primary payout bank account updated.' }
    );
    if (result.success) {
      const ownerId = result.data?.userId || currentUser?.id;
      const updateList = (list) =>
        (list || []).map((b) =>
          b.userId === ownerId ? { ...b, isPrimary: b.id === accountId } : b
        );
      setBankAccounts((prev) => updateList(prev));
      patchBootstrapCache((b) => ({ ...b, bankAccounts: updateList(b.bankAccounts) }));
    }
    return result;
  };

  const deleteBankAccount = async (accountId) => {
    const result = await commitMutation(
      `/user/bank-accounts/${accountId}`,
      { method: 'DELETE' },
      { syncUser: false, refresh: false, toastSuccess: 'Bank account removed.' }
    );
    if (result.success) {
      const prune = (list) => {
        const removed = (list || []).find((b) => b.id === accountId);
        const remaining = (list || []).filter((b) => b.id !== accountId);
        if (removed?.isPrimary) {
          const fallback = remaining.find((b) => b.userId === removed.userId);
          if (fallback) fallback.isPrimary = true;
        }
        return remaining;
      };
      setBankAccounts((prev) => prune(prev));
      patchBootstrapCache((b) => ({ ...b, bankAccounts: prune(b.bankAccounts) }));
    }
    return result;
  };

  const triggerAutomation = async (job) => {
    const result = await commitMutation(
      '/admin/automation/trigger',
      { method: 'POST', body: JSON.stringify({ job }) },
      { syncUser: false, toastSuccess: 'Automation batch job executed.' }
    );
    return result.success
      ? { ...result, message: result.data?.message, processed: result.data?.processed }
      : result;
  };

  const toggle2FA = async () => {
    const result = await commitMutation('/user/2fa', {
      method: 'PUT',
      body: JSON.stringify({ enabled: !currentUser?.twoFactor }),
    }, { syncUser: false, refresh: false, toastSuccess: !currentUser?.twoFactor ? '2FA security enabled.' : '2FA security disabled.' });
    if (result.success) {
      const enabled = Boolean(result.data?.twoFactor);
      setCurrentUser((prev) => (prev ? { ...prev, twoFactor: enabled } : prev));
      patchBootstrapCache((b) => ({ ...b, user: b.user ? { ...b.user, twoFactor: enabled } : b.user }));
      return { ...result, twoFactor: enabled };
    }
    return result;
  };

  const importUsers = async (users) => {
    const result = await commitMutation('/admin/users/import', {
      method: 'POST',
      body: JSON.stringify(Array.isArray(users) ? { users } : users),
    });
    return result.success
      ? { ...result, created: result.data?.created, skipped: result.data?.skipped }
      : result;
  };

  const createAgent = async (agentData) => {
    const result = await commitMutation('/admin/agents', {
      method: 'POST',
      body: JSON.stringify(agentData),
    }, { toastSuccess: 'New user partner created.' });
    return result.success ? { ...result, agent: result.data } : result;
  };

  const settleAgentCommissions = async (agentId, payload = {}) => {
    const result = await commitMutation(`/admin/agents/${agentId}/settle`, {
      method: 'POST',
      body: JSON.stringify({
        deduction: Number(payload.deduction || 0),
        settlementRef: payload.settlementRef || '',
      }),
    }, { toastSuccess: 'Commission settlement processed.' });
    return result.success ? { ...result, ...(result.data || {}) } : result;
  };

  const updatePolicy = async (policyData) => {
    const result = await commitMutation('/admin/policy', {
      method: 'PUT',
      body: JSON.stringify(policyData),
    }, { syncUser: false, refresh: false, toastSuccess: 'Security policy saved.' });
    return result.success ? { ...result, policy: result.data } : result;
  };

  const updateCommissionRates = async (rates) => {
    const result = await commitMutation('/admin/commissions/rates', {
      method: 'PUT',
      body: JSON.stringify({ rates }),
    }, { syncUser: false, refresh: false, toastSuccess: '21-Level Commission Matrix saved & active.' });
    if (result.success) {
      const saved = Array.isArray(result.data?.rates) ? result.data.rates : rates;
      setCommissionRates(saved);
      patchBootstrapCache((b) => ({ ...b, commissionRates: saved }));
      goldfxQueryClient.setQueryData(['commissionRatesPublic'], { rates: saved });
      goldfxQueryClient.setQueryData(['commissionRates'], { rates: saved });
    }
    return result;
  };

  const createTicket = async (subject, message, priority = 'NORMAL') => {
    const result = await commitMutation(
      '/support/tickets',
      { method: 'POST', body: JSON.stringify({ subject, message, priority }) },
      { syncUser: false, refresh: false, toastSuccess: 'Support ticket submitted.' }
    );
    if (result.success && result.data) {
      setSupportTickets((prev) => [result.data, ...prev]);
      patchBootstrapCache((b) => ({ ...b, supportTickets: [result.data, ...(b.supportTickets || [])] }));
    }
    return result.success ? { ...result, ticket: result.data } : result;
  };

  const resolveTicket = async (ticketId, status = 'resolved', note = '') => {
    const result = await commitMutation(
      `/support/tickets/${ticketId}`,
      { method: 'PUT', body: JSON.stringify({ status, note }) },
      { syncUser: false, refresh: false }
    );
    if (result.success && result.data) {
      setSupportTickets((prev) => prev.map((t) => (t.id === ticketId ? result.data : t)));
      patchBootstrapCache((b) => ({
        ...b,
        supportTickets: (b.supportTickets || []).map((t) => (t.id === ticketId ? result.data : t)),
      }));
    }
    return result.success ? { ...result, ticket: result.data } : result;
  };

  const updatePreferences = async (prefs) => {
    const result = await commitMutation('/user/preferences', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    }, { refresh: false, toastSuccess: 'Notification preferences saved.' });
    return result.success ? { ...result, preferences: result.data } : result;
  };

  const changePassword = async (currentPassword, newPassword) => {
    const result = await commitMutation('/user/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }, { syncUser: false, refresh: false, toastSuccess: 'Password updated cleanly.' });
    if (result.success && result.data?.token) {
      try {
        localStorage.setItem('goldfx_token', result.data.token);
        localStorage.setItem('token_expires_at', String(Date.now() + 7 * 24 * 3600000));
      } catch {}
    }
    return result.success ? { ...result, message: result.data?.message } : result;
  };

  const revokeDevice = async (deviceId) => {
    const result = await commitMutation(`/user/devices/${deviceId}`, { method: 'DELETE' }, { syncUser: false, refresh: false, toastSuccess: 'Device session revoked.' });
    if (result.success && Array.isArray(result.data?.devices)) {
      setCurrentUser((prev) => (prev ? { ...prev, devices: result.data.devices } : prev));
      patchBootstrapCache((b) => ({
        ...b,
        user: b.user ? { ...b.user, devices: result.data.devices } : b.user,
      }));
    }
    return result.success ? { ...result } : result;
  };

  const updateCMSContent = async (updated) => {
    const merged = { ...cmsContent, ...updated };
    const result = await commitMutation('/admin/cms', {
      method: 'PUT',
      body: JSON.stringify(merged),
    }, { syncUser: false, refresh: false, toastSuccess: 'CMS content & announcements published.' });
    if (result.success) {
      setCmsContent(result.data);
      patchBootstrapCache((b) => ({ ...b, cms: result.data }));
    }
    return result.success ? { ...result, cmsContent: result.data } : result;
  };

  // Centralized Earnings & Rewards Methods
  const activateUserAccount = async () => {
    const result = await commitMutation('/user/activate-id', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (result.success) {
      addNotification('Account ID activated! Your full wallet balance remains ready to invest.', 'success');
    }
    return result;
  };

  const upgradeUserLevel = async () => {
    const result = await commitMutation('/user/upgrade-level', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (result.success) {
      const fee = Number(result.data?.level?.upgradeFee || 1000);
      addNotification(`Level upgrade successful! ${fee.toLocaleString()} USDT tier fee applied.`, 'success');
    }
    return result;
  };

  const updateEarningsConfig = async (config) => {
    const result = await commitMutation('/admin/earnings/config', {
      method: 'PUT',
      body: JSON.stringify(config),
    }, { syncUser: false, refresh: false });
    if (result.success) {
      setEarningsConfig(result.data);
      patchBootstrapCache((b) => ({ ...b, earningsConfig: result.data }));
      addNotification('Earnings & rewards configuration updated.', 'success');
    }
    return result;
  };

  const createLevelConfig = async (lvl) => {
    const result = await commitMutation('/admin/earnings/levels', {
      method: 'POST',
      body: JSON.stringify(lvl),
    }, { syncUser: false, refresh: false });
    if (result.success) {
      setEarningsLevels((prev) => [...prev, result.data]);
      patchBootstrapCache((b) => ({ ...b, earningsLevels: [...(b.earningsLevels || []), result.data] }));
      addNotification('New earnings level created.', 'success');
    }
    return result;
  };

  const updateLevelConfig = async (id, lvl) => {
    const result = await commitMutation(`/admin/earnings/levels/${id}`, {
      method: 'PUT',
      body: JSON.stringify(lvl),
    }, { syncUser: false, refresh: false });
    if (result.success) {
      setEarningsLevels((prev) => prev.map((l) => (l.id === id ? result.data : l)));
      patchBootstrapCache((b) => ({
        ...b,
        earningsLevels: (b.earningsLevels || []).map((l) => (l.id === id ? result.data : l)),
      }));
      addNotification('Earnings level updated.', 'success');
    }
    return result;
  };

  const deleteLevelConfig = async (id) => {
    const result = await commitMutation(`/admin/earnings/levels/${id}`, {
      method: 'DELETE',
    }, { syncUser: false, refresh: false });
    if (result.success) {
      setEarningsLevels((prev) => prev.filter((l) => l.id !== id));
      patchBootstrapCache((b) => ({
        ...b,
        earningsLevels: (b.earningsLevels || []).filter((l) => l.id !== id),
      }));
      addNotification('Level deleted.', 'info');
    }
    return result;
  };

  const createRankConfig = async (rnk) => {
    const result = await commitMutation('/admin/earnings/ranks', {
      method: 'POST',
      body: JSON.stringify(rnk),
    }, { syncUser: false, refresh: false });
    if (result.success) {
      setEarningsRanks((prev) => [...prev, result.data]);
      patchBootstrapCache((b) => ({ ...b, earningsRanks: [...(b.earningsRanks || []), result.data] }));
      addNotification('New rank reward tier created.', 'success');
    }
    return result;
  };

  const updateRankConfig = async (id, rnk) => {
    const result = await commitMutation(`/admin/earnings/ranks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(rnk),
    }, { syncUser: false, refresh: false });
    if (result.success) {
      setEarningsRanks((prev) => prev.map((r) => (r.id === id ? result.data : r)));
      patchBootstrapCache((b) => ({
        ...b,
        earningsRanks: (b.earningsRanks || []).map((r) => (r.id === id ? result.data : r)),
      }));
      addNotification('Rank tier updated.', 'success');
    }
    return result;
  };

  const deleteRankConfig = async (id) => {
    const result = await commitMutation(`/admin/earnings/ranks/${id}`, {
      method: 'DELETE',
    }, { syncUser: false, refresh: false });
    if (result.success) {
      setEarningsRanks((prev) => prev.filter((r) => r.id !== id));
      patchBootstrapCache((b) => ({
        ...b,
        earningsRanks: (b.earningsRanks || []).filter((r) => r.id !== id),
      }));
      addNotification('Rank tier deleted.', 'info');
    }
    return result;
  };

  const createBonanzaCampaign = async (campaign) => {
    const result = await commitMutation('/admin/earnings/bonanzas', {
      method: 'POST',
      body: JSON.stringify(campaign),
    }, { syncUser: false, refresh: false });
    if (result.success) {
      setEarningsBonanzas((prev) => [...prev, result.data]);
      patchBootstrapCache((b) => ({ ...b, earningsBonanzas: [...(b.earningsBonanzas || []), result.data] }));
      addNotification('New Bonanza campaign published.', 'success');
    }
    return result;
  };

  const updateBonanzaCampaign = async (id, campaign) => {
    const result = await commitMutation(`/admin/earnings/bonanzas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(campaign),
    }, { syncUser: false, refresh: false });
    if (result.success) {
      setEarningsBonanzas((prev) => prev.map((b) => (b.id === id ? result.data : b)));
      patchBootstrapCache((b) => ({
        ...b,
        earningsBonanzas: (b.earningsBonanzas || []).map((x) => (x.id === id ? result.data : x)),
      }));
      addNotification('Bonanza campaign updated.', 'success');
    }
    return result;
  };

  const claimBonanza = async (id) => {
    const result = await commitMutation(`/earnings/bonanzas/${id}/claim`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (result.success) {
      addNotification(result.data?.message || 'Bonanza bonus claimed successfully!', 'success');
    }
    return result;
  };

  const triggerPassiveAccrual = async () => {
    const result = await commitMutation('/admin/earnings/trigger-passive', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (result.success) {
      addNotification(result.data?.message || 'Passive income accrual executed successfully.', 'success');
    }
    return result;
  };

  const contextValue = useMemo(
    () => ({
      isOnline,
      currentUser,
      setCurrentUser,
      switchDemoRole,
      login,
      logout,
      registerUser,
      plans,
      investments,
      deposits,
      withdrawals,
      commissions,
      usersList,
      userReferrals,
      agentsList,
      kycRequests,
      ledger,
      campaigns,
      bankAccounts,
      supportTickets,
      gatewaySettings,
      systemHealth,
      cmsContent,
      updateCMSContent,
      notifications,
      showToast,
      dismissToast,
      createDeposit,
      verifyCryptoDeposit,
      createCryptoCheckout,
      getCryptoDepositStatus,
      approveDeposit,
      rejectDeposit,
      createWithdrawal,
      approveWithdrawal,
      rejectWithdrawal,
      createInvestment,
      earlyCloseInvestment,
      submitKYC,
      updateKYCStatus,
      createPlan,
      updatePlan,
      deletePlan,
      updateGateway,
      toggleUserStatus,
      revokeUserSessions,
      reassignUser,
      addManualLedgerAdjustment,
      createCampaign,
      addBankAccount,
      setPrimaryBankAccount,
      deleteBankAccount,
      triggerAutomation,
      toggle2FA,
      importUsers,
      createAgent,
      settleAgentCommissions,
      updatePolicy,
      updateCommissionRates,
      createTicket,
      resolveTicket,
      updatePreferences,
      changePassword,
      revokeDevice,
      // Earnings & Rewards
      earningsConfig,
      earningsLevels,
      earningsRanks,
      earningsBonanzas,
      commissionRates,
      userEarningsSummary,
      agentEarningsSummary,
      adminEarningsSummary,
      activateUserAccount,
      upgradeUserLevel,
      updateEarningsConfig,
      createLevelConfig,
      updateLevelConfig,
      deleteLevelConfig,
      createRankConfig,
      updateRankConfig,
      deleteRankConfig,
      createBonanzaCampaign,
      updateBonanzaCampaign,
      claimBonanza,
      triggerPassiveAccrual,
      refreshDatabaseData,
    }),
    [
      isOnline,
      currentUser,
      plans,
      investments,
      deposits,
      withdrawals,
      commissions,
      usersList,
      userReferrals,
      agentsList,
      kycRequests,
      ledger,
      campaigns,
      bankAccounts,
      supportTickets,
      gatewaySettings,
      systemHealth,
      cmsContent,
      notifications,
      earningsConfig,
      earningsLevels,
      earningsRanks,
      earningsBonanzas,
      commissionRates,
      userEarningsSummary,
      agentEarningsSummary,
      adminEarningsSummary,
    ]
  );

  return (
    <AppContext.Provider value={contextValue}>
      {children}
      <ToastContainer toasts={notifications} onDismiss={dismissToast} />
    </AppContext.Provider>
  );
};

export const AppProvider = AppInnerProvider;

export const useApp = () => useContext(AppContext);
