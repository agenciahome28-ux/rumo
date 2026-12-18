// Frases para os modelos de imagem. Todas originais (ou versículos), para
// não esbarrar em direitos autorais. `so` limita a frase a tipos de atividade.
// As mesmas frases servem para a foto de saída e para depois da atividade.

const NOT_RIDE = ['run', 'walk'];

export const PHRASE_GROUPS = [
  {
    nome: 'Fé',
    frases: [
      { t: 'Prossigo para o alvo.' },
      { t: 'Ele dirige os meus passos.' },
      { t: 'Combati, completei, guardei a fé.' },
      { t: 'Cansado, mas guardado.' },
      { t: 'Subida é só oração com as pernas.' },
      { t: 'O caminho é graça. Eu só sigo.' },
      { t: 'Correr sem cansar, andar sem fatigar.' },
      { t: 'Com Ele, toda subida tem topo.' },
      { t: 'Renovado como a águia.' },
      { t: 'Saindo com fé, voltando com gratidão.' },
    ],
  },
  {
    nome: 'Motivação',
    frases: [
      { t: 'Cada km conta.' },
      { t: 'Um km de cada vez.' },
      { t: 'Hoje eu escolhi ir.' },
      { t: 'Constância vence talento.' },
      { t: 'Devagar também é rumo.' },
      { t: 'O difícil de hoje é o fácil de amanhã.' },
      { t: 'Não parei. Só pausei.' },
      { t: 'Feito é melhor que perfeito.' },
      { t: 'Desculpa não leva ninguém longe.' },
      { t: 'Longe é só onde eu ainda não fui.' },
    ],
  },
  {
    nome: 'Humor',
    frases: [
      { t: 'Só mais uma subida, disse eu 4 vezes.' },
      { t: 'Pedalei pra comer pão de queijo sem culpa.', so: ['ride'] },
      { t: 'Corri pra comer pão de queijo sem culpa.', so: ['run'] },
      { t: 'Andei pra comer pão de queijo sem culpa.', so: ['walk'] },
      { t: 'Minha terapia tem pneu.', so: ['ride'] },
      { t: 'Minha terapia tem tênis.', so: NOT_RIDE },
      { t: 'O GPS diz que eu fui. As pernas confirmam.' },
      { t: 'Acordei antes do galo.' },
      { t: 'Café, estrada e nenhum arrependimento.' },
      { t: 'Suei, mas foi de propósito.' },
    ],
  },
  {
    nome: 'Estrada',
    frases: [
      { t: 'Antes do sol, já no rumo.' },
      { t: 'Bom dia é com o pé no pedal.', so: ['ride'] },
      { t: 'Bom dia é com o pé na estrada.', so: NOT_RIDE },
      { t: 'A noite também tem rumo.' },
      { t: 'Estrada de terra e alma leve.' },
      { t: 'O nascer do sol tem outro gosto daqui.' },
      { t: 'Poeira na roupa, paz no peito.' },
      { t: 'Onde o asfalto acaba, a história começa.' },
      { t: 'Vento na cara, cabeça no lugar.' },
      { t: 'Paisagem que filtro nenhum alcança.' },
    ],
  },
];

export function phrasesFor(type) {
  return PHRASE_GROUPS.map((g) => ({
    nome: g.nome,
    frases: g.frases.filter((p) => !p.so || p.so.includes(type)).map((p) => p.t),
  }));
}

function pick(type, seed) {
  const pool = phrasesFor(type).filter((g) => g.nome === 'Fé' || g.nome === 'Motivação').flatMap((g) => g.frases);
  let hash = 0;
  for (const ch of String(seed)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[hash % pool.length];
}

function byHour(type, h) {
  if (h < 6) return 'Antes do sol, já no rumo.';
  if (h >= 19) return 'A noite também tem rumo.';
  if (h < 9) return type === 'ride' ? 'Bom dia é com o pé no pedal.' : 'Bom dia é com o pé na estrada.';
  return null;
}

// Frase sugerida de acordo com a atividade (horário, distância, subida).
export function suggestPhrase(a) {
  const km = a.summary.distance / 1000;
  const h = new Date(a.start).getHours();
  const gain = a.summary.elevGain || 0;
  const ride = a.type === 'ride';
  if (h < 6) return byHour(a.type, h);
  if (gain >= 300) return 'Subida é só oração com as pernas.';
  if ((ride && km >= 50) || (!ride && km >= 21)) return 'Longe é só onde eu ainda não fui.';
  // Sem contexto especial: uma de Fé/Motivação, sempre a mesma para a atividade.
  return byHour(a.type, h) || pick(a.type, a.id);
}

// Frase sugerida para a foto de saída (antes de começar).
export function suggestStartPhrase(type, when = Date.now()) {
  const d = new Date(when);
  return byHour(type, d.getHours()) || pick(type, d.toDateString());
}

export const NO_PHRASE = '__none';
export const phraseOf = (a) => (a.phrase === NO_PHRASE ? '' : a.phrase || suggestPhrase(a));

// Versículos curtos para o topo da tela inicial (um por dia).
const VERSES = [
  'Prossigo para o alvo. · Fp 3:14',
  'O Senhor dirige os passos. · Pv 16:9',
  'Correrão e não se cansarão. · Is 40:31',
  'Lâmpada para os meus pés. · Sl 119:105',
  'Esforça-te e tem bom ânimo. · Js 1:9',
  'Corramos com perseverança. · Hb 12:1',
  'Tudo posso naquele que me fortalece. · Fp 4:13',
];
export function verseOfDay(when = Date.now()) {
  const day = Math.floor((when - new Date(when).getTimezoneOffset() * 60000) / 86400000);
  return VERSES[day % VERSES.length];
}
