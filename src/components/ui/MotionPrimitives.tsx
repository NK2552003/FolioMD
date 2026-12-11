import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import { MotionSpec, MotionTransitions, useReduceMotion } from '../../utils/motionSpec';

/* -------------------------------------------------------------------------- */
/* 1. Rolling Odometer Number (tnum, 30ms stagger cap 8, direction-aware)     */
/* -------------------------------------------------------------------------- */

interface RollingNumberProps {
  value: string | number;
  className?: string;
}

export const RollingNumber: React.FC<RollingNumberProps> = ({ value, className = '' }) => {
  const reduceMotion = useReduceMotion();
  const str = String(value);
  const prevNumeric = useRef<number>(Number(String(value).replace(/[^\d.-]/g, '')) || 0);
  const currentNumeric = Number(str.replace(/[^\d.-]/g, '')) || 0;
  const direction = currentNumeric >= prevNumeric.current ? 1 : -1;

  useEffect(() => {
    prevNumeric.current = currentNumeric;
  }, [currentNumeric]);

  const chars = useMemo(() => str.split(''), [str]);

  if (reduceMotion) {
    return <span className={`tabular-nums ${className}`}>{str}</span>;
  }

  return (
    <span className={`inline-flex items-baseline tabular-nums overflow-hidden ${className}`}>
      {chars.map((ch, idx) => {
        const isDigit = /\d/.test(ch);
        if (!isDigit) {
          return (
            <span key={`sep-${idx}`} className="inline-block">
              {ch}
            </span>
          );
        }
        const staggerDelay = Math.min(idx, 8) * 0.03;
        return (
          <span
            key={`col-${idx}`}
            className="relative inline-flex justify-center overflow-hidden leading-none"
            style={{ minWidth: '0.62em' }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={`${idx}-${ch}`}
                initial={{ y: direction > 0 ? '85%' : '-85%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                exit={{ y: direction > 0 ? '-85%' : '85%', opacity: 0 }}
                transition={{
                  y: {
                    duration: MotionSpec.Duration.BASE,
                    ease: MotionSpec.Easings.emphasizedDecelerate,
                    delay: staggerDelay,
                  },
                  opacity: {
                    duration: MotionSpec.Duration.FAST,
                    ease: MotionSpec.Easings.emphasizedAccelerate,
                    delay: staggerDelay,
                  },
                }}
                className="inline-block"
              >
                {ch}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. 12-Particle Radial Burst + Elastic Checkmark Pop                        */
/* -------------------------------------------------------------------------- */

interface SuccessRadialBurstProps {
  trigger: number | boolean;
  size?: number;
  maxRadius?: number;
  showCheckmark?: boolean;
  className?: string;
}

const PARTICLE_COLORS = ['#3B82F6', '#9CC4FF', '#DCEBFF', '#60A5FA', '#1D4ED8', '#38BDF8'];

export const SuccessRadialBurst: React.FC<SuccessRadialBurstProps> = ({
  trigger,
  size = 32,
  maxRadius = 26,
  showCheckmark = true,
  className = '',
}) => {
  const reduceMotion = useReduceMotion();
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    if (trigger) {
      setBurstKey((k) => k + 1);
    }
  }, [trigger]);

  if (!trigger) return null;

  const particles = Array.from({ length: 12 }, (_, i) => {
    const angle = (2 * Math.PI * i) / 12;
    const startR = maxRadius * 0.35;
    const endR = maxRadius;
    return {
      i,
      x0: Math.cos(angle) * startR,
      y0: Math.sin(angle) * startR,
      x1: Math.cos(angle) * endR,
      y1: Math.sin(angle) * endR,
      color: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
    };
  });

  return (
    <span
      className={`relative inline-flex items-center justify-center pointer-events-none ${className}`}
      style={{ width: size, height: size }}
    >
      {!reduceMotion &&
        burstKey > 0 &&
        particles.map((p) => (
          <motion.span
            key={`${burstKey}-${p.i}`}
            initial={{ x: p.x0, y: p.y0, scale: 1, opacity: 1 }}
            animate={{ x: p.x1, y: p.y1, scale: 0.6, opacity: 0 }}
            transition={{
              duration: MotionSpec.Duration.CONFETTI_MAX,
              ease: MotionSpec.Easings.emphasizedDecelerate,
            }}
            style={{
              position: 'absolute',
              width: 5,
              height: 5,
              borderRadius: '9999px',
              backgroundColor: p.color,
            }}
          />
        ))}
      {showCheckmark && (
        <motion.span
          key={`chk-${burstKey}`}
          initial={reduceMotion ? { opacity: 0 } : { scale: 0.4, opacity: 0 }}
          animate={reduceMotion ? { opacity: 1 } : { scale: [0.4, 1.15, 1.0], opacity: 1 }}
          transition={
            reduceMotion
              ? MotionTransitions.instantSpec
              : {
                  scale: MotionSpec.Springs.playful,
                  opacity: { duration: MotionSpec.Duration.FAST },
                }
          }
          className="inline-flex items-center justify-center w-full h-full rounded-full bg-[#15803D] dark:bg-[#22C55E] text-white shadow-sm"
        >
          <Check className="w-4 h-4 stroke-[2.75]" />
        </motion.span>
      )}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Staggered Entrance (35ms step capped at 8, BASE fade + 12px gentle Y)   */
/* -------------------------------------------------------------------------- */

interface StaggeredEntranceProps {
  index: number;
  children: React.ReactNode;
  className?: string;
}

export const StaggeredEntrance: React.FC<StaggeredEntranceProps> = ({
  index,
  children,
  className = '',
}) => {
  const reduceMotion = useReduceMotion();
  const delay = Math.min(index, 8) * 0.035;

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={
        reduceMotion
          ? MotionTransitions.instantSpec
          : {
              opacity: {
                duration: MotionSpec.Duration.BASE,
                ease: MotionSpec.Easings.emphasizedDecelerate,
                delay,
              },
              y: {
                ...MotionSpec.Springs.gentle,
                delay,
              },
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. PressScale Primary Button (0.96 springSnappy + 120ms pre-pulse)         */
/* -------------------------------------------------------------------------- */

interface PressScaleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  prePulse?: boolean;
  children: React.ReactNode;
}

export const PressScaleButton: React.FC<PressScaleButtonProps> = ({
  prePulse = false,
  onClick,
  className = '',
  children,
  disabled,
  ...rest
}) => {
  const reduceMotion = useReduceMotion();
  const [pulsing, setPulsing] = useState(false);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (prePulse && !reduceMotion) {
      setPulsing(true);
      window.setTimeout(() => {
        setPulsing(false);
        onClick?.(e);
      }, MotionSpec.DurationMs.PRE_PULSE);
    } else {
      onClick?.(e);
    }
  };

  return (
    <motion.button
      whileTap={reduceMotion || disabled ? undefined : { scale: 0.96 }}
      animate={pulsing && !reduceMotion ? { scale: [0.96, 1] } : undefined}
      transition={reduceMotion ? MotionTransitions.instantSpec : MotionSpec.Springs.snappy}
      onClick={handleClick}
      disabled={disabled}
      className={className}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Damped Error Shake (6-step ±6px, 45ms per step, Standard easing)        */
/* -------------------------------------------------------------------------- */

interface DampedShakeProps {
  shakeKey: number;
  children: React.ReactNode;
  className?: string;
}

export const DampedShake: React.FC<DampedShakeProps> = ({ shakeKey, children, className = '' }) => {
  const reduceMotion = useReduceMotion();

  return (
    <motion.div
      key={shakeKey}
      animate={
        shakeKey > 0 && !reduceMotion
          ? { x: [0, -6, 6, -3.9, 3.9, -1.8, 0] }
          : { x: 0 }
      }
      transition={{
        duration: 0.27, // 6 steps × 45ms
        ease: MotionSpec.Easings.standard,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
