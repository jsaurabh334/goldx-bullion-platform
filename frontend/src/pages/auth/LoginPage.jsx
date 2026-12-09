import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { ShieldAlert, Briefcase, Lock, Mail, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { DEMO_MODE } from '../../config';

const getDemoCredentials = (role) => {
  if (!DEMO_MODE) return null;
  const map = {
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
  };
  const entry = map[role];
  return entry?.email && entry?.password ? entry : null;
};

export const LoginPage = () => {
  const { login } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roleParam = searchParams.get('role');
  const normalizedParam = roleParam === 'user' ? 'agent' : roleParam;
  const initialRole = normalizedParam === 'agent' ? 'agent' : 'admin';

  const initialDemo = getDemoCredentials(initialRole);
  const [activeRole, setActiveRole] = useState(initialRole); // 'admin', 'agent'
  const [email, setEmail] = useState(initialDemo?.email || '');
  const [password, setPassword] = useState(initialDemo?.password || '');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sessionMsg, setSessionMsg] = useState(() => {
    try {
      const msg = sessionStorage.getItem('goldfx_auth_toast');
      if (msg) {
        sessionStorage.removeItem('goldfx_auth_toast');
        return msg;
      }
    } catch {}
    return '';
  });

  const handleRoleSelect = (role) => {
    setActiveRole(role);
    setErrorMsg('');
    const creds = getDemoCredentials(role);
    if (creds) {
      setEmail(creds.email);
      setPassword(creds.password);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    const res = await login(activeRole, email.trim(), password);
    setIsSubmitting(false);

    if (res.success && res.user) {
      const targetRole = res.user.role === 'admin' ? 'admin' : 'agent';
      navigate(`/${targetRole}`, { replace: true });
    } else {
      setErrorMsg(res.error || 'Invalid credentials');
    }
  };

  const handleInstantDemoLogin = async (role) => {
    const creds = getDemoCredentials(role);
    if (!creds) return;
    setActiveRole(role);
    setEmail(creds.email);
    setPassword(creds.password);
    setErrorMsg('');
    setIsSubmitting(true);
    const res = await login(role, creds.email, creds.password);
    setIsSubmitting(false);
    if (res.success && res.user) {
      const targetRole = res.user.role === 'admin' ? 'admin' : 'agent';
      navigate(`/${targetRole}`, { replace: true });
    } else {
      setErrorMsg(res.error || 'Failed to sign in');
    }
  };

  const hasDemoLauncher =
    DEMO_MODE &&
    Boolean(getDemoCredentials('admin') || getDemoCredentials('agent') || getDemoCredentials('user'));

  return (
    <div className="min-h-screen bg-[#fcfaf5] flex flex-col justify-center items-center p-4 selection:bg-amber-100">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2.5">
          <Link to="/" className="inline-flex items-center justify-center group">
            <BrandLogo variant="mark" size="lg" />
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Sign In to Gold <span className="text-amber-600">FX</span>
          </h1>
          <p className="text-xs text-slate-500">Select your role to access your dedicated dashboard</p>
        </div>

        {/* Role Toggle Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-200/70 border border-slate-200">
          <button
            type="button"
            onClick={() => handleRoleSelect('admin')}
            className={`py-2 px-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
              activeRole === 'admin'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldAlert size={14} className={`shrink-0 ${activeRole === 'admin' ? 'text-red-600' : ''}`} />
            <span className="truncate">Super Admin</span>
          </button>
          <button
            type="button"
            onClick={() => handleRoleSelect('agent')}
            className={`py-2 px-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
              activeRole === 'agent' || activeRole === 'user'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Briefcase size={14} className={`shrink-0 ${activeRole === 'agent' || activeRole === 'user' ? 'text-amber-600' : ''}`} />
            <span className="truncate">Partner &amp; Investor</span>
          </button>
        </div>

        {/* Login Form Box */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-[#e7dec7] shadow-sm space-y-5">
          {sessionMsg && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              <span>{sessionMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  aria-label="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">Password</label>
              </div>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="login-password"
                  name="password"
                  autoComplete="current-password"
                  aria-label="Password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-sm transition flex items-center justify-center gap-2 mt-2"
            >
              {isSubmitting ? 'Signing in...' : `Sign In to ${activeRole === 'admin' ? 'Super Admin' : 'Partner & Investor Portal'}`}
              <ArrowRight size={16} />
            </button>
          </form>

          {hasDemoLauncher && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Instant Demo Login:
              </span>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {getDemoCredentials('admin') && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleInstantDemoLogin('admin')}
                    className="py-1.5 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-[11px] shadow-xs transition flex items-center justify-center gap-1 text-center"
                  >
                    <span>Super Admin</span>
                  </button>
                )}
                {getDemoCredentials('agent') && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleInstantDemoLogin('agent')}
                    className="py-1.5 px-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] shadow-xs transition flex items-center justify-center gap-1 text-center"
                  >
                    <span>Partner Leader</span>
                  </button>
                )}
                {getDemoCredentials('user') && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleInstantDemoLogin('user')}
                    className="py-1.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-xs transition flex items-center justify-center gap-1 text-center"
                  >
                    <span>Investor Partner</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <p className="text-center text-xs text-slate-500">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-slate-900 hover:underline">
            Register New Account
          </Link>
        </p>
      </div>
    </div>
  );
};
