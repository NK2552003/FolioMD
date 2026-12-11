import React, { useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  Copy,
  Database,
  ExternalLink,
  FileText,
  Film,
  Music,
  Pencil,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type {
  MediaAsset,
  NotionDatabase,
  SyncedBlock,
} from '../../types/vault';
import { resolveCellValue } from '../../utils/notionFormula';
import {
  isNativeAndroid,
  openSafeExternalUrl,
  requestNotificationPermission,
  sanitizeExternalUrl,
  sanitizeMediaUrl,
  showSafeNotification,
} from '../../utils/nativeBridge';
import { CustomCheckbox } from '../ui/FormControls';

/* -------------------------------------------------------------------------- */
/* 1. Live Synced Block Widget (Edits sync everywhere :::synced[id] appears)  */
/* -------------------------------------------------------------------------- */
interface SyncedBlockWidgetProps {
  syncId: string;
  syncedBlock?: SyncedBlock;
  onUpdateSyncedBlock?: (id: string, content: string, title?: string) => void;
  onCopyReference?: (syncId: string) => void;
}

export const SyncedBlockWidget: React.FC<SyncedBlockWidgetProps> = ({
  syncId,
  syncedBlock,
  onUpdateSyncedBlock,
  onCopyReference,
}) => {
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const title = syncedBlock?.title || `Synced Block (${syncId})`;
  const content = syncedBlock?.content || 'Click Edit to add content synced across all pages.';

  const handleCopy = () => {
    const snippet = `:::synced[${syncId}]`;
    navigator.clipboard?.writeText(snippet).catch(() => {});
    onCopyReference?.(syncId);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-4 rounded-2xl border-2 border-[#1D4ED8]/35 dark:border-[#3B82F6]/45 bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
      <div className="px-3.5 py-2 border-b border-[#E2E8F0] dark:border-[#232832] flex items-center justify-between gap-2 bg-[#1D4ED8]/[0.04] dark:bg-[#3B82F6]/[0.08]">
        <div className="flex items-center gap-2 min-w-0">
          <RefreshCw className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
          <span className="text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] truncate">
            {title}
          </span>
          <span className="text-[10px] font-mono text-[#64748B] hidden sm:inline">
            Live Sync
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="h-7 px-2.5 rounded-full text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] hover:bg-white dark:hover:bg-[#1A1F27] inline-flex items-center gap-1 transition-colors"
            title="Copy synced block reference to paste into another page"
          >
            {copied ? <Check className="w-3 h-3 text-[#15803D]" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy Link'}</span>
          </button>
          {onUpdateSyncedBlock && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                editing
                  ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                  : 'text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10'
              }`}
            >
              <Pencil className="w-3 h-3" />
              <span>{editing ? 'Done' : 'Edit'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-3.5 bg-white dark:bg-[#0B0D10]">
        {editing && onUpdateSyncedBlock ? (
          <div className="space-y-2">
            <input
              value={title}
              onChange={(e) => onUpdateSyncedBlock(syncId, content, e.target.value)}
              placeholder="Synced block title..."
              className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs font-semibold outline-none focus:border-[#1D4ED8]"
            />
            <textarea
              value={content}
              onChange={(e) => onUpdateSyncedBlock(syncId, e.target.value)}
              rows={4}
              placeholder="Edit content — updates everywhere this synced block appears..."
              className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs font-mono leading-relaxed outline-none focus:border-[#1D4ED8]"
            />
          </div>
        ) : (
          <div className="space-y-1.5 text-sm leading-relaxed text-[#0F172A] dark:text-[#E2E8F0]">
            {content.split(/\r?\n/).map((line, i) => {
              const trimmed = line.trim();
              if (!trimmed) return null;
              const task = trimmed.match(/^[-*+]\s+\[([ xX])\]\s+(.+)$/);
              if (task) {
                const checked = task[1].toLowerCase() === 'x';
                return (
                  <div key={i} className="flex items-start gap-2.5">
                    <CustomCheckbox
                      checked={checked}
                      onChange={(nextChecked) => {
                        if (!onUpdateSyncedBlock) return;
                        const lines = content.split(/\r?\n/);
                        lines[i] = lines[i].replace(
                          /\[[ xX]\]/,
                          nextChecked ? '[x]' : '[ ]'
                        );
                        onUpdateSyncedBlock(syncId, lines.join('\n'));
                      }}
                      ariaLabel={task[2]}
                    />
                    <span className={checked ? 'line-through text-[#64748B]' : ''}>
                      {task[2]}
                    </span>
                  </div>
                );
              }
              const bullet = trimmed.match(/^[-*+]\s+(.+)$/);
              if (bullet) {
                return (
                  <div key={i} className="flex items-start gap-2">
                    <span className="text-[#64748B]">•</span>
                    <span>{bullet[1]}</span>
                  </div>
                );
              }
              return <p key={i}>{trimmed.replace(/^>\s?(\[![A-Z]+\]\s*)?/, '')}</p>;
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Inline Embedded Database Widget (:::database[db-id])                    */
/* -------------------------------------------------------------------------- */
interface InlineDatabaseWidgetProps {
  databaseId: string;
  databases: NotionDatabase[];
  onUpdateCell?: (dbId: string, rowId: string, colId: string, value: string) => void;
  onAddRow?: (dbId: string, title: string) => void;
  onOpenDatabases?: () => void;
}

export const InlineDatabaseWidget: React.FC<InlineDatabaseWidgetProps> = ({
  databaseId,
  databases,
  onUpdateCell,
  onAddRow,
  onOpenDatabases,
}) => {
  const db = databases.find((d) => d.id === databaseId) || databases[0];
  const [newTitle, setNewTitle] = useState('');
  const [adding, setAdding] = useState(false);

  if (!db) {
    return (
      <div className="my-4 p-4 rounded-2xl border border-dashed border-[#CBD5E1] dark:border-[#333B48] text-xs text-[#64748B]">
        Database "{databaseId}" not found.
      </div>
    );
  }

  const visibleCols = db.columns.slice(0, 5);

  return (
    <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] overflow-hidden">
      <div className="px-4 py-2.5 bg-[#F8F9FA] dark:bg-[#13161B] border-b border-[#E2E8F0] dark:border-[#232832] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Database className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
          <span className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
            {db.icon} {db.name}
          </span>
          <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
            {db.rows.length} rows
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onAddRow && (
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="h-7 px-2.5 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#1E40AF]"
            >
              <Plus className="w-3 h-3" />
              <span>Row</span>
            </button>
          )}
          {onOpenDatabases && (
            <button
              type="button"
              onClick={onOpenDatabases}
              className="h-7 px-2.5 rounded-full border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#1D4ED8] inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Full View</span>
            </button>
          )}
        </div>
      </div>

      {adding && onAddRow && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTitle.trim()) return;
            onAddRow(db.id, newTitle.trim());
            setNewTitle('');
            setAdding(false);
          }}
          className="p-2.5 border-b border-[#E2E8F0] dark:border-[#232832] flex items-center gap-2 bg-[#F8F9FA] dark:bg-[#13161B]"
        >
          <input
            autoFocus
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="New entry title..."
            className="flex-1 h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs outline-none focus:border-[#1D4ED8]"
          />
          <button
            type="submit"
            className="h-9 px-3.5 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold"
          >
            Add
          </button>
        </form>
      )}

      <div className="table-scroll-container">
        <table className="folio-readable-table border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA]/60 dark:bg-[#13161B]/60">
              <th className="px-3.5 py-2 font-semibold text-[#0F172A] dark:text-[#F1F5F9] min-w-[180px] whitespace-nowrap">
                Name
              </th>
              {visibleCols.map((col) => (
                <th
                  key={col.id}
                  className="px-3 py-2 font-semibold text-[#64748B] whitespace-nowrap"
                >
                  {col.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#232832]">
            {db.rows.map((row) => (
              <tr key={row.id} className="hover:bg-[#F8F9FA] dark:hover:bg-[#13161B]/50">
                <td className="px-3.5 py-2 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                  <span className="mr-1.5">{row.icon || '📄'}</span>
                  {row.title}
                </td>
                {visibleCols.map((col) => {
                  const val = resolveCellValue(row, col, db, databases);
                  if (col.type === 'checkbox') {
                    return (
                      <td key={col.id} className="px-3 py-2">
                        <CustomCheckbox
                          checked={val === 'true'}
                          onChange={(checked) =>
                            onUpdateCell?.(db.id, row.id, col.id, checked ? 'true' : 'false')
                          }
                          ariaLabel={`${col.name} for ${row.title}`}
                        />
                      </td>
                    );
                  }
                  if (
                    onUpdateCell &&
                    (col.type === 'status' || col.type === 'select' || col.type === 'priority')
                  ) {
                    const opts = col.options || ['Not Started', 'In Progress', 'Done'];
                    return (
                      <td key={col.id} className="px-3 py-2">
                        <select
                          value={val}
                          onChange={(e) => onUpdateCell(db.id, row.id, col.id, e.target.value)}
                          className="h-7 px-2 rounded-lg border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-[11px] font-medium outline-none focus:border-[#1D4ED8]"
                        >
                          {opts.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      </td>
                    );
                  }
                  return (
                    <td
                      key={col.id}
                      className="px-3 py-2 text-[#475569] dark:text-[#94A3B8] whitespace-nowrap font-mono tabular-nums"
                    >
                      {val || '—'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Rich Media Embed Widget (YouTube, Figma, PDF, Audio, Video, Web Iframe) */
/* -------------------------------------------------------------------------- */
interface RichMediaEmbedWidgetProps {
  kind: string; // youtube | figma | video | audio | pdf | web
  src: string;
  mediaAssets?: Record<string, MediaAsset>;
}

const YT_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;

function toYouTubeEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (host === 'youtu.be' || host === 'www.youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return id && YT_ID_RE.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
      const id =
        u.searchParams.get('v') ||
        u.pathname.split('/embed/')[1]?.split('/')[0] ||
        u.pathname.split('/shorts/')[1]?.split('/')[0];
      return id && YT_ID_RE.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

function isFigmaHost(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === 'figma.com' || host.endsWith('.figma.com');
  } catch {
    return false;
  }
}

export const RichMediaEmbedWidget: React.FC<RichMediaEmbedWidgetProps> = ({
  kind,
  src,
  mediaAssets = {},
}) => {
  const trimmed = src.trim();
  const isVaultMedia = trimmed.startsWith('foliomd-media://');
  const assetKey = isVaultMedia ? trimmed.slice('foliomd-media://'.length) : '';
  const asset =
    isVaultMedia && assetKey && Object.prototype.hasOwnProperty.call(mediaAssets, assetKey)
      ? mediaAssets[assetKey]
      : undefined;
  const safeMediaSrc = sanitizeMediaUrl(trimmed, mediaAssets);
  const k = kind.toLowerCase();

  // Video
  if (k === 'video' || /\.(mp4|webm|mov)(\?.*)?$/i.test(trimmed) || asset?.mimeType.startsWith('video/')) {
    if (!safeMediaSrc) {
      return (
        <div className="my-4 px-4 py-3 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs text-[#64748B]">
          Blocked unsupported video source
        </div>
      );
    }
    return (
      <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
        <div className="px-3.5 py-2 border-b border-[#E2E8F0] dark:border-[#232832] flex items-center gap-2 text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
          <Film className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
          <span className="truncate">{asset?.name || 'Embedded Video'}</span>
        </div>
        <video controls src={safeMediaSrc} className="w-full max-h-[420px] bg-black" />
      </div>
    );
  }

  // Audio
  if (k === 'audio' || /\.(mp3|wav|ogg|m4a)(\?.*)?$/i.test(trimmed) || asset?.mimeType.startsWith('audio/')) {
    if (!safeMediaSrc) {
      return (
        <div className="my-4 px-4 py-3 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs text-[#64748B]">
          Blocked unsupported audio source
        </div>
      );
    }
    return (
      <div className="my-5 p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
          <Music className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
          <span className="truncate">{asset?.name || 'Audio Recording / Lecture'}</span>
        </div>
        <audio controls src={safeMediaSrc} className="w-full" />
      </div>
    );
  }

  // PDF
  if (k === 'pdf' || /\.pdf(\?.*)?$/i.test(trimmed) || asset?.mimeType === 'application/pdf') {
    const safeAssetPdf =
      asset && /^data:application\/pdf;base64,[A-Za-z0-9+/=\s]+$/i.test(asset.dataUrl)
        ? asset.dataUrl
        : null;
    const safePdfHref = asset ? safeAssetPdf : sanitizeExternalUrl(trimmed);
    const isHttpPdf = !!safePdfHref && /^https?:\/\//i.test(safePdfHref);
    const validPdfHref = safeAssetPdf || (isHttpPdf ? safePdfHref : null);
    const nativeAndroid = isNativeAndroid();
    return (
      <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
        <div className="px-3.5 py-2 border-b border-[#E2E8F0] dark:border-[#232832] flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
            <FileText className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
            <span className="truncate">{asset?.name || 'Embedded PDF Document'}</span>
          </div>
          {validPdfHref && (
            <a
              href={validPdfHref}
              target="_blank"
              rel="noopener noreferrer"
              download={asset?.name}
              onClick={(e) => {
                if (!asset && nativeAndroid) {
                  e.preventDefault();
                  void openSafeExternalUrl(validPdfHref);
                }
              }}
              className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline shrink-0"
            >
              Open PDF
            </a>
          )}
        </div>
        {nativeAndroid || !validPdfHref ? (
          <div className="p-5 text-center space-y-2.5">
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              {validPdfHref
                ? 'Inline PDF previews are opened in Android’s native PDF viewer.'
                : 'Invalid or unsupported PDF URL.'}
            </p>
            {validPdfHref && !asset && (
              <button
                type="button"
                onClick={() => void openSafeExternalUrl(validPdfHref)}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open PDF Externally</span>
              </button>
            )}
          </div>
        ) : (
          <iframe
            src={validPdfHref}
            title={asset?.name || 'Embedded PDF'}
            sandbox="allow-scripts allow-same-origin"
            referrerPolicy="no-referrer"
            className="w-full h-[420px] bg-white border-0"
          />
        )}
      </div>
    );
  }

  // YouTube
  const ytUrl = toYouTubeEmbedUrl(trimmed);
  if (k === 'youtube' || ytUrl) {
    if (!ytUrl) {
      return (
        <div className="my-4 px-4 py-3 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs text-[#64748B]">
          Invalid YouTube video URL
        </div>
      );
    }
    return (
      <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
        <div className="aspect-video w-full bg-black">
          <iframe
            src={ytUrl}
            title="YouTube video embed"
            sandbox="allow-scripts allow-same-origin allow-presentation"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        </div>
      </div>
    );
  }

  // Figma / Generic Iframe
  const safeUrl = sanitizeExternalUrl(trimmed);
  if (!safeUrl || !/^https?:\/\//i.test(safeUrl)) {
    return (
      <div className="my-4 px-4 py-3 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs text-[#64748B]">
        Blocked unsafe embed URL
      </div>
    );
  }
  const parsedSafe = new URL(safeUrl);
  const isFigma = isFigmaHost(safeUrl);
  const embedSrc =
    k === 'figma' || isFigma
      ? isFigma && parsedSafe.pathname.startsWith('/embed')
        ? safeUrl
        : `https://www.figma.com/embed?embed_host=foliomd&url=${encodeURIComponent(safeUrl)}`
      : safeUrl;

  return (
    <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
      <div className="px-3.5 py-2 border-b border-[#E2E8F0] dark:border-[#232832] flex items-center justify-between gap-2 text-xs">
        <span className="font-mono text-[#64748B] truncate">{safeUrl}</span>
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            if (isNativeAndroid()) {
              e.preventDefault();
              void openSafeExternalUrl(safeUrl);
            }
          }}
          className="text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 shrink-0"
        >
          <span>Open</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
      <iframe
        src={embedSrc}
        title="Embedded interactive frame"
        sandbox="allow-scripts allow-popups allow-forms"
        referrerPolicy="no-referrer"
        className="w-full h-[380px] bg-white border-0"
      />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Inline @Mention & Date Reminder Chip                                    */
/* -------------------------------------------------------------------------- */
export function formatRelativeDateBadge(isoDate: string): { label: string; urgent: boolean } {
  const now = new Date();
  const toLocalIso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = toLocalIso(now);
  const tmrw = toLocalIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  if (isoDate === today) return { label: 'Today', urgent: true };
  if (isoDate === tmrw) return { label: 'Tomorrow', urgent: false };
  if (isoDate < today) return { label: `Overdue · ${isoDate}`, urgent: true };
  return { label: isoDate, urgent: false };
}

export const InlineReminderChip: React.FC<{
  date: string;
  time?: string;
  label?: string;
}> = ({ date, time, label }) => {
  const rel = formatRelativeDateBadge(date);
  const triggerNotification = async () => {
    const body = `${label || 'Scheduled Reminder'} — ${rel.label}${time ? ` at ${time}` : ''}`;
    const shown = await showSafeNotification('FolioMD Reminder', body);
    if (!shown) {
      const status = await requestNotificationPermission();
      if (status === 'granted') {
        await showSafeNotification('FolioMD Reminder', body);
      }
    }
  };

  return (
    <a
      href="#"
      role="button"
      onClick={(e) => {
        e.preventDefault();
        void triggerNotification();
      }}
      title="Tap to test/enable reminder notification"
      className={`inline text-left px-1.5 py-0.5 rounded-md text-xs font-medium align-baseline break-words [box-decoration-break:clone] transition-colors ${
        rel.urgent
          ? 'bg-[#FEE2E2] dark:bg-[#450A0A] text-[#B91C1C] dark:text-[#FCA5A5]'
          : 'bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#60A5FA]'
      }`}
    >
      <Bell className="inline-block w-3 h-3 align-[-0.12em] mr-1" />
      <span className="font-mono tabular-nums">
        @{rel.label}
        {time ? ` ${time}` : ''}
      </span>
      {label && <span className="font-sans"> · {label}</span>}
    </a>
  );
};

export const InlineDateMentionChip: React.FC<{ date: string }> = ({ date }) => {
  const rel = formatRelativeDateBadge(date);
  return (
    <span
      className={`inline px-1.5 py-0.5 rounded-md text-xs font-mono tabular-nums align-baseline [box-decoration-break:clone] ${
        rel.urgent
          ? 'bg-[#FEF3C7] dark:bg-[#342510] text-[#B45309] dark:text-[#FBBF24]'
          : 'bg-[#F1F5F9] dark:bg-[#1A1F27] text-[#475569] dark:text-[#CBD5E1]'
      }`}
    >
      <Calendar className="inline-block w-3 h-3 align-[-0.12em] mr-1" />
      @{rel.label}
    </span>
  );
};
