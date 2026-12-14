// Contador de uso anônimo.
// Envia só o nome do evento e poucos números (tipo de atividade, km arredondado,
// modelo de imagem). Nunca envia localização, percurso, título, descrição ou fotos.
// Sem internet, guarda na fila e envia depois.

import { getKV, setKV } from './store.js';

const ENDPOINT = 'https://kchyymxvtqzfhcgssclp.supabase.co/rest/v1/rumo_eventos';
const KEY = 'sb_publishable_2ajOVSszw4sRzDsFtKspnA_ueFzLqF_';
const MAX_QUEUE = 200;

let devicePromise;
function deviceId() {
  if (!devicePromise) {
    devicePromise = (async () => {
      let id = await getKV('aparelho');
      if (!id) {
        id = crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        await setKV('aparelho', id);
      }
      return id;
    })();
  }
  return devicePromise;
}

export async function track(evento, dados = {}) {
  try {
    const aparelho = await deviceId();
    const fila = (await getKV('fila-eventos')) || [];
    fila.push({ aparelho, evento, dados });
    await setKV('fila-eventos', fila.slice(-MAX_QUEUE));
    flush();
  } catch {
    /* o contador nunca pode atrapalhar o app */
  }
}

let sending = false;
export async function flush() {
  if (sending || !navigator.onLine) return;
  sending = true;
  try {
    const fila = (await getKV('fila-eventos')) || [];
    if (!fila.length) return;
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(fila),
      keepalive: true,
    });
    if (res.ok) {
      const atual = (await getKV('fila-eventos')) || [];
      await setKV('fila-eventos', atual.slice(fila.length));
    }
  } catch {
    /* sem rede: tenta de novo depois */
  } finally {
    sending = false;
  }
}

addEventListener('online', flush);
