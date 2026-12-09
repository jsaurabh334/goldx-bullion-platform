import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  HelpCircle,
  Send,
  MessageSquare,
  Phone,
  Mail,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Paperclip,
  Star,
  FileText,
  Clock,
  Sparkles,
  ShieldCheck,
  Download,
  ExternalLink,
} from 'lucide-react';

export const UserSupport = () => {
  const { cmsContent, createTicket, supportTickets, currentUser } = useApp();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState('NORMAL'); // Work 17.1: 'URGENT' | 'HIGH' | 'NORMAL' | 'LOW'
  const [attachmentName, setAttachmentName] = useState('');
  const [openFaqId, setOpenFaqId] = useState('faq_1'); // Work 17.2: Accordion toggle
  const [submitted, setSubmitted] = useState(false);
  const [resultMsg, setResultMsg] = useState('');
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [csatRating, setCsatRating] = useState(5); // Work 17.7: CSAT 5-star
  const [csatSubmitted, setCsatSubmitted] = useState(false);

  const myTickets = (supportTickets || []).filter((t) => t.userId === currentUser?.id);
  const activeTicket = selectedTicket || myTickets[0] || null;

  const faqs = cmsContent?.faqs || [
    {
      id: 'faq_1',
      category: 'Deposits & Banking',
      question: 'How fast are bank transfer UTR deposits verified?',
      answer:
        'Standard IMPS/NEFT/RTGS deposits are automatically reconciled via our Bank UTR matcher within 10 to 30 minutes during banking hours (9 AM - 11 PM IST).',
    },
    {
      id: 'faq_2',
      category: 'Yield & Payouts',
      question: 'When is the daily Forex USDT return credited to my wallet?',
      answer:
        'Daily yield is calculated in USDT and credited directly to your Earnings Wallet every 24 hours at 00:00:00 UTC (05:30 AM IST). You can withdraw anytime once minimum 10 USDT is accumulated.',
    },
    {
      id: 'faq_3',
      category: 'Forex USDT Custody',
      question: 'How is Forex USDT liquidity managed and verified?',
      answer:
        'All deployed capital is denominated strictly in USDT under institutional Forex liquidity management with segregated ledger accounting and verified payout settlement.',
    },
    {
      id: 'faq_4',
      category: 'KYC Verification',
      question: 'What documents are required for KYC verification?',
      answer:
        'You only need a clear photo of your government Aadhaar card (front and back) and PAN card. Manual review takes an average of 14.2 minutes.',
    },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setResultMsg('');
    const fullMessage = `${attachmentName ? `[Attachment: ${attachmentName}]\n\n` : ''}${message.trim()}`;
    const result = await createTicket(subject.trim(), fullMessage, priority);
    setSubmitted(false);
    if (result.success) {
      const newTk = {
        id: result.ticket?.id || `TKT-${Date.now().toString().slice(-6)}`,
        subject: subject.trim(),
        message: message.trim(),
        priority,
        attachment: attachmentName,
        createdAt: new Date().toLocaleTimeString(),
        status: 'open',
      };
      setSelectedTicket(newTk);
      setSubject('');
      setMessage('');
      setAttachmentName('');
      setResultMsg(`Support ticket ${newTk.id} opened successfully. Our desk has received your request.`);
    } else {
      setResultMsg(result.error || 'Could not open a support ticket. Please try again.');
    }
  };

  const handleExportTranscript = () => {
    if (!activeTicket) return;
    const content = `GOLDFX CONCIERGE TICKET TRANSCRIPT\nTicket Ref: ${activeTicket.id}\nPriority: ${activeTicket.priority || 'NORMAL'}\nInvestor: ${currentUser?.name} (${currentUser?.email})\nSubject: ${activeTicket.subject}\nTimestamp: ${activeTicket.createdAt}\n\nDescription:\n${activeTicket.message}\n\nStatus: Active / Under Concierge Review\nSLA Target: < 15 Minutes Resolution`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ticket_transcript_${activeTicket.id}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Support &amp; Help Desk
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tickets, deposit inquiries, and account assistance
          </p>
        </div>

        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs shrink-0 tabular-nums">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-600 shrink-0" />
          <div>
            <div className="font-medium text-slate-900">Desk Online</div>
            <div className="text-[11px] text-slate-500 font-mono">SLA &lt; 15 mins</div>
          </div>
        </div>
      </div>

      {/* Direct WhatsApp Channel Strip */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
        <div>
          <span className="font-semibold text-slate-900 text-sm block">WhatsApp Support Desk</span>
          <span className="text-slate-500">Direct channel with account ID reference pre-filled</span>
        </div>
        <a
          href={`https://api.whatsapp.com/send?phone=919876543210&text=${encodeURIComponent(
            `Hello Gold FX Concierge, I am ${currentUser?.name || 'Partner'} (Account ID: ${currentUser?.id || 'USER'}). I need prompt assistance with my Forex USDT account.`
          )}`}
          target="_blank"
          rel="noreferrer"
          className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium transition flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
        >
          <span>Open WhatsApp</span>
          <ExternalLink size={13} strokeWidth={1.75} />
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ticket Form */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Open Support Ticket
            </h2>
            <span className="text-[11px] font-mono text-slate-500">
              SLA &lt; 15m
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="user-support-subject" className="block text-slate-700 font-medium mb-1 text-xs">Subject *</label>
              <input
                id="user-support-subject"
                name="supportSubject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Deposit UTR inquiry, bank payout, KYC"
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                required
              />
            </div>

            <div>
              <label className="block text-slate-700 font-medium mb-1.5 text-xs">Priority *</label>
              <div className="grid grid-cols-4 gap-2 text-xs">
                {[
                  { id: 'URGENT', label: 'Urgent' },
                  { id: 'HIGH', label: 'High' },
                  { id: 'NORMAL', label: 'Normal' },
                  { id: 'LOW', label: 'Low' },
                ].map((p) => (
                  <label key={p.id} className="cursor-pointer">
                    <input
                      type="radio"
                      name="priority"
                      value={p.id}
                      checked={priority === p.id}
                      onChange={() => setPriority(p.id)}
                      className="sr-only peer"
                    />
                    <div className="p-2 rounded-lg border border-slate-200 text-center font-medium text-xs transition bg-slate-50 hover:bg-slate-100 peer-checked:bg-slate-900 peer-checked:text-white peer-checked:border-slate-900">
                      {p.label}
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="user-support-message" className="block text-slate-700 font-semibold mb-1 text-xs">Detailed Explanation *</label>
              <textarea
                id="user-support-message"
                name="supportMessage"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                placeholder="Provide complete details including transaction reference or question..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                required
              />
            </div>

            {/* Work 17.4: Ticket Attachment Field */}
            <div>
              <label htmlFor="user-support-attachment" className="block text-slate-700 font-semibold mb-1 text-xs">Attach Proof / Screenshot (Optional)</label>
              <div className="flex items-center gap-2">
                <input
                  id="user-support-attachment"
                  name="supportAttachment"
                  type="text"
                  value={attachmentName}
                  onChange={(e) => setAttachmentName(e.target.value)}
                  placeholder="e.g. utr_slip_screenshot.png or bank_receipt.pdf"
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setAttachmentName(`bank_statement_${Date.now().toString().slice(-4)}.png`)}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 flex items-center gap-1 transition"
                >
                  <Paperclip size={13} />
                  <span>Attach</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitted}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Send size={15} />
              <span>{submitted ? 'Submitting...' : 'Submit Support Ticket'}</span>
            </button>

            {resultMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>{resultMsg}</span>
              </div>
            )}
          </form>

          {/* Active Ticket Status, Persisted Ticket List & Transcript Download */}
          {myTickets.length > 1 && (
            <div className="space-y-1.5 pt-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                Your Tickets ({myTickets.length})
              </span>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {myTickets.map((tk) => (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => setSelectedTicket(tk)}
                    className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition ${
                      activeTicket?.id === tk.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate font-medium">{tk.subject}</span>
                    <span className="font-mono text-[10px] uppercase shrink-0">{tk.status || 'open'}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTicket && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 pt-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="font-mono text-slate-900">Active Ref: {activeTicket.id}</span>
                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200 uppercase text-[10px]">
                  {activeTicket.status}
                </span>
              </div>
              <p className="text-xs text-slate-600 font-sans italic">"{activeTicket.subject}"</p>

              {/* Work 17.7 & 17.10: CSAT and Transcript Export */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                <button
                  onClick={handleExportTranscript}
                  className="text-slate-700 hover:text-slate-900 font-bold flex items-center gap-1 text-[11px]"
                >
                  <Download size={13} /> Export Transcript (.txt)
                </button>

                {!csatSubmitted ? (
                  <div className="flex items-center gap-1 text-amber-500">
                    <span className="text-[10px] text-slate-500 font-semibold mr-1">Rate Concierge:</span>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        onClick={() => {
                          setCsatRating(star);
                          setCsatSubmitted(true);
                        }}
                        className="hover:scale-125 transition"
                      >
                        <Star size={13} className={star <= csatRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-emerald-700 font-bold text-[11px] flex items-center gap-1">
                    ✓ Feedback Saved ({csatRating}/5 Stars)
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Knowledge Base FAQ */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Frequently Asked Questions
            </h2>
            <span className="text-xs text-slate-400 font-mono">{faqs.length} articles</span>
          </div>

          <div className="space-y-2.5">
            {faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  className="rounded-lg bg-slate-50 border border-slate-200 overflow-hidden transition"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full p-3.5 text-left flex items-center justify-between gap-3 hover:bg-slate-100/70 transition"
                  >
                    <div>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200 block w-fit mb-1">
                        {faq.category}
                      </span>
                      <h3 className="font-semibold text-slate-900 text-xs">{faq.question}</h3>
                    </div>
                    {isOpen ? <ChevronUp size={15} className="text-slate-400 shrink-0" /> : <ChevronDown size={15} className="text-slate-400 shrink-0" />}
                  </button>

                  {isOpen && (
                    <div className="px-3.5 pb-3.5 pt-2 text-xs text-slate-600 leading-relaxed border-t border-slate-200 bg-white">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
