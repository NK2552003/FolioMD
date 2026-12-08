import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Database,
  Download,
  FilePlus,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderUp,
  LayoutTemplate,
  Lock,
  Pin,
  RotateCcw,
  Search,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { NotionDatabase, VaultFile, VaultFolder, VaultIndex } from '../../types/vault';
import { stripExtension } from '../../utils/autoDetect';
import { HangingRopes } from '../ui/HangingRopes';

interface FileExplorerProps {
  folders: VaultFolder[];
  files: VaultFile[];
  trashedFiles: VaultFile[];
  databases: NotionDatabase[];
  activeFileId: string;
  vaultIndex: VaultIndex;
  activeTagFilter: string | null;
  onSetTagFilter: (tag: string | null) => void;
  onSelectFile: (fileId: string) => void;
  onCreateFile: (name: string, folderId: string | null) => void;
  onCreateSubPage: (parentFileId: string, name?: string) => void;
  onCreateFolder: (name: string) => void;
  onToggleFolder: (folderId: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onRenameFile: (fileId: string, newName: string) => void;
  onDeleteFile: (fileId: string) => void;
  onDuplicateFile: (fileId: string) => void;
  onRestoreFile: (fileId: string) => void;
  onPermanentlyDeleteFile: (fileId: string) => void;
  onEmptyTrash: () => void;
  onToggleStar: (fileId: string) => void;
  onTogglePin: (fileId: string) => void;
  onImportFiles: (files: FileList | File[]) => void;
  onExportZip: () => void;
  onOpenTemplates: () => void;
  onOpenDatabases: (dbId?: string) => void;
}

export const FileExplorer: React.FC<FileExplorerProps> = React.memo(({
  folders,
  files,
  trashedFiles,
  databases,
  activeFileId,
  vaultIndex,
  activeTagFilter,
  onSetTagFilter,
  onSelectFile,
  onCreateFile,
  onCreateSubPage,
  onCreateFolder,
  onToggleFolder,
  onDeleteFolder,
  onRenameFile,
  onDeleteFile,
  onDuplicateFile,
  onRestoreFile,
  onPermanentlyDeleteFile,
  onEmptyTrash,
  onToggleStar,
  onTogglePin,
  onImportFiles,
  onExportZip,
  onOpenTemplates,
  onOpenDatabases,
}) => {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'starred' | 'trash'>('all');
  const [creatingType, setCreatingType] = useState<'file' | 'folder' | null>(null);
  const [createTargetFolder, setCreateTargetFolder] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [expandedPages, setExpandedPages] = useState<Record<string, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files
      .filter((f) => {
        if (filterMode === 'starred' && !f.starred) return false;
        if (activeTagFilter) {
          const tags = vaultIndex.byFileId[f.id]?.tags || [];
          if (!tags.includes(activeTagFilter)) return false;
        }
        if (!q) return true;
        return (
          f.name.toLowerCase().includes(q) ||
          f.content.toLowerCase().includes(q) ||
          (vaultIndex.byFileId[f.id]?.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt);
  }, [files, query, filterMode, activeTagFilter, vaultIndex.byFileId]);

  const topTags = useMemo(() => {
    return Object.entries(vaultIndex.allTags)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 12);
  }, [vaultIndex.allTags]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) {
      setCreatingType(null);
      return;
    }
    if (creatingType === 'file') {
      onCreateFile(draftName.trim(), createTargetFolder);
    } else if (creatingType === 'folder') {
      onCreateFolder(draftName.trim());
    }
    setDraftName('');
    setCreatingType(null);
    setCreateTargetFolder(null);
  };

  const renderFileIcon = (file: VaultFile) => {
    if (file.icon) {
      return <span className="text-sm leading-none shrink-0">{file.icon}</span>;
    }
    if (file.detectedType === 'code' || file.detectedType === 'json') {
      return <Code2 className="w-4 h-4 shrink-0 text-[#475569] dark:text-[#94A3B8]" />;
    }
    if (file.detectedType === 'csv') {
      return <FileSpreadsheet className="w-4 h-4 shrink-0 text-[#475569] dark:text-[#94A3B8]" />;
    }
    return <FileText className="w-4 h-4 shrink-0 text-[#475569] dark:text-[#94A3B8]" />;
  };

  const renderFileRow = (file: VaultFile, depth: number): React.ReactNode => {
    const isActive = file.id === activeFileId;
    const stats = vaultIndex.byFileId[file.id];
    const children = filteredFiles.filter((c) => c.parentId === file.id);
    const hasChildren = children.length > 0;
    const isExpanded = expandedPages[file.id] ?? true;

    return (
      <React.Fragment key={file.id}>
        <div
          style={depth > 0 ? { marginLeft: `${Math.min(depth, 5) * 14}px` } : undefined}
          className={`group flex items-center gap-1.5 min-h-[42px] px-2.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
            isActive
              ? 'bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#60A5FA] font-medium'
              : 'text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]'
          }`}
          onClick={() => onSelectFile(file.id)}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpandedPages((prev) => ({ ...prev, [file.id]: !isExpanded }));
              }}
              className="w-5 h-5 rounded-md inline-flex items-center justify-center text-[#64748B] hover:bg-[#E2E8F0] dark:hover:bg-[#232832] shrink-0"
              aria-label="Toggle sub-pages"
            >
              {isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          ) : (
            <span className="w-1 shrink-0" />
          )}
          {renderFileIcon(file)}
          <div className="flex-1 min-w-0">
            {renamingId === file.id ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onRenameFile(file.id, renameText);
                  setRenamingId(null);
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <input
                  autoFocus
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  onBlur={() => {
                    if (renameText.trim()) onRenameFile(file.id, renameText);
                    setRenamingId(null);
                  }}
                  className="w-full px-2 py-0.5 text-xs rounded-lg border border-[#1D4ED8] bg-white dark:bg-[#0B0D10] text-[#0F172A] dark:text-[#F1F5F9] outline-none"
                />
              </form>
            ) : (
              <>
                <div
                  className="text-sm truncate leading-tight flex items-center gap-1"
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setRenamingId(file.id);
                    setRenameText(file.name);
                  }}
                  title={`${file.name} (double-click to rename)`}
                >
                  <span className="truncate">{stripExtension(file.name)}</span>
                  {file.locked && <Lock className="w-3 h-3 text-[#B45309] dark:text-[#F59E0B] shrink-0" />}
                </div>
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate tabular-nums">
                  .{file.extension} · {stats?.wordCount || 0}w
                  {hasChildren ? ` · ${children.length} sub` : ''}
                  {file.detectedType !== 'markdown' ? ` · ${file.detectedType}` : ''}
                </div>
              </>
            )}
          </div>

          <div
            className="flex items-center gap-0.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setExpandedPages((prev) => ({ ...prev, [file.id]: true }));
                onCreateSubPage(file.id);
              }}
              className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#232832] text-[#64748B] hover:text-[#1D4ED8] transition-colors"
              title="Add nested sub-page"
            >
              <FilePlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onToggleStar(file.id)}
              className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#232832] transition-colors"
              title="Favorite page"
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  file.starred ? 'fill-[#B45309] text-[#B45309] dark:fill-[#F59E0B] dark:text-[#F59E0B]' : 'text-[#64748B]'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => onTogglePin(file.id)}
              className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#232832] transition-colors"
              title="Pin page"
            >
              <Pin
                className={`w-3.5 h-3.5 ${
                  file.pinned ? 'text-[#1D4ED8] dark:text-[#3B82F6]' : 'text-[#64748B]'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => onDuplicateFile(file.id)}
              className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#232832] text-[#64748B] transition-colors"
              title="Duplicate page"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteFile(file.id)}
              className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#FEE2E2] dark:hover:bg-[#450A0A] text-[#64748B] hover:text-[#B91C1C] transition-colors"
              title="Move to Trash"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        {hasChildren && isExpanded && children.map((child) => renderFileRow(child, depth + 1))}
      </React.Fragment>
    );
  };

  const hasValidParent = (f: VaultFile) =>
    !!f.parentId && filteredFiles.some((p) => p.id === f.parentId);
  const rootFiles = filteredFiles.filter(
    (f) => !hasValidParent(f) && (!f.folderId || !folders.some((fo) => fo.id === f.folderId))
  );
  const isFiltering = query.trim().length > 0 || filterMode === 'starred' || !!activeTagFilter;

  return (
    <div
      className={`h-full flex flex-col bg-[#F8F9FA] dark:bg-[#13161B] select-none transition-colors ${
        dragOver ? 'ring-2 ring-inset ring-[#1D4ED8] dark:ring-[#3B82F6]' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files?.length) {
          onImportFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Hidden native device file/folder inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".md,.markdown,.mdx,.txt,.tex,.json,.csv,.py,.js,.ts,.tsx,.jsx,.html,.css,.sql,.yaml,.yml,.java,.cpp,.c,.rs,.go"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) onImportFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files) onImportFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Mobile: Stacked Toast-Deck Header | Desktop (sm+): Suspended Bulletin Sub-Header */}
      <div className="safe-pt-sub px-3 pb-2.5 space-y-2.5 shrink-0">
        <div className="mx-2 lg:mx-0">
          <HangingRopes />
          <div className="pt-2.5 pb-1.5 sm:py-1.5 px-3 rounded-b-[22px] rounded-t-2xl sm:rounded-2xl floating-toast-layer-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] pl-0.5">
            Vault Explorer
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                setCreateTargetFolder(null);
                setCreatingType('file');
                setDraftName('');
              }}
              className="w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
              title="New Markdown note"
            >
              <FilePlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingType('folder');
                setDraftName('');
              }}
              className="w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
              title="New folder"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
              title="Import local files (auto-detect)"
            >
              <Upload className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
              title="Import local folder"
            >
              <FolderUp className="w-4 h-4" />
            </button>
          </div>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, code, #tags..."
            className="w-full h-11 pl-9 pr-8 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Segmented Filter — Equal 33/33/33 Ratio (All / Starred / Trash) + Uniform h-11 Templates Button */}
        <div className="flex items-center justify-between gap-2">
          <div className="grid grid-cols-3 p-1 rounded-xl bg-[#E2E8F0]/70 dark:bg-[#0B0D10] border border-[#E2E8F0] dark:border-[#232832] flex-1 gap-1">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`h-9 text-xs font-medium rounded-lg transition-colors truncate px-1 ${
                filterMode === 'all'
                  ? 'bg-white dark:bg-[#1A1F27] text-[#0F172A] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              All ({files.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('starred')}
              className={`h-9 text-xs font-medium rounded-lg transition-colors truncate px-1 ${
                filterMode === 'starred'
                  ? 'bg-white dark:bg-[#1A1F27] text-[#0F172A] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              Favorites
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('trash')}
              className={`h-9 text-xs font-medium rounded-lg transition-colors truncate px-1 ${
                filterMode === 'trash'
                  ? 'bg-white dark:bg-[#1A1F27] text-[#B91C1C] dark:text-[#F87171] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              Trash{trashedFiles.length > 0 ? ` (${trashedFiles.length})` : ''}
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenTemplates}
            className="h-11 w-11 inline-flex items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] shrink-0 transition-colors"
            title="Note Templates"
            aria-label="Note Templates"
          >
            <LayoutTemplate className="w-4 h-4" />
          </button>
        </div>

        {activeTagFilter && (
          <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#60A5FA]">
            <span>Tag filter: #{activeTagFilter}</span>
            <button type="button" onClick={() => onSetTagFilter(null)} className="hover:underline font-medium">
              Clear
            </button>
          </div>
        )}

        {/* Inline Create Input */}
        {creatingType && (
          <form onSubmit={handleCreateSubmit} className="flex items-center gap-1.5">
            <input
              autoFocus
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder={creatingType === 'file' ? 'New Note.md' : 'New Folder Name'}
              className="flex-1 h-11 px-3 text-xs rounded-xl border border-[#1D4ED8] dark:border-[#3B82F6] bg-white dark:bg-[#0B0D10] text-[#0F172A] dark:text-[#F1F5F9] outline-none"
            />
            <button
              type="submit"
              className="h-11 px-3.5 text-xs font-semibold rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white shrink-0"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setCreatingType(null)}
              className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#232832] text-[#64748B] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        )}
      </div>

      {/* Scrollable Tree — Scrolls seamlessly underneath floating mobile dock */}
      <div className="flex-1 overflow-y-auto p-2 safe-pb-content space-y-1">
        {filterMode === 'trash' ? (
          <div className="space-y-2 p-1">
            {trashedFiles.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B]">
                Trash is empty. Deleted pages appear here for safe recovery.
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between px-2 pb-1 text-[11px] text-[#64748B]">
                  <span>Deleted Pages ({trashedFiles.length})</span>
                  <button
                    type="button"
                    onClick={onEmptyTrash}
                    className="font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
                  >
                    Empty Trash
                  </button>
                </div>
                {trashedFiles.map((tf) => (
                  <div
                    key={tf.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">
                        {tf.icon ? `${tf.icon} ` : ''}
                        {stripExtension(tf.name)}
                      </div>
                      <div className="text-[10px] text-[#64748B] font-mono">
                        Trashed {tf.trashedAt ? new Date(tf.trashedAt).toLocaleDateString() : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRestoreFile(tf.id)}
                        className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA]"
                        title="Restore page"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPermanentlyDeleteFile(tf.id)}
                        className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[#FEE2E2] dark:hover:bg-[#450A0A] text-[#B91C1C]"
                        title="Delete forever"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        ) : isFiltering ? (
          filteredFiles.length > 0 ? (
            filteredFiles.map((f) => renderFileRow(f, 0))
          ) : (
            <div className="p-6 text-center text-xs text-[#64748B]">
              No matching files found.
            </div>
          )
        ) : (
          <>
            {/* Notion Workspace Databases Quick Access */}
            {databases.length > 0 && (
              <div className="pb-2 mb-2 border-b border-[#E2E8F0] dark:border-[#232832] space-y-0.5">
                <div className="px-2.5 py-1 flex items-center justify-between text-[11px] font-semibold text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5">
                    <Database className="w-3 h-3 text-[#1D4ED8] dark:text-[#60A5FA]" />
                    <span>Workspace Databases</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenDatabases()}
                    className="text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
                  >
                    Open
                  </button>
                </div>
                {databases.map((db) => (
                  <button
                    key={db.id}
                    type="button"
                    onClick={() => onOpenDatabases(db.id)}
                    className="w-full flex items-center justify-between gap-2 min-h-[38px] px-3 py-1 rounded-xl text-left text-xs font-medium text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span>{db.icon}</span>
                      <span className="truncate">{db.name}</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                      {db.rows.length}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {folders.map((folder) => {
              const folderFiles = filteredFiles.filter(
                (f) => f.folderId === folder.id && !hasValidParent(f)
              );
              return (
                <div key={folder.id}>
                  <div
                    onClick={() => onToggleFolder(folder.id)}
                    className="group flex items-center justify-between gap-1.5 min-h-[38px] px-2.5 py-1 rounded-xl hover:bg-[#E2E8F0]/60 dark:hover:bg-[#1A1F27] cursor-pointer text-xs font-semibold text-[#475569] dark:text-[#94A3B8] transition-colors"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {folder.expanded ? (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      )}
                      {folder.expanded ? (
                        <FolderOpen className="w-4 h-4 shrink-0 text-[#1D4ED8] dark:text-[#3B82F6]" />
                      ) : (
                        <Folder className="w-4 h-4 shrink-0 text-[#64748B]" />
                      )}
                      <span className="truncate text-[#0F172A] dark:text-[#F1F5F9]">
                        {folder.name}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                        {folderFiles.length}
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-0.5 opacity-90 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCreateTargetFolder(folder.id);
                          setCreatingType('file');
                          setDraftName('');
                        }}
                        className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#CBD5E1]/60 dark:hover:bg-[#232832] transition-colors"
                        title="Add file in folder"
                      >
                        <FilePlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFolder(folder.id)}
                        className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#FEE2E2] dark:hover:bg-[#450A0A] hover:text-[#B91C1C] transition-colors"
                        title="Delete folder"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {folder.expanded && (
                    <div className="mt-0.5 space-y-0.5">
                      {folderFiles.map((f) => renderFileRow(f, 1))}
                    </div>
                  )}
                </div>
              );
            })}

            {rootFiles.length > 0 && (
              <div className="pt-2 space-y-0.5">
                {rootFiles.map((f) => renderFileRow(f, 0))}
              </div>
            )}
          </>
        )}

        {/* Tags Directory (clean unboxed text links) */}
        {topTags.length > 0 && (
          <div className="mt-4 pt-3 px-2 border-t border-[#E2E8F0] dark:border-[#232832]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] mb-2">
              <Tag className="w-3 h-3" />
              <span>Vault Tags</span>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {topTags.map(([tag, ids]) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onSetTagFilter(activeTagFilter === tag ? null : tag)}
                  className={`hover:underline tabular-nums ${
                    activeTagFilter === tag
                      ? 'text-[#1D4ED8] dark:text-[#3B82F6] font-semibold'
                      : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  #{tag} <span className="opacity-60">{ids.length}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Import/Export Dropzone Footer (Desktop sidebar only so mobile list flows beneath floating dock) */}
      <div className="hidden lg:flex p-3 border-t border-[#E2E8F0] dark:border-[#232832] items-center justify-between gap-2 text-xs">
        <span className="text-[#64748B] dark:text-[#94A3B8] truncate">
          Drop .md / code files here
        </span>
        <button
          type="button"
          onClick={onExportZip}
          className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-full hover:bg-[#E2E8F0] dark:hover:bg-[#232832] text-[#0F172A] dark:text-[#F1F5F9] shrink-0 transition-colors"
          title="Export Vault ZIP"
          aria-label="Export Vault ZIP"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
});
