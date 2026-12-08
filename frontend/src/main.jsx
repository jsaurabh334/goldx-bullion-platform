import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { goldfxQueryClient } from './lib/queryClient';
import './index.css';

// Recover automatically when an open tab hits stale hashed assets after a deploy
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const lastReload = Number(sessionStorage.getItem('goldfx_chunk_reload') || 0);
      if (Date.now() - lastReload > 15000) {
        event.preventDefault();
        sessionStorage.setItem('goldfx_chunk_reload', String(Date.now()));
        window.location.reload();
      }
    } catch {}
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={goldfxQueryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
);
