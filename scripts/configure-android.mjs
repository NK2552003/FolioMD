#!/usr/bin/env node
/**
 * Configures the generated Capacitor Android project and/or regenerates crisp FolioMD PNG icons.
 * - Reads appId & appName dynamically from capacitor.config.ts (nothing hardcoded)
 * - Generates crisp adaptive launcher icons (vector foreground + Android 13 monochrome + all mipmap PNGs)
 * - Configures Android 12+ splash screen & dark/light window styling
 * - Declares all required Android permissions + Open-With (.md/.txt) & Share-To intent filters
 * - Installs MainActivity.java & FolioMDNativePlugin.java (runtime permissions, notifications,
 *   MediaStore file exports, PrintManager PDF export, external browser links, Back button, intents)
 * - Patches android/app/build.gradle versionName & versionCode dynamically
 *
 * Usage:
 *   node scripts/configure-android.mjs            # Configures android/ + refreshes PWA icons if requested
 *   node scripts/configure-android.mjs --pwa-only # Regenerates crisp public/ PWA icons only
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  buildWidgetManifestReceivers,
  generateAndroidWidgetsAndNotifications,
} from './android-widgets-gen.mjs';

const ROOT = process.cwd();
const PWA_ONLY = process.argv.includes('--pwa-only');
const REFRESH_PWA = PWA_ONLY || process.argv.includes('--refresh-pwa');

/* -------------------------------------------------------------------------- */
/* 1. Dynamic Config & Version Discovery (Zero Hardcoding)                    */
/* -------------------------------------------------------------------------- */

function readCapacitorConfig() {
  const capPath = path.join(ROOT, 'capacitor.config.ts');
  const raw = fs.readFileSync(capPath, 'utf8');
  const appIdMatch = raw.match(/appId\s*:\s*['"]([^'"]+)['"]/);
  const appNameMatch = raw.match(/appName\s*:\s*['"]([^'"]+)['"]/);
  return {
    appId: appIdMatch?.[1] || 'com.nk2552003.foliomd',
    appName: appNameMatch?.[1] || 'FolioMD',
  };
}

function readDynamicVersion() {
  let versionName = (process.env.APP_VERSION || '').trim().replace(/^v/, '');
  if (!versionName) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
      if (pkg.version && pkg.version !== '0.0.0') {
        versionName = String(pkg.version).replace(/^v/, '');
      }
    } catch {
      // ignore
    }
  }
  if (!versionName) versionName = '1.0.0';

  const envCode = Number.parseInt(process.env.APP_VERSION_CODE || process.env.GITHUB_RUN_NUMBER || '', 10);
  let versionCode = Number.isFinite(envCode) && envCode > 0 ? envCode : 0;
  if (!versionCode) {
    const parts = versionName.split('.').map((n) => Number.parseInt(n, 10) || 0);
    const suffixMatch = versionName.match(/[a-zA-Z]+(\d+)$/);
    const suffixNum = suffixMatch ? Number.parseInt(suffixMatch[1], 10) : 0;
    versionCode = Math.max(1, parts[0] * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0) + suffixNum);
  }
  return { versionName, versionCode };
}

/* -------------------------------------------------------------------------- */
/* 2. Zero-Dependency Pure-Node Anti-Aliased PNG Icon Renderer                */
/* -------------------------------------------------------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0; // filter None
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function inRoundedRect(px, py, x, y, w, h, r) {
  if (px < x || px > x + w || py < y || py > y + h) return false;
  const cx = Math.max(x + r, Math.min(px, x + w - r));
  const cy = Math.max(y + r, Math.min(py, y + h - r));
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

// FolioMD geometric "M" polygon in 108x108 coordinate space (centered in safe zone)
const M_POLY_108 = [
  [31, 32],
  [40, 32],
  [54, 51],
  [68, 32],
  [77, 32],
  [77, 67],
  [68.5, 67],
  [68.5, 45.5],
  [56, 62.5],
  [52, 62.5],
  [39.5, 45.5],
  [39.5, 67],
  [31, 67],
];

/**
 * Renders the crisp FolioMD icon at `size x size` with 4x supersampling.
 * Modes:
 * - 'full': dark slate background + subtle inner card + white M + blue underline
 * - 'round': circular mask of 'full'
 * - 'foreground': transparent background + white M + blue underline sized for Android adaptive 108dp safe zone
 * - 'maskable': full-bleed dark slate background + safe-zone-inset emblem (for PWA maskable icon)
 * - 'monochrome': pure #FFFFFF silhouette on transparent background (Android notification status bar & PWA badge)
 */
function renderFolioIconPng(size, mode = 'full') {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = size <= 192 ? 4 : 2;
  const invSs = 1 / ss;
  const invWeight = 1 / (ss * ss);

  // Colors: [R, G, B, A]
  const BG = [15, 23, 42, 255];       // #0F172A
  const CARD = [19, 22, 27, 255];     // #13161B
  const BORDER = [35, 40, 50, 255];   // #232832
  const WHITE = [241, 245, 249, 255]; // #F1F5F9
  const PURE_WHITE = [255, 255, 255, 255]; // #FFFFFF (Android monochrome notification mask)
  const BLUE = [59, 130, 246, 255];   // #3B82F6
  const TRANS = [0, 0, 0, 0];

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;

      for (let sy = 0; sy < ss; sy++) {
        const ny = ((py + (sy + 0.5) * invSs) / size) * 108;
        for (let sx = 0; sx < ss; sx++) {
          const nx = ((px + (sx + 0.5) * invSs) / size) * 108;

          let col = TRANS;
          if (mode === 'monochrome') {
            // Optical Material 24dp notification keyline (~14% margin on all sides, pure alpha-only white)
            const ux = 54 + (nx - 54) * 0.6;
            const uy = 54.75 + (ny - 54) * 0.6;
            if (pointInPolygon(ux, uy, M_POLY_108) || inRoundedRect(ux, uy, 31, 73, 46, 5.8, 2.9)) {
              col = PURE_WHITE;
            }
          } else {
            if (mode === 'round') {
              const dx = nx - 54;
              const dy = ny - 54;
              if (dx * dx + dy * dy > 52.5 * 52.5) {
                continue;
              }
              col = BG;
            } else if (mode === 'full') {
              if (!inRoundedRect(nx, ny, 0, 0, 108, 108, 22)) {
                continue;
              }
              col = BG;
            } else if (mode === 'maskable') {
              col = BG;
            }

            // Map coordinate space slightly tighter for adaptive foreground/maskable safe zone
            const scale = mode === 'foreground' || mode === 'maskable' ? 1.15 : 0.92;
            const ux = 54 + (nx - 54) * scale;
            const uy = 54 + (ny - 54) * scale;

            if (mode !== 'foreground') {
              if (inRoundedRect(ux, uy, 14, 14, 80, 80, 14)) {
                col = BORDER;
              }
              if (inRoundedRect(ux, uy, 16, 16, 76, 76, 12.5)) {
                col = CARD;
              }
            } else {
              // Subtle inner dark badge inside adaptive foreground
              if (inRoundedRect(ux, uy, 18, 18, 72, 72, 16)) {
                col = BORDER;
              }
              if (inRoundedRect(ux, uy, 20, 20, 68, 68, 14.5)) {
                col = CARD;
              }
            }

            if (pointInPolygon(ux, uy, M_POLY_108)) {
              col = WHITE;
            } else if (inRoundedRect(ux, uy, 31, 73, 46, 5.5, 2.2)) {
              col = BLUE;
            }
          }

          rAcc += col[0] * (col[3] / 255);
          gAcc += col[1] * (col[3] / 255);
          bAcc += col[2] * (col[3] / 255);
          aAcc += col[3];
        }
      }

      const a = Math.round(aAcc * invWeight);
      const outIdx = (py * size + px) * 4;
      if (a > 0) {
        const aNorm = (aAcc * invWeight) / 255;
        rgba[outIdx] = Math.min(255, Math.round((rAcc * invWeight) / aNorm));
        rgba[outIdx + 1] = Math.min(255, Math.round((gAcc * invWeight) / aNorm));
        rgba[outIdx + 2] = Math.min(255, Math.round((bAcc * invWeight) / aNorm));
        rgba[outIdx + 3] = a;
      } else {
        rgba[outIdx] = 0;
        rgba[outIdx + 1] = 0;
        rgba[outIdx + 2] = 0;
        rgba[outIdx + 3] = 0;
      }
    }
  }

  return encodePngRgba(size, size, rgba);
}

function writeFileEnsureDir(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
}

function generatePwaIcons() {
  const pubDir = path.join(ROOT, 'public');
  writeFileEnsureDir(path.join(pubDir, 'pwa-192x192.png'), renderFolioIconPng(192, 'full'));
  writeFileEnsureDir(path.join(pubDir, 'pwa-512x512.png'), renderFolioIconPng(512, 'full'));
  writeFileEnsureDir(path.join(pubDir, 'pwa-maskable-512x512.png'), renderFolioIconPng(512, 'maskable'));
  writeFileEnsureDir(path.join(pubDir, 'apple-touch-icon.png'), renderFolioIconPng(180, 'maskable'));
  writeFileEnsureDir(path.join(pubDir, 'notification-badge.png'), renderFolioIconPng(96, 'monochrome'));
  console.log('✓ Regenerated crisp PWA, Apple Touch & monochrome notification badge icons in public/');
}

if (REFRESH_PWA) {
  generatePwaIcons();
  if (PWA_ONLY) process.exit(0);
}

/* -------------------------------------------------------------------------- */
/* 3. Configure Generated Capacitor Android Project                           */
/* -------------------------------------------------------------------------- */

const androidDir = path.join(ROOT, 'android');
if (!fs.existsSync(androidDir)) {
  console.error('Error: android/ directory not found. Run `npx cap add android` first.');
  process.exit(1);
}

const { appId, appName } = readCapacitorConfig();
const { versionName, versionCode } = readDynamicVersion();
const appMainDir = path.join(androidDir, 'app', 'src', 'main');
const resDir = path.join(appMainDir, 'res');
const javaPkgDir = path.join(appMainDir, 'java', ...appId.split('.'));

console.log(`Configuring Android app: ${appName} (${appId}) v${versionName} (code ${versionCode})`);

// 3A. Remove Capacitor default placeholder icons & splash PNGs so nothing overrides FolioMD's branding
for (const stalePath of [
  path.join(resDir, 'drawable-v24', 'ic_launcher_foreground.xml'),
  path.join(resDir, 'drawable', 'ic_launcher_background.xml'),
  path.join(resDir, 'drawable', 'splash.png'),
]) {
  if (fs.existsSync(stalePath)) fs.rmSync(stalePath, { force: true });
}
for (const entry of fs.readdirSync(resDir)) {
  if (entry.startsWith('drawable-land-') || entry.startsWith('drawable-port-')) {
    fs.rmSync(path.join(resDir, entry), { recursive: true, force: true });
  }
}

// 3B. Write crisp Android Vector Drawables (Adaptive Foreground + Android 13+ Monochrome Themed Icon)
const VECTOR_FOREGROUND = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <!-- Subtle dark inner studio tile inside adaptive safe zone -->
    <path
        android:fillColor="#13161B"
        android:strokeColor="#232832"
        android:strokeWidth="1.5"
        android:pathData="M30,22 H78 A8,8 0 0 1 86,30 V78 A8,8 0 0 1 78,86 H30 A8,8 0 0 1 22,78 V30 A8,8 0 0 1 30,22 Z" />
    <!-- Geometric FolioMD M emblem -->
    <path
        android:fillColor="#F1F5F9"
        android:pathData="M34,35 H42 L54,51.5 L66,35 H74 V65 H66.5 V46.8 L55.8,61.2 H52.2 L41.5,46.8 V65 H34 Z" />
    <!-- Signature FolioMD Cobalt Underline Bar -->
    <path
        android:fillColor="#3B82F6"
        android:pathData="M36,70.5 H72 A2,2 0 0 1 74,72.5 V73 A2,2 0 0 1 72,75 H36 A2,2 0 0 1 34,73 V72.5 A2,2 0 0 1 36,70.5 Z" />
</vector>
`;

const VECTOR_MONOCHROME = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M34,35 H42 L54,51.5 L66,35 H74 V65 H66.5 V46.8 L55.8,61.2 H52.2 L41.5,46.8 V65 H34 Z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M36,70.5 H72 A2,2 0 0 1 74,72.5 V73 A2,2 0 0 1 72,75 H36 A2,2 0 0 1 34,73 V72.5 A2,2 0 0 1 36,70.5 Z" />
</vector>
`;

const VECTOR_NOTIFICATION_ICON = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24"
    android:tint="#FFFFFF">
    <!-- Pure white alpha-only monochrome status bar silhouette (Material 24dp optical safe area) -->
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M3.5,3.5 H6.9 L12,10.6 L17.1,3.5 H20.5 V16.4 H17.4 V8.8 L12.7,15.1 H11.3 L6.6,8.8 V16.4 H3.5 Z" />
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M4.5,18.3 H19.5 A1.1,1.1 0 0 1 20.6,19.4 A1.1,1.1 0 0 1 19.5,20.5 H4.5 A1.1,1.1 0 0 1 3.4,19.4 A1.1,1.1 0 0 1 4.5,18.3 Z" />
</vector>
`;

const ADAPTIVE_ICON_XML = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`;

const SPLASH_DRAWABLE_XML = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/splashBackground" />
    <item
        android:width="144dp"
        android:height="144dp"
        android:gravity="center"
        android:drawable="@drawable/ic_launcher_foreground" />
</layer-list>
`;

writeFileEnsureDir(path.join(resDir, 'drawable', 'ic_launcher_foreground.xml'), VECTOR_FOREGROUND);
writeFileEnsureDir(path.join(resDir, 'drawable', 'ic_launcher_monochrome.xml'), VECTOR_MONOCHROME);
writeFileEnsureDir(path.join(resDir, 'drawable', 'ic_stat_foliomd.xml'), VECTOR_NOTIFICATION_ICON);
writeFileEnsureDir(path.join(resDir, 'drawable', 'splash.xml'), SPLASH_DRAWABLE_XML);
writeFileEnsureDir(path.join(resDir, 'mipmap-anydpi-v26', 'ic_launcher.xml'), ADAPTIVE_ICON_XML);
writeFileEnsureDir(path.join(resDir, 'mipmap-anydpi-v26', 'ic_launcher_round.xml'), ADAPTIVE_ICON_XML);

// 3C. Generate crisp raster mipmap PNGs & monochrome status-bar notification PNGs across ALL Android density buckets
const MIPMAP_DENSITIES = [
  { bucket: 'mipmap-mdpi', drawableBucket: 'drawable-mdpi', launcher: 48, fg: 108, stat: 24 },
  { bucket: 'mipmap-hdpi', drawableBucket: 'drawable-hdpi', launcher: 72, fg: 162, stat: 36 },
  { bucket: 'mipmap-xhdpi', drawableBucket: 'drawable-xhdpi', launcher: 96, fg: 216, stat: 48 },
  { bucket: 'mipmap-xxhdpi', drawableBucket: 'drawable-xxhdpi', launcher: 144, fg: 324, stat: 72 },
  { bucket: 'mipmap-xxxhdpi', drawableBucket: 'drawable-xxxhdpi', launcher: 192, fg: 432, stat: 96 },
];

for (const { bucket, drawableBucket, launcher, fg, stat } of MIPMAP_DENSITIES) {
  const dir = path.join(resDir, bucket);
  writeFileEnsureDir(path.join(dir, 'ic_launcher.png'), renderFolioIconPng(launcher, 'full'));
  writeFileEnsureDir(path.join(dir, 'ic_launcher_round.png'), renderFolioIconPng(launcher, 'round'));
  writeFileEnsureDir(path.join(dir, 'ic_launcher_foreground.png'), renderFolioIconPng(fg, 'foreground'));
  // Pure white alpha-only monochrome status-bar notification PNGs (works cleanly across all OEM status bars)
  writeFileEnsureDir(path.join(resDir, drawableBucket, 'ic_stat_foliomd.png'), renderFolioIconPng(stat, 'monochrome'));
}
console.log('✓ Generated FolioMD adaptive vector icons, Android 13 monochrome icon, monochrome status-bar notification icons, splash & all mipmap PNGs');

// 3D. Write colors.xml, ic_launcher_background.xml, and styles.xml (Android 12+ SplashScreen & Edge-to-Edge)
writeFileEnsureDir(
  path.join(resDir, 'values', 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0F172A</color>
</resources>
`
);

writeFileEnsureDir(
  path.join(resDir, 'values', 'colors.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#1D4ED8</color>
    <color name="colorPrimaryDark">#0B0D10</color>
    <color name="colorAccent">#3B82F6</color>
    <color name="splashBackground">#0B0D10</color>
</resources>
`
);

writeFileEnsureDir(
  path.join(resDir, 'values', 'styles.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="colorPrimary">@color/colorPrimary</item>
        <item name="colorPrimaryDark">@color/colorPrimaryDark</item>
        <item name="colorAccent">@color/colorAccent</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:windowBackground">@color/splashBackground</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">@color/splashBackground</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/ic_launcher_foreground</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
        <item name="android:background">@drawable/splash</item>
    </style>
</resources>
`
);

// 3E. Write AndroidManifest.xml with full Android permissions, adjustResize keyboard handling,
//     and native Open-With (.md/.txt) & Share-To intent filters
const MANIFEST_XML = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Network & Offline State -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <!-- Notifications (Android 13+ runtime permission) & Boot Restoration -->
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />

    <!-- Pedometer / Accelerometer & Study Sessions -->
    <uses-permission android:name="android.permission.ACTIVITY_RECOGNITION" />
    <uses-permission android:name="android.permission.HIGH_SAMPLING_RATE_SENSORS" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />

    <!-- Media, Camera & Attachment Imports -->
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />

    <!-- Optional hardware features (keeps app installable on tablets & all devices) -->
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />
    <uses-feature android:name="android.hardware.sensor.accelerometer" android:required="false" />
    <uses-feature android:name="android.hardware.sensor.stepcounter" android:required="false" />

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:largeHeap="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/AppTheme">

        <activity
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode|navigation|density"
            android:name=".MainActivity"
            android:label="@string/title_activity_main"
            android:theme="@style/AppTheme.NoActionBarLaunch"
            android:launchMode="singleTask"
            android:windowSoftInputMode="adjustResize"
            android:exported="true">

            <!-- Main App Launcher -->
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>

            <!-- Native Android "Open with FolioMD" for Markdown & Text files -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:mimeType="text/markdown" />
                <data android:mimeType="text/x-markdown" />
                <data android:mimeType="text/plain" />
            </intent-filter>

            <!-- Native Android "Share to FolioMD" (AI Chats, URLs, Markdown snippets) -->
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="text/plain" />
                <data android:mimeType="text/markdown" />
            </intent-filter>

            <!-- Deep Links from Home-Screen Widgets & Native Notifications -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="foliomd" />
            </intent-filter>

        </activity>

        <!-- Default monochrome notification icon & brand tint color -->
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_icon"
            android:resource="@drawable/ic_stat_foliomd" />
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_color"
            android:resource="@color/colorPrimary" />

${buildWidgetManifestReceivers()}

        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
    </application>
</manifest>
`;

writeFileEnsureDir(path.join(appMainDir, 'AndroidManifest.xml'), MANIFEST_XML);

// 3F. Ensure file_paths.xml allows sharing exported files from cache & downloads
writeFileEnsureDir(
  path.join(resDir, 'xml', 'file_paths.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <external-path name="my_images" path="." />
    <cache-path name="my_cache" path="." />
    <files-path name="my_files" path="." />
</paths>
`
);

// 3G. Write FolioMDNativePlugin.java (Full Native Android Bridge Plugin)
const PLUGIN_JAVA = `package ${appId};

import android.Manifest;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.Window;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;

@CapacitorPlugin(name = "FolioMDNative")
public class FolioMDNativePlugin extends Plugin {

    private static final String PREFS_NAME = "foliomd_native_prefs";

    private ActivityResultLauncher<String[]> permissionLauncher;
    private PluginCall pendingPermissionCall;
    private String pendingPermissionKind;
    private WebView activePrintWebView;

    @Override
    public void load() {
        super.load();
        FolioMDNotificationReceiver.ensureChannels(getContext());
        permissionLauncher = getBridge().registerForActivityResult(
            new ActivityResultContracts.RequestMultiplePermissions(),
            this::onPermissionsResult
        );
    }

    private SharedPreferences getPrefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private boolean hasAccelerometer() {
        SensorManager sm = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        if (sm == null) return false;
        return (
            sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) != null ||
            sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null ||
            sm.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR) != null
        );
    }

    private String resolveNotificationStatus() {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            boolean granted =
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) ==
                PackageManager.PERMISSION_GRANTED;
            if (granted && NotificationManagerCompat.from(ctx).areNotificationsEnabled()) {
                return "granted";
            }
            if (granted) return "denied";
            boolean askedBefore = getPrefs().getBoolean("asked_notifications", false);
            return askedBefore ? "denied" : "prompt";
        }
        return NotificationManagerCompat.from(ctx).areNotificationsEnabled() ? "granted" : "denied";
    }

    private String resolveMotionStatus() {
        if (!hasAccelerometer()) return "unsupported";
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            boolean granted =
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACTIVITY_RECOGNITION) ==
                PackageManager.PERMISSION_GRANTED;
            if (granted) return "granted";
            boolean askedBefore = getPrefs().getBoolean("asked_motion", false);
            return askedBefore ? "denied" : "prompt";
        }
        return "granted";
    }

    private String resolveStorageStatus() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // Native app internal storage is persistent and MediaStore.Downloads needs no runtime permission
            return "granted";
        }
        Context ctx = getContext();
        boolean granted =
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.WRITE_EXTERNAL_STORAGE) ==
            PackageManager.PERMISSION_GRANTED;
        return granted ? "granted" : "prompt";
    }

    private void onPermissionsResult(Map<String, Boolean> results) {
        if (pendingPermissionCall == null) return;
        PluginCall call = pendingPermissionCall;
        String kind = pendingPermissionKind;
        pendingPermissionCall = null;
        pendingPermissionKind = null;

        boolean allGranted = !results.isEmpty();
        for (Boolean granted : results.values()) {
            if (!Boolean.TRUE.equals(granted)) {
                allGranted = false;
                break;
            }
        }

        JSObject ret = new JSObject();
        ret.put("status", allGranted ? "granted" : "denied");
        if ("motion".equals(kind)) {
            ret.put("hasAccelerometer", hasAccelerometer());
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("notifications", resolveNotificationStatus());
        ret.put("storage", resolveStorageStatus());
        ret.put("motion", resolveMotionStatus());
        ret.put("hasAccelerometer", hasAccelerometer());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if ("granted".equals(resolveNotificationStatus())) {
                JSObject ret = new JSObject();
                ret.put("status", "granted");
                call.resolve(ret);
                return;
            }
            getPrefs().edit().putBoolean("asked_notifications", true).apply();
            pendingPermissionCall = call;
            pendingPermissionKind = "notifications";
            permissionLauncher.launch(new String[] { Manifest.permission.POST_NOTIFICATIONS });
            return;
        }
        JSObject ret = new JSObject();
        ret.put("status", resolveNotificationStatus());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestMotionPermission(PluginCall call) {
        if (!hasAccelerometer()) {
            JSObject ret = new JSObject();
            ret.put("status", "unsupported");
            ret.put("hasAccelerometer", false);
            call.resolve(ret);
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            if ("granted".equals(resolveMotionStatus())) {
                JSObject ret = new JSObject();
                ret.put("status", "granted");
                ret.put("hasAccelerometer", true);
                call.resolve(ret);
                return;
            }
            getPrefs().edit().putBoolean("asked_motion", true).apply();
            pendingPermissionCall = call;
            pendingPermissionKind = "motion";
            permissionLauncher.launch(new String[] { Manifest.permission.ACTIVITY_RECOGNITION });
            return;
        }
        JSObject ret = new JSObject();
        ret.put("status", "granted");
        ret.put("hasAccelerometer", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestStoragePermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q || "granted".equals(resolveStorageStatus())) {
            JSObject ret = new JSObject();
            ret.put("status", "granted");
            call.resolve(ret);
            return;
        }
        pendingPermissionCall = call;
        pendingPermissionKind = "storage";
        permissionLauncher.launch(
            new String[] { Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.WRITE_EXTERNAL_STORAGE }
        );
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        intent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void showNotification(PluginCall call) {
        String title = call.getString("title", "${appName}");
        String body = call.getString("body", "");
        String channel = call.getString("channel", "reminders");
        String deepLink = call.getString("deepLink", "editor");
        int notifId = (int) (System.currentTimeMillis() & 0xffff);
        boolean shown = FolioMDNotificationReceiver.postNotification(
            getContext(),
            title,
            body,
            channel,
            deepLink,
            notifId
        );
        JSObject ret = new JSObject();
        ret.put("shown", shown);
        call.resolve(ret);
    }

    @PluginMethod
    public void scheduleNotification(PluginCall call) {
        String id = call.getString("id", "sched-" + System.currentTimeMillis());
        String title = call.getString("title", "${appName} Reminder");
        String body = call.getString("body", "");
        Long triggerAtMs = call.getLong("triggerAtMs", 0L);
        String channel = call.getString("channel", "reminders");
        String deepLink = call.getString("deepLink", "timeline");
        boolean scheduled = FolioMDNotificationReceiver.scheduleAlarm(
            getContext(),
            id,
            title,
            body,
            triggerAtMs != null ? triggerAtMs : 0L,
            channel,
            deepLink
        );
        JSObject ret = new JSObject();
        ret.put("scheduled", scheduled);
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelNotification(PluginCall call) {
        String id = call.getString("id", "");
        FolioMDNotificationReceiver.cancelAlarm(getContext(), id);
        call.resolve();
    }

    @PluginMethod
    public void syncScheduledReminders(PluginCall call) {
        String itemsJson = call.getString("itemsJson", "[]");
        int count = FolioMDNotificationReceiver.syncScheduledReminders(getContext(), itemsJson);
        JSObject ret = new JSObject();
        ret.put("scheduledCount", count);
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Intent intent = new Intent();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent.setAction(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
        } else {
            intent.setAction(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void syncWidgetState(PluginCall call) {
        String stateJson = call.getString("stateJson", "{}");
        FolioMDWidgetStore.saveState(getContext(), stateJson);
        JSObject ret = new JSObject();
        ret.put("synced", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void pinWidget(PluginCall call) {
        String widgetId = call.getString("widgetId", "");
        boolean requested = FolioMDWidgetStore.pinWidget(getContext(), widgetId);
        JSObject ret = new JSObject();
        ret.put("requested", requested);
        call.resolve(ret);
    }

    @PluginMethod
    public void getWidgetSupport(PluginCall call) {
        call.resolve(FolioMDWidgetStore.getWidgetSupport(getContext()));
    }

    @PluginMethod
    public void fetchTextUrl(PluginCall call) {
        String urlStr = call.getString("url", "").trim();
        if (!(urlStr.startsWith("https://") || urlStr.startsWith("http://"))) {
            call.reject("Only http/https URLs are permitted");
            return;
        }
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(12000);
                conn.setRequestProperty("User-Agent", "${appName}/Android");
                conn.setRequestProperty("Accept", "text/plain, text/markdown, */*");
                int status = conn.getResponseCode();
                if (status >= 200 && status < 300) {
                    try (
                        InputStream is = conn.getInputStream();
                        BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))
                    ) {
                        StringBuilder sb = new StringBuilder();
                        char[] buf = new char[4096];
                        int n;
                        int total = 0;
                        while ((n = reader.read(buf)) != -1 && total < 2_000_000) {
                            sb.append(buf, 0, n);
                            total += n;
                        }
                        JSObject ret = new JSObject();
                        ret.put("ok", true);
                        ret.put("status", status);
                        ret.put("text", sb.toString());
                        call.resolve(ret);
                    }
                } else {
                    JSObject ret = new JSObject();
                    ret.put("ok", false);
                    ret.put("status", status);
                    call.resolve(ret);
                }
            } catch (Exception ex) {
                JSObject ret = new JSObject();
                ret.put("ok", false);
                ret.put("error", ex.getMessage() != null ? ex.getMessage() : "Network error");
                call.resolve(ret);
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    @PluginMethod
    public void setSystemBarStyle(PluginCall call) {
        boolean isDark = Boolean.TRUE.equals(call.getBoolean("isDark", true));
        String bg = call.getString("backgroundColor", isDark ? "#0B0D10" : "#FFFFFF");

        getBridge().executeOnMainThread(() -> {
            Activity activity = getActivity();
            if (activity != null) {
                Window window = activity.getWindow();
                WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
                controller.setAppearanceLightStatusBars(!isDark);
                controller.setAppearanceLightNavigationBars(!isDark);
                try {
                    window.getDecorView().setBackgroundColor(Color.parseColor(bg));
                } catch (IllegalArgumentException ignored) {
                    // ignore invalid hex
                }
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void saveFile(PluginCall call) {
        String base64 = call.getString("base64");
        String rawName = call.getString("fileName", "export.txt");
        String mimeType = call.getString("mimeType", "application/octet-stream");
        boolean share = Boolean.TRUE.equals(call.getBoolean("share", false));

        if (base64 == null) {
            call.reject("Missing base64 file content");
            return;
        }

        String safeName = rawName.replaceAll("[\\\\\\\\/:*?\\"<>|]", "_").trim();
        if (safeName.isEmpty()) safeName = "foliomd-export.txt";

        try {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            String savedPath;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/FolioMD");
                values.put(MediaStore.Downloads.IS_PENDING, 1);

                ContentResolver resolver = getContext().getContentResolver();
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    call.reject("Unable to create download entry");
                    return;
                }
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out != null) out.write(bytes);
                }
                values.clear();
                values.put(MediaStore.Downloads.IS_PENDING, 0);
                resolver.update(uri, values, null, null);
                savedPath = "Downloads/FolioMD/" + safeName;
            } else {
                File dir = new File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                    "FolioMD"
                );
                if (!dir.exists() && !dir.mkdirs()) {
                    dir = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                }
                File outFile = new File(dir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                }
                savedPath = outFile.getAbsolutePath();
            }

            if (share) {
                File shareDir = new File(getContext().getCacheDir(), "shared");
                if (!shareDir.exists()) shareDir.mkdirs();
                File shareFile = new File(shareDir, safeName);
                try (FileOutputStream fos = new FileOutputStream(shareFile)) {
                    fos.write(bytes);
                }
                Uri contentUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    shareFile
                );
                Intent shareIntent = new Intent(Intent.ACTION_SEND);
                shareIntent.setType(mimeType);
                shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getActivity().startActivity(Intent.createChooser(shareIntent, "Share " + safeName));
            }

            JSObject ret = new JSObject();
            ret.put("saved", true);
            ret.put("path", savedPath);
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Failed to save file: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void printHtml(PluginCall call) {
        String html = call.getString("html");
        String title = call.getString("title", "${appName} Document");
        if (html == null || html.isEmpty()) {
            call.reject("Missing HTML document");
            return;
        }

        getBridge().executeOnMainThread(() -> {
            Activity activity = getActivity();
            if (activity == null) {
                call.reject("Activity unavailable");
                return;
            }
            WebView webView = new WebView(activity);
            webView.getSettings().setJavaScriptEnabled(false);
            webView.getSettings().setAllowFileAccess(false);
            webView.setWebViewClient(
                new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        return false;
                    }

                    @Override
                    public void onPageFinished(WebView view, String url) {
                        PrintManager printManager = (PrintManager) activity.getSystemService(Context.PRINT_SERVICE);
                        if (printManager != null) {
                            printManager.print(
                                title,
                                view.createPrintDocumentAdapter(title),
                                new PrintAttributes.Builder().build()
                            );
                        }
                        activePrintWebView = null;
                    }
                }
            );
            activePrintWebView = webView;
            webView.loadDataWithBaseURL("https://localhost/", html, "text/html", "UTF-8", null);

            JSObject ret = new JSObject();
            ret.put("started", true);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void openExternalUrl(PluginCall call) {
        String url = call.getString("url", "").trim();
        if (
            !(url.startsWith("https://") ||
                url.startsWith("http://") ||
                url.startsWith("mailto:") ||
                url.startsWith("tel:"))
        ) {
            call.reject("Blocked unsupported URL scheme");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception ex) {
            call.reject("Unable to open link: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void copyText(PluginCall call) {
        String text = call.getString("text", "");
        ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
        boolean copied = false;
        if (cm != null) {
            cm.setPrimaryClip(ClipData.newPlainText("${appName}", text));
            copied = true;
        }
        JSObject ret = new JSObject();
        ret.put("copied", copied);
        call.resolve(ret);
    }

    @PluginMethod
    public void consumePendingIntent(PluginCall call) {
        Activity activity = getActivity();
        JSObject ret = new JSObject();
        if (activity instanceof MainActivity) {
            ret.put("intent", ((MainActivity) activity).consumePendingIntentPayload());
        } else {
            ret.put("intent", JSObject.NULL);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void exitApp(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            Activity activity = getActivity();
            if (activity != null) {
                activity.moveTaskToBack(true);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            JSObject ret = new JSObject();
            ret.put("versionName", info.versionName != null ? info.versionName : "1.0.0");
            ret.put(
                "versionCode",
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? info.getLongVersionCode() : info.versionCode
            );
            ret.put("packageName", getContext().getPackageName());
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Unable to read package info", ex);
        }
    }
}
`;

// 3H. Write MainActivity.java (Registers FolioMDNativePlugin, EdgeToEdge, Hardware Back, Open-With/Share-To Intents)
const MAIN_ACTIVITY_JAVA = `package ${appId};

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.JSObject;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

public class MainActivity extends BridgeActivity {

    private JSObject pendingIntentPayload = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(FolioMDNativePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Android WebView rendering & caching optimizations
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView wv = getBridge().getWebView();
            wv.setOverScrollMode(View.OVER_SCROLL_NEVER);
            WebSettings ws = wv.getSettings();
            ws.setDomStorageEnabled(true);
            ws.setCacheMode(WebSettings.LOAD_DEFAULT);
        }

        // Route Android hardware & gesture Back press into the web app first
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    if (getBridge() != null && getBridge().getWebView() != null) {
                        getBridge()
                            .getWebView()
                            .evaluateJavascript("window.dispatchEvent(new CustomEvent('foliomd:back'));", null);
                    } else {
                        moveTaskToBack(true);
                    }
                }
            }
        );

        handleIncomingIntent(getIntent(), false);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent, true);
    }

    public JSObject consumePendingIntentPayload() {
        JSObject payload = pendingIntentPayload;
        pendingIntentPayload = null;
        return payload;
    }

    private void handleIncomingIntent(Intent intent, boolean dispatchImmediately) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        JSObject payload = null;

        if (Intent.ACTION_VIEW.equals(action) && intent.getData() != null) {
            Uri uri = intent.getData();
            if ("foliomd".equalsIgnoreCase(uri.getScheme())) {
                String route = uri.getHost() != null ? uri.getHost() : "editor";
                String rawPath = uri.getPath() != null ? uri.getPath().replaceFirst("^/", "") : "";
                payload = new JSObject();
                payload.put("type", "deeplink");
                payload.put("route", route);
                payload.put("param", Uri.decode(rawPath));
                payload.put("url", uri.toString());
            } else {
                String content = readTextFromUri(uri);
                if (content != null) {
                    payload = new JSObject();
                    payload.put("type", "file");
                    payload.put("fileName", resolveDisplayName(uri));
                    payload.put("mimeType", intent.getType() != null ? intent.getType() : "text/markdown");
                    payload.put("content", content);
                }
            }
        } else if (Intent.ACTION_SEND.equals(action)) {
            String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
            String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
            Uri streamUri = intent.getParcelableExtra(Intent.EXTRA_STREAM);

            if (streamUri != null) {
                String fileContent = readTextFromUri(streamUri);
                if (fileContent != null) {
                    payload = new JSObject();
                    payload.put("type", "file");
                    payload.put("fileName", resolveDisplayName(streamUri));
                    payload.put("mimeType", intent.getType() != null ? intent.getType() : "text/markdown");
                    payload.put("content", fileContent);
                }
            } else if (sharedText != null && !sharedText.trim().isEmpty()) {
                payload = new JSObject();
                payload.put("type", "share");
                payload.put("title", subject != null ? subject : "");
                payload.put("content", sharedText);
            }
        }

        if (payload == null) return;

        if (dispatchImmediately && getBridge() != null && getBridge().getWebView() != null) {
            final String js =
                "window.dispatchEvent(new CustomEvent('foliomd:intent', { detail: " + payload.toString() + " }));";
            runOnUiThread(() -> getBridge().getWebView().evaluateJavascript(js, null));
        } else {
            pendingIntentPayload = payload;
        }
    }

    private String resolveDisplayName(Uri uri) {
        String name = null;
        try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) name = cursor.getString(idx);
            }
        } catch (Exception ignored) {
            // fallback below
        }
        if (name == null || name.trim().isEmpty()) {
            String last = uri.getLastPathSegment();
            name = last != null && !last.trim().isEmpty() ? last : "Opened Note.md";
        }
        return name;
    }

    private String readTextFromUri(Uri uri) {
        try (InputStream is = getContentResolver().openInputStream(uri)) {
            if (is == null) return null;
            StringBuilder sb = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                char[] buf = new char[4096];
                int n;
                int total = 0;
                while ((n = reader.read(buf)) != -1 && total < 2_000_000) {
                    sb.append(buf, 0, n);
                    total += n;
                }
            }
            return sb.toString();
        } catch (Exception ignored) {
            return null;
        }
    }
}
`;

writeFileEnsureDir(path.join(javaPkgDir, 'FolioMDNativePlugin.java'), PLUGIN_JAVA);
writeFileEnsureDir(path.join(javaPkgDir, 'MainActivity.java'), MAIN_ACTIVITY_JAVA);

// 3H-2. Generate all 10 native Android home-screen widgets & 3-channel scheduled notification receiver
generateAndroidWidgetsAndNotifications({ resDir, javaPkgDir, appId, appName });

// 3I. Patch android/app/build.gradle dynamically with versionCode & versionName
const appGradlePath = path.join(androidDir, 'app', 'build.gradle');
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  gradle = gradle
    .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
    .replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`);
  fs.writeFileSync(appGradlePath, gradle);
  console.log(`✓ Patched android/app/build.gradle (versionName=${versionName}, versionCode=${versionCode})`);
}

console.log('✓ Android native configuration complete (icons, splash, permissions, intents & native bridge)');
