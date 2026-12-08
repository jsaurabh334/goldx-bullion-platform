import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp, apiFetch } from '../../context/AppContext';
import { User, Mail, Lock, Phone, ShieldCheck, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';

export const RegisterPage = () => {
  const { registerUser } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sponsorFromLink = (searchParams.get('ref') || '').trim().toUpperCase();
  const campaignFromLink = (searchParams.get('camp') || '').trim();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(sponsorFromLink);
  const [sponsorLookup, setSponsorLookup] = useState({ status: 'idle', sponsorName: '', sponsorCode: '', rank: '', campaignName: '', error: '' });
  const campTrackedRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const trimmed = referralCode.trim();
    const shouldTrackInitialCamp = Boolean(campaignFromLink) && !campTrackedRef.current;

    if (!trimmed && !shouldTrackInitialCamp) {
      setSponsorLookup({ status: 'idle', sponsorName: '', sponsorCode: '', rank: '', campaignName: '', error: '' });
      return;
    }

    let cancelled = false;
    if (trimmed) {
      setSponsorLookup((prev) => ({ ...prev, status: 'loading', error: '' }));
    }

    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (trimmed) params.set('code', trimmed);
        if (campaignFromLink) {
          params.set('camp', campaignFromLink);
          params.set('track', shouldTrackInitialCamp ? '1' : '0');
        }
        if (shouldTrackInitialCamp) campTrackedRef.current = true;
        const res = await apiFetch(`/referrals/resolve?${params.toString()}`);
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!trimmed) {
          setSponsorLookup((prev) => ({ ...prev, status: 'idle', campaignName: data.campaignName || '' }));
          return;
        }
        if (data.valid) {
          setSponsorLookup({
            status: 'valid',
            sponsorName: data.sponsorName || 'Partner',
            sponsorCode: data.sponsorCode || trimmed,
            rank: data.rank || 'Partner',
            campaignName: data.campaignName || '',
            error: '',
          });
        } else {
          setSponsorLookup({
            status: 'invalid',
            sponsorName: '',
            sponsorCode: '',
            rank: '',
            campaignName: data.campaignName || '',
            error: data.error || 'Sponsor referral code not found',
          });
        }
      } catch {
        if (!cancelled) {
          setSponsorLookup({ status: 'idle', sponsorName: '', sponsorCode: '', rank: '', campaignName: '', error: '' });
        }
      }
    }, shouldTrackInitialCamp ? 0 : 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [referralCode, campaignFromLink]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);
    const result = await registerUser({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password,
      role: 'agent',
      referralCode: referralCode.trim(),
      campaign: campaignFromLink,
    });
    setIsSubmitting(false);
    if (!result.success) {
      setErrorMsg(result.error || 'Registration failed. Please try again.');
      return;
    }
    navigate('/agent');
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-center items-center p-4 selection:bg-amber-100">
      <div className="w-full max-w-lg space-y-6">
        {/* Brand */}
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2">
            <div className="w-11 h-11 rounded-xl bg-slate-900 flex items-center justify-center shadow-sm">
              <span className="font-black text-amber-400 text-xl">GFX</span>
            </div>
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Create Gold <span className="text-amber-600">FX</span> Account
          </h1>
          <p className="text-xs text-slate-500">Join the institutional Forex USDT yield &amp; partner network</p>
        </div>

        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-5">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <ShieldCheck size={18} className="text-emerald-700 mt-0.5 shrink-0" />
            <p className="text-xs text-emerald-800 leading-relaxed">
              <strong className="font-bold">Unified Partner &amp; Investor registration.</strong> Deploy Forex USDT contracts, earn daily ROI, build a multi-tier referral network, and track commissions in one account.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1">Full Legal Name</label>
              <div className="relative">
                <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="reg-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  aria-label="Full Legal Name"
                  placeholder="e.g. Ramesh Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    aria-label="Email Address"
                    placeholder="ramesh@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                    required
                  />
                </div>
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                <div className="relative">
                  <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    id="reg-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    aria-label="Mobile Number"
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                    required
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="reg-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  aria-label="Password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-referral" className="block text-xs font-semibold text-slate-700 mb-1">
                Sponsor Referral Code <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="reg-referral"
                name="referralCode"
                type="text"
                aria-label="Sponsor Referral Code"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="GX-AG-7701"
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm font-mono font-bold text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
              />
              {sponsorLookup.status === 'loading' && (
                <p className="mt-1.5 text-[11px] text-slate-500">Verifying sponsor code...</p>
              )}
              {sponsorLookup.status === 'valid' && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium">
                  <CheckCircle2 size={13} className="shrink-0" />
                  <span>
                    Sponsor verified: <strong>{sponsorLookup.sponsorName}</strong> ({sponsorLookup.sponsorCode}) · {sponsorLookup.rank}
                    {sponsorLookup.campaignName ? ` · Campaign: ${sponsorLookup.campaignName}` : ''}
                  </span>
                </div>
              )}
              {sponsorLookup.status === 'invalid' && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-rose-600 font-medium">
                  <AlertCircle size={13} className="shrink-0" />
                  <span>{sponsorLookup.error}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-sm shadow-sm transition flex items-center justify-center gap-2 mt-2"
            >
              {isSubmitting ? 'Creating Account...' : 'Create Account'}
              {!isSubmitting && <ArrowRight size={16} />}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-slate-900 hover:underline">
            Sign In Here
          </Link>
        </p>
      </div>
    </div>
  );
};
