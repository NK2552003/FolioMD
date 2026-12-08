import type {
  CitationItem,
  CourseGrade,
  FlashcardItem,
  PomodoroSession,
  StudyEvent,
  VaultFile,
  VaultFolder,
} from '../types/vault';

const NOW = Date.now();

export const INITIAL_FOLDERS: VaultFolder[] = [
  {
    id: 'f-setup-guide',
    name: 'How to Setup & Guide',
    parentId: null,
    expanded: true,
    createdAt: NOW,
  },
];

export const INITIAL_FILES: VaultFile[] = [
  {
    id: 'note-welcome',
    name: 'Welcome to FolioMD.md',
    folderId: null,
    extension: 'md',
    detectedType: 'markdown',
    pinned: true,
    starred: true,
    icon: '📝',
    createdAt: NOW,
    updatedAt: NOW,
    content: `---
title: Welcome to FolioMD
tags: [welcome, guide, start-here]
status: Ready
---

# Welcome to FolioMD

Welcome to **FolioMD** — your offline-first Markdown studio, Notion-style block & database workspace, interactive knowledge graph, and Android study command center.

Everything you create stays **100% locally on your device** with zero accounts, zero tracking, and zero cloud lock-in.

> [!TIP] Your Vault Starts Clean
> There is no dummy coursework, fake deadlines, or placeholder data cluttering your workspace. Tap **+** anytime to create your first note, or browse the complete setup guides below.

## How to Setup & Guide

Open any guide below (or expand the **How to Setup & Guide** folder in Vault Explorer):

1. [[01 — Quick Setup & Permissions]] — Configure Android permissions, appearance, system font, text scale, and offline performance.
2. [[02 — Markdown, Math & Diagrams]] — Live syntax reference for KaTeX equations, Mermaid diagrams, SVG plots/charts, syntax-highlighted code, CSV tables, and callouts.
3. [[03 — Notion Blocks, Links & Databases]] — Master Edit, Blocks, Split, and Preview modes, inline \`[[wikilinks]]\`, page properties, synced blocks, and 6-view custom databases.
4. [[04 — Android Widgets & Notifications]] — Place all **10 native Android home-screen widgets** and set up scheduled \`@remind\` & Pomodoro notifications.
5. [[05 — Study Suite, AI Capture & Backup]] — Use Flashcards, Pomodoro, Pedometer, Timeline, Citations, GPA Calculator, AI Chat Capture, Vector PDF, and Vault ZIP backups.

## Fast First Steps

- Switch between **Edit**, **Blocks**, and **Preview** using the pill switcher at the top.
- Type \`/\` in the editor for the floating **Slash Block Menu**, \`[[\` for **Wikilink Autocomplete**, or \`@\` for **Date & Reminder Mentions**.
- Press **Ctrl/⌘ + K** (or tap the **Search** icon) to jump between notes, tags, and commands instantly.
- Open **Settings → Widgets & Alerts** to pin any of the **10 home-screen widgets** and verify Android notification channels.
- Open **Settings → Issues & Help** to report bugs or request features directly on GitHub.

---

Created by **nk2552003** · [GitHub Repository](https://github.com/NK2552003/FolioMD) · [Report an Issue](https://github.com/NK2552003/FolioMD/issues)
`,
  },
  {
    id: 'guide-01-setup',
    name: '01 — Quick Setup & Permissions.md',
    folderId: 'f-setup-guide',
    extension: 'md',
    detectedType: 'markdown',
    icon: '⚙️',
    createdAt: NOW - 5000,
    updatedAt: NOW - 5000,
    content: `---
title: Quick Setup & Permissions
tags: [guide, setup, android, permissions]
---

# 01 — Quick Setup & Permissions

Follow this checklist right after installing FolioMD on Android or as a desktop/mobile PWA.

## 1. Enable Device Permissions

Open **Settings → Permissions** (or replay the onboarding wizard in **Settings → Export & Backup**) to configure:

- **Notifications**: Enables native Android alerts for scheduled \`@remind(...)\` notes, study deadlines, and Pomodoro timer completions across 3 dedicated Android channels.
- **Physical Activity / Motion Sensor**: Powers the live accelerometer step counter in **Study → Pedometer**.
- **Persistent Offline Storage**: Protects your local vault from OS cache eviction. On the native Android APK, internal app storage is persistent automatically and exports save to \`Downloads/FolioMD/\`.
- **Open-With \`.md\` & Share-To Handler**: Registered automatically on Android so you can tap any \`.md\` / \`.txt\` file in your file manager or share AI chats and text directly into FolioMD.

> [!NOTE] If a Permission Was Denied Earlier
> Android only displays system permission dialogs a limited number of times. If a button shows **App Settings**, tap it to jump straight to FolioMD's Android App Info screen and toggle the permission on.

## 2. Customize Reading & Layout Comfort

In **Settings → Appearance**:

- **Theme Mode**: Follow Android/OS System Dark/Light theme, or lock Light or Dark mode.
- **Font Family**: Follow your device's native System UI font, DM Sans, or Reading Serif.
- **Text Scale & Padding Density**: Choose \`Compact\`, \`Default\`, \`Large\`, or \`XL\` scaling and adjust reading margins.
- **Auto-Versioning Snapshots**: Keeps automatic rollback checkpoints before major edits so you can inspect diffs and restore earlier drafts anytime.

## 3. Importing Your Existing Files

Open **Vault Explorer** and tap the **Import File** or **Import Folder** button (or drag-and-drop on desktop). FolioMD automatically detects:

- Markdown (\`.md\`, \`.markdown\`, \`.mdx\`)
- Code & JSON (\`.py\`, \`.ts\`, \`.js\`, \`.java\`, \`.cpp\`, \`.rs\`, \`.go\`, \`.sql\`, \`.json\`, etc.)
- Spreadsheets (\`.csv\`, \`.tsv\`) rendered as clean tables
- LaTeX (\`.tex\`) rendered via KaTeX

Next guide: [[02 — Markdown, Math & Diagrams]] · Back to [[Welcome to FolioMD]]
`,
  },
  {
    id: 'guide-02-markdown',
    name: '02 — Markdown, Math & Diagrams.md',
    folderId: 'f-setup-guide',
    extension: 'md',
    detectedType: 'markdown',
    icon: '📐',
    createdAt: NOW - 4000,
    updatedAt: NOW - 4000,
    content: `---
title: Markdown, Math & Diagrams
tags: [guide, markdown, math, diagrams]
---

# 02 — Markdown, Math & Diagrams

FolioMD renders Markdown, academic math, diagrams, charts, code, and interactive widgets live offline.

[[toc]]

## 1. Inline Formatting & Extensions

Combine **bold**, *italic*, ***bold italic***, ~~strikethrough~~, ==highlighted text==, \`inline_code()\`, superscript E = mc^2^, subscript H~2~O, keyboard shortcuts <kbd>Ctrl</kbd> + <kbd>K</kbd>, footnotes[^guide1], and emoji shortcodes like :rocket: :bulb: :check:.

> [!TIP] Callout Styles
> Start a blockquote with \`> [!NOTE]\`, \`> [!TIP]\`, \`> [!IMPORTANT]\`, \`> [!WARNING]\`, or \`> [!DANGER]\` for color-coded callout cards.

## 2. Mathematics & LaTeX (KaTeX)

Inline math renders inside prose like $a^2 + b^2 = c^2$ and $\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}$. Display equations use double dollar signs:

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}
$$

## 3. Diagrams (Mermaid — Loaded On Demand)

Mermaid diagrams load lazily only when a note uses them, keeping startup fast on Android. Tap the expand icon to pan and zoom full screen:

\`\`\`mermaid
flowchart LR
  Write[Write Markdown] --> Preview[Live Preview]
  Preview --> Graph[Knowledge Graph]
  Preview --> Export[Vector PDF / HTML]
\`\`\`

## 4. Interactive Math Plots & Charts

Plot functions using a \`plot\` fence or visualize data with a \`chart\` fence:

\`\`\`plot
title: Sine & Damped Wave
fn: Math.sin(x)
fn2: Math.exp(-0.15 * Math.abs(x)) * Math.cos(2 * x)
xmin: -6
xmax: 6
ymin: -1.2
ymax: 1.2
\`\`\`

## 5. Code Highlighting, CSV Tables & Directory Trees

Fenced code blocks support syntax highlighting and one-tap copy:

\`\`\`typescript
export function greet(name: string): string {
  return \`Hello, \${name} — welcome to FolioMD!\`;
}
\`\`\`

You can also render interactive \`csv\` tables, collapsible \`tree\` hierarchies, and sandboxed \`html-preview\` snippets inside fenced code blocks.

[^guide1]: Footnotes automatically gather at the bottom of the reading view with clickable references.

Previous: [[01 — Quick Setup & Permissions]] · Next: [[03 — Notion Blocks, Links & Databases]]
`,
  },
  {
    id: 'guide-03-notion',
    name: '03 — Notion Blocks, Links & Databases.md',
    folderId: 'f-setup-guide',
    extension: 'md',
    detectedType: 'markdown',
    icon: '🗂️',
    createdAt: NOW - 3000,
    updatedAt: NOW - 3000,
    content: `---
title: Notion Blocks, Links & Databases
tags: [guide, notion, wikilinks, databases]
---

# 03 — Notion Blocks, Links & Databases

FolioMD combines plain-text Markdown portability with Notion-style page organization and structured databases.

## 1. Four Editing & Reading Modes

- **Edit** — Distraction-free Markdown editor with formatting ribbon, slash commands (\`/\`), wikilink autocomplete (\`[[\`), and mention autocomplete (\`@\`).
- **Blocks** — Drag-and-drop WYSIWYG block editor. Drag **⋮⋮** to reorder or tap **⋮⋮** to transform block types, apply block colors, duplicate, or delete.
- **Split** *(Tablet & Desktop)* — Side-by-side live editor and rendered preview.
- **Preview** — Clean editorial reading view with interactive checkboxes, image lightbox, and document inspector.

## 2. Inline Linking & Transclusion

Connect ideas across your vault and view them in the **Knowledge Graph**:

- \`[[Note Title]]\` — Clickable wikilink (creates the note if it does not exist yet).
- \`[[Note Title|Custom Label]]\` — Wikilink with custom display text.
- \`[[Note Title#Section Heading]]\` — Deep-link directly to a specific heading.
- \`![[Note Title#Section]]\` — Live inline transclusion card embedding content from another note.
- \`[Label](Other Note.md)\` — Standard relative Markdown link.
- \`#tag\` — Clickable inline tag for filtering in Vault Explorer and Knowledge Graph.

## 3. Page Headers, Properties & Sub-Pages

Above every note you can add an **Icon**, architectural **Cover**, custom **Properties** (Text, Status, Select, Date, Number, Checkbox, URL), **Sub-pages** (infinite page nesting), **Lock** protection, and **Comments** via the right-hand Document Inspector.

## 4. Custom 6-View Databases

Open the **Databases** tab to build your own offline workspace databases from scratch or from a starter schema:

- **6 Views**: Table, Kanban Board, Gallery, Calendar, Gantt Timeline, and Compact List.
- **12 Property Types**: Text, Select, Status, Priority, Date, Number, Checkbox, URL, Linked Note, Relation, Rollup, and live Formula columns.
- **Embed Anywhere**: Insert \`:::database[db-id]\` or \`:::synced[sync-id]\` inside any note to edit live tables or reusable synced blocks across multiple pages.

Previous: [[02 — Markdown, Math & Diagrams]] · Next: [[04 — Android Widgets & Notifications]]
`,
  },
  {
    id: 'guide-04-widgets',
    name: '04 — Android Widgets & Notifications.md',
    folderId: 'f-setup-guide',
    extension: 'md',
    detectedType: 'markdown',
    icon: '📱',
    createdAt: NOW - 2000,
    updatedAt: NOW - 2000,
    content: `---
title: Android Widgets & Notifications
tags: [guide, widgets, notifications, android]
---

# 04 — Android Widgets & Notifications

FolioMD ships with **10 native Android home-screen widgets** and **background scheduled notifications** synced directly with your offline vault.

## 1. All 10 Android Home-Screen Widgets

You can pin any widget directly from **Settings → Widgets & Alerts** (on Android 8+) or by long-pressing your Android home screen → **Widgets → FolioMD**:

| # | Widget | Size | What It Shows & Does |
| :--- | :--- | :---: | :--- |
| 1 | **Quick Capture** | 4×1 | One-tap New Note, New Task, AI Chat Capture, or Vault Search |
| 2 | **Recent Notes** | 4×2 | Top 3 recent/starred notes with word count — tap any note to open it |
| 3 | **Pomodoro Focus** | 3×2 | Live focus timer readout, today's focus minutes, and Start Focus action |
| 4 | **Tasks & Deadlines** | 4×2 | Upcoming \`@due\` & \`@remind\` items with urgency badges + quick Add |
| 5 | **Daily Flashcard** | 4×2 | Active spaced-repetition prompt, deck name, mastered progress & Study tap |
| 6 | **Pedometer & Steps** | 3×2 | Today's step counter, native progress bar toward goal, distance & kcal |
| 7 | **Vault Overview** | 4×1 | Live counters for total Notes, Words, Tags, and Open Tasks |
| 8 | **Study Hub Launcher** | 4×1 | 4-shortcut dock straight to Notes, Databases, Graph, and Study Suite |
| 9 | **Pinned Note Card** | 4×2 | Displays your pinned/starred note title and live excerpt on home screen |
| 10 | **GPA Progress** | 2×2 | Live cumulative GPA (\`/ 4.00\`), total credits, and course count |

## 2. Scheduled Native Notifications

FolioMD configures **3 dedicated Android notification channels** that you can tune independently in Android Settings or **Settings → Widgets & Alerts**:

- **Note Reminders & Deadlines**: Triggered automatically when you write reminders in any note:

\`\`\`markdown
- [ ] Review chapter summary @due(YYYY-MM-DD)
@remind(YYYY-MM-DD 09:00 | Submit lab report)
\`\`\`

- **Pomodoro Focus Alerts**: Fires when your 25-minute focus session or break completes, even if you switch apps.
- **Study Nudges & Step Goals**: Optional notifications when you reach your daily Pedometer step goal or trigger a test alert.

Tapping any notification opens FolioMD straight to the relevant note, deadline timeline, Pomodoro studio, or Pedometer screen.

Previous: [[03 — Notion Blocks, Links & Databases]] · Next: [[05 — Study Suite, AI Capture & Backup]]
`,
  },
  {
    id: 'guide-05-study-backup',
    name: '05 — Study Suite, AI Capture & Backup.md',
    folderId: 'f-setup-guide',
    extension: 'md',
    detectedType: 'markdown',
    icon: '🎓',
    createdAt: NOW - 1000,
    updatedAt: NOW - 1000,
    content: `---
title: Study Suite, AI Capture & Backup
tags: [guide, study, ai-capture, backup, pdf]
---

# 05 — Study Suite, AI Capture & Backup

Everything inside the **Study** and **Timeline** workspaces populates automatically from your own notes and entries.

## 1. Auto-Synced Flashcards (SM-2 Spaced Repetition)

Write flashcards manually inside **Study → Flashcards** or embed them directly inside any Markdown note using any of these three formats:

\`\`\`markdown
Term :: Definition written on one line

Q: Front of card question?
A: Back of card answer.
\`\`\`

Or use a fenced \`flashcard\` code block with \`Q:\` and \`A:\` lines. Cards appear automatically in **Study → Flashcards** with SM-2 interval scheduling (\`Again\`, \`Hard\`, \`Good\`, \`Easy\`).

## 2. Timeline, Pomodoro, Pedometer, Citations & GPA

- **Study Timeline**: Tracks manual exams/milestones plus any note checkbox containing \`@due(YYYY-MM-DD)\` or \`@remind(...)\` in List, Kanban Board, and Monthly Calendar views.
- **Pomodoro Focus Studio**: Stays docked as a floating pill timer while you write, logs completed sessions, and fires native completion notifications.
- **Pedometer**: Tracks active study-break steps using your phone's accelerometer or quick walk logs.
- **Academic Citations**: Store sources and copy formatted **APA**, **MLA**, **IEEE**, or **BibTeX** references or insert \`[@key]\` into your active note.
- **GPA Calculator**: Add courses and adjust assignment/exam weights and scores live.

## 3. AI Chat Capture

Share a conversation from **ChatGPT**, **Claude**, **Gemini**, **Perplexity**, **DeepSeek**, **Copilot**, or **Grok** directly to FolioMD on Android (or tap the **Robot** icon in the top bar and paste). FolioMD structures each prompt and answer into clean Markdown automatically.

## 4. Exporting & Backing Up Your Vault

- **Vector PDF**: Tap the **Export** icon in any note to preview A4/Letter Light or Dark paper and print selectable vector PDFs via Android's native Print Manager.
- **Offline HTML / Raw \`.md\` / Bundle \`.zip\`**: Export single notes with embedded diagrams and images.
- **Full Vault ZIP Backup**: Open **Settings → Export & Backup → Export Vault ZIP** to save every folder, note, attachment, database, and study log to \`Downloads/FolioMD/\`.

Previous: [[04 — Android Widgets & Notifications]] · Back to [[Welcome to FolioMD]]
`,
  },
];

// Clean zero-hardcoded initial state — populated strictly by user activity
export const INITIAL_MANUAL_EVENTS: StudyEvent[] = [];
export const INITIAL_MANUAL_CARDS: FlashcardItem[] = [];
export const INITIAL_POMODORO_SESSIONS: PomodoroSession[] = [];
export const INITIAL_CITATIONS: CitationItem[] = [];
export const INITIAL_COURSES: CourseGrade[] = [];
