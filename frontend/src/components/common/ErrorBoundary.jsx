import React, { Component } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    const msg = String(error?.message || error || '');
    const isStaleChunk = /dynamically imported module|importing a module script failed|loading chunk|chunkloaderror|unable to preload css/i.test(
      msg
    );
    if (isStaleChunk && typeof window !== 'undefined') {
      try {
        const lastReload = Number(sessionStorage.getItem('goldfx_chunk_reload') || 0);
        if (Date.now() - lastReload > 15000) {
          sessionStorage.setItem('goldfx_chunk_reload', String(Date.now()));
          window.location.reload();
          return;
        }
      } catch {}
    }
    if (process.env.NODE_ENV !== 'production') {
      console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback({ error: this.state.error, reset: this.handleReset });
      }

      return (
        <div className="min-h-[400px] flex items-center justify-center p-6 bg-[#fcfaf5] rounded-2xl border border-[#e7dec7] shadow-xs m-4">
          <div className="max-w-md w-full text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shadow-xs">
              <AlertTriangle size={28} />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900 font-['Space_Grotesk']">
                Something encountered an unexpected issue
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {this.state.error?.message || 'A temporary interface error occurred. Your financial records and sessions are completely safe.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition flex items-center gap-1.5 shadow-xs"
              >
                <RefreshCw size={14} /> Try Again
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    if ('caches' in window) {
                      const keys = await caches.keys();
                      await Promise.all(keys.map((k) => caches.delete(k)));
                    }
                  } catch {}
                  this.handleReset();
                  window.location.reload();
                }}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs border border-slate-200 transition shadow-2xs"
              >
                Reload Window
              </button>
              <a
                href="/"
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition flex items-center gap-1.5"
              >
                <Home size={14} /> Dashboard
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
