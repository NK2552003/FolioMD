import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import katex from 'katex';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Code,
  Copy,
  Database,
  ExternalLink,
  FileText,
  GitBranch,
  Globe,
  GripVertical,
  Highlighter,
  ImageOff,
  Italic,
  Link2,
  Maximize2,
  Plus,
  Sigma,
  Sparkles,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  FileAnalytics,
  MediaAsset,
  NotionDatabase,
  PageProperty,
  ReaderPrefs,
  SyncedBlock,
  VaultFile,
  VaultFolder,
} from '../../types/vault';
import {
  parseFrontmatter,
  slugifyHeading,
  splitMarkdownTableRow,
  stripExtension,
} from '../../utils/autoDetect';
import {
  isNativeAndroid,
  openSafeExternalUrl,
  registerBackHandler,
  sanitizeExternalUrl,
  sanitizeMediaUrl,
} from '../../utils/nativeBridge';
import { resolveRemoteMarkdownUrl } from '../../utils/remoteMarkdownFetcher';
import { MathPlotBlock } from '../preview/MathPlotBlock';
import { MermaidBlock } from '../preview/MermaidBlock';
import {
  InlineDatabaseWidget,
  InlineDateMentionChip,
  InlineReminderChip,
  RichMediaEmbedWidget,
  SyncedBlockWidget,
} from '../preview/NotionRichBlocks';
import {
  CodeBlock,
  CsvTableBlock,
  DirectoryTreeBlock,
  HtmlSandboxBlock,
  InlineFlashcardBlock,
} from '../preview/SpecialBlocks';
import { CustomCheckbox } from '../ui/FormControls';
import { AutoGrowTextarea } from './AutoGrowTextarea';
import { NotionPageHeader } from './NotionPageHeader';
import {
  MATH_SYMBOL_CHIPS,
  MERMAID_BUILDER_TEMPLATES,
  PLOT_FUNCTION_PRESETS,
  getSmartInlineSuggestions,
  type InlineSuggestionChip,
} from './visualBlockCatalog';

export type LiveBlockType =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'paragraph'
  | 'todo'
  | 'bullet'
  | 'numbered'
  | 'quote'
  | 'callout'
  | 'toggle'
  | 'columns'
  | 'bookmark'
  | 'progress'
  | 'synced'
  | 'database'
  | 'mediaEmbed'
  | 'image'
  | 'embed'
  | 'toc'
  | 'math'
  | 'mermaid'
  | 'plot'
  | 'chart'
  | 'table'
  | 'code'
  | 'flashcard'
  | 'divider'
  | 'footnoteDef'
  | 'raw';

export interface LiveBlock {
  id: string;
  type: LiveBlockType;
  text: string;
  checked?: boolean;
  meta?: string; // callout kind / code lang / flashcard answer / toggle title / image alt / media kind / progress % / footnote id
}

export interface LiveInlineEditorHandle {
  applyInlineFormat: (prefix: string, suffix?: string, placeholder?: string) => void;
  insertMarkdownBlock: (markdown: string) => void;
  setActiveBlockType: (type: 'h1' | 'h2' | 'todo' | 'bullet' | 'quote' | 'paragraph') => void;
  insertWikilink: (noteTitle: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}

interface LiveInlineEditorProps {
  file: VaultFile;
  folder?: VaultFolder | null;
  allFiles: VaultFile[];
  analytics: FileAnalytics;
  theme: 'light' | 'dark';
  readerPrefs: ReaderPrefs;
  mediaAssets: Record<string, MediaAsset>;
  databases?: NotionDatabase[];
  syncedBlocks?: Record<string, SyncedBlock>;
  onChangeContent: (content: string) => void;
  onSelectFile: (fileId: string) => void;
  onWikilinkClick: (target: string, heading?: string) => void;
  onTagClick?: (tag: string) => void;
  onCitationClick?: (citeKey: string) => void;
  onCreateSubPage: (parentFileId: string, name?: string) => void;
  onUpdatePageMeta: (
    patch: Partial<Pick<VaultFile, 'icon' | 'cover' | 'locked' | 'fullWidth'>>
  ) => void;
  onAddPageProperty: (prop: Omit<PageProperty, 'id'>) => void;
  onUpdatePageProperty: (propId: string, patch: Partial<PageProperty>) => void;
  onDeletePageProperty: (propId: string) => void;
  onToggleStar: () => void;
  onDuplicate: () => void;
  onOpenExplorer: () => void;
  onOpenInsertDrawer: () => void;
  onUpdateSyncedBlock?: (id: string, content: string, title?: string) => void;
  onCreateSyncedBlock?: (title: string, content: string) => SyncedBlock;
  onUpdateDatabaseCell?: (dbId: string, rowId: string, colId: string, value: string) => void;
  onAddDatabaseRowSimple?: (dbId: string, title: string) => void;
  onOpenDatabases?: (dbId?: string) => void;
  onActiveContextChange?: (text: string) => void;
  onImportRemoteMarkdownUrl?: (url: string) => void;
}

const CALLOUT_KINDS = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION'] as const;

const CALLOUT_STYLES: Record<string, { border: string; bg: string; label: string }> = {
  NOTE: {
    border: 'border-[#1D4ED8]/40 dark:border-[#3B82F6]/40',
    bg: 'bg-[#EFF6FF]/75 dark:bg-[#172554]/40',
    label: 'text-[#1D4ED8] dark:text-[#60A5FA]',
  },
  TIP: {
    border: 'border-[#15803D]/40 dark:border-[#22C55E]/40',
    bg: 'bg-[#F0FDF4]/80 dark:bg-[#14532D]/35',
    label: 'text-[#15803D] dark:text-[#4ADE80]',
  },
  IMPORTANT: {
    border: 'border-[#7C3AED]/40 dark:border-[#A78BFA]/40',
    bg: 'bg-[#F5F3FF]/80 dark:bg-[#2E1065]/40',
    label: 'text-[#7C3AED] dark:text-[#C4B5FD]',
  },
  WARNING: {
    border: 'border-[#B45309]/40 dark:border-[#F59E0B]/40',
    bg: 'bg-[#FFFBEB]/85 dark:bg-[#451A03]/40',
    label: 'text-[#B45309] dark:text-[#FBBF24]',
  },
  CAUTION: {
    border: 'border-[#B91C1C]/40 dark:border-[#F87171]/40',
    bg: 'bg-[#FEF2F2]/85 dark:bg-[#450A0A]/40',
    label: 'text-[#B91C1C] dark:text-[#FCA5A5]',
  },
};

const CODE_LANGUAGES = [
  'python',
  'javascript',
  'typescript',
  'java',
  'cpp',
  'c',
  'sql',
  'bash',
  'html',
  'css',
  'json',
  'yaml',
  'go',
  'rust',
  'kotlin',
  'swift',
  'markdown',
  'latex',
  'plaintext',
];

let blockUidSeq = 1;
function newLiveId(): string {
  return `live-${Date.now().toString(36)}-${blockUidSeq++}`;
}

function isTableDividerLine(line: string): boolean {
  return /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(line.trim());
}

const LIVE_EMOJI_MAP: Record<string, string> = {
  fire: '🔥',
  rocket: '🚀',
  star: '⭐',
  check: '✅',
  warning: '⚠️',
  book: '📚',
  bulb: '💡',
  brain: '🧠',
  sparkles: '✨',
  heart: '❤️',
  memo: '📝',
  pin: '📌',
  clock: '⏰',
  trophy: '🏆',
  graduation_cap: '🎓',
  zap: '⚡',
};

const TEXT_EDITABLE_TYPES = new Set<LiveBlockType>([
  'paragraph',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'todo',
  'bullet',
  'numbered',
  'quote',
]);

interface NotionSlashOption {
  id: string;
  label: string;
  desc: string;
  keywords: string;
  badge: string;
  apply: (block: LiveBlock) => LiveBlock;
}

const NOTION_SLASH_OPTIONS: NotionSlashOption[] = [
  {
    id: 'text',
    label: 'Text',
    desc: 'Plain paragraph text',
    keywords: 'text paragraph p body',
    badge: 'Aa',
    apply: (b) => ({ ...b, type: 'paragraph', text: '', meta: undefined, checked: undefined }),
  },
  {
    id: 'h1',
    label: 'Heading 1',
    desc: 'Large section heading',
    keywords: 'h1 heading title large',
    badge: 'H1',
    apply: (b) => ({ ...b, type: 'h1', text: '', meta: undefined, checked: undefined }),
  },
  {
    id: 'h2',
    label: 'Heading 2',
    desc: 'Medium section heading',
    keywords: 'h2 heading subtitle',
    badge: 'H2',
    apply: (b) => ({ ...b, type: 'h2', text: '', meta: undefined, checked: undefined }),
  },
  {
    id: 'h3',
    label: 'Heading 3',
    desc: 'Compact subsection heading',
    keywords: 'h3 heading small',
    badge: 'H3',
    apply: (b) => ({ ...b, type: 'h3', text: '', meta: undefined, checked: undefined }),
  },
  {
    id: 'todo',
    label: 'To-Do List',
    desc: 'Trackable checkbox task',
    keywords: 'todo task checkbox checklist',
    badge: '☑',
    apply: (b) => ({ ...b, type: 'todo', text: '', checked: false, meta: undefined }),
  },
  {
    id: 'bullet',
    label: 'Bulleted List',
    desc: 'Simple bullet list item',
    keywords: 'bullet list ul',
    badge: '•',
    apply: (b) => ({ ...b, type: 'bullet', text: '', meta: undefined, checked: undefined }),
  },
  {
    id: 'numbered',
    label: 'Numbered List',
    desc: 'Ordered step list item',
    keywords: 'number numbered ordered ol',
    badge: '1.',
    apply: (b) => ({ ...b, type: 'numbered', text: '', meta: undefined, checked: undefined }),
  },
  {
    id: 'toggle',
    label: 'Toggle List',
    desc: 'Collapsible accordion block',
    keywords: 'toggle collapse accordion details',
    badge: '▸',
    apply: (b) => ({ ...b, type: 'toggle', meta: 'Toggle section', text: 'Hidden details go here...' }),
  },
  {
    id: 'callout',
    label: 'Callout',
    desc: 'Highlighted note, tip, or warning',
    keywords: 'callout note tip warning alert',
    badge: '!',
    apply: (b) => ({ ...b, type: 'callout', meta: 'NOTE', text: 'Key takeaway or study note...' }),
  },
  {
    id: 'quote',
    label: 'Quote',
    desc: 'Highlighted quotation block',
    keywords: 'quote blockquote citation',
    badge: '“',
    apply: (b) => ({ ...b, type: 'quote', text: '', meta: undefined }),
  },
  {
    id: 'table',
    label: 'Table',
    desc: 'Scrollable visual grid table',
    keywords: 'table grid spreadsheet matrix',
    badge: '⊞',
    apply: (b) => ({
      ...b,
      type: 'table',
      text: '| Column 1 | Column 2 | Column 3 |\n| :--- | :--- | :--- |\n| Value 1 | Value 2 | Value 3 |',
      meta: undefined,
    }),
  },
  {
    id: 'code',
    label: 'Code Block',
    desc: 'Syntax-highlighted code snippet',
    keywords: 'code snippet programming python javascript',
    badge: '</>',
    apply: (b) => ({ ...b, type: 'code', meta: 'python', text: '# Write code here\n' }),
  },
  {
    id: 'math',
    label: 'Math Equation',
    desc: 'LaTeX KaTeX display formula',
    keywords: 'math latex equation formula katex',
    badge: '∑',
    apply: (b) => ({ ...b, type: 'math', text: 'E = mc^2', meta: undefined }),
  },
  {
    id: 'mermaid',
    label: 'Mermaid Diagram',
    desc: 'Flowchart, tree, mindmap, or timeline',
    keywords: 'mermaid diagram flowchart tree timeline mindmap',
    badge: '❖',
    apply: (b) => ({ ...b, type: 'mermaid', text: MERMAID_BUILDER_TEMPLATES[0].code, meta: undefined }),
  },
  {
    id: 'plot',
    label: 'Function Graph',
    desc: 'Interactive y = f(x) curve plot',
    keywords: 'plot graph function curve calculus',
    badge: '∿',
    apply: (b) => ({
      ...b,
      type: 'plot',
      text: 'title: Sine Wave\nfn: sin(x)\nxmin: -6.28\nxmax: 6.28\nymin: -1.5\nymax: 1.5',
      meta: undefined,
    }),
  },
  {
    id: 'progress',
    label: 'Progress Bar',
    desc: 'Track completion percentage visually',
    keywords: 'progress bar percent meter',
    badge: '%',
    apply: (b) => ({ ...b, type: 'progress', text: 'Module Progress', meta: '60' }),
  },
  {
    id: 'columns',
    label: '2 Columns',
    desc: 'Side-by-side multi-column layout',
    keywords: 'columns layout grid side',
    badge: '⫴',
    apply: (b) => ({ ...b, type: 'columns', text: 'Left column notes\n|||\nRight column notes', meta: undefined }),
  },
  {
    id: 'bookmark',
    label: 'Web Bookmark',
    desc: 'Rich link card with description',
    keywords: 'bookmark link card url web',
    badge: '🔗',
    apply: (b) => ({
      ...b,
      type: 'bookmark',
      text: 'title: Reference Link\nurl: https://developer.mozilla.org\ndesc: Useful documentation and study reference',
      meta: undefined,
    }),
  },
  {
    id: 'flashcard',
    label: 'Flashcard',
    desc: 'Active recall Question :: Answer card',
    keywords: 'flashcard card study recall question answer',
    badge: 'Q/A',
    apply: (b) => ({ ...b, type: 'flashcard', text: 'Question prompt', meta: 'Concise answer' }),
  },
  {
    id: 'toc',
    label: 'Table of Contents',
    desc: 'Auto-updating outline of page headings',
    keywords: 'toc outline contents headings',
    badge: '≡',
    apply: (b) => ({ ...b, type: 'toc', text: '', meta: undefined }),
  },
  {
    id: 'divider',
    label: 'Divider',
    desc: 'Clean horizontal separator line',
    keywords: 'divider hr line separator',
    badge: '—',
    apply: (b) => ({ ...b, type: 'divider', text: '', meta: undefined }),
  },
];

function resolveMediaAssetSafe(
  mediaAssets: Record<string, MediaAsset>,
  id: string
): MediaAsset | undefined {
  return Object.prototype.hasOwnProperty.call(mediaAssets, id) ? mediaAssets[id] : undefined;
}

/**
 * Lossless Markdown-to-LiveBlocks parser with full Notion + Markdown preview parity.
 */
export function parseMarkdownToLiveBlocks(content: string): {
  frontmatterRaw: string;
  blocks: LiveBlock[];
} {
  const { bodyStartLine } = parseFrontmatter(content);
  const allLines = content.split(/\r?\n/);
  const frontmatterRaw = bodyStartLine > 0 ? allLines.slice(0, bodyStartLine).join('\n') : '';
  const lines = allLines.slice(bodyStartLine);

  const blocks: LiveBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trim = line.trim();
    if (!trim) {
      i++;
      continue;
    }

    // Table of Contents marker
    if (/^(\[toc\]|:::\s*toc\s*:::)$/i.test(trim)) {
      blocks.push({ id: newLiveId(), type: 'toc', text: '' });
      i++;
      continue;
    }

    // Display Math block $$ ... $$
    if (trim.startsWith('$$')) {
      if (trim.length > 4 && trim.endsWith('$$')) {
        blocks.push({ id: newLiveId(), type: 'math', text: trim.slice(2, -2).trim() });
        i++;
        continue;
      }
      const mathLines: string[] = [];
      const firstRest = trim.slice(2).trim();
      if (firstRest) mathLines.push(firstRest);
      i++;
      while (i < lines.length && !lines[i].trim().endsWith('$$')) {
        mathLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) {
        const endBefore = lines[i].trim().slice(0, -2).trim();
        if (endBefore) mathLines.push(endBefore);
        i++;
      }
      blocks.push({ id: newLiveId(), type: 'math', text: mathLines.join('\n').trim() });
      continue;
    }

    // Fenced Code / Mermaid / Plot / Chart block (supports ``` and ~~~)
    const fence = trim.match(/^(`{3,}|~{3,})([a-zA-Z0-9_+-]*)/);
    if (fence) {
      const fenceMarker = fence[1];
      const fenceChar = fenceMarker[0];
      const lang = (fence[2] || 'plaintext').toLowerCase();
      const body: string[] = [];
      i++;
      while (i < lines.length) {
        const curTrim = lines[i].trim();
        if (
          curTrim.startsWith(fenceChar.repeat(fenceMarker.length)) &&
          curTrim.replace(new RegExp(`^${fenceChar}+`), '').trim() === ''
        ) {
          break;
        }
        body.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const joined = body.join('\n');
      if (lang === 'mermaid') {
        blocks.push({ id: newLiveId(), type: 'mermaid', text: joined });
      } else if (lang === 'plot') {
        blocks.push({ id: newLiveId(), type: 'plot', text: joined });
      } else if (lang === 'chart') {
        blocks.push({ id: newLiveId(), type: 'chart', text: joined });
      } else {
        blocks.push({ id: newLiveId(), type: 'code', meta: lang, text: joined });
      }
      continue;
    }

    // Markdown Table block
    if (trim.includes('|') && i + 1 < lines.length && isTableDividerLine(lines[i + 1])) {
      const tableLines: string[] = [lines[i], lines[i + 1]];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        tableLines.push(lines[i]);
        i++;
      }
      blocks.push({ id: newLiveId(), type: 'table', text: tableLines.join('\n') });
      continue;
    }

    // Single-line Notion Synced Block: :::synced[id]
    const syncedMatch = trim.match(/^:::synced\[([^\]]+)\]$/i);
    if (syncedMatch) {
      blocks.push({ id: newLiveId(), type: 'synced', text: syncedMatch[1].trim() });
      i++;
      continue;
    }

    // Single-line Notion Inline Database: :::database[id]
    const dbMatch = trim.match(/^:::database\[([^\]]+)\]$/i);
    if (dbMatch) {
      blocks.push({ id: newLiveId(), type: 'database', text: dbMatch[1].trim() });
      i++;
      continue;
    }

    // Single-line Notion Rich Media Embed: :::embed[kind](url)
    const mediaEmbedMatch = trim.match(/^:::embed\[([^\]]+)\]\(([^)]+)\)$/i);
    if (mediaEmbedMatch) {
      blocks.push({
        id: newLiveId(),
        type: 'mediaEmbed',
        meta: mediaEmbedMatch[1].trim().toLowerCase(),
        text: mediaEmbedMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Single-line Notion Progress Bar: :::progress 75 Label
    const progressMatch = trim.match(/^:::progress\s+(\d{1,3})%?\s*(.*)$/i);
    if (progressMatch) {
      const pct = Math.max(0, Math.min(100, Number(progressMatch[1]) || 0));
      blocks.push({
        id: newLiveId(),
        type: 'progress',
        meta: String(pct),
        text: progressMatch[2].trim() || 'Progress',
      });
      i++;
      continue;
    }

    // Multi-line Notion Toggle: :::toggle Title ... :::
    const toggleMatch = trim.match(/^:::toggle\s*(.*)$/i);
    if (toggleMatch) {
      const title = toggleMatch[1].trim() || 'Toggle details';
      const bodyLines: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        bodyLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ id: newLiveId(), type: 'toggle', meta: title, text: bodyLines.join('\n') });
      continue;
    }

    // Multi-line Notion Columns: :::columns ... ||| ... :::
    if (/^:::columns\b/i.test(trim)) {
      const bodyLines: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        bodyLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ id: newLiveId(), type: 'columns', text: bodyLines.join('\n') });
      continue;
    }

    // Multi-line Notion Bookmark: :::bookmark ... :::
    if (/^:::bookmark\b/i.test(trim)) {
      const bodyLines: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        bodyLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ id: newLiveId(), type: 'bookmark', text: bodyLines.join('\n') });
      continue;
    }

    // Generic fallback ::: directive — ONLY consume to closing ::: if one actually exists
    if (trim.startsWith(':::')) {
      const rawLines: string[] = [line];
      let closingIdx = -1;
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j].trim() === ':::') {
          closingIdx = j;
          break;
        }
      }
      if (closingIdx !== -1) {
        for (let j = i + 1; j <= closingIdx; j++) rawLines.push(lines[j]);
        i = closingIdx + 1;
      } else {
        i++;
      }
      blocks.push({ id: newLiveId(), type: 'raw', text: rawLines.join('\n') });
      continue;
    }

    // Standalone Markdown Image: ![alt](src)
    const imgMatch = trim.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
    if (imgMatch) {
      blocks.push({
        id: newLiveId(),
        type: 'image',
        meta: imgMatch[1] || '',
        text: imgMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Standalone Transclusion / Media Embed: ![[Target]]
    const transcludeMatch = trim.match(/^!\[\[([^\]]+)\]\]$/);
    if (transcludeMatch) {
      blocks.push({ id: newLiveId(), type: 'embed', text: transcludeMatch[1].trim() });
      i++;
      continue;
    }

    // Footnote Definition: [^id]: text
    const fnMatch = line.match(/^\[\^([^\]]+)\]:\s*(.*)$/);
    if (fnMatch) {
      blocks.push({
        id: newLiveId(),
        type: 'footnoteDef',
        meta: fnMatch[1].trim(),
        text: fnMatch[2],
      });
      i++;
      continue;
    }

    // Callout > [!TYPE]
    const calloutMatch = trim.match(/^>\s*\[!([A-Za-z]+)\]\s*(.*)$/);
    if (calloutMatch) {
      const kind = calloutMatch[1].toUpperCase();
      const cLines: string[] = [];
      if (calloutMatch[2].trim()) cLines.push(calloutMatch[2].trim());
      i++;
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        cLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ id: newLiveId(), type: 'callout', meta: kind, text: cLines.join('\n') });
      continue;
    }

    // Blockquote
    if (trim.startsWith('>')) {
      const qLines: string[] = [trim.replace(/^>\s?/, '')];
      i++;
      while (i < lines.length && lines[i].trim().startsWith('>') && !/^>\s*\[!/.test(lines[i].trim())) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ id: newLiveId(), type: 'quote', text: qLines.join('\n') });
      continue;
    }

    // Divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trim)) {
      blocks.push({ id: newLiveId(), type: 'divider', text: '' });
      i++;
      continue;
    }

    // Headings H1–H6
    const hMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (hMatch) {
      const lvl = hMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      blocks.push({
        id: newLiveId(),
        type: `h${lvl}` as LiveBlockType,
        text: hMatch[2],
      });
      i++;
      continue;
    }

    // Checklist
    const todoMatch = line.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/);
    if (todoMatch) {
      blocks.push({
        id: newLiveId(),
        type: 'todo',
        checked: todoMatch[1].toLowerCase() === 'x',
        text: todoMatch[2],
      });
      i++;
      continue;
    }

    // Bullet
    const bulletMatch = line.match(/^\s*[-*+]\s+(.*)$/);
    if (bulletMatch) {
      blocks.push({ id: newLiveId(), type: 'bullet', text: bulletMatch[1] });
      i++;
      continue;
    }

    // Numbered list
    const numMatch = line.match(/^\s*\d+\.\s+(.*)$/);
    if (numMatch) {
      blocks.push({ id: newLiveId(), type: 'numbered', text: numMatch[1] });
      i++;
      continue;
    }

    // Inline Flashcard (Question :: Answer)
    const flashMatch = line.match(/^([^:`\n][^:\n]{1,200}?)\s*::\s*(.+)$/);
    if (flashMatch && !trim.startsWith('http')) {
      blocks.push({
        id: newLiveId(),
        type: 'flashcard',
        text: flashMatch[1].trim(),
        meta: flashMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const pLines: string[] = [line];
    i++;
    while (i < lines.length) {
      const nxt = lines[i];
      const nt = nxt.trim();
      if (
        !nt ||
        nt.startsWith('#') ||
        nt.startsWith('```') ||
        nt.startsWith('~~~') ||
        nt.startsWith('$$') ||
        nt.startsWith('>') ||
        nt.startsWith(':::') ||
        /^(\[toc\]|:::\s*toc\s*:::)$/i.test(nt) ||
        /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/.test(nt) ||
        /^!\[\[([^\]]+)\]\]$/.test(nt) ||
        /^\[\^([^\]]+)\]:\s*/.test(nxt) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(nt) ||
        /^\s*[-*+]\s+/.test(nxt) ||
        /^\s*\d+\.\s+/.test(nxt) ||
        (nt.includes('|') && i + 1 < lines.length && isTableDividerLine(lines[i + 1])) ||
        (/^[^:`\n][^:\n]{1,200}?\s*::\s*.+$/.test(nxt) && !nt.startsWith('http'))
      ) {
        break;
      }
      pLines.push(nxt);
      i++;
    }
    blocks.push({ id: newLiveId(), type: 'paragraph', text: pLines.join('\n') });
  }

  if (blocks.length === 0) {
    blocks.push({ id: newLiveId(), type: 'paragraph', text: '' });
  }

  return { frontmatterRaw, blocks };
}

export function serializeLiveBlocksToMarkdown(frontmatterRaw: string, blocks: LiveBlock[]): string {
  const parts: string[] = [];
  let numCounter = 0;

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === 'numbered') numCounter++;
    else numCounter = 0;

    switch (b.type) {
      case 'h1':
        parts.push(`# ${b.text}`);
        break;
      case 'h2':
        parts.push(`## ${b.text}`);
        break;
      case 'h3':
        parts.push(`### ${b.text}`);
        break;
      case 'h4':
        parts.push(`#### ${b.text}`);
        break;
      case 'h5':
        parts.push(`##### ${b.text}`);
        break;
      case 'h6':
        parts.push(`###### ${b.text}`);
        break;
      case 'todo':
        parts.push(`- [${b.checked ? 'x' : ' '}] ${b.text}`);
        break;
      case 'bullet':
        parts.push(`- ${b.text}`);
        break;
      case 'numbered':
        parts.push(`${numCounter}. ${b.text}`);
        break;
      case 'quote':
        parts.push(
          b.text
            .split('\n')
            .map((l) => `> ${l}`)
            .join('\n')
        );
        break;
      case 'callout':
        parts.push(
          `> [!${(b.meta || 'NOTE').toUpperCase()}]\n` +
            b.text
              .split('\n')
              .map((l) => `> ${l}`)
              .join('\n')
        );
        break;
      case 'toggle':
        parts.push(`:::toggle ${b.meta || 'Toggle details'}\n${b.text}\n:::`);
        break;
      case 'columns':
        parts.push(`:::columns\n${b.text}\n:::`);
        break;
      case 'bookmark':
        parts.push(`:::bookmark\n${b.text}\n:::`);
        break;
      case 'progress':
        parts.push(`:::progress ${Math.max(0, Math.min(100, Number(b.meta) || 0))} ${b.text || 'Progress'}`);
        break;
      case 'synced':
        parts.push(`:::synced[${b.text}]`);
        break;
      case 'database':
        parts.push(`:::database[${b.text}]`);
        break;
      case 'mediaEmbed':
        parts.push(`:::embed[${b.meta || 'web'}](${b.text})`);
        break;
      case 'image':
        parts.push(`![${b.meta || ''}](${b.text})`);
        break;
      case 'embed':
        parts.push(`![[${b.text}]]`);
        break;
      case 'toc':
        parts.push('[TOC]');
        break;
      case 'footnoteDef':
        parts.push(`[^${b.meta || '1'}]: ${b.text}`);
        break;
      case 'math':
        parts.push(`$$\n${b.text}\n$$`);
        break;
      case 'mermaid':
        parts.push(`\`\`\`mermaid\n${b.text}\n\`\`\``);
        break;
      case 'plot':
        parts.push(`\`\`\`plot\n${b.text}\n\`\`\``);
        break;
      case 'chart':
        parts.push(`\`\`\`chart\n${b.text}\n\`\`\``);
        break;
      case 'code':
        parts.push(`\`\`\`${b.meta || 'plaintext'}\n${b.text}\n\`\`\``);
        break;
      case 'table':
        parts.push(b.text);
        break;
      case 'flashcard':
        parts.push(`${b.text} :: ${b.meta || ''}`);
        break;
      case 'divider':
        parts.push('---');
        break;
      case 'raw':
        parts.push(b.text);
        break;
      default:
        parts.push(b.text);
        break;
    }
  }

  const out: string[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const prevType = i > 0 ? blocks[i - 1].type : null;
    const curType = blocks[i].type;
    const isTightList =
      prevType &&
      ['todo', 'bullet', 'numbered', 'footnoteDef'].includes(prevType) &&
      prevType === curType;
    if (i > 0) {
      out.push(isTightList ? '\n' : '\n\n');
    }
    out.push(parts[i]);
  }

  const body = out.join('');
  return frontmatterRaw ? `${frontmatterRaw}\n\n${body}` : body;
}

/* -------------------------------------------------------------------------- */
/* Helpers for Visual Table, Plot, Chart & Diagram Builders                   */
/* -------------------------------------------------------------------------- */

function parseTableGrid(raw: string): string[][] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const dataLines = lines.filter((l, idx) => !(idx === 1 && isTableDividerLine(l)));
  const rows = dataLines.map((l) => splitMarkdownTableRow(l));
  const colCount = Math.max(2, ...rows.map((r) => r.length));
  if (rows.length === 0) {
    return [
      ['Column 1', 'Column 2'],
      ['Value 1', 'Value 2'],
    ];
  }
  return rows.map((r) => {
    const copy = [...r];
    while (copy.length < colCount) copy.push('');
    return copy;
  });
}

function serializeTableGrid(grid: string[][]): string {
  if (grid.length === 0) return '';
  const cols = Math.max(1, grid[0].length);
  const fmtRow = (r: string[]) => `| ${r.map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`;
  const divider = `| ${Array.from({ length: cols }, () => ':---').join(' | ')} |`;
  return [fmtRow(grid[0]), divider, ...grid.slice(1).map(fmtRow)].join('\n');
}

function parseKvBlock(raw: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim();
    if (k && k !== '__proto__' && k !== 'constructor' && k !== 'prototype') {
      map[k] = v;
    }
  }
  return map;
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeRenderKatex(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return `<code>${escapeHtmlText(latex)}</code>`;
  }
}

interface InlineRenderContext {
  mediaAssets: Record<string, MediaAsset>;
  onWikilinkClick: (target: string, heading?: string) => void;
  onTagClick?: (tag: string) => void;
  onCitationClick?: (citeKey: string) => void;
  onImportRemoteMarkdownUrl?: (url: string) => void;
  onOpenImage?: (src: string, alt: string) => void;
}

/**
 * Full-parity rich inline renderer for Notion-like Live Preview editing.
 */
function renderInlineRich(
  text: string,
  ctx: InlineRenderContext,
  depth = 0
): React.ReactNode[] {
  if (!text) return [];
  if (depth > 6) return [text];

  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(\$(?!\$)([^$\n]+?)\$|`([^`]+)`|!\[([^\]]*)\]\(([^)\s]+)\)|\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]|\[@([a-zA-Z0-9_:-]+)\]|\[\^([a-zA-Z0-9_-]+)\]|\[([^\]]+)\]\(([^)\s]+)\)|<kbd>([^<]+)<\/kbd>|\*\*\*([^*]+)\*\*\*|\*\*([^*]+)\*\*|(?<!\*)\*([^*\n]+)\*(?!\*)|~~([^~]+)~~|==([^=]+)==|\^([^^\s]+)\^|~([^~\s]+)~|:([a-z0-9_]+):|@due\(([^)]+)\)|@remind\(([^)]+)\)|@date\(([^)]+)\)|@\[([^\]]+)\]|@(today|tomorrow)\b|(?:^|(?<=\s))#([a-zA-Z][a-zA-Z0-9/_-]{0,40})|\b(https?:\/\/[^\s<>()]+))/gi;

  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }

    const [
      fullMatch,
      ,
      inlineMath,
      inlineCode,
      imgAlt,
      imgSrc,
      wikiTarget,
      wikiHeading,
      wikiAlias,
      citeKey,
      footnoteId,
      linkLabel,
      linkUrl,
      kbdText,
      boldItalic,
      bold,
      italic,
      strike,
      highlight,
      sup,
      sub,
      emojiKey,
      dueVal,
      remindVal,
      dateVal,
      pageMention,
      relDate,
      tagVal,
      bareUrl,
    ] = match;

    if (inlineMath !== undefined) {
      nodes.push(
        <span
          key={`m-${keyIdx++}`}
          className="inline-block align-baseline px-0.5"
          dangerouslySetInnerHTML={{ __html: safeRenderKatex(inlineMath, false) }}
        />
      );
    } else if (inlineCode !== undefined) {
      nodes.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1.5 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-[#1A1F27] text-[#1D4ED8] dark:text-[#60A5FA] font-mono text-[0.86em] break-words"
        >
          {inlineCode}
        </code>
      );
    } else if (imgSrc !== undefined) {
      let resolved: string | null = null;
      if (imgSrc.startsWith('foliomd-media://')) {
        const asset = resolveMediaAssetSafe(ctx.mediaAssets, imgSrc.replace('foliomd-media://', ''));
        resolved = asset?.dataUrl ?? null;
      } else {
        resolved = sanitizeMediaUrl(imgSrc);
      }
      if (resolved) {
        const safeSrc = resolved;
        nodes.push(
          <img
            key={`img-${keyIdx++}`}
            src={safeSrc}
            alt={imgAlt || 'Embedded image'}
            onClick={(e) => {
              e.stopPropagation();
              ctx.onOpenImage?.(safeSrc, imgAlt || 'Image');
            }}
            className="inline-block max-h-40 rounded-lg border border-[#E2E8F0] dark:border-[#232832] my-1 cursor-zoom-in"
          />
        );
      } else {
        nodes.push(
          <span
            key={`img-miss-${keyIdx++}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F1F5F9] dark:bg-[#1A1F27] text-xs text-[#64748B]"
          >
            <ImageOff className="w-3 h-3" />
            {imgAlt || 'Image'}
          </span>
        );
      }
    } else if (wikiTarget !== undefined) {
      const display = wikiAlias || (wikiHeading ? `${wikiTarget} › ${wikiHeading}` : wikiTarget);
      nodes.push(
        <button
          key={`w-${keyIdx++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            ctx.onWikilinkClick(wikiTarget.trim(), wikiHeading?.trim());
          }}
          className="inline text-[#1D4ED8] dark:text-[#60A5FA] underline decoration-[#1D4ED8]/40 underline-offset-2 hover:decoration-[#1D4ED8] font-medium"
        >
          {display}
        </button>
      );
    } else if (citeKey !== undefined) {
      nodes.push(
        <button
          key={`cite-${keyIdx++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            ctx.onCitationClick?.(citeKey);
          }}
          className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-[#EFF6FF] dark:bg-[#1E293B] text-[#1D4ED8] dark:text-[#60A5FA] font-mono text-[0.78em] hover:underline"
        >
          [{citeKey}]
        </button>
      );
    } else if (footnoteId !== undefined) {
      nodes.push(
        <sup
          key={`fn-${keyIdx++}`}
          className="text-[0.75em] font-mono text-[#1D4ED8] dark:text-[#60A5FA] ml-0.5"
        >
          [{footnoteId}]
        </sup>
      );
    } else if (linkLabel !== undefined && linkUrl !== undefined) {
      const isRelativeMd = !/^[a-z][a-z0-9+.-]*:/i.test(linkUrl) && /\.(md|markdown|mdx)(#.*)?$/i.test(linkUrl);
      const isRemoteMd = !!resolveRemoteMarkdownUrl(linkUrl);
      const safeHref = isRelativeMd ? undefined : sanitizeExternalUrl(linkUrl);
      if (isRelativeMd) {
        const [pathPart, hashPart] = linkUrl.split('#');
        const targetName = pathPart.split('/').pop() || pathPart;
        nodes.push(
          <button
            key={`lmd-${keyIdx++}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              ctx.onWikilinkClick(stripExtension(targetName), hashPart);
            }}
            className="inline text-[#1D4ED8] dark:text-[#60A5FA] underline underline-offset-2 font-medium"
          >
            {renderInlineRich(linkLabel, ctx, depth + 1)}
          </button>
        );
      } else if (safeHref) {
        nodes.push(
          <a
            key={`l-${keyIdx++}`}
            href={safeHref}
            target={isNativeAndroid() ? undefined : '_blank'}
            rel={isNativeAndroid() ? undefined : 'noopener noreferrer'}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (isRemoteMd && ctx.onImportRemoteMarkdownUrl) {
                ctx.onImportRemoteMarkdownUrl(safeHref);
              } else {
                void openSafeExternalUrl(safeHref);
              }
            }}
            className="text-[#1D4ED8] dark:text-[#60A5FA] underline underline-offset-2 break-words"
          >
            {renderInlineRich(linkLabel, ctx, depth + 1)}
          </a>
        );
      } else {
        nodes.push(<span key={`l-plain-${keyIdx++}`}>{linkLabel}</span>);
      }
    } else if (kbdText !== undefined) {
      nodes.push(
        <kbd
          key={`kbd-${keyIdx++}`}
          className="px-1.5 py-0.5 rounded border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8FAFC] dark:bg-[#13161B] font-mono text-[0.8em] shadow-2xs"
        >
          {kbdText}
        </kbd>
      );
    } else if (boldItalic !== undefined) {
      nodes.push(
        <strong key={`bi-${keyIdx++}`} className="font-semibold italic">
          {renderInlineRich(boldItalic, ctx, depth + 1)}
        </strong>
      );
    } else if (bold !== undefined) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
          {renderInlineRich(bold, ctx, depth + 1)}
        </strong>
      );
    } else if (italic !== undefined) {
      nodes.push(
        <em key={`i-${keyIdx++}`} className="italic">
          {renderInlineRich(italic, ctx, depth + 1)}
        </em>
      );
    } else if (strike !== undefined) {
      nodes.push(
        <del key={`s-${keyIdx++}`} className="line-through text-[#64748B]">
          {renderInlineRich(strike, ctx, depth + 1)}
        </del>
      );
    } else if (highlight !== undefined) {
      nodes.push(
        <mark
          key={`h-${keyIdx++}`}
          className="px-1 py-0.5 rounded bg-[#FEF08A]/80 dark:bg-[#854D0E]/55 text-[#0F172A] dark:text-[#FEF9C3]"
        >
          {renderInlineRich(highlight, ctx, depth + 1)}
        </mark>
      );
    } else if (sup !== undefined) {
      nodes.push(<sup key={`sup-${keyIdx++}`}>{sup}</sup>);
    } else if (sub !== undefined) {
      nodes.push(<sub key={`sub-${keyIdx++}`}>{sub}</sub>);
    } else if (emojiKey !== undefined) {
      const em = Object.prototype.hasOwnProperty.call(LIVE_EMOJI_MAP, emojiKey.toLowerCase())
        ? LIVE_EMOJI_MAP[emojiKey.toLowerCase()]
        : null;
      nodes.push(em ?? fullMatch);
    } else if (dueVal !== undefined) {
      nodes.push(
        <span
          key={`d-${keyIdx++}`}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FEF3C7] dark:bg-[#451A03]/60 text-[#B45309] dark:text-[#FBBF24] align-baseline"
        >
          <Calendar className="w-3 h-3 inline shrink-0" />
          Due {dueVal}
        </span>
      );
    } else if (remindVal !== undefined) {
      const parts = remindVal
        .trim()
        .match(/^(\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2}))?(?:\s+(.+))?$/);
      const rDate = parts ? parts[1] : remindVal.trim();
      const rTime = parts?.[2];
      const rLabel = parts?.[3]?.trim();
      nodes.push(
        <span key={`r-${keyIdx++}`} onClick={(e) => e.stopPropagation()} className="inline-block">
          <InlineReminderChip date={rDate} time={rTime} label={rLabel} />
        </span>
      );
    } else if (dateVal !== undefined) {
      nodes.push(<InlineDateMentionChip key={`dt-${keyIdx++}`} date={dateVal.trim()} />);
    } else if (pageMention !== undefined) {
      nodes.push(
        <button
          key={`pm-${keyIdx++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            ctx.onWikilinkClick(pageMention.trim());
          }}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-[#1A1F27] text-[#0F172A] dark:text-[#E2E8F0] hover:text-[#1D4ED8] text-[0.9em] font-medium"
        >
          <FileText className="w-3 h-3 shrink-0 text-[#64748B]" />
          {pageMention}
        </button>
      );
    } else if (relDate !== undefined) {
      const d = new Date();
      if (relDate.toLowerCase() === 'tomorrow') d.setDate(d.getDate() + 1);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      nodes.push(<InlineDateMentionChip key={`rd-${keyIdx++}`} date={iso} />);
    } else if (tagVal !== undefined) {
      nodes.push(
        <button
          key={`tag-${keyIdx++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            ctx.onTagClick?.(tagVal);
          }}
          className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-[#172554]/60 text-[#1D4ED8] dark:text-[#60A5FA] text-[0.82em] font-medium hover:underline"
        >
          #{tagVal}
        </button>
      );
    } else if (bareUrl !== undefined) {
      const safeBare = sanitizeExternalUrl(bareUrl);
      if (safeBare) {
        const isRemoteMd = !!resolveRemoteMarkdownUrl(safeBare);
        nodes.push(
          <a
            key={`u-${keyIdx++}`}
            href={safeBare}
            target={isNativeAndroid() ? undefined : '_blank'}
            rel={isNativeAndroid() ? undefined : 'noopener noreferrer'}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (isRemoteMd && ctx.onImportRemoteMarkdownUrl) {
                ctx.onImportRemoteMarkdownUrl(safeBare);
              } else {
                void openSafeExternalUrl(safeBare);
              }
            }}
            className="text-[#1D4ED8] dark:text-[#60A5FA] underline underline-offset-2 break-all"
          >
            {bareUrl}
          </a>
        );
      } else {
        nodes.push(bareUrl);
      }
    }

    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }

  return nodes;
}

/* -------------------------------------------------------------------------- */
/* Visual Diagram / Tree / Flow / Timeline Builder Panel                      */
/* -------------------------------------------------------------------------- */

const MermaidVisualBuilder: React.FC<{
  code: string;
  theme: 'light' | 'dark';
  onChange: (nextCode: string) => void;
  onDone: () => void;
}> = ({ code, theme, onChange, onDone }) => {
  const [nodeLabel, setNodeLabel] = useState('');
  const [showRaw, setShowRaw] = useState(false);

  const firstLine = (code.split(/\r?\n/)[0] || '').trim().toLowerCase();
  const isTimeline = firstLine.startsWith('timeline');
  const isMindmap = firstLine.startsWith('mindmap');
  const isPie = firstLine.startsWith('pie');
  const isSequence = firstLine.startsWith('sequencediagram');
  const isFlowOrTree = firstLine.startsWith('graph') || firstLine.startsWith('flowchart');

  const handleQuickAdd = (branchMode: boolean) => {
    const clean = nodeLabel.trim() || (isTimeline ? 'Next Milestone' : isPie ? 'New Slice' : 'New Step');
    const lines = code.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const uid = `N${lines.length + 1}`;

    if (isTimeline) {
      onChange(`${code.trimEnd()}\n  Stage ${lines.length} : ${clean}`);
    } else if (isMindmap) {
      onChange(`${code.trimEnd()}\n    ${clean}`);
    } else if (isPie) {
      onChange(`${code.trimEnd()}\n  "${clean}" : 20`);
    } else if (isSequence) {
      onChange(`${code.trimEnd()}\n  User->>App: ${clean}`);
    } else if (isFlowOrTree) {
      // Find last referenced node ID cleanly
      const ids = Array.from(code.matchAll(/\b([A-Za-z][A-Za-z0-9_]*)\s*(?:\[|\{|\()/g)).map((m) => m[1]);
      const anchor = branchMode ? ids[0] || 'A' : ids[ids.length - 1] || 'A';
      const shape = branchMode ? `${uid}[${clean}]` : `${uid}[${clean}]`;
      onChange(`${code.trimEnd()}\n  ${anchor} --> ${shape}`);
    } else {
      onChange(`${code.trimEnd()}\n  ${clean}`);
    }
    setNodeLabel('');
  };

  const handleFlipDirection = () => {
    if (/\bTD\b/.test(code)) onChange(code.replace(/\bTD\b/, 'LR'));
    else if (/\bLR\b/.test(code)) onChange(code.replace(/\bLR\b/, 'TD'));
    else if (/\bTB\b/.test(code)) onChange(code.replace(/\bTB\b/, 'LR'));
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="rounded-2xl border border-[#1D4ED8]/35 dark:border-[#3B82F6]/40 bg-[#F8FAFC] dark:bg-[#11151C] p-3 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
          <GitBranch className="w-3.5 h-3.5" />
          <span>Visual Diagram, Tree &amp; Flow Builder</span>
        </div>
        <div className="flex items-center gap-1.5">
          {isFlowOrTree && (
            <button
              type="button"
              onClick={handleFlipDirection}
              className="px-2.5 h-7 rounded-full text-[11px] font-medium border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#1A1F27] hover:border-[#1D4ED8]"
            >
              Flip Vertical / Horizontal
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRaw((v) => !v)}
            className="px-2.5 h-7 rounded-full text-[11px] font-medium border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#1A1F27]"
          >
            {showRaw ? 'Hide Text' : 'Edit Lines'}
          </button>
          <button
            type="button"
            onClick={onDone}
            className="px-3 h-7 rounded-full text-[11px] font-semibold bg-[#1D4ED8] dark:bg-[#3B82F6] text-white inline-flex items-center gap-1"
          >
            <Check className="w-3 h-3" />
            Done
          </button>
        </div>
      </div>

      {/* Live Preview */}
      <div className="rounded-xl bg-white dark:bg-[#0B0D10] border border-[#E2E8F0] dark:border-[#232832] p-2 overflow-hidden">
        <MermaidBlock code={code} theme={theme} />
      </div>

      {/* 1-Tap Diagram Preset Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {MERMAID_BUILDER_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onChange(tpl.code)}
            className="px-2.5 h-7 rounded-full text-[11px] font-medium border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#1A1F27] text-[#334155] dark:text-[#CBD5E1] hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] shrink-0 transition-colors"
          >
            {tpl.label}
          </button>
        ))}
      </div>

      {/* Guided No-Code Node / Milestone / Branch Adder */}
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="text"
          value={nodeLabel}
          onChange={(e) => setNodeLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleQuickAdd(false);
            }
          }}
          placeholder={
            isTimeline
              ? 'Type a milestone event to add...'
              : isMindmap
                ? 'Type a branch idea to add...'
                : 'Type a step or node name to add...'
          }
          className="flex-1 min-w-[160px] h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs focus:outline-none focus:border-[#1D4ED8]"
        />
        <button
          type="button"
          onClick={() => handleQuickAdd(false)}
          className="h-9 px-3 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          {isTimeline ? 'Add Event' : isPie ? 'Add Slice' : 'Add Step'}
        </button>
        {isFlowOrTree && (
          <button
            type="button"
            onClick={() => handleQuickAdd(true)}
            className="h-9 px-3 rounded-xl border border-[#1D4ED8]/40 bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] text-xs font-semibold inline-flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Branch
          </button>
        )}
      </div>

      {showRaw && (
        <textarea
          value={code}
          onChange={(e) => onChange(e.target.value)}
          rows={5}
          spellCheck={false}
          className="w-full p-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] font-mono text-xs leading-relaxed focus:outline-none focus:border-[#1D4ED8]"
        />
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Visual Math Equation Builder Panel                                         */
/* -------------------------------------------------------------------------- */

const MathVisualBuilder: React.FC<{
  latex: string;
  onChange: (nextLatex: string) => void;
  onDone: () => void;
}> = ({ latex, onChange, onDone }) => {
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const insertSymbol = (snippet: string) => {
    const el = inputRef.current;
    if (!el) {
      onChange(`${latex}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? latex.length;
    const end = el.selectionEnd ?? latex.length;
    const next = latex.slice(0, start) + snippet + latex.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="rounded-2xl border border-[#1D4ED8]/35 dark:border-[#3B82F6]/40 bg-[#F8FAFC] dark:bg-[#11151C] p-3 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
          <Sigma className="w-3.5 h-3.5" />
          <span>Visual Equation Builder</span>
        </div>
        <button
          type="button"
          onClick={onDone}
          className="px-3 h-7 rounded-full text-[11px] font-semibold bg-[#1D4ED8] dark:bg-[#3B82F6] text-white inline-flex items-center gap-1"
        >
          <Check className="w-3 h-3" />
          Done
        </button>
      </div>

      {/* Live KaTeX Preview */}
      <div
        className="min-h-[54px] flex items-center justify-center rounded-xl bg-white dark:bg-[#0B0D10] border border-[#E2E8F0] dark:border-[#232832] px-3 py-2.5 overflow-x-auto"
        dangerouslySetInnerHTML={{
          __html: safeRenderKatex(latex || 'f(x) = x^2', true),
        }}
      />

      {/* 1-Tap Math Keyboard Chips */}
      <div className="flex flex-wrap gap-1">
        {MATH_SYMBOL_CHIPS.map((chip) => (
          <button
            key={chip.title}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insertSymbol(chip.latex)}
            title={chip.title}
            className="px-2.5 h-7 rounded-lg border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#1A1F27] text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors"
          >
            {chip.label}
          </button>
        ))}
      </div>

      <textarea
        ref={inputRef}
        value={latex}
        onChange={(e) => onChange(e.target.value)}
        rows={2}
        spellCheck={false}
        placeholder="Tap symbols above or type an equation (e.g. \frac{a}{b} + \sqrt{x})"
        className="w-full p-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] font-mono text-xs focus:outline-none focus:border-[#1D4ED8]"
      />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Visual Function Graph / Bar Chart Builder Panel                            */
/* -------------------------------------------------------------------------- */

const GraphVisualBuilder: React.FC<{
  mode: 'plot' | 'chart';
  code: string;
  onChange: (nextCode: string) => void;
  onDone: () => void;
}> = ({ mode, code, onChange, onDone }) => {
  const kv = useMemo(() => parseKvBlock(code), [code]);

  const updatePlotField = (patch: Record<string, string>) => {
    const merged = {
      title: kv.title || 'Function Plot',
      fn: kv.fn || 'sin(x)',
      ...(kv.fn2 ? { fn2: kv.fn2 } : {}),
      xmin: kv.xmin || '-6',
      xmax: kv.xmax || '6',
      ymin: kv.ymin || '-2',
      ymax: kv.ymax || '2',
      ...patch,
    };
    const lines = [
      `title: ${merged.title}`,
      `fn: ${merged.fn}`,
      ...(merged.fn2 ? [`fn2: ${merged.fn2}`] : []),
      `xmin: ${merged.xmin}`,
      `xmax: ${merged.xmax}`,
      `ymin: ${merged.ymin}`,
      `ymax: ${merged.ymax}`,
    ];
    onChange(lines.join('\n'));
  };

  if (mode === 'chart') {
    const title = kv.title || 'Data Chart';
    const entries = Object.entries(kv).filter(([k]) => k.toLowerCase() !== 'title');
    const safeEntries: Array<[string, string]> =
      entries.length > 0 ? entries : [['Item A', '4'], ['Item B', '6']];

    const writeChart = (nextTitle: string, nextEntries: Array<[string, string]>) => {
      onChange([`title: ${nextTitle}`, ...nextEntries.map(([k, v]) => `${k}: ${v}`)].join('\n'));
    };

    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="rounded-2xl border border-[#1D4ED8]/35 dark:border-[#3B82F6]/40 bg-[#F8FAFC] dark:bg-[#11151C] p-3 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Visual Bar Chart Builder</span>
          </div>
          <button
            type="button"
            onClick={onDone}
            className="px-3 h-7 rounded-full text-[11px] font-semibold bg-[#1D4ED8] dark:bg-[#3B82F6] text-white inline-flex items-center gap-1"
          >
            <Check className="w-3 h-3" />
            Done
          </button>
        </div>

        <MathPlotBlock code={code} mode="chart" />

        <input
          type="text"
          value={title}
          onChange={(e) => writeChart(e.target.value, safeEntries)}
          placeholder="Chart Title"
          className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-medium"
        />

        <div className="space-y-1.5">
          {safeEntries.map(([label, val], idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <input
                type="text"
                value={label}
                onChange={(e) => {
                  const next = [...safeEntries] as Array<[string, string]>;
                  next[idx] = [e.target.value || `Item ${idx + 1}`, val];
                  writeChart(title, next);
                }}
                className="flex-1 h-8 px-2.5 rounded-lg border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs"
                placeholder="Label"
              />
              <input
                type="number"
                step="any"
                value={val}
                onChange={(e) => {
                  const next = [...safeEntries] as Array<[string, string]>;
                  next[idx] = [label, e.target.value || '0'];
                  writeChart(title, next);
                }}
                className="w-24 h-8 px-2.5 rounded-lg border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-mono"
                placeholder="Value"
              />
              {safeEntries.length > 1 && (
                <button
                  type="button"
                  onClick={() => writeChart(title, safeEntries.filter((_, j) => j !== idx))}
                  className="w-8 h-8 rounded-lg hover:bg-[#FEE2E2] dark:hover:bg-[#450A0A] text-[#64748B] hover:text-[#B91C1C] inline-flex items-center justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => writeChart(title, [...safeEntries, [`Item ${safeEntries.length + 1}`, '5']])}
          className="h-8 px-3 rounded-xl border border-[#1D4ED8]/40 bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] text-xs font-semibold inline-flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Data Bar
        </button>
      </div>
    );
  }

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="rounded-2xl border border-[#1D4ED8]/35 dark:border-[#3B82F6]/40 bg-[#F8FAFC] dark:bg-[#11151C] p-3 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Visual Function Graph Builder</span>
        </div>
        <button
          type="button"
          onClick={onDone}
          className="px-3 h-7 rounded-full text-[11px] font-semibold bg-[#1D4ED8] dark:bg-[#3B82F6] text-white inline-flex items-center gap-1"
        >
          <Check className="w-3 h-3" />
          Done
        </button>
      </div>

      <MathPlotBlock code={code} mode="plot" />

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {PLOT_FUNCTION_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() =>
              updatePlotField({
                title: p.title,
                fn: p.fn,
                fn2: p.fn2 || '',
                xmin: p.xmin,
                xmax: p.xmax,
                ymin: p.ymin,
                ymax: p.ymax,
              })
            }
            className="px-2.5 h-7 rounded-full text-[11px] font-medium border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#1A1F27] hover:border-[#1D4ED8] hover:text-[#1D4ED8] shrink-0"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          type="text"
          value={kv.title || ''}
          onChange={(e) => updatePlotField({ title: e.target.value })}
          placeholder="Graph Title"
          className="h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs"
        />
        <input
          type="text"
          value={kv.fn || ''}
          onChange={(e) => updatePlotField({ fn: e.target.value })}
          placeholder="Primary f(x), e.g. sin(x) or x^2"
          className="h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-mono"
        />
        <input
          type="text"
          value={kv.fn2 || ''}
          onChange={(e) => updatePlotField({ fn2: e.target.value })}
          placeholder="Optional 2nd curve g(x), e.g. cos(x)"
          className="h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-mono"
        />
        <div className="grid grid-cols-4 gap-1.5">
          {(['xmin', 'xmax', 'ymin', 'ymax'] as const).map((k) => (
            <input
              key={k}
              type="text"
              value={kv[k] || ''}
              onChange={(e) => updatePlotField({ [k]: e.target.value })}
              placeholder={k}
              title={k}
              className="h-9 px-2 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-mono text-center"
            />
          ))}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Visual Spreadsheet Table Builder Panel                                     */
/* -------------------------------------------------------------------------- */

const TableVisualBuilder: React.FC<{
  rawTable: string;
  onChange: (nextMarkdown: string) => void;
  onDone: () => void;
}> = ({ rawTable, onChange, onDone }) => {
  const grid = useMemo(() => parseTableGrid(rawTable), [rawTable]);

  const setCell = (rIdx: number, cIdx: number, val: string) => {
    const next = grid.map((r, ri) => (ri === rIdx ? r.map((c, ci) => (ci === cIdx ? val : c)) : r));
    onChange(serializeTableGrid(next));
  };

  const addRow = () => {
    const next = [...grid, Array.from({ length: grid[0].length }, () => '')];
    onChange(serializeTableGrid(next));
  };

  const addCol = () => {
    const next = grid.map((r, ri) => [...r, ri === 0 ? `Col ${r.length + 1}` : '']);
    onChange(serializeTableGrid(next));
  };

  const removeRow = (rIdx: number) => {
    if (grid.length <= 2) return;
    onChange(serializeTableGrid(grid.filter((_, ri) => ri !== rIdx)));
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="rounded-2xl border border-[#1D4ED8]/35 dark:border-[#3B82F6]/40 bg-[#F8FAFC] dark:bg-[#11151C] p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
          <TableIcon className="w-3.5 h-3.5" />
          <span>Visual Table Editor</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={addRow}
            className="px-2.5 h-7 rounded-full text-[11px] font-medium border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#1A1F27]"
          >
            + Row
          </button>
          <button
            type="button"
            onClick={addCol}
            className="px-2.5 h-7 rounded-full text-[11px] font-medium border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#1A1F27]"
          >
            + Column
          </button>
          <button
            type="button"
            onClick={onDone}
            className="px-3 h-7 rounded-full text-[11px] font-semibold bg-[#1D4ED8] dark:bg-[#3B82F6] text-white inline-flex items-center gap-1"
          >
            <Check className="w-3 h-3" />
            Done
          </button>
        </div>
      </div>

      <div className="table-scroll-container rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10]">
        <table className="folio-readable-table text-xs">
          <tbody>
            {grid.map((row, rIdx) => (
              <tr
                key={rIdx}
                className={
                  rIdx === 0
                    ? 'bg-[#F1F5F9] dark:bg-[#161B24] font-semibold'
                    : 'border-t border-[#E2E8F0] dark:border-[#232832]'
                }
              >
                {row.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className="p-1.5 border-r border-[#E2E8F0] dark:border-[#232832] last:border-r-0 min-w-[130px]"
                  >
                    <AutoGrowTextarea
                      value={cell}
                      onChange={(e) => setCell(rIdx, cIdx, e.target.value.replace(/\n/g, ' '))}
                      placeholder={rIdx === 0 ? `Header ${cIdx + 1}` : 'Type here...'}
                      className="w-full px-2 py-1 bg-transparent text-xs leading-snug focus:outline-none focus:bg-[#1D4ED8]/5 rounded"
                    />
                  </td>
                ))}
                {rIdx > 0 && grid.length > 2 && (
                  <td className="w-9 !min-w-[36px] p-1 text-center align-middle">
                    <button
                      type="button"
                      onClick={() => removeRow(rIdx)}
                      className="p-1 text-[#64748B] hover:text-[#B91C1C]"
                      title="Remove Row"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Main LiveInlineEditor Component                                            */
/* -------------------------------------------------------------------------- */

export const LiveInlineEditor = forwardRef<LiveInlineEditorHandle, LiveInlineEditorProps>(
  (
    {
      file,
      folder,
      allFiles,
      theme,
      readerPrefs,
      mediaAssets,
      databases = [],
      syncedBlocks = {},
      onChangeContent,
      onSelectFile,
      onWikilinkClick,
      onTagClick,
      onCitationClick,
      onCreateSubPage,
      onUpdatePageMeta,
      onAddPageProperty,
      onUpdatePageProperty,
      onDeletePageProperty,
      onToggleStar,
      onDuplicate,
      onOpenExplorer,
      onOpenInsertDrawer,
      onUpdateSyncedBlock,
      onUpdateDatabaseCell,
      onAddDatabaseRowSimple,
      onOpenDatabases,
      onActiveContextChange,
      onImportRemoteMarkdownUrl,
    },
    ref
  ) => {
    const parsedInitial = useMemo(() => parseMarkdownToLiveBlocks(file.content), [file.id]);
    const [frontmatterRaw, setFrontmatterRaw] = useState(parsedInitial.frontmatterRaw);
    const [blocks, setBlocks] = useState<LiveBlock[]>(parsedInitial.blocks);
    const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
    const [menuBlockId, setMenuBlockId] = useState<string | null>(null);
    const [dragBlockId, setDragBlockId] = useState<string | null>(null);
    const [dragOverBlockId, setDragOverBlockId] = useState<string | null>(null);
    const [openToggles, setOpenToggles] = useState<Record<string, boolean>>({});
    const [slashSelectedIdx, setSlashSelectedIdx] = useState(0);
    const [selectionBarVisible, setSelectionBarVisible] = useState(false);
    const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);

    const blocksRef = useRef<LiveBlock[]>(parsedInitial.blocks);
    const frontmatterRef = useRef<string>(parsedInitial.frontmatterRaw);
    const lastEmittedRef = useRef<string>(file.content);
    const activeInputRef = useRef<HTMLTextAreaElement | null>(null);
    const pendingCursorPosRef = useRef<number | null>(null);
    const undoStackRef = useRef<LiveBlock[][]>([]);
    const redoStackRef = useRef<LiveBlock[][]>([]);
    const lastTypingHistoryAtRef = useRef<number>(0);

    blocksRef.current = blocks;
    frontmatterRef.current = frontmatterRaw;

    // Reset per-file transient state and undo/redo history when switching files
    useEffect(() => {
      undoStackRef.current = [];
      redoStackRef.current = [];
      lastTypingHistoryAtRef.current = 0;
      setActiveBlockId(null);
      setMenuBlockId(null);
      setSelectionBarVisible(false);
      setLightbox(null);
    }, [file.id]);

    // Sync external content changes (file switch, version restore, AI append, or edits in Source mode)
    useEffect(() => {
      if (file.content === lastEmittedRef.current) return;
      const parsed = parseMarkdownToLiveBlocks(file.content);
      setFrontmatterRaw(parsed.frontmatterRaw);
      setBlocks(parsed.blocks);
      blocksRef.current = parsed.blocks;
      frontmatterRef.current = parsed.frontmatterRaw;
      lastEmittedRef.current = file.content;
    }, [file.id, file.content]);

    // Back handler & Escape for lightbox / block menu
    useEffect(() => {
      if (!lightbox && !menuBlockId) return;
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          if (lightbox) setLightbox(null);
          else if (menuBlockId) setMenuBlockId(null);
        }
      };
      window.addEventListener('keydown', onKey);
      const unregister = registerBackHandler(() => {
        if (lightbox) {
          setLightbox(null);
          return true;
        }
        if (menuBlockId) {
          setMenuBlockId(null);
          return true;
        }
        return false;
      });
      return () => {
        window.removeEventListener('keydown', onKey);
        unregister();
      };
    }, [lightbox, menuBlockId]);

    // Focus active textarea cleanly when activeBlockId changes
    useEffect(() => {
      if (!activeBlockId) {
        setSelectionBarVisible(false);
        return;
      }
      requestAnimationFrame(() => {
        const el = activeInputRef.current;
        if (!el) return;
        el.focus();
        if (pendingCursorPosRef.current !== null) {
          const pos = Math.max(0, Math.min(el.value.length, pendingCursorPosRef.current));
          el.setSelectionRange(pos, pos);
          pendingCursorPosRef.current = null;
        }
      });
    }, [activeBlockId]);

    const commitBlocks = useCallback(
      (nextBlocks: LiveBlock[], pushHistory = true) => {
        if (file.locked) return;
        const prev = blocksRef.current;
        const now = Date.now();
        if (pushHistory) {
          undoStackRef.current = [...undoStackRef.current.slice(-39), prev];
          redoStackRef.current = [];
          lastTypingHistoryAtRef.current = now;
        } else if (now - lastTypingHistoryAtRef.current > 1200) {
          undoStackRef.current = [...undoStackRef.current.slice(-39), prev];
          redoStackRef.current = [];
          lastTypingHistoryAtRef.current = now;
        }
        const safeBlocks =
          nextBlocks.length > 0 ? nextBlocks : [{ id: newLiveId(), type: 'paragraph' as const, text: '' }];
        blocksRef.current = safeBlocks;
        setBlocks(safeBlocks);
        const serialized = serializeLiveBlocksToMarkdown(frontmatterRef.current, safeBlocks);
        lastEmittedRef.current = serialized;
        onChangeContent(serialized);
      },
      [file.locked, onChangeContent]
    );

    const activeBlock = useMemo(
      () => blocks.find((b) => b.id === activeBlockId) || null,
      [blocks, activeBlockId]
    );

    useEffect(() => {
      onActiveContextChange?.(activeBlock?.text || '');
    }, [activeBlock?.text, onActiveContextChange]);

    // Inline `/` slash menu state for active paragraph
    const slashQuery = useMemo(() => {
      if (!activeBlock || activeBlock.type !== 'paragraph') return null;
      if (!activeBlock.text.startsWith('/') || activeBlock.text.includes('\n')) return null;
      return activeBlock.text.slice(1).trim().toLowerCase();
    }, [activeBlock]);

    const filteredSlashOptions = useMemo(() => {
      if (slashQuery === null) return [];
      if (!slashQuery) return NOTION_SLASH_OPTIONS;
      return NOTION_SLASH_OPTIONS.filter(
        (opt) =>
          opt.label.toLowerCase().includes(slashQuery) ||
          opt.desc.toLowerCase().includes(slashQuery) ||
          opt.keywords.includes(slashQuery)
      );
    }, [slashQuery]);

    useEffect(() => {
      setSlashSelectedIdx(0);
    }, [slashQuery, activeBlockId]);

    const inlineCtx = useMemo<InlineRenderContext>(
      () => ({
        mediaAssets,
        onWikilinkClick,
        onTagClick,
        onCitationClick,
        onImportRemoteMarkdownUrl,
        onOpenImage: (src, alt) => setLightbox({ src, alt }),
      }),
      [mediaAssets, onWikilinkClick, onTagClick, onCitationClick, onImportRemoteMarkdownUrl]
    );

    const tocHeadings = useMemo(() => {
      const list: Array<{ id: string; level: number; text: string }> = [];
      for (const b of blocks) {
        if (
          b.type === 'h1' ||
          b.type === 'h2' ||
          b.type === 'h3' ||
          b.type === 'h4' ||
          b.type === 'h5' ||
          b.type === 'h6'
        ) {
          const level = Number(b.type.slice(1));
          const clean = b.text.trim();
          if (clean) list.push({ id: slugifyHeading(clean), level, text: clean });
        }
      }
      return list;
    }, [blocks]);

    const updateBlock = useCallback(
      (id: string, patch: Partial<LiveBlock>, pushHistory = false) => {
        const next = blocksRef.current.map((b) => (b.id === id ? { ...b, ...patch } : b));
        commitBlocks(next, pushHistory);
      },
      [commitBlocks]
    );

    const deleteBlock = useCallback(
      (id: string) => {
        const cur = blocksRef.current;
        const idx = cur.findIndex((b) => b.id === id);
        const filtered = cur.filter((b) => b.id !== id);
        if (filtered.length === 0) {
          const empty: LiveBlock = { id: newLiveId(), type: 'paragraph', text: '' };
          commitBlocks([empty], true);
          setActiveBlockId(empty.id);
        } else {
          commitBlocks(filtered, true);
          if (activeBlockId === id) {
            const target = filtered[Math.max(0, idx - 1)];
            setActiveBlockId(target ? target.id : null);
          }
        }
        setMenuBlockId(null);
      },
      [activeBlockId, commitBlocks]
    );

    const duplicateBlock = useCallback(
      (id: string) => {
        const cur = blocksRef.current;
        const idx = cur.findIndex((b) => b.id === id);
        if (idx === -1) return;
        const copy: LiveBlock = { ...cur[idx], id: newLiveId() };
        const next = [...cur.slice(0, idx + 1), copy, ...cur.slice(idx + 1)];
        commitBlocks(next, true);
        setActiveBlockId(copy.id);
        setMenuBlockId(null);
      },
      [commitBlocks]
    );

    const moveBlock = useCallback(
      (id: string, dir: -1 | 1) => {
        const cur = blocksRef.current;
        const idx = cur.findIndex((b) => b.id === id);
        const target = idx + dir;
        if (idx === -1 || target < 0 || target >= cur.length) return;
        const next = [...cur];
        const [item] = next.splice(idx, 1);
        next.splice(target, 0, item);
        commitBlocks(next, true);
        setMenuBlockId(null);
      },
      [commitBlocks]
    );

    const reorderBlockByDrop = useCallback(
      (fromId: string, toId: string) => {
        if (fromId === toId || file.locked) return;
        const cur = blocksRef.current;
        const fromIdx = cur.findIndex((b) => b.id === fromId);
        const toIdx = cur.findIndex((b) => b.id === toId);
        if (fromIdx === -1 || toIdx === -1) return;
        const next = [...cur];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        commitBlocks(next, true);
      },
      [commitBlocks, file.locked]
    );

    const insertEmptyParagraphAfter = useCallback(
      (afterId: string | null, initialText = '') => {
        if (file.locked) return;
        const cur = blocksRef.current;
        const fresh: LiveBlock = { id: newLiveId(), type: 'paragraph', text: initialText };
        const idx = afterId ? cur.findIndex((b) => b.id === afterId) : cur.length - 1;
        const next =
          idx === -1 ? [...cur, fresh] : [...cur.slice(0, idx + 1), fresh, ...cur.slice(idx + 1)];
        pendingCursorPosRef.current = initialText.length;
        commitBlocks(next, true);
        setActiveBlockId(fresh.id);
        setMenuBlockId(null);
      },
      [commitBlocks, file.locked]
    );

    const insertBlocksAfter = useCallback(
      (afterId: string | null, markdown: string) => {
        if (file.locked) return;
        const parsed = parseMarkdownToLiveBlocks(markdown).blocks;
        if (parsed.length === 0) return;

        const cur = blocksRef.current;
        const activeIdx = afterId ? cur.findIndex((b) => b.id === afterId) : cur.length - 1;
        const activeBlk = activeIdx >= 0 ? cur[activeIdx] : null;
        const shouldReplace =
          activeBlk &&
          activeBlk.type === 'paragraph' &&
          (activeBlk.text.trim() === '' || /^\/[a-z0-9-]*$/i.test(activeBlk.text.trim()));

        const next = [...cur];
        if (shouldReplace && activeIdx >= 0) {
          next.splice(activeIdx, 1, ...parsed);
        } else if (activeIdx >= 0) {
          next.splice(activeIdx + 1, 0, ...parsed);
        } else {
          next.push(...parsed);
        }

        commitBlocks(next, true);
        setActiveBlockId(parsed[0].id);
      },
      [commitBlocks, file.locked]
    );

    const handleUndo = useCallback(() => {
      if (file.locked) return;
      const prev = undoStackRef.current.pop();
      if (!prev) return;
      redoStackRef.current.push(blocksRef.current);
      blocksRef.current = prev;
      setBlocks(prev);
      const serialized = serializeLiveBlocksToMarkdown(frontmatterRef.current, prev);
      lastEmittedRef.current = serialized;
      onChangeContent(serialized);
    }, [file.locked, onChangeContent]);

    const handleRedo = useCallback(() => {
      if (file.locked) return;
      const next = redoStackRef.current.pop();
      if (!next) return;
      undoStackRef.current.push(blocksRef.current);
      blocksRef.current = next;
      setBlocks(next);
      const serialized = serializeLiveBlocksToMarkdown(frontmatterRef.current, next);
      lastEmittedRef.current = serialized;
      onChangeContent(serialized);
    }, [file.locked, onChangeContent]);

    const applyInlineWrap = useCallback(
      (prefix: string, suffix = prefix, placeholder = 'text') => {
        if (file.locked) return;
        const curBlocks = blocksRef.current;
        const targetId = activeBlockId || curBlocks[curBlocks.length - 1]?.id;
        const target = curBlocks.find((b) => b.id === targetId);
        if (!target) return;

        if (
          !TEXT_EDITABLE_TYPES.has(target.type) &&
          target.type !== 'callout' &&
          target.type !== 'toggle'
        ) {
          insertBlocksAfter(target.id, `${prefix}${placeholder}${suffix}`);
          return;
        }

        const el = activeInputRef.current;
        if (el && activeBlockId === target.id) {
          const start = el.selectionStart ?? target.text.length;
          const end = el.selectionEnd ?? target.text.length;
          const selected = target.text.slice(start, end) || placeholder;
          const nextText =
            target.text.slice(0, start) + prefix + selected + suffix + target.text.slice(end);
          updateBlock(target.id, { text: nextText }, true);
          setSelectionBarVisible(false);
          requestAnimationFrame(() => {
            el.focus();
            const pos = start + prefix.length + selected.length + suffix.length;
            el.setSelectionRange(pos, pos);
          });
        } else {
          updateBlock(
            target.id,
            { text: `${target.text}${target.text ? ' ' : ''}${prefix}${placeholder}${suffix}` },
            true
          );
          setActiveBlockId(target.id);
        }
      },
      [activeBlockId, file.locked, insertBlocksAfter, updateBlock]
    );

    const turnBlockInto = useCallback(
      (id: string, nextType: LiveBlockType) => {
        const cur = blocksRef.current;
        const target = cur.find((b) => b.id === id);
        if (!target) return;
        const patch: Partial<LiveBlock> = { type: nextType };
        if (nextType === 'todo') patch.checked = target.checked ?? false;
        if (nextType === 'callout') patch.meta = target.meta || 'NOTE';
        if (nextType === 'code') patch.meta = target.meta || 'python';
        if (nextType === 'toggle') patch.meta = target.meta || 'Toggle section';
        if (nextType === 'progress') {
          patch.meta = target.meta || '50';
          patch.text = target.text || 'Progress';
        }
        if (nextType === 'table' && !target.text.includes('|')) {
          patch.text = '| Column 1 | Column 2 |\n| :--- | :--- |\n| Value 1 | Value 2 |';
        }
        if (nextType === 'math' && !target.text.trim()) {
          patch.text = 'E = mc^2';
        }
        updateBlock(id, patch, true);
        setActiveBlockId(id);
        setMenuBlockId(null);
      },
      [updateBlock]
    );

    // Expose imperative controls for KeyboardEditorBar + Floating Insert Drawer
    useImperativeHandle(
      ref,
      () => ({
        applyInlineFormat: (prefix, suffix = '', placeholder = 'text') => {
          applyInlineWrap(prefix, suffix, placeholder);
        },
        insertMarkdownBlock: (markdown: string) => {
          insertBlocksAfter(activeBlockId, markdown);
        },
        setActiveBlockType: (nextType) => {
          if (file.locked) return;
          const curBlocks = blocksRef.current;
          const curActive = curBlocks.find((b) => b.id === activeBlockId);
          if (curActive) {
            turnBlockInto(curActive.id, curActive.type === nextType ? 'paragraph' : nextType);
          } else {
            const fresh: LiveBlock = {
              id: newLiveId(),
              type: nextType,
              text: '',
              ...(nextType === 'todo' ? { checked: false } : {}),
            };
            commitBlocks([...curBlocks, fresh], true);
            setActiveBlockId(fresh.id);
          }
        },
        insertWikilink: (noteTitle: string) => {
          if (file.locked) return;
          const curBlocks = blocksRef.current;
          const target = curBlocks.find((b) => b.id === activeBlockId);
          if (target && (TEXT_EDITABLE_TYPES.has(target.type) || target.type === 'callout')) {
            const replaced = target.text.replace(/\[\[[^\]]*$/, `[[${noteTitle}]] `);
            const nextText = replaced === target.text ? `${target.text} [[${noteTitle}]] ` : replaced;
            updateBlock(target.id, { text: nextText }, true);
          } else {
            insertBlocksAfter(activeBlockId, `[[${noteTitle}]]`);
          }
        },
        undo: handleUndo,
        redo: handleRedo,
        canUndo: () => undoStackRef.current.length > 0,
        canRedo: () => redoStackRef.current.length > 0,
      }),
      [
        activeBlockId,
        applyInlineWrap,
        commitBlocks,
        file.locked,
        handleRedo,
        handleUndo,
        insertBlocksAfter,
        turnBlockInto,
        updateBlock,
      ]
    );

    const handleTextBlockChange = (block: LiveBlock, nextVal: string) => {
      // Notion Markdown auto-shortcuts when typing inside a paragraph
      if (block.type === 'paragraph') {
        const headingShortcut = nextVal.match(/^(#{1,6})\s(.*)$/);
        if (headingShortcut) {
          const lvl = headingShortcut[1].length as 1 | 2 | 3 | 4 | 5 | 6;
          pendingCursorPosRef.current = headingShortcut[2].length;
          updateBlock(block.id, { type: `h${lvl}` as LiveBlockType, text: headingShortcut[2] }, true);
          return;
        }
        const todoShortcut = nextVal.match(/^\[([ xX]?)\]\s(.*)$/);
        if (todoShortcut) {
          pendingCursorPosRef.current = todoShortcut[2].length;
          updateBlock(
            block.id,
            {
              type: 'todo',
              checked: todoShortcut[1].toLowerCase() === 'x',
              text: todoShortcut[2],
            },
            true
          );
          return;
        }
        const bulletShortcut = nextVal.match(/^[-*+]\s(.*)$/);
        if (bulletShortcut) {
          pendingCursorPosRef.current = bulletShortcut[1].length;
          updateBlock(block.id, { type: 'bullet', text: bulletShortcut[1] }, true);
          return;
        }
        const numShortcut = nextVal.match(/^1\.\s(.*)$/);
        if (numShortcut) {
          pendingCursorPosRef.current = numShortcut[1].length;
          updateBlock(block.id, { type: 'numbered', text: numShortcut[1] }, true);
          return;
        }
        const quoteShortcut = nextVal.match(/^>\s(.*)$/);
        if (quoteShortcut) {
          pendingCursorPosRef.current = quoteShortcut[1].length;
          updateBlock(block.id, { type: 'quote', text: quoteShortcut[1] }, true);
          return;
        }
        if (nextVal === '---' || nextVal === '***') {
          const cur = blocksRef.current;
          const idx = cur.findIndex((b) => b.id === block.id);
          if (idx !== -1) {
            const nextPara: LiveBlock = { id: newLiveId(), type: 'paragraph', text: '' };
            const next = [
              ...cur.slice(0, idx),
              { ...block, type: 'divider' as const, text: '' },
              nextPara,
              ...cur.slice(idx + 1),
            ];
            commitBlocks(next, true);
            setActiveBlockId(nextPara.id);
            return;
          }
        }
        if (nextVal === '$$') {
          updateBlock(block.id, { type: 'math', text: '' }, true);
          return;
        }
        if (nextVal === '```') {
          updateBlock(block.id, { type: 'code', meta: 'python', text: '' }, true);
          return;
        }
      }
      updateBlock(block.id, { text: nextVal }, false);
    };

    const handleTextBlockKeyDown = (
      e: React.KeyboardEvent<HTMLTextAreaElement>,
      block: LiveBlock,
      idx: number
    ) => {
      // Inline slash command keyboard control
      if (slashQuery !== null && filteredSlashOptions.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSlashSelectedIdx((prev) => (prev + 1) % filteredSlashOptions.length);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSlashSelectedIdx(
            (prev) => (prev - 1 + filteredSlashOptions.length) % filteredSlashOptions.length
          );
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          const chosen = filteredSlashOptions[slashSelectedIdx] || filteredSlashOptions[0];
          if (chosen) {
            const transformed = chosen.apply(block);
            pendingCursorPosRef.current = transformed.text.length;
            updateBlock(block.id, transformed, true);
          }
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          updateBlock(block.id, { text: '' }, false);
          return;
        }
      }

      const el = e.currentTarget;
      const selStart = el.selectionStart ?? 0;
      const selEnd = el.selectionEnd ?? 0;
      const isCollapsed = selStart === selEnd;

      // Enter splits text block naturally (Shift+Enter inserts soft newline inside block)
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (
          block.text.trim() === '' &&
          (block.type === 'todo' ||
            block.type === 'bullet' ||
            block.type === 'numbered' ||
            block.type === 'quote')
        ) {
          updateBlock(block.id, { type: 'paragraph', checked: undefined }, true);
          return;
        }
        const before = block.text.slice(0, selStart);
        const after = block.text.slice(selEnd);
        const nextType: LiveBlockType =
          block.type === 'todo' || block.type === 'bullet' || block.type === 'numbered'
            ? block.type
            : 'paragraph';
        const fresh: LiveBlock = {
          id: newLiveId(),
          type: nextType,
          text: after,
          ...(nextType === 'todo' ? { checked: false } : {}),
        };
        const cur = blocksRef.current;
        const next = [
          ...cur.slice(0, idx),
          { ...block, text: before },
          fresh,
          ...cur.slice(idx + 1),
        ];
        pendingCursorPosRef.current = 0;
        commitBlocks(next, true);
        setActiveBlockId(fresh.id);
        return;
      }

      // Backspace at position 0: unwrap styled block to paragraph or merge with previous text block
      if (e.key === 'Backspace' && isCollapsed && selStart === 0) {
        if (block.type !== 'paragraph') {
          e.preventDefault();
          pendingCursorPosRef.current = 0;
          updateBlock(block.id, { type: 'paragraph', checked: undefined }, true);
          return;
        }
        if (idx > 0) {
          const cur = blocksRef.current;
          const prev = cur[idx - 1];
          if (TEXT_EDITABLE_TYPES.has(prev.type)) {
            e.preventDefault();
            const joinPos = prev.text.length;
            const merged: LiveBlock = { ...prev, text: prev.text + block.text };
            const next = [...cur.slice(0, idx - 1), merged, ...cur.slice(idx + 1)];
            pendingCursorPosRef.current = joinPos;
            commitBlocks(next, true);
            setActiveBlockId(prev.id);
            return;
          }
          if (block.text === '') {
            e.preventDefault();
            deleteBlock(block.id);
            return;
          }
        }
      }

      // ArrowUp on first line moves to previous block
      if (e.key === 'ArrowUp' && isCollapsed && idx > 0) {
        const beforeCursor = block.text.slice(0, selStart);
        if (!beforeCursor.includes('\n')) {
          e.preventDefault();
          const prev = blocksRef.current[idx - 1];
          pendingCursorPosRef.current = prev.text.length;
          setActiveBlockId(prev.id);
          return;
        }
      }

      // ArrowDown on last line moves to next block
      if (e.key === 'ArrowDown' && isCollapsed && idx < blocksRef.current.length - 1) {
        const afterCursor = block.text.slice(selEnd);
        if (!afterCursor.includes('\n')) {
          e.preventDefault();
          const nxt = blocksRef.current[idx + 1];
          pendingCursorPosRef.current = 0;
          setActiveBlockId(nxt.id);
          return;
        }
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setActiveBlockId(null);
      }
    };

    const handleSelectionUpdate = (el: HTMLTextAreaElement) => {
      setSelectionBarVisible(el.selectionEnd > el.selectionStart);
    };

    const activeSuggestions = useMemo<InlineSuggestionChip[]>(() => {
      if (!activeBlock || !['paragraph', 'todo', 'bullet', 'numbered'].includes(activeBlock.type)) {
        return [];
      }
      return getSmartInlineSuggestions(activeBlock.text, allFiles, file.id);
    }, [activeBlock, allFiles, file.id]);

    const widthClass = file.fullWidth
      ? 'max-w-none'
      : readerPrefs.maxWidth === 'compact'
        ? 'max-w-2xl'
        : readerPrefs.maxWidth === 'wide'
          ? 'max-w-5xl'
          : 'max-w-3xl';

    let numberedSeq = 0;

    return (
      <div
        onClick={() => {
          setActiveBlockId(null);
          setMenuBlockId(null);
        }}
        className="w-full min-h-full safe-pb-editor-kb cursor-text"
        style={{
          fontSize: `${readerPrefs.fontSize}px`,
          paddingLeft: 'var(--layout-pad)',
          paddingRight: 'var(--layout-pad)',
        }}
      >
        <div
          className={`mx-auto ${widthClass} w-full min-w-0 sm:pl-9 ${
            readerPrefs.serifMode ? 'font-serif-reading' : ''
          }`}
        >
          <div onClick={(e) => e.stopPropagation()}>
            <NotionPageHeader
              file={file}
              folder={folder}
              allFiles={allFiles}
              theme={theme}
              onUpdateMeta={onUpdatePageMeta}
              onAddProperty={onAddPageProperty}
              onUpdateProperty={onUpdatePageProperty}
              onDeleteProperty={onDeletePageProperty}
              onToggleStar={onToggleStar}
              onDuplicate={onDuplicate}
              onFolderClick={onOpenExplorer}
              onSelectFile={onSelectFile}
              onCreateSubPage={onCreateSubPage}
            />
          </div>

          {/* Notion-like Live Document Canvas */}
          <div className="space-y-1.5">
            {blocks.map((block, idx) => {
              if (block.type === 'numbered') numberedSeq++;
              else numberedSeq = 0;

              const isActive = activeBlockId === block.id && !file.locked;
              const isMenuOpen = menuBlockId === block.id;
              const isDropTarget = dragOverBlockId === block.id && dragBlockId !== block.id;

              const renderBlockContent = () => {
                // Active Visual Builders for Rich Blocks
                if (isActive && block.type === 'math') {
                  return (
                    <MathVisualBuilder
                      latex={block.text}
                      onChange={(v) => updateBlock(block.id, { text: v })}
                      onDone={() => setActiveBlockId(null)}
                    />
                  );
                }

                if (isActive && block.type === 'mermaid') {
                  return (
                    <MermaidVisualBuilder
                      code={block.text}
                      theme={theme}
                      onChange={(v) => updateBlock(block.id, { text: v })}
                      onDone={() => setActiveBlockId(null)}
                    />
                  );
                }

                if (isActive && (block.type === 'plot' || block.type === 'chart')) {
                  return (
                    <GraphVisualBuilder
                      mode={block.type}
                      code={block.text}
                      onChange={(v) => updateBlock(block.id, { text: v })}
                      onDone={() => setActiveBlockId(null)}
                    />
                  );
                }

                if (isActive && block.type === 'table') {
                  return (
                    <TableVisualBuilder
                      rawTable={block.text}
                      onChange={(v) => updateBlock(block.id, { text: v })}
                      onDone={() => setActiveBlockId(null)}
                    />
                  );
                }

                if (isActive && block.type === 'callout') {
                  const style = CALLOUT_STYLES[block.meta || 'NOTE'] || CALLOUT_STYLES.NOTE;
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={`rounded-2xl border p-3.5 space-y-2.5 ${style.border} ${style.bg}`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1 flex-wrap">
                          {CALLOUT_KINDS.map((k) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => updateBlock(block.id, { meta: k }, true)}
                              className={`px-2.5 h-6 rounded-full text-[10px] font-bold transition-colors ${
                                (block.meta || 'NOTE') === k
                                  ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                                  : 'bg-white/80 dark:bg-[#0B0D10]/70 text-[#475569] dark:text-[#94A3B8]'
                              }`}
                            >
                              {k}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveBlockId(null)}
                          className="px-2.5 h-6 rounded-full text-[11px] font-semibold bg-[#1D4ED8] text-white"
                        >
                          Done
                        </button>
                      </div>
                      <AutoGrowTextarea
                        ref={activeInputRef}
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        placeholder="Write callout content..."
                        minRows={2}
                        className="w-full p-2.5 rounded-xl bg-white/85 dark:bg-[#0B0D10]/85 text-sm leading-relaxed focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]"
                      />
                    </div>
                  );
                }

                if (isActive && block.type === 'toggle') {
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-2xl border border-[#1D4ED8]/35 bg-[#F8FAFC] dark:bg-[#13161B] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                          Toggle Section
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveBlockId(null)}
                          className="px-2.5 h-6 rounded-full text-[11px] font-semibold bg-[#1D4ED8] text-white"
                        >
                          Done
                        </button>
                      </div>
                      <AutoGrowTextarea
                        value={block.meta || ''}
                        onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                        placeholder="Toggle summary title..."
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-sm font-semibold focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <AutoGrowTextarea
                        ref={activeInputRef}
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        placeholder="Hidden details inside toggle..."
                        minRows={2}
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-sm leading-relaxed focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  );
                }

                if (isActive && block.type === 'columns') {
                  const cols = block.text.split(/^\|\|\|$/m);
                  const updateCol = (cIdx: number, val: string) => {
                    const next = cols.map((c, i) => (i === cIdx ? val : c));
                    updateBlock(block.id, { text: next.join('\n|||\n') });
                  };
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-2xl border border-[#1D4ED8]/35 bg-[#F8FAFC] dark:bg-[#13161B] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                          Columns ({cols.length})
                        </span>
                        <div className="flex items-center gap-1.5">
                          {cols.length < 3 && (
                            <button
                              type="button"
                              onClick={() => updateBlock(block.id, { text: `${block.text}\n|||\nNew column` }, true)}
                              className="px-2.5 h-6 rounded-full text-[11px] border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#1A1F27]"
                            >
                              + Column
                            </button>
                          )}
                          {cols.length > 2 && (
                            <button
                              type="button"
                              onClick={() => updateBlock(block.id, { text: cols.slice(0, -1).join('\n|||\n') }, true)}
                              className="px-2.5 h-6 rounded-full text-[11px] border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#1A1F27]"
                            >
                              - Column
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setActiveBlockId(null)}
                            className="px-2.5 h-6 rounded-full text-[11px] font-semibold bg-[#1D4ED8] text-white"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                      <div className={`grid gap-2.5 ${cols.length >= 3 ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}>
                        {cols.map((col, ci) => (
                          <AutoGrowTextarea
                            key={ci}
                            ref={ci === 0 ? activeInputRef : undefined}
                            value={col.trim()}
                            onChange={(e) => updateCol(ci, e.target.value)}
                            placeholder={`Column ${ci + 1} content...`}
                            minRows={3}
                            className="w-full p-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-sm leading-relaxed focus:outline-none focus:border-[#1D4ED8]"
                          />
                        ))}
                      </div>
                    </div>
                  );
                }

                if (isActive && block.type === 'bookmark') {
                  const kv = parseKvBlock(block.text);
                  const setField = (k: string, v: string) => {
                    const merged = { ...kv, [k]: v };
                    const out = ['title', 'url', 'desc']
                      .filter((key) => merged[key] !== undefined)
                      .map((key) => `${key}: ${merged[key]}`)
                      .join('\n');
                    updateBlock(block.id, { text: out });
                  };
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-2xl border border-[#1D4ED8]/35 bg-[#F8FAFC] dark:bg-[#13161B] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                          Web Bookmark Card
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveBlockId(null)}
                          className="px-2.5 h-6 rounded-full text-[11px] font-semibold bg-[#1D4ED8] text-white"
                        >
                          Done
                        </button>
                      </div>
                      <input
                        type="text"
                        value={kv.title || ''}
                        onChange={(e) => setField('title', e.target.value)}
                        placeholder="Bookmark title"
                        className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-sm font-semibold focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <input
                        type="url"
                        value={kv.url || ''}
                        onChange={(e) => setField('url', e.target.value)}
                        placeholder="https://example.com"
                        className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-mono focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <AutoGrowTextarea
                        ref={activeInputRef}
                        value={kv.desc || ''}
                        onChange={(e) => setField('desc', e.target.value)}
                        placeholder="Short description..."
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  );
                }

                if (isActive && block.type === 'progress') {
                  const pct = Math.max(0, Math.min(100, Number(block.meta) || 0));
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-2xl border border-[#1D4ED8]/35 bg-[#F8FAFC] dark:bg-[#13161B] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                          Progress Meter ({pct}%)
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveBlockId(null)}
                          className="px-2.5 h-6 rounded-full text-[11px] font-semibold bg-[#1D4ED8] text-white"
                        >
                          Done
                        </button>
                      </div>
                      <input
                        type="text"
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        placeholder="Label (e.g. Exam Syllabus)"
                        className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-sm focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={pct}
                        onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                        className="w-full accent-[#1D4ED8]"
                      />
                    </div>
                  );
                }

                if (isActive && block.type === 'image') {
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-2xl border border-[#1D4ED8]/35 bg-[#F8FAFC] dark:bg-[#13161B] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                          Image Block
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveBlockId(null)}
                          className="px-2.5 h-6 rounded-full text-[11px] font-semibold bg-[#1D4ED8] text-white"
                        >
                          Done
                        </button>
                      </div>
                      <input
                        type="text"
                        value={block.meta || ''}
                        onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                        placeholder="Caption / alt text"
                        className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <input
                        type="text"
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        placeholder="https://... or foliomd-media://..."
                        className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-mono focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  );
                }

                if (isActive && block.type === 'code') {
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-2xl border border-[#1D4ED8]/35 bg-[#F8FAFC] dark:bg-[#11151C] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <select
                          value={block.meta || 'python'}
                          onChange={(e) => updateBlock(block.id, { meta: e.target.value }, true)}
                          className="h-7 px-2.5 rounded-lg border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-mono"
                        >
                          {[...CODE_LANGUAGES, 'csv', 'tree', 'html-preview', 'flashcard'].map((lang) => (
                            <option key={lang} value={lang}>
                              {lang}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setActiveBlockId(null)}
                          className="px-2.5 h-7 rounded-full text-[11px] font-semibold bg-[#1D4ED8] text-white"
                        >
                          Done
                        </button>
                      </div>
                      <AutoGrowTextarea
                        ref={activeInputRef}
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        spellCheck={false}
                        minRows={3}
                        className="w-full p-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] font-mono text-xs leading-relaxed focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  );
                }

                if (isActive && block.type === 'flashcard') {
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-2xl border border-[#1D4ED8]/35 bg-[#F8FAFC] dark:bg-[#11151C] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                          Active Recall Flashcard
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveBlockId(null)}
                          className="px-2.5 h-6 rounded-full text-[11px] font-semibold bg-[#1D4ED8] text-white"
                        >
                          Done
                        </button>
                      </div>
                      <AutoGrowTextarea
                        ref={activeInputRef}
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        placeholder="Question / Term (Front)..."
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-sm font-medium focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <AutoGrowTextarea
                        value={block.meta || ''}
                        onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                        placeholder="Answer / Definition (Back)..."
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-sm focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  );
                }

                if (isActive && block.type === 'footnoteDef') {
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-xl border border-[#1D4ED8]/35 bg-[#F8FAFC] dark:bg-[#13161B] p-2.5 flex items-start gap-2"
                    >
                      <input
                        type="text"
                        value={block.meta || '1'}
                        onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                        className="w-12 h-8 px-2 rounded-lg border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] font-mono text-xs text-center"
                      />
                      <AutoGrowTextarea
                        ref={activeInputRef}
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        placeholder="Footnote text..."
                        className="flex-1 bg-transparent text-xs leading-relaxed py-1.5 focus:outline-none"
                      />
                    </div>
                  );
                }

                if (isActive && (block.type === 'raw' || block.type === 'embed' || block.type === 'mediaEmbed')) {
                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-2xl border border-[#1D4ED8]/35 bg-[#F8FAFC] dark:bg-[#11151C] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[#64748B] uppercase">
                          {block.type === 'embed'
                            ? 'Embedded Page / Media'
                            : block.type === 'mediaEmbed'
                              ? `Media Embed (${block.meta || 'web'})`
                              : 'Raw Block'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveBlockId(null)}
                          className="px-2.5 h-6 rounded-full text-[11px] font-semibold bg-[#1D4ED8] text-white"
                        >
                          Done
                        </button>
                      </div>
                      <AutoGrowTextarea
                        ref={activeInputRef}
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        spellCheck={false}
                        minRows={2}
                        className="w-full p-2 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] font-mono text-xs leading-relaxed focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  );
                }

                // Active Inline Text Blocks (Full-Content AutoGrowTextarea — 100% visible!)
                if (isActive && TEXT_EDITABLE_TYPES.has(block.type)) {
                  const textStyle =
                    block.type === 'h1'
                      ? 'font-display text-[1.9em] font-bold tracking-tight leading-tight'
                      : block.type === 'h2'
                        ? 'font-display text-[1.45em] font-bold tracking-tight leading-snug'
                        : block.type === 'h3'
                          ? 'font-display text-[1.2em] font-semibold leading-snug'
                          : block.type === 'h4'
                            ? 'text-[1.06em] font-semibold leading-snug'
                            : block.type === 'h5' || block.type === 'h6'
                              ? 'text-[0.95em] font-semibold uppercase tracking-wide text-[#475569] dark:text-[#94A3B8]'
                              : block.type === 'quote'
                                ? 'italic text-[#475569] dark:text-[#94A3B8] pl-3.5 border-l-3 border-[#1D4ED8] dark:border-[#3B82F6] leading-relaxed'
                                : 'leading-relaxed';

                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="relative rounded-xl bg-[#1D4ED8]/[0.03] dark:bg-[#3B82F6]/[0.06] ring-1 ring-[#1D4ED8]/25 dark:ring-[#3B82F6]/30 px-2.5 py-1.5"
                    >
                      {/* Floating Selection Formatting Bubble */}
                      {selectionBarVisible && (
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          className="absolute -top-10 left-1 z-30 flex items-center gap-0.5 p-1 rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-lg"
                        >
                          <button
                            type="button"
                            onClick={() => applyInlineWrap('**', '**', 'bold')}
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                            title="Bold"
                          >
                            <Bold className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => applyInlineWrap('*', '*', 'italic')}
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                            title="Italic"
                          >
                            <Italic className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => applyInlineWrap('~~', '~~', 'strike')}
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                            title="Strikethrough"
                          >
                            <Strikethrough className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => applyInlineWrap('`', '`', 'code')}
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                            title="Inline Code"
                          >
                            <Code className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => applyInlineWrap('==', '==', 'highlight')}
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                            title="Highlight"
                          >
                            <Highlighter className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => applyInlineWrap('$', '$', 'x^2')}
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                            title="Inline Math"
                          >
                            <Sigma className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => applyInlineWrap('[[', ']]', 'Note')}
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                            title="Wikilink"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <div className="flex items-start gap-2.5">
                        {block.type === 'todo' && (
                          <div className="pt-1 shrink-0">
                            <CustomCheckbox
                              checked={!!block.checked}
                              onChange={(checked) => updateBlock(block.id, { checked }, true)}
                            />
                          </div>
                        )}
                        {block.type === 'bullet' && (
                          <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA] shrink-0" />
                        )}
                        {block.type === 'numbered' && (
                          <span className="text-xs font-mono font-semibold text-[#64748B] pt-1.5 shrink-0">
                            {numberedSeq}.
                          </span>
                        )}
                        <AutoGrowTextarea
                          ref={activeInputRef}
                          value={block.text}
                          onChange={(e) => handleTextBlockChange(block, e.target.value)}
                          onKeyDown={(e) => handleTextBlockKeyDown(e, block, idx)}
                          onSelect={(e) => handleSelectionUpdate(e.currentTarget)}
                          placeholder={
                            block.type === 'h1'
                              ? 'Heading 1'
                              : block.type === 'h2'
                                ? 'Heading 2'
                                : block.type === 'h3'
                                  ? 'Heading 3'
                                  : block.type === 'todo'
                                    ? 'To-do item...'
                                    : block.type === 'quote'
                                      ? 'Write a quote...'
                                      : "Type '/' for commands, or start writing..."
                          }
                          className={`flex-1 bg-transparent text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] focus:outline-none ${textStyle} ${
                            block.type === 'todo' && block.checked ? 'line-through text-[#64748B]' : ''
                          }`}
                        />
                      </div>

                      {/* Inline Notion `/` Slash Command Menu */}
                      {slashQuery !== null && (
                        <div className="mt-2 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-xl p-1.5 max-h-72 overflow-y-auto z-30">
                          <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                            Turn into / Insert Block
                          </div>
                          {filteredSlashOptions.length === 0 ? (
                            <div className="px-3 py-2 text-xs text-[#64748B]">No matching blocks.</div>
                          ) : (
                            filteredSlashOptions.map((opt, optIdx) => (
                              <button
                                key={opt.id}
                                type="button"
                                onMouseEnter={() => setSlashSelectedIdx(optIdx)}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  const transformed = opt.apply(block);
                                  pendingCursorPosRef.current = transformed.text.length;
                                  updateBlock(block.id, transformed, true);
                                }}
                                className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-colors ${
                                  optIdx === slashSelectedIdx
                                    ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:bg-[#3B82F6]/20 dark:text-[#60A5FA]'
                                    : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#0F172A] dark:text-[#F1F5F9]'
                                }`}
                              >
                                <span className="w-7 h-7 rounded-lg border border-[#E2E8F0] dark:border-[#232832] bg-[#F8FAFC] dark:bg-[#0B0D10] inline-flex items-center justify-center text-[11px] font-bold shrink-0">
                                  {opt.badge}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-semibold truncate">{opt.label}</div>
                                  <div className="text-[11px] text-[#64748B] truncate">{opt.desc}</div>
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      )}

                      {/* Live inline math preview when typing $...$ */}
                      {/\$(?!\$)[^$\n]+\$/.test(block.text) && (
                        <div className="mt-1.5 pt-1.5 border-t border-[#E2E8F0]/70 dark:border-[#232832]/70 text-xs text-[#334155] dark:text-[#CBD5E1]">
                          {renderInlineRich(block.text, inlineCtx)}
                        </div>
                      )}

                      {/* Context-aware Smart Suggestion Chips */}
                      {slashQuery === null && activeSuggestions.length > 0 && (
                        <div className="mt-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-[#E2E8F0]/70 dark:border-[#232832]/70">
                          <Sparkles className="w-3 h-3 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
                          {activeSuggestions.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                if (s.kind === 'wikilink' && s.noteTitle) {
                                  const replaced = block.text.replace(/\[\[[^\]]*$/, `[[${s.noteTitle}]] `);
                                  updateBlock(
                                    block.id,
                                    {
                                      text:
                                        replaced === block.text
                                          ? `${block.text} [[${s.noteTitle}]] `
                                          : replaced,
                                    },
                                    true
                                  );
                                } else if (s.markdown) {
                                  insertBlocksAfter(block.id, s.markdown);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 h-6 rounded-full text-[11px] font-medium bg-white dark:bg-[#1A1F27] border border-[#CBD5E1] dark:border-[#333B48] text-[#334155] dark:text-[#E2E8F0] hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] shrink-0 transition-colors"
                            >
                              <span className="text-[#1D4ED8] dark:text-[#60A5FA] font-bold">{s.badge}</span>
                              <span>{s.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                // Rendered Live Preview Block (Notion-grade full visual fidelity!)
                const activateBlock = (e: React.MouseEvent) => {
                  e.stopPropagation();
                  if (file.locked) return;
                  setMenuBlockId(null);
                  setActiveBlockId(block.id);
                };

                return (
                  <div
                    onClick={activateBlock}
                    className={`rounded-xl px-1.5 py-1 transition-colors ${
                      file.locked
                        ? ''
                        : 'cursor-text hover:bg-[#F8FAFC] dark:hover:bg-[#13161B]/60'
                    }`}
                  >
                    {block.type === 'h1' && (
                      <h1
                        id={slugifyHeading(block.text)}
                        className="font-display text-[1.9em] font-bold tracking-tight leading-tight text-[#0F172A] dark:text-[#F8FAFC] pt-2 pb-0.5 break-words"
                      >
                        {block.text ? (
                          renderInlineRich(block.text, inlineCtx)
                        ) : (
                          <span className="text-[#94A3B8]/70">Heading 1</span>
                        )}
                      </h1>
                    )}
                    {block.type === 'h2' && (
                      <h2
                        id={slugifyHeading(block.text)}
                        className="font-display text-[1.45em] font-bold tracking-tight leading-snug text-[#0F172A] dark:text-[#F8FAFC] pt-2 pb-0.5 break-words"
                      >
                        {block.text ? (
                          renderInlineRich(block.text, inlineCtx)
                        ) : (
                          <span className="text-[#94A3B8]/70">Heading 2</span>
                        )}
                      </h2>
                    )}
                    {block.type === 'h3' && (
                      <h3
                        id={slugifyHeading(block.text)}
                        className="font-display text-[1.2em] font-semibold leading-snug text-[#0F172A] dark:text-[#F8FAFC] pt-1.5 break-words"
                      >
                        {block.text ? (
                          renderInlineRich(block.text, inlineCtx)
                        ) : (
                          <span className="text-[#94A3B8]/70">Heading 3</span>
                        )}
                      </h3>
                    )}
                    {block.type === 'h4' && (
                      <h4
                        id={slugifyHeading(block.text)}
                        className="text-[1.06em] font-semibold leading-snug text-[#0F172A] dark:text-[#F8FAFC] pt-1 break-words"
                      >
                        {renderInlineRich(block.text || 'Heading 4', inlineCtx)}
                      </h4>
                    )}
                    {(block.type === 'h5' || block.type === 'h6') && (
                      <h5
                        id={slugifyHeading(block.text)}
                        className="text-[0.92em] font-semibold uppercase tracking-wide text-[#475569] dark:text-[#94A3B8] pt-1 break-words"
                      >
                        {renderInlineRich(block.text || 'Subheading', inlineCtx)}
                      </h5>
                    )}
                    {block.type === 'paragraph' && (
                      <p className="leading-[1.7] text-[#1E293B] dark:text-[#E2E8F0] whitespace-pre-wrap break-words min-h-[1.6em]">
                        {block.text ? (
                          renderInlineRich(block.text, inlineCtx)
                        ) : (
                          <span className="text-[#94A3B8]/55 select-none">
                            {idx === blocks.length - 1
                              ? "Click to write, or type '/' for commands..."
                              : '\u00A0'}
                          </span>
                        )}
                      </p>
                    )}
                    {block.type === 'todo' && (
                      <div className="flex items-start gap-2.5">
                        <div onClick={(e) => e.stopPropagation()} className="pt-0.5 shrink-0">
                          <CustomCheckbox
                            checked={!!block.checked}
                            onChange={(checked) => {
                              if (!file.locked) updateBlock(block.id, { checked }, true);
                            }}
                          />
                        </div>
                        <span
                          className={`flex-1 leading-[1.65] whitespace-pre-wrap break-words ${
                            block.checked
                              ? 'line-through text-[#64748B]'
                              : 'text-[#1E293B] dark:text-[#E2E8F0]'
                          }`}
                        >
                          {block.text ? (
                            renderInlineRich(block.text, inlineCtx)
                          ) : (
                            <span className="text-[#94A3B8]/65">To-do item</span>
                          )}
                        </span>
                      </div>
                    )}
                    {block.type === 'bullet' && (
                      <div className="flex items-start gap-2.5 pl-1">
                        <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA] shrink-0" />
                        <span className="flex-1 leading-[1.65] text-[#1E293B] dark:text-[#E2E8F0] whitespace-pre-wrap break-words">
                          {renderInlineRich(block.text, inlineCtx)}
                        </span>
                      </div>
                    )}
                    {block.type === 'numbered' && (
                      <div className="flex items-start gap-2.5 pl-1">
                        <span className="text-xs font-mono font-semibold text-[#64748B] pt-1 shrink-0">
                          {numberedSeq}.
                        </span>
                        <span className="flex-1 leading-[1.65] text-[#1E293B] dark:text-[#E2E8F0] whitespace-pre-wrap break-words">
                          {renderInlineRich(block.text, inlineCtx)}
                        </span>
                      </div>
                    )}
                    {block.type === 'quote' && (
                      <blockquote className="pl-3.5 py-0.5 border-l-3 border-[#1D4ED8] dark:border-[#3B82F6] italic text-[#475569] dark:text-[#94A3B8] whitespace-pre-wrap break-words">
                        {renderInlineRich(block.text, inlineCtx)}
                      </blockquote>
                    )}
                    {block.type === 'callout' && (() => {
                      const style = CALLOUT_STYLES[block.meta || 'NOTE'] || CALLOUT_STYLES.NOTE;
                      return (
                        <div className={`rounded-2xl border p-3.5 ${style.border} ${style.bg}`}>
                          <div className={`text-[11px] font-bold uppercase tracking-wider mb-1 ${style.label}`}>
                            {block.meta || 'NOTE'}
                          </div>
                          <div className="text-sm leading-relaxed text-[#1E293B] dark:text-[#E2E8F0] whitespace-pre-wrap break-words">
                            {renderInlineRich(block.text, inlineCtx)}
                          </div>
                        </div>
                      );
                    })()}
                    {block.type === 'toggle' && (() => {
                      const isOpen = openToggles[block.id] ?? true;
                      return (
                        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8FAFC] dark:bg-[#13161B] overflow-hidden">
                          <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenToggles((prev) => ({ ...prev, [block.id]: !isOpen }));
                              }}
                              className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] text-left flex-1 min-w-0"
                            >
                              {isOpen ? (
                                <ChevronDown className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
                              )}
                              <span className="break-words">
                                {renderInlineRich(block.meta || 'Toggle section', inlineCtx)}
                              </span>
                            </button>
                            {!file.locked && (
                              <button
                                type="button"
                                onClick={activateBlock}
                                className="px-2 py-0.5 rounded-full text-[11px] text-[#64748B] hover:text-[#1D4ED8] hover:bg-[#1D4ED8]/10 shrink-0"
                              >
                                Edit
                              </button>
                            )}
                          </div>
                          {isOpen && (
                            <div className="px-4 pb-3 pt-1 text-sm leading-relaxed text-[#334155] dark:text-[#CBD5E1] whitespace-pre-wrap break-words border-t border-[#E2E8F0]/60 dark:border-[#232832]/60">
                              {renderInlineRich(block.text, inlineCtx)}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    {block.type === 'columns' && (() => {
                      const cols = block.text.split(/^\|\|\|$/m);
                      return (
                        <div
                          className={`grid gap-3 ${
                            cols.length >= 3 ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'
                          }`}
                        >
                          {cols.map((col, ci) => (
                            <div
                              key={ci}
                              className="p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8FAFC]/70 dark:bg-[#13161B]/70 text-sm leading-relaxed text-[#1E293B] dark:text-[#E2E8F0] whitespace-pre-wrap break-words"
                            >
                              {renderInlineRich(col.trim(), inlineCtx)}
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                    {block.type === 'bookmark' && (() => {
                      const kv = parseKvBlock(block.text);
                      const safeUrl = kv.url ? sanitizeExternalUrl(kv.url) : null;
                      let domain = '';
                      if (safeUrl) {
                        try {
                          domain = new URL(safeUrl).hostname.replace(/^www\./, '');
                        } catch {
                          domain = '';
                        }
                      }
                      return (
                        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8FAFC] dark:bg-[#13161B] p-3.5 flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] break-words">
                              {kv.title || domain || 'Web Bookmark'}
                            </div>
                            {kv.desc && (
                              <div className="text-xs text-[#64748B] dark:text-[#94A3B8] break-words">
                                {kv.desc}
                              </div>
                            )}
                            {safeUrl && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void openSafeExternalUrl(safeUrl);
                                }}
                                className="inline-flex items-center gap-1 text-[11px] text-[#1D4ED8] dark:text-[#60A5FA] hover:underline break-all"
                              >
                                <Globe className="w-3 h-3 shrink-0" />
                                <span>{domain || safeUrl}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                    {block.type === 'progress' && (() => {
                      const pct = Math.max(0, Math.min(100, Number(block.meta) || 0));
                      return (
                        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8FAFC] dark:bg-[#13161B] p-3.5 space-y-2">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-[#0F172A] dark:text-[#F1F5F9]">{block.text || 'Progress'}</span>
                            <span className="font-mono text-[#1D4ED8] dark:text-[#60A5FA]">{pct}%</span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-[#E2E8F0] dark:bg-[#232832] overflow-hidden">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] transition-all duration-200"
                            />
                          </div>
                        </div>
                      );
                    })()}
                    {block.type === 'synced' && (
                      <div onClick={(e) => e.stopPropagation()}>
                        <SyncedBlockWidget
                          syncId={block.text}
                          syncedBlock={
                            Object.prototype.hasOwnProperty.call(syncedBlocks, block.text)
                              ? syncedBlocks[block.text]
                              : undefined
                          }
                          onUpdateSyncedBlock={
                            file.locked
                              ? undefined
                              : (id, content, title) => onUpdateSyncedBlock?.(id, content, title)
                          }
                        />
                      </div>
                    )}
                    {block.type === 'database' && (() => {
                      const db = databases.find((d) => d.id === block.text);
                      if (!db) {
                        return (
                          <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-[#333B48] p-3 text-xs text-[#64748B] flex items-center gap-2">
                            <Database className="w-4 h-4" />
                            <span>Inline database "{block.text}" not found.</span>
                          </div>
                        );
                      }
                      return (
                        <div onClick={(e) => e.stopPropagation()}>
                          <InlineDatabaseWidget
                            databaseId={db.id}
                            databases={databases}
                            onUpdateCell={file.locked ? undefined : onUpdateDatabaseCell}
                            onAddRow={file.locked ? undefined : onAddDatabaseRowSimple}
                            onOpenDatabases={onOpenDatabases ? () => onOpenDatabases(db.id) : undefined}
                          />
                        </div>
                      );
                    })()}
                    {block.type === 'mediaEmbed' && (
                      <div onClick={(e) => e.stopPropagation()} className="space-y-1">
                        <RichMediaEmbedWidget
                          kind={block.meta || 'web'}
                          src={block.text}
                          mediaAssets={mediaAssets}
                        />
                      </div>
                    )}
                    {block.type === 'image' && (() => {
                      let resolved: string | null = null;
                      if (block.text.startsWith('foliomd-media://')) {
                        const asset = resolveMediaAssetSafe(
                          mediaAssets,
                          block.text.replace('foliomd-media://', '')
                        );
                        resolved = asset?.dataUrl ?? null;
                      } else {
                        resolved = sanitizeMediaUrl(block.text);
                      }
                      if (!resolved) {
                        return (
                          <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-[#333B48] p-4 text-xs text-[#64748B] flex items-center gap-2">
                            <ImageOff className="w-4 h-4" />
                            <span>Image unavailable ({block.meta || block.text})</span>
                          </div>
                        );
                      }
                      const safeSrc = resolved;
                      return (
                        <figure className="my-1 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8FAFC] dark:bg-[#13161B] overflow-hidden">
                          <div className="relative group/img">
                            <img
                              src={safeSrc}
                              alt={block.meta || 'Image'}
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightbox({ src: safeSrc, alt: block.meta || 'Image' });
                              }}
                              className="w-full max-h-[520px] object-contain mx-auto cursor-zoom-in"
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightbox({ src: safeSrc, alt: block.meta || 'Image' });
                              }}
                              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/55 text-white inline-flex items-center justify-center opacity-0 group-hover/img:opacity-100 transition-opacity"
                              title="Zoom image"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {block.meta && (
                            <figcaption className="px-3 py-2 text-xs text-center text-[#64748B] border-t border-[#E2E8F0]/70 dark:border-[#232832]/70">
                              {block.meta}
                            </figcaption>
                          )}
                        </figure>
                      );
                    })()}
                    {block.type === 'embed' && (() => {
                      const targetKey = block.text.split('#')[0].trim().toLowerCase();
                      const linkedFile = allFiles.find(
                        (f) =>
                          stripExtension(f.name).toLowerCase() === targetKey ||
                          f.name.toLowerCase() === targetKey
                      );
                      return (
                        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8FAFC] dark:bg-[#13161B] p-3.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onWikilinkClick(
                                  block.text.split('#')[0].trim(),
                                  block.text.split('#')[1]?.trim()
                                );
                              }}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>{linkedFile ? stripExtension(linkedFile.name) : block.text}</span>
                            </button>
                            <span className="text-[10px] font-mono uppercase text-[#64748B]">Embed</span>
                          </div>
                          {linkedFile && (
                            <p className="text-xs text-[#475569] dark:text-[#94A3B8] line-clamp-4 whitespace-pre-wrap">
                              {linkedFile.content.replace(/^---[\s\S]*?---\s*/, '').slice(0, 320)}
                            </p>
                          )}
                        </div>
                      );
                    })()}
                    {block.type === 'toc' && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8FAFC] dark:bg-[#13161B] p-3.5 space-y-1.5"
                      >
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                          Table of Contents
                        </div>
                        {tocHeadings.length === 0 ? (
                          <div className="text-xs text-[#94A3B8]">Add headings to populate the outline.</div>
                        ) : (
                          <div className="space-y-1">
                            {tocHeadings.map((h, hi) => (
                              <button
                                key={`${h.id}-${hi}`}
                                type="button"
                                onClick={() => {
                                  document
                                    .getElementById(h.id)
                                    ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                }}
                                style={{ paddingLeft: `${(h.level - 1) * 12}px` }}
                                className="block text-left text-xs text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
                              >
                                {h.text}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {block.type === 'math' && (
                      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8FAFC] dark:bg-[#13161B] px-3 py-3 overflow-x-auto text-center">
                        <div
                          dangerouslySetInnerHTML={{ __html: safeRenderKatex(block.text, true) }}
                        />
                      </div>
                    )}
                    {block.type === 'mermaid' && (
                      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] p-2 overflow-hidden">
                        <MermaidBlock code={block.text} theme={theme} />
                      </div>
                    )}
                    {(block.type === 'plot' || block.type === 'chart') && (
                      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] p-2 overflow-hidden">
                        <MathPlotBlock code={block.text} mode={block.type} />
                      </div>
                    )}
                    {block.type === 'table' && (() => {
                      const grid = parseTableGrid(block.text);
                      return (
                        <div className="table-scroll-container rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10]">
                          <table className="folio-readable-table text-xs">
                            <thead>
                              <tr className="bg-[#F8FAFC] dark:bg-[#13161B]">
                                {grid[0]?.map((h, hi) => (
                                  <th
                                    key={hi}
                                    className="px-3.5 py-2.5 text-left font-semibold text-[#0F172A] dark:text-[#F1F5F9] border-b border-[#E2E8F0] dark:border-[#232832]"
                                  >
                                    {renderInlineRich(h, inlineCtx)}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {grid.slice(1).map((row, ri) => (
                                <tr
                                  key={ri}
                                  className="border-b border-[#E2E8F0] dark:border-[#232832] last:border-b-0 hover:bg-[#F8FAFC]/80 dark:hover:bg-[#13161B]/60"
                                >
                                  {row.map((cell, ci) => (
                                    <td
                                      key={ci}
                                      className="px-3.5 py-2.5 text-[#334155] dark:text-[#CBD5E1] align-top"
                                    >
                                      {renderInlineRich(cell, inlineCtx)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()}
                    {block.type === 'code' && (() => {
                      const lang = (block.meta || 'plaintext').toLowerCase();
                      if (lang === 'csv') return <CsvTableBlock code={block.text} />;
                      if (lang === 'tree') return <DirectoryTreeBlock code={block.text} />;
                      if (lang === 'html-preview' || lang === 'html-live') {
                        return (
                          <div onClick={(e) => e.stopPropagation()}>
                            <HtmlSandboxBlock code={block.text} />
                          </div>
                        );
                      }
                      if (lang === 'flashcard' || lang === 'flashcards') {
                        return (
                          <div onClick={(e) => e.stopPropagation()}>
                            <InlineFlashcardBlock code={block.text} />
                          </div>
                        );
                      }
                      return <CodeBlock code={block.text} language={block.meta || 'plaintext'} />;
                    })()}
                    {block.type === 'flashcard' && (
                      <div className="rounded-2xl border border-[#1D4ED8]/25 bg-[#F8FAFC] dark:bg-[#13161B] p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                          <span>Flashcard</span>
                          <span className="text-[#64748B] font-normal normal-case">
                            Click to edit Q &amp; A
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] break-words">
                          {renderInlineRich(block.text, inlineCtx)}
                        </div>
                        <div className="text-xs text-[#475569] dark:text-[#94A3B8] pt-1.5 border-t border-[#E2E8F0] dark:border-[#232832] break-words">
                          {renderInlineRich(block.meta || '', inlineCtx)}
                        </div>
                      </div>
                    )}
                    {block.type === 'divider' && (
                      <hr className="my-2.5 border-[#E2E8F0] dark:border-[#232832]" />
                    )}
                    {block.type === 'footnoteDef' && (
                      <div className="text-xs text-[#475569] dark:text-[#94A3B8] flex items-baseline gap-2">
                        <span className="font-mono font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                          [^{block.meta || '1'}]
                        </span>
                        <span className="break-words">{renderInlineRich(block.text, inlineCtx)}</span>
                      </div>
                    )}
                    {block.type === 'raw' && (
                      <pre className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832] text-xs font-mono whitespace-pre-wrap break-words text-[#475569] dark:text-[#94A3B8]">
                        {block.text}
                      </pre>
                    )}
                  </div>
                );
              };

              return (
                <div
                  key={block.id}
                  onDragOver={(e) => {
                    if (!dragBlockId || file.locked) return;
                    e.preventDefault();
                    setDragOverBlockId(block.id);
                  }}
                  onDrop={(e) => {
                    if (!dragBlockId || file.locked) return;
                    e.preventDefault();
                    reorderBlockByDrop(dragBlockId, block.id);
                    setDragBlockId(null);
                    setDragOverBlockId(null);
                  }}
                  className={`group/block relative flex items-start gap-1 rounded-xl transition-all ${
                    isDropTarget
                      ? 'ring-2 ring-[#1D4ED8] dark:ring-[#3B82F6] ring-offset-2 dark:ring-offset-[#0B0D10]'
                      : ''
                  }`}
                >
                  {/* Notion-style Left Hover Gutter (+ Add Block & ⋮⋮ Drag / Block Menu Handle) */}
                  {!file.locked && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={`hidden sm:flex items-center gap-0.5 pt-1.5 -ml-11 pr-1 shrink-0 transition-opacity ${
                        isActive || isMenuOpen
                          ? 'opacity-100'
                          : 'opacity-0 group-hover/block:opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => insertEmptyParagraphAfter(block.id, '/')}
                        className="w-5 h-5 rounded-md inline-flex items-center justify-center text-[#94A3B8] hover:text-[#1D4ED8] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                        title="Add block below"
                        aria-label="Add block below"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          setDragBlockId(block.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => {
                          setDragBlockId(null);
                          setDragOverBlockId(null);
                        }}
                        onClick={() => setMenuBlockId((cur) => (cur === block.id ? null : block.id))}
                        className="w-5 h-5 rounded-md inline-flex items-center justify-center text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] cursor-grab active:cursor-grabbing"
                        title="Drag to reorder or click for block actions"
                        aria-label="Block actions"
                      >
                        <GripVertical className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Block Content */}
                  <div className="flex-1 min-w-0 relative">
                    {renderBlockContent()}

                    {/* Compact Mobile Action Chip when block is active */}
                    {!file.locked && isActive && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="sm:hidden mt-1.5 flex items-center justify-end gap-1"
                      >
                        <button
                          type="button"
                          onClick={() => moveBlock(block.id, -1)}
                          disabled={idx === 0}
                          className="w-7 h-7 rounded-full border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] inline-flex items-center justify-center text-[#64748B] disabled:opacity-35"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveBlock(block.id, 1)}
                          disabled={idx === blocks.length - 1}
                          className="w-7 h-7 rounded-full border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] inline-flex items-center justify-center text-[#64748B] disabled:opacity-35"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMenuBlockId((cur) => (cur === block.id ? null : block.id))}
                          className="px-2.5 h-7 rounded-full border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] text-[11px] font-medium text-[#475569] dark:text-[#94A3B8]"
                        >
                          Turn into
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBlock(block.id)}
                          className="w-7 h-7 rounded-full border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] inline-flex items-center justify-center text-[#B91C1C]"
                          title="Delete block"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Notion Block Actions & Turn-Into Popover */}
                    {isMenuOpen && !file.locked && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute left-0 top-9 z-40 w-60 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-2xl p-2 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between px-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                            Block Actions
                          </span>
                          <button
                            type="button"
                            onClick={() => setMenuBlockId(null)}
                            className="w-5 h-5 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#64748B]"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              ['paragraph', 'Text'],
                              ['h1', 'H1'],
                              ['h2', 'H2'],
                              ['h3', 'H3'],
                              ['todo', 'To-Do'],
                              ['bullet', 'Bullet'],
                              ['numbered', 'List'],
                              ['quote', 'Quote'],
                              ['callout', 'Callout'],
                              ['toggle', 'Toggle'],
                              ['code', 'Code'],
                              ['table', 'Table'],
                            ] as const
                          ).map(([t, label]) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => turnBlockInto(block.id, t)}
                              className={`h-7 rounded-lg text-[11px] font-medium transition-colors ${
                                block.type === t
                                  ? 'bg-[#1D4ED8] text-white'
                                  : 'bg-[#F8FAFC] dark:bg-[#0B0D10] hover:bg-[#EFF6FF] dark:hover:bg-[#1A1F27] text-[#334155] dark:text-[#CBD5E1]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        <div className="pt-1 border-t border-[#E2E8F0] dark:border-[#232832] space-y-0.5">
                          <button
                            type="button"
                            onClick={() => moveBlock(block.id, -1)}
                            disabled={idx === 0}
                            className="w-full h-8 px-2 rounded-lg flex items-center gap-2 hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] disabled:opacity-40"
                          >
                            <ArrowUp className="w-3.5 h-3.5 text-[#64748B]" />
                            <span>Move Up</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => moveBlock(block.id, 1)}
                            disabled={idx === blocks.length - 1}
                            className="w-full h-8 px-2 rounded-lg flex items-center gap-2 hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] disabled:opacity-40"
                          >
                            <ArrowDown className="w-3.5 h-3.5 text-[#64748B]" />
                            <span>Move Down</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateBlock(block.id)}
                            className="w-full h-8 px-2 rounded-lg flex items-center gap-2 hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                            <span>Duplicate</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBlock(block.id)}
                            className="w-full h-8 px-2 rounded-lg flex items-center gap-2 text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#450A0A]/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Clickable Blank Area Below Document (Notion-style click to continue writing) */}
          {!file.locked && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                const last = blocks[blocks.length - 1];
                if (last && last.type === 'paragraph' && last.text === '') {
                  setActiveBlockId(last.id);
                } else {
                  insertEmptyParagraphAfter(last?.id || null);
                }
              }}
              className="min-h-[84px] w-full cursor-text"
              aria-label="Click to add paragraph"
            />
          )}

          {/* Quick Bottom Visual Add Strip */}
          {!file.locked && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="pt-4 border-t border-[#E2E8F0] dark:border-[#232832] flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => insertEmptyParagraphAfter(blocks[blocks.length - 1]?.id || null, '/')}
                className="h-8 px-3 rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8FAFC] dark:bg-[#13161B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#1D4ED8] inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Slash Block
              </button>
              <button
                type="button"
                onClick={() =>
                  insertBlocksAfter(null, `$$\nx = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n$$`)
                }
                className="h-8 px-3 rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8FAFC] dark:bg-[#13161B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#1D4ED8] inline-flex items-center gap-1"
              >
                <Sigma className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                Equation
              </button>
              <button
                type="button"
                onClick={() =>
                  insertBlocksAfter(null, `\`\`\`mermaid\n${MERMAID_BUILDER_TEMPLATES[0].code}\n\`\`\``)
                }
                className="h-8 px-3 rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8FAFC] dark:bg-[#13161B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#1D4ED8] inline-flex items-center gap-1"
              >
                <GitBranch className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                Tree / Flow
              </button>
              <button
                type="button"
                onClick={() =>
                  insertBlocksAfter(
                    null,
                    `\`\`\`plot\ntitle: Sine Curve\nfn: sin(x)\nxmin: -6.28\nxmax: 6.28\nymin: -1.5\nymax: 1.5\n\`\`\``
                  )
                }
                className="h-8 px-3 rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8FAFC] dark:bg-[#13161B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#1D4ED8] inline-flex items-center gap-1"
              >
                <TrendingUp className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                Graph Plot
              </button>
              <button
                type="button"
                onClick={() =>
                  insertBlocksAfter(
                    null,
                    `| Column 1 | Column 2 | Column 3 |\n| :--- | :--- | :--- |\n| Value 1 | Value 2 | Value 3 |`
                  )
                }
                className="h-8 px-3 rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8FAFC] dark:bg-[#13161B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#1D4ED8] inline-flex items-center gap-1"
              >
                <TableIcon className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                Table
              </button>
              <button
                type="button"
                onClick={onOpenInsertDrawer}
                className="h-8 px-3 rounded-full bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#60A5FA] text-xs font-semibold hover:bg-[#1D4ED8]/20 inline-flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                All 25+ Blocks
              </button>
            </div>
          )}
        </div>

        {/* Image Zoom Lightbox */}
        {lightbox && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setLightbox(null);
            }}
            className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="fixed top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center"
              aria-label="Close image preview"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightbox.src}
              alt={lightbox.alt}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
            />
          </div>
        )}
      </div>
    );
  }
);

LiveInlineEditor.displayName = 'LiveInlineEditor';
