/**
 * Unified native Android (Capacitor) + Web/PWA bridge for FolioMD.
 * Interfaces with our built-in Android FolioMDNative Capacitor plugin and
 * Capacitor 9's SystemBars plugin, falling back cleanly on Web/PWA.
 */

import type { AndroidWidgetId } from '../types/vault';

export type NativePermState = 'granted' | 'prompt' | 'denied' | 'unsupported';
export type NotificationChannelKey = 'reminders' | 'pomodoro' | 'study';

export interface AppPermissionSnapshot {
  notifications: NativePermState;
  storage: NativePermState;
  motion: NativePermState;
  fileHandler: 'registered' | 'unsupported';
  isNativeAndroid: boolean;
  hasAccelerometer: boolean;
}

export interface IncomingNativeIntent {
  type: 'file' | 'share' | 'deeplink';
  fileName?: string;
  mimeType?: string;
  content?: string;
  title?: string;
  url?: string;
  route?: string;
  param?: string;
}

export interface ScheduledReminderPayload {
  id: string;
  title: string;
  body: string;
  triggerAtMs: number;
  channel: NotificationChannelKey;
  deepLink: string;
}

export interface AndroidWidgetCatalogItem {
  id: AndroidWidgetId;
  name: string;
  size: string;
  category: 'Capture' | 'Notes' | 'Study' | 'Overview';
  description: string;
  deepLink: string;
}

export const ANDROID_WIDGET_CATALOG: AndroidWidgetCatalogItem[] = [
  {
    id: 'quick_capture',
    name: 'Quick Capture Bar',
    size: '4×1',
    category: 'Capture',
    description: 'One-tap New Note, New Task, AI Chat Capture, and Vault Search straight from home screen.',
    deepLink: 'new-note',
  },
  {
    id: 'recent_notes',
    name: 'Recent Notes List',
    size: '4×2',
    category: 'Notes',
    description: 'Displays your 3 most recent or starred Markdown notes with word counts and instant open.',
    deepLink: 'editor',
  },
  {
    id: 'pomodoro',
    name: 'Pomodoro Focus Timer',
    size: '2×2',
    category: 'Study',
    description: 'Live countdown status, today’s focus minutes, session counter, and Start 25m CTA.',
    deepLink: 'pomodoro-start',
  },
  {
    id: 'deadlines',
    name: 'Tasks & Deadlines',
    size: '4×2',
    category: 'Study',
    description: 'Tracks upcoming @due tasks, @remind alerts, and exam milestones with quick + Add button.',
    deepLink: 'timeline',
  },
  {
    id: 'flashcard',
    name: 'Daily Flashcard Prompt',
    size: '4×2',
    category: 'Study',
    description: 'Surfaces an active spaced-repetition card prompt, deck name, and mastery progress.',
    deepLink: 'flashcards',
  },
  {
    id: 'pedometer',
    name: 'Pedometer & Active Breaks',
    size: '2×2',
    category: 'Study',
    description: 'Today’s steps, native goal progress bar, distance (km), and active energy (kcal).',
    deepLink: 'pedometer',
  },
  {
    id: 'vault_stats',
    name: 'Vault Overview Strip',
    size: '4×1',
    category: 'Overview',
    description: 'Live 4-metric strip showing total Notes, Words, Tags, and Open Tasks at a glance.',
    deepLink: 'explorer',
  },
  {
    id: 'study_hub',
    name: 'Workspace Launcher Dock',
    size: '4×1',
    category: 'Overview',
    description: '4 direct launchers to Notes, Databases, Knowledge Graph, and the Study Suite.',
    deepLink: 'study',
  },
  {
    id: 'pinned_note',
    name: 'Pinned Note Card',
    size: '4×2',
    category: 'Notes',
    description: 'Shows your pinned or starred note title plus a live multi-line excerpt on home screen.',
    deepLink: 'editor',
  },
  {
    id: 'gpa',
    name: 'Term GPA Progress',
    size: '2×2',
    category: 'Study',
    description: 'Compact academic tile displaying live cumulative GPA (/ 4.00), courses, and credits.',
    deepLink: 'gpa',
  },
];

interface FolioMDNativePlugin {
  checkPermissions(): Promise<{
    notifications: NativePermState;
    storage: NativePermState;
    motion: NativePermState;
    hasAccelerometer: boolean;
  }>;
  requestNotificationPermission(): Promise<{ status: NativePermState }>;
  requestMotionPermission(): Promise<{ status: NativePermState; hasAccelerometer?: boolean }>;
  requestStoragePermission(): Promise<{ status: NativePermState }>;
  openAppSettings(): Promise<void>;
  openNotificationSettings(): Promise<void>;
  showNotification(options: {
    title: string;
    body: string;
    channel?: NotificationChannelKey;
    deepLink?: string;
  }): Promise<{ shown: boolean }>;
  scheduleNotification(options: {
    id: string;
    title: string;
    body: string;
    triggerAtMs: number;
    channel?: NotificationChannelKey;
    deepLink?: string;
  }): Promise<{ scheduled: boolean }>;
  cancelNotification(options: { id: string }): Promise<void>;
  syncScheduledReminders(options: { itemsJson: string }): Promise<{ scheduledCount: number }>;
  syncWidgetState(options: { stateJson: string }): Promise<{ synced: boolean }>;
  pinWidget(options: { widgetId: AndroidWidgetId }): Promise<{ requested: boolean }>;
  getWidgetSupport(): Promise<{ canPin: boolean; installed: Record<string, number> }>;
  fetchTextUrl(options: { url: string }): Promise<{ ok: boolean; text?: string; status?: number; error?: string }>;
  setSystemBarStyle(options: { isDark: boolean; backgroundColor: string }): Promise<void>;
  saveFile(options: {
    base64: string;
    fileName: string;
    mimeType: string;
    share?: boolean;
  }): Promise<{ saved: boolean; path?: string; uri?: string }>;
  printHtml(options: { html: string; title: string }): Promise<{ started: boolean }>;
  openExternalUrl(options: { url: string }): Promise<void>;
  copyText(options: { text: string }): Promise<{ copied: boolean }>;
  consumePendingIntent(): Promise<{ intent: IncomingNativeIntent | null }>;
  exitApp(): Promise<void>;
  getAppInfo(): Promise<{ versionName: string; versionCode: number; packageName: string }>;
}

interface SystemBarsPlugin {
  setStyle?(options: { style: 'DARK' | 'LIGHT' | 'DEFAULT'; bar?: 'StatusBar' | 'NavigationBar' }): Promise<void>;
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      FolioMDNative?: FolioMDNativePlugin;
      SystemBars?: SystemBarsPlugin;
    };
  };
}

function getCapWindow(): CapacitorWindow | undefined {
  return typeof window !== 'undefined' ? (window as CapacitorWindow) : undefined;
}

export function isNativeApp(): boolean {
  const w = getCapWindow();
  return Boolean(w?.Capacitor?.isNativePlatform?.());
}

export function isNativeAndroid(): boolean {
  const w = getCapWindow();
  return isNativeApp() && w?.Capacitor?.getPlatform?.() === 'android';
}

export function getNativePlugin(): FolioMDNativePlugin | undefined {
  return getCapWindow()?.Capacitor?.Plugins?.FolioMDNative;
}

export function getAppVersion(): string {
  const ver = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
  return ver.startsWith('v') ? ver : `v${ver}`;
}

export function getRepoUrl(): string {
  return typeof __REPO_URL__ !== 'undefined' && __REPO_URL__
    ? __REPO_URL__
    : 'https://github.com/NK2552003/FolioMD';
}

/**
 * Syncs Android status bar & navigation bar contrast icons + background color
 * alongside CSS `color-scheme` and `<meta name="theme-color">`.
 */
export function syncSystemAppearance(isDark: boolean): void {
  const bg = isDark ? '#0B0D10' : '#FFFFFF';
  if (typeof document !== 'undefined') {
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    const meta = document.getElementById('theme-color-meta') as HTMLMetaElement | null;
    if (meta) meta.content = bg;
    const appleStatus = document.querySelector(
      'meta[name="apple-mobile-web-app-status-bar-style"]'
    ) as HTMLMetaElement | null;
    if (appleStatus) {
      appleStatus.content = isDark ? 'black-translucent' : 'default';
    }
  }

  const plugin = getNativePlugin();
  if (plugin?.setSystemBarStyle) {
    plugin.setSystemBarStyle({ isDark, backgroundColor: bg }).catch(() => {});
  }

  const systemBars = getCapWindow()?.Capacitor?.Plugins?.SystemBars;
  if (systemBars?.setStyle) {
    systemBars.setStyle({ style: isDark ? 'DARK' : 'LIGHT' }).catch(() => {});
  }
}

/**
 * Checks real permission statuses across native Android and Web/PWA.
 */
export async function checkAppPermissions(): Promise<AppPermissionSnapshot> {
  const nativeAndroid = isNativeAndroid();
  const plugin = getNativePlugin();

  if (nativeAndroid && plugin?.checkPermissions) {
    try {
      const res = await plugin.checkPermissions();
      return {
        notifications: res.notifications ?? 'prompt',
        storage: res.storage ?? 'granted',
        motion: res.motion ?? 'prompt',
        fileHandler: 'registered',
        isNativeAndroid: true,
        hasAccelerometer: res.hasAccelerometer !== false,
      };
    } catch {
      // Fall through to safe defaults
    }
  }

  let notifications: NativePermState = 'unsupported';
  if (typeof window !== 'undefined' && 'Notification' in window) {
    const p = Notification.permission;
    notifications = p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'prompt';
  }

  let storage: NativePermState = nativeAndroid ? 'granted' : 'unsupported';
  if (!nativeAndroid && typeof navigator !== 'undefined' && navigator.storage?.persisted) {
    try {
      const persisted = await navigator.storage.persisted();
      storage = persisted ? 'granted' : 'prompt';
    } catch {
      storage = 'prompt';
    }
  }

  let motion: NativePermState = 'unsupported';
  let hasAccelerometer = false;
  if (typeof window !== 'undefined' && 'DeviceMotionEvent' in window) {
    hasAccelerometer = true;
    const DME = DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    motion = typeof DME?.requestPermission === 'function' ? 'prompt' : 'granted';
  }

  const hasLaunchQueue =
    typeof window !== 'undefined' && 'launchQueue' in window;

  return {
    notifications,
    storage,
    motion,
    fileHandler: nativeAndroid || hasLaunchQueue ? 'registered' : 'unsupported',
    isNativeAndroid: nativeAndroid,
    hasAccelerometer,
  };
}

export async function requestNotificationPermission(): Promise<NativePermState> {
  const plugin = getNativePlugin();
  if (isNativeAndroid() && plugin?.requestNotificationPermission) {
    try {
      const res = await plugin.requestNotificationPermission();
      return res.status;
    } catch {
      return 'denied';
    }
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const res = await Notification.requestPermission();
    return res === 'granted' ? 'granted' : res === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'denied';
  }
}

export async function requestPersistentStorage(): Promise<NativePermState> {
  const plugin = getNativePlugin();
  if (isNativeAndroid() && plugin?.requestStoragePermission) {
    try {
      const res = await plugin.requestStoragePermission();
      return res.status;
    } catch {
      return 'granted';
    }
  }
  if (isNativeAndroid()) return 'granted';
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return 'unsupported';
  }
  try {
    const ok = await navigator.storage.persist();
    return ok ? 'granted' : 'prompt';
  } catch {
    return 'denied';
  }
}

export async function requestMotionPermission(): Promise<NativePermState> {
  const plugin = getNativePlugin();
  if (isNativeAndroid() && plugin?.requestMotionPermission) {
    try {
      const res = await plugin.requestMotionPermission();
      return res.status;
    } catch {
      return 'denied';
    }
  }
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
    return 'unsupported';
  }
  const DME = DeviceMotionEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  if (typeof DME?.requestPermission === 'function') {
    try {
      return await DME.requestPermission();
    } catch {
      return 'denied';
    }
  }
  return 'granted';
}

export async function openNativeAppSettings(): Promise<boolean> {
  const plugin = getNativePlugin();
  if (isNativeAndroid() && plugin?.openAppSettings) {
    try {
      await plugin.openAppSettings();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function openNativeNotificationSettings(): Promise<boolean> {
  const plugin = getNativePlugin();
  if (isNativeAndroid() && plugin?.openNotificationSettings) {
    try {
      await plugin.openNotificationSettings();
      return true;
    } catch {
      return openNativeAppSettings();
    }
  }
  return openNativeAppSettings();
}

/**
 * Safely displays a notification on both native Android (with channel + tap deep-link)
 * and Web/PWA. Never throws `TypeError: Illegal constructor` on Android Chrome/WebView.
 */
export async function showSafeNotification(
  title: string,
  body: string,
  options?: { channel?: NotificationChannelKey; deepLink?: string }
): Promise<boolean> {
  const plugin = getNativePlugin();
  if (isNativeAndroid() && plugin?.showNotification) {
    try {
      const res = await plugin.showNotification({
        title,
        body,
        channel: options?.channel || 'reminders',
        deepLink: options?.deepLink || 'editor',
      });
      return Boolean(res?.shown);
    } catch {
      return false;
    }
  }
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  // Prefer Service Worker notification (works on Android Chrome where `new Notification` throws)
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      if (reg?.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/notification-badge.png',
        });
        return true;
      }
    } catch {
      // Fallback below
    }
  }

  try {
    new Notification(title, { body });
    return true;
  } catch {
    return false;
  }
}

export async function scheduleNativeNotification(
  payload: ScheduledReminderPayload
): Promise<boolean> {
  const plugin = getNativePlugin();
  if (!isNativeAndroid() || !plugin?.scheduleNotification) return false;
  try {
    const res = await plugin.scheduleNotification(payload);
    return Boolean(res?.scheduled);
  } catch {
    return false;
  }
}

export async function cancelNativeNotification(id: string): Promise<void> {
  const plugin = getNativePlugin();
  if (!isNativeAndroid() || !plugin?.cancelNotification) return;
  try {
    await plugin.cancelNotification({ id });
  } catch {
    // ignore
  }
}

export async function syncNativeScheduledReminders(
  items: ScheduledReminderPayload[]
): Promise<number> {
  const plugin = getNativePlugin();
  if (!isNativeAndroid() || !plugin?.syncScheduledReminders) return 0;
  try {
    const res = await plugin.syncScheduledReminders({ itemsJson: JSON.stringify(items) });
    return res?.scheduledCount ?? 0;
  } catch {
    return 0;
  }
}

export async function syncNativeWidgetState(snapshot: Record<string, unknown>): Promise<boolean> {
  const plugin = getNativePlugin();
  if (!isNativeAndroid() || !plugin?.syncWidgetState) return false;
  try {
    const res = await plugin.syncWidgetState({ stateJson: JSON.stringify(snapshot) });
    return Boolean(res?.synced);
  } catch {
    return false;
  }
}

export async function pinAndroidWidget(widgetId: AndroidWidgetId): Promise<boolean> {
  const plugin = getNativePlugin();
  if (!isNativeAndroid() || !plugin?.pinWidget) return false;
  try {
    const res = await plugin.pinWidget({ widgetId });
    return Boolean(res?.requested);
  } catch {
    return false;
  }
}

export async function getAndroidWidgetSupport(): Promise<{
  canPin: boolean;
  installed: Record<string, number>;
}> {
  const plugin = getNativePlugin();
  if (!isNativeAndroid() || !plugin?.getWidgetSupport) {
    return { canPin: false, installed: {} };
  }
  try {
    const res = await plugin.getWidgetSupport();
    return {
      canPin: Boolean(res?.canPin),
      installed: res?.installed || {},
    };
  } catch {
    return { canPin: false, installed: {} };
  }
}

const MAX_REMOTE_TEXT_BYTES = 2 * 1024 * 1024; // 2 MB cap for remote markdown fetches
const REMOTE_FETCH_TIMEOUT_MS = 12_000;

/**
 * Checks whether a hostname resolves to localhost, loopback, link-local,
 * or private internal network ranges so remote fetchers only reach public hosts.
 */
export function isPrivateOrLocalHost(hostname: string): boolean {
  const host = (hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::' ||
    host === '::1' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa')
  ) {
    return true;
  }

  // IPv4 literal check
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b, c, d] = ipv4.slice(1).map((n) => Number(n));
    if ([a, b, c, d].some((n) => n < 0 || n > 255)) return true;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    return false;
  }

  // IPv6 ULA / link-local / IPv4-mapped loopback or private
  if (host.includes(':')) {
    if (
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80') ||
      host.startsWith('::ffff:')
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Fetches remote UTF-8 text (e.g. raw GitHub .md URLs).
 * Blocks local/private network targets, enforces a timeout and size cap,
 * and uses native Android HTTP bridge when available with fetch() fallback.
 */
export async function fetchTextUrlSafely(rawUrl: string): Promise<string | null> {
  const safe = sanitizeExternalUrl(rawUrl);
  if (!safe || !/^https:\/\//i.test(safe)) return null;

  try {
    const parsed = new URL(safe);
    if (isPrivateOrLocalHost(parsed.hostname)) return null;
  } catch {
    return null;
  }

  const plugin = getNativePlugin();
  if (isNativeAndroid() && plugin?.fetchTextUrl) {
    try {
      const res = await plugin.fetchTextUrl({ url: safe });
      if (res?.ok && typeof res.text === 'string' && res.text.length <= MAX_REMOTE_TEXT_BYTES) {
        return res.text;
      }
    } catch {
      // fall through to fetch()
    }
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId =
    controller && typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), REMOTE_FETCH_TIMEOUT_MS)
      : null;

  try {
    const resp = await fetch(safe, {
      headers: { Accept: 'text/plain, text/markdown, */*' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller?.signal,
    });
    if (!resp.ok) return null;
    const lenHeader = Number(resp.headers.get('content-length') || '0');
    if (Number.isFinite(lenHeader) && lenHeader > MAX_REMOTE_TEXT_BYTES) return null;
    const text = await resp.text();
    if (text.length === 0 || text.length > MAX_REMOTE_TEXT_BYTES) return null;
    return text;
  } catch {
    return null;
  } finally {
    if (timeoutId !== null && typeof window !== 'undefined') {
      window.clearTimeout(timeoutId);
    }
  }
}

/**
 * Strict URL sanitizer allowing only safe http(s), mailto, tel, or in-page anchor URLs.
 * Rejects control characters, protocol-relative URLs, relative paths, and script/data schemes.
 */
export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.length > 4096) return null;
  // Reject ASCII control characters (prevents whitespace/newline obfuscated schemes)
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;
  if (trimmed.startsWith('#')) return trimmed;
  // Reject protocol-relative URLs (e.g. //example.com) and bare relative paths (/foo)
  if (trimmed.startsWith('//') || trimmed.startsWith('/')) return null;

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate =
    !hasScheme && /^[\w.-]+\.[a-zA-Z]{2,}(\/|\?|#|$)/.test(trimmed)
      ? `https://${trimmed}`
      : hasScheme
        ? trimmed
        : null;
  if (!candidate) return null;

  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    ) {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Validates media sources (images, audio, video) and resolves vault `foliomd-media://` keys safely.
 * Blocks `javascript:`, `data:text/html`, `data:image/svg+xml`, and non-media schemes.
 */
export function sanitizeMediaUrl(
  raw: string,
  mediaAssets?: Record<string, { dataUrl: string }>
): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.length > 2_500_000) return null;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;

  if (trimmed.startsWith('foliomd-media://')) {
    const id = trimmed.slice('foliomd-media://'.length);
    if (!id || !mediaAssets || !Object.prototype.hasOwnProperty.call(mediaAssets, id)) {
      return null;
    }
    const assetDataUrl = mediaAssets[id]?.dataUrl || '';
    return sanitizeMediaUrl(assetDataUrl);
  }

  // Allow safe raster/media data URLs (explicitly disallow SVG and HTML)
  if (/^data:/i.test(trimmed)) {
    if (
      /^data:(image\/(png|jpe?g|webp|gif|avif|bmp|x-icon)|audio\/(mpeg|mp3|ogg|wav|webm|mp4|aac)|video\/(mp4|webm|ogg));base64,[A-Za-z0-9+/=\s]+$/i.test(
        trimmed
      )
    ) {
      return trimmed;
    }
    return null;
  }

  const safeHttp = sanitizeExternalUrl(trimmed);
  if (safeHttp && /^https?:\/\//i.test(safeHttp)) {
    return safeHttp;
  }
  return null;
}

/**
 * Strips executable markup, event handlers, and unsafe links from generated SVG strings
 * (e.g. Mermaid diagrams) before rendering or downloading.
 */
export function sanitizeSvgMarkup(rawSvg: string): string {
  const trimmed = (rawSvg || '').trim();
  if (!trimmed) return '';

  if (typeof DOMParser !== 'undefined' && typeof XMLSerializer !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(trimmed, 'image/svg+xml');
      const root = doc.documentElement;
      if (root && root.nodeName.toLowerCase() === 'svg') {
        const forbiddenTags = ['script', 'iframe', 'object', 'embed', 'applet', 'meta', 'link', 'base'];
        for (const tag of forbiddenTags) {
          doc.querySelectorAll(tag).forEach((el) => el.remove());
        }
        doc.querySelectorAll('*').forEach((el) => {
          for (const attr of Array.from(el.attributes)) {
            const name = attr.name.toLowerCase();
            const val = attr.value.trim();
            if (name.startsWith('on')) {
              el.removeAttribute(attr.name);
              continue;
            }
            if (name === 'href' || name === 'xlink:href' || name === 'src' || name === 'action') {
              const compact = val.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
              if (
                compact.startsWith('javascript:') ||
                compact.startsWith('vbscript:') ||
                compact.startsWith('data:text/html')
              ) {
                el.removeAttribute(attr.name);
              }
            }
            if (name === 'style' && /expression\s*\(|javascript:|url\(\s*['"]?\s*javascript:/i.test(val)) {
              el.removeAttribute(attr.name);
            }
          }
        });
        return new XMLSerializer().serializeToString(root);
      }
    } catch {
      // Fall through to conservative regex cleanup
    }
  }

  return trimmed
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*["']\s*(javascript|vbscript):[^"']*["']/gi, '');
}

/**
 * Sanitizes archive entry paths so exported ZIP files never contain path traversal segments.
 */
export function sanitizeZipEntryPath(rawPath: string, fallback = 'file.md'): string {
  const normalized = (rawPath || '')
    .replace(/\\/g, '/')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .split('/')
    .map((seg) => seg.trim().replace(/[<>:"|?*]/g, '_'))
    .filter((seg) => seg.length > 0 && seg !== '.' && seg !== '..');

  return normalized.length > 0 ? normalized.join('/') : fallback;
}

export async function openSafeExternalUrl(raw: string): Promise<boolean> {
  const safe = sanitizeExternalUrl(raw);
  if (!safe) return false;

  const plugin = getNativePlugin();
  if (isNativeAndroid() && plugin?.openExternalUrl) {
    try {
      await plugin.openExternalUrl({ url: safe });
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof window !== 'undefined') {
    window.open(safe, '_blank', 'noopener,noreferrer');
    return true;
  }
  return false;
}

/**
 * Safe clipboard write with native Android + execCommand fallbacks.
 */
export async function copyTextSafely(text: string): Promise<boolean> {
  const plugin = getNativePlugin();
  if (isNativeAndroid() && plugin?.copyText) {
    try {
      const res = await plugin.copyText({ text });
      if (res?.copied) return true;
    } catch {
      // Fall through to web clipboard
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to textarea fallback
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }

  return false;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode file'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Saves/downloads a Blob on both native Android (MediaStore Downloads + optional Share Sheet)
 * and Web/PWA browsers (`<a download>`).
 */
export async function saveBlobFile(
  blob: Blob,
  fileName: string,
  options?: { share?: boolean }
): Promise<{ ok: boolean; path?: string; method: 'native' | 'web' }> {
  const plugin = getNativePlugin();
  const mimeType = blob.type || 'application/octet-stream';

  if (isNativeAndroid() && plugin?.saveFile) {
    const base64 = await blobToBase64(blob);
    const res = await plugin.saveFile({
      base64,
      fileName,
      mimeType,
      share: Boolean(options?.share),
    });
    return { ok: Boolean(res?.saved), path: res?.path, method: 'native' };
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  return { ok: true, method: 'web' };
}

/**
 * Global Android hardware/gesture back-button handler stack.
 * Components register callbacks returning `true` if they handled the back action
 * (e.g., closed a modal, lightbox, or drawer). Most recently registered wins.
 */
type BackHandler = () => boolean;
const backHandlers: BackHandler[] = [];

export function registerBackHandler(handler: BackHandler): () => void {
  backHandlers.push(handler);
  return () => {
    const idx = backHandlers.lastIndexOf(handler);
    if (idx !== -1) backHandlers.splice(idx, 1);
  };
}

export function dispatchAppBack(): boolean {
  for (let i = backHandlers.length - 1; i >= 0; i--) {
    try {
      if (backHandlers[i]()) {
        return true;
      }
    } catch {
      // Continue down stack
    }
  }
  return false;
}

export function exitNativeApp(): void {
  const plugin = getNativePlugin();
  if (plugin?.exitApp) {
    plugin.exitApp().catch(() => {});
  }
}

export async function consumePendingNativeIntent(): Promise<IncomingNativeIntent | null> {
  const plugin = getNativePlugin();
  if (!isNativeAndroid() || !plugin?.consumePendingIntent) return null;
  try {
    const res = await plugin.consumePendingIntent();
    return res?.intent ?? null;
  } catch {
    return null;
  }
}
