import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_PATH = path.join(ROOT, 'profile', 'data', 'github.json');
const CARDS_DIR = path.join(ROOT, 'profile', 'cards');
const README_PATH = path.join(ROOT, 'README.md');

const FONT_400_PATH = path.join(
  ROOT,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const FONT_700_PATH = path.join(
  ROOT,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
);

// 5x7 uppercase pixel bitmap font
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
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
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function escXml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function shortHash(text) {
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 7);
}

function seededRand(seed) {
  let x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function hexLuminance(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function darkenHex(hex, factor) {
  const clean = hex.replace('#', '');
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function adjustColorForMode(hex, mode) {
  const clean = hex.startsWith('#') ? hex : `#${hex}`;
  const lum = hexLuminance(clean);
  if (mode === 'dark' && lum < 0.14) return '#E6F0FF';
  if (mode === 'light' && lum > 0.52) return darkenHex(clean, 0.72);
  return clean;
}

function formatDateShort(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[(m ?? 1) - 1]} ${d}, ${y}`;
}

function formatDateRange(start, end) {
  if (!start || !end) return '—';
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  if (start === end) return `${MONTHS[sm - 1]} ${sd}, ${sy}`;
  if (sy === ey) {
    return `${MONTHS[sm - 1]} ${sd} – ${MONTHS[em - 1]} ${ed}, ${ey}`;
  }
  return `${MONTHS[sm - 1]} ${sd}, ${sy} – ${MONTHS[em - 1]} ${ed}, ${ey}`;
}

function formatNumber(n) {
  return Number(n ?? 0).toLocaleString('en-US');
}

function buildSampleData(username) {
  const today = new Date();
  const weeks = [];
  const totalWeeks = 53;
  const start = new Date(today);
  start.setDate(start.getDate() - (totalWeeks * 7 - 1));
  start.setDate(start.getDate() - start.getDay());

  let total = 0;
  for (let w = 0; w < totalWeeks; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start);
      cur.setDate(start.getDate() + w * 7 + d);
      const iso = cur.toISOString().slice(0, 10);
      const isStreakBand = w >= 34 && w <= 36;
      const r = seededRand(w * 7 + d + 19);
      let count = 0;
      if (isStreakBand) {
        count = 2 + Math.floor(r * 7);
      } else if (r > 0.42) {
        count = 1 + Math.floor(((r - 0.42) / 0.58) * 8);
      }
      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 6 ? 3 : 4;
      total += count;
      days.push({ date: iso, count, level });
    }
    weeks.push(days);
  }

  const flat = weeks.flat();
  let longest = { count: 0, start: null, end: null };
  let rc = 0;
  let rs = null;
  for (const day of flat) {
    if (day.count > 0) {
      if (rc === 0) rs = day.date;
      rc++;
      if (rc >= longest.count) longest = { count: rc, start: rs, end: day.date };
    } else {
      rc = 0;
      rs = null;
    }
  }
  let current = { count: 0, start: null, end: null };
  let i = flat.length - 1;
  if (flat[i].count === 0 && i > 0 && flat[i - 1].count > 0) i--;
  if (flat[i].count > 0) {
    const end = flat[i].date;
    let s = end;
    let c = 0;
    while (i >= 0 && flat[i].count > 0) {
      s = flat[i].date;
      c++;
      i--;
    }
    current = { count: c, start: s, end };
  }

  return {
    isSample: true,
    username,
    stats: {
      commits: 412,
      prs: 28,
      issues: 16,
      stars: 47,
      repos: 14,
      followers: 24,
    },
    languages: [
      { name: 'TypeScript', color: '#3178C6', size: 54000, percent: 54.0 },
      { name: 'Python', color: '#3776AB', size: 28000, percent: 28.0 },
      { name: 'JavaScript', color: '#F1E05A', size: 10000, percent: 10.0 },
      { name: 'CSS', color: '#60A5FA', size: 5000, percent: 5.0 },
      { name: 'Shell', color: '#10B981', size: 3000, percent: 3.0 },
    ],
    calendar: {
      totalContributions: total,
      startDate: flat[0]?.date ?? null,
      endDate: flat[flat.length - 1]?.date ?? null,
      weeks,
      streaks: { current, longest },
    },
  };
}

async function loadGitHubData(username) {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...parsed, isSample: Boolean(parsed.isSample) };
  } catch {
    return buildSampleData(username);
  }
}

async function createFontCss(textUsed, font400Buf, font700Buf) {
  const uniqueChars = [...new Set(`${textUsed} 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.-·•()$:>/|%_`)].join('');
  // Actually subset strictly to characters used in this SVG plus basic space so each SVG stays tiny
  const strictChars = [...new Set(`${textUsed} `)].join('');
  const chars = strictChars.length > 1 ? strictChars : uniqueChars;

  const [sub400, sub700] = await Promise.all([
    subsetFont(font400Buf, chars, { targetFormat: 'woff2' }),
    subsetFont(font700Buf, chars, { targetFormat: 'woff2' }),
  ]);

  return `@font-face{font-family:'JetBrains Mono';font-weight:400;font-style:normal;src:url('data:font/woff2;base64,${sub400.toString('base64')}') format('woff2');}
@font-face{font-family:'JetBrains Mono';font-weight:700;font-style:normal;src:url('data:font/woff2;base64,${sub700.toString('base64')}') format('woff2');}`;
}

function wrapSvg({ width, height, fontCss, extraCss, body, title }) {
  const reducedMotion = `@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation:none !important;transition:none !important;opacity:1 !important;transform:none !important;stroke-dashoffset:0 !important;}}`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escXml(title)}">
<title>${escXml(title)}</title>
<style>
${fontCss}
text{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;}
${extraCss}
${reducedMotion}
</style>
${body}
</svg>
`;
}

function cardChrome({ width, height, palette, label, cmd, rightText, sampleBadge }) {
  const items = [];
  items.push(
    `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" fill="${palette.card}" stroke="${palette.border}" stroke-width="1.5"/>`
  );
  if (label) {
    items.push(`<circle cx="34" cy="34" r="4.5" fill="${palette.accent}"/>`);
    items.push(
      `<text x="48" y="39" fill="${palette.text}" font-size="14" font-weight="700">${escXml(label)}</text>`
    );
    if (cmd) {
      const cmdX = 56 + label.length * 9.2;
      items.push(
        `<text x="${cmdX.toFixed(1)}" y="39" fill="${palette.secondary}" font-size="13" font-weight="400">${escXml(cmd)}</text>`
      );
    }
    if (rightText) {
      items.push(
        `<text x="${width - 32}" y="39" text-anchor="end" fill="${palette.secondary}" font-size="13" font-weight="700">${escXml(rightText)}</text>`
      );
    }
    if (sampleBadge) {
      const badgeW = 98;
      const bx = width - 32 - badgeW;
      items.push(
        `<rect x="${bx}" y="22" width="${badgeW}" height="22" rx="6" fill="${palette.accentSoft}" stroke="${palette.border}" stroke-width="1"/>`
      );
      items.push(
        `<text x="${bx + badgeW / 2}" y="37" text-anchor="middle" fill="${palette.accent}" font-size="11" font-weight="700">Sample data</text>`
      );
    }
    items.push(
      `<line x1="28" y1="56" x2="${width - 28}" y2="56" stroke="${palette.border}" stroke-width="1"/>`
    );
  }
  return items.join('\n');
}

async function extractAvatarGrid(avatarPath, crop = {}) {
  const fullPath = path.join(ROOT, avatarPath);
  const meta = await sharp(fullPath).metadata();
  const w = meta.width ?? 400;
  const h = meta.height ?? 400;
  const baseSide = Math.min(w, h);
  const zoom = Math.max(1, crop.zoom ?? 1.12);
  const side = Math.round(baseSide / zoom);
  const offsetX = crop.offsetX ?? 0;
  const offsetY = crop.offsetY ?? 0;

  let left = Math.round((w - side) / 2 + offsetX * baseSide);
  let top = Math.round((h - side) / 2 + offsetY * baseSide);
  left = Math.max(0, Math.min(w - side, left));
  top = Math.max(0, Math.min(h - side, top));

  const { data } = await sharp(fullPath)
    .extract({ left, top, width: side, height: side })
    .resize(40, 40, { kernel: 'lanczos3' })
    .greyscale()
    .normalise({ lower: 3, upper: 97 })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Return 40x40 array of normalized luminance 0..1
  const grid = [];
  for (let y = 0; y < 40; y++) {
    const row = [];
    for (let x = 0; x < 40; x++) {
      row.push(data[y * 40 + x] / 255);
    }
    grid.push(row);
  }
  return grid;
}

// 1. HEADER CARD (1280x420)
async function renderHeaderCard(config, mode, avatarGrid, fonts) {
  const width = 1280;
  const height = 420;
  const palette = config.theme[mode];
  const name = (config.headerName || config.username).toUpperCase().slice(0, 8);

  const locationLine = config.website
    ? `${config.location}  ·  ${config.website}`
    : config.location;

  const textUsed = `${config.role}${locationLine}${name}`;
  const fontCss = await createFontCss(textUsed, fonts.f400, fonts.f700);

  // Portrait 40x40 mosaic on left
  const pxStart = 42;
  const pyStart = 40;
  const cellPitch = 8.5;
  const cellSize = 7;
  const portraitRects = [];

  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const lum = avatarGrid[r][c];
      // Apply subtle S-curve for stronger facial features & eyes
      const boosted = Math.max(0, Math.min(1, (lum - 0.06) / 0.88));
      // Flip luminance between light and dark so portrait always reads clearly as a face
      let shadeIdx;
      if (mode === 'dark') {
        // Bright face/eyes -> bright blue (5..6), dark hair/bg -> dark/empty (0..1)
        const curved = boosted ** 0.92;
        shadeIdx = Math.min(6, Math.max(0, Math.round(curved * 6)));
      } else {
        // Dark hair/eyes/outlines -> deep navy (5..6), light skin -> soft pale blue (1..2), brightest -> empty (0)
        const inv = 1 - boosted;
        const curved = inv ** 0.95;
        shadeIdx = Math.min(6, Math.max(0, Math.round(curved * 6)));
      }
      // Keep outer-corner pixels subtle empty frame if very dark in dark mode
      const dx = (c - 19.5) / 20;
      const dy = (r - 19.5) / 20;
      const dist = Math.hypot(dx, dy);
      if (dist > 1.18) shadeIdx = 0;

      const wave = Math.floor(((r + c) / 78) * 24);
      const x = (pxStart + c * cellPitch).toFixed(1);
      const y = (pyStart + r * cellPitch).toFixed(1);
      portraitRects.push(
        `<rect class="pm w${wave}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="1.6" fill="${palette.portrait[shadeIdx]}"/>`
      );
    }
  }

  // Right side: 5x7 pixel font name on contribution square grid
  const glyphs = [...name].map((ch) => PIXEL_FONT[ch] ?? PIXEL_FONT[' ']);
  const textCols = glyphs.length * 5 + Math.max(0, glyphs.length - 1);
  const padCols = 2;
  const gridCols = textCols + padCols * 2;
  const gridRows = 11; // 2 top + 7 font + 2 bottom

  const areaX = 426;
  const areaW = 812;
  const pitch = Math.min(18, areaW / gridCols);
  const sq = +(pitch - 3.2).toFixed(1);
  const totalGridW = gridCols * pitch - 3.2;
  const startX = areaX + (areaW - totalGridW) / 2;
  const startY = 48;

  // Build bitmap map of lit name cells
  const nameSet = new Set();
  glyphs.forEach((glyph, gi) => {
    const colOffset = padCols + gi * 6;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] === '1') {
          nameSet.add(`${r + 2},${colOffset + c}`);
        }
      }
    }
  });

  const gridRects = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const x = (startX + c * pitch).toFixed(1);
      const y = (startY + r * pitch).toFixed(1);
      const isName = nameSet.has(`${r},${c}`);
      const rnd = seededRand(r * 97 + c * 31 + 7);
      const noiseLvl = rnd > 0.78 ? 2 : rnd > 0.45 ? 1 : 0;

      // Always draw base empty cell
      gridRects.push(
        `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${palette.squares[0]}"/>`
      );

      if (isName) {
        const colBucket = Math.min(23, Math.floor((c / gridCols) * 24));
        // Primary letter square (lights up left-to-right)
        gridRects.push(
          `<rect class="nm n${colBucket}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${palette.squares[3]}"/>`
        );
        // Sweep highlight overlay
        gridRects.push(
          `<rect class="sw s${colBucket}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${palette.squares[4]}"/>`
        );
      } else if (noiseLvl > 0) {
        const nb = Math.floor(rnd * 8);
        gridRects.push(
          `<rect class="bg b${nb}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${palette.squares[noiseLvl]}"/>`
        );
      }
    }
  }

  // Wave delay CSS
  const waveCss = [];
  for (let i = 0; i <= 24; i++) {
    const d = (i * 0.055).toFixed(2);
    waveCss.push(`.w${i}{animation-delay:${d}s;}`);
    const nd = (0.5 + i * 0.055).toFixed(2);
    waveCss.push(`.n${i}{animation-delay:${nd}s;}`);
    const sd = (1.6 + i * 0.045).toFixed(2);
    waveCss.push(`.s${i}{animation-delay:${sd}s;}`);
  }
  for (let i = 0; i < 8; i++) {
    waveCss.push(`.b${i}{animation-delay:${(i * 0.06).toFixed(2)}s;}`);
  }

  const textY = startY + gridRows * pitch + 52;
  const extraCss = `
.pm{transform-box:fill-box;transform-origin:center;animation:popMosaic 12s cubic-bezier(.22,1,.36,1) infinite both;}
.bg{animation:noiseFade 12s ease-in-out infinite both;}
.nm{transform-box:fill-box;transform-origin:center;animation:nameLight 12s cubic-bezier(.22,1,.36,1) infinite both;}
.sw{opacity:0;animation:lightSweep 12s ease-in-out infinite both;}
.meta{animation:metaFade 12s ease-out infinite both;}
${waveCss.join('\n')}
@keyframes popMosaic{
  0%{opacity:0;transform:scale(.25);}
  6%{opacity:1;transform:scale(1);}
  84%{opacity:1;transform:scale(1);}
  92%{opacity:0;transform:scale(.4);}
  100%{opacity:0;transform:scale(.25);}
}
@keyframes noiseFade{
  0%{opacity:.9;}
  11%{opacity:.85;}
  20%{opacity:.12;}
  84%{opacity:.12;}
  93%{opacity:.85;}
  100%{opacity:.9;}
}
@keyframes nameLight{
  0%,5%{opacity:0;transform:scale(.45);}
  12%{opacity:1;transform:scale(1);}
  84%{opacity:1;transform:scale(1);}
  91%{opacity:0;transform:scale(.5);}
  100%{opacity:0;transform:scale(.45);}
}
@keyframes lightSweep{
  0%,14%{opacity:0;}
  21%{opacity:.95;}
  30%{opacity:0;}
  55%{opacity:0;}
  62%{opacity:.7;}
  70%{opacity:0;}
  100%{opacity:0;}
}
@keyframes metaFade{
  0%,10%{opacity:0;transform:translateY(6px);}
  18%{opacity:1;transform:translateY(0);}
  85%{opacity:1;transform:translateY(0);}
  93%{opacity:0;transform:translateY(4px);}
  100%{opacity:0;transform:translateY(6px);}
}
`;

  const body = `
${cardChrome({ width, height, palette })}
<rect x="${pxStart - 8}" y="${pyStart - 8}" width="${(40 * cellPitch + 14.5).toFixed(1)}" height="${(40 * cellPitch + 14.5).toFixed(1)}" rx="12" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1"/>
<g>${portraitRects.join('')}</g>
<g>${gridRects.join('')}</g>
<g class="meta">
  <text x="${startX.toFixed(1)}" y="${textY.toFixed(1)}" fill="${palette.text}" font-size="22" font-weight="700">${escXml(config.role)}</text>
  <circle cx="${(startX + 6).toFixed(1)}" cy="${(textY + 32).toFixed(1)}" r="4.5" fill="${palette.accent}"/>
  <text x="${(startX + 19).toFixed(1)}" y="${(textY + 37).toFixed(1)}" fill="${palette.secondary}" font-size="16" font-weight="400">${escXml(config.location)}${config.website ? '  ·  ' : ''}${config.website ? `<tspan fill="${palette.accent}" font-weight="700">${escXml(config.website)}</tspan>` : ''}</text>
</g>
`;

  return wrapSvg({
    width,
    height,
    fontCss,
    extraCss,
    body,
    title: `${name} — ${config.role}`,
  });
}

// 2. ABOUT CARD (1280 wide, git log --graph)
async function renderAboutCard(config, mode, fonts) {
  const width = 1280;
  const commits = config.about ?? [];
  const rowH = 54;
  const topY = 92;
  const height = Math.max(240, topY + commits.length * rowH + 26);
  const palette = config.theme[mode];

  const enriched = commits.map((c, idx) => ({
    ...c,
    hash: shortHash(`${idx}:${c.message}:${c.date}`),
    isHead: idx === 0,
  }));

  const textUsed =
    `about git log --graph (HEAD -> main) ` +
    enriched.map((c) => `${c.hash}${c.message}${c.date}`).join('');
  const fontCss = await createFontCss(textUsed, fonts.f400, fonts.f700);

  const railX = 56;
  const lineStartY = topY + 6;
  const lineEndY = topY + Math.max(0, commits.length - 1) * rowH + 6;
  const lineLen = Math.max(10, lineEndY - lineStartY);

  const rowsSvg = enriched
    .map((c, idx) => {
      const cy = topY + idx * rowH + 6;
      const headTag = c.isHead
        ? `<tspan fill="${palette.accent}" font-weight="700"> (HEAD -&gt; main)</tspan>`
        : '';
      const msgX = c.isHead ? 156 : 156;
      return `
  <g class="row r${idx}">
    ${c.isHead ? `<circle cx="${railX}" cy="${cy}" r="9.5" fill="${palette.accentSoft}" stroke="${palette.accent}" stroke-width="1.5"/>` : ''}
    <circle cx="${railX}" cy="${cy}" r="4.5" fill="${palette.accent}"/>
    <text x="82" y="${cy + 5}" fill="${palette.accent}" font-size="14" font-weight="700">${c.hash}</text>
    <text x="${msgX}" y="${cy + 5}" fill="${palette.text}" font-size="15" font-weight="400">${headTag ? `${headTag}  ` : ''}${escXml(c.message)}</text>
    <text x="${width - 36}" y="${cy + 5}" text-anchor="end" fill="${palette.secondary}" font-size="13.5" font-weight="400">${escXml(c.date)}</text>
  </g>`;
    })
    .join('\n');

  const rowDelays = enriched
    .map((_, idx) => `.r${idx}{animation-delay:${(0.2 + idx * 0.28).toFixed(2)}s;}`)
    .join('\n');

  const extraCss = `
.rail{stroke-dasharray:${lineLen};stroke-dashoffset:0;animation:drawRail 12s cubic-bezier(.22,1,.36,1) infinite both;}
.row{animation:rowIn 12s cubic-bezier(.22,1,.36,1) infinite both;}
${rowDelays}
@keyframes drawRail{
  0%{stroke-dashoffset:${lineLen};opacity:.3;}
  16%{stroke-dashoffset:0;opacity:1;}
  86%{stroke-dashoffset:0;opacity:1;}
  94%{stroke-dashoffset:${lineLen};opacity:0;}
  100%{stroke-dashoffset:${lineLen};opacity:0;}
}
@keyframes rowIn{
  0%{opacity:0;transform:translateX(-10px);}
  8%{opacity:1;transform:translateX(0);}
  85%{opacity:1;transform:translateX(0);}
  93%{opacity:0;transform:translateX(6px);}
  100%{opacity:0;transform:translateX(-10px);}
}
`;

  const body = `
${cardChrome({ width, height, palette, label: 'about', cmd: 'git log --graph' })}
<line class="rail" x1="${railX}" y1="${lineStartY}" x2="${railX}" y2="${lineEndY}" stroke="${palette.accent}" stroke-width="2.5" stroke-linecap="round"/>
${rowsSvg}
`;

  return wrapSvg({
    width,
    height,
    fontCss,
    extraCss,
    body,
    title: 'About — git log',
  });
}

// Fallback minimal geometric line icon if simple-icons doesn't have an entry
function fallbackIconSvg(color) {
  return `<g stroke="${color}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9l6 6M15 9l-6 6"/></g>`;
}

// 3. STACK CARD (1280 wide, 8 tiles per row)
async function renderStackCard(config, mode, fonts) {
  const width = 1280;
  const tools = (config.stack ?? []).slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(tools.length / cols));
  const padX = 32;
  const gapX = 14;
  const gapY = 14;
  const tileW = (width - padX * 2 - gapX * (cols - 1)) / cols;
  const tileH = 118;
  const topY = 76;
  const height = topY + rows * tileH + (rows - 1) * gapY + 30;
  const palette = config.theme[mode];

  const textUsed = `stack ls ./stack | wc -l ${tools.length} ` + tools.map((t) => t.name).join('');
  const fontCss = await createFontCss(textUsed, fonts.f400, fonts.f700);

  const tilesSvg = tools
    .map((tool, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = padX + c * (tileW + gapX);
      const y = topY + r * (tileH + gapY);
      const iconObj = tool.icon ? simpleIcons[tool.icon] : null;
      const rawColor = iconObj?.hex ? `#${iconObj.hex}` : palette.accent;
      const iconColor = adjustColorForMode(rawColor, mode);

      const iconSize = 34;
      const ix = x + (tileW - iconSize) / 2;
      const iy = y + 24;

      const iconMarkup = iconObj
        ? `<svg x="${ix.toFixed(1)}" y="${iy.toFixed(1)}" width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24"><path d="${iconObj.path}" fill="${iconColor}"/></svg>`
        : `<svg x="${ix.toFixed(1)}" y="${iy.toFixed(1)}" width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24">${fallbackIconSvg(iconColor)}</svg>`;

      return `
  <g class="tile t${idx}">
    <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${tileW.toFixed(1)}" height="${tileH}" rx="12" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1"/>
    ${iconMarkup}
    <text x="${(x + tileW / 2).toFixed(1)}" y="${(y + 92).toFixed(1)}" text-anchor="middle" fill="${palette.text}" font-size="12.5" font-weight="700">${escXml(tool.name)}</text>
  </g>`;
    })
    .join('\n');

  const delays = tools
    .map((_, idx) => `.t${idx}{animation-delay:${(idx * 0.1).toFixed(2)}s;}`)
    .join('\n');

  const extraCss = `
.tile{transform-box:fill-box;transform-origin:center;animation:flipTile 12s cubic-bezier(.22,1,.36,1) infinite both;}
${delays}
@keyframes flipTile{
  0%{opacity:0;transform:scaleX(.08) scaleY(.92);}
  7%{opacity:1;transform:scaleX(1) scaleY(1);}
  84%{opacity:1;transform:scaleX(1) scaleY(1);}
  92%{opacity:0;transform:scaleX(.08) scaleY(.92);}
  100%{opacity:0;transform:scaleX(.08) scaleY(.92);}
}
`;

  const body = `
${cardChrome({
  width,
  height,
  palette,
  label: 'stack',
  cmd: 'ls ./stack | wc -l',
  rightText: String(tools.length),
})}
${tilesSvg}
`;

  return wrapSvg({
    width,
    height,
    fontCss,
    extraCss,
    body,
    title: 'Tech Stack',
  });
}

// 4. STATS CARD (half width 630x350)
async function renderStatsCard(config, data, mode, fonts) {
  const width = 630;
  const height = 350;
  const palette = config.theme[mode];
  const s = data.stats;

  const metrics = [
    { label: 'Commits', value: s.commits },
    { label: 'PRs', value: s.prs },
    { label: 'Issues', value: s.issues },
    { label: 'Stars', value: s.stars },
    { label: 'Repos', value: s.repos },
  ];

  const textUsed =
    `stats gh api graphql Sample data ` +
    metrics.map((m) => `${m.label}${formatNumber(m.value)}`).join('');
  const fontCss = await createFontCss(textUsed, fonts.f400, fonts.f700);

  const maxBlocks = 11;
  const blockW = 64;
  const blockH = 12;
  const blockGap = 4;
  const baseY = 286;
  const colSpacing = 110;
  const firstCenterX = 95;

  const towersSvg = [];
  const delayRules = [];
  let animCounter = 0;

  metrics.forEach((m, colIdx) => {
    const cx = firstCenterX + colIdx * colSpacing;
    const x = cx - blockW / 2;
    const count =
      m.value > 0
        ? Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(m.value + 1) * 3.4)))
        : 0;

    // Subtle track guide blocks (empty L0 slots)
    for (let b = 0; b < maxBlocks; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      towersSvg.push(
        `<rect x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3.5" fill="${palette.squares[0]}" opacity="0.45"/>`
      );
    }

    // Active dropped blocks
    for (let b = 0; b < count; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      const ratio = count <= 1 ? 1 : b / (count - 1);
      const sqIdx = Math.min(4, Math.max(1, 1 + Math.round(ratio * 3)));
      const cls = `sb${animCounter}`;
      const delay = (colIdx * 0.16 + b * 0.08).toFixed(2);
      delayRules.push(`.${cls}{animation-delay:${delay}s;}`);
      animCounter++;
      towersSvg.push(
        `<rect class="blk ${cls}" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3.5" fill="${palette.squares[sqIdx]}"/>`
      );
    }

    const numY = baseY - Math.max(1, count) * (blockH + blockGap) - 10;
    const valCls = `sv${colIdx}`;
    delayRules.push(`.${valCls}{animation-delay:${(colIdx * 0.16 + Math.max(1, count) * 0.08 + 0.1).toFixed(2)}s;}`);

    towersSvg.push(
      `<text class="val ${valCls}" x="${cx}" y="${numY}" text-anchor="middle" fill="${palette.text}" font-size="16" font-weight="700">${escXml(formatNumber(m.value))}</text>`
    );
    towersSvg.push(
      `<text x="${cx}" y="314" text-anchor="middle" fill="${palette.secondary}" font-size="12.5" font-weight="700">${escXml(m.label)}</text>`
    );
  });

  const extraCss = `
.blk{animation:dropBlock 12s cubic-bezier(.22,1,.36,1) infinite both;}
.val{animation:valPop 12s ease-out infinite both;}
${delayRules.join('\n')}
@keyframes dropBlock{
  0%{opacity:0;transform:translateY(-28px);}
  7%{opacity:1;transform:translateY(0);}
  85%{opacity:1;transform:translateY(0);}
  93%{opacity:0;transform:translateY(8px);}
  100%{opacity:0;transform:translateY(-28px);}
}
@keyframes valPop{
  0%{opacity:0;transform:translateY(-6px);}
  8%{opacity:1;transform:translateY(0);}
  85%{opacity:1;transform:translateY(0);}
  93%{opacity:0;transform:translateY(4px);}
  100%{opacity:0;transform:translateY(-6px);}
}
`;

  const body = `
${cardChrome({
  width,
  height,
  palette,
  label: 'stats',
  cmd: 'gh api graphql',
  sampleBadge: data.isSample,
})}
${towersSvg.join('\n')}
`;

  return wrapSvg({
    width,
    height,
    fontCss,
    extraCss,
    body,
    title: 'GitHub Stats',
  });
}

// 4B. 80x35 FINE-DETAIL MOONLIT RAINY HILLTOP & GENTLE 3D SWING MOSAIC (630x350)
async function renderRainySwingCard(config, mode, fonts) {
  const width = 630;
  const height = 350;
  const palette = config.theme[mode];
  const isDark = mode === 'dark';

  const label = 'night';
  const cmd = 'starry rain · hilltop swing';
  const fontCss = await createFontCss(`${label} ${cmd}`, fonts.f400, fonts.f700);

  // High-detail 80x35 rounded-square mosaic (matching the crisp 40x40 portrait density)
  const cols = 80;
  const rows = 35;
  const pitch = 7;
  const sq = 5.6;
  const x0 = 35;
  const y0 = 75;
  const sceneW = cols * pitch; // 560px
  const sceneH = rows * pitch; // 245px

  const grid = Array.from({ length: rows }, () => new Array(cols).fill(0));
  const cloudCells = [];
  const lakeShimmerCells = [];

  const lakeTopRow = 20;
  const lakeBotRow = 26;
  const moonCol = 14.5;
  const moonRow = 6.2;

  for (let r = 0; r < rows; r++) {
    // Organic rolling hilltop contour (higher on right under tree, dipping toward lake on left-center)
    for (let c = 0; c < cols; c++) {
      let val = 0;

      // 1. Soft atmospheric horizon sky glow right above distant mountains
      if (r >= 13 && r <= 19) {
        const horiz = (r - 12) / 7;
        const glow = Math.max(0, 1 - Math.abs(c - 24) / 38);
        if (horiz * (0.45 + 0.55 * glow) > 0.55) val = 1;
      }

      // Delicate wispy night clouds (kept sparse so stars shine freely)
      const inCloud1 = Math.hypot((c - 28) / 9.5, (r - 4.2) / 1.7) < 1;
      const inCloud2 = Math.hypot((c - 21) / 5.5, (r - 5.0) / 1.3) < 1;
      const inCloud3 = Math.hypot((c - 7) / 6.0, (r - 11.2) / 1.3) < 1;
      if (inCloud1 || inCloud2 || inCloud3) {
        val = Math.max(val, 1);
        cloudCells.push([r, c]);
      }

      // Finely sculpted crescent moon + layered radial moonlight halo (upper-left)
      const moonDist = Math.hypot(c - moonCol, r - moonRow);
      const cutDist = Math.hypot(c - (moonCol + 2.3), r - (moonRow - 0.9));
      if (moonDist < 8.5) {
        if (moonDist < 4.8) val = Math.max(val, 2);
        else if (moonDist < 7.5 && seededRand(r * 31 + c * 17) > 0.25) val = Math.max(val, 1);
      }
      if (moonDist <= 3.6 && cutDist > 3.05) {
        val = 'moon';
      }

      // 2. Two layered distant mountain ridges (rows 13..19)
      const farMtnTop =
        16.2 -
        2.6 * Math.exp(-(((c - 26) / 11) ** 2)) -
        2.2 * Math.exp(-(((c - 49) / 13) ** 2)) -
        1.5 * Math.exp(-(((c - 7) / 9) ** 2)) +
        Math.sin(c * 0.35) * 0.35;
      const nearMtnTop =
        18.2 -
        2.3 * Math.exp(-(((c - 12) / 12) ** 2)) -
        1.9 * Math.exp(-(((c - 39) / 10) ** 2)) -
        2.0 * Math.exp(-(((c - 64) / 14) ** 2)) +
        Math.cos(c * 0.42) * 0.3;

      if (val !== 'moon' && r <= 19) {
        if (r >= nearMtnTop) {
          val = isDark ? 2 : 3;
        } else if (r >= farMtnTop) {
          val = isDark ? 1 : 2;
        }
      }

      // Tiny distant shoreline village/cabin light pinpoints across the lake (row 19)
      if (r === 19 && (c === 19 || c === 23 || c === 33 || c === 35)) {
        val = 'distantLight';
      }

      // 3. Calm Moonlit Lake (rows 20..26) with shimmering moon reflection column
      if (r >= lakeTopRow && r <= lakeBotRow) {
        const depth = (r - lakeTopRow) / (lakeBotRow - lakeTopRow);
        const moonTrackHalfW = 2.4 + depth * 5.2;
        const dxMoon = Math.abs(c - (moonCol + 1.0));
        const wave = seededRand(r * 53 + c * 29 + 7);
        if (dxMoon <= moonTrackHalfW) {
          const core = 1 - dxMoon / moonTrackHalfW;
          if (core > 0.55 && (r + c) % 2 === 0) {
            val = isDark ? 5 : 4;
            lakeShimmerCells.push([r, c]);
          } else if (core > 0.25 && wave > 0.32) {
            val = isDark ? 3 : 3;
            lakeShimmerCells.push([r, c]);
          } else {
            val = isDark ? 2 : 2;
          }
        } else {
          val = wave > 0.78 ? (isDark ? 2 : 2) : isDark ? 1 : 1;
        }
      }

      // 4. Rolling Wet Grassy Hilltop Foreground (curved meadow sloping up toward the tree)
      const hillEdge =
        27.4 -
        3.2 * Math.exp(-(((c - 67) / 22) ** 2)) -
        1.6 * Math.exp(-(((c - 44) / 20) ** 2)) +
        1.4 * Math.exp(-(((c - 12) / 14) ** 2)) +
        Math.sin(c * 0.28) * 0.35;

      if (r >= hillEdge) {
        const belowEdge = r - hillEdge;
        const grassTex = seededRand(r * 67 + c * 41 + 13);
        // Subtle moonlight rim on top crest of the hilltop grass
        if (belowEdge < 1.1) {
          val = isDark ? (c < 52 ? 3 : 2) : 4;
        } else if (belowEdge < 3.0) {
          val = isDark ? (grassTex > 0.72 ? 2 : 1) : grassTex > 0.65 ? 3 : 2;
        } else {
          // Deeper foreground meadow + wet stepping stones / puddle glints
          val = isDark ? (grassTex > 0.8 ? 2 : 1) : grassTex > 0.72 ? 3 : 2;
        }
        // Wet rain puddle reflecting moonlight on the foreground hilltop path (center-left)
        const inPuddle1 = Math.hypot((c - 22) / 7.2, (r - 31.2) / 1.5) < 1;
        const inPuddle2 = Math.hypot((c - 44) / 6.5, (r - 32.0) / 1.4) < 1;
        if (inPuddle1 || inPuddle2) {
          val = isDark ? (grassTex > 0.45 ? 3 : 2) : grassTex > 0.45 ? 4 : 3;
        }
      }

      // Fine pixel grass tufts peeking slightly above the hilltop crest
      if (r < hillEdge && r >= hillEdge - 1.3 && (c % 5 === 1 || c % 7 === 3) && c < 61) {
        if (seededRand(c * 19 + 5) > 0.4) {
          val = isDark ? 2 : 4;
        }
      }

      // 5. Ancient Sculpted Gnarled Tree on the Right (trunk, roots, curved branch, lush canopy)
      // Trunk curves organically from roots (row 29) up to canopy (row 8)
      const trunkCenter =
        66.5 + Math.sin((r - 10) * 0.14) * 1.4 + (r > 24 ? (r - 24) * 0.25 : 0);
      const trunkHalfW =
        r >= 25
          ? 2.8 + (r - 24) * 0.85 // flared gnarled roots gripping the hilltop
          : r <= 11
            ? 2.2 + (11 - r) * 0.25
            : 2.5;
      if (r >= 8 && r <= 29 && Math.abs(c - trunkCenter) <= trunkHalfW) {
        const rel = c - trunkCenter;
        const barkTex = seededRand(r * 47 + c * 23);
        const isMoonlitRim = rel <= -trunkHalfW + 1.15;
        if (isDark) {
          val = isMoonlitRim ? 4 : barkTex > 0.72 ? 3 : 2;
        } else {
          val = isMoonlitRim ? 5 : 6;
        }
      }
      // Exposed foreground root tendrils gripping the hilltop slope (cols 57..74, rows 27..30)
      const rootLeftY = 27.0 + (64 - c) * 0.28;
      if (c >= 57 && c <= 65 && Math.abs(r - rootLeftY) <= 0.75) {
        val = isDark ? 3 : 6;
      }

      // Stout gracefully arched main branch reaching left across the sky for the swing (cols 27..66)
      // Gently arches up slightly at the trunk junction and tapers cleanly toward tip
      const branchCenterY =
        8.6 -
        (c > 52 ? (c - 52) * 0.08 : 0) +
        (c < 34 ? (34 - c) * 0.09 : 0);
      const branchHalfThick = c > 54 ? 1.35 : c > 34 ? 0.72 : 0.55;
      if (c >= 26 && c <= 66 && Math.abs(r - branchCenterY) <= branchHalfThick) {
        const isTopRim = r <= branchCenterY - branchHalfThick + 0.55;
        val = isDark ? (isTopRim ? 4 : 3) : 6;
      }
      // Secondary graceful upper sub-branch reaching toward top-center-left
      const subBranchY = 6.6 - (58 - c) * 0.09;
      if (c >= 42 && c <= 58 && Math.abs(r - subBranchY) <= 0.55) {
        val = isDark ? 3 : 6;
      }

      // Rich sculpted multi-cluster leafy canopy (framing top-right & delicately over the branch)
      const leafClusters = [
        [66, 3.2, 16.5, 5.8],
        [52, 2.5, 13.5, 4.6],
        [39, 3.2, 9.5, 3.3],
        [75, 8.2, 8.5, 5.4],
        [60, 6.8, 8.0, 2.8],
        [29, 6.8, 4.2, 1.8], // delicate leaf cluster at the far tip of the swing branch
      ];
      let inCanopy = false;
      let canopyRim = false;
      for (const [cx, cy, rx, ry] of leafClusters) {
        const d = Math.hypot((c - cx) / rx, (r - cy) / ry);
        if (d < 1.0) {
          inCanopy = true;
          if (d > 0.76 && c < cx) canopyRim = true;
        }
      }
      if (inCanopy) {
        const leafTex = seededRand(r * 71 + c * 37 + 3);
        if (leafTex > 0.1) {
          if (isDark) {
            val = canopyRim && leafTex > 0.35 ? 4 : leafTex > 0.65 ? 3 : 2;
          } else {
            val = canopyRim && leafTex > 0.4 ? 4 : leafTex > 0.68 ? 5 : 6;
          }
        }
      }

      grid[r][c] = val;
    }
  }

  // Render compact 80x35 mosaic squares using <use href="#c"/>
  const baseUses = [];
  const moonColor = isDark ? '#E0F2FE' : '#FFFFFF';
  const distantLightCol = isDark ? '#BAE6FD' : '#2563EB';

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = grid[r][c];
      const x = x0 + c * pitch;
      const y = y0 + r * pitch;
      if (v === 'moon') {
        baseUses.push(
          `<use href="#c" x="${x}" y="${y}" fill="${moonColor}"${isDark ? '' : ` stroke="${palette.squares[2]}" stroke-width="0.6"`}/>`
        );
      } else if (v === 'distantLight') {
        baseUses.push(`<use href="#c" x="${x}" y="${y}" class="p${isDark ? 2 : 3}"/>`);
        baseUses.push(
          `<rect x="${(x + 1.5).toFixed(1)}" y="${(y + 1.5).toFixed(1)}" width="2.6" height="2.6" rx="0.8" fill="${distantLightCol}" class="dLight"/>`
        );
      } else {
        baseUses.push(`<use href="#c" x="${x}" y="${y}" class="p${v}"/>`);
      }
    }
  }

  // Subtle moonlight shimmer animation on the lake reflection pixels
  const lakePulseSvg = lakeShimmerCells
    .filter((_, idx) => idx % 2 === 0)
    .map(([r, c], idx) => {
      const x = x0 + c * pitch;
      const y = y0 + r * pitch;
      return `<use href="#c" x="${x}" y="${y}" class="lk l${idx % 3}" fill="${isDark ? '#BAE6FD' : '#FFFFFF'}"/>`;
    })
    .join('');

  // Cloud distant lightning shimmer
  const shimmerUses = cloudCells
    .filter(([r, c]) => seededRand(r * 13 + c * 29) > 0.55)
    .map(([r, c]) => `<use href="#c" x="${x0 + c * pitch}" y="${y0 + r * pitch}" fill="${palette.squares[3]}"/>`)
    .join('');

  // Fine Twinkling Starfield + 4-Point Hero Sparkle Stars + Occasional Shooting Star
  const starCandidates = [
    [1, 3, true],
    [1, 21, false],
    [2, 7, false],
    [2, 34, true],
    [3, 19, false],
    [3, 27, false],
    [4, 4, false],
    [5, 25, false],
    [6, 32, true],
    [7, 7, false],
    [7, 20, false],
    [8, 13, false],
    [9, 3, true],
    [9, 23, false],
    [10, 17, false],
    [10, 32, false],
    [11, 28, false],
    [11, 49, true],
    [12, 13, false],
    [12, 36, false],
    [12, 57, false],
    [13, 22, false],
    [13, 44, false],
    [14, 54, false],
  ];
  const starSvg = [];
  const starCss = [];
  const starBright = isDark ? '#F0F9FF' : '#1D4ED8';
  const starSoft = isDark ? '#93D5FF' : '#3B82F6';

  starCandidates.forEach(([r, c, isHero], idx) => {
    const cellVal = grid[r]?.[c];
    if (cellVal !== 0 && !(r <= 4 && cellVal === 1)) return;
    const sx = x0 + c * pitch;
    const sy = y0 + r * pitch;
    const dur = (2.8 + (idx % 4) * 0.85).toFixed(2);
    const delay = -(seededRand(idx * 31 + 17) * Number(dur)).toFixed(2);
    const cls = `st${idx}`;
    starCss.push(`.${cls}{animation-duration:${dur}s;animation-delay:${delay}s;}`);
    if (isHero) {
      starSvg.push(
        `<g class="star ${cls}">
          <rect x="${(sx + 1.0).toFixed(1)}" y="${(sy + 1.0).toFixed(1)}" width="3.6" height="3.6" rx="1" fill="${starBright}"/>
          <rect x="${(sx + 1.8).toFixed(1)}" y="${(sy - 2.4).toFixed(1)}" width="2" height="2" rx="0.6" fill="${starSoft}" opacity="0.7"/>
          <rect x="${(sx + 1.8).toFixed(1)}" y="${(sy + 6.0).toFixed(1)}" width="2" height="2" rx="0.6" fill="${starSoft}" opacity="0.7"/>
          <rect x="${(sx - 2.4).toFixed(1)}" y="${(sy + 1.8).toFixed(1)}" width="2" height="2" rx="0.6" fill="${starSoft}" opacity="0.7"/>
          <rect x="${(sx + 6.0).toFixed(1)}" y="${(sy + 1.8).toFixed(1)}" width="2" height="2" rx="0.6" fill="${starSoft}" opacity="0.7"/>
        </g>`
      );
    } else {
      starSvg.push(
        `<rect class="star ${cls}" x="${(sx + 1.3).toFixed(1)}" y="${(sy + 1.3).toFixed(1)}" width="3" height="3" rx="0.9" fill="${starSoft}"/>`
      );
    }
  });

  // Delicate pixel shooting star gliding across upper-left sky every 12s
  const shootCol = isDark ? '#E0F2FE' : '#2563EB';
  const shootingStar = `
  <g class="shoot">
    <rect x="${x0 + 215}" y="${y0 + 14}" width="3.8" height="3.8" rx="1" fill="${shootCol}"/>
    <rect x="${x0 + 220}" y="${y0 + 11.5}" width="3.2" height="3.2" rx="0.9" fill="${starSoft}" opacity="0.72"/>
    <rect x="${x0 + 225}" y="${y0 + 9}" width="2.6" height="2.6" rx="0.8" fill="${starSoft}" opacity="0.42"/>
    <rect x="${x0 + 230}" y="${y0 + 6.5}" width="2.0" height="2.0" rx="0.6" fill="${starSoft}" opacity="0.2"/>
  </g>`;

  // Subtle glowing fireflies drifting lazily near the hilltop grass & tree roots
  const fireflyData = [
    [25, 58, 5.2, -0.8],
    [27, 52, 6.0, -2.4],
    [29, 34, 5.6, -1.5],
    [28, 17, 6.4, -3.1],
    [24, 62, 4.8, -0.4],
  ];
  const fireflySvg = [];
  const fireflyCss = [];
  const ffCore = isDark ? '#E0F2FE' : '#2563EB';
  const ffHalo = isDark ? '#60A5FA' : '#93C5FD';
  fireflyData.forEach(([r, c, dur, delay], idx) => {
    const fx = x0 + c * pitch;
    const fy = y0 + r * pitch;
    const cls = `ff${idx}`;
    fireflyCss.push(`.${cls}{animation-duration:${dur}s;animation-delay:${delay}s;}`);
    fireflySvg.push(
      `<g class="ff ${cls}">
        <rect x="${fx - 1}" y="${fy - 1}" width="6" height="6" rx="2" fill="${ffHalo}" opacity="0.35"/>
        <rect x="${fx + 0.6}" y="${fy + 0.6}" width="2.8" height="2.8" rx="0.9" fill="${ffCore}"/>
      </g>`
    );
  });

  // Occasional single raindrop dripping off the overhanging branch tips
  const dripSvg = [
    [9, 28, 3.2, -0.6],
    [9, 49, 4.1, -2.1],
  ]
    .map(([r, c, dur, delay], idx) => {
      const dx = x0 + c * pitch + 1.5;
      const dy = y0 + r * pitch;
      return `<rect class="drip dr${idx}" x="${dx}" y="${dy}" width="2.6" height="4.4" rx="1" fill="${isDark ? '#BAE6FD' : '#2563EB'}" style="animation-duration:${dur}s;animation-delay:${delay}s;"/>`;
    })
    .join('');

  // =========================================================================
  // GENTLE 3D FORWARD-BACKWARD SWING (pinned to row 9 branch, calm 5.8s sway)
  // =========================================================================
  const centerCol = 41;
  const branchRow = 9;
  const seatRestRow = 24; // Hang length = 15 rows = 105px
  const halfSpanCols = 5; // Ropes at col 36 and col 46 -> W = 35px

  const pivotY = +(y0 + branchRow * pitch + sq / 2).toFixed(1);
  const centerX = +(x0 + centerCol * pitch + sq / 2).toFixed(1);
  const leftAnchorX = +(x0 + (centerCol - halfSpanCols) * pitch + sq / 2).toFixed(1);
  const rightAnchorX = +(x0 + (centerCol + halfSpanCols) * pitch + sq / 2).toFixed(1);
  const seatRestY = +(y0 + seatRestRow * pitch + sq / 2).toFixed(1);

  const W = halfSpanCols * pitch; // 35px
  const L = (seatRestRow - branchRow) * pitch; // 105px

  const maxTheta = 0.34; // Calm, gentle ~19° sway forward & backward
  const camDist = 275;
  const camY = 96;

  const ropeLeftKF = [];
  const ropeRightKF = [];
  const seatKF = [];
  const glowKF = [];
  const shadowKF = [];

  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pct = +(t * 100).toFixed(2);
    const theta = -maxTheta * Math.cos(2 * Math.PI * t);

    const y3d = L * Math.cos(theta);
    const z3d = L * Math.sin(theta);

    const scale = camDist / (camDist - z3d); // ~0.88 back -> 1.00 center -> ~1.15 front
    const yScreen = camY + (y3d - camY) * scale;
    const sy = yScreen / L;
    const dx = W * (1 - scale);
    const skewDeg = (Math.atan(dx / Math.max(20, yScreen)) * 180) / Math.PI;
    const seatDy = yScreen - L;

    const depthNorm = (Math.sin(theta) / Math.sin(maxTheta) + 1) / 2;
    const seatOpacity = +(0.72 + depthNorm * 0.28).toFixed(2);
    const ropeOpacity = +(0.64 + depthNorm * 0.36).toFixed(2);
    const frontGlow = +(Math.max(0, (depthNorm - 0.4) / 0.6) * 0.85).toFixed(2);

    const shDy = +(Math.sin(theta) * 11).toFixed(1);
    const shScaleX = +(0.84 + depthNorm * 0.3).toFixed(3);
    const shOpacity = +(0.22 + (1 - Math.abs(depthNorm - 0.5) * 0.7) * 0.26).toFixed(2);

    ropeLeftKF.push(
      `${pct}%{transform:skewX(${skewDeg.toFixed(2)}deg) scaleY(${sy.toFixed(3)});opacity:${ropeOpacity};}`
    );
    ropeRightKF.push(
      `${pct}%{transform:skewX(${(-skewDeg).toFixed(2)}deg) scaleY(${sy.toFixed(3)});opacity:${ropeOpacity};}`
    );
    seatKF.push(
      `${pct}%{transform:translateY(${seatDy.toFixed(1)}px) scale(${scale.toFixed(3)});opacity:${seatOpacity};}`
    );
    glowKF.push(`${pct}%{opacity:${frontGlow};}`);
    shadowKF.push(
      `${pct}%{transform:translateY(${shDy}px) scaleX(${shScaleX});opacity:${shOpacity};}`
    );
  }

  // Fine pixel-chain ropes (rows 9..23) + tiny rope knots at the branch
  const ropeColor = isDark ? palette.portrait[4] : palette.portrait[5];
  const ropeLeftRects = [];
  const ropeRightRects = [];
  for (let r = branchRow; r < seatRestRow; r++) {
    const ry = +(y0 + r * pitch + 1.2).toFixed(1);
    ropeLeftRects.push(
      `<rect x="${(leftAnchorX - 1.6).toFixed(1)}" y="${ry}" width="3.2" height="4.2" rx="1" fill="${ropeColor}"/>`
    );
    ropeRightRects.push(
      `<rect x="${(rightAnchorX - 1.6).toFixed(1)}" y="${ry}" width="3.2" height="4.2" rx="1" fill="${ropeColor}"/>`
    );
  }

  // Fine 3D pixel wooden swing seat (cols 35..47 at row 24)
  const seatMain = isDark ? palette.portrait[5] : palette.portrait[6];
  const seatFront = isDark ? palette.portrait[6] : palette.portrait[5];
  const seatGlow = isDark ? '#E0F2FE' : palette.accent;
  const seatRects = [];
  const seatGlowRects = [];

  for (let dc = -halfSpanCols - 1; dc <= halfSpanCols + 1; dc++) {
    const sx = x0 + (centerCol + dc) * pitch;
    const syTop = +(y0 + seatRestRow * pitch - 1.5).toFixed(1);
    const syEdge = +(y0 + seatRestRow * pitch + 4.4).toFixed(1);
    const isEnd = Math.abs(dc) === halfSpanCols + 1;
    seatRects.push(
      `<rect x="${sx}" y="${syTop}" width="${sq}" height="5.0" rx="1.2" fill="${isEnd ? ropeColor : seatMain}"/>`
    );
    seatRects.push(
      `<rect x="${sx}" y="${syEdge}" width="${sq}" height="3.2" rx="1.1" fill="${isEnd ? seatMain : seatFront}"/>`
    );
    if (!isEnd) {
      seatGlowRects.push(
        `<rect x="${sx}" y="${syEdge}" width="${sq}" height="2.4" rx="1" fill="${seatGlow}"/>`
      );
    }
  }

  // Soft ground shadow on the hilltop meadow directly below swing (row 29)
  const shadowY = +(y0 + 29 * pitch + 1.2).toFixed(1);
  const shadowColor = isDark ? '#050911' : palette.portrait[3];
  const shadowRects = [];
  for (let dc = -5; dc <= 5; dc++) {
    const sx = x0 + (centerCol + dc) * pitch;
    shadowRects.push(
      `<rect x="${sx}" y="${shadowY}" width="${sq}" height="3.6" rx="1.3" fill="${shadowColor}"/>`
    );
  }

  // 3-Depth Parallax Seamless Pixel Rain (fine delicate rain!)
  const rainDriftX = 30;
  function buildRainLayer(count, seedOffset, color, opacity, cls, dropW, dropH) {
    const items = [];
    for (let i = 0; i < count; i++) {
      const rx = +(x0 - 16 + seededRand(i * 23 + seedOffset) * (sceneW + 52)).toFixed(1);
      const ry = +(y0 + seededRand(i * 47 + seedOffset + 7) * sceneH).toFixed(1);
      for (const [ox, oy] of [
        [0, 0],
        [rainDriftX, -sceneH],
      ]) {
        const dx = +(rx + ox).toFixed(1);
        const dy = +(ry + oy).toFixed(1);
        items.push(
          `<rect x="${dx}" y="${dy}" width="${dropW}" height="${dropW}" rx="0.7" fill="${color}" opacity="0.4"/>` +
            `<rect x="${(dx - 0.7).toFixed(1)}" y="${(dy + dropW + 1.0).toFixed(1)}" width="${dropW}" height="${dropH}" rx="0.9" fill="${color}"/>`
        );
      }
    }
    return `<g class="rain ${cls}" opacity="${opacity}">${items.join('')}</g>`;
  }

  const rainBack = buildRainLayer(18, 101, isDark ? '#3B82F6' : '#60A5FA', 0.34, 'rSlow', 2.0, 4.4);
  const rainMid = buildRainLayer(14, 211, isDark ? '#60A5FA' : '#3B82F6', 0.6, 'rMid', 2.6, 6.0);
  const rainFront = buildRainLayer(10, 307, isDark ? '#BAE6FD' : '#1D4ED8', 0.85, 'rFast', 3.2, 8.2);

  // Perspective water ripples (tiny on distant lake, wider on foreground hilltop puddles)
  const ripplePoints = [
    [22, 16, 2.0, -0.5, 0.55],
    [23, 30, 2.2, -1.3, 0.6],
    [24, 9, 1.9, -0.9, 0.65],
    [31, 22, 2.1, -0.3, 0.95],
    [32, 44, 2.3, -1.2, 1.0],
    [33, 62, 2.0, -0.8, 0.9],
  ];
  const rippleSvg = [];
  const rippleCss = [];
  const rippleCol = isDark ? palette.portrait[5] : palette.portrait[4];

  ripplePoints.forEach(([r, c, dur, delay, sz], idx) => {
    const cx = +(x0 + c * pitch).toFixed(1);
    const cy = +(y0 + r * pitch + 1.5).toFixed(1);
    const rw = +(sq * sz).toFixed(1);
    const rh = +(2.4 * sz).toFixed(1);
    const step = +(pitch * sz).toFixed(1);
    const cls = `rp${idx}`;
    rippleCss.push(`.${cls}{animation-duration:${dur}s;animation-delay:${delay}s;}`);
    rippleSvg.push(
      `<g class="rip ${cls}">
        <rect x="${(cx - step).toFixed(1)}" y="${cy}" width="${rw}" height="${rh}" rx="1.1" fill="${rippleCol}"/>
        <rect x="${cx}" y="${cy}" width="${rw}" height="${rh}" rx="1.1" fill="${rippleCol}"/>
        <rect x="${(cx + step).toFixed(1)}" y="${cy}" width="${rw}" height="${rh}" rx="1.1" fill="${rippleCol}"/>
      </g>`
    );
  });

  const portraitClasses = palette.portrait.map((col, idx) => `.p${idx}{fill:${col};}`).join('');
  const swingDur = '5.8s';

  const extraCss = `
${portraitClasses}
.ropeL{transform-origin:${leftAnchorX}px ${pivotY}px;animation:ropeLeftAnim ${swingDur} linear infinite;}
.ropeR{transform-origin:${rightAnchorX}px ${pivotY}px;animation:ropeRightAnim ${swingDur} linear infinite;}
.seat{transform-origin:${centerX}px ${seatRestY}px;animation:seatAnim ${swingDur} linear infinite;}
.seatGlow{animation:glowAnim ${swingDur} linear infinite;}
.swShadow{transform-origin:${centerX}px ${shadowY}px;animation:shadowAnim ${swingDur} linear infinite;}
.star{animation-name:starTwinkle;animation-timing-function:ease-in-out;animation-iteration-count:infinite;}
.dLight{animation:starTwinkle 4.5s ease-in-out infinite;}
.shoot{opacity:0;animation:shootGlide 12s ease-out infinite;}
.lk{opacity:0;animation:lakeShimmer 3.2s ease-in-out infinite;}
.l0{animation-delay:0s;}.l1{animation-delay:-1.1s;}.l2{animation-delay:-2.2s;}
.ff{animation-name:fireflyDrift;animation-timing-function:ease-in-out;animation-iteration-count:infinite;}
.drip{opacity:0;animation-name:branchDrip;animation-timing-function:ease-in;animation-iteration-count:infinite;}
.rain{animation-name:rainScroll;animation-timing-function:linear;animation-iteration-count:infinite;}
.rFast{animation-duration:1.0s;}
.rMid{animation-duration:1.6s;}
.rSlow{animation-duration:2.5s;}
.rip{transform-box:fill-box;transform-origin:center;animation-name:puddleRipple;animation-timing-function:ease-out;animation-iteration-count:infinite;}
.shimmer{opacity:0;animation:cloudGlow 13s ease-in-out infinite;}
${starCss.join('\n')}
${fireflyCss.join('\n')}
${rippleCss.join('\n')}
@keyframes starTwinkle{
  0%,100%{opacity:.28;}
  50%{opacity:1;}
}
@keyframes shootGlide{
  0%,72%{opacity:0;transform:translate(28px,-14px);}
  75%{opacity:.95;transform:translate(0px,0px);}
  81%{opacity:0;transform:translate(-72px,36px);}
  100%{opacity:0;transform:translate(-72px,36px);}
}
@keyframes lakeShimmer{
  0%,100%{opacity:.05;}
  50%{opacity:.72;}
}
@keyframes fireflyDrift{
  0%,100%{opacity:.2;transform:translate(0px,0px);}
  35%{opacity:.95;transform:translate(4px,-5px);}
  70%{opacity:.55;transform:translate(-3px,-2px);}
}
@keyframes branchDrip{
  0%,62%{opacity:0;transform:translateY(0px);}
  68%{opacity:.85;transform:translateY(4px);}
  95%{opacity:.7;transform:translateY(115px);}
  100%{opacity:0;transform:translateY(120px);}
}
@keyframes ropeLeftAnim{${ropeLeftKF.join('')}}
@keyframes ropeRightAnim{${ropeRightKF.join('')}}
@keyframes seatAnim{${seatKF.join('')}}
@keyframes glowAnim{${glowKF.join('')}}
@keyframes shadowAnim{${shadowKF.join('')}}
@keyframes rainScroll{
  0%{transform:translate(0px,0px);}
  100%{transform:translate(-${rainDriftX}px,${sceneH}px);}
}
@keyframes puddleRipple{
  0%{opacity:0;transform:scaleX(.2);}
  25%{opacity:.8;transform:scaleX(.7);}
  70%{opacity:.22;transform:scaleX(1.2);}
  100%{opacity:0;transform:scaleX(1.4);}
}
@keyframes cloudGlow{
  0%,70%,78%,100%{opacity:0;}
  72%{opacity:.4;}
  74%{opacity:.1;}
  76%{opacity:.3;}
}
`;

  const body = `
${cardChrome({ width, height, palette, label, cmd })}
<defs>
  <rect id="c" width="${sq}" height="${sq}" rx="1.3"/>
  <clipPath id="sceneClip">
    <rect x="${x0 - 4}" y="${y0 - 4}" width="${sceneW + 6.6}" height="${sceneH + 6.6}" rx="10"/>
  </clipPath>
</defs>
<rect x="${x0 - 5}" y="${y0 - 5}" width="${sceneW + 8.6}" height="${sceneH + 8.6}" rx="11" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1"/>
<g clip-path="url(#sceneClip)">
  <g>${baseUses.join('')}</g>
  <g>${lakePulseSvg}</g>
  <g>${starSvg.join('')}</g>
  ${shootingStar}
  <g class="shimmer">${shimmerUses}</g>
  ${rainBack}
  <g>${rippleSvg.join('')}</g>
  <g>${dripSvg}</g>
  <g class="swShadow">${shadowRects.join('')}</g>
  <g class="ropeL">${ropeLeftRects.join('')}</g>
  <g class="ropeR">${ropeRightRects.join('')}</g>
  <g class="seat">
    ${seatRects.join('')}
    <g class="seatGlow">${seatGlowRects.join('')}</g>
  </g>
  <g>${fireflySvg.join('')}</g>
  ${rainMid}
  ${rainFront}
</g>
`;

  return wrapSvg({
    width,
    height,
    fontCss,
    extraCss,
    body,
    title: 'Starry Rainy Night — Moonlit Hilltop Swing Mosaic',
  });
}

// 5. LANGUAGES CARD (half width 630x350, 10x10 = 100 squares)
async function renderLanguagesCard(config, data, mode, fonts) {
  const width = 630;
  const height = 350;
  const palette = config.theme[mode];
  const hasCustomLanguages = Array.isArray(config.languages) && config.languages.length > 0;
  const rawLangs = hasCustomLanguages ? config.languages : data.languages ?? [];

  // Group into top 5 + Other if more than 6
  let displayLangs = [];
  if (rawLangs.length <= 6) {
    displayLangs = rawLangs.map((l) => ({ ...l }));
  } else {
    displayLangs = rawLangs.slice(0, 5).map((l) => ({ ...l }));
    const rest = rawLangs.slice(5);
    const otherPct = rest.reduce((acc, l) => acc + l.percent, 0);
    displayLangs.push({
      name: 'Other',
      color: mode === 'dark' ? '#64748B' : '#94A3B8',
      percent: otherPct,
    });
  }

  // Largest-remainder allocation to exactly 100 squares (with at least 1 square for any visible language >= 0.4%)
  const counts = new Array(displayLangs.length).fill(0);
  if (displayLangs.length > 0) {
    const exact = displayLangs.map((l) => l.percent);
    const floors = exact.map((v) => Math.floor(v));
    let remaining = 100 - floors.reduce((a, b) => a + b, 0);
    const order = exact
      .map((v, idx) => ({ idx, rem: v - Math.floor(v) }))
      .sort((a, b) => b.rem - a.rem);
    for (let k = 0; k < remaining && k < order.length; k++) {
      floors[order[k].idx] += 1;
    }
    // Ensure tiny displayed languages (>= 0.4%) get at least 1 square by borrowing from largest
    for (let idx = 0; idx < floors.length; idx++) {
      if (floors[idx] === 0 && displayLangs[idx].percent >= 0.4) {
        const maxIdx = floors.indexOf(Math.max(...floors));
        if (floors[maxIdx] > 1) {
          floors[maxIdx] -= 1;
          floors[idx] = 1;
        }
      }
    }
    for (let i = 0; i < floors.length; i++) counts[i] = floors[i];
  }

  // Assign distinct readable colors (adjusting low-contrast GitHub colors)
  const fallbackPalette =
    mode === 'dark'
      ? ['#3B82F6', '#7CC4FF', '#38BDF8', '#818CF8', '#2DD4BF', '#94A3B8']
      : ['#2563EB', '#1D4ED8', '#0284C7', '#4F46E5', '#0D9488', '#64748B'];

  const langColors = displayLangs.map((l, idx) => {
    if (!l.color) return fallbackPalette[idx % fallbackPalette.length];
    const lum = hexLuminance(l.color);
    if (mode === 'dark' && lum < 0.12) return fallbackPalette[idx % fallbackPalette.length];
    if (mode === 'light' && lum > 0.78) return '#CA8A04';
    return l.color;
  });

  const squaresColors = [];
  displayLangs.forEach((_, idx) => {
    for (let k = 0; k < counts[idx]; k++) {
      squaresColors.push(langColors[idx]);
    }
  });
  while (squaresColors.length < 100) {
    squaresColors.push(palette.squares[0]);
  }

  const textUsed =
    `languages 100 squares · 1% each Sample data No public language data yet ` +
    displayLangs.map((l) => `${l.name}${l.percent.toFixed(1)}%`).join('');
  const fontCss = await createFontCss(textUsed, fonts.f400, fonts.f700);

  const gridX = 36;
  const gridY = 82;
  const sqSize = 19;
  const sqGap = 4;
  const gridRects = [];
  const delayCss = [];

  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gridX + c * (sqSize + sqGap);
    const y = gridY + r * (sqSize + sqGap);
    gridRects.push(
      `<rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="4" fill="${palette.squares[0]}"/>`
    );
    if (squaresColors[i] !== palette.squares[0]) {
      const bucket = Math.floor(i / 4); // 25 wave buckets
      gridRects.push(
        `<rect class="lq q${bucket}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="4" fill="${squaresColors[i]}"/>`
      );
    }
  }
  for (let b = 0; b < 25; b++) {
    delayCss.push(`.q${b}{animation-delay:${(b * 0.08).toFixed(2)}s;}`);
  }

  const legendX = 300;
  const legendY = 98;
  const legendItems =
    displayLangs.length > 0
      ? displayLangs
          .map((l, idx) => {
            const y = legendY + idx * 36;
            return `
  <g class="leg lg${idx}">
    <rect x="${legendX}" y="${y - 12}" width="14" height="14" rx="3.5" fill="${langColors[idx]}"/>
    <text x="${legendX + 24}" y="${y}" fill="${palette.text}" font-size="14" font-weight="700">${escXml(l.name)}</text>
    <text x="${width - 36}" y="${y}" text-anchor="end" fill="${palette.secondary}" font-size="13.5" font-weight="400">${l.percent.toFixed(1)}%</text>
  </g>`;
          })
          .join('\n')
      : `<text x="${legendX}" y="${legendY + 20}" fill="${palette.secondary}" font-size="13.5">No public language data yet</text>`;

  const legDelays = displayLangs
    .map((_, idx) => `.lg${idx}{animation-delay:${(0.35 + idx * 0.14).toFixed(2)}s;}`)
    .join('\n');

  const extraCss = `
.lq{transform-box:fill-box;transform-origin:center;animation:fillSq 12s cubic-bezier(.22,1,.36,1) infinite both;}
.leg{animation:legIn 12s ease-out infinite both;}
${delayCss.join('\n')}
${legDelays}
@keyframes fillSq{
  0%{opacity:0;transform:scale(.3);}
  6%{opacity:1;transform:scale(1);}
  84%{opacity:1;transform:scale(1);}
  92%{opacity:0;transform:scale(.35);}
  100%{opacity:0;transform:scale(.3);}
}
@keyframes legIn{
  0%{opacity:0;transform:translateX(8px);}
  8%{opacity:1;transform:translateX(0);}
  85%{opacity:1;transform:translateX(0);}
  93%{opacity:0;transform:translateX(6px);}
  100%{opacity:0;transform:translateX(8px);}
}
`;

  const body = `
${cardChrome({
  width,
  height,
  palette,
  label: 'languages',
  cmd: '100 squares · 1% each',
  sampleBadge: !hasCustomLanguages && data.isSample,
})}
${gridRects.join('\n')}
${legendItems}
`;

  return wrapSvg({
    width,
    height,
    fontCss,
    extraCss,
    body,
    title: 'Top Languages',
  });
}

// Helper: Animated 56x33 Coastal Cycling by the Sea Mosaic Panel (348x206) for Streak Card
function buildCoastalCyclePanel(palette, mode, panelX, panelY, panelW, panelH) {
  const isDark = mode === 'dark';
  const cols = 56;
  const rows = 33;
  const pitch = 6;
  const sq = 4.8;
  const x0 = panelX + 6;
  const y0 = panelY + 4;
  const sceneW = cols * pitch; // 336
  const sceneH = rows * pitch; // 198

  const grid = Array.from({ length: rows }, () => new Array(cols).fill(0));
  const seaShimmerCells = [];
  const sunCol = 41;
  const sunRow = 12.6;
  const seaTopRow = 16;
  const wallTopRow = 23;
  const roadTopRow = 25;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let val = 0;

      // 1. Coastal sky horizon glow (rows 10..15)
      if (r >= 10 && r < seaTopRow) {
        const horiz = (r - 9) / 7;
        const sunGlow = Math.max(0, 1 - Math.abs(c - sunCol) / 28);
        if (horiz * (0.4 + 0.6 * sunGlow) > 0.45) val = 1;
      }

      // Low coastal sun / horizon moon + soft radial halo (right-center over sea)
      const sunDist = Math.hypot(c - sunCol, r - sunRow);
      if (r < seaTopRow) {
        if (sunDist < 7.8) {
          if (sunDist < 4.9) val = Math.max(val, 2);
          else if (seededRand(r * 23 + c * 17) > 0.25) val = Math.max(val, 1);
        }
        if (sunDist <= 3.3) {
          val = 'sun';
        }
      }

      // Distant coastal headland + tiny lighthouse silhouette (far-left horizon)
      const capeTop = 15.8 - 2.3 * Math.exp(-(((c - 7.5) / 5.5) ** 2));
      if (r >= capeTop && r < seaTopRow && c <= 16) {
        val = isDark ? 2 : 3;
      }
      if (c === 8 && r >= 11 && r <= 13) val = isDark ? 3 : 5;
      if (c === 8 && r === 10) val = 'beacon';

      // 2. Shimmering Ocean (rows 16..22)
      if (r >= seaTopRow && r < wallTopRow) {
        const depth = (r - seaTopRow) / (wallTopRow - seaTopRow);
        const trackHalfW = 2.6 + depth * 5.4;
        const dxSun = Math.abs(c - sunCol);
        const wave = seededRand(r * 43 + c * 29 + 3);
        if (dxSun <= trackHalfW) {
          const core = 1 - dxSun / trackHalfW;
          if (core > 0.52 && (r + c) % 2 === 0) {
            val = isDark ? 5 : 4;
            seaShimmerCells.push([r, c]);
          } else if (core > 0.22 && wave > 0.3) {
            val = 3;
            seaShimmerCells.push([r, c]);
          } else {
            val = 2;
          }
        } else {
          val = wave > 0.72 ? 2 : 1;
        }
        // Subtle foam crest along seawall base (row 22)
        if (r === wallTopRow - 1 && (c % 4 === 0 || wave > 0.65)) {
          val = isDark ? 4 : 3;
        }
      }

      // 3. Seaside Promenade Seawall & Curb (rows 23..24)
      if (r === wallTopRow) {
        val = isDark ? 3 : 4;
      } else if (r === wallTopRow + 1) {
        val = isDark ? 2 : 3;
      }

      // 4. Coastal Cycling Road (rows 25..32)
      if (r >= roadTopRow) {
        const tex = seededRand(r * 59 + c * 31 + 7);
        val = isDark ? (tex > 0.82 ? 2 : 1) : tex > 0.8 ? 2 : 1;
        // Subtle curb edge at bottom foreground
        if (r === rows - 1) val = isDark ? 2 : 3;
      }

      grid[r][c] = val;
    }
  }

  // Render static 56x33 base mosaic cells using <use href="#sc"/>
  const baseUses = [];
  const sunColHex = isDark ? '#E0F2FE' : '#FFFFFF';
  const beaconHex = isDark ? '#BAE6FD' : '#2563EB';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = grid[r][c];
      const x = x0 + c * pitch;
      const y = y0 + r * pitch;
      if (v === 'sun') {
        baseUses.push(
          `<use href="#sc" x="${x}" y="${y}" fill="${sunColHex}"${isDark ? '' : ` stroke="${palette.squares[2]}" stroke-width="0.5"`}/>`
        );
      } else if (v === 'beacon') {
        baseUses.push(`<use href="#sc" x="${x}" y="${y}" fill="${beaconHex}" class="cyBeacon"/>`);
      } else {
        baseUses.push(`<use href="#sc" x="${x}" y="${y}" class="cp${v}"/>`);
      }
    }
  }

  // Tiny twinkling sky stars (upper-left away from horizon sun)
  const stars = [
    [2, 5],
    [1, 16],
    [4, 24],
    [2, 33],
    [6, 12],
    [5, 49],
    [2, 52],
  ]
    .map(([r, c], idx) => {
      const sx = x0 + c * pitch + 1.1;
      const sy = y0 + r * pitch + 1.1;
      return `<rect class="cyStar cs${idx % 3}" x="${sx}" y="${sy}" width="2.6" height="2.6" rx="0.8" fill="${isDark ? '#BAE6FD' : '#3B82F6'}"/>`;
    })
    .join('');

  // Shimmering sea reflection pulse squares
  const shimmerUses = seaShimmerCells
    .filter((_, idx) => idx % 2 === 0)
    .map(([r, c], idx) => {
      const x = x0 + c * pitch;
      const y = y0 + r * pitch;
      return `<use href="#sc" x="${x}" y="${y}" class="cySea ck${idx % 3}" fill="${isDark ? '#E0F2FE' : '#FFFFFF'}"/>`;
    })
    .join('');

  // Seamless scrolling clouds (2 tiles spaced sceneW apart)
  function buildCloud(cx, cy) {
    const offsets = [
      [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0],
      [1, -1], [2, -1], [3, -1], [4, -1],
      [2, -2], [3, -2],
    ];
    return offsets
      .map(
        ([dc, dr]) =>
          `<rect x="${cx + dc * pitch}" y="${cy + dr * pitch}" width="${sq}" height="${sq}" rx="1.1" fill="${palette.portrait[isDark ? 2 : 1]}" opacity="0.82"/>`
      )
      .join('');
  }
  const cloudsTile =
    buildCloud(x0 + 48, y0 + 26) +
    buildCloud(x0 + 178, y0 + 18) +
    buildCloud(x0 + 286, y0 + 34);
  const cloudsLayer = `<g class="cyClouds">${cloudsTile}<g transform="translate(${sceneW},0)">${cloudsTile}</g></g>`;

  // Gliding pixel seagulls (3 delicate V-birds)
  function buildGull(gx, gy, cls) {
    const col = isDark ? '#BAE6FD' : palette.portrait[5];
    return `<g class="cyGull ${cls}">
      <rect x="${gx}" y="${gy}" width="3.2" height="2.4" rx="0.7" fill="${col}"/>
      <rect x="${gx + 3.4}" y="${gy + 2.0}" width="3.0" height="2.4" rx="0.7" fill="${col}"/>
      <rect x="${gx + 6.6}" y="${gy}" width="3.2" height="2.4" rx="0.7" fill="${col}"/>
    </g>`;
  }
  const gulls =
    buildGull(x0 + 128, y0 + 42, 'cg0') +
    buildGull(x0 + 150, y0 + 50, 'cg1') +
    buildGull(x0 + 268, y0 + 30, 'cg2');

  // Scrolling ocean wave crests (seamless right-to-left)
  const waveCrests = [
    [17, 10], [18, 28], [19, 46], [20, 16], [21, 35], [18, 52], [21, 5],
  ]
    .map(([r, c]) => {
      const wx = x0 + c * pitch;
      const wy = y0 + r * pitch + 1.5;
      const col = isDark ? '#60A5FA' : '#93C5FD';
      return `<rect x="${wx}" y="${wy}" width="10" height="2.2" rx="1" fill="${col}" opacity="0.65"/>`;
    })
    .join('');
  const wavesLayer = `<g class="cyWaves">${waveCrests}<g transform="translate(${sceneW},0)">${waveCrests}</g></g>`;

  // Seamless scrolling coastal palm trees along the promenade (behind cyclist!)
  function buildPalm(px, baseY) {
    const trunkCol = isDark ? palette.portrait[3] : palette.portrait[6];
    const frondCol = isDark ? palette.portrait[4] : palette.portrait[5];
    const parts = [];
    // Curved pixel trunk rising 13 steps up-left
    const trunkPts = [
      [0, 0], [0, -1], [-0.4, -2], [-0.7, -3], [-1.0, -4], [-1.2, -5],
      [-1.3, -6], [-1.2, -7], [-1.0, -8], [-0.6, -9], [-0.2, -10], [0.2, -11],
    ];
    for (const [dc, dr] of trunkPts) {
      parts.push(
        `<rect x="${(px + dc * pitch).toFixed(1)}" y="${(baseY + dr * pitch).toFixed(1)}" width="4.6" height="4.8" rx="1" fill="${trunkCol}"/>`
      );
    }
    const topX = px + 0.2 * pitch;
    const topY = baseY - 11.4 * pitch;
    // Arching pixel palm fronds
    const fronds = [
      [-1, -1], [-2, -1.2], [-3, -0.7], [-4, 0.2],
      [1, -1], [2, -1.2], [3, -0.7], [4, 0.2],
      [-1, -2], [-2, -2.6], [-3, -2.5],
      [1, -2], [2, -2.6], [3, -2.5],
      [0, -2], [0.2, -3], [-0.6, 0.2], [1.4, 0.3],
    ];
    for (const [dc, dr] of fronds) {
      parts.push(
        `<rect x="${(topX + dc * pitch).toFixed(1)}" y="${(topY + dr * pitch).toFixed(1)}" width="4.6" height="4.2" rx="1" fill="${frondCol}"/>`
      );
    }
    return parts.join('');
  }
  const palmBaseY = y0 + (wallTopRow - 0.2) * pitch;
  const palmsTile = buildPalm(x0 + 76, palmBaseY) + buildPalm(x0 + 252, palmBaseY);
  const palmsLayer = `<g class="cyPalms">${palmsTile}<g transform="translate(${sceneW},0)">${palmsTile}</g></g>`;

  // Seamless scrolling seaside guardrail (rows 21.5..23)
  const railTileParts = [];
  const railColor = isDark ? palette.portrait[4] : palette.portrait[5];
  const railY = y0 + 22 * pitch;
  railTileParts.push(
    `<rect x="${x0}" y="${railY}" width="${sceneW}" height="2.4" rx="1" fill="${railColor}" opacity="0.8"/>`
  );
  for (let px = 0; px < sceneW; px += 28) {
    railTileParts.push(
      `<rect x="${x0 + px}" y="${railY}" width="3.2" height="10" rx="0.9" fill="${railColor}" opacity="0.85"/>`
    );
  }
  const railTile = railTileParts.join('');
  const railLayer = `<g class="cyRail">${railTile}<g transform="translate(${sceneW},0)">${railTile}</g></g>`;

  // Seamless scrolling dashed road centerline (row 29)
  const dashY = y0 + 29 * pitch + 1.2;
  const dashCol = isDark ? palette.portrait[4] : palette.portrait[4];
  const dashParts = [];
  for (let dx = 0; dx < sceneW; dx += 32) {
    dashParts.push(
      `<rect x="${x0 + dx}" y="${dashY}" width="16" height="2.8" rx="1.1" fill="${dashCol}" opacity="0.72"/>`
    );
  }
  const dashTile = dashParts.join('');
  const dashLayer = `<g class="cyRoad">${dashTile}<g transform="translate(${sceneW},0)">${dashTile}</g></g>`;

  // =========================================================================
  // HERO CYCLIST ON BICYCLE (cruising left -> right along the seaside road!)
  // =========================================================================
  const rearWX = x0 + 114;
  const frontWX = x0 + 164;
  const wheelY = y0 + 164; // Sitting neatly on road around row 27..29
  const tireCol = isDark ? '#93D5FF' : '#132B6B';
  const spokeCol = isDark ? '#60A5FA' : '#2563EB';
  const frameCol = isDark ? '#E0F2FE' : '#1D4ED8';
  const riderCol = isDark ? '#BAE6FD' : '#0B172A';
  const scarfCol = isDark ? '#38BDF8' : '#2563EB';

  function buildWheel(cx, cy, cls) {
    // Crisp 12-pixel circular tire rim (radius ~13.5px)
    const rimPts = [];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const rx = +(cx + Math.cos(a) * 13.5 - 1.9).toFixed(1);
      const ry = +(cy + Math.sin(a) * 13.5 - 1.9).toFixed(1);
      rimPts.push(`<rect x="${rx}" y="${ry}" width="3.8" height="3.8" rx="1.1" fill="${tireCol}"/>`);
    }
    // Rotating spokes + hub
    return `<g>
      ${rimPts.join('')}
      <g class="cyWheel ${cls}" style="transform-origin:${cx}px ${cy}px;">
        <rect x="${cx - 1.1}" y="${cy - 11}" width="2.2" height="22" rx="0.9" fill="${spokeCol}" opacity="0.8"/>
        <rect x="${cx - 11}" y="${cy - 1.1}" width="22" height="2.2" rx="0.9" fill="${spokeCol}" opacity="0.8"/>
        <rect x="${cx - 2.2}" y="${cy - 2.2}" width="4.4" height="4.4" rx="1.3" fill="${frameCol}"/>
      </g>
    </g>`;
  }

  // Pixel dots along a line helper for crisp mosaic bicycle frame & rider
  function pixelLine(x1, y1, x2, y2, stepsCount, size, color) {
    const out = [];
    for (let i = 0; i <= stepsCount; i++) {
      const t = i / stepsCount;
      const px = +(x1 + (x2 - x1) * t - size / 2).toFixed(1);
      const py = +(y1 + (y2 - y1) * t - size / 2).toFixed(1);
      out.push(`<rect x="${px}" y="${py}" width="${size}" height="${size}" rx="1" fill="${color}"/>`);
    }
    return out.join('');
  }

  const bbX = rearWX + 23; // Bottom bracket / pedals
  const bbY = wheelY + 1;
  const seatPostX = rearWX + 16;
  const seatPostY = wheelY - 24;
  const headTubeX = frontWX - 8;
  const headTubeY = wheelY - 25;
  const handleX = frontWX - 4;
  const handleY = wheelY - 31;

  // Frame tubes
  const frameSvg =
    pixelLine(rearWX, wheelY, bbX, bbY, 5, 3.2, frameCol) + // chainstay
    pixelLine(rearWX, wheelY, seatPostX + 2, seatPostY + 5, 6, 3.2, frameCol) + // seatstay
    pixelLine(bbX, bbY, seatPostX, seatPostY, 6, 3.4, frameCol) + // seat tube
    pixelLine(bbX, bbY, headTubeX, headTubeY + 3, 7, 3.4, frameCol) + // down tube
    pixelLine(seatPostX + 2, seatPostY + 5, headTubeX, headTubeY + 3, 6, 3.2, frameCol) + // top tube
    pixelLine(frontWX, wheelY, handleX - 3, handleY + 2, 7, 3.4, frameCol) + // fork
    // Saddle
    `<rect x="${seatPostX - 6}" y="${seatPostY - 3}" width="11" height="3.6" rx="1.2" fill="${riderCol}"/>` +
    // Handlebars + tiny glowing bike headlight
    `<rect x="${handleX - 4}" y="${handleY}" width="9" height="3.4" rx="1.1" fill="${frameCol}"/>` +
    `<rect x="${handleX + 4}" y="${handleY + 3}" width="4.2" height="3.6" rx="1.1" fill="${isDark ? '#E0F2FE' : '#2563EB'}"/>`;

  // Rider silhouette (relaxed coastal cruising posture, leaning slightly forward to handlebars)
  const hipX = seatPostX - 1;
  const hipY = seatPostY - 5;
  const shoulderX = seatPostX + 12;
  const shoulderY = seatPostY - 21;
  const headX = shoulderX + 4;
  const headY = shoulderY - 9;

  const riderSvg =
    // Torso
    pixelLine(hipX, hipY, shoulderX, shoulderY, 5, 5.4, riderCol) +
    // Arm reaching to handlebars
    pixelLine(shoulderX + 1, shoulderY + 2, handleX, handleY + 1, 5, 3.8, riderCol) +
    // Head + breezy hair pixels
    `<rect x="${headX - 4}" y="${headY - 4}" width="8.5" height="8.5" rx="2.6" fill="${riderCol}"/>` +
    `<rect x="${headX - 7.5}" y="${headY - 3.5}" width="4.5" height="4" rx="1.2" fill="${riderCol}"/>` +
    // Fluttering scarf trailing behind neck in the sea breeze!
    `<g class="cyScarf" style="transform-origin:${shoulderX - 1}px ${shoulderY - 1}px;">
      <rect x="${shoulderX - 7}" y="${shoulderY - 2}" width="6.5" height="3.6" rx="1.1" fill="${scarfCol}"/>
      <rect x="${shoulderX - 13.5}" y="${shoulderY - 3.2}" width="6" height="3.4" rx="1.1" fill="${scarfCol}" opacity="0.9"/>
      <rect x="${shoulderX - 19.5}" y="${shoulderY - 1.8}" width="5.5" height="3.0" rx="1" fill="${scarfCol}" opacity="0.72"/>
    </g>` +
    // Pedaling legs (back leg + front leg bobbing alternately)
    `<g class="cyLegB">${pixelLine(hipX + 1, hipY + 2, bbX + 4, bbY - 4, 5, 4.0, spokeCol)}</g>` +
    `<g class="cyLegA">${pixelLine(hipX + 1, hipY + 2, bbX - 1, bbY + 3, 5, 4.2, riderCol)}</g>`;

  // Bike ground shadow on road
  const bikeShadow = `<rect x="${rearWX - 12}" y="${wheelY + 13}" width="74" height="4.2" rx="2" fill="${isDark ? '#050911' : palette.portrait[4]}" opacity="0.45"/>`;

  const portraitCss = palette.portrait.map((col, idx) => `.cp${idx}{fill:${col};}`).join('');

  const css = `
${portraitCss}
.cyClouds{animation:cyScroll ${22}s linear infinite;}
.cyPalms{animation:cyScroll ${8.5}s linear infinite;}
.cyWaves{animation:cyScroll ${6.5}s linear infinite;}
.cyRail{animation:cyScroll ${3.0}s linear infinite;}
.cyRoad{animation:cyScroll ${1.6}s linear infinite;}
.cyWheel{animation:cySpin 0.72s linear infinite;}
.cyBike{animation:cyBounce 0.72s ease-in-out infinite;}
.cyScarf{animation:cyFlutter 1.1s ease-in-out infinite;}
.cyLegA{animation:cyPedalA 0.72s ease-in-out infinite;}
.cyLegB{animation:cyPedalB 0.72s ease-in-out infinite;}
.cySea{opacity:0;animation:cyShimmer 3.0s ease-in-out infinite;}
.ck0{animation-delay:0s;}.ck1{animation-delay:-1s;}.ck2{animation-delay:-2s;}
.cyStar{animation:cyShimmer 3.4s ease-in-out infinite;}
.cs0{animation-delay:0s;}.cs1{animation-delay:-1.2s;}.cs2{animation-delay:-2.3s;}
.cyBeacon{animation:cyShimmer 2.8s ease-in-out infinite;}
.cyGull{animation:cyGlide 9s ease-in-out infinite;}
.cg0{animation-delay:0s;}.cg1{animation-delay:-2.5s;}.cg2{animation-delay:-5.5s;}
@keyframes cyScroll{0%{transform:translateX(0px);}100%{transform:translateX(-${sceneW}px);}}
@keyframes cySpin{0%{transform:rotate(0deg);}100%{transform:rotate(360deg);}}
@keyframes cyBounce{0%,100%{transform:translateY(0px);}50%{transform:translateY(-1.6px);}}
@keyframes cyFlutter{0%,100%{transform:rotate(-5deg) translateY(0px);}50%{transform:rotate(6deg) translateY(-1.5px);}}
@keyframes cyPedalA{0%,100%{transform:translate(0px,0px);}50%{transform:translate(2.5px,-4.5px);}}
@keyframes cyPedalB{0%,100%{transform:translate(2.5px,-4.5px);}50%{transform:translate(0px,0px);}}
@keyframes cyShimmer{0%,100%{opacity:.2;}50%{opacity:.95;}}
@keyframes cyGlide{0%,100%{transform:translate(0px,0px);}50%{transform:translate(-18px,-5px);}}
`;

  const defs = `
<defs>
  <rect id="sc" width="${sq}" height="${sq}" rx="1.1"/>
  <clipPath id="cycleClip">
    <rect x="${x0 - 2}" y="${y0 - 2}" width="${sceneW + 2.8}" height="${sceneH + 2.8}" rx="8"/>
  </clipPath>
</defs>`;

  const svg = `
<rect x="${panelX}" y="${panelY}" width="${panelW}" height="${panelH}" rx="10" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1"/>
<g clip-path="url(#cycleClip)">
  <g>${baseUses.join('')}</g>
  <g>${stars}</g>
  ${cloudsLayer}
  <g>${shimmerUses}</g>
  ${wavesLayer}
  <g>${gulls}</g>
  ${palmsLayer}
  ${railLayer}
  ${dashLayer}
  ${bikeShadow}
  <g class="cyBike">
    ${buildWheel(rearWX, wheelY, 'w1')}
    ${buildWheel(frontWX, wheelY, 'w2')}
    ${frameSvg}
    ${riderSvg}
  </g>
</g>`;

  return { defs, css, svg };
}

// 6. STREAK CARD (1280x310)
async function renderStreakCard(config, data, mode, fonts) {
  const width = 1280;
  const height = 310;
  const palette = config.theme[mode];
  const cal = data.calendar;
  const weeks = cal.weeks ?? [];
  const { longest } = cal.streaks;

  const textUsed =
    `streak 52 weeks · seaside ride Sample data Mon Wed Fri Less More ` +
    MONTHS.join('');
  const fontCss = await createFontCss(textUsed, fonts.f400, fonts.f700);

  // Build longest streak ordered index map for day-by-day lighting
  const longestMap = new Map();
  if (longest.count > 0 && longest.start && longest.end) {
    let step = 0;
    for (const w of weeks) {
      for (const d of w) {
        if (d.date >= longest.start && d.date <= longest.end && d.count > 0) {
          longestMap.set(d.date, step++);
        }
      }
    }
  }

  const graphX = 68;
  const graphY = 104;
  const cell = 11.5;
  const gap = 3.5;
  const pitch = cell + gap;

  const monthLabels = [];
  let lastMonth = -1;
  const dayRects = [];
  const streakCss = [];

  weeks.forEach((week, wi) => {
    const x = graphX + wi * pitch;
    const firstDay = week[0];
    if (firstDay?.date) {
      const m = Number(firstDay.date.slice(5, 7)) - 1;
      if (m !== lastMonth && wi < weeks.length - 1) {
        lastMonth = m;
        monthLabels.push(
          `<text x="${x.toFixed(1)}" y="${graphY - 12}" fill="${palette.secondary}" font-size="11">${MONTHS[m]}</text>`
        );
      }
    }

    const weekBucket = Math.min(26, Math.floor(wi / 2));
    week.forEach((day, di) => {
      const y = graphY + di * pitch;
      const baseFill = palette.squares[day.level ?? 0];
      dayRects.push(
        `<rect class="cal cw${weekBucket}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="2.5" fill="${baseFill}"/>`
      );

      if (longestMap.has(day.date)) {
        const step = longestMap.get(day.date);
        const totalSteps = Math.max(1, longestMap.size);
        const delay = (1.6 + (step / totalSteps) * 1.8).toFixed(2);
        const cls = `ls${step}`;
        streakCss.push(`.${cls}{animation-delay:${delay}s;}`);
        dayRects.push(
          `<rect class="lst ${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="2.5" fill="${palette.squares[4]}" stroke="${palette.accent}" stroke-width="1"/>`
        );
      }
    });
  });

  const weekCss = [];
  for (let w = 0; w <= 26; w++) {
    weekCss.push(`.cw${w}{animation-delay:${(w * 0.045).toFixed(2)}s;}`);
  }

  // Day labels (Mon, Wed, Fri)
  const dayAxis = [
    { row: 1, label: 'Mon' },
    { row: 3, label: 'Wed' },
    { row: 5, label: 'Fri' },
  ]
    .map(
      (d) =>
        `<text x="${graphX - 10}" y="${(graphY + d.row * pitch + 9.5).toFixed(1)}" text-anchor="end" fill="${palette.secondary}" font-size="10.5">${d.label}</text>`
    )
    .join('\n');

  // Legend row under graph
  const legY = graphY + 7 * pitch + 24;
  const legendSquares = palette.squares
    .map(
      (col, idx) =>
        `<rect x="${graphX + 38 + idx * 16}" y="${legY - 10}" width="11.5" height="11.5" rx="2.5" fill="${col}"/>`
    )
    .join('');

  // Right coastal cycling by the sea mosaic panel (replaces the 3 stat boxes)
  const cyclePanel = buildCoastalCyclePanel(palette, mode, 900, 76, 348, 206);

  const extraCss = `
.cal{transform-box:fill-box;transform-origin:center;animation:calIn 14s cubic-bezier(.22,1,.36,1) infinite both;}
.lst{transform-box:fill-box;transform-origin:center;animation:streakLit 14s cubic-bezier(.22,1,.36,1) infinite both;}
${weekCss.join('\n')}
${streakCss.join('\n')}
${cyclePanel.css}
@keyframes calIn{
  0%{opacity:0;transform:scale(.35);}
  5%{opacity:1;transform:scale(1);}
  86%{opacity:1;transform:scale(1);}
  93%{opacity:0;transform:scale(.4);}
  100%{opacity:0;transform:scale(.35);}
}
@keyframes streakLit{
  0%,10%{opacity:0;transform:scale(.5);}
  15%{opacity:1;transform:scale(1.18);}
  20%{opacity:1;transform:scale(1);}
  85%{opacity:1;transform:scale(1);}
  92%{opacity:0;transform:scale(.5);}
  100%{opacity:0;transform:scale(.5);}
}
`;

  const body = `
${cardChrome({
  width,
  height,
  palette,
  label: 'streak',
  cmd: '52 weeks · seaside ride',
  sampleBadge: data.isSample,
})}
${cyclePanel.defs}
${monthLabels.join('\n')}
${dayAxis}
<g>${dayRects.join('')}</g>
<text x="${graphX}" y="${legY}" fill="${palette.secondary}" font-size="11">Less</text>
${legendSquares}
<text x="${graphX + 38 + 5 * 16 + 4}" y="${legY}" fill="${palette.secondary}" font-size="11">More</text>
${cyclePanel.svg}
`;

  return wrapSvg({
    width,
    height,
    fontCss,
    extraCss,
    body,
    title: 'Contribution Streak',
  });
}

// 9. FOOTER CARD (1280x120)
async function renderFooterCard(config, mode, fonts) {
  const width = 1280;
  const height = 120;
  const palette = config.theme[mode];

  const cmdText = '$ git push origin main';
  const doneText = 'Everything up-to-date';
  const fontCss = await createFontCss(`${cmdText}${doneText}`, fonts.f400, fonts.f700);

  const count = 48;
  const padX = 36;
  const gap = 4;
  const barW = width - padX * 2;
  const sqW = (barW - gap * (count - 1)) / count;
  const sqH = 16;
  const sqY = 74;

  const rects = [];
  const delays = [];
  for (let i = 0; i < count; i++) {
    const x = padX + i * (sqW + gap);
    const shade = Math.min(4, Math.max(1, 1 + Math.floor((i / count) * 4)));
    rects.push(
      `<rect x="${x.toFixed(1)}" y="${sqY}" width="${sqW.toFixed(1)}" height="${sqH}" rx="3.5" fill="${palette.squares[0]}"/>`
    );
    rects.push(
      `<rect class="pb p${i}" x="${x.toFixed(1)}" y="${sqY}" width="${sqW.toFixed(1)}" height="${sqH}" rx="3.5" fill="${palette.squares[shade]}"/>`
    );
    delays.push(`.p${i}{animation-delay:${(0.25 + i * 0.045).toFixed(2)}s;}`);
  }

  const extraCss = `
.pb{transform-box:fill-box;transform-origin:center;animation:barFill 10s cubic-bezier(.22,1,.36,1) infinite both;}
.done{animation:doneFade 10s ease-out infinite both;}
${delays.join('\n')}
@keyframes barFill{
  0%{opacity:0;transform:scale(.4);}
  5%{opacity:1;transform:scale(1);}
  84%{opacity:1;transform:scale(1);}
  92%{opacity:0;transform:scale(.4);}
  100%{opacity:0;transform:scale(.4);}
}
@keyframes doneFade{
  0%,24%{opacity:0;transform:translateX(8px);}
  31%{opacity:1;transform:translateX(0);}
  84%{opacity:1;transform:translateX(0);}
  92%{opacity:0;transform:translateX(6px);}
  100%{opacity:0;transform:translateX(8px);}
}
`;

  const body = `
${cardChrome({ width, height, palette })}
<circle cx="44" cy="40" r="4.5" fill="${palette.accent}"/>
<text x="58" y="45" fill="${palette.text}" font-size="15" font-weight="700"><tspan fill="${palette.accent}">$</tspan> git push origin main</text>
<text class="done" x="${width - 36}" y="45" text-anchor="end" fill="${palette.accent}" font-size="14" font-weight="700">${escXml(doneText)}</text>
${rects.join('\n')}
`;

  return wrapSvg({
    width,
    height,
    fontCss,
    extraCss,
    body,
    title: 'git push origin main — Everything up-to-date',
  });
}

// Optional: Projects & Links (rendered only when populated in profile/config.json)
async function renderProjectsHeading(config, mode, fonts) {
  const width = 1280;
  const height = 74;
  const palette = config.theme[mode];
  const fontCss = await createFontCss('projects featured repositories', fonts.f400, fonts.f700);
  const body = `
${cardChrome({ width, height, palette })}
<circle cx="34" cy="37" r="4.5" fill="${palette.accent}"/>
<text x="48" y="42" fill="${palette.text}" font-size="15" font-weight="700">projects</text>
<text x="136" y="42" fill="${palette.secondary}" font-size="13.5">featured repositories</text>
`;
  return wrapSvg({ width, height, fontCss, extraCss: '', body, title: 'Projects' });
}

async function renderProjectCard(config, project, mode, fonts) {
  const width = 630;
  const height = 190;
  const palette = config.theme[mode];
  const tags = (project.tags ?? []).slice(0, 3);
  const textUsed = `${project.name}${project.description}${project.language}${tags.join('')}`;
  const fontCss = await createFontCss(textUsed, fonts.f400, fonts.f700);

  let tagX = 32;
  const tagItems = tags
    .map((t) => {
      const tw = t.length * 7.8 + 20;
      const out = `<rect x="${tagX}" y="138" width="${tw.toFixed(1)}" height="24" rx="6" fill="${palette.accentSoft}" stroke="${palette.border}" stroke-width="1"/><text x="${(tagX + tw / 2).toFixed(1)}" y="154" text-anchor="middle" fill="${palette.accent}" font-size="11.5" font-weight="700">${escXml(t)}</text>`;
      tagX += tw + 8;
      return out;
    })
    .join('');

  const body = `
${cardChrome({ width, height, palette })}
<circle cx="38" cy="42" r="5" fill="${palette.accent}"/>
<text x="52" y="47" fill="${palette.text}" font-size="17" font-weight="700">${escXml(project.name)}</text>
<text x="${width - 32}" y="47" text-anchor="end" fill="${palette.secondary}" font-size="12.5" font-weight="700">${escXml(project.language || '')}</text>
<text x="32" y="92" fill="${palette.secondary}" font-size="14">${escXml(project.description || '')}</text>
${tagItems}
`;
  return wrapSvg({ width, height, fontCss, extraCss: '', body, title: project.name });
}

async function renderLinkCard(config, link, mode, fonts) {
  const width = 306;
  const height = 84;
  const palette = config.theme[mode];
  const fontCss = await createFontCss(`${link.label}${link.handle || ''}`, fonts.f400, fonts.f700);
  const iconObj = link.icon ? simpleIcons[link.icon] : null;
  const iconColor = iconObj?.hex ? adjustColorForMode(`#${iconObj.hex}`, mode) : palette.accent;
  const iconMarkup = iconObj
    ? `<svg x="26" y="28" width="28" height="28" viewBox="0 0 24 24"><path d="${iconObj.path}" fill="${iconColor}"/></svg>`
    : `<svg x="26" y="28" width="28" height="28" viewBox="0 0 24 24">${fallbackIconSvg(iconColor)}</svg>`;

  const body = `
${cardChrome({ width, height, palette })}
${iconMarkup}
<text x="68" y="41" fill="${palette.text}" font-size="15" font-weight="700">${escXml(link.label)}</text>
<text x="68" y="61" fill="${palette.secondary}" font-size="12">${escXml(link.handle || '')}</text>
`;
  return wrapSvg({ width, height, fontCss, extraCss: '', body, title: link.label });
}

function pictureTag({ name, alt, width = '100%', href = null, hashes = {} }) {
  const dv = hashes[`${name}-dark.svg`] ? `?v=${hashes[`${name}-dark.svg`]}` : '';
  const lv = hashes[`${name}-light.svg`] ? `?v=${hashes[`${name}-light.svg`]}` : '';
  const pic = `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg${dv}"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${name}-light.svg${lv}"><img alt="${escXml(alt)}" src="./profile/cards/${name}-dark.svg${dv}" width="${width}"></picture>`;
  return href ? `<a href="${escXml(href)}">${pic}</a>` : pic;
}

function buildReadme(config, hashes = {}) {
  const lines = [];
  lines.push(`<p align="center">`);
  lines.push(`  ${pictureTag({ name: 'header', alt: `${config.headerName} — ${config.role}`, hashes })}`);
  lines.push(`</p>`);
  lines.push('');

  lines.push(`<p align="center">`);
  lines.push(
    `  ${pictureTag({
      name: 'about',
      alt: `About ${config.headerName} (git log)`,
      href: config.websiteUrl || null,
      hashes,
    })}`
  );
  lines.push(`</p>`);
  lines.push('');

  lines.push(`<p align="center">`);
  lines.push(`  ${pictureTag({ name: 'stack', alt: 'Tech stack', hashes })}`);
  lines.push(`</p>`);
  lines.push('');

  lines.push(`<p align="center">`);
  lines.push(
    `  ${pictureTag({ name: 'scene', alt: 'Rainy night swinging swing mosaic', width: '49%', hashes })} ${pictureTag({ name: 'languages', alt: 'Top languages', width: '49%', hashes })}`
  );
  lines.push(`</p>`);
  lines.push('');

  lines.push(`<p align="center">`);
  lines.push(`  ${pictureTag({ name: 'streak', alt: 'Contribution streak graph', hashes })}`);
  lines.push(`</p>`);
  lines.push('');

  if (config.projects?.length) {
    lines.push(`<p align="center">`);
    lines.push(`  ${pictureTag({ name: 'projects-heading', alt: 'Featured projects', hashes })}`);
    lines.push(`</p>`);
    lines.push('');
    for (let i = 0; i < config.projects.length; i += 2) {
      const a = config.projects[i];
      const b = config.projects[i + 1];
      lines.push(`<p align="center">`);
      const p1 = pictureTag({ name: `project-${i}`, alt: a.name, width: '49%', href: a.url, hashes });
      const p2 = b
        ? ` ${pictureTag({ name: `project-${i + 1}`, alt: b.name, width: '49%', href: b.url, hashes })}`
        : '';
      lines.push(`  ${p1}${p2}`);
      lines.push(`</p>`);
      lines.push('');
    }
  }

  if (config.links?.length) {
    lines.push(`<p align="center">`);
    const btns = config.links.map((l, idx) =>
      pictureTag({ name: `link-${idx}`, alt: l.label, width: '23%', href: l.url, hashes })
    );
    lines.push(`  ${btns.join(' ')}`);
    lines.push(`</p>`);
    lines.push('');
  }

  lines.push(`<p align="center">`);
  lines.push(`  ${pictureTag({ name: 'footer', alt: 'git push origin main — Everything up-to-date', hashes })}`);
  lines.push(`</p>`);
  lines.push('');

  return lines.join('\n');
}

function validateSvg(svg, filename) {
  if (!svg.startsWith('<?xml') || !svg.includes('<svg ') || !svg.trim().endsWith('</svg>')) {
    throw new Error(`Invalid SVG structure in ${filename}`);
  }
  if (/<script\b/i.test(svg)) {
    throw new Error(`Disallowed <script> tag in ${filename}`);
  }
  if (/:hover\b/i.test(svg)) {
    throw new Error(`Disallowed :hover rule in ${filename}`);
  }
  if (/@import\b|url\(["']?https?:/i.test(svg)) {
    throw new Error(`Disallowed external URL in ${filename}`);
  }
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const data = await loadGitHubData(config.username);
  const [f400, f700] = await Promise.all([
    fs.readFile(FONT_400_PATH),
    fs.readFile(FONT_700_PATH),
  ]);
  const fonts = { f400, f700 };
  const avatarGrid = await extractAvatarGrid(config.avatar, config.avatarCrop);

  await fs.mkdir(CARDS_DIR, { recursive: true });
  // Remove stale card SVGs before writing fresh ones
  const existing = await fs.readdir(CARDS_DIR);
  await Promise.all(
    existing.filter((f) => f.endsWith('.svg')).map((f) => fs.unlink(path.join(CARDS_DIR, f)))
  );

  const written = [];
  const hashes = {};
  for (const mode of ['light', 'dark']) {
    const cards = [
      ['header', await renderHeaderCard(config, mode, avatarGrid, fonts)],
      ['about', await renderAboutCard(config, mode, fonts)],
      ['stack', await renderStackCard(config, mode, fonts)],
      ['scene', await renderRainySwingCard(config, mode, fonts)],
      ['languages', await renderLanguagesCard(config, data, mode, fonts)],
      ['streak', await renderStreakCard(config, data, mode, fonts)],
      ['footer', await renderFooterCard(config, mode, fonts)],
    ];

    if (config.projects?.length) {
      cards.push(['projects-heading', await renderProjectsHeading(config, mode, fonts)]);
      for (let i = 0; i < config.projects.length; i++) {
        cards.push([`project-${i}`, await renderProjectCard(config, config.projects[i], mode, fonts)]);
      }
    }

    if (config.links?.length) {
      for (let i = 0; i < config.links.length; i++) {
        cards.push([`link-${i}`, await renderLinkCard(config, config.links[i], mode, fonts)]);
      }
    }

    for (const [name, svg] of cards) {
      const filename = `${name}-${mode}.svg`;
      validateSvg(svg, filename);
      await fs.writeFile(path.join(CARDS_DIR, filename), svg, 'utf8');
      hashes[filename] = shortHash(svg);
      written.push(`${filename} (${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB)`);
    }
  }

  const readme = buildReadme(config, hashes);
  await fs.writeFile(README_PATH, readme, 'utf8');

  console.log(
    `Rendered ${written.length} valid SVG cards (${data.isSample ? 'sample data' : 'live GitHub data'}) and updated README.md:`
  );
  for (const w of written) console.log(`  - ${w}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
