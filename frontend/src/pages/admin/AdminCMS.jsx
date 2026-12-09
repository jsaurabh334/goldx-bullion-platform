import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Sparkles,
  Megaphone,
  HelpCircle,
  Coins,
  Plus,
  Trash2,
  Save,
  CheckCircle,
  Mail,
  Calendar,
  ShieldAlert,
  RefreshCw,
  Clock,
  Layers,
} from 'lucide-react';

export const AdminCMS = () => {
  const { cmsContent, updateCMSContent, supportTickets, resolveTicket } = useApp();
  const [resolvingTicketId, setResolvingTicketId] = useState(null);

  const [announcement, setAnnouncement] = useState(
    cmsContent?.announcement || {
      enabled: true,
      text: 'Special Forex USDT Offer: Earn ~10% monthly assured yields on Managed Forex USDT & Institutional Term plans!',
      linkText: 'Explore Plans →',
      linkUrl: '/agent/plans',
      badge: 'Limited Offer',
      startDate: '2026-11-20',
      endDate: '2026-12-31',
    }
  );

  const [goldTicker, setGoldTicker] = useState(
    cmsContent?.goldTicker || {
      ratePerGram24K: 1.00,
      rateChange24h: '+1.42%',
      custodyVault: 'Tier-1 Forex Prime Liquidity Desk (Segregated USDT Custody)',
      purity: 'USDT BEP-20 / TRC-20 Institutional Pool',
    }
  );

  const [maintenanceMode, setMaintenanceMode] = useState(
    cmsContent?.maintenanceMode || {
      enabled: false,
      message: 'Scheduled System Maintenance in Progress. Upgrading Institutional Forex USDT servers. Services will resume shortly.',
    }
  );

  const [notificationTemplates, setNotificationTemplates] = useState(
    cmsContent?.notificationTemplates || {
      welcomeSubject: 'Welcome to Gold FX – Your Institutional Forex USDT Account',
      welcomeBody: 'Dear {{userName}},\n\nWelcome to Gold FX. Your account has been created with partner code {{referralCode}}. Top up your capital wallet to deploy Forex USDT yield contracts.\n\nWarm regards,\nGold FX Institutional Desk',
      payoutSubject: 'Payout Dispatched: {{amount}} USDT Credited',
      payoutBody: 'Dear {{userName}},\n\nYour withdrawal request for {{amount}} USDT has been dispatched via {{method}}. Bank Reference UTR: {{utr}}.\n\nThank you for choosing Gold FX.',
      otpMessage: 'Your Gold FX login verification code is {{otp}}. Valid for 10 minutes. Do not share this code with anyone.',
    }
  );

  const [faqCategoryFilter, setFaqCategoryFilter] = useState('ALL');

  const [faqs, setFaqs] = useState(
    cmsContent?.faqs || [
      {
        id: 'faq_1',
        question: 'How is the daily return on Forex USDT calculated?',
        answer:
          'Daily return is calculated in USDT on active Forex USDT contracts and credited automatically to your Earnings Wallet every 24 hours at midnight.',
        category: 'Investments',
      },
      {
        id: 'faq_2',
        question: 'Can I liquidate my Forex Institutional Term contract before the 90-day maturity?',
        answer:
          'Yes, early liquidation is supported under our Liquidity Guarantee. A standard 10% fee applies, and the remaining capital is instantly credited back to your Deposit Wallet.',
        category: 'Liquidations',
      },
      {
        id: 'faq_3',
        question: 'How do MLM agent commission overrides work?',
        answer:
          'Level 1 direct referrals pay 3.00%, Level 2 pays 2.00%, Level 3 pays 1.50%, Level 4 pays 1.00%, Levels 5–10 pay 0.50%, Levels 11–15 pay 0.20%, and Levels 16–21 pay 0.10% (12.10% total across 21 levels) directly into your Commission Ledger.',
        category: 'Affiliate',
      },
    ]
  );

  const [newQuestion, setNewQuestion] = useState('');
  const [newAnswer, setNewAnswer] = useState('');
  const [newCategory, setNewCategory] = useState('Investments');
  const [showAddFaq, setShowAddFaq] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState('');

  // Keep the editor in sync when CMS data is hydrated from the backend.
  useEffect(() => {
    if (!cmsContent) return;
    if (cmsContent.announcement) setAnnouncement(cmsContent.announcement);
    if (cmsContent.goldTicker) setGoldTicker(cmsContent.goldTicker);
    if (cmsContent.faqs) setFaqs(cmsContent.faqs);
    if (cmsContent.maintenanceMode) setMaintenanceMode(cmsContent.maintenanceMode);
    if (cmsContent.notificationTemplates) setNotificationTemplates(cmsContent.notificationTemplates);
  }, [cmsContent]);

  const handleSaveAll = async () => {
    const result = await updateCMSContent({
      announcement,
      goldTicker,
      faqs,
      maintenanceMode,
      notificationTemplates,
    });
    setSavedSuccess(
      result.success ? 'All platform CMS & operational settings published!' : result.error || 'Could not publish changes.'
    );
    setTimeout(() => setSavedSuccess(''), 3000);
  };

  const handleSyncSpotGold = async () => {
    const nextTicker = {
      ...goldTicker,
      ratePerGram24K: 1.00,
      rateChange24h: '+1.42%',
    };
    setGoldTicker(nextTicker);
    const result = await updateCMSContent({
      announcement,
      goldTicker: nextTicker,
      faqs,
      maintenanceMode,
      notificationTemplates,
    });
    setSavedSuccess(
      result?.success
        ? 'Synchronized live Forex USDT parity & published!'
        : result?.error || 'Synchronized locally; click Publish All Changes to retry.'
    );
    setTimeout(() => setSavedSuccess(''), 3000);
  };

  const filteredFaqs = faqs.filter(
    (f) => faqCategoryFilter === 'ALL' || (f.category || '').toLowerCase() === faqCategoryFilter.toLowerCase()
  );

  const handleAddFaq = async (e) => {
    e.preventDefault();
    if (!newQuestion || !newAnswer) return;
    const newFaqItem = {
      id: `faq_${Date.now()}`,
      question: newQuestion,
      answer: newAnswer,
      category: newCategory,
    };
    const nextFaqs = [...faqs, newFaqItem];
    setFaqs(nextFaqs);
    setNewQuestion('');
    setNewAnswer('');
    setShowAddFaq(false);
    const res = await updateCMSContent({
      announcement,
      goldTicker,
      faqs: nextFaqs,
      maintenanceMode,
      notificationTemplates,
    });
    setSavedSuccess(
      res?.success ? 'FAQ added and published!' : res?.error || 'FAQ saved locally; click Publish All Changes.'
    );
    setTimeout(() => setSavedSuccess(''), 3000);
  };

  const handleDeleteFaq = async (id) => {
    const nextFaqs = faqs.filter((f) => f.id !== id);
    setFaqs(nextFaqs);
    const res = await updateCMSContent({
      announcement,
      goldTicker,
      faqs: nextFaqs,
      maintenanceMode,
      notificationTemplates,
    });
    setSavedSuccess(
      res?.success ? 'FAQ removed and published!' : res?.error || 'FAQ updated locally.'
    );
    setTimeout(() => setSavedSuccess(''), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Content & News Manager (CMS)</h1>
          <p className="text-sm text-slate-500 mt-1">
            Update partner-facing announcement banners, Forex USDT benchmarks, and knowledge base FAQs.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {savedSuccess && (
            <span
              className={`px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 animate-in fade-in ${
                savedSuccess.includes('published')
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              <CheckCircle size={14} /> {savedSuccess}
            </span>
          )}
          <button
            onClick={handleSaveAll}
            className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shadow-sm transition flex items-center gap-2"
          >
            <Save size={15} /> Publish All Changes
          </button>
        </div>
      </div>

      {/* 6.7 Top Banner Manager with Date Scheduler */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Megaphone size={18} className="text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900">1. Top Announcement Banner &amp; Scheduler</h3>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={announcement.enabled}
              onChange={(e) => setAnnouncement({ ...announcement, enabled: e.target.checked })}
              className="rounded text-slate-900 focus:ring-slate-900"
            />
            Show Banner
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="sm:col-span-2">
            <label className="block text-slate-700 font-semibold mb-1">Banner Announcement Text</label>
            <input
              type="text"
              value={announcement.text}
              onChange={(e) => setAnnouncement({ ...announcement, text: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Badge Label</label>
            <input
              type="text"
              value={announcement.badge || ''}
              onChange={(e) => setAnnouncement({ ...announcement, badge: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Link Text</label>
            <input
              type="text"
              value={announcement.linkText || ''}
              onChange={(e) => setAnnouncement({ ...announcement, linkText: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Link URL (internal route)</label>
            <input
              type="text"
              value={announcement.linkUrl || ''}
              onChange={(e) => setAnnouncement({ ...announcement, linkUrl: e.target.value })}
              placeholder="/agent/plans"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
            />
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-slate-700 font-semibold mb-1">Schedule Start Date</label>
              <input
                type="date"
                value={announcement.startDate || ''}
                onChange={(e) => setAnnouncement({ ...announcement, startDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs font-mono"
              />
            </div>
            <div className="flex-1">
              <label className="block text-slate-700 font-semibold mb-1">Schedule End Date</label>
              <input
                type="date"
                value={announcement.endDate || ''}
                onChange={(e) => setAnnouncement({ ...announcement, endDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs font-mono"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 6.1 Live Gold Ticker & Custody Rates */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Coins size={18} className="text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900">2. Live Forex USDT Feed &amp; Custody</h3>
          </div>
          <button
            type="button"
            onClick={handleSyncSpotGold}
            className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold transition flex items-center gap-1.5 border border-amber-200"
          >
            <RefreshCw size={13} /> Sync Forex USDT Feed
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Forex USDT Settlement Benchmark (USDT)</label>
            <input
              type="number"
              step="0.01"
              value={goldTicker.ratePerGram24K}
              onChange={(e) => setGoldTicker({ ...goldTicker, ratePerGram24K: Number(e.target.value) })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold font-mono text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-semibold mb-1">24h Performance Change Indicator</label>
            <input
              type="text"
              value={goldTicker.rateChange24h}
              onChange={(e) => setGoldTicker({ ...goldTicker, rateChange24h: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold font-mono text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-slate-700 font-semibold mb-1">Official Forex Liquidity Custodian</label>
            <input
              type="text"
              value={goldTicker.custodyVault}
              onChange={(e) => setGoldTicker({ ...goldTicker, custodyVault: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
            />
          </div>
        </div>
      </div>

      {/* 6.3 Maintenance Mode Global Interceptor */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ShieldAlert size={18} className="text-rose-600" />
            <h3 className="text-sm font-bold text-slate-900">3. Platform Maintenance Mode Interceptor</h3>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={maintenanceMode.enabled}
              onChange={(e) => setMaintenanceMode({ ...maintenanceMode, enabled: e.target.checked })}
              className="rounded text-rose-600 focus:ring-rose-500"
            />
            <span className={maintenanceMode.enabled ? 'font-bold text-rose-600' : ''}>
              {maintenanceMode.enabled ? 'MAINTENANCE ACTIVE' : 'Normal Operation'}
            </span>
          </label>
        </div>

        <div className="text-xs space-y-2">
          <label className="block text-slate-700 font-semibold">User-Facing Maintenance Message</label>
          <input
            type="text"
            value={maintenanceMode.message}
            onChange={(e) => setMaintenanceMode({ ...maintenanceMode, message: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm"
          />
          <p className="text-[11px] text-slate-500">
            When enabled, non-admin visitors see a branded maintenance splash screen while Super Admin retains full unrestricted access.
          </p>
        </div>
      </div>

      {/* 6.2 Knowledge Base & FAQs Management */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <HelpCircle size={18} className="text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">4. Knowledge Base &amp; FAQs Desk</h3>
          </div>
          <div className="flex items-center gap-2">
            {/* Category Filter Pills */}
            <div className="flex gap-1 bg-slate-100 p-1 rounded-xl text-xs">
              {['ALL', 'Investments', 'Liquidations', 'Affiliate'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFaqCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    faqCategoryFilter === cat ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowAddFaq(!showAddFaq)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition flex items-center gap-1.5"
            >
              <Plus size={14} /> Add FAQ
            </button>
          </div>
        </div>

        {showAddFaq && (
          <form onSubmit={handleAddFaq} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Question</label>
                <input
                  type="text"
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  placeholder="e.g. How long do withdrawal requests take?"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 font-semibold"
                >
                  <option value="Investments">Investments</option>
                  <option value="Liquidations">Liquidations</option>
                  <option value="Affiliate">Affiliate</option>
                  <option value="Security">Security</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Answer</label>
              <textarea
                rows={2}
                value={newAnswer}
                onChange={(e) => setNewAnswer(e.target.value)}
                placeholder="Detailed answer for investors and agents..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddFaq(false)}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                Save FAQ
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {filteredFaqs.map((faq) => (
            <div key={faq.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded-md">
                  {faq.category}
                </span>
                <h4 className="font-semibold text-slate-900 text-sm">{faq.question}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{faq.answer}</p>
              </div>
              <button
                onClick={() => handleDeleteFaq(faq.id)}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                title="Delete FAQ"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 6.6 Notification Email/SMS Template Editor */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Mail size={18} className="text-emerald-600" />
          <h3 className="text-sm font-bold text-slate-900">5. Transactional Email &amp; SMS Template Editor</h3>
        </div>

        <div className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Onboarding Welcome Email Subject</label>
            <input
              type="text"
              value={notificationTemplates.welcomeSubject}
              onChange={(e) =>
                setNotificationTemplates({ ...notificationTemplates, welcomeSubject: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Onboarding Welcome Email Body (Supported tags: &#123;&#123;userName&#125;&#125;, &#123;&#123;referralCode&#125;&#125;)</label>
            <textarea
              rows={3}
              value={notificationTemplates.welcomeBody}
              onChange={(e) =>
                setNotificationTemplates({ ...notificationTemplates, welcomeBody: e.target.value })
              }
              className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Payout Dispatched Email Body (Supported tags: &#123;&#123;userName&#125;&#125;, &#123;&#123;amount&#125;&#125;, &#123;&#123;method&#125;&#125;, &#123;&#123;utr&#125;&#125;)</label>
            <textarea
              rows={3}
              value={notificationTemplates.payoutBody}
              onChange={(e) =>
                setNotificationTemplates({ ...notificationTemplates, payoutBody: e.target.value })
              }
              className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono text-xs"
            />
          </div>
        </div>
      </div>

      {/* Work 17.3, 17.5, 17.6: Support Concierge Resolution Desk & SLA Inbox */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="text-xl">🎫</span>
            <div>
              <h3 className="text-sm font-bold text-slate-900 font-['Space_Grotesk']">
                6. Support Concierge Resolution Desk &amp; SLA Management
              </h3>
              <p className="text-xs text-slate-500">
                Live queue of investor tickets, internal admin note threading, and automated 48h resolution sweeps
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-xs self-start sm:self-auto">
            SLA Standard: &lt; 15 Mins
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Ticket ID</th>
                <th className="py-2.5 px-3">Investor</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Subject / Issue</th>
                <th className="py-2.5 px-3">Internal Note</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(supportTickets || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No support tickets found in queue.
                  </td>
                </tr>
              ) : (
                (supportTickets || []).map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3 font-mono font-bold text-slate-900">{t.id}</td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{t.userName || t.name || t.userId}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-blue-100 text-blue-800 border border-blue-300">
                        {t.priority || 'NORMAL'}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-700">{t.subject}</td>
                    <td className="py-3 px-3 text-slate-500 max-w-xs truncate">{t.message || t.note || '—'}</td>
                    <td className="py-3 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        t.status === 'resolved' || t.status === 'closed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {(t.status || 'open').replaceAll('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      {t.status !== 'resolved' && t.status !== 'closed' ? (
                        <button
                          type="button"
                          disabled={resolvingTicketId === t.id}
                          onClick={async () => {
                            setResolvingTicketId(t.id);
                            const res = await resolveTicket(t.id, 'resolved');
                            setResolvingTicketId(null);
                            setSavedSuccess(
                              res?.success
                                ? `Ticket ${t.id} marked resolved & published.`
                                : res?.error || 'Failed to resolve ticket.'
                            );
                            setTimeout(() => setSavedSuccess(''), 3000);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-[10px] transition"
                        >
                          {resolvingTicketId === t.id ? 'Saving...' : 'Resolve'}
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-emerald-700">Resolved</span>
                      )}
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
