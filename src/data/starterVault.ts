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
  { id: 'f-root-guide', name: '00 — Reference', parentId: null, expanded: true, createdAt: NOW - 86400000 * 6 },
  { id: 'f-cs301', name: 'CS301 Algorithms', parentId: null, expanded: true, createdAt: NOW - 86400000 * 5 },
  { id: 'f-math204', name: 'MATH204 Linear & Calc', parentId: null, expanded: true, createdAt: NOW - 86400000 * 4 },
  { id: 'f-phys102', name: 'PHYS102 Quantum', parentId: null, expanded: true, createdAt: NOW - 86400000 * 3 },
  { id: 'f-planning', name: 'Study Plans', parentId: null, expanded: true, createdAt: NOW - 86400000 * 2 },
];

export const INITIAL_FILES: VaultFile[] = [
  {
    id: 'note-showcase',
    name: 'Welcome & 100+ Syntax Showcase.md',
    folderId: 'f-root-guide',
    extension: 'md',
    detectedType: 'markdown',
    pinned: true,
    starred: true,
    createdAt: NOW - 86400000 * 6,
    updatedAt: NOW - 3600000,
    content: `---
title: FolioMD — 100+ Syntax & Preview Reference
course: Reference
date: 2026-12-07
tags: [reference, markdown, math, diagrams, coding]
status: Complete
---

# FolioMD — 100+ Syntax & Preview Reference

Welcome to **FolioMD**, your offline-first Markdown studio, knowledge graph, and student command center. Everything below renders live in both **Light** and **Dark** themes with zero gradients and crisp Ink & Paper typography.

Explore multiple inline Markdown linking formats: standard wikilinks [[CS301 — Trees & Graph Algorithms]] · [[MATH204 — Linear Algebra & Calculus]] · [[CS301 — Dynamic Programming]], custom alias [[PHYS102 — Quantum Mechanics Intro|Quantum Wavefunctions]], section deep-link [[CS301 — Trees & Graph Algorithms#2. Python Implementation]], and relative Markdown link [Finals Study Plan](Semester Study Plan & Deadlines.md).

### Live Inline Note Transclusion (\`![[Note#Section]]\`)

![[CS301 — Dynamic Programming#1. Two Pillars of Dynamic Programming]]

[[toc]]

---

## 1. Typography, Inline Formatting & Academic Extensions

Standard Markdown plus academic extensions: **bold**, *italic*, ***bold italic***, ~~strikethrough~~, ==highlighted revision text==, \`inline_code()\`, superscript E = mc^2^, subscript H~2~O, keyboard shortcuts <kbd>Ctrl</kbd> + <kbd>K</kbd>, inline citations [@cormen2022], footnotes[^1], and emoji shortcodes like :rocket: :books: :bulb: :check:.

> [!TIP] Interactive Editor Widgets
> Type \`/\` anywhere in the editor for the floating **Slash Command Menu**, type \`[[\` for **Wikilink Autocomplete**, or highlight text to open the **Floating Formatting Bar**.

> [!WARNING] Zero-Sync Friction
> Tasks containing \`@due(YYYY-MM-DD)\` automatically sync to your **Timeline**, and \`Term :: Definition\` or \`Q:/A:\` pairs automatically populate your **Flashcards**.

### Interactive Task List (Click Checkboxes to Mutate Source!)

- [x] Explore the 100+ syntax preview engine
- [ ] Click any \`[[Wikilink]]\` or open the **Graph** view @due(2026-12-10)
- [ ] Import local \`.md\`, \`.py\`, \`.csv\`, or \`.json\` files from your device @due(2026-12-12)

---

## 2. Mathematics & LaTeX (KaTeX Engine)

Inline equations render smoothly inside prose: $\\nabla \\cdot \\mathbf{E} = \\frac{\\rho}{\\varepsilon_0}$, $\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}$, and $\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1$.

### Display Equations, Matrices & Aligned Proofs

$$
\\begin{aligned}
\\mathcal{F}\\{f(t)\\}(\\omega) &= \\int_{-\\infty}^{\\infty} f(t)\\, e^{-i\\omega t}\\,dt \\\\
\\mathbf{A}\\mathbf{x} &= \\begin{bmatrix} a_{11} & a_{12} \\\\ a_{21} & a_{22} \\end{bmatrix} \\begin{bmatrix} x_1 \\\\ x_2 \\end{bmatrix} = \\lambda \\mathbf{x}
\\end{aligned}
$$

> [!THEOREM] Fundamental Theorem of Calculus
> If $f$ is continuous on $[a, b]$ and $F'(x) = f(x)$, then $\\int_a^b f(x)\\,dx = F(b) - F(a)$.

---

## 3. Graphs, Trees, Mindmaps & Diagrams (Mermaid)

Click **Expand** on any diagram below to inspect it in full-screen pan & zoom mode.

### Binary Search Tree & Traversal

\`\`\`mermaid
graph TD
  N50((50)) --> N30((30))
  N50 --> N70((70))
  N30 --> N20((20))
  N30 --> N40((40))
  N70 --> N60((60))
  N70 --> N85((85))
  N40 --> N35((35))
\`\`\`

### Study Knowledge Mindmap

\`\`\`mermaid
mindmap
  root((FolioMD Vault))
    CS301
      Trees & Graphs
      Dynamic Programming
    MATH204
      Eigenvalues
      Series & Integrals
    PHYS102
      Wave Functions
      Operators
\`\`\`

### System Sequence Diagram

\`\`\`mermaid
sequenceDiagram
  participant S as Student
  participant E as Editor
  participant I as Vault Indexer
  participant G as Knowledge Graph
  S->>E: Writes [[Wikilink]] & @due()
  E->>I: Reactive Parse (< 5ms)
  I-->>G: Updates Nodes & Backlinks
  I-->>S: Syncs Timeline & Flashcards
\`\`\`

---

## 4. Interactive Math Function Plots & Data Charts

### Live Mathematical Function Plotter (\`plot\`)

\`\`\`plot
title: Damped Oscillation vs Envelope
fn: Math.exp(-0.18 * x) * Math.sin(2.5 * x)
fn2: Math.exp(-0.18 * x)
xmin: 0
xmax: 12
ymin: -1.1
ymax: 1.1
\`\`\`

### Structured Data Chart (\`chart\`)

\`\`\`chart
title: Weekly Study Hours by Subject
type: bar
labels: CS301, MATH204, PHYS102, Research, Writing
values: 9.5, 7.2, 6.4, 4.8, 3.5
unit: hrs
\`\`\`

---

## 5. Interactive Directory Tree & CSV Auto-Tables

### Project Directory Tree (\`tree\`)

\`\`\`tree
student-vault/
├── 00 — Reference/
│   └── Welcome & 100+ Syntax Showcase.md
├── CS301 Algorithms/
│   ├── CS301 — Trees & Graph Algorithms.md
│   └── CS301 — Dynamic Programming.md
├── MATH204 Linear & Calc/
│   └── MATH204 — Linear Algebra & Calculus.md
└── Study Plans/
    └── Semester Study Plan & Deadlines.md
\`\`\`

### Auto-Detected CSV Dataset (\`csv\`)

\`\`\`csv
Data Structure,Access,Search,Insert,Delete
Dynamic Array,O(1),O(n),O(n),O(n)
Hash Table,N/A,O(1),O(1),O(1)
Balanced BST (AVL),O(log n),O(log n),O(log n),O(log n)
Binary Heap,O(1) min,O(n),O(log n),O(log n)
\`\`\`

---

## 6. Syntax Highlighting (100+ Languages) & Live HTML Sandbox

\`\`\`typescript
interface GraphEdge<T> {
  to: T;
  weight: number;
}

export function relax(dist: Map<string, number>, u: string, edge: GraphEdge<string>): boolean {
  const next = (dist.get(u) ?? Infinity) + edge.weight;
  if (next < (dist.get(edge.to) ?? Infinity)) {
    dist.set(edge.to, next);
    return true;
  }
  return false;
}
\`\`\`

### Live Runnable HTML/CSS Preview (\`html-preview\`)

\`\`\`html-preview
<div style="font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; color: #0f172a;">
  <div>
    <div style="font-weight: 600; font-size: 14px;">Live Sandboxed Preview</div>
    <div style="font-size: 12px; color: #475569;">Renders custom HTML & CSS blocks directly inside Markdown</div>
  </div>
  <span style="font-family: monospace; font-size: 12px; font-weight: 600; color: #1d4ed8;">LIVE</span>
</div>
\`\`\`

---

## 7. Auto-Extracted Flashcards & Definition Lists

\`\`\`flashcard
Q: How do you create a clickable cross-note link in FolioMD?
A: Wrap the target note title in double square brackets: [[Note Title]].
\`\`\`

Markdown AST :: An abstract syntax tree representation of Markdown blocks and inline tokens used for deterministic rendering.

[^1]: Footnotes automatically anchor to the bottom of the Reading View with crisp typography.
`,
  },
  {
    id: 'note-cs301-trees',
    name: 'CS301 — Trees & Graph Algorithms.md',
    folderId: 'f-cs301',
    extension: 'md',
    detectedType: 'markdown',
    starred: true,
    createdAt: NOW - 86400000 * 5,
    updatedAt: NOW - 7200000,
    content: `---
title: Trees & Graph Algorithms
course: CS301
due: 2026-12-14
tags: [cs301, algorithms, trees, graphs]
status: Reviewing
---

# CS301 — Trees & Graph Algorithms

Related notes: [[CS301 — Dynamic Programming]], [[MATH204 — Linear Algebra & Calculus]], [[Semester Study Plan & Deadlines]].

## 1. Shortest Path Graph (Dijkstra)

Dijkstra's algorithm finds shortest paths from a source vertex $s$ in a weighted graph $G = (V, E)$ with non-negative edge weights $w(u, v) \\ge 0$.

$$
\\text{Time Complexity} = O\\big((|V| + |E|) \\log |V|\\big) \\quad \\text{with binary min-heap}
$$

\`\`\`mermaid
graph LR
  S((S)) -->|4| A((A))
  S -->|2| B((B))
  B -->|1| A
  A -->|5| C((C))
  B -->|8| C
  A -->|2| D((D))
  D -->|1| C
\`\`\`

## 2. Python Implementation

\`\`\`python
import heapq

def dijkstra(graph: dict[str, list[tuple[str, int]]], start: str) -> dict[str, int]:
    dist = {start: 0}
    pq = [(0, start)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, float("inf")):
            continue
        for v, w in graph.get(u, []):
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                heapq.heappush(pq, (nd, v))
    return dist
\`\`\`

## 3. Balanced Tree Comparison

| Tree | Height Bound | Lookup | Rebalance Strategy |
| :--- | :---: | :---: | :--- |
| AVL Tree | $\\le 1.44 \\log_2(n)$ | $O(\\log n)$ | Strict balance factor $\\in \\{-1, 0, 1\\}$ |
| Red-Black Tree | $\\le 2 \\log_2(n+1)$ | $O(\\log n)$ | Color invariants & fewer rotations |
| B-Tree (order $m$) | $O(\\log_m n)$ | $O(\\log n)$ | Disk-block multi-way splitting |

## Study Tasks
- [ ] Implement AVL double-rotation (LR & RL) for Lab 5 @due(2026-12-14)
- [ ] Prove Dijkstra correctness by loop invariant @due(2026-12-16)

## Flashcards
AVL Balance Factor :: The height difference $h(\\text{left}) - h(\\text{right})$, maintained within $\\{-1, 0, 1\\}$ after every insert or delete.
Topological Sort :: A linear ordering of vertices in a Directed Acyclic Graph (DAG) such that for every directed edge $u \\to v$, $u$ precedes $v$.

Q: When does Dijkstra's algorithm fail to produce optimal shortest paths?
A: When the graph contains negative-weight edges; use Bellman-Ford ($O(|V||E|)$) instead.
`,
  },
  {
    id: 'note-math204',
    name: 'MATH204 — Linear Algebra & Calculus.md',
    folderId: 'f-math204',
    extension: 'md',
    detectedType: 'markdown',
    createdAt: NOW - 86400000 * 4,
    updatedAt: NOW - 10800000,
    content: `---
title: Linear Algebra & Multivariable Calculus
course: MATH204
due: 2026-12-17
tags: [math204, math, linear-algebra, calculus]
status: Active
---

# MATH204 — Linear Algebra & Calculus

Connected to [[PHYS102 — Quantum Mechanics Intro]] (Hermitian operators) and [[Cornell Lecture — Neural Networks]] (Jacobian backpropagation).

## 1. Singular Value Decomposition (SVD)

Every matrix $A \\in \\mathbb{R}^{m \\times n}$ admits a factorization:

$$
A = U \\Sigma V^T
$$

where $U \\in \\mathbb{R}^{m \\times m}$ and $V \\in \\mathbb{R}^{n \\times n}$ are orthogonal, and $\\Sigma$ contains the non-negative singular values $\\sigma_1 \\ge \\sigma_2 \\ge \\dots \\ge \\sigma_r > 0$.

> [!NOTE] Geometric Meaning
> Any linear transformation can be decomposed into a **rotation** ($V^T$), an **axis-aligned scaling** ($\\Sigma$), and a second **rotation** ($U$).

## 2. Sinc Function & Taylor Approximation

$$
\\operatorname{sinc}(x) = \\frac{\\sin(x)}{x} = \\sum_{k=0}^{\\infty} \\frac{(-1)^k x^{2k}}{(2k+1)!}
$$

\`\`\`plot
title: Sinc Function vs Cosine Envelope
fn: x === 0 ? 1 : Math.sin(x) / x
fn2: 0.5 * Math.cos(0.5 * x)
xmin: -12
xmax: 12
ymin: -0.6
ymax: 1.2
\`\`\`

## 3. Problem Set Tasks
- [ ] Complete Problem Set 9: SVD & Low-Rank Approximation @due(2026-12-17)
- [ ] Practice Stokes' Theorem line integrals @due(2026-12-20)

## Flashcards
Rank-Nullity Theorem :: For linear map $T: V \\to W$, $\\dim(\\operatorname{im} T) + \\dim(\\ker T) = \\dim(V)$.
Positive Definite Matrix :: Symmetric matrix $A$ satisfying $x^T A x > 0$ for all nonzero vectors $x \\in \\mathbb{R}^n$ (all eigenvalues strictly positive).
`,
  },
  {
    id: 'note-cs301-dp',
    name: 'CS301 — Dynamic Programming.md',
    folderId: 'f-cs301',
    extension: 'md',
    detectedType: 'markdown',
    createdAt: NOW - 86400000 * 3,
    updatedAt: NOW - 14400000,
    content: `---
title: Dynamic Programming Patterns
course: CS301
tags: [cs301, algorithms, dp]
status: Active
---

# CS301 — Dynamic Programming

Builds on recursion trees from [[CS301 — Trees & Graph Algorithms]].

## 1. Two Pillars of Dynamic Programming

1. **Optimal Substructure**: An optimal solution can be constructed from optimal solutions of its subproblems.
2. **Overlapping Subproblems**: Recursive calls repeatedly compute the same state $(i, w)$.

## 2. 0/1 Knapsack Recurrence

$$
dp[i][w] = \\max\\Big(dp[i-1][w],\\; v_i + dp[i-1][w - w_i]\\Big)
$$

\`\`\`mermaid
graph TD
  F5["fib(5)"] --> F4["fib(4)"]
  F5 --> F3a["fib(3) cached"]
  F4 --> F3b["fib(3)"]
  F4 --> F2a["fib(2) cached"]
  F3b --> F2b["fib(2)"]
  F3b --> F1["fib(1)"]
\`\`\`

## 3. Bottom-Up Tabulation (TypeScript)

\`\`\`typescript
function knapsack(weights: number[], values: number[], capacity: number): number {
  const dp = new Array<number>(capacity + 1).fill(0);
  for (let i = 0; i < weights.length; i++) {
    for (let w = capacity; w >= weights[i]; w--) {
      dp[w] = Math.max(dp[w], dp[w - weights[i]] + values[i]);
    }
  }
  return dp[capacity];
}
\`\`\`

## Flashcards
Memoization vs Tabulation :: Memoization is top-down recursion with caching; tabulation is bottom-up iterative filling of a DP table in topological order.
`,
  },
  {
    id: 'note-phys102',
    name: 'PHYS102 — Quantum Mechanics Intro.md',
    folderId: 'f-phys102',
    extension: 'md',
    detectedType: 'markdown',
    createdAt: NOW - 86400000 * 2,
    updatedAt: NOW - 18000000,
    content: `---
title: Quantum Mechanics — Wave Functions
course: PHYS102
due: 2026-12-18
tags: [phys102, physics, quantum, math]
status: Reviewing
---

# PHYS102 — Quantum Mechanics Intro

Uses spectral theory from [[MATH204 — Linear Algebra & Calculus]] and references [@griffiths2018].

## 1. Time-Dependent Schrödinger Equation

$$
i\\hbar \\frac{\\partial}{\\partial t} \\Psi(x, t) = \\left[ -\\frac{\\hbar^2}{2m} \\frac{\\partial^2}{\\partial x^2} + V(x, t) \\right] \\Psi(x, t)
$$

## 2. Infinite Square Well Eigenstates

For a particle confined to $0 \\le x \\le L$:

$$
\\psi_n(x) = \\sqrt{\\frac{2}{L}} \\sin\\left(\\frac{n\\pi x}{L}\\right), \\qquad E_n = \\frac{n^2 \\pi^2 \\hbar^2}{2 m L^2}
$$

\`\`\`plot
title: Infinite Square Well Wavefunctions (n=1 and n=2)
fn: Math.sin(Math.PI * x)
fn2: Math.sin(2 * Math.PI * x)
xmin: 0
xmax: 1
ymin: -1.2
ymax: 1.2
\`\`\`

## Lab Deliverables
- [ ] Submit Double-Slit Interference Lab Report @due(2026-12-18)

## Flashcards
Born Statistical Interpretation :: $|\\Psi(x, t)|^2\\,dx$ gives the probability of finding the particle between $x$ and $x + dx$ at time $t$.
Heisenberg Uncertainty Principle :: $\\sigma_x \\sigma_p \\ge \\frac{\\hbar}{2}$, limiting simultaneous precision of position and momentum.
`,
  },
  {
    id: 'note-cornell-nn',
    name: 'Cornell Lecture — Neural Networks.md',
    folderId: 'f-cs301',
    extension: 'md',
    detectedType: 'markdown',
    createdAt: NOW - 86400000 * 2,
    updatedAt: NOW - 20000000,
    content: `---
title: Cornell Lecture — Backpropagation & Gradients
course: CS301
date: 2026-12-06
tags: [lecture, cornell, ml, math]
---

# Cornell Lecture — Backpropagation & Gradients

Linked with [[MATH204 — Linear Algebra & Calculus]] and [@vaswani2017].

## Cue Column
- How does reverse-mode automatic differentiation reuse intermediate derivatives?
- Why do vanishing gradients happen in deep sigmoid stacks?

## Lecture Notes

\`\`\`mermaid
flowchart LR
  X[Input x] --> H1[Linear W1x + b1]
  H1 --> A1[ReLU]
  A1 --> H2[Linear W2h + b2]
  H2 --> Loss[Cross-Entropy Loss]
\`\`\`

### Cross-Entropy Loss & Chain Rule

$$
\\mathcal{L} = -\\sum_{c=1}^{C} y_c \\log(\\hat{y}_c), \\qquad \\frac{\\partial \\mathcal{L}}{\\partial W^{(l)}} = \\delta^{(l)} \\big(a^{(l-1)}\\big)^T
$$

## Summary
Backpropagation applies the multivariate chain rule from output loss backward through cached activations, computing all parameter gradients in a single backward pass in $O(|E|)$ time.
`,
  },
  {
    id: 'note-study-plan',
    name: 'Semester Study Plan & Deadlines.md',
    folderId: 'f-planning',
    extension: 'md',
    detectedType: 'markdown',
    createdAt: NOW - 86400000 * 1,
    updatedAt: NOW - 500000,
    content: `---
title: Finals Sprint Study Plan
course: Planning
tags: [planning, timeline, exam]
---

# Finals Sprint Study Plan

Hub linking all active courses: [[CS301 — Trees & Graph Algorithms]], [[CS301 — Dynamic Programming]], [[MATH204 — Linear Algebra & Calculus]], [[PHYS102 — Quantum Mechanics Intro]], and [[Welcome & 100+ Syntax Showcase]].

## Schedule Gantt Chart

\`\`\`mermaid
gantt
  title December Finals Preparation
  dateFormat YYYY-MM-DD
  section CS301
  Trees & Graphs Review :a1, 2026-12-08, 4d
  DP Practice Set       :a2, 2026-12-12, 3d
  section MATH204
  SVD & Eigenvalues     :b1, 2026-12-10, 5d
  Final Exam Mock       :b2, 2026-12-16, 3d
  section PHYS102
  Quantum Lab Report    :c1, 2026-12-13, 5d
\`\`\`

## Master Checklist
- [ ] Complete CS301 Practice Exam 1 @due(2026-12-15)
- [ ] Review all 12+ auto-extracted flashcards @due(2026-12-13)
- [ ] Finalize MATH204 formula cheat sheet @due(2026-12-19)
`,
  },
];

export const INITIAL_MANUAL_EVENTS: StudyEvent[] = [
  {
    id: 'evt-cs301-exam',
    title: 'CS301 Final Examination (Trees, Graphs & DP)',
    course: 'CS301',
    dueDate: '2026-12-21',
    type: 'exam',
    completed: false,
    notes: 'Hall B · Closed book · 1 two-sided formula sheet allowed.',
  },
  {
    id: 'evt-math204-exam',
    title: 'MATH204 Final Examination',
    course: 'MATH204',
    dueDate: '2026-12-23',
    type: 'exam',
    completed: false,
    notes: 'Covers SVD, orthogonality, Stokes & Divergence theorems.',
  },
  {
    id: 'evt-phys-seminar',
    title: 'Quantum Lab Peer Review Session',
    course: 'PHYS102',
    dueDate: '2026-12-11',
    type: 'lecture',
    completed: false,
    notes: 'Bring Jupyter plots and uncertainty tables.',
  },
];

export const INITIAL_MANUAL_CARDS: FlashcardItem[] = [
  {
    id: 'manual-card-1',
    front: 'Master Theorem: T(n) = aT(n/b) + f(n) when f(n) = Θ(n^(log_b a))',
    back: 'Case 2 applies: T(n) = Θ(n^(log_b a) · log n). Example: Merge Sort T(n) = 2T(n/2) + Θ(n) = Θ(n log n).',
    deck: 'CS301',
    isAutoExtracted: false,
  },
];

export const INITIAL_POMODORO_SESSIONS: PomodoroSession[] = [
  {
    id: 'pom-1',
    date: '2026-12-06',
    durationMin: 25,
    course: 'CS301',
    noteTitle: 'CS301 — Trees & Graph Algorithms.md',
    completedAt: NOW - 86400000,
  },
  {
    id: 'pom-2',
    date: '2026-12-06',
    durationMin: 25,
    course: 'MATH204',
    noteTitle: 'MATH204 — Linear Algebra & Calculus.md',
    completedAt: NOW - 82000000,
  },
  {
    id: 'pom-3',
    date: '2026-12-07',
    durationMin: 25,
    course: 'PHYS102',
    noteTitle: 'PHYS102 — Quantum Mechanics Intro.md',
    completedAt: NOW - 7200000,
  },
];

export const INITIAL_CITATIONS: CitationItem[] = [
  {
    id: 'cit-1',
    citeKey: 'cormen2022',
    type: 'book',
    title: 'Introduction to Algorithms (4th ed.)',
    authors: 'Cormen, T. H., Leiserson, C. E., Rivest, R. L., & Stein, C.',
    year: '2022',
    venue: 'MIT Press',
    url: 'https://mitpress.mit.edu',
  },
  {
    id: 'cit-2',
    citeKey: 'griffiths2018',
    type: 'book',
    title: 'Introduction to Quantum Mechanics (3rd ed.)',
    authors: 'Griffiths, D. J., & Schroeter, D. F.',
    year: '2018',
    venue: 'Cambridge University Press',
    doi: '10.1017/9781316995433',
  },
  {
    id: 'cit-3',
    citeKey: 'vaswani2017',
    type: 'conference',
    title: 'Attention Is All You Need',
    authors: 'Vaswani, A., Shazeer, N., Parmar, N., Uszkoreit, J., Jones, L., Gomez, A. N., Kaiser, L., & Polosukhin, I.',
    year: '2017',
    venue: 'Advances in Neural Information Processing Systems (NeurIPS)',
    url: 'https://arxiv.org/abs/1706.03762',
  },
];

export const INITIAL_COURSES: CourseGrade[] = [
  {
    id: 'crs-cs301',
    code: 'CS301',
    name: 'Data Structures & Algorithms',
    credits: 4,
    semester: 'Fall 2026',
    components: [
      { id: 'c1', name: 'Lab Assignments', weight: 35, score: 94 },
      { id: 'c2', name: 'Midterm Exam', weight: 25, score: 89 },
      { id: 'c3', name: 'Final Exam (Projected)', weight: 40, score: 92 },
    ],
  },
  {
    id: 'crs-math204',
    code: 'MATH204',
    name: 'Linear Algebra & Multivariable Calculus',
    credits: 4,
    semester: 'Fall 2026',
    components: [
      { id: 'm1', name: 'Problem Sets', weight: 30, score: 91 },
      { id: 'm2', name: 'Midterm Exams', weight: 35, score: 86 },
      { id: 'm3', name: 'Final Exam (Projected)', weight: 35, score: 88 },
    ],
  },
  {
    id: 'crs-phys102',
    code: 'PHYS102',
    name: 'Modern & Quantum Physics',
    credits: 3,
    semester: 'Fall 2026',
    components: [
      { id: 'p1', name: 'Lab Reports', weight: 30, score: 96 },
      { id: 'p2', name: 'Quizzes', weight: 20, score: 90 },
      { id: 'p3', name: 'Exams', weight: 50, score: 91 },
    ],
  },
];
