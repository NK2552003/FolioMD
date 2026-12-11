import React from 'react';
import { Clock, Pause, Play, RotateCcw, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { MotionSpec } from '../../utils/motionSpec';
import { RollingNumber } from '../ui/MotionPrimitives';

interface FloatingPomodoroProps {
  visible: boolean;
  mode: 'focus' | 'short' | 'long';
  seconds: number;
  running: boolean;
  onToggle: () => void;
  onReset: () => void;
  onOpenFull: () => void;
  onHide: () => void;
}

export const FloatingPomodoro: React.FC<FloatingPomodoroProps> = ({
  visible,
  mode,
  seconds,
  running,
  onToggle,
  onReset,
  onOpenFull,
  onHide,
}) => {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.88 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.94 }}
          transition={MotionSpec.Springs.playful}
          className="fixed left-3 lg:left-auto lg:right-5 safe-bottom-float z-40 flex items-center gap-1.5 p-1.5 pl-3 rounded-full floating-capsule"
        >
          <button
            type="button"
            onClick={onOpenFull}
            className="flex items-center gap-2 text-left pr-1"
            title="Open Pomodoro Studio"
          >
            <Clock className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6]" />
            <div>
              <div className="text-[10px] leading-none text-[#64748B] capitalize">{mode}</div>
              <RollingNumber
                value={`${mm}:${ss}`}
                className="text-sm font-mono font-bold text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={MotionSpec.Springs.snappy}
            onClick={onToggle}
            className="w-8 h-8 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] text-white inline-flex items-center justify-center hover:bg-[#1E40AF]"
            aria-label={running ? 'Pause timer' : 'Start timer'}
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </motion.button>

          <button
            type="button"
            onClick={onReset}
            className="w-8 h-8 rounded-full hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#475569] dark:text-[#94A3B8] inline-flex items-center justify-center hover:text-[#0F172A] dark:hover:text-white transition-colors"
            aria-label="Reset timer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onHide}
            className="w-7 h-7 rounded-full text-[#64748B] inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] hover:text-[#0F172A] dark:hover:text-white transition-colors"
            aria-label="Hide floating timer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
