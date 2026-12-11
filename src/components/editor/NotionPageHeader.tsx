import React, { useState } from 'react';
import {
  ChevronRight,
  Copy,
  FilePlus,
  FileText,
  Image as ImageIcon,
  Lock,
  Maximize2,
  Minimize2,
  Plus,
  Smile,
  Star,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { COVER_PRESETS, PAGE_ICON_PRESETS } from '../../data/notionData';
import type {
  PageProperty,
  PagePropertyType,
  VaultFile,
  VaultFolder,
} from '../../types/vault';
import { stripExtension } from '../../utils/autoDetect';
import { CustomCheckbox } from '../ui/FormControls';

interface NotionPageHeaderProps {
  file: VaultFile;
  folder?: VaultFolder | null;
  allFiles?: VaultFile[];
  theme: 'light' | 'dark';
  onUpdateMeta: (
    patch: Partial<Pick<VaultFile, 'icon' | 'cover' | 'locked' | 'fullWidth'>>
  ) => void;
  onAddProperty: (prop: Omit<PageProperty, 'id'>) => void;
  onUpdateProperty: (propId: string, patch: Partial<PageProperty>) => void;
  onDeleteProperty: (propId: string) => void;
  onToggleStar: () => void;
  onDuplicate: () => void;
  onFolderClick?: () => void;
  onSelectFile?: (fileId: string) => void;
  onCreateSubPage?: (parentFileId: string, name?: string) => void;
}

export function getCoverStyle(
  coverId: string | undefined,
  theme: 'light' | 'dark'
): React.CSSProperties | null {
  if (!coverId) return null;
  const preset = COVER_PRESETS.find((p) => p.id === coverId);
  if (!preset) return null;
  const bg = theme === 'dark' ? preset.darkBg : preset.lightBg;
  const ink = theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  if (preset.pattern === 'dots') {
    return {
      backgroundColor: bg,
      backgroundImage: `radial-gradient(${ink} 1.25px, transparent 1.25px)`,
      backgroundSize: '18px 18px',
    };
  }
  if (preset.pattern === 'grid') {
    return {
      backgroundColor: bg,
      backgroundImage: `linear-gradient(${ink} 1px, transparent 1px), linear-gradient(90deg, ${ink} 1px, transparent 1px)`,
      backgroundSize: '24px 24px',
    };
  }
  if (preset.pattern === 'lines') {
    return {
      backgroundColor: bg,
      backgroundImage: `repeating-linear-gradient(0deg, transparent, transparent 21px, ${ink} 22px)`,
    };
  }
  return { backgroundColor: bg };
}

export const NotionPageHeader: React.FC<NotionPageHeaderProps> = ({
  file,
  folder,
  allFiles = [],
  theme,
  onUpdateMeta,
  onAddProperty,
  onUpdateProperty,
  onDeleteProperty,
  onToggleStar,
  onDuplicate,
  onFolderClick,
  onSelectFile,
  onCreateSubPage,
}) => {
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [showAddProp, setShowAddProp] = useState(false);
  const [propName, setPropName] = useState('');
  const [propType, setPropType] = useState<PagePropertyType>('text');
  const [propValue, setPropValue] = useState('');

  const coverStyle = getCoverStyle(file.cover, theme);
  const properties = file.properties || [];

  // Build infinite parent breadcrumb chain
  const ancestors: VaultFile[] = [];
  let curParentId = file.parentId || null;
  const seen = new Set<string>([file.id]);
  while (curParentId && !seen.has(curParentId)) {
    seen.add(curParentId);
    const found = allFiles.find((f) => f.id === curParentId);
    if (!found) break;
    ancestors.unshift(found);
    curParentId = found.parentId || null;
  }

  const childSubPages = allFiles.filter((f) => f.parentId === file.id);

  const handleAddPropertySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!propName.trim()) return;
    onAddProperty({
      name: propName.trim(),
      type: propType,
      value:
        propType === 'checkbox'
          ? 'false'
          : propType === 'status'
          ? propValue.trim() || 'In Progress'
          : propValue.trim(),
    });
    setPropName('');
    setPropValue('');
    setShowAddProp(false);
  };

  return (
    <div className="mb-2.5 space-y-2">
      {/* Cover Banner */}
      {coverStyle && (
        <div
          style={coverStyle}
          className="relative h-28 sm:h-36 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] overflow-hidden group"
        >
          {!file.locked && (
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-95 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => {
                  setShowCoverPicker((v) => !v);
                  setShowIconPicker(false);
                }}
                className="h-9 px-3 rounded-full bg-white/90 dark:bg-[#0B0D10]/90 border border-[#CBD5E1] dark:border-[#333B48] text-[11px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#1D4ED8] transition-colors"
              >
                Change cover
              </button>
              <button
                type="button"
                onClick={() => onUpdateMeta({ cover: undefined })}
                className="w-9 h-9 rounded-full bg-white/90 dark:bg-[#0B0D10]/90 border border-[#CBD5E1] dark:border-[#333B48] inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] transition-colors"
                title="Remove cover"
                aria-label="Remove cover"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Breadcrumbs + Quick Notion Page Controls (Single crisp row — icons always anchored right) */}
      <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
        <div className="flex items-center gap-1 flex-1 min-w-0 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={onFolderClick}
            className="shrink-0 hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors"
          >
            Vault
          </button>
          {folder && (
            <>
              <ChevronRight className="w-3 h-3 shrink-0 opacity-60" />
              <button
                type="button"
                onClick={onFolderClick}
                className="truncate max-w-[96px] sm:max-w-[140px] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors"
              >
                {folder.name}
              </button>
            </>
          )}
          {ancestors.map((anc) => (
            <React.Fragment key={anc.id}>
              <ChevronRight className="w-3 h-3 shrink-0 opacity-60" />
              <button
                type="button"
                onClick={() => onSelectFile?.(anc.id)}
                className="truncate max-w-[96px] sm:max-w-[140px] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors"
              >
                {anc.icon ? `${anc.icon} ` : ''}
                {stripExtension(anc.name)}
              </button>
            </React.Fragment>
          ))}
          <ChevronRight className="w-3 h-3 shrink-0 opacity-60" />
          <span className="truncate font-medium text-[#0F172A] dark:text-[#F1F5F9]">
            {file.icon ? `${file.icon} ` : ''}
            {stripExtension(file.name)}
          </span>
        </div>

        {/* Notion Page Action Strip — Compact Bordered Capsule Anchored Right (Mobile shows only usable controls) */}
        <div className="flex items-center gap-0.5 p-0.5 rounded-full border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 700, damping: 40 }}
            onClick={onToggleStar}
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-full inline-flex items-center justify-center hover:bg-white dark:hover:bg-[#1A1F27] transition-colors"
            title={file.starred ? 'Remove from Favorites' : 'Add to Favorites'}
            aria-label="Toggle favorite"
          >
            <motion.span
              key={file.starred ? 'starred' : 'unstarred'}
              initial={file.starred ? { scale: 0.75 } : false}
              animate={file.starred ? { scale: [1, 1.35, 1] } : { scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 22 }}
              className="inline-flex items-center justify-center"
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  file.starred
                    ? 'fill-[#B45309] text-[#B45309] dark:fill-[#F59E0B] dark:text-[#F59E0B]'
                    : 'text-[#64748B]'
                }`}
              />
            </motion.span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 700, damping: 40 }}
            onClick={() => onUpdateMeta({ fullWidth: !file.fullWidth })}
            className="hidden md:inline-flex w-7 h-7 rounded-full items-center justify-center hover:bg-white dark:hover:bg-[#1A1F27] text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors"
            title={file.fullWidth ? 'Standard page width' : 'Full-width Notion page'}
            aria-label="Toggle full width"
          >
            {file.fullWidth ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 700, damping: 40 }}
            onClick={() => onUpdateMeta({ locked: !file.locked })}
            className={`w-8 h-8 sm:w-7 sm:h-7 rounded-full inline-flex items-center justify-center transition-colors ${
              file.locked
                ? 'bg-[#B45309]/12 text-[#B45309] dark:text-[#F59E0B]'
                : 'hover:bg-white dark:hover:bg-[#1A1F27] text-[#64748B]'
            }`}
            title={file.locked ? 'Unlock page for editing' : 'Lock page (read-only protection)'}
            aria-label="Toggle page lock"
          >
            {file.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 700, damping: 40 }}
            onClick={onDuplicate}
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-full inline-flex items-center justify-center hover:bg-white dark:hover:bg-[#1A1F27] text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors"
            title="Duplicate page"
            aria-label="Duplicate page"
          >
            <Copy className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </div>

      {/* Notion Page Icon + Balanced Full-Width Mobile Quick Action Strip */}
      {(() => {
        const quickActions: Array<{
          key: string;
          label: string;
          shortLabel: string;
          icon: React.ElementType;
          onClick: () => void;
          accent?: boolean;
        }> = [];
        if (!file.icon) {
          quickActions.push({
            key: 'icon',
            label: 'Add icon',
            shortLabel: 'Icon',
            icon: Smile,
            onClick: () => {
              setShowIconPicker((v) => !v);
              setShowCoverPicker(false);
            },
          });
        }
        if (!file.cover) {
          quickActions.push({
            key: 'cover',
            label: 'Add cover',
            shortLabel: 'Cover',
            icon: ImageIcon,
            onClick: () => {
              setShowCoverPicker((v) => !v);
              setShowIconPicker(false);
            },
          });
        }
        quickActions.push({
          key: 'prop',
          label: 'Add property',
          shortLabel: 'Property',
          icon: Plus,
          onClick: () => setShowAddProp((v) => !v),
        });
        if (onCreateSubPage) {
          quickActions.push({
            key: 'subpage',
            label: 'Add sub-page',
            shortLabel: 'Sub-page',
            icon: FilePlus,
            onClick: () => onCreateSubPage(file.id),
            accent: true,
          });
        }

        return (
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
            {file.icon && (
              <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowIconPicker((v) => !v);
                    setShowCoverPicker(false);
                  }}
                  className="text-3xl sm:text-4xl leading-none p-1 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] transition-colors"
                  title="Change page icon"
                >
                  {file.icon}
                </button>
                {file.locked && (
                  <span className="sm:hidden inline-flex items-center gap-1 px-2.5 h-7 rounded-full border border-[#F59E0B]/40 bg-[#FEF3C7] dark:bg-[#342510] text-[11px] font-semibold text-[#92400E] dark:text-[#FCD34D]">
                    <Lock className="w-3 h-3" />
                    Locked
                  </span>
                )}
              </div>
            )}

            <div className="w-full sm:w-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap text-[11px] sm:text-xs">
              {quickActions.map((act) => (
                <button
                  key={act.key}
                  type="button"
                  onClick={act.onClick}
                  className={`h-7 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#232832] sm:border-transparent bg-[#F8F9FA] dark:bg-[#13161B] sm:bg-transparent inline-flex items-center justify-center gap-1.5 font-medium transition-colors whitespace-nowrap shrink-0 ${
                    act.accent
                      ? 'text-[#1D4ED8] dark:text-[#60A5FA] hover:border-[#1D4ED8] sm:hover:bg-[#F1F5F9] dark:sm:hover:bg-[#1A1F27]'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:border-[#CBD5E1] dark:hover:border-[#333B48] sm:hover:bg-[#F1F5F9] dark:sm:hover:bg-[#1A1F27]'
                  }`}
                >
                  <act.icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">{act.shortLabel}</span>
                  <span className="hidden sm:inline">{act.label}</span>
                </button>
              ))}
              {file.locked && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[#B45309] dark:text-[#F59E0B] ml-1">
                  <Lock className="w-3 h-3" />
                  Page Locked
                </span>
              )}
            </div>
          </div>
        );
      })()}

      {/* Icon Picker Popover */}
      <AnimatePresence>
        {showIconPicker && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
            className="p-3.5 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2.5"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              <span>Choose Page Icon</span>
              <div className="flex items-center gap-2">
                {file.icon && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateMeta({ icon: undefined });
                      setShowIconPicker(false);
                    }}
                    className="text-[11px] text-[#B91C1C] hover:underline"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowIconPicker(false)}
                  className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#232832]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-10 gap-1">
              {PAGE_ICON_PRESETS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => {
                    onUpdateMeta({ icon: ic });
                    setShowIconPicker(false);
                  }}
                  className={`h-9 rounded-xl text-lg flex items-center justify-center transition-colors ${
                    file.icon === ic
                      ? 'bg-[#1D4ED8]/15 ring-1 ring-[#1D4ED8]'
                      : 'hover:bg-white dark:hover:bg-[#1A1F27]'
                  }`}
                >
                  {ic}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cover Preset Picker */}
      <AnimatePresence>
        {showCoverPicker && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
            className="p-3.5 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2.5"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              <span>Select Architectural Cover</span>
              <button
                type="button"
                onClick={() => setShowCoverPicker(false)}
                className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#232832]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {COVER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onUpdateMeta({ cover: preset.id });
                    setShowCoverPicker(false);
                  }}
                  className={`p-2 rounded-xl border text-left transition-colors ${
                    file.cover === preset.id
                      ? 'border-[#1D4ED8] dark:border-[#3B82F6] bg-white dark:bg-[#0B0D10]'
                      : 'border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] hover:border-[#94A3B8]'
                  }`}
                >
                  <div
                    style={getCoverStyle(preset.id, theme) || undefined}
                    className="h-10 rounded-lg border border-black/5 dark:border-white/5 mb-1.5"
                  />
                  <div className="text-[11px] font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">
                    {preset.label}
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Notion Page Properties Table */}
      {(properties.length > 0 || showAddProp) && (
        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
          {properties.length > 0 && (
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#232832]">
              {properties.map((prop) => (
                <div
                  key={prop.id}
                  className="grid grid-cols-[120px_1fr_auto] sm:grid-cols-[150px_1fr_auto] items-center gap-2 px-3.5 py-2 text-xs"
                >
                  <span className="font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
                    {prop.name}
                  </span>
                  <div className="min-w-0">
                    {prop.type === 'checkbox' ? (
                      <CustomCheckbox
                        checked={prop.value === 'true'}
                        onChange={(checked) =>
                          onUpdateProperty(prop.id, { value: checked ? 'true' : 'false' })
                        }
                        label={prop.value === 'true' ? 'Checked' : 'Unchecked'}
                      />
                    ) : prop.type === 'status' ? (
                      <select
                        value={prop.value}
                        onChange={(e) => onUpdateProperty(prop.id, { value: e.target.value })}
                        className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] outline-none focus:border-[#1D4ED8]"
                      >
                        <option value="Not Started">Not Started</option>
                        <option value="In Progress">In Progress</option>
                        <option value="In Review">In Review</option>
                        <option value="Done">Done</option>
                      </select>
                    ) : prop.type === 'date' ? (
                      <input
                        type="date"
                        value={prop.value}
                        onChange={(e) => onUpdateProperty(prop.id, { value: e.target.value })}
                        className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs font-mono text-[#0F172A] dark:text-[#F1F5F9] outline-none focus:border-[#1D4ED8]"
                      />
                    ) : (
                      <input
                        type={prop.type === 'number' ? 'number' : 'text'}
                        value={prop.value}
                        onChange={(e) => onUpdateProperty(prop.id, { value: e.target.value })}
                        placeholder="Empty"
                        className="w-full h-8 px-2.5 rounded-lg border border-transparent hover:border-[#CBD5E1] dark:hover:border-[#333B48] focus:border-[#1D4ED8] bg-transparent focus:bg-white dark:focus:bg-[#0B0D10] text-xs text-[#0F172A] dark:text-[#F1F5F9] outline-none"
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteProperty(prop.id)}
                    className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEE2E2] dark:hover:bg-[#450A0A] transition-colors"
                    title="Delete property"
                    aria-label={`Delete ${prop.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {showAddProp && (
            <form
              onSubmit={handleAddPropertySubmit}
              className="p-3.5 border-t border-[#E2E8F0] dark:border-[#232832] space-y-2.5 bg-white dark:bg-[#0B0D10]"
            >
              <div className="grid sm:grid-cols-3 gap-2.5">
                <input
                  required
                  value={propName}
                  onChange={(e) => setPropName(e.target.value)}
                  placeholder="Property name (e.g. Priority)"
                  className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs outline-none focus:border-[#1D4ED8]"
                />
                <select
                  value={propType}
                  onChange={(e) => setPropType(e.target.value as PagePropertyType)}
                  className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs outline-none focus:border-[#1D4ED8]"
                >
                  <option value="text">Text</option>
                  <option value="status">Status</option>
                  <option value="select">Select / Tag</option>
                  <option value="date">Date</option>
                  <option value="number">Number</option>
                  <option value="checkbox">Checkbox</option>
                  <option value="url">URL</option>
                </select>
                <input
                  value={propValue}
                  onChange={(e) => setPropValue(e.target.value)}
                  placeholder={propType === 'date' ? 'YYYY-MM-DD' : 'Initial value'}
                  disabled={propType === 'checkbox'}
                  className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] text-xs outline-none focus:border-[#1D4ED8] disabled:opacity-50"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => setShowAddProp(false)}
                  className="w-full h-11 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors"
                >
                  Add Property
                </button>
              </div>
            </form>
          )}
        </div>
      )}
      {/* Nested Child Sub-Pages Strip */}
      {childSubPages.length > 0 && (
        <div className="p-3 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B]">
            <span>Sub-Pages ({childSubPages.length})</span>
            {onCreateSubPage && (
              <button
                type="button"
                onClick={() => onCreateSubPage(file.id)}
                className="text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> New Sub-Page
              </button>
            )}
          </div>
          <div className="grid sm:grid-cols-2 gap-1.5">
            {childSubPages.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => onSelectFile?.(child.id)}
                className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] hover:border-[#1D4ED8] text-left text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2 transition-colors"
              >
                {child.icon ? (
                  <span className="text-sm shrink-0">{child.icon}</span>
                ) : (
                  <FileText className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
                )}
                <span className="truncate">{stripExtension(child.name)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
