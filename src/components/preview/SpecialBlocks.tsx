import React, { useMemo, useState } from 'react';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import csharp from 'highlight.js/lib/languages/csharp';
import css from 'highlight.js/lib/languages/css';
import dart from 'highlight.js/lib/languages/dart';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import go from 'highlight.js/lib/languages/go';
import ini from 'highlight.js/lib/languages/ini';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import kotlin from 'highlight.js/lib/languages/kotlin';
import latex from 'highlight.js/lib/languages/latex';
import makefile from 'highlight.js/lib/languages/makefile';
import markdown from 'highlight.js/lib/languages/markdown';
import php from 'highlight.js/lib/languages/php';
import plaintext from 'highlight.js/lib/languages/plaintext';
import python from 'highlight.js/lib/languages/python';
import ruby from 'highlight.js/lib/languages/ruby';
import rust from 'highlight.js/lib/languages/rust';
import scss from 'highlight.js/lib/languages/scss';
import sql from 'highlight.js/lib/languages/sql';
import swift from 'highlight.js/lib/languages/swift';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';
import { Check, ChevronDown, ChevronRight, Copy, Eye, EyeOff, FileText, Folder, RotateCw } from 'lucide-react';
import { copyTextSafely } from '../../utils/nativeBridge';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sh', bash);
hljs.registerLanguage('shell', bash);
hljs.registerLanguage('c', c);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('csharp', csharp);
hljs.registerLanguage('cs', csharp);
hljs.registerLanguage('css', css);
hljs.registerLanguage('dart', dart);
hljs.registerLanguage('dockerfile', dockerfile);
hljs.registerLanguage('go', go);
hljs.registerLanguage('ini', ini);
hljs.registerLanguage('toml', ini);
hljs.registerLanguage('java', java);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('js', javascript);
hljs.registerLanguage('jsx', javascript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('kotlin', kotlin);
hljs.registerLanguage('kt', kotlin);
hljs.registerLanguage('latex', latex);
hljs.registerLanguage('tex', latex);
hljs.registerLanguage('makefile', makefile);
hljs.registerLanguage('markdown', markdown);
hljs.registerLanguage('md', markdown);
hljs.registerLanguage('php', php);
hljs.registerLanguage('plaintext', plaintext);
hljs.registerLanguage('text', plaintext);
hljs.registerLanguage('python', python);
hljs.registerLanguage('py', python);
hljs.registerLanguage('ruby', ruby);
hljs.registerLanguage('rust', rust);
hljs.registerLanguage('rs', rust);
hljs.registerLanguage('scss', scss);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('swift', swift);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('ts', typescript);
hljs.registerLanguage('tsx', typescript);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('yml', yaml);

export const CodeBlock: React.FC<{
  code: string;
  language: string;
  showLineNumbers?: boolean;
}> = React.memo(({ code, language, showLineNumbers = true }) => {
  const [copied, setCopied] = useState(false);

  const { highlighted, detectedLang } = useMemo(() => {
    const cleanLang = language.trim().toLowerCase();
    try {
      if (cleanLang && hljs.getLanguage(cleanLang)) {
        const res = hljs.highlight(code, { language: cleanLang });
        return { highlighted: res.value, detectedLang: cleanLang };
      }
      const auto = hljs.highlightAuto(code);
      return { highlighted: auto.value, detectedLang: cleanLang || auto.language || 'text' };
    } catch {
      return {
        highlighted: code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
        detectedLang: cleanLang || 'text',
      };
    }
  }, [code, language]);

  const lines = useMemo(() => code.split('\n'), [code]);

  const handleCopy = async () => {
    const ok = await copyTextSafely(code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#232832] text-xs text-[#475569] dark:text-[#94A3B8]">
        <span className="font-mono font-medium">{detectedLang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#E2E8F0]/60 dark:hover:bg-[#232832] text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
          title={copied ? 'Copied' : 'Copy code'}
          aria-label="Copy code"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
      <div className="overflow-x-auto no-scrollbar p-3.5 text-[13px] leading-6 font-mono flex">
        {showLineNumbers && (
          <div className="select-none pr-4 text-right text-[#94A3B8] dark:text-[#475569] tabular-nums shrink-0 border-r border-[#E2E8F0] dark:border-[#232832] mr-4">
            {lines.map((_, idx) => (
              <div key={idx}>{idx + 1}</div>
            ))}
          </div>
        )}
        <pre className="m-0 flex-1 overflow-visible">
          <code className="hljs" dangerouslySetInnerHTML={{ __html: highlighted }} />
        </pre>
      </div>
    </div>
  );
});

export const HtmlSandboxBlock: React.FC<{ code: string }> = React.memo(({ code }) => {
  const [showSource, setShowSource] = useState(false);

  const srcDoc = useMemo(
    () =>
      `<!doctype html><html><head><meta charset="utf-8" /><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; script-src 'unsafe-inline'; form-action 'none';" /><style>body{margin:0;padding:12px;font-family:system-ui,sans-serif;}</style></head><body>${code}</body></html>`,
    [code]
  );

  return (
    <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#232832] text-xs text-[#475569] dark:text-[#94A3B8]">
        <span className="font-mono font-medium">html-preview · isolated sandbox</span>
        <button
          type="button"
          onClick={() => setShowSource((v) => !v)}
          className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#E2E8F0]/60 dark:hover:bg-[#232832] text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
          title={showSource ? 'Show Live Preview' : 'Show HTML Source'}
          aria-label={showSource ? 'Show preview' : 'Show source'}
        >
          {showSource ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        </button>
      </div>
      {showSource ? (
        <pre className="p-3.5 text-xs font-mono overflow-x-auto no-scrollbar text-[#0F172A] dark:text-[#E2E8F0]">{code}</pre>
      ) : (
        <iframe
          title="HTML Preview Sandbox"
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={srcDoc}
          className="w-full min-h-[110px] bg-white border-0 block"
        />
      )}
    </div>
  );
});

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

export const CsvTableBlock: React.FC<{ code: string }> = React.memo(({ code }) => {
  const rows = useMemo(() => {
    return code
      .trim()
      .split(/\r?\n/)
      .filter((r) => r.trim().length > 0)
      .map(parseCsvLine);
  }, [code]);

  if (rows.length === 0) return null;
  const [header, ...body] = rows;

  return (
    <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] overflow-hidden">
      <div className="px-4 py-2.5 bg-[#F8F9FA] dark:bg-[#13161B] border-b border-[#E2E8F0] dark:border-[#232832] text-xs font-mono text-[#475569] dark:text-[#94A3B8] flex items-center justify-between">
        <span>csv · auto-table</span>
        <span className="tabular-nums">{body.length} rows</span>
      </div>
      <div className="table-scroll-container">
        <table className="folio-readable-table text-left border-collapse text-sm">
          <thead>
            <tr className="bg-[#F8F9FA] dark:bg-[#13161B] border-b border-[#E2E8F0] dark:border-[#232832]">
              {header.map((h, i) => (
                <th
                  key={i}
                  className="px-4 py-2.5 font-semibold text-xs text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((r, ri) => (
              <tr
                key={ri}
                className="border-b last:border-b-0 border-[#E2E8F0] dark:border-[#232832] hover:bg-[#F8F9FA] dark:hover:bg-[#13161B]"
              >
                {header.map((_, ci) => (
                  <td
                    key={ci}
                    className="px-4 py-2.5 text-[#0F172A] dark:text-[#E2E8F0] tabular-nums"
                  >
                    {r[ci] ?? ''}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});

interface TreeItem {
  name: string;
  isDir: boolean;
  depth: number;
}

export const DirectoryTreeBlock: React.FC<{ code: string }> = React.memo(({ code }) => {
  const [collapsedDirs, setCollapsedDirs] = useState<Record<number, boolean>>({});

  const items = useMemo<TreeItem[]>(() => {
    return code
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .map((line) => {
        const cleaned = line.replace(/[├└│─]/g, ' ');
        const leadingSpaces = cleaned.search(/\S/);
        const depth = Math.max(0, Math.floor(leadingSpaces / 2));
        const name = line.replace(/^[\s├└│─]+/, '').trim();
        const isDir = name.endsWith('/');
        return { name: isDir ? name.slice(0, -1) : name, isDir, depth };
      });
  }, [code]);

  const visibleItems = useMemo(() => {
    const out: Array<TreeItem & { index: number }> = [];
    let hiddenBelowDepth: number | null = null;
    items.forEach((item, idx) => {
      if (hiddenBelowDepth !== null) {
        if (item.depth > hiddenBelowDepth) return;
        hiddenBelowDepth = null;
      }
      out.push({ ...item, index: idx });
      if (item.isDir && collapsedDirs[idx]) {
        hiddenBelowDepth = item.depth;
      }
    });
    return out;
  }, [items, collapsedDirs]);

  return (
    <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
      <div className="px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#232832] text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
        tree · interactive hierarchy
      </div>
      <div className="p-3 font-mono text-xs space-y-0.5">
        {visibleItems.map((item) => (
          <div
            key={item.index}
            style={{ paddingLeft: `${item.depth * 16}px` }}
            onClick={() => {
              if (item.isDir) {
                setCollapsedDirs((prev) => ({ ...prev, [item.index]: !prev[item.index] }));
              }
            }}
            className={`flex items-center gap-1.5 py-1.5 px-2.5 rounded-lg ${
              item.isDir
                ? 'cursor-pointer hover:bg-[#E2E8F0]/60 dark:hover:bg-[#232832] text-[#0F172A] dark:text-[#F1F5F9] font-medium'
                : 'text-[#475569] dark:text-[#CBD5E1]'
            }`}
          >
            {item.isDir ? (
              <>
                {collapsedDirs[item.index] ? (
                  <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
                )}
                <Folder className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
              </>
            ) : (
              <>
                <span className="w-3.5" />
                <FileText className="w-3.5 h-3.5 text-[#64748B]" />
              </>
            )}
            <span>{item.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
});

export const InlineFlashcardBlock: React.FC<{ code: string }> = React.memo(({ code }) => {
  const [flipped, setFlipped] = useState(false);
  const match = code.trim().match(/^Q:\s*([\s\S]*?)\nA:\s*([\s\S]*)$/i);
  const front = match ? match[1].trim() : code.trim();
  const back = match ? match[2].trim() : 'Add an "A:" line to complete this flashcard.';

  return (
    <div
      onClick={() => setFlipped((f) => !f)}
      className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] p-4 cursor-pointer hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] transition-colors"
    >
      <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#94A3B8] mb-2">
        <span className="font-mono font-medium">
          {flipped ? 'Flashcard · Answer' : 'Flashcard · Question'}
        </span>
        <span className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#3B82F6]">
          <RotateCw className="w-3 h-3" />
          Tap to flip
        </span>
      </div>
      <div className="text-sm leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] font-medium">
        {flipped ? back : front}
      </div>
    </div>
  );
});
