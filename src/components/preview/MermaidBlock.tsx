import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, Download, Maximize2, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  copyTextSafely,
  registerBackHandler,
  sanitizeSvgMarkup,
  saveBlobFile,
} from '../../utils/nativeBridge';

type MermaidModule = typeof import('mermaid').default;
let mermaidPromise: Promise<MermaidModule> | null = null;
let mermaidRenderQueue: Promise<unknown> = Promise.resolve();

function loadMermaid(): Promise<MermaidModule> {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((m) => m.default);
  }
  return mermaidPromise;
}

interface MermaidBlockProps {
  code: string;
  theme: 'light' | 'dark';
}

export const MermaidBlock: React.FC<MermaidBlockProps> = React.memo(({ code, theme }) => {
  const uniqueId = useId().replace(/:/g, '');
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number }>({
    active: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });

  useEffect(() => {
    let cancelled = false;
    const job = async () => {
      if (cancelled) return;
      try {
        const mermaid = await loadMermaid();
        if (cancelled) return;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          suppressErrorRendering: true,
          theme: theme === 'dark' ? 'dark' : 'neutral',
          fontFamily: 'DM Sans, system-ui, sans-serif',
          themeVariables:
            theme === 'dark'
              ? {
                  background: '#13161B',
                  primaryColor: '#1A1F27',
                  primaryTextColor: '#F1F5F9',
                  primaryBorderColor: '#3B82F6',
                  lineColor: '#64748B',
                  secondaryColor: '#13161B',
                  tertiaryColor: '#0B0D10',
                }
              : {
                  background: '#F8F9FA',
                  primaryColor: '#FFFFFF',
                  primaryTextColor: '#0F172A',
                  primaryBorderColor: '#1D4ED8',
                  lineColor: '#64748B',
                  secondaryColor: '#F1F5F9',
                  tertiaryColor: '#FFFFFF',
                },
        });
        const renderId = `mmd-${uniqueId}-${Date.now()}`;
        const result = await mermaid.render(renderId, code.trim());
        if (!cancelled) {
          setSvg(sanitizeSvgMarkup(result.svg));
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Diagram syntax error');
        }
      }
    };
    mermaidRenderQueue = mermaidRenderQueue.then(job, job);
    return () => {
      cancelled = true;
    };
  }, [code, theme, uniqueId]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    const unregBack = registerBackHandler(() => {
      setExpanded(false);
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unregBack();
    };
  }, [expanded]);

  const handleCopy = async () => {
    const ok = await copyTextSafely(code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleDownloadSvg = () => {
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    void saveBlobFile(blob, 'diagram.svg');
  };

  const resetModalView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <>
      <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#232832] text-xs text-[#475569] dark:text-[#94A3B8]">
          <span className="font-mono font-medium">mermaid</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCopy}
              className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#E2E8F0]/60 dark:hover:bg-[#232832] text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
              title={copied ? 'Copied' : 'Copy diagram code'}
              aria-label="Copy diagram code"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#E2E8F0]/60 dark:hover:bg-[#232832] text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
              title="Download SVG"
              aria-label="Download SVG"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                resetModalView();
                setExpanded(true);
              }}
              className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#E2E8F0]/60 dark:hover:bg-[#232832] text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
              title="Expand interactive diagram"
              aria-label="Expand diagram"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <div className="p-4 overflow-x-auto">
          {error ? (
            <div className="text-xs font-mono text-[#B91C1C] dark:text-[#F87171] p-2">
              Diagram syntax warning: {error}
            </div>
          ) : svg ? (
            <div
              className="mermaid-container"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : (
            <div className="h-24 flex items-center justify-center text-xs text-[#475569] dark:text-[#94A3B8]">
              Rendering diagram...
            </div>
          )}
        </div>
      </div>

      {expanded && (
        <div className="fixed inset-0 z-50 bg-black/70 flex flex-col">
          <div className="flex items-center justify-between px-4 pb-3 pt-[calc(0.75rem+var(--sat))] bg-white dark:bg-[#13161B] border-b border-[#E2E8F0] dark:border-[#232832]">
            <span className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Diagram Inspector (Drag to pan)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.2).toFixed(2)))}
                className="w-9 h-9 inline-flex items-center justify-center rounded-full border border-[#E2E8F0] dark:border-[#232832] hover:bg-[#F8F9FA] dark:hover:bg-[#1A1F27] transition-colors"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums w-12 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2)))}
                className="w-9 h-9 inline-flex items-center justify-center rounded-full border border-[#E2E8F0] dark:border-[#232832] hover:bg-[#F8F9FA] dark:hover:bg-[#1A1F27] transition-colors"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={resetModalView}
                className="w-9 h-9 inline-flex items-center justify-center rounded-full border border-[#E2E8F0] dark:border-[#232832] hover:bg-[#F8F9FA] dark:hover:bg-[#1A1F27] transition-colors"
                aria-label="Reset view"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-[#0F172A] dark:bg-[#F1F5F9] text-white dark:text-[#0F172A] transition-colors"
                aria-label="Close inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div
            className="flex-1 bg-white dark:bg-[#0B0D10] overflow-hidden cursor-grab active:cursor-grabbing flex items-center justify-center touch-none pb-safe"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              dragRef.current = {
                active: true,
                sx: e.clientX,
                sy: e.clientY,
                ox: pan.x,
                oy: pan.y,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              setPan({
                x: dragRef.current.ox + (e.clientX - dragRef.current.sx),
                y: dragRef.current.oy + (e.clientY - dragRef.current.sy),
              });
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            onPointerCancel={() => {
              dragRef.current.active = false;
            }}
            onPointerLeave={() => {
              dragRef.current.active = false;
            }}
          >
            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className="p-8 mermaid-container select-none"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          </div>
        </div>
      )}
    </>
  );
});
