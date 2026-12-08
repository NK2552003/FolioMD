import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  Footprints,
  HardDrive,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppSettings, FontPreference, PaddingDensity, ThemePreference } from '../../types/vault';

interface OnboardingModalProps {
  open: boolean;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onFinish: () => void;
}

type PermState = 'granted' | 'prompt' | 'denied' | 'unsupported';

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  settings,
  onUpdateSettings,
  onFinish,
}) => {
  const [step, setStep] = useState(0);
  const [notifPerm, setNotifPerm] = useState<PermState>('prompt');
  const [storagePersisted, setStoragePersisted] = useState<PermState>('prompt');
  const [motionPerm, setMotionPerm] = useState<PermState>('prompt');

  useEffect(() => {
    if (!open) return;
    if ('Notification' in window) {
      setNotifPerm(Notification.permission as PermState);
    } else {
      setNotifPerm('unsupported');
    }
    if (navigator.storage?.persisted) {
      navigator.storage.persisted().then((ok) => setStoragePersisted(ok ? 'granted' : 'prompt'));
    } else {
      setStoragePersisted('unsupported');
    }
    if ('DeviceMotionEvent' in window) {
      setMotionPerm('prompt');
    } else {
      setMotionPerm('unsupported');
    }
  }, [open]);

  const requestNotifications = async () => {
    if (!('Notification' in window)) return;
    try {
      const res = await Notification.requestPermission();
      setNotifPerm(res as PermState);
    } catch {
      setNotifPerm('denied');
    }
  };

  const requestPersistentStorage = async () => {
    if (!navigator.storage?.persist) return;
    try {
      const ok = await navigator.storage.persist();
      setStoragePersisted(ok ? 'granted' : 'prompt');
    } catch {
      setStoragePersisted('denied');
    }
  };

  const requestMotionSensor = async () => {
    const DME = DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DME?.requestPermission === 'function') {
      try {
        const res = await DME.requestPermission();
        setMotionPerm(res);
      } catch {
        setMotionPerm('denied');
      }
    } else if ('DeviceMotionEvent' in window) {
      setMotionPerm('granted');
    } else {
      setMotionPerm('unsupported');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full max-w-lg rounded-3xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] overflow-hidden shadow-2xl"
          >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0] dark:border-[#232832]">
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
            className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#64748B]"
            title="Skip onboarding"
            aria-label="Skip onboarding"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Body */}
        <div className="p-6 space-y-5">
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
                  Your offline-first Android Markdown studio, live 100+ syntax engine, interactive
                  knowledge graph, and complete student workspace.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {[
                  { title: '100+ Syntax & Images', sub: 'KaTeX math, Mermaid trees, plots & image lightbox' },
                  { title: 'Inline Multi-Linking', sub: '[[Note]], [[Note#Section]] & ![[Embed]]' },
                  { title: 'AI Chat Auto-Detect', sub: 'Save ChatGPT, Gemini & Claude chats via Share' },
                  { title: 'Student Suite', sub: 'Timeline, Flashcards, Pomodoro, Pedometer, GPA' },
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
                        className={`h-9 rounded-lg font-medium capitalize transition-colors ${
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
                        className={`h-9 rounded-lg font-medium transition-colors ${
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
                        className={`h-9 rounded-lg font-medium capitalize transition-colors ${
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

              <div className="space-y-2.5 text-xs">
                <div className="p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <HardDrive className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                    <div>
                      <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Persistent Local Vault Storage
                      </div>
                      <div className="text-[#64748B]">Protects notes from OS cache eviction</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={storagePersisted === 'granted' || storagePersisted === 'unsupported'}
                    onClick={requestPersistentStorage}
                    className="w-24 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] font-semibold inline-flex items-center justify-center shrink-0 disabled:opacity-60"
                  >
                    {storagePersisted === 'granted' ? 'Granted' : 'Allow'}
                  </button>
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
                  <button
                    type="button"
                    disabled={notifPerm === 'granted' || notifPerm === 'unsupported'}
                    onClick={requestNotifications}
                    className="w-24 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] font-semibold inline-flex items-center justify-center shrink-0 disabled:opacity-60"
                  >
                    {notifPerm === 'granted'
                      ? 'Granted'
                      : notifPerm === 'denied'
                      ? 'Blocked'
                      : 'Allow'}
                  </button>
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
                  <button
                    type="button"
                    disabled={motionPerm === 'granted' || motionPerm === 'unsupported'}
                    onClick={requestMotionSensor}
                    className="w-24 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] font-semibold inline-flex items-center justify-center shrink-0 disabled:opacity-60"
                  >
                    {motionPerm === 'granted' ? 'Ready' : 'Allow'}
                  </button>
                </div>

                <div className="p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <FileCode2 className="w-4 h-4 text-[#15803D] dark:text-[#22C55E] shrink-0" />
                    <div>
                      <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        OS .md File Handler Registered
                      </div>
                      <div className="text-[#64748B]">
                        After installing PWA, tapping .md files suggests FolioMD
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-[#15803D] dark:text-[#22C55E] shrink-0">
                    Active
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer — Full width when 1 button, exact 50/50 grid when 2 buttons */}
        <div
          className={`px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] grid gap-2.5 ${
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
