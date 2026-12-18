import { Tracker } from './tracker.js';
import { computeFromPoints } from './engine.js';
import { parseGpx, buildGpx } from './gpx.js';
import * as store from './store.js';
import * as f from './format.js';
import { TEMPLATES, START_TEMPLATE, render, drawRoute } from './templates.js';
import { phrasesFor, suggestPhrase, suggestStartPhrase, verseOfDay, NO_PHRASE } from './phrases.js';
import * as cloud from './cloud.js';
import { track, flush } from './analytics.js';

const $ = (s) => document.querySelector(s);

let type = 'ride';
let tracker = null;
let ticker = null;
let current = null; // atividade aberta no detalhe
let photo = null;

// ---------- navegação ----------
function go(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-go]').forEach((b) =>
  b.addEventListener('click', () => {
    if (b.dataset.go === 'home') refreshHistory();
    go(b.dataset.go);
  })
);

// ---------- avisos ----------
let toastTimer;
function toast(msg, ms = 4500) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), ms);
}

function ask(text, buttons) {
  const d = $('#dialog');
  $('#dialog-text').textContent = text;
  const box = $('#dialog-actions');
  box.innerHTML = '';
  return new Promise((resolve) => {
    for (const b of buttons) {
      const el = document.createElement('button');
      el.textContent = b.label;
      if (b.style) el.className = b.style;
      el.value = b.value;
      box.append(el);
    }
    d.onclose = () => resolve(d.returnValue);
    d.returnValue = '';
    d.showModal();
  });
}

// ---------- início ----------
$('#type-picker').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-type]');
  if (!b) return;
  type = b.dataset.type;
  document.querySelectorAll('#type-picker button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
});

$('#btn-start').addEventListener('click', async () => {
  tracker = makeTracker();
  await tracker.start(type);
  track('atividade_iniciada', { tipo: type });
  enterRecording();
});

async function refreshHistory() {
  const list = await store.listActivities();
  const ul = $('#history');
  ul.innerHTML = '';
  $('#history-empty').hidden = list.length > 0;
  renderTotals(list);
  for (const a of list) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.innerHTML = `<span class="h-title"></span><span class="h-date"></span><span class="h-num"></span>`;
    b.querySelector('.h-title').textContent = `${f.TYPES[a.type]?.icon || ''} ${a.title}`;
    b.querySelector('.h-date').textContent =
      `${f.dateLong(a.start)} · ${f.timeShort(a.start)} · ${f.clock(a.summary.movingMs)}`;
    b.querySelector('.h-num').textContent = `${f.km(a.summary.distance)} km`;
    b.addEventListener('click', () => openDetail(a.id));
    li.append(b);
    ul.append(li);
  }
}

// Soma de km por período (7, 14 e 30 dias, 12 meses e total).
function renderTotals(list, box = $('#totals')) {
  if (box.id === 'totals') $('#totals-box').hidden = list.length === 0;
  const now = Date.now();
  const DAY = 86400000;
  const periods = [
    ['Últimos 7 dias', now - 7 * DAY],
    ['Últimos 14 dias', now - 14 * DAY],
    ['Últimos 30 dias', now - 30 * DAY],
    ['Últimos 12 meses', new Date(new Date().setFullYear(new Date().getFullYear() - 1)).getTime()],
    ['Total', -Infinity],
  ];
  box.innerHTML = '';
  for (const [label, from] of periods) {
    const items = list.filter((a) => a.start >= from);
    const dist = items.reduce((sum, a) => sum + ((a.summary ? a.summary.distance : a.distance) || 0), 0);
    const d = document.createElement('div');
    if (label === 'Total') d.className = 'wide';
    d.innerHTML = '<div><div class="label"></div><div class="t-n"></div></div><div class="t-km"></div>';
    d.querySelector('.label').textContent = label;
    d.querySelector('.t-n').textContent = items.length === 1 ? '1 atividade' : `${items.length} atividades`;
    d.querySelector('.t-km').innerHTML = `${f.km(dist)} <small>km</small>`;
    box.append(d);
  }
}

// ---------- gravação ----------
function makeTracker() {
  return new Tracker({
    onUpdate: updateRecording,
    onGap: (g) => {
      const min = Math.round(g.ms / 60000);
      const dur = min >= 1 ? `${min} min` : `${Math.round(g.ms / 1000)} s`;
      toast(
        g.estimated
          ? `Você ficou ${dur} sem GPS. Trecho de ${f.km(g.dist)} km estimado em linha reta.`
          : `Você ficou ${dur} sem GPS, parado. Nada foi somado.`
      );
    },
    onError: (msg, code) => {
      $('#rec-status').textContent = msg;
      if (code === 1) toast(msg, 8000);
    },
  });
}

function enterRecording() {
  go('rec');
  updateRecording();
  clearInterval(ticker);
  ticker = setInterval(updateRecording, 1000);
}

function updateRecording() {
  if (!tracker?.engine) return;
  const e = tracker.engine;
  const now = Date.now();
  const usePace = f.TYPES[tracker.type]?.usePace;
  const s = e.summary(now);
  const moving = e.liveMovingMs(now);

  $('#r-time').textContent = f.clock(moving);
  $('#r-dist').textContent = f.km(e.distance);
  $('#r-elev').textContent = f.meters(e.elevGain);
  $('#r-elapsed').textContent = `Tempo total ${f.clock(e.startTime ? now - e.startTime : 0)}`;
  $('#r-speed-label').textContent = usePace ? 'Ritmo (min/km)' : 'Velocidade (km/h)';
  $('#r-avg-label').textContent = usePace ? 'Ritmo médio' : 'Média (km/h)';
  const cur = e.paused ? 0 : e.currentKmh;
  $('#r-speed').textContent = usePace ? f.pace(cur) : f.kmh(cur);
  $('#r-avg').textContent = usePace ? f.pace(s.avgKmh) : f.kmh(s.avgKmh);

  const st = $('#rec-status');
  let state;
  if (e.manualPaused) state = 'Pausado';
  else if (e.autoPaused) state = 'Pausa automática';
  else if (!e.anchor) state = 'Procurando GPS…';
  else state = `GPS ok${e.lastAcc != null ? ` · ±${Math.round(e.lastAcc)} m` : ''}`;
  if (!(st.textContent.startsWith('Permissão') && !e.anchor)) st.textContent = state;
  st.classList.toggle('paused', e.paused);

  const btn = $('#btn-pause');
  btn.textContent = e.manualPaused ? 'Continuar' : 'Pausar';
  btn.classList.toggle('resume', e.manualPaused);

  $('#p-dist').textContent = `${f.km(e.distance)} km`;
  $('#p-time').textContent = f.clock(moving);
  $('#p-state').textContent = e.paused ? state : '';
}

$('#btn-pause').addEventListener('click', () => {
  tracker.setPaused(!tracker.engine.manualPaused);
});

$('#btn-finish').addEventListener('click', async () => {
  const e = tracker.engine;
  if (e.distance < 50) {
    const r = await ask('A atividade tem menos de 50 m. O que deseja fazer?', [
      { label: 'Continuar gravando', value: 'cancel' },
      { label: 'Descartar', value: 'discard', style: 'danger' },
    ]);
    if (r === 'discard') {
      await tracker.discard();
      clearInterval(ticker);
      tracker = null;
      refreshHistory();
      go('home');
    }
    return;
  }
  const r = await ask('Finalizar a atividade?', [
    { label: 'Salvar atividade', value: 'save', style: 'primary' },
    { label: 'Continuar gravando', value: 'cancel' },
    { label: 'Descartar', value: 'discard', style: 'danger' },
  ]);
  if (r === 'cancel' || !r) return;
  if (r === 'discard') {
    const sure = await ask('Descartar mesmo? Isso não pode ser desfeito.', [
      { label: 'Sim, descartar', value: 'yes', style: 'danger' },
      { label: 'Voltar', value: 'no' },
    ]);
    if (sure !== 'yes') return;
    await tracker.discard();
    clearInterval(ticker);
    tracker = null;
    go('home');
    refreshHistory();
    return;
  }
  clearInterval(ticker);
  const t = tracker.type;
  const engine = await tracker.stop();
  tracker = null;
  const a = buildActivity(t, engine);
  await store.saveActivity(a);
  await Tracker.clearSaved();
  syncCloud([a]);
  track('atividade_salva', usageData(a));
  await openDetail(a.id);
  toast('Atividade salva! Se quiser, dê um título e conte como foi.');
});

function buildActivity(t, engine, title) {
  const start = engine.startTime ?? Date.now();
  return {
    id: `${start}-${Math.random().toString(36).slice(2, 7)}`,
    type: t,
    title: title || f.defaultTitle(t, start),
    start,
    end: engine.lastT ?? start,
    points: engine.points,
    summary: engine.summary(),
  };
}

// Modo bolso
$('#btn-pocket').addEventListener('click', () => {
  $('#pocket').hidden = false;
});
let lastTap = 0;
$('#pocket').addEventListener('click', () => {
  const now = Date.now();
  if (now - lastTap < 400) $('#pocket').hidden = true;
  lastTap = now;
});

// ---------- importar GPX ----------
$('#gpx-input').addEventListener('change', async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    const { name, points } = parseGpx(await file.text());
    const engine = computeFromPoints(points);
    if (engine.distance < 10) throw new Error('O percurso do arquivo está vazio ou muito curto.');
    const a = buildActivity(type, engine, name);
    await store.saveActivity(a);
    syncCloud([a]);
    track('gpx_importado', usageData(a));
    openDetail(a.id);
  } catch (err) {
    toast(err.message || 'Não foi possível ler o arquivo.');
  }
});

// ---------- detalhe ----------
async function openDetail(id) {
  current = await store.getActivity(id);
  if (!current) return go('home');
  const a = current;
  const s = a.summary;
  const usePace = f.TYPES[a.type]?.usePace;
  $('#d-type').textContent = f.TYPES[a.type]?.label || 'Atividade';
  $('#d-when').textContent = `${f.dateLong(a.start)} às ${f.timeShort(a.start)}`;
  $('#d-title').value = a.title;
  $('#d-desc').value = a.description || '';
  $('#d-desc').placeholder = `Como foi a ${(f.TYPES[a.type]?.label || 'atividade').toLowerCase()}?`;

  const items = [
    ['Distância', `${f.km(s.distance)} km`],
    ['Ganho de elevação', f.withUnit(f.meters(s.elevGain), "m")],
    ['Tempo de movimentação', f.clock(s.movingMs)],
    usePace ? ['Ritmo médio', `${f.pace(s.avgKmh)} /km`] : ['Velocidade média', `${f.kmh(s.avgKmh)} km/h`],
    ['Elevação máxima', f.withUnit(f.meters(s.elevMax), "m")],
    ['Velocidade máx.', `${f.kmh(s.maxKmh)} km/h`],
    ['Tempo total', f.clock(s.elapsedMs)],
    usePace ? ['Velocidade média', `${f.kmh(s.avgKmh)} km/h`] : ['Ritmo médio', `${f.pace(s.avgKmh)} /km`],
  ];
  const box = $('#d-stats');
  box.innerHTML = '';
  for (const [k, v] of items) {
    const d = document.createElement('div');
    d.innerHTML = '<div class="label"></div><div class="v"></div>';
    d.querySelector('.label').textContent = k;
    d.querySelector('.v').textContent = v;
    box.append(d);
  }

  const est = $('#d-estimated');
  est.hidden = !(s.estimatedMs > 0);
  if (s.estimatedMs > 0) {
    est.textContent = `${f.km(s.estimatedDist)} km (${f.duration(s.estimatedMs)}) foram estimados em linha reta porque o GPS ficou sem sinal ou o app saiu da tela.`;
  }

  const c = $('#d-route');
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  drawRoute(ctx, a.points, { x: 30, y: 30, w: c.width - 60, h: c.height - 60 }, { color: '#94DD36', width: 8 });
  go('detail');
}

$('#d-desc').addEventListener('change', async (e) => {
  if (!current) return;
  current.description = e.target.value.trim();
  await store.saveActivity(current);
});

$('#d-title').addEventListener('change', async (e) => {
  if (!current) return;
  current.title = e.target.value.trim() || f.defaultTitle(current.type, current.start);
  e.target.value = current.title;
  await store.saveActivity(current);
});

$('#btn-delete').addEventListener('click', async () => {
  const r = await ask('Excluir esta atividade? Isso não pode ser desfeito.', [
    { label: 'Excluir', value: 'yes', style: 'danger' },
    { label: 'Cancelar', value: 'no' },
  ]);
  if (r !== 'yes') return;
  await store.deleteActivity(current.id);
  cloud.removeActivity(current.id);
  syncCloud([]);
  current = null;
  await refreshHistory();
  go('home');
});

$('#btn-gpx').addEventListener('click', () => {
  const blob = new Blob([buildGpx(current)], { type: 'application/gpx+xml' });
  shareOrDownload(blob, `${slug(current.title)}.gpx`);
  track('gpx_exportado', { tipo: current.type });
});

// ---------- compartilhar ----------
const slug = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'rumo';

let slideIndex = 0;

$('#btn-share').addEventListener('click', async () => {
  go('share');
  fillPhrases(current.type, suggestPhrase(current), current.phrase);
  await buildCarousel();
});

// ----- frases -----
// Preenche um seletor de frases (sugerida, grupos, "escrever a minha") e
// chama onChange(texto) quando a escolha muda ('' = usar a sugerida).
function phrasePicker(sel, custom, onChange, { allowNone = false } = {}) {
  sel.addEventListener('change', () => {
    custom.hidden = sel.value !== '__custom';
    if (sel.value === '__custom') {
      custom.focus();
      if (custom.value.trim()) onChange(custom.value.trim());
      return;
    }
    onChange(sel.value === '__auto' ? '' : sel.value);
  });
  custom.addEventListener('change', () => onChange(custom.value.trim()));
  return function fill(actType, suggestion, chosen) {
    sel.innerHTML = '';
    const add = (parent, value, label) => {
      const o = document.createElement('option');
      o.value = value;
      o.textContent = label;
      parent.append(o);
    };
    add(sel, '__auto', `✨ Sugerida: ${suggestion}`);
    const known = new Set();
    for (const g of phrasesFor(actType)) {
      const og = document.createElement('optgroup');
      og.label = g.nome;
      for (const t of g.frases) {
        add(og, t, t);
        known.add(t);
      }
      sel.append(og);
    }
    add(sel, '__custom', '✍️ Escrever a minha…');
    if (allowNone) add(sel, NO_PHRASE, '🚫 Sem frase');
    if (!chosen) sel.value = '__auto';
    else if (chosen === NO_PHRASE && allowNone) sel.value = NO_PHRASE;
    else if (known.has(chosen)) sel.value = chosen;
    else {
      sel.value = '__custom';
      custom.value = chosen;
    }
    custom.hidden = sel.value !== '__custom';
  };
}

const fillPhrases = phrasePicker($('#phrase-select'), $('#phrase-custom'), async (text) => {
  current.phrase = text || '';
  await store.saveActivity(current);
  await rerenderKeepingSlide();
}, { allowNone: true });

async function rerenderKeepingSlide() {
  const keep = slideIndex;
  await buildCarousel();
  const car = $('#carousel');
  car.scrollLeft = keep * (car.firstElementChild.offsetWidth + 14);
  slideIndex = keep;
  updateShareUi();
}

async function buildCarousel() {
  const car = $('#carousel');
  car.innerHTML = '';
  $('#dots').innerHTML = '';
  for (const t of TEMPLATES) {
    const slide = document.createElement('div');
    slide.className = 'slide' + (t.transparent ? ' transparent' : '');
    const c = document.createElement('canvas');
    slide.append(c);
    const name = document.createElement('div');
    name.className = 'slide-name';
    name.textContent = t.transparent ? `${t.name} · transparente` : t.name;
    slide.append(name);
    car.append(slide);
    $('#dots').append(document.createElement('span'));
    await render(t, current, { photo, canvas: c, scale: 0.5 });
  }
  car.onscroll = () => {
    const w = car.firstElementChild?.offsetWidth || 1;
    slideIndex = Math.round(car.scrollLeft / (w + 14));
    updateShareUi();
  };
  car.scrollLeft = 0;
  slideIndex = 0;
  updateShareUi();
}

function updateShareUi() {
  [...$('#dots').children].forEach((d, i) => d.classList.toggle('on', i === slideIndex));
  const t = TEMPLATES[slideIndex];
  $('#photo-label').hidden = !t?.needsPhoto;
  $('#share-hint').textContent = t?.transparent
    ? 'Imagem com fundo transparente: cole por cima de qualquer foto nos Stories.'
    : photo
      ? ''
      : 'Escolha uma foto do percurso.';
}

$('#photo-input').addEventListener('change', async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    photo = await loadPhoto(file);
    await rerenderKeepingSlide();
  } catch {
    toast('Não foi possível abrir essa foto.');
  }
});

function loadPhoto(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = url;
  });
}

$('#btn-export').addEventListener('click', async () => {
  const t = TEMPLATES[slideIndex];
  if (t.needsPhoto && !photo) {
    toast('Escolha uma foto primeiro.');
    return;
  }
  const c = await render(t, current, { photo, scale: 1 });
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  shareOrDownload(blob, `rumo-${slug(current.title)}-${t.id}.png`);
  track('imagem_compartilhada', { modelo: t.id, tipo: current.type });
});

async function shareOrDownload(blob, filename) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ---------- foto de saída ----------
let startPhoto = null;
let startPhrase = '';

const startActivity = () => ({
  id: 'saida',
  type,
  start: Date.now(),
  phrase: startPhrase || suggestStartPhrase(type),
  summary: { distance: 0 },
  points: [],
});

const fillStartPhrases = phrasePicker($('#start-phrase-select'), $('#start-phrase-custom'), (text) => {
  startPhrase = text;
  renderStart();
});

function renderStart() {
  return render(START_TEMPLATE, startActivity(), { photo: startPhoto, canvas: $('#start-canvas'), scale: 0.5 });
}

$('#start-photo-input').addEventListener('change', async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    startPhoto = await loadPhoto(file);
  } catch {
    toast('Não foi possível abrir essa foto.');
    return;
  }
  if (!$('#start-share').classList.contains('active')) {
    fillStartPhrases(type, suggestStartPhrase(type), startPhrase);
    go('start-share');
  }
  await renderStart();
});

$('#btn-start-export').addEventListener('click', async () => {
  const c = await render(START_TEMPLATE, startActivity(), { photo: startPhoto, scale: 1 });
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
  shareOrDownload(blob, `rumo-saida-${new Date().toISOString().slice(0, 10)}.jpg`);
  track('foto_saida', { tipo: type });
});

// Só números gerais para o contador de uso (nada de local, título ou percurso).
const usageData = (a) => ({
  tipo: a.type,
  km: Math.round(a.summary.distance / 100) / 10,
  minutos: Math.round(a.summary.movingMs / 60000),
});

// ---------- conta ----------
async function syncCloud(changed) {
  if (!cloud.currentUser()) return;
  const all = await store.listActivities();
  cloud.syncActivities(changed ?? all, all);
}

const firstName = (u) => (u?.displayName || '').trim().split(/\s+/)[0];

function updateHello(user) {
  const h = $('#hello');
  h.hidden = !user;
  if (!user) return;
  const name = firstName(user);
  h.textContent = name ? `Oi, ${name} 👋` : 'Oi! 👋';
  const small = document.createElement('small');
  small.textContent = 'Bora pro rumo de hoje?';
  h.append(small);
}

$('#hello').addEventListener('click', async () => {
  const u = cloud.currentUser();
  if (!u) return;
  const r = await ask(`Conectado como ${u.displayName || ''} (${u.email}).`, [
    { label: 'Fechar', value: 'close', style: 'primary' },
    { label: 'Sair da conta', value: 'out', style: 'danger' },
  ]);
  if (r === 'out') await cloud.logout();
});

const AUTH_MSG = {
  'auth/unauthorized-domain': 'Login ainda não liberado para este endereço. Avise o responsável pelo Rumo.',
  'auth/too-many-requests': 'Muitas tentativas. Espere um pouco e tente de novo.',
  'auth/network-request-failed': 'Sem internet. Conecte-se para entrar.',
  'auth/popup-closed-by-user': '',
  'auth/cancelled-popup-request': '',
};
const authError = (err) => {
  const msg = AUTH_MSG[err?.code];
  if (msg !== '') toast(msg || 'Não foi possível entrar. Tente de novo.');
};

$('#btn-google').addEventListener('click', () => cloud.signInGoogle().catch(authError));

let admin = false;

async function onUser(user) {
  updateHello(user);
  $('#btn-admin').hidden = true;
  if (!user) {
    if (!tracker) go('login');
    return;
  }
  if ($('#login').classList.contains('active')) {
    await refreshHistory();
    go('home');
  }
  $('#btn-admin').hidden = false;
  cloud.saveProfile(user).catch(() => {});
  syncCloud();
  admin = await cloud.isAdmin();
}

// ---------- Comunidade Rumo ----------
$('#btn-admin').addEventListener('click', async () => {
  go('admin');
  const ul = $('#admin-list');
  ul.innerHTML = '';
  $('#admin-count').textContent = 'Carregando…';
  try {
    const me = cloud.currentUser()?.uid;
    // Quem pedalou/correu por último aparece primeiro.
    const users = (await cloud.listUsers({ owner: admin })).sort((a, b) => (b.last?.start || 0) - (a.last?.start || 0));
    $('#admin-count').textContent = users.length === 1 ? '1 pessoa no Rumo' : `${users.length} pessoas no Rumo`;
    for (const u of users) {
      const li = document.createElement('li');
      const b = document.createElement(admin ? 'button' : 'div');
      b.className = 'person';
      b.innerHTML = '<span class="avatar"></span><span class="h-title"></span><span class="h-sub"></span><span class="h-num"></span>';
      setAvatar(b.querySelector('.avatar'), u);
      b.querySelector('.h-title').textContent = (u.name || '(sem nome)') + (u.uid === me ? ' (você)' : '');
      const label = u.last ? `Última ${(f.TYPES[u.last.type]?.label || 'atividade').toLowerCase()}` : 'Nenhuma atividade ainda';
      b.querySelector('.h-sub').textContent = admin
        ? `${label} · total ${f.km((u.totalKm || 0) * 1000)} km · ${u.email || ''}`
        : label;
      b.querySelector('.h-num').textContent = u.last ? `${f.TYPES[u.last.type]?.icon || ''} ${f.km(u.last.km * 1000)} km` : '—';
      if (admin) b.addEventListener('click', () => openAdminUser(u));
      li.append(b);
      ul.append(li);
    }
  } catch {
    $('#admin-count').textContent = 'Não foi possível carregar. Verifique a internet.';
  }
});

function setAvatar(el, u) {
  el.textContent = (u.name || '?').trim().charAt(0).toUpperCase();
  if (!u.photo) return;
  const img = new Image();
  img.referrerPolicy = 'no-referrer'; // a foto do Google não carrega com referer de outro site
  img.alt = '';
  img.onload = () => el.replaceChildren(img);
  img.src = u.photo;
}

async function openAdminUser(u) {
  go('admin-user');
  $('#au-name').textContent = u.name || '(sem nome)';
  $('#au-email').textContent = u.email || '';
  $('#au-totals').innerHTML = '';
  const ul = $('#au-list');
  ul.innerHTML = '';
  try {
    const acts = (await cloud.userActivities(u.uid)).sort((a, b) => b.start - a.start);
    renderTotals(acts, $('#au-totals'));
    for (const a of acts) {
      const li = document.createElement('li');
      const d = document.createElement('button');
      d.innerHTML = '<span class="h-title"></span><span class="h-date"></span><span class="h-num"></span>';
      d.querySelector('.h-title').textContent = `${f.TYPES[a.type]?.icon || ''} ${f.TYPES[a.type]?.label || ''}`;
      d.querySelector('.h-date').textContent = `${f.dateLong(a.start)} · ${f.clock(a.movingMs)}`;
      d.querySelector('.h-num').textContent = `${f.km(a.distance)} km`;
      li.append(d);
      ul.append(li);
    }
  } catch {
    toast('Não foi possível carregar. Verifique a internet.');
  }
}

// ---------- inicialização ----------
async function init() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  const [verse, ref] = verseOfDay().split(' · ');
  $('#verse').textContent = verse;
  const r = document.createElement('span');
  r.textContent = ref;
  $('#verse').append(r);
  await refreshHistory();
  track('app_aberto', { instalado: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true });
  flush();
  if (cloud.enabled) cloud.watchUser(onUser);

  // Retoma uma gravação que estava em andamento (app fechado ou recarregado).
  const saved = await Tracker.pending();
  if (saved?.engine) {
    tracker = makeTracker();
    type = saved.type;
    await tracker.resume(saved);
    enterRecording();
    toast('Atividade em andamento retomada.');
  }
}
init();
