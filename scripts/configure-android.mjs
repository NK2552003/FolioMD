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
  if (!versionName) versionName = '1.3.0';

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
  const required = ['pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'apple-touch-icon.png', 'notification-badge.png'];
  const allPresent = required.every((f) => fs.existsSync(path.join(pubDir, f)));
  if (allPresent) {
    console.log('✓ Preserved curated FolioMD brand icons in public/');
    return;
  }
  writeFileEnsureDir(path.join(pubDir, 'pwa-192x192.png'), renderFolioIconPng(192, 'full'));
  writeFileEnsureDir(path.join(pubDir, 'pwa-512x512.png'), renderFolioIconPng(512, 'full'));
  writeFileEnsureDir(path.join(pubDir, 'pwa-maskable-512x512.png'), renderFolioIconPng(512, 'maskable'));
  writeFileEnsureDir(path.join(pubDir, 'apple-touch-icon.png'), renderFolioIconPng(180, 'maskable'));
  writeFileEnsureDir(path.join(pubDir, 'notification-badge.png'), renderFolioIconPng(96, 'monochrome'));
  console.log('✓ Generated fallback PWA, Apple Touch & monochrome notification badge icons in public/');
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

// 3B. Write FolioMD Brand Adaptive Icon Layers, Monochrome Icon, Status-Bar Glyph & Full-Screen Splash Drawables
const brandResDir = path.join(ROOT, 'app', 'src', 'main', 'res');
function copyIfExists(srcPath, destPath) {
  if (fs.existsSync(srcPath)) {
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(srcPath, destPath);
    return true;
  }
  return false;
}

const ICON_BACKGROUND_XML = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item>
        <shape android:shape="rectangle">
            <gradient
                android:angle="270"
                android:centerColor="#0A1226"
                android:endColor="#15358E"
                android:startColor="#0B0D10"
                android:type="linear" />
        </shape>
    </item>
    <item>
        <shape android:shape="rectangle">
            <gradient
                android:centerX="0.5"
                android:centerY="0.92"
                android:endColor="#000B0D10"
                android:gradientRadius="70%p"
                android:startColor="#883B82F6"
                android:type="radial" />
        </shape>
    </item>
</layer-list>
`;

const ADAPTIVE_FOREGROUND_XML = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item
        android:width="108dp"
        android:height="108dp"
        android:drawable="@drawable/ic_launcher_foreground_art"
        android:gravity="center" />
</layer-list>
`;

const VECTOR_MONOCHROME = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#00000000"
        android:pathData="M34.5,72 C36,56 39,47 43,44 L54,60 L65,44 C69,47 72,56 73.5,72"
        android:strokeAlpha="0.45"
        android:strokeColor="#FFFFFF"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:strokeWidth="4.2" />
    <path
        android:fillColor="#00000000"
        android:pathData="M31.5,70 C30.8,52 32,41 34.8,37.5 C37.2,34.5 40.8,35.8 44,40.5 L54,55.5 L64,40.5 C67.2,35.8 70.8,34.5 73.2,37.5 C76,41 77.2,52 76.5,70"
        android:strokeColor="#FFFFFF"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:strokeWidth="7.6" />
</vector>
`;

const VECTOR_NOTIFICATION_ICON = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:tint="#FFFFFF"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:pathData="M4.2,18.2 C3.9,11.6 4.4,7.4 5.6,6.1 C6.6,5 8.1,5.5 9.3,7.3 L12,11.6 L14.7,7.3 C15.9,5.5 17.4,5 18.4,6.1 C19.6,7.4 20.1,11.6 19.8,18.2"
        android:strokeColor="#FFFFFFFF"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:strokeWidth="3.1" />
</vector>
`;

const ADAPTIVE_ICON_XML = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`;

const SPLASH_BACKGROUND_XML = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item>
        <shape android:shape="rectangle">
            <gradient
                android:angle="270"
                android:centerColor="#0A1226"
                android:endColor="#0F2666"
                android:startColor="#0B0D10"
                android:type="linear" />
        </shape>
    </item>
    <item>
        <shape android:shape="rectangle">
            <gradient
                android:centerX="0.5"
                android:centerY="0.96"
                android:endColor="#000B0D10"
                android:gradientRadius="78%p"
                android:startColor="#993B82F6"
                android:type="radial" />
        </shape>
    </item>
    <item>
        <shape android:shape="rectangle">
            <gradient
                android:centerX="0.5"
                android:centerY="0.44"
                android:endColor="#000B0D10"
                android:gradientRadius="42%p"
                android:startColor="#441D4ED8"
                android:type="radial" />
        </shape>
    </item>
</layer-list>
`;

// Clean up any stale mdpi layer-list foreground wrappers
for (const stale of [
  path.join(resDir, 'drawable', 'ic_launcher_foreground.xml'),
  path.join(resDir, 'drawable', 'ic_launcher_foreground_art.png'),
  path.join(resDir, 'drawable', 'ic_splash_logo.png'),
  path.join(resDir, 'drawable', 'splash_transparent_icon.xml'),
]) {
  if (fs.existsSync(stale)) fs.rmSync(stale, { force: true });
}

const splashLogoDest = path.join(resDir, 'drawable', 'folio_splash_logo.png');
if (
  !copyIfExists(path.join(brandResDir, 'drawable', 'folio_splash_logo.png'), splashLogoDest) &&
  !copyIfExists(path.join(ROOT, 'public', 'splash-logo.png'), splashLogoDest)
) {
  writeFileEnsureDir(splashLogoDest, renderFolioIconPng(512, 'full'));
}

writeFileEnsureDir(path.join(resDir, 'drawable', 'ic_launcher_background.xml'), ICON_BACKGROUND_XML);
writeFileEnsureDir(path.join(resDir, 'drawable', 'ic_launcher_monochrome.xml'), VECTOR_MONOCHROME);
writeFileEnsureDir(path.join(resDir, 'drawable', 'ic_stat_foliomd.xml'), VECTOR_NOTIFICATION_ICON);
writeFileEnsureDir(path.join(resDir, 'drawable', 'splash_background.xml'), SPLASH_BACKGROUND_XML);
writeFileEnsureDir(path.join(resDir, 'drawable', 'splash.xml'), SPLASH_BACKGROUND_XML);
writeFileEnsureDir(path.join(resDir, 'mipmap-anydpi-v26', 'ic_launcher.xml'), ADAPTIVE_ICON_XML);
writeFileEnsureDir(path.join(resDir, 'mipmap-anydpi-v26', 'ic_launcher_round.xml'), ADAPTIVE_ICON_XML);

// Copy Android 12+ Splash Screen center logo across xhdpi/xxhdpi/xxxhdpi buckets
for (const splashBucket of ['drawable-xhdpi', 'drawable-xxhdpi', 'drawable-xxxhdpi']) {
  const dest = path.join(resDir, splashBucket, 'ic_splash_logo.png');
  const fallbackSize = splashBucket === 'drawable-xxxhdpi' ? 1152 : splashBucket === 'drawable-xxhdpi' ? 864 : 576;
  if (!copyIfExists(path.join(brandResDir, splashBucket, 'ic_splash_logo.png'), dest)) {
    writeFileEnsureDir(dest, renderFolioIconPng(fallbackSize, 'foreground'));
  }
}

// 3C. Copy curated raster mipmap PNGs, density-exact adaptive foreground PNGs & monochrome status-bar PNGs across ALL Android density buckets
const MIPMAP_DENSITIES = [
  { bucket: 'mipmap-mdpi', drawableBucket: 'drawable-mdpi', launcher: 48, fg: 108, stat: 24 },
  { bucket: 'mipmap-hdpi', drawableBucket: 'drawable-hdpi', launcher: 72, fg: 162, stat: 36 },
  { bucket: 'mipmap-xhdpi', drawableBucket: 'drawable-xhdpi', launcher: 96, fg: 216, stat: 48 },
  { bucket: 'mipmap-xxhdpi', drawableBucket: 'drawable-xxhdpi', launcher: 144, fg: 324, stat: 72 },
  { bucket: 'mipmap-xxxhdpi', drawableBucket: 'drawable-xxxhdpi', launcher: 192, fg: 432, stat: 96 },
];

for (const { bucket, drawableBucket, launcher, fg, stat } of MIPMAP_DENSITIES) {
  const dir = path.join(resDir, bucket);
  for (const staleWebp of ['ic_launcher.webp', 'ic_launcher_round.webp']) {
    const p = path.join(dir, staleWebp);
    if (fs.existsSync(p)) fs.rmSync(p, { force: true });
  }
  if (!copyIfExists(path.join(brandResDir, bucket, 'ic_launcher.png'), path.join(dir, 'ic_launcher.png'))) {
    writeFileEnsureDir(path.join(dir, 'ic_launcher.png'), renderFolioIconPng(launcher, 'full'));
  }
  if (!copyIfExists(path.join(brandResDir, bucket, 'ic_launcher_round.png'), path.join(dir, 'ic_launcher_round.png'))) {
    writeFileEnsureDir(path.join(dir, 'ic_launcher_round.png'), renderFolioIconPng(launcher, 'round'));
  }
  if (
    !copyIfExists(
      path.join(brandResDir, drawableBucket, 'ic_launcher_foreground.png'),
      path.join(resDir, drawableBucket, 'ic_launcher_foreground.png')
    )
  ) {
    writeFileEnsureDir(
      path.join(resDir, drawableBucket, 'ic_launcher_foreground.png'),
      renderFolioIconPng(fg, 'foreground')
    );
  }
  if (
    !copyIfExists(
      path.join(brandResDir, drawableBucket, 'ic_stat_foliomd.png'),
      path.join(resDir, drawableBucket, 'ic_stat_foliomd.png')
    )
  ) {
    writeFileEnsureDir(path.join(resDir, drawableBucket, 'ic_stat_foliomd.png'), renderFolioIconPng(stat, 'monochrome'));
  }
}
console.log('✓ Installed FolioMD density-exact adaptive icons, monochrome icon, 24dp status-bar glyphs & unified splash icon');

// 3D. Write colors.xml, ic_launcher_background.xml, and styles.xml (Single Unified Android 12+ Splash Screen)
writeFileEnsureDir(
  path.join(resDir, 'values', 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0B0D10</color>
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
        <item name="windowSplashScreenAnimatedIcon">@drawable/ic_splash_logo</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`
);

// 3E. Write least-privilege AndroidManifest.xml (strictly minimal permissions, HTTPS-only network
//     security config, no backup data leakage, adjustResize keyboard handling, Open-With & Share-To)
const MANIFEST_XML = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Network & Offline State (optional remote Markdown fetch & embeds) -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <!-- Notifications (Android 13+ runtime permission) & Local Reminder Restoration -->
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />

    <!-- Optional Pedometer step counter (runtime-requested only when user enables Pedometer) -->
    <uses-permission android:name="android.permission.ACTIVITY_RECOGNITION" />

    <!-- Optional hardware features (keeps app installable on tablets & all devices) -->
    <uses-feature android:name="android.hardware.sensor.accelerometer" android:required="false" />
    <uses-feature android:name="android.hardware.sensor.stepcounter" android:required="false" />

    <application
        android:allowBackup="false"
        android:usesCleartextTraffic="false"
        android:networkSecurityConfig="@xml/network_security_config"
        android:hardwareAccelerated="true"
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

// 3E-2. Write HTTPS-only Network Security Config (blocks cleartext HTTP traffic at OS level)
writeFileEnsureDir(
  path.join(resDir, 'xml', 'network_security_config.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
`
);

// 3F. Restrict file_paths.xml strictly to the dedicated cache/shared/ export directory
writeFileEnsureDir(
  path.join(resDir, 'xml', 'file_paths.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <cache-path name="shared_exports" path="shared/" />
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
import java.net.InetAddress;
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
        // Scoped internal storage & MediaStore.Downloads require zero dangerous storage permissions
        return "granted";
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
        // Scoped app storage & MediaStore.Downloads work without dangerous storage permissions
        JSObject ret = new JSObject();
        ret.put("status", "granted");
        call.resolve(ret);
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

    private static boolean isBlockedRemoteHost(String host) {
        if (host == null || host.trim().isEmpty()) return true;
        String lower = host.trim().toLowerCase();
        if (
            "localhost".equals(lower) ||
            lower.endsWith(".localhost") ||
            lower.endsWith(".local") ||
            lower.endsWith(".internal")
        ) {
            return true;
        }
        try {
            InetAddress[] addrs = InetAddress.getAllByName(lower);
            if (addrs == null || addrs.length == 0) return true;
            for (InetAddress addr : addrs) {
                if (
                    addr.isAnyLocalAddress() ||
                    addr.isLoopbackAddress() ||
                    addr.isLinkLocalAddress() ||
                    addr.isSiteLocalAddress() ||
                    addr.isMulticastAddress()
                ) {
                    return true;
                }
                byte[] b = addr.getAddress();
                if (b != null && b.length == 4) {
                    int b0 = b[0] & 0xFF;
                    int b1 = b[1] & 0xFF;
                    // Block 0.0.0.0/8, 100.64.0.0/10 (CGNAT), 169.254.0.0/16 (link-local/metadata)
                    if (b0 == 0 || (b0 == 100 && b1 >= 64 && b1 <= 127) || (b0 == 169 && b1 == 254)) {
                        return true;
                    }
                } else if (b != null && b.length == 16) {
                    int b0 = b[0] & 0xFF;
                    // Block IPv6 unique local fc00::/7
                    if ((b0 & 0xFE) == 0xFC) return true;
                }
            }
            return false;
        } catch (Exception ex) {
            return true;
        }
    }

    @PluginMethod
    public void fetchTextUrl(PluginCall call) {
        String urlStr = call.getString("url", "").trim();
        if (!urlStr.startsWith("https://")) {
            call.reject("Only secure https:// URLs are permitted");
            return;
        }
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                String currentUrl = urlStr;
                int status = -1;
                for (int hop = 0; hop <= 3; hop++) {
                    URL url = new URL(currentUrl);
                    if (!"https".equalsIgnoreCase(url.getProtocol()) || isBlockedRemoteHost(url.getHost())) {
                        JSObject blocked = new JSObject();
                        blocked.put("ok", false);
                        blocked.put("error", "Blocked unsafe or private network URL");
                        call.resolve(blocked);
                        return;
                    }
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(10000);
                    conn.setReadTimeout(12000);
                    conn.setRequestProperty("User-Agent", "${appName}/Android");
                    conn.setRequestProperty("Accept", "text/plain, text/markdown, */*");
                    status = conn.getResponseCode();
                    if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                        String location = conn.getHeaderField("Location");
                        conn.disconnect();
                        conn = null;
                        if (location == null || location.trim().isEmpty() || hop == 3) {
                            JSObject redirErr = new JSObject();
                            redirErr.put("ok", false);
                            redirErr.put("error", "Too many or invalid redirects");
                            call.resolve(redirErr);
                            return;
                        }
                        currentUrl = new URL(url, location.trim()).toString();
                        continue;
                    }
                    break;
                }
                if (conn != null && status >= 200 && status < 300) {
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

        String safeName = rawName
            .replaceAll("[\\\\x00-\\\\x1f\\\\x7f\\\\\\\\/:*?\\"<>|]", "_")
            .replaceAll("\\\\.+", ".")
            .replaceAll("^\\\\.+", "")
            .trim();
        if (safeName.length() > 120) safeName = safeName.substring(0, 120);
        if (safeName.isEmpty() || ".".equals(safeName) || "..".equals(safeName)) {
            safeName = "foliomd-export.txt";
        }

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
                // App-scoped external downloads directory requires zero storage permissions on Android 9 and below
                File dir = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir == null) dir = new File(getContext().getFilesDir(), "exports");
                if (!dir.exists()) dir.mkdirs();
                File outFile = new File(dir, safeName);
                String dirCanon = dir.getCanonicalPath();
                if (!outFile.getCanonicalPath().startsWith(dirCanon + File.separator)) {
                    call.reject("Invalid export file path");
                    return;
                }
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                }
                savedPath = outFile.getAbsolutePath();
            }

            if (share) {
                File shareDir = new File(getContext().getCacheDir(), "shared");
                if (!shareDir.exists()) shareDir.mkdirs();
                // Clean up older temporary shared exports before writing a new one
                File[] existing = shareDir.listFiles();
                if (existing != null && existing.length > 5) {
                    for (File old : existing) {
                        old.delete();
                    }
                }
                File shareFile = new File(shareDir, safeName);
                String shareCanon = shareDir.getCanonicalPath();
                if (!shareFile.getCanonicalPath().startsWith(shareCanon + File.separator)) {
                    call.reject("Invalid share file path");
                    return;
                }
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
        String rawHtml = call.getString("html");
        String title = call.getString("title", "${appName} Document");
        if (rawHtml == null || rawHtml.isEmpty()) {
            call.reject("Missing HTML document");
            return;
        }
        // Defense-in-depth strip of active HTML tags before loading into offline print WebView
        final String safeHtml = rawHtml
            .replaceAll("(?is)<script[^>]*>.*?</script>", "")
            .replaceAll("(?is)<(iframe|object|embed|applet|base)[^>]*>.*?</\\\\1>", "")
            .replaceAll("(?is)<(script|iframe|object|embed|applet|base)[^>]*/>", "");

        getBridge().executeOnMainThread(() -> {
            Activity activity = getActivity();
            if (activity == null) {
                call.reject("Activity unavailable");
                return;
            }
            WebView webView = new WebView(activity);
            webView.getSettings().setJavaScriptEnabled(false);
            webView.getSettings().setAllowFileAccess(false);
            webView.getSettings().setAllowContentAccess(false);
            webView.getSettings().setBlockNetworkLoads(true);
            webView.getSettings().setGeolocationEnabled(false);
            webView.setWebViewClient(
                new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        return true;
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
            webView.loadDataWithBaseURL("https://localhost/", safeHtml, "text/html", "UTF-8", null);

            JSObject ret = new JSObject();
            ret.put("started", true);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void openExternalUrl(PluginCall call) {
        String url = call.getString("url", "").replaceAll("[\\\\x00-\\\\x1f\\\\x7f]", "").trim();
        Uri parsed = Uri.parse(url);
        String scheme = parsed.getScheme() != null ? parsed.getScheme().toLowerCase() : "";
        boolean validScheme =
            "https".equals(scheme) ||
            "http".equals(scheme) ||
            "mailto".equals(scheme) ||
            "tel".equals(scheme);
        boolean validHost =
            !("https".equals(scheme) || "http".equals(scheme)) ||
            (parsed.getHost() != null && !parsed.getHost().trim().isEmpty());
        if (!validScheme || !validHost) {
            call.reject("Blocked unsupported URL scheme");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, parsed);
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
            ret.put("versionName", info.versionName != null ? info.versionName : "1.3.0");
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

// 3H. Write MainActivity.java (Registers FolioMDNativePlugin, EdgeToEdge, Hardened WebView, Safe Intents)
const MAIN_ACTIVITY_JAVA = `package ${appId};

import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.JSObject;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private JSObject pendingIntentPayload = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(FolioMDNativePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Hardened Android WebView settings (blocks file/content URI access, mixed content, geolocation)
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView wv = getBridge().getWebView();
            wv.setOverScrollMode(View.OVER_SCROLL_NEVER);
            WebSettings ws = wv.getSettings();
            ws.setDomStorageEnabled(true);
            ws.setCacheMode(WebSettings.LOAD_DEFAULT);
            ws.setAllowFileAccess(false);
            ws.setAllowContentAccess(false);
            ws.setAllowFileAccessFromFileURLs(false);
            ws.setAllowUniversalAccessFromFileURLs(false);
            ws.setGeolocationEnabled(false);
            ws.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ws.setSafeBrowsingEnabled(true);
            }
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
                String rawRoute = uri.getHost() != null ? uri.getHost().toLowerCase() : "editor";
                String route = rawRoute.matches("^[a-z0-9_-]{1,40}$") ? rawRoute : "editor";
                String rawPath = uri.getPath() != null ? uri.getPath().replaceFirst("^/", "") : "";
                String decodedParam = Uri.decode(rawPath);
                if (decodedParam != null && decodedParam.length() > 256) {
                    decodedParam = decodedParam.substring(0, 256);
                }
                payload = new JSObject();
                payload.put("type", "deeplink");
                payload.put("route", route);
                payload.put("param", decodedParam != null ? decodedParam : "");
                payload.put("url", "foliomd://" + route);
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
                if (sharedText.length() > 2_000_000) {
                    sharedText = sharedText.substring(0, 2_000_000);
                }
                payload = new JSObject();
                payload.put("type", "share");
                payload.put("title", subject != null ? subject.substring(0, Math.min(subject.length(), 160)) : "");
                payload.put("content", sharedText);
            }
        }

        if (payload == null) return;

        if (dispatchImmediately && getBridge() != null && getBridge().getWebView() != null) {
            // Safely quote & escape line/paragraph separators before passing into evaluateJavascript
            final String quotedJson = JSONObject.quote(payload.toString())
                .replace("\\u2028", "\\\\u2028")
                .replace("\\u2029", "\\\\u2029");
            final String js =
                "try { window.dispatchEvent(new CustomEvent('foliomd:intent', { detail: JSON.parse(" +
                quotedJson +
                ") })); } catch (e) {}";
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
        name = name
            .replaceAll("[\\\\x00-\\\\x1f\\\\x7f\\\\\\\\/:*?\\"<>|]", "_")
            .replaceAll("\\\\.+", ".")
            .replaceAll("^\\\\.+", "")
            .trim();
        if (name.length() > 120) name = name.substring(0, 120);
        return name.isEmpty() ? "Opened Note.md" : name;
    }

    private String readTextFromUri(Uri uri) {
        // Strictly allow content:// URIs only — blocks malicious apps passing file:// paths into app private data
        if (uri == null || !"content".equalsIgnoreCase(uri.getScheme())) {
            return null;
        }
        String authority = uri.getAuthority();
        if (authority != null && authority.startsWith(getPackageName())) {
            return null;
        }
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

// 3I. Patch android/app/build.gradle dynamically with versionCode, versionName, and Release signing config
const appGradlePath = path.join(androidDir, 'app', 'build.gradle');
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  gradle = gradle
    .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
    .replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`);

  // Step 1: Patch buildTypes { release { ... } } BEFORE inserting signingConfigs so we never match signingConfigs.release
  if (!gradle.includes('debuggable false')) {
    gradle = gradle.replace(
      /(buildTypes\s*\{[\s\S]*?\brelease\s*\{)/,
      `$1
            debuggable false
            if (System.getenv("ANDROID_KEYSTORE_PATH") && file(System.getenv("ANDROID_KEYSTORE_PATH")).exists()) {
                signingConfig signingConfigs.release
            }`
    );
  }

  // Step 2: Insert signingConfigs { release { ... } } right before buildTypes { (zero `def` vars for Groovy 4 / Gradle 9.8+ safety)
  if (!gradle.includes('signingConfigs {')) {
    const signingBlock = `    signingConfigs {
        release {
            if (System.getenv("ANDROID_KEYSTORE_PATH") && file(System.getenv("ANDROID_KEYSTORE_PATH")).exists()) {
                storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD") ?: ""
                keyAlias System.getenv("ANDROID_KEY_ALIAS") ?: ""
                keyPassword System.getenv("ANDROID_KEY_PASSWORD") ?: ""
            }
        }
    }
    buildTypes {`;
    gradle = gradle.replace(/buildTypes\s*\{/, signingBlock);
  }

  fs.writeFileSync(appGradlePath, gradle);
  console.log(`✓ Patched android/app/build.gradle (versionName=${versionName}, versionCode=${versionCode}, release signing ready)`);
}

console.log('✓ Android native configuration complete (hardened manifest, HTTPS-only config, icons, widgets & native bridge)');
