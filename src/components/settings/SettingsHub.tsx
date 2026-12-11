import React, { useEffect, useState } from 'react';
import {
  Archive,
  Bell,
  Bug,
  Check,
  Copy,
  ExternalLink,
  FileCode2,
  Footprints,
  Github,
  HardDrive,
  HelpCircle,
  LayoutGrid,
  LifeBuoy,
  Pin,
  Printer,
  RefreshCw,
  Scale,
  Send,
  Shield,
  Sliders,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import {
  ANDROID_WIDGET_CATALOG,
  checkAppPermissions,
  copyTextSafely,
  getAndroidWidgetSupport,
  getAppVersion,
  getRepoUrl,
  openNativeAppSettings,
  openNativeNotificationSettings,
  openSafeExternalUrl,
  pinAndroidWidget,
  requestMotionPermission,
  requestNotificationPermission,
  requestPersistentStorage,
  showSafeNotification,
  type NativePermState,
} from '../../utils/nativeBridge';
import { MacToggleRow } from '../ui/FormControls';
import { HangingRopes } from '../ui/HangingRopes';
import type {
  AndroidWidgetId,
  AppSettings,
  FontPreference,
  PaddingDensity,
  ReaderPrefs,
  TextScale,
  ThemePreference,
} from '../../types/vault';

export type SettingsTab = 'appearance' | 'widgets' | 'permissions' | 'backup' | 'help' | 'policies';

export interface ScheduledReminderSummary {
  id: string;
  fileId: string;
  fileName: string;
  date: string;
  time: string;
  label: string;
  triggerAtMs: number;
}

interface SettingsHubProps {
  settings: AppSettings;
  readerPrefs: ReaderPrefs;
  fileCount: number;
  versionCount: number;
  activeFileName?: string;
  scheduledReminders?: ScheduledReminderSummary[];
  initialTab?: SettingsTab;
  onOpenNoteById?: (fileId: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateReaderPrefs: (patch: Partial<ReaderPrefs>) => void;
  onOpenExportModal: () => void;
  onExportVaultZip: () => void;
  onResetVault: () => void;
  onReplayOnboarding: () => void;
  onShowToast: (msg: string) => void;
}

const CREATOR_HANDLE = 'nk2552003';
const ANDROID_PACKAGE_ID = 'com.nk2552003.foliomd';
const CAPACITOR_APK_CMD =
  'npm install && npm run build && npm install --no-save @capacitor/core @capacitor/cli @capacitor/android && npx cap add android && npm run android:configure && npx cap sync android && cd android && ./gradlew assembleRelease';

export const SettingsHub: React.FC<SettingsHubProps> = ({
  settings,
  readerPrefs,
  fileCount,
  versionCount,
  activeFileName,
  scheduledReminders = [],
  initialTab = 'appearance',
  onOpenNoteById,
  onUpdateSettings,
  onUpdateReaderPrefs,
  onOpenExportModal,
  onExportVaultZip,
  onResetVault,
  onReplayOnboarding,
  onShowToast,
}) => {
  const { isInstallable, isInstalled, isNative, install } = usePWAInstall();
  const appVersion = getAppVersion();
  const repoUrl = getRepoUrl();
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [notifStatus, setNotifStatus] = useState<NativePermState>('prompt');
  const [storageStatus, setStorageStatus] = useState<NativePermState>('prompt');
  const [motionStatus, setMotionStatus] = useState<NativePermState>('prompt');
  const [fileHandlerRegistered, setFileHandlerRegistered] = useState<boolean>(isNative);
  const [widgetCanPin, setWidgetCanPin] = useState<boolean>(false);
  const [widgetInstalled, setWidgetInstalled] = useState<Record<string, number>>({});
  const [supportSubject, setSupportSubject] = useState('');
  const [supportBody, setSupportBody] = useState('');
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [copiedApkCmd, setCopiedApkCmd] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const notifPrefs = {
    remindersEnabled: settings.notifications?.remindersEnabled !== false,
    pomodoroAlertsEnabled: settings.notifications?.pomodoroAlertsEnabled !== false,
    stepGoalAlertsEnabled: settings.notifications?.stepGoalAlertsEnabled !== false,
  };

  const updateNotifPrefs = (patch: Partial<typeof notifPrefs>) => {
    onUpdateSettings({
      notifications: {
        ...notifPrefs,
        ...patch,
      },
    });
  };

  const handleCopyApkCmd = async () => {
    const ok = await copyTextSafely(CAPACITOR_APK_CMD);
    if (ok) {
      setCopiedApkCmd(true);
      onShowToast('Capacitor Android APK build command copied');
      window.setTimeout(() => setCopiedApkCmd(false), 2000);
    } else {
      onShowToast('Copy failed — see CONTRIBUTING.md for APK build steps');
    }
  };

  useEffect(() => {
    const refresh = () => {
      void checkAppPermissions().then((snap) => {
        setNotifStatus(snap.notifications);
        setStorageStatus(snap.storage);
        setMotionStatus(snap.motion);
        setFileHandlerRegistered(snap.fileHandler === 'registered');
      });
      void getAndroidWidgetSupport().then((ws) => {
        setWidgetCanPin(ws.canPin);
        setWidgetInstalled(ws.installed || {});
      });
    };
    refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const requestNotif = async () => {
    if (notifStatus === 'denied' && isNative) {
      await openNativeAppSettings();
      return;
    }
    const r = await requestNotificationPermission();
    setNotifStatus(r);
    onShowToast(
      r === 'granted'
        ? 'Notifications enabled'
        : r === 'denied'
        ? 'Notifications denied — enable in App Settings'
        : 'Notifications unavailable on this browser'
    );
  };

  const requestPersist = async () => {
    const r = await requestPersistentStorage();
    setStorageStatus(r);
    onShowToast(
      r === 'granted'
        ? 'Persistent local storage active'
        : r === 'unsupported'
        ? 'Storage persistence API unavailable here'
        : 'Browser kept default storage'
    );
  };

  const requestMotion = async () => {
    if (motionStatus === 'denied' && isNative) {
      await openNativeAppSettings();
      return;
    }
    const r = await requestMotionPermission();
    setMotionStatus(r);
    onShowToast(
      r === 'granted'
        ? 'Motion sensor enabled for Pedometer'
        : r === 'denied'
        ? 'Activity permission denied — enable in App Settings'
        : 'Motion sensor unavailable on this device'
    );
  };

  const handlePinWidget = async (widgetId: AndroidWidgetId, name: string) => {
    if (!isNative) {
      onShowToast('Install the Android APK to pin native home-screen widgets');
      return;
    }
    const ok = await pinAndroidWidget(widgetId);
    if (ok) {
      onShowToast(`Pin request sent for "${name}"`);
      window.setTimeout(() => {
        void getAndroidWidgetSupport().then((ws) => {
          setWidgetCanPin(ws.canPin);
          setWidgetInstalled(ws.installed || {});
        });
      }, 1500);
    } else {
      onShowToast('Long-press your Android home screen → Widgets → FolioMD to place it');
    }
  };

  const handleTestNotification = async () => {
    if (notifStatus !== 'granted') {
      const status = await requestNotificationPermission();
      setNotifStatus(status);
      if (status !== 'granted') {
        onShowToast('Enable Notifications first to test alerts');
        return;
      }
    }
    const shown = await showSafeNotification(
      'FolioMD Alerts Active',
      'Scheduled @remind(), Pomodoro, and step goal notifications are working cleanly.',
      { channel: 'reminders', deepLink: 'widgets' }
    );
    onShowToast(shown ? 'Test notification sent!' : 'Notifications blocked by system settings');
  };

  const buildDiagnosticTicket = () =>
    [
      `FolioMD Issue Report (${appVersion})`,
      `Creator / Repo: ${CREATOR_HANDLE} (${repoUrl})`,
      `Android Package: ${ANDROID_PACKAGE_ID}`,
      `Subject: ${supportSubject || 'General Feedback / Issue'}`,
      `Vault Notes: ${fileCount} | Saved Versions: ${versionCount}`,
      `Theme: ${settings.themePreference} | Font: ${settings.fontPreference} | Padding: ${settings.paddingDensity}`,
      `Runtime: ${isNative ? 'Native Android APK' : 'Web / PWA'}`,
      `Platform: ${navigator.userAgent}`,
      `---`,
      supportBody || '(Describe steps to reproduce or requested feature)',
    ].join('\n');

  const handleCopySupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await copyTextSafely(buildDiagnosticTicket());
    if (ok) {
      setCopiedTicket(true);
      onShowToast('Diagnostic report copied to clipboard');
      setTimeout(() => setCopiedTicket(false), 2000);
    } else {
      onShowToast('Unable to access clipboard');
    }
  };

  const handleOpenGithubIssue = () => {
    const title = supportSubject.trim() || `[${appVersion}] Issue / Feedback`;
    const body = buildDiagnosticTicket();
    const issueUrl = `${repoUrl}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    void openSafeExternalUrl(issueUrl);
  };

  return (
    <div className="relative h-full bg-white dark:bg-[#0B0D10] overflow-hidden">
      {/* Mobile: Stacked Toast-Deck Header | Desktop (sm+): Suspended Bulletin Sub-Header */}
      <div className="pointer-events-none absolute safe-top-sub inset-x-5 sm:inset-x-9 z-30 flex justify-center">
        <div className="inline-flex flex-col items-center max-w-full">
          <HangingRopes className="w-full" />
          <div className="pointer-events-auto max-w-full rounded-b-[22px] rounded-t-2xl sm:rounded-2xl floating-toast-layer-2 px-1.5 pt-2.5 pb-1.5 sm:py-1.5 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-0.5">
              {(
                [
                  { id: 'appearance', label: 'Appearance', icon: Sliders },
                  { id: 'widgets', label: 'Widgets & Alerts', icon: LayoutGrid },
                  { id: 'permissions', label: 'Permissions', icon: Shield },
                  { id: 'backup', label: isNative ? 'Export & Backup' : 'Export & APK', icon: Archive },
                  { id: 'help', label: 'Issues & Help', icon: HelpCircle },
                  { id: 'policies', label: 'About & Legal', icon: Scale },
                ] as const
              ).map((t) => {
                const active = tab === t.id;
                return (
                  <motion.button
                    key={t.id}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setTab(t.id)}
                    className={`relative inline-flex items-center justify-center gap-1.5 px-3.5 h-8 rounded-full text-xs whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'text-[#1D4ED8] dark:text-[#60A5FA] font-semibold'
                        : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] font-medium'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="settings-tab-pill"
                        transition={{ type: 'spring', stiffness: 430, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#1D4ED8]/12 dark:bg-[#3B82F6]/20"
                      />
                    )}
                    <t.icon className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">{t.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Content Scrolls Smoothly Behind Floating Primary & Secondary Headers */}
      <div className="h-full overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 safe-pt-content safe-pb-content space-y-6">
          {/* 1. APPEARANCE, SYSTEM FONT & PADDING */}
          {tab === 'appearance' && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#E2E8F0] dark:border-[#232832]">
                <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Appearance, System Font & Layout
                </h1>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                  Customize theme synchronization, system typeface following, dynamic text scaling, and layout padding.
                </p>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">Theme Mode</div>
                    <div className="text-xs text-[#64748B]">Follow Android/OS theme or lock Light/Dark</div>
                  </div>
                  <div className="w-full sm:w-auto grid grid-cols-3 p-1 rounded-xl bg-white dark:bg-[#0B0D10] border border-[#E2E8F0] dark:border-[#232832] gap-1">
                    {(['system', 'light', 'dark'] as ThemePreference[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onUpdateSettings({ themePreference: mode })}
                        className={`sm:px-3.5 h-9 rounded-lg text-xs font-medium capitalize transition-colors ${
                          settings.themePreference === mode
                            ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                            : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">Font Family Follow</div>
                    <div className="text-xs text-[#64748B]">Follow native device system font or editorial typography</div>
                  </div>
                  <div className="w-full sm:w-auto grid grid-cols-3 p-1 rounded-xl bg-white dark:bg-[#0B0D10] border border-[#E2E8F0] dark:border-[#232832] gap-1">
                    {(
                      [
                        { id: 'system', label: 'System UI' },
                        { id: 'sans', label: 'DM Sans' },
                        { id: 'serif', label: 'Serif' },
                      ] as Array<{ id: FontPreference; label: string }>
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onUpdateSettings({ fontPreference: f.id })}
                        className={`sm:px-3.5 h-9 rounded-lg text-xs font-medium transition-colors ${
                          settings.fontPreference === f.id
                            ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                            : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">System Text Scale</div>
                    <div className="text-xs text-[#64748B]">Scales global interface and reading typography</div>
                  </div>
                  <div className="w-full sm:w-auto grid grid-cols-4 p-1 rounded-xl bg-white dark:bg-[#0B0D10] border border-[#E2E8F0] dark:border-[#232832] gap-1">
                    {(['compact', 'default', 'large', 'xlarge'] as TextScale[]).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => onUpdateSettings({ textScale: sc })}
                        className={`sm:px-3.5 h-9 rounded-lg text-xs font-medium capitalize transition-colors ${
                          settings.textScale === sc
                            ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                            : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                        }`}
                      >
                        {sc === 'xlarge' ? 'XL' : sc}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">Layout Padding & Rhythm</div>
                    <div className="text-xs text-[#64748B]">Controls breathing space across editor and reader</div>
                  </div>
                  <div className="w-full sm:w-auto grid grid-cols-3 p-1 rounded-xl bg-white dark:bg-[#0B0D10] border border-[#E2E8F0] dark:border-[#232832] gap-1">
                    {(['compact', 'comfortable', 'relaxed'] as PaddingDensity[]).map((pad) => (
                      <button
                        key={pad}
                        type="button"
                        onClick={() => onUpdateSettings({ paddingDensity: pad })}
                        className={`sm:px-3.5 h-9 rounded-lg text-xs font-medium capitalize transition-colors ${
                          settings.paddingDensity === pad
                            ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                            : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                        }`}
                      >
                        {pad}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="px-4 py-1.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] divide-y divide-[#E2E8F0] dark:divide-[#232832]">
                  <MacToggleRow
                    label="Auto-Versioning Snapshots"
                    description="Automatically save recovery checkpoints during major edits"
                    checked={settings.autoSnapshot}
                    onChange={(next) => onUpdateSettings({ autoSnapshot: next })}
                  />
                  <MacToggleRow
                    label="Code Line Numbers in Preview"
                    description="Display monospace line gutter on syntax-highlighted code blocks"
                    checked={readerPrefs.showLineNumbers}
                    onChange={(next) => onUpdateReaderPrefs({ showLineNumbers: next })}
                  />
                  <MacToggleRow
                    label="YAML Frontmatter Metadata Bar"
                    description="Show course, tags, author, and due metadata banner above notes"
                    checked={readerPrefs.showFrontmatter}
                    onChange={(next) => onUpdateReaderPrefs({ showFrontmatter: next })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* 1B. 10 ANDROID HOME-SCREEN WIDGETS & SCHEDULED NOTIFICATIONS */}
          {tab === 'widgets' && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#E2E8F0] dark:border-[#232832] flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    10 Home-Screen Widgets &amp; Smart Alerts
                  </h1>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                    Pin live feature-wise Android widgets to your home screen and manage background notifications across 3 dedicated channels.
                  </p>
                </div>
                <span className="text-xs font-mono text-[#1D4ED8] dark:text-[#60A5FA] font-semibold">
                  {ANDROID_WIDGET_CATALOG.length} Native Widgets
                </span>
              </div>

              {/* Notification Channels & Test Controls */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
                    <span>Background Notification Channels</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTestNotification()}
                      className="h-8 px-3 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 hover:bg-[#1E40AF] transition-colors"
                    >
                      <Send className="w-3 h-3" />
                      <span>Test Alert</span>
                    </button>
                    {isNative && (
                      <button
                        type="button"
                        onClick={() => void openNativeNotificationSettings()}
                        className="h-8 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#1D4ED8] transition-colors"
                      >
                        <span>Android Channels</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="px-4 py-1.5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] divide-y divide-[#E2E8F0] dark:divide-[#232832]">
                  <MacToggleRow
                    label="Note @remind() & Deadline Alerts"
                    description="Schedule background Android alarms for @remind(YYYY-MM-DD HH:MM | Label) entries"
                    checked={notifPrefs.remindersEnabled}
                    onChange={(next) => updateNotifPrefs({ remindersEnabled: next })}
                  />
                  <MacToggleRow
                    label="Pomodoro Focus & Break Alerts"
                    description="Notify natively when a 25m focus session or break finishes even in the background"
                    checked={notifPrefs.pomodoroAlertsEnabled}
                    onChange={(next) => updateNotifPrefs({ pomodoroAlertsEnabled: next })}
                  />
                  <MacToggleRow
                    label="Daily Pedometer Step Goal Alerts"
                    description="Celebrate when your active study-break steps reach your daily target"
                    checked={notifPrefs.stepGoalAlertsEnabled}
                    onChange={(next) => updateNotifPrefs({ stepGoalAlertsEnabled: next })}
                  />
                </div>
              </div>

              {/* Upcoming Scheduled Note Reminders */}
              <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Scheduled Note Reminders ({scheduledReminders.length})
                  </span>
                  <span className="font-mono text-[11px] text-[#64748B]">@remind(YYYY-MM-DD HH:MM)</span>
                </div>
                {scheduledReminders.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    No scheduled reminders yet. Type <code className="font-mono">@remind(YYYY-MM-DD 09:00 | Review)</code> or use the Bell toolbar button in any note.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {scheduledReminders.slice(0, 6).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onOpenNoteById?.(r.fileId)}
                        className="w-full p-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] hover:border-[#1D4ED8] text-left flex items-center justify-between gap-2 text-xs transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">
                            {r.label}
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate">{r.fileName}</div>
                        </div>
                        <span className="font-mono text-[11px] text-[#1D4ED8] dark:text-[#60A5FA] shrink-0 tabular-nums">
                          {r.date} {r.time}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* All 10 Feature-Wise Android Home-Screen Widgets */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Android Home-Screen Widget Gallery (10 Widgets)
                  </div>
                  <span className="text-[11px] text-[#64748B]">
                    {isNative
                      ? widgetCanPin
                        ? 'Tap Pin to place directly on your home screen'
                        : 'Long-press Home Screen → Widgets → FolioMD'
                      : 'Included natively in the Android APK'}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  {ANDROID_WIDGET_CATALOG.map((w, idx) => {
                    const placedCount = widgetInstalled[w.id] || 0;
                    return (
                      <div
                        key={w.id}
                        className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                              #{String(idx + 1).padStart(2, '0')} · {w.category}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {placedCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-[#15803D]/15 text-[#15803D] dark:text-[#4ADE80] text-[10px] font-semibold">
                                  Placed ×{placedCount}
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-[10px] font-mono text-[#475569] dark:text-[#94A3B8]">
                                {w.size}
                              </span>
                            </div>
                          </div>
                          <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {w.name}
                          </div>
                          <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                            {w.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handlePinWidget(w.id, w.name)}
                          className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] hover:border-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Pin className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                          <span>{isNative ? 'Pin to Home Screen' : 'Available in Android APK'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 2. PERMISSIONS & OS FILE HANDLER */}
          {tab === 'permissions' && (
            <div className="space-y-5">
              <div className="pb-4 border-b border-[#E2E8F0] dark:border-[#232832]">
                <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  App Permissions & .md OS File Handler
                </h1>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                  Manage post-install permissions required for offline vault protection, reminders, step counting, and system-wide .md opening.
                </p>
              </div>

              <div className="space-y-4 text-sm">
                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <FileCode2
                      className={`w-5 h-5 shrink-0 ${
                        fileHandlerRegistered ? 'text-[#15803D] dark:text-[#22C55E]' : 'text-[#64748B]'
                      }`}
                    />
                    <div>
                      <div className="font-semibold">System .md / .markdown File &amp; Share Handler</div>
                      <div className="text-xs text-[#64748B]">
                        {isNative
                          ? 'Registered natively via Android Open-With (.md/.txt) & Share-To intents.'
                          : fileHandlerRegistered
                          ? 'Registered via PWA file_handlers & launchQueue for tapping .md files.'
                          : 'Available in the Android APK or installed Chrome/Edge PWA.'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-mono shrink-0 ${
                      fileHandlerRegistered ? 'text-[#15803D] dark:text-[#22C55E]' : 'text-[#64748B]'
                    }`}
                  >
                    {fileHandlerRegistered ? 'Registered' : 'Web'}
                  </span>
                </div>

                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <HardDrive className="w-5 h-5 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                    <div>
                      <div className="font-semibold">Persistent Offline Storage</div>
                      <div className="text-xs text-[#64748B]">
                        Status: <span className="font-mono">{storageStatus}</span> ·{' '}
                        {isNative
                          ? 'Native Android app storage is persistent automatically'
                          : 'Prevents OS from clearing local notes'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={storageStatus === 'granted' || storageStatus === 'unsupported'}
                    onClick={() => void requestPersist()}
                    className={`w-full sm:w-28 h-11 sm:h-10 rounded-xl border text-xs font-semibold inline-flex items-center justify-center shrink-0 transition-colors ${
                      storageStatus === 'granted'
                        ? 'border-[#15803D]/40 bg-[#15803D]/10 text-[#15803D] dark:text-[#4ADE80]'
                        : 'border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] hover:border-[#1D4ED8]'
                    } disabled:opacity-75`}
                  >
                    {storageStatus === 'granted' ? 'Granted' : storageStatus === 'unsupported' ? 'N/A' : 'Allow'}
                  </button>
                </div>

                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Bell className="w-5 h-5 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                    <div>
                      <div className="font-semibold">Notifications (Pomodoro &amp; Deadlines)</div>
                      <div className="text-xs text-[#64748B]">
                        Status: <span className="font-mono">{notifStatus}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={notifStatus === 'granted' || notifStatus === 'unsupported'}
                    onClick={() => void requestNotif()}
                    className={`w-full sm:w-28 h-11 sm:h-10 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 shrink-0 transition-colors ${
                      notifStatus === 'granted'
                        ? 'border-[#15803D]/40 bg-[#15803D]/10 text-[#15803D] dark:text-[#4ADE80]'
                        : notifStatus === 'denied' && isNative
                        ? 'border-[#B45309]/50 bg-[#FFFBEB] dark:bg-[#291B07] text-[#B45309] dark:text-[#FBBF24]'
                        : 'border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] hover:border-[#1D4ED8]'
                    } disabled:opacity-75`}
                  >
                    {notifStatus === 'granted'
                      ? 'Granted'
                      : notifStatus === 'denied' && isNative
                      ? 'App Settings'
                      : notifStatus === 'denied'
                      ? 'Blocked'
                      : notifStatus === 'unsupported'
                      ? 'N/A'
                      : 'Allow'}
                  </button>
                </div>

                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Footprints className="w-5 h-5 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                    <div>
                      <div className="font-semibold">Device Motion / Activity Sensor (Pedometer)</div>
                      <div className="text-xs text-[#64748B]">
                        Status: <span className="font-mono">{motionStatus}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={motionStatus === 'granted' || motionStatus === 'unsupported'}
                    onClick={() => void requestMotion()}
                    className={`w-full sm:w-28 h-11 sm:h-10 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 shrink-0 transition-colors ${
                      motionStatus === 'granted'
                        ? 'border-[#15803D]/40 bg-[#15803D]/10 text-[#15803D] dark:text-[#4ADE80]'
                        : motionStatus === 'denied' && isNative
                        ? 'border-[#B45309]/50 bg-[#FFFBEB] dark:bg-[#291B07] text-[#B45309] dark:text-[#FBBF24]'
                        : 'border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] hover:border-[#1D4ED8]'
                    } disabled:opacity-75`}
                  >
                    {motionStatus === 'granted'
                      ? 'Enabled'
                      : motionStatus === 'denied' && isNative
                      ? 'App Settings'
                      : motionStatus === 'denied'
                      ? 'Blocked'
                      : motionStatus === 'unsupported'
                      ? 'N/A'
                      : 'Enable'}
                  </button>
                </div>

                {isNative && (
                  <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold">Android System App Settings</div>
                      <div className="text-xs text-[#64748B]">
                        Manage all OS permissions, battery optimization, and default file links directly in Android Settings.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void openNativeAppSettings()}
                      className="w-full sm:w-auto px-4 h-11 sm:h-10 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 hover:border-[#1D4ED8] transition-colors"
                    >
                      <span>Open Android Settings</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. EXPORT PDF, VAULT BACKUP & ANDROID APK PACKAGE */}
          {tab === 'backup' && (
            <div className="space-y-5">
              <div className="pb-4 border-b border-[#E2E8F0] dark:border-[#232832]">
                <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Export PDF, Notes &amp; Android APK
                </h1>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                  Export fully rendered Vector PDFs, self-contained HTML, portable study vaults, or package FolioMD as an Android APK.
                </p>
              </div>

              {/* Active Note Vector PDF / HTML / Markdown Export */}
              <div className="p-5 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-[#1D4ED8] dark:text-[#3B82F6]">
                    VECTOR PDF · OFFLINE HTML · MARKDOWN · BUNDLE
                  </div>
                  <h2 className="text-base font-bold">
                    Export Active Note{activeFileName ? ` (${activeFileName})` : ''}
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    Renders KaTeX equations, Mermaid trees &amp; diagrams, SVG function plots, syntax-highlighted code blocks, GFM/CSV tables, callouts, and embedded images cleanly to A4/Letter PDF or standalone HTML.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenExportModal}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] shrink-0 transition-colors"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>Open PDF &amp; Note Exporter</span>
                </button>
              </div>

              {/* Android APK Packaging & Native Install */}
              {!isNative ? (
                <div className="p-5 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-[#1D4ED8] dark:text-[#3B82F6] flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>ANDROID APK &amp; NATIVE INSTALL</span>
                      </div>
                      <h2 className="text-base font-bold mt-1">Android App Package (Capacitor + CI APK)</h2>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1 leading-relaxed max-w-2xl">
                        Download the latest signed/debug Android APK directly from GitHub Releases or build locally with Capacitor.
                      </p>
                    </div>
                    {isInstallable ? (
                      <button
                        type="button"
                        onClick={() => void install()}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-[#15803D] text-white text-xs font-semibold shrink-0"
                      >
                        <Smartphone className="w-3.5 h-3.5 shrink-0" />
                        <span>Install Web App Now</span>
                      </button>
                    ) : isInstalled ? (
                      <span className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-[#15803D]/12 text-[#15803D] dark:text-[#4ADE80] text-xs font-semibold shrink-0 self-start">
                        <Check className="w-3.5 h-3.5" />
                        Installed on Device
                      </span>
                    ) : null}
                  </div>

                  <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] overflow-x-auto no-scrollbar whitespace-nowrap">
                    {CAPACITOR_APK_CMD}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 w-full">
                    <button
                      type="button"
                      onClick={() => void openSafeExternalUrl(`${repoUrl}/releases/latest`)}
                      className="w-full inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors min-w-0"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      <span className="truncate">Latest GitHub APK</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyApkCmd()}
                      className="w-full inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold hover:border-[#1D4ED8] transition-colors min-w-0"
                    >
                      {copiedApkCmd ? (
                        <Check className="w-4 h-4 text-[#15803D] shrink-0" />
                      ) : (
                        <Copy className="w-4 h-4 shrink-0" />
                      )}
                      <span className="truncate">{copiedApkCmd ? 'Command Copied' : 'Copy Build Command'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-5 rounded-2xl border border-[#15803D]/35 bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#15803D] dark:text-[#4ADE80] flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>NATIVE ANDROID APP · {appVersion}</span>
                    </div>
                    <h2 className="text-base font-bold mt-1">Running Native FolioMD Android App</h2>
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                      Exports save directly to <code className="font-mono">Downloads/FolioMD/</code> and PDF uses Android’s native Print Manager.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void openSafeExternalUrl(`${repoUrl}/releases/latest`)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold hover:border-[#1D4ED8] shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>Check Releases</span>
                  </button>
                </div>
              )}

              {/* Vault Backup ZIP */}
              <div className="p-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-[#64748B]">LOCAL NOTES, IMAGES &amp; DATA</div>
                  <h2 className="text-base font-bold mt-1">Export Study Vault ZIP</h2>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1 leading-relaxed">
                    Exports all {fileCount} Markdown files in their folder hierarchy, attached images, timeline deadlines, citations, pedometer logs, and GPA courses as a portable ZIP.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onExportVaultZip}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold hover:border-[#1D4ED8] shrink-0 transition-colors"
                >
                  <Archive className="w-4 h-4 shrink-0" />
                  <span>Export Vault ZIP</span>
                </button>
              </div>

              <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">Onboarding &amp; Starter Guide Vault</div>
                  <div className="text-xs text-[#64748B]">
                    Replay the first-run permissions wizard or reset to the clean Welcome note &amp; Setup Guide folder
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onReplayOnboarding}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 h-11 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold hover:border-[#1D4ED8] transition-colors min-w-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Onboarding</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetVault}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 h-11 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold hover:text-[#B91C1C] hover:border-[#B91C1C] transition-colors min-w-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Reset Vault</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4. HELP, GITHUB ISSUES & SUPPORT CENTER */}
          {tab === 'help' && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#E2E8F0] dark:border-[#232832] flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    GitHub Issues, Help &amp; Support
                  </h1>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                    Created by <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{CREATOR_HANDLE}</strong> · Report bugs, request features, or open issues directly on GitHub.
                  </p>
                </div>
                <span className="text-xs font-mono text-[#64748B]">{ANDROID_PACKAGE_ID}</span>
              </div>

              {/* Direct GitHub Repo & Issue Links */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    void openSafeExternalUrl(`${repoUrl}/issues/new?template=bug_report.yml`)
                  }
                  className="p-4 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] hover:border-[#1D4ED8] text-left space-y-1.5 transition-colors"
                >
                  <div className="flex items-center justify-between text-[#B91C1C] dark:text-[#F87171]">
                    <Bug className="w-4 h-4" />
                    <ExternalLink className="w-3.5 h-3.5 text-[#64748B]" />
                  </div>
                  <div className="font-semibold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                    Report a Bug
                  </div>
                  <p className="text-[#64748B]">Open structured bug report on GitHub Issues</p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void openSafeExternalUrl(`${repoUrl}/issues/new?template=feature_request.yml`)
                  }
                  className="p-4 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] hover:border-[#1D4ED8] text-left space-y-1.5 transition-colors"
                >
                  <div className="flex items-center justify-between text-[#1D4ED8] dark:text-[#60A5FA]">
                    <Sparkles className="w-4 h-4" />
                    <ExternalLink className="w-3.5 h-3.5 text-[#64748B]" />
                  </div>
                  <div className="font-semibold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                    Request a Feature
                  </div>
                  <p className="text-[#64748B]">Suggest widgets, syntax, or Android improvements</p>
                </button>

                <button
                  type="button"
                  onClick={() => void openSafeExternalUrl(`${repoUrl}/issues`)}
                  className="p-4 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] hover:border-[#1D4ED8] text-left space-y-1.5 transition-colors"
                >
                  <div className="flex items-center justify-between text-[#0F172A] dark:text-[#F1F5F9]">
                    <Github className="w-4 h-4" />
                    <ExternalLink className="w-3.5 h-3.5 text-[#64748B]" />
                  </div>
                  <div className="font-semibold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                    GitHub Repository
                  </div>
                  <p className="text-[#64748B]">Browse issues, changelog &amp; releases by {CREATOR_HANDLE}</p>
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2">
                  <div className="font-semibold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                    Multiple Inline Linking &amp; .md Import
                  </div>
                  <ul className="space-y-1.5 text-[#475569] dark:text-[#CBD5E1] font-mono">
                    <li>[[Note Name]] — Link to vault note</li>
                    <li>[[Note Name|Alias]] — Custom link text</li>
                    <li>[[Note Name#Heading]] — Jump to section</li>
                    <li>![[Note Name]] — Live inline note embed</li>
                    <li>Share/tap GitHub .md URL — Fetches content</li>
                  </ul>
                </div>

                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2">
                  <div className="font-semibold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                    Keyboard Shortcuts
                  </div>
                  <ul className="space-y-1.5 text-[#475569] dark:text-[#CBD5E1] font-mono">
                    <li>Ctrl/⌘ + K — Command Palette &amp; .md Switcher</li>
                    <li>Ctrl/⌘ + B — Toggle Vault File Sidebar</li>
                    <li>Type / — Floating Slash Block Inserter</li>
                    <li>Type [[ or ![[ — Wikilink &amp; Embed Picker</li>
                    <li>Type @ — Dates, @remind() &amp; Page Mentions</li>
                  </ul>
                </div>
              </div>

              <form
                onSubmit={handleCopySupportTicket}
                className="p-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <LifeBuoy className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6]" />
                  <span>Submit Issue with Auto-Diagnostics</span>
                </div>
                <input
                  value={supportSubject}
                  onChange={(e) => setSupportSubject(e.target.value)}
                  placeholder="Issue summary or feature suggestion..."
                  className="w-full h-11 px-3.5 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] outline-none focus:border-[#1D4ED8]"
                />
                <textarea
                  rows={3}
                  value={supportBody}
                  onChange={(e) => setSupportBody(e.target.value)}
                  placeholder="Describe steps to reproduce or how we can help..."
                  className="w-full p-3.5 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#232832] bg-white dark:bg-[#0B0D10] resize-none outline-none focus:border-[#1D4ED8]"
                />
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleOpenGithubIssue}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-5 h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors"
                  >
                    <Github className="w-3.5 h-3.5 shrink-0" />
                    <span>Open Pre-Filled GitHub Issue</span>
                  </button>
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-5 h-11 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold hover:border-[#1D4ED8] transition-colors"
                  >
                    {copiedTicket ? <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                    <span>{copiedTicket ? 'Diagnostics Copied' : 'Copy Diagnostic Ticket'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 5. LEGAL, PRIVACY POLICY & VERSIONING */}
          {tab === 'policies' && (
            <div className="space-y-4 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
              <div className="pb-4 border-b border-[#E2E8F0] dark:border-[#232832] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <img
                    src="/splash-logo.png"
                    alt="FolioMD logo"
                    className="w-11 h-11 rounded-xl shadow-md shadow-[#1D4ED8]/20 ring-1 ring-white/15 shrink-0"
                  />
                  <div>
                    <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      About FolioMD, Privacy &amp; Legal
                    </h1>
                    <p className="text-xs text-[#64748B] mt-1">
                      Created by <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{CREATOR_HANDLE}</strong> · Build {appVersion} · Package <code className="font-mono">{ANDROID_PACKAGE_ID}</code>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void openSafeExternalUrl(repoUrl)}
                    className="h-8 px-3 rounded-full border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] text-[#1D4ED8] dark:text-[#60A5FA] font-semibold inline-flex items-center gap-1.5 hover:border-[#1D4ED8]"
                  >
                    <Github className="w-3.5 h-3.5" />
                    <span>{CREATOR_HANDLE}/FolioMD</span>
                  </button>
                  <span className="font-mono text-[#1D4ED8] dark:text-[#3B82F6] font-semibold">
                    {appVersion}
                  </span>
                </div>
              </div>

              <section className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2">
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  1. Privacy Policy (Zero-Tracking Local-First)
                </h2>
                <p>
                  FolioMD operates 100% locally inside your browser and installed Android PWA container.
                  Your Markdown notes, imported files, version snapshots, flashcards, pedometer step counts,
                  Pomodoro logs, citations, and GPA data are stored solely on your own device via LocalStorage
                  and Cache Storage. FolioMD does not collect analytics, behavioral telemetry, personal
                  identifiers, or upload your documents to third-party servers.
                </p>
              </section>

              <section className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2">
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  2. Terms of Use &amp; Data Ownership
                </h2>
                <p>
                  You retain 100% ownership and copyright of every document and dataset created or imported
                  into FolioMD. Because data resides locally on your device, we recommend periodically exporting
                  your Vault ZIP backup before clearing browser storage or switching devices.
                </p>
              </section>

              <section className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2">
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  3. Open-Source Libraries &amp; Attribution
                </h2>
                <p>
                  Built with React (MIT), Vite &amp; vite-plugin-pwa (MIT), Tailwind CSS (MIT), KaTeX (MIT),
                  Mermaid.js (MIT), Highlight.js (BSD-3-Clause), JSZip (MIT), and Lucide Icons (ISC).
                </p>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
