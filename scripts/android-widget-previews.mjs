import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Pure-Node zero-dependency PNG renderer for all 10 Android Widget Library preview images
 * (`res/drawable-nodpi/widget_preview_<id>.png`).
 * Renders crisp iOS 26/27 Liquid Glass cards so every Android launcher (HyperOS, MIUI, OneUI,
 * OxygenOS, Pixel, Nova) displays a rich, accurate preview in the Widget Picker.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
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
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Compact crisp 5x7 uppercase + digit + symbol bitmap font for clean preview card text
const FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '00100', '00100', '01000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '·': ['00000', '00000', '00000', '00100', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

class Canvas {
  constructor(width, height) {
    this.w = width;
    this.h = height;
    this.buf = Buffer.alloc(width * height * 4);
  }

  blendPixel(x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
    const idx = (y * this.w + x) * 4;
    const sa = a / 255;
    const da = this.buf[idx + 3] / 255;
    const outA = sa + da * (1 - sa);
    if (outA <= 0) return;
    this.buf[idx] = Math.round((r * sa + this.buf[idx] * da * (1 - sa)) / outA);
    this.buf[idx + 1] = Math.round((g * sa + this.buf[idx + 1] * da * (1 - sa)) / outA);
    this.buf[idx + 2] = Math.round((b * sa + this.buf[idx + 2] * da * (1 - sa)) / outA);
    this.buf[idx + 3] = Math.round(outA * 255);
  }

  sdfRoundRect(px, py, x, y, w, h, r) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const bx = w / 2 - r;
    const by = h / 2 - r;
    const dx = Math.abs(px - cx) - bx;
    const dy = Math.abs(py - cy) - by;
    const ox = Math.max(dx, 0);
    const oy = Math.max(dy, 0);
    return Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - r;
  }

  fillRoundRect(x, y, w, h, r, topColor, bottomColor = topColor, strokeColor = null, strokeW = 1.5) {
    const radius = Math.min(r, w / 2, h / 2);
    const x0 = Math.max(0, Math.floor(x - 2));
    const y0 = Math.max(0, Math.floor(y - 2));
    const x1 = Math.min(this.w - 1, Math.ceil(x + w + 2));
    const y1 = Math.min(this.h - 1, Math.ceil(y + h + 2));

    for (let py = y0; py <= y1; py++) {
      const t = Math.max(0, Math.min(1, (py - y) / Math.max(1, h)));
      const fr = Math.round(topColor[0] + (bottomColor[0] - topColor[0]) * t);
      const fg = Math.round(topColor[1] + (bottomColor[1] - topColor[1]) * t);
      const fb = Math.round(topColor[2] + (bottomColor[2] - topColor[2]) * t);
      const fa = Math.round(topColor[3] + (bottomColor[3] - topColor[3]) * t);

      for (let px = x0; px <= x1; px++) {
        const d = this.sdfRoundRect(px + 0.5, py + 0.5, x, y, w, h, radius);
        if (d < 1) {
          const cov = Math.max(0, Math.min(1, 0.5 - d));
          if (cov > 0) {
            this.blendPixel(px, py, fr, fg, fb, Math.round(fa * cov));
          }
          if (strokeColor && d > -strokeW - 0.8) {
            const innerCov = Math.max(0, Math.min(1, d + strokeW + 0.5));
            const sCov = Math.min(cov, innerCov);
            if (sCov > 0) {
              this.blendPixel(
                px,
                py,
                strokeColor[0],
                strokeColor[1],
                strokeColor[2],
                Math.round(strokeColor[3] * sCov)
              );
            }
          }
        }
      }
    }
  }

  fillCircle(cx, cy, r, color) {
    this.fillRoundRect(cx - r, cy - r, r * 2, r * 2, r, color, color);
  }

  measureText(text, scale = 2, letterGap = 1) {
    const str = String(text || '').toUpperCase();
    if (!str.length) return 0;
    return str.length * (5 * scale + letterGap * scale) - letterGap * scale;
  }

  drawText(text, x, y, scale, color, align = 'left') {
    const str = String(text || '').toUpperCase();
    const totalW = this.measureText(str, scale, 1);
    let cursorX = Math.round(
      align === 'center' ? x - totalW / 2 : align === 'right' ? x - totalW : x
    );
    const startY = Math.round(y);
    for (const ch of str) {
      const glyph = FONT_5X7[ch] || FONT_5X7[' '];
      for (let gy = 0; gy < 7; gy++) {
        const row = glyph[gy];
        for (let gx = 0; gx < 5; gx++) {
          if (row[gx] === '1') {
            for (let sy = 0; sy < scale; sy++) {
              for (let sx = 0; sx < scale; sx++) {
                this.blendPixel(
                  cursorX + gx * scale + sx,
                  startY + gy * scale + sy,
                  color[0],
                  color[1],
                  color[2],
                  color[3]
                );
              }
            }
          }
        }
      }
      cursorX += 6 * scale;
    }
  }

  toPng() {
    return encodePngRgba(this.w, this.h, this.buf);
  }
}

// iOS 27 Liquid Glass Preview Palette (Frosted luminous surface)
const GLASS_TOP = [248, 251, 255, 246];
const GLASS_BOT = [232, 240, 252, 242];
const GLASS_RIM = [255, 255, 255, 255];
const GLASS_OUTLINE = [15, 23, 42, 30];
const TILE_BG = [255, 255, 255, 205];
const TILE_RIM = [15, 23, 42, 26];
const ACCENT_TOP = [45, 118, 248, 255];
const ACCENT_BOT = [29, 78, 216, 255];
const ACCENT_RIM = [255, 255, 255, 90];
const SOFT_ACCENT = [29, 78, 216, 28];
const SOFT_GREEN = [22, 163, 74, 30];
const INK_DARK = [15, 23, 42, 255];
const INK_MED = [51, 65, 85, 255];
const INK_MUTED = [100, 116, 139, 255];
const INK_ACCENT = [29, 78, 216, 255];
const INK_GREEN = [21, 128, 61, 255];
const INK_AMBER = [180, 83, 9, 255];
const INK_WHITE = [255, 255, 255, 255];
const TRACK_BG = [15, 23, 42, 26];

function createGlassCard(w, h) {
  const c = new Canvas(w, h);
  const pad = 8;
  // Subtle ambient shadow
  c.fillRoundRect(pad, pad + 3, w - pad * 2, h - pad * 2, 34, [15, 23, 42, 24], [15, 23, 42, 16]);
  // Outer hairline outline
  c.fillRoundRect(pad, pad, w - pad * 2, h - pad * 2, 34, GLASS_TOP, GLASS_BOT, GLASS_OUTLINE, 1.5);
  // Inner top specular liquid-glass highlight rim
  c.fillRoundRect(pad + 1.5, pad + 1.5, w - pad * 2 - 3, h - pad * 2 - 3, 32, [0, 0, 0, 0], [0, 0, 0, 0], GLASS_RIM, 2);
  return c;
}

function renderWidgetPreview(widgetId) {
  if (widgetId === 'quick_capture') {
    const c = createGlassCard(560, 140);
    const pills = [
      { label: '+ NOTE', accent: true },
      { label: '+ TASK', accent: false },
      { label: 'AI CHAT', accent: false },
      { label: 'SEARCH', accent: false },
    ];
    const gap = 10;
    const startX = 24;
    const pillW = Math.floor((560 - startX * 2 - gap * 3) / 4);
    const pillH = 76;
    const py = 32;
    pills.forEach((p, idx) => {
      const px = startX + idx * (pillW + gap);
      if (p.accent) {
        c.fillRoundRect(px, py, pillW, pillH, 22, ACCENT_TOP, ACCENT_BOT, ACCENT_RIM, 1.5);
        c.drawText(p.label, px + pillW / 2, py + 31, 2, INK_WHITE, 'center');
      } else {
        c.fillRoundRect(px, py, pillW, pillH, 22, TILE_BG, TILE_BG, TILE_RIM, 1.2);
        c.drawText(p.label, px + pillW / 2, py + 31, 2, INK_DARK, 'center');
      }
    });
    return c.toPng();
  }

  if (widgetId === 'vault_stats') {
    const c = createGlassCard(560, 140);
    const stats = [
      { val: '12', lbl: 'NOTES', col: INK_DARK },
      { val: '4.8K', lbl: 'WORDS', col: INK_ACCENT },
      { val: '18', lbl: 'TAGS', col: INK_GREEN },
      { val: '5', lbl: 'TASKS', col: INK_AMBER },
    ];
    const gap = 10;
    const startX = 24;
    const tileW = Math.floor((560 - startX * 2 - gap * 3) / 4);
    stats.forEach((s, idx) => {
      const tx = startX + idx * (tileW + gap);
      c.fillRoundRect(tx, 26, tileW, 88, 20, TILE_BG, TILE_BG, TILE_RIM, 1.2);
      c.drawText(s.val, tx + tileW / 2, 46, 3, s.col, 'center');
      c.drawText(s.lbl, tx + tileW / 2, 84, 2, INK_MUTED, 'center');
    });
    return c.toPng();
  }

  if (widgetId === 'study_hub') {
    const c = createGlassCard(560, 140);
    const items = [
      { label: 'NOTES', accent: true },
      { label: 'TABLES', accent: false },
      { label: 'GRAPH', accent: false },
      { label: 'STUDY', accent: false },
    ];
    const gap = 10;
    const startX = 24;
    const tileW = Math.floor((560 - startX * 2 - gap * 3) / 4);
    items.forEach((it, idx) => {
      const tx = startX + idx * (tileW + gap);
      if (it.accent) {
        c.fillRoundRect(tx, 32, tileW, 76, 22, ACCENT_TOP, ACCENT_BOT, ACCENT_RIM, 1.5);
        c.drawText(it.label, tx + tileW / 2, 63, 2, INK_WHITE, 'center');
      } else {
        c.fillRoundRect(tx, 32, tileW, 76, 22, TILE_BG, TILE_BG, TILE_RIM, 1.2);
        c.drawText(it.label, tx + tileW / 2, 63, 2, INK_DARK, 'center');
      }
    });
    return c.toPng();
  }

  if (widgetId === 'pomodoro') {
    const c = createGlassCard(300, 300);
    c.fillCircle(38, 42, 7, ACCENT_TOP);
    c.drawText('FOCUS', 54, 35, 2, INK_MUTED, 'left');
    c.fillRoundRect(188, 28, 84, 28, 14, SOFT_ACCENT, SOFT_ACCENT);
    c.drawText('READY', 230, 35, 2, INK_ACCENT, 'center');
    c.drawText('25:00', 150, 96, 6, INK_DARK, 'center');
    c.drawText('50M · 2 SESSIONS', 150, 162, 2, INK_MUTED, 'center');
    c.fillRoundRect(28, 210, 244, 56, 28, ACCENT_TOP, ACCENT_BOT, ACCENT_RIM, 1.5);
    c.drawText('START 25M', 150, 231, 2, INK_WHITE, 'center');
    return c.toPng();
  }

  if (widgetId === 'pedometer') {
    const c = createGlassCard(300, 300);
    c.fillCircle(38, 42, 7, [22, 163, 74, 255]);
    c.drawText('STEPS', 54, 35, 2, INK_MUTED, 'left');
    c.fillRoundRect(202, 28, 70, 28, 14, SOFT_GREEN, SOFT_GREEN);
    c.drawText('68%', 237, 35, 2, INK_GREEN, 'center');
    c.drawText('5,420', 150, 96, 6, INK_DARK, 'center');
    c.drawText('OF 8,000 GOAL', 150, 158, 2, INK_MUTED, 'center');
    c.fillRoundRect(30, 198, 240, 16, 8, TRACK_BG, TRACK_BG);
    c.fillRoundRect(30, 198, 164, 16, 8, ACCENT_TOP, ACCENT_BOT);
    c.drawText('4.1 KM · 216 KCAL', 150, 238, 2, INK_MED, 'center');
    return c.toPng();
  }

  if (widgetId === 'gpa') {
    const c = createGlassCard(300, 300);
    c.fillCircle(38, 42, 7, ACCENT_TOP);
    c.drawText('GPA', 54, 35, 2, INK_MUTED, 'left');
    c.fillRoundRect(194, 28, 78, 28, 14, SOFT_ACCENT, SOFT_ACCENT);
    c.drawText('/ 4.0', 233, 35, 2, INK_ACCENT, 'center');
    c.drawText('3.85', 150, 96, 6, INK_ACCENT, 'center');
    c.fillRoundRect(30, 178, 240, 14, 7, TRACK_BG, TRACK_BG);
    c.fillRoundRect(30, 178, 224, 14, 7, ACCENT_TOP, ACCENT_BOT);
    c.drawText('5 COURSES · 16 CR', 150, 224, 2, INK_MED, 'center');
    return c.toPng();
  }

  if (widgetId === 'recent_notes') {
    const c = createGlassCard(560, 280);
    c.fillCircle(36, 40, 6, ACCENT_TOP);
    c.drawText('RECENT NOTES', 52, 33, 2, INK_DARK, 'left');
    c.fillRoundRect(436, 24, 98, 32, 16, ACCENT_TOP, ACCENT_BOT, ACCENT_RIM, 1.2);
    c.drawText('+ NEW', 485, 33, 2, INK_WHITE, 'center');
    const rows = [
      ['WELCOME TO FOLIOMD', '320W'],
      ['01 QUICK SETUP GUIDE', '410W'],
      ['02 MARKDOWN & MATH', '540W'],
    ];
    rows.forEach(([title, meta], i) => {
      const ry = 72 + i * 62;
      c.fillRoundRect(26, ry, 508, 52, 16, TILE_BG, TILE_BG, TILE_RIM, 1.2);
      c.drawText(title, 44, ry + 19, 2, INK_DARK, 'left');
      c.drawText(meta, 516, ry + 19, 2, INK_MUTED, 'right');
    });
    return c.toPng();
  }

  if (widgetId === 'deadlines') {
    const c = createGlassCard(560, 280);
    c.fillCircle(36, 40, 6, [234, 88, 12, 255]);
    c.drawText('TASKS & DEADLINES', 52, 33, 2, INK_DARK, 'left');
    c.fillRoundRect(436, 24, 98, 32, 16, ACCENT_TOP, ACCENT_BOT, ACCENT_RIM, 1.2);
    c.drawText('+ ADD', 485, 33, 2, INK_WHITE, 'center');
    const rows = [
      ['REVIEW LECTURE NOTES', 'TODAY'],
      ['FINISH LAB WRITEUP', 'DEC 10'],
      ['WEEKLY VAULT BACKUP', 'DEC 12'],
    ];
    rows.forEach(([title, due], i) => {
      const ry = 72 + i * 62;
      c.fillRoundRect(26, ry, 508, 52, 16, TILE_BG, TILE_BG, TILE_RIM, 1.2);
      c.drawText(title, 44, ry + 19, 2, INK_DARK, 'left');
      c.drawText(due, 516, ry + 19, 2, i === 0 ? INK_ACCENT : INK_MUTED, 'right');
    });
    return c.toPng();
  }

  if (widgetId === 'flashcard') {
    const c = createGlassCard(560, 280);
    c.fillCircle(36, 40, 6, ACCENT_TOP);
    c.drawText('DAILY FLASHCARD', 52, 33, 2, INK_ACCENT, 'left');
    c.fillRoundRect(422, 24, 112, 30, 15, SOFT_ACCENT, SOFT_ACCENT);
    c.drawText('8/12 DONE', 478, 32, 2, INK_ACCENT, 'center');
    c.fillRoundRect(26, 70, 508, 122, 20, TILE_BG, TILE_BG, TILE_RIM, 1.2);
    c.drawText('WHAT IS THE TIME COMPLEXITY', 280, 108, 2, INK_DARK, 'center');
    c.drawText('OF MERGE SORT IN WORST CASE', 280, 136, 2, INK_MED, 'center');
    c.fillRoundRect(26, 206, 508, 48, 24, ACCENT_TOP, ACCENT_BOT, ACCENT_RIM, 1.5);
    c.drawText('REVIEW FLASHCARDS', 280, 223, 2, INK_WHITE, 'center');
    return c.toPng();
  }

  // pinned_note
  const c = createGlassCard(560, 280);
  c.fillRoundRect(26, 24, 116, 30, 15, SOFT_ACCENT, SOFT_ACCENT);
  c.drawText('PINNED', 84, 32, 2, INK_ACCENT, 'center');
  c.drawText('OPEN', 532, 32, 2, INK_MUTED, 'right');
  c.drawText('WELCOME TO FOLIOMD', 28, 72, 3, INK_DARK, 'left');
  c.fillRoundRect(26, 112, 508, 140, 20, TILE_BG, TILE_BG, TILE_RIM, 1.2);
  c.drawText('YOUR OFFLINE MARKDOWN STUDIO', 44, 138, 2, INK_MED, 'left');
  c.drawText('WITH KATEX, MERMAID, NOTION', 44, 168, 2, INK_MED, 'left');
  c.drawText('TABLES & 10 HOME WIDGETS.', 44, 198, 2, INK_MUTED, 'left');
  return c.toPng();
}

export function generateWidgetPreviewImages(resDir, widgetSpecs) {
  const outDir = path.join(resDir, 'drawable-nodpi');
  fs.mkdirSync(outDir, { recursive: true });
  for (const w of widgetSpecs) {
    fs.writeFileSync(path.join(outDir, `widget_preview_${w.id}.png`), renderWidgetPreview(w.id));
  }
}
