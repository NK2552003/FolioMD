import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { registerBackHandler } from '../../utils/nativeBridge';
import {
  AtSign,
  Bell,
  Bold,
  BookOpen,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Code,
  Columns2,
  Columns3,
  Copy,
  Database,
  Download,
  Eye,
  FileCode2,
  FilePlus,
  FileText,
  Film,
  GitBranch,
  Highlighter,
  History,
  Image as ImageIcon,
  ImagePlus,
  Italic,
  LayoutGrid,
  Link2,
  ListChecks,
  ListTree,
  Lock,
  MessageSquare,
  Network,
  PanelRight,
  Pencil,
  RefreshCw,
  Send,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  Table,
  Trash2,
  Unlock,
  Wand2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SLASH_COMMANDS } from '../../data/templates';
import type {
  EditorViewMode,
  FileAnalytics,
  MediaAsset,
  NoteVersion,
  NotionDatabase,
  PageProperty,
  ReaderPrefs,
  SyncedBlock,
  VaultFile,
  VaultFolder,
  VaultIndex,
} from '../../types/vault';
import { stripExtension } from '../../utils/autoDetect';
import { MarkdownPreview } from '../preview/MarkdownPreview';
import { HangingRopes } from '../ui/HangingRopes';
import { KeyboardEditorBar } from './KeyboardEditorBar';
import type { LiveInlineEditorHandle } from './LiveInlineEditor';

const LiveInlineEditor = lazy(() =>
  import('./LiveInlineEditor').then((m) => ({ default: m.LiveInlineEditor }))
);
const NotionBlockEditor = lazy(() =>
  import('./NotionBlockEditor').then((m) => ({ default: m.NotionBlockEditor }))
);
const VersionHistoryModal = lazy(() =>
  import('./VersionHistoryModal').then((m) => ({ default: m.VersionHistoryModal }))
);

interface MarkdownEditorProps {
  file: VaultFile;
  folders: VaultFolder[];
  allFiles: VaultFile[];
  mediaAssets: Record<string, MediaAsset>;
  openTabIds: string[];
  recentFileIds: string[];
  versions: NoteVersion[];
  analytics: FileAnalytics;
  vaultIndex: VaultIndex;
  theme: 'light' | 'dark';
  viewMode: EditorViewMode;
  onChangeViewMode: (mode: EditorViewMode) => void;
  readerPrefs: ReaderPrefs;
  onUpdateReaderPrefs: (patch: Partial<ReaderPrefs>) => void;
  onChangeContent: (content: string) => void;
  onSelectFile: (fileId: string) => void;
  onCloseTab: (fileId: string) => void;
  onWikilinkClick: (target: string, heading?: string) => void;
  onTagClick: (tag: string) => void;
  onToggleTask: (lineIndex: number) => void;
  onAttachImages: (files: FileList | File[]) => Promise<MediaAsset[]>;
  onDeleteMedia: (id: string) => void;
  onCreateSnapshot: (label?: string) => void;
  onRestoreVersion: (versionId: string) => void;
  onExportMarkdown: () => void;
  onOpenGraph: () => void;
  onCitationClick: (citeKey: string) => void;
  onUpdatePageMeta: (
    patch: Partial<Pick<VaultFile, 'icon' | 'cover' | 'locked' | 'fullWidth'>>
  ) => void;
  onAddPageProperty: (prop: Omit<PageProperty, 'id'>) => void;
  onUpdatePageProperty: (propId: string, patch: Partial<PageProperty>) => void;
  onDeletePageProperty: (propId: string) => void;
  onAddPageComment: (text: string) => void;
  onToggleResolveComment: (commentId: string) => void;
  onDeletePageComment: (commentId: string) => void;
  onToggleStar: () => void;
  onDuplicate: () => void;
  onMoveToFolder: (folderId: string | null) => void;
  onOpenExplorer: () => void;
  databases: NotionDatabase[];
  syncedBlocks: Record<string, SyncedBlock>;
  onCreateSubPage: (parentFileId: string, name?: string) => void;
  onMoveUnderPage: (fileId: string, parentId: string | null) => void;
  onAttachRichMedia: (file: File) => Promise<MediaAsset | null>;
  onUpdateSyncedBlock: (id: string, content: string, title?: string) => void;
  onCreateSyncedBlock: (title: string, content: string) => SyncedBlock;
  onUpdateDatabaseCell: (dbId: string, rowId: string, colId: string, value: string) => void;
  onAddDatabaseRowSimple: (dbId: string, title: string) => void;
  onOpenDatabases: () => void;
  onImportRemoteMarkdownUrl?: (url: string) => void;
}

export const MarkdownEditor: React.FC<MarkdownEditorProps> = React.memo(({
  file,
  folders,
  allFiles,
  mediaAssets,
  openTabIds,
  recentFileIds,
  versions,
  analytics,
  vaultIndex,
  theme,
  viewMode,
  onChangeViewMode,
  readerPrefs,
  onUpdateReaderPrefs,
  onChangeContent,
  onSelectFile,
  onCloseTab,
  onWikilinkClick,
  onTagClick,
  onToggleTask,
  onAttachImages,
  onDeleteMedia,
  onCreateSnapshot,
  onRestoreVersion,
  onExportMarkdown,
  onOpenGraph,
  onCitationClick,
  onUpdatePageMeta,
  onAddPageProperty,
  onUpdatePageProperty,
  onDeletePageProperty,
  onAddPageComment,
  onToggleResolveComment,
  onDeletePageComment,
  onToggleStar,
  onDuplicate,
  onMoveToFolder,
  onOpenExplorer,
  databases,
  syncedBlocks,
  onCreateSubPage,
  onMoveUnderPage,
  onAttachRichMedia,
  onUpdateSyncedBlock,
  onCreateSyncedBlock,
  onUpdateDatabaseCell,
  onAddDatabaseRowSimple,
  onOpenDatabases,
  onImportRemoteMarkdownUrl,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const liveEditorRef = useRef<LiveInlineEditorHandle>(null);
  const sourceUndoRef = useRef<string[]>([]);
  const sourceRedoRef = useRef<string[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const [showInspector, setShowInspector] = useState(false);
  const [showReaderMenu, setShowReaderMenu] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [insertDrawerOpen, setInsertDrawerOpen] = useState(false);
  const [activeContextText, setActiveContextText] = useState('');
  const [isDraggingImage, setIsDraggingImage] = useState(false);

  // Floating Slash Command, Wikilink/Embed Autocomplete, @ Mention/Reminder, and Multi-Link Picker
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState('');
  const [slashIndex, setSlashIndex] = useState(0);
  const [wikilinkOpen, setWikilinkOpen] = useState(false);
  const [wikilinkEmbedMode, setWikilinkEmbedMode] = useState(false);
  const [wikilinkQuery, setWikilinkQuery] = useState('');
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionIndex, setMentionIndex] = useState(0);
  const [multiLinkOpen, setMultiLinkOpen] = useState(false);
  const [selectedLinkIds, setSelectedLinkIds] = useState<string[]>([]);
  const [multiEmbedMode, setMultiEmbedMode] = useState(false);
  const [hasSelection, setHasSelection] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    sourceUndoRef.current = [];
    sourceRedoRef.current = [];
    setSlashOpen(false);
    setWikilinkOpen(false);
    setMentionOpen(false);
    setHasSelection(false);
  }, [file.id]);

  useEffect(() => {
    if (!showInspector) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowInspector(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showInspector]);

  const activeFolder = useMemo(
    () => folders.find((fo) => fo.id === file.folderId) || null,
    [folders, file.folderId]
  );
  const unresolvedCommentsCount = (file.comments || []).filter((c) => !c.resolved).length;

  const mediaList = useMemo(
    () => Object.values(mediaAssets).sort((a, b) => b.createdAt - a.createdAt),
    [mediaAssets]
  );

  const openTabs = useMemo(
    () =>
      openTabIds
        .map((id) => allFiles.find((f) => f.id === id))
        .filter((f): f is VaultFile => !!f),
    [openTabIds, allFiles]
  );

  // Smart .md file suggestions (same course, recent .md, or backlinks)
  const suggestedMdFiles = useMemo(() => {
    const course = analytics.frontmatter.course;
    const recentSet = new Set(recentFileIds);
    return allFiles
      .filter((f) => f.id !== file.id && f.extension === 'md')
      .sort((a, b) => {
        const aSameCourse = course && vaultIndex.byFileId[a.id]?.frontmatter.course === course ? 2 : 0;
        const bSameCourse = course && vaultIndex.byFileId[b.id]?.frontmatter.course === course ? 2 : 0;
        const aRecent = recentSet.has(a.id) ? 1 : 0;
        const bRecent = recentSet.has(b.id) ? 1 : 0;
        return bSameCourse + bRecent - (aSameCourse + aRecent);
      })
      .slice(0, 5);
  }, [allFiles, file.id, analytics.frontmatter.course, recentFileIds, vaultIndex.byFileId]);

  const filteredSlash = useMemo(() => {
    const q = slashQuery.toLowerCase();
    return SLASH_COMMANDS.filter(
      (c) => c.label.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
    );
  }, [slashQuery]);

  // Support [[Note]] AND [[Note#Heading]] autocomplete
  const wikilinkCandidates = useMemo(() => {
    const [notePart, headingPart] = wikilinkQuery.split('#');
    const nq = notePart.trim().toLowerCase();

    if (headingPart !== undefined) {
      const targetFile = allFiles.find(
        (f) => stripExtension(f.name).toLowerCase() === nq
      );
      if (targetFile) {
        const headings = vaultIndex.byFileId[targetFile.id]?.headings || [];
        const hq = headingPart.trim().toLowerCase();
        return headings
          .filter((h) => h.text.toLowerCase().includes(hq))
          .slice(0, 8)
          .map((h) => ({
            key: `${targetFile.id}-${h.id}`,
            label: `${stripExtension(targetFile.name)}#${h.text}`,
            insert: `${stripExtension(targetFile.name)}#${h.text}`,
            sub: `Heading H${h.level}`,
          }));
      }
    }

    return allFiles
      .filter((f) => stripExtension(f.name).toLowerCase().includes(nq))
      .slice(0, 8)
      .map((f) => ({
        key: f.id,
        label: stripExtension(f.name),
        insert: stripExtension(f.name),
        sub: `.${f.extension}`,
      }));
  }, [allFiles, wikilinkQuery, vaultIndex.byFileId]);

  // @ Mention & Date Reminder candidates
  const mentionCandidates = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const tomorrowIso = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const q = mentionQuery.trim().toLowerCase();

    const base: Array<{ key: string; label: string; sub: string; insert: string; kind: 'date' | 'remind' | 'page' }> = [
      {
        key: 'mention-today',
        label: `Today (${todayIso})`,
        sub: '@today',
        insert: '@today ',
        kind: 'date',
      },
      {
        key: 'mention-tomorrow',
        label: `Tomorrow (${tomorrowIso})`,
        sub: '@tomorrow',
        insert: '@tomorrow ',
        kind: 'date',
      },
      {
        key: 'mention-remind',
        label: 'Date & Time Reminder',
        sub: '@remind(...)',
        insert: `@remind(${tomorrowIso} 09:00 | Review ${stripExtension(file.name)}) `,
        kind: 'remind',
      },
      {
        key: 'mention-date',
        label: 'Custom Date Chip',
        sub: '@date(...)',
        insert: `@date(${todayIso}) `,
        kind: 'date',
      },
    ];

    const pageItems = allFiles
      .filter((f) => f.id !== file.id)
      .map((f) => {
        const clean = stripExtension(f.name);
        return {
          key: `mention-page-${f.id}`,
          label: clean,
          sub: 'Page mention',
          insert: `@[${clean}] `,
          kind: 'page' as const,
        };
      });

    return [...base, ...pageItems]
      .filter(
        (item) =>
          !q ||
          item.label.toLowerCase().includes(q) ||
          item.sub.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [allFiles, file.id, file.name, mentionQuery]);

  // Valid parent pages (exclude self and own descendants to avoid hierarchy cycles)
  const eligibleParentPages = useMemo(() => {
    const blocked = new Set<string>([file.id]);
    let added = true;
    while (added) {
      added = false;
      for (const f of allFiles) {
        if (f.parentId && blocked.has(f.parentId) && !blocked.has(f.id)) {
          blocked.add(f.id);
          added = true;
        }
      }
    }
    return allFiles.filter((f) => !blocked.has(f.id));
  }, [allFiles, file.id]);

  const pushSourceUndo = (prevContent: string) => {
    const stack = sourceUndoRef.current;
    if (stack[stack.length - 1] !== prevContent) {
      sourceUndoRef.current = [...stack.slice(-39), prevContent];
      sourceRedoRef.current = [];
    }
  };

  const handleSourceUndo = () => {
    if (file.locked) return;
    const prev = sourceUndoRef.current.pop();
    if (prev === undefined) return;
    sourceRedoRef.current.push(file.content);
    onChangeContent(prev);
  };

  const handleSourceRedo = () => {
    if (file.locked) return;
    const next = sourceRedoRef.current.pop();
    if (next === undefined) return;
    sourceUndoRef.current.push(file.content);
    onChangeContent(next);
  };

  const insertAtCursor = (snippet: string, wrapBefore?: string, wrapAfter?: string) => {
    if (file.locked) return;
    if (viewMode === 'live' && liveEditorRef.current) {
      if (wrapBefore !== undefined) {
        liveEditorRef.current.applyInlineFormat(wrapBefore, wrapAfter ?? wrapBefore, snippet);
      } else {
        liveEditorRef.current.insertMarkdownBlock(snippet.trim());
      }
      return;
    }
    const el = textareaRef.current;
    pushSourceUndo(file.content);
    if (!el) {
      onChangeContent(file.content + snippet);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = file.content.slice(start, end);

    let replacement = snippet;
    if (wrapBefore !== undefined) {
      replacement = `${wrapBefore}${selected || snippet}${wrapAfter ?? wrapBefore}`;
    }

    const next = file.content.slice(0, start) + replacement + file.content.slice(end);
    onChangeContent(next);
    setHasSelection(false);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + replacement.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const replaceTriggerAndInsert = (trigger: string, insertion: string) => {
    if (file.locked) return;
    const el = textareaRef.current;
    if (!el) return;
    const cursor = el.selectionStart;
    const before = file.content.slice(0, cursor);
    const idx = before.lastIndexOf(trigger);
    if (idx === -1) {
      insertAtCursor(insertion);
      return;
    }
    pushSourceUndo(file.content);
    const next = file.content.slice(0, idx) + insertion + file.content.slice(cursor);
    onChangeContent(next);
    setSlashOpen(false);
    setWikilinkOpen(false);
    setMentionOpen(false);
    requestAnimationFrame(() => {
      el.focus();
      const pos = idx + insertion.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleTextareaChange = (val: string) => {
    if (file.locked) return;
    pushSourceUndo(file.content);
    onChangeContent(val);
    const el = textareaRef.current;
    if (!el) return;
    const cursor = el.selectionStart;
    const lineStart = val.lastIndexOf('\n', cursor - 1) + 1;
    const linePrefix = val.slice(lineStart, cursor);
    setActiveContextText(linePrefix);

    // Check ![[ embed trigger or [[ wikilink trigger
    const wlMatch = linePrefix.match(/(!?)\[\[([^\]\n]*)$/);
    if (wlMatch) {
      setWikilinkEmbedMode(wlMatch[1] === '!');
      setWikilinkOpen(true);
      setWikilinkQuery(wlMatch[2]);
      setSlashOpen(false);
      setMentionOpen(false);
      return;
    }
    setWikilinkOpen(false);

    // Check @ mention & reminder trigger
    const mentionMatch = linePrefix.match(/(?:^|\s)@([^\s\n]*)$/);
    if (mentionMatch) {
      setMentionOpen(true);
      setMentionQuery(mentionMatch[1]);
      setMentionIndex(0);
      setSlashOpen(false);
      return;
    }
    setMentionOpen(false);

    const slMatch = linePrefix.match(/(?:^|\s)\/([a-zA-Z0-9 -]*)$/);
    if (slMatch) {
      setSlashOpen(true);
      setSlashQuery(slMatch[1]);
      setSlashIndex(0);
      return;
    }
    setSlashOpen(false);
  };

  const handleSelectionCheck = () => {
    const el = textareaRef.current;
    if (!el) return;
    setHasSelection(el.selectionEnd > el.selectionStart);
  };

  const insertMultipleSelectedLinks = () => {
    if (selectedLinkIds.length === 0) return;
    const targets = selectedLinkIds
      .map((id) => allFiles.find((f) => f.id === id))
      .filter((f): f is VaultFile => !!f)
      .map((f) => stripExtension(f.name));

    const snippet = multiEmbedMode
      ? `\n${targets.map((t) => `![[${t}]]`).join('\n\n')}\n`
      : targets.map((t) => `[[${t}]]`).join(' · ');

    insertAtCursor(snippet);
    setSelectedLinkIds([]);
    setMultiLinkOpen(false);
  };

  const handleAttachAndInsertImages = async (files: FileList | File[]) => {
    try {
      const assets = await onAttachImages(files);
      if (assets.length === 0) return;
      const snippet =
        '\n' +
        assets
          .map((a) => `![${stripExtension(a.name)}](foliomd-media://${a.id})`)
          .join('\n\n') +
        '\n';
      insertAtCursor(snippet);
    } catch {
      // ignore unreadable media
    }
  };

  const handleAttachAndInsertRichMedia = async (files: FileList | File[]) => {
    try {
      const arr = Array.from(files);
      for (const f of arr) {
        const asset = await onAttachRichMedia(f);
        if (!asset) continue;
        const mime = asset.mimeType.toLowerCase();
        const kind = mime.includes('pdf')
          ? 'pdf'
          : mime.startsWith('audio/')
            ? 'audio'
            : mime.startsWith('video/')
              ? 'video'
              : 'web';
        insertAtCursor(`\n:::embed[${kind}](foliomd-media://${asset.id})\n`);
      }
    } catch {
      // ignore unreadable media
    }
  };

  const handleTextareaPaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (file.locked) return;
    const items = Array.from(e.clipboardData?.items || []);
    const imgFiles: File[] = [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) imgFiles.push(f);
      }
    }
    if (imgFiles.length > 0) {
      e.preventDefault();
      await handleAttachAndInsertImages(imgFiles);
    }
  };

  const handleTextareaDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
    if (file.locked) return;
    const files = Array.from(e.dataTransfer?.files || []).filter((f) => f.type.startsWith('image/'));
    if (files.length > 0) {
      await handleAttachAndInsertImages(files);
    }
  };

  const backlinks = vaultIndex.backlinks[file.id] || [];
  const unlinked = vaultIndex.unlinkedMentions[file.id] || [];

  useEffect(() => {
    if (!showInspector && !multiLinkOpen && !showReaderMenu && !insertDrawerOpen) return;
    return registerBackHandler(() => {
      if (insertDrawerOpen) {
        setInsertDrawerOpen(false);
        return true;
      }
      if (multiLinkOpen) {
        setMultiLinkOpen(false);
        return true;
      }
      if (showReaderMenu) {
        setShowReaderMenu(false);
        return true;
      }
      if (showInspector) {
        setShowInspector(false);
        return true;
      }
      return false;
    });
  }, [showInspector, multiLinkOpen, showReaderMenu, insertDrawerOpen]);

  return (
    <div className="relative h-full flex flex-col bg-white dark:bg-[#0B0D10] overflow-hidden">
      {/* Mobile: Stacked Toast-Deck Header | Desktop (sm+): Bulletin-Board Suspended Header with Ropes */}
      <div className="pointer-events-none absolute safe-top-sub inset-x-3 sm:inset-x-9 z-30 flex flex-col items-center">
        <HangingRopes className="w-full max-w-4xl" />
        {/* Layer 2: Secondary Header */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="pointer-events-auto relative z-30 w-full max-w-4xl pt-2.5 pb-1.5 sm:py-1.5 px-2 sm:px-3 rounded-b-[22px] rounded-t-2xl sm:rounded-2xl floating-toast-layer-2 flex items-center justify-between gap-1.5 sm:gap-2"
        >
          {/* Left: Equal-Ratio Pill Mode Switcher (Live Inline, Source Markdown, Blocks, Split, Preview) */}
          <div className="grid grid-cols-4 md:grid-cols-5 p-0.5 rounded-full bg-[#0F172A]/5 dark:bg-white/6 gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onChangeViewMode('live')}
              className={`w-8 sm:w-9 h-8 inline-flex items-center justify-center rounded-full transition-colors ${
                viewMode === 'live'
                  ? 'bg-white dark:bg-[#1F2530] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
              title="Live Inline Editor (No Markdown Needed — Visual Math, Trees, Graphs & Timelines)"
              aria-label="Live Inline Editor"
            >
              <Wand2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('edit')}
              className={`w-8 sm:w-9 h-8 inline-flex items-center justify-center rounded-full transition-colors ${
                viewMode === 'edit'
                  ? 'bg-white dark:bg-[#1F2530] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
              title="Edit Raw Markdown"
              aria-label="Edit Markdown"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('blocks')}
              className={`w-8 sm:w-9 h-8 inline-flex items-center justify-center rounded-full transition-colors ${
                viewMode === 'blocks'
                  ? 'bg-white dark:bg-[#1F2530] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
              title="Notion WYSIWYG Drag-and-Drop Block Editor"
              aria-label="Block Editor"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('split')}
              className={`hidden md:inline-flex w-8 sm:w-9 h-8 items-center justify-center rounded-full transition-colors ${
                viewMode === 'split'
                  ? 'bg-white dark:bg-[#1F2530] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
              title="Split Edit & Live Preview"
              aria-label="Split View"
            >
              <Columns2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('read')}
              className={`w-8 sm:w-9 h-8 inline-flex items-center justify-center rounded-full transition-colors ${
                viewMode === 'read'
                  ? 'bg-white dark:bg-[#1F2530] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
              title="Reading Preview"
              aria-label="Reading Preview"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Center quiet metadata (Desktop) */}
          <div className="hidden xl:flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums truncate">
            <span className="truncate max-w-[200px] text-[#0F172A] dark:text-[#F1F5F9] font-medium">
              {file.name}
            </span>
            <span>·</span>
            <span>{analytics.wordCount}w</span>
            <span>·</span>
            <span>{analytics.mathCount} math</span>
            <span>·</span>
            <span>{analytics.diagramCount} diagrams</span>
            <span>·</span>
            <span>{versions.length}v</span>
          </div>

          {/* Right: Clean Borderless Icon-Only Action Controls (never overflows on mobile; insert icons live in KeyboardEditorBar on <sm) */}
          <div className="flex items-center min-w-0 relative">
            <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
          {(viewMode === 'live' || viewMode === 'edit' || viewMode === 'split') && (
            <>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="hidden sm:inline-flex w-[34px] h-[34px] shrink-0 items-center justify-center rounded-full hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#475569] dark:text-[#94A3B8] hover:text-[#1D4ED8] dark:hover:text-[#3B82F6] transition-colors"
                title="Attach Image from Device"
                aria-label="Attach Image"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMultiLinkOpen((v) => !v);
                  setSlashOpen(false);
                  setShowReaderMenu(false);
                }}
                className={`hidden sm:inline-flex w-[34px] h-[34px] shrink-0 items-center justify-center rounded-full transition-colors ${
                  multiLinkOpen
                    ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:bg-[#3B82F6]/15 dark:text-[#3B82F6]'
                    : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#475569] dark:text-[#94A3B8]'
                }`}
                title="Insert Multiple Inline Links or Live Embeds"
                aria-label="Insert Multiple Inline Links"
              >
                <Link2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setInsertDrawerOpen((v) => !v);
                  setSlashOpen(false);
                  setWikilinkOpen(false);
                  setMultiLinkOpen(false);
                }}
                className={`hidden sm:inline-flex w-[34px] h-[34px] shrink-0 items-center justify-center rounded-full transition-colors ${
                  insertDrawerOpen
                    ? 'bg-[#1D4ED8]/12 text-[#1D4ED8] dark:bg-[#3B82F6]/20 dark:text-[#60A5FA]'
                    : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#1D4ED8] dark:text-[#3B82F6]'
                }`}
                title="Visual Insert Studio (Equations, Trees, Flows, Graphs, Timelines & Tables)"
                aria-label="Visual Insert Studio"
              >
                <Sparkles className="w-4 h-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowVersions(true)}
            className="w-8 h-8 sm:w-[34px] sm:h-[34px] shrink-0 inline-flex items-center justify-center rounded-full hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#475569] dark:text-[#94A3B8] transition-colors"
            title={`Version History (${versions.length} snapshots)`}
            aria-label="Version History"
          >
            <History className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowReaderMenu((v) => !v);
              setMultiLinkOpen(false);
            }}
            className="w-8 h-8 sm:w-[34px] sm:h-[34px] shrink-0 inline-flex items-center justify-center rounded-full hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#475569] dark:text-[#94A3B8] transition-colors"
            title="Reader Typography Settings"
            aria-label="Reader Typography Settings"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onExportMarkdown}
            className="w-8 h-8 sm:w-[34px] sm:h-[34px] shrink-0 inline-flex items-center justify-center rounded-full hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#475569] dark:text-[#94A3B8] hover:text-[#1D4ED8] dark:hover:text-[#3B82F6] transition-colors"
            title="Export Note as Vector PDF, HTML, Markdown or ZIP"
            aria-label="Export Note as PDF, HTML, or Markdown"
          >
            <Download className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            className={`w-8 h-8 sm:w-[34px] sm:h-[34px] shrink-0 inline-flex items-center justify-center rounded-full transition-colors ${
              showInspector
                ? 'bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#3B82F6]'
                : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#475569] dark:text-[#94A3B8]'
            }`}
            title="Document Outline, Attachments & Backlinks"
            aria-label="Toggle Document Inspector"
          >
            <PanelRight className="w-4 h-4" />
          </button>
            </div>

          {/* Hidden image picker */}
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) {
                void handleAttachAndInsertImages(e.target.files);
              }
              e.target.value = '';
            }}
          />

          {/* Hidden PDF / Audio / Video rich media embed picker */}
          <input
            ref={mediaInputRef}
            type="file"
            accept="application/pdf,audio/*,video/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) {
                void handleAttachAndInsertRichMedia(e.target.files);
              }
              e.target.value = '';
            }}
          />

          {/* Multi-Link & Live Embed Picker Popover */}
          <AnimatePresence>
            {multiLinkOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.14 }}
                className="fixed sm:absolute right-3 sm:right-0 safe-top-popover sm:top-12 z-50 w-[min(calc(100vw-1.5rem),320px)] p-4 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-2xl space-y-3 text-xs"
              >
              <div className="flex items-center justify-between font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                <span>Multiple Inline Links</span>
                <button
                  type="button"
                  onClick={() => setMultiLinkOpen(false)}
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#64748B]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 p-1 gap-1 rounded-xl bg-[#F8F9FA] dark:bg-[#0B0D10] border border-[#E2E8F0] dark:border-[#232832]">
                <button
                  type="button"
                  onClick={() => setMultiEmbedMode(false)}
                  className={`h-9 rounded-lg font-semibold transition-colors ${
                    !multiEmbedMode ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white' : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  [[Inline Links]]
                </button>
                <button
                  type="button"
                  onClick={() => setMultiEmbedMode(true)}
                  className={`h-9 rounded-lg font-semibold transition-colors ${
                    multiEmbedMode ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white' : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  ![[Live Embeds]]
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {allFiles
                  .filter((f) => f.id !== file.id)
                  .map((f) => {
                    const checked = selectedLinkIds.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() =>
                          setSelectedLinkIds((prev) =>
                            checked ? prev.filter((id) => id !== f.id) : [...prev, f.id]
                          )
                        }
                        className={`w-full h-10 flex items-center gap-2.5 px-3 rounded-xl text-left transition-colors ${
                          checked
                            ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA]'
                            : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                              : 'border-[#CBD5E1] dark:border-[#333B48]'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className="truncate">{stripExtension(f.name)}</span>
                      </button>
                    );
                  })}
              </div>
              <button
                type="button"
                disabled={selectedLinkIds.length === 0}
                onClick={insertMultipleSelectedLinks}
                className="w-full h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white font-semibold disabled:opacity-40 hover:bg-[#1E40AF] transition-colors"
              >
                Insert {selectedLinkIds.length || ''} {multiEmbedMode ? 'Embed(s)' : 'Link(s)'}
              </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Floating Reader Preferences Popover */}
          <AnimatePresence>
            {showReaderMenu && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.14 }}
                className="fixed sm:absolute right-3 sm:right-0 safe-top-popover sm:top-12 z-50 w-[min(calc(100vw-1.5rem),304px)] p-4 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-2xl space-y-3 text-xs"
              >
              <div className="flex items-center justify-between font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                <span>Reading Preferences</span>
                <button
                  type="button"
                  onClick={() => setShowReaderMenu(false)}
                  className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#64748B]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#475569] dark:text-[#94A3B8]">Font Size</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateReaderPrefs({ fontSize: Math.max(13, readerPrefs.fontSize - 1) })}
                    className="w-7 h-7 rounded-lg border border-[#E2E8F0] dark:border-[#232832] font-mono hover:border-[#1D4ED8]"
                  >
                    -
                  </button>
                  <span className="font-mono tabular-nums w-9 text-center">{readerPrefs.fontSize}px</span>
                  <button
                    type="button"
                    onClick={() => onUpdateReaderPrefs({ fontSize: Math.min(22, readerPrefs.fontSize + 1) })}
                    className="w-7 h-7 rounded-lg border border-[#E2E8F0] dark:border-[#232832] font-mono hover:border-[#1D4ED8]"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#475569] dark:text-[#94A3B8]">Typeface</span>
                <div className="grid grid-cols-2 p-0.5 gap-0.5 rounded-xl bg-[#F8F9FA] dark:bg-[#0B0D10] border border-[#E2E8F0] dark:border-[#232832]">
                  <button
                    type="button"
                    onClick={() => onUpdateReaderPrefs({ serifMode: false })}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${!readerPrefs.serifMode ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white' : 'text-[#475569] dark:text-[#94A3B8]'}`}
                  >
                    Sans
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateReaderPrefs({ serifMode: true })}
                    className={`px-2.5 py-1 rounded-lg font-serif-reading transition-colors ${readerPrefs.serifMode ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white' : 'text-[#475569] dark:text-[#94A3B8]'}`}
                  >
                    Serif
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#475569] dark:text-[#94A3B8]">Measure</span>
                <div className="grid grid-cols-3 p-0.5 gap-0.5 rounded-xl bg-[#F8F9FA] dark:bg-[#0B0D10] border border-[#E2E8F0] dark:border-[#232832]">
                  {(['compact', 'comfortable', 'wide'] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onUpdateReaderPrefs({ maxWidth: w })}
                      className={`px-2 py-1 rounded-lg capitalize transition-colors ${readerPrefs.maxWidth === w ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white' : 'text-[#475569] dark:text-[#94A3B8]'}`}
                    >
                      {w === 'comfortable' ? 'Std' : w}
                    </button>
                  ))}
                </div>
              </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        </motion.div>

        {/* Layer 3B (Desktop): Open Tabs Strip tucked neatly beneath stack when multiple tabs open */}
        {/* Note: Editor Formatting Row has been moved out of the top chrome to KeyboardEditorBar directly above the opened keyboard! */}
        {openTabs.length > 1 && (
          <div className="pointer-events-auto relative z-10 hidden lg:flex mt-1.5 items-center gap-1 w-[calc(100%-3rem)] max-w-2xl overflow-x-auto no-scrollbar px-2 py-1 rounded-2xl floating-toast-layer-3">
            {openTabs.map((tab) => {
              const active = tab.id === file.id;
              return (
                <div
                  key={tab.id}
                  onClick={() => onSelectFile(tab.id)}
                  className={`group flex items-center gap-1.5 px-3 h-7 rounded-full text-xs cursor-pointer shrink-0 max-w-[190px] transition-colors ${
                    active
                      ? 'bg-[#1D4ED8]/12 dark:bg-[#3B82F6]/20 text-[#1D4ED8] dark:text-[#60A5FA] font-semibold'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#0F172A]/5 dark:hover:bg-white/6'
                  }`}
                >
                  <span className="truncate">{stripExtension(tab.name)}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    className="p-0.5 rounded-full hover:bg-[#E2E8F0] dark:hover:bg-[#232832] opacity-60 group-hover:opacity-100"
                    aria-label={`Close ${tab.name}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Content Split + Optional Right Inspector (Glides Behind Floating Capsules) */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Editor Pane */}
        {(viewMode === 'edit' || viewMode === 'split') && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingImage(true);
            }}
            onDragLeave={() => setIsDraggingImage(false)}
            onDrop={(e) => void handleTextareaDrop(e)}
            className={`flex flex-col min-h-0 relative transition-colors ${
              viewMode === 'split'
                ? 'w-1/2 border-r border-[#E2E8F0] dark:border-[#232832]'
                : 'flex-1'
            } ${isDraggingImage ? 'ring-2 ring-inset ring-[#1D4ED8] dark:ring-[#3B82F6]' : ''}`}
          >

            {isDraggingImage && (
              <div
                className={`pointer-events-none absolute inset-x-4 z-30 py-3 px-4 rounded-xl border border-dashed border-[#1D4ED8] dark:border-[#3B82F6] bg-white/95 dark:bg-[#13161B]/95 text-center text-xs font-medium text-[#1D4ED8] dark:text-[#3B82F6] ${
                  openTabs.length > 1 ? 'safe-top-editor-overlay-tabs' : 'safe-top-editor-overlay'
                }`}
              >
                Drop image here to attach & embed in Markdown
              </div>
            )}

            {/* Floating Selection Formatting Bar */}
            {hasSelection && (
              <div
                onPointerDown={(e) => e.preventDefault()}
                className={`absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-0.5 p-1 rounded-full floating-capsule ${
                  openTabs.length > 1 ? 'safe-top-editor-overlay-tabs' : 'safe-top-editor-overlay'
                }`}
              >
                <button
                  type="button"
                  onClick={() => insertAtCursor('', '**', '**')}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 transition-colors"
                  title="Bold"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertAtCursor('', '*', '*')}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 transition-colors"
                  title="Italic"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertAtCursor('', '==', '==')}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 transition-colors"
                  title="Highlight"
                >
                  <Highlighter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertAtCursor('', '`', '`')}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 transition-colors"
                  title="Code"
                >
                  <Code className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertAtCursor('', '$', '$')}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 transition-colors"
                  title="Inline Math"
                >
                  <Sigma className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertAtCursor('', '[[', ']]')}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-full text-[#1D4ED8] dark:text-[#3B82F6] hover:bg-[#0F172A]/8 dark:hover:bg-white/10 transition-colors"
                  title="Wrap as Wikilink"
                >
                  <Link2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Floating Slash Command Menu */}
            {slashOpen && (
              <div
                className={`absolute left-4 z-40 w-80 max-w-[calc(100%-2rem)] max-h-80 overflow-y-auto rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-xl p-2 ${
                  openTabs.length > 1 ? 'safe-top-editor-overlay-tabs' : 'safe-top-editor-overlay'
                }`}
              >
                <div className="flex items-center justify-between px-2.5 pb-1.5 mb-1 border-b border-[#E2E8F0] dark:border-[#232832] text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  <span>Insert Block {slashQuery ? `· "${slashQuery}"` : ''}</span>
                  <button
                    type="button"
                    onClick={() => setSlashOpen(false)}
                    className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {filteredSlash.length === 0 ? (
                  <div className="p-3 text-xs text-[#64748B]">No matching syntax blocks.</div>
                ) : (
                  filteredSlash.map((cmd, idx) => (
                    <button
                      key={cmd.id}
                      type="button"
                      onMouseEnter={() => setSlashIndex(idx)}
                      onClick={() => replaceTriggerAndInsert('/', cmd.snippet)}
                      className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs transition-colors ${
                        idx === slashIndex
                          ? 'bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                          : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]'
                      }`}
                    >
                      <div>
                        <div className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                          {cmd.label}
                        </div>
                        <div className="text-[11px] text-[#64748B]">{cmd.category}</div>
                      </div>
                      {cmd.shortcut && (
                        <span className="font-mono text-[11px] text-[#64748B]">{cmd.shortcut}</span>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Floating [[Wikilink]], [[Note#Heading]], and ![[Embed]] Autocomplete */}
            {wikilinkOpen && (
              <div
                className={`absolute left-4 z-40 w-80 max-w-[calc(100%-2rem)] max-h-72 overflow-y-auto rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-xl p-2 ${
                  openTabs.length > 1 ? 'safe-top-editor-overlay-tabs' : 'safe-top-editor-overlay'
                }`}
              >
                <div className="flex items-center justify-between px-2.5 pb-1.5 mb-1 border-b border-[#E2E8F0] dark:border-[#232832] text-xs font-semibold text-[#1D4ED8] dark:text-[#3B82F6]">
                  <span>{wikilinkEmbedMode ? 'Embed Live Note ![[...]]' : 'Link Note or #Heading'}</span>
                  <button
                    type="button"
                    onClick={() => setWikilinkOpen(false)}
                    className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {wikilinkCandidates.map((cand) => (
                  <button
                    key={cand.key}
                    type="button"
                    onClick={() =>
                      replaceTriggerAndInsert(
                        wikilinkEmbedMode ? '![[' : '[[',
                        `${wikilinkEmbedMode ? '!' : ''}[[${cand.insert}]]`
                      )
                    }
                    className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] flex items-center justify-between gap-2 text-xs text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
                  >
                    <span className="truncate">{cand.label}</span>
                    <span className="text-[10px] font-mono text-[#64748B] shrink-0">{cand.sub}</span>
                  </button>
                ))}
                {wikilinkQuery.trim() && !wikilinkQuery.includes('#') && (
                  <button
                    type="button"
                    onClick={() =>
                      replaceTriggerAndInsert(
                        wikilinkEmbedMode ? '![[' : '[[',
                        `${wikilinkEmbedMode ? '!' : ''}[[${wikilinkQuery.trim()}]]`
                      )
                    }
                    className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-xs text-[#1D4ED8] dark:text-[#3B82F6] font-medium transition-colors"
                  >
                    Create {wikilinkEmbedMode ? 'embed !' : 'link '}[[{wikilinkQuery.trim()}]]
                  </button>
                )}
              </div>
            )}

            {/* Floating @ Mention & Date Reminder Autocomplete */}
            {mentionOpen && (
              <div
                className={`absolute left-4 z-40 w-80 max-w-[calc(100%-2rem)] max-h-72 overflow-y-auto rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-xl p-2 ${
                  openTabs.length > 1 ? 'safe-top-editor-overlay-tabs' : 'safe-top-editor-overlay'
                }`}
              >
                <div className="flex items-center justify-between px-2.5 pb-1.5 mb-1 border-b border-[#E2E8F0] dark:border-[#232832] text-xs font-semibold text-[#1D4ED8] dark:text-[#3B82F6]">
                  <span className="inline-flex items-center gap-1.5">
                    <AtSign className="w-3.5 h-3.5" />
                    Mention Page, Date or Reminder
                  </span>
                  <button
                    type="button"
                    onClick={() => setMentionOpen(false)}
                    className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {mentionCandidates.length === 0 ? (
                  <div className="p-3 text-xs text-[#64748B]">No matching dates or pages.</div>
                ) : (
                  mentionCandidates.map((cand, idx) => (
                    <button
                      key={cand.key}
                      type="button"
                      onMouseEnter={() => setMentionIndex(idx)}
                      onClick={() => replaceTriggerAndInsert('@', cand.insert)}
                      className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs transition-colors ${
                        idx === mentionIndex
                          ? 'bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                          : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#0F172A] dark:text-[#F1F5F9]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        {cand.kind === 'remind' ? (
                          <Bell className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                        ) : cand.kind === 'date' ? (
                          <Calendar className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                        ) : (
                          <FileText className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                        )}
                        <span className="truncate font-medium">{cand.label}</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#64748B] shrink-0">{cand.sub}</span>
                    </button>
                  ))
                )}
              </div>
            )}

            {file.locked && (
              <div
                className={`absolute inset-x-4 z-30 flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-[#F59E0B]/40 bg-[#FEF3C7] dark:bg-[#342510] text-xs text-[#92400E] dark:text-[#FCD34D] ${
                  openTabs.length > 1 ? 'safe-top-editor-overlay-tabs' : 'safe-top-editor-overlay'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  This Notion page is locked against accidental edits.
                </span>
                <button
                  type="button"
                  onClick={() => onUpdatePageMeta({ locked: false })}
                  className="inline-flex items-center gap-1 font-semibold underline shrink-0"
                >
                  <Unlock className="w-3 h-3" />
                  Unlock
                </button>
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={file.content}
              readOnly={!!file.locked}
              onChange={(e) => {
                if (file.locked) return;
                handleTextareaChange(e.target.value);
              }}
              onSelect={handleSelectionCheck}
              onPaste={(e) => {
                if (file.locked) return;
                void handleTextareaPaste(e);
              }}
              onKeyDown={(e) => {
                if (slashOpen && filteredSlash.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSlashIndex((i) => (i + 1) % filteredSlash.length);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSlashIndex((i) => (i - 1 + filteredSlash.length) % filteredSlash.length);
                    return;
                  }
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const chosen = filteredSlash[slashIndex] || filteredSlash[0];
                    if (chosen) replaceTriggerAndInsert('/', chosen.snippet);
                    return;
                  }
                }
                if (mentionOpen && mentionCandidates.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setMentionIndex((i) => (i + 1) % mentionCandidates.length);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setMentionIndex(
                      (i) => (i - 1 + mentionCandidates.length) % mentionCandidates.length
                    );
                    return;
                  }
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const chosen = mentionCandidates[mentionIndex] || mentionCandidates[0];
                    if (chosen) replaceTriggerAndInsert('@', chosen.insert);
                    return;
                  }
                }
                if (e.key === 'Escape') {
                  setSlashOpen(false);
                  setWikilinkOpen(false);
                  setMentionOpen(false);
                  setMultiLinkOpen(false);
                }
                if (e.key === 'Tab' && !file.locked) {
                  e.preventDefault();
                  insertAtCursor('  ');
                }
              }}
              spellCheck={false}
              placeholder="Write Markdown, type '/' for Notion blocks, '@' for dates/reminders/pages, '[[' for wikilinks, or paste images..."
              style={{ paddingLeft: 'var(--layout-pad)', paddingRight: 'var(--layout-pad)' }}
              className={`flex-1 w-full safe-pb-editor-kb resize-none bg-white dark:bg-[#0B0D10] text-[#0F172A] dark:text-[#E2E8F0] font-mono text-sm leading-7 focus:outline-none ${
                file.locked ? 'opacity-80 cursor-not-allowed' : ''
              } ${openTabs.length > 1 ? 'safe-pt-editor-compact-tabs' : 'safe-pt-editor-compact'}`}
            />
          </div>
        )}

        {/* Live Inline Editor (No Markdown Needed — Live Preview + Visual Math, Trees, Flows, Graphs & Timelines) */}
        {viewMode === 'live' && (
          <div
            className={`flex-1 min-w-0 relative overflow-y-auto overflow-x-hidden bg-white dark:bg-[#0B0D10] ${
              openTabs.length > 1 ? 'safe-pt-editor-tabs' : 'safe-pt-editor'
            }`}
          >
            <Suspense
              fallback={
                <div className="p-8 text-center text-xs text-[#64748B]">
                  Loading Live Inline Studio...
                </div>
              }
            >
              <LiveInlineEditor
                ref={liveEditorRef}
                file={file}
                folder={activeFolder}
                allFiles={allFiles}
                analytics={analytics}
                theme={theme}
                readerPrefs={readerPrefs}
                mediaAssets={mediaAssets}
                databases={databases}
                syncedBlocks={syncedBlocks}
                onChangeContent={onChangeContent}
                onSelectFile={onSelectFile}
                onWikilinkClick={onWikilinkClick}
                onTagClick={onTagClick}
                onCitationClick={onCitationClick}
                onCreateSubPage={onCreateSubPage}
                onUpdatePageMeta={onUpdatePageMeta}
                onAddPageProperty={onAddPageProperty}
                onUpdatePageProperty={onUpdatePageProperty}
                onDeletePageProperty={onDeletePageProperty}
                onToggleStar={onToggleStar}
                onDuplicate={onDuplicate}
                onOpenExplorer={onOpenExplorer}
                onOpenInsertDrawer={() => setInsertDrawerOpen(true)}
                onUpdateSyncedBlock={onUpdateSyncedBlock}
                onCreateSyncedBlock={onCreateSyncedBlock}
                onUpdateDatabaseCell={onUpdateDatabaseCell}
                onAddDatabaseRowSimple={onAddDatabaseRowSimple}
                onOpenDatabases={onOpenDatabases}
                onActiveContextChange={setActiveContextText}
                onImportRemoteMarkdownUrl={onImportRemoteMarkdownUrl}
              />
            </Suspense>
          </div>
        )}

        {/* WYSIWYG Drag-and-Drop Notion Block Editor Pane */}
        {viewMode === 'blocks' && (
          <div
            className={`flex-1 min-w-0 relative overflow-y-auto overflow-x-hidden bg-white dark:bg-[#0B0D10] ${
              openTabs.length > 1 ? 'safe-pt-editor-tabs' : 'safe-pt-editor'
            }`}
          >
            <Suspense
              fallback={
                <div className="p-8 text-center text-xs text-[#64748B]">Loading Block Editor...</div>
              }
            >
              <NotionBlockEditor
                file={file}
                folder={activeFolder}
                allFiles={allFiles}
                analytics={analytics}
                theme={theme}
                readerPrefs={readerPrefs}
                mediaAssets={mediaAssets}
                databases={databases}
                syncedBlocks={syncedBlocks}
                onChangeContent={onChangeContent}
                onSelectFile={onSelectFile}
                onCreateSubPage={onCreateSubPage}
                onUpdatePageMeta={onUpdatePageMeta}
                onAddPageProperty={onAddPageProperty}
                onUpdatePageProperty={onUpdatePageProperty}
                onDeletePageProperty={onDeletePageProperty}
                onToggleStar={onToggleStar}
                onDuplicate={onDuplicate}
                onOpenExplorer={onOpenExplorer}
                onUpdateSyncedBlock={onUpdateSyncedBlock}
                onCreateSyncedBlock={onCreateSyncedBlock}
                onUpdateDatabaseCell={onUpdateDatabaseCell}
                onAddDatabaseRowSimple={onAddDatabaseRowSimple}
                onOpenDatabases={onOpenDatabases}
              />
            </Suspense>
          </div>
        )}

        {/* Preview / Reader Pane with Reading Progress Hairline */}
        {(viewMode === 'read' || viewMode === 'split') && (
          <div
            onDoubleClick={(e) => {
              if (viewMode !== 'read' || file.locked) return;
              const target = e.target as HTMLElement | null;
              if (target?.closest('button, a, input, textarea, select, pre, code')) return;
              onChangeViewMode('live');
            }}
            onScroll={(e) => {
              const el = e.currentTarget;
              const maxScroll = el.scrollHeight - el.clientHeight;
              setReadProgress(maxScroll > 20 ? Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)) : 0);
            }}
            className={`${viewMode === 'split' ? 'w-1/2' : 'flex-1'} min-w-0 relative overflow-y-auto overflow-x-hidden bg-white dark:bg-[#0B0D10] ${
              viewMode === 'read'
                ? openTabs.length > 1
                  ? 'safe-pt-editor-tabs'
                  : 'safe-pt-editor'
                : openTabs.length > 1
                  ? 'safe-pt-editor-compact-tabs'
                  : 'safe-pt-editor-compact'
            }`}
          >
            {readProgress > 0 && (
              <div className="fixed safe-reading-bar left-0 right-0 z-50 h-0.5 bg-transparent pointer-events-none">
                <div
                  style={{ width: `${readProgress}%` }}
                  className="h-full bg-[#1D4ED8] dark:bg-[#3B82F6] transition-[width] duration-100"
                />
              </div>
            )}
            <MarkdownPreview
              file={file}
              folder={activeFolder}
              allFiles={allFiles}
              mediaAssets={mediaAssets}
              databases={databases}
              syncedBlocks={syncedBlocks}
              analytics={analytics}
              theme={theme}
              readerPrefs={readerPrefs}
              onWikilinkClick={onWikilinkClick}
              onSelectFile={onSelectFile}
              onCreateSubPage={onCreateSubPage}
              onTagClick={onTagClick}
              onToggleTask={onToggleTask}
              onCitationClick={onCitationClick}
              onUpdatePageMeta={onUpdatePageMeta}
              onAddPageProperty={onAddPageProperty}
              onUpdatePageProperty={onUpdatePageProperty}
              onDeletePageProperty={onDeletePageProperty}
              onToggleStar={onToggleStar}
              onDuplicate={onDuplicate}
              onOpenExplorer={onOpenExplorer}
              onUpdateSyncedBlock={onUpdateSyncedBlock}
              onUpdateDatabaseCell={onUpdateDatabaseCell}
              onAddDatabaseRowSimple={onAddDatabaseRowSimple}
              onOpenDatabases={onOpenDatabases}
              onImportRemoteMarkdownUrl={onImportRemoteMarkdownUrl}
            />
          </div>
        )}

        {/* Floating Right Document Inspector Panel (Portaled to document.body above all headers, floating dock, and FAB) */}
        {typeof document !== 'undefined' &&
          createPortal(
            <AnimatePresence>
              {showInspector && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    onClick={() => setShowInspector(false)}
                    className="fixed inset-0 z-[65] bg-black/25 dark:bg-black/45 backdrop-blur-[2px]"
                    aria-hidden="true"
                  />
                  <motion.aside
                    initial={{ opacity: 0, x: 32, scale: 0.98 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 28, scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    aria-label="Document Inspector"
                    className="fixed safe-side-drawer z-[70] w-[min(calc(100vw-1.5rem),356px)] rounded-3xl floating-capsule flex flex-col overflow-hidden text-[#0F172A] dark:text-[#F1F5F9]"
                  >
                    <div className="flex items-center justify-between px-4 h-13 border-b border-[#E2E8F0]/80 dark:border-[#232832]/80 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <PanelRight className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
                    <span className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                      Document Inspector
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowInspector(false)}
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[#0F172A]/8 dark:hover:bg-white/10 text-[#475569] dark:text-[#94A3B8] transition-colors shrink-0"
                    aria-label="Close inspector"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
                  {/* Notion Page Quick Actions (Move to Folder, Parent Page Nesting, Sub-Page & Duplicate) */}
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Page Organization
                    </div>
                    <select
                      value={file.folderId || ''}
                      onChange={(e) => onMoveToFolder(e.target.value || null)}
                      className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs text-[#0F172A] dark:text-[#F1F5F9] outline-none focus:border-[#1D4ED8]"
                    >
                      <option value="">Folder: Vault Root</option>
                      {folders.map((fo) => (
                        <option key={fo.id} value={fo.id}>
                          Folder: {fo.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={file.parentId || ''}
                      onChange={(e) => onMoveUnderPage(file.id, e.target.value || null)}
                      className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs text-[#0F172A] dark:text-[#F1F5F9] outline-none focus:border-[#1D4ED8]"
                    >
                      <option value="">Parent Page: Top-Level Page</option>
                      {eligibleParentPages.map((pf) => (
                        <option key={pf.id} value={pf.id}>
                          Inside: {pf.icon ? `${pf.icon} ` : ''}{stripExtension(pf.name)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        onCreateSubPage(file.id);
                        setShowInspector(false);
                      }}
                      className="w-full h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] inline-flex items-center justify-center gap-1.5"
                    >
                      <FilePlus className="w-3.5 h-3.5" />
                      <span>Add Nested Sub-Page</span>
                    </button>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={onDuplicate}
                        className="w-full h-11 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#1D4ED8] inline-flex items-center justify-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Duplicate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdatePageMeta({ locked: !file.locked })}
                        className="w-full h-11 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#1D4ED8] inline-flex items-center justify-center gap-1.5"
                      >
                        {file.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        <span>{file.locked ? 'Unlock' : 'Lock'}</span>
                      </button>
                    </div>
                  </div>

            {/* Notion Page Comments & Study Annotations */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  <MessageSquare className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
                  <span>Comments ({unresolvedCommentsCount})</span>
                </div>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!commentDraft.trim()) return;
                  onAddPageComment(commentDraft.trim());
                  setCommentDraft('');
                }}
                className="flex items-center gap-1.5 mb-2.5"
              >
                <input
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Add study annotation..."
                  className="flex-1 h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="submit"
                  className="w-11 h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white inline-flex items-center justify-center shrink-0 hover:bg-[#1E40AF]"
                  title="Post comment"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
              {(file.comments || []).length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Leave timestamped reminders or self-review comments on this page.
                </p>
              ) : (
                <div className="space-y-2">
                  {(file.comments || []).map((c) => (
                    <div
                      key={c.id}
                      className={`p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs space-y-1.5 ${
                        c.resolved ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                        <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {c.author}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleResolveComment(c.id)}
                            className="hover:text-[#15803D] dark:hover:text-[#22C55E]"
                            title={c.resolved ? 'Reopen comment' : 'Resolve comment'}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePageComment(c.id)}
                            className="hover:text-[#B91C1C]"
                            title="Delete comment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className={c.resolved ? 'line-through text-[#64748B]' : 'text-[#0F172A] dark:text-[#E2E8F0]'}>
                        {c.text}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Auto-Detection Summary Grid */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10]">
                <div className="text-[#64748B]">Format</div>
                <div className="font-mono font-semibold mt-0.5 capitalize">{file.detectedType}</div>
              </div>
              <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10]">
                <div className="text-[#64748B]">Versions</div>
                <button
                  type="button"
                  onClick={() => {
                    setShowInspector(false);
                    setShowVersions(true);
                  }}
                  className="font-mono font-semibold mt-0.5 tabular-nums text-[#1D4ED8] dark:text-[#3B82F6] hover:underline"
                >
                  {versions.length} saved
                </button>
              </div>
              <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10]">
                <div className="text-[#64748B]">Math / Diagrams</div>
                <div className="font-mono font-semibold mt-0.5 tabular-nums">
                  {analytics.mathCount} / {analytics.diagramCount}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10]">
                <div className="text-[#64748B]">Auto Cards</div>
                <div className="font-mono font-semibold mt-0.5 tabular-nums">
                  {analytics.flashcards.length}
                </div>
              </div>
            </div>

            {/* Image Attachments Gallery */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  <ImageIcon className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
                  <span>Attachments ({mediaList.length})</span>
                </div>
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#232832] text-[#1D4ED8] dark:text-[#3B82F6] transition-colors"
                  title="Attach Image"
                  aria-label="Attach Image"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                </button>
              </div>
              {mediaList.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Paste, drag-and-drop, or tap the image icon to attach offline photos & whiteboard captures.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {mediaList.map((asset) => {
                    const isImg = asset.mimeType.startsWith('image/');
                    const mediaKind = asset.mimeType.includes('pdf')
                      ? 'pdf'
                      : asset.mimeType.startsWith('audio/')
                        ? 'audio'
                        : 'video';
                    return (
                      <div
                        key={asset.id}
                        className="rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] overflow-hidden"
                      >
                        {isImg ? (
                          <img
                            src={asset.dataUrl}
                            alt={asset.name}
                            className="w-full h-20 object-cover bg-[#F1F5F9] dark:bg-[#1A1F27]"
                          />
                        ) : (
                          <div className="w-full h-20 bg-[#F8F9FA] dark:bg-[#1A1F27] flex flex-col items-center justify-center gap-1 text-[#475569] dark:text-[#94A3B8]">
                            <Film className="w-5 h-5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                            <span className="text-[10px] font-mono uppercase">{mediaKind}</span>
                          </div>
                        )}
                        <div className="p-2 flex items-center justify-between gap-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              insertAtCursor(
                                isImg
                                  ? `\n![${stripExtension(asset.name)}](foliomd-media://${asset.id})\n`
                                  : `\n:::embed[${mediaKind}](foliomd-media://${asset.id})\n`
                              )
                            }
                            className="truncate font-medium text-[#1D4ED8] dark:text-[#3B82F6] hover:underline text-left flex-1"
                            title={`Insert ${asset.name} into note`}
                          >
                            {asset.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteMedia(asset.id)}
                            className="p-0.5 rounded-full text-[#64748B] hover:text-[#DC2626] shrink-0"
                            title="Remove attachment"
                            aria-label={`Remove ${asset.name}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Smart .md File Suggestions */}
            {suggestedMdFiles.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-2">
                  <FileText className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
                  <span>Suggested .md Notes</span>
                </div>
                <div className="space-y-1.5">
                  {suggestedMdFiles.map((sf) => (
                    <div
                      key={sf.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectFile(sf.id)}
                        className="truncate text-left font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:text-[#1D4ED8] flex-1"
                      >
                        {stripExtension(sf.name)}
                      </button>
                      {viewMode !== 'read' && (
                        <button
                          type="button"
                          onClick={() => insertAtCursor(`[[${stripExtension(sf.name)}]]`)}
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#1D4ED8] dark:text-[#3B82F6] transition-colors shrink-0"
                          title="Insert inline wikilink"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Outline */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-2">
                <BookOpen className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
                <span>Outline ({analytics.headings.length})</span>
              </div>
              {analytics.headings.length === 0 ? (
                <p className="text-xs text-[#64748B]">Add headings (#) to build an outline.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {analytics.headings.map((h) => (
                    <li key={h.id} style={{ paddingLeft: `${Math.max(0, h.level - 1) * 10}px` }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (viewMode === 'edit' || viewMode === 'blocks' || viewMode === 'live') {
                            onChangeViewMode('read');
                          }
                          setShowInspector(false);
                          window.setTimeout(() => {
                            const el = document.getElementById(h.id);
                            el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }, 120);
                        }}
                        className="w-full text-left block py-1.5 text-[#475569] dark:text-[#94A3B8] hover:text-[#1D4ED8] dark:hover:text-[#3B82F6] truncate"
                      >
                        {h.text}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Backlinks */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  <Network className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
                  <span>Backlinks ({backlinks.length})</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenGraph}
                  className="text-[11px] text-[#1D4ED8] dark:text-[#3B82F6] hover:underline"
                >
                  Graph
                </button>
              </div>
              {backlinks.length === 0 ? (
                <p className="text-xs text-[#64748B]">No incoming links to this note yet.</p>
              ) : (
                <div className="space-y-2">
                  {backlinks.map((bl, idx) => (
                    <button
                      key={`${bl.sourceFileId}-${idx}`}
                      type="button"
                      onClick={() => onSelectFile(bl.sourceFileId)}
                      className="w-full text-left p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] transition-colors"
                    >
                      <div className="text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">
                        {stripExtension(bl.sourceFileName)}
                      </div>
                      <div className="text-[11px] text-[#64748B] line-clamp-2 mt-0.5">
                        {bl.context}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {unlinked.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-2">
                  Unlinked Mentions ({unlinked.length})
                </div>
                <div className="space-y-2">
                  {unlinked.map((um) => (
                    <button
                      key={um.sourceFileId}
                      type="button"
                      onClick={() => onSelectFile(um.sourceFileId)}
                      className="w-full text-left p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs hover:border-[#1D4ED8] transition-colors"
                    >
                      <div className="font-medium truncate">
                        {stripExtension(um.sourceFileName)}
                      </div>
                      <div className="text-[11px] text-[#64748B] truncate mt-0.5">{um.snippet}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>,
            document.body
          )}
      </div>

      {/* Keyboard-Docked Editor Toolbar & Visual Insert Studio (directly above opened keyboard!) */}
      {(viewMode === 'live' || viewMode === 'edit' || viewMode === 'split') && (
        <KeyboardEditorBar
          visible={true}
          locked={file.locked}
          mode={viewMode}
          activeContextText={activeContextText}
          allFiles={allFiles}
          currentFileId={file.id}
          insertDrawerOpen={insertDrawerOpen}
          onSetInsertDrawerOpen={setInsertDrawerOpen}
          onApplyInline={(prefix, suffix, placeholder) => {
            if (viewMode === 'live') {
              liveEditorRef.current?.applyInlineFormat(prefix, suffix, placeholder);
            } else {
              insertAtCursor(placeholder || '', prefix, suffix ?? '');
            }
          }}
          onInsertBlock={(markdown) => {
            if (viewMode === 'live') {
              liveEditorRef.current?.insertMarkdownBlock(markdown);
            } else {
              insertAtCursor(`\n${markdown}\n`);
            }
          }}
          onInsertWikilink={(noteTitle) => {
            if (viewMode === 'live') {
              liveEditorRef.current?.insertWikilink(noteTitle);
            } else {
              replaceTriggerAndInsert('[[', `[[${noteTitle}]] `);
            }
          }}
          onToggleHeading={() => {
            if (viewMode === 'live') {
              liveEditorRef.current?.setActiveBlockType('h2');
            } else {
              insertAtCursor('\n## ');
            }
          }}
          onToggleChecklist={() => {
            if (viewMode === 'live') {
              liveEditorRef.current?.setActiveBlockType('todo');
            } else {
              insertAtCursor('\n- [ ] ');
            }
          }}
          onToggleBullet={() => {
            if (viewMode === 'live') {
              liveEditorRef.current?.setActiveBlockType('bullet');
            } else {
              insertAtCursor('\n- ');
            }
          }}
          onAttachImage={() => imageInputRef.current?.click()}
          onAttachMedia={() => mediaInputRef.current?.click()}
          onInsertSyncedBlock={() => {
            const firstSync = Object.keys(syncedBlocks)[0];
            const snippet = firstSync
              ? `:::synced[${firstSync}]`
              : `:::synced[${onCreateSyncedBlock('Shared Study Notes', '- Reusable synced checklist').id}]`;
            if (viewMode === 'live') {
              liveEditorRef.current?.insertMarkdownBlock(snippet);
            } else {
              insertAtCursor(`\n${snippet}\n`);
            }
          }}
          onInsertDatabase={() => {
            const firstDb = databases[0]?.id;
            if (firstDb) {
              const snippet = `:::database[${firstDb}]`;
              if (viewMode === 'live') {
                liveEditorRef.current?.insertMarkdownBlock(snippet);
              } else {
                insertAtCursor(`\n${snippet}\n`);
              }
            } else {
              onOpenDatabases();
            }
          }}
          onUndo={() => {
            if (viewMode === 'live') {
              liveEditorRef.current?.undo();
            } else {
              handleSourceUndo();
            }
          }}
          onRedo={() => {
            if (viewMode === 'live') {
              liveEditorRef.current?.redo();
            } else {
              handleSourceRedo();
            }
          }}
        />
      )}

      {/* Version History & Diff Modal */}
      {showVersions && (
        <Suspense fallback={null}>
          <VersionHistoryModal
            open={showVersions}
            file={file}
            versions={versions}
            onClose={() => setShowVersions(false)}
            onCreateSnapshot={onCreateSnapshot}
            onRestoreVersion={onRestoreVersion}
          />
        </Suspense>
      )}
    </div>
  );
});
