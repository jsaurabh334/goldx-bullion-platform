import React, { useState } from 'react';
import { MessageSquare, X, Send, Bot, TicketCheck } from 'lucide-react';
import { useApp, DEFAULT_COMMISSION_RATES } from '../../context/AppContext';

export const LiveChatDrawer = () => {
  const { createTicket, currentUser, commissionRates } = useApp();
  const rates = Array.isArray(commissionRates) && commissionRates.length >= 21 ? commissionRates : DEFAULT_COMMISSION_RATES;
  const totalRatePct = rates.reduce((s, r) => s + Number(r || 0), 0);
  const [isOpen, setIsOpen] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const [messages, setMessages] = useState([
    { id: 1, sender: 'support', text: 'Welcome to Gold FX Support! How can we assist with your Forex USDT plans, deposits, or payouts today?', time: 'Just now' },
  ]);
  const [inputText, setInputText] = useState('');

  const handleEscalateToTicket = async () => {
    if (!currentUser || escalating) return;
    setEscalating(true);
    const lastUserMsg = [...messages].reverse().find((m) => m.sender === 'user')?.text || 'Live chat support inquiry';
    const res = await createTicket('Live Chat Escalation', lastUserMsg);
    setEscalating(false);
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        sender: 'support',
        text: res?.success
          ? `Support ticket ${res.ticket?.id || ''} created! Our desk will respond under Help & Support.`
          : res?.error || 'Could not create ticket right now. Try Help & Support.',
        time: 'Just now',
      },
    ]);
  };

  const quickReplies = [
    'How do I claim maturity?',
    'What is my daily return?',
    'How does referral work?',
    'Deposit verification time?',
  ];

  const handleSend = (textToSend) => {
    const text = textToSend || inputText;
    if (!text.trim()) return;

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: text,
      time: 'Just now',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');

    setTimeout(() => {
      let botResponse = "Our senior support specialist has received your query. In the meantime, all transactions and daily returns are automatically tracked under your 'All Transactions' page.";

      if (text.toLowerCase().includes('deposit')) {
        botResponse = 'USDT (BEP-20 & TRC-20) crypto deposits and Direct Top-Up transactions start from 100 USDT for new account activation and credit smoothly to your Deposit Wallet.';
      } else if (text.toLowerCase().includes('referral') || text.toLowerCase().includes('level')) {
        botResponse = `Our unilevel network pays up to 21 levels deep (${totalRatePct.toFixed(2)}% total level income) with unlimited members at every tier: L1 ${Number(rates[0]).toFixed(2)}%, L2 ${Number(rates[1]).toFixed(2)}%, L3 ${Number(rates[2]).toFixed(2)}%, L4 ${Number(rates[3]).toFixed(2)}%, L5–10 ${Number(rates[4]).toFixed(2)}%, L11–15 ${Number(rates[10]).toFixed(2)}%, L16–21 ${Number(rates[15]).toFixed(2)}%.`;
      } else if (text.toLowerCase().includes('maturity') || text.toLowerCase().includes('fd')) {
        botResponse = 'Fixed Deposit USDT plans (100+ USDT) credit daily interest every day directly into your FD Wallet (10%/mo for 3M, 13.4%/mo for 6M, and 16.66%/mo for 12M).';
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'support',
          text: botResponse,
          time: 'Just now',
        },
      ]);
    }, 600);
  };

  return (
    <>
      {/* Floating Chat Bubble Button */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="relative p-3.5 rounded-full bg-slate-900 text-white font-bold shadow-lg hover:bg-slate-800 hover:scale-105 transition flex items-center justify-center group"
          title="24/7 Live Support Chat"
        >
          {isOpen ? <X size={22} /> : <MessageSquare size={22} />}
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white animate-pulse" />
        </button>
      </div>

      {/* Slide-Up Drawer */}
      {isOpen && (
        <div className="fixed bottom-20 right-6 z-50 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden flex flex-col h-[480px] animate-in fade-in slide-in-from-bottom-4 text-xs">
          {/* Header */}
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 text-amber-400 flex items-center justify-center font-bold">
                <Bot size={18} />
              </div>
              <div>
                <h4 className="font-bold text-white text-xs">Gold FX Support Concierge</h4>
                <p className="text-[11px] text-emerald-400 flex items-center gap-1 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Specialist Online
                </p>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-slate-300 hover:text-white p-1">
              <X size={16} />
            </button>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`p-3 rounded-2xl max-w-[85%] leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-slate-900 text-white rounded-tr-none'
                      : 'bg-white border border-slate-200 text-slate-800 shadow-sm rounded-tl-none'
                  }`}
                >
                  <p>{m.text}</p>
                </div>
                <span className="text-[9px] text-slate-400 px-1 mt-0.5">{m.time}</span>
              </div>
            ))}
          </div>

          {/* Quick reply chips */}
          <div className="p-2 bg-white border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto text-[11px]">
            {currentUser && (
              <button
                type="button"
                disabled={escalating}
                onClick={handleEscalateToTicket}
                className="px-2.5 py-1 rounded-full bg-slate-900 text-white hover:bg-slate-800 whitespace-nowrap transition inline-flex items-center gap-1 font-medium shrink-0"
              >
                <TicketCheck size={12} /> {escalating ? 'Creating...' : 'Open Ticket'}
              </button>
            )}
            {quickReplies.map((r, i) => (
              <button
                key={i}
                onClick={() => handleSend(r)}
                className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 whitespace-nowrap transition"
              >
                {r}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <div className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
            <label htmlFor="live-chat-input" className="sr-only">Live chat message</label>
            <input
              id="live-chat-input"
              name="chatMessage"
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask anything about plans, payouts, or KYC..."
              aria-label="Ask anything about plans, payouts, or KYC"
              className="flex-1 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
            />
            <button
              onClick={() => handleSend()}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white transition shadow-sm"
            >
              <Send size={15} />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
