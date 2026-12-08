import type { VaultFile } from '../../types/vault';
import { stripExtension } from '../../utils/autoDetect';

export type VisualBlockCategory =
  | 'all'
  | 'math'
  | 'diagrams'
  | 'graphs'
  | 'structure'
  | 'study';

export interface VisualInsertPreset {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<VisualBlockCategory, 'all'>;
  badge: string;
  keywords: string[];
  markdown: string;
  blockHint?:
    | 'math'
    | 'mermaid'
    | 'plot'
    | 'chart'
    | 'table'
    | 'callout'
    | 'flashcard'
    | 'code'
    | 'heading'
    | 'list'
    | 'text';
}

function localDateOffset(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const MATH_SYMBOL_CHIPS: Array<{ label: string; latex: string; title: string }> = [
  { label: 'a/b', latex: '\\frac{a}{b}', title: 'Fraction' },
  { label: '√x', latex: '\\sqrt{x}', title: 'Square Root' },
  { label: 'xⁿ', latex: 'x^{2}', title: 'Exponent / Power' },
  { label: 'xᵢ', latex: 'x_{i}', title: 'Subscript' },
  { label: '∫', latex: '\\int_{a}^{b} f(x)\\,dx', title: 'Definite Integral' },
  { label: '∑', latex: '\\sum_{i=1}^{n} x_i', title: 'Summation' },
  { label: 'lim', latex: '\\lim_{x \\to \\infty} f(x)', title: 'Limit' },
  { label: 'd/dx', latex: '\\frac{d}{dx} f(x)', title: 'Derivative' },
  { label: 'Matrix', latex: '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}', title: '2×2 Matrix' },
  { label: 'Quadratic', latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}', title: 'Quadratic Formula' },
  { label: '±', latex: '\\pm ', title: 'Plus-Minus' },
  { label: '≤', latex: '\\le ', title: 'Less or Equal' },
  { label: '≥', latex: '\\ge ', title: 'Greater or Equal' },
  { label: '≠', latex: '\\neq ', title: 'Not Equal' },
  { label: '→', latex: '\\implies ', title: 'Implies Arrow' },
  { label: 'π', latex: '\\pi ', title: 'Pi' },
  { label: 'θ', latex: '\\theta ', title: 'Theta' },
  { label: 'α', latex: '\\alpha ', title: 'Alpha' },
  { label: 'β', latex: '\\beta ', title: 'Beta' },
  { label: '∞', latex: '\\infty ', title: 'Infinity' },
];

export const PLOT_FUNCTION_PRESETS: Array<{
  label: string;
  title: string;
  fn: string;
  fn2?: string;
  xmin: string;
  xmax: string;
  ymin: string;
  ymax: string;
}> = [
  { label: 'sin(x)', title: 'Sine Wave', fn: 'sin(x)', xmin: '-6.28', xmax: '6.28', ymin: '-1.5', ymax: '1.5' },
  { label: 'sin & cos', title: 'Trig Comparison', fn: 'sin(x)', fn2: 'cos(x)', xmin: '-6.28', xmax: '6.28', ymin: '-1.5', ymax: '1.5' },
  { label: 'x²', title: 'Parabola', fn: 'x^2', xmin: '-5', xmax: '5', ymin: '-1', ymax: '20' },
  { label: 'x³ - 3x', title: 'Cubic Curve', fn: 'x^3 - 3*x', xmin: '-3', xmax: '3', ymin: '-5', ymax: '5' },
  { label: 'Bell Curve', title: 'Gaussian e^(-x²)', fn: 'exp(-x^2)', xmin: '-4', xmax: '4', ymin: '-0.2', ymax: '1.2' },
  { label: 'log(x)', title: 'Natural Log', fn: 'log(x)', xmin: '0.1', xmax: '10', ymin: '-3', ymax: '3' },
  { label: '|x|', title: 'Absolute Value', fn: 'abs(x)', xmin: '-6', xmax: '6', ymin: '-1', ymax: '6' },
];

export const MERMAID_BUILDER_TEMPLATES: Array<{
  id: string;
  label: string;
  code: string;
}> = [
  {
    id: 'flowchart',
    label: 'Flowchart',
    code: `flowchart TD\n  A[Start] --> B{Decision?}\n  B -->|Yes| C[Action Step]\n  B -->|No| D[Alternative]\n  C --> E[Finish]\n  D --> E`,
  },
  {
    id: 'tree',
    label: 'Tree',
    code: `graph TD\n  Root[Main Topic] --> B1[Branch 1]\n  Root --> B2[Branch 2]\n  B1 --> L1[Detail A]\n  B1 --> L2[Detail B]\n  B2 --> L3[Detail C]`,
  },
  {
    id: 'mindmap',
    label: 'Mindmap',
    code: `mindmap\n  root((Central Idea))\n    Concept A\n      Key Point 1\n      Key Point 2\n    Concept B\n      Example\n      Summary`,
  },
  {
    id: 'timeline',
    label: 'Timeline',
    code: `timeline\n  title Project Milestones\n  Week 1 : Research & Discovery\n  Week 2 : Prototype & Design\n  Week 3 : Implementation\n  Week 4 : Testing & Launch`,
  },
  {
    id: 'sequence',
    label: 'Sequence',
    code: `sequenceDiagram\n  participant User\n  participant App\n  User->>App: Open Note\n  App-->>User: Live Preview Ready`,
  },
  {
    id: 'gantt',
    label: 'Gantt',
    code: `gantt\n  title Study Schedule\n  dateFormat YYYY-MM-DD\n  section Phase 1\n  Planning :a1, ${localDateOffset(0)}, 3d\n  Drafting :after a1, 4d\n  section Phase 2\n  Review   :3d`,
  },
  {
    id: 'state',
    label: 'State Flow',
    code: `stateDiagram-v2\n  [*] --> Draft\n  Draft --> Review : Submit\n  Review --> Approved : Pass\n  Review --> Draft : Revise\n  Approved --> [*]`,
  },
  {
    id: 'pie',
    label: 'Pie Chart',
    code: `pie showData\n  title Time Allocation\n  "Deep Work" : 45\n  "Reading" : 25\n  "Review" : 20\n  "Breaks" : 10`,
  },
];

export function getVisualInsertPresets(): VisualInsertPreset[] {
  const tomorrow = localDateOffset(1);
  const nextWeek = localDateOffset(7);

  return [
    // Math & Equations
    {
      id: 'math-block',
      title: 'Math Equation',
      subtitle: 'Visual KaTeX builder with fractions, integrals & Greek keys',
      category: 'math',
      badge: '∑',
      keywords: ['math', 'equation', 'formula', 'latex', 'katex', 'fraction', 'integral', 'algebra', 'calculus'],
      markdown: `$$\nx = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n$$`,
      blockHint: 'math',
    },
    {
      id: 'math-integral',
      title: 'Calculus Integral / Sum',
      subtitle: 'Definite integral or summation notation',
      category: 'math',
      badge: '∫',
      keywords: ['integral', 'calculus', 'sum', 'sigma', 'derivative', 'limit', 'math'],
      markdown: `$$\n\\int_{a}^{b} f(x)\\,dx = F(b) - F(a)\n$$`,
      blockHint: 'math',
    },
    {
      id: 'math-matrix',
      title: 'Matrix Equation',
      subtitle: 'Linear algebra matrix & vector builder',
      category: 'math',
      badge: '[M]',
      keywords: ['matrix', 'linear algebra', 'vector', 'determinant', 'math'],
      markdown: `$$\nA = \\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}\n$$`,
      blockHint: 'math',
    },

    // Trees, Flows & Timelines
    {
      id: 'diagram-flow',
      title: 'Flowchart / Process Flow',
      subtitle: 'Step-by-step flow with decision branches',
      category: 'diagrams',
      badge: '⇄',
      keywords: ['flow', 'flowchart', 'process', 'steps', 'decision', 'workflow', 'diagram', 'arrow'],
      markdown: `\`\`\`mermaid\n${MERMAID_BUILDER_TEMPLATES[0].code}\n\`\`\``,
      blockHint: 'mermaid',
    },
    {
      id: 'diagram-tree',
      title: 'Tree / Hierarchy',
      subtitle: 'Root, branches, and child nodes visually',
      category: 'diagrams',
      badge: '⑂',
      keywords: ['tree', 'hierarchy', 'branch', 'node', 'binary', 'org', 'family', 'structure'],
      markdown: `\`\`\`mermaid\n${MERMAID_BUILDER_TEMPLATES[1].code}\n\`\`\``,
      blockHint: 'mermaid',
    },
    {
      id: 'diagram-mindmap',
      title: 'Mindmap',
      subtitle: 'Radial brainstorm branching from a central idea',
      category: 'diagrams',
      badge: '◎',
      keywords: ['mindmap', 'brainstorm', 'ideas', 'map', 'concept', 'tree'],
      markdown: `\`\`\`mermaid\n${MERMAID_BUILDER_TEMPLATES[2].code}\n\`\`\``,
      blockHint: 'mermaid',
    },
    {
      id: 'diagram-timeline',
      title: 'Timeline of Milestones',
      subtitle: 'Chronological events, history, or roadmap',
      category: 'diagrams',
      badge: '◷',
      keywords: ['timeline', 'history', 'events', 'roadmap', 'milestones', 'chronology', 'schedule'],
      markdown: `\`\`\`mermaid\n${MERMAID_BUILDER_TEMPLATES[3].code}\n\`\`\``,
      blockHint: 'mermaid',
    },
    {
      id: 'diagram-sequence',
      title: 'Sequence Diagram',
      subtitle: 'Interactions between people, apps, or services',
      category: 'diagrams',
      badge: '⇅',
      keywords: ['sequence', 'api', 'interaction', 'message', 'actors', 'flow'],
      markdown: `\`\`\`mermaid\n${MERMAID_BUILDER_TEMPLATES[4].code}\n\`\`\``,
      blockHint: 'mermaid',
    },
    {
      id: 'diagram-gantt',
      title: 'Gantt Schedule',
      subtitle: 'Date-based project phases and durations',
      category: 'diagrams',
      badge: '▤',
      keywords: ['gantt', 'schedule', 'plan', 'project', 'timeline', 'dates'],
      markdown: `\`\`\`mermaid\n${MERMAID_BUILDER_TEMPLATES[5].code}\n\`\`\``,
      blockHint: 'mermaid',
    },
    {
      id: 'diagram-state',
      title: 'State Flow Diagram',
      subtitle: 'Lifecycle stages & transitions',
      category: 'diagrams',
      badge: '◉',
      keywords: ['state', 'lifecycle', 'status', 'fsm', 'transition', 'flow'],
      markdown: `\`\`\`mermaid\n${MERMAID_BUILDER_TEMPLATES[6].code}\n\`\`\``,
      blockHint: 'mermaid',
    },

    // Graphs & Charts
    {
      id: 'plot-function',
      title: 'Math Function Graph',
      subtitle: 'Interactive live plot of f(x) like sin(x) or x²',
      category: 'graphs',
      badge: 'ƒ(x)',
      keywords: ['graph', 'plot', 'function', 'curve', 'sin', 'cos', 'parabola', 'axis', 'math'],
      markdown: `\`\`\`plot\ntitle: Sine & Cosine\nfn: sin(x)\nfn2: cos(x)\nxmin: -6.28\nxmax: 6.28\nymin: -1.5\nymax: 1.5\n\`\`\``,
      blockHint: 'plot',
    },
    {
      id: 'chart-bar',
      title: 'Bar / Data Chart',
      subtitle: 'Visual bar graph from simple label : value rows',
      category: 'graphs',
      badge: '▊',
      keywords: ['chart', 'bar', 'data', 'stats', 'graph', 'metrics', 'compare'],
      markdown: `\`\`\`chart\ntitle: Weekly Focus Hours\nMon: 3.5\nTue: 4.0\nWed: 2.5\nThu: 5.0\nFri: 4.2\n\`\`\``,
      blockHint: 'chart',
    },
    {
      id: 'diagram-pie',
      title: 'Pie Chart',
      subtitle: 'Proportional breakdown chart',
      category: 'graphs',
      badge: '◔',
      keywords: ['pie', 'chart', 'percentage', 'share', 'graph', 'breakdown'],
      markdown: `\`\`\`mermaid\n${MERMAID_BUILDER_TEMPLATES[7].code}\n\`\`\``,
      blockHint: 'mermaid',
    },

    // Text & Structure
    {
      id: 'struct-h1',
      title: 'Large Heading (H1)',
      subtitle: 'Main section title',
      category: 'structure',
      badge: 'H1',
      keywords: ['heading', 'title', 'h1', 'header'],
      markdown: `# Section Title`,
      blockHint: 'heading',
    },
    {
      id: 'struct-h2',
      title: 'Subheading (H2)',
      subtitle: 'Topic divider heading',
      category: 'structure',
      badge: 'H2',
      keywords: ['subheading', 'h2', 'heading', 'topic'],
      markdown: `## Subtopic`,
      blockHint: 'heading',
    },
    {
      id: 'struct-checklist',
      title: 'Interactive Checklist',
      subtitle: 'Tap checkboxes live as you finish tasks',
      category: 'structure',
      badge: '☑',
      keywords: ['todo', 'task', 'checklist', 'check', 'list'],
      markdown: `- [ ] First task item`,
      blockHint: 'list',
    },
    {
      id: 'struct-bullet',
      title: 'Bullet List',
      subtitle: 'Clean bulleted point',
      category: 'structure',
      badge: '•',
      keywords: ['bullet', 'list', 'point', 'item'],
      markdown: `- Key point`,
      blockHint: 'list',
    },
    {
      id: 'struct-callout',
      title: 'Callout / Highlight Box',
      subtitle: 'Note, Tip, Important, Warning, or Caution box',
      category: 'structure',
      badge: '!',
      keywords: ['callout', 'tip', 'note', 'warning', 'important', 'box', 'info'],
      markdown: `> [!TIP]\n> Highlight key takeaways, tips, or exam warnings here.`,
      blockHint: 'callout',
    },
    {
      id: 'struct-table',
      title: 'Visual Table',
      subtitle: 'Edit rows & columns directly — no pipes required',
      category: 'structure',
      badge: '⊞',
      keywords: ['table', 'grid', 'columns', 'rows', 'compare', 'matrix'],
      markdown: `| Topic | Summary | Status |\n| :--- | :--- | :--- |\n| Item 1 | Key note | Ready |\n| Item 2 | Details | In Progress |`,
      blockHint: 'table',
    },
    {
      id: 'struct-quote',
      title: 'Quote Block',
      subtitle: 'Styled citation or excerpt',
      category: 'structure',
      badge: '❝',
      keywords: ['quote', 'blockquote', 'excerpt', 'cite'],
      markdown: `> Meaningful quote or key definition.`,
      blockHint: 'text',
    },
    {
      id: 'struct-code',
      title: 'Code Block',
      subtitle: 'Syntax-highlighted code with language selector',
      category: 'structure',
      badge: '</>',
      keywords: ['code', 'python', 'javascript', 'snippet', 'program', 'script'],
      markdown: `\`\`\`python\ndef solve(x):\n    return x * 2\n\`\`\``,
      blockHint: 'code',
    },
    {
      id: 'struct-divider',
      title: 'Divider Line',
      subtitle: 'Clean horizontal visual break',
      category: 'structure',
      badge: '—',
      keywords: ['divider', 'line', 'hr', 'separator'],
      markdown: `---`,
      blockHint: 'text',
    },

    // Study & Links
    {
      id: 'study-flashcard',
      title: 'Flashcard (Q & A)',
      subtitle: 'Auto-syncs to Study → Spaced-Repetition Flashcards',
      category: 'study',
      badge: 'Q/A',
      keywords: ['flashcard', 'card', 'quiz', 'study', 'question', 'answer', 'definition'],
      markdown: `What is Big-O complexity? :: An upper bound describing how runtime grows as input size increases.`,
      blockHint: 'flashcard',
    },
    {
      id: 'study-due',
      title: 'Task with Due Date',
      subtitle: 'Auto-appears in Timeline & Deadlines Widget',
      category: 'study',
      badge: '📅',
      keywords: ['due', 'deadline', 'task', 'calendar', 'timeline', 'exam'],
      markdown: `- [ ] Complete assignment @due(${nextWeek})`,
      blockHint: 'list',
    },
    {
      id: 'study-remind',
      title: 'Scheduled Reminder Alert',
      subtitle: 'Triggers an Android notification at date & time',
      category: 'study',
      badge: '🔔',
      keywords: ['remind', 'reminder', 'alarm', 'alert', 'notification', 'time'],
      markdown: `@remind(${tomorrow} 09:00 | Review today's notes)`,
      blockHint: 'text',
    },
  ];
}

export interface InlineSuggestionChip {
  id: string;
  label: string;
  badge: string;
  kind: 'preset' | 'wikilink';
  markdown?: string;
  noteTitle?: string;
}

/**
 * Generates contextual smart suggestions based on what the user is typing in either Live or Source mode.
 */
export function getSmartInlineSuggestions(
  activeText: string,
  allFiles: VaultFile[],
  currentFileId: string
): InlineSuggestionChip[] {
  const presets = getVisualInsertPresets();
  const clean = (activeText || '').trim().toLowerCase();

  // If user typed [[ or mentions linking, suggest vault notes directly
  const wikiMatch = activeText.match(/\[\[([^\]]*)$/);
  if (wikiMatch) {
    const q = wikiMatch[1].trim().toLowerCase();
    return allFiles
      .filter((f) => f.id !== currentFileId && stripExtension(f.name).toLowerCase().includes(q))
      .slice(0, 5)
      .map((f) => ({
        id: `link-${f.id}`,
        label: stripExtension(f.name),
        badge: '↗',
        kind: 'wikilink',
        noteTitle: stripExtension(f.name),
      }));
  }

  // If user typed /query, rank presets matching query
  const slashMatch = clean.match(/\/([a-z0-9-]*)$/);
  if (slashMatch) {
    const q = slashMatch[1];
    const matches = presets.filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.keywords.some((k) => k.includes(q))
    );
    return matches.slice(0, 6).map((p) => ({
      id: p.id,
      label: p.title,
      badge: p.badge,
      kind: 'preset',
      markdown: p.markdown,
    }));
  }

  // Contextual keyword matching while writing natural prose (no syntax needed!)
  if (clean.length >= 2) {
    const tokens = clean.split(/[^a-z0-9+=-]+/).filter((t) => t.length >= 2);
    const scored = presets
      .map((p) => {
        let score = 0;
        for (const t of tokens) {
          if (p.keywords.some((k) => k === t)) score += 4;
          else if (p.keywords.some((k) => k.startsWith(t) || t.startsWith(k))) score += 2;
          else if (p.title.toLowerCase().includes(t)) score += 1;
        }
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    if (scored.length > 0) {
      return scored.map(({ p }) => ({
        id: p.id,
        label: p.title,
        badge: p.badge,
        kind: 'preset',
        markdown: p.markdown,
      }));
    }
  }

  // Default helpful starter suggestions for beginners who don't know Markdown
  return ['math-block', 'diagram-flow', 'diagram-tree', 'plot-function', 'diagram-timeline', 'struct-table']
    .map((id) => presets.find((p) => p.id === id))
    .filter((p): p is VisualInsertPreset => Boolean(p))
    .map((p) => ({
      id: p.id,
      label: p.title,
      badge: p.badge,
      kind: 'preset',
      markdown: p.markdown,
    }));
}
