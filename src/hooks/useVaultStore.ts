import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  INITIAL_CITATIONS,
  INITIAL_COURSES,
  INITIAL_FILES,
  INITIAL_FOLDERS,
  INITIAL_MANUAL_CARDS,
  INITIAL_MANUAL_EVENTS,
  INITIAL_POMODORO_SESSIONS,
} from '../data/starterVault';
import { INITIAL_DATABASES, INITIAL_SYNCED_BLOCKS } from '../data/notionData';
import type {
  AppSettings,
  CitationItem,
  CourseGrade,
  DatabaseColumn,
  DatabaseRow,
  DatabaseRowTemplate,
  DatabaseSavedView,
  DetectedAiChat,
  FlashcardItem,
  FlashcardReviewState,
  MediaAsset,
  NoteVersion,
  NotionDatabase,
  PageComment,
  PageProperty,
  PedometerDay,
  PomodoroSession,
  ReaderPrefs,
  StudyEvent,
  SyncedBlock,
  VaultFile,
  VaultFolder,
} from '../types/vault';
import { formatAiChatAsAppendBlock, formatAiChatAsMarkdown } from '../utils/aiChatDetector';
import { buildVaultIndex, detectFileMeta, stripExtension } from '../utils/autoDetect';
import { compressImageToMediaAsset } from '../utils/imageCompress';
import { getAppVersion, sanitizeZipEntryPath, saveBlobFile, syncSystemAppearance } from '../utils/nativeBridge';

const STORAGE_KEY = 'foliomd_vault_v2';
const CURRENT_ONBOARDING_VERSION = 2;

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function buildInitialPedometer(): PedometerDay[] {
  const days: PedometerDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const localDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({
      date: localDate,
      steps: 0,
      activeMin: 0,
    });
  }
  return days;
}

function buildInitialVersions(files: VaultFile[]): Record<string, NoteVersion[]> {
  const out: Record<string, NoteVersion[]> = {};
  for (const f of files.slice(0, 3)) {
    const wc = f.content.trim().split(/\s+/).filter(Boolean).length;
    out[f.id] = [
      {
        id: `ver-init-${f.id}`,
        fileId: f.id,
        timestamp: f.createdAt,
        label: 'Initial Vault Baseline',
        wordCount: wc,
        content: f.content,
      },
    ];
  }
  return out;
}

interface PersistedState {
  folders: VaultFolder[];
  files: VaultFile[];
  databases: NotionDatabase[];
  syncedBlocks: Record<string, SyncedBlock>;
  activeFileId: string;
  openTabIds: string[];
  recentFileIds: string[];
  versions: Record<string, NoteVersion[]>;
  mediaAssets: Record<string, MediaAsset>;
  manualEvents: StudyEvent[];
  manualCards: FlashcardItem[];
  cardReviews: Record<string, FlashcardReviewState>;
  pomodoroSessions: PomodoroSession[];
  pedometerDays: PedometerDay[];
  citations: CitationItem[];
  courses: CourseGrade[];
  onboardingComplete: boolean;
  onboardingVersion?: number;
  settings: AppSettings;
  readerPrefs: ReaderPrefs;
}

const DEFAULT_SETTINGS: AppSettings = {
  themePreference: 'system',
  fontPreference: 'sans',
  textScale: 'default',
  paddingDensity: 'comfortable',
  autoSnapshot: true,
  stepGoal: 8000,
  notifications: {
    remindersEnabled: true,
    pomodoroAlertsEnabled: true,
    stepGoalAlertsEnabled: true,
  },
};

function loadInitialState(): PersistedState {
  const defaults: PersistedState = {
    folders: INITIAL_FOLDERS,
    files: INITIAL_FILES,
    databases: INITIAL_DATABASES,
    syncedBlocks: INITIAL_SYNCED_BLOCKS,
    activeFileId: INITIAL_FILES[0].id,
    openTabIds: [INITIAL_FILES[0].id],
    recentFileIds: [INITIAL_FILES[0].id],
    versions: buildInitialVersions(INITIAL_FILES),
    mediaAssets: {},
    manualEvents: INITIAL_MANUAL_EVENTS,
    manualCards: INITIAL_MANUAL_CARDS,
    cardReviews: {},
    pomodoroSessions: INITIAL_POMODORO_SESSIONS,
    pedometerDays: buildInitialPedometer(),
    citations: INITIAL_CITATIONS,
    courses: INITIAL_COURSES,
    onboardingComplete: false,
    onboardingVersion: CURRENT_ONBOARDING_VERSION,
    settings: DEFAULT_SETTINGS,
    readerPrefs: {
      fontSize: 16,
      serifMode: false,
      maxWidth: 'comfortable',
      showLineNumbers: true,
      showFrontmatter: true,
    },
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('foliomd_vault_v1');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedState> & { theme?: 'light' | 'dark' };
    const files = Array.isArray(parsed.files) && parsed.files.length > 0 ? parsed.files : defaults.files;
    const activeNonTrashed = files.filter((f) => !f.trashedAt);
    const fallbackId = activeNonTrashed[0]?.id || files[0].id;
    const activeFileId =
      parsed.activeFileId && activeNonTrashed.some((f) => f.id === parsed.activeFileId)
        ? parsed.activeFileId
        : fallbackId;
    const mergedSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings || {}),
      notifications: {
        ...DEFAULT_SETTINGS.notifications!,
        ...(parsed.settings?.notifications || {}),
      },
    };
    if (!parsed.settings && parsed.theme) {
      mergedSettings.themePreference = parsed.theme;
    }
    const stripUnsafeKeys = <T,>(obj: unknown): Record<string, T> => {
      const out: Record<string, T> = {};
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
      for (const [k, v] of Object.entries(obj as Record<string, T>)) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        out[k] = v;
      }
      return out;
    };
    return {
      ...defaults,
      ...parsed,
      files,
      databases: Array.isArray(parsed.databases) ? parsed.databases : defaults.databases,
      syncedBlocks:
        parsed.syncedBlocks && typeof parsed.syncedBlocks === 'object'
          ? stripUnsafeKeys<SyncedBlock>(parsed.syncedBlocks)
          : defaults.syncedBlocks,
      activeFileId,
      openTabIds:
        Array.isArray(parsed.openTabIds) && parsed.openTabIds.length > 0
          ? parsed.openTabIds.filter((id) => activeNonTrashed.some((f) => f.id === id))
          : [activeFileId],
      recentFileIds:
        Array.isArray(parsed.recentFileIds) && parsed.recentFileIds.length > 0
          ? parsed.recentFileIds.filter((id) => activeNonTrashed.some((f) => f.id === id))
          : defaults.recentFileIds,
      versions: parsed.versions ? stripUnsafeKeys<NoteVersion[]>(parsed.versions) : defaults.versions,
      mediaAssets: parsed.mediaAssets ? stripUnsafeKeys<MediaAsset>(parsed.mediaAssets) : {},
      cardReviews: parsed.cardReviews ? stripUnsafeKeys<FlashcardReviewState>(parsed.cardReviews) : {},
      pedometerDays:
        Array.isArray(parsed.pedometerDays) && parsed.pedometerDays.length > 0
          ? parsed.pedometerDays
          : defaults.pedometerDays,
      onboardingComplete:
        parsed.onboardingComplete === true &&
        (parsed.onboardingVersion ?? 1) >= CURRENT_ONBOARDING_VERSION,
      onboardingVersion: parsed.onboardingVersion ?? 1,
      settings: mergedSettings,
      readerPrefs: { ...defaults.readerPrefs, ...(parsed.readerPrefs || {}) },
    };
  } catch {
    return defaults;
  }
}

export function useVaultStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [toast, setToast] = useState<string | null>(null);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  // Follow OS prefers-color-scheme dynamically
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    state.settings.themePreference === 'system'
      ? systemDark
        ? 'dark'
        : 'light'
      : state.settings.themePreference;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Debounced local persistence (avoids blocking Android WebView main thread on every keystroke)
  const latestStateRef = useRef<PersistedState>(state);
  latestStateRef.current = state;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestStateRef.current));
      } catch {
        setToast('Storage limit reached — remove large attachments or export a Vault ZIP');
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [state]);

  // Guarantee immediate flush before backgrounding or closing app
  useEffect(() => {
    const flushNow = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestStateRef.current));
      } catch {
        // quota already surfaced during normal saves
      }
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
    };
  }, []);

  // Sync HTML theme, native Android system bars, system font follow, text scale, and padding density
  useEffect(() => {
    const root = document.documentElement;
    const isDark = resolvedTheme === 'dark';
    root.classList.toggle('dark', isDark);

    root.classList.remove('font-mode-system', 'font-mode-sans', 'font-mode-serif');
    root.classList.add(`font-mode-${state.settings.fontPreference}`);

    root.classList.remove('scale-compact', 'scale-default', 'scale-large', 'scale-xlarge');
    root.classList.add(`scale-${state.settings.textScale}`);

    root.classList.remove('pad-compact', 'pad-comfortable', 'pad-relaxed');
    root.classList.add(`pad-${state.settings.paddingDensity}`);

    syncSystemAppearance(isDark);
  }, [resolvedTheme, state.settings]);

  const activeFiles = useMemo(() => state.files.filter((f) => !f.trashedAt), [state.files]);
  const trashedFiles = useMemo(
    () =>
      state.files
        .filter((f) => !!f.trashedAt)
        .sort((a, b) => (b.trashedAt || 0) - (a.trashedAt || 0)),
    [state.files]
  );

  const deferredActiveFiles = useDeferredValue(activeFiles);
  const vaultIndex = useMemo(() => buildVaultIndex(deferredActiveFiles), [deferredActiveFiles]);

  const activeFile = useMemo(
    () => activeFiles.find((f) => f.id === state.activeFileId) || activeFiles[0] || null,
    [activeFiles, state.activeFileId]
  );

  const scheduledReminders = useMemo(() => {
    const list: Array<{
      id: string;
      fileId: string;
      fileName: string;
      date: string;
      time: string;
      label: string;
      triggerAtMs: number;
    }> = [];
    for (const f of deferredActiveFiles) {
      const lines = f.content.split(/\r?\n/);
      let inFence = false;
      lines.forEach((line, lineIdx) => {
        if (/^\s*(`{3,}|~{3,})/.test(line)) {
          inFence = !inFence;
          return;
        }
        if (inFence) return;
        const re = /@remind\((\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?(?:\s*\|\s*([^)]+))?\)/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(line)) !== null) {
          const date = m[1];
          const time = m[2] || '09:00';
          const label = (m[3] || `Reminder: ${stripExtension(f.name)}`).trim();
          const [y, mo, d] = date.split('-').map(Number);
          const [hh, mm] = time.split(':').map(Number);
          const triggerAtMs = new Date(y, (mo || 1) - 1, d || 1, hh || 9, mm || 0, 0, 0).getTime();
          if (Number.isFinite(triggerAtMs)) {
            list.push({
              id: `rem-${f.id}-${lineIdx}-${m.index}`,
              fileId: f.id,
              fileName: stripExtension(f.name),
              date,
              time,
              label,
              triggerAtMs,
            });
          }
        }
      });
    }
    return list.sort((a, b) => a.triggerAtMs - b.triggerAtMs);
  }, [deferredActiveFiles]);

  const allTimelineEvents = useMemo<StudyEvent[]>(() => {
    const fromNotes: StudyEvent[] = vaultIndex.allTasks
      .filter((t) => !!t.dueDate)
      .map((t) => ({
        id: t.id,
        title: t.text,
        course: t.course || stripExtension(t.fileName),
        dueDate: t.dueDate!,
        type: 'assignment',
        completed: t.completed,
        sourceFileId: t.fileId,
        sourceLineIndex: t.lineIndex,
      }));
    const fromReminders: StudyEvent[] = scheduledReminders.map((rem) => ({
      id: rem.id,
      title: `🔔 ${rem.label} (${rem.time})`,
      course: rem.fileName,
      dueDate: rem.date,
      type: 'milestone',
      completed: false,
      sourceFileId: rem.fileId,
    }));
    return [...state.manualEvents, ...fromNotes, ...fromReminders].sort((a, b) =>
      a.dueDate.localeCompare(b.dueDate)
    );
  }, [state.manualEvents, vaultIndex.allTasks, scheduledReminders]);

  const allFlashcards = useMemo<FlashcardItem[]>(
    () => [...vaultIndex.allAutoCards, ...state.manualCards],
    [vaultIndex.allAutoCards, state.manualCards]
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        themePreference: resolvedTheme === 'dark' ? 'light' : 'dark',
      },
    }));
  }, [resolvedTheme]);

  const updateReaderPrefs = useCallback((patch: Partial<ReaderPrefs>) => {
    setState((prev) => ({ ...prev, readerPrefs: { ...prev.readerPrefs, ...patch } }));
  }, []);

  const completeOnboarding = useCallback(() => {
    setState((prev) => ({
      ...prev,
      onboardingComplete: true,
      onboardingVersion: CURRENT_ONBOARDING_VERSION,
    }));
  }, []);

  const replayOnboarding = useCallback(() => {
    setState((prev) => ({ ...prev, onboardingComplete: false }));
  }, []);

  const openFile = useCallback((fileId: string) => {
    setState((prev) => {
      if (!prev.files.some((f) => f.id === fileId)) return prev;
      const openTabIds = prev.openTabIds.includes(fileId)
        ? prev.openTabIds
        : [...prev.openTabIds.slice(-7), fileId];
      const recentFileIds = [fileId, ...prev.recentFileIds.filter((id) => id !== fileId)].slice(
        0,
        10
      );
      return { ...prev, activeFileId: fileId, openTabIds, recentFileIds };
    });
  }, []);

  const closeTab = useCallback((fileId: string) => {
    setState((prev) => {
      const activeOnly = prev.files.filter((f) => !f.trashedAt);
      const remaining = prev.openTabIds.filter(
        (id) => id !== fileId && activeOnly.some((f) => f.id === id)
      );
      const nextActive =
        prev.activeFileId === fileId
          ? remaining[remaining.length - 1] || activeOnly[0]?.id || ''
          : prev.activeFileId;
      return {
        ...prev,
        openTabIds: remaining.length > 0 ? remaining : nextActive ? [nextActive] : [],
        activeFileId: nextActive,
      };
    });
  }, []);

  const updateFileContent = useCallback((fileId: string, content: string) => {
    setState((prev) => {
      const target = prev.files.find((f) => f.id === fileId);
      if (!target || target.locked) return prev;
      let nextVersions = prev.versions;

      // Auto-snapshot if enabled and >140 chars changed since last snapshot
      if (target && prev.settings.autoSnapshot) {
        const list = prev.versions[fileId] || [];
        const latest = list[0];
        const diffChars = latest ? Math.abs(content.length - latest.content.length) : 999;
        const elapsed = latest ? Date.now() - latest.timestamp : 999999;
        if (diffChars > 140 && elapsed > 60000) {
          const snap: NoteVersion = {
            id: `ver-auto-${Date.now()}`,
            fileId,
            timestamp: Date.now(),
            label: 'Auto-Snapshot',
            wordCount: content.trim().split(/\s+/).filter(Boolean).length,
            content: target.content,
          };
          nextVersions = {
            ...prev.versions,
            [fileId]: [snap, ...list].slice(0, 25),
          };
        }
      }

      return {
        ...prev,
        versions: nextVersions,
        files: prev.files.map((f) =>
          f.id === fileId
            ? {
                ...f,
                content,
                updatedAt: Date.now(),
              }
            : f
        ),
      };
    });
  }, []);

  const createSnapshot = useCallback(
    (fileId: string, label?: string) => {
      setState((prev) => {
        const file = prev.files.find((f) => f.id === fileId);
        if (!file) return prev;
        const list = prev.versions[fileId] || [];
        const snap: NoteVersion = {
          id: `ver-${Date.now()}`,
          fileId,
          timestamp: Date.now(),
          label: label?.trim() || `v${list.length + 1} Manual Snapshot`,
          wordCount: file.content.trim().split(/\s+/).filter(Boolean).length,
          content: file.content,
        };
        return {
          ...prev,
          versions: {
            ...prev.versions,
            [fileId]: [snap, ...list].slice(0, 30),
          },
        };
      });
      showToast('Version snapshot saved');
    },
    [showToast]
  );

  const restoreVersion = useCallback(
    (fileId: string, versionId: string) => {
      setState((prev) => {
        const list = prev.versions[fileId] || [];
        const targetVer = list.find((v) => v.id === versionId);
        const currentFile = prev.files.find((f) => f.id === fileId);
        if (!targetVer || !currentFile || currentFile.locked) return prev;

        // Preserve current content as backup before restoring
        const backupSnap: NoteVersion = {
          id: `ver-pre-restore-${Date.now()}`,
          fileId,
          timestamp: Date.now(),
          label: 'Before Restore Backup',
          wordCount: currentFile.content.trim().split(/\s+/).filter(Boolean).length,
          content: currentFile.content,
        };

        return {
          ...prev,
          versions: {
            ...prev.versions,
            [fileId]: [backupSnap, ...list].slice(0, 30),
          },
          files: prev.files.map((f) =>
            f.id === fileId ? { ...f, content: targetVer.content, updatedAt: Date.now() } : f
          ),
        };
      });
      showToast('Restored selected version');
    },
    [showToast]
  );

  const createFile = useCallback(
    (name: string, folderId: string | null, initialContent?: string) => {
      const cleanName = name.trim() || 'Untitled Note.md';
      const finalName = cleanName.includes('.') ? cleanName : `${cleanName}.md`;
      const content =
        initialContent ??
        `---\ntitle: ${stripExtension(finalName)}\ndate: ${todayIso()}\ntags: [notes]\n---\n\n# ${stripExtension(finalName)}\n\nStart writing here. Type \`/\` for commands, \`[[\` for inline wikilinks, or \`![[\` to embed another note.\n`;
      const meta = detectFileMeta(finalName, content);
      const newFile: VaultFile = {
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: finalName,
        folderId,
        extension: meta.extension,
        detectedType: meta.detectedType,
        language: meta.language,
        content,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        files: [newFile, ...prev.files],
        activeFileId: newFile.id,
        openTabIds: [...prev.openTabIds.slice(-7), newFile.id],
        recentFileIds: [newFile.id, ...prev.recentFileIds].slice(0, 10),
        versions: {
          ...prev.versions,
          [newFile.id]: [
            {
              id: `ver-init-${newFile.id}`,
              fileId: newFile.id,
              timestamp: Date.now(),
              label: 'v1 Initial Creation',
              wordCount: content.trim().split(/\s+/).filter(Boolean).length,
              content,
            },
          ],
        },
      }));
      showToast(`Created ${finalName}`);
      return newFile;
    },
    [showToast]
  );

  // Nested Sub-Page Creation (Infinite Notion-style hierarchy)
  const createSubPage = useCallback(
    (parentFileId: string, name?: string) => {
      const parent = state.files.find((f) => f.id === parentFileId);
      const cleanTitle = (name || `Sub-page of ${parent ? stripExtension(parent.name) : 'Note'}`).trim();
      const finalName = cleanTitle.includes('.') ? cleanTitle : `${cleanTitle}.md`;
      const content = `---\ntitle: ${stripExtension(finalName)}\ndate: ${todayIso()}\ntags: [subpage]\n---\n\n# ${stripExtension(finalName)}\n\nNested under [[${parent ? stripExtension(parent.name) : 'Parent'}]]. Start writing or switch to **Blocks** mode to drag and drop.\n`;
      const meta = detectFileMeta(finalName, content);
      const newFile: VaultFile = {
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: finalName,
        folderId: parent?.folderId ?? null,
        parentId: parentFileId,
        icon: '📄',
        extension: meta.extension,
        detectedType: meta.detectedType,
        language: meta.language,
        content,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        files: [newFile, ...prev.files],
        activeFileId: newFile.id,
        openTabIds: [...prev.openTabIds.slice(-7), newFile.id],
        recentFileIds: [newFile.id, ...prev.recentFileIds].slice(0, 10),
      }));
      showToast(`Created sub-page "${stripExtension(finalName)}"`);
      return newFile;
    },
    [state.files, showToast]
  );

  const moveFileUnderPage = useCallback(
    (fileId: string, parentId: string | null) => {
      if (fileId === parentId) return;
      // Prevent circular nesting
      setState((prev) => {
        let cur = parentId;
        while (cur) {
          if (cur === fileId) return prev;
          cur = prev.files.find((f) => f.id === cur)?.parentId ?? null;
        }
        const parent = parentId ? prev.files.find((f) => f.id === parentId) : null;
        return {
          ...prev,
          files: prev.files.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  parentId,
                  folderId: parent ? parent.folderId : f.folderId,
                  updatedAt: Date.now(),
                }
              : f
          ),
        };
      });
      showToast(parentId ? 'Moved page into sub-page hierarchy' : 'Moved page to top level');
    },
    [showToast]
  );

  // Synced Blocks CRUD (Edits live-sync everywhere :::synced[id] appears)
  const createSyncedBlock = useCallback(
    (title: string, content: string) => {
      const id = `sync-${Date.now().toString(36)}`;
      const block: SyncedBlock = {
        id,
        title: title.trim() || 'Synced Block',
        content: content || 'Shared content synced across pages.',
        updatedAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        syncedBlocks: { ...prev.syncedBlocks, [id]: block },
      }));
      showToast(`Created synced block "${block.title}"`);
      return block;
    },
    [showToast]
  );

  const updateSyncedBlock = useCallback((id: string, content: string, title?: string) => {
    setState((prev) => {
      const existing = prev.syncedBlocks[id] || {
        id,
        title: title || 'Synced Block',
        content,
        updatedAt: Date.now(),
      };
      return {
        ...prev,
        syncedBlocks: {
          ...prev.syncedBlocks,
          [id]: {
            ...existing,
            title: title !== undefined ? title : existing.title,
            content,
            updatedAt: Date.now(),
          },
        },
      };
    });
  }, []);

  const deleteSyncedBlock = useCallback(
    (id: string) => {
      setState((prev) => {
        const next = { ...prev.syncedBlocks };
        delete next[id];
        return { ...prev, syncedBlocks: next };
      });
      showToast('Synced block removed');
    },
    [showToast]
  );

  const openOrCreateByTitle = useCallback(
    (title: string, headingText?: string) => {
      const cleanedTitle = stripExtension(title.trim());
      const normalized = cleanedTitle.toLowerCase();
      const existing = activeFiles.find(
        (f) =>
          stripExtension(f.name).toLowerCase() === normalized ||
          f.name.toLowerCase() === title.trim().toLowerCase() ||
          vaultIndex.byFileId[f.id]?.frontmatter.title?.toLowerCase() === normalized
      );
      let targetId: string;
      if (existing) {
        openFile(existing.id);
        targetId = existing.id;
      } else {
        const created = createFile(`${cleanedTitle}.md`, null);
        targetId = created.id;
      }

      if (headingText) {
        const slug = headingText
          .toLowerCase()
          .replace(/[^\w\s-]/g, '')
          .trim()
          .replace(/\s+/g, '-');
        if (slug) {
          window.setTimeout(() => {
            const safeSlug = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(slug) : slug;
            const el = document.querySelector(`[id^="${safeSlug}"]`);
            el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 120);
        }
      }
      return targetId;
    },
    [activeFiles, vaultIndex.byFileId, openFile, createFile]
  );

  const renameFile = useCallback(
    (fileId: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      setState((prev) => ({
        ...prev,
        files: prev.files.map((f) => {
          if (f.id !== fileId) return f;
          const meta = detectFileMeta(trimmed, f.content);
          return { ...f, name: trimmed, ...meta, updatedAt: Date.now() };
        }),
      }));
      showToast(`Renamed to ${trimmed}`);
    },
    [showToast]
  );

  const deleteFile = useCallback(
    (fileId: string) => {
      setState((prev) => {
        const nextFiles = prev.files.map((f) =>
          f.id === fileId ? { ...f, trashedAt: Date.now() } : f
        );
        const remainingActive = nextFiles.filter((f) => !f.trashedAt);
        const nextTabs = prev.openTabIds.filter((id) => id !== fileId);
        const nextActive =
          prev.activeFileId === fileId
            ? nextTabs[0] || remainingActive[0]?.id || ''
            : prev.activeFileId;
        return {
          ...prev,
          files: nextFiles,
          openTabIds: nextTabs.length > 0 ? nextTabs : nextActive ? [nextActive] : [],
          recentFileIds: prev.recentFileIds.filter((id) => id !== fileId),
          activeFileId: nextActive,
        };
      });
      showToast('Moved page to Trash');
    },
    [showToast]
  );

  const restoreFileFromTrash = useCallback(
    (fileId: string) => {
      setState((prev) => ({
        ...prev,
        files: prev.files.map((f) => (f.id === fileId ? { ...f, trashedAt: undefined } : f)),
        activeFileId: fileId,
        openTabIds: prev.openTabIds.includes(fileId)
          ? prev.openTabIds
          : [...prev.openTabIds.slice(-7), fileId],
      }));
      showToast('Page restored from Trash');
    },
    [showToast]
  );

  const permanentlyDeleteFile = useCallback(
    (fileId: string) => {
      setState((prev) => ({
        ...prev,
        files: prev.files.filter((f) => f.id !== fileId),
      }));
      showToast('Deleted permanently');
    },
    [showToast]
  );

  const emptyTrash = useCallback(() => {
    setState((prev) => ({
      ...prev,
      files: prev.files.filter((f) => !f.trashedAt),
    }));
    showToast('Trash emptied');
  }, [showToast]);

  const duplicateFile = useCallback(
    (fileId: string) => {
      const source = state.files.find((f) => f.id === fileId);
      if (!source) return null;
      const base = stripExtension(source.name);
      const copyName = `${base} (Copy).${source.extension}`;
      const newFile: VaultFile = {
        ...source,
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: copyName,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        locked: false,
        trashedAt: undefined,
      };
      setState((prev) => ({
        ...prev,
        files: [newFile, ...prev.files],
        activeFileId: newFile.id,
        openTabIds: [...prev.openTabIds.slice(-7), newFile.id],
      }));
      showToast(`Duplicated as ${copyName}`);
      return newFile;
    },
    [state.files, showToast]
  );

  const updatePageMeta = useCallback(
    (
      fileId: string,
      patch: Partial<Pick<VaultFile, 'icon' | 'cover' | 'locked' | 'fullWidth' | 'properties'>>
    ) => {
      setState((prev) => ({
        ...prev,
        files: prev.files.map((f) =>
          f.id === fileId ? { ...f, ...patch, updatedAt: Date.now() } : f
        ),
      }));
    },
    []
  );

  const addPageProperty = useCallback((fileId: string, prop: Omit<PageProperty, 'id'>) => {
    const newProp: PageProperty = { ...prop, id: `prop-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      files: prev.files.map((f) =>
        f.id === fileId
          ? { ...f, properties: [...(f.properties || []), newProp], updatedAt: Date.now() }
          : f
      ),
    }));
  }, []);

  const updatePageProperty = useCallback(
    (fileId: string, propId: string, patch: Partial<PageProperty>) => {
      setState((prev) => ({
        ...prev,
        files: prev.files.map((f) =>
          f.id === fileId
            ? {
                ...f,
                properties: (f.properties || []).map((p) =>
                  p.id === propId ? { ...p, ...patch } : p
                ),
                updatedAt: Date.now(),
              }
            : f
        ),
      }));
    },
    []
  );

  const deletePageProperty = useCallback((fileId: string, propId: string) => {
    setState((prev) => ({
      ...prev,
      files: prev.files.map((f) =>
        f.id === fileId
          ? {
              ...f,
              properties: (f.properties || []).filter((p) => p.id !== propId),
              updatedAt: Date.now(),
            }
          : f
      ),
    }));
  }, []);

  const addPageComment = useCallback(
    (fileId: string, text: string, author = 'You') => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const comment: PageComment = {
        id: `cmt-${Date.now()}`,
        author,
        text: trimmed,
        createdAt: Date.now(),
        resolved: false,
      };
      setState((prev) => ({
        ...prev,
        files: prev.files.map((f) =>
          f.id === fileId ? { ...f, comments: [comment, ...(f.comments || [])] } : f
        ),
      }));
      showToast('Comment added');
    },
    [showToast]
  );

  const toggleResolveComment = useCallback((fileId: string, commentId: string) => {
    setState((prev) => ({
      ...prev,
      files: prev.files.map((f) =>
        f.id === fileId
          ? {
              ...f,
              comments: (f.comments || []).map((c) =>
                c.id === commentId ? { ...c, resolved: !c.resolved } : c
              ),
            }
          : f
      ),
    }));
  }, []);

  const deletePageComment = useCallback((fileId: string, commentId: string) => {
    setState((prev) => ({
      ...prev,
      files: prev.files.map((f) =>
        f.id === fileId
          ? { ...f, comments: (f.comments || []).filter((c) => c.id !== commentId) }
          : f
      ),
    }));
  }, []);

  const toggleStarFile = useCallback((fileId: string) => {
    setState((prev) => ({
      ...prev,
      files: prev.files.map((f) => (f.id === fileId ? { ...f, starred: !f.starred } : f)),
    }));
  }, []);

  const togglePinFile = useCallback((fileId: string) => {
    setState((prev) => ({
      ...prev,
      files: prev.files.map((f) => (f.id === fileId ? { ...f, pinned: !f.pinned } : f)),
    }));
  }, []);

  const moveFileToFolder = useCallback((fileId: string, folderId: string | null) => {
    setState((prev) => ({
      ...prev,
      files: prev.files.map((f) => (f.id === fileId ? { ...f, folderId } : f)),
    }));
  }, []);

  const createFolder = useCallback(
    (name: string, parentId: string | null = null) => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const folder: VaultFolder = {
        id: `folder-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: trimmed,
        parentId,
        expanded: true,
        createdAt: Date.now(),
      };
      setState((prev) => ({ ...prev, folders: [...prev.folders, folder] }));
      showToast(`Folder "${trimmed}" created`);
      return folder;
    },
    [showToast]
  );

  const toggleFolder = useCallback((folderId: string) => {
    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((fo) =>
        fo.id === folderId ? { ...fo, expanded: !fo.expanded } : fo
      ),
    }));
  }, []);

  const deleteFolder = useCallback(
    (folderId: string) => {
      setState((prev) => ({
        ...prev,
        folders: prev.folders.filter((fo) => fo.id !== folderId),
        files: prev.files.map((f) => (f.folderId === folderId ? { ...f, folderId: null } : f)),
      }));
      showToast('Folder removed');
    },
    [showToast]
  );

  const toggleTaskInFile = useCallback((fileId: string, lineIndex: number) => {
    setState((prev) => ({
      ...prev,
      files: prev.files.map((f) => {
        if (f.id !== fileId || f.locked) return f;
        const lines = f.content.split(/\r?\n/);
        if (lineIndex < 0 || lineIndex >= lines.length) return f;
        const line = lines[lineIndex];
        if (/^\s*[-*+]\s+\[ \]/.test(line)) {
          lines[lineIndex] = line.replace(/\[ \]/, '[x]');
        } else if (/^\s*[-*+]\s+\[[xX]\]/.test(line)) {
          lines[lineIndex] = line.replace(/\[[xX]\]/, '[ ]');
        }
        return { ...f, content: lines.join('\n'), updatedAt: Date.now() };
      }),
    }));
  }, []);

  const importDeviceFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const filesArr = Array.from(fileList).slice(0, 50);
      if (filesArr.length === 0) return;

      const createdFolders: VaultFolder[] = [];
      const folderMap = new Map<string, string>();
      state.folders.forEach((fo) => folderMap.set(fo.name.toLowerCase(), fo.id));

      const imported: VaultFile[] = [];

      for (const rawFile of filesArr) {
        if (rawFile.size > 3 * 1024 * 1024) continue;
        if (
          /\.(png|jpe?g|gif|webp|svg|pdf|mp4|mp3|zip|apk|exe|dll|so|dex|jar|class|bin|msi|bat|cmd|ps1|sh|html?|woff2?)$/i.test(
            rawFile.name
          )
        ) {
          continue;
        }
        try {
          const text = await rawFile.text();
          const relPath = (rawFile as File & { webkitRelativePath?: string }).webkitRelativePath || '';
          let folderId: string | null = null;
          if (relPath.includes('/')) {
            const topFolderName = relPath
              .split('/')[0]
              .replace(/[\u0000-\u001F\u007F\\/:*?"<>|]/g, '_')
              .replace(/^\.+/, '')
              .trim()
              .slice(0, 64);
            if (topFolderName && topFolderName !== '.' && topFolderName !== '..') {
              const key = topFolderName.toLowerCase();
              if (folderMap.has(key)) {
                folderId = folderMap.get(key)!;
              } else {
                const newFo: VaultFolder = {
                  id: `folder-imp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  name: topFolderName,
                  parentId: null,
                  expanded: true,
                  createdAt: Date.now(),
                };
                createdFolders.push(newFo);
                folderMap.set(key, newFo.id);
                folderId = newFo.id;
              }
            }
          }

          const safeFileName =
            rawFile.name
              .replace(/[\u0000-\u001F\u007F\\/:*?"<>|]/g, '_')
              .replace(/^\.+/, '')
              .trim()
              .slice(0, 120) || 'Imported Note.md';
          const meta = detectFileMeta(safeFileName, text);
          imported.push({
            id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: safeFileName,
            folderId,
            extension: meta.extension,
            detectedType: meta.detectedType,
            language: meta.language,
            content: text,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        } catch {
          // skip unreadable
        }
      }

      if (imported.length === 0) {
        showToast('No readable text or Markdown files found');
        return;
      }

      setState((prev) => ({
        ...prev,
        folders: [...prev.folders, ...createdFolders],
        files: [...imported, ...prev.files],
        activeFileId: imported[0].id,
        openTabIds: [...prev.openTabIds.slice(-6), imported[0].id],
        recentFileIds: [imported[0].id, ...prev.recentFileIds].slice(0, 10),
      }));
      showToast(
        `Opened ${imported.length} file${imported.length > 1 ? 's' : ''} (auto-detected)`
      );
    },
    [state.folders, showToast]
  );

  const exportActiveMarkdown = useCallback(async () => {
    if (!activeFile) return;
    try {
      const blob = new Blob([activeFile.content], { type: 'text/markdown;charset=utf-8' });
      const res = await saveBlobFile(blob, activeFile.name);
      showToast(
        res.method === 'native' && res.path
          ? `Saved ${activeFile.name} to ${res.path}`
          : `Exported ${activeFile.name}`
      );
    } catch {
      showToast(`Failed to export ${activeFile.name}`);
    }
  }, [activeFile, showToast]);

  const exportVaultZip = useCallback(async () => {
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const folderLookup = new Map(state.folders.map((fo) => [fo.id, fo.name]));
      const usedPaths = new Set<string>();
      for (const f of activeFiles) {
        const folderName = f.folderId ? folderLookup.get(f.folderId) : null;
        const rawPath = folderName ? `${folderName}/${f.name}` : f.name;
        const cleanBase = sanitizeZipEntryPath(rawPath, `${f.id}.md`);
        let path = cleanBase;
        let suffix = 1;
        while (usedPaths.has(path)) {
          const parts = cleanBase.split('/');
          const leaf = parts.pop() || `${f.id}.md`;
          path = parts.length > 0 ? `${parts.join('/')}/${suffix}-${leaf}` : `${suffix}-${leaf}`;
          suffix++;
        }
        usedPaths.add(path);
        zip.file(path, f.content);
      }
      const usedAttachments = new Set<string>();
      for (const asset of Object.values(state.mediaAssets)) {
        const commaIdx = asset.dataUrl.indexOf(',');
        if (commaIdx !== -1) {
          const base64 = asset.dataUrl.slice(commaIdx + 1);
          const safeLeaf =
            sanitizeZipEntryPath(asset.name || `${asset.id}.bin`, `${asset.id}.bin`)
              .split('/')
              .pop() || `${asset.id}.bin`;
          let name = safeLeaf;
          if (usedAttachments.has(name)) name = `${asset.id}-${name}`;
          usedAttachments.add(name);
          zip.file(`attachments/${name}`, base64, { base64: true });
        }
      }
      zip.file(
        'foliomd-backup-metadata.json',
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            version: getAppVersion(),
            timeline: state.manualEvents,
            citations: state.citations,
            courses: state.courses,
            pedometer: state.pedometerDays,
            attachmentCount: Object.keys(state.mediaAssets).length,
          },
          null,
          2
        )
      );
      const blob = await zip.generateAsync({ type: 'blob' });
      const fileName = `FolioMD-Vault-${todayIso()}.zip`;
      const res = await saveBlobFile(blob, fileName);
      showToast(
        res.method === 'native' && res.path
          ? `Saved Vault ZIP to ${res.path}`
          : 'Exported complete vault ZIP'
      );
    } catch {
      showToast('Failed to export Vault ZIP');
    }
  }, [activeFiles, state.folders, state.mediaAssets, state.manualEvents, state.citations, state.courses, state.pedometerDays, showToast]);

  // Image attachments
  const addImageAttachments = useCallback(
    async (fileList: FileList | File[]): Promise<MediaAsset[]> => {
      const imgs = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (imgs.length === 0) return [];
      const created: MediaAsset[] = [];
      for (const imgFile of imgs) {
        try {
          const asset = await compressImageToMediaAsset(imgFile);
          created.push(asset);
        } catch {
          // skip unreadable images
        }
      }
      if (created.length > 0) {
        setState((prev) => {
          const nextAssets = { ...prev.mediaAssets };
          for (const a of created) {
            nextAssets[a.id] = a;
          }
          return { ...prev, mediaAssets: nextAssets };
        });
        showToast(`Attached ${created.length} image${created.length > 1 ? 's' : ''}`);
      }
      return created;
    },
    [showToast]
  );

  const deleteImageAttachment = useCallback(
    (id: string) => {
      setState((prev) => {
        const nextAssets = { ...prev.mediaAssets };
        delete nextAssets[id];
        return { ...prev, mediaAssets: nextAssets };
      });
      showToast('Attachment removed');
    },
    [showToast]
  );

  // Rich Media Attachments (PDF, Audio, Video, safe raster images stored offline in mediaAssets)
  const addRichMediaAttachment = useCallback(
    async (file: File): Promise<MediaAsset | null> => {
      const allowedMime = new Set([
        'application/pdf',
        'audio/mpeg',
        'audio/mp3',
        'audio/mp4',
        'audio/ogg',
        'audio/wav',
        'audio/webm',
        'audio/aac',
        'audio/x-m4a',
        'video/mp4',
        'video/webm',
        'video/ogg',
        'image/png',
        'image/jpeg',
        'image/webp',
        'image/gif',
        'image/avif',
      ]);
      const normalizedType = (file.type || '').toLowerCase();
      if (!allowedMime.has(normalizedType)) {
        showToast('Only PDF, audio, video, and standard raster images can be embedded');
        return null;
      }
      if (file.size > 2.5 * 1024 * 1024) {
        showToast('Media file must be under 2.5 MB for reliable offline storage');
        return null;
      }
      const safeName =
        (file.name || `media-${Date.now()}`)
          .replace(/[\u0000-\u001F\u007F\\/:*?"<>|]/g, '_')
          .replace(/^\.+/, '')
          .trim()
          .slice(0, 120) || `media-${Date.now()}`;
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const asset: MediaAsset = {
            id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: safeName,
            mimeType: normalizedType,
            dataUrl,
            width: 0,
            height: 0,
            sizeBytes: file.size,
            createdAt: Date.now(),
          };
          setState((prev) => ({
            ...prev,
            mediaAssets: { ...prev.mediaAssets, [asset.id]: asset },
          }));
          showToast(`Embedded ${safeName}`);
          resolve(asset);
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
    },
    [showToast]
  );

  // AI Chat Capture actions
  const saveAiChatAsNote = useCallback(
    (chat: DetectedAiChat, customTitle?: string, course = 'AI Research') => {
      const title = (customTitle?.trim() || chat.suggestedTitle || `${chat.app} Note`).replace(
        /[\\/:*?"<>|]/g,
        ''
      );
      const finalChat: DetectedAiChat = { ...chat, suggestedTitle: title };
      const mdContent = formatAiChatAsMarkdown(finalChat, course);
      const fileName = title.endsWith('.md') ? title : `${title}.md`;

      // Reuse or create "AI Captures" folder
      let aiFolderId = state.folders.find((fo) => fo.name.toLowerCase() === 'ai captures')?.id || null;
      if (!aiFolderId) {
        const createdFolder = createFolder('AI Captures', null);
        aiFolderId = createdFolder?.id || null;
      }
      const created = createFile(fileName, aiFolderId, mdContent);
      showToast(`Saved ${chat.app} chat to AI Captures`);
      return created;
    },
    [state.folders, createFolder, createFile, showToast]
  );

  const appendAiChatToActiveNote = useCallback(
    (chat: DetectedAiChat) => {
      if (!activeFile || activeFile.locked) {
        saveAiChatAsNote(chat);
        if (activeFile?.locked) {
          showToast('Active note is locked — saved chat as a new note in AI Captures');
        }
        return;
      }
      const block = formatAiChatAsAppendBlock(chat);
      updateFileContent(activeFile.id, `${activeFile.content.trimEnd()}${block}`);
      showToast(`Appended ${chat.app} chat to ${stripExtension(activeFile.name)}`);
    },
    [activeFile, saveAiChatAsNote, updateFileContent, showToast]
  );

  // Pedometer actions
  const addSteps = useCallback((stepDelta: number, activeMinDelta = 0) => {
    const today = todayIso();
    setState((prev) => {
      const exists = prev.pedometerDays.some((d) => d.date === today);
      const nextDays = exists
        ? prev.pedometerDays.map((d) =>
            d.date === today
              ? {
                  ...d,
                  steps: Math.max(0, d.steps + stepDelta),
                  activeMin: Math.max(0, d.activeMin + activeMinDelta),
                }
              : d
          )
        : [...prev.pedometerDays.slice(-6), { date: today, steps: Math.max(0, stepDelta), activeMin: activeMinDelta }];
      return { ...prev, pedometerDays: nextDays };
    });
  }, []);

  const resetTodaySteps = useCallback(() => {
    const today = todayIso();
    setState((prev) => ({
      ...prev,
      pedometerDays: prev.pedometerDays.map((d) =>
        d.date === today ? { ...d, steps: 0, activeMin: 0 } : d
      ),
    }));
    showToast('Today step count reset');
  }, [showToast]);

  // Timeline
  const addStudyEvent = useCallback(
    (evt: Omit<StudyEvent, 'id'>) => {
      const item: StudyEvent = { ...evt, id: `evt-${Date.now()}` };
      setState((prev) => ({ ...prev, manualEvents: [...prev.manualEvents, item] }));
      showToast('Added to study timeline');
    },
    [showToast]
  );

  const toggleStudyEvent = useCallback(
    (evt: StudyEvent) => {
      if (evt.sourceFileId && typeof evt.sourceLineIndex === 'number') {
        toggleTaskInFile(evt.sourceFileId, evt.sourceLineIndex);
      } else {
        setState((prev) => ({
          ...prev,
          manualEvents: prev.manualEvents.map((e) =>
            e.id === evt.id ? { ...e, completed: !e.completed } : e
          ),
        }));
      }
    },
    [toggleTaskInFile]
  );

  const updateStudyEventStatus = useCallback(
    (evt: StudyEvent, status: NonNullable<StudyEvent['status']>) => {
      const nextCompleted = status === 'done';
      if (evt.sourceFileId && typeof evt.sourceLineIndex === 'number') {
        if (evt.completed !== nextCompleted) {
          toggleTaskInFile(evt.sourceFileId, evt.sourceLineIndex);
        }
      } else {
        setState((prev) => ({
          ...prev,
          manualEvents: prev.manualEvents.map((e) =>
            e.id === evt.id ? { ...e, status, completed: nextCompleted } : e
          ),
        }));
      }
    },
    [toggleTaskInFile]
  );

  const deleteStudyEvent = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      manualEvents: prev.manualEvents.filter((e) => e.id !== id),
    }));
  }, []);

  // Notion Workspace Databases CRUD
  const createDatabase = useCallback(
    (name: string, icon = '🗂️', description = 'Custom workspace database') => {
      const trimmed = name.trim() || 'Untitled Database';
      const db: NotionDatabase = {
        id: `db-${Date.now()}`,
        name: trimmed,
        icon,
        description,
        defaultView: 'table',
        groupByColumnId: 'col-status',
        createdAt: Date.now(),
        columns: [
          {
            id: 'col-status',
            name: 'Status',
            type: 'status',
            options: ['Not Started', 'In Progress', 'In Review', 'Done'],
          },
          {
            id: 'col-priority',
            name: 'Priority',
            type: 'priority',
            options: ['High', 'Medium', 'Low'],
          },
          { id: 'col-date', name: 'Due Date', type: 'date' },
          { id: 'col-note', name: 'Linked Note', type: 'note' },
          { id: 'col-check', name: 'Complete', type: 'checkbox' },
        ],
        rows: [
          {
            id: `row-${Date.now()}`,
            title: 'First Entry',
            icon: '📄',
            cover: 'cobalt-grid',
            createdAt: Date.now(),
            cells: {
              'col-status': 'Not Started',
              'col-priority': 'Medium',
              'col-date': todayIso(),
              'col-note': '',
              'col-check': 'false',
            },
          },
        ],
      };
      setState((prev) => ({ ...prev, databases: [db, ...prev.databases] }));
      showToast(`Created database "${trimmed}"`);
      return db;
    },
    [showToast]
  );

  const deleteDatabase = useCallback(
    (dbId: string) => {
      setState((prev) => ({
        ...prev,
        databases: prev.databases.filter((d) => d.id !== dbId),
      }));
      showToast('Database removed');
    },
    [showToast]
  );

  const addDatabaseRow = useCallback((dbId: string, row: Omit<DatabaseRow, 'id' | 'createdAt'>) => {
    const newRow: DatabaseRow = {
      ...row,
      id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      createdAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      databases: prev.databases.map((d) =>
        d.id === dbId ? { ...d, rows: [newRow, ...d.rows] } : d
      ),
    }));
  }, []);

  const updateDatabaseRow = useCallback(
    (dbId: string, rowId: string, patch: Partial<DatabaseRow>) => {
      setState((prev) => ({
        ...prev,
        databases: prev.databases.map((d) =>
          d.id === dbId
            ? {
                ...d,
                rows: d.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
              }
            : d
        ),
      }));
    },
    []
  );

  const updateDatabaseCell = useCallback(
    (dbId: string, rowId: string, colId: string, value: string) => {
      setState((prev) => ({
        ...prev,
        databases: prev.databases.map((d) =>
          d.id === dbId
            ? {
                ...d,
                rows: d.rows.map((r) =>
                  r.id === rowId ? { ...r, cells: { ...r.cells, [colId]: value } } : r
                ),
              }
            : d
        ),
      }));
    },
    []
  );

  const deleteDatabaseRow = useCallback((dbId: string, rowId: string) => {
    setState((prev) => ({
      ...prev,
      databases: prev.databases.map((d) =>
        d.id === dbId ? { ...d, rows: d.rows.filter((r) => r.id !== rowId) } : d
      ),
    }));
  }, []);

  const addDatabaseColumn = useCallback(
    (dbId: string, col: Omit<DatabaseColumn, 'id'>) => {
      const newCol: DatabaseColumn = { ...col, id: `col-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        databases: prev.databases.map((d) =>
          d.id === dbId ? { ...d, columns: [...d.columns, newCol] } : d
        ),
      }));
      showToast(`Added "${col.name}" property`);
    },
    [showToast]
  );

  const deleteDatabaseColumn = useCallback((dbId: string, colId: string) => {
    setState((prev) => ({
      ...prev,
      databases: prev.databases.map((d) =>
        d.id === dbId ? { ...d, columns: d.columns.filter((c) => c.id !== colId) } : d
      ),
    }));
  }, []);

  const addDatabaseView = useCallback(
    (dbId: string, view: Omit<DatabaseSavedView, 'id'>) => {
      const created: DatabaseSavedView = { ...view, id: `view-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        databases: prev.databases.map((d) =>
          d.id === dbId ? { ...d, views: [...(d.views || []), created] } : d
        ),
      }));
      showToast(`Saved view "${view.name}"`);
      return created;
    },
    [showToast]
  );

  const deleteDatabaseView = useCallback((dbId: string, viewId: string) => {
    setState((prev) => ({
      ...prev,
      databases: prev.databases.map((d) =>
        d.id === dbId ? { ...d, views: (d.views || []).filter((v) => v.id !== viewId) } : d
      ),
    }));
  }, []);

  const addDatabaseTemplate = useCallback(
    (dbId: string, tpl: Omit<DatabaseRowTemplate, 'id'>) => {
      const created: DatabaseRowTemplate = { ...tpl, id: `dtpl-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        databases: prev.databases.map((d) =>
          d.id === dbId ? { ...d, templates: [...(d.templates || []), created] } : d
        ),
      }));
      showToast(`Saved row template "${tpl.name}"`);
    },
    [showToast]
  );

  const deleteDatabaseTemplate = useCallback((dbId: string, tplId: string) => {
    setState((prev) => ({
      ...prev,
      databases: prev.databases.map((d) =>
        d.id === dbId ? { ...d, templates: (d.templates || []).filter((t) => t.id !== tplId) } : d
      ),
    }));
  }, []);

  // Flashcards
  const addManualCard = useCallback(
    (front: string, back: string, deck: string) => {
      const card: FlashcardItem = {
        id: `mcard-${Date.now()}`,
        front: front.trim(),
        back: back.trim(),
        deck: deck.trim() || 'General',
        isAutoExtracted: false,
      };
      setState((prev) => ({ ...prev, manualCards: [card, ...prev.manualCards] }));
      showToast('Flashcard saved');
    },
    [showToast]
  );

  const deleteManualCard = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      manualCards: prev.manualCards.filter((c) => c.id !== id),
    }));
  }, []);

  const rateFlashcard = useCallback((cardId: string, quality: 1 | 2 | 3 | 4) => {
    setState((prev) => {
      const cur = prev.cardReviews[cardId] || {
        interval: 0,
        easeFactor: 2.5,
        reps: 0,
        nextReviewAt: Date.now(),
      };
      let reps = cur.reps;
      let interval = cur.interval;
      let easeFactor = cur.easeFactor;

      if (quality === 1) {
        reps = 0;
        interval = 0.01;
        easeFactor = Math.max(1.3, easeFactor - 0.2);
      } else {
        reps += 1;
        if (reps === 1) interval = quality === 4 ? 3 : 1;
        else if (reps === 2) interval = quality === 2 ? 3 : quality === 4 ? 7 : 5;
        else interval = Math.round(interval * easeFactor * (quality === 2 ? 0.8 : quality === 4 ? 1.3 : 1));
        easeFactor = Math.max(1.3, easeFactor + (quality === 4 ? 0.15 : quality === 2 ? -0.1 : 0));
      }

      const nextReviewAt = Date.now() + interval * 86400000;
      return {
        ...prev,
        cardReviews: {
          ...prev.cardReviews,
          [cardId]: { interval, easeFactor, reps, nextReviewAt },
        },
      };
    });
  }, []);

  // Pomodoro
  const logPomodoroSession = useCallback(
    (durationMin: number, course: string, noteTitle: string) => {
      const session: PomodoroSession = {
        id: `pom-${Date.now()}`,
        date: todayIso(),
        durationMin,
        course: course || 'General',
        noteTitle: noteTitle || 'Focus Session',
        completedAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        pomodoroSessions: [session, ...prev.pomodoroSessions],
      }));
      showToast(`Logged ${durationMin}m focus session`);
    },
    [showToast]
  );

  // Citations
  const addCitation = useCallback(
    (c: Omit<CitationItem, 'id'>) => {
      const item: CitationItem = { ...c, id: `cit-${Date.now()}` };
      setState((prev) => ({ ...prev, citations: [item, ...prev.citations] }));
      showToast(`Citation [@${c.citeKey}] added`);
    },
    [showToast]
  );

  const deleteCitation = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      citations: prev.citations.filter((c) => c.id !== id),
    }));
  }, []);

  // GPA
  const addCourse = useCallback(
    (course: Omit<CourseGrade, 'id'>) => {
      const item: CourseGrade = { ...course, id: `crs-${Date.now()}` };
      setState((prev) => ({ ...prev, courses: [...prev.courses, item] }));
      showToast(`Added ${course.code}`);
    },
    [showToast]
  );

  const updateCourse = useCallback((course: CourseGrade) => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => (c.id === course.id ? course : c)),
    }));
  }, []);

  const deleteCourse = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.id !== id),
    }));
  }, []);

  const resetStarterVault = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('foliomd_vault_v1');
    setState({
      ...loadInitialState(),
      onboardingComplete: true,
      onboardingVersion: CURRENT_ONBOARDING_VERSION,
    });
    showToast('Restored starter vault');
  }, [showToast]);

  return {
    ...state,
    files: activeFiles,
    trashedFiles,
    theme: resolvedTheme,
    activeFile,
    vaultIndex,
    scheduledReminders,
    allTimelineEvents,
    allFlashcards,
    toast,
    showToast,
    updateSettings,
    toggleTheme,
    updateReaderPrefs,
    completeOnboarding,
    replayOnboarding,
    openFile,
    closeTab,
    updateFileContent,
    createSnapshot,
    restoreVersion,
    createFile,
    createSubPage,
    moveFileUnderPage,
    createSyncedBlock,
    updateSyncedBlock,
    deleteSyncedBlock,
    openOrCreateByTitle,
    renameFile,
    deleteFile,
    restoreFileFromTrash,
    permanentlyDeleteFile,
    emptyTrash,
    duplicateFile,
    updatePageMeta,
    addPageProperty,
    updatePageProperty,
    deletePageProperty,
    addPageComment,
    toggleResolveComment,
    deletePageComment,
    toggleStarFile,
    togglePinFile,
    moveFileToFolder,
    createFolder,
    toggleFolder,
    deleteFolder,
    toggleTaskInFile,
    importDeviceFiles,
    exportActiveMarkdown,
    exportVaultZip,
    addImageAttachments,
    addRichMediaAttachment,
    deleteImageAttachment,
    saveAiChatAsNote,
    appendAiChatToActiveNote,
    addSteps,
    resetTodaySteps,
    addStudyEvent,
    toggleStudyEvent,
    updateStudyEventStatus,
    deleteStudyEvent,
    createDatabase,
    deleteDatabase,
    addDatabaseRow,
    updateDatabaseRow,
    updateDatabaseCell,
    deleteDatabaseRow,
    addDatabaseColumn,
    deleteDatabaseColumn,
    addDatabaseView,
    deleteDatabaseView,
    addDatabaseTemplate,
    deleteDatabaseTemplate,
    addManualCard,
    deleteManualCard,
    rateFlashcard,
    logPomodoroSession,
    addCitation,
    deleteCitation,
    addCourse,
    updateCourse,
    deleteCourse,
    resetStarterVault,
  };
}
