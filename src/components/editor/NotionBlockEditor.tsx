import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  GripVertical,
  Palette,
  Plus,
  RefreshCw,
  Trash2,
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
import { parseFrontmatter } from '../../utils/autoDetect';
import {
  InlineDatabaseWidget,
  RichMediaEmbedWidget,
  SyncedBlockWidget,
} from '../preview/NotionRichBlocks';
import { CustomCheckbox } from '../ui/FormControls';
import { AutoGrowTextarea } from './AutoGrowTextarea';
import { NotionPageHeader } from './NotionPageHeader';

export type NotionBlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'todo'
  | 'bullet'
  | 'numbered'
  | 'quote'
  | 'callout'
  | 'toggle'
  | 'code'
  | 'divider'
  | 'toc'
  | 'synced'
  | 'database'
  | 'embed'
  | 'progress'
  | 'raw';

export type BlockColor = 'default' | 'blue' | 'green' | 'amber' | 'rose' | 'purple' | 'slate';

export interface NotionBlock {
  id: string;
  type: NotionBlockType;
  text: string;
  checked?: boolean;
  meta?: string; // callout kind / code lang / toggle title / embed kind / synced id / db id / progress percent
  color?: BlockColor;
}

const BLOCK_COLOR_STYLES: Record<BlockColor, string> = {
  default: '',
  blue: 'bg-[#DBEAFE]/55 dark:bg-[#172554]/55 border-[#93C5FD]/60 dark:border-[#1D4ED8]/50',
  green: 'bg-[#DCFCE7]/55 dark:bg-[#142E22]/55 border-[#86EFAC]/60 dark:border-[#15803D]/50',
  amber: 'bg-[#FEF3C7]/65 dark:bg-[#342510]/55 border-[#FCD34D]/60 dark:border-[#B45309]/50',
  rose: 'bg-[#FEE2E2]/55 dark:bg-[#3A171C]/55 border-[#FCA5A5]/60 dark:border-[#B91C1C]/50',
  purple: 'bg-[#EDE9FE]/55 dark:bg-[#2E1065]/45 border-[#C4B5FD]/60 dark:border-[#7C3AED]/50',
  slate: 'bg-[#F1F5F9] dark:bg-[#1A1F27] border-[#CBD5E1] dark:border-[#333B48]',
};

const COLOR_DOTS: Array<{ id: BlockColor; label: string; swatch: string }> = [
  { id: 'default', label: 'Default', swatch: 'bg-white dark:bg-[#0B0D10] border border-[#CBD5E1]' },
  { id: 'blue', label: 'Blue', swatch: 'bg-[#3B82F6]' },
  { id: 'green', label: 'Green', swatch: 'bg-[#22C55E]' },
  { id: 'amber', label: 'Amber', swatch: 'bg-[#F59E0B]' },
  { id: 'rose', label: 'Rose', swatch: 'bg-[#EF4444]' },
  { id: 'purple', label: 'Purple', swatch: 'bg-[#8B5CF6]' },
  { id: 'slate', label: 'Slate', swatch: 'bg-[#64748B]' },
];

const TURN_INTO_OPTIONS: Array<{ type: NotionBlockType; label: string; badge: string }> = [
  { type: 'paragraph', label: 'Text Paragraph', badge: 'T' },
  { type: 'h1', label: 'Heading 1', badge: 'H1' },
  { type: 'h2', label: 'Heading 2', badge: 'H2' },
  { type: 'h3', label: 'Heading 3', badge: 'H3' },
  { type: 'todo', label: 'To-Do Checkbox', badge: '☑' },
  { type: 'bullet', label: 'Bulleted List', badge: '•' },
  { type: 'numbered', label: 'Numbered List', badge: '1.' },
  { type: 'quote', label: 'Quote Block', badge: '❝' },
  { type: 'callout', label: 'Callout Box', badge: '!' },
  { type: 'toggle', label: 'Toggle Accordion', badge: '▸' },
  { type: 'code', label: 'Code Block', badge: '</>' },
  { type: 'divider', label: 'Divider Line', badge: '—' },
  { type: 'toc', label: 'Table of Contents', badge: 'TOC' },
  { type: 'synced', label: 'Synced Block', badge: '↻' },
  { type: 'database', label: 'Inline Database', badge: 'DB' },
  { type: 'embed', label: 'Media / Web Embed', badge: '▶' },
];

/**
 * Lossless Markdown-to-NotionBlocks parser (preserves frontmatter outside body).
 */
export function markdownToNotionBlocks(content: string): {
  frontmatterRaw: string;
  blocks: NotionBlock[];
} {
  const { bodyStartLine } = parseFrontmatter(content);
  const allLines = content.split(/\r?\n/);
  const frontmatterRaw = bodyStartLine > 0 ? allLines.slice(0, bodyStartLine).join('\n') : '';
  const lines = allLines.slice(bodyStartLine);

  const blocks: NotionBlock[] = [];
  let i = 0;
  let seq = 0;
  const nextId = () => `blk-${seq++}`;

  while (i < lines.length) {
    let pendingColor: BlockColor = 'default';
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Optional block color comment: <!-- block-color:blue -->
    const colorComment = trimmed.match(/^<!--\s*block-color:([a-z]+)\s*-->$/i);
    if (colorComment) {
      pendingColor = (colorComment[1].toLowerCase() as BlockColor) || 'default';
      i++;
      if (i >= lines.length) break;
    }

    const curLine = lines[i];
    const curTrim = curLine.trim();

    if (curTrim.toLowerCase() === '[[toc]]') {
      blocks.push({ id: nextId(), type: 'toc', text: '', color: pendingColor });
      i++;
      continue;
    }

    const syncedM = curTrim.match(/^:::synced\[([^\]]+)\]$/i);
    if (syncedM) {
      blocks.push({ id: nextId(), type: 'synced', text: '', meta: syncedM[1].trim(), color: pendingColor });
      i++;
      continue;
    }

    const dbM = curTrim.match(/^:::database\[([^\]]+)\]$/i);
    if (dbM) {
      blocks.push({ id: nextId(), type: 'database', text: '', meta: dbM[1].trim(), color: pendingColor });
      i++;
      continue;
    }

    const embedM = curTrim.match(/^:::embed\[([^\]]+)\]\(([^)]+)\)$/i);
    if (embedM) {
      blocks.push({
        id: nextId(),
        type: 'embed',
        meta: embedM[1].trim(),
        text: embedM[2].trim(),
        color: pendingColor,
      });
      i++;
      continue;
    }

    const progM = curTrim.match(/^:::progress\s+(.+?)\s*\|\s*(\d{1,3})%?$/i);
    if (progM) {
      blocks.push({
        id: nextId(),
        type: 'progress',
        text: progM[1].trim(),
        meta: progM[2].trim(),
        color: pendingColor,
      });
      i++;
      continue;
    }

    const toggleM = curTrim.match(/^:::toggle\s+(.+)$/i);
    if (toggleM) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim() === ':::') i++;
      blocks.push({
        id: nextId(),
        type: 'toggle',
        meta: toggleM[1].trim(),
        text: buf.join('\n'),
        color: pendingColor,
      });
      continue;
    }

    // Preserve :::columns, :::bookmark as raw blocks so nothing gets lost
    if (/^:::(columns|bookmark)/i.test(curTrim)) {
      const buf: string[] = [curLine];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim() === ':::') {
        buf.push(lines[i]);
        i++;
      }
      blocks.push({ id: nextId(), type: 'raw', text: buf.join('\n'), color: pendingColor });
      continue;
    }

    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(curTrim)) {
      blocks.push({ id: nextId(), type: 'divider', text: '', color: pendingColor });
      i++;
      continue;
    }

    // Code fence
    const fenceM = curLine.match(/^\s*(`{3,}|~{3,})\s*([a-zA-Z0-9_-]*)/);
    if (fenceM) {
      const lang = fenceM[2] || '';
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^\s*(`{3,}|~{3,})\s*$/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({
        id: nextId(),
        type: 'code',
        meta: lang,
        text: buf.join('\n'),
        color: pendingColor,
      });
      continue;
    }

    // Multi-line $$ math or Markdown table -> keep cleanly as raw block
    if (curTrim.startsWith('$$')) {
      const buf: string[] = [curLine];
      i++;
      if (!(curTrim.length > 4 && curTrim.endsWith('$$'))) {
        while (i < lines.length) {
          buf.push(lines[i]);
          if (lines[i].trim().endsWith('$$')) {
            i++;
            break;
          }
          i++;
        }
      }
      blocks.push({ id: nextId(), type: 'raw', text: buf.join('\n'), color: pendingColor });
      continue;
    }

    if (
      curTrim.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())
    ) {
      const buf: string[] = [curLine, lines[i + 1]];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        buf.push(lines[i]);
        i++;
      }
      blocks.push({ id: nextId(), type: 'raw', text: buf.join('\n'), color: pendingColor });
      continue;
    }

    // Headings
    const h1 = curLine.match(/^#\s+(.+)$/);
    if (h1) {
      blocks.push({ id: nextId(), type: 'h1', text: h1[1], color: pendingColor });
      i++;
      continue;
    }
    const h2 = curLine.match(/^##\s+(.+)$/);
    if (h2) {
      blocks.push({ id: nextId(), type: 'h2', text: h2[1], color: pendingColor });
      i++;
      continue;
    }
    const h3 = curLine.match(/^#{3,6}\s+(.+)$/);
    if (h3) {
      blocks.push({ id: nextId(), type: 'h3', text: h3[1], color: pendingColor });
      i++;
      continue;
    }

    // Callout / Quote
    if (curTrim.startsWith('>')) {
      const first = curTrim.replace(/^>\s?/, '');
      const coM = first.match(/^\[!([A-Za-z]+)\]\s*(.*)$/);
      const qLines: string[] = [];
      if (!coM) qLines.push(first);
      i++;
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      if (coM) {
        blocks.push({
          id: nextId(),
          type: 'callout',
          meta: `${coM[1].toUpperCase()}${coM[2] ? ` ${coM[2]}` : ''}`,
          text: qLines.join('\n'),
          color: pendingColor,
        });
      } else {
        blocks.push({ id: nextId(), type: 'quote', text: qLines.join('\n'), color: pendingColor });
      }
      continue;
    }

    // Task item
    const todoM = curLine.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/);
    if (todoM) {
      blocks.push({
        id: nextId(),
        type: 'todo',
        checked: todoM[1].toLowerCase() === 'x',
        text: todoM[2],
        color: pendingColor,
      });
      i++;
      continue;
    }

    // Bullet item
    const ulM = curLine.match(/^\s*[-*+]\s+(.*)$/);
    if (ulM) {
      blocks.push({ id: nextId(), type: 'bullet', text: ulM[1], color: pendingColor });
      i++;
      continue;
    }

    // Numbered item
    const olM = curLine.match(/^\s*\d+\.\s+(.*)$/);
    if (olM) {
      blocks.push({ id: nextId(), type: 'numbered', text: olM[1], color: pendingColor });
      i++;
      continue;
    }

    // Paragraph
    blocks.push({ id: nextId(), type: 'paragraph', text: curLine, color: pendingColor });
    i++;
  }

  if (blocks.length === 0) {
    blocks.push({ id: nextId(), type: 'paragraph', text: '' });
  }

  return { frontmatterRaw, blocks };
}

export function notionBlocksToMarkdown(frontmatterRaw: string, blocks: NotionBlock[]): string {
  const parts: string[] = [];
  let numCounter = 0;

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === 'numbered') numCounter++;
    else numCounter = 0;

    const colorPrefix = b.color && b.color !== 'default' ? `<!-- block-color:${b.color} -->\n` : '';
    let serialized = '';

    switch (b.type) {
      case 'h1':
        serialized = `# ${b.text}`;
        break;
      case 'h2':
        serialized = `## ${b.text}`;
        break;
      case 'h3':
        serialized = `### ${b.text}`;
        break;
      case 'todo':
        serialized = `- [${b.checked ? 'x' : ' '}] ${b.text}`;
        break;
      case 'bullet':
        serialized = `- ${b.text}`;
        break;
      case 'numbered':
        serialized = `${numCounter}. ${b.text}`;
        break;
      case 'quote':
        serialized = b.text
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n');
        break;
      case 'callout': {
        const header = b.meta?.trim() || 'NOTE Key Point';
        const [kind, ...rest] = header.split(/\s+/);
        const title = rest.join(' ');
        const bodyLines = b.text
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n');
        serialized = `> [!${kind.toUpperCase()}]${title ? ` ${title}` : ''}\n${bodyLines}`;
        break;
      }
      case 'toggle':
        serialized = `:::toggle ${b.meta || 'Toggle Section'}\n${b.text}\n:::`;
        break;
      case 'code':
        serialized = `\`\`\`${b.meta || ''}\n${b.text}\n\`\`\``;
        break;
      case 'divider':
        serialized = '---';
        break;
      case 'toc':
        serialized = '[[toc]]';
        break;
      case 'synced':
        serialized = `:::synced[${b.meta || 'sync-study-checklist'}]`;
        break;
      case 'database':
        serialized = `:::database[${b.meta || 'db-courses'}]`;
        break;
      case 'embed':
        serialized = `:::embed[${b.meta || 'youtube'}](${b.text || 'https://www.youtube.com/watch?v=fNk_zzaMoSs'})`;
        break;
      case 'progress':
        serialized = `:::progress ${b.text || 'Progress'} | ${b.meta || '50'}%`;
        break;
      case 'raw':
      case 'paragraph':
      default:
        serialized = b.text;
        break;
    }

    parts.push(`${colorPrefix}${serialized}`);
  }

  // Join tightly for consecutive list items, double-newline for distinct blocks
  let body = '';
  for (let i = 0; i < parts.length; i++) {
    if (i === 0) {
      body = parts[i];
    } else {
      const prev = blocks[i - 1];
      const cur = blocks[i];
      const tightList =
        (prev.type === 'bullet' || prev.type === 'todo' || prev.type === 'numbered') &&
        cur.type === prev.type &&
        (!cur.color || cur.color === 'default');
      body += (tightList ? '\n' : '\n\n') + parts[i];
    }
  }

  return frontmatterRaw ? `${frontmatterRaw}\n\n${body}\n` : `${body}\n`;
}

interface NotionBlockEditorProps {
  file: VaultFile;
  folder?: VaultFolder | null;
  allFiles: VaultFile[];
  analytics: FileAnalytics;
  theme: 'light' | 'dark';
  readerPrefs: ReaderPrefs;
  mediaAssets: Record<string, MediaAsset>;
  databases: NotionDatabase[];
  syncedBlocks: Record<string, SyncedBlock>;
  onChangeContent: (content: string) => void;
  onSelectFile: (fileId: string) => void;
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
  onUpdateSyncedBlock: (id: string, content: string, title?: string) => void;
  onCreateSyncedBlock: (title: string, content: string) => SyncedBlock;
  onUpdateDatabaseCell: (dbId: string, rowId: string, colId: string, value: string) => void;
  onAddDatabaseRowSimple: (dbId: string, title: string) => void;
  onOpenDatabases: () => void;
}

export const NotionBlockEditor: React.FC<NotionBlockEditorProps> = ({
  file,
  folder,
  allFiles,
  analytics,
  theme,
  readerPrefs,
  mediaAssets,
  databases,
  syncedBlocks,
  onChangeContent,
  onSelectFile,
  onCreateSubPage,
  onUpdatePageMeta,
  onAddPageProperty,
  onUpdatePageProperty,
  onDeletePageProperty,
  onToggleStar,
  onDuplicate,
  onOpenExplorer,
  onUpdateSyncedBlock,
  onCreateSyncedBlock,
  onUpdateDatabaseCell,
  onAddDatabaseRowSimple,
  onOpenDatabases,
}) => {
  const initialParsed = useMemo(() => markdownToNotionBlocks(file.content), [file.id, file.content]);
  const [blocks, setBlocks] = useState<NotionBlock[]>(initialParsed.blocks);
  const [frontmatterRaw, setFrontmatterRaw] = useState(initialParsed.frontmatterRaw);
  const lastEmittedRef = useRef<string>(file.content);

  // Sync if user switches to a different file OR an external edit occurs (e.g. Version Restore / AI Chat Append)
  useEffect(() => {
    if (file.content === lastEmittedRef.current && blocks.length > 0) return;
    const reparsed = markdownToNotionBlocks(file.content);
    setFrontmatterRaw(reparsed.frontmatterRaw);
    setBlocks(reparsed.blocks);
    lastEmittedRef.current = file.content;
  }, [file.id, file.content]);

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const [menuBlockId, setMenuBlockId] = useState<string | null>(null);
  const [openToggles, setOpenToggles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!menuBlockId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuBlockId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuBlockId]);

  const commitBlocks = (next: NotionBlock[]) => {
    if (file.locked) return;
    setBlocks(next);
    const serialized = notionBlocksToMarkdown(frontmatterRaw, next);
    lastEmittedRef.current = serialized;
    onChangeContent(serialized);
  };

  const updateBlock = (id: string, patch: Partial<NotionBlock>) => {
    if (file.locked) return;
    commitBlocks(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const insertBlockAfter = (index: number, type: NotionBlockType = 'paragraph') => {
    if (file.locked) return;
    const newBlock: NotionBlock = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type,
      text:
        type === 'embed'
          ? ''
          : type === 'progress'
          ? 'Milestone Progress'
          : '',
      checked: type === 'todo' ? false : undefined,
      meta:
        type === 'callout'
          ? 'IDEA Key Point'
          : type === 'toggle'
          ? 'Click to expand'
          : type === 'code'
          ? 'typescript'
          : type === 'synced'
          ? Object.keys(syncedBlocks)[0] || 'sync-study-checklist'
          : type === 'database'
          ? databases[0]?.id || 'db-courses'
          : type === 'embed'
          ? 'youtube'
          : type === 'progress'
          ? '65'
          : undefined,
    };
    const next = [...blocks];
    next.splice(index + 1, 0, newBlock);
    commitBlocks(next);
  };

  const duplicateBlock = (index: number) => {
    const copy: NotionBlock = {
      ...blocks[index],
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    const next = [...blocks];
    next.splice(index + 1, 0, copy);
    commitBlocks(next);
    setMenuBlockId(null);
  };

  const deleteBlock = (index: number) => {
    if (blocks.length <= 1) {
      commitBlocks([{ ...blocks[0], type: 'paragraph', text: '', color: 'default' }]);
    } else {
      commitBlocks(blocks.filter((_, idx) => idx !== index));
    }
    setMenuBlockId(null);
  };

  const moveBlock = (from: number, to: number) => {
    if (to < 0 || to >= blocks.length || from === to) return;
    const next = [...blocks];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    commitBlocks(next);
  };

  const widthClass = file.fullWidth
    ? 'max-w-6xl'
    : readerPrefs.maxWidth === 'compact'
    ? 'max-w-2xl'
    : readerPrefs.maxWidth === 'wide'
    ? 'max-w-5xl'
    : 'max-w-3xl';

  return (
    <div
      style={{
        paddingInline: 'var(--layout-pad)',
      }}
      className={`${widthClass} w-full min-w-0 overflow-x-hidden mx-auto pt-1.5 safe-pb-content`}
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

      {/* Quick Block Editor Hint Bar */}
      <div className="mb-4 px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
        <span>
          Drag <strong className="text-[#0F172A] dark:text-[#F1F5F9]">⋮⋮</strong> to reorder blocks · Click <strong className="text-[#0F172A] dark:text-[#F1F5F9]">⋮⋮</strong> to Turn into…, Color, or Duplicate
        </span>
        <button
          type="button"
          onClick={() => insertBlockAfter(blocks.length - 1, 'paragraph')}
          disabled={file.locked}
          className="text-[#1D4ED8] dark:text-[#60A5FA] font-semibold hover:underline inline-flex items-center gap-1 disabled:opacity-40"
        >
          <Plus className="w-3 h-3" />
          <span>Add Block</span>
        </button>
      </div>

      {/* Draggable Block List */}
      <div className="space-y-1.5">
        {blocks.map((block, idx) => {
          const isDropTarget = dropTargetIndex === idx && dragIndex !== null && dragIndex !== idx;
          const colorCls = BLOCK_COLOR_STYLES[block.color || 'default'];
          const menuOpen = menuBlockId === block.id;

          return (
            <div
              key={block.id}
              draggable={!file.locked}
              onDragStart={(e) => {
                setDragIndex(idx);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dropTargetIndex !== idx) setDropTargetIndex(idx);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== idx) {
                  moveBlock(dragIndex, idx);
                }
                setDragIndex(null);
                setDropTargetIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDropTargetIndex(null);
              }}
              className={`group relative flex items-start gap-1.5 rounded-2xl transition-all ${
                isDropTarget ? 'ring-2 ring-[#1D4ED8] dark:ring-[#3B82F6]' : ''
              } ${dragIndex === idx ? 'opacity-45' : ''}`}
            >
              {/* Left Gutter: + Add & ⋮⋮ Drag / Action Handle */}
              <div className="flex items-center gap-0.5 pt-1.5 shrink-0 opacity-75 sm:opacity-35 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  disabled={file.locked}
                  onClick={() => insertBlockAfter(idx, 'paragraph')}
                  className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] hover:text-[#1D4ED8] disabled:opacity-30"
                  title="Add block below"
                  aria-label="Add block below"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={file.locked}
                  onClick={() => setMenuBlockId(menuOpen ? null : block.id)}
                  className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-grab active:cursor-grabbing disabled:opacity-30"
                  title="Drag to move · Click for block menu"
                  aria-label="Block actions and drag handle"
                >
                  <GripVertical className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Block Content Surface */}
              <div
                className={`flex-1 min-w-0 rounded-xl px-2.5 py-1.5 border ${
                  block.color && block.color !== 'default'
                    ? colorCls
                    : 'border-transparent hover:border-[#E2E8F0] dark:hover:border-[#232832]'
                }`}
              >
                {block.type === 'h1' && (
                  <AutoGrowTextarea
                    value={block.text}
                    readOnly={file.locked}
                    onChange={(e) => updateBlock(block.id, { text: e.target.value.replace(/\n/g, ' ') })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        insertBlockAfter(idx, 'paragraph');
                      }
                    }}
                    placeholder="Heading 1..."
                    className="w-full block bg-transparent font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] outline-none leading-tight"
                  />
                )}

                {block.type === 'h2' && (
                  <AutoGrowTextarea
                    value={block.text}
                    readOnly={file.locked}
                    onChange={(e) => updateBlock(block.id, { text: e.target.value.replace(/\n/g, ' ') })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        insertBlockAfter(idx, 'paragraph');
                      }
                    }}
                    placeholder="Heading 2..."
                    className="w-full block bg-transparent font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] outline-none leading-snug"
                  />
                )}

                {block.type === 'h3' && (
                  <AutoGrowTextarea
                    value={block.text}
                    readOnly={file.locked}
                    onChange={(e) => updateBlock(block.id, { text: e.target.value.replace(/\n/g, ' ') })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        insertBlockAfter(idx, 'paragraph');
                      }
                    }}
                    placeholder="Heading 3..."
                    className="w-full block bg-transparent font-display text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC] outline-none leading-snug"
                  />
                )}

                {block.type === 'todo' && (
                  <div className="flex items-start gap-2.5 py-0.5">
                    <CustomCheckbox
                      checked={!!block.checked}
                      onChange={(checked) => updateBlock(block.id, { checked })}
                      ariaLabel="Toggle task"
                    />
                    <AutoGrowTextarea
                      value={block.text}
                      readOnly={file.locked}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value.replace(/\n/g, ' ') })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          insertBlockAfter(idx, 'todo');
                        } else if (e.key === 'Backspace' && !block.text) {
                          e.preventDefault();
                          deleteBlock(idx);
                        }
                      }}
                      placeholder="To-do item..."
                      className={`flex-1 bg-transparent text-sm leading-6 outline-none ${
                        block.checked
                          ? 'line-through text-[#64748B]'
                          : 'text-[#0F172A] dark:text-[#E2E8F0]'
                      }`}
                    />
                  </div>
                )}

                {block.type === 'bullet' && (
                  <div className="flex items-start gap-2 py-0.5">
                    <span className="text-[#1D4ED8] dark:text-[#60A5FA] font-bold leading-6">•</span>
                    <AutoGrowTextarea
                      value={block.text}
                      readOnly={file.locked}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value.replace(/\n/g, ' ') })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          insertBlockAfter(idx, 'bullet');
                        } else if (e.key === 'Backspace' && !block.text) {
                          e.preventDefault();
                          deleteBlock(idx);
                        }
                      }}
                      placeholder="List item..."
                      className="flex-1 bg-transparent text-sm leading-6 text-[#0F172A] dark:text-[#E2E8F0] outline-none"
                    />
                  </div>
                )}

                {block.type === 'numbered' && (() => {
                  let listNum = 1;
                  for (let k = idx - 1; k >= 0 && blocks[k].type === 'numbered'; k--) listNum++;
                  return (
                  <div className="flex items-start gap-2 py-0.5">
                    <span className="text-xs font-mono font-semibold text-[#64748B] leading-6 tabular-nums">
                      {listNum}.
                    </span>
                    <AutoGrowTextarea
                      value={block.text}
                      readOnly={file.locked}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value.replace(/\n/g, ' ') })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          insertBlockAfter(idx, 'numbered');
                        } else if (e.key === 'Backspace' && !block.text) {
                          e.preventDefault();
                          deleteBlock(idx);
                        }
                      }}
                      placeholder="Numbered item..."
                      className="flex-1 bg-transparent text-sm leading-6 text-[#0F172A] dark:text-[#E2E8F0] outline-none"
                    />
                  </div>
                  );
                })()}

                {block.type === 'quote' && (
                  <div className="border-l-[3px] border-[#1D4ED8] dark:border-[#3B82F6] pl-3.5 py-1">
                    <AutoGrowTextarea
                      value={block.text}
                      readOnly={file.locked}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      placeholder="Quote..."
                      className="w-full bg-transparent text-sm italic text-[#475569] dark:text-[#CBD5E1] outline-none leading-relaxed"
                    />
                  </div>
                )}

                {block.type === 'callout' && (
                  <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-1.5">
                    <input
                      value={block.meta || 'NOTE Callout'}
                      readOnly={file.locked}
                      onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                      className="w-full bg-transparent text-xs font-bold text-[#1D4ED8] dark:text-[#60A5FA] outline-none"
                    />
                    <AutoGrowTextarea
                      value={block.text}
                      readOnly={file.locked}
                      minRows={2}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      placeholder="Callout body..."
                      className="w-full bg-transparent text-sm text-[#0F172A] dark:text-[#E2E8F0] outline-none leading-relaxed"
                    />
                  </div>
                )}

                {block.type === 'toggle' && (
                  <div className="rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
                    <div className="flex items-center gap-2 px-3 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenToggles((prev) => ({ ...prev, [block.id]: !prev[block.id] }))
                        }
                        className="text-[#1D4ED8] dark:text-[#60A5FA] shrink-0"
                      >
                        {openToggles[block.id] ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>
                      <input
                        value={block.meta || ''}
                        readOnly={file.locked}
                        onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                        placeholder="Toggle title..."
                        className="flex-1 bg-transparent text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] outline-none"
                      />
                    </div>
                    {openToggles[block.id] && (
                      <div className="p-3 border-t border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10]">
                        <AutoGrowTextarea
                          value={block.text}
                          readOnly={file.locked}
                          minRows={2}
                          onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                          placeholder="Hidden toggle content..."
                          className="w-full bg-transparent text-sm outline-none leading-relaxed"
                        />
                      </div>
                    )}
                  </div>
                )}

                {block.type === 'code' && (
                  <div className="rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
                    <div className="px-3 py-1.5 border-b border-[#E2E8F0] dark:border-[#232832] flex items-center justify-between">
                      <input
                        value={block.meta || ''}
                        readOnly={file.locked}
                        onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                        placeholder="language (python, ts, mermaid...)"
                        className="bg-transparent text-[11px] font-mono text-[#64748B] outline-none"
                      />
                    </div>
                    <AutoGrowTextarea
                      value={block.text}
                      readOnly={file.locked}
                      minRows={3}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      className="w-full p-3 bg-white dark:bg-[#0B0D10] font-mono text-xs leading-relaxed outline-none"
                    />
                  </div>
                )}

                {block.type === 'divider' && (
                  <hr className="my-2 border-t border-[#CBD5E1] dark:border-[#333B48]" />
                )}

                {block.type === 'toc' && (
                  <div className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B]">
                    <div className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-2">
                      Table of Contents (Auto-Updated)
                    </div>
                    {analytics.headings.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Add headings to populate TOC.</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-[#475569] dark:text-[#94A3B8]">
                        {analytics.headings.map((h) => (
                          <li key={h.id} style={{ paddingLeft: `${Math.max(0, h.level - 1) * 12}px` }}>
                            {h.text}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {block.type === 'synced' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <select
                        value={block.meta || ''}
                        onChange={(e) => {
                          if (e.target.value === '__new__') {
                            const created = onCreateSyncedBlock(
                              `Synced Block #${Object.keys(syncedBlocks).length + 1}`,
                              '- Shared note content synced everywhere'
                            );
                            updateBlock(block.id, { meta: created.id });
                          } else {
                            updateBlock(block.id, { meta: e.target.value });
                          }
                        }}
                        className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs outline-none"
                      >
                        {Object.values(syncedBlocks).map((sb) => (
                          <option key={sb.id} value={sb.id}>
                            Synced: {sb.title}
                          </option>
                        ))}
                        <option value="__new__">+ Create New Synced Block...</option>
                      </select>
                    </div>
                    <div className="[&>*]:my-0">
                      <SyncedBlockWidget
                        syncId={block.meta || 'sync-study-checklist'}
                        syncedBlock={syncedBlocks[block.meta || 'sync-study-checklist']}
                        onUpdateSyncedBlock={onUpdateSyncedBlock}
                      />
                    </div>
                  </div>
                )}

                {block.type === 'database' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Database className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                      <select
                        value={block.meta || databases[0]?.id || ''}
                        onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                        className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs outline-none"
                      >
                        {databases.map((db) => (
                          <option key={db.id} value={db.id}>
                            {db.icon} {db.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="[&>*]:my-0">
                      <InlineDatabaseWidget
                        databaseId={block.meta || databases[0]?.id || ''}
                        databases={databases}
                        onUpdateCell={onUpdateDatabaseCell}
                        onAddRow={onAddDatabaseRowSimple}
                        onOpenDatabases={onOpenDatabases}
                      />
                    </div>
                  </div>
                )}

                {block.type === 'embed' && (
                  <div className="space-y-2">
                    <div className="grid sm:grid-cols-[130px_1fr] gap-2">
                      <select
                        value={block.meta || 'youtube'}
                        onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                        className="h-9 px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs outline-none"
                      >
                        <option value="youtube">YouTube</option>
                        <option value="figma">Figma</option>
                        <option value="pdf">PDF</option>
                        <option value="video">Video</option>
                        <option value="audio">Audio</option>
                        <option value="web">Web Iframe</option>
                      </select>
                      <input
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        placeholder="Paste URL or foliomd-media://id..."
                        className="h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs font-mono outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                    {block.text && (
                      <div className="[&>*]:my-0">
                        <RichMediaEmbedWidget
                          kind={block.meta || 'youtube'}
                          src={block.text}
                          mediaAssets={mediaAssets}
                        />
                      </div>
                    )}
                  </div>
                )}

                {block.type === 'progress' && (
                  <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        className="flex-1 bg-transparent text-xs font-semibold outline-none"
                      />
                      <span className="text-xs font-mono font-bold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                        {block.meta || '50'}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Number(block.meta || 50)}
                      onChange={(e) => updateBlock(block.id, { meta: e.target.value })}
                      className="w-full accent-[#1D4ED8]"
                    />
                  </div>
                )}

                {(block.type === 'paragraph' || block.type === 'raw') && (
                  <AutoGrowTextarea
                    value={block.text}
                    readOnly={file.locked}
                    onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey && block.type === 'paragraph') {
                        e.preventDefault();
                        insertBlockAfter(idx, 'paragraph');
                      } else if (e.key === 'Backspace' && !block.text) {
                        e.preventDefault();
                        deleteBlock(idx);
                      }
                    }}
                    placeholder="Type text, [[wikilinks]], @today, or tap ⋮⋮ to turn into another block..."
                    className={`w-full bg-transparent outline-none leading-relaxed text-[#0F172A] dark:text-[#E2E8F0] ${
                      block.type === 'raw' ? 'font-mono text-xs p-2 rounded-lg bg-[#F8F9FA] dark:bg-[#13161B]' : 'text-sm'
                    }`}
                  />
                )}
              </div>

              {/* Block Action Menu Popover (Turn into, Block Color, Move Up/Down, Duplicate, Delete) */}
              {menuOpen && (
                <div className="absolute left-0 top-9 z-40 w-[min(calc(100vw-2rem),310px)] rounded-2xl floating-capsule p-3 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Block Actions
                    </span>
                    <button
                      type="button"
                      onClick={() => setMenuBlockId(null)}
                      className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-[#0F172A]/8 dark:hover:bg-white/10"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Quick Order + Duplicate + Delete Row */}
                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        moveBlock(idx, idx - 1);
                        setMenuBlockId(null);
                      }}
                      className="h-9 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] inline-flex items-center justify-center disabled:opacity-35 hover:border-[#1D4ED8]"
                      title="Move block up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === blocks.length - 1}
                      onClick={() => {
                        moveBlock(idx, idx + 1);
                        setMenuBlockId(null);
                      }}
                      className="h-9 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] inline-flex items-center justify-center disabled:opacity-35 hover:border-[#1D4ED8]"
                      title="Move block down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateBlock(idx)}
                      className="h-9 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] inline-flex items-center justify-center hover:border-[#1D4ED8]"
                      title="Duplicate block"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBlock(idx)}
                      className="h-9 rounded-xl border border-[#FEE2E2] dark:border-[#450A0A] bg-white dark:bg-[#0B0D10] text-[#B91C1C] inline-flex items-center justify-center hover:bg-[#FEE2E2]"
                      title="Delete block"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Block Color Picker */}
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B] mb-1.5">
                      <Palette className="w-3 h-3" />
                      <span>Block Color / Highlight</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {COLOR_DOTS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            updateBlock(block.id, { color: c.id });
                            setMenuBlockId(null);
                          }}
                          title={c.label}
                          className={`w-6 h-6 rounded-full ${c.swatch} ${
                            (block.color || 'default') === c.id
                              ? 'ring-2 ring-offset-2 ring-[#1D4ED8]'
                              : ''
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Turn Into Block Type Grid */}
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B] mb-1.5">
                      <RefreshCw className="w-3 h-3" />
                      <span>Turn into…</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 max-h-48 overflow-y-auto pr-0.5">
                      {TURN_INTO_OPTIONS.map((opt) => (
                        <button
                          key={opt.type}
                          type="button"
                          onClick={() => {
                            updateBlock(block.id, {
                              type: opt.type,
                              text: opt.type === 'toggle' ? '' : block.text,
                              meta:
                                opt.type === 'synced'
                                  ? Object.keys(syncedBlocks)[0] || 'sync-study-checklist'
                                  : opt.type === 'database'
                                  ? databases[0]?.id || 'db-courses'
                                  : opt.type === 'callout'
                                  ? 'IDEA Key Insight'
                                  : opt.type === 'toggle'
                                  ? block.text || 'Toggle Section'
                                  : opt.type === 'embed'
                                  ? 'youtube'
                                  : block.meta,
                            });
                            setMenuBlockId(null);
                          }}
                          className={`px-2 py-1.5 rounded-lg text-left flex items-center gap-1.5 transition-colors ${
                            block.type === opt.type
                              ? 'bg-[#1D4ED8]/12 text-[#1D4ED8] dark:text-[#60A5FA] font-semibold'
                              : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#0F172A] dark:text-[#E2E8F0]'
                          }`}
                        >
                          <span className="w-6 text-center font-mono text-[10px] font-bold text-[#64748B] shrink-0">
                            {opt.badge}
                          </span>
                          <span className="truncate">{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
