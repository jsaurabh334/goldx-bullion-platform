import React, { useState, useEffect } from 'react';
import { Download, X, Smartphone, Share } from 'lucide-react';

export const PWAInstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Check if dismissed previously in session
    if (sessionStorage.getItem('pwa_prompt_dismissed')) {
      return;
    }

    // iOS Detection
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    const isInStandaloneMode = ('standalone' in window.navigator) && window.navigator.standalone;

    if (isIosDevice && !isInStandaloneMode) {
      setIsIOS(true);
      // Show gentle prompt after 3 seconds on iOS
      const timer = setTimeout(() => setShowPrompt(true), 3000);
      return () => clearTimeout(timer);
    }

    // Android / Chromium beforeinstallprompt
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowPrompt(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    setDismissed(true);
    sessionStorage.setItem('pwa_prompt_dismissed', 'true');
  };

  if (!showPrompt || dismissed) return null;

  return (
    <div className="fixed bottom-16 sm:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-50 bg-slate-900 text-white p-4 rounded-3xl shadow-2xl border border-slate-700/80 animate-in slide-in-from-bottom-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0 font-bold text-xs">
            GFX
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-100 font-['Space_Grotesk']">
              Install Gold FX App
            </h4>
            <p className="text-[11px] text-slate-400 leading-tight mt-0.5">
              {isIOS
                ? 'Tap Share icon below then "Add to Home Screen" for instant 1-tap Forex USDT portal access.'
                : 'Install native standalone app for faster loads and instant biometric sign-in.'}
            </p>
          </div>
        </div>
        <button
          onClick={handleDismiss}
          className="text-slate-400 hover:text-white p-1 rounded-lg transition"
        >
          <X size={16} />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2 text-xs">
        <button
          onClick={handleDismiss}
          className="px-3 py-1.5 text-slate-400 hover:text-slate-200 text-[11px] font-semibold"
        >
          Not Now
        </button>
        {isIOS ? (
          <div className="px-3 py-1.5 bg-amber-500/20 text-amber-300 border border-amber-400/30 rounded-xl font-bold text-[11px] flex items-center gap-1">
            <Share size={12} /> Tap Share → Add to Home Screen
          </div>
        ) : (
          <button
            onClick={handleInstallClick}
            className="px-3.5 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-xl font-bold text-[11px] flex items-center gap-1.5 shadow-md active:scale-95 transition"
          >
            <Download size={13} /> Install App
          </button>
        )}
      </div>
    </div>
  );
};
