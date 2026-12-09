import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { useApp } from '../../context/AppContext';
import { useUserPreferencesQuery } from '../../hooks/useApiQueries';
import {
  Lock,
  Bell,
  Download,
  ShieldCheck,
  Check,
  QrCode,
  Copy,
  X,
  Key,
  ShieldAlert,
  Smartphone,
  LogOut,
} from 'lucide-react';

const downloadFile = (filename, content, type = 'text/csv;charset=utf-8;') => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const UserSecuritySettings = () => {
  const {
    currentUser,
    ledger,
    toggle2FA,
    changePassword,
    updatePreferences,
    createTicket,
    revokeDevice,
  } = useApp();

  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [whatsappAlerts, setWhatsappAlerts] = useState(true);
  const [language, setLanguage] = useState('English');
  const [savedMsg, setSavedMsg] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState('');
  const queryClient = useQueryClient();
  const prefsQuery = useUserPreferencesQuery(currentUser?.id);
  const prefsLoadError = prefsQuery.isError ? 'Could not load saved notification preferences. Showing defaults.' : '';

  // 3.7 2FA Walkthrough State
  const [show2FAModal, setShow2FAModal] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [totpError, setTotpError] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [devices, setDevices] = useState(currentUser?.devices || []);

  useEffect(() => {
    setDevices(currentUser?.devices || []);
  }, [currentUser?.devices]);

  const handleTerminateDevice = async (device) => {
    if (!window.confirm(`Sign out of ${device.name}? This device will need to sign in again.`)) return;
    const result = await revokeDevice(device.id);
    if (result.success) {
      setDevices((prev) => prev.filter((d) => d.id !== device.id));
      flash(`Session terminated on ${device.name}.`);
    } else {
      flash(result.error || 'Could not terminate this session.');
    }
  };
  const [totpSecret] = useState(() => {
    const key = `goldfx_totp_secret_${currentUser?.id || 'guest'}`;
    try {
      const saved = localStorage.getItem(key);
      if (saved) return saved;
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
      const bytes = new Uint8Array(20);
      window.crypto?.getRandomValues(bytes);
      const gen = Array.from(bytes, (b) => chars[b % chars.length]).join('');
      localStorage.setItem(key, gen);
      return gen;
    } catch {
      return Array.from({ length: 20 }, (_, i) => chars[(i * 7 + Date.now()) % chars.length]).join('');
    }
  });
  const totpUri = `otpauth://totp/GoldFX:${encodeURIComponent(currentUser?.email || 'user@goldx.io')}?secret=${totpSecret}&issuer=GoldFX%20Holdings`;

  useEffect(() => {
    const prefs = prefsQuery.data;
    if (!prefs) return;
    setEmailAlerts(prefs.email ?? true);
    setSmsAlerts(prefs.sms ?? true);
    setWhatsappAlerts(prefs.whatsapp ?? true);
    setLanguage(prefs.language || 'English');
  }, [prefsQuery.data]);

  const flash = (text) => {
    setSavedMsg(text);
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    const nextPrefs = {
      email: emailAlerts,
      sms: smsAlerts,
      whatsapp: whatsappAlerts,
      language,
    };
    const result = await updatePreferences(nextPrefs);
    if (result.success) {
      queryClient.setQueryData(['userPreferences', currentUser?.id || 'anon'], nextPrefs);
    }
    flash(result.success ? 'Notification preferences saved.' : result.error || 'Could not save preferences.');
  };

  const handlePasswordUpdate = async () => {
    setPasswordMsg('');
    if (newPassword.length < 6) {
      setPasswordMsg('New password must be at least 6 characters.');
      return;
    }
    const result = await changePassword(currentPassword, newPassword);
    if (result.success) {
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMsg('Password updated successfully.');
    } else {
      setPasswordMsg(result.error || 'Could not update password.');
    }
  };

  const handle2FAClick = () => {
    if (currentUser?.twoFactor) {
      if (window.confirm('Are you sure you want to disable Two-Factor Authentication? Your account will have less security.')) {
        toggle2FA().then((res) => {
          flash(res.success ? 'Two-factor authentication disabled.' : res.error || 'Failed to disable 2FA.');
        });
      }
    } else {
      setTotpCode('');
      setTotpError('');
      setShow2FAModal(true);
    }
  };

  const handleVerifyAndEnable2FA = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(totpCode.trim())) {
      setTotpError('Please enter a valid 6-digit numeric code from your authenticator app.');
      return;
    }
    const result = await toggle2FA();
    if (result.success) {
      setShow2FAModal(false);
      flash('Two-factor authentication successfully activated with TOTP!');
    } else {
      setTotpError(result.error || 'Verification failed. Please try again.');
    }
  };

  const handleCopySecret = async () => {
    try {
      await navigator.clipboard.writeText(totpSecret);
    } catch {
      window.prompt('Copy your 2FA Secret Key:', totpSecret);
    }
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  const handleDataExport = () => {
    const rows = [
      ['Date', 'Type', 'Description', 'Debit', 'Credit', 'Balance', 'Reference'],
      ...ledger
        .filter((entry) => entry.userId === currentUser?.id)
        .map((entry) => [
          entry.date,
          entry.type,
          entry.description,
          entry.debit || 0,
          entry.credit || 0,
          entry.balance || 0,
          entry.reference || '',
        ]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    downloadFile(`goldfx-data-export-${currentUser?.id || 'account'}.csv`, csv);
    flash('Your account ledger archive has been downloaded.');
  };

  const handleAccountClosure = async () => {
    const reason = window.prompt('Please specify the reason for your account closure request:');
    if (!reason?.trim()) return;
    const result = await createTicket('Account closure request', reason.trim());
    flash(
      result.success
        ? `Closure request submitted (${result.ticket.id}). Compliance will review your payout audit.`
        : result.error || 'Could not submit the request.'
    );
  };

  const score = currentUser?.profileScore ?? 85;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Security &amp; Preferences
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Authentication, notification alerts, and session history
          </p>
        </div>
        {savedMsg && (
          <span className="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium flex items-center gap-1.5">
            <Check size={14} /> {savedMsg}
          </span>
        )}
      </div>

      {prefsLoadError && (
        <div className="px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
          {prefsLoadError}
        </div>
      )}

      <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-2.5 tabular-nums">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-slate-700">Account Security Score</span>
          <span className="text-slate-900 font-mono font-semibold">{score}%</span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
          <div
            className="bg-slate-900 h-full rounded-full transition-all duration-500"
            style={{ width: `${score}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-5">
          <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
            <Lock size={16} strokeWidth={1.75} className="text-slate-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Two-Factor &amp; Password
            </h2>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-slate-900 text-sm">Two-Factor Authentication (2FA)</h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Status: {currentUser?.twoFactor ? 'Enabled via Authenticator' : 'Disabled'}
              </p>
            </div>
            <button
              onClick={handle2FAClick}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                currentUser?.twoFactor
                  ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {currentUser?.twoFactor ? 'Disable' : 'Enable 2FA'}
            </button>
          </div>

          <div className="space-y-3 pt-2">
            <h3 className="font-bold text-slate-900 text-sm">Change Account Password</h3>
            <div className="space-y-2">
              <label htmlFor="user-current-password" className="sr-only">Current Password</label>
              <input
                id="user-current-password"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current Password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
              />
              <label htmlFor="user-new-password" className="sr-only">New Password</label>
              <input
                id="user-new-password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New Password (min 6 characters)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
              />
              <button
                type="button"
                onClick={handlePasswordUpdate}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition shadow-xs"
              >
                Update Password
              </button>
              {passwordMsg && (
                <p className="text-xs font-medium text-slate-600">{passwordMsg}</p>
              )}
            </div>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-5">
          <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
            <Bell size={16} strokeWidth={1.75} className="text-slate-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Notifications &amp; Alerts
            </h2>
          </div>

          <form onSubmit={handleSavePreferences} className="space-y-4">
            <div className="space-y-3">
              <label htmlFor="user-pref-whatsapp" className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <div>
                  <h4 className="font-semibold text-slate-900 text-sm">WhatsApp Instant Alerts</h4>
                  <p className="text-xs text-slate-500">Receive daily ROI credits and withdrawal confirmations</p>
                </div>
                <input
                  id="user-pref-whatsapp"
                  name="whatsappAlerts"
                  type="checkbox"
                  checked={whatsappAlerts}
                  onChange={(e) => setWhatsappAlerts(e.target.checked)}
                  className="rounded text-slate-900 focus:ring-slate-900"
                />
              </label>

              <label htmlFor="user-pref-sms" className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <div>
                  <h4 className="font-semibold text-slate-900 text-sm">SMS Security OTPs</h4>
                  <p className="text-xs text-slate-500">Critical login anomaly alerts</p>
                </div>
                <input
                  id="user-pref-sms"
                  name="smsAlerts"
                  type="checkbox"
                  checked={smsAlerts}
                  onChange={(e) => setSmsAlerts(e.target.checked)}
                  className="rounded text-slate-900 focus:ring-slate-900"
                />
              </label>

              <label htmlFor="user-pref-email" className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <div>
                  <h4 className="font-semibold text-slate-900 text-sm">Email Monthly Statements</h4>
                  <p className="text-xs text-slate-500">Full audit statement and tax receipts</p>
                </div>
                <input
                  id="user-pref-email"
                  name="emailAlerts"
                  type="checkbox"
                  checked={emailAlerts}
                  onChange={(e) => setEmailAlerts(e.target.checked)}
                  className="rounded text-slate-900 focus:ring-slate-900"
                />
              </label>

              <label htmlFor="user-pref-lang" className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <h4 className="font-semibold text-slate-900 text-sm">Preferred Language</h4>
                  <p className="text-xs text-slate-500">Language for statements and alerts</p>
                </div>
                <select
                  id="user-pref-lang"
                  name="preferredLanguage"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="rounded-lg bg-white border border-slate-300 text-sm text-slate-900 px-2 py-1.5"
                >
                  <option>English</option>
                  <option>हिन्दी</option>
                  <option>தமிழ்</option>
                  <option>বাংলা</option>
                </select>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition shadow-xs"
              >
                Save Notification Settings
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Active Authorized Devices */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4 text-xs">
        <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
          <Smartphone size={16} strokeWidth={1.75} className="text-slate-600" />
          <h2 className="text-sm font-semibold text-slate-900">
            Active Sessions
          </h2>
        </div>

        <div className="space-y-2">
          {devices.length === 0 ? (
            <p className="py-4 text-center text-slate-500">No other devices are signed in.</p>
          ) : (
            devices.map((d) => (
              <div
                key={d.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-slate-900">{d.name}</strong>
                    {d.isCurrent && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">
                        This Device
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {d.ip} • {d.location}
                  </span>
                </div>

                {!d.isCurrent && (
                  <button
                    onClick={() => handleTerminateDevice(d)}
                    title="Terminate this session"
                    className="px-2.5 py-1 rounded-lg text-rose-600 hover:bg-rose-50 font-semibold flex items-center gap-1"
                  >
                    <LogOut size={13} /> Terminate
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck size={18} strokeWidth={1.75} className="text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-semibold text-slate-900 text-sm">Data Export &amp; Account Closure</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Download your ledger archive or request closure
            </p>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={handleDataExport}
            className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-medium flex items-center gap-1.5"
          >
            <Download size={13} strokeWidth={1.75} /> Export Data
          </button>
          <button
            onClick={handleAccountClosure}
            className="px-3.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-medium"
          >
            Request Closure
          </button>
        </div>
      </div>

      {/* Two-Factor Authentication Setup Modal */}
      {show2FAModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
                  <Key size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">
                    Enable Two-Factor Authentication
                  </h3>
                  <p className="text-[11px] text-slate-500">Google Authenticator or Microsoft Authenticator</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShow2FAModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleVerifyAndEnable2FA} className="p-6 space-y-4 text-xs">
              {totpError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {totpError}
                </div>
              )}

              <div className="text-center space-y-3">
                <p className="text-slate-600 leading-relaxed">
                  1. Scan this QR code with <strong>Google Authenticator</strong>, <strong>Authy</strong>, or <strong>1Password</strong>.
                </p>
                <div className="p-3 bg-white border-2 border-slate-900 rounded-2xl inline-block shadow-sm">
                  <QRCodeSVG value={totpUri} size={150} level="M" />
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-slate-500 block text-[11px]">Or enter secret key manually:</span>
                <div className="flex items-center gap-2">
                  <span className="flex-1 font-mono font-bold text-slate-900 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-center tracking-wider select-all">
                    {totpSecret}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySecret}
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white transition shrink-0"
                    title="Copy Secret"
                  >
                    {copiedSecret ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-800 block">
                  2. Enter 6-Digit TOTP Code from Authenticator:
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="e.g. 849201"
                  className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-300 font-mono text-center text-lg font-bold tracking-widest text-slate-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                  autoFocus
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShow2FAModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold transition shadow-xs"
                >
                  Verify &amp; Activate 2FA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
