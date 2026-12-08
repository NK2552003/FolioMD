import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Calendar,
  Database,
  Download,
  FilePlus,
  FileText,
  GraduationCap,
  Moon,
  Network,
  Printer,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppSection, VaultFile } from '../../types/vault';
import { stripExtension } from '../../utils/autoDetect';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  files: VaultFile[];
  theme: 'light' | 'dark';
  onSelectFile: (fileId: string) => void;
  onCreateFile: (name: string) => void;
  onNavigate: (section: AppSection) => void;
  onToggleTheme: () => void;
  onExportZip: () => void;
  onOpenExportNote?: () => void;
  onOpenAiCapture?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  files,
  theme,
  onSelectFile,
  onCreateFile,
  onNavigate,
  onToggleTheme,
  onExportZip,
  onOpenExportNote,
  onOpenAiCapture,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const actions = useMemo(
    () => [
      {
        id: 'act-new',
        label: query.trim() ? `Create new note "${query.trim()}.md"` : 'Create new Markdown note',
        icon: FilePlus,
        run: () => {
          onCreateFile(query.trim() || `Study Note ${new Date().toISOString().slice(0, 10)}`);
          onNavigate('editor');
          onClose();
        },
      },
      {
        id: 'act-ai-capture',
        label: 'Capture AI App Chat (ChatGPT, Gemini, Claude, Perplexity)',
        icon: Bot,
        run: () => {
          onOpenAiCapture?.();
          onClose();
        },
      },
      {
        id: 'act-database',
        label: 'Open Workspace Databases (Table, Kanban Board & Gallery)',
        icon: Database,
        run: () => {
          onNavigate('database');
          onClose();
        },
      },
      {
        id: 'act-graph',
        label: 'Open Interactive Knowledge Graph',
        icon: Network,
        run: () => {
          onNavigate('graph');
          onClose();
        },
      },
      {
        id: 'act-timeline',
        label: 'Open Study Timeline & Deadlines',
        icon: Calendar,
        run: () => {
          onNavigate('timeline');
          onClose();
        },
      },
      {
        id: 'act-study',
        label: 'Open Student Toolkit (Flashcards, Pomodoro, Citations, GPA)',
        icon: GraduationCap,
        run: () => {
          onNavigate('study');
          onClose();
        },
      },
      {
        id: 'act-theme',
        label: theme === 'dark' ? 'Switch to Crisp Ink & Paper Light Mode' : 'Switch to Deep Ink Dark Mode',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'act-export-pdf',
        label: 'Export Active Note as Vector PDF, Offline HTML, or Markdown',
        icon: Printer,
        run: () => {
          onOpenExportNote?.();
          onClose();
        },
      },
      {
        id: 'act-export',
        label: 'Export Complete Vault as ZIP Archive',
        icon: Download,
        run: () => {
          onExportZip();
          onClose();
        },
      },
    ],
    [query, theme, onCreateFile, onNavigate, onToggleTheme, onExportZip, onOpenExportNote, onOpenAiCapture, onClose]
  );

  const matchingFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files
      .filter((f) => !q || f.name.toLowerCase().includes(q) || f.content.toLowerCase().includes(q))
      .slice(0, 8);
  }, [files, query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-[12vh] px-3 sm:px-5"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="w-full max-w-xl rounded-3xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
        <div className="flex items-center gap-3 px-4 h-12 border-b border-[#E2E8F0] dark:border-[#232832]">
          <Search className="w-4 h-4 text-[#64748B] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && matchingFiles.length > 0 && !query.startsWith('>')) {
                onSelectFile(matchingFiles[0].id);
                onNavigate('editor');
                onClose();
              }
            }}
            placeholder="Jump to note, search content, or run a command..."
            className="flex-1 bg-transparent text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#64748B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2.5 space-y-3">
          {matchingFiles.length > 0 && (
            <div>
              <div className="px-3 py-1 text-[11px] font-semibold text-[#64748B]">
                Vault Files
              </div>
              {matchingFiles.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onSelectFile(f.id);
                    onNavigate('editor');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-sm text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                    <span className="truncate">{stripExtension(f.name)}</span>
                  </span>
                  <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                    .{f.extension}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="px-3 py-1 text-[11px] font-semibold text-[#64748B]">
              Commands
            </div>
            {actions.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={act.run}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-sm text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
              >
                <act.icon className="w-4 h-4 text-[#475569] dark:text-[#94A3B8] shrink-0" />
                <span>{act.label}</span>
              </button>
            ))}
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
