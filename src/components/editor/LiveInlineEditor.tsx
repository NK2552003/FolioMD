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
  Bell,
  Calendar,
  Check,
  Copy,
  GitBranch,
  Link2,
  Plus,
  Sigma,
  Sparkles,
  Table as TableIcon,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type {
  FileAnalytics,
  MediaAsset,
  PageProperty,
  ReaderPrefs,
  VaultFile,
  VaultFolder,
} from '../../types/vault';
import { parseFrontmatter } from '../../utils/autoDetect';
import { openSafeExternalUrl } from '../../utils/nativeBridge';
import { MathPlotBlock } from '../preview/MathPlotBlock';
import { MermaidBlock } from '../preview/MermaidBlock';
import { CodeBlock } from '../preview/SpecialBlocks';
import { CustomCheckbox } from '../ui/FormControls';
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
  | 'paragraph'
  | 'todo'
  | 'bullet'
  | 'numbered'
  | 'quote'
  | 'callout'
  | 'math'
  | 'mermaid'
  | 'plot'
  | 'chart'
  | 'table'
  | 'code'
  | 'flashcard'
  | 'divider'
  | 'raw';

export interface LiveBlock {
  id: string;
  type: LiveBlockType;
  text: string;
  checked?: boolean;
  meta?: string; // callout kind / code lang / flashcard answer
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
  onChangeContent: (content: string) => void;
  onSelectFile: (fileId: string) => void;
  onWikilinkClick: (target: string, heading?: string) => void;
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

/**
 * Lossless Markdown-to-LiveBlocks parser (handles math, mermaid, plot, chart, tables, callouts, flashcards, lists & headings).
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

    // Fenced Code / Mermaid / Plot / Chart block
    const fence = trim.match(/^```([a-zA-Z0-9_+-]*)/);
    if (fence) {
      const lang = (fence[1] || 'plaintext').toLowerCase();
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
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

    // Custom Notion directives :::...
    if (trim.startsWith(':::')) {
      const rawLines: string[] = [line];
      i++;
      if (!/^:::(synced|database)\[/.test(trim)) {
        while (i < lines.length && lines[i].trim() !== ':::') {
          rawLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          rawLines.push(lines[i]);
          i++;
        }
      }
      blocks.push({ id: newLiveId(), type: 'raw', text: rawLines.join('\n') });
      continue;
    }

    // Divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trim)) {
      blocks.push({ id: newLiveId(), type: 'divider', text: '' });
      i++;
      continue;
    }

    // Headings
    const hMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (hMatch) {
      const lvl = hMatch[1].length;
      blocks.push({
        id: newLiveId(),
        type: lvl === 1 ? 'h1' : lvl === 2 ? 'h2' : 'h3',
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
        nt.startsWith('$$') ||
        nt.startsWith('>') ||
        nt.startsWith(':::') ||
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

  // Keep adjacent list items compact (single newline) and separate other blocks with blank line
  const out: string[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const prevType = i > 0 ? blocks[i - 1].type : null;
    const curType = blocks[i].type;
    const isTightList =
      prevType &&
      ['todo', 'bullet', 'numbered'].includes(prevType) &&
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
  const rows = dataLines.map((l) =>
    l
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim())
  );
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
    if (k) map[k] = v;
  }
  return map;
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
    return latex;
  }
}

/**
 * Renders rich inline formatting (bold, italic, highlight, inline code, inline KaTeX $...$,
 * wikilinks [[...]], Markdown links, @due, @remind) directly inside Live Inline Preview blocks.
 */
function renderInlineRich(
  text: string,
  onWikilinkClick: (target: string, heading?: string) => void,
  onImportRemoteMarkdownUrl?: (url: string) => void
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex =
    /(\$(?!\$)([^$\n]+?)\$|\*\*([^*]+?)\*\*|==([^=]+?)==|`([^`]+?)`|\*([^*]+?)\*|\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|@due\(([^)]+)\)|@remind\(([^)]+)\))/g;

  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }

    const [, , inlineMath, bold, hl, code, italic, wikiTarget, wikiHeading, wikiAlias, linkLabel, linkUrl, dueVal, remindVal] =
      match;

    if (inlineMath !== undefined) {
      nodes.push(
        <span
          key={`m-${keyIdx++}`}
          className="inline-block align-baseline px-0.5"
          dangerouslySetInnerHTML={{ __html: safeRenderKatex(inlineMath, false) }}
        />
      );
    } else if (bold !== undefined) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
          {bold}
        </strong>
      );
    } else if (hl !== undefined) {
      nodes.push(
        <mark
          key={`h-${keyIdx++}`}
          className="px-1 py-0.5 rounded bg-[#FEF08A]/80 dark:bg-[#854D0E]/55 text-[#0F172A] dark:text-[#FEF9C3]"
        >
          {hl}
        </mark>
      );
    } else if (code !== undefined) {
      nodes.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1.5 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-[#1A1F27] text-[#1D4ED8] dark:text-[#60A5FA] font-mono text-[0.88em]"
        >
          {code}
        </code>
      );
    } else if (italic !== undefined) {
      nodes.push(
        <em key={`i-${keyIdx++}`} className="italic">
          {italic}
        </em>
      );
    } else if (wikiTarget !== undefined) {
      const display = wikiAlias || (wikiHeading ? `${wikiTarget} › ${wikiHeading}` : wikiTarget);
      nodes.push(
        <button
          key={`w-${keyIdx++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onWikilinkClick(wikiTarget.trim(), wikiHeading?.trim());
          }}
          className="inline text-[#1D4ED8] dark:text-[#60A5FA] underline decoration-[#1D4ED8]/40 underline-offset-2 hover:decoration-[#1D4ED8] font-medium"
        >
          {display}
        </button>
      );
    } else if (linkLabel !== undefined && linkUrl !== undefined) {
      const isMd = /\.(md|markdown|mdx)(\?|#|$)/i.test(linkUrl);
      nodes.push(
        <a
          key={`l-${keyIdx++}`}
          href={linkUrl}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isMd && onImportRemoteMarkdownUrl) {
              onImportRemoteMarkdownUrl(linkUrl);
            } else {
              void openSafeExternalUrl(linkUrl);
            }
          }}
          className="text-[#1D4ED8] dark:text-[#60A5FA] underline underline-offset-2 break-all [overflow-wrap:anywhere]"
        >
          {linkLabel}
        </a>
      );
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
      nodes.push(
        <span
          key={`r-${keyIdx++}`}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-medium bg-[#DBEAFE] dark:bg-[#172554]/70 text-[#1D4ED8] dark:text-[#60A5FA] align-baseline"
        >
          <Bell className="w-3 h-3 inline shrink-0" />
          {remindVal}
        </span>
      );
    }

    lastIdx = regex.lastIndex;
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

      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10]">
        <table className="w-full text-xs border-collapse">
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
                  <td key={cIdx} className="p-1 border-r border-[#E2E8F0] dark:border-[#232832] last:border-r-0">
                    <input
                      type="text"
                      value={cell}
                      onChange={(e) => setCell(rIdx, cIdx, e.target.value)}
                      placeholder={rIdx === 0 ? `Header ${cIdx + 1}` : 'Type here...'}
                      className="w-full min-w-[84px] px-2 py-1.5 bg-transparent text-xs focus:outline-none focus:bg-[#1D4ED8]/5 rounded"
                    />
                  </td>
                ))}
                {rIdx > 0 && grid.length > 2 && (
                  <td className="w-8 p-1 text-center">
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
      onChangeContent,
      onSelectFile,
      onWikilinkClick,
      onCreateSubPage,
      onUpdatePageMeta,
      onAddPageProperty,
      onUpdatePageProperty,
      onDeletePageProperty,
      onToggleStar,
      onDuplicate,
      onOpenExplorer,
      onOpenInsertDrawer,
      onActiveContextChange,
      onImportRemoteMarkdownUrl,
    },
    ref
  ) => {
    const parsedInitial = useMemo(() => parseMarkdownToLiveBlocks(file.content), [file.id]);
    const [frontmatterRaw, setFrontmatterRaw] = useState(parsedInitial.frontmatterRaw);
    const [blocks, setBlocks] = useState<LiveBlock[]>(parsedInitial.blocks);
    const [activeBlockId, setActiveBlockId] = useState<string | null>(null);

    const lastEmittedRef = useRef<string>(file.content);
    const activeInputRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
    const undoStackRef = useRef<LiveBlock[][]>([]);
    const redoStackRef = useRef<LiveBlock[][]>([]);

    // Sync external content changes (file switch, version restore, AI append, or edits in Source mode)
    useEffect(() => {
      if (file.content === lastEmittedRef.current) return;
      const parsed = parseMarkdownToLiveBlocks(file.content);
      setFrontmatterRaw(parsed.frontmatterRaw);
      setBlocks(parsed.blocks);
      lastEmittedRef.current = file.content;
    }, [file.id, file.content]);

    const commitBlocks = useCallback(
      (nextBlocks: LiveBlock[], pushHistory = true) => {
        setBlocks((prev) => {
          if (pushHistory) {
            undoStackRef.current = [...undoStackRef.current.slice(-39), prev];
            redoStackRef.current = [];
          }
          const serialized = serializeLiveBlocksToMarkdown(frontmatterRaw, nextBlocks);
          lastEmittedRef.current = serialized;
          onChangeContent(serialized);
          return nextBlocks;
        });
      },
      [frontmatterRaw, onChangeContent]
    );

    const activeBlock = useMemo(
      () => blocks.find((b) => b.id === activeBlockId) || null,
      [blocks, activeBlockId]
    );

    useEffect(() => {
      onActiveContextChange?.(activeBlock?.text || '');
    }, [activeBlock?.text, onActiveContextChange]);

    const updateBlock = useCallback(
      (id: string, patch: Partial<LiveBlock>) => {
        if (file.locked) return;
        const next = blocks.map((b) => (b.id === id ? { ...b, ...patch } : b));
        commitBlocks(next, false);
      },
      [blocks, commitBlocks, file.locked]
    );

    const insertBlocksAfter = useCallback(
      (afterId: string | null, markdown: string) => {
        if (file.locked) return;
        const parsed = parseMarkdownToLiveBlocks(markdown).blocks;
        if (parsed.length === 0) return;

        // If the active block is an empty paragraph or just a /trigger, replace it cleanly
        const activeIdx = afterId ? blocks.findIndex((b) => b.id === afterId) : blocks.length - 1;
        const activeBlk = activeIdx >= 0 ? blocks[activeIdx] : null;
        const shouldReplace =
          activeBlk &&
          activeBlk.type === 'paragraph' &&
          (activeBlk.text.trim() === '' || /^\/[a-z0-9-]*$/i.test(activeBlk.text.trim()));

        const next = [...blocks];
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
      [blocks, commitBlocks, file.locked]
    );

    const deleteBlock = useCallback(
      (id: string) => {
        if (file.locked) return;
        const idx = blocks.findIndex((b) => b.id === id);
        if (idx === -1) return;
        const remaining = blocks.filter((b) => b.id !== id);
        const next = remaining.length > 0 ? remaining : [{ id: newLiveId(), type: 'paragraph' as const, text: '' }];
        commitBlocks(next, true);
        setActiveBlockId(next[Math.max(0, idx - 1)]?.id || null);
      },
      [blocks, commitBlocks, file.locked]
    );

    const moveBlock = useCallback(
      (id: string, dir: -1 | 1) => {
        if (file.locked) return;
        const idx = blocks.findIndex((b) => b.id === id);
        const target = idx + dir;
        if (idx < 0 || target < 0 || target >= blocks.length) return;
        const next = [...blocks];
        [next[idx], next[target]] = [next[target], next[idx]];
        commitBlocks(next, true);
      },
      [blocks, commitBlocks, file.locked]
    );

    const duplicateBlock = useCallback(
      (id: string) => {
        if (file.locked) return;
        const idx = blocks.findIndex((b) => b.id === id);
        if (idx < 0) return;
        const clone: LiveBlock = { ...blocks[idx], id: newLiveId() };
        const next = [...blocks];
        next.splice(idx + 1, 0, clone);
        commitBlocks(next, true);
        setActiveBlockId(clone.id);
      },
      [blocks, commitBlocks, file.locked]
    );

    // Expose imperative controls for KeyboardEditorBar
    useImperativeHandle(
      ref,
      () => ({
        applyInlineFormat: (prefix: string, suffix = '', placeholder = 'text') => {
          if (file.locked) return;
          const target = activeBlock || blocks[blocks.length - 1];
          if (!target) return;

          // If not currently editing a text-friendly block, insert a fresh paragraph with the format
          if (!['paragraph', 'h1', 'h2', 'h3', 'todo', 'bullet', 'numbered', 'quote', 'callout'].includes(target.type)) {
            insertBlocksAfter(target.id, `${prefix}${placeholder}${suffix}`);
            return;
          }

          const el = activeInputRef.current;
          const val = target.text;
          const start = el?.selectionStart ?? val.length;
          const end = el?.selectionEnd ?? val.length;
          const selected = val.slice(start, end) || placeholder;
          const nextText = val.slice(0, start) + prefix + selected + suffix + val.slice(end);
          updateBlock(target.id, { text: nextText });
          setActiveBlockId(target.id);
          requestAnimationFrame(() => {
            if (activeInputRef.current) {
              activeInputRef.current.focus();
              const s = start + prefix.length;
              activeInputRef.current.setSelectionRange(s, s + selected.length);
            }
          });
        },
        insertMarkdownBlock: (markdown: string) => {
          insertBlocksAfter(activeBlockId, markdown);
        },
        setActiveBlockType: (nextType) => {
          if (file.locked) return;
          if (activeBlock) {
            updateBlock(activeBlock.id, {
              type: activeBlock.type === nextType ? 'paragraph' : nextType,
              ...(nextType === 'todo' ? { checked: false } : {}),
            });
          } else {
            const fresh: LiveBlock = {
              id: newLiveId(),
              type: nextType,
              text: '',
              ...(nextType === 'todo' ? { checked: false } : {}),
            };
            commitBlocks([...blocks, fresh], true);
            setActiveBlockId(fresh.id);
          }
        },
        insertWikilink: (noteTitle: string) => {
          if (file.locked) return;
          const target = activeBlock;
          if (target && ['paragraph', 'h1', 'h2', 'h3', 'todo', 'bullet', 'numbered', 'quote', 'callout'].includes(target.type)) {
            const replaced = target.text.replace(/\[\[[^\]]*$/, `[[${noteTitle}]] `);
            const nextText = replaced === target.text ? `${target.text} [[${noteTitle}]] ` : replaced;
            updateBlock(target.id, { text: nextText });
          } else {
            insertBlocksAfter(activeBlockId, `[[${noteTitle}]]`);
          }
        },
        undo: () => {
          const prev = undoStackRef.current.pop();
          if (!prev) return;
          redoStackRef.current.push(blocks);
          const serialized = serializeLiveBlocksToMarkdown(frontmatterRaw, prev);
          lastEmittedRef.current = serialized;
          setBlocks(prev);
          onChangeContent(serialized);
        },
        redo: () => {
          const next = redoStackRef.current.pop();
          if (!next) return;
          undoStackRef.current.push(blocks);
          const serialized = serializeLiveBlocksToMarkdown(frontmatterRaw, next);
          lastEmittedRef.current = serialized;
          setBlocks(next);
          onChangeContent(serialized);
        },
        canUndo: () => undoStackRef.current.length > 0,
        canRedo: () => redoStackRef.current.length > 0,
      }),
      [activeBlock, activeBlockId, blocks, commitBlocks, file.locked, frontmatterRaw, insertBlocksAfter, onChangeContent, updateBlock]
    );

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
        onClick={() => setActiveBlockId(null)}
        className="w-full min-h-full safe-pb-editor-kb"
        style={{
          fontSize: `${readerPrefs.fontSize}px`,
          paddingLeft: 'var(--layout-pad)',
          paddingRight: 'var(--layout-pad)',
        }}
      >
        <div
          className={`mx-auto ${widthClass} w-full min-w-0 ${
            readerPrefs.serifMode ? 'font-serif-reading' : ''
          }`}
        >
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

          {/* Subtle Mode Hint Banner */}
          <div className="mb-3 px-3 py-2 rounded-2xl border border-[#1D4ED8]/20 dark:border-[#3B82F6]/25 bg-[#EFF6FF]/65 dark:bg-[#172554]/25 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 text-[#1E3A8A] dark:text-[#93C5FD]">
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA]" />
              <span className="truncate">
                <strong>Live Inline Mode</strong> — Tap anything to edit visually; zero Markdown needed.
              </span>
            </div>
            {!file.locked && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenInsertDrawer();
                }}
                className="px-2.5 h-7 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3 h-3" />
                Insert
              </button>
            )}
          </div>

          {/* Live Inline Document Blocks */}
          <div className="space-y-2">
            {blocks.map((block) => {
              if (block.type === 'numbered') numberedSeq++;
              else numberedSeq = 0;

              const isActive = activeBlockId === block.id && !file.locked;

              // Active Visual Builders for Rich Blocks
              if (isActive && block.type === 'math') {
                return (
                  <MathVisualBuilder
                    key={block.id}
                    latex={block.text}
                    onChange={(v) => updateBlock(block.id, { text: v })}
                    onDone={() => setActiveBlockId(null)}
                  />
                );
              }

              if (isActive && block.type === 'mermaid') {
                return (
                  <MermaidVisualBuilder
                    key={block.id}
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
                    key={block.id}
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
                    key={block.id}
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
                    key={block.id}
                    onClick={(e) => e.stopPropagation()}
                    className={`rounded-2xl border p-3 space-y-2.5 ${style.border} ${style.bg}`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1 flex-wrap">
                        {CALLOUT_KINDS.map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => updateBlock(block.id, { meta: k })}
                            className={`px-2.5 h-6 rounded-full text-[10px] font-bold transition-colors ${
                              (block.meta || 'NOTE') === k
                                ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                                : 'bg-white/75 dark:bg-[#13161B]/80 text-[#475569] dark:text-[#CBD5E1]'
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
                    <textarea
                      ref={(el) => {
                        activeInputRef.current = el;
                      }}
                      autoFocus
                      value={block.text}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      rows={Math.max(2, block.text.split('\n').length)}
                      placeholder="Write callout content..."
                      className="w-full p-2 rounded-xl bg-white/85 dark:bg-[#0B0D10]/85 text-sm focus:outline-none"
                    />
                  </div>
                );
              }

              if (isActive && block.type === 'flashcard') {
                return (
                  <div
                    key={block.id}
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-2xl border border-[#1D4ED8]/35 bg-[#F8FAFC] dark:bg-[#11151C] p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                        Flashcard (Auto-syncs to Study Suite)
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
                      placeholder="Question / Term (Front)"
                      className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-medium"
                    />
                    <textarea
                      value={block.meta || ''}
                      onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                      rows={2}
                      placeholder="Answer / Definition (Back)"
                      className="w-full p-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs"
                    />
                  </div>
                );
              }

              if (isActive && block.type === 'code') {
                return (
                  <div
                    key={block.id}
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-2xl border border-[#1D4ED8]/35 bg-[#F8FAFC] dark:bg-[#11151C] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={block.meta || 'python'}
                        onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                        className="h-7 px-2.5 rounded-lg border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-mono"
                      >
                        {CODE_LANGUAGES.map((lang) => (
                          <option key={lang} value={lang}>
                            {lang}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setActiveBlockId(null)}
                        className="px-3 h-7 rounded-full text-[11px] font-semibold bg-[#1D4ED8] text-white"
                      >
                        Done
                      </button>
                    </div>
                    <textarea
                      value={block.text}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      rows={Math.max(3, block.text.split('\n').length + 1)}
                      spellCheck={false}
                      className="w-full p-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] font-mono text-xs leading-relaxed focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                );
              }

              // Active Inline Editor for Text, Headings, Lists, Quotes, Raw
              if (isActive) {
                const textStyleClass =
                  block.type === 'h1'
                    ? 'font-display text-2xl font-bold tracking-tight'
                    : block.type === 'h2'
                      ? 'font-display text-xl font-bold tracking-tight'
                      : block.type === 'h3'
                        ? 'font-display text-lg font-semibold'
                        : block.type === 'quote'
                          ? 'italic text-[#475569] dark:text-[#94A3B8]'
                          : 'leading-relaxed';

                return (
                  <div
                    key={block.id}
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-2xl border border-[#1D4ED8]/35 dark:border-[#3B82F6]/45 bg-[#F8FAFC]/80 dark:bg-[#12161E] p-2.5 space-y-2"
                  >
                    {/* Quick Inline Block Controls */}
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                        {(
                          [
                            { id: 'paragraph', label: 'Text' },
                            { id: 'h1', label: 'H1' },
                            { id: 'h2', label: 'H2' },
                            { id: 'h3', label: 'H3' },
                            { id: 'bullet', label: '• List' },
                            { id: 'todo', label: '☑ Task' },
                            { id: 'quote', label: '❝ Quote' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => updateBlock(block.id, { type: opt.id })}
                            className={`px-2 h-6 rounded-lg text-[11px] font-semibold shrink-0 transition-colors ${
                              block.type === opt.id
                                ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                                : 'bg-white dark:bg-[#1A1F27] text-[#475569] dark:text-[#94A3B8] border border-[#E2E8F0] dark:border-[#232832]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => moveBlock(block.id, -1)}
                          className="w-6 h-6 rounded-md hover:bg-[#E2E8F0] dark:hover:bg-[#1A1F27] inline-flex items-center justify-center text-[#64748B]"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => moveBlock(block.id, 1)}
                          className="w-6 h-6 rounded-md hover:bg-[#E2E8F0] dark:hover:bg-[#1A1F27] inline-flex items-center justify-center text-[#64748B]"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => duplicateBlock(block.id)}
                          className="w-6 h-6 rounded-md hover:bg-[#E2E8F0] dark:hover:bg-[#1A1F27] inline-flex items-center justify-center text-[#64748B]"
                          title="Duplicate"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => deleteBlock(block.id)}
                          className="w-6 h-6 rounded-md hover:bg-[#FEE2E2] dark:hover:bg-[#450A0A] inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C]"
                          title="Delete Block"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      {block.type === 'todo' && (
                        <div className="pt-1">
                          <CustomCheckbox
                            checked={Boolean(block.checked)}
                            onChange={(checked) => updateBlock(block.id, { checked })}
                          />
                        </div>
                      )}
                      {block.type === 'bullet' && (
                        <span className="pt-0.5 text-[#1D4ED8] dark:text-[#60A5FA] font-bold">•</span>
                      )}
                      {block.type === 'numbered' && (
                        <span className="pt-0.5 text-xs font-mono font-semibold text-[#64748B]">
                          {numberedSeq}.
                        </span>
                      )}
                      <textarea
                        ref={(el) => {
                          activeInputRef.current = el;
                        }}
                        autoFocus
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            const nextType: LiveBlockType =
                              block.type === 'todo' || block.type === 'bullet' || block.type === 'numbered'
                                ? block.text.trim() === ''
                                  ? 'paragraph'
                                  : block.type
                                : 'paragraph';
                            if (nextType === 'paragraph' && block.text.trim() === '' && block.type !== 'paragraph') {
                              updateBlock(block.id, { type: 'paragraph' });
                              return;
                            }
                            const fresh: LiveBlock = {
                              id: newLiveId(),
                              type: nextType,
                              text: '',
                              ...(nextType === 'todo' ? { checked: false } : {}),
                            };
                            const idx = blocks.findIndex((b) => b.id === block.id);
                            const next = [...blocks];
                            next.splice(idx + 1, 0, fresh);
                            commitBlocks(next, true);
                            setActiveBlockId(fresh.id);
                          } else if (e.key === 'Backspace' && block.text === '' && blocks.length > 1) {
                            e.preventDefault();
                            deleteBlock(block.id);
                          } else if (e.key === 'Escape') {
                            setActiveBlockId(null);
                          }
                        }}
                        rows={Math.max(1, block.text.split('\n').length)}
                        placeholder="Write naturally, or tap a suggestion below for math, trees, graphs, timelines..."
                        className={`flex-1 w-full bg-transparent text-[#0F172A] dark:text-[#F1F5F9] resize-none focus:outline-none ${textStyleClass}`}
                      />
                    </div>

                    {/* Smart Contextual Inline Suggestion Chips */}
                    {activeSuggestions.length > 0 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-[#E2E8F0] dark:border-[#232832]">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] shrink-0">
                          Suggest:
                        </span>
                        {activeSuggestions.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              if (s.kind === 'wikilink' && s.noteTitle) {
                                const replaced = block.text.replace(/\[\[[^\]]*$/, `[[${s.noteTitle}]] `);
                                updateBlock(block.id, {
                                  text: replaced === block.text ? `${block.text} [[${s.noteTitle}]] ` : replaced,
                                });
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

              // Unfocused LIVE RENDERED Preview Block (tap anywhere to edit visually inline!)
              return (
                <div
                  key={block.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!file.locked) setActiveBlockId(block.id);
                  }}
                  className={`group relative rounded-xl transition-colors min-w-0 ${
                    file.locked
                      ? ''
                      : 'cursor-text hover:bg-[#F8FAFC] dark:hover:bg-[#13161B]/75 px-2 py-1 -mx-2'
                  }`}
                >
                  {block.type === 'h1' && (
                    <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-tight">
                      {renderInlineRich(block.text || 'Untitled Heading', onWikilinkClick, onImportRemoteMarkdownUrl)}
                    </h1>
                  )}
                  {block.type === 'h2' && (
                    <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-snug pt-1">
                      {renderInlineRich(block.text || 'Subheading', onWikilinkClick, onImportRemoteMarkdownUrl)}
                    </h2>
                  )}
                  {block.type === 'h3' && (
                    <h3 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC] leading-snug">
                      {renderInlineRich(block.text || 'Section', onWikilinkClick, onImportRemoteMarkdownUrl)}
                    </h3>
                  )}
                  {block.type === 'paragraph' && (
                    <p className="leading-relaxed text-[#1E293B] dark:text-[#E2E8F0] whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {block.text.trim() ? (
                        renderInlineRich(block.text, onWikilinkClick, onImportRemoteMarkdownUrl)
                      ) : (
                        <span className="text-[#94A3B8] italic text-sm">
                          Tap to type, or tap + Insert for equations, trees, graphs, timelines...
                        </span>
                      )}
                    </p>
                  )}
                  {block.type === 'todo' && (
                    <div className="flex items-start gap-2.5">
                      <div
                        className="pt-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <CustomCheckbox
                          checked={Boolean(block.checked)}
                          onChange={(checked) => updateBlock(block.id, { checked })}
                        />
                      </div>
                      <span
                        className={`flex-1 leading-relaxed [overflow-wrap:anywhere] ${
                          block.checked
                            ? 'line-through text-[#94A3B8]'
                            : 'text-[#1E293B] dark:text-[#E2E8F0]'
                        }`}
                      >
                        {renderInlineRich(block.text, onWikilinkClick, onImportRemoteMarkdownUrl)}
                      </span>
                    </div>
                  )}
                  {block.type === 'bullet' && (
                    <div className="flex items-start gap-2.5 pl-1">
                      <span className="text-[#1D4ED8] dark:text-[#60A5FA] font-bold leading-relaxed">•</span>
                      <span className="flex-1 leading-relaxed text-[#1E293B] dark:text-[#E2E8F0] [overflow-wrap:anywhere]">
                        {renderInlineRich(block.text, onWikilinkClick, onImportRemoteMarkdownUrl)}
                      </span>
                    </div>
                  )}
                  {block.type === 'numbered' && (
                    <div className="flex items-start gap-2.5 pl-1">
                      <span className="text-xs font-mono font-semibold text-[#64748B] pt-1">
                        {numberedSeq}.
                      </span>
                      <span className="flex-1 leading-relaxed text-[#1E293B] dark:text-[#E2E8F0] [overflow-wrap:anywhere]">
                        {renderInlineRich(block.text, onWikilinkClick, onImportRemoteMarkdownUrl)}
                      </span>
                    </div>
                  )}
                  {block.type === 'quote' && (
                    <blockquote className="pl-3.5 border-l-3 border-[#1D4ED8] dark:border-[#3B82F6] italic text-[#475569] dark:text-[#94A3B8] whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {renderInlineRich(block.text, onWikilinkClick, onImportRemoteMarkdownUrl)}
                    </blockquote>
                  )}
                  {block.type === 'callout' && (() => {
                    const style = CALLOUT_STYLES[block.meta || 'NOTE'] || CALLOUT_STYLES.NOTE;
                    return (
                      <div className={`rounded-2xl border p-3 ${style.border} ${style.bg}`}>
                        <div className={`text-[11px] font-bold uppercase tracking-wider mb-1 ${style.label}`}>
                          {block.meta || 'NOTE'}
                        </div>
                        <div className="text-sm leading-relaxed text-[#1E293B] dark:text-[#E2E8F0] whitespace-pre-wrap [overflow-wrap:anywhere]">
                          {renderInlineRich(block.text, onWikilinkClick, onImportRemoteMarkdownUrl)}
                        </div>
                      </div>
                    );
                  })()}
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
                      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] dark:border-[#232832]">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-[#F8FAFC] dark:bg-[#13161B]">
                              {grid[0]?.map((h, hi) => (
                                <th
                                  key={hi}
                                  className="px-3 py-2 text-left font-semibold text-[#0F172A] dark:text-[#F1F5F9] border-b border-[#E2E8F0] dark:border-[#232832]"
                                >
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {grid.slice(1).map((row, ri) => (
                              <tr
                                key={ri}
                                className="border-b border-[#E2E8F0] dark:border-[#232832] last:border-b-0"
                              >
                                {row.map((cell, ci) => (
                                  <td
                                    key={ci}
                                    className="px-3 py-2 text-[#334155] dark:text-[#CBD5E1]"
                                  >
                                    {renderInlineRich(cell, onWikilinkClick, onImportRemoteMarkdownUrl)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                  {block.type === 'code' && (
                    <CodeBlock code={block.text} language={block.meta || 'plaintext'} />
                  )}
                  {block.type === 'flashcard' && (
                    <div className="rounded-2xl border border-[#1D4ED8]/25 bg-[#F8FAFC] dark:bg-[#13161B] p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                        <span>Flashcard</span>
                        <span className="text-[#64748B] font-normal normal-case">Tap to edit Q &amp; A</span>
                      </div>
                      <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                        {renderInlineRich(block.text, onWikilinkClick, onImportRemoteMarkdownUrl)}
                      </div>
                      <div className="text-xs text-[#475569] dark:text-[#94A3B8] pt-1 border-t border-[#E2E8F0] dark:border-[#232832]">
                        {renderInlineRich(block.meta || '', onWikilinkClick, onImportRemoteMarkdownUrl)}
                      </div>
                    </div>
                  )}
                  {block.type === 'divider' && (
                    <hr className="my-2 border-[#E2E8F0] dark:border-[#232832]" />
                  )}
                  {block.type === 'raw' && (
                    <pre className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832] text-xs font-mono whitespace-pre-wrap [overflow-wrap:anywhere] text-[#475569] dark:text-[#94A3B8]">
                      {block.text}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>

          {/* Quick Bottom Visual Add Strip (No Markdown Required!) */}
          {!file.locked && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-5 pt-4 border-t border-[#E2E8F0] dark:border-[#232832] flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => {
                  const fresh: LiveBlock = { id: newLiveId(), type: 'paragraph', text: '' };
                  commitBlocks([...blocks, fresh], true);
                  setActiveBlockId(fresh.id);
                }}
                className="h-8 px-3 rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8FAFC] dark:bg-[#13161B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#1D4ED8] inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Paragraph
              </button>
              <button
                type="button"
                onClick={() => insertBlocksAfter(null, `$$\nx = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n$$`)}
                className="h-8 px-3 rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8FAFC] dark:bg-[#13161B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#1D4ED8] inline-flex items-center gap-1"
              >
                <Sigma className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                Equation
              </button>
              <button
                type="button"
                onClick={() => insertBlocksAfter(null, `\`\`\`mermaid\n${MERMAID_BUILDER_TEMPLATES[0].code}\n\`\`\``)}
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
                onClick={() => insertBlocksAfter(null, `\`\`\`mermaid\n${MERMAID_BUILDER_TEMPLATES[3].code}\n\`\`\``)}
                className="h-8 px-3 rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8FAFC] dark:bg-[#13161B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#1D4ED8] inline-flex items-center gap-1"
              >
                <Link2 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                Timeline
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
      </div>
    );
  }
);

LiveInlineEditor.displayName = 'LiveInlineEditor';
