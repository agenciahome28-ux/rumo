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

export const SIZE = { w: 1080, h: 1920 };

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const WHITE = '#FFFFFF';
const ACCENT = '#F2A93B'; // cor provisória — será trocada pela identidade do Rumo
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
      { type: 'text', text: 'Distância', x: 540, y: 470, size: 46, weight: 600, shadow: true },
      { type: 'text', field: 'distance', x: 540, y: 580, size: 120, weight: 800, shadow: true },
      { type: 'text', text: 'Elevação', x: 540, y: 720, size: 46, weight: 600, shadow: true },
      { type: 'text', field: 'elevGain', x: 540, y: 830, size: 120, weight: 800, shadow: true },
      { type: 'text', text: 'Tempo', x: 540, y: 970, size: 46, weight: 600, shadow: true },
      { type: 'text', field: 'duration', x: 540, y: 1080, size: 120, weight: 800, shadow: true },
      { type: 'route', x: 390, y: 1150, w: 300, h: 300, color: ACCENT, width: 12, shadow: true },
      { type: 'text', text: 'RUMO', x: 540, y: 1560, size: 64, weight: 900, letterSpacing: 10, shadow: true },
    ],
  },
  {
    id: 'percurso',
    name: 'Percurso',
    transparent: true,
    layers: (a) => [
      { type: 'route', x: 190, y: 300, w: 700, h: 900, color: ACCENT, width: 16, shadow: true },
      { type: 'text', text: 'RUMO', x: 540, y: 1330, size: 64, weight: 900, letterSpacing: 10, shadow: true },
      { type: 'text', text: 'Distância', x: 220, y: 1440, size: 38, weight: 600, shadow: true },
      { type: 'text', field: 'distance', x: 220, y: 1515, size: 64, weight: 800, shadow: true },
      { type: 'text', text: 'Elevação', x: 540, y: 1440, size: 38, weight: 600, shadow: true },
      { type: 'text', field: 'elevGain', x: 540, y: 1515, size: 64, weight: 800, shadow: true },
      { type: 'text', text: 'Tempo', x: 860, y: 1440, size: 38, weight: 600, shadow: true },
      { type: 'text', field: 'duration', x: 860, y: 1515, size: 64, weight: 800, shadow: true },
    ],
  },
  {
    id: 'foto',
    name: 'Foto',
    transparent: false,
    needsPhoto: true,
    layers: (a) => [
      { type: 'photo' },
      { type: 'gradient', y0: 1100, y1: 1920, from: 'rgba(0,0,0,0)', to: 'rgba(0,0,0,0.75)' },
      { type: 'text', field: 'title', x: 70, y: 1420, size: 48, weight: 700, align: 'left', maxWidth: 940 },
      { type: 'text', text: 'Distância', x: 70, y: 1500, size: 32, weight: 500, align: 'left', color: 'rgba(255,255,255,0.8)' },
      { type: 'text', field: 'distance', x: 70, y: 1565, size: 58, weight: 800, align: 'left' },
      { type: 'text', text: 'Elevação', x: 420, y: 1500, size: 32, weight: 500, align: 'left', color: 'rgba(255,255,255,0.8)' },
      { type: 'text', field: 'elevGain', x: 420, y: 1565, size: 58, weight: 800, align: 'left' },
      { type: 'text', text: thirdLabel(a), x: 700, y: 1500, size: 32, weight: 500, align: 'left', color: 'rgba(255,255,255,0.8)' },
      { type: 'text', field: third(a), x: 700, y: 1565, size: 58, weight: 800, align: 'left' },
      { type: 'route', x: 880, y: 1260, w: 130, h: 130, color: ACCENT, width: 8 },
      { type: 'text', text: 'RUMO', x: 1010, y: 1660, size: 40, weight: 900, align: 'right', letterSpacing: 6 },
    ],
  },
];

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
  ctx.font = `${L.weight || 700} ${L.size || 48}px ${L.font || FONT}`;
  ctx.fillStyle = L.color || WHITE;
  ctx.textAlign = L.align || 'center';
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx && L.letterSpacing) ctx.letterSpacing = `${L.letterSpacing}px`;
  if (L.shadow) {
    ctx.shadowColor = SHADOW;
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 2;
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
