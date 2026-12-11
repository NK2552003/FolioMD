import type {
  DetectedFileType,
  ExtractedTask,
  FileAnalytics,
  FlashcardItem,
  GraphEdge,
  GraphNode,
  HeadingNode,
  VaultFile,
  VaultFrontmatter,
  VaultIndex,
} from '../types/vault';

const CODE_EXTENSIONS: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  py: 'python',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  h: 'c',
  hpp: 'cpp',
  cs: 'csharp',
  go: 'go',
  rs: 'rust',
  rb: 'ruby',
  php: 'php',
  swift: 'swift',
  kt: 'kotlin',
  kts: 'kotlin',
  sql: 'sql',
  sh: 'bash',
  bash: 'bash',
  zsh: 'bash',
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'scss',
  xml: 'xml',
  yaml: 'yaml',
  yml: 'yaml',
  toml: 'ini',
  r: 'r',
  m: 'matlab',
  dart: 'dart',
  lua: 'lua',
  scala: 'scala',
  pl: 'perl',
  dockerfile: 'dockerfile',
  makefile: 'makefile',
};

export function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '');
}

export function getExtension(fileName: string): string {
  const lower = fileName.toLowerCase();
  const base = lower.split('/').pop() || lower;
  if (base === 'dockerfile' || base === 'makefile') return base;
  const parts = base.split('.');
  return parts.length > 1 ? parts[parts.length - 1] : 'md';
}

export function detectFileMeta(
  fileName: string,
  content: string
): { extension: string; detectedType: DetectedFileType; language?: string } {
  const ext = getExtension(fileName);
  if (ext === 'md' || ext === 'markdown' || ext === 'mdx' || ext === 'rmd') {
    return { extension: ext, detectedType: 'markdown' };
  }
  if (ext === 'tex' || ext === 'latex') {
    return { extension: ext, detectedType: 'latex', language: 'latex' };
  }
  if (ext === 'json' || ext === 'jsonl') {
    return { extension: ext, detectedType: 'json', language: 'json' };
  }
  if (ext === 'csv' || ext === 'tsv') {
    return { extension: ext, detectedType: 'csv', language: 'csv' };
  }
  if (CODE_EXTENSIONS[ext]) {
    return { extension: ext, detectedType: 'code', language: CODE_EXTENSIONS[ext] };
  }

  // Content heuristic auto-detection for extensionless or .txt files
  const trimmed = content.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      JSON.parse(trimmed);
      return { extension: ext, detectedType: 'json', language: 'json' };
    } catch {
      // ignore
    }
  }
  if (/^---\s*\n[\s\S]*?\n---/.test(trimmed) || /^#{1,6}\s+.+/m.test(trimmed) || /\[\[[^\]]+\]\]/.test(trimmed)) {
    return { extension: ext, detectedType: 'markdown' };
  }
  if (/\\begin\{document\}|\\documentclass|\\section\{/.test(trimmed)) {
    return { extension: ext, detectedType: 'latex', language: 'latex' };
  }
  if (/^(def |import |class |function |const |let |#include |SELECT |CREATE TABLE )/m.test(trimmed)) {
    return { extension: ext, detectedType: 'code', language: 'plaintext' };
  }

  return { extension: ext, detectedType: ext === 'txt' ? 'text' : 'markdown' };
}

export function parseFrontmatter(content: string): {
  frontmatter: VaultFrontmatter;
  bodyContent: string;
  bodyStartLine: number;
} {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return { frontmatter: {}, bodyContent: content, bodyStartLine: 0 };
  }

  const rawYaml = match[1];
  const fm: VaultFrontmatter = {};
  const lines = rawYaml.split(/\r?\n/);

  for (const line of lines) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') continue;

    if (val.startsWith('[') && val.endsWith(']')) {
      fm[key] = val
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean);
    } else if (key === 'tags') {
      fm.tags = val
        .split(/[,\s]+/)
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean);
    } else {
      fm[key] = val.replace(/^['"]|['"]$/g, '');
    }
  }

  const bodyStartLine = match[0].split(/\r?\n/).length - 1;
  return {
    frontmatter: fm,
    bodyContent: content.slice(match[0].length),
    bodyStartLine,
  };
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

const fileAnalyticsCache = new WeakMap<VaultFile, FileAnalytics>();

export function analyzeFile(file: VaultFile): FileAnalytics {
  const cached = fileAnalyticsCache.get(file);
  if (cached) return cached;
  const { frontmatter, bodyContent, bodyStartLine } = parseFrontmatter(file.content);
  const lines = file.content.split(/\r?\n/);

  const headings: HeadingNode[] = [];
  const wikilinksSet = new Set<string>();
  const tagsSet = new Set<string>(frontmatter.tags || []);
  const tasks: ExtractedTask[] = [];
  const flashcards: FlashcardItem[] = [];

  let inFence = false;
  let inBlockMath = false;
  let fenceLang = '';
  let fenceBuffer: string[] = [];
  let mathCount = 0;
  let diagramCount = 0;
  let codeBlockCount = 0;

  const deckName =
    (typeof frontmatter.course === 'string' && frontmatter.course) ||
    stripExtension(file.name);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip YAML frontmatter lines for headings/tasks/etc.
    if (i < bodyStartLine) continue;

    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})\s*([a-zA-Z0-9_-]*)/);
    if (fenceMatch) {
      if (!inFence) {
        inFence = true;
        fenceLang = (fenceMatch[2] || '').toLowerCase();
        fenceBuffer = [];
        if (['mermaid', 'plot', 'chart', 'tree', 'mindmap', 'timeline'].includes(fenceLang)) {
          diagramCount++;
        } else if (fenceLang === 'math' || fenceLang === 'latex') {
          mathCount++;
        } else if (fenceLang !== 'flashcard' && fenceLang !== 'cards') {
          codeBlockCount++;
        }
      } else {
        // Closing fence
        if (fenceLang === 'flashcard' || fenceLang === 'cards') {
          const blockText = fenceBuffer.join('\n').trim();
          const qMatch = blockText.match(/^Q:\s*([\s\S]*?)\nA:\s*([\s\S]*)$/i);
          if (qMatch) {
            flashcards.push({
              id: `auto-${file.id}-fence-${i}`,
              front: qMatch[1].trim(),
              back: qMatch[2].trim(),
              deck: deckName,
              sourceFileId: file.id,
              sourceFileName: file.name,
              isAutoExtracted: true,
            });
          }
        }
        inFence = false;
        fenceLang = '';
        fenceBuffer = [];
      }
      continue;
    }

    if (inFence) {
      fenceBuffer.push(line);
      continue;
    }

    // Headings
    const hMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (hMatch) {
      const cleanHeadingText = hMatch[2].replace(/[*_`[\]]/g, '').trim();
      headings.push({
        id: `${slugifyHeading(cleanHeadingText)}-${i}`,
        level: hMatch[1].length,
        text: cleanHeadingText,
        line: i,
      });
    }

    // Wikilinks [[Target]] or [[Target|Alias]] or [[Target#Heading]]
    const wlRegex = /!?\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g;
    let wl: RegExpExecArray | null;
    while ((wl = wlRegex.exec(line)) !== null) {
      const target = wl[1].trim();
      if (target && target.toLowerCase() !== 'toc') {
        wikilinksSet.add(target);
      }
    }

    // Inline #tags (avoid headings and hex colors)
    const tagRegex = /(?:^|\s)#([a-zA-Z][a-zA-Z0-9/_-]{1,32})\b/g;
    let tm: RegExpExecArray | null;
    while ((tm = tagRegex.exec(line)) !== null) {
      tagsSet.add(tm[1]);
    }

    // Tasks: - [ ] or - [x] with optional @due(YYYY-MM-DD)
    const taskMatch = line.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.+)$/);
    if (taskMatch) {
      const completed = taskMatch[1].toLowerCase() === 'x';
      const rawText = taskMatch[2].trim();
      const dueMatch = rawText.match(/@due\((\d{4}-\d{2}-\d{2})\)|📅\s*(\d{4}-\d{2}-\d{2})/);
      const dueDate = dueMatch ? dueMatch[1] || dueMatch[2] : undefined;
      const cleanText = rawText
        .replace(/@due\(\d{4}-\d{2}-\d{2}\)/g, '')
        .replace(/📅\s*\d{4}-\d{2}-\d{2}/g, '')
        .trim();

      tasks.push({
        id: `task-${file.id}-${i}`,
        fileId: file.id,
        fileName: file.name,
        lineIndex: i,
        text: cleanText,
        completed,
        dueDate,
        course: typeof frontmatter.course === 'string' ? frontmatter.course : undefined,
      });
    }

    // Inline Flashcards: "Term :: Definition"
    const colonCard = line.match(/^(?:[-*]\s+)?([^:\n]{2,120})\s+::\s+(.{2,400})$/);
    if (colonCard && !line.trim().startsWith('|') && !line.trim().startsWith('>')) {
      flashcards.push({
        id: `auto-${file.id}-cc-${i}`,
        front: colonCard[1].replace(/\*\*/g, '').trim(),
        back: colonCard[2].trim(),
        deck: deckName,
        sourceFileId: file.id,
        sourceFileName: file.name,
        isAutoExtracted: true,
      });
    }

    // Inline Q: ... followed by A: ... on next line
    const qLine = line.match(/^\s*(?:\*\*)?Q:(?:\*\*)?\s+(.+)$/);
    if (qLine && i + 1 < lines.length) {
      const aLine = lines[i + 1].match(/^\s*(?:\*\*)?A:(?:\*\*)?\s+(.+)$/);
      if (aLine) {
        flashcards.push({
          id: `auto-${file.id}-qa-${i}`,
          front: qLine[1].trim(),
          back: aLine[1].trim(),
          deck: deckName,
          sourceFileId: file.id,
          sourceFileName: file.name,
          isAutoExtracted: true,
        });
      }
    }

    // Math occurrences (avoid double-counting opening/closing $$ lines)
    const trimmedMath = line.trim();
    if (trimmedMath.startsWith('$$') && trimmedMath.endsWith('$$') && trimmedMath.length > 4) {
      mathCount++;
    } else if (trimmedMath === '$$') {
      inBlockMath = !inBlockMath;
      if (inBlockMath) mathCount++;
    } else if (!inBlockMath) {
      const inlineMath = line.match(/\$[^$\n]+\$/g);
      if (inlineMath) mathCount += inlineMath.length;
    }
  }

  const words = bodyContent
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`~>\[\]()|-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const wordCount = words.length;
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 210));

  const result: FileAnalytics = {
    frontmatter,
    bodyContent,
    bodyStartLine,
    headings,
    wikilinks: Array.from(wikilinksSet),
    tags: Array.from(tagsSet),
    tasks,
    flashcards,
    wordCount,
    charCount: file.content.length,
    readingTimeMin,
    mathCount,
    diagramCount,
    codeBlockCount,
  };
  fileAnalyticsCache.set(file, result);
  return result;
}

export function buildVaultIndex(files: VaultFile[]): VaultIndex {
  const byFileId: Record<string, FileAnalytics> = {};
  const backlinks: VaultIndex['backlinks'] = {};
  const unlinkedMentions: VaultIndex['unlinkedMentions'] = {};
  const allTags: Record<string, string[]> = {};
  const allTasks: ExtractedTask[] = [];
  const allAutoCards: FlashcardItem[] = [];

  // Map normalized title -> file
  const titleToFile = new Map<string, VaultFile>();
  for (const f of files) {
    const analytics = analyzeFile(f);
    byFileId[f.id] = analytics;
    backlinks[f.id] = [];
    unlinkedMentions[f.id] = [];

    const baseName = stripExtension(f.name).toLowerCase();
    titleToFile.set(baseName, f);
    if (analytics.frontmatter.title) {
      titleToFile.set(analytics.frontmatter.title.toLowerCase(), f);
    }

    for (const tag of analytics.tags) {
      if (!allTags[tag]) allTags[tag] = [];
      if (!allTags[tag].includes(f.id)) allTags[tag].push(f.id);
    }
    allTasks.push(...analytics.tasks);
    allAutoCards.push(...analytics.flashcards);
  }

  // Build graph nodes & edges + backlinks
  const nodeMap = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const edgeKeys = new Set<string>();

  for (const f of files) {
    const a = byFileId[f.id];
    nodeMap.set(f.id, {
      id: f.id,
      label: stripExtension(f.name),
      kind: 'note',
      folderId: f.folderId,
      course: typeof a.frontmatter.course === 'string' ? a.frontmatter.course : undefined,
      degree: 0,
      fileId: f.id,
    });
  }

  for (const f of files) {
    const a = byFileId[f.id];
    for (const targetRaw of a.wikilinks) {
      const targetFile = titleToFile.get(targetRaw.toLowerCase());
      if (targetFile && targetFile.id !== f.id) {
        const key = [f.id, targetFile.id].sort().join('--');
        if (!edgeKeys.has(key)) {
          edgeKeys.add(key);
          edges.push({ source: f.id, target: targetFile.id, kind: 'wikilink' });
          const n1 = nodeMap.get(f.id);
          const n2 = nodeMap.get(targetFile.id);
          if (n1) n1.degree++;
          if (n2) n2.degree++;
        }
        // Extract context line
        const line =
          f.content
            .split(/\r?\n/)
            .find((l) => l.toLowerCase().includes(`[[${targetRaw.toLowerCase()}`)) || '';
        backlinks[targetFile.id].push({
          sourceFileId: f.id,
          sourceFileName: f.name,
          context: line.trim().slice(0, 140),
        });
      } else if (!targetFile) {
        const unresolvedId = `unresolved:${targetRaw.toLowerCase()}`;
        if (!nodeMap.has(unresolvedId)) {
          nodeMap.set(unresolvedId, {
            id: unresolvedId,
            label: targetRaw,
            kind: 'unresolved',
            folderId: null,
            degree: 0,
          });
        }
        const key = `${f.id}-->${unresolvedId}`;
        if (!edgeKeys.has(key)) {
          edgeKeys.add(key);
          edges.push({ source: f.id, target: unresolvedId, kind: 'wikilink' });
          const n1 = nodeMap.get(f.id);
          const n2 = nodeMap.get(unresolvedId);
          if (n1) n1.degree++;
          if (n2) n2.degree++;
        }
      }
    }

    // Tag nodes & edges
    for (const tag of a.tags) {
      const tagId = `tag:${tag}`;
      if (!nodeMap.has(tagId)) {
        nodeMap.set(tagId, {
          id: tagId,
          label: `#${tag}`,
          kind: 'tag',
          folderId: null,
          degree: 0,
        });
      }
      const key = `${f.id}--${tagId}`;
      if (!edgeKeys.has(key)) {
        edgeKeys.add(key);
        edges.push({ source: f.id, target: tagId, kind: 'tag' });
        const n1 = nodeMap.get(f.id);
        const n2 = nodeMap.get(tagId);
        if (n1) n1.degree++;
        if (n2) n2.degree++;
      }
    }
  }

  // Unlinked mentions detector (lightweight)
  for (const target of files) {
    const shortTitle = stripExtension(target.name);
    if (shortTitle.length < 4) continue;
    const escaped = shortTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?<!\\[\\[)\\b${escaped}\\b(?!\\]\\])`, 'i');

    for (const source of files) {
      if (source.id === target.id) continue;
      const alreadyLinked = byFileId[source.id].wikilinks.some(
        (w) => w.toLowerCase() === shortTitle.toLowerCase()
      );
      if (alreadyLinked) continue;
      const matchLine = source.content.split(/\r?\n/).find((l) => regex.test(l));
      if (matchLine) {
        unlinkedMentions[target.id].push({
          sourceFileId: source.id,
          sourceFileName: source.name,
          snippet: matchLine.trim().slice(0, 120),
        });
      }
    }
  }

  return {
    byFileId,
    backlinks,
    unlinkedMentions,
    allTags,
    allTasks,
    allAutoCards,
    graphNodes: Array.from(nodeMap.values()),
    graphEdges: edges,
  };
}

/**
 * Splits a Markdown table row into cell strings while respecting escaped pipes (`\|`)
 * and inline code spans (`` `a | b` ``) so pipes inside code or math do not shatter columns.
 */
export function splitMarkdownTableRow(row: string): string[] {
  let trimmed = row.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) {
    trimmed = trimmed.slice(0, -1);
  }

  const cells: string[] = [];
  let cur = '';
  let inCode = false;
  let codeTicks = 0;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '\\' && trimmed[i + 1] === '|' && !inCode) {
      cur += '|';
      i++;
      continue;
    }
    if (ch === '`') {
      let run = 1;
      while (trimmed[i + run] === '`') run++;
      if (!inCode) {
        inCode = true;
        codeTicks = run;
      } else if (run === codeTicks) {
        inCode = false;
        codeTicks = 0;
      }
      cur += '`'.repeat(run);
      i += run - 1;
      continue;
    }
    if (ch === '|' && !inCode) {
      cells.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}
