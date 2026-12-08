import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileCode2,
  Footprints,
  HardDrive,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppSettings, FontPreference, PaddingDensity, ThemePreference } from '../../types/vault';
import {
  checkAppPermissions,
  openNativeAppSettings,
  registerBackHandler,
  requestMotionPermission,
  requestNotificationPermission,
  requestPersistentStorage,
  type NativePermState,
} from '../../utils/nativeBridge';

interface OnboardingModalProps {
  open: boolean;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onFinish: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  settings,
  onUpdateSettings,
  onFinish,
}) => {
  const [step, setStep] = useState(0);
  const [notifPerm, setNotifPerm] = useState<NativePermState>('prompt');
  const [storagePersisted, setStoragePersisted] = useState<NativePermState>('prompt');
  const [motionPerm, setMotionPerm] = useState<NativePermState>('prompt');
  const [fileHandlerRegistered, setFileHandlerRegistered] = useState(false);
  const [isNativeAndroidApp, setIsNativeAndroidApp] = useState(false);
  const [permHint, setPermHint] = useState<string | null>(null);

  const refreshPermissions = async () => {
    const snap = await checkAppPermissions();
    setNotifPerm(snap.notifications);
    setStoragePersisted(snap.storage);
    setMotionPerm(snap.motion);
    setFileHandlerRegistered(snap.fileHandler === 'registered');
    setIsNativeAndroidApp(snap.isNativeAndroid);
  };

  useEffect(() => {
    if (!open) return;
    void refreshPermissions();
    const onResume = () => void refreshPermissions();
    window.addEventListener('focus', onResume);
    document.addEventListener('visibilitychange', onResume);
    return () => {
      window.removeEventListener('focus', onResume);
      document.removeEventListener('visibilitychange', onResume);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFinish();
    };
    window.addEventListener('keydown', onKey);
    const unregBack = registerBackHandler(() => {
      if (step > 0) {
        setStep((s) => Math.max(0, s - 1));
      } else {
        onFinish();
      }
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unregBack();
    };
  }, [open, step, onFinish]);

  const handleRequestNotifications = async () => {
    setPermHint(null);
    const res = await requestNotificationPermission();
    setNotifPerm(res);
    if (res === 'denied' && isNativeAndroidApp) {
      setPermHint('Notifications were denied. Tap "Settings" to enable them in Android App Info.');
    }
  };

  const handleRequestStorage = async () => {
    setPermHint(null);
    const res = await requestPersistentStorage();
    setStoragePersisted(res);
    if (res === 'prompt') {
      setPermHint('Browser manages persistence automatically when installed as an app.');
    }
  };

  const handleRequestMotion = async () => {
    setPermHint(null);
    const res = await requestMotionPermission();
    setMotionPerm(res);
    if (res === 'denied' && isNativeAndroidApp) {
      setPermHint('Physical Activity permission was denied. Tap "Settings" to enable it.');
    }
  };

  const renderPermButton = (
    status: NativePermState,
    onAllow: () => void,
    grantedLabel = 'Granted'
  ) => {
    if (status === 'denied' && isNativeAndroidApp) {
      return (
        <button
          type="button"
          onClick={() => void openNativeAppSettings()}
          className="min-w-24 h-10 px-3 rounded-xl border border-[#B45309]/60 bg-[#FFFBEB] dark:bg-[#291B07] text-[#B45309] dark:text-[#FBBF24] font-semibold inline-flex items-center justify-center gap-1 shrink-0"
        >
          <span>Settings</span>
          <ExternalLink className="w-3 h-3" />
        </button>
      );
    }
    return (
      <button
        type="button"
        disabled={status === 'granted' || status === 'unsupported'}
        onClick={onAllow}
        className={`min-w-24 h-10 px-3 rounded-xl border font-semibold inline-flex items-center justify-center shrink-0 transition-colors ${
          status === 'granted'
            ? 'border-[#15803D]/40 bg-[#15803D]/10 text-[#15803D] dark:text-[#4ADE80]'
            : 'border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] hover:border-[#1D4ED8]'
        } disabled:opacity-75`}
      >
        {status === 'granted'
          ? grantedLabel
          : status === 'denied'
          ? 'Blocked'
          : status === 'unsupported'
          ? 'N/A'
          : 'Allow'}
      </button>
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center safe-inset-modal"
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full max-w-lg max-h-[calc(100dvh-2rem-var(--sat)-var(--sab))] flex flex-col rounded-3xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0] dark:border-[#232832] shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-base text-[#0F172A] dark:text-[#F1F5F9]">
                  FolioMD
                </span>
                <span className="text-xs font-mono text-[#64748B] tabular-nums">
                  {step + 1} / 3
                </span>
              </div>
              <button
                type="button"
                onClick={onFinish}
                className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#64748B]"
                title="Skip onboarding"
                aria-label="Skip onboarding"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Step Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              {step === 0 && (
                <div className="space-y-4">
                  <div className="w-10 h-10 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] flex items-center justify-center text-[#1D4ED8] dark:text-[#3B82F6]">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Welcome to FolioMD
                    </h2>
                    <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-1.5 leading-relaxed">
                      Built by <strong className="text-[#0F172A] dark:text-[#F1F5F9]">nk2552003</strong> — your offline-first Android Markdown studio, live syntax engine, knowledge graph, and 10-widget student workspace.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {[
                      { title: 'Clean Guide Vault', sub: 'Zero dummy data — Welcome note & setup guides only' },
                      { title: '10 Android Widgets', sub: 'Pin capture, notes, pomodoro, tasks, steps & GPA' },
                      { title: 'Smart .md & AI Share', sub: 'Auto-imports raw .md link content & AI chats' },
                      { title: 'Background Alerts', sub: '3 Android channels for @remind(), timers & goals' },
                    ].map((f) => (
                      <div
                        key={f.title}
                        className="p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10]"
                      >
                        <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{f.title}</div>
                        <div className="text-[#64748B] mt-0.5 leading-snug">{f.sub}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Appearance, System Font & Padding
                    </h2>
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                      Follow your device system appearance and font, or choose a fixed studio style.
                    </p>
                  </div>

                  <div className="space-y-4 text-xs">
                    <div>
                      <div className="font-medium text-[#0F172A] dark:text-[#F1F5F9] mb-1.5">Theme</div>
                      <div className="grid grid-cols-3 p-1 gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10]">
                        {(['system', 'light', 'dark'] as ThemePreference[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => onUpdateSettings({ themePreference: t })}
                            className={`h-10 rounded-lg font-medium capitalize transition-colors ${
                              settings.themePreference === t
                                ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                                : 'text-[#475569] dark:text-[#94A3B8]'
                            }`}
                          >
                            {t === 'system' ? 'Follow System' : t}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="font-medium text-[#0F172A] dark:text-[#F1F5F9] mb-1.5">
                        Typography
                      </div>
                      <div className="grid grid-cols-3 p-1 gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10]">
                        {(
                          [
                            { id: 'system', label: 'System Font' },
                            { id: 'sans', label: 'DM Sans' },
                            { id: 'serif', label: 'Reading Serif' },
                          ] as Array<{ id: FontPreference; label: string }>
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => onUpdateSettings({ fontPreference: f.id })}
                            className={`h-10 rounded-lg font-medium transition-colors ${
                              settings.fontPreference === f.id
                                ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                                : 'text-[#475569] dark:text-[#94A3B8]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="font-medium text-[#0F172A] dark:text-[#F1F5F9] mb-1.5">
                        Layout Padding Density
                      </div>
                      <div className="grid grid-cols-3 p-1 gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10]">
                        {(['compact', 'comfortable', 'relaxed'] as PaddingDensity[]).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => onUpdateSettings({ paddingDensity: d })}
                            className={`h-10 rounded-lg font-medium capitalize transition-colors ${
                              settings.paddingDensity === d
                                ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                                : 'text-[#475569] dark:text-[#94A3B8]'
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#1D4ED8] dark:text-[#3B82F6]" />
                    <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Device Permissions & File Handling
                    </h2>
                  </div>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                    All data stays 100% private on your device. Grant optional permissions below for
                    offline durability, reminders, and Android step tracking.
                  </p>

                  {permHint && (
                    <div className="px-3.5 py-2.5 rounded-xl border border-[#B45309]/40 bg-[#FFFBEB] dark:bg-[#291B07] text-[11px] text-[#B45309] dark:text-[#FBBF24]">
                      {permHint}
                    </div>
                  )}

                  <div className="space-y-2.5 text-xs">
                    <div className="p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <HardDrive className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                        <div>
                          <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            Persistent Local Vault Storage
                          </div>
                          <div className="text-[#64748B]">
                            {isNativeAndroidApp
                              ? 'Protected automatically inside native Android app storage'
                              : 'Protects notes from OS cache eviction'}
                          </div>
                        </div>
                      </div>
                      {renderPermButton(storagePersisted, handleRequestStorage)}
                    </div>

                    <div className="p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Bell className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                        <div>
                          <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            Study & Deadline Notifications
                          </div>
                          <div className="text-[#64748B]">Alerts for Pomodoro breaks and exams</div>
                        </div>
                      </div>
                      {renderPermButton(notifPerm, handleRequestNotifications)}
                    </div>

                    <div className="p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Footprints className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                        <div>
                          <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            Motion Sensor (Pedometer)
                          </div>
                          <div className="text-[#64748B]">Counts steps during active study walks</div>
                        </div>
                      </div>
                      {renderPermButton(motionPerm, handleRequestMotion, 'Ready')}
                    </div>

                    <div className="p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <FileCode2
                          className={`w-4 h-4 shrink-0 ${
                            fileHandlerRegistered
                              ? 'text-[#15803D] dark:text-[#22C55E]'
                              : 'text-[#64748B]'
                          }`}
                        />
                        <div>
                          <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            OS .md File &amp; Share Handler
                          </div>
                          <div className="text-[#64748B]">
                            {isNativeAndroidApp
                              ? 'Native Android Open-With (.md) & Share-To intents active'
                              : fileHandlerRegistered
                              ? 'Tapping .md files suggests FolioMD when installed as a PWA'
                              : 'Available when installed as an Android APK or Chrome PWA'}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-mono shrink-0 ${
                          fileHandlerRegistered
                            ? 'text-[#15803D] dark:text-[#22C55E]'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {fileHandlerRegistered ? 'Active' : 'Web Only'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              className={`px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] grid gap-2.5 shrink-0 ${
                step === 0 ? 'grid-cols-1' : 'grid-cols-2'
              }`}
            >
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  className="w-full h-11 inline-flex items-center justify-center gap-1 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] text-xs font-semibold"
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span>Back</span>
                </button>
              )}

              {step < 2 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="w-full h-11 inline-flex items-center justify-center gap-1 px-4 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors"
                >
                  <span>Continue</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onFinish}
                  className="w-full h-11 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Start Studying</span>
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
