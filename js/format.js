// Formatação no padrão brasileiro.

const nf = (d) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const n0 = nf(0), n1 = nf(1), n2 = nf(2);

export const km = (m) => n2.format(m / 1000);
export const kmh = (v) => n1.format(v || 0);
export const meters = (m) => (m == null ? '–' : n0.format(Math.round(m)));

// 1:01:01  ou  12:34
export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

// 1 h 1 min  ou  34 min
export function duration(ms) {
  const totalMin = Math.round(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

// ritmo min/km a partir de km/h
export function pace(kmhValue) {
  if (!kmhValue || kmhValue < 0.5) return '–';
  const secPerKm = 3600 / kmhValue;
  const m = Math.floor(secPerKm / 60);
  const s = String(Math.round(secPerKm % 60)).padStart(2, '0');
  return s === '60' ? `${m + 1}:00` : `${m}:${s}`;
}

const WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
export const weekday = (t) => WEEKDAYS[new Date(t).getDay()];

export function dateLong(t) {
  return new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
}
export function timeShort(t) {
  return new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export const TYPES = {
  ride: { label: 'Pedalada', icon: '🚴', usePace: false },
  run: { label: 'Corrida', icon: '🏃', usePace: true },
  walk: { label: 'Caminhada', icon: '🚶', usePace: true },
};

export function defaultTitle(type, start) {
  const h = new Date(start).getHours();
  const period = h < 12 ? 'matinal' : h < 18 ? 'à tarde' : 'noturna';
  const label = TYPES[type]?.label || 'Atividade';
  return `${weekday(start)} · ${label} ${period}`;
}

export const withUnit = (v, unit) => (v === '–' ? '–' : `${v} ${unit}`);
