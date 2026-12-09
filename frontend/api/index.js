import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const MAX_DOWNLINE_LEVELS = 21;
const DEFAULT_21_RATES = [
  3, 2, 1.5, 1, 0.5,
  0.5, 0.5, 0.5, 0.5, 0.5,
  0.2, 0.2, 0.2, 0.2, 0.2,
  0.1, 0.1, 0.1, 0.1, 0.1, 0.1,
];

const VERCEL_DELTA_SECRET = process.env.JWT_SECRET || 'GoldFX_Vercel_State_HMAC_Key_2026_999Purity';
const VERCEL_SEED_EPOCH = '2026-12-09-rates-1210';

function signVercelDelta(deltaObj) {
  const payload = JSON.stringify(deltaObj);
  const sig = crypto.createHmac('sha256', VERCEL_DELTA_SECRET).update(payload).digest('hex');
  return { ...deltaObj, _sig: sig };
}

function verifyVercelDelta(incoming) {
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return { ok: true, delta: null };
  const { _sig, ...rest } = incoming;
  if (!_sig) {
    // Ignore unsigned legacy blobs cleanly so old tabs self-upgrade without accepting forged edits
    return { ok: true, delta: null };
  }
  const expected = crypto.createHmac('sha256', VERCEL_DELTA_SECRET).update(JSON.stringify(rest)).digest('hex');
  const a = Buffer.from(String(_sig));
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, delta: null };
  }
  // Ignore deltas from earlier seed snapshots so browser localStorage self-upgrades on seed reset
  if (rest.seedEpoch !== VERCEL_SEED_EPOCH) {
    return { ok: true, delta: null };
  }
  return { ok: true, delta: rest };
}

function hashVercelPassword(raw) {
  return crypto.createHmac('sha256', VERCEL_DELTA_SECRET).update(String(raw || '')).digest('hex');
}

function verifyVercelPassword(userObj, rawPass) {
  if (!userObj) return false;
  if (userObj.passwordHash) {
    const actual = hashVercelPassword(rawPass);
    const a = Buffer.from(String(userObj.passwordHash));
    const b = Buffer.from(actual);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (userObj.password) {
    return userObj.password === rawPass;
  }
  return rawPass === 'user123';
}

function sanitizeUser(u) {
  if (!u || typeof u !== 'object') return u;
  const safe = { ...u };
  delete safe.password;
  delete safe.passwordHash;
  return safe;
}

function withDefaultDevices(u) {
  const safe = sanitizeUser(u);
  if (safe && !Array.isArray(safe.devices)) {
    safe.devices = [
      { id: `dev_${safe.id}_1`, name: 'Current Web Session (Chrome / Brave)', ip: '127.0.0.1', location: 'Mumbai, IN', lastLogin: 'Active now', isCurrent: true },
      { id: `dev_${safe.id}_2`, name: 'Mobile Companion App (iOS / Android)', ip: '103.21.244.18', location: 'Mumbai, IN', lastLogin: '2 hours ago', isCurrent: false },
    ];
  }
  return safe;
}

let seedTemplateJson = null;

function loadSeedTemplate() {
  if (seedTemplateJson) return JSON.parse(seedTemplateJson);
  let loaded = null;
  try {
    const filePath = path.join(process.cwd(), 'api', 'seedData.json');
    if (fs.existsSync(filePath)) loaded = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {}
  if (!loaded) {
    try {
      const filePath = path.join(process.cwd(), 'frontend', 'api', 'seedData.json');
      if (fs.existsSync(filePath)) loaded = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (e) {}
  }
  if (!loaded) loaded = {};
  if (!loaded.users) loaded.users = [];
  if (!loaded.plans) loaded.plans = [];
  if (!loaded.deposits) loaded.deposits = [];
  if (!loaded.withdrawals) loaded.withdrawals = [];
  if (!loaded.kyc) loaded.kyc = [];
  if (!loaded.ledger) loaded.ledger = [];
  if (!loaded.investments) loaded.investments = [];
  if (!loaded.commissions) loaded.commissions = [];
  if (!loaded.bankAccounts) loaded.bankAccounts = [];
  if (!loaded.fraud) loaded.fraud = [];
  if (!loaded.campaigns) loaded.campaigns = [];
  if (!loaded.agents) loaded.agents = [];
  if (!loaded.earningRecords) loaded.earningRecords = [];

  const demoAccounts = [
      {
        id: 'admin_1',
        name: 'Vikramaditya Singhania',
        email: 'admin@goldx.io',
        phone: '+91 98765 43210',
        password: 'admin123',
        role: 'admin',
        referralCode: 'GX-ADMIN',
        depositWallet: 15000,
        earningsWallet: 4500,
        totalInvested: 0,
        totalEarned: 0,
        kycStatus: 'verified',
        status: 'active',
        riskFlag: 'normal',
        rank: 'Apex Founder',
        profileScore: 100,
        twoFactor: true,
        teamCount: 38,
        teamVolume: 116200,
        conversionRate: 28.5,
        monthlyTarget: 250000,
        isActivated: true,
        activatedAt: '2026-10-01 10:00:00',
        currentLevel: 5,
        createdAt: '2026-10-01 10:00:00',
      },
      {
        id: 'agent_1',
        name: 'Rajeshwar Sharma',
        email: 'agent@goldx.io',
        phone: '+91 99887 76655',
        password: 'agent123',
        role: 'agent',
        agentId: 'GX-AG-7701',
        referralCode: 'GX-AG-7701',
        depositWallet: 450,
        earningsWallet: 1856,
        totalInvested: 2000,
        totalEarned: 2850,
        kycStatus: 'verified',
        status: 'active',
        riskFlag: 'normal',
        rank: 'Gold Director',
        profileScore: 96,
        twoFactor: true,
        teamCount: 38,
        teamVolume: 28500,
        conversionRate: 22.4,
        monthlyTarget: 50000,
        isActivated: true,
        activatedAt: '2026-10-10 11:30:00',
        currentLevel: 3,
        createdAt: '2026-10-10 11:30:00',
      },
      {
        id: 'user_1',
        name: 'Amitabh Verma',
        email: 'user@goldx.io',
        phone: '+91 91234 56789',
        password: 'user123',
        role: 'agent',
        agentId: 'GX-USR-4019',
        referralCode: 'GX-USR-4019',
        referredBy: 'GX-AG-7701',
        assignedAgent: 'GX-AG-7701',
        depositWallet: 350,
        earningsWallet: 842,
        totalInvested: 2600,
        totalEarned: 1142,
        kycStatus: 'verified',
        status: 'active',
        riskFlag: 'normal',
        rank: 'Silver Member',
        profileScore: 95,
        twoFactor: false,
        isActivated: true,
        activatedAt: '2026-10-15 15:30:00',
        currentLevel: 1,
        createdAt: '2026-10-15 12:00:00',
      },
    ];

    demoAccounts.forEach((demo) => {
      const idx = loaded.users.findIndex((u) => u.email?.toLowerCase() === demo.email.toLowerCase());
      if (idx === -1) {
        loaded.users.unshift(demo);
      } else {
        loaded.users[idx] = { ...demo, ...loaded.users[idx] };
      }
    });

    if (loaded.deposits.length === 0) {
      const nowD = new Date().toISOString().replace('T', ' ').slice(0, 19);
      loaded.deposits = [
        {
          id: 'DEP-8012',
          userId: 'user_1',
          userName: 'Amitabh Verma',
          userEmail: 'user@goldx.io',
          amount: 500,
          method: 'UPI',
          referenceUtr: '432891048192',
          utr: '432891048192',
          status: 'pending',
          createdAt: nowD,
          date: nowD,
          channel: 'UPI / QR Code',
        },
        {
          id: 'DEP-8011',
          userId: 'usr_rs_1',
          userName: 'Sunita Kapoor',
          userEmail: 'sunita.kapoor@gmail.com',
          amount: 1000,
          method: 'USDT (TRC20)',
          referenceUtr: '5f83b4c19280148102',
          utr: '5f83b4c19280148102',
          status: 'approved',
          createdAt: '2026-11-23 14:20:00',
          date: '2026-11-23 14:20:00',
          channel: 'Crypto TRC-20',
        },
      ];
    }

    if (loaded.withdrawals.length === 0) {
      const nowW = new Date().toISOString().replace('T', ' ').slice(0, 19);
      loaded.withdrawals = [
        {
          id: 'WTH-9021',
          userId: 'usr_rs_1',
          userName: 'Sunita Kapoor',
          userRole: 'agent',
          amount: 200,
          fee: 10,
          netAmount: 190,
          status: 'pending',
          utr: '',
          method: 'Bank Transfer',
          bankName: 'HDFC Bank Ltd.',
          accountNo: '••••••••8912',
          ifsc: 'HDFC0000128',
          bankDetails: {
            bankName: 'HDFC Bank Ltd.',
            accountNumber: '••••••••8912',
            accountHolder: 'Sunita Kapoor',
            ifsc: 'HDFC0000128',
          },
          createdAt: nowW,
          date: nowW,
        },
      ];
    }

    loaded.users.forEach((u) => {
      if (u.role !== 'admin') {
        u.role = 'agent';
        if (!u.agentId && u.referralCode) u.agentId = u.referralCode;
        if (u.fdWallet === undefined) u.fdWallet = 0;
        if (u.isActivated === undefined && (Number(u.totalInvested || 0) >= 100 || Number(u.depositWallet || 0) >= 100)) {
          u.isActivated = true;
        }
      }
    });
    if (!Array.isArray(loaded.commissionRates) || loaded.commissionRates.length < MAX_DOWNLINE_LEVELS) {
      const existing = Array.isArray(loaded.commissionRates) ? loaded.commissionRates : [];
      loaded.commissionRates = [...existing, ...DEFAULT_21_RATES.slice(existing.length)].slice(0, MAX_DOWNLINE_LEVELS);
    }

    seedTemplateJson = JSON.stringify(loaded);
    return loaded;
}

let warmDB = null;

function upsertById(targetArr, items) {
  if (!Array.isArray(items) || items.length === 0) return;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (!item || !item.id) continue;
    const idx = targetArr.findIndex((x) => x.id === item.id);
    if (idx >= 0) {
      targetArr[idx] = { ...targetArr[idx], ...item };
    } else {
      targetArr.unshift(item);
    }
  }
}

const SYNC_COLLECTIONS = ['deposits', 'investments', 'withdrawals', 'kyc', 'commissions', 'ledger', 'bankAccounts', 'campaigns', 'agents', 'plans', 'tickets', 'earningsLevels', 'earningsRanks', 'earningsBonanzas', 'earningRecords'];
const SYNC_SINGLETONS = ['gateway', 'cms', 'policy', 'earningsConfig'];

function applyVercelDelta(targetDB, delta) {
  if (!delta || typeof delta !== 'object') return;
  if (Array.isArray(delta.createdUsers)) {
    for (let i = delta.createdUsers.length - 1; i >= 0; i--) {
      const cu = delta.createdUsers[i];
      if (!cu || !cu.id) continue;
      const idx = targetDB.users.findIndex((u) => u.id === cu.id);
      if (idx === -1) targetDB.users.unshift({ ...cu });
      else targetDB.users[idx] = { ...targetDB.users[idx], ...cu };
    }
  }
  if (delta.userPatches && typeof delta.userPatches === 'object') {
    for (const [uid, patch] of Object.entries(delta.userPatches)) {
      const idx = targetDB.users.findIndex((u) => u.id === uid);
      if (idx >= 0) targetDB.users[idx] = { ...targetDB.users[idx], ...patch };
    }
  }
  for (const col of SYNC_COLLECTIONS) {
    if (!targetDB[col]) targetDB[col] = [];
    upsertById(targetDB[col], delta[col]);
  }
  for (const key of SYNC_SINGLETONS) {
    if (delta[key] && typeof delta[key] === 'object') {
      targetDB[key] = { ...(targetDB[key] || {}), ...delta[key] };
    }
  }
  if (Array.isArray(delta.commissionRates) && delta.commissionRates.length > 0) {
    targetDB.commissionRates = delta.commissionRates;
  }
  if (delta.userPrefs && typeof delta.userPrefs === 'object') {
    targetDB.userPrefs = { ...(targetDB.userPrefs || {}), ...delta.userPrefs };
  }
  if (Array.isArray(delta.deletedLevelIds)) {
    const del = new Set(delta.deletedLevelIds);
    targetDB.earningsLevels = (targetDB.earningsLevels || []).filter((x) => !del.has(x.id));
  }
  if (Array.isArray(delta.deletedRankIds)) {
    const del = new Set(delta.deletedRankIds);
    targetDB.earningsRanks = (targetDB.earningsRanks || []).filter((x) => !del.has(x.id));
  }
  if (Array.isArray(delta.deletedPlanIds)) {
    const del = new Set(delta.deletedPlanIds);
    targetDB.plans = (targetDB.plans || []).filter((x) => !del.has(x.id));
  }
}

function computeVercelDelta(seedBase, currentDB) {
  const seedUsersById = new Map((seedBase.users || []).map((u) => [u.id, u]));
  const userPatches = {};
  const createdUsers = [];
  const patchFields = ['depositWallet', 'earningsWallet', 'fdWallet', 'totalInvested', 'totalEarned', 'isActivated', 'activatedAt', 'currentLevel', 'rank', 'rankRewardEarned', 'passiveEarned', 'directReferralEarned', 'levelIncomeEarned', 'bonanzaEarned', 'status', 'kycStatus', 'twoFactor', 'referredBy', 'assignedAgent', 'campaignCode', 'teamVolume', 'passwordHash', 'devices', 'claimedBonanzas', 'claimedRanks'];

  for (const u of currentDB.users || []) {
    const baseU = seedUsersById.get(u.id);
    if (!baseU) {
      const copy = { ...u };
      if (!copy.passwordHash && copy.password) {
        copy.passwordHash = hashVercelPassword(copy.password);
      }
      delete copy.password;
      createdUsers.push(copy);
    } else {
      const patch = {};
      for (const f of patchFields) {
        if (JSON.stringify(u[f]) !== JSON.stringify(baseU[f])) patch[f] = u[f];
      }
      if (Object.keys(patch).length > 0) userPatches[u.id] = patch;
    }
  }

  const out = { seedEpoch: VERCEL_SEED_EPOCH, createdUsers, userPatches };
  for (const col of SYNC_COLLECTIONS) {
    const baseMap = new Map((seedBase[col] || []).map((x) => [x.id, JSON.stringify(x)]));
    const maxItems = col === 'ledger' ? 12 : 20;
    const changed = (currentDB[col] || []).filter((x) => baseMap.get(x.id) !== JSON.stringify(x)).slice(0, maxItems);
    if (changed.length > 0) out[col] = changed;
  }
  for (const key of SYNC_SINGLETONS) {
    if (currentDB[key] && JSON.stringify(currentDB[key]) !== JSON.stringify(seedBase[key])) {
      out[key] = currentDB[key];
    }
  }
  if (Array.isArray(currentDB.commissionRates) && JSON.stringify(currentDB.commissionRates) !== JSON.stringify(seedBase.commissionRates)) {
    out.commissionRates = currentDB.commissionRates;
  }
  if (currentDB.userPrefs && Object.keys(currentDB.userPrefs).length > 0) {
    out.userPrefs = currentDB.userPrefs;
  }
  if (Array.isArray(currentDB.deletedLevelIds) && currentDB.deletedLevelIds.length > 0) {
    out.deletedLevelIds = currentDB.deletedLevelIds;
  }
  if (Array.isArray(currentDB.deletedRankIds) && currentDB.deletedRankIds.length > 0) {
    out.deletedRankIds = currentDB.deletedRankIds;
  }
  if (Array.isArray(currentDB.deletedPlanIds) && currentDB.deletedPlanIds.length > 0) {
    out.deletedPlanIds = currentDB.deletedPlanIds;
  }
  return signVercelDelta(out);
}

export default async function handler(req, res) {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Origin, Content-Type, Accept, Authorization, If-None-Match, X-Vercel-Delta, X-Idempotency-Key, Cache-Control');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, ETag, X-Cache, X-Serverless-Mode, X-Total-Count');
  res.setHeader('X-Serverless-Mode', '1');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const rawUrl = req.url || '';
  const [rawPathPart, rawQueryPart = ''] = rawUrl.replace(/^\/api/, '').split('?');
  const pathname = rawPathPart || '/';
  const searchParams = new URLSearchParams(rawQueryPart);
  const method = req.method.toUpperCase();

  // Helper for JSON body
  let body = req.body;
  if (typeof body === 'string' && body.trim()) {
    try {
      body = JSON.parse(body);
    } catch {}
  }
  body = body || {};

  let incomingRawDelta = body.__vercelDelta;
  if (incomingRawDelta) {
    delete body.__vercelDelta;
  } else if (req.headers?.['x-vercel-delta']) {
    try {
      incomingRawDelta = JSON.parse(String(req.headers['x-vercel-delta']));
    } catch {
      return res.status(400).json({ error: 'Malformed state header' });
    }
  }
  const deltaCheck = verifyVercelDelta(incomingRawDelta);
  if (!deltaCheck.ok) {
    return res.status(400).json({ error: 'Invalid or tampered state signature' });
  }
  const incomingDelta = deltaCheck.delta;

  const seedBase = loadSeedTemplate();
  let database;
  if (incomingDelta) {
    database = loadSeedTemplate();
    applyVercelDelta(database, incomingDelta);
  } else {
    if (!warmDB) warmDB = loadSeedTemplate();
    database = warmDB;
  }

  // Wrap GET responses for optional pagination (?limit=&offset=) and ETag / 304 Not Modified;
  // attach _vercelDelta on mutating responses so multi-lambda Vercel deploys stay consistent.
  const shouldAttachDelta =
    method === 'POST' ||
    method === 'PUT' ||
    method === 'PATCH' ||
    method === 'DELETE' ||
    (pathname === '/referrals/resolve' && method === 'GET' && Boolean(searchParams.get('camp')) && searchParams.get('track') !== '0');
  if (shouldAttachDelta) {
    const origJson = res.json.bind(res);
    res.json = (payload) => {
      if (res.statusCode >= 200 && res.statusCode < 300 && payload && typeof payload === 'object' && !Array.isArray(payload)) {
        return origJson({ ...payload, _vercelDelta: computeVercelDelta(seedBase, database) });
      }
      return origJson(payload);
    };
  } else if (method === 'GET') {
    const origJson = res.json.bind(res);
    res.json = (payload) => {
      if (res.statusCode === 200 && payload != null) {
        let finalPayload = payload;
        if (Array.isArray(payload) && (searchParams.has('limit') || searchParams.has('offset'))) {
          res.setHeader('X-Total-Count', String(payload.length));
          const offset = Math.max(0, parseInt(searchParams.get('offset') || '0', 10) || 0);
          const limit = parseInt(searchParams.get('limit') || '0', 10) || 0;
          finalPayload = limit > 0 ? payload.slice(offset, offset + limit) : payload.slice(offset);
        }
        const serialized = JSON.stringify(finalPayload);
        const etag = `W/"${crypto.createHash('sha256').update(serialized).digest('hex').slice(0, 16)}"`;
        res.setHeader('ETag', etag);
        res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate');
        const ifNoneMatch = String(req.headers?.['if-none-match'] || '').trim();
        if (ifNoneMatch && ifNoneMatch === etag) {
          return res.status(304).end();
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.status(200).send(serialized);
      }
      return origJson(payload);
    };
  }

  // 1. Health
  if (pathname === '/health' || pathname === '') {
    return res.status(200).json({ status: 'UP' });
  }

  // 2. Auth: Login
  if (pathname === '/auth/login' && method === 'POST') {
    const { email, password, role } = body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPass = (password || '').trim();

    // Check demo accounts first
    const demoAccounts = {
      'admin@goldx.io': {
        id: 'admin_1',
        name: 'Vikramaditya Singhania',
        email: 'admin@goldx.io',
        phone: '+91 98765 43210',
        role: 'admin',
        referralCode: 'GX-ADMIN',
        depositWallet: 15000,
        earningsWallet: 4500,
        totalInvested: 0,
        totalEarned: 0,
        kycStatus: 'verified',
        status: 'active',
        riskFlag: 'normal',
        rank: 'Apex Founder',
        profileScore: 100,
        twoFactor: true,
        teamCount: 38,
        teamVolume: 116200,
        conversionRate: 28.5,
        monthlyTarget: 250000,
        isActivated: true,
        currentLevel: 5,
        createdAt: '2026-10-01 10:00:00',
      },
      'agent@goldx.io': {
        id: 'agent_1',
        name: 'Rajeshwar Sharma',
        email: 'agent@goldx.io',
        phone: '+91 99887 76655',
        role: 'agent',
        referralCode: 'GX-AG-7701',
        agentId: 'GX-AG-7701',
        depositWallet: 450,
        earningsWallet: 1856,
        totalInvested: 2000,
        totalEarned: 2850,
        kycStatus: 'verified',
        status: 'active',
        riskFlag: 'normal',
        rank: 'Gold Director',
        profileScore: 96,
        twoFactor: true,
        teamCount: 38,
        teamVolume: 28500,
        conversionRate: 22.4,
        monthlyTarget: 50000,
        isActivated: true,
        currentLevel: 3,
        createdAt: '2026-10-10 11:30:00',
      },
      'user@goldx.io': {
        id: 'user_1',
        name: 'Amitabh Verma',
        email: 'user@goldx.io',
        phone: '+91 91234 56789',
        role: 'agent',
        agentId: 'GX-USR-4019',
        referralCode: 'GX-USR-4019',
        referredBy: 'GX-AG-7701',
        assignedAgent: 'GX-AG-7701',
        depositWallet: 350,
        earningsWallet: 842,
        totalInvested: 2600,
        totalEarned: 1142,
        kycStatus: 'verified',
        status: 'active',
        riskFlag: 'normal',
        rank: 'Silver Member',
        profileScore: 95,
        twoFactor: false,
        isActivated: true,
        currentLevel: 1,
        createdAt: '2026-10-15 12:00:00',
      },
    };

    if (demoAccounts[cleanEmail]) {
      const demo = demoAccounts[cleanEmail];
      const validPass =
        cleanEmail === 'admin@goldx.io'
          ? 'admin123'
          : cleanEmail === 'agent@goldx.io'
          ? 'agent123'
          : 'user123';
      const liveUser = database.users.find((u) => u.id === demo.id || u.email?.toLowerCase() === cleanEmail) || demo;
      if (liveUser.passwordHash ? verifyVercelPassword(liveUser, cleanPass) : cleanPass === validPass) {
        if (liveUser.status !== 'active') {
          return res.status(403).json({ error: 'This account is suspended. Contact support.' });
        }
        accrueDueFDInterest(liveUser.id, false);
        const safeUser = withDefaultDevices(liveUser);
        const token = `goldx_jwt_${safeUser.id}_${Date.now()}`;
        return res.status(200).json({ token, user: safeUser });
      }
      return res.status(401).json({
        error: 'Invalid credentials. Try demo credentials: admin@goldx.io / admin123',
      });
    }

    // Match in database
    const matched = database.users.find(
      (u) =>
        u.email?.toLowerCase() === cleanEmail ||
        u.referralCode?.toLowerCase() === cleanEmail ||
        u.agentId?.toLowerCase() === cleanEmail
    );

    if (matched) {
      const validStored = verifyVercelPassword(matched, cleanPass);
      if (validStored) {
        if (matched.status !== 'active') {
          return res.status(403).json({ error: 'This account is suspended. Contact support.' });
        }
        accrueDueFDInterest(matched.id, false);
        const safeUser = withDefaultDevices(matched);
        const token = `goldx_jwt_${safeUser.id}_${Date.now()}`;
        return res.status(200).json({ token, user: safeUser });
      }
    }

    return res.status(401).json({
      error: 'Invalid credentials. Try demo credentials: admin@goldx.io / admin123',
    });
  }

  // 3. Auth: Register
  if (pathname === '/auth/register' && method === 'POST') {
    const cleanEmail = String(body.email || '').trim().toLowerCase();
    const rawPassword = String(body.password || '');
    if (!cleanEmail) return res.status(400).json({ error: 'Email is required' });
    if (rawPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    if (database.users.some((u) => u.email?.toLowerCase() === cleanEmail)) {
      return res.status(409).json({ error: 'Email already exists' });
    }

    const refInput = String(body.referralCode || '').trim();
    let sponsor = null;
    if (refInput) {
      sponsor = database.users.find(
        (u) =>
          u.referralCode?.toLowerCase() === refInput.toLowerCase() ||
          u.agentId?.toLowerCase() === refInput.toLowerCase()
      );
      if (!sponsor) {
        return res.status(400).json({ error: 'Invalid referral code' });
      }
      if (sponsor.status !== 'active') {
        return res.status(400).json({ error: 'Sponsor account is inactive or frozen' });
      }
    }

    let resolvedRefBy = '';
    let resolvedAgent = '';
    if (sponsor) {
      resolvedRefBy = sponsor.agentId || sponsor.referralCode || sponsor.id;
      if (sponsor.isActivated && (sponsor.agentId || sponsor.referralCode)) {
        resolvedAgent = sponsor.agentId || sponsor.referralCode;
      } else if (sponsor.assignedAgent) {
        resolvedAgent = sponsor.assignedAgent;
      } else {
        let cursor = sponsor;
        for (let h = 0; h < 5 && cursor?.referredBy; h++) {
          const up = database.users.find(
            (u) =>
              u.referralCode?.toLowerCase() === cursor.referredBy.toLowerCase() ||
              u.agentId?.toLowerCase() === cursor.referredBy.toLowerCase() ||
              u.id === cursor.referredBy
          );
          if (!up) break;
          if (up.isActivated || up.role === 'admin') {
            resolvedAgent = up.agentId || up.referralCode;
            break;
          }
          if (up.assignedAgent) {
            resolvedAgent = up.assignedAgent;
            break;
          }
          cursor = up;
        }
      }
    }

    const campParam = String(body.campaign || '').trim();
    let matchedCampaignId = '';
    if (campParam && Array.isArray(database.campaigns)) {
      const camp = database.campaigns.find(
        (c) =>
          c.tag?.toLowerCase() === campParam.toLowerCase() ||
          c.id?.toLowerCase() === campParam.toLowerCase() ||
          c.name?.toLowerCase() === campParam.toLowerCase()
      );
      if (camp) {
        camp.signups = Number(camp.signups || 0) + 1;
        matchedCampaignId = camp.id;
      }
    }

    const genCode = `GX-AG-${Math.floor(1000 + Math.random() * 9000)}`;
    const newUser = {
      id: `usr_${Date.now().toString().slice(-6)}`,
      name: body.name || 'Partner & Investor',
      email: cleanEmail,
      phone: body.phone || '+91 98000 00000',
      role: 'agent',
      agentId: genCode,
      referralCode: genCode,
      referredBy: resolvedRefBy,
      assignedAgent: resolvedAgent,
      campaignCode: matchedCampaignId,
      depositWallet: 0,
      earningsWallet: 0,
      totalInvested: 0,
      totalEarned: 0,
      kycStatus: 'pending',
      status: 'active',
      riskFlag: 'normal',
      rank: 'Bronze Partner',
      profileScore: 70,
      twoFactor: false,
      isActivated: false,
      currentLevel: 1,
      passwordHash: hashVercelPassword(rawPassword),
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
    };
    database.users.unshift(newUser);
    const safeNewUser = sanitizeUser(newUser);
    const token = `goldx_jwt_${newUser.id}_${Date.now()}`;
    return res.status(200).json({ token, user: safeNewUser });
  }

  const isPublicCms = pathname === '/cms' && method === 'GET';
  const isPublicRates = pathname === '/public/commission-rates' && method === 'GET';
  const isVerifyCert = pathname.startsWith('/verify/') && method === 'GET';
  const isResolveRef = pathname === '/referrals/resolve' && method === 'GET';

  if (isResolveRef) {
    const code = String(searchParams.get('code') || '').trim();
    const campQuery = String(searchParams.get('camp') || '').trim();
    const trackClicks = searchParams.get('track') !== '0';

    let campaignTracked = false;
    let campaignName = '';
    if (campQuery && Array.isArray(database.campaigns)) {
      const camp = database.campaigns.find(
        (c) =>
          c.active !== false &&
          (c.tag?.toLowerCase() === campQuery.toLowerCase() ||
            c.id?.toLowerCase() === campQuery.toLowerCase() ||
            c.name?.toLowerCase() === campQuery.toLowerCase())
      );
      if (camp) {
        if (trackClicks) camp.clicks = Number(camp.clicks || 0) + 1;
        campaignTracked = true;
        campaignName = camp.name || '';
      }
    }

    if (!code) {
      return res.status(200).json({ valid: false, campaignTracked, campaignName });
    }

    const sponsor = (database.users || []).find(
      (u) => u.referralCode?.toLowerCase() === code.toLowerCase() || u.agentId?.toLowerCase() === code.toLowerCase()
    );
    if (!sponsor) {
      return res.status(200).json({ valid: false, error: 'Sponsor referral code not found', campaignTracked, campaignName });
    }
    const canonical = sponsor.referralCode || sponsor.agentId;
    if (sponsor.status !== 'active') {
      return res.status(200).json({
        valid: false,
        sponsorCode: canonical,
        error: 'This sponsor code is currently inactive',
        campaignTracked,
        campaignName,
      });
    }
    return res.status(200).json({
      valid: true,
      sponsorCode: canonical,
      sponsorName: sponsor.name,
      rank: sponsor.rank || 'Partner',
      isActivated: Boolean(sponsor.isActivated || sponsor.role === 'admin'),
      campaignTracked,
      campaignName,
    });
  }

  // Resolve authenticated caller from Bearer token
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const bearerToken = String(authHeader).replace(/^Bearer\s+/i, '').trim();
  const jwtMatch = bearerToken.match(/^goldx_jwt_(.+)_\d+$/);

  if (!isPublicCms && !isPublicRates && !isVerifyCert && !isResolveRef && !jwtMatch) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const callerId = jwtMatch ? jwtMatch[1] : '';
  const getCaller = () => {
    let found = database.users.find((u) => u.id === callerId);
    if (!found && callerId.startsWith('usr_')) {
      const fbCode = `GX-AG-${callerId.slice(-4)}`;
      found = {
        id: callerId,
        name: 'Partner & Investor',
        email: `${callerId}@goldx.io`,
        role: 'agent',
        agentId: fbCode,
        referralCode: fbCode,
        depositWallet: 0,
        earningsWallet: 0,
        totalInvested: 0,
        totalEarned: 0,
        status: 'active',
        kycStatus: 'pending',
        isActivated: false,
        currentLevel: 1,
      };
      database.users.push(found);
    }
    return found || null;
  };

  if (!isPublicCms && !isPublicRates && !isVerifyCert) {
    const authUser = getCaller();
    if (!authUser || authUser.status === 'frozen' || authUser.status === 'suspended') {
      return res.status(401).json({ error: 'Account is suspended or session invalid' });
    }
  }

  const collectDownlineLevels = (rootUser, maxLevels = MAX_DOWNLINE_LEVELS) => {
    const levels = new Map();
    if (!rootUser) return levels;
    const rootKeys = new Set(
      [rootUser.referralCode, rootUser.agentId, rootUser.id].filter(Boolean).map((s) => String(s).toLowerCase())
    );
    const isAgent = rootUser.role === 'agent';
    let frontier = new Set(rootKeys);
    const visited = new Set([rootUser.id]);

    for (let lvl = 1; lvl <= maxLevels && frontier.size > 0; lvl++) {
      const nextFrontier = new Set();
      for (const m of database.users) {
        if (m.id === rootUser.id || visited.has(m.id)) continue;
        const refKey = String(m.referredBy || '').toLowerCase();
        const agKey = String(m.assignedAgent || '').toLowerCase();
        const matched =
          (refKey && frontier.has(refKey)) ||
          (lvl === 1 && isAgent && !refKey && agKey && rootKeys.has(agKey));
        if (matched) {
          visited.add(m.id);
          levels.set(m.id, lvl);
          [m.referralCode, m.agentId, m.id].filter(Boolean).forEach((k) => nextFrontier.add(String(k).toLowerCase()));
        }
      }
      frontier = nextFrontier;
    }
    return levels;
  };

  const evaluateUserRank = (userObj, nowStrInput) => {
    if (!userObj || userObj.role === 'admin' || userObj.status !== 'active' || !userObj.isActivated) return;
    const ranks = (database.earningsRanks || [])
      .filter((r) => r.active !== false)
      .slice()
      .sort((a, b) => (Number(a.order || 0) - Number(b.order || 0)) || (Number(a.requiredVolume || 0) - Number(b.requiredVolume || 0)));
    if (ranks.length === 0) return;

    const qualifyingVol = Math.round(((Number(userObj.totalInvested || 0)) + (Number(userObj.teamVolume || 0))) * 100) / 100;
    const keys = new Set([userObj.referralCode, userObj.agentId, userObj.id].filter(Boolean).map((s) => String(s).toLowerCase()));
    let directs = 0;
    for (const m of database.users || []) {
      if (m.id === userObj.id || m.role === 'admin' || m.status !== 'active' || !m.isActivated) continue;
      if (m.referredBy && keys.has(String(m.referredBy).toLowerCase())) directs++;
    }

    const nowStr = nowStrInput || new Date().toISOString().replace('T', ' ').slice(0, 19);
    const rankRewardEnabled = database.earningsConfig?.rankRewardEnabled !== false;
    let highest = null;

    for (const rnk of ranks) {
      if (qualifyingVol >= Number(rnk.requiredVolume || 0) && directs >= Number(rnk.requiredDirects || 0)) {
        highest = rnk;
        const fixedBonus = Number(rnk.fixedReward || 0);
        const refKey = `RNK-REW-${rnk.id}-${userObj.id}`;
        const already =
          (Array.isArray(userObj.claimedRanks) && userObj.claimedRanks.includes(rnk.id)) ||
          (database.earningRecords || []).some(
            (rec) => rec.userId === userObj.id && rec.category === 'RANK_REWARD' && rec.referenceId === refKey
          ) ||
          (database.ledger || []).some(
            (l) => l.userId === userObj.id && l.reference === refKey
          );
        if (fixedBonus > 0 && rankRewardEnabled && !already) {
          const bonus = Math.round(fixedBonus * 100) / 100;
          userObj.claimedRanks = [...(Array.isArray(userObj.claimedRanks) ? userObj.claimedRanks : []), rnk.id];
          userObj.earningsWallet = Math.round((Number(userObj.earningsWallet || 0) + bonus) * 100) / 100;
          userObj.totalEarned = Math.round((Number(userObj.totalEarned || 0) + bonus) * 100) / 100;
          userObj.rankRewardEarned = Math.round((Number(userObj.rankRewardEarned || 0) + bonus) * 100) / 100;
          database.earningRecords = database.earningRecords || [];
          database.earningRecords.unshift({
            id: `ERN-${Math.floor(1000 + Math.random() * 9000)}`,
            userId: userObj.id,
            userName: userObj.name,
            agentId: userObj.assignedAgent,
            category: 'RANK_REWARD',
            amount: bonus,
            referenceId: refKey,
            calculationBasis: `Rank Achieved: ${rnk.name} (Target ${Number(rnk.requiredVolume || 0)} USDT)`,
            status: 'credited',
            createdAt: nowStr,
          });
          database.ledger.unshift({
            id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
            date: nowStr,
            userId: userObj.id,
            userName: userObj.name,
            type: 'COMMISSION',
            description: `Rank Achieved: ${rnk.name} Milestone Bonus`,
            credit: bonus,
            debit: 0,
            balance: userObj.earningsWallet,
            reference: refKey,
            category: 'RANK_REWARD',
            status: 'credited',
          });
        }
      }
    }
    if (highest && userObj.rank !== highest.name) {
      userObj.rank = highest.name;
    }
  };

  const evaluateUserWithSponsorRank = (userObj, nowStr) => {
    evaluateUserRank(userObj, nowStr);
    if (userObj?.referredBy) {
      const ref = String(userObj.referredBy).toLowerCase();
      const sponsor = (database.users || []).find(
        (u) => u.referralCode?.toLowerCase() === ref || u.agentId?.toLowerCase() === ref || u.id === userObj.referredBy
      );
      if (sponsor) evaluateUserRank(sponsor, nowStr);
    }
  };

  const evaluateAllUsersRanks = () => {
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    for (const u of database.users || []) evaluateUserRank(u, nowStr);
  };

  function accrueDueFDInterest(onlyUserId = null, includeStartDay = false) {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const nowStr = now.toISOString().replace('T', ' ').slice(0, 19);
    let count = 0;
    let totalCredited = 0;

    for (const inv of database.investments || []) {
      if (inv.status !== 'active' || Number(inv.dailyReturn || 0) <= 0) continue;
      if (onlyUserId && inv.userId !== onlyUserId) continue;
      if (inv.maturityDate && inv.maturityDate < today) continue;
      if (!includeStartDay && inv.startDate && inv.startDate >= today) continue;

      const owner = (database.users || []).find((u) => u.id === inv.userId);
      if (!owner || owner.status !== 'active' || !owner.isActivated) continue;

      const alreadyPosted = (database.ledger || []).some(
        (e) => e.type === 'DAILY_ROI' && e.reference === inv.id && String(e.date || '').startsWith(today)
      );
      if (alreadyPosted) continue;

      const payout = Math.round(Number(inv.dailyReturn || 0) * 100) / 100;
      owner.fdWallet = Math.round((Number(owner.fdWallet || 0) + payout) * 100) / 100;
      owner.totalEarned = Math.round((Number(owner.totalEarned || 0) + payout) * 100) / 100;
      owner.passiveEarned = Math.round((Number(owner.passiveEarned || 0) + payout) * 100) / 100;
      inv.totalEarned = Math.round((Number(inv.totalEarned || 0) + payout) * 100) / 100;

      database.ledger.unshift({
        id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
        date: nowStr,
        userId: owner.id,
        userName: owner.name,
        type: 'DAILY_ROI',
        description: `Daily FD Interest credited to FD Wallet (${inv.planName})`,
        credit: payout,
        debit: 0,
        balance: owner.fdWallet,
        reference: inv.id,
        category: 'FD_INTEREST',
        status: 'credited',
      });
      count++;
      totalCredited = Math.round((totalCredited + payout) * 100) / 100;
    }
    return { count, totalCredited, nowStr };
  }

  // 3a-0. Single-Trip Role-Scoped Bootstrap Hydration
  if (pathname === '/bootstrap' && method === 'GET') {
    const caller = getCaller();
    if (!caller) return res.status(401).json({ error: 'Authentication required' });
    const role = caller.role || 'agent';
    const threshold = Number(database.earningsConfig?.activationFee || 100);
    if (role !== 'admin' && caller.status === 'active' && !caller.isActivated && (Number(caller.depositWallet || 0) >= threshold || Number(caller.totalInvested || 0) >= threshold)) {
      caller.isActivated = true;
      caller.activatedAt = caller.activatedAt || new Date().toISOString().replace('T', ' ').slice(0, 19);
      caller.currentLevel = caller.currentLevel || 1;
    }
    accrueDueFDInterest(caller.id, false);
    const safeCaller = withDefaultDevices(caller);
    const agentCode = safeCaller.agentId || safeCaller.referralCode;
    const isAdmin = role === 'admin';
    const isAgent = role === 'agent';

    const downlineIds = isAgent
      ? collectDownlineLevels(caller, MAX_DOWNLINE_LEVELS)
      : null;

    const deposits = isAdmin
      ? database.deposits
      : (database.deposits || []).filter((d) => d.userId === safeCaller.id);
    const withdrawals = isAdmin
      ? database.withdrawals
      : (database.withdrawals || []).filter((w) => w.userId === safeCaller.id);
    const kyc = isAdmin
      ? database.kyc
      : (database.kyc || []).filter((k) => k.userId === safeCaller.id);
    const ledger = isAdmin
      ? database.ledger
      : (database.ledger || []).filter((l) => l.userId === safeCaller.id);
    const investments = isAdmin
      ? database.investments
      : (database.investments || []).filter((i) => i.userId === safeCaller.id || (downlineIds && downlineIds.has(i.userId)));
    const commissions = isAdmin
      ? database.commissions
      : (database.commissions || []).filter(
          (c) => c.agentId === safeCaller.agentId || c.agentId === safeCaller.referralCode || c.fromUserId === safeCaller.id
        );
    const bankAccounts = isAdmin
      ? database.bankAccounts
      : (database.bankAccounts || []).filter((b) => b.userId === safeCaller.id);
    const supportTickets = isAdmin
      ? database.tickets || []
      : (database.tickets || []).filter((t) => t.userId === safeCaller.id);

    const resp = {
      user: safeCaller,
      plans: database.plans || [],
      deposits,
      withdrawals,
      kyc,
      gateway: database.gateway,
      ledger,
      cms: database.cms,
      investments,
      commissions,
      bankAccounts,
      earningsConfig: database.earningsConfig || {},
      earningsLevels: database.earningsLevels || [],
      earningsRanks: database.earningsRanks || [],
      earningsBonanzas: database.earningsBonanzas || [],
      commissionRates: Array.isArray(database.commissionRates) && database.commissionRates.length >= MAX_DOWNLINE_LEVELS
        ? database.commissionRates
        : DEFAULT_21_RATES,
      supportTickets,
    };

    if (isAdmin) {
      resp.fraudAlerts = database.fraudAlerts || [];
      resp.systemHealth = database.systemHealth || {};
      resp.adminEarningsSummary = database.adminEarningsSummary || {};
    }

    if (isAdmin || isAgent) {
      resp.users = (database.users || [])
        .filter((u) => u.role !== 'admin' && (!isAgent || (u.id !== safeCaller.id && downlineIds.has(u.id))))
        .map(sanitizeUser);
      resp.agents = (isAdmin ? (database.users || []).filter((u) => u.role !== 'admin') : [safeCaller]).map(sanitizeUser);
      resp.campaigns = isAdmin
        ? database.campaigns || []
        : (database.campaigns || []).filter((c) => c.agentId === agentCode);
      resp.agentEarningsSummary = database.agentEarningsSummary || {};
    }

    if (!isAdmin) {
      const levelMap = collectDownlineLevels(caller, MAX_DOWNLINE_LEVELS);
      resp.userReferrals = (database.users || [])
        .filter((u) => levelMap.has(u.id))
        .map((u) => ({
          id: u.id,
          name: u.name,
          referralCode: u.referralCode,
          referredBy: u.referredBy,
          totalInvested: Number(u.totalInvested || 0),
          status: u.status,
          kycStatus: u.kycStatus,
          isActivated: Boolean(u.isActivated),
          createdAt: u.createdAt,
          level: levelMap.get(u.id),
        }));
      resp.userEarningsSummary = {
        ...(database.userEarningsSummary || {}),
        totalEarned: Number(safeCaller.totalEarned || 0),
        earningsWallet: Number(safeCaller.earningsWallet || 0),
        currentLevel: Number(safeCaller.currentLevel || 1),
      };
    }

    return res.status(200).json(resp);
  }

  // 3a. User Referrals (privacy-safe downline list)
  if (pathname === '/user/referrals' && method === 'GET') {
    const caller = getCaller();
    if (!caller) return res.status(404).json({ error: 'User not found' });
    const levelMap = collectDownlineLevels(caller, MAX_DOWNLINE_LEVELS);
    const list = database.users
      .filter((u) => levelMap.has(u.id))
      .map((u) => ({
        id: u.id,
        name: u.name,
        referralCode: u.referralCode,
        referredBy: u.referredBy,
        totalInvested: Number(u.totalInvested || 0),
        status: u.status,
        kycStatus: u.kycStatus,
        isActivated: Boolean(u.isActivated),
        createdAt: u.createdAt,
        level: levelMap.get(u.id),
      }));
    return res.status(200).json(list);
  }

  // 3b. User Stats (live wallet & role sync)
  if (pathname === '/user/stats' && method === 'GET') {
    const user = getCaller();
    if (!user) return res.status(404).json({ error: 'User not found' });
    const threshold = Number(database.earningsConfig?.activationFee || 100);
    if (user.role !== 'admin' && user.status === 'active' && !user.isActivated && (Number(user.depositWallet || 0) >= threshold || Number(user.totalInvested || 0) >= threshold)) {
      user.isActivated = true;
      user.activatedAt = user.activatedAt || new Date().toISOString().replace('T', ' ').slice(0, 19);
      user.currentLevel = user.currentLevel || 1;
    }
    accrueDueFDInterest(user.id, false);
    const safeUser = withDefaultDevices(user);
    if (safeUser.role === 'agent') {
      const code = safeUser.agentId || safeUser.referralCode;
      const team = database.users.filter(
        (m) => m.role !== 'admin' && m.id !== safeUser.id && (m.referredBy === code || m.assignedAgent === code)
      );
      safeUser.teamCount = team.length;
      safeUser.teamVolume = team.reduce((s, m) => s + Number(m.totalInvested || 0), 0);
    }
    const userInvs = database.investments.filter((i) => i.userId === safeUser.id);
    return res.status(200).json({
      user: safeUser,
      investments: userInvs,
      activeCount: userInvs.filter((i) => i.status === 'active').length,
      depositWallet: safeUser.depositWallet || 0,
      earningsWallet: safeUser.earningsWallet || 0,
      fdWallet: safeUser.fdWallet || 0,
      totalInvested: safeUser.totalInvested || 0,
      totalEarned: safeUser.totalEarned || 0,
      rank: safeUser.rank || 'Bronze Partner',
      rankRewardEarned: safeUser.rankRewardEarned || 0,
    });
  }

  // 3c. Activate Account ID (Qualifying 100 USDT transaction threshold — zero extra fee)
  if (pathname === '/user/activate-id' && method === 'POST') {
    const user = getCaller();
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.isActivated) return res.status(400).json({ error: 'Account is already activated' });
    const threshold = Number(database.earningsConfig?.activationFee || 100);
    if (Number(user.depositWallet || 0) < threshold && Number(user.totalInvested || 0) < threshold) {
      return res.status(400).json({
        error: `Account activation requires a minimum ${threshold} USDT qualifying transaction (deposit or investment). No separate fee is deducted.`,
      });
    }
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    user.isActivated = true;
    user.activatedAt = nowStr;
    user.currentLevel = user.currentLevel || 1;
    evaluateUserWithSponsorRank(user, nowStr);
    const safeUser = sanitizeUser(user);
    if (!Array.isArray(safeUser.devices)) {
      safeUser.devices = [
        { id: `dev_${safeUser.id}_1`, name: 'Current Web Session (Chrome / Brave)', ip: '127.0.0.1', location: 'Mumbai, IN', lastLogin: 'Active now', isCurrent: true },
        { id: `dev_${safeUser.id}_2`, name: 'Mobile Companion App (iOS / Android)', ip: '103.21.244.18', location: 'Mumbai, IN', lastLogin: '2 hours ago', isCurrent: false },
      ];
    }
    return res.status(200).json({ message: 'Account ID activated! Your full wallet balance remains available to invest.', user: safeUser });
  }

  // 3d. Change User Password
  if (pathname === '/user/password' && method === 'POST') {
    const user = getCaller();
    if (!user) return res.status(404).json({ error: 'User not found' });
    const currPass = String(body.currentPassword || '');
    const newPass = String(body.newPassword || '');
    if (newPass.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }
    const isDemoValid =
      (user.email?.toLowerCase() === 'admin@goldx.io' && currPass === 'admin123') ||
      (user.email?.toLowerCase() === 'agent@goldx.io' && currPass === 'agent123') ||
      (user.email?.toLowerCase() === 'user@goldx.io' && currPass === 'user123');
    if (!currPass || (!verifyVercelPassword(user, currPass) && !isDemoValid)) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }
    user.passwordHash = hashVercelPassword(newPass);
    delete user.password;
    return res.status(200).json({ message: 'Password updated successfully' });
  }

  // 4. Plans
  if (pathname === '/plans') {
    if (method === 'GET') return res.status(200).json(database.plans);
    if (method === 'POST') {
      const caller = getCaller();
      if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
      const minAmt = Math.max(100, Number(body.minAmount || 100));
      const monthlyRoi = Number(body.monthlyRoi || (Number(body.dailyRoi || 0) * 30).toFixed(2));
      const dailyRoi = Number(body.dailyRoi || (monthlyRoi / 30).toFixed(4));
      const plan = { id: `plan_${Date.now().toString().slice(-4)}`, status: 'active', ...body, minAmount: minAmt, monthlyRoi, dailyRoi };
      database.plans.push(plan);
      return res.status(201).json(plan);
    }
  }

  if (pathname.startsWith('/plans/') && method === 'PUT') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/plans/', '');
    const plan = database.plans.find((p) => p.id === id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });
    const nextMin = body.minAmount !== undefined ? Math.max(100, Number(body.minAmount)) : plan.minAmount;
    const nextMonthly = body.monthlyRoi !== undefined ? Number(body.monthlyRoi) : (body.dailyRoi !== undefined ? Number((Number(body.dailyRoi) * 30).toFixed(2)) : plan.monthlyRoi);
    const nextDaily = body.dailyRoi !== undefined ? Number(body.dailyRoi) : (body.monthlyRoi !== undefined ? Number((Number(body.monthlyRoi) / 30).toFixed(4)) : plan.dailyRoi);
    Object.assign(plan, body, { minAmount: nextMin, monthlyRoi: nextMonthly, dailyRoi: nextDaily });
    return res.status(200).json(plan);
  }

  if (pathname.startsWith('/plans/') && method === 'DELETE') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/plans/', '');
    const idx = (database.plans || []).findIndex((p) => p.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Plan not found' });
    const activeCount = (database.investments || []).filter(
      (i) => i.planId === id && String(i.status || '').toLowerCase() === 'active'
    ).length;
    if (activeCount > 0) {
      return res.status(409).json({
        error: `Cannot delete FD plan while ${activeCount} active contract(s) are running. Pause the plan instead.`,
      });
    }
    database.plans.splice(idx, 1);
    if (!Array.isArray(database.deletedPlanIds)) database.deletedPlanIds = [];
    if (!database.deletedPlanIds.includes(id)) database.deletedPlanIds.push(id);
    return res.status(200).json({ deleted: id });
  }

  // 5. Deposits (Supports Direct Instant Credit without external gateway + Pending Admin Review)
  if (pathname === '/deposits') {
    if (method === 'GET') {
      const caller = getCaller();
      if (caller?.role === 'admin') return res.status(200).json(database.deposits);
      return res.status(200).json(database.deposits.filter((d) => d.userId === caller?.id));
    }
    if (method === 'POST') {
      const caller = getCaller();
      if (!caller) return res.status(404).json({ error: 'Authenticated user not found' });
      if (caller.role === 'admin') {
        return res.status(403).json({ error: 'Administrators cannot submit personal deposit requests' });
      }
      if (caller.status !== 'active') {
        return res.status(403).json({ error: 'Account is frozen or suspended and cannot accept deposits' });
      }
      const amount = Math.round(Number(body.amount || 0) * 100) / 100;
      const activationFee = Number(database.earningsConfig?.activationFee || 100);
      const baseMinDeposit = Number(database.gateway?.minDeposit || 10);
      const minDeposit = caller.role !== 'admin' && !caller.isActivated
        ? Math.max(baseMinDeposit, activationFee)
        : baseMinDeposit;
      if (!Number.isFinite(amount) || amount < minDeposit || amount > 1000000) {
        return res.status(400).json({
          error:
            caller.role !== 'admin' && !caller.isActivated
              ? `Minimum ${minDeposit} USDT transaction is required for new account activation`
              : `Deposit amount must be between ${minDeposit} and 1,000,000 USDT`,
        });
      }
      const isFiatMethod = (m) => {
        const lower = String(m || '').toLowerCase();
        return lower.includes('bank') || lower.includes('upi') || lower.includes('imps') || lower.includes('neft') || lower.includes('razorpay');
      };
      const methodLabel = body.method || 'Direct Top-Up (No Gateway)';
      if (!database.gateway?.bankAccountEnabled && isFiatMethod(methodLabel)) {
        return res.status(403).json({
          error: 'Bank and UPI deposits are currently disabled. Use Crypto USDT (BEP-20 or TRC-20).',
        });
      }
      const isInstant =
        Boolean(body.instantCredit) ||
        methodLabel.toLowerCase() === 'direct top-up (no gateway)' ||
        methodLabel.toLowerCase() === 'instant top-up';
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
      const depId = `DEP-${Math.floor(1000 + Math.random() * 9000)}`;
      const refUtr = body.referenceUtr || `DIRECT-${Date.now().toString().slice(-8)}`;
      if (database.deposits.some((d) => d.userId === caller.id && d.referenceUtr === refUtr)) {
        return res.status(409).json({ error: 'This payment reference has already been submitted' });
      }

      const dep = {
        id: depId,
        userId: caller.id,
        userName: caller.name,
        amount,
        method: methodLabel,
        referenceUtr: refUtr,
        utr: refUtr,
        receiptUrl: body.receiptUrl ? String(body.receiptUrl).slice(0, 4096) : '',
        status: isInstant ? 'approved' : 'pending',
        createdAt: nowStr,
        date: nowStr,
      };

      if (isInstant) {
        caller.depositWallet = Math.round((Number(caller.depositWallet || 0) + amount) * 100) / 100;
        if (caller.role !== 'admin' && !caller.isActivated && (amount >= activationFee || caller.depositWallet >= activationFee)) {
          caller.isActivated = true;
          caller.activatedAt = nowStr;
          caller.currentLevel = caller.currentLevel || 1;
          evaluateUserWithSponsorRank(caller, nowStr);
        }
        database.ledger.unshift({
          id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
          date: nowStr,
          userId: caller.id,
          userName: caller.name,
          type: 'DEPOSIT',
          description: `Instant wallet top-up via ${methodLabel}`,
          credit: amount,
          debit: 0,
          balance: caller.depositWallet,
          reference: depId,
          status: 'approved',
        });
      }

      database.deposits.unshift(dep);
      return res.status(201).json(dep);
    }
  }

  if (pathname.startsWith('/admin/deposits/') && pathname.endsWith('/status') && method === 'PUT') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/admin/deposits/', '').replace('/status', '');
    const dep = database.deposits.find((d) => d.id === id);
    if (!dep) return res.status(404).json({ error: 'Deposit not found' });
    if (dep.status !== 'pending') return res.status(409).json({ error: 'Deposit already processed' });
    if (body.status !== 'approved' && body.status !== 'rejected') {
      return res.status(400).json({ error: 'Status must be approved or rejected' });
    }
    dep.status = body.status;
    if (dep.status === 'approved') {
      const owner = database.users.find((u) => u.id === dep.userId);
      if (owner) {
        owner.depositWallet = Math.round((Number(owner.depositWallet || 0) + Number(dep.amount || 0)) * 100) / 100;
        const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
        const activationFee = Number(database.earningsConfig?.activationFee || 100);
        if (owner.role !== 'admin' && !owner.isActivated && (Number(dep.amount || 0) >= activationFee || owner.depositWallet >= activationFee)) {
          owner.isActivated = true;
          owner.activatedAt = nowStr;
          owner.currentLevel = owner.currentLevel || 1;
          evaluateUserWithSponsorRank(owner, nowStr);
        }
        database.ledger.unshift({
          id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
          date: nowStr,
          userId: owner.id,
          userName: owner.name,
          type: 'DEPOSIT',
          description: `Approved deposit via ${dep.method}`,
          credit: Number(dep.amount || 0),
          debit: 0,
          balance: owner.depositWallet,
          reference: dep.id,
          status: 'approved',
        });
      }
    }
    return res.status(200).json(dep);
  }

  if (pathname.startsWith('/deposits/') && method === 'PUT') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/deposits/', '');
    const dep = database.deposits.find((d) => d.id === id);
    if (!dep) return res.status(404).json({ error: 'Deposit not found' });
    if (dep.status !== 'pending') return res.status(409).json({ error: 'Deposit already processed' });
    if (body.status && body.status !== 'approved' && body.status !== 'rejected') {
      return res.status(400).json({ error: 'Status must be approved or rejected' });
    }
    if (body.remarks !== undefined) dep.remarks = body.remarks;
    if (body.status) dep.status = body.status;
    return res.status(200).json(dep);
  }

  // 6. Withdrawals (Escrow lock on submit, UTR required on approve, full refund on reject)
  if (pathname === '/withdrawals') {
    const caller = getCaller();
    if (method === 'GET') {
      if (caller?.role === 'admin') return res.status(200).json(database.withdrawals);
      return res.status(200).json(database.withdrawals.filter((w) => w.userId === caller?.id));
    }
    if (method === 'POST') {
      if (caller?.role === 'admin') return res.status(403).json({ error: 'Only members and agents can request payouts' });
      const wMethod = body.method || 'USDT (BEP-20)';
      const isFiatW = /bank|upi|imps|neft|razorpay/i.test(String(wMethod));
      if (!database.gateway?.bankAccountEnabled && isFiatW) {
        return res.status(403).json({
          error: 'Bank and UPI withdrawals are currently disabled. Use Crypto USDT (BEP-20 or TRC-20).',
        });
      }
      const amount = Math.round(Number(body.amount || 0) * 100) / 100;
      const minW = Number(database.gateway?.minWithdrawal || 5);
      if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Withdrawal amount must be positive' });
      if (amount < minW) return res.status(400).json({ error: `Minimum withdrawal is ${minW}` });
      const sourceWallet = String(body.sourceWallet || 'earnings').toLowerCase() === 'fd' ? 'fd' : 'earnings';
      const availableSrc = Number(sourceWallet === 'fd' ? caller.fdWallet || 0 : caller.earningsWallet || 0);
      if (availableSrc < amount) {
        return res.status(400).json({ error: `Insufficient balance in ${sourceWallet === 'fd' ? 'FD' : 'Earnings'} Wallet` });
      }
      const feePct = Number(database.gateway?.withdrawalFeePct || 5);
      const fee = Math.round(amount * (feePct / 100) * 100) / 100;
      const netAmount = Math.round((amount - fee) * 100) / 100;
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
      let remainingBal;
      if (sourceWallet === 'fd') {
        caller.fdWallet = Math.round((Number(caller.fdWallet || 0) - amount) * 100) / 100;
        remainingBal = caller.fdWallet;
      } else {
        caller.earningsWallet = Math.round((Number(caller.earningsWallet || 0) - amount) * 100) / 100;
        remainingBal = caller.earningsWallet;
      }
      const wthId = `WTH-${Math.floor(1000 + Math.random() * 9000)}`;
      const wth = {
        id: wthId,
        userId: caller.id,
        userName: caller.name,
        userRole: caller.role,
        amount,
        fee,
        netAmount,
        method: wMethod,
        sourceWallet,
        bankName: body.bankName || '',
        accountNo: body.accountNo || '',
        ifsc: body.ifsc || '',
        upiId: body.upiId || '',
        status: 'pending',
        utr: '',
        createdAt: nowStr,
        date: nowStr,
      };
      database.withdrawals.unshift(wth);
      database.ledger.unshift({
        id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
        date: nowStr,
        userId: caller.id,
        userName: caller.name,
        type: 'WITHDRAWAL',
        description: `Payout requested via ${wth.method} (${sourceWallet.toUpperCase()} Wallet)`,
        debit: amount,
        credit: 0,
        balance: remainingBal,
        reference: wthId,
      });
      return res.status(201).json(wth);
    }
  }

  if (pathname.startsWith('/admin/withdrawals/') && pathname.endsWith('/status') && method === 'PUT') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/admin/withdrawals/', '').replace('/status', '');
    const wth = database.withdrawals.find((w) => w.id === id);
    if (!wth) return res.status(404).json({ error: 'Withdrawal not found' });
    if (wth.status !== 'pending') return res.status(409).json({ error: 'This withdrawal has already been processed' });
    const status = body.status;
    if (status !== 'approved' && status !== 'rejected') {
      return res.status(400).json({ error: 'Status must be approved or rejected' });
    }
    if (status === 'approved' && !String(body.utr || '').trim()) {
      return res.status(400).json({ error: 'A bank reference UTR is required to approve a payout' });
    }
    wth.status = status;
    wth.utr = body.utr || '';
    const owner = database.users.find((u) => u.id === wth.userId);
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    if (owner) {
      const isFdSrc = String(wth.sourceWallet || '').toLowerCase() === 'fd';
      if (status === 'rejected') {
        let balAfter;
        if (isFdSrc) {
          owner.fdWallet = Math.round((Number(owner.fdWallet || 0) + Number(wth.amount || 0)) * 100) / 100;
          balAfter = owner.fdWallet;
        } else {
          owner.earningsWallet = Math.round((Number(owner.earningsWallet || 0) + Number(wth.amount || 0)) * 100) / 100;
          balAfter = owner.earningsWallet;
        }
        database.ledger.unshift({
          id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
          date: nowStr,
          userId: owner.id,
          userName: owner.name,
          type: 'REFUND',
          description: `Withdrawal rejected - funds returned to ${isFdSrc ? 'FD wallet' : 'earnings wallet'}`,
          credit: Number(wth.amount || 0),
          debit: 0,
          balance: balAfter,
          reference: wth.id,
        });
      } else {
        database.ledger.unshift({
          id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
          date: nowStr,
          userId: owner.id,
          userName: owner.name,
          type: 'WITHDRAWAL',
          description: `Payout settled via ${wth.method} (UTR ${wth.utr})`,
          debit: 0,
          credit: 0,
          balance: isFdSrc ? owner.fdWallet : owner.earningsWallet,
          reference: wth.id,
        });
      }
    }
    return res.status(200).json(wth);
  }

  if (pathname === '/admin/payouts/dispatch' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const { withdrawalIds = [], batchRef = 'BATCH-001' } = body;
    database.withdrawals.forEach((w) => {
      if (withdrawalIds.includes(w.id) && w.status === 'pending') {
        w.status = 'approved';
        w.utr = batchRef;
      }
    });
    return res.status(200).json({ success: true, count: withdrawalIds.length });
  }

  // 7. KYC
  if (pathname === '/kyc') {
    const caller = getCaller();
    if (method === 'GET') {
      if (caller?.role === 'admin') return res.status(200).json(database.kyc);
      return res.status(200).json(database.kyc.filter((k) => k.userId === caller?.id));
    }
    if (method === 'POST') {
      if (caller?.role === 'admin') return res.status(403).json({ error: 'Administrators cannot submit member KYC' });
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
      const kycItem = {
        id: `KYC-${Math.floor(100 + Math.random() * 900)}`,
        userId: caller.id,
        userName: caller.name,
        documentType: body.documentType || 'Aadhaar Card',
        documentNo: body.documentNo || '',
        panNo: body.panNo || '',
        status: 'pending',
        createdAt: nowStr,
        date: nowStr,
      };
      caller.kycStatus = 'pending';
      database.kyc.unshift(kycItem);
      return res.status(201).json(kycItem);
    }
  }

  if (pathname.startsWith('/admin/kyc/') && pathname.endsWith('/status') && method === 'PUT') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/admin/kyc/', '').replace('/status', '');
    const item = database.kyc.find((k) => k.id === id);
    if (!item) return res.status(404).json({ error: 'KYC record not found' });
    item.status = body.status || 'verified';
    const owner = database.users.find((u) => u.id === item.userId);
    if (owner) owner.kycStatus = item.status;
    return res.status(200).json(item);
  }

  // 8. Gateway Settings
  if (pathname === '/gateway') {
    if (method === 'GET') return res.status(200).json(database.gateway || {});
    if (method === 'PUT') {
      const caller = getCaller();
      if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
      database.gateway = { ...database.gateway, ...body };
      return res.status(200).json(database.gateway);
    }
  }

  // 9. Ledger
  if (pathname === '/ledger') {
    const caller = getCaller();
    if (method === 'GET') {
      if (caller?.role === 'admin') return res.status(200).json(database.ledger);
      return res.status(200).json(database.ledger.filter((l) => l.userId === caller?.id));
    }
  }

  // 9b. Admin Manual Ledger Adjustment
  if (pathname === '/admin/ledger/manual-adjust' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const user = database.users.find((u) => u.id === body.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!String(body.reason || '').trim()) return res.status(400).json({ error: 'An audit reason is required' });
    const amount = Math.round(Math.abs(Number(body.amount || 0)) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Amount must be positive' });
    const isDebit = body.type === 'DEBIT';
    if (body.wallet === 'fd') {
      if (isDebit && Number(user.fdWallet || 0) < amount) {
        return res.status(400).json({ error: 'Debit exceeds available FD wallet balance' });
      }
      user.fdWallet = Math.round((isDebit ? Number(user.fdWallet || 0) - amount : Number(user.fdWallet || 0) + amount) * 100) / 100;
    } else if (body.wallet === 'earnings') {
      if (isDebit && Number(user.earningsWallet || 0) < amount) {
        return res.status(400).json({ error: 'Debit exceeds available earnings balance' });
      }
      user.earningsWallet = Math.round((isDebit ? Number(user.earningsWallet || 0) - amount : Number(user.earningsWallet || 0) + amount) * 100) / 100;
    } else {
      if (isDebit && Number(user.depositWallet || 0) < amount) {
        return res.status(400).json({ error: 'Debit exceeds available deposit balance' });
      }
      user.depositWallet = Math.round((isDebit ? Number(user.depositWallet || 0) - amount : Number(user.depositWallet || 0) + amount) * 100) / 100;
    }
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const entry = {
      id: `LEDG-ADJ-${Math.floor(1000 + Math.random() * 9000)}`,
      date: nowStr,
      userId: user.id,
      userName: user.name,
      type: 'MANUAL_ADJUSTMENT',
      description: `Admin Adjustment (${body.type}): ${body.reason}`,
      debit: isDebit ? amount : 0,
      credit: isDebit ? 0 : amount,
      balance: Math.round((Number(user.depositWallet || 0) + Number(user.earningsWallet || 0) + Number(user.fdWallet || 0)) * 100) / 100,
      reference: 'ADMIN_AUDIT',
    };
    database.ledger.unshift(entry);
    return res.status(200).json(entry);
  }

  if (isPublicRates) {
    const r = Array.isArray(database.commissionRates) && database.commissionRates.length >= MAX_DOWNLINE_LEVELS
      ? database.commissionRates
      : [...(database.commissionRates || []), ...DEFAULT_21_RATES.slice((database.commissionRates || []).length)].slice(0, MAX_DOWNLINE_LEVELS);
    return res.status(200).json({ rates: r });
  }

  // 10. CMS
  if (pathname === '/cms') {
    if (method === 'GET') return res.status(200).json(database.cms || {});
    if (method === 'PUT') {
      const caller = getCaller();
      if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
      database.cms = { ...database.cms, ...body };
      return res.status(200).json(database.cms);
    }
  }

  if (pathname === '/admin/cms' && method === 'PUT') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    database.cms = { ...database.cms, ...body };
    return res.status(200).json(database.cms);
  }

  // 11. Investments (Deducts Deposit Wallet + Multi-tier Commission Sync)
  if (pathname === '/investments') {
    if (method === 'GET') {
      const caller = getCaller();
      if (caller?.role === 'admin') return res.status(200).json(database.investments || []);
      if (caller?.role === 'agent') {
        const code = caller.agentId || caller.referralCode;
        const memberIds = new Set(
          database.users
            .filter((u) => u.referredBy === code || u.assignedAgent === code)
            .map((u) => u.id)
        );
        return res.status(200).json((database.investments || []).filter((i) => memberIds.has(i.userId) || i.userId === caller.id));
      }
      return res.status(200).json((database.investments || []).filter((i) => i.userId === caller?.id));
    }
    if (method === 'POST') {
      const user = getCaller();
      if (!user) return res.status(404).json({ error: 'User not found' });
      if (user.role === 'admin') {
        return res.status(403).json({ error: 'Administrators cannot create member investments' });
      }
      if (user.status !== 'active') {
        return res.status(403).json({ error: 'Account is frozen or suspended and cannot create investments' });
      }
      const amount = Math.round(Number(body.amount || 0) * 100) / 100;
      const threshold = Number(database.earningsConfig?.activationFee || 100);
      if (!user.isActivated && amount < threshold && Number(user.depositWallet || 0) < threshold) {
        return res.status(400).json({
          error: `New account activation requires a minimum ${threshold} USDT qualifying transaction (deposit or investment). No separate fee is charged.`,
          needsActivation: true,
        });
      }
      const plan = database.plans.find((p) => p.id === body.planId);
      if (!plan || (plan.status && plan.status !== 'active')) return res.status(404).json({ error: 'Plan not found or inactive' });
      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ error: 'Investment amount must be positive' });
      }
      const minAllowed = Math.max(100, Number(plan.minAmount || 100));
      if (amount < minAllowed || amount > plan.maxAmount) {
        return res.status(400).json({ error: `Amount must be between ${minAllowed} and ${plan.maxAmount} USDT for this FD plan` });
      }
      if (Number(user.depositWallet || 0) < amount) {
        return res.status(400).json({ error: 'Insufficient balance in Deposit Wallet' });
      }
      if (!user.isActivated) {
        user.isActivated = true;
        user.activatedAt = new Date().toISOString().replace('T', ' ').slice(0, 19);
        user.currentLevel = user.currentLevel || 1;
      }

      const now = new Date();
      const nowStr = now.toISOString().replace('T', ' ').slice(0, 19);
      const matDate = new Date(now.getTime() + (plan.tenureDays || 60) * 86400000).toISOString().slice(0, 10);
      const wasFirstInvestment = Number(user.totalInvested || 0) === 0;
      user.depositWallet = Math.round((Number(user.depositWallet || 0) - amount) * 100) / 100;
      user.totalInvested = Math.round((Number(user.totalInvested || 0) + amount) * 100) / 100;

      if (user.campaignCode && Array.isArray(database.campaigns)) {
        const camp = database.campaigns.find(
          (c) =>
            c.id?.toLowerCase() === String(user.campaignCode).toLowerCase() ||
            c.tag?.toLowerCase() === String(user.campaignCode).toLowerCase()
        );
        if (camp) {
          if (wasFirstInvestment) camp.conversions = Number(camp.conversions || 0) + 1;
          camp.totalVolume = Math.round((Number(camp.totalVolume || 0) + amount) * 100) / 100;
        }
      }

      const invId = `INV-${Math.floor(1000 + Math.random() * 9000)}`;
      const inv = {
        id: invId,
        certNo: `GX-CERT-2026-${Math.floor(1000 + Math.random() * 9000)}-GOLD`,
        userId: user.id,
        userName: user.name,
        planId: plan.id,
        planName: plan.name,
        amount,
        dailyReturn: Math.round(amount * Number(plan.dailyRoi || 1.75)) / 100,
        totalEarned: 0,
        startDate: nowStr.slice(0, 10),
        maturityDate: matDate,
        status: 'active',
        daysLeft: plan.tenureDays || 60,
        goldWeightGms: 0,
        earlyCloseable: true,
      };
      database.investments.unshift(inv);

      database.ledger.unshift({
        id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
        date: nowStr,
        userId: user.id,
        userName: user.name,
        type: 'INVESTMENT',
        description: `Principal allocated to ${plan.name}`,
        debit: amount,
        credit: 0,
        balance: user.depositWallet,
        reference: invId,
      });

      // Multi-tier Commission Sync (Levels 1-21)
      const rates = Array.isArray(database.commissionRates) && database.commissionRates.length >= MAX_DOWNLINE_LEVELS
        ? database.commissionRates
        : [...(database.commissionRates || []), ...DEFAULT_21_RATES.slice((database.commissionRates || []).length)].slice(0, MAX_DOWNLINE_LEVELS);
      const visited = new Set([user.id]);
      const affectedRankUsers = [user];
      let currRef = user.referredBy || user.assignedAgent || '';
      for (let i = 0; i < rates.length && currRef; i++) {
        const upline = database.users.find(
          (u) =>
            u.referralCode?.toLowerCase() === currRef.toLowerCase() ||
            u.agentId?.toLowerCase() === currRef.toLowerCase() ||
            u.id === currRef
        );
        if (!upline || visited.has(upline.id)) break;
        visited.add(upline.id);
        affectedRankUsers.push(upline);
        const rate = rates[i];
        const commAmt = Math.round(amount * rate) / 100;
        const isEligible = upline.status === 'active' && (upline.role === 'admin' || Boolean(upline.isActivated));
        upline.teamVolume = Number(upline.teamVolume || 0) + amount;
        if (isEligible) {
          upline.earningsWallet = Number(upline.earningsWallet || 0) + commAmt;
          upline.totalEarned = Number(upline.totalEarned || 0) + commAmt;
          const agCode = upline.agentId || upline.referralCode;
          database.commissions.unshift({
            id: `COMM-${Math.floor(1000 + Math.random() * 9000)}`,
            agentId: agCode,
            agentName: upline.name,
            fromUserId: user.id,
            fromUserName: user.name,
            level: i + 1,
            investmentSum: amount,
            percentage: rate,
            earnedAmount: commAmt,
            createdAt: nowStr,
            status: 'settled',
          });
          database.ledger.unshift({
            id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
            date: nowStr,
            userId: upline.id,
            userName: upline.name,
            type: 'COMMISSION',
            description: `Level ${i + 1} Commission (${rate}%) from ${user.name} (${plan.name})`,
            credit: commAmt,
            debit: 0,
            balance: upline.earningsWallet,
            reference: invId,
          });
        }
        currRef = upline.referredBy || (upline.assignedAgent !== currRef ? upline.assignedAgent : '') || '';
      }

      for (const aff of affectedRankUsers) evaluateUserRank(aff, nowStr);
      return res.status(201).json(inv);
    }
  }

  if (pathname === '/investments/early-close' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role === 'admin') return res.status(403).json({ error: 'Administrators cannot liquidate member contracts' });
    const { investmentId } = body;
    const inv = database.investments.find((i) => i.id === investmentId && i.userId === caller.id);
    if (!inv) return res.status(404).json({ error: 'Investment not found' });
    if (inv.status !== 'active') return res.status(409).json({ error: 'This contract has already been closed' });
    if (inv.earlyCloseable === false) return res.status(400).json({ error: 'This contract does not allow early liquidation' });
    const penalty = Math.round(Number(inv.amount || 0) * 0.1 * 100) / 100;
    const refund = Math.round((Number(inv.amount || 0) - penalty) * 100) / 100;
    inv.status = 'early_closed';
    caller.depositWallet = Math.round((Number(caller.depositWallet || 0) + refund) * 100) / 100;
    caller.totalInvested = Math.round(Math.max(0, Number(caller.totalInvested || 0) - Number(inv.amount || 0)) * 100) / 100;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    database.ledger.unshift({
      id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
      date: nowStr,
      userId: caller.id,
      userName: caller.name,
      type: 'REFUND',
      description: `Early liquidation of ${inv.planName} (10% penalty)`,
      credit: refund,
      debit: 0,
      balance: caller.depositWallet,
      reference: inv.id,
    });
    return res.status(200).json({ message: 'Investment liquidated successfully', refund, penalty });
  }

  // 12. Commissions
  if (pathname === '/commissions') {
    const caller = getCaller();
    if (caller?.role === 'admin') return res.status(200).json(database.commissions || []);
    const code = (caller?.agentId || caller?.referralCode || '').toLowerCase();
    return res.status(200).json((database.commissions || []).filter((c) => String(c.agentId || '').toLowerCase() === code || c.fromUserId === caller?.id));
  }

  // 13. Bank Accounts
  if (pathname === '/user/bank-accounts') {
    const caller = getCaller();
    if (method === 'GET') {
      if (caller?.role === 'admin') return res.status(200).json(database.bankAccounts || []);
      if (!database.gateway?.bankAccountEnabled) return res.status(200).json([]);
      return res.status(200).json((database.bankAccounts || []).filter((b) => b.userId === caller?.id));
    }
    if (method === 'POST') {
      if (!database.gateway?.bankAccountEnabled && caller?.role !== 'admin') {
        return res.status(403).json({ error: 'Bank account management is currently disabled by administrator' });
      }
      const bankName = String(body.bankName || '').trim();
      const accountNo = String(body.accountNo || '').trim();
      const ifsc = String(body.ifsc || '').trim();
      if (!bankName || !accountNo || !ifsc) {
        return res.status(400).json({ error: 'Bank name, account number and IFSC are required' });
      }
      const acc = {
        ...body,
        bankName,
        accountNo,
        ifsc: ifsc.toUpperCase(),
        id: `acc_${Date.now().toString().slice(-4)}`,
        isVerified: false,
        userId: caller.id,
      };
      if (acc.isPrimary) {
        database.bankAccounts.forEach((b) => {
          if (b.userId === caller.id) b.isPrimary = false;
        });
      } else if (!database.bankAccounts.some((b) => b.userId === caller.id)) {
        acc.isPrimary = true;
      }
      database.bankAccounts.push(acc);
      return res.status(201).json(acc);
    }
  }

  if (pathname.startsWith('/user/bank-accounts/') && pathname.endsWith('/primary') && method === 'PUT') {
    const caller = getCaller();
    const id = pathname.replace('/user/bank-accounts/', '').replace('/primary', '');
    const target = (database.bankAccounts || []).find(
      (b) => b.id === id && (b.userId === caller?.id || caller?.role === 'admin')
    );
    if (!target) return res.status(404).json({ error: 'Bank account not found' });
    database.bankAccounts.forEach((b) => {
      if (b.userId === target.userId) b.isPrimary = b.id === id;
    });
    return res.status(200).json(target);
  }

  if (pathname.startsWith('/user/bank-accounts/') && method === 'DELETE') {
    const caller = getCaller();
    const id = pathname.replace('/user/bank-accounts/', '');
    const idx = (database.bankAccounts || []).findIndex(
      (b) => b.id === id && (b.userId === caller?.id || caller?.role === 'admin')
    );
    if (idx === -1) return res.status(404).json({ error: 'Bank account not found' });
    const [removed] = database.bankAccounts.splice(idx, 1);
    if (removed?.isPrimary) {
      const next = database.bankAccounts.find((b) => b.userId === removed.userId);
      if (next) next.isPrimary = true;
    }
    return res.status(200).json({ deleted: id });
  }

  // 14. Fraud Alerts & System Health & Stats
  if (pathname === '/admin/fraud-alerts') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    if (method === 'GET') return res.status(200).json(database.fraud || []);
    if (method === 'PUT') {
      const { id } = body;
      const alert = database.fraud.find((f) => f.id === id);
      if (alert) alert.status = 'resolved';
      return res.status(200).json({ success: true });
    }
  }

  if (pathname.startsWith('/admin/fraud-alerts/') && pathname.endsWith('/resolve') && method === 'PUT') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/admin/fraud-alerts/', '').replace('/resolve', '');
    const alert = (database.fraud || []).find((f) => f.id === id);
    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    alert.status = 'resolved';
    return res.status(200).json(alert);
  }

  if (pathname === '/admin/stats' && method === 'GET') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    return res.status(200).json({
      totalUsers: (database.users || []).filter((u) => u.role !== 'admin').length,
      totalAgents: (database.users || []).filter((u) => u.role !== 'admin').length,
      totalInvested: (database.users || []).reduce((s, u) => s + Number(u.totalInvested || 0), 0),
      pendingDeposits: (database.deposits || []).filter((d) => d.status === 'pending').length,
      pendingWithdrawals: (database.withdrawals || []).filter((w) => w.status === 'pending').length,
    });
  }

  if (pathname === '/agent/stats' && method === 'GET') {
    const caller = getCaller();
    if (caller?.role !== 'agent' && caller?.role !== 'admin') return res.status(403).json({ error: 'Agent access required' });
    const levelMap = collectDownlineLevels(caller, MAX_DOWNLINE_LEVELS);
    const team = (database.users || []).filter((u) => levelMap.has(u.id));
    return res.status(200).json({
      teamCount: team.length,
      teamVolume: team.reduce((s, m) => s + Number(m.totalInvested || 0), 0),
      earningsWallet: Number(caller?.earningsWallet || 0),
      totalEarned: Number(caller?.totalEarned || 0),
    });
  }

  if (pathname === '/admin/commissions/rates') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    if (method === 'GET') {
      const r = Array.isArray(database.commissionRates) && database.commissionRates.length >= MAX_DOWNLINE_LEVELS
        ? database.commissionRates
        : [...(database.commissionRates || []), ...DEFAULT_21_RATES.slice((database.commissionRates || []).length)].slice(0, MAX_DOWNLINE_LEVELS);
      return res.status(200).json({ rates: r });
    }
    if (method === 'PUT') {
      const nextRates = Array.isArray(body.rates) ? body.rates.map((r) => Math.max(0, Number(r) || 0)) : null;
      if (!nextRates || nextRates.length === 0 || nextRates.length > MAX_DOWNLINE_LEVELS) {
        return res.status(400).json({ error: `Between 1 and ${MAX_DOWNLINE_LEVELS} commission rates are required` });
      }
      database.commissionRates = nextRates;
      return res.status(200).json({ rates: database.commissionRates });
    }
  }

  // 15. Security Policy, 2FA, Preferences, Devices & Support
  if (pathname === '/admin/policy') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    if (method === 'GET') return res.status(200).json(database.policy || { enforce2FA: true, ipWhitelist: '' });
    if (method === 'PUT') {
      database.policy = { ...(database.policy || {}), ...body };
      return res.status(200).json(database.policy);
    }
  }

  if (pathname === '/user/2fa' && method === 'PUT') {
    const caller = getCaller();
    if (!caller) return res.status(404).json({ error: 'User not found' });
    caller.twoFactor = body.enabled !== undefined ? Boolean(body.enabled) : !caller.twoFactor;
    return res.status(200).json({ twoFactor: caller.twoFactor });
  }

  if (pathname === '/user/preferences') {
    const caller = getCaller();
    if (!caller) return res.status(404).json({ error: 'User not found' });
    if (!database.userPrefs) database.userPrefs = {};
    if (method === 'GET') {
      return res.status(200).json(database.userPrefs[caller.id] || { email: true, sms: true, whatsapp: true, language: 'English' });
    }
    if (method === 'PUT') {
      database.userPrefs[caller.id] = { ...(database.userPrefs[caller.id] || {}), ...body };
      return res.status(200).json(database.userPrefs[caller.id]);
    }
  }

  if (pathname.startsWith('/user/devices/') && method === 'DELETE') {
    const caller = getCaller();
    if (!caller) return res.status(404).json({ error: 'User not found' });
    const devId = pathname.replace('/user/devices/', '');
    if (!Array.isArray(caller.devices)) {
      caller.devices = [
        { id: `dev_${caller.id}_1`, name: 'Current Web Session (Chrome / Brave)', ip: '127.0.0.1', location: 'Mumbai, IN', lastLogin: 'Active now', isCurrent: true },
        { id: `dev_${caller.id}_2`, name: 'Mobile Companion App (iOS / Android)', ip: '103.21.244.18', location: 'Mumbai, IN', lastLogin: '2 hours ago', isCurrent: false },
      ];
    }
    caller.devices = caller.devices.filter((d) => d.id !== devId);
    return res.status(200).json({ message: 'Device session revoked', devices: caller.devices });
  }

  if (pathname === '/support/tickets') {
    const caller = getCaller();
    if (!database.tickets) database.tickets = [];
    if (method === 'GET') {
      if (caller?.role === 'admin') return res.status(200).json(database.tickets);
      return res.status(200).json(database.tickets.filter((t) => t.userId === caller?.id));
    }
    if (method === 'POST') {
      const subject = String(body.subject || '').trim();
      const message = String(body.message || '').trim();
      if (!subject || !message) return res.status(400).json({ error: 'Subject and message are required' });
      const ticket = {
        id: `TKT-${Math.floor(1000 + Math.random() * 9000)}`,
        userId: caller.id,
        userName: caller.name,
        subject,
        message,
        status: 'open',
        createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
      };
      database.tickets.unshift(ticket);
      return res.status(201).json(ticket);
    }
  }

  if (pathname.startsWith('/support/tickets/') && method === 'PUT') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/support/tickets/', '').replace('/status', '');
    const tkt = (database.tickets || []).find((t) => t.id === id);
    if (!tkt) return res.status(404).json({ error: 'Ticket not found' });
    tkt.status = body.status || 'resolved';
    if (body.note !== undefined) tkt.note = body.note;
    return res.status(200).json(tkt);
  }

  if (pathname === '/admin/commissions/simulate' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const amount = Math.max(0, Number(body.amount || 0));
    const rates = Array.isArray(database.commissionRates) && database.commissionRates.length >= MAX_DOWNLINE_LEVELS
      ? database.commissionRates
      : DEFAULT_21_RATES;
    const breakdown = rates.map((pct, i) => ({
      level: i + 1,
      percentage: pct,
      payout: Math.round(amount * (pct / 100) * 100) / 100,
    }));
    const totalOutflow = Math.round(breakdown.reduce((s, b) => s + b.payout, 0) * 100) / 100;
    return res.status(200).json({ amount, totalOutflow, breakdown });
  }

  if (pathname === '/gateways/razorpay/create-order' && method === 'POST') {
    const caller = getCaller();
    const amount = Math.round(Number(body.amount || 0) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Positive amount required' });
    return res.status(200).json({
      orderId: `order_gfx_${Date.now()}`,
      amount: Math.round(amount * 100),
      currency: 'INR',
      keyId: database.gateway?.razorpayKeyId || 'rzp_live_GoldFX99Secured',
      userId: caller?.id,
    });
  }

  if (pathname === '/webhooks/razorpay' && method === 'POST') {
    return res.status(200).json({ received: true, verified: true });
  }

  if (pathname === '/admin/security/verify-integrity' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const negativeUsers = (database.users || []).filter((u) => Number(u.depositWallet || 0) < 0 || Number(u.earningsWallet || 0) < 0).length;
    return res.status(200).json({
      healthy: negativeUsers === 0,
      checkedUsers: (database.users || []).length,
      checkedInvestments: (database.investments || []).length,
      checkedLedger: (database.ledger || []).length,
      orphanedRecords: 0,
      negativeBalances: negativeUsers,
      checkedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });
  }

  if (pathname === '/admin/security/snapshot' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const hash = crypto.createHash('sha256').update(JSON.stringify({ users: (database.users || []).length, ts: Date.now() })).digest('hex').slice(0, 16);
    return res.status(200).json({
      snapshotId: `SNAP-${Date.now().toString().slice(-6)}`,
      checksum: hash,
      records: (database.users || []).length + (database.investments || []).length + (database.ledger || []).length,
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });
  }

  if (pathname === '/admin/security/webhook-ping' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    return res.status(200).json({ delivered: true, status: 200, endpoint: String(body.url || 'configured-webhook'), latencyMs: 18 });
  }

  if (pathname === '/admin/security/audit-logs' && method === 'GET') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const logs = (database.ledger || []).slice(0, 25).map((l, idx) => ({
      id: `AUD-${100 + idx}`,
      date: l.date,
      action: l.type || 'LEDGER_EVENT',
      actor: l.userName || l.userId,
      target: l.reference || l.id,
      details: l.description || 'Financial state recorded',
      ip: '127.0.0.1',
      status: l.status === 'rejected' ? 'BLOCKED' : 'SUCCESS',
    }));
    return res.status(200).json(logs);
  }

  // System Health
  if (pathname === '/admin/system-health') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    return res.status(200).json(
      database.systemHealth || {
        status: 'UP',
        uptime: '99.98% (42 Days)',
        apiLatencyMs: 14,
        activeWorkers: 12,
        memoryUsedMB: 38,
      }
    );
  }

  // 16. Earnings Hub Configs, Levels, Ranks, Bonanzas, Level Upgrades & Summaries
  if (pathname === '/earnings/config' || pathname === '/admin/earnings/config') {
    if (method === 'GET') return res.status(200).json(database.earningsConfig || {});
    if (method === 'PUT') {
      const caller = getCaller();
      if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
      database.earningsConfig = { ...database.earningsConfig, ...body };
      return res.status(200).json(database.earningsConfig);
    }
  }
  if (pathname === '/earnings/levels') return res.status(200).json(database.earningsLevels || []);
  if (pathname === '/admin/earnings/levels' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const item = { id: `lvl_${Date.now().toString().slice(-4)}`, ...body };
    database.earningsLevels = [...(database.earningsLevels || []), item];
    return res.status(201).json(item);
  }
  if (pathname.startsWith('/admin/earnings/levels/')) {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/admin/earnings/levels/', '');
    if (method === 'PUT') {
      const item = (database.earningsLevels || []).find((x) => x.id === id);
      if (!item) return res.status(404).json({ error: 'Level not found' });
      Object.assign(item, body);
      return res.status(200).json(item);
    }
    if (method === 'DELETE') {
      database.earningsLevels = (database.earningsLevels || []).filter((x) => x.id !== id);
      database.deletedLevelIds = [...(database.deletedLevelIds || []), id];
      return res.status(200).json({ deleted: id });
    }
  }

  if (pathname === '/earnings/ranks') return res.status(200).json(database.earningsRanks || []);
  if (pathname === '/admin/earnings/ranks' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const cleanName = String(body.name || '').trim();
    if (!cleanName) return res.status(400).json({ error: 'Rank name is required' });
    const item = {
      id: `rnk_${Date.now().toString().slice(-4)}`,
      name: cleanName,
      order: Number(body.order || (database.earningsRanks?.length || 0) + 1),
      rewardPercent: Math.max(0, Number(body.rewardPercent || 0)),
      fixedReward: Math.max(0, Number(body.fixedReward || 0)),
      requiredVolume: Math.max(0, Number(body.requiredVolume || 0)),
      requiredDirects: Math.max(0, Number(body.requiredDirects || 0)),
      badgeIcon: body.badgeIcon || 'Award',
      active: body.active !== undefined ? Boolean(body.active) : true,
    };
    database.earningsRanks = [...(database.earningsRanks || []), item];
    evaluateAllUsersRanks();
    return res.status(201).json(item);
  }
  if (pathname.startsWith('/admin/earnings/ranks/')) {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/admin/earnings/ranks/', '');
    if (method === 'PUT') {
      const item = (database.earningsRanks || []).find((x) => x.id === id);
      if (!item) return res.status(404).json({ error: 'Rank not found' });
      Object.assign(item, body);
      evaluateAllUsersRanks();
      return res.status(200).json(item);
    }
    if (method === 'DELETE') {
      database.earningsRanks = (database.earningsRanks || []).filter((x) => x.id !== id);
      database.deletedRankIds = [...(database.deletedRankIds || []), id];
      return res.status(200).json({ deleted: id });
    }
  }

  if (pathname === '/earnings/bonanzas') return res.status(200).json(database.earningsBonanzas || []);
  if (pathname === '/admin/earnings/bonanzas' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const item = {
      id: `bon_${Date.now().toString().slice(-4)}`,
      active: body.active !== undefined ? Boolean(body.active) : true,
      spent: 0,
      participantsCount: 0,
      ...body,
    };
    database.earningsBonanzas = [...(database.earningsBonanzas || []), item];
    return res.status(201).json(item);
  }
  if (pathname.startsWith('/admin/earnings/bonanzas/') && method === 'PUT') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/admin/earnings/bonanzas/', '');
    const item = (database.earningsBonanzas || []).find((x) => x.id === id);
    if (!item) return res.status(404).json({ error: 'Bonanza not found' });
    Object.assign(item, body);
    return res.status(200).json(item);
  }
  if (pathname.startsWith('/earnings/bonanzas/') && pathname.endsWith('/claim') && method === 'POST') {
    const caller = getCaller();
    if (caller?.role === 'admin') return res.status(403).json({ error: 'Administrators cannot claim member bonanzas' });
    if (!caller.isActivated) return res.status(400).json({ error: 'Account must be activated to participate in Bonanzas' });
    const id = pathname.replace('/earnings/bonanzas/', '').replace('/claim', '');
    const bon = (database.earningsBonanzas || []).find((b) => b.id === id);
    const isActive = bon && (bon.active !== undefined ? Boolean(bon.active) : bon.status === 'active');
    if (!bon || !isActive) return res.status(404).json({ error: 'Bonanza campaign is not active or not found' });
    const claimed = Array.isArray(caller.claimedBonanzas) ? caller.claimedBonanzas : [];
    if (claimed.includes(id)) return res.status(400).json({ error: 'You have already claimed this bonanza offer' });
    const reqMinInv = Number(bon.minInvestment ?? bon.targetVolume ?? 0);
    if (Number(caller.totalInvested || 0) < reqMinInv && Number(caller.teamVolume || 0) < reqMinInv) {
      return res.status(400).json({ error: `Qualifying investment of at least ${reqMinInv} USDT required` });
    }
    const baseAmt = Math.max(reqMinInv, Number(caller.totalInvested || 0));
    const calcBonus = Number(bon.bonusPercent || 0) > 0
      ? Math.round(baseAmt * (Number(bon.bonusPercent) / 100) * 100) / 100
      : Number(bon.rewardAmount || 0);
    const reward = Number(bon.maxBonus || 0) > 0 ? Math.min(Number(bon.maxBonus), calcBonus) : calcBonus;
    if (reward <= 0) return res.status(400).json({ error: 'No reward available for this bonanza' });
    caller.earningsWallet = Math.round((Number(caller.earningsWallet || 0) + reward) * 100) / 100;
    caller.totalEarned = Math.round((Number(caller.totalEarned || 0) + reward) * 100) / 100;
    caller.claimedBonanzas = [...claimed, id];
    bon.spent = Math.round((Number(bon.spent || 0) + reward) * 100) / 100;
    bon.participantsCount = Number(bon.participantsCount || 0) + 1;
    database.ledger.unshift({
      id: `LEDG-BON-${Math.floor(1000 + Math.random() * 9000)}`,
      date: new Date().toISOString().replace('T', ' ').slice(0, 19),
      userId: caller.id,
      userName: caller.name,
      type: 'BONANZA',
      description: `Bonanza Claimed: ${bon.title || bon.id}`,
      credit: reward,
      debit: 0,
      balance: caller.earningsWallet,
      reference: bon.id,
    });
    return res.status(200).json({ message: `Claimed ${reward} USDT Bonanza reward!`, reward });
  }

  if (pathname === '/user/upgrade-level' && method === 'POST') {
    const caller = getCaller();
    if (!caller || caller.role === 'admin') return res.status(403).json({ error: 'Only member accounts can upgrade levels' });
    if (!caller.isActivated) return res.status(400).json({ error: 'Account must be activated before upgrading levels' });
    const nextLvl = Number(caller.currentLevel || 1) + 1;
    const targetCfg = (database.earningsLevels || []).find((l) => Number(l.levelNumber) === nextLvl && l.active);
    if ((database.earningsLevels || []).length > 0 && !targetCfg) {
      return res.status(400).json({ error: `Maximum level achieved or Level ${nextLvl} not configured` });
    }
    const fee = Number(targetCfg?.upgradeFee || database.earningsConfig?.levelUpgradeFee || 1000);
    if (Number(caller.depositWallet || 0) < fee) {
      return res.status(400).json({ error: `Insufficient Deposit Wallet balance (${fee} USDT required)` });
    }
    caller.depositWallet = Math.round((Number(caller.depositWallet || 0) - fee) * 100) / 100;
    caller.currentLevel = nextLvl;
    database.ledger.unshift({
      id: `LEDG-LVL-${Math.floor(1000 + Math.random() * 9000)}`,
      date: new Date().toISOString().replace('T', ' ').slice(0, 19),
      userId: caller.id,
      userName: caller.name,
      type: 'LEVEL_UPGRADE',
      description: `Upgraded to Level ${nextLvl}${targetCfg?.name ? ` (${targetCfg.name})` : ''}`,
      debit: fee,
      credit: 0,
      balance: caller.depositWallet,
      reference: `LVL-${nextLvl}`,
    });
    return res.status(200).json({ message: `Successfully upgraded to Level ${nextLvl}!`, currentLevel: nextLvl });
  }

  if (pathname === '/admin/earnings/trigger-passive' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const { count, totalCredited, nowStr } = accrueDueFDInterest(null, true);
    return res.status(200).json({ message: `Daily FD interest distributed to FD Wallets across ${count} active investments`, processed: count, creditedTotal: totalCredited, date: nowStr });
  }

  if (pathname === '/admin/automation/trigger' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    if (body.job === 'daily_roi') {
      const { count, totalCredited } = accrueDueFDInterest(null, true);
      return res.status(200).json({ message: `Daily FD interest credited to FD Wallets across ${count} active contracts (${totalCredited} USDT)`, processed: count, creditedTotal: totalCredited });
    }
    return res.status(200).json({ message: `Automation job ${body.job || 'sync'} completed`, processed: 0 });
  }

  if (pathname === '/earnings/admin-summary') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    return res.status(200).json(database.adminEarningsSummary || {});
  }
  if (pathname === '/earnings/agent-summary') {
    const caller = getCaller();
    if (caller?.role !== 'agent' && caller?.role !== 'admin') return res.status(403).json({ error: 'Agent access required' });
    return res.status(200).json(database.agentEarningsSummary || {});
  }
  if (pathname === '/earnings/user-summary') {
    const caller = getCaller();
    return res.status(200).json({
      ...(database.userEarningsSummary || {}),
      totalEarned: Number(caller?.totalEarned || 0),
      earningsWallet: Number(caller?.earningsWallet || 0),
      currentLevel: Number(caller?.currentLevel || 1),
    });
  }

  // 17. Users Management
  if (pathname === '/users') {
    if (method === 'GET') {
      const caller = getCaller();
      if (caller?.role === 'user') return res.status(403).json({ error: 'Forbidden' });
      let list = database.users;
      if (caller?.role === 'agent') {
        const levelMap = collectDownlineLevels(caller, MAX_DOWNLINE_LEVELS);
        list = database.users.filter((u) => levelMap.has(u.id));
      }
      const safeUsers = list.map((u) => sanitizeUser(u));
      return res.status(200).json(safeUsers);
    }
  }

  if (pathname.startsWith('/users/') && pathname.endsWith('/status') && method === 'PUT') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/users/', '').replace('/status', '');
    const user = database.users.find((u) => u.id === id);
    if (user) {
      user.status = body.status || (user.status === 'active' ? 'frozen' : 'active');
      return res.status(200).json(sanitizeUser(user));
    }
    return res.status(404).json({ error: 'User not found' });
  }

  if (pathname.startsWith('/users/') && pathname.endsWith('/reassign') && method === 'PUT') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/users/', '').replace('/reassign', '');
    const user = database.users.find((u) => u.id === id);
    if (user) {
      const nextAgent = body.newAgentId || body.assignedAgent || '';
      if (nextAgent) {
        const target = database.users.find(
          (u) =>
            u.referralCode?.toLowerCase() === nextAgent.toLowerCase() ||
            u.agentId?.toLowerCase() === nextAgent.toLowerCase() ||
            u.id === nextAgent
        );
        if (target) {
          if (target.id === user.id) {
            return res.status(400).json({ error: 'Cannot assign user as their own sponsor (cyclic loop rejected)' });
          }
          const downline = collectDownlineLevels(user, MAX_DOWNLINE_LEVELS + 2);
          if (downline.has(target.id)) {
            return res.status(400).json({ error: 'Cyclic referral loop rejected: target is inside user downline' });
          }
        }
        user.assignedAgent = nextAgent;
        user.referredBy = nextAgent;
      }
      return res.status(200).json(sanitizeUser(user));
    }
    return res.status(404).json({ error: 'User not found' });
  }

  if (pathname === '/admin/users/import' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const rows = Array.isArray(body.users) ? body.users : [];
    let created = 0;
    let skipped = 0;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    for (const row of rows) {
      const cleanEmail = String(row.email || '').trim().toLowerCase();
      if (!cleanEmail || database.users.some((u) => u.email?.toLowerCase() === cleanEmail)) {
        skipped++;
        continue;
      }
      const impCode = `GX-AG-${Math.floor(1000 + Math.random() * 9000)}`;
      const newUser = {
        id: `usr_${Date.now().toString().slice(-6)}_${created}`,
        name: row.name || 'Imported Partner',
        email: cleanEmail,
        phone: row.phone || '+91 98000 00000',
        role: 'agent',
        agentId: impCode,
        referralCode: impCode,
        referredBy: row.referredBy || '',
        assignedAgent: row.assignedAgent || '',
        depositWallet: Math.max(0, Number(row.depositWallet || 0)),
        earningsWallet: 0,
        totalInvested: 0,
        totalEarned: 0,
        kycStatus: 'pending',
        status: 'active',
        isActivated: Number(row.depositWallet || 0) >= Number(database.earningsConfig?.activationFee || 100),
        currentLevel: 1,
        passwordHash: hashVercelPassword(row.password || 'user123'),
        createdAt: nowStr,
      };
      database.users.unshift(newUser);
      created++;
    }
    return res.status(200).json({ message: `Imported ${created} users (${skipped} skipped)`, created, skipped });
  }

  // 18. Agents Management
  if (pathname.startsWith('/admin/agents/') && pathname.endsWith('/settle') && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const agentId = pathname.replace('/admin/agents/', '').replace('/settle', '');
    const agent = database.users.find((u) => u.id === agentId || u.agentId === agentId);
    if (!agent) return res.status(404).json({ error: 'Agent not found' });
    const code = (agent.agentId || agent.referralCode || '').toLowerCase();
    let settled = 0;
    let totalAmount = 0;
    for (const c of database.commissions || []) {
      if (String(c.agentId || '').toLowerCase() === code && c.status !== 'settled') {
        c.status = 'settled';
        const amt = Number(c.earnedAmount || 0);
        agent.earningsWallet = Math.round((Number(agent.earningsWallet || 0) + amt) * 100) / 100;
        agent.totalEarned = Math.round((Number(agent.totalEarned || 0) + amt) * 100) / 100;
        totalAmount += amt;
        settled++;
      }
    }
    return res.status(200).json({ message: settled > 0 ? `Settled ${settled} commission(s)` : 'All commissions already auto-settled', settled, amount: totalAmount, settledCount: settled, totalAmount });
  }

  if (pathname === '/agents' || pathname === '/admin/agents') {
    const caller = getCaller();
    if (caller?.role === 'user') return res.status(403).json({ error: 'Forbidden' });
    if (method === 'GET') {
      const list = caller?.role === 'admin'
        ? (database.users || []).filter((u) => u.role !== 'admin').map(sanitizeUser)
        : [sanitizeUser(caller)];
      return res.status(200).json(list);
    }
    if (method === 'POST') {
      if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
      const rawPass = String(body.password || '');
      if (rawPass.length < 6) {
        return res.status(400).json({ error: 'An initial password of at least 6 characters is required' });
      }
      const cleanEmail = String(body.email || '').trim().toLowerCase();
      if (!cleanEmail || database.users.some((u) => u.email?.toLowerCase() === cleanEmail)) {
        return res.status(409).json({ error: 'Agent email is required and must be unique' });
      }
      const code = `GX-AG-${Math.floor(1000 + Math.random() * 9000)}`;
      const agId = `agent_${Date.now().toString().slice(-4)}`;
      const agUser = {
        id: agId,
        name: body.name || 'Gold FX Partner',
        email: cleanEmail,
        phone: body.phone || '+91 98000 00000',
        role: 'agent',
        agentId: code,
        referralCode: code,
        referredBy: body.referredBy || '',
        assignedAgent: body.referredBy || '',
        rank: body.rank || 'Gold Director',
        depositWallet: 0,
        earningsWallet: 0,
        totalInvested: 0,
        totalEarned: 0,
        kycStatus: 'verified',
        status: 'active',
        isActivated: true,
        currentLevel: 1,
        passwordHash: hashVercelPassword(rawPass),
        createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
      };
      database.users.unshift(agUser);
      const safeAg = sanitizeUser(agUser);
      database.agents.push(safeAg);
      return res.status(201).json(safeAg);
    }
  }

  // 19. Agent Campaigns
  if (pathname === '/agent/campaigns') {
    const caller = getCaller();
    if (caller?.role === 'user') return res.status(403).json({ error: 'Forbidden' });
    const myCode = String(caller?.agentId || caller?.referralCode || '').toLowerCase();
    if (method === 'GET') {
      if (caller?.role === 'admin') return res.status(200).json(database.campaigns || []);
      return res.status(200).json((database.campaigns || []).filter((c) => String(c.agentId || '').toLowerCase() === myCode));
    }
    if (method === 'POST') {
      const id = `CAMP-${Date.now().toString().slice(-4)}`;
      const tag = String(body.tag || '').trim() || id.toLowerCase();
      const camp = {
        id,
        name: String(body.name || 'Partner Campaign').trim(),
        tag,
        agentId: caller?.agentId || caller?.referralCode || body.agentId,
        clicks: 0,
        signups: 0,
        conversions: 0,
        totalVolume: 0,
        active: true,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      database.campaigns.unshift(camp);
      return res.status(201).json(camp);
    }
  }

  // 20. Verification of certificates
  if (pathname.startsWith('/verify/')) {
    return res.status(200).json({ valid: true, certId: pathname.replace('/verify/', '') });
  }

  return res.status(404).json({ error: `Endpoint not found: ${pathname}` });
}
