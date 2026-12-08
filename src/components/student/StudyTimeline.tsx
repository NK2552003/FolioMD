import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Columns3,
  FileText,
  List,
  Plus,
  Trash2,
} from 'lucide-react';
import type { StudyEvent } from '../../types/vault';
import { CustomCheckbox } from '../ui/FormControls';
import { HangingRopes } from '../ui/HangingRopes';

interface StudyTimelineProps {
  events: StudyEvent[];
  onAddEvent: (evt: Omit<StudyEvent, 'id'>) => void;
  onToggleEvent: (evt: StudyEvent) => void;
  onUpdateEventStatus?: (evt: StudyEvent, status: NonNullable<StudyEvent['status']>) => void;
  onDeleteEvent: (id: string) => void;
  onOpenSourceFile: (fileId: string) => void;
}

function localDateIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysBetween(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

const BOARD_STAGES: Array<{ id: NonNullable<StudyEvent['status']>; label: string }> = [
  { id: 'todo', label: 'Not Started' },
  { id: 'in-progress', label: 'In Progress' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' },
];

export const StudyTimeline: React.FC<StudyTimelineProps> = ({
  events,
  onAddEvent,
  onToggleEvent,
  onUpdateEventStatus,
  onDeleteEvent,
  onOpenSourceFile,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'board' | 'calendar'>('list');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [filterType, setFilterType] = useState<'all' | 'exam' | 'assignment' | 'lecture' | 'milestone'>('all');
  const [statusFilter, setStatusFilter] = useState<'upcoming' | 'all' | 'completed'>('all');
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState('');
  const [course, setCourse] = useState('CS301');
  const [dueDate, setDueDate] = useState(localDateIso);
  const [type, setType] = useState<StudyEvent['type']>('assignment');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (filterType !== 'all' && e.type !== filterType) return false;
      if (statusFilter === 'upcoming' && e.completed) return false;
      if (statusFilter === 'completed' && !e.completed) return false;
      return true;
    });
  }, [events, filterType, statusFilter]);

  const stats = useMemo(() => {
    const total = events.length;
    const completed = events.filter((e) => e.completed).length;
    const overdue = events.filter((e) => !e.completed && daysBetween(e.dueDate) < 0).length;
    const exams = events.filter((e) => !e.completed && e.type === 'exam').length;
    return { total, completed, overdue, exams };
  }, [events]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddEvent({
      title: title.trim(),
      course: course.trim() || 'General',
      dueDate,
      type,
      completed: false,
      notes: notes.trim() || undefined,
    });
    setTitle('');
    setNotes('');
    setShowAdd(false);
  };

  const urgencyMeta = (evt: StudyEvent) => {
    if (evt.completed) {
      return { text: 'Completed', cls: 'text-[#15803D] dark:text-[#22C55E]' };
    }
    const d = daysBetween(evt.dueDate);
    if (d < 0) return { text: `Overdue ${Math.abs(d)}d`, cls: 'text-[#B91C1C] dark:text-[#F87171]' };
    if (d === 0) return { text: 'Due Today', cls: 'text-[#B45309] dark:text-[#F59E0B]' };
    if (d <= 3) return { text: `In ${d}d`, cls: 'text-[#B45309] dark:text-[#F59E0B]' };
    return { text: `In ${d}d`, cls: 'text-[#475569] dark:text-[#94A3B8]' };
  };

  return (
    <div className="relative h-full bg-white dark:bg-[#0B0D10] overflow-hidden">
      {/* Mobile: Stacked Toast-Deck Header | Desktop (sm+): Suspended Bulletin Sub-Header */}
      <div className="pointer-events-none absolute safe-top-sub inset-x-5 sm:inset-x-9 z-30 flex flex-col items-center">
        <HangingRopes className="w-full max-w-3xl" />
        <div className="pointer-events-auto w-full max-w-3xl rounded-b-[22px] rounded-t-2xl sm:rounded-2xl floating-toast-layer-2 pl-4 pr-2 pt-2.5 pb-1.5 sm:py-1.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
            <h1 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
              Study Timeline &amp; Deadlines
            </h1>
            <span className="hidden md:inline text-[11px] text-[#64748B] truncate">
              · Auto-synced with <code className="font-mono">@due()</code>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] dark:hover:bg-[#60A5FA] whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Deadline</span>
          </button>
        </div>
      </div>

      <div className="h-full overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 safe-pt-content safe-pb-content space-y-6">

        {/* Summary Strip (Flat hairline stat row) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total Scheduled', value: stats.total },
            { label: 'Completed', value: stats.completed },
            { label: 'Upcoming Exams', value: stats.exams },
            { label: 'Overdue', value: stats.overdue },
          ].map((m) => (
            <div
              key={m.label}
              className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B]"
            >
              <div className="text-xs text-[#475569] dark:text-[#94A3B8]">{m.label}</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9] mt-1">
                {m.value}
              </div>
            </div>
          ))}
        </div>

        {/* Add Event Form */}
        {showAdd && (
          <form
            onSubmit={handleSubmit}
            className="p-4 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] space-y-3"
          >
            <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              New Study Milestone
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Exam, lab report, or study goal..."
                className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
              />
              <input
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="Course code (e.g. CS301)"
                className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
              />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-11 px-3.5 text-sm font-mono rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
              />
              <select
                value={type}
                onChange={(e) => setType(e.target.value as StudyEvent['type'])}
                className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
              >
                <option value="exam">Exam</option>
                <option value="assignment">Assignment</option>
                <option value="lecture">Lecture / Lab</option>
                <option value="milestone">Milestone</option>
              </select>
            </div>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional room number, syllabus scope, or notes..."
              className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
            />
            <div className="grid grid-cols-2 gap-2.5 w-full">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="w-full h-11 px-3.5 text-xs font-semibold rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] inline-flex items-center justify-center"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="w-full h-11 px-4 text-xs font-semibold rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white inline-flex items-center justify-center hover:bg-[#1E40AF] transition-colors"
              >
                Save to Timeline
              </button>
            </div>
          </form>
        )}

        {/* Notion View Switcher (List / Kanban Board / Calendar) + Filter Controls */}
        <div className="space-y-3">
          <div className="w-full grid grid-cols-3 p-1 rounded-xl bg-[#F8F9FA] dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832] gap-1">
            {(
              [
                { id: 'list', label: 'List', icon: List },
                { id: 'board', label: 'Kanban', icon: Columns3 },
                { id: 'calendar', label: 'Calendar', icon: Calendar },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setViewMode(v.id)}
                className={`h-9 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors ${
                  viewMode === v.id
                    ? 'bg-white dark:bg-[#1A1F27] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                <v.icon className="w-3.5 h-3.5" />
                <span>{v.label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="w-full sm:w-auto flex items-center overflow-x-auto no-scrollbar p-1 rounded-xl bg-[#F8F9FA] dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832] gap-1">
              {(['all', 'exam', 'assignment', 'lecture', 'milestone'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterType(t)}
                  className={`flex-1 sm:flex-none px-3 h-9 text-xs font-medium rounded-lg capitalize whitespace-nowrap transition-colors ${
                    filterType === t
                      ? 'bg-white dark:bg-[#1A1F27] text-[#1D4ED8] dark:text-[#3B82F6] shadow-xs'
                      : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-auto grid grid-cols-3 p-1 rounded-xl bg-[#F8F9FA] dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832] gap-1">
              {(['all', 'upcoming', 'completed'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`sm:px-3.5 h-9 text-xs font-medium rounded-lg capitalize transition-colors ${
                    statusFilter === s
                      ? 'bg-white dark:bg-[#1A1F27] text-[#0F172A] dark:text-[#F1F5F9] shadow-xs'
                      : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* KANBAN BOARD VIEW */}
        {viewMode === 'board' && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 items-start">
            {BOARD_STAGES.map((stage, sIdx) => {
              const stageItems = filtered.filter((e) => {
                const effStatus = e.completed ? 'done' : e.status || 'todo';
                return effStatus === stage.id;
              });
              return (
                <div
                  key={stage.id}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between px-1 text-xs font-bold">
                    <span className="text-[#0F172A] dark:text-[#F1F5F9]">{stage.label}</span>
                    <span className="font-mono tabular-nums text-[#64748B]">
                      {stageItems.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {stageItems.map((evt) => {
                      const urg = urgencyMeta(evt);
                      return (
                        <div
                          key={evt.id}
                          className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] space-y-2"
                        >
                          <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {evt.title}
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                            <span>{evt.course}</span>
                            <span className={`font-mono tabular-nums ${urg.cls}`}>{urg.text}</span>
                          </div>
                          {onUpdateEventStatus && (
                            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#E2E8F0] dark:border-[#232832]">
                              <button
                                type="button"
                                disabled={sIdx === 0}
                                onClick={() =>
                                  onUpdateEventStatus(evt, BOARD_STAGES[sIdx - 1].id)
                                }
                                className="h-8 rounded-lg border border-[#E2E8F0] dark:border-[#232832] inline-flex items-center justify-center gap-1 text-[11px] text-[#475569] dark:text-[#94A3B8] disabled:opacity-30"
                              >
                                <ArrowLeft className="w-3 h-3" />
                                <span>Back</span>
                              </button>
                              <button
                                type="button"
                                disabled={sIdx === BOARD_STAGES.length - 1}
                                onClick={() =>
                                  onUpdateEventStatus(evt, BOARD_STAGES[sIdx + 1].id)
                                }
                                className="h-8 rounded-lg border border-[#E2E8F0] dark:border-[#232832] inline-flex items-center justify-center gap-1 text-[11px] text-[#1D4ED8] dark:text-[#60A5FA] disabled:opacity-30"
                              >
                                <span>Next</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {stageItems.length === 0 && (
                      <div className="py-4 text-center text-[11px] text-[#64748B]">No items</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* MONTHLY CALENDAR VIEW */}
        {viewMode === 'calendar' && (() => {
          const year = calendarMonth.getFullYear();
          const month = calendarMonth.getMonth();
          const firstDay = new Date(year, month, 1).getDay();
          const daysInMonth = new Date(year, month + 1, 0).getDate();
          const cells: Array<number | null> = [
            ...Array(firstDay).fill(null),
            ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
          ];
          const monthLabel = calendarMonth.toLocaleString(undefined, {
            month: 'long',
            year: 'numeric',
          });
          return (
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B]">
                <span className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {monthLabel}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#232832]"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#232832]"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[540px]">
              <div className="grid grid-cols-7 border-b border-[#E2E8F0] dark:border-[#232832] text-center text-[11px] font-semibold text-[#64748B] py-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-[#E2E8F0] dark:divide-[#232832]">
                {cells.map((day, idx) => {
                  const iso = day
                    ? `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                    : '';
                  const dayEvents = iso ? filtered.filter((e) => e.dueDate === iso) : [];
                  return (
                    <div key={idx} className="min-h-[82px] p-1.5 text-xs">
                      {day && (
                        <>
                          <div className="font-mono text-[11px] text-[#64748B] tabular-nums mb-1">
                            {day}
                          </div>
                          <div className="space-y-1">
                            {dayEvents.map((ev) => (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() =>
                                  ev.sourceFileId
                                    ? onOpenSourceFile(ev.sourceFileId)
                                    : onToggleEvent(ev)
                                }
                                className={`w-full text-left px-1.5 py-0.5 rounded-md text-[10px] font-medium truncate ${
                                  ev.completed
                                    ? 'bg-[#DCFCE7] dark:bg-[#142E22] text-[#15803D] dark:text-[#22C55E] line-through'
                                    : 'bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                                }`}
                                title={`${ev.title} (${ev.course})`}
                              >
                                {ev.title}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Chronological Timeline List */}
        {viewMode === 'list' && (filtered.length === 0 ? (
          <div className="p-10 text-center rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-sm text-[#64748B]">
            No items match this filter. Add a deadline above or write{' '}
            <code className="font-mono">- [ ] Task @due(YYYY-MM-DD)</code> inside any note.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#232832] rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] overflow-hidden">
            {filtered.map((evt) => {
              const urg = urgencyMeta(evt);
              return (
                <div
                  key={evt.id}
                  className="flex items-start gap-3.5 p-4 hover:bg-[#F8F9FA] dark:hover:bg-[#13161B] transition-colors"
                >
                  <CustomCheckbox
                    checked={evt.completed}
                    onChange={() => onToggleEvent(evt)}
                    className="mt-0.5"
                    ariaLabel={`Mark "${evt.title}" complete`}
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-sm font-medium ${
                          evt.completed
                            ? 'line-through text-[#64748B]'
                            : 'text-[#0F172A] dark:text-[#F1F5F9]'
                        }`}
                      >
                        {evt.title}
                      </span>
                      <span className={`text-xs font-mono font-medium tabular-nums ${urg.cls}`}>
                        {urg.text}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      <span className="font-medium text-[#0F172A] dark:text-[#CBD5E1]">
                        {evt.course}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{evt.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="w-3 h-3" />
                        {evt.dueDate}
                      </span>
                      {evt.sourceFileId && (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onOpenSourceFile(evt.sourceFileId!)}
                            className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#3B82F6] hover:underline"
                          >
                            <FileText className="w-3 h-3" />
                            <span>From Note</span>
                          </button>
                        </>
                      )}
                    </div>

                    {evt.notes && (
                      <p className="mt-1.5 text-xs text-[#475569] dark:text-[#94A3B8]">{evt.notes}</p>
                    )}
                  </div>

                  {!evt.sourceFileId && (
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(evt.id)}
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEE2E2] dark:hover:bg-[#450A0A] transition-colors shrink-0"
                      title="Remove event"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ))}
        </div>
      </div>
    </div>
  );
};
