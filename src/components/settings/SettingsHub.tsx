import React, { useEffect, useState } from 'react';
import {
  Archive,
  Bell,
  Check,
  Copy,
  Download,
  FileCode2,
  Footprints,
  HardDrive,
  HelpCircle,
  LifeBuoy,
  Printer,
  RefreshCw,
  Scale,
  Shield,
  Sliders,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { MacToggleRow } from '../ui/FormControls';
import { HangingRopes } from '../ui/HangingRopes';
import type {
  AppSettings,
  FontPreference,
  PaddingDensity,
  ReaderPrefs,
  TextScale,
  ThemePreference,
} from '../../types/vault';

interface SettingsHubProps {
  settings: AppSettings;
  readerPrefs: ReaderPrefs;
  fileCount: number;
  versionCount: number;
  activeFileName?: string;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateReaderPrefs: (patch: Partial<ReaderPrefs>) => void;
  onOpenExportModal: () => void;
  onExportVaultZip: () => void;
  onResetVault: () => void;
  onReplayOnboarding: () => void;
  onShowToast: (msg: string) => void;
}

type SettingsTab = 'appearance' | 'permissions' | 'backup' | 'help' | 'policies';

const CAPACITOR_APK_CMD =
  'npm install && npm run build && npm install @capacitor/core @capacitor/cli @capacitor/android && npx cap add android && npx cap sync android && cd android && ./gradlew assembleDebug';

export const SettingsHub: React.FC<SettingsHubProps> = ({
  settings,
  readerPrefs,
  fileCount,
  versionCount,
  activeFileName,
  onUpdateSettings,
  onUpdateReaderPrefs,
  onOpenExportModal,
  onExportVaultZip,
  onResetVault,
  onReplayOnboarding,
  onShowToast,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [tab, setTab] = useState<SettingsTab>('appearance');
  const [notifStatus, setNotifStatus] = useState<string>('Checking');
  const [storageStatus, setStorageStatus] = useState<string>('Checking');
  const [motionStatus, setMotionStatus] = useState<string>('Available');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportBody, setSupportBody] = useState('');
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [copiedApkCmd, setCopiedApkCmd] = useState(false);

  const handleCopyApkCmd = async () => {
    try {
      await navigator.clipboard.writeText(CAPACITOR_APK_CMD);
      setCopiedApkCmd(true);
      onShowToast('Capacitor Android APK build command copied');
      window.setTimeout(() => setCopiedApkCmd(false), 2000);
    } catch {
      onShowToast('Copy failed — see ANDROID_APK_BUILD.md inside the Project ZIP');
    }
  };

  useEffect(() => {
    setNotifStatus('Notification' in window ? Notification.permission : 'unsupported');
    if (navigator.storage?.persisted) {
      navigator.storage.persisted().then((ok) => setStorageStatus(ok ? 'granted' : 'prompt'));
    } else {
      setStorageStatus('unsupported');
    }
    setMotionStatus('DeviceMotionEvent' in window ? 'supported' : 'unsupported');
  }, []);

  const requestNotif = async () => {
    if (!('Notification' in window)) return;
    const r = await Notification.requestPermission();
    setNotifStatus(r);
    onShowToast(`Notifications: ${r}`);
  };

  const requestPersist = async () => {
    if (!navigator.storage?.persist) return;
    const ok = await navigator.storage.persist();
    setStorageStatus(ok ? 'granted' : 'prompt');
    onShowToast(ok ? 'Persistent local storage granted' : 'Browser kept default storage');
  };

  const requestMotion = async () => {
    const DME = DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DME?.requestPermission === 'function') {
      const r = await DME.requestPermission();
      setMotionStatus(r);
      onShowToast(`Motion sensor: ${r}`);
    } else {
      setMotionStatus('granted');
      onShowToast('Motion sensor ready for Pedometer');
    }
  };

  const handleCopySupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const ticket = [
      `FolioMD Support Ticket (v1.3.0)`,
      `Subject: ${supportSubject || 'General Inquiry'}`,
      `Vault Notes: ${fileCount} | Saved Versions: ${versionCount}`,
      `Theme: ${settings.themePreference} | Font: ${settings.fontPreference} | Padding: ${settings.paddingDensity}`,
      `Platform: ${navigator.userAgent}`,
      `---`,
      supportBody || '(No message provided)',
    ].join('\n');
    await navigator.clipboard.writeText(ticket);
    setCopiedTicket(true);
    onShowToast('Diagnostic support ticket copied to clipboard');
    setTimeout(() => setCopiedTicket(false), 2000);
  };

  return (
    <div className="relative h-full bg-white dark:bg-[#0B0D10] overflow-hidden">
      {/* Mobile: Stacked Toast-Deck Header | Desktop (sm+): Suspended Bulletin Sub-Header */}
      <div className="pointer-events-none absolute top-[3.35rem] sm:top-[3.75rem] inset-x-5 sm:inset-x-9 z-30 flex justify-center">
        <div className="inline-flex flex-col items-center max-w-full">
          <HangingRopes className="w-full" />
          <div className="pointer-events-auto max-w-full rounded-b-[22px] rounded-t-2xl sm:rounded-2xl floating-toast-layer-2 px-1.5 pt-2.5 pb-1.5 sm:py-1.5 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-0.5">
              {(
                [
                  { id: 'appearance', label: 'Appearance', icon: Sliders },
                  { id: 'permissions', label: 'Permissions', icon: Shield },
                  { id: 'backup', label: 'Export & APK', icon: Archive },
                  { id: 'help', label: 'Help & Support', icon: HelpCircle },
                  { id: 'policies', label: 'Policies & Legal', icon: Scale },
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
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-[7.75rem] sm:pt-[8.25rem] pb-32 lg:pb-12 space-y-6">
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
                    <FileCode2 className="w-5 h-5 text-[#15803D] dark:text-[#22C55E] shrink-0" />
                    <div>
                      <div className="font-semibold">System .md / .markdown File Handler</div>
                      <div className="text-xs text-[#64748B]">
                        Registered via PWA <code className="font-mono">file_handlers</code> &amp;{' '}
                        <code className="font-mono">launchQueue</code>. Once installed on Android or desktop Chrome, tapping any .md file lists FolioMD in system suggestions.
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-[#15803D] dark:text-[#22C55E] shrink-0">
                    Registered
                  </span>
                </div>

                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <HardDrive className="w-5 h-5 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                    <div>
                      <div className="font-semibold">Persistent Offline Storage</div>
                      <div className="text-xs text-[#64748B]">
                        Status: <span className="font-mono">{storageStatus}</span> · Prevents OS from clearing local notes
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={requestPersist}
                    className="w-full sm:w-28 h-11 sm:h-10 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold inline-flex items-center justify-center shrink-0 hover:border-[#1D4ED8] transition-colors"
                  >
                    Request
                  </button>
                </div>

                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Bell className="w-5 h-5 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                    <div>
                      <div className="font-semibold">Notifications (Pomodoro & Deadlines)</div>
                      <div className="text-xs text-[#64748B]">
                        Status: <span className="font-mono">{notifStatus}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={requestNotif}
                    className="w-full sm:w-28 h-11 sm:h-10 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold inline-flex items-center justify-center shrink-0 hover:border-[#1D4ED8] transition-colors"
                  >
                    Allow
                  </button>
                </div>

                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Footprints className="w-5 h-5 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0" />
                    <div>
                      <div className="font-semibold">Device Motion / Accelerometer (Pedometer)</div>
                      <div className="text-xs text-[#64748B]">
                        Status: <span className="font-mono">{motionStatus}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={requestMotion}
                    className="w-full sm:w-28 h-11 sm:h-10 rounded-xl border border-[#CBD5E1] dark:border-[#333B48] bg-white dark:bg-[#0B0D10] text-xs font-semibold inline-flex items-center justify-center shrink-0 hover:border-[#1D4ED8] transition-colors"
                  >
                    Enable
                  </button>
                </div>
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
              <div className="p-5 rounded-2xl border border-[#CBD5E1] dark:border-[#333B48] bg-[#F8F9FA] dark:bg-[#13161B] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#1D4ED8] dark:text-[#3B82F6] flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>ANDROID APK &amp; NATIVE INSTALL</span>
                    </div>
                    <h2 className="text-base font-bold mt-1">Android App Package (Capacitor + CI APK)</h2>
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1 leading-relaxed max-w-2xl">
                      The downloadable Project ZIP ships pre-configured with <code className="font-mono">capacitor.config.ts</code>, <code className="font-mono">ANDROID_APK_BUILD.md</code>, and an automated GitHub Actions workflow (<code className="font-mono">.github/workflows/build-android-apk.yml</code>) that compiles a ready-to-install <strong>FolioMD-Android.apk</strong> in the cloud without requiring local Android Studio.
                    </p>
                  </div>
                  {isInstallable ? (
                    <button
                      type="button"
                      onClick={() => void install()}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-[#15803D] text-white text-xs font-semibold shrink-0"
                    >
                      <Smartphone className="w-3.5 h-3.5 shrink-0" />
                      <span>Install Android App Now</span>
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
                  <a
                    href="/FolioMD-Complete-Project.zip"
                    download="FolioMD-Complete-Project.zip"
                    className="w-full inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors min-w-0"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span className="truncate">Download Project ZIP</span>
                  </a>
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
                    <span className="truncate">{copiedApkCmd ? 'Command Copied' : 'Copy APK Command'}</span>
                  </button>
                </div>
              </div>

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
                  <div className="text-sm font-semibold">Onboarding &amp; Starter Vault</div>
                  <div className="text-xs text-[#64748B]">
                    Replay the first-run permissions wizard or restore the pre-seeded study notes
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

          {/* 4. HELP & SUPPORT CENTER */}
          {tab === 'help' && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#E2E8F0] dark:border-[#232832]">
                <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Help Center & Support
                </h1>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                  Quick syntax guide, keyboard shortcuts, and diagnostic support ticket builder.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-2">
                  <div className="font-semibold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                    Multiple Inline Linking Syntax
                  </div>
                  <ul className="space-y-1.5 text-[#475569] dark:text-[#CBD5E1] font-mono">
                    <li>[[Note Name]] — Link to vault note</li>
                    <li>[[Note Name|Alias]] — Custom link text</li>
                    <li>[[Note Name#Heading]] — Jump to section</li>
                    <li>![[Note Name]] — Live inline note embed</li>
                    <li>[Label](file.md) — Relative Markdown link</li>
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
                    <li>Esc — Dismiss floating menus</li>
                  </ul>
                </div>
              </div>

              <form
                onSubmit={handleCopySupportTicket}
                className="p-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <LifeBuoy className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6]" />
                  <span>Contact Support / Copy Diagnostic Report</span>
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
                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 h-11 rounded-xl bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:bg-[#1E40AF] transition-colors"
                >
                  {copiedTicket ? <Check className="w-3.5 h-3.5 shrink-0" /> : <LifeBuoy className="w-3.5 h-3.5 shrink-0" />}
                  <span>{copiedTicket ? 'Diagnostic Copied' : 'Copy Support Ticket'}</span>
                </button>
              </form>
            </div>
          )}

          {/* 5. LEGAL, PRIVACY POLICY & VERSIONING */}
          {tab === 'policies' && (
            <div className="space-y-4 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
              <div className="pb-4 border-b border-[#E2E8F0] dark:border-[#232832] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Privacy Policy, Terms &amp; Licenses
                  </h1>
                  <p className="text-xs text-[#64748B] mt-1">
                    Production Build v1.4.0 · Offline-First Local &amp; Android APK Architecture
                  </p>
                </div>
                <span className="font-mono text-[#1D4ED8] dark:text-[#3B82F6] font-semibold">
                  v1.4.0
                </span>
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
