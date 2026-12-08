import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Calendar,
  Clock,
  Database,
  FilePlus,
  FileText,
  FolderTree,
  GraduationCap,
  Moon,
  Network,
  PanelLeft,
  Plus,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { MarkdownEditor } from './components/editor/MarkdownEditor';
import { FileExplorer } from './components/explorer/FileExplorer';
import type { SettingsTab } from './components/settings/SettingsHub';
import { FloatingPomodoro } from './components/widgets/FloatingPomodoro';
import { OfflineIndicator, PWAInstallButton } from './components/widgets/PWAWidgets';
import type { NoteTemplate } from './data/templates';
import { useVaultStore } from './hooks/useVaultStore';
import type { AppSection, DetectedAiChat, EditorViewMode, StudySubTab } from './types/vault';
import { detectAndParseAiChat } from './utils/aiChatDetector';
import { stripExtension } from './utils/autoDetect';
import {
  cancelNativeNotification,
  consumePendingNativeIntent,
  dispatchAppBack,
  exitNativeApp,
  isNativeAndroid,
  scheduleNativeNotification,
  showSafeNotification,
  syncNativeScheduledReminders,
  syncNativeWidgetState,
  type IncomingNativeIntent,
} from './utils/nativeBridge';
import {
  extractSharedMarkdownUrl,
  fetchRemoteMarkdownContent,
  resolveRemoteMarkdownUrl,
} from './utils/remoteMarkdownFetcher';

const NotionDatabaseView = lazy(() =>
  import('./components/database/NotionDatabaseView').then((m) => ({ default: m.NotionDatabaseView }))
);
const KnowledgeGraph = lazy(() =>
  import('./components/graph/KnowledgeGraph').then((m) => ({ default: m.KnowledgeGraph }))
);
const StudyTimeline = lazy(() =>
  import('./components/student/StudyTimeline').then((m) => ({ default: m.StudyTimeline }))
);
const StudentToolkit = lazy(() =>
  import('./components/student/StudentToolkit').then((m) => ({ default: m.StudentToolkit }))
);
const SettingsHub = lazy(() =>
  import('./components/settings/SettingsHub').then((m) => ({ default: m.SettingsHub }))
);
const ExportNoteModal = lazy(() =>
  import('./components/editor/ExportNoteModal').then((m) => ({ default: m.ExportNoteModal }))
);
const AiChatCaptureModal = lazy(() =>
  import('./components/widgets/AiChatCaptureModal').then((m) => ({ default: m.AiChatCaptureModal }))
);
const AiChatSuggestionBanner = lazy(() =>
  import('./components/widgets/AiChatCaptureModal').then((m) => ({
    default: m.AiChatSuggestionBanner,
  }))
);
const OnboardingModal = lazy(() =>
  import('./components/onboarding/OnboardingModal').then((m) => ({ default: m.OnboardingModal }))
);
const CommandPalette = lazy(() =>
  import('./components/widgets/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);

function localDateLabel(): string {
  const d = new Date();
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function localTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function LazyViewFallback() {
  return (
    <div className="h-full w-full flex items-center justify-center safe-pt-content safe-pb-content text-xs text-[#64748B]">
      Loading workspace...
    </div>
  );
}

const POMODORO_DURATIONS = {
  focus: 25 * 60,
  short: 5 * 60,
  long: 15 * 60,
};

interface LaunchQueueParams {
  files?: Array<{ getFile: () => Promise<File> }>;
}

export default function App() {
  const vault = useVaultStore();

  const [section, setSection] = useState<AppSection>('editor');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('appearance');
  const [selectedDatabaseId, setSelectedDatabaseId] = useState<string | null>(null);
  const [studySubTab, setStudySubTab] = useState<StudySubTab>('flashcards');
  const [editorMode, setEditorMode] = useState<EditorViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'split' : 'read'
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [mobileFabOpen, setMobileFabOpen] = useState(false);
  const [dockVisible, setDockVisible] = useState(true);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const mobileDockRef = useRef<HTMLElement>(null);
  const [dockWidth, setDockWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth - 24, 396) : 360
  );
  const scrollPosMapRef = useRef<WeakMap<EventTarget, number>>(new WeakMap());

  // Track exact mobile dock width so CSS clip-path preserves v1.0.0's sculpted center notch AND real backdrop-filter blur
  useEffect(() => {
    const el = mobileDockRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const sync = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 120) setDockWidth(w);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const notchedDockClipPath = (() => {
    const w = Math.max(240, dockWidth);
    const c = w / 2;
    const f = (n: number) => n.toFixed(2);
    return `path('M 30 0 H ${f(c - 36.79)} A 7.5 7.5 0 0 1 ${f(c - 29.53)} 9.38 A 30.5 30.5 0 1 0 ${f(c + 29.53)} 9.38 A 7.5 7.5 0 0 1 ${f(c + 36.79)} 0 H ${f(w - 30)} A 30 30 0 0 1 ${f(w - 30)} 60 H 30 A 30 30 0 0 1 30 0 Z')`;
  })();
  const lastBackPressRef = useRef<number>(0);
  const stepGoalNotifiedDateRef = useRef<string>('');
  const vaultRef = useRef(vault);
  vaultRef.current = vault;

  // Fetches raw Markdown content from a GitHub/GitLab/direct .md link and saves the content (not the URL)
  const importRemoteMarkdownUrl = useCallback(async (rawUrl: string): Promise<boolean> => {
    const resolved = resolveRemoteMarkdownUrl(rawUrl);
    if (!resolved) return false;
    vaultRef.current.showToast(`Fetching ${resolved.fileName}...`);
    const fetched = await fetchRemoteMarkdownContent(resolved);
    if (!fetched) {
      vaultRef.current.showToast(`Could not download ${resolved.fileName} — check connection`);
      return false;
    }
    vaultRef.current.createFile(fetched.fileName, null, fetched.content);
    setSection('editor');
    setEditorMode('read');
    vaultRef.current.showToast(`Imported ${fetched.fileName} into vault`);
    return true;
  }, []);

  // Android PWA Share Target listener: fetches .md links directly or auto-detects AI app shares
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareTitle = params.get('share_title') || undefined;
    const shareText = params.get('share_text') || '';
    const shareUrl = params.get('share_url') || undefined;

    if (shareText.trim() || shareUrl) {
      const combined = shareText.trim() || `${shareTitle || ''}\n${shareUrl || ''}`.trim();
      const cleanUrl = `${window.location.origin}${window.location.pathname}${window.location.hash}`;
      window.history.replaceState({}, document.title, cleanUrl);

      const remoteMd = extractSharedMarkdownUrl(combined, shareUrl);
      if (remoteMd) {
        void importRemoteMarkdownUrl(remoteMd.originalUrl);
        return;
      }

      const detected = detectAndParseAiChat(combined, shareTitle, shareUrl, false);
      if (detected) {
        setDetectedAiChat(detected);
      } else if (combined) {
        const safeTitle = (shareTitle || `Shared Note ${localDateLabel()}`)
          .replace(/[\\/:*?"<>|]/g, '')
          .slice(0, 64)
          .trim();
        vaultRef.current.createFile(`${safeTitle || 'Shared Note'}.md`, null, combined);
        setSection('editor');
        setEditorMode('read');
      }
    }
  }, [importRemoteMarkdownUrl]);

  // Global paste listener (when not typing in an input/textarea): imports .md URLs or detects AI chats
  useEffect(() => {
    const onGlobalPaste = (e: ClipboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          (activeEl as HTMLElement).isContentEditable)
      ) {
        return;
      }
      const pasted = e.clipboardData?.getData('text/plain') || '';
      if (!pasted.trim()) return;
      const remoteMd = extractSharedMarkdownUrl(pasted);
      if (remoteMd) {
        void importRemoteMarkdownUrl(remoteMd.originalUrl);
        return;
      }
      const detected = detectAndParseAiChat(pasted, undefined, undefined, false);
      if (detected) {
        setDetectedAiChat(detected);
      }
    };
    window.addEventListener('paste', onGlobalPaste);
    return () => window.removeEventListener('paste', onGlobalPaste);
  }, [importRemoteMarkdownUrl]);

  // OS File Handler (PWA LaunchQueue API: opens .md files tapped anywhere on Android/Desktop)
  useEffect(() => {
    const win = window as unknown as {
      launchQueue?: { setConsumer: (cb: (params: LaunchQueueParams) => void) => void };
    };
    if (!win.launchQueue?.setConsumer) return;
    win.launchQueue.setConsumer(async (launchParams) => {
      if (!launchParams?.files || launchParams.files.length === 0) return;
      const incoming: File[] = [];
      for (const handle of launchParams.files) {
        try {
          incoming.push(await handle.getFile());
        } catch {
          // ignore unreadable handle
        }
      }
      if (incoming.length > 0) {
        await vault.importDeviceFiles(incoming);
        setSection('editor');
      }
    });
  }, [vault.importDeviceFiles]);

  // Hide mobile floating dock while typing (soft keyboard open) and restore immediately on keyboard dismiss
  useEffect(() => {
    let maxH = window.visualViewport?.height || window.innerHeight;
    let wasShrunk = false;

    const isEditable = (el: Element | null) =>
      !!el &&
      (el.tagName === 'INPUT' ||
        el.tagName === 'TEXTAREA' ||
        (el as HTMLElement).isContentEditable);

    const onViewportChange = () => {
      if (window.innerWidth >= 1024) {
        setKeyboardOpen(false);
        wasShrunk = false;
        return;
      }
      const curH = window.visualViewport?.height || window.innerHeight;
      if (curH > maxH) maxH = curH;
      const overlayOffset = window.visualViewport
        ? Math.max(0, window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop)
        : 0;
      const shrink = Math.max(0, maxH - curH);
      if (overlayOffset > 90 || shrink > 110) {
        wasShrunk = true;
        if (isEditable(document.activeElement)) setKeyboardOpen(true);
      } else if (wasShrunk && overlayOffset <= 40 && shrink <= 70) {
        wasShrunk = false;
        setKeyboardOpen(false);
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      if (window.innerWidth < 1024 && isEditable(e.target as Element | null)) {
        setKeyboardOpen(true);
      }
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        if (!isEditable(document.activeElement)) {
          wasShrunk = false;
          setKeyboardOpen(false);
        }
      }, 120);
    };
    window.addEventListener('resize', onViewportChange);
    window.visualViewport?.addEventListener('resize', onViewportChange);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('resize', onViewportChange);
      window.visualViewport?.removeEventListener('resize', onViewportChange);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // Android AI App Auto-Detection & Capture Modal state
  const [detectedAiChat, setDetectedAiChat] = useState<DetectedAiChat | null>(null);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiModalInitial, setAiModalInitial] = useState<DetectedAiChat | null>(null);

  // Persistent Pomodoro timer state
  const [pomodoroMode, setPomodoroMode] = useState<'focus' | 'short' | 'long'>('focus');
  const [pomodoroSec, setPomodoroSec] = useState(POMODORO_DURATIONS.focus);
  const pomodoroSecRef = useRef(pomodoroSec);
  pomodoroSecRef.current = pomodoroSec;
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [showFloatingTimer, setShowFloatingTimer] = useState(false);

  // Route deep-links from all 10 Android home-screen widgets & native notifications
  const handleDeepLink = useCallback((route: string, param?: string) => {
    const r = (route || '').toLowerCase();
    if (r === 'new-note') {
      vaultRef.current.createFile(`Note ${localDateLabel()}.md`, null);
      setSection('editor');
      setEditorMode(window.innerWidth >= 1024 ? 'split' : 'live');
    } else if (r === 'new-task' || r === 'timeline') {
      setSection('timeline');
    } else if (r === 'ai-capture') {
      setAiModalOpen(true);
    } else if (r === 'search') {
      setCommandOpen(true);
    } else if (r === 'open-note' && param) {
      vaultRef.current.openFile(param);
      setSection('editor');
      setEditorMode('read');
    } else if (r === 'pomodoro' || r === 'pomodoro-start') {
      setStudySubTab('pomodoro');
      setSection('study');
      if (r === 'pomodoro-start') {
        setPomodoroMode('focus');
        setPomodoroSec(POMODORO_DURATIONS.focus);
        setPomodoroRunning(true);
        setShowFloatingTimer(true);
      }
    } else if (r === 'flashcards') {
      setStudySubTab('flashcards');
      setSection('study');
    } else if (r === 'pedometer') {
      setStudySubTab('pedometer');
      setSection('study');
    } else if (r === 'gpa') {
      setStudySubTab('gpa');
      setSection('study');
    } else if (r === 'study') {
      setSection('study');
    } else if (r === 'databases') {
      setSection('database');
    } else if (r === 'graph') {
      setSection('graph');
    } else if (r === 'explorer') {
      if (window.innerWidth < 1024) {
        setSection('explorer');
      } else {
        setSidebarOpen(true);
        setSection('editor');
      }
    } else if (r === 'widgets') {
      setSettingsTab('widgets');
      setSection('settings');
    } else if (r === 'settings') {
      setSection('settings');
    } else {
      setSection('editor');
    }
  }, []);

  // Native Android Open-With (.md/.txt), Share-To (including remote .md link content fetch), & Widget/Notification Deep-Links
  useEffect(() => {
    const handleIncomingIntent = (intent: IncomingNativeIntent | null) => {
      if (!intent) return;
      if (intent.type === 'deeplink') {
        handleDeepLink(intent.route || 'editor', intent.param);
        return;
      }
      if (intent.type === 'file' && typeof intent.content === 'string') {
        const name = (intent.fileName || 'Shared Note.md').trim();
        const fileObj = new File([intent.content], name, {
          type: intent.mimeType || 'text/markdown',
        });
        void vaultRef.current.importDeviceFiles([fileObj]).then(() => {
          setSection('editor');
          setEditorMode('read');
        });
      } else if (intent.type === 'share') {
        const text = (intent.content || '').trim();
        const combined = text || `${intent.title || ''}\n${intent.url || ''}`.trim();
        if (!combined) return;

        // If the shared link points to a .md file (e.g. GitHub blob/raw .md), fetch & save its content directly!
        const remoteMd = extractSharedMarkdownUrl(combined, intent.url);
        if (remoteMd) {
          void importRemoteMarkdownUrl(remoteMd.originalUrl);
          return;
        }

        // Only open AI Chat Capture if an actual AI app signature / conversation pattern matches
        const detected = detectAndParseAiChat(combined, intent.title, intent.url, false);
        if (detected) {
          setDetectedAiChat(detected);
        } else {
          const cleanTitle = (intent.title || `Shared Note ${localDateLabel()}`)
            .replace(/[\\/:*?"<>|]/g, '')
            .slice(0, 64)
            .trim();
          vaultRef.current.createFile(`${cleanTitle || 'Shared Note'}.md`, null, combined);
          setSection('editor');
          setEditorMode('read');
        }
      }
    };

    void consumePendingNativeIntent().then(handleIncomingIntent);

    const onNativeIntentEvent = (e: Event) => {
      const detail = (e as CustomEvent<IncomingNativeIntent>).detail;
      handleIncomingIntent(detail);
    };
    window.addEventListener('foliomd:intent', onNativeIntentEvent);
    return () => window.removeEventListener('foliomd:intent', onNativeIntentEvent);
  }, [handleDeepLink, importRemoteMarkdownUrl]);

  // Native Android hardware/gesture Back button handler
  useEffect(() => {
    const onNativeBack = () => {
      if (dispatchAppBack()) return;
      if (commandOpen) {
        setCommandOpen(false);
        return;
      }
      if (exportModalOpen) {
        setExportModalOpen(false);
        return;
      }
      if (aiModalOpen) {
        setAiModalOpen(false);
        setAiModalInitial(null);
        return;
      }
      if (mobileFabOpen) {
        setMobileFabOpen(false);
        return;
      }
      if (detectedAiChat) {
        setDetectedAiChat(null);
        return;
      }
      if (section !== 'editor') {
        setSection('editor');
        return;
      }
      if (isNativeAndroid()) {
        const now = Date.now();
        if (now - lastBackPressRef.current < 2200) {
          exitNativeApp();
        } else {
          lastBackPressRef.current = now;
          vaultRef.current.showToast('Press back again to exit FolioMD');
        }
      }
    };

    window.addEventListener('foliomd:back', onNativeBack);
    return () => window.removeEventListener('foliomd:back', onNativeBack);
  }, [commandOpen, exportModalOpen, aiModalOpen, mobileFabOpen, detectedAiChat, section]);

  // Global keyboard shortcuts (Ctrl/Cmd+K Command Palette, Ctrl/Cmd+B Sidebar, Esc for mobile FAB)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if (e.key === 'Escape' && mobileFabOpen) {
        setMobileFabOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileFabOpen]);

  // Auto-hide mobile floating dock on downward scroll and reveal smoothly on upward scroll
  useEffect(() => {
    setDockVisible(true);
  }, [section]);

  useEffect(() => {
    const onScrollCapture = (e: Event) => {
      if (window.innerWidth >= 1024) return;
      const target = e.target as HTMLElement | Document | null;
      if (!target || target === document) return;
      const el = target as HTMLElement;
      // Only react to meaningful vertical scroll containers (skip tiny popovers or horizontal strips)
      if (el.scrollHeight <= el.clientHeight + 48) return;

      const curTop = el.scrollTop;
      const prevTop = scrollPosMapRef.current.get(el) ?? curTop;
      scrollPosMapRef.current.set(el, curTop);
      const delta = curTop - prevTop;

      if (curTop <= 24) {
        setDockVisible(true);
        return;
      }
      if (Math.abs(delta) < 7) return;
      if (delta > 0 && curTop > 56 && !mobileFabOpen) {
        setDockVisible(false);
      } else if (delta < 0) {
        setDockVisible(true);
      }
    };

    document.addEventListener('scroll', onScrollCapture, true);
    return () => document.removeEventListener('scroll', onScrollCapture, true);
  }, [mobileFabOpen]);

  // Pomodoro tick interval (pure state updater; never resets while typing in vault)
  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = window.setInterval(() => {
      setPomodoroSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomodoroRunning]);

  // Schedule or cancel native background alarm when Pomodoro starts/pauses on Android
  useEffect(() => {
    if (!isNativeAndroid()) return;
    const enabled = vault.settings.notifications?.pomodoroAlertsEnabled !== false;
    const remainingSec = pomodoroSecRef.current;
    if (pomodoroRunning && enabled && remainingSec > 5) {
      const title =
        pomodoroMode === 'focus' ? 'FolioMD Focus Complete' : 'FolioMD Break Complete';
      const body =
        pomodoroMode === 'focus'
          ? 'Great 25m focus session! Take a quick walk break.'
          : 'Break finished — ready for your next focus sprint.';
      void scheduleNativeNotification({
        id: 'pomodoro-active',
        title,
        body,
        triggerAtMs: Date.now() + remainingSec * 1000,
        channel: 'pomodoro',
        deepLink: 'pomodoro',
      });
    } else if (!pomodoroRunning) {
      void cancelNativeNotification('pomodoro-active');
    }
  }, [pomodoroRunning, pomodoroMode, vault.settings.notifications?.pomodoroAlertsEnabled]);

  // Handle Pomodoro completion outside state updater (safe in StrictMode & native Android)
  useEffect(() => {
    if (!pomodoroRunning || pomodoroSec > 0) return;
    setPomodoroRunning(false);
    setPomodoroSec(POMODORO_DURATIONS[pomodoroMode]);
    void cancelNativeNotification('pomodoro-active');
    const currentVault = vaultRef.current;
    const alertsEnabled = currentVault.settings.notifications?.pomodoroAlertsEnabled !== false;
    if (pomodoroMode === 'focus') {
      const activeFm = currentVault.activeFile
        ? currentVault.vaultIndex.byFileId[currentVault.activeFile.id]?.frontmatter
        : undefined;
      currentVault.logPomodoroSession(
        25,
        typeof activeFm?.course === 'string' ? activeFm.course : 'Study',
        currentVault.activeFile?.name || 'Focus Session'
      );
      if (alertsEnabled) {
        void showSafeNotification(
          'FolioMD Focus Complete',
          'Great 25m focus session! Take a quick walk break.',
          { channel: 'pomodoro', deepLink: 'pomodoro' }
        );
      }
    } else if (alertsEnabled) {
      void showSafeNotification(
        'FolioMD Break Complete',
        'Break finished — ready to start your next focus sprint.',
        { channel: 'pomodoro', deepLink: 'pomodoro' }
      );
    }
  }, [pomodoroRunning, pomodoroSec, pomodoroMode]);

  // Sync upcoming @remind() entries to native Android AlarmManager
  useEffect(() => {
    if (!isNativeAndroid()) return;
    const enabled = vault.settings.notifications?.remindersEnabled !== false;
    if (!enabled) {
      void syncNativeScheduledReminders([]);
      return;
    }
    const now = Date.now();
    const upcoming = vault.scheduledReminders
      .filter((r) => r.triggerAtMs > now + 2000)
      .slice(0, 35)
      .map((r) => ({
        id: r.id,
        title: `Reminder: ${r.label}`,
        body: `From note "${r.fileName}" (${r.date} ${r.time})`,
        triggerAtMs: r.triggerAtMs,
        channel: 'reminders' as const,
        deepLink: `open-note/${encodeURIComponent(r.fileId)}`,
      }));
    void syncNativeScheduledReminders(upcoming);
  }, [vault.scheduledReminders, vault.settings.notifications?.remindersEnabled]);

  // Step Goal reached celebration notification (fires once per local day)
  useEffect(() => {
    if (vault.settings.notifications?.stepGoalAlertsEnabled === false) return;
    const today = localTodayIso();
    const todaySteps = vault.pedometerDays.find((d) => d.date === today)?.steps || 0;
    if (
      todaySteps >= vault.settings.stepGoal &&
      vault.settings.stepGoal > 0 &&
      stepGoalNotifiedDateRef.current !== today
    ) {
      stepGoalNotifiedDateRef.current = today;
      void showSafeNotification(
        'Daily Step Goal Reached!',
        `You hit ${todaySteps.toLocaleString()} steps today — great active study break.`,
        { channel: 'study', deepLink: 'pedometer' }
      );
    }
  }, [vault.pedometerDays, vault.settings.stepGoal, vault.settings.notifications?.stepGoalAlertsEnabled]);

  // Debounced live state sync to all 10 Android Home-Screen Widgets
  useEffect(() => {
    if (!isNativeAndroid()) return;
    const timer = window.setTimeout(() => {
      const today = localTodayIso();
      const totalWords = Object.values(vault.vaultIndex.byFileId).reduce(
        (sum, a) => sum + (a?.wordCount || 0),
        0
      );
      const totalTags = Object.keys(vault.vaultIndex.allTags).length;
      const openTasks = vault.allTimelineEvents.filter((e) => !e.completed).length;

      const sortedRecent = [...vault.files]
        .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt)
        .slice(0, 3)
        .map((f) => ({
          id: f.id,
          title: `${f.icon ? `${f.icon} ` : ''}${stripExtension(f.name)}`,
          meta: `${vault.vaultIndex.byFileId[f.id]?.wordCount || 0}w`,
        }));

      const pinnedFile =
        vault.files.find((f) => f.pinned) ||
        vault.files.find((f) => f.starred) ||
        vault.activeFile ||
        vault.files[0];
      const pinnedExcerpt = pinnedFile
        ? (vault.vaultIndex.byFileId[pinnedFile.id]?.bodyContent || pinnedFile.content)
            .replace(/^#+\s+/gm, '')
            .replace(/[`*_>#[\]]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 180)
        : '';

      const upcomingDeadlines = vault.allTimelineEvents
        .filter((e) => !e.completed)
        .slice(0, 3)
        .map((e) => ({
          title: e.title,
          dueLabel: e.dueDate === today ? 'Today' : e.dueDate < today ? 'Overdue' : e.dueDate.slice(5),
          course: e.course,
        }));

      const todayFocusMin = vault.pomodoroSessions
        .filter((s) => s.date === today)
        .reduce((sum, s) => sum + s.durationMin, 0);

      const masteredCards = vault.allFlashcards.filter(
        (c) => (vault.cardReviews[c.id]?.reps || 0) >= 2
      ).length;
      const nextCard = vault.allFlashcards[0];

      const todayPed = vault.pedometerDays.find((d) => d.date === today) || { steps: 0, activeMin: 0 };
      const pedPct = Math.min(100, Math.round((todayPed.steps / Math.max(1, vault.settings.stepGoal)) * 100));

      const totalCredits = vault.courses.reduce((s, c) => s + c.credits, 0);
      const gpaVal =
        totalCredits > 0
          ? vault.courses.reduce((acc, c) => {
              const totalW = c.components.reduce((s, x) => s + x.weight, 0) || 100;
              const pct = c.components.reduce((s, x) => s + (x.score * x.weight) / totalW, 0);
              const pts =
                pct >= 93 ? 4.0 : pct >= 90 ? 3.7 : pct >= 87 ? 3.3 : pct >= 83 ? 3.0 : pct >= 80 ? 2.7 : pct >= 77 ? 2.3 : pct >= 73 ? 2.0 : pct >= 70 ? 1.7 : pct >= 60 ? 1.0 : 0.0;
              return acc + pts * c.credits;
            }, 0) / totalCredits
          : 0;

      const mm = String(Math.floor(pomodoroSec / 60)).padStart(2, '0');
      const ss = String(pomodoroSec % 60).padStart(2, '0');

      void syncNativeWidgetState({
        theme: vault.theme,
        totalNotes: vault.files.length,
        totalWords,
        totalTags,
        openTasks,
        recentNotes: sortedRecent,
        pinnedNote: pinnedFile
          ? {
              id: pinnedFile.id,
              title: stripExtension(pinnedFile.name),
              excerpt: pinnedExcerpt || 'Tap to open in FolioMD.',
            }
          : null,
        upcomingDeadlines,
        pomodoro: {
          status: pomodoroRunning ? (pomodoroMode === 'focus' ? 'Focusing' : 'Break') : 'Ready',
          timeText: `${mm}:${ss}`,
          todayMinutes: todayFocusMin,
          totalSessions: vault.pomodoroSessions.length,
        },
        flashcard: {
          deck: nextCard?.deck || '',
          front: nextCard?.front || '',
          totalCards: vault.allFlashcards.length,
          masteredCards,
        },
        pedometer: {
          steps: todayPed.steps,
          goal: vault.settings.stepGoal,
          percent: pedPct,
          distanceKm: (todayPed.steps * 0.00076).toFixed(2),
          calories: Math.round(todayPed.steps * 0.042),
        },
        gpa: {
          value: gpaVal.toFixed(2),
          courseCount: vault.courses.length,
          credits: totalCredits,
        },
      });
    }, 500);

    return () => window.clearTimeout(timer);
  }, [
    vault.theme,
    vault.files,
    vault.activeFile,
    vault.vaultIndex,
    vault.allTimelineEvents,
    vault.pomodoroSessions,
    vault.allFlashcards,
    vault.cardReviews,
    vault.pedometerDays,
    vault.settings.stepGoal,
    vault.courses,
    pomodoroRunning,
    pomodoroMode,
  ]);

  const handlePomodoroMode = (m: 'focus' | 'short' | 'long') => {
    setPomodoroRunning(false);
    setPomodoroMode(m);
    setPomodoroSec(POMODORO_DURATIONS[m]);
  };

  const handleUseTemplate = (tpl: NoteTemplate) => {
    const uniqueName = `${tpl.defaultFileName.replace(/\.md$/, '')} (${localTodayIso().slice(5)}).md`;
    vault.createFile(uniqueName, null, tpl.content);
    setSection('editor');
    setEditorMode(window.innerWidth >= 1024 ? 'split' : 'live');
  };

  const handleInsertCitation = (citeKey: string) => {
    if (!vault.activeFile) return;
    vault.updateFileContent(
      vault.activeFile.id,
      `${vault.activeFile.content.trimEnd()}\n\nReference: [@${citeKey}]\n`
    );
    vault.showToast(`Inserted [@${citeKey}] into ${vault.activeFile.name}`);
    setSection('editor');
  };

  const activeAnalytics = vault.activeFile
    ? vault.vaultIndex.byFileId[vault.activeFile.id]
    : undefined;

  const activeVersions = vault.activeFile ? vault.versions[vault.activeFile.id] || [] : [];
  const totalVersionsCount = Object.values(vault.versions).reduce((s, arr) => s + arr.length, 0);

  return (
    <MotionConfig reducedMotion="user">
      <div className="h-dvh relative flex flex-col bg-white dark:bg-[#0B0D10] text-[#0F172A] dark:text-[#F1F5F9] overflow-hidden">
        {/* Android Edge-to-Edge Status Bar Scrim (macOS-style translucent frosted glass) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed top-0 inset-x-0 z-50 safe-top-bar-scrim status-bar-glass"
        />

        {/* True Floating Frosted-Glass Capsule Primary Header (Matches Mobile Floating Dock) */}
        <header className="fixed safe-top-header inset-x-3 sm:inset-x-5 z-40 mx-auto max-w-[1440px] h-12 px-2 sm:px-3 rounded-full floating-capsule flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Brand Wordmark + Desktop Sidebar Toggle */}
          <div className="flex items-center gap-1.5 pl-1 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setSidebarOpen((v) => !v)}
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-[#0F172A]/6 dark:hover:bg-white/10 text-[#475569] dark:text-[#94A3B8] transition-colors"
              title="Toggle Vault Sidebar (Ctrl+B)"
              aria-label="Toggle vault sidebar"
            >
              <PanelLeft className="w-4 h-4" />
            </motion.button>
            <button
              type="button"
              onClick={() => setSection('editor')}
              className="font-display text-base font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] px-1 whitespace-nowrap shrink-0"
            >
              FolioMD
            </button>
          </div>

          {/* Zone 2: Fluid Desktop Pill Navigation (Matching Floating Dock Active Pill) */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1 text-xs font-medium">
            {(
              [
                { id: 'editor', label: 'Notes' },
                { id: 'database', label: 'Databases' },
                { id: 'graph', label: 'Graph' },
                { id: 'timeline', label: 'Timeline' },
                { id: 'study', label: 'Study' },
                { id: 'settings', label: 'Settings' },
              ] as const
            ).map((item) => {
              const active = section === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setSection(item.id)}
                  className={`relative h-8.5 px-4 rounded-full inline-flex items-center justify-center transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#1D4ED8] dark:text-[#60A5FA] font-semibold'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: 'spring', stiffness: 430, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#1D4ED8]/12 dark:bg-[#3B82F6]/20"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </motion.button>
              );
            })}
          </nav>

          {/* Zone 3: Pure Borderless Icon-Only Utility Controls (No Box Outlines / No Filled Boxes) */}
          <div className="flex items-center gap-0.5 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={() => setCommandOpen(true)}
              className="w-9 h-9 inline-flex items-center justify-center rounded-full text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors"
              title="Search & Command Palette (Ctrl+K)"
              aria-label="Open command palette"
            >
              <Search className="w-4 h-4" />
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={() => {
                setAiModalInitial(detectedAiChat);
                setAiModalOpen(true);
              }}
              className={`relative w-9 h-9 inline-flex items-center justify-center rounded-full transition-colors ${
                detectedAiChat
                  ? 'text-[#1D4ED8] dark:text-[#3B82F6] bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] hover:text-[#1D4ED8] dark:hover:text-[#3B82F6]'
              }`}
              title="AI App Chat Capture (ChatGPT, Gemini, Claude, Perplexity)"
              aria-label="Capture AI App Chat"
            >
              <Bot className="w-4 h-4" />
              {detectedAiChat && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6]" />
              )}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={() => setShowFloatingTimer((v) => !v)}
              className={`w-9 h-9 inline-flex items-center justify-center rounded-full transition-colors ${
                showFloatingTimer || pomodoroRunning
                  ? 'text-[#1D4ED8] dark:text-[#3B82F6] bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
              title="Floating Pomodoro Timer"
              aria-label="Toggle floating Pomodoro timer"
            >
              <Clock className="w-4 h-4" />
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={vault.toggleTheme}
              className="w-9 h-9 inline-flex items-center justify-center rounded-full text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors"
              title={vault.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
            >
              {vault.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={() => setSection(section === 'graph' ? 'editor' : 'graph')}
              className={`lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-full transition-colors ${
                section === 'graph'
                  ? 'text-[#1D4ED8] dark:text-[#3B82F6] bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]'
              }`}
              title="Knowledge Graph"
              aria-label="Open Knowledge Graph"
            >
              <Network className="w-4 h-4" />
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={() => setSection(section === 'settings' ? 'editor' : 'settings')}
              className={`lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-full transition-colors ${
                section === 'settings'
                  ? 'text-[#1D4ED8] dark:text-[#3B82F6] bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27]'
              }`}
              title="Settings, Permissions, Support & Project ZIP"
              aria-label="Open Settings"
            >
              <Settings className="w-4 h-4" />
            </motion.button>

            <PWAInstallButton />

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={() => {
                vault.createFile(`Note ${localDateLabel()}.md`, null);
                setSection('editor');
                setEditorMode(window.innerWidth >= 1024 ? 'split' : 'live');
              }}
              className="hidden sm:inline-flex w-9 h-9 items-center justify-center rounded-full text-[#1D4ED8] dark:text-[#3B82F6] hover:bg-[#1D4ED8]/10 dark:hover:bg-[#3B82F6]/15 shrink-0 transition-colors"
              title="Create New Markdown Note"
              aria-label="Create New Markdown Note"
            >
              <FilePlus className="w-4 h-4" />
            </motion.button>
          </div>
        </header>

        {/* Main Adaptive Workspace Area — Full Edge-to-Edge Height so Content Scrolls Behind Floating Dock */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Desktop Collapsible Left Sidebar */}
          {sidebarOpen && (
            <aside className="hidden lg:block w-72 border-r border-[#E2E8F0] dark:border-[#232832] shrink-0 h-full overflow-hidden">
              <FileExplorer
                folders={vault.folders}
                files={vault.files}
                trashedFiles={vault.trashedFiles}
                databases={vault.databases}
                activeFileId={vault.activeFileId}
                vaultIndex={vault.vaultIndex}
                activeTagFilter={activeTagFilter}
                onSetTagFilter={setActiveTagFilter}
                onSelectFile={(id) => {
                  vault.openFile(id);
                  setSection('editor');
                }}
                onCreateFile={(name, folderId) => {
                  vault.createFile(name, folderId);
                  setSection('editor');
                }}
                onCreateSubPage={(parentFileId, name) => {
                  vault.createSubPage(parentFileId, name);
                  setSection('editor');
                }}
                onCreateFolder={vault.createFolder}
                onToggleFolder={vault.toggleFolder}
                onDeleteFolder={vault.deleteFolder}
                onRenameFile={vault.renameFile}
                onDeleteFile={vault.deleteFile}
                onDuplicateFile={vault.duplicateFile}
                onRestoreFile={vault.restoreFileFromTrash}
                onPermanentlyDeleteFile={vault.permanentlyDeleteFile}
                onEmptyTrash={vault.emptyTrash}
                onToggleStar={vault.toggleStarFile}
                onTogglePin={vault.togglePinFile}
                onImportFiles={vault.importDeviceFiles}
                onExportZip={vault.exportVaultZip}
                onOpenTemplates={() => {
                  setStudySubTab('templates');
                  setSection('study');
                }}
                onOpenDatabases={(dbId) => {
                  if (dbId) setSelectedDatabaseId(dbId);
                  setSection('database');
                }}
              />
            </aside>
          )}

          {/* Active Center Stage with Fluid Section Transitions */}
          <main className="flex-1 min-w-0 h-full overflow-hidden relative">
            <AnimatePresence mode="wait">
              <motion.div
                key={section}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="h-full w-full"
              >
                {section === 'explorer' && (
                  <FileExplorer
                    folders={vault.folders}
                    files={vault.files}
                    trashedFiles={vault.trashedFiles}
                    databases={vault.databases}
                    activeFileId={vault.activeFileId}
                    vaultIndex={vault.vaultIndex}
                    activeTagFilter={activeTagFilter}
                    onSetTagFilter={setActiveTagFilter}
                    onSelectFile={(id) => {
                      vault.openFile(id);
                      setSection('editor');
                    }}
                    onCreateFile={(name, folderId) => {
                      vault.createFile(name, folderId);
                      setSection('editor');
                    }}
                    onCreateSubPage={(parentFileId, name) => {
                      vault.createSubPage(parentFileId, name);
                      setSection('editor');
                    }}
                    onCreateFolder={vault.createFolder}
                    onToggleFolder={vault.toggleFolder}
                    onDeleteFolder={vault.deleteFolder}
                    onRenameFile={vault.renameFile}
                    onDeleteFile={vault.deleteFile}
                    onDuplicateFile={vault.duplicateFile}
                    onRestoreFile={vault.restoreFileFromTrash}
                    onPermanentlyDeleteFile={vault.permanentlyDeleteFile}
                    onEmptyTrash={vault.emptyTrash}
                    onToggleStar={vault.toggleStarFile}
                    onTogglePin={vault.togglePinFile}
                    onImportFiles={vault.importDeviceFiles}
                    onExportZip={vault.exportVaultZip}
                    onOpenTemplates={() => {
                      setStudySubTab('templates');
                      setSection('study');
                    }}
                    onOpenDatabases={(dbId) => {
                      if (dbId) setSelectedDatabaseId(dbId);
                      setSection('database');
                    }}
                  />
                )}

                {section === 'database' && (
                  <Suspense fallback={<LazyViewFallback />}>
                    <NotionDatabaseView
                      databases={vault.databases}
                      initialDatabaseId={selectedDatabaseId}
                      files={vault.files}
                      theme={vault.theme}
                      onCreateDatabase={vault.createDatabase}
                      onDeleteDatabase={vault.deleteDatabase}
                      onAddRow={vault.addDatabaseRow}
                      onUpdateRow={vault.updateDatabaseRow}
                      onUpdateCell={vault.updateDatabaseCell}
                      onDeleteRow={vault.deleteDatabaseRow}
                      onAddColumn={vault.addDatabaseColumn}
                      onDeleteColumn={vault.deleteDatabaseColumn}
                      onAddView={vault.addDatabaseView}
                      onDeleteView={vault.deleteDatabaseView}
                      onAddTemplate={vault.addDatabaseTemplate}
                      onDeleteTemplate={vault.deleteDatabaseTemplate}
                      onOpenNoteByTitle={(title) => {
                        vault.openOrCreateByTitle(title);
                        setSection('editor');
                      }}
                      onCreateNoteFromRow={(title, body) => {
                        vault.createFile(`${title.replace(/\.md$/i, '')}.md`, null, body);
                        setSection('editor');
                      }}
                    />
                  </Suspense>
                )}

                {section === 'editor' && (!vault.activeFile || !activeAnalytics) && (
                  <div className="h-full flex items-center justify-center p-6 safe-pt-content safe-pb-content">
                    <div className="max-w-sm w-full rounded-3xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] p-6 text-center space-y-4">
                      <FileText className="w-10 h-10 mx-auto text-[#1D4ED8] dark:text-[#3B82F6]" />
                      <div>
                        <h2 className="text-base font-bold">No Active Note</h2>
                        <p className="text-xs text-[#64748B] mt-1">
                          Create a fresh Markdown note or restore notes from your Vault Explorer.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          vault.createFile('Untitled Note.md', null);
                          setEditorMode(window.innerWidth >= 1024 ? 'split' : 'live');
                        }}
                        className="w-full h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <FilePlus className="w-4 h-4" />
                        <span>Create New Note</span>
                      </button>
                    </div>
                  </div>
                )}

                {section === 'editor' && vault.activeFile && activeAnalytics && (
                  <MarkdownEditor
                    file={vault.activeFile}
                    folders={vault.folders}
                    allFiles={vault.files}
                    mediaAssets={vault.mediaAssets}
                    openTabIds={vault.openTabIds}
                    recentFileIds={vault.recentFileIds}
                    versions={activeVersions}
                    analytics={activeAnalytics}
                    vaultIndex={vault.vaultIndex}
                    theme={vault.theme}
                    viewMode={editorMode}
                    onChangeViewMode={setEditorMode}
                    readerPrefs={vault.readerPrefs}
                    onUpdateReaderPrefs={vault.updateReaderPrefs}
                    onChangeContent={(c) => vault.updateFileContent(vault.activeFile!.id, c)}
                    onSelectFile={vault.openFile}
                    onCloseTab={vault.closeTab}
                    onWikilinkClick={(target, heading) => {
                      vault.openOrCreateByTitle(target, heading);
                    }}
                    onTagClick={(tag) => {
                      setActiveTagFilter(tag);
                      if (window.innerWidth < 1024) {
                        setSection('explorer');
                      } else {
                        setSidebarOpen(true);
                      }
                    }}
                    onToggleTask={(lineIndex) =>
                      vault.toggleTaskInFile(vault.activeFile!.id, lineIndex)
                    }
                    onAttachImages={vault.addImageAttachments}
                    onDeleteMedia={vault.deleteImageAttachment}
                    onCreateSnapshot={(lbl) => vault.createSnapshot(vault.activeFile!.id, lbl)}
                    onRestoreVersion={(verId) => vault.restoreVersion(vault.activeFile!.id, verId)}
                    onExportMarkdown={() => setExportModalOpen(true)}
                    onOpenGraph={() => setSection('graph')}
                    onCitationClick={() => {
                      setStudySubTab('citations');
                      setSection('study');
                    }}
                    onUpdatePageMeta={(patch) => vault.updatePageMeta(vault.activeFile!.id, patch)}
                    onAddPageProperty={(prop) => vault.addPageProperty(vault.activeFile!.id, prop)}
                    onUpdatePageProperty={(propId, patch) =>
                      vault.updatePageProperty(vault.activeFile!.id, propId, patch)
                    }
                    onDeletePageProperty={(propId) =>
                      vault.deletePageProperty(vault.activeFile!.id, propId)
                    }
                    onAddPageComment={(txt) => vault.addPageComment(vault.activeFile!.id, txt)}
                    onToggleResolveComment={(cid) =>
                      vault.toggleResolveComment(vault.activeFile!.id, cid)
                    }
                    onDeletePageComment={(cid) =>
                      vault.deletePageComment(vault.activeFile!.id, cid)
                    }
                    onToggleStar={() => vault.toggleStarFile(vault.activeFile!.id)}
                    onDuplicate={() => vault.duplicateFile(vault.activeFile!.id)}
                    onMoveToFolder={(fid) => vault.moveFileToFolder(vault.activeFile!.id, fid)}
                    onOpenExplorer={() => {
                      if (window.innerWidth < 1024) {
                        setSection('explorer');
                      } else {
                        setSidebarOpen(true);
                      }
                    }}
                    databases={vault.databases}
                    syncedBlocks={vault.syncedBlocks}
                    onCreateSubPage={(parentId, name) => vault.createSubPage(parentId, name)}
                    onMoveUnderPage={vault.moveFileUnderPage}
                    onAttachRichMedia={vault.addRichMediaAttachment}
                    onUpdateSyncedBlock={vault.updateSyncedBlock}
                    onCreateSyncedBlock={vault.createSyncedBlock}
                    onUpdateDatabaseCell={vault.updateDatabaseCell}
                    onAddDatabaseRowSimple={(dbId, title) => {
                      const targetDb = vault.databases.find((d) => d.id === dbId);
                      const cells: Record<string, string> = {};
                      if (targetDb) {
                        targetDb.columns.forEach((col) => {
                          if (col.type === 'status' || col.type === 'select') {
                            cells[col.id] = col.options?.[0] || '';
                          } else if (col.type === 'checkbox') {
                            cells[col.id] = 'false';
                          }
                        });
                      }
                      vault.addDatabaseRow(dbId, { title, icon: '📝', cells });
                    }}
                    onOpenDatabases={() => setSection('database')}
                    onImportRemoteMarkdownUrl={(url) => void importRemoteMarkdownUrl(url)}
                  />
                )}

                {section === 'graph' && (
                  <Suspense fallback={<LazyViewFallback />}>
                    <KnowledgeGraph
                      vaultIndex={vault.vaultIndex}
                      activeFileId={vault.activeFileId}
                      theme={vault.theme}
                      onOpenFile={(id) => {
                        vault.openFile(id);
                        setSection('editor');
                      }}
                      onCreateUnresolved={(title) => {
                        vault.openOrCreateByTitle(title);
                        setSection('editor');
                      }}
                    />
                  </Suspense>
                )}

                {section === 'timeline' && (
                  <Suspense fallback={<LazyViewFallback />}>
                    <StudyTimeline
                      events={vault.allTimelineEvents}
                      onAddEvent={vault.addStudyEvent}
                      onToggleEvent={vault.toggleStudyEvent}
                      onUpdateEventStatus={vault.updateStudyEventStatus}
                      onDeleteEvent={vault.deleteStudyEvent}
                      onOpenSourceFile={(id) => {
                        vault.openFile(id);
                        setSection('editor');
                      }}
                    />
                  </Suspense>
                )}

                {section === 'study' && (
                  <Suspense fallback={<LazyViewFallback />}>
                    <StudentToolkit
                      activeSubTab={studySubTab}
                      onChangeSubTab={setStudySubTab}
                      flashcards={vault.allFlashcards}
                      cardReviews={vault.cardReviews}
                      onAddManualCard={vault.addManualCard}
                      onDeleteManualCard={vault.deleteManualCard}
                      onRateCard={vault.rateFlashcard}
                      pomodoroMode={pomodoroMode}
                      pomodoroSec={pomodoroSec}
                      pomodoroRunning={pomodoroRunning}
                      pomodoroSessions={vault.pomodoroSessions}
                      onPomodoroMode={handlePomodoroMode}
                      onPomodoroToggle={() => {
                        setPomodoroRunning((r) => !r);
                        setShowFloatingTimer(true);
                      }}
                      onPomodoroReset={() => {
                        setPomodoroRunning(false);
                        setPomodoroSec(POMODORO_DURATIONS[pomodoroMode]);
                      }}
                      onLogPomodoroNow={() => {
                        const activeFm = vault.activeFile
                          ? vault.vaultIndex.byFileId[vault.activeFile.id]?.frontmatter
                          : undefined;
                        vault.logPomodoroSession(
                          Math.max(
                            1,
                            Math.round((POMODORO_DURATIONS[pomodoroMode] - pomodoroSec) / 60) || 25
                          ),
                          typeof activeFm?.course === 'string' ? activeFm.course : 'Study',
                          vault.activeFile?.name || 'Study Session'
                        );
                      }}
                      pedometerDays={vault.pedometerDays}
                      stepGoal={vault.settings.stepGoal}
                      onAddSteps={vault.addSteps}
                      onResetTodaySteps={vault.resetTodaySteps}
                      onUpdateStepGoal={(goal) => vault.updateSettings({ stepGoal: goal })}
                      onUseTemplate={handleUseTemplate}
                      citations={vault.citations}
                      onAddCitation={vault.addCitation}
                      onDeleteCitation={vault.deleteCitation}
                      onInsertCitationInNote={handleInsertCitation}
                      courses={vault.courses}
                      onAddCourse={vault.addCourse}
                      onUpdateCourse={vault.updateCourse}
                      onDeleteCourse={vault.deleteCourse}
                    />
                  </Suspense>
                )}

                {section === 'settings' && (
                  <Suspense fallback={<LazyViewFallback />}>
                    <SettingsHub
                      settings={vault.settings}
                      readerPrefs={vault.readerPrefs}
                      fileCount={vault.files.length}
                      versionCount={totalVersionsCount}
                      activeFileName={vault.activeFile?.name}
                      scheduledReminders={vault.scheduledReminders}
                      initialTab={settingsTab}
                      onOpenNoteById={(fileId) => {
                        vault.openFile(fileId);
                        setSection('editor');
                        setEditorMode('read');
                      }}
                      onUpdateSettings={vault.updateSettings}
                      onUpdateReaderPrefs={vault.updateReaderPrefs}
                      onOpenExportModal={() => setExportModalOpen(true)}
                      onExportVaultZip={vault.exportVaultZip}
                      onResetVault={vault.resetStarterVault}
                      onReplayOnboarding={vault.replayOnboarding}
                      onShowToast={vault.showToast}
                    />
                  </Suspense>
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Centered Quick-Create Backdrop & Popover (Rises directly from center floating + orb) */}
        <AnimatePresence>
          {mobileFabOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                onClick={() => setMobileFabOpen(false)}
                className="lg:hidden fixed inset-0 z-30 bg-black/15 dark:bg-black/35 backdrop-blur-[1px]"
                aria-hidden="true"
              />
              <motion.div
                initial={{ opacity: 0, y: 14, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 440, damping: 30 }}
                className="lg:hidden fixed safe-bottom-fab inset-x-0 mx-auto z-40 w-[min(calc(100vw-2rem),280px)] rounded-2xl floating-capsule p-1.5 space-y-1 origin-bottom"
              >
                <button
                  type="button"
                  onClick={() => {
                    vault.createFile(`Note ${localDateLabel()}.md`, null);
                    setSection('editor');
                    setEditorMode('live');
                    setMobileFabOpen(false);
                  }}
                  className="w-full h-11 px-3 rounded-xl text-left text-xs font-medium hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] flex items-center gap-2.5 transition-colors"
                >
                  <FilePlus className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                  <span className="truncate">Blank Markdown Note</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAiModalInitial(detectedAiChat);
                    setAiModalOpen(true);
                    setMobileFabOpen(false);
                  }}
                  className="w-full h-11 px-3 rounded-xl text-left text-xs font-medium hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] flex items-center gap-2.5 transition-colors"
                >
                  <Bot className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                  <span className="truncate">Capture AI App Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSection('database');
                    setMobileFabOpen(false);
                  }}
                  className="w-full h-11 px-3 rounded-xl text-left text-xs font-medium hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] flex items-center gap-2.5 transition-colors"
                >
                  <Database className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                  <span className="truncate">Workspace Databases</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudySubTab('templates');
                    setSection('study');
                    setMobileFabOpen(false);
                  }}
                  className="w-full h-11 px-3 rounded-xl text-left text-xs font-medium hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] flex items-center gap-2.5 transition-colors"
                >
                  <FileText className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                  <span className="truncate">Notion &amp; Cornell Templates</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCommandOpen(true);
                    setMobileFabOpen(false);
                  }}
                  className="w-full h-11 px-3 rounded-xl text-left text-xs font-medium hover:bg-[#F1F5F9] dark:hover:bg-[#1A1F27] flex items-center gap-2.5 transition-colors"
                >
                  <Search className="w-4 h-4 text-[#475569] dark:text-[#94A3B8] shrink-0" />
                  <span className="truncate">Quick Switcher</span>
                </button>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* v1.1.1 Sculpted Center-Cut Floating Capsule Dock with Rounded-Shoulder Cradle + Real macOS Frosted Blur via clip-path */}
        <nav
          ref={mobileDockRef}
          aria-label="Mobile Navigation"
          className={`lg:hidden fixed safe-bottom-dock inset-x-0 mx-auto z-40 w-[min(calc(100%-1.5rem),396px)] h-[60px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            !keyboardOpen && (dockVisible || mobileFabOpen)
              ? 'translate-y-0 pointer-events-auto'
              : 'translate-y-[128px] pointer-events-none'
          }`}
        >
          {/* Frosted Glass Dock Body with Exact v1.0.0 7.5px Rounded-Shoulder & 30.5px Concave Cradle Cutout (uses clip-path so backdrop-filter stays active!) */}
          <div
            aria-hidden="true"
            style={{
              clipPath: notchedDockClipPath,
              WebkitClipPath: notchedDockClipPath,
            }}
            className="pointer-events-none absolute inset-0 rounded-full floating-capsule"
          />
          {/* Continuous 1px Glass Hairline Tracing the 7.5px Rounded Shoulders & 30.5px Cradle */}
          <svg
            aria-hidden="true"
            viewBox="190 0 120 60"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[120px] h-[60px] text-[#CBD5E1]/90 dark:text-white/16"
            fill="none"
          >
            <path
              d="M213.21 0.5 A7 7 0 0 1 219.98 9.25 A31 31 0 1 0 280.02 9.25 A7 7 0 0 1 286.79 0.5"
              stroke="currentColor"
              strokeWidth="1"
              strokeLinecap="round"
            />
          </svg>

          {/* Center Floating + Orb Positioned Directly on Nav Center (50%, 17px) for Identical 6.5px Left/Right/Bottom Gap */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => setMobileFabOpen((v) => !v)}
            className={`absolute inset-x-0 mx-auto -top-[7px] z-20 w-[48px] h-[48px] rounded-full flex items-center justify-center transition-colors ${
              mobileFabOpen
                ? 'bg-[#0F172A] dark:bg-[#F1F5F9] text-white dark:text-[#0F172A] shadow-[0_10px_24px_-4px_rgba(15,23,42,0.45)]'
                : 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white shadow-[0_12px_26px_-4px_rgba(29,78,216,0.52)] dark:shadow-[0_12px_26px_-4px_rgba(59,130,246,0.48)]'
            }`}
            title="Quick Create"
            aria-label="Quick actions"
            aria-expanded={mobileFabOpen}
          >
            <motion.span
              animate={{ rotate: mobileFabOpen ? 45 : 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              className="inline-flex items-center justify-center"
            >
              <Plus className="w-[22px] h-[22px] stroke-[2.4]" />
            </motion.span>
          </motion.button>

          {/* 5 Symmetrical Slots: 2 Left Tabs · Open Center Cradle · 2 Right Tabs */}
          <div className="relative z-10 h-full px-1.5 grid grid-cols-5 items-center">
            {(
              [
                { id: 'explorer', label: 'Vault', icon: FolderTree },
                { id: 'editor', label: 'Notes', icon: FileText },
              ] as const
            ).map((tab) => {
              const active = section === tab.id;
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    setSection(tab.id);
                    setMobileFabOpen(false);
                  }}
                  className={`relative h-12 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    active
                      ? 'text-[#1D4ED8] dark:text-[#60A5FA] font-semibold'
                      : 'text-[#334155] dark:text-[#CBD5E1]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="floating-dock-pill"
                      transition={{ type: 'spring', stiffness: 430, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#1D4ED8]/14 dark:bg-[#3B82F6]/22 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                    />
                  )}
                  <tab.icon className="w-[19px] h-[19px] relative z-10" />
                  <span className="text-[10px] leading-none relative z-10">{tab.label}</span>
                </motion.button>
              );
            })}

            {/* Spacer for Center Floating + Cradle */}
            <div aria-hidden="true" />

            {(
              [
                { id: 'timeline', label: 'Timeline', icon: Calendar },
                { id: 'study', label: 'Study', icon: GraduationCap },
              ] as const
            ).map((tab) => {
              const active = section === tab.id;
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    setSection(tab.id);
                    setMobileFabOpen(false);
                  }}
                  className={`relative h-12 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    active
                      ? 'text-[#1D4ED8] dark:text-[#60A5FA] font-semibold'
                      : 'text-[#334155] dark:text-[#CBD5E1]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="floating-dock-pill"
                      transition={{ type: 'spring', stiffness: 430, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#1D4ED8]/14 dark:bg-[#3B82F6]/22 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                    />
                  )}
                  <tab.icon className="w-[19px] h-[19px] relative z-10" />
                  <span className="text-[10px] leading-none relative z-10">{tab.label}</span>
                </motion.button>
              );
            })}
          </div>
        </nav>

        {/* Auto-Detected AI App Chat Save Suggestion Banner (lazy-loaded on detection) */}
        {detectedAiChat && (
          <Suspense fallback={null}>
            <AiChatSuggestionBanner
              chat={detectedAiChat}
              activeFileName={vault.activeFile?.name}
              onSaveNote={(chat) => {
                vault.saveAiChatAsNote(chat);
                setDetectedAiChat(null);
                setSection('editor');
              }}
              onAppend={(chat) => {
                vault.appendAiChatToActiveNote(chat);
                setDetectedAiChat(null);
                setSection('editor');
              }}
              onReview={(chat) => {
                setAiModalInitial(chat);
                setAiModalOpen(true);
                setDetectedAiChat(null);
              }}
              onDismiss={() => setDetectedAiChat(null)}
            />
          </Suspense>
        )}

        {/* AI App Chat Capture & Review Modal (lazy-loaded on open) */}
        {aiModalOpen && (
          <Suspense fallback={null}>
            <AiChatCaptureModal
              open={aiModalOpen}
              initialChat={aiModalInitial}
              activeFileName={vault.activeFile?.name}
              onClose={() => {
                setAiModalOpen(false);
                setAiModalInitial(null);
              }}
              onSaveAsNote={(chat, title, course) => {
                vault.saveAiChatAsNote(chat, title, course);
                setSection('editor');
              }}
              onAppendToActive={(chat) => {
                vault.appendAiChatToActiveNote(chat);
                setSection('editor');
              }}
              onImportRemoteMarkdownUrl={importRemoteMarkdownUrl}
            />
          </Suspense>
        )}

        {/* Reusable Floating Widgets */}
        <FloatingPomodoro
          visible={showFloatingTimer && !(section === 'study' && studySubTab === 'pomodoro')}
          mode={pomodoroMode}
          seconds={pomodoroSec}
          running={pomodoroRunning}
          onToggle={() => setPomodoroRunning((r) => !r)}
          onReset={() => {
            setPomodoroRunning(false);
            setPomodoroSec(POMODORO_DURATIONS[pomodoroMode]);
          }}
          onOpenFull={() => {
            setStudySubTab('pomodoro');
            setSection('study');
          }}
          onHide={() => setShowFloatingTimer(false)}
        />

        {commandOpen && (
          <Suspense fallback={null}>
            <CommandPalette
              open={commandOpen}
              onClose={() => setCommandOpen(false)}
              files={vault.files}
              theme={vault.theme}
              onSelectFile={vault.openFile}
              onCreateFile={(name) => vault.createFile(name, null)}
              onNavigate={setSection}
              onToggleTheme={vault.toggleTheme}
              onExportZip={vault.exportVaultZip}
              onOpenExportNote={() => setExportModalOpen(true)}
              onOpenAiCapture={() => {
                setAiModalInitial(detectedAiChat);
                setAiModalOpen(true);
              }}
            />
          </Suspense>
        )}

        {exportModalOpen && vault.activeFile && activeAnalytics && (
          <Suspense fallback={null}>
            <ExportNoteModal
              open={exportModalOpen}
              file={vault.activeFile}
              allFiles={vault.files}
              mediaAssets={vault.mediaAssets}
              analytics={activeAnalytics}
              readerPrefs={vault.readerPrefs}
              onClose={() => setExportModalOpen(false)}
              onShowToast={vault.showToast}
            />
          </Suspense>
        )}

        {!vault.onboardingComplete && (
          <Suspense fallback={null}>
            <OnboardingModal
              open={!vault.onboardingComplete}
              settings={vault.settings}
              onUpdateSettings={vault.updateSettings}
              onFinish={vault.completeOnboarding}
            />
          </Suspense>
        )}

        <OfflineIndicator />

        <AnimatePresence>
          {vault.toast && (
            <motion.div
              initial={{ opacity: 0, y: -14, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="fixed safe-top-toast left-1/2 -translate-x-1/2 z-50 max-w-[min(calc(100%-2rem),460px)] px-4 h-10 inline-flex items-center justify-center rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-[#0F172A] dark:bg-[#F1F5F9] text-white dark:text-[#0F172A] text-xs font-semibold shadow-xl truncate"
            >
              {vault.toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
