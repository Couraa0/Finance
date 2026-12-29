import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const CARDS_DIR = path.join(__dirname, 'cards');
const ASSETS_PATH = path.join(__dirname, 'assets.json');

const GUTTER = 8;
const GUTTER_Y = 8;
const R = { card: 30, pad: 20, tile: 16, chip: 8 };

// RF-V1 Royal-Periwinkle & 3D Mascot Soft-Gradient Palette (#C3D7FC · #2875FB · #1E3FB2 · #030E50)
const PAL = {
  midnight: '#030E50',
  obsidian: '#061342',
  navyCard: '#0B1D69',
  navyGlass: '#132B85',
  royal: '#2875FB',
  cobalt: '#1E3FB2',
  sky: '#5C95FC',
  skyGlow: '#93B8FD',
  periwinkle: '#C3D7FC',
  ice: '#E6F0FF',
  emerald: '#10B981',
  emeraldDeep: '#065F46',
  gold: '#FBBF24',
  goldLight: '#FDE68A',
  goldDeep: '#D97706',
  rose: '#EC4899',
  indigo: '#6366F1',
  white: '#FFFFFF',
  snow: '#F6F8FD',
};

const THEMES = {
  light: {
    name: 'light',
    surface: '#FFFFFF',
    surfaceAlt: '#F6F8FD',
    stroke: '#DCE7FA',
    tile: '#F4F7FE',
    tileStroke: '#DCE6FA',
    grid: '#C3D7FC',
    gridOpacity: 0.48,
    text: '#0F172A',
    muted: '#475569',
    faint: '#64748B',
    accentText: '#2875FB',
    accentAlt: '#1E3FB2',
    pillBg: '#EEF4FF',
    pillStroke: '#C3D7FC',
  },
  dark: {
    name: 'dark',
    surface: '#081544',
    surfaceAlt: '#030E50',
    stroke: '#1E3FB2',
    tile: '#0D2063',
    tileStroke: '#2244B8',
    grid: '#93B8FD',
    gridOpacity: 0.08,
    text: '#F8FAFC',
    muted: '#D4E2FC',
    faint: '#93AEDB',
    accentText: '#93B8FD',
    accentAlt: '#FBBF24',
    pillBg: '#12297A',
    pillStroke: '#2875FB',
  },
};

const CYCLE = ['#2875FB', '#10B981', '#6366F1', '#F59E0B', '#EC4899', '#0EA5E9'];

const KEYFRAMES = `
.rise{animation:rise .7s cubic-bezier(.2,.8,.2,1) both}
.fade{animation:fade .8s ease-out both}
.pop{transform-box:fill-box;transform-origin:center;animation:pop .7s cubic-bezier(.3,1.35,.5,1) both}
.spin{transform-box:fill-box;transform-origin:center;animation:spin .9s cubic-bezier(.2,.8,.2,1) both}
.float{animation:float 6.5s ease-in-out infinite alternate}
.floatSlow{animation:floatSlow 8s ease-in-out infinite alternate}
.pulse{transform-box:fill-box;transform-origin:center;animation:pulse 2.4s ease-out infinite}
.shine{animation:shine 1.3s cubic-bezier(.4,0,.2,1) both}
@keyframes rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes pop{from{opacity:0;transform:scale(.45)}to{opacity:1;transform:none}}
@keyframes spin{from{opacity:0;transform:rotate(-38deg) scale(.6)}to{opacity:1;transform:none}}
@keyframes float{from{transform:translate(0,0)}to{transform:translate(5px,-8px)}}
@keyframes floatSlow{from{transform:translate(0,0)}to{transform:translate(-5px,7px)}}
@keyframes pulse{0%{opacity:.65;transform:scale(1)}70%,100%{opacity:0;transform:scale(2.6)}}
@keyframes shine{from{transform:translateX(0)}to{transform:translateX(var(--to))}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

const FONT_DISPLAY = '"Sora", "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const FONT_BODY = '"Manrope", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const FONT_MONO = '"Space Grotesk", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const n2 = (v) => +Number(v).toFixed(2);

let clipUid = 0;
const nextId = (prefix) => `${prefix}${++clipUid}`;

function approxWidth(str, size, mono = false) {
  const factor = mono ? 0.6 : 0.54;
  return Math.ceil(String(str).length * size * factor);
}

function truncateText(str, max) {
  const s = String(str || '');
  return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s;
}

function wrapLines(str, maxChars, maxLines = 2) {
  const words = String(str || '').trim().split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length <= maxChars) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,;:\s]*$/, '') + '…';
  }
  return lines;
}

function sqPath(x, y, w, h, r) {
  if (r >= Math.min(w, h) / 2 - 0.01) {
    const c = Math.min(w, h) / 2;
    return w >= h
      ? `M${n2(x + c)} ${n2(y)}H${n2(x + w - c)}A${n2(c)} ${n2(c)} 0 0 1 ${n2(x + w - c)} ${n2(y + h)}H${n2(x + c)}A${n2(c)} ${n2(c)} 0 0 1 ${n2(x + c)} ${n2(y)}Z`
      : `M${n2(x)} ${n2(y + c)}A${n2(c)} ${n2(c)} 0 0 1 ${n2(x + w)} ${n2(y + c)}V${n2(y + h - c)}A${n2(c)} ${n2(c)} 0 0 1 ${n2(x)} ${n2(y + h - c)}Z`;
  }
  const a = Math.min(r * 1.25, w / 2, h / 2);
  const k = a * 0.09;
  const X = x + w;
  const Y = y + h;
  return (
    `M${n2(x + a)} ${n2(y)}H${n2(X - a)}C${n2(X - k)} ${n2(y)} ${n2(X)} ${n2(y + k)} ${n2(X)} ${n2(y + a)}` +
    `V${n2(Y - a)}C${n2(X)} ${n2(Y - k)} ${n2(X - k)} ${n2(Y)} ${n2(X - a)} ${n2(Y)}` +
    `H${n2(x + a)}C${n2(x + k)} ${n2(Y)} ${n2(x)} ${n2(Y - k)} ${n2(x)} ${n2(Y - a)}` +
    `V${n2(y + a)}C${n2(x)} ${n2(y + k)} ${n2(x + k)} ${n2(y)} ${n2(x + a)} ${n2(y)}Z`
  );
}

function sq(x, y, w, h, { r = R.tile, fill = 'none', stroke, sw = 1, opacity, cls = '', style = '' } = {}) {
  const rr = r === 'pill' ? h / 2 : r;
  return `<path d="${sqPath(x, y, w, h, rr)}" fill="${fill}"${
    stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''
  }${opacity != null ? ` fill-opacity="${opacity}"` : ''}${cls ? ` class="${cls}"` : ''}${style ? ` style="${style}"` : ''}/>`;
}

function txt(x, y, str, { mono = false, display = false, size = 14, weight = 500, fill, anchor = 'start', opacity = 1, cls = '', delay, ls } = {}) {
  const fam = mono ? FONT_MONO : display ? FONT_DISPLAY : FONT_BODY;
  const style = delay != null ? ` style="animation-delay:${delay.toFixed(2)}s"` : '';
  const tracking = ls != null ? ls : display ? -0.026 * size : mono ? 0.03 * size : 0;
  return `<text x="${n2(x)}" y="${n2(y)}" font-family="${esc(fam)}" font-size="${size}" font-weight="${weight}" letter-spacing="${n2(tracking)}" fill="${fill}"${
    anchor !== 'start' ? ` text-anchor="${anchor}"` : ''
  }${opacity !== 1 ? ` fill-opacity="${opacity}"` : ''}${cls ? ` class="${cls}"` : ''}${style}>${esc(str)}</text>`;
}

function pill(x, y, str, { fill, color, stroke, size = 10.2, h = 24, mono = true, padX = 11, cls = '', delay } = {}) {
  const s = String(str);
  const w = approxWidth(s, size, mono) + padX * 2;
  const style = delay != null ? ` style="animation-delay:${delay.toFixed(2)}s"` : '';
  const inner =
    sq(x, y, w, h, { r: 'pill', fill, stroke }) +
    txt(x + padX, y + h / 2 + size * 0.35, s, { mono, size, weight: 700, fill: color });
  return { w, markup: cls ? `<g class="${cls}"${style}>${inner}</g>` : inner };
}

function sparkle(cx, cy, r, fill, cls = 'spin', delay = 0.35) {
  const k = n2(r * 0.22);
  const d = `M${cx} ${cy - r}Q${cx + k} ${cy - k} ${cx + r} ${cy}Q${cx + k} ${cy + k} ${cx} ${cy + r}Q${cx - k} ${cy + k} ${cx - r} ${cy}Q${cx - k} ${cy - k} ${cx} ${cy - r}Z`;
  return `<path d="${d}" fill="${fill}" class="${cls}" style="animation-delay:${delay.toFixed(2)}s"/>`;
}

function arrowBadge(x, y, { fill, color, stroke, s = 26, cls = 'pop', delay = 0.2 } = {}) {
  const cx = n2(x + s / 2);
  const cy = n2(y + s / 2);
  const d = `M${n2(cx - 4)} ${n2(cy + 4)}L${n2(cx + 4)} ${n2(cy - 4)}M${n2(cx - 2)} ${n2(cy - 4)}H${n2(cx + 4)}V${n2(cy + 2)}`;
  return `<g class="${cls}" style="animation-delay:${delay.toFixed(2)}s">${sq(x, y, s, s, { r: 'pill', fill, stroke })}<path d="${d}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

function rings(cx, cy, r0, stroke, count = 3, step = 14, sw = 1.2, opacity = 0.2) {
  let out = '';
  for (let i = 0; i < count; i++) {
    out += `<circle cx="${cx}" cy="${cy}" r="${r0 + i * step}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-opacity="${opacity}"/>`;
  }
  return out;
}

function graphGrid(w, h, color, opacity = 0.22, step = 28) {
  const pid = nextId('gp');
  return `<defs><pattern id="${pid}" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><path d="M ${step} 0 L 0 0 0 ${step}" fill="none" stroke="${color}" stroke-width="1" stroke-opacity="${opacity}"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#${pid})"/>`;
}

// Soft Dreamy Periwinkle Dot-Cloud Pattern (Matches RF-V1 Soft-Gradient Mascot UI)
function softDotGrid(w, h, color = '#93B8FD', opacity = 0.14, size = 32) {
  const pid = nextId('sdot');
  return `<defs>
    <pattern id="${pid}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">
      <circle cx="${size / 2}" cy="${size / 2}" r="1.6" fill="${color}" fill-opacity="${opacity}"/>
    </pattern>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#${pid})"/>`;
}

function dots(x, y, cols = 4, rows = 3, gap = 10, r = 2, fill = '#FFFFFF', opacity = 0.25) {
  let out = '';
  for (let r0 = 0; r0 < rows; r0++) {
    for (let c0 = 0; c0 < cols; c0++) {
      out += `<circle cx="${x + c0 * gap}" cy="${y + r0 * gap}" r="${r}" fill="${fill}" fill-opacity="${opacity}"/>`;
    }
  }
  return out;
}

// Non-square Circular RF-V1 3D Cloud-Cat Mascot + Gold Coin App Icon (Matches public/icon.svg 1:1)
function rfMascotMedallion(cx, cy, r, cls = 'pop', delay = 0.2) {
  const rimId = nextId('mrim');
  const skyId = nextId('msky');
  const bodyId = nextId('mbody');
  const earId = nextId('mear');
  const goldId = nextId('mgold');
  const s = r / 256;
  const tx = n2(cx - r);
  const ty = n2(cy - r);
  return `<defs>
    <linearGradient id="${rimId}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="35%" stop-color="#DCE8FF"/>
      <stop offset="70%" stop-color="#75A7FF"/>
      <stop offset="100%" stop-color="#1E3FB2"/>
    </linearGradient>
    <linearGradient id="${skyId}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#68A0FF"/>
      <stop offset="44%" stop-color="#2875FB"/>
      <stop offset="80%" stop-color="#1E3FB2"/>
      <stop offset="100%" stop-color="#0B1B69"/>
    </linearGradient>
    <linearGradient id="${bodyId}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="60%" stop-color="#F1F6FF"/>
      <stop offset="100%" stop-color="#C3D7FC"/>
    </linearGradient>
    <linearGradient id="${earId}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#93B8FD"/>
      <stop offset="100%" stop-color="#4B88FA"/>
    </linearGradient>
    <linearGradient id="${goldId}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="50%" stop-color="#FBBF24"/>
      <stop offset="100%" stop-color="#D97706"/>
    </linearGradient>
  </defs>
  <g class="${cls}" style="animation-delay:${delay.toFixed(2)}s">
    <g transform="translate(${tx} ${ty}) scale(${n2(s)})">
      <circle cx="256" cy="256" r="244" fill="url(#${rimId})"/>
      <circle cx="256" cy="256" r="227" fill="url(#${skyId})"/>
      <path d="M 142 204 L 128 134 C 126 122 138 114 149 120 L 204 154 Z" fill="url(#${bodyId})"/>
      <path d="M 148 192 L 139 143 C 138 137 144 133 149 136 L 188 160 Z" fill="url(#${earId})"/>
      <path d="M 370 204 L 384 134 C 386 122 374 114 363 120 L 308 154 Z" fill="url(#${bodyId})"/>
      <path d="M 364 192 L 373 143 C 374 137 368 133 363 136 L 324 160 Z" fill="url(#${earId})"/>
      <path d="M 164 366 C 118 366 92 332 92 288 C 92 254 112 225 142 214 C 154 166 199 136 256 136 C 313 136 358 166 370 214 C 400 225 420 254 420 288 C 420 332 394 366 348 366 Z" fill="url(#${bodyId})"/>
      <ellipse cx="152" cy="292" rx="20" ry="11" fill="#FB7185" fill-opacity="0.38"/>
      <ellipse cx="360" cy="292" rx="20" ry="11" fill="#FB7185" fill-opacity="0.38"/>
      <ellipse cx="198" cy="256" rx="26" ry="30" fill="#030E50"/>
      <circle cx="189" cy="244" r="9.5" fill="#FFFFFF"/>
      <circle cx="208" cy="267" r="4.2" fill="#C3D7FC"/>
      <ellipse cx="314" cy="256" rx="26" ry="30" fill="#030E50"/>
      <circle cx="305" cy="244" r="9.5" fill="#FFFFFF"/>
      <circle cx="324" cy="267" r="4.2" fill="#C3D7FC"/>
      <path d="M 237 284 Q 256 303 275 284" stroke="#030E50" stroke-width="11" stroke-linecap="round" fill="none"/>
      <circle cx="358" cy="356" r="54" fill="url(#${goldId})"/>
      <circle cx="358" cy="356" r="43" fill="none" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="3"/>
      <line x1="358" y1="322" x2="358" y2="390" stroke="#FFFFFF" stroke-width="8.5" stroke-linecap="round"/>
      <path d="M 374 340 C 374 331 367 327 357 327 C 346 327 339 332 339 341 C 339 351 348 354 358 358 C 368 362 377 366 377 376 C 377 386 369 391 357 391 C 346 391 339 386 338 378" fill="none" stroke="#FFFFFF" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="176" cy="364" rx="24" ry="17" fill="#FFFFFF"/>
      <ellipse cx="304" cy="360" rx="23" ry="17" transform="rotate(-14 304 360)" fill="#FFFFFF"/>
      <path d="M 408 102 L 416 122 L 436 130 L 416 138 L 408 158 L 400 138 L 380 130 L 400 122 Z" fill="url(#${goldId})"/>
    </g>
  </g>`;
}

const SOCIAL_PATHS = {
  finance: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 14.93V18a1 1 0 1 1-2 0v-1.08A4.5 4.5 0 0 1 7.5 13a1 1 0 1 1 2 0c0 .83.9 1.5 2 1.5s2-.67 2-1.5c0-.74-.72-1.2-2.28-1.58C9.07 10.9 7.5 10.02 7.5 8.25c0-1.64 1.38-2.97 3.5-3.2V4a1 1 0 1 1 2 0v1.07c1.78.28 3 1.47 3 2.93a1 1 0 1 1-2 0c0-.66-.78-1.25-1.75-1.25S10 7.4 10 8.15c0 .68.67 1.1 2.25 1.48 2.2.53 3.75 1.42 3.75 3.37 0 1.82-1.26 3.35-3 3.93Z',
  github: 'M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55 0-.27-.01-1-.02-1.96-3.2.7-3.87-1.54-3.87-1.54-.52-1.33-1.27-1.68-1.27-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.75 1.18 1.75 1.18 1.02 1.75 2.68 1.24 3.33.95.1-.74.4-1.24.72-1.53-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.16 1.18a10.9 10.9 0 0 1 5.76 0c2.19-1.49 3.16-1.18 3.16-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.25 5.67.41.35.78 1.05.78 2.12 0 1.53-.01 2.76-.01 3.14 0 .31.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z',
  linkedin: 'M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0Z',
  instagram: 'M12 2.16c3.2 0 3.58.01 4.85.07 3.25.15 4.77 1.69 4.92 4.92.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.15 3.23-1.66 4.77-4.92 4.92-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92-.06-1.27-.07-1.65-.07-4.85s.01-3.58.07-4.85C2.38 3.92 3.9 2.38 7.15 2.23 8.42 2.17 8.8 2.16 12 2.16ZM12 0C8.74 0 8.33.01 7.05.07 2.7.27.27 2.7.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.2 4.36 2.62 6.78 6.98 6.98 1.28.06 1.69.07 4.95.07s3.67-.01 4.95-.07c4.35-.2 6.78-2.62 6.98-6.98.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.2-4.35-2.62-6.78-6.98-6.98C15.67.01 15.26 0 12 0Zm0 5.84a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.41-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88Z',
  portfolio: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.93 6h-3.17a14.4 14.4 0 0 0-1.48-3.64A8.03 8.03 0 0 1 18.93 8ZM12 4.04c.93 1.2 1.68 2.52 2.13 3.96H9.87c.45-1.44 1.2-2.76 2.13-3.96ZM4.26 14a7.8 7.8 0 0 1 0-4h3.58a15.3 15.3 0 0 0-.14 2c0 .68.05-1.35.14 2H4.26Zm.81 2h3.17c.36 1.32.86 2.54 1.48 3.64A8.03 8.03 0 0 1 5.07 16Zm3.17-8H5.07a8.03 8.03 0 0 1 4.65-3.64A14.4 14.4 0 0 0 8.24 8ZM12 19.96c-.93-1.2-1.68-2.52-2.13-3.96h4.26c-.45 1.44-1.2 2.76-2.13 3.96ZM14.48 14H9.52a13.4 13.4 0 0 1-.17-2c0-.68.06-1.35.17-2h4.96c.11.65.17 1.32.17 2s-.06 1.35-.17 2Zm-.2 5.64c.62-1.1 1.12-2.32 1.48-3.64h3.17a8.03 8.03 0 0 1-4.65 3.64ZM16.16 14c.09-.65.14-1.32.14-2s-.05-1.35-.14-2h3.58a7.8 7.8 0 0 1 0 4h-3.58Z',
  email: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 2v.51l8 5 8-5V6H4Zm0 12h16V8.86l-7.47 4.67a1 1 0 0 1-1.06 0L4 8.86V18Z',
  whatsapp: 'M12 2a10 10 0 0 0-8.66 15l-1.3 4.74 4.86-1.28A10 10 0 1 0 12 2Zm5.43 14.12c-.23.64-1.34 1.22-1.84 1.3-.49.08-.95.36-3.19-.52-2.7-1.06-4.42-3.79-4.55-3.97-.13-.18-1.09-1.45-1.09-2.77s.69-1.97.94-2.23c.24-.27.53-.34.71-.34h.51c.17 0 .39-.06.61.47.23.54.77 1.88.84 2.02.07.13.11.29.02.47-.09.18-.13.29-.27.45-.13.15-.28.34-.4.46-.13.13-.27.27-.12.53.16.27.69 1.14 1.48 1.84 1.02.91 1.88 1.19 2.15 1.33.27.13.43.11.58-.07.16-.18.67-.78.85-1.05.18-.27.36-.22.6-.13.25.09 1.56.74 1.83.87.27.13.45.2.51.31.07.11.07.64-.16 1.28Z',
  bio: 'M10.59 13.41a2 2 0 0 1 0-2.82l3.18-3.18a4 4 0 0 1 5.66 5.66l-1.41 1.41a1 1 0 1 1-1.42-1.41l1.42-1.42a2 2 0 1 0-2.83-2.82l-3.18 3.18a2 2 0 0 1-2.82 0h.4Zm2.82-2.82a2 2 0 0 1 0 2.82l-3.18 3.18a4 4 0 0 1-5.66-5.66l1.41-1.41a1 1 0 0 1 1.42 1.41l-1.42 1.42a2 2 0 0 0 2.83 2.82l3.18-3.18a2 2 0 0 1 2.82 0h-.4Z',
};

function brandIcon(key, x, y, size, fill) {
  const d = SOCIAL_PATHS[key] || SOCIAL_PATHS.portfolio;
  const s = n2(size / 24);
  return `<g transform="translate(${n2(x)} ${n2(y)}) scale(${s})"><path d="${d}" fill="${fill}"/></g>`;
}

function customTechSvg(key, ix, iy, size, theme) {
  if (key === 'webcrypto') {
    const bg = theme.name === 'dark' ? '#0B2E2B' : '#ECFDF5';
    const fg = '#10B981';
    return (
      sq(ix, iy, size, size, { r: 9, fill: bg, stroke: fg, sw: 1.2 }) +
      `<g transform="translate(${n2(ix + 7)} ${n2(iy + 6)}) scale(${n2((size - 14) / 24)})">
        <path d="M12 2L4 5.5v6.1c0 5.1 3.4 9.8 8 10.9 4.6-1.1 8-5.8 8-10.9V5.5L12 2Zm0 6a2.5 2.5 0 0 1 1.2 4.7V16h-2.4v-3.3A2.5 2.5 0 0 1 12 8Z" fill="${fg}"/>
      </g>`
    );
  }
  if (key === 'pwa') {
    const bg = theme.name === 'dark' ? '#12297A' : '#EEF4FF';
    const fg = theme.name === 'dark' ? '#93B8FD' : '#2875FB';
    return (
      sq(ix, iy, size, size, { r: 9, fill: bg, stroke: fg, sw: 1.2 }) +
      txt(ix + size / 2, iy + size / 2 + 3.8, 'PWA', {
        mono: true,
        size: 10.5,
        weight: 800,
        fill: fg,
        anchor: 'middle',
      })
    );
  }
  return sq(ix, iy, size, size, { r: 9, fill: theme.surface, stroke: theme.tileStroke });
}

function svgCard(w, h, body, title, { bg, stroke, decor = '' }) {
  clipUid = 0;
  const W = w + GUTTER * 2;
  const H = h + GUTTER_Y * 2;
  const card = sqPath(0, 0, w, h, R.card);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${KEYFRAMES}</style>
<defs><clipPath id="card"><path d="${card}"/></clipPath></defs>
<g transform="translate(${GUTTER} ${GUTTER_Y})">
<path d="${card}" fill="${bg}"${stroke ? ` stroke="${stroke}" stroke-width="1"` : ''}/>
<g clip-path="url(#card)">${decor}</g>
${body}
</g>
</svg>`;
}

const readJson = async (filePath) => {
  const raw = await readFile(filePath, 'utf8');
  return JSON.parse(raw.replace(/^\uFEFF/, ''));
};

// ============================================================================
// 1. HERO SHOWCASE BANNER (RF-V1 SOFT-GRADIENT SKY CARD + ALL 6 3D MASCOTS)
// ============================================================================

function drawHero(assets) {
  const w = 884;
  const h = 436;
  const P = 38;
  const avs = assets?.avatars || {};

  const bgGradId = nextId('herobg');
  const orbPeriId = nextId('orbperi');
  const orbGoldId = nextId('orbgold');
  const textGradId = nextId('titlegrad');
  const shineClipId = nextId('shineclip');
  const shineGradId = nextId('shinegrad');
  const skyCardGradId = nextId('skycard');

  const mascotList = [
    { id: 'cielo', name: 'Cielo', ring: '#93B8FD' },
    { id: 'momo', name: 'Momo', ring: '#60A5FA' },
    { id: 'minty', name: 'Minty', ring: '#6EE7B7' },
    { id: 'bubu', name: 'Bubu', ring: '#C4B5FD' },
    { id: 'coco', name: 'Coco', ring: '#FDBA74' },
    { id: 'kero', name: 'Kero', ring: '#86EFAC' },
  ];

  const mascotClipDefs = mascotList
    .map((m, idx) => {
      const mx = 528 + idx * 54;
      return `<clipPath id="mclip_${m.id}"><circle cx="${mx + 22}" cy="340" r="19"/></clipPath>`;
    })
    .join('');

  const decor = [
    `<defs>
      <linearGradient id="${bgGradId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#030E50"/>
        <stop offset="52%" stop-color="#132D8E"/>
        <stop offset="100%" stop-color="#2875FB"/>
      </linearGradient>
      <radialGradient id="${orbPeriId}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#C3D7FC" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#C3D7FC" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${orbGoldId}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FDE047" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="#FDE047" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${textGradId}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#C3D7FC"/>
        <stop offset="54%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#FDE047"/>
      </linearGradient>
      <linearGradient id="${skyCardGradId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1E3FB2"/>
        <stop offset="50%" stop-color="#2875FB"/>
        <stop offset="100%" stop-color="#5C95FC"/>
      </linearGradient>
      ${mascotClipDefs}
    </defs>`,
    softDotGrid(w, h, '#C3D7FC', 0.16, 30),
    `<circle cx="716" cy="146" r="224" fill="url(#${orbPeriId})" class="float"/>`,
    `<circle cx="806" cy="340" r="170" fill="url(#${orbGoldId})" class="floatSlow"/>`,
    rings(686, 178, 144, '#C3D7FC', 2, 18, 1.1, 0.16),
    sparkle(504, 92, 11, '#FDE047', 'spin', 0.35),
    sparkle(858, 286, 12, '#C3D7FC', 'spin', 0.5),
  ].join('');

  // Top-right Live PWA pill
  const liveText = 'RF-V1 · FINANCE.MRAKHA.MY.ID';
  const liveW = approxWidth(liveText, 9.8, true) + 38;
  const liveX = w - P - liveW;
  const livePill = [
    `<g class="pop" style="animation-delay:0.2s">`,
    sq(liveX, P - 10, liveW, 28, { r: 'pill', fill: '#081C63', stroke: '#34D399' }),
    `<circle cx="${liveX + 16}" cy="${P + 4}" r="4" fill="#34D399"/>`,
    `<circle class="pulse" style="animation-delay:1s" cx="${liveX + 16}" cy="${P + 4}" r="4" fill="#34D399"/>`,
    txt(liveX + 27, P + 8, liveText, { mono: true, size: 9.8, weight: 700, fill: '#A7F3D0' }),
    `</g>`,
  ].join('');

  // Right-side Soft-Gradient Mascot UI Card + 5-Segment Monthly Budget Bar
  const vx = 528;
  const vy = 76;
  const vw = 318;
  const vh = 212;

  const segments = [0, 1, 2, 3, 4]
    .map((s) =>
      sq(vx + 18 + s * 57.5, vy + 174, 51.5, 9, {
        r: 'pill',
        fill: s < 4 ? '#FDE047' : '#FFFFFF',
        opacity: s < 4 ? 1 : 0.25,
      })
    )
    .join('');

  const mascotLineup = [
    `<g class="rise" style="animation-delay:0.32s">`,
    sq(528, 300, 318, 98, { r: 22, fill: '#091A5E', stroke: '#4B88FA', sw: 1 }),
    txt(544, 317, '6 CUSTOM 3D MASCOT BUDDIES', { mono: true, size: 8, weight: 800, fill: '#C3D7FC' }),
    txt(830, 317, 'ONBOARDING · PROFILE', { mono: true, size: 7.5, weight: 700, fill: '#FDE68A', anchor: 'end' }),
    ...mascotList.map((m, idx) => {
      const mx = 532 + idx * 51.5;
      const uri = avs[m.id] || '';
      const clipId = nextId(`mc_${m.id}`);
      return [
        `<defs><clipPath id="${clipId}"><circle cx="${mx + 22}" cy="350" r="19"/></clipPath></defs>`,
        `<circle cx="${mx + 22}" cy="350" r="21" fill="${m.ring}"/>`,
        `<circle cx="${mx + 22}" cy="350" r="19.5" fill="#FFFFFF"/>`,
        uri
          ? `<g clip-path="url(#${clipId})"><image href="${uri}" x="${mx + 3}" y="331" width="38" height="38" preserveAspectRatio="xMidYMid slice"/></g>`
          : '',
        txt(mx + 22, 386, m.name, { display: true, size: 8.8, weight: 700, fill: '#E6F0FF', anchor: 'middle' }),
      ].join('');
    }),
    `</g>`,
  ].join('');

  const vaultMockup = [
    `<g class="rise" style="animation-delay:0.22s">`,
    sq(vx + 6, vy + 10, vw, vh, { r: 26, fill: '#02082E', opacity: 0.42 }),
    sq(vx, vy, vw, vh, { r: 26, fill: `url(#${skyCardGradId})`, stroke: '#C3D7FC', sw: 1.2 }),
    rfMascotMedallion(vx + 27, vy + 27, 12, 'pop', 0.28),
    txt(vx + 45, vy + 24, 'PAGI / SORE · RF-V1', { mono: true, size: 8.8, weight: 800, fill: '#FFFFFF' }),
    txt(vx + 45, vy + 36, 'DEFAULT MASKED BALANCE', { mono: true, size: 7.4, weight: 600, fill: '#E6F0FF', opacity: 0.88 }),
    sq(vx + vw - 94, vy + 15, 78, 23, { r: 'pill', fill: '#FFFFFF', stroke: '#C3D7FC', sw: 0.9 }),
    txt(vx + vw - 55, vy + 30, 'INTIP SALDO ▾', { mono: true, size: 7.8, weight: 800, fill: '#1E3FB2', anchor: 'middle' }),

    txt(vx + 18, vy + 64, 'TOTAL SALDO AKTIF', { mono: true, size: 8, weight: 700, fill: '#DCE8FF' }),
    txt(vx + 18, vy + 94, 'Rp •••••••', { mono: true, size: 26, weight: 800, fill: '#FFFFFF' }),
    sq(vx + 18, vy + 106, 108, 22, { r: 'pill', fill: '#065F46', stroke: '#6EE7B7', sw: 0.9 }),
    txt(vx + 72, vy + 120.5, '▲ Surplus +34%', { mono: true, size: 8.2, weight: 700, fill: '#D1FAE5', anchor: 'middle' }),
    sq(vx + 132, vy + 106, 94, 22, { r: 'pill', fill: '#132D8E', stroke: '#C3D7FC', sw: 0.8 }),
    txt(vx + 179, vy + 120.5, '2 Aktif · 1 Excl', { mono: true, size: 8, weight: 700, fill: '#FFFFFF', anchor: 'middle' }),

    // Mini Sparkline
    `<path d="M${vx + 236} ${vy + 94} C${vx + 248} ${vy + 92}, ${vx + 258} ${vy + 74}, ${vx + 270} ${vy + 78} C${vx + 282} ${vy + 82}, ${vx + 290} ${vy + 58}, ${vx + 300} ${vy + 54}" fill="none" stroke="#FDE047" stroke-width="2.5" stroke-linecap="round"/>`,
    `<circle cx="${vx + 300}" cy="${vy + 54}" r="3.5" fill="#FDE047"/>`,

    // 5-Segment Monthly Budget Mascot Progress Bar inside Card
    sq(vx + 12, vy + 142, vw - 24, 54, { r: 16, fill: '#102A83', stroke: '#75A7FF', opacity: 0.88 }),
    txt(vx + 20, vy + 162, 'MONTHLY BUDGET PROGRESS', { mono: true, size: 8, weight: 800, fill: '#DCE8FF' }),
    txt(vx + vw - 20, vy + 162, '72% AMAN', { mono: true, size: 8, weight: 800, fill: '#FDE68A', anchor: 'end' }),
    segments,
    `</g>`,
    mascotLineup,
  ].join('');

  // Left-side Editorial Display Title + Shimmer
  const y1 = 130;
  const y2 = 194;
  const financeWord = txt(P - 2, y2, 'Rakha Finance', {
    display: true,
    size: 54,
    weight: 800,
    fill: `url(#${textGradId})`,
  });

  const tags = ['RF-V1 App', 'PIN + Intip Saldo', 'AI Struk OCR', '4 Tema Warna'];
  let px = P;
  const tagPills = tags
    .map((label, idx) => {
      const isGold = idx === 0;
      const p = pill(px, 306, label, {
        fill: isGold ? '#FDE68A' : '#102982',
        color: isGold ? '#030E50' : '#E6F0FF',
        stroke: isGold ? '#FBBF24' : '#5C95FC',
        size: 10.4,
        h: 27,
        mono: false,
        padX: 11,
        cls: 'rise',
        delay: 0.3 + idx * 0.06,
      });
      px += p.w + 7;
      return p.markup;
    })
    .join('');

  const metaY = h - P + 4;
  const metaItems = ['React 18 + TypeScript', 'Supabase RLS Vault', 'Offline-Ready PWA'];
  let mx = P;
  const metaMarkup = metaItems
    .map((item, i) => {
      let s = '';
      if (i > 0) {
        s += `<circle cx="${mx + 5}" cy="${metaY - 4}" r="2" fill="#FDE047"/>`;
        mx += 15;
      }
      s += txt(mx, metaY, item, { mono: true, size: 10.5, weight: 600, fill: '#C3D7FC', cls: 'fade', delay: 0.45 });
      mx += approxWidth(item, 10.5, true) + 5;
      return s;
    })
    .join('');

  const body = [
    rfMascotMedallion(P + 14, P + 5, 14, 'pop', 0.1),
    txt(P + 36, P + 9, 'GITHUB.COM/COURAA0/FINANCE', { mono: true, size: 10.8, weight: 700, fill: '#C3D7FC', cls: 'rise' }),
    livePill,
    txt(P - 2, y1, 'RF-V1', { display: true, size: 58, weight: 800, fill: PAL.white, cls: 'rise', delay: 0.08 }),
    `<defs>
      <linearGradient id="${shineGradId}" x1="0" x2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0"/>
        <stop offset="0.5" stop-color="#fff" stop-opacity="0.88"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
      <clipPath id="${shineClipId}">${financeWord}</clipPath>
    </defs>
    <g class="rise" style="animation-delay:0.14s">
      ${financeWord}
      <g clip-path="url(#${shineClipId})">
        <rect class="shine" style="--to:470px;animation-delay:0.85s" x="-130" y="${y2 - 60}" width="115" height="74" fill="url(#${shineGradId})" transform="skewX(-18)"/>
      </g>
    </g>`,
    txt(P, 236, 'Smart Finance Buddy & Personal Vault PWA', { display: true, size: 18.5, weight: 700, fill: '#FFFFFF', cls: 'rise', delay: 0.2 }),
    txt(P, 261, 'Aplikasi pencatatan keuangan pribadi modern dengan maskot 3D,', { size: 12.4, weight: 500, fill: '#DCE8FF', cls: 'rise', delay: 0.24 }),
    txt(P, 280, 'onboarding interaktif, PIN + Intip Saldo, scan struk AI & analitik.', { size: 12.4, weight: 500, fill: '#DCE8FF', cls: 'rise', delay: 0.26 }),
    tagPills,
    metaMarkup,
    vaultMockup,
  ].join('');

  return svgCard(w, h, body, 'RF-V1 — Rakha Finance Smart Finance Buddy & Personal Vault PWA', {
    bg: `url(#${bgGradId})`,
    stroke: '#3B76F6',
    decor,
  });
}

// ============================================================================
// 2. LEFT 50% CARD — PRODUCT OVERVIEW & MODERN MASCOT BENTO METRICS
// ============================================================================

function drawOverviewCard() {
  const w = 434;
  const h = 404;
  const P = 28;
  const gId = nextId('ovbg');

  const decor = [
    `<defs>
      <linearGradient id="${gId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1E3FB2"/>
        <stop offset="52%" stop-color="#2875FB"/>
        <stop offset="100%" stop-color="#4B88FA"/>
      </linearGradient>
    </defs>`,
    softDotGrid(w, h, '#FFFFFF', 0.16, 28),
    `<circle cx="386" cy="56" r="108" fill="#FDE047" fill-opacity="0.15" class="float"/>`,
    rings(378, 58, 30, '#FFFFFF', 3, 13, 1.1, 0.18),
    sparkle(386, 44, 12, '#FDE047', 'spin', 0.35),
  ].join('');

  const scopeBadge = pill(w - P - 116, 24, 'INSTALLED: RF-V1', {
    fill: '#0E2475',
    color: '#FDE68A',
    stroke: '#FBBF24',
    size: 8.8,
    h: 22,
    padX: 10,
  });

  const tiles = [
    { val: 'RF-V1', lbl: 'STANDALONE PWA' },
    { val: '6 3D', lbl: 'MASCOT BUDDIES' },
    { val: '3-STEP', lbl: 'ONBOARDING INTRO' },
    { val: '6-PIN', lbl: 'VAULT & INTIP' },
    { val: 'AI', lbl: 'VISION STRUK OCR' },
    { val: '5-PILAR', lbl: 'HEALTH SCORE' },
  ];

  const tileGrid = tiles
    .map((c, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const tx = P + col * 129;
      const ty = 206 + row * 86;
      const accentVal = idx === 0 || idx === 4 ? '#FDE68A' : '#FFFFFF';
      return [
        sq(tx, ty, 120, 76, { r: 16, fill: '#0E2475', stroke: '#93B8FD', opacity: 0.78, cls: 'rise', delay: 0.16 + idx * 0.04 }),
        txt(tx + 13, ty + 39, c.val, { display: true, size: 20.5, weight: 800, fill: accentVal }),
        txt(tx + 13, ty + 59, c.lbl, { mono: true, size: 7.5, weight: 700, fill: '#E6F0FF' }),
      ].join('');
    })
    .join('');

  const body = [
    txt(P, 38, '01 // ABOUT RF-V1 · RAKHA FINANCE', { mono: true, size: 10.6, weight: 700, fill: '#DCE8FF' }),
    scopeBadge.markup,
    txt(P, 98, 'Smart Buddy', { display: true, size: 42, weight: 800, fill: '#FFFFFF', cls: 'rise', delay: 0.06 }),
    txt(P, 128, 'Dirancang untuk mencatat arus kas harian, mengelola', { size: 12.5, weight: 500, fill: '#EFF6FF' }),
    txt(P, 146, 'banyak sumber dana, target tabungan & budget bulanan', { size: 12.5, weight: 500, fill: '#EFF6FF' }),
    txt(P, 164, 'dalam antarmuka Bento soft-gradient berkarakter maskot 3D.', { size: 12.5, weight: 500, fill: '#EFF6FF' }),
    txt(P, 190, 'PRODUCT HIGHLIGHTS', { mono: true, size: 9.2, weight: 700, fill: '#FDE68A' }),
    txt(w - P, 190, 'FINANCE.MRAKHA.MY.ID', { mono: true, size: 9.2, weight: 700, fill: '#FFFFFF', anchor: 'end' }),
    tileGrid,
  ].join('');

  return svgCard(w, h, body, 'About RF-V1 — Smart Finance Buddy Suite', {
    bg: `url(#${gId})`,
    stroke: '#75A7FF',
    decor,
  });
}

// ============================================================================
// 3. RIGHT 50% CARD — PRIVACY & SWIPE-DOWN INTIP SALDO UX SPOTLIGHT
// ============================================================================

function drawVaultSpotlightCard() {
  const w = 434;
  const h = 404;
  const P = 28;
  const gId = nextId('vltbg');

  const decor = [
    `<defs>
      <linearGradient id="${gId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#030E50"/>
        <stop offset="56%" stop-color="#0D2170"/>
        <stop offset="100%" stop-color="#064E3B"/>
      </linearGradient>
    </defs>`,
    graphGrid(w, h, '#93B8FD', 0.06, 26),
    `<circle cx="392" cy="52" r="96" fill="#10B981" fill-opacity="0.18"/>`,
    sparkle(390, 46, 11, '#34D399', 'spin', 0.38),
  ].join('');

  const badge = pill(P, 52, 'BANKING-GRADE PRIVACY UX', {
    fill: '#072F38',
    color: '#6EE7B7',
    stroke: '#10B981',
    size: 9,
    h: 22,
    padX: 11,
    cls: 'pop',
    delay: 0.12,
  });

  const items = [
    {
      tag: 'MASKED',
      col: '#2875FB',
      title: 'Default Saldo Tersembunyi',
      sub: 'Saldo otomatis disensor (Rp •••••••) saat aplikasi dibuka/dikunci',
    },
    {
      tag: 'PEEK',
      col: '#D97706',
      title: 'Swipe-Down Intip Saldo',
      sub: 'Tarik layar PIN ke bawah ala Mandiri + pop-up solid auto-close 12d',
    },
    {
      tag: 'VAULT',
      col: '#10B981',
      title: 'PIN 6-Digit SHA-256 & Auto-Lock',
      sub: 'Verifikasi hash + salt, proteksi cooldown & kunci otomatis idle',
    },
    {
      tag: 'COMPACT',
      col: '#6366F1',
      title: 'Indikator Ringkas Aktif · Excl',
      sub: 'Pisahkan akun tabungan khusus dari hitungan Total Saldo Aktif',
    },
  ];

  const rows = items
    .map((f, idx) => {
      const fy = 178 + idx * 51;
      return [
        sq(P, fy, w - P * 2, 43, { r: 13, fill: '#0C1F66', stroke: '#2547B8', cls: 'rise', delay: 0.15 + idx * 0.05 }),
        sq(P + 10, fy + 10.5, 58, 22, { r: 'pill', fill: f.col }),
        txt(P + 39, fy + 24.5, f.tag, { mono: true, size: 7.8, weight: 800, fill: '#FFFFFF', anchor: 'middle' }),
        txt(P + 78, fy + 19.5, f.title, { display: true, size: 12, weight: 800, fill: '#F8FAFC' }),
        txt(P + 78, fy + 34, truncateText(f.sub, 47), { size: 9.7, weight: 500, fill: '#C3D7FC' }),
      ].join('');
    })
    .join('');

  const body = [
    txt(P, 38, '02 // SECURITY & PRIVACY ARCHITECTURE', { mono: true, size: 10.8, weight: 700, fill: '#6EE7B7' }),
    badge.markup,
    rfMascotMedallion(382, 62, 22, 'pop', 0.22),
    txt(P, 122, 'Private Vault', { display: true, size: 36, weight: 800, fill: '#FFFFFF', cls: 'rise', delay: 0.06 }),
    txt(P, 148, 'Privasi berlapis dengan isolasi data per pengguna (RLS)', { size: 12.2, weight: 500, fill: '#DCE8FF' }),
    rows,
  ].join('');

  return svgCard(w, h, body, 'Private Vault Security & Swipe-Down Intip Saldo UX', {
    bg: `url(#${gId})`,
    stroke: '#2547B8',
    decor,
  });
}

// ============================================================================
// 4. FULL-WIDTH SIGNATURE CARD — AI RECEIPT OCR & 5-PILLAR HEALTH SCORE
// ============================================================================

function drawAiAndHealthCard() {
  const w = 884;
  const h = 224;
  const P = 30;
  const gId = nextId('aibg');

  const decor = [
    `<defs>
      <linearGradient id="${gId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#030E50"/>
        <stop offset="100%" stop-color="#152F8A"/>
      </linearGradient>
    </defs>`,
    softDotGrid(w, h, '#93B8FD', 0.14, 30),
    `<circle cx="790" cy="48" r="128" fill="#2875FB" fill-opacity="0.24" class="float"/>`,
    dots(772, 152, 5, 3, 12, 2, '#93B8FD', 0.28),
    sparkle(832, 38, 12, '#FDE047', 'spin', 0.35),
  ].join('');

  const leftBox = [
    sq(P, 68, 404, 130, { r: 20, fill: '#0C2068', stroke: '#4B88FA', cls: 'rise', delay: 0.1 }),
    sq(P + 18, 96, 52, 52, { r: 16, fill: '#16359E', stroke: '#93B8FD' }),
    `<path d="M${P + 34} 109h20v26l-3.5-2.5-3.5 2.5-3-2.5-3 2.5-3.5-2.5-3.5 2.5V109Z" fill="none" stroke="#E6F0FF" stroke-width="1.8" stroke-linejoin="round"/>`,
    `<line x1="${P + 30}" y1="122" x2="${P + 58}" y2="122" stroke="#FDE047" stroke-width="2.2" stroke-linecap="round"/>`,
    txt(P + 84, 102, 'GROQ VISION AI · RECEIPT OCR', { mono: true, size: 10.2, weight: 800, fill: '#FDE68A' }),
    txt(P + 84, 126, 'Scan Struk & Multi-Item Batch', { display: true, size: 16.5, weight: 800, fill: '#FFFFFF' }),
    txt(P + 84, 148, 'Ekstrak otomatis nama toko, tanggal, kategori & rincian', { size: 11.2, fill: '#DCE8FF' }),
    txt(P + 84, 165, 'item belanja — simpan gabung 1 transaksi atau pisah.', { size: 11.2, fill: '#DCE8FF' }),
  ].join('');

  const rcx = 496;
  const rcy = 124;
  const rRadius = 23;
  const circum = n2(2 * Math.PI * rRadius);
  const offset = n2(circum * (1 - 0.88));

  const rightBox = [
    sq(450, 68, 404, 130, { r: 20, fill: '#0C2068', stroke: '#10B981', cls: 'rise', delay: 0.16 }),
    `<circle cx="${rcx}" cy="${rcy}" r="${rRadius}" fill="#062825" stroke="#1E3F7F" stroke-width="4.5"/>`,
    `<circle cx="${rcx}" cy="${rcy}" r="${rRadius}" fill="none" stroke="#10B981" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${circum}" stroke-dashoffset="${offset}" transform="rotate(-90 ${rcx} ${rcy})"/>`,
    txt(rcx, rcy + 4, '88%', { mono: true, size: 11.5, weight: 800, fill: '#6EE7B7', anchor: 'middle' }),
    txt(536, 102, 'REAL-TIME WEALTH DIAGNOSTICS', { mono: true, size: 10.2, weight: 800, fill: '#6EE7B7' }),
    txt(536, 126, '5-Pillar Financial Health Score', { display: true, size: 16.5, weight: 800, fill: '#FFFFFF' }),
    txt(536, 148, 'Skor otomatis 0–100% dari rasio arus kas, disiplin', { size: 11.2, fill: '#DCE8FF' }),
    txt(536, 165, 'budget, progres tabungan, ketahanan dana & konsistensi.', { size: 11.2, fill: '#DCE8FF' }),
  ].join('');

  const body = [
    sparkle(34, 35, 10, '#FDE047', 'spin', 0.2),
    txt(52, 39, 'INTELLIGENT AUTOMATION & DIAGNOSTICS', { mono: true, size: 10.8, weight: 700, fill: '#C3D7FC' }),
    txt(w - P, 39, 'AI OCR · ALGORITHMIC SCORING', { mono: true, size: 9.8, weight: 700, fill: '#93B8FD', anchor: 'end' }),
    leftBox,
    rightBox,
  ].join('');

  return svgCard(w, h, body, 'Groq Vision AI Receipt Scanner & 5-Pillar Financial Health Engine', {
    bg: `url(#${gId})`,
    stroke: '#2547B8',
    decor,
  });
}

// ============================================================================
// ADAPTIVE LIGHT / DARK SECTION HEADERS & BENTO FEATURE CARDS
// ============================================================================

function drawSectionHeader(num, title, subtitle, theme, shapeColor) {
  const w = 884;
  const h = 88;
  const decor = [
    graphGrid(w, h, theme.grid, theme.gridOpacity * 0.65, 24),
    `<circle cx="848" cy="44" r="54" fill="${shapeColor}" fill-opacity="0.12"/>`,
    rings(848, 44, 24, shapeColor, 2, 13, 1.2, 0.22),
    dots(736, 30, 4, 3, 10, 1.8, theme.faint, 0.25),
  ].join('');

  const label = `${num} · ${subtitle}`;
  const numPill = pill(858 - approxWidth(label, 9.8, true) - 24, 31, label, {
    fill: theme.pillBg,
    color: theme.accentText,
    stroke: theme.pillStroke,
    size: 9.8,
    h: 26,
    padX: 12,
    cls: 'fade',
    delay: 0.15,
  });

  const body = [
    sparkle(36, 44, 12, shapeColor, 'spin', 0.15),
    txt(62, 54, title, { display: true, size: 27, weight: 800, fill: theme.text, cls: 'rise' }),
    numPill.markup,
  ].join('');

  return svgCard(w, h, body, `${title} — ${subtitle}`, {
    bg: theme.surface,
    stroke: theme.stroke,
    decor,
  });
}

function drawFeatureCard(item, idx, theme) {
  const w = 284;
  const h = 162;
  const P = 18;
  const accent = item.accent || CYCLE[idx % CYCLE.length];
  const descLines = wrapLines(item.desc, 34, 2);

  const decor = [
    `<circle cx="266" cy="20" r="48" fill="${accent}" fill-opacity="0.12"/>`,
  ].join('');

  const tagPill = pill(P, 16, item.badge, {
    fill: accent,
    color: '#FFFFFF',
    size: 8.6,
    h: 21,
    padX: 9,
  });

  const body = [
    tagPill.markup,
    arrowBadge(w - 42, 15, { fill: theme.tile, stroke: theme.tileStroke, color: theme.accentText, s: 24 }),
    txt(P, 66, truncateText(item.title, 23), { display: true, size: 17, weight: 800, fill: theme.text, cls: 'rise' }),
    txt(P, 89, descLines[0] || '', { size: 11.3, fill: theme.muted }),
    descLines[1] ? txt(P, 106, descLines[1], { size: 11.3, fill: theme.muted }) : '',
    `<line x1="${P}" y1="127" x2="${w - P}" y2="127" stroke="${theme.stroke}" stroke-width="1"/>`,
    txt(P, 145, item.footerLeft, { mono: true, size: 8.8, weight: 700, fill: theme.accentText }),
    txt(w - P, 145, item.footerRight, { mono: true, size: 8.8, weight: 600, fill: theme.faint, anchor: 'end' }),
  ].join('');

  return svgCard(w, h, body, `${item.title} (${item.badge})`, {
    bg: theme.surface,
    stroke: theme.stroke,
    decor,
  });
}

// ============================================================================
// 5. VERIFIED TECH STACK CARD (100% GRAPHICAL VECTOR LOGOS — LIGHT & DARK)
// ============================================================================

function drawStack(theme, assets) {
  const w = 884;
  const h = 344;
  const themeIcons = assets?.techIcons?.[theme.name] || assets?.techIcons?.dark || {};
  const decor = [
    graphGrid(w, h, theme.grid, theme.gridOpacity * 0.5, 28),
    `<circle cx="848" cy="316" r="108" fill="${PAL.royal}" fill-opacity="0.13"/>`,
    rings(848, 316, 122, PAL.royal, 3, 18, 1.3, 0.18),
    sparkle(820, 40, 12, PAL.gold, 'spin', 0.25),
  ].join('');

  const groups = [
    {
      label: 'FRONTEND, UI & MOTION',
      sub: 'SPA & Fluid Gestures',
      color: '#2875FB',
      items: [
        { key: 'ts', name: 'TS' },
        { key: 'js', name: 'JS' },
        { key: 'react', name: 'React 18' },
        { key: 'vite', name: 'Vite 5' },
        { key: 'tailwind', name: 'Tailwind' },
        { key: 'framer', name: 'Motion' },
      ],
    },
    {
      label: 'VAULT, DATA & ANALYTICS',
      sub: 'RLS DB, Sync & Charts',
      color: '#10B981',
      items: [
        { key: 'supabase', name: 'Supabase' },
        { key: 'postgres', name: 'Postgres' },
        { key: 'reactquery', name: 'Query v5' },
        { key: 'recharts', name: 'Recharts' },
        { key: 'webcrypto', name: 'SHA-256' },
      ],
    },
    {
      label: 'AI VISION & PWA RUNTIME',
      sub: 'Receipt OCR & Offline',
      color: '#F59E0B',
      items: [
        { key: 'groq', name: 'Groq AI' },
        { key: 'pwa', name: 'Workbox' },
        { key: 'html', name: 'HTML5' },
        { key: 'css', name: 'CSS3' },
      ],
    },
    {
      label: 'EDGE CLOUD & QUALITY',
      sub: 'CDN Deploy & Testing',
      color: '#6366F1',
      items: [
        { key: 'cloudflare', name: 'CF Pages' },
        { key: 'wrangler', name: 'Wrangler' },
        { key: 'vitest', name: 'Vitest' },
        { key: 'git', name: 'Git' },
        { key: 'github', name: 'GitHub' },
        { key: 'vscode', name: 'VS Code' },
      ],
    },
  ];

  const coords = [
    { x: 24, y: 66 },
    { x: 450, y: 66 },
    { x: 24, y: 198 },
    { x: 450, y: 198 },
  ];

  const blocks = groups
    .map((group, idx) => {
      const { x, y } = coords[idx];
      const iconSize = 36;
      const cellStep = 56;
      const startX = x + 20;
      const iy = y + 47;

      const iconNodes = group.items
        .map((it, iIdx) => {
          const ic = themeIcons[it.key];
          const ix = startX + iIdx * cellStep;
          const delay = 0.06 + idx * 0.05 + iIdx * 0.02;
          const svgNode =
            ic && ic.inner
              ? `<g class="pop" style="animation-delay:${delay.toFixed(2)}s"><svg x="${ix}" y="${iy}" width="${iconSize}" height="${iconSize}" viewBox="${esc(ic.viewBox || '0 0 256 256')}">${ic.inner}</svg></g>`
              : `<g class="pop" style="animation-delay:${delay.toFixed(2)}s">${customTechSvg(it.key, ix, iy, iconSize, theme)}</g>`;
          const cap = txt(ix + iconSize / 2, iy + iconSize + 14, it.name, {
            mono: true,
            size: 7.8,
            weight: 700,
            fill: theme.faint,
            anchor: 'middle',
          });
          return svgNode + cap;
        })
        .join('');

      return [
        sq(x, y, 410, 120, { r: 18, fill: theme.tile, stroke: theme.tileStroke, cls: 'rise', delay: idx * 0.05 }),
        `<rect x="${x + 16}" y="${y + 16}" width="4" height="20" rx="2" fill="${group.color}"/>`,
        txt(x + 28, y + 29, group.label, { mono: true, size: 10.2, weight: 800, fill: theme.text }),
        txt(x + 394, y + 29, group.sub, { size: 10, fill: theme.faint, anchor: 'end' }),
        iconNodes,
      ].join('');
    })
    .join('');

  const body = [
    sparkle(34, 34, 10, PAL.royal, 'spin', 0.2),
    txt(52, 38, '05 // ARCHITECTURE & TECH STACK', { mono: true, size: 11, weight: 700, fill: theme.accentText }),
    txt(854, 38, '21 CORE TECHNOLOGIES', { mono: true, size: 9.8, weight: 700, fill: theme.faint, anchor: 'end' }),
    blocks,
  ].join('');

  return svgCard(w, h, body, 'RF-V1 Architecture and Verified Tech Stack', {
    bg: theme.surface,
    stroke: theme.stroke,
    decor,
  });
}

// ============================================================================
// 6. SOCIAL / ECOSYSTEM CARDS, GRAND FOOTER & CTA PILLS
// ============================================================================

function drawSocialCard(item, theme) {
  const w = 209;
  const h = 72;
  const iconMarkup =
    item.key === 'medallion'
      ? rfMascotMedallion(36, 36, 22, 'pop', 0.15)
      : `<circle cx="36" cy="36" r="22" fill="${item.color}"/>` + brandIcon(item.key, 26, 26, 20, '#FFFFFF');

  const body = [
    iconMarkup,
    txt(68, 33, item.label, { display: true, size: 14.5, weight: 800, fill: theme.text }),
    txt(68, 50, truncateText(item.handle, 18), { mono: true, size: 9.5, fill: theme.muted }),
    txt(w - 18, 41, '↗', { display: true, size: 14, weight: 800, fill: theme.faint, anchor: 'end' }),
  ].join('');

  return svgCard(w, h, body, `${item.label} — ${item.handle}`, {
    bg: theme.surface,
    stroke: theme.stroke,
  });
}

function drawFooter() {
  const w = 884;
  const h = 236;
  const P = 42;
  const gId = nextId('footbg');
  const wordGradId = nextId('footword');
  const year = new Date().getFullYear();

  const decor = [
    `<defs>
      <linearGradient id="${gId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#030E50"/>
        <stop offset="56%" stop-color="#1E3FB2"/>
        <stop offset="100%" stop-color="#2875FB"/>
      </linearGradient>
      <linearGradient id="${wordGradId}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#C3D7FC"/>
        <stop offset="58%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#FDE047"/>
      </linearGradient>
    </defs>`,
    softDotGrid(w, h, '#C3D7FC', 0.16, 30),
    `<circle cx="790" cy="56" r="144" fill="#FBBF24" fill-opacity="0.12" class="float"/>`,
    rings(786, 118, 48, '#C3D7FC', 3, 20, 1.2, 0.22),
    rfMascotMedallion(786, 118, 40, 'pop', 0.25),
    sparkle(712, 54, 14, '#FDE047', 'spin', 0.35),
  ].join('');

  const body = [
    txt(P, 46, 'RF-V1 · SMART FINANCE BUDDY · PRIVACY BY DEFAULT', { mono: true, size: 10.8, weight: 700, fill: '#FDE68A' }),
    txt(P, 106, 'Experience smart personal finance', { display: true, size: 36, weight: 800, fill: '#FFFFFF', cls: 'rise', delay: 0.06 }),
    txt(P, 158, 'finance.mrakha.my.id', { display: true, size: 46, weight: 800, fill: `url(#${wordGradId})`, cls: 'rise', delay: 0.12 }),
    txt(P, 198, `© ${year} M Rakha Syamputra · Part of the mrakha.my.id Digital Ecosystem`, {
      size: 12.8,
      weight: 500,
      fill: '#DCE8FF',
    }),
  ].join('');

  return svgCard(w, h, body, 'Experience RF-V1 at finance.mrakha.my.id', {
    bg: `url(#${gId})`,
    stroke: '#4B88FA',
    decor,
  });
}

function drawCta(iconKey, label, sub, bg, fg, strokeCol) {
  const w = 284;
  const h = 60;
  const isDark = bg === PAL.midnight;
  const badgeBg = isDark ? '#FBBF24' : '#FFFFFF';
  const badgeFg = isDark ? '#030E50' : '#1E3FB2';
  const body = [
    `<circle cx="32" cy="30" r="18" fill="${fg}" fill-opacity="0.16"/>`,
    brandIcon(iconKey, 23, 21, 18, fg),
    txt(60, 29, label, { display: true, size: 15, weight: 800, fill: fg }),
    txt(60, 46, sub, { mono: true, size: 9.6, weight: 600, fill: fg, opacity: 0.9 }),
    arrowBadge(w - 46, 15, { fill: badgeBg, color: badgeFg, s: 30 }),
  ].join('');
  return svgCard(w, h, body, `${label} — ${sub}`, { bg, stroke: strokeCol });
}

// ============================================================================
// MAIN GENERATOR
// ============================================================================

async function run() {
  const assets = await readJson(ASSETS_PATH);
  await mkdir(CARDS_DIR, { recursive: true });
  const written = new Set();

  const writeTile = async (file, svg) => {
    await writeFile(path.join(CARDS_DIR, file), svg, 'utf8');
    written.add(file);
  };

  const coreFeatures = [
    {
      slug: 'home',
      badge: 'HOME · MASCOT',
      title: 'Soft-Gradient Home',
      desc: 'Sky hero maskot 3D, 3 kartu metrik (Masuk/Keluar/Save) & progres budget 5-segmen.',
      footerLeft: 'MASCOT HERO',
      footerRight: 'HOME-ONLY FAB',
      accent: '#2875FB',
      url: 'https://finance.mrakha.my.id/',
    },
    {
      slug: 'wallets',
      badge: 'MULTI-ACCOUNT',
      title: 'Sumber Dana & Excl',
      desc: 'Kelola akun Gaji, Bank, E-Wallet, Tunai & Tabungan + indikator ringkas Aktif · Excl.',
      footerLeft: '5 TIPE AKUN',
      footerRight: 'INSTANT MUTATION',
      accent: '#10B981',
      url: 'https://finance.mrakha.my.id/',
    },
    {
      slug: 'transactions',
      badge: 'SMART LEDGER',
      title: 'Multi-Item & Riwayat',
      desc: 'Catat rincian banyak item belanja sekaligus, filter pintar, swipe aksi & ekspor CSV.',
      footerLeft: 'BATCH & FILTER',
      footerRight: 'CSV EXPORT',
      accent: '#1E3FB2',
      url: 'https://finance.mrakha.my.id/',
    },
    {
      slug: 'goals',
      badge: 'SAVINGS GOALS',
      title: 'Target & Kekurangan',
      desc: 'Kartu progres tabungan impian, sisa kekurangan dana, target bulanan & mutasi instan.',
      footerLeft: 'PACE TRACKER',
      footerRight: 'WALLET SYNC',
      accent: '#F59E0B',
      url: 'https://finance.mrakha.my.id/',
    },
    {
      slug: 'analytics',
      badge: 'TRACKER & PDF',
      title: 'Tracker & Analitik',
      desc: 'Showcase rasio save, progres mingguan, tren arus kas 6 bulan, donut kategori & PDF.',
      footerLeft: 'AREA · BAR · PIE',
      footerRight: 'BUDGET GUARD',
      accent: '#EC4899',
      url: 'https://finance.mrakha.my.id/',
    },
    {
      slug: 'automation',
      badge: 'ONBOARDING · 3D',
      title: 'Onboarding & 6 Maskot',
      desc: 'Layar sambutan 3 slide interaktif, 6 karakter maskot 3D, jadwal rutin & shortcut.',
      footerLeft: '3-SLIDE INTRO',
      footerRight: '6 3D MASCOTS',
      accent: '#6366F1',
      url: 'https://finance.mrakha.my.id/',
    },
  ];

  const designPillars = [
    {
      slug: 'gestures',
      badge: 'TOUCH PHYSICS',
      title: '60fps Native Gestures',
      desc: 'Swipe-down Intip Saldo di PIN, pull-to-refresh, swipe antar tab & portal modal.',
      footerLeft: 'PORTAL Z-STACK',
      footerRight: '60FPS TOUCH',
      accent: '#2875FB',
    },
    {
      slug: 'themes',
      badge: '4 COLOR THEMES',
      title: 'Soft-Gradient Mascot UI',
      desc: 'Pilihan palet Biru #2875FB, Hijau Mint, Hitam & Pink dengan kartu putih airy & dock.',
      footerLeft: '4 PALETTES',
      footerRight: 'MASCOT BENTO',
      accent: '#10B981',
    },
    {
      slug: 'typography',
      badge: 'TYPOGRAPHY',
      title: 'Sora · Manrope · Grotesk',
      desc: 'Kombinasi font modern dengan presisi angka tabular-nums & footer tahun otomatis.',
      footerLeft: 'TABULAR NUMS',
      footerRight: 'AUTO-YEAR ©',
      accent: '#D97706',
    },
  ];

  const socials = [
    { key: 'medallion', label: 'RF-V1 App', handle: 'finance.mrakha.my.id', url: 'https://finance.mrakha.my.id', color: '#2875FB' },
    { key: 'portfolio', label: 'Portfolio', handle: 'mrakha.my.id', url: 'https://mrakha.my.id', color: '#1E3FB2' },
    { key: 'bio', label: 'Bio Hub', handle: 'bio.mrakha.my.id', url: 'https://bio.mrakha.my.id', color: '#0EA5E9' },
    { key: 'github', label: 'GitHub', handle: '@Couraa0', url: 'https://github.com/Couraa0', color: '#1E293B' },
    { key: 'linkedin', label: 'LinkedIn', handle: '/in/rakha05', url: 'https://www.linkedin.com/in/rakha05/', color: '#0A66C2' },
    { key: 'email', label: 'Email', handle: 'Gmail Direct', url: 'mailto:muhammadrakhasyamputra@gmail.com', color: '#2563EB' },
    { key: 'whatsapp', label: 'WhatsApp', handle: '+62 878-7131-0560', url: 'https://wa.me/6287871310560', color: '#059669' },
    { key: 'instagram', label: 'Instagram', handle: '@couraa0', url: 'https://www.instagram.com/couraa0', color: '#E11D48' },
  ];

  // Signature Showcase SVG Cards
  await writeTile('hero.svg', drawHero(assets));
  await writeTile('overview.svg', drawOverviewCard());
  await writeTile('vault-spotlight.svg', drawVaultSpotlightCard());
  await writeTile('ai-engine.svg', drawAiAndHealthCard());
  await writeTile('footer.svg', drawFooter());
  await writeTile('cta-finance.svg', drawCta('finance', 'Launch RF-V1', 'finance.mrakha.my.id', '#2875FB', '#FFFFFF', '#75A7FF'));
  await writeTile('cta-portfolio.svg', drawCta('portfolio', 'Web Portfolio', 'mrakha.my.id', '#1E3FB2', '#FFFFFF', '#5C95FC'));
  await writeTile('cta-linkedin.svg', drawCta('linkedin', 'LinkedIn', '/in/rakha05', PAL.midnight, '#FFFFFF', '#1E3FB2'));

  // Adaptive Light / Dark Bento Cards
  for (const theme of Object.values(THEMES)) {
    const s = theme.name;
    await writeTile(
      `h-features-${s}.svg`,
      drawSectionHeader('03 // CORE FEATURES', 'Daftar Fitur & Modul Utama', '6 WORKSPACE PILLARS', theme, '#2875FB')
    );
    for (let i = 0; i < coreFeatures.length; i++) {
      await writeTile(`feat-${coreFeatures[i].slug}-${s}.svg`, drawFeatureCard(coreFeatures[i], i, theme));
    }

    await writeTile(
      `h-design-${s}.svg`,
      drawSectionHeader('04 // DESIGN & EXPERIENCE', 'Arsitektur Antarmuka & UX', 'MASCOT BENTO & MOTION', theme, '#10B981')
    );
    for (let i = 0; i < designPillars.length; i++) {
      await writeTile(`ux-${designPillars[i].slug}-${s}.svg`, drawFeatureCard(designPillars[i], i, theme));
    }

    await writeTile(`stack-${s}.svg`, drawStack(theme, assets));

    await writeTile(
      `h-connect-${s}.svg`,
      drawSectionHeader('06 // ECOSYSTEM LINKS', 'Ekosistem & Kanal Kontak', 'MRAKHA.MY.ID SUITE', theme, '#F59E0B')
    );
    for (const soc of socials) {
      await writeTile(`social-${soc.key}-${s}.svg`, drawSocialCard(soc, theme));
    }
  }

  for (const file of await readdir(CARDS_DIR)) {
    if (!written.has(file)) {
      await rm(path.join(CARDS_DIR, file));
    }
  }

  const adaptiveImg = (base, width, alt) =>
    `<picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/cards/${base}-dark.svg"><img src=".github/readme/cards/${base}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;

  const linkedAdaptive = (href, base, width, alt) =>
    `<a href="${esc(href)}">${adaptiveImg(base, width, alt)}</a>`;

  const bentoGrid = [
    `<a href="https://finance.mrakha.my.id"><img src=".github/readme/cards/overview.svg" width="50%" alt="About RF-V1 — Smart Finance Buddy Suite"></a>`,
    `<a href="https://finance.mrakha.my.id"><img src=".github/readme/cards/vault-spotlight.svg" width="50%" alt="Private Vault Security and Swipe-Down Intip Saldo"></a>`,
    `<a href="https://finance.mrakha.my.id"><img src=".github/readme/cards/ai-engine.svg" width="100%" alt="Groq Vision AI Receipt Scanner and 5-Pillar Financial Health Score"></a>`,
    adaptiveImg('h-features', '100%', 'Daftar Fitur & Modul Utama'),
    ...coreFeatures.map((item) => linkedAdaptive(item.url, `feat-${item.slug}`, '33.33%', `${item.title} — ${item.desc}`)),
    adaptiveImg('h-design', '100%', 'Arsitektur Antarmuka & UX'),
    ...designPillars.map((item) => adaptiveImg(`ux-${item.slug}`, '33.33%', `${item.title} — ${item.desc}`)),
    adaptiveImg('stack', '100%', 'RF-V1 Verified Tech Stack'),
    adaptiveImg('h-connect', '100%', 'Ekosistem Digital & Kanal Kontak'),
    ...socials.map((soc) => linkedAdaptive(soc.url, `social-${soc.key}`, '25%', `${soc.label} — ${soc.handle}`)),
  ].join('');

  const readme = `<!-- GENERATED by .github/readme/generate.mjs — run: node .github/readme/generate.mjs -->

<div align="center"><a href="https://finance.mrakha.my.id"><img src=".github/readme/cards/hero.svg" width="100%" alt="RF-V1 — Rakha Finance Smart Finance Buddy &amp; Personal Vault PWA"></a></div>

<p align="center"><a href="https://finance.mrakha.my.id"><img src="https://img.shields.io/badge/RF--V1_PWA-finance.mrakha.my.id-2875FB?style=flat-square&labelColor=030E50" alt="RF-V1 Live PWA"></a> <a href="https://mrakha.my.id"><img src="https://img.shields.io/badge/PORTFOLIO-mrakha.my.id-1E3FB2?style=flat-square&labelColor=030E50" alt="Web Portfolio"></a> <a href="https://finance.mrakha.my.id"><img src="https://img.shields.io/badge/VAULT-PIN_%C2%B7_Intip_Saldo-10B981?style=flat-square&labelColor=030E50" alt="PIN Vault &amp; Intip Saldo"></a> <a href="https://finance.mrakha.my.id"><img src="https://img.shields.io/badge/AI_VISION-Groq_Receipt_OCR-F59E0B?style=flat-square&labelColor=030E50" alt="Groq Receipt OCR"></a></p>

<div align="center">${bentoGrid}</div>

<div align="center"><a href="https://finance.mrakha.my.id"><img src=".github/readme/cards/footer.svg" width="100%" alt="Experience RF-V1 at finance.mrakha.my.id"></a><a href="https://finance.mrakha.my.id"><img src=".github/readme/cards/cta-finance.svg" width="33.33%" alt="Launch RF-V1"></a><a href="https://mrakha.my.id"><img src=".github/readme/cards/cta-portfolio.svg" width="33.33%" alt="Explore Web Portfolio"></a><a href="https://www.linkedin.com/in/rakha05/"><img src=".github/readme/cards/cta-linkedin.svg" width="33.33%" alt="Connect on LinkedIn"></a></div>
`;

  await writeFile(path.join(ROOT, 'README.md'), readme, 'utf8');
  console.log(`Generated ${written.size} RF-V1 Mascot-Bento SVG cards + README.md cleanly!`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
