import React, { useEffect, useMemo, useState } from 'react';
import katex from 'katex';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Globe,
  Hash,
  ImageOff,
  Maximize2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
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
import { resolveRemoteMarkdownUrl } from '../../utils/remoteMarkdownFetcher';
import {
  isNativeAndroid,
  openSafeExternalUrl,
  registerBackHandler,
  sanitizeExternalUrl,
  sanitizeMediaUrl,
} from '../../utils/nativeBridge';
import { NotionPageHeader } from '../editor/NotionPageHeader';
import { MathPlotBlock } from './MathPlotBlock';
import { MermaidBlock } from './MermaidBlock';
import {
  InlineDatabaseWidget,
  InlineDateMentionChip,
  InlineReminderChip,
  RichMediaEmbedWidget,
  SyncedBlockWidget,
} from './NotionRichBlocks';
import {
  CodeBlock,
  CsvTableBlock,
  DirectoryTreeBlock,
  HtmlSandboxBlock,
  InlineFlashcardBlock,
} from './SpecialBlocks';
import { CustomCheckbox } from '../ui/FormControls';

interface MarkdownPreviewProps {
  file: VaultFile;
  folder?: VaultFolder | null;
  allFiles: VaultFile[];
  mediaAssets?: Record<string, MediaAsset>;
  databases?: NotionDatabase[];
  syncedBlocks?: Record<string, SyncedBlock>;
  analytics: FileAnalytics;
  theme: 'light' | 'dark';
  readerPrefs: ReaderPrefs;
  onWikilinkClick: (target: string, heading?: string) => void;
  onSelectFile?: (fileId: string) => void;
  onCreateSubPage?: (parentFileId: string, name?: string) => void;
  onTagClick: (tag: string) => void;
  onToggleTask: (lineIndex: number) => void;
  onCitationClick?: (citeKey: string) => void;
  onUpdatePageMeta?: (
    patch: Partial<Pick<VaultFile, 'icon' | 'cover' | 'locked' | 'fullWidth'>>
  ) => void;
  onAddPageProperty?: (prop: Omit<PageProperty, 'id'>) => void;
  onUpdatePageProperty?: (propId: string, patch: Partial<PageProperty>) => void;
  onDeletePageProperty?: (propId: string) => void;
  onToggleStar?: () => void;
  onDuplicate?: () => void;
  onOpenExplorer?: () => void;
  onUpdateSyncedBlock?: (id: string, content: string, title?: string) => void;
  onUpdateDatabaseCell?: (dbId: string, rowId: string, colId: string, value: string) => void;
  onAddDatabaseRowSimple?: (dbId: string, title: string) => void;
  onOpenDatabases?: () => void;
  onImportRemoteMarkdownUrl?: (url: string) => void;
  /** Compact embedded rendering (e.g. Export/PDF preview card) without mobile dock bottom padding */
  embedded?: boolean;
}

const EMOJI_MAP: Record<string, string> = {
  rocket: '🚀',
  books: '📚',
  bulb: '💡',
  check: '✓',
  warning: '⚠',
  star: '★',
  fire: '🔥',
  memo: '📝',
  chart: '📊',
  clock: '⏱',
  pin: '📌',
  target: '🎯',
  brain: '🧠',
  atom: '⚛',
};

function renderKatex(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return tex
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}

function extractEmbeddedExcerpt(targetFile: VaultFile, heading?: string): string {
  const { bodyContent } = parseFrontmatter(targetFile.content);
  const lines = bodyContent.split(/\r?\n/);

  if (heading) {
    const needle = heading.trim().toLowerCase();
    const startIdx = lines.findIndex(
      (l) => /^#{1,6}\s+/.test(l) && l.replace(/^#{1,6}\s+/, '').trim().toLowerCase().includes(needle)
    );
    if (startIdx !== -1) {
      const level = (lines[startIdx].match(/^(#{1,6})/) || ['#'])[0].length;
      const out: string[] = [lines[startIdx]];
      for (let i = startIdx + 1; i < lines.length && out.length < 10; i++) {
        const nextHeading = lines[i].match(/^(#{1,6})\s+/);
        if (nextHeading && nextHeading[1].length <= level) break;
        out.push(lines[i]);
      }
      return out.join('\n').trim();
    }
  }

  return lines
    .filter((l) => l.trim().length > 0)
    .slice(0, 6)
    .join('\n');
}

const ToggleAccordionBlock: React.FC<{
  title: string;
  lines: string[];
  renderInline: (t: string, k: string) => React.ReactNode[];
  idPrefix: string;
}> = ({ title, lines, renderInline, idPrefix }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="my-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] transition-colors"
      >
        {open ? (
          <ChevronDown className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" />
        )}
        <span className="flex-1">{renderInline(title, `${idPrefix}-title`)}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.16 }}
            className="overflow-hidden border-t border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10]"
          >
            <div className="px-4 py-3 text-sm leading-relaxed space-y-1.5 text-[#0F172A] dark:text-[#E2E8F0]">
              {lines.map((l, idx) => {
                const bullet = l.match(/^\s*[-*+]\s+(.+)$/);
                if (bullet) {
                  return (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="text-[#64748B] mt-0.5">•</span>
                      <span>{renderInline(bullet[1], `${idPrefix}-b-${idx}`)}</span>
                    </div>
                  );
                }
                return <p key={idx}>{renderInline(l, `${idPrefix}-p-${idx}`)}</p>;
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const MarkdownPreview: React.FC<MarkdownPreviewProps> = React.memo(({
  file,
  folder,
  allFiles,
  mediaAssets = {},
  databases = [],
  syncedBlocks = {},
  analytics,
  theme,
  readerPrefs,
  onWikilinkClick,
  onSelectFile,
  onCreateSubPage,
  onTagClick,
  onToggleTask,
  onCitationClick,
  onUpdatePageMeta,
  onAddPageProperty,
  onUpdatePageProperty,
  onDeletePageProperty,
  onToggleStar,
  onDuplicate,
  onOpenExplorer,
  onUpdateSyncedBlock,
  onUpdateDatabaseCell,
  onAddDatabaseRowSimple,
  onOpenDatabases,
  onImportRemoteMarkdownUrl,
  embedded = false,
}) => {
  const [lightboxImg, setLightboxImg] = useState<{ src: string; alt: string; meta?: string } | null>(null);

  useEffect(() => {
    if (!lightboxImg) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImg(null);
    };
    window.addEventListener('keydown', onKey);
    const unregBack = registerBackHandler(() => {
      setLightboxImg(null);
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unregBack();
    };
  }, [lightboxImg]);

  const findVaultFile = (target: string): VaultFile | undefined => {
    const cleaned = stripExtension(target.trim()).toLowerCase();
    return allFiles.find(
      (f) =>
        stripExtension(f.name).toLowerCase() === cleaned ||
        f.name.toLowerCase() === target.trim().toLowerCase()
    );
  };

  const resolveMediaAsset = (ref: string): MediaAsset | undefined => {
    const trimmed = ref.trim();
    if (trimmed.startsWith('foliomd-media://')) {
      const id = trimmed.slice('foliomd-media://'.length);
      return id && Object.prototype.hasOwnProperty.call(mediaAssets, id)
        ? mediaAssets[id]
        : undefined;
    }
    if (Object.prototype.hasOwnProperty.call(mediaAssets, trimmed)) return mediaAssets[trimmed];
    const lower = trimmed.toLowerCase();
    return Object.values(mediaAssets).find(
      (a) => a.name.toLowerCase() === lower || stripExtension(a.name).toLowerCase() === lower
    );
  };

  const { footnotes, blocks } = useMemo(() => {
    const rawLines = file.detectedType === 'markdown' ? file.content.split(/\r?\n/) : [];
    const fnMap: Record<string, string> = {};
    const startLine = analytics.bodyStartLine;

    for (let i = startLine; i < rawLines.length; i++) {
      const m = rawLines[i].match(/^\[\^([^\]]+)\]:\s+(.+)$/);
      if (m) fnMap[m[1]] = m[2];
    }

    type Block =
      | { type: 'heading'; level: number; text: string; id: string }
      | { type: 'hr' }
      | { type: 'toc' }
      | { type: 'embed'; target: string; heading?: string }
      | { type: 'synced'; syncId: string }
      | { type: 'database'; dbId: string }
      | { type: 'mediaEmbed'; kind: string; src: string }
      | { type: 'toggle'; title: string; lines: string[] }
      | { type: 'columns'; cols: string[][] }
      | { type: 'bookmark'; title: string; url: string; description: string }
      | { type: 'progress'; label: string; percent: number }
      | { type: 'math'; tex: string }
      | { type: 'fence'; lang: string; code: string }
      | { type: 'callout'; kind: string; title: string; lines: string[] }
      | { type: 'blockquote'; lines: string[] }
      | { type: 'table'; headers: string[]; aligns: Array<'left' | 'center' | 'right'>; rows: string[][] }
      | { type: 'list'; ordered: boolean; items: Array<{ text: string; lineIndex: number; task?: boolean; checked?: boolean }> }
      | { type: 'paragraph'; text: string };

    const parsed: Block[] = [];
    let i = startLine;

    while (i < rawLines.length) {
      const line = rawLines[i];
      const trimmed = line.trim();

      if (!trimmed || /^\[\^([^\]]+)\]:\s+/.test(trimmed) || /^<!--\s*block-color:[a-z]+\s*-->$/i.test(trimmed)) {
        i++;
        continue;
      }

      if (trimmed.toLowerCase() === '[[toc]]') {
        parsed.push({ type: 'toc' });
        i++;
        continue;
      }

      // Synced Block: :::synced[id]
      const syncedMatch = trimmed.match(/^:::synced\[([^\]]+)\]$/i);
      if (syncedMatch) {
        parsed.push({ type: 'synced', syncId: syncedMatch[1].trim() });
        i++;
        continue;
      }

      // Inline Embedded Database: :::database[db-id]
      const dbMatch = trimmed.match(/^:::database\[([^\]]+)\]$/i);
      if (dbMatch) {
        parsed.push({ type: 'database', dbId: dbMatch[1].trim() });
        i++;
        continue;
      }

      // Rich Media Embed: :::embed[youtube|figma|pdf|video|audio|web](url)
      const mediaMatch = trimmed.match(/^:::embed\[([^\]]+)\]\(([^)]+)\)$/i);
      if (mediaMatch) {
        parsed.push({ type: 'mediaEmbed', kind: mediaMatch[1].trim(), src: mediaMatch[2].trim() });
        i++;
        continue;
      }

      // Notion Progress Bar: :::progress Label | 72%
      const progMatch = trimmed.match(/^:::progress\s+(.+?)\s*\|\s*(\d{1,3})%?$/i);
      if (progMatch) {
        parsed.push({
          type: 'progress',
          label: progMatch[1].trim(),
          percent: Math.min(100, Math.max(0, Number(progMatch[2]) || 0)),
        });
        i++;
        continue;
      }

      // Notion Collapsible Toggle Block: :::toggle Title ... :::
      const toggleMatch = trimmed.match(/^:::toggle\s+(.+)$/i);
      if (toggleMatch) {
        const tLines: string[] = [];
        i++;
        while (i < rawLines.length && rawLines[i].trim() !== ':::') {
          if (rawLines[i].trim()) tLines.push(rawLines[i]);
          i++;
        }
        if (i < rawLines.length && rawLines[i].trim() === ':::') i++;
        parsed.push({ type: 'toggle', title: toggleMatch[1].trim(), lines: tLines });
        continue;
      }

      // Notion Multi-Column Layout: :::columns ... ||| ... :::
      if (/^:::columns$/i.test(trimmed)) {
        const cols: string[][] = [[]];
        i++;
        while (i < rawLines.length && rawLines[i].trim() !== ':::') {
          if (rawLines[i].trim() === '|||') {
            cols.push([]);
          } else {
            cols[cols.length - 1].push(rawLines[i]);
          }
          i++;
        }
        if (i < rawLines.length && rawLines[i].trim() === ':::') i++;
        parsed.push({ type: 'columns', cols: cols.filter((c) => c.some((l) => l.trim())) });
        continue;
      }

      // Notion Web Bookmark Card: :::bookmark ... :::
      if (/^:::bookmark$/i.test(trimmed)) {
        let title = 'Web Bookmark';
        let url = '';
        let description = '';
        i++;
        while (i < rawLines.length && rawLines[i].trim() !== ':::') {
          const kv = rawLines[i].match(/^\s*(title|url|description)\s*:\s*(.+)$/i);
          if (kv) {
            const k = kv[1].toLowerCase();
            if (k === 'title') title = kv[2].trim();
            if (k === 'url') url = kv[2].trim();
            if (k === 'description') description = kv[2].trim();
          }
          i++;
        }
        if (i < rawLines.length && rawLines[i].trim() === ':::') i++;
        parsed.push({ type: 'bookmark', title, url, description });
        continue;
      }

      // Standalone Transclusion Embed: ![[Note]] or ![[Note#Heading]]
      const embedMatch = trimmed.match(/^!\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|[^\]]+)?\]\]$/);
      if (embedMatch) {
        parsed.push({
          type: 'embed',
          target: embedMatch[1].trim(),
          heading: embedMatch[2]?.trim(),
        });
        i++;
        continue;
      }

      if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        parsed.push({ type: 'hr' });
        i++;
        continue;
      }

      const fenceMatch = line.match(/^\s*(`{3,}|~{3,})\s*([a-zA-Z0-9_-]*)/);
      if (fenceMatch) {
        const fenceChar = fenceMatch[1][0];
        const fenceLen = fenceMatch[1].length;
        const lang = (fenceMatch[2] || '').toLowerCase();
        const buf: string[] = [];
        i++;
        while (i < rawLines.length) {
          const closeRe = new RegExp(`^\\s*${fenceChar}{${fenceLen},}\\s*$`);
          if (closeRe.test(rawLines[i])) {
            i++;
            break;
          }
          buf.push(rawLines[i]);
          i++;
        }
        const codeText = buf.join('\n');
        if (lang === 'math' || lang === 'latex') {
          parsed.push({ type: 'math', tex: codeText });
        } else {
          parsed.push({ type: 'fence', lang, code: codeText });
        }
        continue;
      }

      if (trimmed.startsWith('$$')) {
        if (trimmed.length > 4 && trimmed.endsWith('$$')) {
          parsed.push({ type: 'math', tex: trimmed.slice(2, -2) });
          i++;
          continue;
        }
        const buf: string[] = [];
        const rest = trimmed.slice(2).trim();
        if (rest) buf.push(rest);
        i++;
        while (i < rawLines.length) {
          if (rawLines[i].trim().endsWith('$$')) {
            const tail = rawLines[i].trim().slice(0, -2).trim();
            if (tail) buf.push(tail);
            i++;
            break;
          }
          buf.push(rawLines[i]);
          i++;
        }
        parsed.push({ type: 'math', tex: buf.join('\n') });
        continue;
      }

      const hMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
      if (hMatch) {
        const text = hMatch[2];
        parsed.push({
          type: 'heading',
          level: hMatch[1].length,
          text,
          id: `${slugifyHeading(text.replace(/[*_`[\]]/g, ''))}-${i}`,
        });
        i++;
        continue;
      }

      if (trimmed.startsWith('>')) {
        const firstLine = trimmed.replace(/^>\s?/, '');
        const calloutMatch = firstLine.match(/^\[!([A-Za-z]+)\]\s*(.*)$/);
        const qLines: string[] = [];
        if (!calloutMatch) qLines.push(firstLine);
        i++;
        while (i < rawLines.length && rawLines[i].trim().startsWith('>')) {
          qLines.push(rawLines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        if (calloutMatch) {
          parsed.push({
            type: 'callout',
            kind: calloutMatch[1].toUpperCase(),
            title: calloutMatch[2] || calloutMatch[1],
            lines: qLines,
          });
        } else {
          parsed.push({ type: 'blockquote', lines: qLines });
        }
        continue;
      }

      if (
        trimmed.includes('|') &&
        i + 1 < rawLines.length &&
        /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(rawLines[i + 1].trim())
      ) {
        const headers = splitMarkdownTableRow(line);
        const aligns = splitMarkdownTableRow(rawLines[i + 1]).map((seg) => {
          if (seg.startsWith(':') && seg.endsWith(':')) return 'center' as const;
          if (seg.endsWith(':')) return 'right' as const;
          return 'left' as const;
        });
        const rows: string[][] = [];
        i += 2;
        while (i < rawLines.length && rawLines[i].trim().includes('|') && rawLines[i].trim() !== '') {
          rows.push(splitMarkdownTableRow(rawLines[i]));
          i++;
        }
        parsed.push({ type: 'table', headers, aligns, rows });
        continue;
      }

      const ulMatch = line.match(/^\s*[-*+]\s+(.+)$/);
      const olMatch = line.match(/^\s*\d+\.\s+(.+)$/);
      if (ulMatch || olMatch) {
        const ordered = !!olMatch;
        const items: Array<{ text: string; lineIndex: number; task?: boolean; checked?: boolean }> = [];
        while (i < rawLines.length) {
          const cur = rawLines[i];
          const m = ordered ? cur.match(/^\s*\d+\.\s+(.+)$/) : cur.match(/^\s*[-*+]\s+(.+)$/);
          if (!m) break;
          const rawItem = m[1];
          const tMatch = !ordered ? rawItem.match(/^\[([ xX])\]\s+(.+)$/) : null;
          if (tMatch) {
            items.push({
              text: tMatch[2],
              lineIndex: i,
              task: true,
              checked: tMatch[1].toLowerCase() === 'x',
            });
          } else {
            items.push({ text: rawItem, lineIndex: i });
          }
          i++;
        }
        parsed.push({ type: 'list', ordered, items });
        continue;
      }

      const pLines: string[] = [line];
      i++;
      while (
        i < rawLines.length &&
        rawLines[i].trim() !== '' &&
        !/^(#{1,6}\s|```|~~~|\$\$|>|\s*[-*+]\s|\s*\d+\.\s|\[\[toc\]\]|!\[\[|:::|(?:-{3,}|\*{3,}|_{3,})$)/i.test(
          rawLines[i].trim()
        )
      ) {
        pLines.push(rawLines[i]);
        i++;
      }
      parsed.push({ type: 'paragraph', text: pLines.join(' ') });
    }

    return { footnotes: fnMap, blocks: parsed };
  }, [file.content, file.detectedType, analytics.bodyStartLine]);

  // Auto-detected non-markdown viewers (placed after hooks to strictly obey Rules of Hooks)
  if (file.detectedType === 'csv') {
    return (
      <div style={{ paddingInline: 'var(--layout-pad)' }} className="max-w-4xl mx-auto pt-2 safe-pb-content overflow-x-hidden min-w-0 [overflow-wrap:anywhere]">
        <div className="mb-4 pb-3 border-b border-[#E2E8F0] dark:border-[#232832]">
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9] [overflow-wrap:anywhere]">{file.name}</h1>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
            Auto-detected CSV dataset · {file.content.split(/\r?\n/).length} lines
          </p>
        </div>
        <CsvTableBlock code={file.content} />
      </div>
    );
  }

  if (file.detectedType === 'code' || file.detectedType === 'json') {
    return (
      <div style={{ paddingInline: 'var(--layout-pad)' }} className="max-w-4xl mx-auto pt-2 safe-pb-content overflow-x-hidden min-w-0 [overflow-wrap:anywhere]">
        <div className="mb-4 pb-3 border-b border-[#E2E8F0] dark:border-[#232832]">
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9] [overflow-wrap:anywhere]">{file.name}</h1>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
            Auto-detected {file.language || file.detectedType} file · {analytics.charCount} chars
          </p>
        </div>
        <CodeBlock
          code={file.content}
          language={file.language || file.extension}
          showLineNumbers={readerPrefs.showLineNumbers}
        />
      </div>
    );
  }

  if (file.detectedType === 'latex') {
    return (
      <div style={{ paddingInline: 'var(--layout-pad)' }} className="max-w-4xl mx-auto pt-2 safe-pb-content overflow-x-hidden min-w-0 [overflow-wrap:anywhere]">
        <div className="mb-4 pb-3 border-b border-[#E2E8F0] dark:border-[#232832]">
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9] [overflow-wrap:anywhere]">{file.name}</h1>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">Auto-detected LaTeX document</p>
        </div>
        <div
          className="p-5 rounded-lg border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-x-auto"
          dangerouslySetInnerHTML={{ __html: renderKatex(file.content, true) }}
        />
      </div>
    );
  }

  // Inline tokenizer supporting multiple chained [[Note]], @remind(...), @date(...), @today, @tomorrow, @[Page], bare https:// URLs, and relative [text](file.md) links
  const renderInline = (text: string, keyPrefix: string, depth = 0): React.ReactNode[] => {
    if (depth > 6) return [text];
    const tokens: React.ReactNode[] = [];
    const regex =
      /(\$\$[^$\n]+\$\$|\$[^$\n]+\$|`[^`\n]+`|!?\[\[[^\]]+\]\]|\[@([a-zA-Z0-9_-]+)\]|\[\^([^\]]+)\]|!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|<kbd>([^<]+)<\/kbd>|\*\*\*([^*]+)\*\*\*|\*\*([^*]+)\*\*|\*([^*\n]+)\*|~~([^~]+)~~|==([^=]+)==|\^([^\s^]+)\^|~([^\s~]+)~|:([a-z0-9_]+):|@due\((\d{4}-\d{2}-\d{2})\)|@remind\((\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?(?:\s*\|\s*([^)]+))?\)|@date\((\d{4}-\d{2}-\d{2})\)|@\[(?!\!)([^\]]+)\]|@(today|tomorrow)\b|(?<=^|\s)#([a-zA-Z][a-zA-Z0-9/_-]{1,28})\b|(https?:\/\/[^\s<>()]+))/g;

    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let idx = 0;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        tokens.push(text.slice(lastIndex, match.index));
      }
      const full = match[0];
      const k = `${keyPrefix}-${idx++}`;

      if (full.startsWith('$$') && full.endsWith('$$')) {
        tokens.push(
          <span
            key={k}
            dangerouslySetInnerHTML={{ __html: renderKatex(full.slice(2, -2), false) }}
          />
        );
      } else if (full.startsWith('$') && full.endsWith('$')) {
        tokens.push(
          <span
            key={k}
            dangerouslySetInnerHTML={{ __html: renderKatex(full.slice(1, -1), false) }}
          />
        );
      } else if (full.startsWith('`') && full.endsWith('`')) {
        tokens.push(
          <code
            key={k}
            className="px-1.5 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-[#1A1F27] border border-[#E2E8F0] dark:border-[#232832] text-[0.875em] font-mono text-[#0F172A] dark:text-[#E2E8F0] [overflow-wrap:anywhere] [box-decoration-break:clone]"
          >
            {full.slice(1, -1)}
          </code>
        );
      } else if (full.startsWith('[[') || full.startsWith('![[')) {
        const isEmbed = full.startsWith('![[');
        const inner = full.replace(/^!?\[\[|\]\]$/g, '');
        const [pathPart, aliasPart] = inner.split('|');
        const [targetRaw, headingRaw] = pathPart.split('#');
        const target = targetRaw.trim();
        const heading = headingRaw?.trim();
        const label = (aliasPart || (heading ? `${target} › ${heading}` : target)).trim();
        const exists = !!findVaultFile(target);

        tokens.push(
          <a
            key={k}
            href="#"
            role="button"
            onClick={(e) => {
              e.preventDefault();
              onWikilinkClick(target, heading);
            }}
            title={
              exists
                ? `Open ${target}${heading ? ` #${heading}` : ''}`
                : `Create & open ${target}.md`
            }
            className={`inline text-left underline underline-offset-4 [overflow-wrap:anywhere] font-medium cursor-pointer transition-colors ${
              exists
                ? 'text-[#1D4ED8] dark:text-[#3B82F6] decoration-[#1D4ED8]/35 dark:decoration-[#3B82F6]/45 hover:decoration-[#1D4ED8]'
                : 'text-[#64748B] decoration-dashed hover:text-[#1D4ED8]'
            }`}
          >
            {isEmbed && <FileText className="inline-block w-3 h-3 align-[-0.12em] mr-1" />}
            {label}
          </a>
        );
      } else if (match[2]) {
        const citeKey = match[2];
        tokens.push(
          <a
            key={k}
            href="#"
            role="button"
            onClick={(e) => {
              e.preventDefault();
              onCitationClick?.(citeKey);
            }}
            className="inline text-left font-mono text-xs text-[#1D4ED8] dark:text-[#3B82F6] hover:underline cursor-pointer"
            title={`View citation ${citeKey}`}
          >
            [{citeKey}]
          </a>
        );
      } else if (match[3]) {
        const fnId = match[3];
        tokens.push(
          <a
            key={k}
            href={`#fn-${fnId}`}
            className="text-[#1D4ED8] dark:text-[#3B82F6] text-xs font-mono align-super hover:underline ml-0.5"
          >
            [{fnId}]
          </a>
        );
      } else if (match[4] !== undefined && match[5]) {
        const altText = match[4];
        const rawSrc = match[5].trim();
        const isVaultMedia = rawSrc.startsWith('foliomd-media://');
        const asset = isVaultMedia ? resolveMediaAsset(rawSrc) : undefined;

        const finalSrc = asset
          ? sanitizeMediaUrl(asset.dataUrl)
          : sanitizeMediaUrl(rawSrc, mediaAssets);
        if (!finalSrc) {
          tokens.push(
            <span
              key={k}
              className="my-2.5 flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] text-xs text-[#64748B]"
            >
              <ImageOff className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isVaultMedia
                  ? `Attachment unavailable (${altText || rawSrc.replace('foliomd-media://', '')})`
                  : `Blocked or invalid image source (${altText || 'Image'})`}
              </span>
            </span>
          );
        } else {
          const caption = altText || asset?.name || 'Attached Image';
          const meta = asset ? `${asset.width}×${asset.height} · ${Math.max(1, Math.round(asset.sizeBytes / 1024))} KB` : undefined;
          tokens.push(
            <span key={k} className="block my-4">
              <button
                type="button"
                onClick={() => setLightboxImg({ src: finalSrc, alt: caption, meta })}
                className="group relative block max-w-full rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden text-left cursor-zoom-in"
                title="Click to inspect full image"
              >
                <img
                  src={finalSrc}
                  alt={caption}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-[440px] object-contain block"
                />
                <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/90 dark:bg-[#0B0D10]/85 border border-[#E2E8F0] dark:border-[#232832] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[#0F172A] dark:text-[#F1F5F9]">
                  <Maximize2 className="w-3.5 h-3.5" />
                </span>
              </button>
              {altText && (
                <span className="block mt-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {altText}
                </span>
              )}
            </span>
          );
        }
      } else if (match[6] && match[7]) {
        const label = match[6];
        const href = match[7].trim();
        // Internal relative .md markdown links resolve directly inside vault!
        if (/\.md(#.*)?$/i.test(href) && !/^https?:\/\//i.test(href)) {
          const [mdFile, mdHash] = href.split('#');
          const rawName = mdFile.replace(/^\.?\//, '');
          let cleanName = rawName;
          try {
            cleanName = decodeURIComponent(rawName);
          } catch {
            cleanName = rawName;
          }
          tokens.push(
            <a
              key={k}
              href="#"
              role="button"
              onClick={(e) => {
                e.preventDefault();
                onWikilinkClick(cleanName, mdHash);
              }}
              className="inline text-left text-[#1D4ED8] dark:text-[#3B82F6] underline underline-offset-4 hover:opacity-80 font-medium cursor-pointer break-words"
              title={`Open vault file ${cleanName}`}
            >
              {label}
            </a>
          );
        } else {
          const safeHref = sanitizeExternalUrl(href);
          if (!safeHref) {
            tokens.push(<span key={k} className="[overflow-wrap:anywhere]">{label}</span>);
          } else {
            const remoteMd = resolveRemoteMarkdownUrl(safeHref);
            tokens.push(
              <a
                key={k}
                href={safeHref}
                target={safeHref.startsWith('#') ? undefined : '_blank'}
                rel={safeHref.startsWith('#') ? undefined : 'noopener noreferrer'}
                onClick={(e) => {
                  if (remoteMd && onImportRemoteMarkdownUrl) {
                    e.preventDefault();
                    onImportRemoteMarkdownUrl(safeHref);
                    return;
                  }
                  if (!safeHref.startsWith('#') && isNativeAndroid()) {
                    e.preventDefault();
                    void openSafeExternalUrl(safeHref);
                  }
                }}
                title={remoteMd ? `Fetch & save ${remoteMd.fileName} into vault` : safeHref}
                className="inline text-left text-[#1D4ED8] dark:text-[#3B82F6] underline underline-offset-4 hover:opacity-80 [overflow-wrap:anywhere]"
              >
                {label}
              </a>
            );
          }
        }
      } else if (match[8]) {
        tokens.push(
          <kbd
            key={k}
            className="inline px-1.5 py-0.5 text-xs font-mono rounded-md border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] text-[#0F172A] dark:text-[#F1F5F9] [box-decoration-break:clone]"
          >
            {match[8]}
          </kbd>
        );
      } else if (match[9]) {
        tokens.push(
          <strong key={k} className="font-bold italic">
            {renderInline(match[9], k, depth + 1)}
          </strong>
        );
      } else if (match[10]) {
        tokens.push(
          <strong key={k} className="font-semibold text-[#0F172A] dark:text-white">
            {renderInline(match[10], k, depth + 1)}
          </strong>
        );
      } else if (match[11]) {
        tokens.push(
          <em key={k} className="italic">
            {renderInline(match[11], k, depth + 1)}
          </em>
        );
      } else if (match[12]) {
        tokens.push(
          <del key={k} className="line-through text-[#64748B]">
            {match[12]}
          </del>
        );
      } else if (match[13]) {
        tokens.push(
          <mark
            key={k}
            className="px-1 rounded-md bg-[#FEF08A]/70 dark:bg-[#854D0E]/50 text-[#0F172A] dark:text-[#FEF9C3] [box-decoration-break:clone]"
          >
            {match[13]}
          </mark>
        );
      } else if (match[14]) {
        tokens.push(<sup key={k}>{match[14]}</sup>);
      } else if (match[15]) {
        tokens.push(<sub key={k}>{match[15]}</sub>);
      } else if (match[16]) {
        const emojiKey = match[16];
        tokens.push(
          <span key={k}>
            {Object.prototype.hasOwnProperty.call(EMOJI_MAP, emojiKey) ? EMOJI_MAP[emojiKey] : full}
          </span>
        );
      } else if (match[17]) {
        tokens.push(
          <span
            key={k}
            className="ml-1.5 font-mono text-xs text-[#B45309] dark:text-[#F59E0B] tabular-nums"
          >
            Due {match[17]}
          </span>
        );
      } else if (match[18]) {
        tokens.push(
          <InlineReminderChip key={k} date={match[18]} time={match[19]} label={match[20]?.trim()} />
        );
      } else if (match[21]) {
        tokens.push(<InlineDateMentionChip key={k} date={match[21]} />);
      } else if (match[22]) {
        const pageMention = match[22].trim();
        tokens.push(
          <a
            key={k}
            href="#"
            role="button"
            onClick={(e) => {
              e.preventDefault();
              onWikilinkClick(pageMention);
            }}
            className="inline text-left px-1.5 py-0.5 rounded-md bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#60A5FA] text-xs font-medium hover:underline cursor-pointer break-words [box-decoration-break:clone]"
          >
            <FileText className="inline-block w-3 h-3 align-[-0.12em] mr-1" />
            @{pageMention}
          </a>
        );
      } else if (match[23]) {
        const now = new Date();
        const targetDate =
          match[23] === 'tomorrow'
            ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
            : now;
        const iso = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}`;
        tokens.push(<InlineDateMentionChip key={k} date={iso} />);
      } else if (match[24]) {
        const tag = match[24];
        tokens.push(
          <a
            key={k}
            href="#"
            role="button"
            onClick={(e) => {
              e.preventDefault();
              onTagClick(tag);
            }}
            className="inline text-left text-[#1D4ED8] dark:text-[#3B82F6] hover:underline font-medium cursor-pointer [overflow-wrap:anywhere]"
          >
            #{tag}
          </a>
        );
      } else if (match[25]) {
        const rawUrlMatch = match[25];
        const trailingPunctMatch = rawUrlMatch.match(/([.,;:!?)]+)$/);
        const trailingPunct = trailingPunctMatch ? trailingPunctMatch[1] : '';
        const cleanUrl = trailingPunct ? rawUrlMatch.slice(0, -trailingPunct.length) : rawUrlMatch;
        const safeUrl = sanitizeExternalUrl(cleanUrl);
        if (!safeUrl) {
          tokens.push(<span key={k} className="[overflow-wrap:anywhere]">{rawUrlMatch}</span>);
        } else {
          const remoteMd = resolveRemoteMarkdownUrl(safeUrl);
          tokens.push(
            <React.Fragment key={k}>
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (remoteMd && onImportRemoteMarkdownUrl) {
                    e.preventDefault();
                    onImportRemoteMarkdownUrl(safeUrl);
                    return;
                  }
                  if (isNativeAndroid()) {
                    e.preventDefault();
                    void openSafeExternalUrl(safeUrl);
                  }
                }}
                title={remoteMd ? `Tap to fetch & save ${remoteMd.fileName} content into vault` : safeUrl}
                className="inline text-left text-[#1D4ED8] dark:text-[#3B82F6] underline underline-offset-4 hover:opacity-80 break-all [overflow-wrap:anywhere]"
              >
                {remoteMd ? (
                  <>
                    <FileText className="inline-block w-3 h-3 align-[-0.12em] mr-1" />
                    {remoteMd.fileName}
                  </>
                ) : (
                  cleanUrl
                )}
              </a>
              {trailingPunct}
            </React.Fragment>
          );
        }
      } else {
        tokens.push(full);
      }

      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      tokens.push(text.slice(lastIndex));
    }
    return tokens;
  };

  const widthClass = file.fullWidth
    ? 'max-w-6xl'
    : readerPrefs.maxWidth === 'compact'
    ? 'max-w-2xl'
    : readerPrefs.maxWidth === 'wide'
    ? 'max-w-5xl'
    : 'max-w-3xl';

  const fm = analytics.frontmatter;
  const hasFm = Object.keys(fm).length > 0;
  const footnoteEntries = Object.entries(footnotes);

  const calloutLabelStyle = (kind: string) => {
    switch (kind) {
      case 'WARNING':
      case 'CAUTION':
        return 'text-[#B45309] dark:text-[#F59E0B]';
      case 'DANGER':
      case 'ERROR':
        return 'text-[#B91C1C] dark:text-[#F87171]';
      case 'TIP':
      case 'SUCCESS':
      case 'IDEA':
        return 'text-[#15803D] dark:text-[#22C55E]';
      case 'IMPORTANT':
        return 'text-[#7C3AED] dark:text-[#A78BFA]';
      default:
        return 'text-[#1D4ED8] dark:text-[#3B82F6]';
    }
  };

  return (
    <article
      style={{
        fontSize: `${readerPrefs.fontSize}px`,
        paddingInline: 'var(--layout-pad)',
      }}
      className={`${widthClass} w-full min-w-0 overflow-x-hidden mx-auto ${
        embedded ? 'py-3' : 'pt-1.5 safe-pb-content'
      } leading-[1.72] [overflow-wrap:anywhere] text-[#0F172A] dark:text-[#E2E8F0] ${
        readerPrefs.serifMode ? 'font-serif-reading' : ''
      }`}
    >
      {onUpdatePageMeta && onAddPageProperty && onUpdatePageProperty && onDeletePageProperty && onToggleStar && onDuplicate && (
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
      )}
      {readerPrefs.showFrontmatter && hasFm && (
        <div className="mb-3 pb-2.5 border-b border-[#E2E8F0] dark:border-[#232832] flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475569] dark:text-[#94A3B8]">
          {fm.course && <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{fm.course}</span>}
          {fm.course && <span aria-hidden="true">·</span>}
          {fm.status && (
            <>
              <span>{fm.status}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          {fm.due && (
            <>
              <span className="font-mono tabular-nums text-[#B45309] dark:text-[#F59E0B]">
                Due {fm.due}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="tabular-nums">{analytics.wordCount} words</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{analytics.readingTimeMin} min read</span>
          {analytics.tags.length > 0 &&
            analytics.tags.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onTagClick(t)}
                className="text-[#1D4ED8] dark:text-[#3B82F6] hover:underline"
              >
                #{t}
              </button>
            ))}
        </div>
      )}

      <div className="min-w-0 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
      {blocks.map((block, bIdx) => {
        switch (block.type) {
          case 'synced':
            return (
              <SyncedBlockWidget
                key={bIdx}
                syncId={block.syncId}
                syncedBlock={
                  Object.prototype.hasOwnProperty.call(syncedBlocks, block.syncId)
                    ? syncedBlocks[block.syncId]
                    : undefined
                }
                onUpdateSyncedBlock={file.locked ? undefined : onUpdateSyncedBlock}
              />
            );

          case 'database':
            return (
              <InlineDatabaseWidget
                key={bIdx}
                databaseId={block.dbId}
                databases={databases}
                onUpdateCell={file.locked ? undefined : onUpdateDatabaseCell}
                onAddRow={file.locked ? undefined : onAddDatabaseRowSimple}
                onOpenDatabases={onOpenDatabases}
              />
            );

          case 'mediaEmbed':
            return (
              <RichMediaEmbedWidget
                key={bIdx}
                kind={block.kind}
                src={block.src}
                mediaAssets={mediaAssets}
              />
            );

          case 'toggle':
            return (
              <ToggleAccordionBlock
                key={bIdx}
                title={block.title}
                lines={block.lines}
                renderInline={renderInline}
                idPrefix={`tg-${bIdx}`}
              />
            );

          case 'progress':
            return (
              <div
                key={bIdx}
                className="my-5 p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B]"
              >
                <div className="flex items-center justify-between text-xs font-semibold mb-2">
                  <span className="text-[#0F172A] dark:text-[#F1F5F9]">{block.label}</span>
                  <span className="font-mono tabular-nums text-[#1D4ED8] dark:text-[#3B82F6]">
                    {block.percent}%
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#E2E8F0] dark:bg-[#232832] overflow-hidden">
                  <div
                    style={{ width: `${block.percent}%` }}
                    className="h-full rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] transition-all duration-300"
                  />
                </div>
              </div>
            );

          case 'columns': {
            const colGrid =
              block.cols.length >= 3
                ? 'grid-cols-1 md:grid-cols-3'
                : 'grid-cols-1 md:grid-cols-2';
            return (
              <div key={bIdx} className={`my-5 grid ${colGrid} gap-3`}>
                {block.cols.map((colLines, ci) => (
                  <div
                    key={ci}
                    className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-1.5 text-sm"
                  >
                    {colLines.map((cl, cli) => {
                      const t = cl.trim();
                      if (!t) return null;
                      if (/^###\s+/.test(t)) {
                        return (
                          <div
                            key={cli}
                            className="font-display font-bold text-sm text-[#0F172A] dark:text-[#F1F5F9] pb-1"
                          >
                            {renderInline(t.replace(/^###\s+/, ''), `col-${bIdx}-${ci}-${cli}`)}
                          </div>
                        );
                      }
                      const b = t.match(/^[-*+]\s+(.+)$/);
                      if (b) {
                        return (
                          <div key={cli} className="flex items-start gap-2">
                            <span className="text-[#64748B]">•</span>
                            <span>{renderInline(b[1], `col-${bIdx}-${ci}-${cli}`)}</span>
                          </div>
                        );
                      }
                      return (
                        <p key={cli}>{renderInline(t, `col-${bIdx}-${ci}-${cli}`)}</p>
                      );
                    })}
                  </div>
                ))}
              </div>
            );
          }

          case 'bookmark': {
            const safeBookmarkUrl = sanitizeExternalUrl(block.url);
            let domain = block.url;
            try {
              if (safeBookmarkUrl) {
                domain = new URL(safeBookmarkUrl).hostname.replace(/^www\./, '');
              }
            } catch {
              // keep raw
            }
            return (
              <a
                key={bIdx}
                href={safeBookmarkUrl || '#'}
                target={safeBookmarkUrl ? '_blank' : undefined}
                rel={safeBookmarkUrl ? 'noopener noreferrer' : undefined}
                onClick={(e) => {
                  if (!safeBookmarkUrl) {
                    e.preventDefault();
                    return;
                  }
                  if (isNativeAndroid()) {
                    e.preventDefault();
                    void openSafeExternalUrl(safeBookmarkUrl);
                  }
                }}
                className="my-5 flex items-center justify-between gap-4 p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] transition-colors no-underline group"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA] truncate">
                    {block.title}
                  </div>
                  {block.description && (
                    <div className="text-xs text-[#64748B] dark:text-[#94A3B8] line-clamp-2 mt-1">
                      {block.description}
                    </div>
                  )}
                  <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-mono text-[#64748B] truncate max-w-full">
                    <Globe className="w-3 h-3 shrink-0" />
                    <span className="truncate">{domain || 'External Link'}</span>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] inline-flex items-center justify-center text-[#1D4ED8] dark:text-[#3B82F6] shrink-0">
                  <ExternalLink className="w-4 h-4" />
                </div>
              </a>
            );
          }

          case 'embed': {
            const mediaAsset = resolveMediaAsset(block.target);
            if (mediaAsset) {
              const meta = `${mediaAsset.width}×${mediaAsset.height} · ${Math.max(1, Math.round(mediaAsset.sizeBytes / 1024))} KB`;
              return (
                <figure key={bIdx} className="my-5">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImg({ src: mediaAsset.dataUrl, alt: mediaAsset.name, meta })
                    }
                    className="group relative block max-w-full rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden cursor-zoom-in"
                    title="Click to zoom image"
                  >
                    <img
                      src={mediaAsset.dataUrl}
                      alt={mediaAsset.name}
                      className="max-w-full max-h-[460px] object-contain block"
                    />
                    <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/90 dark:bg-[#0B0D10]/85 border border-[#E2E8F0] dark:border-[#232832] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[#0F172A] dark:text-[#F1F5F9]">
                      <Maximize2 className="w-3.5 h-3.5" />
                    </span>
                  </button>
                  <figcaption className="mt-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {mediaAsset.name} · {meta}
                  </figcaption>
                </figure>
              );
            }

            const targetFile = findVaultFile(block.target);
            const excerpt = targetFile ? extractEmbeddedExcerpt(targetFile, block.heading) : null;
            return (
              <div
                key={bIdx}
                className="my-5 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#232832] text-xs">
                  <div className="flex items-center gap-1.5 font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">
                    <FileText className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                    <span className="truncate">{block.target}</span>
                    {block.heading && (
                      <span className="inline-flex items-center gap-0.5 text-[#64748B]">
                        <Hash className="w-3 h-3" />
                        {block.heading}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onWikilinkClick(block.target, block.heading)}
                    className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#E2E8F0] dark:hover:bg-[#232832] text-[#1D4ED8] dark:text-[#3B82F6] transition-colors"
                    title="Open embedded note"
                    aria-label={`Open ${block.target}`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="p-3.5 text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed space-y-1.5">
                  {excerpt ? (
                    excerpt
                      .split('\n')
                      .map((line) => line.trim())
                      .filter(Boolean)
                      .map((line, li) => (
                        <div
                          key={li}
                          className={
                            line.startsWith('#')
                              ? 'font-semibold text-[#0F172A] dark:text-[#F1F5F9]'
                              : ''
                          }
                        >
                          {renderInline(line.replace(/^#{1,6}\s+/, ''), `emb-${bIdx}-${li}`)}
                        </div>
                      ))
                  ) : (
                    <span className="italic text-xs">
                      Embedded note "{block.target}" not found yet. Click the open icon to create it.
                    </span>
                  )}
                </div>
              </div>
            );
          }

          case 'heading': {
            const Tag = (`h${Math.min(6, block.level)}` as unknown) as React.ElementType;
            const sizeMap: Record<number, string> = {
              1: 'text-2xl sm:text-3xl font-bold tracking-tight mt-1 mb-3 pb-2 border-b border-[#E2E8F0] dark:border-[#232832]',
              2: 'text-xl sm:text-2xl font-bold tracking-tight mt-6 mb-2.5',
              3: 'text-lg font-semibold mt-5 mb-2',
              4: 'text-base font-semibold mt-4 mb-1.5',
              5: 'text-sm font-semibold mt-3.5 mb-1.5',
              6: 'text-xs font-semibold mt-3.5 mb-1.5 text-[#475569] dark:text-[#94A3B8]',
            };
            return (
              <Tag
                key={bIdx}
                id={block.id}
                className={`font-display text-[#0F172A] dark:text-[#F8FAFC] safe-scroll-mt [overflow-wrap:anywhere] ${sizeMap[block.level]}`}
              >
                {renderInline(block.text, `h-${bIdx}`)}
              </Tag>
            );
          }

          case 'hr':
            return <hr key={bIdx} className="my-7 border-t border-[#E2E8F0] dark:border-[#232832]" />;

          case 'toc':
            return (
              <nav
                key={bIdx}
                aria-label="Table of Contents"
                className="my-5 p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B]"
              >
                <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-2">
                  Table of Contents
                </div>
                <ul className="space-y-1 text-sm">
                  {analytics.headings.map((h) => (
                    <li key={h.id} style={{ paddingLeft: `${Math.max(0, h.level - 1) * 14}px` }}>
                      <a
                        href={`#${h.id}`}
                        className="text-[#475569] dark:text-[#94A3B8] hover:text-[#1D4ED8] dark:hover:text-[#3B82F6] transition-colors"
                      >
                        {h.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            );

          case 'math':
            return (
              <div
                key={bIdx}
                className="my-5 px-4 py-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-x-auto no-scrollbar"
                dangerouslySetInnerHTML={{ __html: renderKatex(block.tex, true) }}
              />
            );

          case 'fence': {
            if (block.lang === 'mermaid') {
              return <MermaidBlock key={bIdx} code={block.code} theme={theme} />;
            }
            if (block.lang === 'plot' || block.lang === 'chart') {
              return <MathPlotBlock key={bIdx} code={block.code} mode={block.lang} />;
            }
            if (block.lang === 'html-preview') {
              return <HtmlSandboxBlock key={bIdx} code={block.code} />;
            }
            if (block.lang === 'csv') {
              return <CsvTableBlock key={bIdx} code={block.code} />;
            }
            if (block.lang === 'tree' || block.lang === 'dir') {
              return <DirectoryTreeBlock key={bIdx} code={block.code} />;
            }
            if (block.lang === 'flashcard' || block.lang === 'cards') {
              return <InlineFlashcardBlock key={bIdx} code={block.code} />;
            }
            return (
              <CodeBlock
                key={bIdx}
                code={block.code}
                language={block.lang}
                showLineNumbers={readerPrefs.showLineNumbers}
              />
            );
          }

          case 'callout':
            return (
              <div
                key={bIdx}
                className="my-5 p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B]"
              >
                <div className={`text-xs font-semibold mb-1.5 ${calloutLabelStyle(block.kind)}`}>
                  {block.kind} · {block.title}
                </div>
                <div className="text-sm leading-relaxed text-[#0F172A] dark:text-[#E2E8F0] space-y-1.5">
                  {block.lines
                    .filter((l) => l.trim().length > 0)
                    .map((l, li) => (
                      <p key={li}>{renderInline(l, `co-${bIdx}-${li}`)}</p>
                    ))}
                </div>
              </div>
            );

          case 'blockquote':
            return (
              <blockquote
                key={bIdx}
                className="my-5 px-4 py-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-[#475569] dark:text-[#CBD5E1] italic space-y-1.5"
              >
                {block.lines
                  .filter((l) => l.trim().length > 0)
                  .map((l, li) => (
                    <p key={li}>{renderInline(l, `bq-${bIdx}-${li}`)}</p>
                  ))}
              </blockquote>
            );

          case 'table':
            return (
              <div
                key={bIdx}
                className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] overflow-hidden"
              >
                <div className="table-scroll-container">
                  <table className="folio-readable-table text-sm">
                    <thead>
                      <tr className="bg-[#F8F9FA] dark:bg-[#13161B] border-b border-[#E2E8F0] dark:border-[#232832]">
                        {block.headers.map((h, hi) => (
                          <th
                            key={hi}
                            style={{ textAlign: block.aligns[hi] || 'left' }}
                            className="px-4 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap"
                          >
                            {renderInline(h, `th-${bIdx}-${hi}`)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {block.rows.map((r, ri) => (
                        <tr
                          key={ri}
                          className="border-b last:border-b-0 border-[#E2E8F0] dark:border-[#232832] hover:bg-[#F8F9FA]/70 dark:hover:bg-[#13161B]/60 transition-colors"
                        >
                          {block.headers.map((_, ci) => (
                            <td
                              key={ci}
                              style={{ textAlign: block.aligns[ci] || 'left' }}
                              className="px-4 py-2.5 tabular-nums text-[#0F172A] dark:text-[#E2E8F0]"
                            >
                              {renderInline(r[ci] ?? '', `td-${bIdx}-${ri}-${ci}`)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );

          case 'list': {
            const ListTag = block.ordered ? 'ol' : 'ul';
            const hasTasks = block.items.some((it) => it.task);
            return (
              <ListTag
                key={bIdx}
                className={`my-4 space-y-1.5 ${
                  hasTasks
                    ? 'list-none pl-0'
                    : block.ordered
                    ? 'list-decimal pl-6'
                    : 'list-disc pl-6'
                }`}
              >
                {block.items.map((item, ii) => {
                  if (item.task) {
                    return (
                      <li key={ii} className="flex items-start gap-2.5">
                        <CustomCheckbox
                          checked={!!item.checked}
                          onChange={() => onToggleTask(item.lineIndex)}
                          className="mt-1"
                          ariaLabel={`Toggle task: ${item.text}`}
                        />
                        <span className={item.checked ? 'line-through text-[#64748B]' : ''}>
                          {renderInline(item.text, `li-${bIdx}-${ii}`)}
                        </span>
                      </li>
                    );
                  }
                  return (
                    <li key={ii} className="pl-1">
                      {renderInline(item.text, `li-${bIdx}-${ii}`)}
                    </li>
                  );
                })}
              </ListTag>
            );
          }

          case 'paragraph': {
            const defMatch = block.text.match(/^([^:\n]{2,120})\s+::\s+(.+)$/);
            if (defMatch) {
              return (
                <div
                  key={bIdx}
                  className="my-4 p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B]"
                >
                  <div className="text-xs font-mono text-[#1D4ED8] dark:text-[#3B82F6] mb-1">
                    Flashcard Term
                  </div>
                  <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {renderInline(defMatch[1], `df-t-${bIdx}`)}
                  </div>
                  <div className="text-sm text-[#475569] dark:text-[#CBD5E1] mt-1">
                    {renderInline(defMatch[2], `df-d-${bIdx}`)}
                  </div>
                </div>
              );
            }
            return (
              <p key={bIdx} className="my-3.5 [overflow-wrap:anywhere]">
                {renderInline(block.text, `p-${bIdx}`)}
              </p>
            );
          }
        }
      })}
      </div>

      {footnoteEntries.length > 0 && (
        <section className="mt-10 pt-5 border-t border-[#E2E8F0] dark:border-[#232832] text-xs text-[#475569] dark:text-[#94A3B8] space-y-2">
          <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Footnotes</div>
          {footnoteEntries.map(([id, text]) => (
            <div key={id} id={`fn-${id}`} className="flex gap-2">
              <span className="font-mono text-[#1D4ED8] dark:text-[#3B82F6]">[{id}]</span>
              <span>{renderInline(text, `fn-${id}`)}</span>
            </div>
          ))}
        </section>
      )}

      {/* Fullscreen Image Lightbox */}
      <AnimatePresence>
        {lightboxImg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setLightboxImg(null)}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center safe-inset-modal"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-5xl max-h-[calc(100dvh-2.5rem-var(--sat)-var(--sab))] flex flex-col items-center gap-3"
            >
              <div className="w-full flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setLightboxImg(null)}
                  className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
                  aria-label="Close image preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <img
                src={lightboxImg.src}
                alt={lightboxImg.alt}
                className="max-w-full max-h-[calc(100dvh-8rem-var(--sat)-var(--sab))] rounded-2xl border border-white/15 object-contain bg-[#0B0D10]"
              />
              <div className="mt-3 text-xs text-white/90 text-center">
                <span className="font-medium">{lightboxImg.alt}</span>
                {lightboxImg.meta && <span className="text-white/60 ml-2">{lightboxImg.meta}</span>}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
});
