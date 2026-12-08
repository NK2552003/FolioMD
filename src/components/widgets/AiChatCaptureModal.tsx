import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ClipboardPaste,
  FilePlus,
  FileUp,
  ListPlus,
  MessageSquareText,
  Smartphone,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { DetectedAiAppName, DetectedAiChat } from '../../types/vault';
import { detectAndParseAiChat } from '../../utils/aiChatDetector';
import { extractSharedMarkdownUrl } from '../../utils/remoteMarkdownFetcher';

const SAMPLE_AI_CHATS: Array<{ app: DetectedAiAppName; raw: string; url: string }> = [
  {
    app: 'Gemini',
    url: '',
    raw: `You: Explain the time complexity of the Cooley-Tukey FFT algorithm compared to naive DFT and include the recurrence relation.

Gemini: The naive Discrete Fourier Transform (DFT) computes $N$ outputs, each requiring $N$ complex multiplications, yielding $O(N^2)$ time complexity.

The Cooley-Tukey Fast Fourier Transform (FFT) splits an input of size $N = 2^k$ into even and odd indexed subproblems of size $N/2$:

$$T(N) = 2T(N/2) + O(N) \\implies T(N) = O(N \\log N)$$

Key advantages for signal processing:
- Reduces $10^6$-point DFT from $10^{12}$ operations to roughly $2 \\times 10^7$
- Exploits symmetry of roots of unity $\\omega_N^k = e^{-2\\pi i k / N}$`,
  },
  {
    app: 'ChatGPT',
    url: '',
    raw: `You said: What are the 5 invariants of a Red-Black Tree and why do they guarantee O(log n) height?

ChatGPT said: Every Red-Black Tree maintains 5 structural invariants:
1. Every node is either Red or Black.
2. The root is always Black.
3. All NIL leaf pointers are Black.
4. No Red node can have a Red child (no two consecutive Reds).
5. Every simple path from a node to any descendant NIL leaf contains the same number of Black nodes (black-height $bh(x)$).

Because no path can have consecutive Red nodes, the longest path is at most $2 \\cdot bh(root)$, bounding total tree height by $h \\le 2 \\log_2(n + 1)$.`,
  },
  {
    app: 'Claude',
    url: '',
    raw: `Human: Contrast frequentist confidence intervals with Bayesian credible intervals in one clear summary.

Claude: A 95% frequentist confidence interval means that if you repeated the sampling procedure infinitely many times, 95% of the constructed intervals would contain the fixed true parameter $\\theta$.

A 95% Bayesian credible interval treats $\\theta$ as a random variable with posterior distribution $P(\\theta \\mid D) \\propto P(D \\mid \\theta) P(\\theta)$, directly meaning there is a 95% probability that $\\theta$ lies inside the interval given the observed data $D$.`,
  },
];

interface AiChatSuggestionBannerProps {
  chat: DetectedAiChat | null;
  activeFileName?: string;
  onSaveNote: (chat: DetectedAiChat) => void;
  onAppend: (chat: DetectedAiChat) => void;
  onReview: (chat: DetectedAiChat) => void;
  onDismiss: () => void;
}

export const AiChatSuggestionBanner: React.FC<AiChatSuggestionBannerProps> = ({
  chat,
  activeFileName,
  onSaveNote,
  onAppend,
  onReview,
  onDismiss,
}) => {
  return (
    <AnimatePresence>
      {chat && (
        <motion.div
          initial={{ opacity: 0, y: -18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -14, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          className="fixed safe-top-toast left-1/2 -translate-x-1/2 z-50 w-[min(calc(100%-2rem),520px)] rounded-2xl floating-capsule p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#3B82F6] flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5 flex-wrap">
                  <span>{chat.app} Chat Detected</span>
                  <span className="text-[#64748B] font-normal">
                    · {chat.turns.filter((t) => t.role === 'input').length} prompt,{' '}
                    {chat.turns.filter((t) => t.role === 'output').length} output
                  </span>
                </div>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] truncate mt-0.5">
                  {chat.suggestedTitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] text-[#64748B] shrink-0 transition-colors"
              aria-label="Dismiss AI chat suggestion"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className={`mt-3.5 grid gap-2 w-full ${
              activeFileName ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            <button
              type="button"
              onClick={() => onSaveNote(chat)}
              className="w-full h-11 px-2.5 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#1E40AF] transition-colors min-w-0"
            >
              <FilePlus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Save Note</span>
            </button>
            {activeFileName && (
              <button
                type="button"
                onClick={() => onAppend(chat)}
                className="w-full h-11 px-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#0B0D10] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center justify-center gap-1.5 hover:border-[#1D4ED8] transition-colors min-w-0"
              >
                <ListPlus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Append</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onReview(chat)}
              className="w-full h-11 px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:border-[#1D4ED8] inline-flex items-center justify-center transition-colors min-w-0"
            >
              <span className="truncate">Review</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface AiChatCaptureModalProps {
  open: boolean;
  initialChat?: DetectedAiChat | null;
  activeFileName?: string;
  onClose: () => void;
  onSaveAsNote: (chat: DetectedAiChat, customTitle: string, course: string) => void;
  onAppendToActive: (chat: DetectedAiChat) => void;
  onImportRemoteMarkdownUrl?: (url: string) => Promise<boolean>;
}

export const AiChatCaptureModal: React.FC<AiChatCaptureModalProps> = ({
  open,
  initialChat,
  activeFileName,
  onClose,
  onSaveAsNote,
  onAppendToActive,
  onImportRemoteMarkdownUrl,
}) => {
  const [rawInput, setRawInput] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [titleEditedManually, setTitleEditedManually] = useState(false);
  const [course, setCourse] = useState('AI Research');
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [fetchingMdUrl, setFetchingMdUrl] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const detectedMdLink = useMemo(
    () => extractSharedMarkdownUrl(rawInput, sourceUrl || undefined),
    [rawInput, sourceUrl]
  );

  useEffect(() => {
    if (open && initialChat) {
      setRawInput(initialChat.rawText);
      setSourceUrl(initialChat.sourceUrl || '');
      setCustomTitle(initialChat.suggestedTitle);
      setTitleEditedManually(false);
      setScanMsg(`Auto-detected conversation from ${initialChat.app}`);
    } else if (open && !initialChat) {
      setRawInput('');
      setSourceUrl('');
      setCustomTitle('');
      setTitleEditedManually(false);
      setScanMsg(null);
    }
  }, [open, initialChat]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const parsedChat = useMemo(() => {
    if (!rawInput.trim()) return null;
    return detectAndParseAiChat(rawInput, customTitle || undefined, sourceUrl || undefined, true);
  }, [rawInput, customTitle, sourceUrl]);

  useEffect(() => {
    if (parsedChat && !titleEditedManually && !customTitle) {
      setCustomTitle(parsedChat.suggestedTitle);
    }
  }, [parsedChat, titleEditedManually, customTitle]);

  const handleScanClipboard = async () => {
    setScanMsg(null);
    if (!navigator.clipboard?.readText) {
      setScanMsg('Clipboard access unavailable here — paste directly below.');
      return;
    }
    try {
      const clipText = await navigator.clipboard.readText();
      if (!clipText.trim()) {
        setScanMsg('Clipboard is empty. Copy a chat from Gemini, ChatGPT, or Claude first.');
        return;
      }
      const detected = detectAndParseAiChat(clipText, undefined, undefined, false);
      setRawInput(clipText);
      if (detected) {
        setCustomTitle(detected.suggestedTitle);
        setScanMsg(`Detected ${detected.app} conversation (${detected.turns.length} turns).`);
      } else {
        const forced = detectAndParseAiChat(clipText, undefined, undefined, true);
        if (forced) setCustomTitle(forced.suggestedTitle);
        setScanMsg('Loaded clipboard text — ready to save as structured Input/Output note.');
      }
    } catch {
      setScanMsg('Clipboard read blocked by browser — paste manually into the box below.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      setRawInput(text);
      setCustomTitle(f.name.replace(/\.[^.]+$/, ''));
      setScanMsg(`Loaded ${f.name}`);
    } catch {
      setScanMsg('Could not read file.');
    }
    e.target.value = '';
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center safe-inset-modal"
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[calc(100dvh-2rem-var(--sat)-var(--sab))] flex flex-col rounded-3xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0] dark:border-[#232832] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 text-[#1D4ED8] dark:text-[#3B82F6] flex items-center justify-center">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    AI Chat Capture
                  </h2>
                  <p className="text-[11px] text-[#64748B]">
                    Auto-detects ChatGPT, Gemini, Claude, Perplexity, DeepSeek, Copilot & Grok
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] inline-flex items-center justify-center text-[#64748B]"
                aria-label="Close AI Chat Capture"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Quick Capture Controls — Equal 50/50 Primary Row + 33/33/33 Sample Row */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={() => void handleScanClipboard()}
                    className="w-full h-11 px-3 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#1E40AF] transition-colors min-w-0"
                  >
                    <ClipboardPaste className="w-4 h-4 shrink-0" />
                    <span className="truncate">Scan Clipboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-11 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#0B0D10] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center justify-center gap-2 hover:border-[#1D4ED8] transition-colors min-w-0"
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    <span className="truncate">Import JSON / TXT</span>
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,text/plain,text/markdown,.json,.txt,.md"
                  className="hidden"
                  onChange={(e) => void handleImportFile(e)}
                />

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[#64748B]">
                    Try Sample AI Thread
                  </div>
                  <div className="w-full grid grid-cols-3 p-1 gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10]">
                    {SAMPLE_AI_CHATS.map((s) => (
                      <button
                        key={s.app}
                        type="button"
                        onClick={() => {
                          setRawInput(s.raw);
                          setSourceUrl(s.url);
                          setCustomTitle('');
                          setTitleEditedManually(false);
                          setScanMsg(`Loaded sample ${s.app} thread`);
                        }}
                        className="w-full h-9 px-2 rounded-lg text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:bg-white dark:hover:bg-[#13161B] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors truncate"
                      >
                        {s.app}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {scanMsg && (
                <div className="px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] text-xs text-[#1D4ED8] dark:text-[#60A5FA] flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{scanMsg}</span>
                </div>
              )}

              {/* Raw Chat Paste Box */}
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5">
                  Shared or Copied AI Conversation (or Remote .md URL)
                </label>
                <textarea
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  rows={6}
                  placeholder="Paste any conversation from Gemini, ChatGPT, Claude, Perplexity, or DeepSeek — or a GitHub/raw .md link to import its actual Markdown content..."
                  className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] text-xs font-mono leading-relaxed text-[#0F172A] dark:text-[#E2E8F0] focus:outline-none focus:border-[#1D4ED8] resize-y"
                />
              </div>

              {detectedMdLink && onImportRemoteMarkdownUrl && (
                <div className="p-3.5 rounded-2xl border border-[#1D4ED8]/30 bg-[#1D4ED8]/5 dark:bg-[#3B82F6]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                      Markdown File Link Detected: {detectedMdLink.fileName}
                    </div>
                    <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] break-all [overflow-wrap:anywhere]">
                      Fetch the full Markdown document content instead of saving the URL as text.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={fetchingMdUrl}
                    onClick={async () => {
                      setFetchingMdUrl(true);
                      const ok = await onImportRemoteMarkdownUrl(detectedMdLink.originalUrl);
                      setFetchingMdUrl(false);
                      if (ok) {
                        setRawInput('');
                        setCustomTitle('');
                        onClose();
                      }
                    }}
                    className="h-9 px-3.5 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] disabled:opacity-50 shrink-0 transition-colors"
                  >
                    {fetchingMdUrl ? 'Fetching...' : `Import ${detectedMdLink.fileName}`}
                  </button>
                </div>
              )}

              {/* Parsed Preview & Metadata */}
              {parsedChat && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#64748B] mb-1.5">
                        Suggested Note Title ({parsedChat.app})
                      </label>
                      <input
                        type="text"
                        value={customTitle}
                        onChange={(e) => {
                          setTitleEditedManually(true);
                          setCustomTitle(e.target.value);
                        }}
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#64748B] mb-1.5">
                        Course / Tag
                      </label>
                      <input
                        type="text"
                        value={course}
                        onChange={(e) => setCourse(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] text-xs text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  </div>

                  {/* Structured Input / Output Turn Preview */}
                  <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] p-3.5 space-y-2.5 max-h-48 overflow-y-auto">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                      <span className="inline-flex items-center gap-1.5">
                        <MessageSquareText className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
                        Parsed Structure · {parsedChat.app}
                      </span>
                      <span className="font-mono tabular-nums">{parsedChat.turns.length} blocks</span>
                    </div>
                    {parsedChat.turns.map((turn, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border text-xs ${
                          turn.role === 'input'
                            ? 'border-[#1D4ED8]/30 bg-white dark:bg-[#13161B]'
                            : 'border-[#E2E8F0] dark:border-[#232832] bg-white/70 dark:bg-[#13161B]/60'
                        }`}
                      >
                        <div className="text-[10px] font-mono font-semibold mb-1 text-[#1D4ED8] dark:text-[#60A5FA]">
                          {turn.role === 'input' ? 'INPUT PROMPT' : `${parsedChat.app.toUpperCase()} OUTPUT`}
                        </div>
                        <p className="text-[#0F172A] dark:text-[#E2E8F0] line-clamp-3 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                          {turn.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Android Share Sheet Guide */}
              <div className="p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] flex items-start gap-2.5 text-xs text-[#475569] dark:text-[#94A3B8]">
                <Smartphone className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Android Share Target Active:
                  </span>{' '}
                  Once FolioMD is installed, tap <strong>Share</strong> inside Gemini, ChatGPT,
                  Claude, or Perplexity on Android and pick <strong>FolioMD</strong> — a save
                  suggestion banner pops up instantly with parsed Input & Output blocks.
                </div>
              </div>
            </div>

            {/* Footer — Exact 33/33/33 (3 buttons) or 50/50 (2 buttons) Full-Width Grid */}
            <div
              className={`grid gap-2.5 px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#0B0D10] shrink-0 ${
                activeFileName ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              <button
                type="button"
                onClick={onClose}
                className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#13161B] text-xs font-semibold text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] inline-flex items-center justify-center transition-colors min-w-0"
              >
                <span className="truncate">Cancel</span>
              </button>
              {activeFileName && (
                <button
                  type="button"
                  disabled={!parsedChat}
                  onClick={() => {
                    if (!parsedChat) return;
                    onAppendToActive(parsedChat);
                    setRawInput('');
                    setCustomTitle('');
                    onClose();
                  }}
                  className="w-full h-11 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#13161B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 hover:border-[#1D4ED8] transition-colors min-w-0"
                >
                  <FileUp className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Append</span>
                </button>
              )}
              <button
                type="button"
                disabled={!parsedChat}
                onClick={() => {
                  if (!parsedChat) return;
                  onSaveAsNote(parsedChat, customTitle || parsedChat.suggestedTitle, course || 'AI Research');
                  setRawInput('');
                  setCustomTitle('');
                  onClose();
                }}
                className="w-full h-11 px-3 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 hover:bg-[#1E40AF] transition-colors min-w-0"
              >
                <FilePlus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Save Note</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
