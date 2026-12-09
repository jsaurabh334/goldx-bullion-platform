import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { QrCode, Plus, Share2, Copy, Check, Download, TrendingUp, Users, ArrowUpRight, Megaphone, X } from 'lucide-react';

export const AgentCampaigns = () => {
  const { campaigns, createCampaign, currentUser } = useApp();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [campName, setCampName] = useState('');
  const [campTag, setCampTag] = useState('');
  const [copiedTag, setCopiedTag] = useState(null);
  const [copiedPitch, setCopiedPitch] = useState(null);

  const agentCode = currentUser?.agentId || currentUser?.referralCode || '';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const referralLink = `${origin}/register?ref=${agentCode}`;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!campName || !campTag) return;
    await createCampaign({
      agentId: agentCode,
      name: campName,
      tag: campTag.toLowerCase().replace(/\s+/g, '_'),
    });
    setShowCreateModal(false);
    setCampName('');
    setCampTag('');
  };

  const handleCopyLink = async (tag) => {
    const link = `${window.location.origin}/register?ref=${agentCode}&camp=${tag}`;
    try {
      await navigator.clipboard?.writeText(link);
    } catch {}
    setCopiedTag(tag);
    setTimeout(() => setCopiedTag(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Referral Campaigns
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track campaign link clicks, signups, and funded volume
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus size={15} strokeWidth={1.75} className="text-emerald-400" />
          <span>New Campaign Link</span>
        </button>
      </div>

      {/* Bonanza Qualification Bar */}
      {(() => {
        const targetVolume = 150000;
        const currentVolume = Number(currentUser?.teamVolume || 0);
        const pct = Math.min(100, Math.round((currentVolume / targetVolume) * 1000) / 10);
        const remaining = Math.max(0, targetVolume - currentVolume);
        return (
          <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-medium text-[11px] uppercase tracking-wider inline-block">
                  Leadership Bonanza
                </span>
                <h2 className="text-base font-semibold text-slate-900">
                  Dubai Leadership Conclave 2026
                </h2>
                <p className="text-xs text-slate-500">
                  150,000 USDT team volume target
                </p>
              </div>

              <div className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-right shrink-0 tabular-nums">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Target</span>
                <span className="text-sm font-semibold text-amber-400 font-mono">150,000 USDT</span>
              </div>
            </div>

            <div className="space-y-1.5 pt-1 tabular-nums">
              <div className="flex justify-between text-xs font-medium">
                <span className="text-slate-600">Qualification Volume</span>
                <span className="font-mono text-emerald-700 font-semibold">
                  {currentVolume.toLocaleString()} / {targetVolume.toLocaleString()} USDT ({pct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div style={{ width: `${pct}%` }} className="h-full bg-emerald-600 rounded-full transition-all" />
              </div>
              <span className="text-[11px] text-slate-500 block">
                {remaining === 0
                  ? 'Qualification volume achieved.'
                  : <>Remaining: <strong>{remaining.toLocaleString()} USDT</strong></>}
              </span>
            </div>
          </div>
        );
      })()}

      {/* Campaigns Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 tabular-nums">
            Campaigns ({(campaigns || []).length})
          </h3>
          <span className="text-xs text-slate-500">Real-time funnel attribution</span>
        </div>

        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Referral Campaigns">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider font-semibold sticky top-0 z-10">
              <tr>
                <th scope="col" className="py-3 px-4">Campaign</th>
                <th scope="col" className="py-3 px-4">Tag Link</th>
                <th scope="col" className="py-3 px-4 text-center">Clicks</th>
                <th scope="col" className="py-3 px-4 text-center">Signups</th>
                <th scope="col" className="py-3 px-4 text-center">Funded</th>
                <th scope="col" className="py-3 px-4">Volume</th>
                <th scope="col" className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(campaigns || []).map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/60 transition">
                  <td className="py-3.5 px-4 font-bold text-slate-900">{c.name}</td>
                  <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                    <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-700 font-semibold">
                      ?camp={c.tag}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono font-semibold text-slate-800">{c.clicks}</td>
                  <td className="py-3.5 px-4 text-center font-mono font-semibold text-slate-800">{c.signups}</td>
                  <td className="py-3.5 px-4 text-center font-mono font-bold text-emerald-700">
                    {c.conversions}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-slate-900 font-mono">
                    {formatUSDT(c.totalVolume)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => handleCopyLink(c.tag)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition inline-flex items-center gap-1"
                    >
                      {copiedTag === c.tag ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                      <span>{copiedTag === c.tag ? 'Copied' : 'Copy'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Marketing Kit Downloads */}
      <div className="bg-white rounded-2xl border border-[#e7dec7] shadow-xs p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
            Download Official Marketing Kit
          </h3>
          <p className="text-xs text-slate-500">
            Official collateral to present Gold FX $100+ USDT FD Plans &amp; 21-Level partner rewards.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#fcfaf5] border border-[#e7dec7] flex items-center justify-between">
            <div>
              <h4 className="text-xs font-bold text-slate-900">Investor Pitch Deck</h4>
              <p className="text-[11px] text-slate-500">Official briefing guide</p>
            </div>
            <button
              type="button"
              onClick={() => {
                const content = `GOLD FX — INSTITUTIONAL FOREX USDT PITCH DECK\nSponsor Agent: ${currentUser?.name || 'Partner'} (${agentCode})\nReferral Link: ${referralLink}\n\n1. $100+ USDT Fixed Deposit Plans: 3M (10%/mo), 6M (13.4%/mo), 12M (16.66%/mo)\n2. Daily Interest Credited Everyday directly into your FD Wallet\n3. 21-Level Unilevel Commission Structure (Unlimited Width per Tier)\n`;
                const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `goldfx_pitch_deck_${agentCode}.txt`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="p-2 rounded-xl bg-white border border-[#e7dec7] text-amber-800 hover:bg-amber-50"
              aria-label="Download Investor Pitch Deck"
            >
              <Download size={16} />
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#fcfaf5] border border-[#e7dec7] flex items-center justify-between">
            <div>
              <h4 className="text-xs font-bold text-slate-900">WhatsApp Story Creatives</h4>
              <p className="text-[11px] text-slate-500">Ready share kit with your code</p>
            </div>
            <button
              type="button"
              onClick={() => {
                const content = `GOLD FX — WHATSAPP & SOCIAL STORY KIT\nSponsor Code: ${agentCode}\nInvite URL: ${referralLink}\n\nHeadline: Earn Daily USDT FD Interest (Up to 16.66%/mo) + 21-Level Partner Commissions.\nCTA: Register using sponsor code ${agentCode} at ${referralLink}\n`;
                const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `goldfx_whatsapp_creatives_${agentCode}.txt`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="p-2 rounded-xl bg-white border border-[#e7dec7] text-amber-800 hover:bg-amber-50"
              aria-label="Download WhatsApp Story Creatives"
            >
              <Download size={16} />
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#fcfaf5] border border-[#e7dec7] flex items-center justify-between">
            <div>
              <h4 className="text-xs font-bold text-slate-900">Liquidity Audit Certificates</h4>
              <p className="text-[11px] text-slate-500">Custody verification brief</p>
            </div>
            <button
              type="button"
              onClick={() => {
                const content = `GOLD FX — LIQUIDITY CUSTODY & AUDIT BRIEF\nIssuer: Gold FX Forex Treasury Desk\nPartner: ${currentUser?.name || 'Partner'} (${agentCode})\nCustody Account: Segregated Tier-1 Forex USDT Liquidity Pool (BEP-20 & TRC-20)\n`;
                const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `goldfx_liquidity_audit_brief_${agentCode}.txt`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="p-2 rounded-xl bg-white border border-[#e7dec7] text-amber-800 hover:bg-amber-50"
              aria-label="Download Vault Custody Certificates"
            >
              <Download size={16} />
            </button>
          </div>
        </div>

        {/* 15.10 Ready-to-Copy Promotional Pitch Snippets (EN / HI) */}
        <div className="pt-4 border-t border-[#efe7d3] space-y-3">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Ready-to-Share Promotional Message Snippets (Instant Copy)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {/* English Pitch */}
            <div className="p-3.5 bg-[#fcfaf5] rounded-xl border border-[#e7dec7] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">English Pitch (WhatsApp / Telegram)</span>
                <button
                  type="button"
                  onClick={async () => {
                    const msg = `Earn daily FD interest credited straight to your FD Wallet on Gold FX ($100+ USDT plans: 10%/mo for 3M, 13.4%/mo for 6M, 16.66%/mo for 12M) + 21-Level Referral Rewards with USDT BEP-20/TRC-20 payouts. Register here: ${window.location.origin}/register?ref=${agentCode}`;
                    try { await navigator.clipboard?.writeText(msg); } catch {}
                    setCopiedPitch('en');
                    setTimeout(() => setCopiedPitch(null), 2000);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#e7dec7] text-slate-700 hover:bg-amber-50 font-semibold text-[11px] flex items-center gap-1 shadow-2xs"
                >
                  {copiedPitch === 'en' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                  {copiedPitch === 'en' ? 'Copied' : 'Copy Text'}
                </button>
              </div>
              <p className="text-slate-600 text-[11px] leading-relaxed font-sans">
                &ldquo;Earn daily FD interest in your FD Wallet on Gold FX (10% to 16.66%/mo on $100+ USDT FD plans) + 21-level partner rewards. Sponsor code: {agentCode}&rdquo;
              </p>
            </div>

            {/* Hindi Pitch */}
            <div className="p-3.5 bg-[#fcfaf5] rounded-xl border border-[#e7dec7] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">हिन्दी सन्देश (WhatsApp / SMS)</span>
                <button
                  type="button"
                  onClick={async () => {
                    const msg = `गोल्ड एफएक्स पर $100+ USDT FD प्लान्स (3 महीने 10%/माह, 6 महीने 13.4%/माह, 12 महीने 16.66%/माह) में निवेश करें और प्रतिदिन सीधे FD Wallet में ब्याज पाएं + 21 लेवल तक अनलिमिटेड नेटवर्क कमीशन। लिंक: ${window.location.origin}/register?ref=${agentCode}`;
                    try { await navigator.clipboard?.writeText(msg); } catch {}
                    setCopiedPitch('hi');
                    setTimeout(() => setCopiedPitch(null), 2000);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#e7dec7] text-slate-700 hover:bg-amber-50 font-semibold text-[11px] flex items-center gap-1 shadow-2xs"
                >
                  {copiedPitch === 'hi' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                  {copiedPitch === 'hi' ? 'कॉपी किया गया' : 'कॉपी करें'}
                </button>
              </div>
              <p className="text-slate-600 text-[11px] leading-relaxed font-sans">
                &ldquo;गोल्ड एफएक्स पर $100+ USDT FD प्लान्स में प्रतिदिन FD Wallet में ब्याज पाएं (16.66%/माह तक) + 21-लेवल अनलिमिटेड पार्टनर बोनस। कोड: {agentCode}&rdquo;
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-md bg-white border border-[#e7dec7] rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                Create Tracking Campaign Link
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-700 font-semibold block mb-1">Campaign Label</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Diwali Forex Campaign 2026"
                  value={campName}
                  onChange={(e) => setCampName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="text-slate-700 font-semibold block mb-1">URL Tag Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. diwali26"
                  value={campTag}
                  onChange={(e) => setCampTag(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition"
                >
                  Generate Campaign Tracking Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
