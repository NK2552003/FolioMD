import React, { useEffect, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Footprints,
  HardDrive,
  Moon,
  Monitor,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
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
import {
  MotionSpec,
  MotionTransitions,
  rubberBand,
  triggerCircularThemeReveal,
  useReduceMotion,
} from '../../utils/motionSpec';
import { PressScaleButton, StaggeredEntrance, SuccessRadialBurst } from '../ui/MotionPrimitives';
import {
  KnowledgeGraphPreviewStage,
  LiveStudioPreviewStage,
  PersonalizePreviewCard,
  StudyToolkitPreviewStrip,
} from './OnboardingPreviews';

interface OnboardingModalProps {
  open: boolean;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onFinish: () => void;
}

const TOTAL_STEPS = 4;

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  settings,
  onUpdateSettings,
  onFinish,
}) => {
  const reduceMotion = useReduceMotion();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [dragOffset, setDragOffset] = useState(0);

  const [notifPerm, setNotifPerm] = useState<NativePermState>('prompt');
  const [storagePersisted, setStoragePersisted] = useState<NativePermState>('prompt');
  const [motionPerm, setMotionPerm] = useState<NativePermState>('prompt');
  const [isNativeAndroidApp, setIsNativeAndroidApp] = useState(false);
  const [permHint, setPermHint] = useState<string | null>(null);
  const [permBurst, setPermBurst] = useState<{ notif: number; motion: number; storage: number }>({
    notif: 0,
    motion: 0,
    storage: 0,
  });

  const refreshPermissions = async () => {
    const snap = await checkAppPermissions();
    setNotifPerm(snap.notifications);
    setStoragePersisted(snap.storage);
    setMotionPerm(snap.motion);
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

  const goToStep = (next: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, next));
    if (clamped === step) return;
    setDirection(clamped > step ? 1 : -1);
    setStep(clamped);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFinish();
      else if (e.key === 'ArrowRight' && step < TOTAL_STEPS - 1) goToStep(step + 1);
      else if (e.key === 'ArrowLeft' && step > 0) goToStep(step - 1);
    };
    window.addEventListener('keydown', onKey);
    const unregBack = registerBackHandler(() => {
      if (step > 0) {
        goToStep(step - 1);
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

  if (!open) return null;

  const handleRequestNotifications = async () => {
    setPermHint(null);
    const res = await requestNotificationPermission();
    setNotifPerm(res);
    if (res === 'granted') {
      setPermBurst((b) => ({ ...b, notif: b.notif + 1 }));
    } else if (res === 'denied' && isNativeAndroidApp) {
      setPermHint('Notifications were denied. Tap "Settings" to enable them in Android App Info.');
    }
  };

  const handleRequestStorage = async () => {
    setPermHint(null);
    const res = await requestPersistentStorage();
    setStoragePersisted(res);
    if (res === 'granted') {
      setPermBurst((b) => ({ ...b, storage: b.storage + 1 }));
    } else if (res === 'prompt') {
      setPermHint('Your device manages offline storage automatically.');
    }
  };

  const handleRequestMotion = async () => {
    setPermHint(null);
    const res = await requestMotionPermission();
    setMotionPerm(res);
    if (res === 'granted') {
      setPermBurst((b) => ({ ...b, motion: b.motion + 1 }));
    } else if (res === 'denied' && isNativeAndroidApp) {
      setPermHint('Physical Activity permission was denied. Tap "Settings" to enable it.');
    }
  };

  const handleThemePick = (pref: ThemePreference, e: React.MouseEvent<HTMLButtonElement>) => {
    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const resolved: 'light' | 'dark' =
      pref === 'dark' || (pref === 'system' && prefersDark) ? 'dark' : 'light';
    triggerCircularThemeReveal(
      { x: e.clientX, y: e.clientY },
      resolved,
      () => onUpdateSettings({ themePreference: pref }),
      reduceMotion
    );
  };

  const handleDrag = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (reduceMotion) return;
    const atLeftEdge = step === 0 && info.offset.x > 0;
    const atRightEdge = step === TOTAL_STEPS - 1 && info.offset.x < 0;
    setDragOffset(atLeftEdge || atRightEdge ? rubberBand(info.offset.x, 360) : info.offset.x * 0.35);
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setDragOffset(0);
    if (info.offset.x < -56 || info.velocity.x < -420) {
      if (step < TOTAL_STEPS - 1) goToStep(step + 1);
    } else if (info.offset.x > 56 || info.velocity.x > 420) {
      if (step > 0) goToStep(step - 1);
    }
  };

  const renderPermAction = (
    status: NativePermState,
    burstTrigger: number,
    onAllow: () => void,
    grantedLabel = 'Ready'
  ) => {
    if (status === 'denied' && isNativeAndroidApp) {
      return (
        <PressScaleButton
          type="button"
          onClick={() => void openNativeAppSettings()}
          className="h-9 px-3 rounded-full border border-[#B45309]/50 bg-[#FFFBEB] dark:bg-[#291B07] text-[#B45309] dark:text-[#FBBF24] text-xs font-semibold inline-flex items-center gap-1 shrink-0"
        >
          <span>Settings</span>
          <ExternalLink className="w-3 h-3" />
        </PressScaleButton>
      );
    }
    if (status === 'granted') {
      return (
        <div className="inline-flex items-center gap-1.5 shrink-0 pr-1">
          <SuccessRadialBurst trigger={burstTrigger || 1} size={22} maxRadius={20} showCheckmark />
          <span className="text-xs font-semibold text-[#15803D] dark:text-[#4ADE80]">
            {grantedLabel}
          </span>
        </div>
      );
    }
    return (
      <PressScaleButton
        type="button"
        disabled={status === 'unsupported'}
        onClick={onAllow}
        className="h-9 px-4 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold inline-flex items-center justify-center shrink-0 disabled:opacity-50"
      >
        {status === 'denied' ? 'Blocked' : status === 'unsupported' ? 'N/A' : 'Allow'}
      </PressScaleButton>
    );
  };

  const slideVariants = {
    enter: (dir: number) =>
      reduceMotion
        ? { opacity: 0 }
        : { opacity: 0, x: dir > 0 ? 48 : -48, scale: 0.97 },
    center: { opacity: 1, x: 0, scale: 1 },
    exit: (dir: number) =>
      reduceMotion
        ? { opacity: 0 }
        : { opacity: 0, x: dir > 0 ? -42 : 42, scale: 0.97 },
  };

  return (
    <div
      className="fixed inset-0 z-50 h-dvh w-full flex flex-col bg-white dark:bg-[#0B0D10] text-[#0F172A] dark:text-[#F8FAFC] overflow-hidden select-none"
      data-testid="onboarding_fullscreen"
    >
      {/* Subtle Google-style centered ambient backdrop glow (pure canvas, zero workspace behind) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_22%,rgba(59,130,246,0.12)_0%,transparent_58%)] dark:bg-[radial-gradient(ellipse_at_50%_18%,rgba(59,130,246,0.22)_0%,rgba(10,18,38,0.45)_42%,transparent_72%)]"
      />

      {/* Top Safe-Area Bar */}
      <header className="relative z-10 flex items-center justify-between px-5 pt-[calc(0.85rem+var(--sat))] pb-2 max-w-lg w-full mx-auto shrink-0">
        <div className="flex items-center gap-2 min-w-[72px]">
          {step > 0 ? (
            <PressScaleButton
              type="button"
              onClick={() => goToStep(step - 1)}
              aria-label="Previous slide"
              className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-white/10"
            >
              <ChevronLeft className="w-5 h-5" />
            </PressScaleButton>
          ) : (
            <div className="inline-flex items-center gap-2">
              <img
                src="/pwa-192x192.png"
                alt=""
                aria-hidden="true"
                className="w-6 h-6 rounded-[7px] ring-1 ring-black/10 dark:ring-white/15"
              />
              <span className="font-display font-bold text-sm tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                FolioMD
              </span>
            </div>
          )}
        </div>

        <PressScaleButton
          type="button"
          onClick={onFinish}
          className="h-9 px-3.5 rounded-full text-xs font-semibold text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-white/10"
        >
          Skip
        </PressScaleButton>
      </header>

      {/* Centered Swipeable Hero Stage */}
      <motion.main
        drag={reduceMotion ? false : 'x'}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        animate={{ x: dragOffset }}
        transition={MotionSpec.Springs.snappy}
        className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 max-w-lg w-full mx-auto overflow-y-auto no-scrollbar"
      >
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          <motion.div
            key={step}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={
              reduceMotion
                ? MotionTransitions.instantSpec
                : {
                    opacity: MotionTransitions.enterSpec,
                    x: MotionSpec.Springs.snappy,
                    scale: MotionSpec.Springs.snappy,
                  }
            }
            className="w-full flex flex-col items-center text-center py-2"
          >
            {step === 0 && (
              <div className="w-full space-y-7">
                <LiveStudioPreviewStage />
                <div className="space-y-2.5 px-2">
                  <StaggeredEntrance index={0}>
                    <h1 className="font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                      Welcome to FolioMD
                    </h1>
                  </StaggeredEntrance>
                  <StaggeredEntrance index={1}>
                    <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] max-w-sm mx-auto">
                      Your offline-first Markdown studio for live equations, scrollable tables, and effortless note-taking — built by{' '}
                      <span className="font-semibold text-[#0F172A] dark:text-[#DCEBFF]">nk2552003</span>.
                    </p>
                  </StaggeredEntrance>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="w-full space-y-7">
                <KnowledgeGraphPreviewStage />
                <div className="space-y-2.5 px-2">
                  <StaggeredEntrance index={0}>
                    <h1 className="font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                      Think in graphs &amp; blocks
                    </h1>
                  </StaggeredEntrance>
                  <StaggeredEntrance index={1}>
                    <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] max-w-sm mx-auto">
                      Connect notes with <code className="font-mono text-[#1D4ED8] dark:text-[#9CC4FF]">[[wikilinks]]</code>, build Notion-style databases, and sketch Mermaid flowcharts without leaving your vault.
                    </p>
                  </StaggeredEntrance>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="w-full space-y-5">
                <StudyToolkitPreviewStrip />
                <div className="space-y-1.5 px-2">
                  <StaggeredEntrance index={0}>
                    <h1 className="font-display text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                      Focus tools &amp; smart alerts
                    </h1>
                  </StaggeredEntrance>
                  <StaggeredEntrance index={1}>
                    <p className="text-xs sm:text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] max-w-sm mx-auto">
                      Optional permissions stay 100% private on your device.
                    </p>
                  </StaggeredEntrance>
                </div>

                <div className="w-full max-w-[360px] mx-auto space-y-2.5 text-left">
                  <StaggeredEntrance index={2}>
                    <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232D42] bg-[#F8FAFC] dark:bg-[#111726]">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] dark:bg-[#1D4ED8]/20 text-[#1D4ED8] dark:text-[#9CC4FF] flex items-center justify-center shrink-0">
                          <Bell className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                            Reminders &amp; Pomodoro
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            Timer &amp; @remind() alerts
                          </div>
                        </div>
                      </div>
                      {renderPermAction(notifPerm, permBurst.notif, handleRequestNotifications, 'On')}
                    </div>
                  </StaggeredEntrance>

                  <StaggeredEntrance index={3}>
                    <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232D42] bg-[#F8FAFC] dark:bg-[#111726]">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] dark:bg-[#1D4ED8]/20 text-[#1D4ED8] dark:text-[#9CC4FF] flex items-center justify-center shrink-0">
                          <Footprints className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                            Pedometer Breaks
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            On-device step sensor
                          </div>
                        </div>
                      </div>
                      {renderPermAction(motionPerm, permBurst.motion, handleRequestMotion, 'On')}
                    </div>
                  </StaggeredEntrance>

                  <StaggeredEntrance index={4}>
                    <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232D42] bg-[#F8FAFC] dark:bg-[#111726]">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] dark:bg-[#1D4ED8]/20 text-[#1D4ED8] dark:text-[#9CC4FF] flex items-center justify-center shrink-0">
                          <HardDrive className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                            Offline Vault Storage
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            Saves notes locally
                          </div>
                        </div>
                      </div>
                      {renderPermAction(storagePersisted, permBurst.storage, handleRequestStorage, 'Ready')}
                    </div>
                  </StaggeredEntrance>

                  {permHint && (
                    <p className="text-[11px] text-center text-[#B45309] dark:text-[#FBBF24] pt-1">
                      {permHint}
                    </p>
                  )}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="w-full space-y-5">
                <PersonalizePreviewCard
                  fontPreference={settings.fontPreference}
                  paddingDensity={settings.paddingDensity}
                />

                <div className="space-y-1 px-2">
                  <StaggeredEntrance index={0}>
                    <h1 className="font-display text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                      Make it yours
                    </h1>
                  </StaggeredEntrance>
                  <StaggeredEntrance index={1}>
                    <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
                      Preview your theme and typography live.
                    </p>
                  </StaggeredEntrance>
                </div>

                <div className="w-full max-w-[360px] mx-auto space-y-3 text-left">
                  {/* Theme Segmented Control with Circular Theme Reveal */}
                  <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-[#F1F5F9] dark:bg-[#111726] border border-[#E2E8F0] dark:border-[#232D42]">
                    {(
                      [
                        { id: 'light', label: 'Light', icon: Sun },
                        { id: 'dark', label: 'Dark', icon: Moon },
                        { id: 'system', label: 'System', icon: Monitor },
                      ] as const
                    ).map(({ id, label, icon: Icon }) => {
                      const active = settings.themePreference === id;
                      return (
                        <motion.button
                          key={id}
                          type="button"
                          whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                          transition={MotionSpec.Springs.snappy}
                          onClick={(e) => handleThemePick(id, e)}
                          className={`relative h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                            active
                              ? 'text-[#1D4ED8] dark:text-[#F8FAFC]'
                              : 'text-[#475569] dark:text-[#94A3B8]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="onboarding-theme-pill"
                              transition={reduceMotion ? MotionTransitions.instantSpec : MotionSpec.Springs.snappy}
                              className="absolute inset-0 rounded-xl bg-white dark:bg-[#1D4ED8] shadow-sm"
                            />
                          )}
                          <Icon className="relative z-10 w-3.5 h-3.5" />
                          <span className="relative z-10">{label}</span>
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Font Preference */}
                  <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-[#F1F5F9] dark:bg-[#111726] border border-[#E2E8F0] dark:border-[#232D42]">
                    {(['system', 'sans', 'serif'] as FontPreference[]).map((f) => {
                      const active = settings.fontPreference === f;
                      return (
                        <motion.button
                          key={f}
                          type="button"
                          whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                          transition={MotionSpec.Springs.snappy}
                          onClick={() => onUpdateSettings({ fontPreference: f })}
                          className={`relative h-9 rounded-xl text-xs font-semibold capitalize transition-colors ${
                            active
                              ? 'text-[#1D4ED8] dark:text-[#F8FAFC]'
                              : 'text-[#475569] dark:text-[#94A3B8]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="onboarding-font-pill"
                              transition={reduceMotion ? MotionTransitions.instantSpec : MotionSpec.Springs.snappy}
                              className="absolute inset-0 rounded-xl bg-white dark:bg-[#1E293B] shadow-sm"
                            />
                          )}
                          <span className="relative z-10">{f}</span>
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Padding Density */}
                  <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-[#F1F5F9] dark:bg-[#111726] border border-[#E2E8F0] dark:border-[#232D42]">
                    {(['compact', 'comfortable', 'relaxed'] as PaddingDensity[]).map((d) => {
                      const active = settings.paddingDensity === d;
                      return (
                        <motion.button
                          key={d}
                          type="button"
                          whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                          transition={MotionSpec.Springs.snappy}
                          onClick={() => onUpdateSettings({ paddingDensity: d })}
                          className={`relative h-9 rounded-xl text-xs font-semibold capitalize transition-colors ${
                            active
                              ? 'text-[#1D4ED8] dark:text-[#F8FAFC]'
                              : 'text-[#475569] dark:text-[#94A3B8]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="onboarding-density-pill"
                              transition={reduceMotion ? MotionTransitions.instantSpec : MotionSpec.Springs.snappy}
                              className="absolute inset-0 rounded-xl bg-white dark:bg-[#1E293B] shadow-sm"
                            />
                          )}
                          <span className="relative z-10">{d}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.main>

      {/* Bottom Safe-Area Pill Indicator & Primary CTA */}
      <footer className="relative z-10 px-6 pt-3 pb-[calc(1.25rem+var(--sab))] max-w-lg w-full mx-auto space-y-5 shrink-0">
        {/* Google-Style Morphing Width Indicator Pills (springSnappy) */}
        <div className="flex items-center justify-center gap-2" role="tablist" aria-label="Onboarding progress">
          {Array.from({ length: TOTAL_STEPS }, (_, idx) => {
            const isCurrent = idx === step;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Step ${idx + 1} of ${TOTAL_STEPS}`}
                onClick={() => goToStep(idx)}
                className="p-1.5 -m-1.5 flex items-center justify-center"
              >
                <motion.span
                  animate={{
                    width: isCurrent ? 28 : 8,
                    backgroundColor: isCurrent ? '#3B82F6' : 'rgba(148, 163, 184, 0.42)',
                  }}
                  transition={reduceMotion ? MotionTransitions.instantSpec : MotionSpec.Springs.snappy}
                  className="block h-2 rounded-full"
                />
              </button>
            );
          })}
        </div>

        {/* Full-Width Press-Scaled CTA */}
        {step < TOTAL_STEPS - 1 ? (
          <PressScaleButton
            type="button"
            onClick={() => goToStep(step + 1)}
            className="w-full h-13 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] hover:bg-[#1E40AF] dark:hover:bg-[#2563EB] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-[0_12px_30px_rgba(29,78,216,0.34)]"
          >
            <span>Continue</span>
            <ChevronRight className="w-4 h-4" />
          </PressScaleButton>
        ) : (
          <PressScaleButton
            type="button"
            prePulse
            onClick={onFinish}
            className="w-full h-13 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] hover:bg-[#1E40AF] dark:hover:bg-[#2563EB] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_14px_34px_rgba(29,78,216,0.4)]"
          >
            <span>Start Writing</span>
            <ChevronRight className="w-4 h-4" />
          </PressScaleButton>
        )}
      </footer>
    </div>
  );
};
