import { useEffect, useState } from 'react';
import type { Transition } from 'motion/react';

/**
 * FolioMD MotionSpec — unified interruptible spring physics, Material 3
 * cubic-bezier easings, perceptual timing budgets, rubber-banding resistance,
 * circular theme reveal, and Reduce Motion support.
 */
export const MotionSpec = {
  Springs: {
    /** dampingRatio = 0.75, stiffness = 700 -> damping ≈ 39.7 */
    snappy: {
      type: 'spring' as const,
      stiffness: 700,
      damping: 40,
      mass: 1,
    },
    /** dampingRatio = 0.55, stiffness = 400 -> damping = 22 */
    playful: {
      type: 'spring' as const,
      stiffness: 400,
      damping: 22,
      mass: 1,
    },
    /** dampingRatio = 0.85, stiffness = 200 -> damping ≈ 24 */
    gentle: {
      type: 'spring' as const,
      stiffness: 200,
      damping: 24,
      mass: 1,
    },
  },

  Easings: {
    emphasizedDecelerate: [0.05, 0.7, 0.1, 1.0] as [number, number, number, number],
    emphasizedAccelerate: [0.3, 0.0, 0.8, 0.15] as [number, number, number, number],
    standard: [0.2, 0.0, 0.0, 1.0] as [number, number, number, number],
    linear: 'linear' as const,
  },

  /** Duration tokens in milliseconds */
  DurationMs: {
    INSTANT: 90,
    PRE_PULSE: 120,
    FAST: 160,
    BASE: 260,
    SLOW: 420,
    HERO: 600,
    CHANGE_HIGHLIGHT: 600,
    CONFETTI_MAX: 950,
    SHIMMER_CYCLE: 1400,
    SKELETON_MIN_HOLD: 250,
    LABOR_ILLUSION_MIN: 700,
    LABOR_ILLUSION_CEIL: 1200,
  },

  /** Duration tokens in seconds (for motion/react) */
  Duration: {
    INSTANT: 0.09,
    PRE_PULSE: 0.12,
    FAST: 0.16,
    BASE: 0.26,
    SLOW: 0.42,
    HERO: 0.6,
    CHANGE_HIGHLIGHT: 0.6,
    CONFETTI_MAX: 0.95,
    SHIMMER_CYCLE: 1.4,
  },
} as const;

export const MotionTransitions = {
  enterSpec: {
    duration: MotionSpec.Duration.BASE,
    ease: MotionSpec.Easings.emphasizedDecelerate,
  } satisfies Transition,

  exitSpec: {
    duration: MotionSpec.Duration.FAST,
    ease: MotionSpec.Easings.emphasizedAccelerate,
  } satisfies Transition,

  moveSpec: {
    duration: MotionSpec.Duration.BASE,
    ease: MotionSpec.Easings.standard,
  } satisfies Transition,

  colorSpec: {
    duration: MotionSpec.Duration.BASE,
    ease: MotionSpec.Easings.standard,
  } satisfies Transition,

  heroSpec: {
    duration: MotionSpec.Duration.HERO,
    ease: MotionSpec.Easings.emphasizedDecelerate,
  } satisfies Transition,

  instantSpec: {
    duration: MotionSpec.Duration.INSTANT,
    ease: MotionSpec.Easings.standard,
  } satisfies Transition,
};

/**
 * Smooth boundary rubber-banding resistance formula without relayout.
 */
export function rubberBand(distance: number, dimension = 360, constant = 0.55): number {
  if (distance === 0 || dimension <= 0) return 0;
  const sign = distance < 0 ? -1 : 1;
  const abs = Math.abs(distance);
  const resisted = (1 - 1 / ((abs * constant) / dimension + 1)) * dimension;
  return sign * resisted;
}

/**
 * Perceptual Labor Illusion helper: fast operations finishing under 1200ms
 * hold at least 700ms so progress feels deliberate (bypassed under Reduce Motion).
 */
export async function enforceLaborIllusion(startedAtMs: number, reduceMotion: boolean): Promise<void> {
  if (reduceMotion) return;
  const elapsed = performance.now() - startedAtMs;
  if (elapsed < MotionSpec.DurationMs.LABOR_ILLUSION_CEIL && elapsed < MotionSpec.DurationMs.LABOR_ILLUSION_MIN) {
    const remaining = Math.max(0, MotionSpec.DurationMs.LABOR_ILLUSION_MIN - elapsed);
    await new Promise((resolve) => window.setTimeout(resolve, remaining));
  }
}

/**
 * Tracks OS-level prefers-reduced-motion live.
 */
export function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

/**
 * Circular Theme Reveal from tap coordinates:
 * expands 0 -> 0.55 via enterSpec (260ms EmphasizedDecelerate), applies theme,
 * then finishes 0.55 -> 1.0 via exitSpec (160ms EmphasizedAccelerate).
 * Gracefully falls back to instant toggle under Reduce Motion.
 */
export function triggerCircularThemeReveal(
  origin: { x: number; y: number } | null,
  targetTheme: 'light' | 'dark',
  applyTheme: () => void,
  reduceMotion: boolean
): void {
  if (reduceMotion || typeof document === 'undefined' || typeof window === 'undefined') {
    applyTheme();
    return;
  }

  const x = origin?.x ?? window.innerWidth * 0.5;
  const y = origin?.y ?? window.innerHeight * 0.5;
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.position = 'fixed';
  overlay.style.inset = '0';
  overlay.style.zIndex = '99998';
  overlay.style.pointerEvents = 'none';
  overlay.style.background =
    targetTheme === 'dark'
      ? 'radial-gradient(circle at center, #0F2666 0%, #0A1226 45%, #0B0D10 100%)'
      : 'radial-gradient(circle at center, #DCEBFF 0%, #F8FAFC 50%, #FFFFFF 100%)';
  overlay.style.clipPath = `circle(0px at ${x}px ${y}px)`;
  overlay.style.opacity = '0.94';
  document.body.appendChild(overlay);

  const midRadius = maxRadius * 0.55;
  const phase1 = overlay.animate(
    [
      { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.94 },
      { clipPath: `circle(${midRadius}px at ${x}px ${y}px)`, opacity: 0.96 },
    ],
    {
      duration: MotionSpec.DurationMs.BASE,
      easing: 'cubic-bezier(0.05, 0.7, 0.1, 1.0)',
      fill: 'forwards',
    }
  );

  phase1.onfinish = () => {
    applyTheme();
    const phase2 = overlay.animate(
      [
        { clipPath: `circle(${midRadius}px at ${x}px ${y}px)`, opacity: 0.92 },
        { clipPath: `circle(${maxRadius}px at ${x}px ${y}px)`, opacity: 0 },
      ],
      {
        duration: MotionSpec.DurationMs.FAST,
        easing: 'cubic-bezier(0.3, 0.0, 0.8, 0.15)',
        fill: 'forwards',
      }
    );
    phase2.onfinish = () => overlay.remove();
    phase2.oncancel = () => overlay.remove();
  };

  phase1.oncancel = () => {
    applyTheme();
    overlay.remove();
  };
}
