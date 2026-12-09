import React, { useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useApp, DEFAULT_COMMISSION_RATES } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import {
  QrCode,
  Copy,
  Check,
  Share2,
  Download,
  Send,
  Printer,
  Sparkles,
  ExternalLink,
  MessageSquare,
  FileDown,
} from 'lucide-react';

export const AgentReferrals = () => {
  const { currentUser, userReferrals, commissions, campaigns, commissionRates, showToast } = useApp();
  const l1Rate = Number((Array.isArray(commissionRates) && commissionRates[0] != null ? commissionRates[0] : DEFAULT_COMMISSION_RATES[0]));
  const [copied, setCopied] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState(null);
  const qrRef = useRef(null);

  const myReferrals = userReferrals || [];
  const agentCode = currentUser?.agentId || currentUser?.referralCode || '';
  const normCode = String(agentCode || '').toLowerCase();
  const earnedFor = (memberId) =>
    (commissions || [])
      .filter((c) => c.fromUserId === memberId && String(c.agentId || '').toLowerCase() === normCode)
      .reduce((sum, c) => sum + (Number(c.earnedAmount) || 0), 0);

  const referralLink = `${window.location.origin}/register?ref=${agentCode}`;
  const promoText = `Join Gold FX under official Partner Sponsor ${currentUser?.name || 'Partner'} (${agentCode}). Earn daily yields on Forex USDT managed contracts. Register here: ${referralLink}`;

  const directReferrals = myReferrals.filter((r) => Number(r.level || 1) === 1);
  const fundedReferrals = myReferrals.filter((r) => Number(r.totalInvested || 0) > 0 || r.isActivated);
  const myCampaigns = campaigns || [];
  const totalClicks = myCampaigns.reduce((sum, c) => sum + (Number(c.clicks) || 0), 0);
  const totalNetworkVolume = myReferrals.reduce((sum, r) => sum + (Number(r.totalInvested) || 0), 0);
  const registrationsCount = myReferrals.length;
  const fundedCount = fundedReferrals.length;
  const leadToInvestPct = registrationsCount > 0 ? Math.round((fundedCount / registrationsCount) * 1000) / 10 : 0;
  const clickToLeadPct = totalClicks > 0 ? Math.round((registrationsCount / totalClicks) * 1000) / 10 : 0;
  const funnelMax = Math.max(totalClicks, registrationsCount, fundedCount, 1);
  const clickShare = Math.round((totalClicks / funnelMax) * 100);
  const leadShare = Math.round((registrationsCount / funnelMax) * 100);
  const fundedShare = Math.round((fundedCount / funnelMax) * 100);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(referralLink);
    } catch {}
    setCopied(true);
    showToast('Referral URL copied to clipboard.', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsApp = () => {
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(promoText)}`, '_blank');
  };

  const handleTelegram = () => {
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent(promoText)}`,
      '_blank'
    );
  };

  const handleTwitter = () => {
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(promoText)}`,
      '_blank'
    );
  };

  // Download QR Code as PNG
  const handleDownloadPNG = () => {
    setDownloadingFormat('PNG');
    try {
      const svg = qrRef.current.querySelector('svg');
      const svgData = new XMLSerializer().serializeToString(svg);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      canvas.width = 600;
      canvas.height = 600;

      img.onload = () => {
        // Draw white background
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, 600, 600);
        // Draw QR centered with padding
        ctx.drawImage(img, 50, 50, 500, 500);

        const pngFile = canvas.toDataURL('image/png');
        const downloadLink = document.createElement('a');
        downloadLink.download = `goldfx_referral_qr_${agentCode}.png`;
        downloadLink.href = pngFile;
        downloadLink.click();
        setDownloadingFormat(null);
      };

      img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
    } catch {
      setDownloadingFormat(null);
    }
  };

  // Download QR Code as SVG vector
  const handleDownloadSVG = () => {
    setDownloadingFormat('SVG');
    try {
      const svg = qrRef.current.querySelector('svg');
      const svgData = new XMLSerializer().serializeToString(svg);
      const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `goldfx_referral_qr_${agentCode}.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setDownloadingFormat(null);
    } catch {
      setDownloadingFormat(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
              Referral Suite &amp; QR Assets
            </h1>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
              {l1Rate}% Direct Tier
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Share sponsor links, download QR posters, and track downline conversion
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center gap-1.5"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy Link'}</span>
          </button>
        </div>
      </div>

      {/* Direct Referral Conversion Funnel (Live Data) */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk'] flex items-center gap-2">
              <Sparkles size={18} className="text-amber-500" /> Lead Conversion Velocity Funnel
            </h3>
            <p className="text-xs text-slate-500">Live conversion funnel from campaign link clicks to funded Forex USDT contracts</p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold tabular-nums bg-emerald-100 text-emerald-800 border border-emerald-300 self-start sm:self-auto">
            {leadToInvestPct}% Lead-to-Funded Rate
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 tabular-nums">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Campaign Clicks</span>
            <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{totalClicks}</span>
            <span className="text-[10px] text-slate-500">Across {myCampaigns.length} active link(s)</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Downline Signups</span>
            <span className="text-xl font-bold font-mono text-blue-700 mt-1 block">{registrationsCount} Partners</span>
            <span className="text-[10px] text-slate-600 font-semibold">{directReferrals.length} direct · {totalClicks > 0 ? `${clickToLeadPct}% click-to-lead` : 'Organic + invite links'}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200">
            <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">Funded Investors</span>
            <span className="text-xl font-bold font-mono text-emerald-800 mt-1 block">{fundedCount} Active</span>
            <span className="text-[10px] text-emerald-700 font-bold">{leadToInvestPct}% conversion</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200">
            <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">Downline Capital</span>
            <span className="text-xl font-bold font-mono text-amber-900 mt-1 block">{formatUSDT(totalNetworkVolume, false)}</span>
            <span className="text-[10px] text-amber-700 font-semibold">L1–L5 active volume</span>
          </div>
        </div>

        {/* Funnel Progress Indicator */}
        <div className="space-y-1.5 pt-1 tabular-nums">
          <div className="flex justify-between text-[11px] font-semibold text-slate-600">
            <span>Campaign Clicks ({totalClicks})</span>
            <span>Accounts Created ({registrationsCount})</span>
            <span>Funded Contracts ({fundedCount})</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-slate-100 h-2 rounded-full overflow-hidden">
              <div style={{ width: `${clickShare}%` }} className="bg-slate-500 h-full rounded-full transition-all" />
            </div>
            <div className="bg-slate-100 h-2 rounded-full overflow-hidden">
              <div style={{ width: `${leadShare}%` }} className="bg-blue-500 h-full rounded-full transition-all" />
            </div>
            <div className="bg-slate-100 h-2 rounded-full overflow-hidden">
              <div style={{ width: `${fundedShare}%` }} className="bg-emerald-500 h-full rounded-full transition-all" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Printable QR Code Display */}
        <div className="p-6 rounded-xl bg-white border border-slate-200 flex flex-col items-center text-center space-y-5">
          <div className="space-y-1">
            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
              Partner Sponsor QR
            </span>
            <h3 className="text-base font-semibold text-slate-900 pt-1">
              Scan to Register in Downline
            </h3>
            <p className="text-xs text-slate-500">
              Sponsor: <strong className="text-slate-800">{currentUser?.name}</strong> (<span className="font-mono font-semibold text-amber-700">{agentCode}</span>)
            </p>
          </div>

          <div
            ref={qrRef}
            className="p-4 bg-white rounded-xl border border-slate-200 flex items-center justify-center"
          >
            <QRCodeSVG
              value={referralLink}
              size={200}
              level="H"
              includeMargin={false}
              bgColor="#FFFFFF"
              fgColor="#0F172A"
            />
          </div>

          {/* Direct Partner URL Card */}
          <div className="w-full p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-left">
            <span className="text-slate-400 font-semibold uppercase text-[10px] tracking-wider block">
              Referral URL
            </span>
            <p className="font-mono text-slate-900 font-medium break-all mt-0.5 text-xs select-all">
              {referralLink}
            </p>
          </div>

          {/* Asset Download Action Buttons */}
          <div className="w-full grid grid-cols-3 gap-2 text-xs">
            <button
              onClick={handleDownloadPNG}
              disabled={downloadingFormat === 'PNG'}
              className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold transition flex items-center justify-center gap-1.5 shadow-xs"
              title="Download high-resolution PNG for social media and brochures"
            >
              <Download size={13} className="text-amber-400" />
              <span>PNG (600px)</span>
            </button>

            <button
              onClick={handleDownloadSVG}
              disabled={downloadingFormat === 'SVG'}
              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold transition flex items-center justify-center gap-1.5 border border-slate-200"
              title="Download infinite resolution SVG vector"
            >
              <FileDown size={13} />
              <span>SVG Vector</span>
            </button>

            <button
              onClick={() => window.print()}
              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold transition flex items-center justify-center gap-1.5 border border-slate-200"
              title="Print physical offline office standee poster"
            >
              <Printer size={13} />
              <span>Print Poster</span>
            </button>
          </div>
        </div>

        {/* 1-Click Multi-Channel Sharing & Conversion Benefits */}
        <div className="p-6 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                Direct Social Outreach
              </span>
              <h3 className="text-xl font-bold text-slate-900 font-['Space_Grotesk'] pt-1">
                Fast Multi-Platform Invite Dispatch
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                When an investor registers using your link, they are automatically placed in your Level 1 downline. You immediately earn <strong>{l1Rate.toFixed(2)}% direct commission</strong> on all their Forex USDT investments and recurring renewals.
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                onClick={handleCopy}
                className="w-full py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition flex items-center justify-center gap-2 border border-slate-200"
              >
                {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                <span>{copied ? 'Link Copied to Clipboard!' : 'Copy Invitation Link'}</span>
              </button>

              <button
                onClick={handleWhatsApp}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-2"
              >
                <Share2 size={16} />
                <span>Share via WhatsApp</span>
              </button>

              <button
                onClick={handleTelegram}
                className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-2"
              >
                <Send size={16} />
                <span>Share on Telegram Channel</span>
              </button>

              <button
                onClick={handleTwitter}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-2"
              >
                <ExternalLink size={16} className="text-amber-400" />
                <span>Broadcast on X / Twitter</span>
              </button>
            </div>
          </div>

          {/* Pre-formatted Message Template */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
            <span className="font-bold text-slate-900 block text-[11px] uppercase tracking-wider">
              Pre-composed Invitation Message:
            </span>
            <p className="italic text-[11px] leading-relaxed text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200 font-sans">
              "{promoText}"
            </p>
          </div>
        </div>
      </div>

      {/* Multi-Tier Referral Network Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden space-y-4 p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Downline Directory (L1–L21 • Unlimited Width)
            </h2>
            <p className="text-xs text-slate-500">
              Direct and multi-tier partners across up to 21 levels under your sponsor code
            </p>
          </div>
          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold font-mono tabular-nums">
            {myReferrals.length} members
          </span>
        </div>

        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Downline Directory">
          <table className="w-full text-left text-xs min-w-[700px] tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider font-semibold sticky top-0 z-10">
              <tr>
                <th scope="col" className="py-3 px-4">Member Code</th>
                <th scope="col" className="py-3 px-4">Partner Name</th>
                <th scope="col" className="py-3 px-4">Tier / Activation</th>
                <th scope="col" className="py-3 px-4">Active Forex USDT</th>
                <th scope="col" className="py-3 px-4 text-right">Commission Earned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myReferrals.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 text-sm">
                    No partners registered under your code yet. Share your link or QR code above to start earning!
                  </td>
                </tr>
              ) : (
                myReferrals.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-4 px-4 font-mono font-semibold text-slate-700 text-xs sm:text-sm">{r.referralCode}</td>
                    <td className="py-4 px-4 font-bold text-slate-900 text-sm">{r.name}</td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${Number(r.level || 1) === 1 ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>
                          L{r.level || 1}{Number(r.level || 1) === 1 ? ' Direct' : ''}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${r.isActivated ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                          {r.isActivated ? 'Activated' : 'Unactivated'}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4 font-mono font-bold text-slate-900 text-sm">
                      {formatUSDT(r.totalInvested || 0)}
                    </td>
                    <td className="py-4 px-4 text-right font-mono font-bold text-emerald-700 text-sm sm:text-base">
                      +{formatUSDT(earnedFor(r.id))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
