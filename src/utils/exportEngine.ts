import type { MediaAsset, VaultFile } from '../types/vault';
import { stripExtension } from './autoDetect';
import { getNativePlugin, isNativeAndroid, sanitizeZipEntryPath, saveBlobFile } from './nativeBridge';

export type ExportPaperSize = 'A4' | 'letter';
export type ExportThemeMode = 'light' | 'dark';

export interface ExportDocumentOptions {
  title: string;
  paperSize: ExportPaperSize;
  theme: ExportThemeMode;
  includeHeader?: boolean;
  subtitle?: string;
}

/**
 * Collects all accessible stylesheets (Tailwind v4, KaTeX, Highlight.js, custom typography)
 * plus any external font/CSS <link> tags from document.head so standalone HTML and
 * hidden-iframe PDF prints render identically to the live preview.
 */
function collectStylesAndLinks(): { inlineCss: string; headLinks: string } {
  let inlineCss = '';
  const headLinks: string[] = [];

  if (typeof document === 'undefined') {
    return { inlineCss, headLinks: '' };
  }

  // Preserve Google Fonts / bundled stylesheet links (resolved to absolute URLs for iframe srcdoc)
  document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
    const href = (link as HTMLLinkElement).href;
    if (href) {
      headLinks.push(`<link rel="stylesheet" href="${escapeAttr(href)}" />`);
    }
  });

  // Extract inline / accessible CSS rules (includes KaTeX, Tailwind utilities, Highlight.js tokens)
  Array.from(document.styleSheets).forEach((sheet) => {
    try {
      const rules = sheet.cssRules;
      if (!rules) return;
      for (let i = 0; i < rules.length; i++) {
        inlineCss += rules[i].cssText + '\n';
      }
    } catch {
      // Cross-origin stylesheet (e.g. Google Fonts) is already preserved via headLinks above
    }
  });

  return { inlineCss, headLinks: headLinks.join('\n') };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Clones the live rendered MarkdownPreview DOM and strips interactive-only buttons
 * (like Copy Code / Expand Image overlays) while converting checkboxes to clean print state.
 */
function prepareCleanExportHtml(sourceEl: HTMLElement): string {
  const clone = sourceEl.cloneNode(true) as HTMLElement;

  // Remove interactive toolbar/copy/lightbox chrome that shouldn't appear in printed PDFs
  clone.querySelectorAll('[data-no-export="true"]').forEach((el) => el.remove());

  // Strip code-block copy buttons & image maximize buttons inside figures/code blocks
  clone.querySelectorAll('button').forEach((btn) => {
    const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
    const title = (btn.getAttribute('title') || '').toLowerCase();
    const text = (btn.textContent || '').trim().toLowerCase();
    if (
      aria.includes('copy') ||
      aria.includes('expand') ||
      aria.includes('zoom') ||
      title.includes('copy') ||
      text === 'copy' ||
      text === 'copied'
    ) {
      btn.remove();
    }
  });

  // Preserve checked state on task list checkboxes in serialized HTML
  clone.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    const input = cb as HTMLInputElement;
    if (input.checked) {
      input.setAttribute('checked', 'checked');
    } else {
      input.removeAttribute('checked');
    }
  });

  // Strip executable / embedded active elements before serializing standalone HTML
  clone.querySelectorAll('script, iframe, object, embed, applet, base, meta').forEach((el) => {
    el.remove();
  });

  // Remove inline event handlers and unsafe javascript:/vbscript:/data:text/html URLs
  clone.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === 'href' || name === 'src' || name === 'xlink:href' || name === 'action' || name === 'formaction') {
        const compact = attr.value.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
        if (
          compact.startsWith('javascript:') ||
          compact.startsWith('vbscript:') ||
          compact.startsWith('data:text/html') ||
          compact.startsWith('data:image/svg+xml')
        ) {
          el.removeAttribute(attr.name);
        }
      }
    }
  });

  // Ensure SVGs (Mermaid diagrams & MathPlot charts) have explicit sizing for print pagination
  clone.querySelectorAll('svg').forEach((svg) => {
    svg.style.maxWidth = '100%';
    svg.style.height = 'auto';
  });

  return clone.innerHTML;
}

/**
 * Builds a complete, self-contained HTML5 document with crisp @page print rules,
 * KaTeX math, Mermaid SVGs, SVG function plots, Highlight.js code blocks, tables, and embedded images.
 */
export function buildStandaloneHtmlDocument(
  sourceEl: HTMLElement,
  options: ExportDocumentOptions
): string {
  const { inlineCss, headLinks } = collectStylesAndLinks();
  const bodyHtml = prepareCleanExportHtml(sourceEl);
  const isDark = options.theme === 'dark';
  const pageSize = options.paperSize === 'letter' ? 'letter' : 'A4';
  const dateLabel = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const lightContrastRules = !isDark
    ? `
    :root, html, body {
      color-scheme: light !important;
      --bg-canvas: #FFFFFF !important;
      --bg-surface: #F8F9FA !important;
      --bg-elevated: #F1F5F9 !important;
      --border-subtle: #E2E8F0 !important;
      --border-strong: #CBD5E1 !important;
      --text-primary: #0F172A !important;
      --text-muted: #475569 !important;
      background-color: #FFFFFF !important;
      color: #0F172A !important;
    }
    .export-content,
    .export-content article,
    .export-content p,
    .export-content li,
    .export-content td,
    .export-content th,
    .export-content blockquote,
    .export-content h1,
    .export-content h2,
    .export-content h3,
    .export-content h4,
    .export-content h5,
    .export-content h6,
    .export-content strong,
    .export-content .katex,
    .export-content .katex * {
      color: #0F172A;
    }
    .export-content a {
      color: #1D4ED8;
    }
    .export-content pre,
    .export-content code {
      color: #0F172A;
    }
    .export-content .hljs {
      color: #0F172A !important;
    }
    `
    : '';

  const printRules = `
    @page {
      size: ${pageSize};
      margin: 14mm 15mm;
    }
    ${lightContrastRules}
    html, body {
      margin: 0;
      padding: 0;
      height: auto !important;
      overflow: visible !important;
      background-color: ${isDark ? '#0B0D10' : '#FFFFFF'} !important;
      color: ${isDark ? '#F1F5F9' : '#0F172A'} !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .export-shell {
      max-width: 820px;
      margin: 0 auto;
      padding: 12px 0 28px;
    }
    .export-doc-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      padding-bottom: 10px;
      margin-bottom: 18px;
      border-bottom: 1px solid ${isDark ? '#232832' : '#E2E8F0'};
      font-size: 11px;
      color: ${isDark ? '#94A3B8' : '#64748B'};
    }
    .export-doc-header strong {
      color: ${isDark ? '#F1F5F9' : '#0F172A'};
      font-size: 12px;
    }
    /* Prevent awkward mid-block splits across PDF pages */
    pre, blockquote, table, figure, .katex-display, .mermaid-container {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    h1, h2, h3, h4 {
      break-after: avoid;
      page-break-after: avoid;
    }
    pre {
      white-space: pre-wrap !important;
      word-break: break-word !important;
      overflow-x: visible !important;
    }
    img {
      max-width: 100% !important;
      max-height: 210mm !important;
      height: auto !important;
      break-inside: avoid;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    /* Remove bottom mobile dock spacing inside exported document */
    article {
      padding: 0 !important;
      max-width: 100% !important;
    }
    @media print {
      body {
        background-color: ${isDark ? '#0B0D10' : '#FFFFFF'} !important;
        color: ${isDark ? '#F1F5F9' : '#0F172A'} !important;
      }
      .export-shell {
        max-width: 100%;
        padding: 0;
      }
    }
  `;

  return `<!doctype html>
<html lang="en" class="${isDark ? 'dark' : 'light-scope'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(options.title)} — FolioMD</title>
  ${headLinks}
  <style>${inlineCss.replace(/<\/style/gi, '<\\/style')}</style>
  <style>${printRules}</style>
</head>
<body class="${isDark ? 'dark bg-[#0B0D10] text-[#F1F5F9]' : 'light-scope bg-white text-[#0F172A]'}">
  <div class="export-shell">
    ${
      options.includeHeader !== false
        ? `<div class="export-doc-header">
            <strong>${escapeHtml(options.title)}</strong>
            <span>${escapeHtml(options.subtitle || `Exported from FolioMD · ${dateLabel}`)}</span>
          </div>`
        : ''
    }
    <div class="export-content">${bodyHtml}</div>
  </div>
</body>
</html>`;
}

export async function exportElementAsPdf(
  sourceEl: HTMLElement,
  options: ExportDocumentOptions
): Promise<void> {
  const htmlDoc = buildStandaloneHtmlDocument(sourceEl, {
    ...options,
    theme: 'light',
  });

  // On native Android (Capacitor), use Android's native PrintManager so "Save as PDF" works reliably.
  const nativePlugin = getNativePlugin();
  if (isNativeAndroid() && nativePlugin?.printHtml) {
    await nativePlugin.printHtml({ html: htmlDoc, title: options.title || 'FolioMD Note' });
    return;
  }

  return new Promise<void>((resolve, reject) => {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = '210mm';
    iframe.style.height = '297mm';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    };

    iframe.onload = () => {
      const win = iframe.contentWindow;
      if (!win) {
        cleanup();
        reject(new Error('Print frame unavailable'));
        return;
      }

      const doPrint = () => {
        try {
          const handleAfterPrint = () => {
            win.removeEventListener('afterprint', handleAfterPrint);
            cleanup();
            resolve();
          };
          win.addEventListener('afterprint', handleAfterPrint);
          win.focus();
          win.print();
          window.setTimeout(() => {
            cleanup();
            resolve();
          }, 30000);
        } catch (err) {
          cleanup();
          reject(err);
        }
      };

      const fontsReady =
        win.document.fonts && 'ready' in win.document.fonts
          ? win.document.fonts.ready.catch(() => undefined)
          : Promise.resolve();

      const imgs = Array.from(win.document.images);
      const imgsReady = Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                const timer = window.setTimeout(res, 4000);
                img.onload = () => {
                  window.clearTimeout(timer);
                  res();
                };
                img.onerror = () => {
                  window.clearTimeout(timer);
                  res();
                };
              })
        )
      );

      Promise.all([fontsReady, imgsReady]).then(() => {
        window.setTimeout(doPrint, 120);
      });
    };

    iframe.srcdoc = htmlDoc;
    document.body.appendChild(iframe);
  });
}

/**
 * Downloads a fully self-contained offline HTML document with KaTeX, Mermaid SVGs,
 * SVG math plots, Highlight.js code, tables, and embedded images.
 */
export async function exportElementAsHtml(
  sourceEl: HTMLElement,
  fileName: string,
  options: ExportDocumentOptions
): Promise<{ path?: string; method: 'native' | 'web' }> {
  const htmlDoc = buildStandaloneHtmlDocument(sourceEl, options);
  const safeBase = stripExtension(fileName).replace(/[^\w\s.-]/g, '').trim() || 'note';
  const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
  const res = await saveBlobFile(blob, `${safeBase}.html`);
  return { path: res.path, method: res.method };
}

/**
 * Downloads the raw Markdown file directly.
 */
export async function exportRawMarkdown(
  file: VaultFile
): Promise<{ path?: string; method: 'native' | 'web' }> {
  const blob = new Blob([file.content], { type: 'text/markdown;charset=utf-8' });
  const targetName = file.name.endsWith('.md') ? file.name : `${file.name}.md`;
  const res = await saveBlobFile(blob, targetName);
  return { path: res.path, method: res.method };
}

/**
 * Exports a portable single-note ZIP bundle containing:
 * - Raw Markdown (.md)
 * - Rendered Self-Contained HTML (.html) with KaTeX, Mermaid, Plots, Code & Images
 * - attachments/ folder containing any foliomd-media:// images referenced in the note
 */
export async function exportNoteBundleZip(
  file: VaultFile,
  sourceEl: HTMLElement | null,
  mediaAssets: Record<string, MediaAsset>,
  options: ExportDocumentOptions
): Promise<{ path?: string; method: 'native' | 'web' }> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const safeBase = stripExtension(file.name).replace(/[^\w\s.-]/g, '').trim() || 'note';

  const safeFileName = sanitizeZipEntryPath(file.name, `${safeBase}.md`);
  zip.file(safeFileName, file.content);

  if (sourceEl) {
    const htmlDoc = buildStandaloneHtmlDocument(sourceEl, options);
    zip.file(sanitizeZipEntryPath(`${safeBase}-rendered.html`, 'note-rendered.html'), htmlDoc);
  }

  // Extract referenced foliomd-media:// assets
  const mediaRegex = /foliomd-media:\/\/([a-zA-Z0-9_-]+)/g;
  const matchedIds = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = mediaRegex.exec(file.content)) !== null) {
    matchedIds.add(m[1]);
  }

  if (matchedIds.size > 0) {
    const attachDir = zip.folder('attachments');
    const usedNames = new Set<string>();
    matchedIds.forEach((id) => {
      if (!Object.prototype.hasOwnProperty.call(mediaAssets, id)) return;
      const asset = mediaAssets[id];
      if (!asset || !attachDir) return;
      const base64 = asset.dataUrl.split(',')[1];
      if (base64) {
        const cleanAssetName = sanitizeZipEntryPath(asset.name || `${id}.bin`, `${id}.bin`).split('/').pop() || `${id}.bin`;
        let name = cleanAssetName;
        if (usedNames.has(name)) name = `${id}-${name}`;
        usedNames.add(name);
        attachDir.file(name, base64, { base64: true });
      }
    });
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const res = await saveBlobFile(blob, `${safeBase}-bundle.zip`);
  return { path: res.path, method: res.method };
}
