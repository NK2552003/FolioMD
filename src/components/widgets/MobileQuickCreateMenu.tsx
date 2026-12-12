import React from 'react';
import {
  Bot,
  ChevronRight,
  Clock,
  Database,
  FilePlus,
  FileText,
  Search,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { MotionSpec, MotionTransitions, useReduceMotion } from '../../utils/motionSpec';

export interface MobileQuickCreateMenuProps {
  open: boolean;
  hasDetectedAiChat: boolean;
  pomodoroRunning: boolean;
  showFloatingTimer: boolean;
  onClose: () => void;
  onCreateNote: () => void;
  onOpenAiCapture: () => void;
  onToggleTimer: () => void;
  onOpenDatabases: () => void;
  onOpenTemplates: () => void;
  onOpenCommandPalette: () => void;
}

interface QuickActionItem {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  featured?: boolean;
  badge?: string;
  badgeTone?: string;
  onSelect: () => void;
}

export const MobileQuickCreateMenu: React.FC<MobileQuickCreateMenuProps> = ({
  open,
  hasDetectedAiChat,
  pomodoroRunning,
  showFloatingTimer,
  onClose,
  onCreateNote,
  onOpenAiCapture,
  onToggleTimer,
  onOpenDatabases,
  onOpenTemplates,
  onOpenCommandPalette,
}) => {
  const reduceMotion = useReduceMotion();

  const actions: QuickActionItem[] = [
    {
      id: 'quick-switcher',
      title: 'Quick Switcher',
      subtitle: 'Jump to any note, tag, or command',
      icon: Search,
      iconBg: 'bg-[#64748B]/14 dark:bg-white/10',
      iconColor: 'text-[#334155] dark:text-[#CBD5E1]',
      onSelect: () => {
        onClose();
        onOpenCommandPalette();
      },
    },
    {
      id: 'templates',
      title: 'Notion & Cornell Templates',
      subtitle: 'Lecture notes, labs & study sheets',
      icon: FileText,
      iconBg: 'bg-[#D97706]/14 dark:bg-[#F59E0B]/18',
      iconColor: 'text-[#B45309] dark:text-[#FBBF24]',
      onSelect: () => {
        onClose();
        onOpenTemplates();
      },
    },
    {
      id: 'databases',
      title: 'Workspace Databases',
      subtitle: 'Boards, tables & assignment trackers',
      icon: Database,
      iconBg: 'bg-[#0284C7]/14 dark:bg-[#38BDF8]/18',
      iconColor: 'text-[#0369A1] dark:text-[#38BDF8]',
      onSelect: () => {
        onClose();
        onOpenDatabases();
      },
    },
    {
      id: 'pomodoro',
      title: 'Focus Timer',
      subtitle: pomodoroRunning
        ? 'Session running — tap to toggle pill'
        : 'Start a 25m floating Pomodoro timer',
      icon: Clock,
      iconBg: 'bg-[#059669]/14 dark:bg-[#34D399]/18',
      iconColor: 'text-[#047857] dark:text-[#34D399]',
      badge: pomodoroRunning ? 'Running' : showFloatingTimer ? 'Shown' : undefined,
      badgeTone:
        'bg-[#059669]/15 text-[#047857] dark:bg-[#34D399]/20 dark:text-[#6EE7B7]',
      onSelect: () => {
        onClose();
        onToggleTimer();
      },
    },
    {
      id: 'ai-chat',
      title: 'Capture AI App Chat',
      subtitle: 'Import from ChatGPT, Gemini or Claude',
      icon: Bot,
      iconBg: 'bg-[#4F46E5]/14 dark:bg-[#818CF8]/18',
      iconColor: 'text-[#4338CA] dark:text-[#A5B4FC]',
      badge: hasDetectedAiChat ? 'Detected' : undefined,
      badgeTone:
        'bg-[#4F46E5]/15 text-[#4338CA] dark:bg-[#818CF8]/22 dark:text-[#C7D2FE]',
      onSelect: () => {
        onClose();
        onOpenAiCapture();
      },
    },
    {
      id: 'new-note',
      title: 'New Markdown Note',
      subtitle: 'Start writing in Live Inline Studio',
      icon: FilePlus,
      iconBg: 'bg-[#1D4ED8] dark:bg-[#3B82F6]',
      iconColor: 'text-white',
      featured: true,
      badge: 'Primary',
      badgeTone:
        'bg-[#1D4ED8]/12 text-[#1D4ED8] dark:bg-[#3B82F6]/22 dark:text-[#93C5FD]',
      onSelect: () => {
        onClose();
        onCreateNote();
      },
    },
  ];

  const total = actions.length;

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Soft Frosted Full-Screen Backdrop */}
          <motion.div
            key="mobile-fab-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={
              reduceMotion
                ? MotionTransitions.instantSpec
                : { duration: MotionSpec.Duration.FAST, ease: MotionSpec.Easings.emphasizedDecelerate }
            }
            onClick={onClose}
            className="lg:hidden fixed inset-0 z-30 bg-[#0B0D10]/48 dark:bg-black/72 will-change-[opacity]"
            aria-hidden="true"
          />

          {/* Full-Width Floating Staggered Action Stack rising from the center + orb */}
          <div
            role="menu"
            aria-label="Quick create actions"
            className="lg:hidden fixed safe-bottom-fab inset-x-3 sm:inset-x-4 z-40 mx-auto max-w-[460px] max-h-[calc(100dvh-10.5rem)] overflow-y-auto no-scrollbar py-1 pointer-events-none"
          >
            <div className="flex flex-col gap-2.5 w-full">
              {/* Top Floating Header Pill — enters last at the crest of the bottom-to-top cascade */}
              <motion.div
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.94 }}
                transition={
                  reduceMotion
                    ? MotionTransitions.instantSpec
                    : {
                        ...MotionSpec.Springs.snappy,
                        delay: total * 0.042,
                      }
                }
                className="flex items-center justify-center pb-0.5"
              >
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 dark:bg-[#141923]/95 border border-black/8 dark:border-white/12 shadow-[0_8px_20px_-6px_rgba(10,18,38,0.24)] dark:shadow-[0_10px_24px_-6px_rgba(0,0,0,0.68)] text-[11px] font-semibold tracking-wide text-[#0F172A] dark:text-[#E2E8F0]">
                  <Sparkles className="w-3 h-3 text-[#1D4ED8] dark:text-[#60A5FA]" />
                  <span>Quick Actions</span>
                </span>
              </motion.div>

              {/* Independent Full-Width Floating Capsule Cards with Bottom-to-Top Stagger + Inner Element Delays */}
              {actions.map((item, idx) => {
                // Closest item to the + FAB (bottom item, highest idx) launches first!
                const reverseIndex = total - 1 - idx;
                const cardDelay = reduceMotion ? 0 : reverseIndex * 0.045;
                const exitDelay = reduceMotion ? 0 : idx * 0.025;
                const Icon = item.icon;

                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={item.onSelect}
                    initial={
                      reduceMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: 28, scale: 0.9 }
                    }
                    animate={{
                      opacity: 1,
                      y: 0,
                      scale: 1,
                      transition: reduceMotion
                        ? MotionTransitions.instantSpec
                        : {
                            ...MotionSpec.Springs.playful,
                            delay: cardDelay,
                          },
                    }}
                    exit={{
                      opacity: 0,
                      y: reduceMotion ? 0 : 18,
                      scale: reduceMotion ? 1 : 0.93,
                      transition: reduceMotion
                        ? MotionTransitions.instantSpec
                        : {
                            duration: MotionSpec.Duration.FAST,
                            ease: MotionSpec.Easings.emphasizedAccelerate,
                            delay: exitDelay,
                          },
                    }}
                    whileTap={reduceMotion ? undefined : { scale: 0.965 }}
                    className={`pointer-events-auto w-full min-h-[60px] px-3.5 py-2.5 rounded-[22px] bg-white/96 dark:bg-[#141923]/96 border border-black/8 dark:border-white/12 shadow-[0_12px_28px_-8px_rgba(10,18,38,0.26)] dark:shadow-[0_14px_32px_-8px_rgba(0,0,0,0.72)] will-change-transform text-left flex items-center gap-3.5 origin-bottom ${
                      item.featured
                        ? 'ring-1.5 ring-[#1D4ED8]/45 dark:ring-[#3B82F6]/55 shadow-[0_14px_34px_-10px_rgba(29,78,216,0.35)] dark:shadow-[0_16px_38px_-10px_rgba(59,130,246,0.35)]'
                        : ''
                    }`}
                  >
                    {/* Delayed Icon Orb inside each floating item */}
                    <motion.span
                      initial={
                        reduceMotion
                          ? { opacity: 1 }
                          : { opacity: 0, scale: 0.65, rotate: -10 }
                      }
                      animate={{
                        opacity: 1,
                        scale: 1,
                        rotate: 0,
                        transition: reduceMotion
                          ? MotionTransitions.instantSpec
                          : {
                              ...MotionSpec.Springs.playful,
                              delay: cardDelay + 0.045,
                            },
                      }}
                      className={`w-10 h-10 rounded-2xl inline-flex items-center justify-center shrink-0 shadow-xs ${item.iconBg} ${item.iconColor}`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </motion.span>

                    {/* Delayed Title & Subtitle inside each floating item */}
                    <motion.div
                      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: -8 }}
                      animate={{
                        opacity: 1,
                        x: 0,
                        transition: reduceMotion
                          ? MotionTransitions.instantSpec
                          : {
                              duration: MotionSpec.Duration.BASE,
                              ease: MotionSpec.Easings.emphasizedDecelerate,
                              delay: cardDelay + 0.075,
                            },
                      }}
                      className="flex-1 min-w-0"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {item.title}
                        </span>
                        {item.badge && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${item.badgeTone}`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    </motion.div>

                    {/* Delayed Trailing Chevron inside each floating item */}
                    <motion.span
                      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: -6 }}
                      animate={{
                        opacity: 1,
                        x: 0,
                        transition: reduceMotion
                          ? MotionTransitions.instantSpec
                          : {
                              duration: MotionSpec.Duration.BASE,
                              ease: MotionSpec.Easings.emphasizedDecelerate,
                              delay: cardDelay + 0.105,
                            },
                      }}
                      className={`w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 ${
                        item.featured
                          ? 'bg-[#1D4ED8]/12 dark:bg-[#3B82F6]/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                          : 'bg-[#0F172A]/5 dark:bg-white/8 text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </motion.span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
};
