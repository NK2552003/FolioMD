export type DetectedFileType =
  | 'markdown'
  | 'code'
  | 'latex'
  | 'json'
  | 'csv'
  | 'text';

export interface VaultFrontmatter {
  title?: string;
  course?: string;
  tags?: string[];
  due?: string;
  status?: string;
  author?: string;
  date?: string;
  [key: string]: string | string[] | undefined;
}

export interface VaultFolder {
  id: string;
  name: string;
  parentId: string | null;
  expanded: boolean;
  createdAt: number;
}

export type PagePropertyType = 'text' | 'select' | 'status' | 'date' | 'checkbox' | 'number' | 'url';

export interface PageProperty {
  id: string;
  name: string;
  type: PagePropertyType;
  value: string;
}

export interface PageComment {
  id: string;
  author: string;
  text: string;
  createdAt: number;
  resolved: boolean;
}

export interface VaultFile {
  id: string;
  name: string; // e.g. "Linear Algebra.md"
  folderId: string | null;
  parentId?: string | null; // Nested sub-page parent VaultFile id
  extension: string; // e.g. "md", "py", "csv"
  detectedType: DetectedFileType;
  language?: string; // for code files
  content: string;
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  starred?: boolean;
  // Notion-grade page metadata
  icon?: string;
  cover?: string; // preset id (e.g. "cobalt-grid", "slate-paper") or foliomd-media:// id
  locked?: boolean;
  fullWidth?: boolean;
  properties?: PageProperty[];
  comments?: PageComment[];
  trashedAt?: number;
}

export interface SyncedBlock {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

export type DatabaseColumnType =
  | 'text'
  | 'select'
  | 'status'
  | 'priority'
  | 'date'
  | 'number'
  | 'checkbox'
  | 'url'
  | 'note'
  | 'relation'
  | 'rollup'
  | 'formula';

export type RollupAggregation = 'count' | 'sum' | 'avg' | 'list';

export interface DatabaseColumn {
  id: string;
  name: string;
  type: DatabaseColumnType;
  options?: string[];
  // Relation config
  relationDatabaseId?: string;
  // Rollup config
  rollupRelationColumnId?: string;
  rollupTargetColumnId?: string;
  rollupAggregation?: RollupAggregation;
  // Formula config
  formulaExpression?: string;
}

export interface DatabaseRow {
  id: string;
  title: string;
  icon?: string;
  cover?: string;
  cells: Record<string, string>;
  body?: string; // Rich Markdown body for row Side-Peek / Full Page view
  createdAt: number;
}

export type DatabaseViewType = 'table' | 'board' | 'gallery' | 'calendar' | 'timeline' | 'list';

export type FilterOperator = 'contains' | 'not_contains' | 'equals' | 'not_equals' | 'gt' | 'lt' | 'is_empty' | 'is_not_empty';

export interface DatabaseFilterRule {
  id: string;
  columnId: string; // '__title__' or column id
  operator: FilterOperator;
  value: string;
}

export interface DatabaseSortRule {
  id: string;
  columnId: string; // '__title__' or column id
  direction: 'asc' | 'desc';
}

export interface DatabaseSavedView {
  id: string;
  name: string;
  type: DatabaseViewType;
  filters?: DatabaseFilterRule[];
  sorts?: DatabaseSortRule[];
  groupByColumnId?: string;
}

export interface DatabaseRowTemplate {
  id: string;
  name: string;
  icon: string;
  cover?: string;
  defaultCells: Record<string, string>;
  defaultBody: string;
}

export interface NotionDatabase {
  id: string;
  name: string;
  icon: string;
  description: string;
  columns: DatabaseColumn[];
  rows: DatabaseRow[];
  defaultView: DatabaseViewType;
  groupByColumnId?: string;
  views?: DatabaseSavedView[];
  templates?: DatabaseRowTemplate[];
  createdAt: number;
}

export interface HeadingNode {
  id: string;
  level: number;
  text: string;
  line: number;
}

export interface ExtractedTask {
  id: string;
  fileId: string;
  fileName: string;
  lineIndex: number;
  text: string;
  completed: boolean;
  dueDate?: string;
  course?: string;
}

export interface FlashcardReviewState {
  interval: number; // days
  easeFactor: number;
  reps: number;
  nextReviewAt: number; // timestamp
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  deck: string;
  sourceFileId?: string;
  sourceFileName?: string;
  isAutoExtracted: boolean;
}

export interface StudyEvent {
  id: string;
  title: string;
  course: string;
  dueDate: string; // YYYY-MM-DD
  type: 'exam' | 'assignment' | 'lecture' | 'milestone';
  status?: 'todo' | 'in-progress' | 'review' | 'done';
  priority?: 'low' | 'medium' | 'high';
  completed: boolean;
  notes?: string;
  sourceFileId?: string;
  sourceLineIndex?: number;
}

export interface PomodoroSession {
  id: string;
  date: string; // YYYY-MM-DD
  durationMin: number;
  course: string;
  noteTitle: string;
  completedAt: number;
}

export interface CitationItem {
  id: string;
  citeKey: string;
  type: 'article' | 'book' | 'conference' | 'web';
  title: string;
  authors: string; // "Last, F., & Last2, F."
  year: string;
  venue: string; // Journal, Publisher, or Site
  url?: string;
  doi?: string;
}

export interface GradeComponent {
  id: string;
  name: string;
  weight: number; // percentage 0-100
  score: number; // percentage 0-100
}

export interface CourseGrade {
  id: string;
  code: string;
  name: string;
  credits: number;
  semester: string;
  components: GradeComponent[];
}

export interface FileAnalytics {
  frontmatter: VaultFrontmatter;
  bodyContent: string;
  bodyStartLine: number;
  headings: HeadingNode[];
  wikilinks: string[]; // target note titles
  tags: string[];
  tasks: ExtractedTask[];
  flashcards: FlashcardItem[];
  wordCount: number;
  charCount: number;
  readingTimeMin: number;
  mathCount: number;
  diagramCount: number;
  codeBlockCount: number;
}

export interface GraphNode {
  id: string;
  label: string;
  kind: 'note' | 'tag' | 'unresolved';
  folderId: string | null;
  course?: string;
  degree: number;
  fileId?: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  kind: 'wikilink' | 'tag';
}

export interface VaultIndex {
  byFileId: Record<string, FileAnalytics>;
  backlinks: Record<string, Array<{ sourceFileId: string; sourceFileName: string; context: string }>>;
  unlinkedMentions: Record<string, Array<{ sourceFileId: string; sourceFileName: string; snippet: string }>>;
  allTags: Record<string, string[]>; // tag -> fileIds
  allTasks: ExtractedTask[];
  allAutoCards: FlashcardItem[];
  graphNodes: GraphNode[];
  graphEdges: GraphEdge[];
}

export interface NoteVersion {
  id: string;
  fileId: string;
  timestamp: number;
  label: string;
  wordCount: number;
  content: string;
}

export interface PedometerDay {
  date: string; // YYYY-MM-DD
  steps: number;
  activeMin: number;
}

export type ThemePreference = 'system' | 'light' | 'dark';
export type FontPreference = 'system' | 'sans' | 'serif';
export type TextScale = 'compact' | 'default' | 'large' | 'xlarge';
export type PaddingDensity = 'compact' | 'comfortable' | 'relaxed';

export type AndroidWidgetId =
  | 'quick_capture'
  | 'recent_notes'
  | 'pomodoro'
  | 'deadlines'
  | 'flashcard'
  | 'pedometer'
  | 'vault_stats'
  | 'study_hub'
  | 'pinned_note'
  | 'gpa';

export interface NotificationPrefs {
  remindersEnabled: boolean;
  pomodoroAlertsEnabled: boolean;
  stepGoalAlertsEnabled: boolean;
}

export interface AppSettings {
  themePreference: ThemePreference;
  fontPreference: FontPreference;
  textScale: TextScale;
  paddingDensity: PaddingDensity;
  autoSnapshot: boolean;
  stepGoal: number;
  notifications?: NotificationPrefs;
}

export type AppSection = 'editor' | 'explorer' | 'database' | 'graph' | 'timeline' | 'study' | 'settings';
export type StudySubTab = 'flashcards' | 'pomodoro' | 'pedometer' | 'templates' | 'citations' | 'gpa';
export type EditorViewMode = 'live' | 'read' | 'blocks' | 'edit' | 'split';

export interface ReaderPrefs {
  fontSize: number; // 14-22
  serifMode: boolean;
  maxWidth: 'compact' | 'comfortable' | 'wide';
  showLineNumbers: boolean;
  showFrontmatter: boolean;
}

export interface MediaAsset {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  createdAt: number;
}

export type DetectedAiAppName =
  | 'ChatGPT'
  | 'Claude'
  | 'Gemini'
  | 'Perplexity'
  | 'DeepSeek'
  | 'Copilot'
  | 'Grok'
  | 'AI Assistant';

export interface AiChatTurn {
  role: 'input' | 'output';
  text: string;
}

export interface DetectedAiChat {
  id: string;
  app: DetectedAiAppName;
  sourceUrl?: string;
  suggestedTitle: string;
  turns: AiChatTurn[];
  rawText: string;
  detectedAt: number;
}
