// Armazenamento local (IndexedDB). Tudo fica no próprio celular.

const DB = 'rumo';
let dbp;

function open() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('activities', { keyPath: 'id' });
        db.createObjectStore('kv');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    const r = fn(s);
    t.oncomplete = () => resolve(r?.result);
    t.onerror = () => reject(t.error);
  });
}

export const saveActivity = (a) => tx('activities', 'readwrite', (s) => s.put(a));
export const getActivity = (id) => tx('activities', 'readonly', (s) => s.get(id));
export const deleteActivity = (id) => tx('activities', 'readwrite', (s) => s.delete(id));
export async function listActivities() {
  const all = (await tx('activities', 'readonly', (s) => s.getAll())) || [];
  return all.sort((a, b) => b.start - a.start);
}

export const setKV = (k, v) => tx('kv', 'readwrite', (s) => s.put(v, k));
export const getKV = (k) => tx('kv', 'readonly', (s) => s.get(k));
export const delKV = (k) => tx('kv', 'readwrite', (s) => s.delete(k));
