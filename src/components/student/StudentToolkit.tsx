import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  Calculator,
  Check,
  Clock,
  Copy,
  FilePlus,
  Footprints,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { NOTE_TEMPLATES, type NoteTemplate } from '../../data/templates';
import type {
  CitationItem,
  CourseGrade,
  FlashcardItem,
  FlashcardReviewState,
  PedometerDay,
  PomodoroSession,
  StudySubTab,
} from '../../types/vault';
import { copyTextSafely } from '../../utils/nativeBridge';
import { HangingRopes } from '../ui/HangingRopes';
import { PedometerView } from './PedometerView';

interface StudentToolkitProps {
  activeSubTab: StudySubTab;
  onChangeSubTab: (tab: StudySubTab) => void;
  // Flashcards
  flashcards: FlashcardItem[];
  cardReviews: Record<string, FlashcardReviewState>;
  onAddManualCard: (front: string, back: string, deck: string) => void;
  onDeleteManualCard: (id: string) => void;
  onRateCard: (cardId: string, quality: 1 | 2 | 3 | 4) => void;
  // Pomodoro
  pomodoroMode: 'focus' | 'short' | 'long';
  pomodoroSec: number;
  pomodoroRunning: boolean;
  pomodoroSessions: PomodoroSession[];
  onPomodoroMode: (m: 'focus' | 'short' | 'long') => void;
  onPomodoroToggle: () => void;
  onPomodoroReset: () => void;
  onLogPomodoroNow: () => void;
  // Pedometer
  pedometerDays: PedometerDay[];
  stepGoal: number;
  onAddSteps: (steps: number, activeMin?: number) => void;
  onResetTodaySteps: () => void;
  onUpdateStepGoal: (goal: number) => void;
  // Templates
  onUseTemplate: (tpl: NoteTemplate) => void;
  // Citations
  citations: CitationItem[];
  onAddCitation: (c: Omit<CitationItem, 'id'>) => void;
  onDeleteCitation: (id: string) => void;
  onInsertCitationInNote: (citeKey: string) => void;
  // GPA
  courses: CourseGrade[];
  onAddCourse: (c: Omit<CourseGrade, 'id'>) => void;
  onUpdateCourse: (c: CourseGrade) => void;
  onDeleteCourse: (id: string) => void;
}

function formatCitation(c: CitationItem, style: 'APA' | 'MLA' | 'IEEE' | 'BibTeX'): string {
  if (style === 'APA') {
    return `${c.authors} (${c.year}). ${c.title}. ${c.venue}.${c.doi ? ` https://doi.org/${c.doi}` : c.url ? ` ${c.url}` : ''}`;
  }
  if (style === 'MLA') {
    return `${c.authors}. "${c.title}." ${c.venue}, ${c.year}.${c.url ? ` ${c.url}.` : ''}`;
  }
  if (style === 'IEEE') {
    return `${c.authors}, "${c.title}," ${c.venue}, ${c.year}.`;
  }
  const bibType = c.type === 'book' ? 'book' : c.type === 'conference' ? 'inproceedings' : 'article';
  return `@${bibType}{${c.citeKey},\n  author = {${c.authors}},\n  title  = {${c.title}},\n  year   = {${c.year}},\n  ${c.type === 'book' ? 'publisher' : 'journal'} = {${c.venue}}\n}`;
}

function scoreToGpaPoints(pct: number): { letter: string; points: number } {
  if (pct >= 93) return { letter: 'A', points: 4.0 };
  if (pct >= 90) return { letter: 'A-', points: 3.7 };
  if (pct >= 87) return { letter: 'B+', points: 3.3 };
  if (pct >= 83) return { letter: 'B', points: 3.0 };
  if (pct >= 80) return { letter: 'B-', points: 2.7 };
  if (pct >= 77) return { letter: 'C+', points: 2.3 };
  if (pct >= 73) return { letter: 'C', points: 2.0 };
  if (pct >= 70) return { letter: 'C-', points: 1.7 };
  if (pct >= 60) return { letter: 'D', points: 1.0 };
  return { letter: 'F', points: 0.0 };
}

function computeCoursePct(course: CourseGrade): number {
  const totalW = course.components.reduce((acc, c) => acc + c.weight, 0);
  if (totalW === 0) return 0;
  const weighted = course.components.reduce((acc, c) => acc + c.score * c.weight, 0);
  return weighted / totalW;
}

export const StudentToolkit: React.FC<StudentToolkitProps> = ({
  activeSubTab,
  onChangeSubTab,
  flashcards,
  cardReviews,
  onAddManualCard,
  onDeleteManualCard,
  onRateCard,
  pomodoroMode,
  pomodoroSec,
  pomodoroRunning,
  pomodoroSessions,
  onPomodoroMode,
  onPomodoroToggle,
  onPomodoroReset,
  onLogPomodoroNow,
  pedometerDays,
  stepGoal,
  onAddSteps,
  onResetTodaySteps,
  onUpdateStepGoal,
  onUseTemplate,
  citations,
  onAddCitation,
  onDeleteCitation,
  onInsertCitationInNote,
  courses,
  onAddCourse,
  onUpdateCourse,
  onDeleteCourse,
}) => {
  // Flashcards state
  const [selectedDeck, setSelectedDeck] = useState<string>('All');
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newDeck, setNewDeck] = useState('General');

  // Citations state
  const [citeStyle, setCiteStyle] = useState<'APA' | 'MLA' | 'IEEE' | 'BibTeX'>('APA');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [citeKey, setCiteKey] = useState('');
  const [citeTitle, setCiteTitle] = useState('');
  const [citeAuthors, setCiteAuthors] = useState('');
  const [citeYear, setCiteYear] = useState(() => String(new Date().getFullYear()));
  const [citeVenue, setCiteVenue] = useState('');
  const [citeType, setCiteType] = useState<CitationItem['type']>('article');

  // GPA state
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseCredits, setNewCourseCredits] = useState('3');

  const decks = useMemo(() => {
    const s = new Set<string>(flashcards.map((c) => c.deck));
    return ['All', ...Array.from(s)];
  }, [flashcards]);

  const deckCards = useMemo(
    () => (selectedDeck === 'All' ? flashcards : flashcards.filter((c) => c.deck === selectedDeck)),
    [flashcards, selectedDeck]
  );

  const activeCard = deckCards[cardIdx % Math.max(1, deckCards.length)] || null;

  const masteredCount = useMemo(
    () => flashcards.filter((c) => (cardReviews[c.id]?.reps || 0) >= 2).length,
    [flashcards, cardReviews]
  );

  const cumulativeGpa = useMemo(() => {
    const totalCredits = courses.reduce((s, c) => s + c.credits, 0);
    if (totalCredits === 0) return 0;
    const totalPoints = courses.reduce((s, c) => {
      const pct = computeCoursePct(c);
      return s + scoreToGpaPoints(pct).points * c.credits;
    }, 0);
    return totalPoints / totalCredits;
  }, [courses]);

  const totalFocusMinutes = useMemo(
    () => pomodoroSessions.reduce((s, p) => s + p.durationMin, 0),
    [pomodoroSessions]
  );

  const mm = String(Math.floor(pomodoroSec / 60)).padStart(2, '0');
  const ss = String(pomodoroSec % 60).padStart(2, '0');

  return (
    <div className="relative h-full bg-white dark:bg-[#0B0D10] overflow-hidden">
      {/* Mobile: Stacked Toast-Deck Header | Desktop (sm+): Suspended Bulletin Sub-Header */}
      <div className="pointer-events-none absolute safe-top-sub inset-x-5 sm:inset-x-9 z-30 flex flex-col items-center">
        <div className="flex flex-col items-center max-w-full">
          <HangingRopes className="w-full" />
          <div className="pointer-events-auto max-w-full rounded-b-[22px] rounded-t-2xl sm:rounded-2xl floating-toast-layer-2 px-1.5 pt-2.5 pb-1.5 sm:py-1.5 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-0.5">
              {(
                [
                  { id: 'flashcards', label: 'Flashcards', icon: Layers },
                  { id: 'pomodoro', label: 'Pomodoro', icon: Clock },
                  { id: 'pedometer', label: 'Pedometer', icon: Footprints },
                  { id: 'templates', label: 'Templates', icon: FilePlus },
                  { id: 'citations', label: 'Citations', icon: BookMarked },
                  { id: 'gpa', label: 'GPA & Grades', icon: Calculator },
                ] as const
              ).map((t) => {
                const active = activeSubTab === t.id;
                return (
                  <motion.button
                    key={t.id}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => onChangeSubTab(t.id)}
                    className={`relative inline-flex items-center justify-center gap-1.5 px-3.5 h-8 rounded-full text-xs whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'text-[#1D4ED8] dark:text-[#60A5FA] font-semibold'
                        : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] font-medium'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="study-tab-pill"
                        transition={{ type: 'spring', stiffness: 430, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#1D4ED8]/12 dark:bg-[#3B82F6]/20"
                      />
                    )}
                    <t.icon className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">{t.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Active Toolkit Body Glides Smoothly Behind Floating Capsules */}
      <div className="h-full overflow-y-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 safe-pt-content safe-pb-content">
          {/* 1. FLASHCARDS */}
          {activeSubTab === 'flashcards' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0] dark:border-[#232832]">
                <div>
                  <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Spaced-Repetition Flashcards
                  </h1>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                    Auto-extracted from <code className="font-mono">Term :: Definition</code>,{' '}
                    <code className="font-mono">Q:/A:</code>, and <code className="font-mono">flashcard</code> blocks in your notes.
                  </p>
                </div>
                <div className="text-xs text-[#475569] dark:text-[#94A3B8] font-mono tabular-nums">
                  {flashcards.length} total cards · {masteredCount} mastered
                </div>
              </div>

              {/* Deck Selector — Scrollbar-free horizontal strip */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {decks.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setSelectedDeck(d);
                      setCardIdx(0);
                      setFlipped(false);
                    }}
                    className={`px-3.5 h-9 text-xs font-medium rounded-full border whitespace-nowrap shrink-0 transition-colors ${
                      selectedDeck === d
                        ? 'border-[#1D4ED8] dark:border-[#3B82F6] bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#60A5FA]'
                        : 'border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>

              {/* Active Interactive Flip Card */}
              {activeCard ? (
                <div className="space-y-3">
                  <motion.div
                    whileTap={{ scale: 0.985 }}
                    onClick={() => setFlipped((f) => !f)}
                    className="min-h-[220px] p-6 sm:p-8 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col justify-between cursor-pointer hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
                      <span>
                        {activeCard.deck} · {activeCard.isAutoExtracted ? 'Auto-synced from note' : 'Manual card'}
                      </span>
                      <span className="font-mono tabular-nums">
                        {(cardIdx % deckCards.length) + 1} / {deckCards.length}
                      </span>
                    </div>

                    <AnimatePresence mode="wait">
                      <motion.div
                        key={`${activeCard.id}-${flipped ? 'back' : 'front'}`}
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.98 }}
                        transition={{ duration: 0.16 }}
                        className="my-6 text-center"
                      >
                        <div className="text-[11px] font-mono text-[#1D4ED8] dark:text-[#3B82F6] mb-2">
                          {flipped ? 'ANSWER' : 'QUESTION / TERM'}
                        </div>
                        <div className="text-base sm:text-lg font-medium text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed max-w-2xl mx-auto">
                          {flipped ? activeCard.back : activeCard.front}
                        </div>
                      </motion.div>
                    </AnimatePresence>

                    <div className="text-center text-xs text-[#64748B]">
                      {flipped ? 'Rate your recall below to schedule next review' : 'Tap card to reveal answer'}
                    </div>
                  </motion.div>

                  {/* SM-2 Rating Buttons */}
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        { q: 1 as const, label: 'Again', sub: '15m', cls: 'hover:border-[#B91C1C]' },
                        { q: 2 as const, label: 'Hard', sub: '1d', cls: 'hover:border-[#B45309]' },
                        { q: 3 as const, label: 'Good', sub: '3d', cls: 'hover:border-[#1D4ED8]' },
                        { q: 4 as const, label: 'Easy', sub: '6d', cls: 'hover:border-[#15803D]' },
                      ]
                    ).map((btn) => (
                      <button
                        key={btn.q}
                        type="button"
                        onClick={() => {
                          onRateCard(activeCard.id, btn.q);
                          setFlipped(false);
                          setCardIdx((i) => (i + 1) % deckCards.length);
                        }}
                        className={`h-12 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] flex flex-col items-center justify-center transition-colors ${btn.cls}`}
                      >
                        <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {btn.label}
                        </span>
                        <span className="text-[10px] font-mono text-[#64748B]">{btn.sub}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-sm text-[#64748B]">
                  No cards in this deck yet.
                </div>
              )}

              {/* Create Manual Flashcard */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newFront.trim() || !newBack.trim()) return;
                  onAddManualCard(newFront, newBack, newDeck);
                  setNewFront('');
                  setNewBack('');
                }}
                className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-3"
              >
                <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Add Manual Flashcard
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    value={newDeck}
                    onChange={(e) => setNewDeck(e.target.value)}
                    placeholder="Deck (e.g. CS301)"
                    className="w-full h-11 px-3.5 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    required
                    value={newFront}
                    onChange={(e) => setNewFront(e.target.value)}
                    placeholder="Question or concept..."
                    className="w-full sm:col-span-2 h-11 px-3.5 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    required
                    value={newBack}
                    onChange={(e) => setNewBack(e.target.value)}
                    placeholder="Answer or formula..."
                    className="w-full sm:flex-1 h-11 px-3.5 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                  />
                  <button
                    type="submit"
                    className="w-full sm:w-auto px-5 h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold shrink-0 hover:bg-[#1E40AF] transition-colors"
                  >
                    Add Card
                  </button>
                </div>
              </form>

              {/* All Cards List */}
              {deckCards.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    Cards in "{selectedDeck}" ({deckCards.length})
                  </div>
                  <div className="divide-y divide-[#E2E8F0] dark:divide-[#232832] rounded-2xl border border-[#E2E8F0] dark:border-[#232832] overflow-hidden">
                    {deckCards.map((c) => (
                      <div key={c.id} className="p-3.5 flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {c.front}
                          </div>
                          <div className="text-[#475569] dark:text-[#94A3B8] mt-0.5">{c.back}</div>
                        </div>
                        {!c.isAutoExtracted && (
                          <button
                            type="button"
                            onClick={() => onDeleteManualCard(c.id)}
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEE2E2] dark:hover:bg-[#450A0A] transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. POMODORO FOCUS TIMER */}
          {activeSubTab === 'pomodoro' && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#E2E8F0] dark:border-[#232832] flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Pomodoro Focus Studio
                  </h1>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                    Timer stays docked as a floating widget while you write or browse your graph.
                  </p>
                </div>
                <div className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#94A3B8]">
                  {pomodoroSessions.length} sessions · {totalFocusMinutes} total min
                </div>
              </div>

              <div className="p-5 sm:p-10 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-center space-y-6">
                <div className="w-full sm:w-auto sm:inline-grid grid grid-cols-3 p-1 rounded-xl bg-white dark:bg-[#0B0D10] border border-[#E2E8F0] dark:border-[#232832] gap-1">
                  {(
                    [
                      { id: 'focus', label: 'Focus · 25m', shortLabel: 'Focus 25m' },
                      { id: 'short', label: 'Short · 5m', shortLabel: 'Short 5m' },
                      { id: 'long', label: 'Long · 15m', shortLabel: 'Long 15m' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onPomodoroMode(m.id)}
                      className={`sm:px-4 h-9 text-xs font-medium rounded-lg transition-colors ${
                        pomodoroMode === m.id
                          ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                          : 'text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      <span className="hidden sm:inline">{m.label}</span>
                      <span className="sm:hidden">{m.shortLabel}</span>
                    </button>
                  ))}
                </div>

                <div className="text-6xl sm:text-7xl font-bold font-mono tabular-nums tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
                  {mm}:{ss}
                </div>

                <div className="grid grid-cols-3 gap-2.5 w-full max-w-xl mx-auto">
                  <button
                    type="button"
                    onClick={onPomodoroToggle}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors min-w-0"
                  >
                    {pomodoroRunning ? <Pause className="w-4 h-4 shrink-0" /> : <Play className="w-4 h-4 shrink-0" />}
                    <span className="truncate">{pomodoroRunning ? 'Pause' : 'Start'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onPomodoroReset}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 h-11 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold hover:border-[#1D4ED8] transition-colors min-w-0"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span className="truncate">Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={onLogPomodoroNow}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 h-11 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold hover:border-[#1D4ED8] transition-colors min-w-0"
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span className="truncate">Log Done</span>
                  </button>
                </div>
              </div>

              {/* Session History Table */}
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-3">
                  Recent Study Sessions
                </h2>
                {pomodoroSessions.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs text-[#64748B]">
                    No focus sessions logged yet. Start the timer above or tap <strong>Log Done</strong> to record your first session.
                  </div>
                ) : (
                <div className="overflow-x-auto no-scrollbar rounded-2xl border border-[#E2E8F0] dark:border-[#232832]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F9FA] dark:bg-[#13161B] border-b border-[#E2E8F0] dark:border-[#232832] text-[#475569] dark:text-[#94A3B8]">
                        <th className="px-4 py-2.5 font-semibold">Date</th>
                        <th className="px-4 py-2.5 font-semibold">Course</th>
                        <th className="px-4 py-2.5 font-semibold">Note</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Duration</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#232832]">
                      {pomodoroSessions.map((s) => (
                        <tr key={s.id}>
                          <td className="px-4 py-2.5 font-mono tabular-nums text-[#64748B]">
                            {s.date}
                          </td>
                          <td className="px-4 py-2.5 font-medium">{s.course}</td>
                          <td className="px-4 py-2.5 text-[#475569] dark:text-[#CBD5E1]">
                            {s.noteTitle}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium">
                            {s.durationMin} min
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}
              </div>
            </div>
          )}

          {/* 2B. PEDOMETER & ACTIVE BREAKS */}
          {activeSubTab === 'pedometer' && (
            <PedometerView
              days={pedometerDays}
              stepGoal={stepGoal}
              onAddSteps={onAddSteps}
              onResetToday={onResetTodaySteps}
              onUpdateGoal={onUpdateStepGoal}
            />
          )}

          {/* 3. CORNELL & ACADEMIC TEMPLATES */}
          {activeSubTab === 'templates' && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#E2E8F0] dark:border-[#232832]">
                <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Lecture & Cornell Note Templates
                </h1>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                  Spawn pre-structured academic notes with KaTeX math, Mermaid diagrams, CSV tables, and auto-synced flashcards.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {NOTE_TEMPLATES.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="w-full min-w-0 p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="text-[11px] font-mono text-[#1D4ED8] dark:text-[#3B82F6]">
                        {tpl.category}
                      </div>
                      <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] mt-1">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1.5 leading-relaxed">
                        {tpl.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUseTemplate(tpl)}
                      className="w-full h-11 rounded-xl bg-white dark:bg-[#0B0D10] border border-[#CBD5E1] dark:border-[#333B48] hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
                    >
                      Create from Template
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. ACADEMIC CITATION MANAGER */}
          {activeSubTab === 'citations' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0] dark:border-[#232832]">
                <div>
                  <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Academic Citation Manager
                  </h1>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                    Format references in APA, MLA, IEEE, or BibTeX and insert <code className="font-mono">[@key]</code> directly into your active note.
                  </p>
                </div>
                <div className="w-full sm:w-auto grid grid-cols-4 p-1 rounded-xl bg-[#F8F9FA] dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832] gap-1">
                  {(['APA', 'MLA', 'IEEE', 'BibTeX'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setCiteStyle(st)}
                      className={`sm:px-3.5 h-9 text-xs font-medium rounded-lg transition-colors ${
                        citeStyle === st
                          ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                          : 'text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Add Citation Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!citeKey.trim() || !citeTitle.trim()) return;
                  onAddCitation({
                    citeKey: citeKey.trim().replace(/\s+/g, ''),
                    type: citeType,
                    title: citeTitle.trim(),
                    authors: citeAuthors.trim() || 'Author, A.',
                    year: citeYear.trim() || String(new Date().getFullYear()),
                    venue: citeVenue.trim() || 'Academic Press',
                  });
                  setCiteKey('');
                  setCiteTitle('');
                  setCiteAuthors('');
                  setCiteVenue('');
                }}
                className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-3"
              >
                <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Add Reference Source
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    required
                    value={citeKey}
                    onChange={(e) => setCiteKey(e.target.value)}
                    placeholder="Key (e.g. knuth1997)"
                    className="w-full h-11 px-3.5 text-xs font-mono rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    required
                    value={citeTitle}
                    onChange={(e) => setCiteTitle(e.target.value)}
                    placeholder="Paper or book title..."
                    className="w-full sm:col-span-2 h-11 px-3.5 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    value={citeAuthors}
                    onChange={(e) => setCiteAuthors(e.target.value)}
                    placeholder="Authors (Last, F.)"
                    className="w-full h-11 px-3.5 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    value={citeVenue}
                    onChange={(e) => setCiteVenue(e.target.value)}
                    placeholder="Journal / Publisher"
                    className="w-full h-11 px-3.5 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                  />
                  <div className="grid grid-cols-2 gap-2.5 w-full">
                    <input
                      value={citeYear}
                      onChange={(e) => setCiteYear(e.target.value)}
                      placeholder="Year"
                      className="w-full h-11 px-3.5 text-xs font-mono rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                    />
                    <select
                      value={citeType}
                      onChange={(e) => setCiteType(e.target.value as CitationItem['type'])}
                      className="w-full h-11 px-3 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                    >
                      <option value="article">Article</option>
                      <option value="book">Book</option>
                      <option value="conference">Conference</option>
                      <option value="web">Web</option>
                    </select>
                  </div>
                </div>
                <div className="w-full sm:flex sm:justify-end">
                  <button
                    type="submit"
                    className="w-full sm:w-auto px-5 h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors"
                  >
                    Save Citation
                  </button>
                </div>
              </form>

              {/* Formatted Citation List */}
              <div className="space-y-3">
                {citations.length === 0 && (
                  <div className="p-6 text-center rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs text-[#64748B]">
                    No references saved yet. Add a paper, book, or web source above to format in APA, MLA, IEEE, or BibTeX.
                  </div>
                )}
                {citations.map((c) => {
                  const formatted = formatCitation(c, citeStyle);
                  return (
                    <div
                      key={c.id}
                      className="w-full min-w-0 p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-mono font-semibold text-[#1D4ED8] dark:text-[#3B82F6] truncate">
                          [@{c.citeKey}] · {c.type} · {c.year}
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteCitation(c.id)}
                          className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEE2E2] dark:hover:bg-[#450A0A] transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <pre
                        className={`text-xs whitespace-pre-wrap break-words overflow-x-auto no-scrollbar leading-relaxed text-[#0F172A] dark:text-[#E2E8F0] ${
                          citeStyle === 'BibTeX'
                            ? 'font-mono p-3.5 rounded-xl bg-[#F8F9FA] dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832]'
                            : 'font-sans'
                        }`}
                      >
                        {formatted}
                      </pre>
                      <div className="grid grid-cols-2 gap-2.5 w-full">
                        <button
                          type="button"
                          onClick={() => onInsertCitationInNote(c.citeKey)}
                          className="w-full h-11 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] hover:border-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center transition-colors min-w-0"
                        >
                          <span className="truncate">Insert in Note</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyTextSafely(formatted);
                            if (ok) {
                              setCopiedId(c.id);
                              setTimeout(() => setCopiedId(null), 1500);
                            }
                          }}
                          className="w-full h-11 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] hover:border-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-w-0"
                        >
                          {copiedId === c.id ? <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                          <span className="truncate">{copiedId === c.id ? 'Copied' : `Copy ${citeStyle}`}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. GPA & COURSE GRADE TRACKER */}
          {activeSubTab === 'gpa' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0] dark:border-[#232832]">
                <div>
                  <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    GPA & Weighted Grade Calculator
                  </h1>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                    Adjust exam or assignment scores live to model your projected semester GPA.
                  </p>
                </div>
                <div className="w-full sm:w-auto flex sm:block items-center justify-between px-4 py-3 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] sm:text-right shrink-0">
                  <div className="text-xs sm:text-[11px] font-medium text-[#64748B]">Projected Term GPA</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-[#3B82F6]">
                    {cumulativeGpa.toFixed(2)} <span className="text-xs text-[#64748B]">/ 4.00</span>
                  </div>
                </div>
              </div>

              {/* Courses */}
              <div className="space-y-4">
                {courses.length === 0 && (
                  <div className="p-6 text-center rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs text-[#64748B]">
                    No courses added yet. Add your first course below to calculate live weighted grades and projected term GPA.
                  </div>
                )}
                {courses.map((course) => {
                  const pct = computeCoursePct(course);
                  const { letter, points } = scoreToGpaPoints(pct);
                  return (
                    <div
                      key={course.id}
                      className="w-full min-w-0 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden"
                    >
                      <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#232832] flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#0B0D10]">
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#3B82F6]">
                            {course.code}
                          </span>
                          <span className="mx-2 text-[#CBD5E1] dark:text-[#333B48]">·</span>
                          <span className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {course.name}
                          </span>
                          <span className="ml-2 text-xs text-[#64748B] tabular-nums">
                            ({course.credits} credits)
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-mono font-bold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                            {pct.toFixed(1)}% · {letter} ({points.toFixed(1)})
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteCourse(course.id)}
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEE2E2] dark:hover:bg-[#450A0A] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="p-4 space-y-3">
                        {course.components.map((comp) => (
                          <div
                            key={comp.id}
                            className="flex flex-col sm:grid sm:grid-cols-12 sm:items-center gap-2 text-xs"
                          >
                            <span className="sm:col-span-6 font-medium text-[#0F172A] dark:text-[#E2E8F0] truncate">
                              {comp.name}
                            </span>
                            <div className="grid grid-cols-2 sm:contents gap-2.5 w-full">
                              <label className="sm:col-span-3 flex items-center gap-1.5 text-[#64748B]">
                                <span className="shrink-0">Wt</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={comp.weight}
                                  onChange={(e) => {
                                    const w = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                                    onUpdateCourse({
                                      ...course,
                                      components: course.components.map((item) =>
                                        item.id === comp.id ? { ...item, weight: w } : item
                                      ),
                                    });
                                  }}
                                  className="flex-1 min-w-0 sm:w-16 sm:flex-none h-9 px-2.5 font-mono tabular-nums rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-[#0F172A] dark:text-[#F1F5F9] outline-none focus:border-[#1D4ED8]"
                                />
                                <span className="shrink-0">%</span>
                              </label>
                              <label className="sm:col-span-3 flex items-center sm:justify-end gap-1.5 text-[#64748B]">
                                <span className="shrink-0">Score</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={105}
                                  value={comp.score}
                                  onChange={(e) => {
                                    const sc = Math.max(0, Math.min(105, Number(e.target.value) || 0));
                                    onUpdateCourse({
                                      ...course,
                                      components: course.components.map((item) =>
                                        item.id === comp.id ? { ...item, score: sc } : item
                                      ),
                                    });
                                  }}
                                  className="flex-1 min-w-0 sm:w-16 sm:flex-none h-9 px-2.5 font-mono tabular-nums rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-[#0F172A] dark:text-[#F1F5F9] outline-none focus:border-[#1D4ED8]"
                                />
                                <span className="shrink-0">%</span>
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add Course Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newCourseCode.trim() || !newCourseName.trim()) return;
                  onAddCourse({
                    code: newCourseCode.trim().toUpperCase(),
                    name: newCourseName.trim(),
                    credits: Math.max(1, Number(newCourseCredits) || 3),
                    semester: `Term ${new Date().getFullYear()}`,
                    components: [
                      { id: `cmp-${Date.now()}-1`, name: 'Assignments', weight: 40, score: 90 },
                      { id: `cmp-${Date.now()}-2`, name: 'Midterm', weight: 25, score: 88 },
                      { id: `cmp-${Date.now()}-3`, name: 'Final Exam', weight: 35, score: 90 },
                    ],
                  });
                  setNewCourseCode('');
                  setNewCourseName('');
                }}
                className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] grid grid-cols-1 sm:grid-cols-12 gap-3"
              >
                <input
                  required
                  value={newCourseCode}
                  onChange={(e) => setNewCourseCode(e.target.value)}
                  placeholder="Code (e.g. STAT210)"
                  className="w-full sm:col-span-3 h-11 px-3.5 text-xs font-mono rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                />
                <input
                  required
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                  placeholder="Course title..."
                  className="w-full sm:col-span-5 h-11 px-3.5 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                />
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={newCourseCredits}
                  onChange={(e) => setNewCourseCredits(e.target.value)}
                  className="w-full sm:col-span-2 h-11 px-3.5 text-xs font-mono rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                  title="Credits"
                />
                <button
                  type="submit"
                  className="w-full sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Add</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
