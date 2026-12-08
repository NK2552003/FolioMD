import React, { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-9 h-9 inline-flex items-center justify-center rounded-full text-[#1D4ED8] dark:text-[#3B82F6] hover:bg-[#1D4ED8]/10 dark:hover:bg-[#3B82F6]/15 transition-colors shrink-0 active:scale-90"
        title="Install FolioMD App (PWA)"
        aria-label="Install FolioMD App"
      >
        <Download className="w-4 h-4" />
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-9 h-9 inline-flex items-center justify-center rounded-full text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors shrink-0 active:scale-90"
          title="Install FolioMD on Mobile"
          aria-label="Install FolioMD on Mobile"
        >
          <Smartphone className="w-4 h-4" />
        </button>

        {showIOSGuide && (
          <div
            onClick={() => setShowIOSGuide(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs safe-inset-modal"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Install FolioMD on Mobile
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#64748B]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-2.5 text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                1. Tap the <strong>Share</strong> icon in your browser toolbar.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong> to launch FolioMD
                offline in standalone mode.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full h-11 rounded-xl bg-[#0F172A] dark:bg-[#F1F5F9] text-white dark:text-[#0F172A] text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isOnline) {
      setDismissed(false);
    }
  }, [isOnline]);

  return (
    <AnimatePresence>
      {!isOnline && !dismissed && (
        <motion.button
          type="button"
          role="status"
          onClick={() => setDismissed(true)}
          initial={{ opacity: 0, scale: 0.85, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.85, y: 8 }}
          transition={{ duration: 0.2 }}
          title="Offline Mode — Local vault synced locally (tap to dismiss)"
          aria-label="Offline Mode — tap to dismiss"
          className="fixed safe-bottom-float right-3 lg:right-auto lg:left-5 z-50 w-9 h-9 inline-flex items-center justify-center rounded-full border border-[#B45309]/60 dark:border-[#F59E0B]/50 bg-[#FFFBEB]/95 dark:bg-[#291B07]/95 text-[#B45309] dark:text-[#F59E0B] shadow-md backdrop-blur-md"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
        </motion.button>
      )}
    </AnimatePresence>
  );
};
