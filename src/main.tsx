import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { isNativeApp } from './utils/nativeBridge';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center p-6 bg-white dark:bg-[#0B0D10] text-[#0F172A] dark:text-[#F1F5F9]">
          <div className="max-w-md w-full rounded-3xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] p-6 space-y-4 text-center">
            <h1 className="text-lg font-bold">FolioMD recovered from an error</h1>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Register PWA Service Worker only in web browsers; inside Capacitor native APK,
// unregister any stale SW so APK updates always load the newly bundled assets.
if ('serviceWorker' in navigator) {
  if (isNativeApp()) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => regs.forEach((r) => void r.unregister()))
      .catch(() => {});
  } else if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);

const bootSplash = document.getElementById('folio-boot-splash');
if (bootSplash) {
  window.setTimeout(() => {
    bootSplash.classList.add('folio-splash-hide');
    window.setTimeout(() => bootSplash.remove(), 360);
  }, 420);
}

