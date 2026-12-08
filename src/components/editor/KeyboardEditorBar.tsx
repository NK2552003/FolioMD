import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bold,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Code,
  Columns3,
  Database,
  FileCode2,
  Film,
  GitBranch,
  Heading2,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListChecks,
  ListTree,
  Plus,
  Redo2,
  RefreshCw,
  Search,
  Sigma,
  Sparkles,
  Table,
  TrendingUp,
  Undo2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { VaultFile } from '../../types/vault';
import {
  getSmartInlineSuggestions,
  getVisualInsertPresets,
  type VisualBlockCategory,
} from './visualBlockCatalog';

interface KeyboardEditorBarProps {
  visible: boolean;
  locked?: boolean;
  mode: 'live' | 'edit' | 'split';
  activeContextText: string;
  allFiles: VaultFile[];
  currentFileId: string;
  insertDrawerOpen: boolean;
  onSetInsertDrawerOpen: (open: boolean) => void;
  onApplyInline: (prefix: string, suffix?: string, placeholder?: string) => void;
  onInsertBlock: (markdown: string) => void;
  onInsertWikilink: (noteTitle: string) => void;
  onToggleHeading: () => void;
  onToggleChecklist: () => void;
  onToggleBullet: () => void;
  onAttachImage: () => void;
  onAttachMedia: () => void;
  onInsertSyncedBlock: () => void;
  onInsertDatabase: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

const CATEGORIES: Array<{ id: VisualBlockCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'math', label: 'Math' },
  { id: 'diagrams', label: 'Trees & Flows' },
  { id: 'graphs', label: 'Graphs' },
  { id: 'structure', label: 'Text & Tables' },
  { id: 'study', label: 'Study & Alerts' },
];

export const KeyboardEditorBar: React.FC<KeyboardEditorBarProps> = React.memo(
  ({
    visible,
    locked = false,
    mode,
    activeContextText,
    allFiles,
    currentFileId,
    insertDrawerOpen,
    onSetInsertDrawerOpen,
    onApplyInline,
    onInsertBlock,
    onInsertWikilink,
    onToggleHeading,
    onToggleChecklist,
    onToggleBullet,
    onAttachImage,
    onAttachMedia,
    onInsertSyncedBlock,
    onInsertDatabase,
    onUndo,
    onRedo,
  }) => {
    const [vvBottomOffset, setVvBottomOffset] = useState(0);
    const [mobileKeyboardOpen, setMobileKeyboardOpen] = useState(false);
    const [isDesktop, setIsDesktop] = useState(() =>
      typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
    );
    const maxViewportHeightRef = useRef<number>(
      typeof window !== 'undefined' ? window.visualViewport?.height || window.innerHeight : 800
    );
    const shrunkByKeyboardRef = useRef(false);
    const [drawerCategory, setDrawerCategory] = useState<VisualBlockCategory>('all');
    const [drawerQuery, setDrawerQuery] = useState('');

    // Track Visual Viewport + soft keyboard focus so on mobile the toolbar ONLY shows when the
    // keyboard is open and auto-hides immediately when the keyboard closes (including Android Back key!).
    useEffect(() => {
      if (!visible) return;

      const isEditorInput = (el: Element | null) => {
        if (!el) return false;
        if ((el as HTMLElement).dataset?.kbIgnore === 'true') return false;
        return (
          el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          (el as HTMLElement).isContentEditable
        );
      };

      const updateViewport = () => {
        const desktop = window.innerWidth >= 1024;
        setIsDesktop(desktop);
        const vv = window.visualViewport;
        const curH = vv ? vv.height : window.innerHeight;

        if (desktop) {
          setVvBottomOffset(0);
          setMobileKeyboardOpen(false);
          shrunkByKeyboardRef.current = false;
          return;
        }

        if (curH > maxViewportHeightRef.current) {
          maxViewportHeightRef.current = curH;
        }

        const overlayOffset = vv
          ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
          : 0;
        const resizeShrink = Math.max(0, Math.round(maxViewportHeightRef.current - curH));
        setVvBottomOffset(overlayOffset);

        if (overlayOffset > 90 || resizeShrink > 110) {
          shrunkByKeyboardRef.current = true;
          if (isEditorInput(document.activeElement)) {
            setMobileKeyboardOpen(true);
          }
        } else if (shrunkByKeyboardRef.current && overlayOffset <= 40 && resizeShrink <= 70) {
          // Soft keyboard was dismissed via Android Back / Hide Keyboard key (even if textarea kept focus)
          shrunkByKeyboardRef.current = false;
          setMobileKeyboardOpen(false);
        }
      };

      const onOrientation = () => {
        maxViewportHeightRef.current = window.visualViewport?.height || window.innerHeight;
        shrunkByKeyboardRef.current = false;
        updateViewport();
      };

      const onFocusIn = (e: FocusEvent) => {
        if (window.innerWidth < 1024 && isEditorInput(e.target as Element | null)) {
          setMobileKeyboardOpen(true);
        }
      };

      const onFocusOut = () => {
        window.setTimeout(() => {
          if (!isEditorInput(document.activeElement)) {
            shrunkByKeyboardRef.current = false;
            setMobileKeyboardOpen(false);
          }
        }, 120);
      };

      updateViewport();
      window.addEventListener('resize', updateViewport);
      window.addEventListener('orientationchange', onOrientation);
      window.visualViewport?.addEventListener('resize', updateViewport);
      window.visualViewport?.addEventListener('scroll', updateViewport);
      document.addEventListener('focusin', onFocusIn);
      document.addEventListener('focusout', onFocusOut);

      return () => {
        window.removeEventListener('resize', updateViewport);
        window.removeEventListener('orientationchange', onOrientation);
        window.visualViewport?.removeEventListener('resize', updateViewport);
        window.visualViewport?.removeEventListener('scroll', updateViewport);
        document.removeEventListener('focusin', onFocusIn);
        document.removeEventListener('focusout', onFocusOut);
      };
    }, [visible]);

    const presets = useMemo(() => getVisualInsertPresets(), []);

    const filteredPresets = useMemo(() => {
      const q = drawerQuery.trim().toLowerCase();
      return presets.filter((p) => {
        const catOk = drawerCategory === 'all' || p.category === drawerCategory;
        if (!catOk) return false;
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.keywords.some((k) => k.includes(q))
        );
      });
    }, [presets, drawerCategory, drawerQuery]);

    const smartSuggestions = useMemo(() => {
      if (!activeContextText.trim()) return [];
      // Show smart strip in Source mode when typing /, [[, or natural diagram/math intent
      // and in Live mode when typing
      return getSmartInlineSuggestions(activeContextText, allFiles, currentFileId).slice(0, 5);
    }, [activeContextText, allFiles, currentFileId]);

    if (!visible || locked) return null;

    const tomorrowIso = (() => {
      const d = new Date(Date.now() + 86400000);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })();

    const nextWeekIso = (() => {
      const d = new Date(Date.now() + 7 * 86400000);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })();

    // On mobile (<1024px): ONLY display the bottom editor toolbar while the soft keyboard is visible,
    // and auto-hide completely when the keyboard closes! On desktop (lg+): hover cleanly at bottom.
    const showToolbar = isDesktop ? !insertDrawerOpen : mobileKeyboardOpen && !insertDrawerOpen;
    const bottomStyle: React.CSSProperties = isDesktop
      ? { bottom: '14px' }
      : { bottom: `${vvBottomOffset > 20 ? vvBottomOffset + 8 : 8}px` };

    const toolbarActions = [
      {
        id: 'undo',
        icon: Undo2,
        label: 'Undo',
        action: onUndo,
      },
      {
        id: 'redo',
        icon: Redo2,
        label: 'Redo',
        action: onRedo,
      },
      {
        id: 'bold',
        icon: Bold,
        label: 'Bold',
        action: () => onApplyInline('**', '**', 'bold'),
      },
      {
        id: 'italic',
        icon: Italic,
        label: 'Italic',
        action: () => onApplyInline('*', '*', 'italic'),
      },
      {
        id: 'highlight',
        icon: Highlighter,
        label: 'Highlight',
        action: () => onApplyInline('==', '==', 'highlight'),
      },
      {
        id: 'heading',
        icon: Heading2,
        label: 'Heading',
        action: onToggleHeading,
      },
      {
        id: 'checklist',
        icon: ListChecks,
        label: 'Checklist',
        action: onToggleChecklist,
      },
      {
        id: 'bullet',
        icon: List,
        label: 'Bullet List',
        action: onToggleBullet,
      },
      {
        id: 'inline-math',
        icon: Sigma,
        label: 'Inline Math ($)',
        action: () => onApplyInline('$', '$', 'x^2 + y^2 = r^2'),
      },
      {
        id: 'diagram',
        icon: GitBranch,
        label: 'Tree / Flowchart',
        action: () =>
          onInsertBlock(
            '```mermaid\nflowchart TD\n  A[Start] --> B{Decision?}\n  B -->|Yes| C[Next Step]\n  B -->|No| D[Other Path]\n```'
          ),
      },
      {
        id: 'plot',
        icon: TrendingUp,
        label: 'Function Graph',
        action: () =>
          onInsertBlock(
            '```plot\ntitle: Curve\nfn: sin(x)\nxmin: -6.28\nxmax: 6.28\nymin: -1.5\nymax: 1.5\n```'
          ),
      },
      {
        id: 'table',
        icon: Table,
        label: 'Visual Table',
        action: () =>
          onInsertBlock('| Column A | Column B |\n| :--- | :--- |\n| Value 1 | Value 2 |'),
      },
      {
        id: 'link',
        icon: Link2,
        label: 'Link Note ([[...]])',
        action: () => onApplyInline('[[', ']]', 'Note Title'),
      },
      {
        id: 'remind',
        icon: Bell,
        label: 'Reminder (@remind)',
        action: () => onApplyInline(`@remind(${tomorrowIso} 09:00 | Review notes) `, '', ''),
      },
      {
        id: 'code',
        icon: Code,
        label: 'Inline Code',
        action: () => onApplyInline('`', '`', 'code'),
      },
      {
        id: 'image',
        icon: ImagePlus,
        label: 'Attach Image',
        action: onAttachImage,
      },
      {
        id: 'media',
        icon: Film,
        label: 'Embed Media / PDF',
        action: onAttachMedia,
      },
      ...(mode !== 'live'
        ? [
            {
              id: 'due-task',
              icon: FileCode2,
              label: 'Due Task (@due)',
              action: () => onInsertBlock(`- [ ] Task item @due(${nextWeekIso})`),
            },
            {
              id: 'synced',
              icon: RefreshCw,
              label: 'Synced Block',
              action: onInsertSyncedBlock,
            },
            {
              id: 'database',
              icon: Database,
              label: 'Inline Database',
              action: onInsertDatabase,
            },
            {
              id: 'toc',
              icon: ListTree,
              label: 'Table of Contents',
              action: () => onInsertBlock('[[toc]]'),
            },
            {
              id: 'toggle',
              icon: ChevronRight,
              label: 'Toggle Section',
              action: () =>
                onInsertBlock(':::toggle Section Title\n- Hidden note or answer\n:::'),
            },
            {
              id: 'columns',
              icon: Columns3,
              label: '2-Column Layout',
              action: () =>
                onInsertBlock(':::columns\n### Left\nNotes\n|||\n### Right\nExamples\n:::'),
            },
            {
              id: 'bookmark',
              icon: Bookmark,
              label: 'Web Bookmark',
              action: () =>
                onInsertBlock(
                  ':::bookmark\ntitle: Resource Link\nurl: https://developer.mozilla.org\ndescription: Reference summary\n:::'
                ),
            },
          ]
        : []),
    ];

    return (
      <>
        {/* Keyboard-Docked macOS Frosted Glass Editor Toolbar (auto-hides on mobile whenever keyboard is closed) */}
        <AnimatePresence>
          {showToolbar && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              style={bottomStyle}
              className="fixed inset-x-2.5 sm:inset-x-5 z-40 pointer-events-none flex flex-col items-center gap-1.5"
            >
          {/* Contextual Smart Suggestions Strip (for Source mode or while keyboard is open) */}
          {mode !== 'live' && smartSuggestions.length > 0 && mobileKeyboardOpen && (
            <div className="pointer-events-auto max-w-full sm:max-w-2xl px-2 py-1 rounded-full floating-toast-layer-2 flex items-center gap-1 overflow-x-auto no-scrollbar">
              <Sparkles className="w-3 h-3 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0 ml-1" />
              {smartSuggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (s.kind === 'wikilink' && s.noteTitle) {
                      onInsertWikilink(s.noteTitle);
                    } else if (s.markdown) {
                      onInsertBlock(s.markdown);
                    }
                  }}
                  className="px-2.5 h-6 rounded-full text-[11px] font-medium bg-white/80 dark:bg-[#1A1F27]/90 border border-[#CBD5E1]/80 dark:border-white/12 text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#1D4ED8] shrink-0 inline-flex items-center gap-1"
                >
                  <span className="text-[#1D4ED8] dark:text-[#60A5FA] font-bold">{s.badge}</span>
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Primary Keyboard-Docked Formatting Row */}
          <div className="pointer-events-auto w-full max-w-3xl h-11 px-1.5 rounded-full floating-capsule flex items-center gap-1">
            {/* Prominent Visual + Insert Pill (Math, Trees, Flows, Graphs, Timelines, Tables) */}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onSetInsertDrawerOpen(!insertDrawerOpen)}
              className="h-8 px-2.5 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 hover:bg-[#1E40AF] transition-colors shadow-xs"
              title="Visual Insert — Equations, Trees, Graphs, Timelines, Tables & More"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Insert</span>
            </button>

            <div className="w-px h-5 bg-[#CBD5E1]/80 dark:bg-white/12 shrink-0" />

            {/* Horizontally Scrollable Formatting & Visual Quick-Buttons */}
            <div className="flex-1 flex items-center gap-0.5 overflow-x-auto no-scrollbar">
              {toolbarActions.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={btn.action}
                  className="w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/12 text-[#334155] dark:text-[#E2E8F0] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] shrink-0 transition-colors"
                  title={btn.label}
                  aria-label={btn.label}
                >
                  <btn.icon className="w-4 h-4" />
                </button>
              ))}
            </div>

            {/* Dismiss Mobile Keyboard Button when Keyboard is Open */}
            {!isDesktop && mobileKeyboardOpen && (
              <>
                <div className="w-px h-5 bg-[#CBD5E1]/80 dark:bg-white/12 shrink-0" />
                <button
                  type="button"
                  onClick={() => {
                    (document.activeElement as HTMLElement | null)?.blur?.();
                    shrunkByKeyboardRef.current = false;
                    setMobileKeyboardOpen(false);
                  }}
                  className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#475569] dark:text-[#CBD5E1] hover:bg-[#0F172A]/8 dark:hover:bg-white/12 shrink-0"
                  title="Hide Keyboard"
                  aria-label="Hide Keyboard"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Visual Insert Anything Gallery Sheet (No Markdown Knowledge Needed!) */}
        <AnimatePresence>
          {insertDrawerOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              onClick={() => onSetInsertDrawerOpen(false)}
              className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center safe-inset-modal"
            >
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 18, scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl max-h-[82dvh] flex flex-col rounded-3xl floating-capsule overflow-hidden text-[#0F172A] dark:text-[#F1F5F9]"
              >
                {/* Header */}
                <div className="px-4 py-3.5 border-b border-[#E2E8F0]/80 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#1D4ED8]/12 dark:bg-[#3B82F6]/20 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold truncate">Visual Insert Studio</h3>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                        Equations, trees, flows, graphs, timelines, tables &amp; flashcards — zero syntax needed
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetInsertDrawerOpen(false)}
                    className="w-8 h-8 rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 inline-flex items-center justify-center text-[#64748B] shrink-0"
                    aria-label="Close Insert Studio"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Search + Category Pills */}
                <div className="px-4 pt-3 pb-2 space-y-2.5 shrink-0">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      data-kb-ignore="true"
                      value={drawerQuery}
                      onChange={(e) => setDrawerQuery(e.target.value)}
                      placeholder="Search equation, tree, flowchart, mindmap, timeline, graph, table, flashcard..."
                      className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#CBD5E1] dark:border-white/14 bg-white/85 dark:bg-[#0B0D10]/85 text-xs focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setDrawerCategory(cat.id)}
                        className={`px-3 h-7 rounded-full text-xs font-semibold shrink-0 transition-colors ${
                          drawerCategory === cat.id
                            ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                            : 'bg-white/75 dark:bg-white/8 text-[#475569] dark:text-[#CBD5E1] border border-[#CBD5E1]/70 dark:border-white/10'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Preset Grid */}
                <div className="flex-1 overflow-y-auto px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredPresets.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onInsertBlock(item.markdown);
                        onSetInsertDrawerOpen(false);
                        setDrawerQuery('');
                      }}
                      className="text-left p-3 rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-white/85 dark:bg-[#13161B]/90 hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] transition-colors flex items-start gap-2.5"
                    >
                      <span className="w-9 h-9 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/18 text-[#1D4ED8] dark:text-[#60A5FA] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                        {item.badge}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] line-clamp-2 mt-0.5">
                          {item.subtitle}
                        </div>
                      </div>
                    </button>
                  ))}
                  {filteredPresets.length === 0 && (
                    <div className="col-span-full py-8 text-center text-xs text-[#64748B]">
                      No matching visual blocks for "{drawerQuery}".
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }
);

KeyboardEditorBar.displayName = 'KeyboardEditorBar';
