// Modelos de imagem para compartilhar (transparências e fotos com dados).
//
// Cada modelo é uma lista de camadas desenhadas em ordem num canvas.
// Para usar uma arte própria: exporte a parte fixa como PNG transparente
// (camada "image") e posicione os campos dinâmicos (camadas "text" e "route").
//
// Camadas:
//   { type: 'photo' }                                   foto escolhida, preenchendo a tela
//   { type: 'gradient', y0, y1, from, to }              degradê vertical
//   { type: 'image', src, x, y, w, h }                  arte fixa (PNG)
//   { type: 'text', field | text, x, y, size, weight, color, align, shadow, font, upper, letterSpacing }
//   { type: 'route', x, y, w, h, color, width, shadow } desenho do percurso
//
// Campos disponíveis (field): distance, movingTime, elapsedTime, duration, pace,
// avgSpeed, maxSpeed, elevGain, elevMax, date, startTime, title, type

import * as f from './format.js';
import { phraseOf } from './phrases.js';

export const SIZE = { w: 1080, h: 1920 };

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const WHITE = '#FFFFFF';
const ACCENT = '#94DD36'; // verde da marca Rumo
const LOGO = 'brand/final/logo-branco.png'; // 677 × 394
const SHADOW = 'rgba(0,0,0,0.45)';

export function fieldValue(field, a) {
  const s = a.summary;
  switch (field) {
    case 'distance': return `${f.km(s.distance)} km`;
    case 'movingTime': return f.clock(s.movingMs);
    case 'elapsedTime': return f.clock(s.elapsedMs);
    case 'duration': return f.duration(s.movingMs);
    case 'pace': return `${f.pace(s.avgKmh)} /km`;
    case 'avgSpeed': return `${f.kmh(s.avgKmh)} km/h`;
    case 'maxSpeed': return `${f.kmh(s.maxKmh)} km/h`;
    case 'elevGain': return f.withUnit(f.meters(s.elevGain), 'm');
    case 'elevMax': return f.withUnit(f.meters(s.elevMax), 'm');
    case 'date': return f.dateLong(a.start);
    case 'startTime': return f.timeShort(a.start);
    case 'title': return a.title;
    case 'type': return f.TYPES[a.type]?.label || '';
    case 'phrase': return phraseOf(a);
    default: return '';
  }
}

// Terceiro número: ritmo para corrida/caminhada, velocidade média para pedalada.
const third = (a) => (f.TYPES[a.type]?.usePace ? 'pace' : 'avgSpeed');
const thirdLabel = (a) => (f.TYPES[a.type]?.usePace ? 'Ritmo' : 'Velocidade');

export const TEMPLATES = [
  {
    id: 'numeros',
    name: 'Números',
    transparent: true,
    layers: (a) => [
      { type: 'text', field: 'phrase', style: 'italic', weight: 700, wrap: true, shadow: true, x: 540, y: 340, size: 44, maxWidth: 860, maxLines: 2, lineHeight: 54, valign: 'middle' },
      { type: 'text', text: 'Distância', x: 540, y: 470, size: 46, weight: 600, shadow: true },
      { type: 'text', field: 'distance', x: 540, y: 580, size: 120, weight: 800, shadow: true },
      { type: 'text', text: 'Elevação', x: 540, y: 720, size: 46, weight: 600, shadow: true },
      { type: 'text', field: 'elevGain', x: 540, y: 830, size: 120, weight: 800, shadow: true },
      { type: 'text', text: 'Tempo', x: 540, y: 970, size: 46, weight: 600, shadow: true },
      { type: 'text', field: 'duration', x: 540, y: 1080, size: 120, weight: 800, shadow: true },
      { type: 'route', x: 390, y: 1150, w: 300, h: 300, color: ACCENT, width: 12, shadow: true },
      { type: 'image', src: LOGO, x: 400, y: 1480, w: 280, h: 163 },
    ],
  },
  {
    id: 'percurso',
    name: 'Percurso',
    transparent: true,
    layers: (a) => [
      { type: 'text', field: 'phrase', style: 'italic', weight: 700, wrap: true, shadow: true, x: 540, y: 220, size: 44, maxWidth: 860, maxLines: 2, lineHeight: 54, valign: 'middle' },
      { type: 'route', x: 190, y: 330, w: 700, h: 870, color: ACCENT, width: 16, shadow: true },
      { type: 'image', src: LOGO, x: 420, y: 1230, w: 240, h: 140 },
      { type: 'text', text: 'Distância', x: 220, y: 1440, size: 38, weight: 600, shadow: true },
      { type: 'text', field: 'distance', x: 220, y: 1515, size: 64, weight: 800, shadow: true },
      { type: 'text', text: 'Elevação', x: 540, y: 1440, size: 38, weight: 600, shadow: true },
      { type: 'text', field: 'elevGain', x: 540, y: 1515, size: 64, weight: 800, shadow: true },
      { type: 'text', text: 'Tempo', x: 860, y: 1440, size: 38, weight: 600, shadow: true },
      { type: 'text', field: 'duration', x: 860, y: 1515, size: 64, weight: 800, shadow: true },
    ],
  },
  // Transparências com frase (a frase é escolhida na tela de compartilhar).
  {
    id: 'frase-topo',
    name: 'Frase · topo',
    transparent: true,
    layers: (a) => [
      { type: 'text', field: 'phrase', x: 540, y: 520, size: 58, weight: 800, style: 'italic', wrap: true, maxWidth: 860, maxLines: 3, lineHeight: 70, valign: 'middle', shadow: true },
      { type: 'rect', x: 500, y: 660, w: 80, h: 8, color: ACCENT },
      { type: 'route', x: 340, y: 760, w: 400, h: 520, color: ACCENT, width: 14, shadow: true },
      ...statsTrio(a, 1420),
      { type: 'image', src: LOGO, x: 450, y: 1600, w: 180, h: 105 },
    ],
  },
  {
    id: 'frase-destaque',
    name: 'Frase · destaque',
    transparent: true,
    layers: (a) => [
      { type: 'route', x: 440, y: 330, w: 200, h: 260, color: ACCENT, width: 10, shadow: true },
      { type: 'text', text: '“', x: 540, y: 790, size: 160, weight: 900, color: ACCENT, font: 'Georgia, "Times New Roman", serif' },
      { type: 'text', field: 'phrase', x: 540, y: 960, size: 64, weight: 800, style: 'italic', wrap: true, maxWidth: 880, maxLines: 4, lineHeight: 78, valign: 'middle', shadow: true },
      ...statsTrio(a, 1390),
      { type: 'image', src: LOGO, x: 450, y: 1570, w: 180, h: 105 },
    ],
  },
  {
    id: 'frase-assinatura',
    name: 'Frase · assinatura',
    transparent: true,
    layers: (a) => [
      { type: 'text', field: 'distance', x: 540, y: 520, size: 150, weight: 900, shadow: true },
      { type: 'text', text: 'Distância', x: 540, y: 590, size: 40, weight: 600, shadow: true },
      { type: 'text', field: 'duration', x: 330, y: 760, size: 72, weight: 800, shadow: true },
      { type: 'text', text: 'Tempo', x: 330, y: 820, size: 36, weight: 600, shadow: true },
      { type: 'text', field: 'elevGain', x: 750, y: 760, size: 72, weight: 800, shadow: true },
      { type: 'text', text: 'Elevação', x: 750, y: 820, size: 36, weight: 600, shadow: true },
      { type: 'route', x: 390, y: 900, w: 300, h: 380, color: ACCENT, width: 12, shadow: true },
      { type: 'text', field: 'phrase', x: 540, y: 1400, size: 42, weight: 700, style: 'italic', wrap: true, maxWidth: 820, maxLines: 2, lineHeight: 52, shadow: true },
      { type: 'image', src: LOGO, x: 465, y: 1520, w: 150, h: 87 },
    ],
  },
  // Foto com os dados em 4 posições diferentes.
  {
    id: 'foto-rodape',
    name: 'Foto · rodapé',
    transparent: false,
    needsPhoto: true,
    layers: (a) => [
      { type: 'photo' },
      { type: 'gradient', y0: 1100, y1: 1920, from: 'rgba(0,0,0,0)', to: 'rgba(0,0,0,0.75)' },
      { type: 'text', field: 'phrase', style: 'italic', weight: 700, wrap: true, shadow: true, x: 70, y: 1340, size: 40, align: 'left', maxWidth: 780, maxLines: 2, lineHeight: 50, valign: 'bottom' },
      ...statsRow(a, 1420),
      { type: 'route', x: 880, y: 1260, w: 130, h: 130, color: ACCENT, width: 8 },
      { type: 'image', src: LOGO, x: 830, y: 1610, w: 180, h: 105 },
    ],
  },
  {
    id: 'foto-topo',
    name: 'Foto · topo',
    transparent: false,
    needsPhoto: true,
    layers: (a) => [
      { type: 'photo' },
      { type: 'gradient', y0: 0, y1: 820, from: 'rgba(0,0,0,0.75)', to: 'rgba(0,0,0,0)' },
      { type: 'image', src: LOGO, x: 70, y: 260, w: 180, h: 105 },
      { type: 'route', x: 880, y: 250, w: 130, h: 130, color: ACCENT, width: 8 },
      ...statsRow(a, 470),
      { type: 'text', field: 'phrase', style: 'italic', weight: 700, wrap: true, shadow: true, x: 70, y: 700, size: 40, align: 'left', maxWidth: 900, maxLines: 2, lineHeight: 50 },
    ],
  },
  {
    id: 'foto-centro',
    name: 'Foto · centro',
    transparent: false,
    needsPhoto: true,
    layers: (a) => [
      { type: 'photo' },
      { type: 'box', x: 90, y: 700, w: 900, h: 520, r: 36, color: 'rgba(0,0,0,0.55)' },
      { type: 'image', src: LOGO, x: 450, y: 735, w: 180, h: 105 },
      { type: 'text', field: 'title', x: 540, y: 905, size: 42, weight: 700, maxWidth: 820 },
      { type: 'text', text: 'Distância', x: 240, y: 1010, size: 30, weight: 500, color: 'rgba(255,255,255,0.8)' },
      { type: 'text', field: 'distance', x: 240, y: 1075, size: 54, weight: 800 },
      { type: 'text', text: 'Elevação', x: 540, y: 1010, size: 30, weight: 500, color: 'rgba(255,255,255,0.8)' },
      { type: 'text', field: 'elevGain', x: 540, y: 1075, size: 54, weight: 800 },
      { type: 'text', text: 'Tempo', x: 840, y: 1010, size: 30, weight: 500, color: 'rgba(255,255,255,0.8)' },
      { type: 'text', field: 'duration', x: 840, y: 1075, size: 54, weight: 800 },
      { type: 'text', text: `${thirdLabel(a)}: `, x: 540, y: 1160, size: 32, weight: 500, align: 'right', color: 'rgba(255,255,255,0.8)' },
      { type: 'text', field: third(a), x: 540, y: 1160, size: 32, weight: 700, align: 'left' },
      { type: 'text', field: 'phrase', style: 'italic', weight: 700, wrap: true, shadow: true, x: 540, y: 1310, size: 44, maxWidth: 880, maxLines: 2, lineHeight: 54 },
    ],
  },
  {
    id: 'foto-canto',
    name: 'Foto · canto',
    transparent: false,
    needsPhoto: true,
    layers: (a) => [
      { type: 'photo' },
      { type: 'gradient', y0: 1050, y1: 1920, from: 'rgba(0,0,0,0)', to: 'rgba(0,0,0,0.6)' },
      { type: 'text', field: 'phrase', style: 'italic', weight: 700, wrap: true, shadow: true, x: 70, y: 1010, size: 40, align: 'left', maxWidth: 900, maxLines: 2, lineHeight: 50, valign: 'bottom' },
      { type: 'route', x: 70, y: 1050, w: 170, h: 170, color: ACCENT, width: 9, shadow: true },
      { type: 'text', field: 'distance', x: 70, y: 1330, size: 92, weight: 800, align: 'left', shadow: true },
      { type: 'text', field: 'duration', x: 70, y: 1400, size: 42, weight: 700, align: 'left', shadow: true },
      { type: 'text', field: 'elevGain', x: 70, y: 1460, size: 42, weight: 700, align: 'left', shadow: true },
      { type: 'text', field: third(a), x: 70, y: 1520, size: 42, weight: 700, align: 'left', shadow: true },
      { type: 'image', src: LOGO, x: 70, y: 1545, w: 150, h: 87 },
    ],
  },
];

// Foto de saída (antes de começar): só a foto, a frase e a logo.
export const START_TEMPLATE = {
  id: 'saida',
  name: 'Foto de saída',
  needsPhoto: true,
  layers: () => [
    { type: 'photo' },
    { type: 'gradient', y0: 1150, y1: 1920, from: 'rgba(0,0,0,0)', to: 'rgba(0,0,0,0.7)' },
    { type: 'text', field: 'phrase', x: 540, y: 1470, size: 56, weight: 800, style: 'italic', wrap: true, maxWidth: 880, maxLines: 3, lineHeight: 68, valign: 'middle', shadow: true },
    { type: 'image', src: LOGO, x: 450, y: 1600, w: 180, h: 105 },
  ],
};

// Linha com distância, elevação e tempo, centralizada (modelos com frase).
function statsTrio(a, y) {
  const label = { size: 36, weight: 600, shadow: true };
  const value = { size: 64, weight: 800, shadow: true };
  return [
    { type: 'text', text: 'Distância', x: 220, y, ...label },
    { type: 'text', field: 'distance', x: 220, y: y + 75, ...value },
    { type: 'text', text: 'Elevação', x: 540, y, ...label },
    { type: 'text', field: 'elevGain', x: 540, y: y + 75, ...value },
    { type: 'text', text: 'Tempo', x: 860, y, ...label },
    { type: 'text', field: 'duration', x: 860, y: y + 75, ...value },
  ];
}

// Quebra o texto em linhas que caibam na largura (a última ganha "…" se sobrar texto).
function wrapLines(ctx, txt, maxWidth, maxLines) {
  const words = txt.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const test = cur ? `${cur} ${words[i]}` : words[i];
    if (ctx.measureText(test).width <= maxWidth || !cur) cur = test;
    else {
      lines.push(cur);
      cur = words[i];
      if (lines.length === maxLines) {
        cur = null;
        let last = lines.pop();
        while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
        lines.push(last.trimEnd() + '…');
        break;
      }
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// Título + linha com 3 números (usado nos modelos de foto).
function statsRow(a, y) {
  const label = { size: 32, weight: 500, align: 'left', color: 'rgba(255,255,255,0.8)' };
  const value = { size: 58, weight: 800, align: 'left' };
  return [
    { type: 'text', field: 'title', x: 70, y, size: 48, weight: 700, align: 'left', maxWidth: 780 },
    { type: 'text', text: 'Distância', x: 70, y: y + 80, ...label },
    { type: 'text', field: 'distance', x: 70, y: y + 145, ...value },
    { type: 'text', text: 'Elevação', x: 420, y: y + 80, ...label },
    { type: 'text', field: 'elevGain', x: 420, y: y + 145, ...value },
    { type: 'text', text: thirdLabel(a), x: 700, y: y + 80, ...label },
    { type: 'text', field: third(a), x: 700, y: y + 145, ...value },
  ];
}

const imgCache = new Map();
function loadImage(src) {
  if (!imgCache.has(src)) {
    imgCache.set(
      src,
      new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = src;
      })
    );
  }
  return imgCache.get(src);
}

function drawCover(ctx, img, W, H) {
  const s = Math.max(W / img.width, H / img.height);
  const w = img.width * s, h = img.height * s;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}

export function drawRoute(ctx, points, box, style = {}) {
  if (!points || points.length < 2) return;
  const lat0 = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xs = points.map((p) => p.lon * k);
  const ys = points.map((p) => -p.lat);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const pad = (style.width || 10) / 2 + 2;
  const bw = box.w - pad * 2, bh = box.h - pad * 2;
  const sx = maxX - minX || 1e-9, sy = maxY - minY || 1e-9;
  const s = Math.min(bw / sx, bh / sy);
  const ox = box.x + pad + (bw - sx * s) / 2;
  const oy = box.y + pad + (bh - sy * s) / 2;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = style.width || 10;
  ctx.strokeStyle = style.color || ACCENT;
  if (style.shadow) {
    ctx.shadowColor = SHADOW;
    ctx.shadowBlur = 12;
  }
  ctx.beginPath();
  points.forEach((p, i) => {
    const x = ox + (xs[i] - minX) * s;
    const y = oy + (ys[i] - minY) * s;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawText(ctx, L, a) {
  let txt = L.field ? fieldValue(L.field, a) : L.text;
  if (L.upper) txt = txt.toUpperCase();
  ctx.save();
  ctx.font = `${L.style ? L.style + ' ' : ''}${L.weight || 700} ${L.size || 48}px ${L.font || FONT}`;
  ctx.fillStyle = L.color || WHITE;
  ctx.textAlign = L.align || 'center';
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx && L.letterSpacing) ctx.letterSpacing = `${L.letterSpacing}px`;
  if (L.shadow) {
    ctx.shadowColor = SHADOW;
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 2;
  }
  if (!txt) return ctx.restore();
  if (L.wrap) {
    const lines = wrapLines(ctx, txt, L.maxWidth || 900, L.maxLines || 3);
    const lh = L.lineHeight || (L.size || 48) * 1.15;
    const up = (lines.length - 1) * lh;
    const y0 = L.valign === 'middle' ? L.y - up / 2 : L.valign === 'bottom' ? L.y - up : L.y;
    lines.forEach((ln, i) => ctx.fillText(ln, L.x, y0 + i * lh));
    ctx.restore();
    return;
  }
  if (L.maxWidth && ctx.measureText(txt).width > L.maxWidth) {
    let base = txt;
    while (base.length > 1 && ctx.measureText(base + '…').width > L.maxWidth) base = base.slice(0, -1);
    txt = base.trimEnd() + '…';
  }
  ctx.fillText(txt, L.x, L.y);
  ctx.restore();
}

export async function render(template, activity, { photo, canvas, scale = 1 } = {}) {
  const c = canvas || document.createElement('canvas');
  c.width = SIZE.w * scale;
  c.height = SIZE.h * scale;
  const ctx = c.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, SIZE.w, SIZE.h);
  for (const L of template.layers(activity)) {
    if (L.type === 'photo') {
      if (photo) drawCover(ctx, photo, SIZE.w, SIZE.h);
      else {
        ctx.fillStyle = '#2A2D33';
        ctx.fillRect(0, 0, SIZE.w, SIZE.h);
        drawText(ctx, { text: 'Toque em “Escolher foto”', x: 540, y: 900, size: 48, weight: 600, color: 'rgba(255,255,255,0.6)' }, activity);
      }
    } else if (L.type === 'gradient') {
      const g = ctx.createLinearGradient(0, L.y0, 0, L.y1);
      g.addColorStop(0, L.from);
      g.addColorStop(1, L.to);
      ctx.fillStyle = g;
      ctx.fillRect(0, L.y0, SIZE.w, L.y1 - L.y0);
    } else if (L.type === 'rect') {
      ctx.fillStyle = L.color;
      ctx.fillRect(L.x, L.y, L.w, L.h);
    } else if (L.type === 'box') {
      ctx.fillStyle = L.color;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(L.x, L.y, L.w, L.h, L.r || 0);
      else ctx.rect(L.x, L.y, L.w, L.h);
      ctx.fill();
    } else if (L.type === 'image') {
      const img = await loadImage(L.src);
      ctx.drawImage(img, L.x || 0, L.y || 0, L.w || SIZE.w, L.h || SIZE.h);
    } else if (L.type === 'text') {
      drawText(ctx, L, activity);
    } else if (L.type === 'route') {
      drawRoute(ctx, activity.points, L, L);
    }
  }
  return c;
}
