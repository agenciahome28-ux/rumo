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

// Perfil público (comunidade): foto do Google, nome e km da última atividade.
// E-mail e totais ficam em "private", que só a própria pessoa e o dono
// do Rumo podem ler. As atividades também só a pessoa e o dono leem.
const publicProfile = (user) => ({
  name: user.displayName || '',
  photo: user.photoURL || '',
  email: fb.deleteField(),
  totalKm: fb.deleteField(),
  count: fb.deleteField(),
  lastSeen: fb.serverTimestamp(),
});

const privateProfile = (user) => ({ name: user.displayName || '', email: user.email || '' });

export async function saveProfile(user) {
  await load();
  await fb.setDoc(fb.doc(db, 'users', user.uid), publicProfile(user), { merge: true });
  await fb.setDoc(fb.doc(db, 'private', user.uid), privateProfile(user), { merge: true });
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
      const last = all.reduce((m, a) => (!m || a.start > m.start ? a : m), null);
      batch.set(
        fb.doc(db, 'users', user.uid),
        {
          ...publicProfile(user),
          last: last ? { km: Math.round(last.summary.distance / 100) / 10, type: last.type, start: last.start } : null,
        },
        { merge: true }
      );
      batch.set(
        fb.doc(db, 'private', user.uid),
        {
          ...privateProfile(user),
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

// ---------- comunidade ----------
// Todo mundo logado vê foto, nome e km da última atividade de quem usa o Rumo.
// Só o dono do app consegue ler os e-mails (coleção "private").
export async function isAdmin() {
  if (!currentUser()) return false;
  try {
    await fb.getDocsFromServer(fb.query(fb.collection(db, 'private'), fb.limit(2)));
    return true;
  } catch {
    return false;
  }
}

// Lista da comunidade. Para o dono, junta e-mail e totais de cada pessoa.
export async function listUsers({ owner = false } = {}) {
  const snap = await fb.getDocsFromServer(fb.collection(db, 'users'));
  const users = snap.docs.map((d) => ({ uid: d.id, name: d.data().name, photo: d.data().photo || '', last: d.data().last || null }));
  if (owner) {
    const priv = await fb.getDocsFromServer(fb.collection(db, 'private'));
    const extra = Object.fromEntries(priv.docs.map((d) => [d.id, d.data()]));
    for (const u of users) Object.assign(u, { email: '', totalKm: 0, count: 0, ...extra[u.uid], name: u.name, photo: u.photo });
  }
  return users;
}

export async function userActivities(uid) {
  const snap = await fb.getDocsFromServer(fb.collection(db, 'users', uid, 'activities'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
