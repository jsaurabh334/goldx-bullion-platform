import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp, DEFAULT_COMMISSION_RATES } from '../context/AppContext';
import { DEMO_MODE } from '../config';
import {
  ShieldAlert,
  Briefcase,
  User,
  Sparkles,
  TrendingUp,
  ArrowRight,
  ShieldCheck,
  QrCode,
  Layers,
  Award,
  Coins,
  ChevronRight,
  CheckCircle,
  Zap,
  Lock,
  Building,
} from 'lucide-react';
import { formatUSDT } from '../utils/formatters';
import { BrandLogo } from '../components/common/BrandLogo';

export const LandingPage = () => {
  const { switchDemoRole, cmsContent, commissionRates } = useApp();
  const rates = Array.isArray(commissionRates) && commissionRates.length >= 21 ? commissionRates : DEFAULT_COMMISSION_RATES;
  const totalRatePct = rates.reduce((s, r) => s + Number(r || 0), 0);
  const navigate = useNavigate();
  const [calcAmount, setCalcAmount] = useState(500);
  const fxChange = cmsContent?.goldTicker?.rateChange24h || '';

  const dailyReturn = calcAmount * 0.003333;
  const ninetyDayReturn = dailyReturn * 90;
  const level1Bonus = (calcAmount * Number(rates[0] ?? 3)) / 100;

  const handleLaunchRole = async (role) => {
    // Production has no one-click role launcher: send the visitor to sign in
    // with the credentials issued for the portal they want to use.
    if (!DEMO_MODE) {
      navigate(role === 'admin' || role === 'agent' ? `/login?role=${role}` : '/login');
      return;
    }
    await switchDemoRole(role);
    if (role === 'admin') navigate('/admin');
    else navigate('/agent');
  };

  return (
    <div className="min-h-screen bg-[#fcfaf5] text-slate-900 selection:bg-amber-100 selection:text-amber-950">
      {/* Top Forex USDT Ticker */}
      <div className="w-full bg-slate-900 text-white py-2 px-4 text-xs font-medium">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-amber-400 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Live Forex USDT Desk (XAU/USD • EUR/USD):
            </span>
            <span className="font-mono font-bold text-white">100% USDT Settled</span>
            {fxChange && (
              <span className="text-emerald-400 font-mono text-[11px] font-semibold">{fxChange} 24h</span>
            )}
          </div>
          <div className="hidden md:flex items-center gap-4 text-slate-300 text-xs">
            <span>Segregated Forex USDT Liquidity</span>
            <span>•</span>
            <span>Daily FD Wallet Payouts</span>
            <span>•</span>
            <span className="text-amber-400 font-semibold">21-Level Unilevel Commission Network</span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="sticky top-0 z-40 border-b border-[#e7dec7] bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between h-16 px-4 sm:px-6">
          <Link to="/" className="group">
            <BrandLogo variant="full" size="md" subtitle="Forex USDT & Partner Desk" />
          </Link>

          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#roles" className="hover:text-slate-900 transition">Two Portals</a>
            <a href="#calculator" className="hover:text-slate-900 transition">Returns Calculator</a>
            <a href="#mlm" className="hover:text-slate-900 transition">Referral Commission</a>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white shadow-sm transition"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-16 pb-20 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
            <Sparkles size={14} className="text-amber-600" /> Next-Generation Forex USDT &amp; Partner Network
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.15]">
            Trade Smart in Forex USDT. <br className="hidden sm:inline" />
            <span className="text-amber-600">Earn Daily Yields</span> &amp; Grow Your Team.
          </h1>

          <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            A comprehensive fintech platform featuring dedicated portals for <strong>Super Admins</strong> and unified <strong>Partner &amp; Investor</strong> accounts. Managed Forex USDT yield plans, wallets, KYC, and commissions in one place.
          </p>

          {/* Quick Launch Buttons for 2 Portals */}
          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => handleLaunchRole('admin')}
              className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-sm hover:shadow transition flex items-center gap-2"
            >
              <ShieldAlert size={16} className="text-amber-400" /> {DEMO_MODE ? 'Launch Super Admin Portal' : 'Admin Sign In'}
            </button>
            <button
              onClick={() => handleLaunchRole('agent')}
              className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm hover:shadow transition flex items-center gap-2"
            >
              <Briefcase size={16} /> {DEMO_MODE ? 'Launch Partner & Investor Portal' : 'Partner & Investor Sign In'}
            </button>
          </div>

          {/* Trust badges */}
          <div className="pt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><ShieldCheck size={16} className="text-emerald-600" /> 100% Forex USDT Managed Liquidity</span>
            <span className="flex items-center gap-1.5"><Building size={16} className="text-blue-600" /> Segregated Institutional Accounts</span>
            <span className="flex items-center gap-1.5"><Lock size={16} className="text-slate-700" /> 256-bit Bank Grade Security</span>
          </div>
        </div>
      </section>

      {/* Two Unified Portals Interactive Section */}
      <section id="roles" className="py-16 px-4 sm:px-6 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Two Unified Portals — Admin &amp; Partner Investor
            </h2>
            <p className="text-sm text-slate-500">
              Super Admin controls operations while every Partner &amp; Investor accesses all Forex USDT plans, wallets, KYC, referrals, and commissions in one portal.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            {/* Super Admin Card */}
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 shadow-sm hover:shadow-md transition space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center">
                    <ShieldAlert size={20} />
                  </div>
                  <span className="px-2.5 py-0.5 text-xs font-bold uppercase rounded-full bg-red-100 text-red-700">
                    Platform Control
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">1. Super Admin Portal</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Complete business overview in 5 seconds: agent & user controls, deposit/withdrawal approvals, bank credentials, and AML audit trail.
                </p>
                <ul className="space-y-2 text-xs text-slate-700 pt-2">
                  <li className="flex items-center gap-2">
                    <CheckCircle size={14} className="text-emerald-600" /> Real-time financial metrics & ledger
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle size={14} className="text-emerald-600" /> 1-click deposit & withdrawal approvals
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle size={14} className="text-emerald-600" /> Agent-to-user hierarchy management
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle size={14} className="text-emerald-600" /> Configurable 5-level commission engine
                  </li>
                </ul>
              </div>
              <button
                onClick={() => handleLaunchRole('admin')}
                className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-sm"
              >
                {DEMO_MODE ? 'Access Admin Portal' : 'Sign In as Admin'} <ChevronRight size={14} />
              </button>
            </div>

            {/* Unified Partner & Investor Card */}
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 shadow-sm hover:shadow-md transition space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                    <Briefcase size={20} />
                  </div>
                  <span className="px-2.5 py-0.5 text-xs font-bold uppercase rounded-full bg-amber-100 text-amber-800">
                    Partner &amp; Investor
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">2. Unified Partner &amp; Investor Portal</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Invest in Forex USDT daily yield contracts (~10% to 12%/mo), deposit &amp; withdraw in USDT/INR, share QR referral campaigns, and track 5-tier commissions in one portal.
                </p>
                <ul className="space-y-2 text-xs text-slate-700 pt-2">
                  <li className="flex items-center gap-2">
                    <CheckCircle size={14} className="text-emerald-600" /> Forex USDT yield plans (~10% to 12% per month)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle size={14} className="text-emerald-600" /> Instant Top-Up &amp; USDT (BEP-20 / TRC-20) withdrawals
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle size={14} className="text-emerald-600" /> Unique Partner ID, QR poster &amp; UTM campaign analytics
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle size={14} className="text-emerald-600" /> Multi-tier team tracking, KYC &amp; Form 16A TDS ledger
                  </li>
                </ul>
              </div>
              <button
                onClick={() => handleLaunchRole('agent')}
                className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-sm"
              >
                {DEMO_MODE ? 'Access Partner & Investor Portal' : 'Sign In as Partner & Investor'} <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Investment Calculator Section */}
      <section id="calculator" className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto rounded-2xl bg-white border border-slate-200 p-6 sm:p-10 shadow-sm space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                PROFIT ESTIMATOR
              </span>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight mt-2">
                Simulate Your Investment & Returns
              </h2>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-xs text-slate-500 font-medium">Selected Capital</span>
              <h3 className="text-2xl font-bold text-slate-900 font-mono">
                {formatUSDT(calcAmount)}
              </h3>
            </div>
          </div>

          <div>
            <input
              type="range"
              min="100"
              max="50000"
              step="100"
              value={calcAmount}
              onChange={(e) => setCalcAmount(Number(e.target.value))}
              className="w-full accent-slate-900 cursor-pointer h-2 bg-slate-200 rounded-lg"
            />
            <div className="flex justify-between text-xs text-slate-500 mt-2 font-mono">
              <span>100 USDT</span>
              <span>25,000 USDT</span>
              <span>50,000 USDT</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <span className="text-xs text-slate-500 font-medium uppercase">Daily FD Wallet Credit</span>
              <h4 className="text-xl font-bold text-emerald-700 mt-1 font-mono">
                +{formatUSDT(dailyReturn)}
              </h4>
              <span className="text-[11px] text-slate-500">0.3333% daily (10%/mo base FD)</span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <span className="text-xs text-slate-500 font-medium uppercase">3-Month (90d) FD Profit</span>
              <h4 className="text-xl font-bold text-amber-700 mt-1 font-mono">
                {formatUSDT(ninetyDayReturn)}
              </h4>
              <span className="text-[11px] text-slate-500">30.0% net ROI · up to 16.66%/mo (12M)</span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <span className="text-xs text-slate-500 font-medium uppercase">Level-1 Agent Commission</span>
              <h4 className="text-xl font-bold text-slate-900 mt-1 font-mono">
                {formatUSDT(level1Bonus)}
              </h4>
              <span className="text-[11px] text-slate-500">{Number(rates[0] ?? 3).toFixed(2)}% direct sponsor bonus</span>
            </div>
          </div>
        </div>
      </section>

      {/* 21-Level Unilevel MLM Structure Breakdown */}
      <section id="mlm" className="py-16 px-4 sm:px-6 bg-white border-t border-[#e7dec7]">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              21-Level Unilevel Commission Structure ({totalRatePct.toFixed(2)}% Total)
            </h2>
            <p className="text-sm text-slate-500">
              Unlimited partners allowed at every level across 21 generations deep with automated overrides.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
            {[
              { level: 'Level 1', pct: `${Number(rates[0] ?? 3).toFixed(2)}%`, label: 'Direct Sponsor', bonus: 'Unlimited direct partners' },
              { level: 'Level 2', pct: `${Number(rates[1] ?? 2).toFixed(2)}%`, label: 'Sub-Referral', bonus: 'Unlimited Level 2 width' },
              { level: 'Level 3', pct: `${Number(rates[2] ?? 1.5).toFixed(2)}%`, label: 'Team Leader', bonus: 'Third generation override' },
              { level: 'Level 4', pct: `${Number(rates[3] ?? 1).toFixed(2)}%`, label: 'Regional Pool', bonus: 'Fourth generation volume' },
              { level: 'Levels 5–10', pct: `${Number(rates[4] ?? 0.5).toFixed(2)}%`, label: 'Mid-Tier Pool', bonus: '6 tiers · each level' },
              { level: 'Levels 11–15', pct: `${Number(rates[10] ?? 0.2).toFixed(2)}%`, label: 'Deep Network', bonus: '5 tiers · each level' },
              { level: 'Levels 16–21', pct: `${Number(rates[15] ?? 0.1).toFixed(2)}%`, label: 'Executive Depth', bonus: '6 tiers · each level' },
            ].map((tier) => (
              <div
                key={tier.level}
                className="p-5 rounded-xl bg-[#fcfaf5] border border-[#e7dec7] fintech-card-hover text-center space-y-2"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded">
                  {tier.level}
                </span>
                <h3 className="text-xl font-bold text-slate-900 font-mono pt-1">{tier.pct}</h3>
                <p className="text-xs font-bold text-slate-800">{tier.label}</p>
                <p className="text-[11px] text-slate-500 leading-tight">{tier.bonus}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-10 px-4 sm:px-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900">GOLD FX PLATFORM</span>
            <span>• Built with React & Go Lang</span>
          </div>
          <div className="flex items-center gap-6">
            <span>256-bit SSL Encrypted</span>
            <span>PCI-DSS Compliant</span>
            <span>KYC / AML Verified</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
