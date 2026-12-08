import React, { useEffect, useRef, useState } from 'react';
import { Activity, Footprints, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import type { PedometerDay } from '../../types/vault';
import { openNativeAppSettings, requestMotionPermission } from '../../utils/nativeBridge';

function localTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface PedometerViewProps {
  days: PedometerDay[];
  stepGoal: number;
  onAddSteps: (steps: number, activeMin?: number) => void;
  onResetToday: () => void;
  onUpdateGoal: (goal: number) => void;
}

export const PedometerView: React.FC<PedometerViewProps> = ({
  days,
  stepGoal,
  onAddSteps,
  onResetToday,
  onUpdateGoal,
}) => {
  const [sensorActive, setSensorActive] = useState(false);
  const [sensorNote, setSensorNote] = useState<string>('Idle · Tap Live Sensor to count steps on mobile/Android');
  const [confirmReset, setConfirmReset] = useState(false);
  const lastStepTimeRef = useRef<number>(0);
  const pendingStepsRef = useRef<number>(0);
  const activeSecRef = useRef<number>(0);
  const sawMotionEventRef = useRef<boolean>(false);

  const todayIso = localTodayIso();
  const today = days.find((d) => d.date === todayIso) || {
    date: todayIso,
    steps: 0,
    activeMin: 0,
  };

  // Real DeviceMotion accelerometer peak detector with batched commits & Wake Lock
  useEffect(() => {
    if (!sensorActive) return;

    sawMotionEventRef.current = false;
    let wakeLock: { release?: () => Promise<void> } | null = null;
    const navWake = navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
    };
    navWake.wakeLock?.request('screen').then((wl) => {
      wakeLock = wl;
    }).catch(() => {});

    const handleMotion = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity;
      if (!acc || acc.x === null || acc.y === null || acc.z === null) return;
      sawMotionEventRef.current = true;
      const mag = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);
      const now = Date.now();
      // Peak threshold ~11.8 m/s^2 with 360ms debounce
      if (mag > 11.8 && now - lastStepTimeRef.current > 360) {
        lastStepTimeRef.current = now;
        pendingStepsRef.current += 1;
      }
    };

    const flushInterval = window.setInterval(() => {
      if (pendingStepsRef.current > 0) {
        const count = pendingStepsRef.current;
        pendingStepsRef.current = 0;
        activeSecRef.current += 2;
        const addMin = activeSecRef.current >= 60 ? Math.floor(activeSecRef.current / 60) : 0;
        if (addMin > 0) activeSecRef.current %= 60;
        onAddSteps(count, addMin);
      }
    }, 2000);

    const noSensorCheck = window.setTimeout(() => {
      if (!sawMotionEventRef.current) {
        setSensorNote('No accelerometer data received — try walking with phone or use quick walk log below.');
      }
    }, 3500);

    window.addEventListener('devicemotion', handleMotion);
    return () => {
      window.removeEventListener('devicemotion', handleMotion);
      window.clearInterval(flushInterval);
      window.clearTimeout(noSensorCheck);
      if (pendingStepsRef.current > 0) {
        onAddSteps(pendingStepsRef.current, 0);
        pendingStepsRef.current = 0;
      }
      wakeLock?.release?.().catch(() => {});
    };
  }, [sensorActive, onAddSteps]);

  const toggleSensor = async () => {
    if (sensorActive) {
      setSensorActive(false);
      setSensorNote('Sensor paused');
      return;
    }
    const perm = await requestMotionPermission();
    if (perm === 'unsupported') {
      setSensorNote('Hardware motion sensor unavailable on this device — use quick walk logging below.');
      return;
    }
    if (perm === 'denied') {
      setSensorNote('Activity permission denied by OS — opening Android Settings if available.');
      void openNativeAppSettings();
      return;
    }
    setSensorActive(true);
    setSensorNote('Accelerometer active — walk with your phone to count steps live');
  };

  const progress = Math.min(1, today.steps / Math.max(1, stepGoal));
  const distanceKm = (today.steps * 0.00076).toFixed(2);
  const calories = Math.round(today.steps * 0.042);
  const maxBarSteps = Math.max(stepGoal, ...days.map((d) => d.steps), 1000);

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0] dark:border-[#232832]">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Student Pedometer & Active Study Breaks
          </h1>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
            Stay sharp between Pomodoro sessions with live Android accelerometer step tracking and daily walk goals.
          </p>
        </div>
        <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2.5 text-xs shrink-0">
          <span className="text-[#64748B] font-medium shrink-0">Daily Goal</span>
          <select
            value={stepGoal}
            onChange={(e) => onUpdateGoal(Number(e.target.value))}
            className="flex-1 sm:flex-none sm:min-w-[132px] h-11 px-3.5 font-mono rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] outline-none focus:border-[#1D4ED8]"
          >
            <option value={5000}>5,000</option>
            <option value={6000}>6,000</option>
            <option value={8000}>8,000</option>
            <option value={10000}>10,000</option>
            <option value={12000}>12,000</option>
          </select>
        </div>
      </div>

      {/* Main Ring + Live Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="w-full min-w-0 p-6 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col items-center justify-center text-center space-y-4">
          <div className="relative w-36 h-36 flex items-center justify-center">
            <svg className="w-36 h-36 -rotate-90" viewBox="0 0 140 140">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                className="stroke-[#E2E8F0] dark:stroke-[#232832]"
                strokeWidth="10"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                className="stroke-[#1D4ED8] dark:stroke-[#3B82F6] transition-all duration-300"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <Footprints className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] mb-1" />
              <div className="text-2xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                {today.steps.toLocaleString()}
              </div>
              <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                {Math.round(progress * 100)}% of {stepGoal.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="w-full grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={toggleSensor}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors min-w-0"
            >
              {sensorActive ? <Pause className="w-4 h-4 shrink-0" /> : <Play className="w-4 h-4 shrink-0" />}
              <span className="truncate">{sensorActive ? 'Pause' : 'Live Sensor'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  window.setTimeout(() => setConfirmReset(false), 3000);
                  return;
                }
                setConfirmReset(false);
                onResetToday();
              }}
              className={`w-full h-11 px-3 rounded-xl border inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors min-w-0 ${
                confirmReset
                  ? 'border-[#B91C1C] bg-[#FEE2E2] dark:bg-[#450A0A] text-[#B91C1C] dark:text-[#FCA5A5]'
                  : 'border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-[#475569] dark:text-[#94A3B8] hover:border-[#1D4ED8]'
              }`}
              title="Reset today steps"
              aria-label="Reset today steps"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span className="truncate">{confirmReset ? 'Tap to Confirm' : 'Reset'}</span>
            </button>
          </div>
          <p className="text-[11px] text-[#64748B] max-w-xs">{sensorNote}</p>
        </div>

        {/* Metrics & Quick Break Logging */}
        <div className="w-full min-w-0 space-y-4 flex flex-col justify-between">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="min-w-0 p-3 sm:p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-center sm:text-left">
              <div className="text-[11px] text-[#64748B]">Distance</div>
              <div className="text-sm sm:text-lg font-bold font-mono tabular-nums mt-1 whitespace-nowrap">{distanceKm} km</div>
            </div>
            <div className="min-w-0 p-3 sm:p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-center sm:text-left">
              <div className="text-[11px] text-[#64748B]">Energy</div>
              <div className="text-sm sm:text-lg font-bold font-mono tabular-nums mt-1 whitespace-nowrap">{calories} kcal</div>
            </div>
            <div className="min-w-0 p-3 sm:p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-center sm:text-left">
              <div className="text-[11px] text-[#64748B]">Active</div>
              <div className="text-sm sm:text-lg font-bold font-mono tabular-nums mt-1 whitespace-nowrap">
                {today.activeMin} min
              </div>
            </div>
          </div>

          <div className="w-full min-w-0 p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              <Activity className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
              <span>Quick Study-Break Walk Log</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { steps: 250, min: 3, label: '+250' },
                { steps: 500, min: 5, label: '+500' },
                { steps: 1200, min: 12, label: '+1,200' },
              ].map((b) => (
                <button
                  key={b.steps}
                  type="button"
                  onClick={() => onAddSteps(b.steps, b.min)}
                  className="w-full min-w-0 h-11 px-2 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] hover:border-[#1D4ED8] text-xs font-mono font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{b.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 7-Day Flat Bar Chart */}
      <div className="p-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B]">
        <div className="flex items-center justify-between text-xs mb-4">
          <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            7-Day Movement History
          </span>
          <span className="font-mono tabular-nums text-[#64748B]">
            Goal: {stepGoal.toLocaleString()} steps/day
          </span>
        </div>
        <div className="grid grid-cols-7 gap-2 items-end h-36">
          {days.map((d) => {
            const pct = Math.max(4, Math.round((d.steps / maxBarSteps) * 100));
            const isToday = d.date === todayIso;
            const reached = d.steps >= stepGoal;
            return (
              <div key={d.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="text-[10px] font-mono tabular-nums text-[#64748B]">
                  {d.steps >= 1000 ? `${(d.steps / 1000).toFixed(1)}k` : d.steps}
                </span>
                <div className="w-full max-w-[34px] flex-1 flex items-end bg-[#E2E8F0]/50 dark:bg-[#232832]/60 rounded-lg overflow-hidden">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full rounded-lg transition-all ${
                      reached
                        ? 'bg-[#15803D] dark:bg-[#22C55E]'
                        : isToday
                        ? 'bg-[#1D4ED8] dark:bg-[#3B82F6]'
                        : 'bg-[#94A3B8] dark:bg-[#475569]'
                    }`}
                  />
                </div>
                <span className="text-[10px] font-mono text-[#64748B]">{d.date.slice(5)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
