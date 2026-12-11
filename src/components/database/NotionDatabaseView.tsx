import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  BookmarkPlus,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Database,
  ExternalLink,
  FileText,
  Filter,
  GanttChart,
  Layers,
  LayoutGrid,
  LayoutList,
  Link2,
  Maximize2,
  Plus,
  Search,
  Sigma,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  COVER_PRESETS,
  DATABASE_STARTER_BLUEPRINTS,
  PAGE_ICON_PRESETS,
} from '../../data/notionData';
import type {
  DatabaseColumn,
  DatabaseColumnType,
  DatabaseFilterRule,
  DatabaseRow,
  DatabaseRowTemplate,
  DatabaseSavedView,
  DatabaseSortRule,
  DatabaseViewType,
  FilterOperator,
  NotionDatabase,
  RollupAggregation,
  VaultFile,
} from '../../types/vault';
import { stripExtension } from '../../utils/autoDetect';
import { applyFiltersAndSorts, resolveCellValue } from '../../utils/notionFormula';
import {
  isNativeAndroid,
  openSafeExternalUrl,
  registerBackHandler,
  sanitizeExternalUrl,
} from '../../utils/nativeBridge';
import { getCoverStyle } from '../editor/NotionPageHeader';
import { CustomCheckbox } from '../ui/FormControls';
import { HangingRopes } from '../ui/HangingRopes';

interface NotionDatabaseViewProps {
  databases: NotionDatabase[];
  initialDatabaseId?: string | null;
  files: VaultFile[];
  theme: 'light' | 'dark';
  onCreateDatabase: (name: string, icon?: string, description?: string) => NotionDatabase;
  onDeleteDatabase: (dbId: string) => void;
  onAddRow: (dbId: string, row: Omit<DatabaseRow, 'id' | 'createdAt'>) => void;
  onUpdateRow: (dbId: string, rowId: string, patch: Partial<DatabaseRow>) => void;
  onUpdateCell: (dbId: string, rowId: string, colId: string, value: string) => void;
  onDeleteRow: (dbId: string, rowId: string) => void;
  onAddColumn: (dbId: string, col: Omit<DatabaseColumn, 'id'>) => void;
  onDeleteColumn: (dbId: string, colId: string) => void;
  onAddView: (dbId: string, view: Omit<DatabaseSavedView, 'id'>) => DatabaseSavedView;
  onDeleteView: (dbId: string, viewId: string) => void;
  onAddTemplate: (dbId: string, tpl: Omit<DatabaseRowTemplate, 'id'>) => void;
  onDeleteTemplate: (dbId: string, tplId: string) => void;
  onOpenNoteByTitle: (title: string) => void;
  onCreateNoteFromRow: (title: string, body: string) => void;
}

const VIEW_TABS: Array<{ id: DatabaseViewType; label: string; icon: React.ElementType }> = [
  { id: 'table', label: 'Table', icon: Table2 },
  { id: 'board', label: 'Board', icon: Columns3 },
  { id: 'gallery', label: 'Gallery', icon: LayoutGrid },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'timeline', label: 'Gantt', icon: GanttChart },
  { id: 'list', label: 'List', icon: LayoutList },
];

export const NotionDatabaseView: React.FC<NotionDatabaseViewProps> = ({
  databases,
  initialDatabaseId,
  files,
  theme,
  onCreateDatabase,
  onDeleteDatabase,
  onAddRow,
  onUpdateRow,
  onUpdateCell,
  onDeleteRow,
  onAddColumn,
  onDeleteColumn,
  onAddView,
  onDeleteView,
  onAddTemplate,
  onOpenNoteByTitle,
  onCreateNoteFromRow,
}) => {
  const [selectedDbId, setSelectedDbId] = useState<string>(
    initialDatabaseId || databases[0]?.id || ''
  );

  useEffect(() => {
    if (initialDatabaseId && databases.some((d) => d.id === initialDatabaseId)) {
      setSelectedDbId(initialDatabaseId);
    }
  }, [initialDatabaseId, databases]);
  const activeDb = useMemo(
    () => databases.find((d) => d.id === selectedDbId) || databases[0] || null,
    [databases, selectedDbId]
  );

  const [viewMode, setViewMode] = useState<DatabaseViewType>(activeDb?.defaultView || 'table');
  const [activeSavedViewId, setActiveSavedViewId] = useState<string | null>(
    activeDb?.views?.[0]?.id || null
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Power Query States: Multi-Filter, Multi-Sort, Grouping
  const [filters, setFilters] = useState<DatabaseFilterRule[]>([]);
  const [sorts, setSorts] = useState<DatabaseSortRule[]>([]);
  const [groupTableBy, setGroupTableBy] = useState<string>('');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [showSortPanel, setShowSortPanel] = useState(false);

  // Calendar Month State
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Side-Peek Row Drawer State
  const [peekRowId, setPeekRowId] = useState<string | null>(null);
  const peekRow = useMemo(
    () => (activeDb && peekRowId ? activeDb.rows.find((r) => r.id === peekRowId) || null : null),
    [activeDb, peekRowId]
  );

  useEffect(() => {
    if (!peekRowId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPeekRowId(null);
    };
    window.addEventListener('keydown', onKey);
    const unregBack = registerBackHandler(() => {
      setPeekRowId(null);
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unregBack();
    };
  }, [peekRowId]);

  // Forms
  const [showNewDb, setShowNewDb] = useState(false);
  const [newDbName, setNewDbName] = useState('');
  const [newDbIcon, setNewDbIcon] = useState('🗂️');
  const [newDbDesc, setNewDbDesc] = useState('');

  const [showAddRow, setShowAddRow] = useState(false);
  const [newRowTitle, setNewRowTitle] = useState('');
  const [newRowStatus, setNewRowStatus] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');

  const [showAddCol, setShowAddCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState<DatabaseColumnType>('text');
  const [newColOptions, setNewColOptions] = useState('');
  const [newColRelDb, setNewColRelDb] = useState(databases[1]?.id || databases[0]?.id || '');
  const [newColRollupRel, setNewColRollupRel] = useState('');
  const [newColRollupTarget, setNewColRollupTarget] = useState('__title__');
  const [newColRollupAgg, setNewColRollupAgg] = useState<RollupAggregation>('count');
  const [newColFormula, setNewColFormula] = useState('round({Est. Hours} * 60)');

  const [showSaveView, setShowSaveView] = useState(false);
  const [saveViewName, setSaveViewName] = useState('');

  const [showSaveTpl, setShowSaveTpl] = useState(false);
  const [saveTplName, setSaveTplName] = useState('');
  const [saveTplBody, setSaveTplBody] = useState('## Checklist\n- [ ] Key deliverable\n');

  const groupColumn = useMemo(() => {
    if (!activeDb) return null;
    if (groupTableBy) {
      const explicit = activeDb.columns.find((c) => c.id === groupTableBy);
      if (explicit) return explicit;
    }
    return (
      activeDb.columns.find((c) => c.id === activeDb.groupByColumnId) ||
      activeDb.columns.find((c) => c.type === 'status' || c.type === 'select') ||
      null
    );
  }, [activeDb, groupTableBy]);

  const dateColumn = useMemo(
    () => activeDb?.columns.find((c) => c.type === 'date') || null,
    [activeDb]
  );

  const filteredRows = useMemo(() => {
    if (!activeDb) return [];
    return applyFiltersAndSorts(activeDb.rows, activeDb, databases, searchQuery, filters, sorts);
  }, [activeDb, databases, searchQuery, filters, sorts]);

  const summaryStats = useMemo(() => {
    if (!activeDb) return { count: 0, checked: 0, numericSum: null as number | null, numericLabel: '' };
    const count = filteredRows.length;
    const checkCol = activeDb.columns.find((c) => c.type === 'checkbox');
    const checked = checkCol
      ? filteredRows.filter((r) => r.cells[checkCol.id] === 'true').length
      : 0;
    const numCol = activeDb.columns.find((c) => c.type === 'number');
    const numericSum = numCol
      ? filteredRows.reduce((acc, r) => acc + (parseFloat(r.cells[numCol.id] || '0') || 0), 0)
      : null;
    return { count, checked, numericSum, numericLabel: numCol?.name || '' };
  }, [activeDb, filteredRows]);

  const handleSelectDb = (db: NotionDatabase) => {
    setSelectedDbId(db.id);
    setViewMode(db.defaultView);
    setActiveSavedViewId(db.views?.[0]?.id || null);
    setSearchQuery('');
    setFilters([]);
    setSorts([]);
    setGroupTableBy('');
    setPeekRowId(null);
  };

  const applySavedView = (v: DatabaseSavedView) => {
    setActiveSavedViewId(v.id);
    setViewMode(v.type);
    setFilters(v.filters || []);
    setSorts(v.sorts || []);
    setGroupTableBy(v.groupByColumnId || '');
  };

  const handleCreateDbSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDbName.trim()) return;
    const created = onCreateDatabase(
      newDbName.trim(),
      newDbIcon,
      newDbDesc.trim() || 'Offline structured workspace database'
    );
    handleSelectDb(created);
    setNewDbName('');
    setNewDbDesc('');
    setShowNewDb(false);
  };

  const handleAddRowSubmit = (e: React.FormEvent, presetStatus?: string) => {
    e.preventDefault();
    if (!activeDb || !newRowTitle.trim()) return;
    const tpl = activeDb.templates?.find((t) => t.id === selectedTemplateId);
    const cells: Record<string, string> = {};
    for (const col of activeDb.columns) {
      if (col.type === 'formula' || col.type === 'rollup') continue;
      if (tpl?.defaultCells[col.id] !== undefined) {
        cells[col.id] = tpl.defaultCells[col.id];
      } else if (col.id === groupColumn?.id && (presetStatus || newRowStatus)) {
        cells[col.id] = presetStatus || newRowStatus;
      } else if (col.type === 'status' || col.type === 'select' || col.type === 'priority') {
        cells[col.id] = col.options?.[0] || '';
      } else if (col.type === 'checkbox') {
        cells[col.id] = 'false';
      } else if (col.type === 'date') {
        const now = new Date();
        cells[col.id] = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      } else {
        cells[col.id] = '';
      }
    }
    const nowLocal = new Date();
    const localIso = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    onAddRow(activeDb.id, {
      title: newRowTitle.trim(),
      icon: tpl?.icon || PAGE_ICON_PRESETS[activeDb.rows.length % PAGE_ICON_PRESETS.length],
      cover: tpl?.cover || COVER_PRESETS[activeDb.rows.length % COVER_PRESETS.length].id,
      body: tpl?.defaultBody || `## Notes\n- Created ${localIso}`,
      cells,
    });
    setNewRowTitle('');
    setNewRowStatus('');
    setSelectedTemplateId('');
    setShowAddRow(false);
  };

  const handleAddColSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDb || !newColName.trim()) return;
    const opts =
      newColType === 'select' || newColType === 'status' || newColType === 'priority'
        ? newColOptions
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    const relationCols = activeDb.columns.filter((c) => c.type === 'relation');

    onAddColumn(activeDb.id, {
      name: newColName.trim(),
      type: newColType,
      options:
        opts && opts.length > 0
          ? opts
          : newColType === 'status'
          ? ['Not Started', 'In Progress', 'Done']
          : newColType === 'priority'
          ? ['High', 'Medium', 'Low']
          : newColType === 'select'
          ? ['Option A', 'Option B']
          : undefined,
      relationDatabaseId: newColType === 'relation' ? newColRelDb || databases[0]?.id : undefined,
      rollupRelationColumnId:
        newColType === 'rollup' ? newColRollupRel || relationCols[0]?.id : undefined,
      rollupTargetColumnId: newColType === 'rollup' ? newColRollupTarget : undefined,
      rollupAggregation: newColType === 'rollup' ? newColRollupAgg : undefined,
      formulaExpression: newColType === 'formula' ? newColFormula : undefined,
    });
    setNewColName('');
    setNewColOptions('');
    setShowAddCol(false);
  };

  const statusTone = (val: string) => {
    const v = val.toLowerCase();
    if (v.includes('done') || v.includes('synth') || v.includes('complete')) {
      return 'text-[#15803D] dark:text-[#22C55E]';
    }
    if (v.includes('progress') || v.includes('reading') || v.includes('review')) {
      return 'text-[#1D4ED8] dark:text-[#60A5FA]';
    }
    if (v.includes('high') || v.includes('urgent')) {
      return 'text-[#B91C1C] dark:text-[#F87171]';
    }
    if (v.includes('medium')) {
      return 'text-[#B45309] dark:text-[#F59E0B]';
    }
    return 'text-[#475569] dark:text-[#94A3B8]';
  };

  const renderCell = (row: DatabaseRow, col: DatabaseColumn) => {
    if (!activeDb) return null;
    const rawVal = row.cells[col.id] ?? '';

    if (col.type === 'formula') {
      const computed = resolveCellValue(row, col, activeDb, databases);
      return (
        <span
          title={`Formula: ${col.formulaExpression || ''}`}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#1D4ED8]/8 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#60A5FA] font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap"
        >
          <Sigma className="w-3 h-3 shrink-0 opacity-75" />
          <span>{computed}</span>
        </span>
      );
    }

    if (col.type === 'rollup') {
      const computed = resolveCellValue(row, col, activeDb, databases);
      return (
        <span
          title={`Rollup (${col.rollupAggregation || 'count'})`}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1A1F27] text-[#0F172A] dark:text-[#E2E8F0] font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap"
        >
          <Layers className="w-3 h-3 shrink-0 text-[#64748B]" />
          <span>{computed}</span>
        </span>
      );
    }

    if (col.type === 'relation') {
      const targetDb = databases.find((d) => d.id === col.relationDatabaseId);
      const selectedIds = rawVal
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const toggleRelationId = (rid: string) => {
        const next = selectedIds.includes(rid)
          ? selectedIds.filter((x) => x !== rid)
          : [...selectedIds, rid];
        onUpdateCell(activeDb.id, row.id, col.id, next.join(','));
      };
      return (
        <div className="flex flex-wrap items-center gap-1 min-w-[150px]">
          {selectedIds.map((rid) => {
            const targetRow = targetDb?.rows.find((r) => r.id === rid);
            if (!targetRow) return null;
            return (
              <button
                key={rid}
                type="button"
                onClick={() => toggleRelationId(rid)}
                title="Click to unlink relation"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#60A5FA] text-[11px] font-medium hover:line-through max-w-[140px] truncate"
              >
                <Link2 className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">{targetRow.title}</span>
              </button>
            );
          })}
          {targetDb && (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) toggleRelationId(e.target.value);
              }}
              className="h-7 px-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-[11px] text-[#64748B] outline-none"
            >
              <option value="">+ Link…</option>
              {targetDb.rows.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {selectedIds.includes(tr.id) ? '✓ ' : ''}
                  {tr.title}
                </option>
              ))}
            </select>
          )}
        </div>
      );
    }

    if (col.type === 'checkbox') {
      return (
        <CustomCheckbox
          checked={rawVal === 'true'}
          onChange={(checked) =>
            onUpdateCell(activeDb.id, row.id, col.id, checked ? 'true' : 'false')
          }
          ariaLabel={`${col.name} for ${row.title}`}
        />
      );
    }

    if (col.type === 'status' || col.type === 'select' || col.type === 'priority') {
      const opts = col.options || ['Not Started', 'In Progress', 'Done'];
      return (
        <select
          value={rawVal}
          onChange={(e) => onUpdateCell(activeDb.id, row.id, col.id, e.target.value)}
          className={`h-8 px-2 rounded-lg border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs font-semibold outline-none focus:border-[#1D4ED8] ${statusTone(
            rawVal
          )}`}
        >
          {!opts.includes(rawVal) && rawVal && <option value={rawVal}>{rawVal}</option>}
          {opts.map((o) => (
            <option key={o} value={o} className="text-[#0F172A] dark:text-[#F1F5F9]">
              {o}
            </option>
          ))}
        </select>
      );
    }

    if (col.type === 'date') {
      return (
        <input
          type="date"
          value={rawVal}
          onChange={(e) => onUpdateCell(activeDb.id, row.id, col.id, e.target.value)}
          className="h-8 px-2 rounded-lg border border-transparent hover:border-[#E2E8F0] dark:hover:border-[#232832] focus:border-[#1D4ED8] bg-transparent focus:bg-white dark:focus:bg-[#0B0D10] text-xs font-mono tabular-nums outline-none"
        />
      );
    }

    if (col.type === 'note') {
      return (
        <div className="flex items-center gap-1 min-w-[140px]">
          <select
            value={rawVal}
            onChange={(e) => onUpdateCell(activeDb.id, row.id, col.id, e.target.value)}
            className="h-8 flex-1 min-w-0 px-2 rounded-lg border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs text-[#0F172A] dark:text-[#F1F5F9] outline-none focus:border-[#1D4ED8]"
          >
            <option value="">Link a note...</option>
            {files.map((f) => {
              const title = stripExtension(f.name);
              return (
                <option key={f.id} value={title}>
                  {title}
                </option>
              );
            })}
          </select>
          {rawVal && (
            <button
              type="button"
              onClick={() => onOpenNoteByTitle(rawVal)}
              className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 shrink-0"
              title={`Open ${rawVal}`}
            >
              <FileText className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      );
    }

    if (col.type === 'url') {
      return (
        <div className="flex items-center gap-1 min-w-[140px]">
          <input
            type="text"
            value={rawVal}
            onChange={(e) => onUpdateCell(activeDb.id, row.id, col.id, e.target.value)}
            placeholder="https://..."
            className="h-8 flex-1 min-w-0 px-2 rounded-lg border border-transparent hover:border-[#E2E8F0] dark:hover:border-[#232832] focus:border-[#1D4ED8] bg-transparent focus:bg-white dark:focus:bg-[#0B0D10] text-xs font-mono outline-none"
          />
          {rawVal && (() => {
            const safeUrl = sanitizeExternalUrl(rawVal);
            if (!safeUrl) return null;
            return (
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
                className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 shrink-0"
                title="Open link"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            );
          })()}
        </div>
      );
    }

    return (
      <input
        type={col.type === 'number' ? 'number' : 'text'}
        value={rawVal}
        onChange={(e) => onUpdateCell(activeDb.id, row.id, col.id, e.target.value)}
        placeholder="—"
        className={`h-8 w-full min-w-[80px] px-2 rounded-lg border border-transparent hover:border-[#E2E8F0] dark:hover:border-[#232832] focus:border-[#1D4ED8] bg-transparent focus:bg-white dark:focus:bg-[#0B0D10] text-xs outline-none ${
          col.type === 'number' ? 'font-mono tabular-nums text-right' : ''
        }`}
      />
    );
  };

  // Calendar grid helper
  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, day: d });
    }
    return cells;
  }, [calMonth]);

  // Grouped rows for Table / List grouping
  const groupedTableBuckets = useMemo(() => {
    if (!activeDb || !groupTableBy) return null;
    const col = activeDb.columns.find((c) => c.id === groupTableBy);
    if (!col) return null;
    const map = new Map<string, DatabaseRow[]>();
    for (const r of filteredRows) {
      const key = resolveCellValue(r, col, activeDb, databases) || 'Uncategorized';
      const arr = map.get(key) || [];
      arr.push(r);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [activeDb, groupTableBy, filteredRows, databases]);

  const relationColumns = activeDb?.columns.filter((c) => c.type === 'relation') || [];

  return (
    <div className="relative h-full bg-white dark:bg-[#0B0D10] overflow-hidden">
      {/* Mobile: Stacked Toast-Deck Header | Desktop (sm+): Suspended Bulletin Sub-Header */}
      <div className="pointer-events-none absolute safe-top-sub inset-x-5 sm:inset-x-9 z-30 flex flex-col items-center">
        <HangingRopes className="w-full max-w-5xl" />
        <div className="pointer-events-auto w-full max-w-5xl rounded-b-[22px] rounded-t-2xl sm:rounded-2xl floating-toast-layer-2 pl-4 pr-2 pt-2.5 pb-1.5 sm:py-1.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Database className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
            <h1 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
              {activeDb ? `${activeDb.icon} ${activeDb.name}` : 'Workspace Databases'}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setShowNewDb((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] dark:hover:bg-[#60A5FA] whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Database</span>
          </button>
        </div>
      </div>

      <div className="h-full overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 safe-pt-content safe-pb-content space-y-5">
          {/* Database Switcher Strip */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {databases.map((db) => {
              const active = db.id === activeDb?.id;
              return (
                <button
                  key={db.id}
                  type="button"
                  onClick={() => handleSelectDb(db)}
                  className={`h-10 px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'border-[#1D4ED8] dark:border-[#3B82F6] bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#60A5FA]'
                      : 'border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <span>{db.icon}</span>
                  <span>{db.name}</span>
                  <span className="font-mono text-[11px] opacity-70 tabular-nums">
                    {db.rows.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Create New Database Form */}
          {showNewDb && (
            <form
              onSubmit={handleCreateDbSubmit}
              className="p-4 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] space-y-3"
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Create Notion-Style Database</span>
                <button
                  type="button"
                  onClick={() => setShowNewDb(false)}
                  className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#232832]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid sm:grid-cols-[80px_1fr_1fr] gap-2.5">
                <select
                  value={newDbIcon}
                  onChange={(e) => setNewDbIcon(e.target.value)}
                  className="w-full h-11 px-2 text-lg text-center rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none"
                >
                  {PAGE_ICON_PRESETS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={newDbName}
                  onChange={(e) => setNewDbName(e.target.value)}
                  placeholder="Database name (e.g. Internship Tracker)"
                  className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                />
                <input
                  value={newDbDesc}
                  onChange={(e) => setNewDbDesc(e.target.value)}
                  placeholder="Short description..."
                  className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => setShowNewDb(false)}
                  className="w-full h-11 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF]"
                >
                  Create Database
                </button>
              </div>
            </form>
          )}

          {!activeDb && !showNewDb && (
            <div className="p-6 sm:p-8 rounded-3xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-5">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#1D4ED8] dark:text-[#60A5FA]">
                  <Database className="w-3.5 h-3.5" />
                  <span>6-VIEW OFFLINE DATABASES</span>
                </div>
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Create Your First Workspace Database
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] max-w-xl leading-relaxed">
                  Your workspace starts clean with no dummy entries. Start from a quick blueprint below or create a custom database with Table, Kanban Board, Gallery, Calendar, Gantt, and List views.
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                {DATABASE_STARTER_BLUEPRINTS.map((bp) => (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => {
                      const created = onCreateDatabase(bp.name, bp.icon, bp.description);
                      handleSelectDb(created);
                    }}
                    className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] text-left space-y-2 transition-colors"
                  >
                    <div className="text-xl">{bp.icon}</div>
                    <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {bp.name}
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                      {bp.description}
                    </p>
                  </button>
                ))}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowNewDb(true)}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Custom Blank Database</span>
                </button>
              </div>
            </div>
          )}

          {activeDb && (
            <>
              {/* Saved Views Bar + 6-View Mode Switcher */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      {activeDb.description}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums">
                      <span>{summaryStats.count} records</span>
                      <span>·</span>
                      <span>{activeDb.columns.length} properties</span>
                      {summaryStats.numericSum !== null && (
                        <>
                          <span>·</span>
                          <span>
                            Total {summaryStats.numericLabel}:{' '}
                            <strong className="font-mono text-[#0F172A] dark:text-[#F1F5F9]">
                              {summaryStats.numericSum}
                            </strong>
                          </span>
                        </>
                      )}
                      {activeDb.columns.some((c) => c.type === 'checkbox') && (
                        <>
                          <span>·</span>
                          <span>
                            Completed: {summaryStats.checked}/{summaryStats.count}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Saved View Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {(activeDb.views || []).map((v) => {
                    const active = activeSavedViewId === v.id && viewMode === v.type;
                    const Icon = VIEW_TABS.find((t) => t.id === v.type)?.icon || Table2;
                    return (
                      <div
                        key={v.id}
                        className={`group inline-flex items-center h-9 rounded-xl border text-xs font-medium shrink-0 transition-colors ${
                          active
                            ? 'border-[#1D4ED8] dark:border-[#3B82F6] bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#60A5FA] font-semibold'
                            : 'border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => applySavedView(v)}
                          className="h-full px-3 inline-flex items-center gap-1.5"
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{v.name}</span>
                        </button>
                        {(activeDb.views?.length || 0) > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteView(activeDb.id, v.id)}
                            className="pr-2 text-[#64748B] hover:text-[#B91C1C] opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Delete saved view"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setShowSaveView((v) => !v)}
                    className="h-9 px-3 rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#333B48] text-xs font-medium text-[#64748B] hover:text-[#1D4ED8] hover:border-[#1D4ED8] inline-flex items-center gap-1 shrink-0"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>Save View</span>
                  </button>
                </div>

                {/* 6-View Full-Ratio Layout Switcher */}
                <div className="grid grid-cols-3 sm:grid-cols-6 p-1 gap-1 rounded-xl bg-[#F8F9FA] dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832]">
                  {VIEW_TABS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setViewMode(v.id);
                        setActiveSavedViewId(null);
                      }}
                      className={`h-9 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        viewMode === v.id
                          ? 'bg-white dark:bg-[#1A1F27] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                          : 'text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      <v.icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{v.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Save View Form */}
              {showSaveView && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!saveViewName.trim()) return;
                    const created = onAddView(activeDb.id, {
                      name: saveViewName.trim(),
                      type: viewMode,
                      filters,
                      sorts,
                      groupByColumnId: groupTableBy || undefined,
                    });
                    setActiveSavedViewId(created.id);
                    setSaveViewName('');
                    setShowSaveView(false);
                  }}
                  className="p-3.5 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row gap-2"
                >
                  <input
                    required
                    value={saveViewName}
                    onChange={(e) => setSaveViewName(e.target.value)}
                    placeholder={`Save current ${viewMode} view (with ${filters.length} filters & ${sorts.length} sorts)...`}
                    className="flex-1 h-11 px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs outline-none focus:border-[#1D4ED8]"
                  />
                  <div className="grid grid-cols-2 gap-2 sm:w-52">
                    <button
                      type="button"
                      onClick={() => setShowSaveView(false)}
                      className="h-11 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}

              {/* Search + Filter / Multi-Sort / Group / +Property / +Row Toolbar */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-2.5 items-center">
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={`Search ${activeDb.name}...`}
                      className="w-full h-11 pl-10 pr-8 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] outline-none focus:border-[#1D4ED8]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 w-full lg:w-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setShowFilterPanel((v) => !v);
                        setShowSortPanel(false);
                      }}
                      className={`h-11 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 truncate ${
                        filters.length > 0 || showFilterPanel
                          ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA]'
                          : 'border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] text-[#0F172A] dark:text-[#F1F5F9]'
                      }`}
                    >
                      <Filter className="w-3.5 h-3.5 shrink-0" />
                      <span>Filter{filters.length ? ` (${filters.length})` : ''}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowSortPanel((v) => !v);
                        setShowFilterPanel(false);
                      }}
                      className={`h-11 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 truncate ${
                        sorts.length > 0 || showSortPanel
                          ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA]'
                          : 'border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] text-[#0F172A] dark:text-[#F1F5F9]'
                      }`}
                    >
                      <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
                      <span>Sort{sorts.length ? ` (${sorts.length})` : ''}</span>
                    </button>

                    <select
                      value={groupTableBy}
                      onChange={(e) => setGroupTableBy(e.target.value)}
                      className="h-11 px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] outline-none"
                      title="Group rows by column"
                    >
                      <option value="">Group: None</option>
                      {activeDb.columns
                        .filter((c) =>
                          ['status', 'select', 'priority', 'checkbox'].includes(c.type)
                        )
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            Group: {c.name}
                          </option>
                        ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAddCol((v) => !v);
                        setShowAddRow(false);
                      }}
                      className="h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#1D4ED8] truncate"
                    >
                      + Property
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAddRow((v) => !v);
                        setShowAddCol(false);
                      }}
                      className="col-span-2 sm:col-span-1 h-11 px-3.5 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] truncate"
                    >
                      + New Row
                    </button>
                  </div>
                </div>

                {/* Multi-Filter Builder Panel */}
                {showFilterPanel && (
                  <div className="p-3.5 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>Filter Rules (All rules match)</span>
                      <div className="flex items-center gap-2">
                        {filters.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setFilters([])}
                            className="text-[#B91C1C] hover:underline"
                          >
                            Clear all
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setFilters((prev) => [
                              ...prev,
                              {
                                id: `flt-${Date.now()}`,
                                columnId: activeDb.columns[0]?.id || '__title__',
                                operator: 'contains',
                                value: '',
                              },
                            ])
                          }
                          className="text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Add Rule
                        </button>
                      </div>
                    </div>
                    {filters.length === 0 ? (
                      <p className="text-xs text-[#64748B]">
                        No filter rules yet. Click "+ Add Rule" to filter by any property, relation, rollup, or formula.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {filters.map((rule) => (
                          <div key={rule.id} className="grid sm:grid-cols-[1fr_140px_1fr_auto] gap-2">
                            <select
                              value={rule.columnId}
                              onChange={(e) =>
                                setFilters((prev) =>
                                  prev.map((r) =>
                                    r.id === rule.id ? { ...r, columnId: e.target.value } : r
                                  )
                                )
                              }
                              className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs outline-none"
                            >
                              <option value="__title__">Name</option>
                              {activeDb.columns.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                            <select
                              value={rule.operator}
                              onChange={(e) =>
                                setFilters((prev) =>
                                  prev.map((r) =>
                                    r.id === rule.id
                                      ? { ...r, operator: e.target.value as FilterOperator }
                                      : r
                                  )
                                )
                              }
                              className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs outline-none"
                            >
                              <option value="contains">contains</option>
                              <option value="not_contains">does not contain</option>
                              <option value="equals">equals</option>
                              <option value="not_equals">is not</option>
                              <option value="gt">greater than</option>
                              <option value="lt">less than</option>
                              <option value="is_empty">is empty</option>
                              <option value="is_not_empty">is not empty</option>
                            </select>
                            <input
                              value={rule.value}
                              disabled={
                                rule.operator === 'is_empty' || rule.operator === 'is_not_empty'
                              }
                              onChange={(e) =>
                                setFilters((prev) =>
                                  prev.map((r) =>
                                    r.id === rule.id ? { ...r, value: e.target.value } : r
                                  )
                                )
                              }
                              placeholder="Value..."
                              className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs outline-none disabled:opacity-40"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setFilters((prev) => prev.filter((r) => r.id !== rule.id))
                              }
                              className="w-10 h-10 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Multi-Sort Builder Panel */}
                {showSortPanel && (
                  <div className="p-3.5 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>Multi-Column Sort</span>
                      <div className="flex items-center gap-2">
                        {sorts.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSorts([])}
                            className="text-[#B91C1C] hover:underline"
                          >
                            Clear all
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setSorts((prev) => [
                              ...prev,
                              { id: `srt-${Date.now()}`, columnId: '__title__', direction: 'asc' },
                            ])
                          }
                          className="text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Add Sort
                        </button>
                      </div>
                    </div>
                    {sorts.length === 0 ? (
                      <p className="text-xs text-[#64748B]">
                        Add one or more sort levels (e.g. Priority ascending, then Due Date ascending).
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {sorts.map((srt, idx) => (
                          <div key={srt.id} className="grid sm:grid-cols-[auto_1fr_140px_auto] gap-2 items-center">
                            <span className="text-[11px] font-mono text-[#64748B] px-1">
                              #{idx + 1}
                            </span>
                            <select
                              value={srt.columnId}
                              onChange={(e) =>
                                setSorts((prev) =>
                                  prev.map((s) =>
                                    s.id === srt.id ? { ...s, columnId: e.target.value } : s
                                  )
                                )
                              }
                              className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs outline-none"
                            >
                              <option value="__title__">Name</option>
                              {activeDb.columns.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                            <select
                              value={srt.direction}
                              onChange={(e) =>
                                setSorts((prev) =>
                                  prev.map((s) =>
                                    s.id === srt.id
                                      ? { ...s, direction: e.target.value as 'asc' | 'desc' }
                                      : s
                                  )
                                )
                              }
                              className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs outline-none"
                            >
                              <option value="asc">Ascending (A–Z / 0–9)</option>
                              <option value="desc">Descending (Z–A / 9–0)</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => setSorts((prev) => prev.filter((s) => s.id !== srt.id))}
                              className="w-10 h-10 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Add Row Inline Form (With Row Templates Support) */}
              {showAddRow && (
                <form
                  onSubmit={(e) => handleAddRowSubmit(e)}
                  className="p-4 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                    <span>Add New Entry</span>
                    <button
                      type="button"
                      onClick={() => setShowSaveTpl((v) => !v)}
                      className="text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>+ Create Row Template</span>
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2.5">
                    <input
                      autoFocus
                      required
                      value={newRowTitle}
                      onChange={(e) => setNewRowTitle(e.target.value)}
                      placeholder="Entry title..."
                      className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                    />
                    <select
                      value={selectedTemplateId}
                      onChange={(e) => setSelectedTemplateId(e.target.value)}
                      className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none"
                    >
                      <option value="">Template: Blank Entry</option>
                      {(activeDb.templates || []).map((t) => (
                        <option key={t.id} value={t.id}>
                          Template: {t.icon} {t.name}
                        </option>
                      ))}
                    </select>
                    {groupColumn && (
                      <select
                        value={newRowStatus || groupColumn.options?.[0] || ''}
                        onChange={(e) => setNewRowStatus(e.target.value)}
                        className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none"
                      >
                        {(groupColumn.options || ['Not Started', 'In Progress', 'Done']).map((opt) => (
                          <option key={opt} value={opt}>
                            {groupColumn.name}: {opt}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {showSaveTpl && (
                    <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] space-y-2">
                      <div className="text-[11px] font-semibold text-[#64748B]">
                        New Database Row Template
                      </div>
                      <input
                        value={saveTplName}
                        onChange={(e) => setSaveTplName(e.target.value)}
                        placeholder="Template name (e.g. Weekly Lab)"
                        className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs outline-none"
                      />
                      <textarea
                        value={saveTplBody}
                        onChange={(e) => setSaveTplBody(e.target.value)}
                        rows={2}
                        className="w-full p-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs font-mono outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!saveTplName.trim()) return;
                          onAddTemplate(activeDb.id, {
                            name: saveTplName.trim(),
                            icon: '📄',
                            cover: 'cobalt-grid',
                            defaultCells: groupColumn
                              ? { [groupColumn.id]: newRowStatus || groupColumn.options?.[0] || '' }
                              : {},
                            defaultBody: saveTplBody,
                          });
                          setSaveTplName('');
                          setShowSaveTpl(false);
                        }}
                        className="h-9 px-3.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold"
                      >
                        Save Template
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 w-full">
                    <button
                      type="button"
                      onClick={() => setShowAddRow(false)}
                      className="w-full h-11 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="w-full h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF]"
                    >
                      Add Entry
                    </button>
                  </div>
                </form>
              )}

              {/* Add Column Form (Including Relation, Rollup, and Formula!) */}
              {showAddCol && (
                <form
                  onSubmit={handleAddColSubmit}
                  className="p-4 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] space-y-3"
                >
                  <div className="grid sm:grid-cols-3 gap-2.5">
                    <input
                      autoFocus
                      required
                      value={newColName}
                      onChange={(e) => setNewColName(e.target.value)}
                      placeholder="Property name (e.g. Weighted Score)"
                      className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                    />
                    <select
                      value={newColType}
                      onChange={(e) => setNewColType(e.target.value as DatabaseColumnType)}
                      className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                    >
                      <option value="text">Text</option>
                      <option value="select">Select</option>
                      <option value="status">Status</option>
                      <option value="priority">Priority</option>
                      <option value="date">Date</option>
                      <option value="number">Number</option>
                      <option value="checkbox">Checkbox</option>
                      <option value="note">Linked Vault Note</option>
                      <option value="url">URL</option>
                      <option value="relation">Relation (Link Another DB)</option>
                      <option value="rollup">Rollup (Aggregate Relation)</option>
                      <option value="formula">Formula (Computed Expression)</option>
                    </select>

                    {newColType === 'relation' ? (
                      <select
                        value={newColRelDb}
                        onChange={(e) => setNewColRelDb(e.target.value)}
                        className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none"
                      >
                        {databases.map((d) => (
                          <option key={d.id} value={d.id}>
                            Target: {d.icon} {d.name}
                          </option>
                        ))}
                      </select>
                    ) : newColType === 'formula' ? (
                      <input
                        value={newColFormula}
                        onChange={(e) => setNewColFormula(e.target.value)}
                        placeholder='e.g. round({Est. Hours} * 60)'
                        className="w-full h-11 px-3.5 text-xs font-mono rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                      />
                    ) : newColType === 'rollup' ? (
                      <select
                        value={newColRollupAgg}
                        onChange={(e) => setNewColRollupAgg(e.target.value as RollupAggregation)}
                        className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none"
                      >
                        <option value="count">Aggregation: Count</option>
                        <option value="sum">Aggregation: Sum</option>
                        <option value="avg">Aggregation: Average</option>
                        <option value="list">Aggregation: List Titles</option>
                      </select>
                    ) : (
                      <input
                        value={newColOptions}
                        onChange={(e) => setNewColOptions(e.target.value)}
                        disabled={
                          newColType !== 'select' &&
                          newColType !== 'status' &&
                          newColType !== 'priority'
                        }
                        placeholder="Options (comma-separated)"
                        className="w-full h-11 px-3.5 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none disabled:opacity-50"
                      />
                    )}
                  </div>

                  {newColType === 'rollup' && (
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <select
                        value={newColRollupRel || relationColumns[0]?.id || ''}
                        onChange={(e) => setNewColRollupRel(e.target.value)}
                        className="w-full h-11 px-3.5 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none"
                      >
                        {relationColumns.length === 0 ? (
                          <option value="">Create a Relation column first</option>
                        ) : (
                          relationColumns.map((rc) => (
                            <option key={rc.id} value={rc.id}>
                              Relation: {rc.name}
                            </option>
                          ))
                        )}
                      </select>
                      <input
                        value={newColRollupTarget}
                        onChange={(e) => setNewColRollupTarget(e.target.value)}
                        placeholder="Target column id (or __title__)"
                        className="w-full h-11 px-3.5 text-xs font-mono rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none"
                      />
                    </div>
                  )}

                  {newColType === 'formula' && (
                    <p className="text-[11px] text-[#64748B]">
                      Reference columns with <code className="font-mono">{'{Column Name}'}</code>. Supports{' '}
                      <code className="font-mono">if(), round(), concat(), max(), min(), len(), +, -, *, /</code>.
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 w-full">
                    <button
                      type="button"
                      onClick={() => setShowAddCol(false)}
                      className="w-full h-11 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="w-full h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF]"
                    >
                      Add Property Column
                    </button>
                  </div>
                </form>
              )}

              {/* VIEW 1: TABLE VIEW (With Optional Row Grouping & Side-Peek Button) */}
              {viewMode === 'table' && (
                <div className="space-y-4">
                  {(groupedTableBuckets || [['', filteredRows]]).map(([groupLabel, rowsInGroup]) => (
                    <div
                      key={groupLabel || 'all'}
                      className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] overflow-hidden"
                    >
                      {groupLabel && (
                        <div className="px-4 py-2.5 bg-[#F8F9FA] dark:bg-[#13161B] border-b border-[#E2E8F0] dark:border-[#232832] flex items-center justify-between">
                          <span className={`text-xs font-bold ${statusTone(groupLabel)}`}>
                            {groupLabel}
                          </span>
                          <span className="text-xs font-mono text-[#64748B] tabular-nums">
                            {rowsInGroup.length}
                          </span>
                        </div>
                      )}
                      <div className="table-scroll-container">
                        <table className="folio-readable-table text-left text-xs">
                          <thead>
                            <tr className="bg-[#F8F9FA] dark:bg-[#13161B] border-b border-[#E2E8F0] dark:border-[#232832]">
                              <th className="px-3.5 py-3 font-semibold text-[#0F172A] dark:text-[#F1F5F9] min-w-[240px] whitespace-nowrap">
                                Name
                              </th>
                              {activeDb.columns.map((col) => (
                                <th
                                  key={col.id}
                                  className="px-3 py-3 font-semibold text-[#475569] dark:text-[#94A3B8] whitespace-nowrap group min-w-[130px]"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span>{col.name}</span>
                                    {activeDb.columns.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => onDeleteColumn(activeDb.id, col.id)}
                                        className="opacity-0 group-hover:opacity-100 text-[#64748B] hover:text-[#B91C1C] transition-opacity"
                                        title={`Remove ${col.name} column`}
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </th>
                              ))}
                              <th className="w-10 px-2 py-3" />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#232832]">
                            {rowsInGroup.map((row) => (
                              <tr
                                key={row.id}
                                className="group/row hover:bg-[#F8F9FA] dark:hover:bg-[#13161B]/60 transition-colors"
                              >
                                <td className="px-3.5 py-2">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-base shrink-0">{row.icon || '📄'}</span>
                                    <input
                                      value={row.title}
                                      onChange={(e) =>
                                        onUpdateRow(activeDb.id, row.id, { title: e.target.value })
                                      }
                                      className="flex-1 min-w-0 h-8 px-1.5 rounded-lg border border-transparent hover:border-[#E2E8F0] dark:hover:border-[#232832] focus:border-[#1D4ED8] bg-transparent focus:bg-white dark:focus:bg-[#0B0D10] font-semibold text-[#0F172A] dark:text-[#F1F5F9] outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setPeekRowId(row.id)}
                                      className="h-7 px-2 rounded-lg border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-[10px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:border-[#1D4ED8] opacity-90 sm:opacity-0 sm:group-hover/row:opacity-100 transition-opacity shrink-0"
                                      title="Open Row Side-Peek"
                                    >
                                      Open
                                    </button>
                                  </div>
                                </td>
                                {activeDb.columns.map((col) => (
                                  <td key={col.id} className="px-3 py-2 align-middle">
                                    {renderCell(row, col)}
                                  </td>
                                ))}
                                <td className="px-2 py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => onDeleteRow(activeDb.id, row.id)}
                                    className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEE2E2] dark:hover:bg-[#450A0A]"
                                    title="Delete row"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* VIEW 2: KANBAN BOARD VIEW */}
              {viewMode === 'board' && groupColumn && (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
                  {(groupColumn.options || ['Not Started', 'In Progress', 'Done']).map(
                    (stage, stageIdx, stageList) => {
                      const stageRows = filteredRows.filter(
                        (r) => (r.cells[groupColumn.id] || stageList[0]) === stage
                      );
                      return (
                        <div
                          key={stage}
                          className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] p-3 space-y-2.5"
                        >
                          <div className="flex items-center justify-between px-1">
                            <span className={`text-xs font-bold ${statusTone(stage)}`}>{stage}</span>
                            <span className="text-xs font-mono tabular-nums text-[#64748B]">
                              {stageRows.length}
                            </span>
                          </div>
                          <div className="space-y-2.5">
                            {stageRows.map((row) => (
                              <div
                                key={row.id}
                                className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] space-y-2.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setPeekRowId(row.id)}
                                    className="flex items-center gap-2 min-w-0 text-left hover:text-[#1D4ED8]"
                                  >
                                    <span className="text-base shrink-0">{row.icon || '📄'}</span>
                                    <span className="text-xs font-semibold leading-snug">
                                      {row.title}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteRow(activeDb.id, row.id)}
                                    className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] shrink-0"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#E2E8F0] dark:border-[#232832]">
                                  <button
                                    type="button"
                                    disabled={stageIdx === 0}
                                    onClick={() =>
                                      onUpdateCell(
                                        activeDb.id,
                                        row.id,
                                        groupColumn.id,
                                        stageList[stageIdx - 1]
                                      )
                                    }
                                    className="h-8 rounded-lg border border-[#E2E8F0] dark:border-[#232832] inline-flex items-center justify-center gap-1 text-[11px] font-medium disabled:opacity-30"
                                  >
                                    <ArrowLeft className="w-3 h-3" /> Back
                                  </button>
                                  <button
                                    type="button"
                                    disabled={stageIdx === stageList.length - 1}
                                    onClick={() =>
                                      onUpdateCell(
                                        activeDb.id,
                                        row.id,
                                        groupColumn.id,
                                        stageList[stageIdx + 1]
                                      )
                                    }
                                    className="h-8 rounded-lg border border-[#E2E8F0] dark:border-[#232832] inline-flex items-center justify-center gap-1 text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] disabled:opacity-30"
                                  >
                                    Advance <ArrowRight className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setNewRowStatus(stage);
                              setShowAddRow(true);
                            }}
                            className="w-full h-9 rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#333B48] text-xs font-medium text-[#64748B] hover:text-[#1D4ED8] hover:border-[#1D4ED8] inline-flex items-center justify-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" /> New in {stage}
                          </button>
                        </div>
                      );
                    }
                  )}
                </div>
              )}

              {/* VIEW 3: GALLERY VIEW */}
              {viewMode === 'gallery' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredRows.map((row) => {
                    const coverStyle =
                      getCoverStyle(row.cover || 'cobalt-grid', theme) || undefined;
                    return (
                      <div
                        key={row.id}
                        className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] overflow-hidden flex flex-col"
                      >
                        <div
                          style={coverStyle}
                          className="h-24 border-b border-[#E2E8F0] dark:border-[#232832] p-3 flex items-end justify-between"
                        >
                          <span className="w-10 h-10 rounded-xl bg-white/90 dark:bg-[#0B0D10]/90 border border-[#E2E8F0] dark:border-[#232832] flex items-center justify-center text-xl">
                            {row.icon || '📄'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPeekRowId(row.id)}
                            className="h-8 px-3 rounded-full bg-white/90 dark:bg-[#0B0D10]/90 border border-[#E2E8F0] dark:border-[#232832] text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA]"
                          >
                            Side Peek
                          </button>
                        </div>
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                              {row.title}
                            </h3>
                            <div className="mt-2.5 space-y-1.5 text-xs">
                              {activeDb.columns.slice(0, 4).map((col) => {
                                const v = resolveCellValue(row, col, activeDb, databases);
                                if (!v || col.type === 'checkbox') return null;
                                return (
                                  <div
                                    key={col.id}
                                    className="flex items-center justify-between gap-2"
                                  >
                                    <span className="text-[#64748B] truncate">{col.name}</span>
                                    <span className={`font-medium truncate tabular-nums ${statusTone(v)}`}>
                                      {v}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* VIEW 4: CALENDAR VIEW */}
              {viewMode === 'calendar' && (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] overflow-hidden">
                  <div className="px-4 py-3 bg-[#F8F9FA] dark:bg-[#13161B] border-b border-[#E2E8F0] dark:border-[#232832] flex items-center justify-between">
                    <span className="text-sm font-bold">
                      {calMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))
                        }
                        className="w-8 h-8 rounded-full border border-[#E2E8F0] dark:border-[#232832] inline-flex items-center justify-center hover:border-[#1D4ED8]"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))
                        }
                        className="w-8 h-8 rounded-full border border-[#E2E8F0] dark:border-[#232832] inline-flex items-center justify-center hover:border-[#1D4ED8]"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-7 border-b border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-[11px] font-semibold text-[#64748B]">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                      <div key={d} className="px-2 py-2 text-center">
                        {d}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 divide-x divide-y divide-[#E2E8F0] dark:divide-[#232832]">
                    {calendarDays.map((cell, idx) => {
                      const dayRows = cell.iso
                        ? filteredRows.filter((r) => {
                            const d = dateColumn
                              ? r.cells[dateColumn.id]
                              : new Date(r.createdAt).toISOString().slice(0, 10);
                            return d === cell.iso;
                          })
                        : [];
                      return (
                        <div key={idx} className="min-h-[84px] p-1.5 space-y-1">
                          {cell.day && (
                            <div className="text-[11px] font-mono text-[#64748B] px-1">
                              {cell.day}
                            </div>
                          )}
                          {dayRows.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => setPeekRowId(r.id)}
                              className="w-full text-left px-1.5 py-1 rounded-lg bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/20 text-[#1D4ED8] dark:text-[#60A5FA] text-[10px] font-semibold truncate hover:bg-[#1D4ED8]/20"
                            >
                              {r.icon || '📄'} {r.title}
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* VIEW 5: GANTT TIMELINE VIEW */}
              {viewMode === 'timeline' && (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Gantt Schedule Timeline
                    </span>
                    <span>Based on {dateColumn?.name || 'Created Date'} &amp; Estimated Effort</span>
                  </div>
                  <div className="space-y-2.5">
                    {filteredRows.map((row, idx) => {
                      const dateStr =
                        (dateColumn && row.cells[dateColumn.id]) ||
                        new Date(row.createdAt).toISOString().slice(0, 10);
                      const numCol = activeDb.columns.find((c) => c.type === 'number');
                      const span = Math.min(
                        70,
                        Math.max(18, (parseFloat(numCol ? row.cells[numCol.id] || '3' : '3') || 3) * 8)
                      );
                      const offset = Math.min(60, idx * 12);
                      return (
                        <div key={row.id} className="grid sm:grid-cols-[200px_1fr] gap-2 items-center">
                          <button
                            type="button"
                            onClick={() => setPeekRowId(row.id)}
                            className="text-left text-xs font-semibold truncate hover:text-[#1D4ED8]"
                          >
                            {row.icon || '📄'} {row.title}
                          </button>
                          <div className="relative h-9 rounded-xl bg-[#F8F9FA] dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832] overflow-hidden flex items-center px-2">
                            <button
                              type="button"
                              onClick={() => setPeekRowId(row.id)}
                              style={{ marginLeft: `${offset}%`, width: `${span}%` }}
                              className="h-6 px-2.5 rounded-lg bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-[11px] font-mono font-semibold truncate text-left"
                            >
                              {dateStr}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* VIEW 6: COMPACT LIST VIEW */}
              {viewMode === 'list' && (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] divide-y divide-[#E2E8F0] dark:divide-[#232832]">
                  {filteredRows.map((row) => (
                    <div
                      key={row.id}
                      onClick={() => setPeekRowId(row.id)}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F8F9FA] dark:hover:bg-[#13161B] cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-base">{row.icon || '📄'}</span>
                        <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                          {row.title}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                        {activeDb.columns.slice(0, 4).map((col) => {
                          const v = resolveCellValue(row, col, activeDb, databases);
                          if (!v || col.type === 'checkbox') return null;
                          return (
                            <span key={col.id} className={statusTone(v)}>
                              {v}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Footer Delete Custom Database Action */}
              {databases.length > 1 && (
                <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#232832] flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const remaining = databases.filter((d) => d.id !== activeDb.id);
                      onDeleteDatabase(activeDb.id);
                      if (remaining[0]) handleSelectDb(remaining[0]);
                    }}
                    className="h-10 px-4 rounded-xl border border-[#FEE2E2] dark:border-[#450A0A] text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEE2E2]/50 inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Database</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Floating Side-Peek Row Drawer (Portaled to document.body at z-[70] above all headers & docks) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {activeDb && peekRow && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setPeekRowId(null)}
                  className="fixed inset-0 z-[65] bg-black/25 dark:bg-black/45 backdrop-blur-[2px]"
                  aria-hidden="true"
                />
                <motion.aside
                  initial={{ opacity: 0, x: 40, scale: 0.98 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 32, scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  aria-label="Database Row Side-Peek"
                  className="fixed safe-side-drawer z-[70] w-[min(calc(100vw-1.5rem),460px)] rounded-3xl floating-capsule flex flex-col overflow-hidden text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  <div className="flex items-center justify-between px-4 h-13 border-b border-[#E2E8F0]/80 dark:border-[#232832]/80 shrink-0">
                    <span className="text-xs font-bold truncate">
                      {activeDb.icon} {activeDb.name} · Side Peek
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onCreateNoteFromRow(
                            peekRow.title,
                            `# ${peekRow.title}\n\n${peekRow.body || ''}\n`
                          );
                          setPeekRowId(null);
                        }}
                        className="h-8 px-3 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#1E40AF]"
                        title="Open as full Markdown note in vault"
                      >
                        <Maximize2 className="w-3 h-3" />
                        <span>Full Note</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPeekRowId(null)}
                        className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[#0F172A]/8 dark:hover:bg-white/10"
                        aria-label="Close side peek"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-5">
                    {/* Row Cover + Icon + Editable Title */}
                    <div
                      style={getCoverStyle(peekRow.cover || 'cobalt-grid', theme) || undefined}
                      className="h-24 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] p-3 flex items-end"
                    >
                      <span className="w-11 h-11 rounded-xl bg-white/90 dark:bg-[#0B0D10]/90 border border-[#E2E8F0] dark:border-[#232832] flex items-center justify-center text-2xl">
                        {peekRow.icon || '📄'}
                      </span>
                    </div>

                    <input
                      value={peekRow.title}
                      onChange={(e) =>
                        onUpdateRow(activeDb.id, peekRow.id, { title: e.target.value })
                      }
                      className="w-full font-display text-xl font-bold bg-transparent outline-none border-b border-transparent focus:border-[#1D4ED8] pb-1"
                    />

                    {/* All Properties Table (Editable + Live Formulas/Relations/Rollups) */}
                    <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white/80 dark:bg-[#0B0D10]/80 divide-y divide-[#E2E8F0] dark:divide-[#232832]">
                      {activeDb.columns.map((col) => (
                        <div
                          key={col.id}
                          className="grid grid-cols-[120px_1fr] items-center gap-2 px-3.5 py-2.5 text-xs"
                        >
                          <span className="font-medium text-[#64748B] truncate">{col.name}</span>
                          <div className="min-w-0">{renderCell(peekRow, col)}</div>
                        </div>
                      ))}
                    </div>

                    {/* Row Markdown Body Notes */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#64748B]">
                        Page Notes (Markdown)
                      </label>
                      <textarea
                        value={peekRow.body || ''}
                        onChange={(e) =>
                          onUpdateRow(activeDb.id, peekRow.id, { body: e.target.value })
                        }
                        rows={8}
                        placeholder="Write detailed notes, checklists, or equations for this database record..."
                        className="w-full p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs font-mono leading-relaxed outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  </div>
                </motion.aside>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
