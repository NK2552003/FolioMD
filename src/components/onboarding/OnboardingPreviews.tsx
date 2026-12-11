import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Sparkles, Table2, Timer, Layers } from 'lucide-react';
import type { FontPreference, PaddingDensity } from '../../types/vault';
import { MotionSpec, MotionTransitions, useReduceMotion } from '../../utils/motionSpec';
import { RollingNumber, SuccessRadialBurst } from '../ui/MotionPrimitives';

/* -------------------------------------------------------------------------- */
/* Slide 1 Preview: Interactive Live Markdown + Equation + Scrollable Table   */
/* -------------------------------------------------------------------------- */

export const LiveStudioPreviewStage: React.FC = () => {
  const reduceMotion = useReduceMotion();
  const [checked, setChecked] = useState(true);
  const [burstCount, setBurstCount] = useState(0);

  return (
    <div className="relative w-full max-w-[336px] mx-auto select-none">
      {/* Ambient Obsidian-to-Cobalt halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-full opacity-60 blur-3xl bg-[radial-gradient(circle,rgba(59,130,246,0.34)_0%,rgba(29,78,216,0.12)_50%,transparent_75%)]"
      />

      {/* Centered floating FolioMD emblem badge */}
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { scale: 0.8, opacity: 0, y: 10 }}
        animate={reduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1, y: 0 }}
        transition={reduceMotion ? MotionTransitions.instantSpec : MotionSpec.Springs.playful}
        className="relative z-20 flex justify-center -mb-5"
      >
        <div className="relative">
          <img
            src="/splash-logo.png"
            alt="FolioMD"
            className="w-16 h-16 rounded-[18px] shadow-[0_14px_36px_rgba(29,78,216,0.45)] ring-1 ring-[#9CC4FF]/30"
          />
          <motion.span
            initial={reduceMotion ? undefined : { scale: 0 }}
            animate={reduceMotion ? undefined : { scale: 1 }}
            transition={{ ...MotionSpec.Springs.playful, delay: 0.22 }}
            className="absolute -right-2 -bottom-1 px-2 py-0.5 rounded-full bg-[#1D4ED8] text-[10px] font-bold text-white shadow-md ring-2 ring-white dark:ring-[#0B0D10]"
          >
            LIVE
          </motion.span>
        </div>
      </motion.div>

      {/* Live App Preview Card */}
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { scale: 0.86, opacity: 0, y: 14 }}
        animate={reduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1, y: 0 }}
        transition={
          reduceMotion
            ? MotionTransitions.instantSpec
            : { ...MotionSpec.Springs.playful, delay: 0.06 }
        }
        className="relative z-10 rounded-3xl border border-[#E2E8F0] dark:border-[#232D42] bg-white/95 dark:bg-[#111726]/95 backdrop-blur-md p-4 pt-8 shadow-[0_22px_50px_rgba(10,18,38,0.14)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.55)] space-y-3"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono font-semibold text-[#1D4ED8] dark:text-[#9CC4FF]">
            Quantum Notes.md
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-[#1D4ED8]/20 text-[#1D4ED8] dark:text-[#9CC4FF]">
            <Sparkles className="w-2.5 h-2.5" />
            100+ Syntax
          </span>
        </div>

        {/* Interactive Checklist Item (tappable right inside onboarding!) */}
        <motion.button
          type="button"
          whileTap={reduceMotion ? undefined : { scale: 0.96 }}
          transition={MotionSpec.Springs.snappy}
          onClick={() => {
            setChecked((v) => {
              const next = !v;
              if (next) setBurstCount((c) => c + 1);
              return next;
            });
          }}
          className="w-full flex items-center gap-2.5 p-2.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232D42] bg-[#F8FAFC] dark:bg-[#0B0D10]/70 text-left"
        >
          <span className="relative w-5 h-5 flex items-center justify-center shrink-0">
            {checked ? (
              <SuccessRadialBurst
                trigger={burstCount || 1}
                size={20}
                maxRadius={18}
                showCheckmark
              />
            ) : (
              <span className="w-5 h-5 rounded-full border-2 border-[#94A3B8] dark:border-[#475569]" />
            )}
          </span>
          <span
            className={`text-xs font-medium transition-colors ${
              checked
                ? 'line-through text-[#64748B] dark:text-[#94A3B8]'
                : 'text-[#0F172A] dark:text-[#F1F5F9]'
            }`}
          >
            Tap to test interactive checklists
          </span>
        </motion.button>

        {/* Live Math + Table Mini Preview Row */}
        <div className="grid grid-cols-2 gap-2">
          <motion.div
            initial={reduceMotion ? undefined : { opacity: 0, y: 8 }}
            animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ ...MotionSpec.Springs.gentle, delay: 0.16 }}
            className="rounded-2xl border border-[#DBEAFE] dark:border-[#1E3A8A]/60 bg-[#EFF6FF]/70 dark:bg-[#0A1226] p-2.5 text-center"
          >
            <div className="text-[9px] uppercase tracking-wider font-semibold text-[#1D4ED8] dark:text-[#9CC4FF]">
              KaTeX Math
            </div>
            <div className="font-serif italic text-sm font-semibold text-[#0F172A] dark:text-[#DCEBFF] mt-1">
              ∫ e<sup className="text-[9px]">−x²</sup> dx = √π
            </div>
          </motion.div>

          <motion.div
            initial={reduceMotion ? undefined : { opacity: 0, y: 8 }}
            animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ ...MotionSpec.Springs.gentle, delay: 0.22 }}
            className="rounded-2xl border border-[#E2E8F0] dark:border-[#232D42] bg-[#F8FAFC] dark:bg-[#0B0D10]/70 p-2.5"
          >
            <div className="flex items-center gap-1 text-[9px] uppercase tracking-wider font-semibold text-[#475569] dark:text-[#94A3B8]">
              <Table2 className="w-2.5 h-2.5 text-[#3B82F6]" />
              Tables
            </div>
            <div className="mt-1.5 space-y-1 text-[10px] font-mono">
              <div className="flex justify-between text-[#0F172A] dark:text-[#E2E8F0]">
                <span>Algo</span>
                <span className="text-[#1D4ED8] dark:text-[#60A5FA]">O(n log n)</span>
              </div>
              <div className="h-px bg-[#E2E8F0] dark:bg-[#232D42]" />
              <div className="flex justify-between text-[#475569] dark:text-[#94A3B8]">
                <span>Graph</span>
                <span>O(V + E)</span>
              </div>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Slide 2 Preview: Animated Knowledge Graph Constellation + Notion Blocks    */
/* -------------------------------------------------------------------------- */

const GRAPH_NODES = [
  { id: 'hub', label: 'Physics', x: 160, y: 82, r: 16, primary: true },
  { id: 'n1', label: 'Calculus', x: 58, y: 42, r: 11, primary: false },
  { id: 'n2', label: 'Lab 04', x: 264, y: 44, r: 11, primary: false },
  { id: 'n3', label: 'Cards', x: 74, y: 130, r: 10, primary: false },
  { id: 'n4', label: 'Exam', x: 254, y: 128, r: 12, primary: false },
];

const GRAPH_EDGES: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [1, 3],
  [2, 4],
];

export const KnowledgeGraphPreviewStage: React.FC = () => {
  const reduceMotion = useReduceMotion();
  const [activeNode, setActiveNode] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const id = window.setInterval(() => {
      setActiveNode((n) => (n + 1) % GRAPH_NODES.length);
    }, 1800);
    return () => window.clearInterval(id);
  }, [reduceMotion]);

  return (
    <div className="relative w-full max-w-[336px] mx-auto select-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-full opacity-60 blur-3xl bg-[radial-gradient(circle,rgba(59,130,246,0.32)_0%,rgba(10,18,38,0.1)_55%,transparent_75%)]"
      />

      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { scale: 0.84, opacity: 0 }}
        animate={reduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1 }}
        transition={reduceMotion ? MotionTransitions.instantSpec : MotionSpec.Springs.playful}
        className="relative rounded-3xl border border-[#E2E8F0] dark:border-[#232D42] bg-[#0A1226] p-4 shadow-[0_24px_60px_rgba(10,18,38,0.42)] overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_95%,rgba(59,130,246,0.38)_0%,transparent_62%)]"
        />

        <div className="relative flex items-center justify-between mb-1">
          <span className="text-[11px] font-semibold text-[#DCEBFF]">Knowledge Graph</span>
          <span className="text-[10px] font-mono text-[#9CC4FF] px-2 py-0.5 rounded-full bg-white/10">
            [[wikilinks]]
          </span>
        </div>

        <svg viewBox="0 0 320 166" className="relative w-full h-[156px] overflow-visible">
          {GRAPH_EDGES.map(([a, b], idx) => {
            const nA = GRAPH_NODES[a];
            const nB = GRAPH_NODES[b];
            const highlighted = activeNode === a || activeNode === b;
            return (
              <motion.line
                key={idx}
                x1={nA.x}
                y1={nA.y}
                x2={nB.x}
                y2={nB.y}
                stroke={highlighted ? '#9CC4FF' : '#3B82F6'}
                strokeOpacity={highlighted ? 0.85 : 0.35}
                strokeWidth={highlighted ? 2.2 : 1.4}
                initial={reduceMotion ? undefined : { pathLength: 0 }}
                animate={reduceMotion ? undefined : { pathLength: 1 }}
                transition={{ duration: 0.6, delay: idx * 0.05, ease: MotionSpec.Easings.emphasizedDecelerate }}
              />
            );
          })}

          {GRAPH_NODES.map((node, idx) => {
            const isActive = activeNode === idx;
            return (
              <g
                key={node.id}
                onClick={() => setActiveNode(idx)}
                className="cursor-pointer"
              >
                {isActive && !reduceMotion && (
                  <motion.circle
                    cx={node.x}
                    cy={node.y}
                    r={node.r + 10}
                    fill="#3B82F6"
                    initial={{ scale: 0.7, opacity: 0.45 }}
                    animate={{ scale: [0.85, 1.25, 0.85], opacity: [0.4, 0.12, 0.4] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  />
                )}
                <motion.circle
                  cx={node.x}
                  cy={node.y}
                  r={node.r}
                  fill={isActive ? '#DCEBFF' : node.primary ? '#3B82F6' : '#1D4ED8'}
                  stroke="#9CC4FF"
                  strokeWidth={isActive ? 2.5 : 1.2}
                  initial={reduceMotion ? undefined : { scale: 0 }}
                  animate={reduceMotion ? undefined : { scale: isActive ? 1.14 : 1 }}
                  transition={MotionSpec.Springs.playful}
                />
                <text
                  x={node.x}
                  y={node.y + node.r + 14}
                  textAnchor="middle"
                  fill={isActive ? '#FFFFFF' : '#9CC4FF'}
                  fontSize="10.5"
                  fontWeight={isActive ? '700' : '500'}
                >
                  {node.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Bottom capability chips */}
        <div className="relative flex items-center justify-center gap-2 pt-1">
          {[
            { icon: Layers, text: 'Notion Databases' },
            { icon: Sparkles, text: 'Mermaid & Charts' },
          ].map(({ icon: Icon, text }, i) => (
            <motion.span
              key={text}
              initial={reduceMotion ? undefined : { opacity: 0, y: 8 }}
              animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
              transition={{ ...MotionSpec.Springs.gentle, delay: 0.18 + i * 0.08 }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10.5px] font-medium text-[#DCEBFF]"
            >
              <Icon className="w-3 h-3 text-[#9CC4FF]" />
              {text}
            </motion.span>
          ))}
        </div>
      </motion.div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Slide 3 Preview: Live RollingNumber Pomodoro + Widget Strip                */
/* -------------------------------------------------------------------------- */

export const StudyToolkitPreviewStrip: React.FC = () => {
  const reduceMotion = useReduceMotion();
  const [secs, setSecs] = useState(25 * 60);

  useEffect(() => {
    if (reduceMotion) return;
    const id = window.setInterval(() => {
      setSecs((s) => (s <= 24 * 60 + 50 ? 25 * 60 : s - 1));
    }, 1100);
    return () => window.clearInterval(id);
  }, [reduceMotion]);

  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { scale: 0.88, opacity: 0 }}
      animate={reduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1 }}
      transition={reduceMotion ? MotionTransitions.instantSpec : MotionSpec.Springs.playful}
      className="w-full max-w-[336px] mx-auto grid grid-cols-2 gap-2.5 select-none"
    >
      <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#1E3A8A]/70 bg-[#EFF6FF]/70 dark:bg-[#0A1226] p-3 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#1D4ED8]/30">
          <Timer className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-semibold text-[#1D4ED8] dark:text-[#9CC4FF]">Pomodoro</div>
          <RollingNumber
            value={`${mm}:${ss}`}
            className="text-base font-bold font-mono text-[#0F172A] dark:text-[#F8FAFC]"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232D42] bg-[#F8FAFC] dark:bg-[#111726] p-3 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-[#0F172A] dark:bg-[#1D4ED8]/25 text-[#3B82F6] dark:text-[#9CC4FF] flex items-center justify-center shrink-0 font-bold text-xs">
          10
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-semibold text-[#475569] dark:text-[#94A3B8]">Home Screen</div>
          <div className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
            Android Widgets
          </div>
        </div>
      </div>
    </motion.div>
  );
};

/* -------------------------------------------------------------------------- */
/* Slide 4 Preview: Live Personalization Note Card                            */
/* -------------------------------------------------------------------------- */

interface PersonalizePreviewCardProps {
  fontPreference: FontPreference;
  paddingDensity: PaddingDensity;
}

export const PersonalizePreviewCard: React.FC<PersonalizePreviewCardProps> = ({
  fontPreference,
  paddingDensity,
}) => {
  const reduceMotion = useReduceMotion();
  const fontClass =
    fontPreference === 'serif'
      ? 'font-serif'
      : fontPreference === 'sans'
      ? 'font-sans'
      : '';

  const padClass =
    paddingDensity === 'compact'
      ? 'p-3 space-y-1.5'
      : paddingDensity === 'relaxed'
      ? 'p-5 space-y-3'
      : 'p-4 space-y-2.5';

  return (
    <motion.div
      layout={!reduceMotion}
      transition={reduceMotion ? MotionTransitions.instantSpec : MotionSpec.Springs.snappy}
      className={`w-full max-w-[336px] mx-auto rounded-3xl border border-[#E2E8F0] dark:border-[#232D42] bg-white dark:bg-[#111726] shadow-[0_18px_42px_rgba(10,18,38,0.12)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.45)] ${padClass} ${fontClass}`}
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
          <img src="/pwa-192x192.png" alt="" aria-hidden="true" className="w-4 h-4 rounded-sm" />
          Lecture 01 — Motion &amp; Light
        </span>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#15803D] dark:text-[#4ADE80]">
          <Check className="w-3 h-3" />
          Offline
        </span>
      </div>
      <p className="text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
        Every change saves locally on your device. Math, tables, and graphs render live as you write.
      </p>
      <div className="flex items-center gap-1.5 pt-0.5">
        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#EFF6FF] dark:bg-[#1D4ED8]/20 text-[#1D4ED8] dark:text-[#9CC4FF]">
          #physics
        </span>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F1F5F9] dark:bg-white/10 text-[#475569] dark:text-[#CBD5E1]">
          {fontPreference} · {paddingDensity}
        </span>
      </div>
    </motion.div>
  );
};
