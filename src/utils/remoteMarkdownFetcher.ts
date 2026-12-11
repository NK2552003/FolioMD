import { fetchTextUrlSafely, isPrivateOrLocalHost, sanitizeExternalUrl } from './nativeBridge';

export interface ResolvedRemoteMarkdown {
  originalUrl: string;
  rawUrl: string;
  fileName: string;
}

const MD_EXT_RE = /\.(md|markdown|mdx|rmd|txt)$/i;

/**
 * Resolves remote links pointing to Markdown / plain-text documents (GitHub blob/raw,
 * GitLab blob/raw, Bitbucket, Gist raw, or direct .md URLs) into a raw-downloadable URL
 * and a clean vault filename.
 */
export function resolveRemoteMarkdownUrl(input: string): ResolvedRemoteMarkdown | null {
  const safe = sanitizeExternalUrl(input);
  if (!safe || !/^https?:\/\//i.test(safe)) return null;

  let parsed: URL;
  try {
    parsed = new URL(safe);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrLocalHost(host)) return null;
  const pathname = parsed.pathname;

  // 1. GitHub blob URL: https://github.com/{owner}/{repo}/blob/{ref}/{path}.md
  if (host === 'github.com' || host === 'www.github.com') {
    const m = pathname.match(/^\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
    if (m && MD_EXT_RE.test(m[3])) {
      const rawUrl = `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`;
      const seg = m[3].split('/').pop() || 'Imported Note.md';
      return {
        originalUrl: safe,
        rawUrl,
        fileName: decodeSafeFileName(seg),
      };
    }
    // GitHub /raw/ URL
    const rawMatch = pathname.match(/^\/([^/]+)\/([^/]+)\/raw\/(.+)$/);
    if (rawMatch && MD_EXT_RE.test(rawMatch[3])) {
      const rawUrl = `https://raw.githubusercontent.com/${rawMatch[1]}/${rawMatch[2]}/${rawMatch[3]}`;
      const seg = rawMatch[3].split('/').pop() || 'Imported Note.md';
      return {
        originalUrl: safe,
        rawUrl,
        fileName: decodeSafeFileName(seg),
      };
    }
  }

  // 2. GitLab blob URL: https://gitlab.com/{group}/{repo}/-/blob/{ref}/{path}.md
  if (
    (host === 'gitlab.com' || host.endsWith('.gitlab.com')) &&
    pathname.includes('/-/blob/') &&
    MD_EXT_RE.test(pathname)
  ) {
    const rawUrl = `${parsed.origin}${pathname.replace('/-/blob/', '/-/raw/')}`;
    const seg = pathname.split('/').pop() || 'Imported Note.md';
    return {
      originalUrl: safe,
      rawUrl,
      fileName: decodeSafeFileName(seg),
    };
  }

  // 3. Bitbucket src URL
  if (host === 'bitbucket.org' && /\/src\//.test(pathname) && MD_EXT_RE.test(pathname)) {
    const rawUrl = `${parsed.origin}${pathname.replace('/src/', '/raw/')}`;
    const seg = pathname.split('/').pop() || 'Imported Note.md';
    return {
      originalUrl: safe,
      rawUrl,
      fileName: decodeSafeFileName(seg),
    };
  }

  // 4. Direct raw .md / .markdown / .mdx / .txt URL (including raw.githubusercontent.com & gist.githubusercontent.com)
  if (MD_EXT_RE.test(pathname)) {
    const seg = pathname.split('/').pop() || 'Imported Note.md';
    return {
      originalUrl: safe,
      rawUrl: safe,
      fileName: decodeSafeFileName(seg),
    };
  }

  return null;
}

function decodeSafeFileName(rawSegment: string): string {
  let name = rawSegment;
  try {
    name = decodeURIComponent(rawSegment);
  } catch {
    name = rawSegment;
  }
  const cleaned = name.replace(/[\\/:*?"<>|]/g, '_').trim();
  if (!cleaned) return 'Imported Note.md';
  return MD_EXT_RE.test(cleaned) ? cleaned : `${cleaned}.md`;
}

/**
 * Extracts a standalone or embedded remote Markdown URL from shared/pasted text.
 * Only triggers when the shared text is primarily a link (or short title + link)
 * so normal multi-paragraph notes mentioning a URL aren't hijacked.
 */
export function extractSharedMarkdownUrl(
  text: string,
  explicitUrl?: string
): ResolvedRemoteMarkdown | null {
  if (explicitUrl) {
    const direct = resolveRemoteMarkdownUrl(explicitUrl);
    if (direct) return direct;
  }
  const trimmed = (text || '').trim();
  if (!trimmed) return null;

  // Match URLs inside short share payloads (under 500 chars)
  if (trimmed.length <= 500) {
    const urlMatches = trimmed.match(/https?:\/\/[^\s<>()]+/gi) || [];
    for (const u of urlMatches) {
      const cleaned = u.replace(/[.,;:!?)]+$/, '');
      const resolved = resolveRemoteMarkdownUrl(cleaned);
      if (resolved) return resolved;
    }
  }
  return null;
}

/**
 * Fetches actual raw Markdown text from a remote .md URL (using native Android HTTP
 * bridge when available to bypass WebView CORS, with fetch() fallback on Web/PWA).
 */
export async function fetchRemoteMarkdownContent(
  resolved: ResolvedRemoteMarkdown
): Promise<{ fileName: string; content: string; sourceUrl: string } | null> {
  const text = await fetchTextUrlSafely(resolved.rawUrl);
  if (!text || !text.trim()) return null;

  // Reject HTML error/login pages masquerading as markdown
  const trimmed = text.trim();
  if (/^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) {
    return null;
  }

  return {
    fileName: resolved.fileName,
    content: text,
    sourceUrl: resolved.originalUrl,
  };
}
