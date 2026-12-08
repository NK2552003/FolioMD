import React, { useEffect, useMemo, useState } from 'react';
import { History, Plus, RotateCcw, X } from 'lucide-react';
import type { NoteVersion, VaultFile } from '../../types/vault';
import { registerBackHandler } from '../../utils/nativeBridge';

interface VersionHistoryModalProps {
  open: boolean;
  file: VaultFile;
  versions: NoteVersion[];
  onClose: () => void;
  onCreateSnapshot: (label?: string) => void;
  onRestoreVersion: (versionId: string) => void;
}

function computeSimpleDiff(oldText: string, newText: string) {
  const oldLines = oldText.split(/\r?\n/);
  const newLines = newText.split(/\r?\n/);
  const maxLen = Math.max(oldLines.length, newLines.length);
  const rows: Array<{ type: 'same' | 'add' | 'del'; text: string }> = [];

  for (let i = 0; i < maxLen; i++) {
    const a = oldLines[i];
    const b = newLines[i];
    if (a === b && a !== undefined) {
      rows.push({ type: 'same', text: a });
    } else {
      if (a !== undefined) rows.push({ type: 'del', text: a });
      if (b !== undefined) rows.push({ type: 'add', text: b });
    }
  }
  return rows;
}

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  open,
  file,
  versions,
  onClose,
  onCreateSnapshot,
  onRestoreVersion,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(versions[0]?.id || null);
  const [label, setLabel] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelectedId(versions[0]?.id || null);
    setLabel('');
  }, [open, file.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const unreg = registerBackHandler(() => {
      onClose();
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unreg();
    };
  }, [open, onClose]);

  const selectedVersion = useMemo(
    () => versions.find((v) => v.id === selectedId) || versions[0] || null,
    [versions, selectedId]
  );

  const diffRows = useMemo(
    () => (selectedVersion ? computeSimpleDiff(selectedVersion.content, file.content) : []),
    [selectedVersion, file.content]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center safe-inset-modal"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl h-[calc(100dvh-2rem-var(--sat)-var(--sab))] max-h-[85dvh] rounded-3xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#232832]">
          <div className="flex items-center gap-2 min-w-0">
            <History className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
            <span className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
              Version History · {file.name}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#64748B]"
            aria-label="Close version history"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Snapshot Creator */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCreateSnapshot(label);
            setLabel('');
          }}
          className="px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] flex flex-col sm:flex-row sm:items-center gap-2"
        >
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Snapshot label (e.g. Before Midterm Edits)..."
            className="w-full sm:flex-1 h-11 px-3.5 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] outline-none focus:border-[#1D4ED8]"
          />
          <button
            type="submit"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold shrink-0 hover:bg-[#1E40AF] transition-colors"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Save Snapshot</span>
          </button>
        </form>

        {/* Split Body */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Revision List */}
          <div className="md:w-72 border-b md:border-b-0 md:border-r border-[#E2E8F0] dark:border-[#232832] overflow-y-auto p-2 space-y-1 bg-[#F8F9FA] dark:bg-[#13161B] shrink-0 max-h-48 md:max-h-none">
            {versions.length === 0 ? (
              <div className="p-4 text-xs text-[#64748B]">
                No snapshots yet. Save your first snapshot above.
              </div>
            ) : (
              versions.map((v) => {
                const active = selectedVersion?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedId(v.id)}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors ${
                      active
                        ? 'border-[#1D4ED8] dark:border-[#3B82F6] bg-white dark:bg-[#0B0D10]'
                        : 'border-transparent hover:bg-white dark:hover:bg-[#0B0D10]'
                    }`}
                  >
                    <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                      {v.label}
                    </div>
                    <div className="text-[11px] font-mono text-[#64748B] mt-0.5 tabular-nums">
                      {new Date(v.timestamp).toLocaleString()} · {v.wordCount}w
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Diff Viewer */}
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-[#0B0D10]">
            {selectedVersion ? (
              <>
                <div className="px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#232832] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="text-[#475569] dark:text-[#94A3B8]">
                    Comparing <strong>{selectedVersion.label}</strong> vs Current Draft
                  </span>
                  <button
                    type="button"
                    disabled={file.locked}
                    onClick={() => {
                      if (file.locked) return;
                      onRestoreVersion(selectedVersion.id);
                      onClose();
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 h-11 sm:h-10 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white font-semibold hover:bg-[#1E40AF] transition-colors shrink-0 disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{file.locked ? 'Note Locked' : 'Restore This Version'}</span>
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-3 font-mono text-xs leading-6">
                  {diffRows.map((row, idx) => (
                    <div
                      key={idx}
                      className={`px-2 whitespace-pre-wrap break-words ${
                        row.type === 'add'
                          ? 'bg-[#DCFCE7] dark:bg-[#052E16] text-[#166534] dark:text-[#86EFAC]'
                          : row.type === 'del'
                          ? 'bg-[#FEE2E2] dark:bg-[#450A0A] text-[#991B1B] dark:text-[#FCA5A5]'
                          : 'text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      <span className="select-none inline-block w-4 opacity-70">
                        {row.type === 'add' ? '+' : row.type === 'del' ? '-' : ' '}
                      </span>
                      {row.text || ' '}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-[#64748B]">
                Select or create a version snapshot to inspect line-by-line changes.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
