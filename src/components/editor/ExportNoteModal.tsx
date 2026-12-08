import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Check,
  Code2,
  FileDown,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { FileAnalytics, MediaAsset, ReaderPrefs, VaultFile } from '../../types/vault';
import { stripExtension } from '../../utils/autoDetect';
import {
  exportElementAsHtml,
  exportElementAsPdf,
  exportNoteBundleZip,
  exportRawMarkdown,
  type ExportPaperSize,
  type ExportThemeMode,
} from '../../utils/exportEngine';
import { MarkdownPreview } from '../preview/MarkdownPreview';
import { MacToggleRow } from '../ui/FormControls';

interface ExportNoteModalProps {
  open: boolean;
  file: VaultFile;
  allFiles: VaultFile[];
  mediaAssets: Record<string, MediaAsset>;
  analytics: FileAnalytics;
  readerPrefs: ReaderPrefs;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

export const ExportNoteModal: React.FC<ExportNoteModalProps> = ({
  open,
  file,
  allFiles,
  mediaAssets,
  analytics,
  readerPrefs,
  onClose,
  onShowToast,
}) => {
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [paperSize, setPaperSize] = useState<ExportPaperSize>('A4');
  const [exportTheme, setExportTheme] = useState<ExportThemeMode>('light');
  const [includeHeader, setIncludeHeader] = useState(true);
  const [busyAction, setBusyAction] = useState<'pdf' | 'html' | 'md' | 'zip' | null>(null);
  const [doneAction, setDoneAction] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const docTitle =
    (typeof analytics.frontmatter.title === 'string' && analytics.frontmatter.title.trim()) ||
    stripExtension(file.name);

  const docSubtitle = [
    typeof analytics.frontmatter.course === 'string' ? analytics.frontmatter.course : null,
    `${analytics.wordCount} words`,
    analytics.mathCount > 0 ? `${analytics.mathCount} math` : null,
    analytics.diagramCount > 0 ? `${analytics.diagramCount} diagrams` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const markDone = (key: string, toastMsg: string) => {
    setDoneAction(key);
    onShowToast(toastMsg);
    window.setTimeout(() => setDoneAction((prev) => (prev === key ? null : prev)), 2000);
  };

  const handleExportPdf = async () => {
    setBusyAction('pdf');
    try {
      // Ensure preview & Mermaid SVGs are rendered in crisp Light Paper mode for PDF readability
      if (exportTheme !== 'light') {
        setExportTheme('light');
        await new Promise((r) => window.setTimeout(r, 260));
      }
      const el = previewContainerRef.current;
      if (!el) return;
      await exportElementAsPdf(el, {
        title: docTitle,
        subtitle: docSubtitle,
        paperSize,
        theme: 'light',
        includeHeader,
      });
      markDone('pdf', 'Light Mode Vector PDF ready — select "Save as PDF"');
    } catch {
      onShowToast('Unable to open print frame — try Download HTML instead');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportHtml = async () => {
    const el = previewContainerRef.current;
    if (!el) return;
    setBusyAction('html');
    try {
      const res = await exportElementAsHtml(el, file.name, {
        title: docTitle,
        subtitle: docSubtitle,
        paperSize,
        theme: exportTheme,
        includeHeader,
      });
      markDone(
        'html',
        res.method === 'native' && res.path
          ? `Saved to ${res.path}`
          : `Exported ${stripExtension(file.name)}.html`
      );
    } catch {
      onShowToast('Failed to export offline HTML');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportMd = async () => {
    setBusyAction('md');
    try {
      const res = await exportRawMarkdown(file);
      markDone(
        'md',
        res.method === 'native' && res.path ? `Saved to ${res.path}` : `Exported ${file.name}`
      );
    } catch {
      onShowToast(`Failed to export ${file.name}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportBundle = async () => {
    setBusyAction('zip');
    try {
      const res = await exportNoteBundleZip(file, previewContainerRef.current, mediaAssets, {
        title: docTitle,
        subtitle: docSubtitle,
        paperSize,
        theme: exportTheme,
        includeHeader,
      });
      markDone(
        'zip',
        res.method === 'native' && res.path
          ? `Saved bundle to ${res.path}`
          : `Exported ${stripExtension(file.name)}-bundle.zip`
      );
    } catch {
      onShowToast('Failed to export note bundle ZIP');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center safe-inset-modal"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[calc(100dvh-2rem-var(--sat)-var(--sab))] rounded-3xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 h-13 border-b border-[#E2E8F0] dark:border-[#232832] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Printer className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                    Export Note &amp; Vector PDF
                  </h2>
                  <p className="text-[11px] text-[#64748B] truncate">
                    {file.name} · Renders KaTeX math, Mermaid SVGs, plots, syntax code, tables &amp; images
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]"
                aria-label="Close export modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Responsive Split: Scrollable on mobile so preview stays readable, side-by-side on desktop */}
            <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
              {/* Controls Sidebar */}
              <div className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] p-4 space-y-4 lg:overflow-y-auto shrink-0">
                {/* Paper Size — Full-width Equal-Ratio Toggle */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    Page Size
                  </div>
                  <div className="w-full grid grid-cols-2 p-1 rounded-xl bg-white dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832] gap-1">
                    {(['A4', 'letter'] as ExportPaperSize[]).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setPaperSize(size)}
                        className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
                          paperSize === size
                            ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                            : 'text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        {size === 'A4' ? 'A4 (ISO)' : 'US Letter'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Export Theme — Full-width Equal-Ratio Toggle */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    Preview &amp; HTML Theme (PDF Always Light)
                  </div>
                  <div className="w-full grid grid-cols-2 p-1 rounded-xl bg-white dark:bg-[#13161B] border border-[#E2E8F0] dark:border-[#232832] gap-1">
                    <button
                      type="button"
                      onClick={() => setExportTheme('light')}
                      className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
                        exportTheme === 'light'
                          ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                          : 'text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      Light Paper
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportTheme('dark')}
                      className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
                        exportTheme === 'dark'
                          ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                          : 'text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      Dark HTML
                    </button>
                  </div>
                </div>

                <div className="px-3 py-1 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B]">
                  <MacToggleRow
                    label="Title & Metadata Header"
                    checked={includeHeader}
                    onChange={setIncludeHeader}
                    size="sm"
                    compact
                  />
                </div>

                {/* Primary & Secondary Export Actions */}
                <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-[#232832]">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleExportPdf()}
                    className="w-full h-11 px-4 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    {doneAction === 'pdf' ? (
                      <Check className="w-4 h-4 shrink-0" />
                    ) : (
                      <Printer className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {busyAction === 'pdf'
                        ? 'Preparing Vector PDF...'
                        : 'Export Vector PDF (Print / Save)'}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-2.5 w-full">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleExportHtml()}
                      className="w-full h-11 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] hover:border-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-w-0"
                    >
                      {doneAction === 'html' ? (
                        <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                      ) : (
                        <Code2 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                      )}
                      <span className="truncate">Offline HTML</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleExportMd()}
                      className="w-full h-11 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] hover:border-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-w-0"
                    >
                      {doneAction === 'md' ? (
                        <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-[#475569] dark:text-[#94A3B8] shrink-0" />
                      )}
                      <span className="truncate">Raw .md</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleExportBundle()}
                    className="w-full h-11 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] hover:border-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {doneAction === 'zip' ? (
                      <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                    ) : (
                      <Archive className="w-3.5 h-3.5 text-[#475569] dark:text-[#94A3B8] shrink-0" />
                    )}
                    <span className="truncate">Note + HTML + Images Bundle (.zip)</span>
                  </button>
                </div>

                <div className="p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] text-[11px] text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5 mb-1">
                    <FileDown className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
                    <span>Android &amp; Desktop PDF Tip</span>
                  </div>
                  Tap <strong>Export Vector PDF</strong> and select <strong>Save as PDF</strong> in
                  the system print sheet for crisp selectable text, vector math equations, Mermaid
                  diagrams, and high-res images across pages.
                </div>
              </div>

              {/* Right: Live Paper-Framed Rendered Document Preview (Isolated with .light-scope for Light Paper) */}
              <div className="flex-1 min-h-0 overflow-y-auto bg-[#E2E8F0]/60 dark:bg-[#080A0D] p-4 sm:p-6">
                <div
                  className={`mx-auto rounded-2xl border shadow-sm overflow-hidden transition-colors ${
                    paperSize === 'A4' ? 'max-w-[794px]' : 'max-w-[816px]'
                  } ${
                    exportTheme === 'dark'
                      ? 'dark bg-[#0B0D10] text-[#F1F5F9] border-[#232832]'
                      : 'light-scope bg-white text-[#0F172A] border-[#CBD5E1]'
                  }`}
                >
                  {includeHeader && (
                    <div
                      className={`px-6 sm:px-8 pt-6 pb-3 border-b flex flex-wrap items-baseline justify-between gap-2 text-xs ${
                        exportTheme === 'dark'
                          ? 'border-[#232832] text-[#F1F5F9]'
                          : 'border-[#E2E8F0] text-[#0F172A]'
                      }`}
                    >
                      <span className="font-bold">{docTitle}</span>
                      <span className="text-[#64748B] font-mono text-[11px]">
                        {docSubtitle || 'FolioMD Document'}
                      </span>
                    </div>
                  )}

                  <div ref={previewContainerRef} className="px-2 sm:px-4 py-2">
                    <MarkdownPreview
                      file={file}
                      allFiles={allFiles}
                      mediaAssets={mediaAssets}
                      analytics={analytics}
                      theme={exportTheme}
                      readerPrefs={{ ...readerPrefs, maxWidth: 'wide' }}
                      embedded
                      onWikilinkClick={() => {}}
                      onTagClick={() => {}}
                      onToggleTask={() => {}}
                    />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
