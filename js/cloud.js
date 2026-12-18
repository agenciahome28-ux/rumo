// Contas (Firebase Auth) e envio dos números das atividades (Firestore).
// Só vai para a nuvem: nome, e-mail e o resumo de cada atividade
// (data, tipo, km, tempo, subida). Percurso e fotos ficam no celular.

import { firebaseConfig } from './firebase-config.js';

export const enabled = !!firebaseConfig?.apiKey;

let fb, app, auth, db;

async function load() {
  if (!enabled) return null;
  if (!fb) {
    fb = await import('./vendor/firebase.js');
    app = fb.initializeApp(firebaseConfig);
    auth = fb.initializeAuth(app, {
      persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence],
      popupRedirectResolver: fb.browserPopupRedirectResolver,
    });
    auth.languageCode = 'pt';
    db = fb.initializeFirestore(app, {
      localCache: fb.persistentLocalCache({ tabManager: fb.persistentSingleTabManager() }),
    });
  }
  return fb;
}

// Chama cb(user | null) sempre que a pessoa entra ou sai.
export async function watchUser(cb) {
  if (!(await load())) return cb(null);
  fb.getRedirectResult(auth).catch(() => {});
  fb.onAuthStateChanged(auth, cb);
}

export const currentUser = () => auth?.currentUser || null;

export async function signInGoogle() {
  await load();
  const provider = new fb.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await fb.signInWithPopup(auth, provider);
  } catch (err) {
    // Alguns navegadores bloqueiam a janelinha; nesse caso vai pela página inteira.
    if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
      await fb.signInWithRedirect(auth, provider);
    } else throw err;
  }
}

export async function logout() {
  await load();
  await fb.signOut(auth);
}

export async function saveProfile(user, name) {
  await load();
  await fb.setDoc(
    fb.doc(db, 'users', user.uid),
    { name: name || user.displayName || '', email: user.email || '', lastSeen: fb.serverTimestamp() },
    { merge: true }
  );
}

const resumo = (a) => ({
  type: a.type,
  start: a.start,
  distance: Math.round(a.summary.distance || 0),
  movingMs: Math.round(a.summary.movingMs || 0),
  elevGain: Math.round(a.summary.elevGain || 0),
});

// Envia (ou atualiza) o resumo das atividades `changed` e o total do usuário
// calculado com `all`. Sem internet, o Firestore guarda e envia depois.
export async function syncActivities(changed, all) {
  const user = currentUser();
  if (!user) return;
  for (let i = 0; i < changed.length || i === 0; i += 400) {
    const batch = fb.writeBatch(db);
    for (const a of changed.slice(i, i + 400)) batch.set(fb.doc(db, 'users', user.uid, 'activities', a.id), resumo(a));
    if (i === 0) {
      batch.set(
        fb.doc(db, 'users', user.uid),
        {
          name: user.displayName || '',
          email: user.email || '',
          lastSeen: fb.serverTimestamp(),
          totalKm: Math.round(all.reduce((s, a) => s + (a.summary.distance || 0), 0) / 100) / 10,
          count: all.length,
        },
        { merge: true }
      );
    }
    batch.commit().catch(() => {});
  }
}

export async function removeActivity(id) {
  const user = currentUser();
  if (!user) return;
  fb.deleteDoc(fb.doc(db, 'users', user.uid, 'activities', id)).catch(() => {});
}

// ---------- painel do dono do app ----------
// As regras do Firestore só deixam o dono listar os usuários; para os
// outros a consulta é recusada e o painel não aparece.
export async function isAdmin() {
  if (!currentUser()) return false;
  try {
    await fb.getDocsFromServer(fb.query(fb.collection(db, 'users'), fb.limit(1)));
    return true;
  } catch {
    return false;
  }
}

export async function listUsers() {
  const snap = await fb.getDocsFromServer(fb.collection(db, 'users'));
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
}

export async function userActivities(uid) {
  const snap = await fb.getDocsFromServer(fb.collection(db, 'users', uid, 'activities'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
