export interface NoteTemplate {
  id: string;
  name: string;
  category: 'Lecture' | 'STEM' | 'Research' | 'Planning';
  description: string;
  defaultFileName: string;
  content: string;
}

export interface SlashCommandItem {
  id: string;
  label: string;
  category: 'Structure' | 'Math & Science' | 'Diagrams & Trees' | 'Code & Data' | 'Student';
  shortcut?: string;
  snippet: string;
}

function localDateOffset(days = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    id: 'cornell-lecture',
    name: 'Cornell Lecture Notes',
    category: 'Lecture',
    description: 'Classic 3-part Cornell method with cue questions, detailed notes, and synthesis summary.',
    defaultFileName: 'Cornell Lecture Notes.md',
    content: `---
title: Lecture Topic Title
course: General
date: ${localDateOffset(0)}
tags: [lecture, cornell]
status: In Progress
---

# Lecture Topic Title

> [!NOTE] Session Metadata
> Instructor: Name · Date: ${localDateOffset(0)} · Related: [[Welcome to FolioMD]]

## Cue Questions & Key Concepts

- What is the core invariant or mechanism?
- How does this relate to prior lectures?
- What edge cases break the standard assumption?

## Detailed Lecture Notes

### 1. Core Definition

Explain the main concept here. Use inline math like $O(n \\log n)$ or link concepts with [[Related Note]].

\`\`\`mermaid
flowchart LR
  Input[Problem Statement] --> Model[Formal Model]
  Model --> Solution[Algorithm / Proof]
  Solution --> Verify[Complexity Check]
\`\`\`

### 2. Worked Example

$$
T(n) = 2T\\left(\\frac{n}{2}\\right) + O(n) \\implies T(n) = \\Theta(n \\log n)
$$

## Auto-Extracted Flashcards

Key Term :: Concise, testable definition that automatically enters your Flashcards deck.

Q: Why does this method outperform the naive approach?
A: Because it eliminates redundant subproblems via structured partitioning.

## Action Items
- [ ] Review lecture slides and finish practice set @due(${localDateOffset(5)})

## Summary (Write in 3 Sentences)

Summarize the entire lecture in your own words within 24 hours to lock in retention.
`,
  },
  {
    id: 'math-proof-sheet',
    name: 'Math Theorem & Proof Sheet',
    category: 'STEM',
    description: 'Formal definitions, theorems, KaTeX proof blocks, and interactive function plot.',
    defaultFileName: 'Math Proof Sheet.md',
    content: `---
title: Theorem & Proof Sheet
course: Mathematics
date: ${localDateOffset(0)}
tags: [math, proof, calculus]
---

# Theorem & Proof Sheet

> [!THEOREM] Spectral Theorem (Real Symmetric Matrices)
> Every real symmetric matrix $A \\in \\mathbb{R}^{n \\times n}$ is orthogonally diagonalizable: $A = Q \\Lambda Q^T$ where $Q^T Q = I$ and $\\Lambda = \\operatorname{diag}(\\lambda_1, \\dots, \\lambda_n)$.

> [!PROOF] Outline
> Proceed by induction on dimension $n$. For $n = 1$, every $1 \\times 1$ matrix is trivially diagonal. For $n > 1$, let $v_1$ be a unit eigenvector for real eigenvalue $\\lambda_1$, and extend to an orthonormal basis $\\{v_1, u_2, \\dots, u_n\\}$. $\\blacksquare$

## Key Identities

$$
\\det(A - \\lambda I) = 0, \\qquad \\operatorname{tr}(A) = \\sum_{i=1}^{n} \\lambda_i, \\qquad \\det(A) = \\prod_{i=1}^{n} \\lambda_i
$$

## Function Visualization

\`\`\`plot
title: Damped Harmonic Envelope
fn: Math.exp(-0.2 * x) * Math.cos(2 * x)
fn2: Math.exp(-0.2 * x)
xmin: 0
xmax: 12
ymin: -1.2
ymax: 1.2
\`\`\`

## Concept Checks
Orthogonal Matrix :: A square matrix $Q$ whose columns form an orthonormal set ($Q^T Q = I$).
`,
  },
  {
    id: 'algorithm-analysis',
    name: 'CS Algorithm & Tree Breakdown',
    category: 'STEM',
    description: 'Complexity table, visual decision tree, runnable code block, and edge-case checklist.',
    defaultFileName: 'Algorithm Breakdown.md',
    content: `---
title: Algorithm Breakdown
course: Computer Science
date: ${localDateOffset(0)}
tags: [algorithms, cs, coding]
---

# Algorithm Breakdown

## Problem & Intuition

Describe input constraints, invariants, and link related topics like [[Related Concept]].

## Complexity Summary

| Case | Time Complexity | Space Complexity | Notes |
| :--- | :---: | :---: | :--- |
| Best | $O(n)$ | $O(1)$ | Already sorted / early exit |
| Average | $O(n \\log n)$ | $O(\\log n)$ | Balanced recursion tree |
| Worst | $O(n^2)$ | $O(n)$ | Adversarial pivot selection |

## Execution Tree

\`\`\`mermaid
graph TD
  Root["divide(0..7)"] --> L["left(0..3)"]
  Root --> R["right(4..7)"]
  L --> LL["(0..1)"]
  L --> LR["(2..3)"]
  R --> RL["(4..5)"]
  R --> RR["(6..7)"]
\`\`\`

## Implementation

\`\`\`python
def binary_search(nums: list[int], target: int) -> int:
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = lo + (hi - lo) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
\`\`\`

## Edge Cases
- [ ] Empty input array
- [ ] Single element
- [ ] Duplicate values @due(${localDateOffset(7)})
`,
  },
  {
    id: 'lab-report',
    name: 'Scientific Lab Report',
    category: 'STEM',
    description: 'Hypothesis, apparatus, CSV data table, chart visualization, and error analysis.',
    defaultFileName: 'Lab Report.md',
    content: `---
title: Experimental Lab Report
course: Science Lab
due: ${localDateOffset(10)}
tags: [lab, science, experiment]
---

# Experimental Lab Report

## 1. Objective & Hypothesis

Measure the relationship between independent variable $x$ and observed response $y$ with uncertainty $\\sigma_y$.

## 2. Raw Measurements

\`\`\`csv
Trial,Voltage (V),Current (mA),Resistance (Ohm)
1,1.5,14.8,101.4
2,3.0,29.9,100.3
3,4.5,44.6,100.9
4,6.0,60.1,99.8
5,7.5,74.5,100.7
\`\`\`

## 3. Data Plot

\`\`\`chart
title: Measured Current vs Voltage
type: line
labels: 1.5V, 3.0V, 4.5V, 6.0V, 7.5V
values: 14.8, 29.9, 44.6, 60.1, 74.5
unit: mA
\`\`\`

## 4. Error Propagation

$$
\\sigma_R = R \\sqrt{\\left(\\frac{\\sigma_V}{V}\\right)^2 + \\left(\\frac{\\sigma_I}{I}\\right)^2}
$$

## Checklist
- [ ] Verify instrument calibration uncertainty @due(${localDateOffset(8)})
- [ ] Export final PDF and submit @due(${localDateOffset(10)})
`,
  },
  {
    id: 'literature-review',
    name: 'Research Paper Summary',
    category: 'Research',
    description: 'Structured synthesis with citations, methodology diagram, critique, and key takeaways.',
    defaultFileName: 'Paper Review.md',
    content: `---
title: Research Paper Review
course: Research
date: ${localDateOffset(0)}
tags: [research, paper, reading]
---

# Research Paper Review

> [!INFO] Citation Reference
> Insert your BibTeX/APA reference from the Citations tab using inline keys like \`[@vaswani2017]\`.

## Research Question
What problem are the authors solving, and why did existing baselines fall short?

## Methodology Pipeline

\`\`\`mermaid
flowchart LR
  Data[Dataset & Preprocessing] --> Arch[Proposed Architecture]
  Arch --> Eval[Benchmarks & Ablations]
  Eval --> Insight[Key Finding]
\`\`\`

## Strengths & Limitations
- **Strength**: Clear ablation study separating architectural gains from dataset scale.
- **Limitation**: High compute footprint limits edge/mobile reproducibility.

## Key Quote
> "Attention allows modeling of dependencies without regard to their distance in the input or output sequences."
`,
  },
  {
    id: 'exam-cheatsheet',
    name: 'Exam Quick-Reference Sheet',
    category: 'Planning',
    description: 'High-density formulas, flashcards, and topic checklists for final exam prep.',
    defaultFileName: 'Exam Cheat Sheet.md',
    content: `---
title: Final Exam Quick-Reference
course: Exam Prep
due: ${localDateOffset(14)}
tags: [exam, revision, formulas]
---

# Final Exam Quick-Reference

## Must-Know Formulas

| Topic | Formula | Condition |
| :--- | :--- | :--- |
| Integration by Parts | $\\int u\\,dv = uv - \\int v\\,du$ | $u, v$ differentiable |
| Bayes' Theorem | $P(A\\mid B) = \\frac{P(B\\mid A)P(A)}{P(B)}$ | $P(B) > 0$ |
| Euler's Formula | $e^{i\\theta} = \\cos\\theta + i\\sin\\theta$ | $\\theta \\in \\mathbb{R}$ |

## Rapid-Fire Flashcards
Big-O Notation :: Asymptotic upper bound on algorithm growth rate as input size approaches infinity.
Eigenvalue :: Scalar $\\lambda$ satisfying $Av = \\lambda v$ for a nonzero eigenvector $v$.

## Revision Plan
- [ ] Complete Practice Exam A timed @due(${localDateOffset(9)})
- [ ] Review missed problems and flashcards @due(${localDateOffset(12)})
`,
  },
  {
    id: 'notion-project-hub',
    name: 'Project Roadmap & OKRs',
    category: 'Planning',
    description: 'Notion-style workspace hub with 2-column summary, progress bars, toggles, and deliverables.',
    defaultFileName: 'Project Roadmap.md',
    content: `---
title: Project Roadmap & OKRs
course: Project
due: ${localDateOffset(14)}
tags: [project, roadmap, notion]
status: In Progress
---

# Project Roadmap & OKRs

> [!IDEA] North Star Objective
> Ship a complete, well-tested prototype with full documentation and benchmark results before final demo day.

:::progress Overall Completion | 25%

:::columns
### Key Objectives
- Finalize architecture and schema
- Reach high automated test coverage
- Publish reproducible benchmark notes
|||
### Core Links & Resources
- [[Welcome to FolioMD]]
- [[Related Spec Note]]
- Target Demo: ${localDateOffset(14)}
:::

:::toggle Sprint Milestones & Weekly Retrospectives
- **Milestone 1**: Core architecture and setup completed.
- **Milestone 2**: UI polish, offline storage, and testing.
- **Milestone 3**: Final presentation and walkthrough.
:::

:::bookmark
title: Project Documentation & Design Spec
url: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps
description: Reference architecture for offline-first storage, service workers, and installable PWA performance.
:::

## Active Action Items
- [x] Draft technical specification
- [ ] Run latency benchmarks on mobile hardware @due(${localDateOffset(7)})
- [ ] Record walkthrough demo @due(${localDateOffset(12)})
`,
  },
  {
    id: 'notion-meeting-notes',
    name: 'Meeting Notes & Decisions',
    category: 'Planning',
    description: 'Structured agenda, collapsible discussion notes, key decisions callout, and assigned tasks.',
    defaultFileName: 'Meeting Notes.md',
    content: `---
title: Study Group Sync
course: Team Sync
date: ${localDateOffset(0)}
tags: [meeting, notes, action-items]
status: Active
---

# Study Group Sync

:::columns
**Date:** ${localDateOffset(0)}  
**Facilitator:** Lead Organizer
|||
**Goal:** Align on weekly milestones  
**Next Sync:** ${localDateOffset(7)}
:::

> [!IMPORTANT] Key Decisions Made
> 1. Split practice problems by chapter and review solutions together.
> 2. Maintain shared flashcards inside the vault for spaced repetition.

## Agenda & Discussion

:::toggle Topic 1: Key Discussion Points
- Summarize main questions and blockers.
- Assign follow-up owners.
:::

:::toggle Topic 2: Next Steps
- Confirm deliverables and deadlines.
- Share summary notes with the group.
:::

## Follow-Up Tasks
- [ ] Share annotated summary notes @due(${localDateOffset(3)})
- [ ] Complete review checklist @due(${localDateOffset(6)})
`,
  },
];

export const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: 'h1',
    label: 'Heading 1',
    category: 'Structure',
    shortcut: '# ',
    snippet: '# Section Title\n',
  },
  {
    id: 'h2',
    label: 'Heading 2',
    category: 'Structure',
    shortcut: '## ',
    snippet: '## Subsection Title\n',
  },
  {
    id: 'h3',
    label: 'Heading 3',
    category: 'Structure',
    shortcut: '### ',
    snippet: '### Detail Heading\n',
  },
  {
    id: 'toggle-block',
    label: 'Toggle List (Collapsible Accordion)',
    category: 'Structure',
    shortcut: '/toggle',
    snippet: '\n:::toggle Click to expand toggle section\n- Hidden detail or study answer inside toggle\n- Supports **bold**, math $E=mc^2$, and [[Wikilinks]]\n:::\n',
  },
  {
    id: 'columns-2',
    label: '2-Column Notion Layout',
    category: 'Structure',
    shortcut: '/2col',
    snippet: '\n:::columns\n### Left Column\nKey points, concepts, or summary notes go here.\n|||\n### Right Column\nExamples, equations, or side-by-side comparisons go here.\n:::\n',
  },
  {
    id: 'columns-3',
    label: '3-Column Notion Layout',
    category: 'Structure',
    shortcut: '/3col',
    snippet: '\n:::columns\n**Column 1**\nConcept overview\n|||\n**Column 2**\nKey formula or metric\n|||\n**Column 3**\nActionable takeaway\n:::\n',
  },
  {
    id: 'web-bookmark',
    label: 'Web Bookmark Card',
    category: 'Structure',
    shortcut: '/bookmark',
    snippet: '\n:::bookmark\ntitle: Reference Resource Title\nurl: https://en.wikipedia.org/wiki/Markdown\ndescription: Short summary of why this reference link matters for your notes.\n:::\n',
  },
  {
    id: 'progress-bar',
    label: 'Progress Bar Widget',
    category: 'Structure',
    shortcut: '/progress',
    snippet: '\n:::progress Chapter Revision Progress | 65%\n',
  },
  {
    id: 'callout-note',
    label: 'Callout Box (Note / Idea / Warning)',
    category: 'Structure',
    shortcut: '/callout',
    snippet: '\n> [!IDEA] Key Insight\n> Concise explanation, takeaway, or theorem statement here.\n',
  },
  {
    id: 'table',
    label: 'Markdown Table',
    category: 'Structure',
    shortcut: '/table',
    snippet: '\n| Column A | Column B | Metric |\n| :--- | :--- | ---: |\n| Item 1 | Description | 98.5 |\n| Item 2 | Description | 94.2 |\n',
  },
  {
    id: 'toc',
    label: 'Auto Table of Contents',
    category: 'Structure',
    shortcut: '/toc',
    snippet: '\n[[toc]]\n',
  },
  {
    id: 'synced-block',
    label: 'Synced Block (Live Across Pages)',
    category: 'Structure',
    shortcut: '/synced',
    snippet: '\n:::synced[sync-study-checklist]\n',
  },
  {
    id: 'inline-database',
    label: 'Inline Embedded Database',
    category: 'Structure',
    shortcut: '/db',
    snippet: '\n:::database[db-courses]\n',
  },
  {
    id: 'rich-embed-youtube',
    label: 'Embed YouTube / Video / Figma / PDF',
    category: 'Structure',
    shortcut: '/embed',
    snippet: '\n:::embed[youtube](https://www.youtube.com/watch?v=fNk_zzaMoSs)\n',
  },
  {
    id: 'inline-reminder',
    label: 'Inline Date Reminder (@remind)',
    category: 'Structure',
    shortcut: '/remind',
    snippet: `@remind(${localDateOffset(1)} 09:00 | Review key concepts)`,
  },
  {
    id: 'divider',
    label: 'Horizontal Divider',
    category: 'Structure',
    shortcut: '---',
    snippet: '\n---\n',
  },
  {
    id: 'today-date',
    label: 'Insert Today Mention (@today)',
    category: 'Structure',
    shortcut: '/today',
    snippet: `@date(${localDateOffset(0)})`,
  },
  {
    id: 'math-block',
    label: 'KaTeX Equation Block',
    category: 'Math & Science',
    shortcut: '$$',
    snippet: '\n$$\n\\int_{0}^{\\infty} e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}\n$$\n',
  },
  {
    id: 'math-matrix',
    label: 'KaTeX Matrix / System',
    category: 'Math & Science',
    snippet: '\n$$\nA = \\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}, \\quad \\det(A) = -2\n$$\n',
  },
  {
    id: 'plot-fn',
    label: 'Interactive Math Function Plot',
    category: 'Math & Science',
    snippet: '\n```plot\ntitle: Sine & Cosine Wave\nfn: Math.sin(x)\nfn2: Math.cos(x)\nxmin: -6.28\nxmax: 6.28\nymin: -1.5\nymax: 1.5\n```\n',
  },
  {
    id: 'mermaid-flow',
    label: 'Mermaid Flowchart',
    category: 'Diagrams & Trees',
    snippet: '\n```mermaid\nflowchart LR\n  A[Start] --> B{Condition}\n  B -->|Yes| C[Process]\n  B -->|No| D[Fallback]\n```\n',
  },
  {
    id: 'mermaid-tree',
    label: 'Mermaid Binary Tree',
    category: 'Diagrams & Trees',
    snippet: '\n```mermaid\ngraph TD\n  Root((50)) --> L((30))\n  Root --> R((70))\n  L --> LL((20))\n  L --> LR((40))\n  R --> RL((60))\n  R --> RR((80))\n```\n',
  },
  {
    id: 'mermaid-mindmap',
    label: 'Mermaid Mindmap',
    category: 'Diagrams & Trees',
    snippet: '\n```mermaid\nmindmap\n  root((Study Topic))\n    Foundations\n      Definitions\n      Theorems\n    Applications\n      Practice Problems\n      Lab Work\n```\n',
  },
  {
    id: 'mermaid-seq',
    label: 'Mermaid Sequence Diagram',
    category: 'Diagrams & Trees',
    snippet: '\n```mermaid\nsequenceDiagram\n  Client->>Server: GET /api/notes\n  Server-->>Client: 200 OK (JSON)\n```\n',
  },
  {
    id: 'mermaid-gantt',
    label: 'Mermaid Gantt Timeline',
    category: 'Diagrams & Trees',
    snippet: `\n\`\`\`mermaid\ngantt\n  title Study Sprint\n  dateFormat YYYY-MM-DD\n  section Revision\n  Chapter Notes :a1, ${localDateOffset(0)}, 4d\n  Mock Exam     :after a1, 2d\n\`\`\`\n`,
  },
  {
    id: 'dir-tree',
    label: 'Interactive Directory Tree',
    category: 'Diagrams & Trees',
    snippet: '\n```tree\nproject-root/\n├── src/\n│   ├── main.ts\n│   └── parser.ts\n├── tests/\n│   └── parser.spec.ts\n└── README.md\n```\n',
  },
  {
    id: 'chart-data',
    label: 'Data Chart (Bar / Line)',
    category: 'Code & Data',
    snippet: '\n```chart\ntitle: Quiz Scores\ntype: bar\nlabels: Q1, Q2, Q3, Q4, Midterm\nvalues: 86, 91, 88, 95, 93\nunit: %\n```\n',
  },
  {
    id: 'code-python',
    label: 'Python Code Block',
    category: 'Code & Data',
    snippet: '\n```python\ndef solve(arr: list[int]) -> int:\n    return sum(x for x in arr if x > 0)\n```\n',
  },
  {
    id: 'html-sandbox',
    label: 'Live HTML/CSS Preview Widget',
    category: 'Code & Data',
    snippet: '\n```html-preview\n<div style="font-family: sans-serif; padding: 12px; border: 1px solid #cbd5e1; border-radius: 6px;">\n  <strong>Interactive HTML Widget</strong>\n  <p style="margin: 6px 0 0; color: #475569; font-size: 13px;">Edit this code block to see live updates.</p>\n</div>\n```\n',
  },
  {
    id: 'csv-table',
    label: 'CSV Auto-Table',
    category: 'Code & Data',
    snippet: '\n```csv\nAlgorithm,Time,Space\nMerge Sort,O(n log n),O(n)\nQuick Sort,O(n log n),O(log n)\nHeap Sort,O(n log n),O(1)\n```\n',
  },
  {
    id: 'task-due',
    label: 'Task with Timeline Due Date',
    category: 'Student',
    snippet: `\n- [ ] Complete assignment deliverable @due(${localDateOffset(7)})\n`,
  },
  {
    id: 'flashcard-qa',
    label: 'Auto-Synced Flashcard Block',
    category: 'Student',
    snippet: '\n```flashcard\nQ: What is the time complexity of AVL tree lookup?\nA: O(log n) worst-case because subtree heights differ by at most 1.\n```\n',
  },
  {
    id: 'wikilink',
    label: 'Insert Wikilink [[Note]]',
    category: 'Student',
    shortcut: '[[',
    snippet: '[[Welcome to FolioMD]]',
  },
];
