/**
 * Unified native Android (Capacitor) + Web/PWA bridge for FolioMD.
 * Interfaces with our built-in Android FolioMDNative Capacitor plugin and
 * Capacitor 9's SystemBars plugin, falling back cleanly on Web/PWA.
 */

export type NativePermState = 'granted' | 'prompt' | 'denied' | 'unsupported';

export interface AppPermissionSnapshot {
  notifications: NativePermState;
  storage: NativePermState;
  motion: NativePermState;
  fileHandler: 'registered' | 'unsupported';
  isNativeAndroid: boolean;
  hasAccelerometer: boolean;
}

export interface IncomingNativeIntent {
  type: 'file' | 'share';
  fileName?: string;
  mimeType?: string;
  content?: string;
  title?: string;
  url?: string;
}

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
  showNotification(options: { title: string; body: string }): Promise<{ shown: boolean }>;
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

/**
 * Safely displays a notification on both native Android and Web/PWA.
 * Never throws `TypeError: Illegal constructor` on Android Chrome/WebView.
 */
export async function showSafeNotification(title: string, body: string): Promise<boolean> {
  const plugin = getNativePlugin();
  if (isNativeAndroid() && plugin?.showNotification) {
    try {
      const res = await plugin.showNotification({ title, body });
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
        await reg.showNotification(title, { body, icon: '/pwa-192x192.png' });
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

/**
 * Strict URL sanitizer blocking `javascript:`, `data:`, and `vbscript:` injection.
 */
export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#')) return trimmed;

  // Allow bare domains like "example.com" -> "https://example.com"
  const candidate =
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && /^[\w.-]+\.[a-zA-Z]{2,}(\/|$)/.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;

  try {
    const parsed = new URL(candidate, typeof window !== 'undefined' ? window.location.origin : 'https://localhost');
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
