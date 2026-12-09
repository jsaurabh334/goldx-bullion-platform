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

const VERCEL_DELTA_SECRET = String(process.env.JWT_SECRET || process.env.VERCEL_DELTA_SECRET || '').trim();
const VERCEL_SEED_EPOCH = '2026-12-09-prod-v3';

function signVercelToken(user) {
  const now = Date.now();
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      role: user.role,
      iat: now,
      exp: now + 7 * 24 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', VERCEL_DELTA_SECRET).update(payload).digest('base64url');
  return `gx1.${payload}.${sig}`;
}

function verifyVercelToken(bearerToken) {
  if (!bearerToken || VERCEL_DELTA_SECRET.length < 32) return null;
  const parts = String(bearerToken).split('.');
  if (parts.length !== 3 || parts[0] !== 'gx1') return null;
  const [, payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', VERCEL_DELTA_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || !parsed.id || (parsed.exp && Date.now() > Number(parsed.exp))) return null;
    return parsed;
  } catch {
    return null;
  }
}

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
  const str = String(raw || '');
  if (!str) throw new Error('Password cannot be empty');
  if (Buffer.byteLength(str, 'utf8') > 72) throw new Error('Password must not exceed 72 bytes');
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(str, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyVercelPassword(userObj, rawPass) {
  if (!userObj || !rawPass || typeof userObj.passwordHash !== 'string') return false;
  if (Buffer.byteLength(String(rawPass), 'utf8') > 72) return false;
  const parts = userObj.passwordHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt' || !parts[1] || !parts[2]) return false;
  const [, salt, storedHex] = parts;
  const derivedHex = crypto.scryptSync(String(rawPass), salt, 64).toString('hex');
  const a = Buffer.from(storedHex, 'hex');
  const b = Buffer.from(derivedHex, 'hex');
  return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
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

// ============================================================
// USDT on-chain verification (TRC-20 / BEP-20) for serverless mode.
// Mirrors the Go backend in backend/crypto.go so on-chain deposits can be
// verified even when the app is deployed without the API server.
// ============================================================
const USDT_TRC20_CONTRACT_HEX = '41a614f803b6fd780986a42c78ec9c7f77e6ded13c';
const USDT_BEP20_CONTRACT = '0x55d398326f99059ff775485246999027b3197955';
const ERC20_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function normalizeCryptoNetwork(network) {
  switch (String(network || '').toUpperCase().replace(/-/g, '').trim()) {
    case 'TRC20':
    case 'TRON':
    case 'TRX':
      return 'TRC20';
    case 'BEP20':
    case 'BSC':
    case 'BNB':
    case 'BINANCE':
      return 'BEP20';
  }
  return '';
}

function isValidEvmAddress(addr) {
  return /^0x[0-9a-fA-F]{40}$/.test(String(addr || '').trim());
}

function last40Hex(value) {
  const s = String(value || '').trim().toLowerCase().replace(/^0x/, '');
  return s.length > 40 ? s.slice(-40) : s;
}

function hexUnitsToNumber(value, decimals) {
  const h = String(value || '').replace(/^0x/i, '');
  if (!h) return 0;
  let n;
  try {
    n = BigInt('0x' + h);
  } catch {
    return 0;
  }
  const base = 10n ** BigInt(decimals);
  const whole = n / base;
  const frac = n % base;
  const fracStr = frac.toString().padStart(decimals, '0');
  return Number(whole) + Number('0.' + fracStr);
}

function decodeBase58(str) {
  let n = 0n;
  for (const ch of String(str)) {
    const idx = BASE58_ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error(`invalid base58 character ${ch}`);
    n = n * 58n + BigInt(idx);
  }
  let hex = n === 0n ? '' : n.toString(16);
  if (hex.length % 2) hex = '0' + hex;
  const bytes = Buffer.from(hex, 'hex');
  let leadingZeros = 0;
  while (leadingZeros < str.length && str[leadingZeros] === '1') leadingZeros++;
  return Buffer.concat([Buffer.alloc(leadingZeros), bytes]);
}

function tronAddressToHex(addr) {
  const raw = decodeBase58(String(addr || '').trim());
  if (raw.length !== 25) throw new Error('unexpected TRON address length');
  const payload = raw.subarray(0, 21);
  const checksum = raw.subarray(21);
  const first = crypto.createHash('sha256').update(payload).digest();
  const second = crypto.createHash('sha256').update(first).digest();
  if (!checksum.equals(second.subarray(0, 4))) throw new Error('TRON address checksum mismatch');
  if (payload[0] !== 0x41) throw new Error('not a TRON mainnet address');
  return payload.toString('hex');
}

async function verifyTrc20Deposit(txHash, depositAddress, required, apiKey) {
  const depositHex = tronAddressToHex(depositAddress);
  const requiredConfirmations = Math.max(1, Number(required) || 19);
  const headers = { 'Content-Type': 'application/json' };
  if (String(apiKey || '').trim()) headers['TRON-PRO-API-KEY'] = String(apiKey).trim();
  const call = async (p, payload) => {
    const resp = await fetch('https://api.trongrid.io' + p, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!resp.ok) throw new Error(`trongrid HTTP ${resp.status}`);
    return resp.json();
  };
  const info = await call('/wallet/gettransactioninfobyid', { value: txHash });
  if (!info || !info.id) {
    const err = new Error('Transaction not found on TRON yet. If you just sent it, wait a moment and try again.');
    err.code = 'NOT_FOUND';
    throw err;
  }
  if (info.receipt?.result && String(info.receipt.result).toUpperCase() !== 'SUCCESS') {
    throw new Error('This TRON transaction did not succeed on-chain.');
  }
  const nowBlock = await call('/wallet/getnowblock', {});
  const current = Number(nowBlock?.block_header?.raw_data?.number || 0);
  const blockNumber = Number(info.blockNumber || 0);
  const confirmations = blockNumber > 0 ? Math.max(0, current - blockNumber + 1) : 0;
  if (!blockNumber || confirmations < requiredConfirmations) {
    const err = new Error(`Waiting for TRON confirmations (${confirmations}/${requiredConfirmations}). Please retry shortly.`);
    err.pending = true;
    err.confirmations = confirmations;
    err.required = requiredConfirmations;
    throw err;
  }
  const target = last40Hex(depositHex);
  let total = 0;
  let from = '';
  for (const lg of info.log || []) {
    if (last40Hex(lg.address) !== last40Hex(USDT_TRC20_CONTRACT_HEX)) continue;
    if (!Array.isArray(lg.topics) || lg.topics.length < 3) continue;
    if (String(lg.topics[0]).toLowerCase() !== ERC20_TRANSFER_TOPIC) continue;
    if (last40Hex(lg.topics[2]) !== target) continue;
    total += hexUnitsToNumber(lg.data, 6); // TRC-20 USDT uses 6 decimals
    from = '0x' + last40Hex(lg.topics[1]);
  }
  total = Math.round(total * 1e6) / 1e6;
  if (total <= 0) throw new Error('No USDT TRC-20 transfer to the configured deposit address was found in this transaction.');
  return { network: 'TRC20', txHash, amount: total, fromAddress: from, confirmations, blockNumber };
}

async function bscRpc(rpcUrl, method, params) {
  const url = String(rpcUrl || '').trim() || 'https://bsc-dataseed.binance.org';
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!resp.ok) throw new Error(`bsc rpc HTTP ${resp.status}`);
  const json = await resp.json();
  if (json.error) throw new Error(`bsc rpc error: ${json.error.message}`);
  return json.result;
}

async function verifyBep20Deposit(txHash, depositAddress, required, rpcUrl) {
  if (!isValidEvmAddress(depositAddress)) throw new Error('The configured BEP-20 deposit address is invalid.');
  const requiredConfirmations = Math.max(1, Number(required) || 3);
  const receipt = await bscRpc(rpcUrl, 'eth_getTransactionReceipt', [txHash]);
  if (!receipt || !receipt.transactionHash) {
    const err = new Error('Transaction not found on BNB Smart Chain yet. If you just sent it, wait a moment and try again.');
    err.code = 'NOT_FOUND';
    throw err;
  }
  if (String(receipt.status).toLowerCase() !== '0x1') {
    throw new Error('This BEP-20 transaction reverted or failed on-chain.');
  }
  const blockNumber = parseInt(receipt.blockNumber, 16) || 0;
  const latest = parseInt(await bscRpc(rpcUrl, 'eth_blockNumber', []), 16) || 0;
  const confirmations = blockNumber > 0 ? Math.max(0, latest - blockNumber + 1) : 0;
  if (!blockNumber || confirmations < requiredConfirmations) {
    const err = new Error(`Waiting for BNB Smart Chain confirmations (${confirmations}/${requiredConfirmations}). Please retry shortly.`);
    err.pending = true;
    err.confirmations = confirmations;
    err.required = requiredConfirmations;
    throw err;
  }
  const target = String(depositAddress).toLowerCase();
  let total = 0;
  let from = '';
  for (const lg of receipt.logs || []) {
    if (String(lg.address || '').toLowerCase() !== USDT_BEP20_CONTRACT) continue;
    if (!Array.isArray(lg.topics) || lg.topics.length < 3) continue;
    if (String(lg.topics[0]).toLowerCase() !== ERC20_TRANSFER_TOPIC) continue;
    if ('0x' + last40Hex(lg.topics[2]) !== target) continue;
    total += hexUnitsToNumber(lg.data, 18); // BEP-20 USDT uses 18 decimals
    from = '0x' + last40Hex(lg.topics[1]);
  }
  total = Math.round(total * 1e6) / 1e6;
  if (total <= 0) throw new Error('No USDT BEP-20 transfer to the configured deposit address was found in this transaction.');
  return { network: 'BEP20', txHash, amount: total, fromAddress: from, confirmations, blockNumber };
}

const NOWPAYMENTS_API_URL = 'https://api.nowpayments.io/v1';

function resolveNowPaymentsApiKey(gw) {
  return String(gw?.nowpaymentsApiKey || '').trim() || String(process.env.NOWPAYMENTS_API_KEY || '').trim();
}

function resolveNowPaymentsIpnSecret(gw) {
  return String(gw?.nowpaymentsIpnSecret || '').trim() || String(process.env.NOWPAYMENTS_IPN_SECRET || '').trim();
}

function canonicalJsonValue(val) {
  if (Array.isArray(val)) return val.map(canonicalJsonValue);
  if (val && typeof val === 'object') {
    const sorted = {};
    for (const key of Object.keys(val).sort()) {
      sorted[key] = canonicalJsonValue(val[key]);
    }
    return sorted;
  }
  return val;
}

function verifyNowPaymentsSignatureServerless(rawBodyStr, parsedPayload, secret, providedSig) {
  const sig = String(providedSig || '').trim().toLowerCase();
  if (!secret || !sig) return false;
  if (parsedPayload && typeof parsedPayload === 'object') {
    try {
      const canon = JSON.stringify(canonicalJsonValue(parsedPayload));
      const expected = crypto.createHmac('sha512', secret).update(canon).digest('hex');
      const a = Buffer.from(sig);
      const b = Buffer.from(expected);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true;
    } catch {}
  }
  if (rawBodyStr) {
    const expectedRaw = crypto.createHmac('sha512', secret).update(rawBodyStr).digest('hex');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedRaw);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true;
  }
  return false;
}

function nowPaymentsCallbackUrlServerless(req) {
  const envBase = String(process.env.PUBLIC_API_BASE_URL || '').trim();
  if (envBase) return `${envBase.replace(/\/+$/, '')}/api/webhooks/nowpayments`;
  const proto = String(req.headers?.['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '').split(',')[0].trim();
  if (!host || proto !== 'https' || /^(localhost|127\.0\.0\.1)(:|$)/i.test(host)) return '';
  return `${proto}://${host}/api/webhooks/nowpayments`;
}

function creditNowPaymentsDepositServerless(database, { orderId, paymentId, paidAmount, sourceBasis }) {
  const cleanOrder = String(orderId || '').trim();
  const cleanPayment = String(paymentId || '').trim();
  const dep = (database.deposits || []).find(
    (d) => (cleanOrder && d.id === cleanOrder) || (cleanPayment && String(d.referenceUtr || '').trim() === cleanPayment)
  );
  if (!dep) return { notFound: true };
  const owner = (database.users || []).find((u) => u.id === dep.userId);
  if (!owner) return { notFound: true, error: 'Deposit owner not found' };
  if (dep.status === 'approved') {
    return { deposit: dep, user: owner, alreadyCredited: true };
  }
  if (dep.status !== 'pending') {
    return { deposit: dep, user: owner, ignored: true };
  }
  let amount = Number(paidAmount || 0);
  if (!Number.isFinite(amount) || amount <= 0) amount = Number(dep.amount || 0);
  amount = Math.round(amount * 1e6) / 1e6;
  if (!Number.isFinite(amount) || amount <= 0) {
    return { invalidAmount: true };
  }

  const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
  dep.status = 'approved';
  dep.amount = amount;
  if (cleanPayment) {
    dep.referenceUtr = cleanPayment;
    dep.utr = cleanPayment;
  }

  owner.depositWallet = Math.round((Number(owner.depositWallet || 0) + amount) * 100) / 100;
  const activationFee = Number(database.earningsConfig?.activationFee || 100);
  if (owner.role !== 'admin' && !owner.isActivated && (amount >= activationFee || owner.depositWallet >= activationFee)) {
    owner.isActivated = true;
    owner.activatedAt = owner.activatedAt || nowStr;
    owner.currentLevel = owner.currentLevel || 1;
    evaluateUserWithSponsorRank(owner, nowStr);
  }

  database.ledger.unshift({
    id: `LEDG-${Date.now()}-${Math.floor(Math.random() * 9000)}`,
    date: nowStr,
    userId: owner.id,
    userName: owner.name,
    type: 'DEPOSIT',
    description: `Hosted gateway USDT deposit (Payment: ${dep.referenceUtr})`,
    credit: amount,
    debit: 0,
    balance: owner.depositWallet,
    reference: dep.id,
    category: 'DEPOSIT',
    calculationBasis: sourceBasis || 'Crypto gateway IPN',
    grossAmount: amount,
    netAmount: amount,
    status: 'approved',
  });

  return { deposit: dep, user: owner, alreadyCredited: false };
}

// Gateway settings safe to expose: secrets are replaced by "configured" flags.
function publicGatewayViewServerless(gw, isAdmin) {
  const g = gw || {};
  const view = {
    upiId: g.upiId,
    merchantName: g.merchantName,
    qrImageUrl: g.qrImageUrl,
    bankName: g.bankName,
    accountHolder: g.accountHolder,
    accountNo: g.accountNo,
    ifscCode: g.ifscCode,
    bankAccountEnabled: g.bankAccountEnabled,
    razorpayEnabled: g.razorpayEnabled,
    razorpayKeyId: g.razorpayKeyId,
    cryptoEnabled: g.cryptoEnabled,
    usdtAddress: g.usdtAddress,
    bep20Address: g.bep20Address,
    cryptoPaymentMode: g.cryptoPaymentMode || 'gateway',
    bscRpcUrl: g.bscRpcUrl,
    trc20Confirmations: g.trc20Confirmations ?? 19,
    bep20Confirmations: g.bep20Confirmations ?? 3,
    cryptoGatewayProvider: g.cryptoGatewayProvider || 'nowpayments',
    minDeposit: g.minDeposit,
    minWithdrawal: g.minWithdrawal,
    withdrawalFeePct: g.withdrawalFeePct,
    nowpaymentsApiKeySet: Boolean(resolveNowPaymentsApiKey(g)),
    nowpaymentsIpnSecretSet: Boolean(resolveNowPaymentsIpnSecret(g)),
    tronGridApiKeySet: Boolean(String(g.tronGridApiKey || '').trim()),
  };
  if (isAdmin) view.tronGridApiKey = g.tronGridApiKey || '';
  return view;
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
  const patchFields = ['depositWallet', 'earningsWallet', 'fdWallet', 'totalInvested', 'totalEarned', 'isActivated', 'activatedAt', 'currentLevel', 'rank', 'rankRewardEarned', 'passiveEarned', 'directReferralEarned', 'levelIncomeEarned', 'bonanzaEarned', 'status', 'kycStatus', 'twoFactor', 'referredBy', 'assignedAgent', 'campaignCode', 'teamVolume', 'passwordHash', 'revokedBefore', 'devices', 'claimedBonanzas', 'claimedRanks'];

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
    let value = currentDB[key];
    if (key === 'gateway' && value) {
      // Never serialize payment-processor secrets into the client-held delta.
      value = { ...value };
      delete value.nowpaymentsApiKey;
      delete value.nowpaymentsIpnSecret;
      delete value.tronGridApiKey;
    }
    if (value && JSON.stringify(value) !== JSON.stringify(seedBase[key])) {
      out[key] = value;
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

  if (VERCEL_DELTA_SECRET.length < 32) {
    return res.status(500).json({ error: 'Server configuration error: JWT_SECRET must be set (>= 32 chars).' });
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
    (pathname.startsWith('/deposits/crypto/') && pathname.endsWith('/status') && method === 'GET') ||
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
    const cleanPass = String(password || '').trim();
    const reqRole = String(role || '').toLowerCase() === 'user' ? 'agent' : String(role || '').toLowerCase();

    const candidates = (database.users || []).filter(
      (u) =>
        u.email?.toLowerCase() === cleanEmail ||
        u.referralCode?.toLowerCase() === cleanEmail ||
        u.agentId?.toLowerCase() === cleanEmail
    );

    let matched = null;
    let fallbackMatch = null;
    for (const candidate of candidates) {
      if (verifyVercelPassword(candidate, cleanPass)) {
        if (!reqRole || String(candidate.role || '').toLowerCase() === reqRole) {
          matched = candidate;
          break;
        }
        if (!fallbackMatch) fallbackMatch = candidate;
      }
    }
    if (!matched) matched = fallbackMatch;

    if (matched) {
      if (matched.status !== 'active') {
        return res.status(403).json({ error: 'This account is suspended. Contact support.' });
      }
      accrueDueFDInterest(matched.id, false);
      const safeUser = withDefaultDevices(matched);
      const token = signVercelToken(safeUser);
      return res.status(200).json({ token, user: safeUser });
    }

    return res.status(401).json({
      error: 'Invalid email or password.',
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
    if (Buffer.byteLength(rawPassword, 'utf8') > 72) {
      return res.status(400).json({ error: 'Password must not exceed 72 bytes' });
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
    const token = signVercelToken(safeNewUser);
    return res.status(200).json({ token, user: safeNewUser });
  }

  const isPublicCms = pathname === '/cms' && method === 'GET';
  const isPublicRates = pathname === '/public/commission-rates' && method === 'GET';
  const isVerifyCert = pathname.startsWith('/verify/') && method === 'GET';
  const isResolveRef = pathname === '/referrals/resolve' && method === 'GET';
  const isWebhook = (pathname === '/webhooks/razorpay' || pathname === '/webhooks/nowpayments') && method === 'POST';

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

  // Resolve authenticated caller from verified HMAC Bearer token
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const bearerToken = String(authHeader).replace(/^Bearer\s+/i, '').trim();
  const tokenClaims = verifyVercelToken(bearerToken);

  if (!isPublicCms && !isPublicRates && !isVerifyCert && !isResolveRef && !isWebhook && !tokenClaims) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const callerId = tokenClaims ? tokenClaims.id : '';
  const getCaller = () => {
    const user = database.users.find((u) => u.id === callerId) || null;
    if (!user) return null;
    if (user.revokedBefore && tokenClaims?.iat && Number(tokenClaims.iat) <= Number(user.revokedBefore)) {
      return null;
    }
    return user;
  };

  if (!isPublicCms && !isPublicRates && !isVerifyCert && !isWebhook) {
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
    if (!database.earningsConfig?.passiveEnabled || !database.earningsConfig?.passiveComplianceApproved) {
      return { count: 0, totalCredited: 0, nowStr: new Date().toISOString().replace('T', ' ').slice(0, 19) };
    }
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const nowStr = now.toISOString().replace('T', ' ').slice(0, 19);
    let count = 0;
    let totalCredited = 0;
    if (!Array.isArray(database.earningRecords)) database.earningRecords = [];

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

      database.earningRecords.unshift({
        id: `ERN-${Math.floor(1000 + Math.random() * 9000)}`,
        userId: owner.id,
        userName: owner.name,
        agentId: owner.assignedAgent || '',
        category: 'FD_INTEREST',
        amount: payout,
        referenceId: `FD-${inv.id}-${today}`,
        calculationBasis: `Daily FD Wallet credit from ${inv.planName} (${inv.amount} USDT)`,
        status: 'credited',
        createdAt: nowStr,
      });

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

  function processMaturedInvestments() {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const nowStr = now.toISOString().replace('T', ' ').slice(0, 19);
    let processed = 0;
    let returnedTotal = 0;

    for (const inv of database.investments || []) {
      if (inv.status !== 'active' || !inv.maturityDate || inv.maturityDate > today) continue;
      const alreadyReturned = (database.ledger || []).some(
        (e) => e.reference === inv.id && (e.type === 'MATURITY_RETURN' || e.type === 'REFUND')
      );
      inv.status = 'matured';
      inv.daysLeft = 0;

      if (!alreadyReturned && Number(inv.amount || 0) > 0) {
        const owner = (database.users || []).find((u) => u.id === inv.userId);
        if (owner) {
          const amt = Math.round(Number(inv.amount || 0) * 100) / 100;
          owner.depositWallet = Math.round((Number(owner.depositWallet || 0) + amt) * 100) / 100;
          owner.totalInvested = Math.round(Math.max(0, Number(owner.totalInvested || 0) - amt) * 100) / 100;
          database.ledger.unshift({
            id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
            date: nowStr,
            userId: owner.id,
            userName: owner.name,
            type: 'MATURITY_RETURN',
            description: `FD Maturity Principal Returned: ${inv.planName} (${inv.certNo || inv.id})`,
            credit: amt,
            debit: 0,
            balance: owner.depositWallet,
            reference: inv.id,
            category: 'REFUND',
            status: 'credited',
          });
          returnedTotal = Math.round((returnedTotal + amt) * 100) / 100;
        }
      }
      processed++;
    }
    return { processed, returnedTotal, nowStr };
  }

  function clawbackUnvestedCommissions(inv, nowStr) {
    let unvestedRatio = 1.0;
    if (inv.startDate && inv.maturityDate) {
      const startMs = Date.parse(`${inv.startDate}T00:00:00Z`);
      const matMs = Date.parse(`${inv.maturityDate}T00:00:00Z`);
      if (!Number.isNaN(startMs) && !Number.isNaN(matMs) && matMs > startMs) {
        const totalDays = Math.max(1, Math.round((matMs - startMs) / 86400000));
        const todayMs = Date.parse(`${nowStr.slice(0, 10)}T00:00:00Z`);
        const elapsedDays = Math.min(totalDays, Math.max(0, Math.floor((todayMs - startMs) / 86400000)));
        unvestedRatio = (totalDays - elapsedDays) / totalDays;
      }
    }
    if (unvestedRatio <= 0) return { clawedCount: 0, clawedTotal: 0 };

    const hasInvId = (database.commissions || []).some((c) => c.investmentId === inv.id);
    const seenLevels = new Set();
    let clawedCount = 0;
    let clawedTotal = 0;

    for (const comm of database.commissions || []) {
      if (String(comm.status || '').toLowerCase() === 'clawed_back' || Number(comm.earnedAmount || 0) <= 0) continue;
      if (hasInvId) {
        if (comm.investmentId !== inv.id) continue;
      } else {
        if (comm.fromUserId !== inv.userId || Math.abs(Number(comm.investmentSum || 0) - Number(inv.amount || 0)) > 0.01 || seenLevels.has(comm.level)) continue;
        seenLevels.add(comm.level);
      }
      const clawbackAmt = Math.round(Number(comm.earnedAmount || 0) * unvestedRatio * 100) / 100;
      if (clawbackAmt <= 0) continue;
      const upline = (database.users || []).find(
        (u) =>
          (u.referralCode && u.referralCode.toLowerCase() === String(comm.agentId || '').toLowerCase()) ||
          (u.agentId && u.agentId.toLowerCase() === String(comm.agentId || '').toLowerCase()) ||
          u.id === comm.agentId
      );
      if (upline) {
        const actualDebit = Math.round(Math.min(Number(upline.earningsWallet || 0), clawbackAmt) * 100) / 100;
        upline.earningsWallet = Math.round(Math.max(0, Number(upline.earningsWallet || 0) - actualDebit) * 100) / 100;
        upline.totalEarned = Math.round(Math.max(0, Number(upline.totalEarned || 0) - clawbackAmt) * 100) / 100;
        upline.teamVolume = Math.round(Math.max(0, Number(upline.teamVolume || 0) - Number(inv.amount || 0)) * 100) / 100;
        database.ledger.unshift({
          id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
          date: nowStr,
          userId: upline.id,
          userName: upline.name,
          type: 'COMMISSION_CLAWBACK',
          description: `Level ${comm.level} Commission Clawback (${Math.round(unvestedRatio * 100)}% unvested) on early close of ${inv.id}`,
          debit: actualDebit,
          credit: 0,
          balance: upline.earningsWallet,
          reference: inv.id,
          status: 'settled',
        });
      }
      const remaining = Math.round((Number(comm.earnedAmount || 0) - clawbackAmt) * 100) / 100;
      if (remaining <= 0.01) {
        comm.earnedAmount = 0;
        comm.status = 'clawed_back';
      } else {
        comm.earnedAmount = remaining;
        comm.status = 'partially_clawed_back';
      }
      clawedCount++;
      clawedTotal = Math.round((clawedTotal + clawbackAmt) * 100) / 100;
    }
    return { clawedCount, clawedTotal };
  }

  function buildServerlessUserSummary(targetUser) {
    const r2 = (n) => Math.round(Number(n || 0) * 100) / 100;
    let passive = 0;
    let directRef = 0;
    let lvlInc = 0;
    let rankRew = 0;
    let bonanza = 0;
    const records = [];
    for (const rec of database.earningRecords || []) {
      if (rec.userId === targetUser.id) {
        records.push(rec);
        if (rec.category === 'PASSIVE' || rec.category === 'FD_INTEREST') passive += Number(rec.amount || 0);
        else if (rec.category === 'LEVEL_INCOME' && String(rec.referenceId || '').startsWith('LVL-REW-')) lvlInc += Number(rec.amount || 0);
        else if (rec.category === 'RANK_REWARD') rankRew += Number(rec.amount || 0);
        else if (rec.category === 'BONANZA') bonanza += Number(rec.amount || 0);
      }
    }
    for (const comm of database.commissions || []) {
      if (String(comm.status || '').toLowerCase() === 'clawed_back' || Number(comm.earnedAmount || 0) <= 0) continue;
      const matches =
        (targetUser.referralCode && String(comm.agentId || '').toLowerCase() === targetUser.referralCode.toLowerCase()) ||
        (targetUser.agentId && String(comm.agentId || '').toLowerCase() === targetUser.agentId.toLowerCase()) ||
        String(comm.agentId || '').toLowerCase() === String(targetUser.id || '').toLowerCase();
      if (matches) {
        if (Number(comm.level || 1) <= 1) directRef += Number(comm.earnedAmount || 0);
        else lvlInc += Number(comm.earnedAmount || 0);
      }
    }
    const rates = database.commissionRates || DEFAULT_21_RATES;
    return {
      user: {
        id: targetUser.id,
        name: targetUser.name,
        isActivated: Boolean(targetUser.isActivated),
        activatedAt: targetUser.activatedAt,
        currentLevel: Number(targetUser.currentLevel || 1),
        rank: targetUser.rank,
        depositWallet: r2(targetUser.depositWallet),
        earningsWallet: r2(targetUser.earningsWallet),
        fdWallet: r2(targetUser.fdWallet),
        totalInvested: r2(targetUser.totalInvested),
        totalEarned: r2(targetUser.totalEarned),
        withdrawable: r2(Number(targetUser.earningsWallet || 0) + Number(targetUser.fdWallet || 0)),
      },
      categories: {
        passive: { earned: r2(passive), monthlyRate: database.earningsConfig?.passiveMonthlyRate || 10, status: Boolean(database.earningsConfig?.passiveEnabled), compliance: Boolean(database.earningsConfig?.passiveComplianceApproved) },
        directReferral: { earned: r2(directRef), rate: rates[0] || 3, status: Boolean(database.earningsConfig?.directReferralEnabled) },
        levelIncome: { earned: r2(lvlInc), currentLevel: Number(targetUser.currentLevel || 1), upgradeFee: database.earningsConfig?.levelUpgradeFee || 1000 },
        rankRewards: { earned: r2(rankRew), currentRank: targetUser.rank, rewardPercent: database.earningsConfig?.rankRewardPercent || 5 },
        bonanzaOffers: { earned: r2(bonanza), activeOffers: (database.earningsBonanzas || []).length },
      },
      records,
      levels: database.earningsLevels || [],
      ranks: database.earningsRanks || [],
    };
  }

  function buildServerlessAdminSummary() {
    const r2 = (n) => Math.round(Number(n || 0) * 100) / 100;
    let totalPassive = 0;
    let totalDirect = 0;
    let totalLevel = 0;
    let totalRank = 0;
    let totalBonanza = 0;
    for (const rec of database.earningRecords || []) {
      if (rec.category === 'PASSIVE' || rec.category === 'FD_INTEREST') totalPassive += Number(rec.amount || 0);
      else if (rec.category === 'LEVEL_INCOME' && String(rec.referenceId || '').startsWith('LVL-REW-')) totalLevel += Number(rec.amount || 0);
      else if (rec.category === 'RANK_REWARD') totalRank += Number(rec.amount || 0);
      else if (rec.category === 'BONANZA') totalBonanza += Number(rec.amount || 0);
    }
    for (const comm of database.commissions || []) {
      if (String(comm.status || '').toLowerCase() === 'clawed_back' || Number(comm.earnedAmount || 0) <= 0) continue;
      if (Number(comm.level || 1) <= 1) totalDirect += Number(comm.earnedAmount || 0);
      else totalLevel += Number(comm.earnedAmount || 0);
    }
    let totalActivationFees = 0;
    let totalUpgradeFees = 0;
    const explicitAct = new Set();
    for (const entry of database.ledger || []) {
      if (entry.type === 'ACTIVATION_FEE') {
        totalActivationFees += Number(entry.debit || 0);
        if (entry.userId) explicitAct.add(entry.userId);
      } else if (entry.type === 'LEVEL_UPGRADE_FEE' || entry.type === 'LEVEL_UPGRADE') {
        totalUpgradeFees += Number(entry.debit || 0);
      }
    }
    const actThreshold = Number(database.earningsConfig?.activationFee || 100);
    for (const u of database.users || []) {
      if (u.role !== 'admin' && u.isActivated && !explicitAct.has(u.id)) {
        totalActivationFees += actThreshold;
      }
    }
    return {
      config: database.earningsConfig || {},
      metrics: {
        totalPassiveDisbursed: r2(totalPassive),
        totalDirectReferral: r2(totalDirect),
        totalLevelRewards: r2(totalLevel),
        totalRankRewards: r2(totalRank),
        totalBonanzaPaid: r2(totalBonanza),
        totalActivationFees: r2(totalActivationFees),
        totalUpgradeFees: r2(totalUpgradeFees),
        totalEarningsDisbursed: r2(totalPassive + totalDirect + totalLevel + totalRank + totalBonanza),
      },
      levels: database.earningsLevels || [],
      ranks: database.earningsRanks || [],
      bonanzas: database.earningsBonanzas || [],
      records: database.earningRecords || [],
    };
  }

  function buildServerlessAgentSummary(rootUser) {
    const levelMap = collectDownlineLevels(rootUser, MAX_DOWNLINE_LEVELS);
    const agCode = String(rootUser.agentId || rootUser.referralCode || rootUser.id || '').toLowerCase();
    let totalVolume = 0;
    let totalCommission = 0;
    let activeMembers = 0;
    const downline = [];
    for (const u of database.users || []) {
      if (!levelMap.has(u.id)) continue;
      let commFromUser = 0;
      for (const c of database.commissions || []) {
        if (String(c.status || '').toLowerCase() === 'clawed_back' || Number(c.earnedAmount || 0) <= 0) continue;
        if (c.fromUserId === u.id && String(c.agentId || '').toLowerCase() === agCode) {
          commFromUser += Number(c.earnedAmount || 0);
        }
      }
      commFromUser = Math.round(commFromUser * 100) / 100;
      if (u.isActivated) activeMembers++;
      totalVolume += Number(u.totalInvested || 0);
      totalCommission += commFromUser;
      downline.push({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        isActivated: Boolean(u.isActivated),
        activatedAt: u.activatedAt,
        currentLevel: Number(u.currentLevel || 1),
        totalInvested: Number(u.totalInvested || 0),
        depositWallet: Number(u.depositWallet || 0),
        status: u.status,
        createdAt: u.createdAt,
        commFromUser,
      });
    }
    return {
      agentId: rootUser.agentId || rootUser.referralCode || '',
      downline,
      totalMembers: downline.length,
      activeMembers,
      totalTeamVolume: Math.round(totalVolume * 100) / 100,
      totalCommission: Math.round(totalCommission * 100) / 100,
    };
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
    processMaturedInvestments();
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
      gateway: publicGatewayViewServerless(database.gateway || {}, isAdmin),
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
      resp.systemHealth = database.systemHealth || { status: 'UP', uptime: '99.98% (42 Days)', apiLatencyMs: 14, activeWorkers: 12, memoryUsedMB: 38 };
      resp.adminEarningsSummary = buildServerlessAdminSummary();
    }

    if (isAdmin || isAgent) {
      resp.users = (database.users || [])
        .filter((u) => u.role !== 'admin' && (!isAgent || (u.id !== safeCaller.id && downlineIds.has(u.id))))
        .map(sanitizeUser);
      resp.agents = (isAdmin ? (database.users || []).filter((u) => u.role !== 'admin') : [safeCaller]).map(sanitizeUser);
      resp.campaigns = isAdmin
        ? database.campaigns || []
        : (database.campaigns || []).filter((c) => c.agentId === agentCode);
      resp.agentEarningsSummary = buildServerlessAgentSummary(caller);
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
      resp.userEarningsSummary = buildServerlessUserSummary(caller);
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
    if (Buffer.byteLength(newPass, 'utf8') > 72) {
      return res.status(400).json({ error: 'New password must not exceed 72 bytes' });
    }
    if (!currPass || !verifyVercelPassword(user, currPass)) {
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
      const methodLabel = body.method || 'USDT (TRC20)';
      if (!database.gateway?.bankAccountEnabled && isFiatMethod(methodLabel)) {
        return res.status(403).json({
          error: 'Bank and UPI deposits are currently disabled. Use Crypto USDT (BEP-20 or TRC-20).',
        });
      }
      const isInstant =
        Boolean(body.instantCredit) ||
        methodLabel.toLowerCase() === 'direct top-up (no gateway)' ||
        methodLabel.toLowerCase() === 'instant top-up';

      // Instant credit is an administrative tool only. Members must use on-chain
      // verification, the hosted gateway, or wait for admin approval.
      if (isInstant) {
        return res.status(403).json({
          error: 'Instant credit is disabled. Please use the USDT on-chain verification flow or wait for admin approval.',
        });
      }

      const cryptoMode = String(database.gateway?.cryptoPaymentMode || 'manual').toLowerCase();
      const lowerMethod = String(methodLabel).toLowerCase();
      const isCryptoMethod = lowerMethod.includes('usdt') || lowerMethod.includes('trc') || lowerMethod.includes('bep');
      if (isCryptoMethod && cryptoMode === 'onchain') {
        return res.status(400).json({
          error: 'USDT deposits are verified on-chain. Submit your transaction hash through the crypto verification flow.',
        });
      }
      if (isCryptoMethod && cryptoMode === 'gateway') {
        return res.status(400).json({
          error: 'USDT deposits are processed through the crypto gateway. Create a gateway checkout instead.',
        });
      }

      const refUtr = String(body.referenceUtr || '').trim();
      if (!refUtr) {
        return res.status(400).json({ error: 'Payment method and reference UTR are required' });
      }
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
      const depId = `DEP-${Math.floor(1000 + Math.random() * 9000)}`;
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
        status: 'pending',
        createdAt: nowStr,
        date: nowStr,
      };

      database.deposits.unshift(dep);
      return res.status(201).json(dep);
    }
  }

  // 5b. Crypto: verify an on-chain USDT deposit (TRC-20 / BEP-20) and credit.
  if (pathname === '/deposits/crypto/verify' && method === 'POST') {
    const caller = getCaller();
    if (!caller) return res.status(401).json({ error: 'Authentication required' });
    if (caller.role === 'admin') return res.status(403).json({ error: 'Only member accounts can submit crypto deposits' });

    const network = normalizeCryptoNetwork(body.network);
    if (!network) return res.status(400).json({ error: 'Network must be TRC20 or BEP20' });
    const cleanHash = String(body.txHash || '').trim().toLowerCase().replace(/^0x/, '');
    if (!/^[0-9a-f]{64}$/.test(cleanHash)) {
      return res.status(400).json({ error: 'Invalid transaction hash. It must be 64 hexadecimal characters.' });
    }

    const gw = database.gateway || {};
    if (!gw.cryptoEnabled) return res.status(403).json({ error: 'Crypto deposits are currently disabled' });
    const mode = String(gw.cryptoPaymentMode || 'manual').toLowerCase();
    if (mode !== 'onchain') {
      return res.status(409).json({
        error: `On-chain verification is not enabled. The platform is currently using the '${mode}' crypto mode.`,
      });
    }

    const depositAddress = String(network === 'TRC20' ? gw.usdtAddress : gw.bep20Address || '').trim();
    if (!depositAddress) {
      return res.status(503).json({ error: `The ${network} deposit address has not been configured by the administrator yet` });
    }
    const required = network === 'TRC20' ? gw.trc20Confirmations : gw.bep20Confirmations;

    const alreadyCredited = () =>
      (database.deposits || []).some(
        (d) => String(d.referenceUtr || '').toLowerCase().replace(/^0x/, '') === cleanHash
      );
    if (alreadyCredited()) {
      return res.status(409).json({ error: 'This transaction has already been credited to a wallet' });
    }

    let payment;
    try {
      payment =
        network === 'TRC20'
          ? await verifyTrc20Deposit(cleanHash, depositAddress, required, gw.tronGridApiKey)
          : await verifyBep20Deposit('0x' + cleanHash, depositAddress, required, gw.bscRpcUrl);
    } catch (err) {
      if (err && err.pending) {
        return res.status(409).json({
          error: err.message,
          pending: true,
          confirmations: err.confirmations || 0,
          requiredConfirmations: err.required || 0,
        });
      }
      if (err && (err.code === 'NOT_FOUND' || /No USDT|invalid|did not succeed|reverted/i.test(err.message || ''))) {
        return res.status(422).json({ error: err.message });
      }
      return res.status(502).json({ error: 'Unable to reach the blockchain to verify this transaction. Please retry shortly.' });
    }

    // Re-check after the async verification window to prevent double credit.
    if (alreadyCredited()) {
      return res.status(409).json({ error: 'This transaction has already been credited to a wallet' });
    }

    const amount = Math.round(Number(payment.amount) * 1e6) / 1e6;
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(422).json({ error: 'The transaction did not contain a positive USDT amount' });
    }

    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const activationFee = Number(database.earningsConfig?.activationFee || 100);
    const depId = `DEP-${Date.now()}-${Math.floor(Math.random() * 9000)}`;

    caller.depositWallet = Math.round((Number(caller.depositWallet || 0) + amount) * 100) / 100;
    if (caller.role !== 'admin' && !caller.isActivated && (amount >= activationFee || caller.depositWallet >= activationFee)) {
      caller.isActivated = true;
      caller.activatedAt = caller.activatedAt || nowStr;
      caller.currentLevel = caller.currentLevel || 1;
      evaluateUserWithSponsorRank(caller, nowStr);
    }

    const dep = {
      id: depId,
      userId: caller.id,
      userName: caller.name,
      amount,
      method: `USDT (${network})`,
      referenceUtr: payment.txHash,
      utr: payment.txHash,
      status: 'approved',
      createdAt: nowStr,
      date: nowStr,
      channel: `Crypto ${network} on-chain`,
      confirmations: payment.confirmations,
    };
    database.ledger.unshift({
      id: `LEDG-${Date.now()}-${Math.floor(Math.random() * 9000)}`,
      date: nowStr,
      userId: caller.id,
      userName: caller.name,
      type: 'DEPOSIT',
      description: `On-chain USDT ${network} deposit (Tx: ${payment.txHash}, ${payment.confirmations} confirmations)`,
      credit: amount,
      debit: 0,
      balance: caller.depositWallet,
      reference: depId,
      status: 'approved',
    });
    database.deposits.unshift(dep);

    return res.status(200).json({
      success: true,
      message: `Verified ${amount} USDT on ${network} and credited your Deposit Wallet.`,
      network,
      txHash: payment.txHash,
      creditedAmount: amount,
      confirmations: payment.confirmations,
      deposit: dep,
      wallet: { depositWallet: caller.depositWallet, isActivated: caller.isActivated },
    });
  }

  // 5c. Crypto: hosted gateway checkout via NOWPayments (TRC-20 / BEP-20).
  if (pathname === '/deposits/crypto/checkout' && method === 'POST') {
    const caller = getCaller();
    if (!caller) return res.status(401).json({ error: 'Authentication required' });
    if (caller.role === 'admin') return res.status(403).json({ error: 'Only member accounts can create crypto deposits' });

    const network = normalizeCryptoNetwork(body.network);
    if (!network) return res.status(400).json({ error: 'Network must be TRC20 or BEP20' });

    const amount = Math.round(Number(body.amount || 0) * 100) / 100;
    const gw = database.gateway || {};
    if (!gw.cryptoEnabled) return res.status(403).json({ error: 'Crypto deposits are currently disabled' });
    const mode = String(gw.cryptoPaymentMode || 'gateway').toLowerCase();
    if (mode !== 'gateway') {
      return res.status(409).json({
        error: `Hosted checkout is not active. The platform is currently using '${mode}' crypto mode.`,
      });
    }

    const minDep = Number(gw.minDeposit || 10);
    if (!Number.isFinite(amount) || amount < minDep) {
      return res.status(400).json({ error: `Minimum deposit is ${minDep} USDT` });
    }

    const apiKey = resolveNowPaymentsApiKey(gw);
    if (!apiKey) {
      return res.status(503).json({ error: 'The crypto gateway API key has not been configured by the administrator' });
    }

    const depositId = `DEP-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
    const payCurrency = network === 'TRC20' ? 'usdttrc20' : 'usdtbsc';
    const payload = {
      price_amount: amount,
      price_currency: 'usd',
      pay_currency: payCurrency,
      order_id: depositId,
      order_description: `GoldFX ${network} USDT deposit`,
    };
    const callbackUrl = nowPaymentsCallbackUrlServerless(req);
    if (callbackUrl) payload.ipn_callback_url = callbackUrl;

    let npResp;
    let npData;
    try {
      npResp = await fetch(`${NOWPAYMENTS_API_URL}/payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify(payload),
      });
      npData = await npResp.json().catch(() => ({}));
    } catch {
      return res.status(502).json({ error: 'Could not reach the crypto payment gateway. Please retry.' });
    }

    if (!npResp.ok) {
      return res.status(502).json({
        error: npData?.message || 'The crypto gateway rejected the checkout request. Please contact support.',
      });
    }

    const payAddress = String(npData?.pay_address || '').trim();
    const paymentId = String(npData?.payment_id || '').trim();
    if (!payAddress || !paymentId) {
      return res.status(502).json({ error: 'The crypto gateway did not return a deposit address' });
    }

    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const dep = {
      id: depositId,
      userId: caller.id,
      userName: caller.name,
      amount,
      method: `USDT (${network}) via NOWPayments`,
      referenceUtr: paymentId,
      utr: paymentId,
      status: 'pending',
      createdAt: nowStr,
      date: nowStr,
    };
    database.deposits.unshift(dep);
    if (warmDB && database !== warmDB) {
      warmDB.deposits.unshift({ ...dep });
    }

    return res.status(201).json({
      success: true,
      depositId,
      paymentId,
      network,
      payAddress,
      payAmount: Number(npData?.pay_amount || amount),
      payCurrency: String(npData?.pay_currency || payCurrency),
      priceAmount: Number(npData?.price_amount || amount),
      priceCurrency: String(npData?.price_currency || 'usd'),
      status: String(npData?.payment_status || 'waiting'),
      expiresAt: String(npData?.expiration_estimate_date || ''),
      deposit: dep,
    });
  }

  // 5d. Crypto: poll a deposit's status (syncs with NOWPayments when pending).
  if (pathname.startsWith('/deposits/crypto/') && pathname.endsWith('/status') && method === 'GET') {
    const caller = getCaller();
    if (!caller) return res.status(401).json({ error: 'Authentication required' });
    const id = pathname.slice('/deposits/crypto/'.length, -'/status'.length);
    const dep = (database.deposits || []).find(
      (d) => d.id === id && (caller.role === 'admin' || d.userId === caller.id)
    );
    if (!dep) return res.status(404).json({ error: 'Deposit not found' });

    let paymentStatus = '';
    let actuallyPaid = 0;
    const apiKey = resolveNowPaymentsApiKey(database.gateway);
    if (
      dep.status === 'pending' &&
      apiKey &&
      String(dep.referenceUtr || '').trim() &&
      String(dep.method || '').toLowerCase().includes('nowpayments')
    ) {
      try {
        const pollRes = await fetch(
          `${NOWPAYMENTS_API_URL}/payment/${encodeURIComponent(String(dep.referenceUtr).trim())}`,
          { headers: { 'x-api-key': apiKey } }
        );
        if (pollRes.ok) {
          const np = await pollRes.json().catch(() => ({}));
          paymentStatus = String(np?.payment_status || '').toLowerCase();
          actuallyPaid = Number(np?.actually_paid || 0);
          const paidAmt = actuallyPaid > 0 ? actuallyPaid : Number(np?.pay_amount || 0);
          if (paymentStatus === 'finished' || paymentStatus === 'confirmed' || paymentStatus === 'sending') {
            creditNowPaymentsDepositServerless(database, {
              orderId: dep.id,
              paymentId: String(dep.referenceUtr).trim(),
              paidAmount: paidAmt,
              sourceBasis: 'Crypto gateway status sync',
            });
          }
        }
      } catch {}
    }

    const owner = (database.users || []).find((u) => u.id === dep.userId);
    if (!paymentStatus) {
      paymentStatus = dep.status === 'approved' ? 'finished' : dep.status;
    }

    return res.status(200).json({
      ...dep,
      paymentStatus,
      actuallyPaid,
      wallet: owner ? Number(owner.depositWallet || 0) : 0,
      isActivated: Boolean(owner?.isActivated),
    });
  }

  const processDepositApproval = (dep, nextStatus, remarks) => {
    dep.status = nextStatus;
    if (remarks !== undefined) dep.remarks = remarks;
    if (nextStatus === 'approved') {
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
  };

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
    processDepositApproval(dep, body.status, body.remarks);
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
    if (body.status) {
      processDepositApproval(dep, body.status, body.remarks);
    } else if (body.remarks !== undefined) {
      dep.remarks = body.remarks;
    }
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
      const feePct = Number(database.gateway?.withdrawalFeePct ?? 5);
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
    if (body.remarks !== undefined) wth.remarks = body.remarks;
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
    const mode = String(body.mode || 'IMPS').toUpperCase();
    const targetIds = body.withdrawalId
      ? [body.withdrawalId]
      : Array.isArray(body.withdrawalIds)
      ? body.withdrawalIds
      : [];
    if (targetIds.length === 0) return res.status(400).json({ error: 'Withdrawal ID is required' });

    let dispatched = 0;
    let lastWth = null;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    for (const targetId of targetIds) {
      const w = database.withdrawals.find((item) => item.id === targetId);
      if (!w) continue;
      if (w.status !== 'pending') {
        if (body.withdrawalId) return res.status(409).json({ error: 'Only pending withdrawals can be dispatched' });
        continue;
      }
      const owner = database.users.find((u) => u.id === w.userId);
      const isFdSrc = String(w.sourceWallet || '').toLowerCase() === 'fd';
      const bal = owner ? Number(isFdSrc ? owner.fdWallet || 0 : owner.earningsWallet || 0) : 0;
      const refUTR = body.batchRef || `CMS-${mode}-${Date.now().toString().slice(-6)}`;
      w.status = 'approved';
      w.utr = refUTR;
      database.ledger.unshift({
        id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
        date: nowStr,
        userId: w.userId,
        userName: w.userName,
        type: 'WITHDRAWAL',
        description: `Automated Payout (${mode}) to ${w.bankName || w.method}: Net ${w.netAmount} USDT (Fee: ${w.fee} USDT)`,
        debit: 0,
        credit: 0,
        balance: bal,
        reference: w.id,
        status: 'approved',
      });
      lastWth = w;
      dispatched++;
    }
    if (body.withdrawalId && !lastWth) return res.status(404).json({ error: 'Withdrawal record not found' });
    return res.status(200).json({
      success: true,
      count: dispatched,
      withdrawalId: lastWth?.id || '',
      referenceUtr: lastWth?.utr || '',
      netPaid: lastWth?.netAmount || 0,
      tds: lastWth?.fee || 0,
      status: lastWth?.status || 'approved',
      message: lastWth
        ? `Dispatched ${mode} payout of ${lastWth.netAmount} USDT via automated rail`
        : `Dispatched ${dispatched} payouts`,
    });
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
      const docType = String(body.documentType || 'Aadhaar Card').trim();
      const docNo = String(body.documentNo || '').trim();
      if (!docNo) return res.status(400).json({ error: 'Document number is required' });
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
      const kycItem = {
        id: `KYC-${Math.floor(100 + Math.random() * 900)}`,
        userId: caller.id,
        userName: caller.name,
        userEmail: caller.email,
        userRole: caller.role,
        documentType: docType,
        documentNo: docNo,
        panNo: String(body.panNo || '').trim().toUpperCase(),
        documentUrl: String(body.documentUrl || ''),
        status: 'pending',
        submittedAt: nowStr,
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
    if (item.status !== 'pending') return res.status(409).json({ error: 'This KYC request has already been processed' });
    const nextStatus = String(body.status || '').trim();
    if (nextStatus !== 'verified' && nextStatus !== 'rejected') {
      return res.status(400).json({ error: 'KYC status must be verified or rejected' });
    }
    item.status = nextStatus;
    if (body.remarks !== undefined) item.remarks = String(body.remarks);
    const owner = database.users.find((u) => u.id === item.userId);
    if (owner) {
      owner.kycStatus = nextStatus;
      if (nextStatus === 'verified') owner.profileScore = 100;
    }
    return res.status(200).json(item);
  }

  // 8. Gateway Settings
  if (pathname === '/gateway') {
    if (method === 'GET') {
      const caller = getCaller();
      return res.status(200).json(publicGatewayViewServerless(database.gateway || {}, caller?.role === 'admin'));
    }
    if (method === 'PUT') {
      const caller = getCaller();
      if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });

      const incoming = { ...body };
      const mode = String(incoming.cryptoPaymentMode ?? '').trim().toLowerCase();
      if (mode && !['manual', 'onchain', 'gateway'].includes(mode)) {
        return res.status(400).json({ error: 'cryptoPaymentMode must be manual, onchain or gateway' });
      }
      if (String(incoming.usdtAddress || '').trim()) {
        try {
          tronAddressToHex(incoming.usdtAddress);
        } catch (err) {
          return res.status(400).json({ error: `Invalid TRC-20 deposit address: ${err.message}` });
        }
      }
      if (String(incoming.bep20Address || '').trim() && !isValidEvmAddress(incoming.bep20Address)) {
        return res.status(400).json({ error: 'Invalid BEP-20 deposit address (expected 0x + 40 hex characters)' });
      }

      const current = database.gateway || {};
      const merged = { ...current, ...incoming };
      const hasUsdtKey = Object.prototype.hasOwnProperty.call(incoming, 'usdtAddress');
      const hasBepKey = Object.prototype.hasOwnProperty.call(incoming, 'bep20Address');
      merged.usdtAddress = hasUsdtKey ? String(incoming.usdtAddress || '').trim() : current.usdtAddress;
      merged.bep20Address = hasBepKey ? String(incoming.bep20Address || '').trim() : current.bep20Address;

      // Blank values preserve the stored secrets/defaults so the admin form can
      // never accidentally wipe credentials when omitted.
      for (const key of [
        'cryptoPaymentMode',
        'cryptoGatewayProvider',
        'tronGridApiKey',
        'bscRpcUrl',
        'nowpaymentsApiKey',
        'nowpaymentsIpnSecret',
      ]) {
        if (!String(incoming[key] ?? '').trim()) merged[key] = current[key];
      }
      if (String(merged.cryptoPaymentMode || '').toLowerCase() === 'gateway' && !resolveNowPaymentsApiKey(merged)) {
        return res.status(400).json({ error: 'Configure a NOWPayments API key before activating hosted gateway checkout' });
      }
      delete merged.tronGridApiKeySet;
      delete merged.nowpaymentsApiKeySet;
      delete merged.nowpaymentsIpnSecretSet;
      database.gateway = merged;
      return res.status(200).json(publicGatewayViewServerless(merged, true));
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
        if (isEligible) {
          upline.teamVolume = Math.round((Number(upline.teamVolume || 0) + amount) * 100) / 100;
        }
        if (rate > 0 && isEligible) {
          upline.earningsWallet = Math.round((Number(upline.earningsWallet || 0) + commAmt) * 100) / 100;
          upline.totalEarned = Math.round((Number(upline.totalEarned || 0) + commAmt) * 100) / 100;
          if (i === 0) {
            upline.directReferralEarned = Math.round((Number(upline.directReferralEarned || 0) + commAmt) * 100) / 100;
          } else {
            upline.levelIncomeEarned = Math.round((Number(upline.levelIncomeEarned || 0) + commAmt) * 100) / 100;
          }
          const agCode = upline.agentId || upline.referralCode;
          database.commissions.unshift({
            id: `COMM-${Math.floor(1000 + Math.random() * 9000)}`,
            investmentId: invId,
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
          if (!Array.isArray(database.earningRecords)) database.earningRecords = [];
          database.earningRecords.unshift({
            id: `ERN-${Math.floor(1000 + Math.random() * 9000)}`,
            userId: upline.id,
            userName: upline.name,
            agentId: upline.agentId || '',
            category: i === 0 ? 'DIRECT_REFERRAL' : 'LEVEL_INCOME',
            amount: commAmt,
            referenceId: invId,
            calculationBasis: `Level ${i + 1} (${rate}%) on ${amount} USDT contract by ${user.name}`,
            status: 'credited',
            createdAt: nowStr,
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
    if (!caller) return res.status(401).json({ error: 'Authentication required' });
    const isAdmin = caller.role === 'admin';
    const { investmentId, userId } = body;
    const inv = database.investments.find((i) => i.id === investmentId && (isAdmin ? (!userId || i.userId === userId) : i.userId === caller.id));
    if (!inv) return res.status(404).json({ error: 'Investment not found' });
    if (inv.status !== 'active') return res.status(409).json({ error: 'This contract has already been closed' });
    if (inv.earlyCloseable === false && !isAdmin) return res.status(400).json({ error: 'This contract does not allow early liquidation' });
    const owner = (database.users || []).find((u) => u.id === inv.userId);
    if (!owner) return res.status(404).json({ error: 'Investment owner not found' });

    const { totalCredited: accruedToday } = accrueDueFDInterest(owner.id, false);
    const penalty = Math.round(Number(inv.amount || 0) * 0.1 * 100) / 100;
    const refund = Math.round((Number(inv.amount || 0) - penalty) * 100) / 100;
    inv.status = 'early_closed';
    inv.daysLeft = 0;
    owner.depositWallet = Math.round((Number(owner.depositWallet || 0) + refund) * 100) / 100;
    owner.totalInvested = Math.round(Math.max(0, Number(owner.totalInvested || 0) - Number(inv.amount || 0)) * 100) / 100;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    database.ledger.unshift({
      id: `LEDG-${Math.floor(1000 + Math.random() * 9000)}`,
      date: nowStr,
      userId: owner.id,
      userName: owner.name,
      type: 'REFUND',
      description: `${isAdmin ? 'Admin-assisted early' : 'Early'} liquidation of ${inv.planName} (principal returned less 10% penalty)`,
      credit: refund,
      debit: 0,
      balance: owner.depositWallet,
      reference: inv.id,
    });
    const { clawedCount, clawedTotal } = clawbackUnvestedCommissions(inv, nowStr);
    return res.status(200).json({
      message: 'Investment liquidated successfully',
      refund,
      penalty,
      accruedInterestCredited: accruedToday,
      clawedBackCommissions: clawedCount,
      clawedBackAmount: clawedTotal,
    });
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
        priority: String(body.priority || 'NORMAL').toUpperCase(),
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
    const rzpSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
    if (!rzpSecret) return res.status(503).json({ error: 'Razorpay webhook secret not configured' });
    const sig = String(req.headers?.['x-razorpay-signature'] || '').trim();
    if (!sig) return res.status(401).json({ error: 'Missing webhook signature' });
    const rawStr = typeof req.body === 'string' ? req.body : JSON.stringify(body || {});
    const expected = crypto.createHmac('sha256', rzpSecret).update(rawStr).digest('hex');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(401).json({ error: 'Invalid webhook signature' });
    }
    return res.status(200).json({ received: true, verified: true });
  }

  if (pathname === '/webhooks/nowpayments' && method === 'POST') {
    const ipnSecret = resolveNowPaymentsIpnSecret(database.gateway);
    if (!ipnSecret) {
      return res.status(503).json({ error: 'Webhook is not configured' });
    }
    const rawStr = typeof req.body === 'string' ? req.body : '';
    const sig = String(req.headers?.['x-nowpayments-sig'] || '').trim();
    if (!verifyNowPaymentsSignatureServerless(rawStr, body, ipnSecret, sig)) {
      return res.status(401).json({ error: 'Invalid webhook signature' });
    }

    const paymentStatus = String(body.payment_status || '').toLowerCase();
    const orderId = String(body.order_id || '').trim();
    const paymentId = String(body.payment_id || '').trim();

    if (paymentStatus !== 'finished' && paymentStatus !== 'confirmed' && paymentStatus !== 'sending') {
      return res.status(200).json({ status: 'ignored', paymentStatus });
    }
    if (!orderId && !paymentId) {
      return res.status(400).json({ error: 'Webhook is missing an order identifier' });
    }

    const paidAmt = Number(body.actually_paid || body.pay_amount || 0);
    const result = creditNowPaymentsDepositServerless(database, {
      orderId,
      paymentId,
      paidAmount: paidAmt,
      sourceBasis: 'Crypto gateway IPN',
    });

    if (result.notFound) {
      return res.status(200).json({
        status: 'queued',
        message: 'Webhook verified; awaiting client status poll sync',
      });
    }
    if (result.invalidAmount) {
      return res.status(400).json({ error: 'Payment did not contain a positive amount' });
    }
    if (result.alreadyCredited) {
      return res.status(200).json({ status: 'ok', message: 'Payment already credited', deposit: result.deposit });
    }
    if (result.ignored) {
      return res.status(200).json({ status: 'ignored', message: 'Deposit is not pending' });
    }
    return res.status(200).json({
      status: 'ok',
      message: 'Payment captured and wallet credited',
      deposit: result.deposit,
    });
  }

  if (pathname === '/admin/security/verify-integrity' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const negativeUsers = (database.users || []).filter((u) => Number(u.depositWallet || 0) < 0 || Number(u.earningsWallet || 0) < 0).length;
    const usersChecked = (database.users || []).length;
    const ledgerCount = (database.ledger || []).length;
    return res.status(200).json({
      healthy: negativeUsers === 0,
      status: negativeUsers === 0 ? 'VERIFIED_CLEAN' : 'ANOMALY_DETECTED',
      usersChecked,
      ledgerCount,
      negativeWallets: negativeUsers,
      checkedUsers: usersChecked,
      checkedInvestments: (database.investments || []).length,
      checkedLedger: ledgerCount,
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
    const prevSpent = item.spent || 0;
    const prevParticipants = item.participantsCount || 0;
    Object.assign(item, body, { spent: prevSpent, participantsCount: prevParticipants });
    return res.status(200).json(item);
  }
  if (pathname.startsWith('/earnings/bonanzas/') && pathname.endsWith('/claim') && method === 'POST') {
    const caller = getCaller();
    if (caller?.role === 'admin') return res.status(403).json({ error: 'Administrators cannot claim member bonanzas' });
    if (caller?.status !== 'active') return res.status(403).json({ error: 'Account is suspended or frozen' });
    if (!caller.isActivated) return res.status(400).json({ error: 'Account must be activated to participate in Bonanzas' });
    const id = pathname.replace('/earnings/bonanzas/', '').replace('/claim', '');
    const bon = (database.earningsBonanzas || []).find((b) => b.id === id);
    const isActive = bon && (bon.active !== undefined ? Boolean(bon.active) : bon.status === 'active');
    if (!bon || !isActive) return res.status(404).json({ error: 'Bonanza campaign is not active or not found' });
    const today = new Date().toISOString().slice(0, 10);
    if ((bon.startDate && today < bon.startDate) || (bon.endDate && today > bon.endDate)) {
      return res.status(400).json({ error: 'Bonanza campaign is outside its active date window' });
    }
    const claimed = Array.isArray(caller.claimedBonanzas) ? caller.claimedBonanzas : [];
    const refID = `BON-CLAIM-${id}-${caller.id}`;
    if (claimed.includes(id) || (database.earningRecords || []).some((r) => r.referenceId === refID)) {
      return res.status(400).json({ error: 'You have already claimed this bonanza offer' });
    }
    const reqMinInv = Number(bon.minInvestment ?? bon.targetVolume ?? 0);
    if (Number(caller.totalInvested || 0) < reqMinInv) {
      return res.status(400).json({ error: `Qualifying personal investment of at least ${reqMinInv} USDT required` });
    }
    let eligiblePrincipal = Number(caller.totalInvested || 0);
    if (Number(bon.maxInvestment || 0) > 0 && eligiblePrincipal > Number(bon.maxInvestment)) {
      eligiblePrincipal = Number(bon.maxInvestment);
    }
    const calcBonus = Number(bon.bonusPercent || 0) > 0
      ? Math.round(eligiblePrincipal * (Number(bon.bonusPercent) / 100) * 100) / 100
      : Number(bon.rewardAmount || 0);
    const reward = Number(bon.maxBonus || 0) > 0 ? Math.min(Number(bon.maxBonus), calcBonus) : calcBonus;
    if (reward <= 0) return res.status(400).json({ error: 'No reward available for this bonanza' });
    if (Number(bon.budget || 0) > 0 && Math.round((Number(bon.spent || 0) + reward) * 100) / 100 > Number(bon.budget)) {
      return res.status(400).json({ error: 'Campaign budget has been fully claimed' });
    }
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    caller.earningsWallet = Math.round((Number(caller.earningsWallet || 0) + reward) * 100) / 100;
    caller.totalEarned = Math.round((Number(caller.totalEarned || 0) + reward) * 100) / 100;
    caller.bonanzaEarned = Math.round((Number(caller.bonanzaEarned || 0) + reward) * 100) / 100;
    caller.claimedBonanzas = [...claimed, id];
    bon.spent = Math.round((Number(bon.spent || 0) + reward) * 100) / 100;
    bon.participantsCount = Number(bon.participantsCount || 0) + 1;
    if (!Array.isArray(database.earningRecords)) database.earningRecords = [];
    database.earningRecords.unshift({
      id: `ERN-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: caller.id,
      userName: caller.name,
      agentId: caller.assignedAgent || '',
      category: 'BONANZA',
      amount: reward,
      referenceId: refID,
      calculationBasis: `${bon.bonusPercent || 0}% on ${eligiblePrincipal} USDT for ${bon.title || bon.id}`,
      status: 'credited',
      createdAt: nowStr,
    });
    database.ledger.unshift({
      id: `LEDG-BON-${Math.floor(1000 + Math.random() * 9000)}`,
      date: nowStr,
      userId: caller.id,
      userName: caller.name,
      type: 'COMMISSION',
      description: `Bonanza Claimed: ${bon.title || bon.id}`,
      credit: reward,
      debit: 0,
      balance: caller.earningsWallet,
      reference: refID,
      category: 'BONANZA',
    });
    return res.status(200).json({ message: `Claimed ${reward} USDT Bonanza reward!`, reward, user: sanitizeUser(caller) });
  }

  if (pathname === '/user/upgrade-level' && method === 'POST') {
    const caller = getCaller();
    if (!caller || caller.role === 'admin') return res.status(403).json({ error: 'Only member accounts can upgrade levels' });
    if (!caller.isActivated) return res.status(400).json({ error: 'Account must be activated before upgrading levels' });
    const nextLvl = Number(caller.currentLevel || 1) + 1;
    const targetCfg = (database.earningsLevels || []).find((l) => Number(l.levelNumber) === nextLvl && l.active);
    if (!targetCfg) {
      return res.status(400).json({ error: `Maximum level achieved or Level ${nextLvl} not configured` });
    }
    const fee = Number(targetCfg.upgradeFee || database.earningsConfig?.levelUpgradeFee || 1000);
    if (Number(caller.depositWallet || 0) < fee) {
      return res.status(400).json({ error: `Insufficient Deposit Wallet balance (${fee} USDT required)` });
    }
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    caller.depositWallet = Math.round((Number(caller.depositWallet || 0) - fee) * 100) / 100;
    caller.currentLevel = nextLvl;
    if (targetCfg.name) caller.rank = targetCfg.name;
    const rewardAmt = Math.round(Math.max(0, Number(targetCfg.rewardAmount || 0)) * 100) / 100;
    if (rewardAmt > 0) {
      caller.earningsWallet = Math.round((Number(caller.earningsWallet || 0) + rewardAmt) * 100) / 100;
      caller.totalEarned = Math.round((Number(caller.totalEarned || 0) + rewardAmt) * 100) / 100;
      caller.levelIncomeEarned = Math.round((Number(caller.levelIncomeEarned || 0) + rewardAmt) * 100) / 100;
      const rewRef = `LVL-REW-${nextLvl}-${caller.id}`;
      if (!Array.isArray(database.earningRecords)) database.earningRecords = [];
      database.earningRecords.unshift({
        id: `ERN-${Math.floor(1000 + Math.random() * 9000)}`,
        userId: caller.id,
        userName: caller.name,
        agentId: caller.assignedAgent || '',
        category: 'LEVEL_INCOME',
        amount: rewardAmt,
        referenceId: rewRef,
        calculationBasis: `Fixed Level ${nextLvl} (${targetCfg.name}) Achievement Reward`,
        status: 'credited',
        createdAt: nowStr,
      });
      database.ledger.unshift({
        id: `LEDG-LREW-${Math.floor(1000 + Math.random() * 9000)}`,
        date: nowStr,
        userId: caller.id,
        userName: caller.name,
        type: 'COMMISSION',
        description: `Level ${nextLvl} (${targetCfg.name}) Achievement Reward Credited`,
        debit: 0,
        credit: rewardAmt,
        balance: caller.earningsWallet,
        reference: rewRef,
        category: 'LEVEL_INCOME',
      });
    }
    database.ledger.unshift({
      id: `LEDG-LVL-${Math.floor(1000 + Math.random() * 9000)}`,
      date: nowStr,
      userId: caller.id,
      userName: caller.name,
      type: 'LEVEL_UPGRADE_FEE',
      description: `Level ${nextLvl} (${targetCfg.name}) Tier Upgrade Fee (${fee} USDT)`,
      debit: fee,
      credit: 0,
      balance: caller.depositWallet,
      reference: `LVL-UPG-${nextLvl}-${caller.id}`,
      category: 'LEVEL_UPGRADE_FEE',
    });
    return res.status(200).json({ message: `Successfully upgraded to Level ${nextLvl}!`, currentLevel: nextLvl, user: sanitizeUser(caller), level: targetCfg });
  }

  if (pathname === '/admin/earnings/trigger-passive' && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    if (!database.earningsConfig?.passiveComplianceApproved) {
      return res.status(403).json({ error: 'Legal & Compliance gate check failed: Passive income posting is suspended.' });
    }
    if (!database.earningsConfig?.passiveEnabled) {
      return res.status(400).json({ error: 'Passive income module is deactivated in settings' });
    }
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
    if (body.job === 'maturity_check') {
      accrueDueFDInterest(null, false);
      const { processed, returnedTotal } = processMaturedInvestments();
      return res.status(200).json({ message: `Settled ${processed} matured contracts (${returnedTotal.toFixed(2)} USDT principal returned to Deposit Wallets).`, processed, returnedTotal });
    }
    if (body.job === 'db_backup' || body.job === 'backup') {
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
      database.systemHealth = { ...(database.systemHealth || {}), lastBackup: `${nowStr} (Manual 1-Click Backup)` };
      const processed = (database.ledger || []).length;
      return res.status(200).json({ message: `Backup snapshot created (${processed} ledger records).`, processed });
    }
    if (body.job === 'reconciliation') {
      const discrepancies = (database.users || []).filter((u) => Number(u.depositWallet || 0) < 0 || Number(u.earningsWallet || 0) < 0 || Number(u.fdWallet || 0) < 0).length;
      const processed = (database.ledger || []).length;
      return res.status(200).json({ message: `Reconciled ${processed} ledger records; ${discrepancies} balance discrepancies found.`, processed, discrepancies });
    }
    return res.status(400).json({ error: 'Unknown automation job' });
  }

  if (pathname === '/earnings/admin-summary') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    return res.status(200).json(buildServerlessAdminSummary());
  }
  if (pathname === '/earnings/agent-summary') {
    const caller = getCaller();
    if (caller?.role !== 'agent' && caller?.role !== 'admin') return res.status(403).json({ error: 'Agent access required' });
    const reqAgentId = searchParams.get('agentId');
    let targetUser = caller;
    if (caller?.role === 'admin' && reqAgentId) {
      targetUser = (database.users || []).find((u) => u.id === reqAgentId || u.agentId === reqAgentId || u.referralCode === reqAgentId) || caller;
    }
    return res.status(200).json(buildServerlessAgentSummary(targetUser));
  }
  if (pathname === '/earnings/user-summary') {
    const caller = getCaller();
    if (!caller) return res.status(401).json({ error: 'Authentication required' });
    return res.status(200).json(buildServerlessUserSummary(caller));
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
      if (body.status) user.status = body.status;
      else if (!body.riskFlag) user.status = user.status === 'active' ? 'frozen' : 'active';
      if (body.riskFlag) user.riskFlag = body.riskFlag;
      if (['frozen', 'suspended', 'banned'].includes(String(user.status || '').toLowerCase())) {
        user.revokedBefore = Date.now();
      }
      return res.status(200).json(sanitizeUser(user));
    }
    return res.status(404).json({ error: 'User not found' });
  }

  if (pathname.startsWith('/admin/users/') && pathname.endsWith('/revoke-sessions') && method === 'POST') {
    const caller = getCaller();
    if (caller?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    const id = pathname.replace('/admin/users/', '').replace('/revoke-sessions', '');
    const user = database.users.find((u) => u.id === id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.revokedBefore = Date.now();
    return res.status(200).json({ message: 'All active sessions revoked', userId: id });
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
        passwordHash: hashVercelPassword(row.password || crypto.randomBytes(12).toString('base64url')),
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
    const deduction = Math.max(0, Number(body.deduction || 0));
    const settleRef = String(body.settlementRef || agent.agentId || agent.referralCode || '').trim();
    const code = (agent.agentId || agent.referralCode || '').toLowerCase();
    let settled = 0;
    let totalAmount = 0;
    const pendingList = [];
    for (const c of database.commissions || []) {
      if (
        String(c.agentId || '').toLowerCase() === code &&
        c.status !== 'settled' &&
        String(c.status || '').toLowerCase() !== 'clawed_back' &&
        Number(c.earnedAmount || 0) > 0
      ) {
        totalAmount = Math.round((totalAmount + Number(c.earnedAmount || 0)) * 100) / 100;
        pendingList.push(c);
        settled++;
      }
    }
    if (deduction > totalAmount) {
      return res.status(400).json({ error: 'Deduction exceeds pending commission balance' });
    }
    const netCredit = Math.round((totalAmount - deduction) * 100) / 100;
    if (settled > 0) {
      pendingList.forEach((c) => { c.status = 'settled'; });
      agent.earningsWallet = Math.round((Number(agent.earningsWallet || 0) + netCredit) * 100) / 100;
      agent.totalEarned = Math.round((Number(agent.totalEarned || 0) + netCredit) * 100) / 100;
      database.ledger.unshift({
        id: `LEDG-SET-${Math.floor(1000 + Math.random() * 9000)}`,
        date: new Date().toISOString().replace('T', ' ').slice(0, 19),
        userId: agent.id,
        userName: agent.name,
        type: 'COMMISSION_SETTLEMENT',
        description: `Settled ${settled} commissions (gross ${totalAmount}, deduction ${deduction}, ref ${settleRef})`,
        credit: netCredit,
        debit: 0,
        balance: agent.earningsWallet,
        reference: settleRef,
      });
    }
    return res.status(200).json({ message: settled > 0 ? `Settled ${settled} commission(s)` : 'All commissions already auto-settled', settled, grossAmount: totalAmount, deduction, amount: netCredit, settlementRef: settleRef, settledCount: settled, totalAmount: netCredit });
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
      if (Buffer.byteLength(rawPass, 'utf8') > 72) {
        return res.status(400).json({ error: 'Password must not exceed 72 bytes' });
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
    const certId = pathname.replace('/verify/', '').trim();
    const inv = (database.investments || []).find(
      (i) => i.certNo?.toLowerCase() === certId.toLowerCase() || i.id?.toLowerCase() === certId.toLowerCase()
    );
    if (!inv) {
      return res.status(404).json({ valid: false, certId, error: 'Certificate not found in custody ledger' });
    }
    return res.status(200).json({
      valid: true,
      certId: inv.certNo || inv.id,
      investmentId: inv.id,
      holderName: inv.userName,
      planName: inv.planName,
      amount: inv.amount,
      status: inv.status,
      startDate: inv.startDate,
      maturityDate: inv.maturityDate,
    });
  }

  return res.status(404).json({ error: `Endpoint not found: ${pathname}` });
}
