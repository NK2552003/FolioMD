import type { NotionDatabase, SyncedBlock } from '../types/vault';

// Clean zero-hardcoded workspace defaults — user creates synced blocks & databases on demand
export const INITIAL_SYNCED_BLOCKS: Record<string, SyncedBlock> = {};

export interface CoverPreset {
  id: string;
  label: string;
  lightBg: string;
  darkBg: string;
  pattern?: 'dots' | 'grid' | 'lines' | 'none';
}

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'cobalt-grid',
    label: 'Cobalt Blueprint',
    lightBg: '#DBEAFE',
    darkBg: '#172554',
    pattern: 'grid',
  },
  {
    id: 'ink-dots',
    label: 'Paper & Ink Dots',
    lightBg: '#F1F5F9',
    darkBg: '#1A1F27',
    pattern: 'dots',
  },
  {
    id: 'sage-lines',
    label: 'Botanical Ruled',
    lightBg: '#DCFCE7',
    darkBg: '#142E22',
    pattern: 'lines',
  },
  {
    id: 'amber-paper',
    label: 'Warm Parchment',
    lightBg: '#FEF3C7',
    darkBg: '#342510',
    pattern: 'dots',
  },
  {
    id: 'slate-solid',
    label: 'Archival Slate',
    lightBg: '#E2E8F0',
    darkBg: '#1E2430',
    pattern: 'none',
  },
  {
    id: 'crimson-ink',
    label: 'Editorial Clay',
    lightBg: '#FEE2E2',
    darkBg: '#3A171C',
    pattern: 'lines',
  },
];

export const PAGE_ICON_PRESETS = [
  '📝',
  '📚',
  '🧠',
  '⚡',
  '🎯',
  '🔬',
  '💻',
  '📐',
  '📊',
  '🗂️',
  '📌',
  '🔥',
  '🌿',
  '🏛️',
  '⭐',
  '🚀',
  '🧪',
  '📖',
  '🗓️',
  '💡',
];

export const INITIAL_DATABASES: NotionDatabase[] = [];

export interface DatabaseStarterBlueprint {
  id: string;
  name: string;
  icon: string;
  description: string;
}

export const DATABASE_STARTER_BLUEPRINTS: DatabaseStarterBlueprint[] = [
  {
    id: 'tasks',
    name: 'Tasks & Projects',
    icon: '✅',
    description: 'Track tasks, priority, status, due dates, and linked Markdown notes.',
  },
  {
    id: 'courses',
    name: 'Coursework Tracker',
    icon: '🎓',
    description: 'Organize assignments, labs, exams, and study hours across views.',
  },
  {
    id: 'reading',
    name: 'Reading & Research Library',
    icon: '📚',
    description: 'Catalog papers, textbooks, articles, and reference URLs.',
  },
];
