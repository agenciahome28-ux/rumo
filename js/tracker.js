// Gravação ao vivo: GPS + manter a tela acesa + salvar o progresso.

import { Engine } from './engine.js';
import { setKV, getKV, delKV } from './store.js';

const KEY = 'recording';

export class Tracker {
  constructor({ onUpdate, onGap, onError }) {
    this.onUpdate = onUpdate || (() => {});
    this.onGap = onGap || (() => {});
    this.onError = onError || (() => {});
    this.engine = null;
    this.type = 'ride';
    this.watchId = null;
    this.wakeLock = null;
    this.lastSave = 0;
    this._onVisible = () => {
      if (document.visibilityState === 'visible' && this.engine) this._lockScreen();
    };
  }

  static async pending() {
    return getKV(KEY);
  }

  async start(type) {
    this.type = type;
    this.engine = new Engine();
    this.createdAt = Date.now();
    await this._save(true);
    this._watch();
  }

  async resume(saved) {
    this.type = saved.type;
    this.createdAt = saved.createdAt;
    this.engine = Engine.restore(saved.engine);
    this._watch();
  }

  _watch() {
    if (!('geolocation' in navigator)) {
      this.onError('Este aparelho não oferece GPS ao navegador.');
      return;
    }
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => this._onPos(pos),
      (err) => {
        const msg =
          err.code === 1
            ? 'Permissão de localização negada. Libere o acesso à localização para este site nos ajustes do celular.'
            : err.code === 3
              ? 'Procurando sinal de GPS…'
              : 'Não foi possível obter o GPS.';
        this.onError(msg, err.code);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );
    this._lockScreen();
    document.addEventListener('visibilitychange', this._onVisible);
  }

  _onPos(pos) {
    const c = pos.coords;
    const res = this.engine.add({
      lat: c.latitude,
      lon: c.longitude,
      alt: c.altitude,
      acc: c.accuracy,
      altAcc: c.altitudeAccuracy,
      spd: c.speed,
      t: pos.timestamp || Date.now(),
    });
    if (res.gap) this.onGap(res.gap);
    this.onUpdate();
    this._save();
  }

  async _lockScreen() {
    try {
      if ('wakeLock' in navigator && !this.wakeLock) {
        this.wakeLock = await navigator.wakeLock.request('screen');
        this.wakeLock.addEventListener('release', () => (this.wakeLock = null));
      }
    } catch {
      /* sem suporte ou negado: segue sem */
    }
  }

  setPaused(p) {
    this.engine.setManualPause(p);
    this.onUpdate();
    this._save(true);
  }

  async _save(force) {
    const now = Date.now();
    if (!force && now - this.lastSave < 4000) return;
    this.lastSave = now;
    await setKV(KEY, { type: this.type, createdAt: this.createdAt, engine: this.engine.snapshot() });
  }

  async stop() {
    if (this.watchId != null) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
    document.removeEventListener('visibilitychange', this._onVisible);
    try {
      await this.wakeLock?.release();
    } catch {}
    this.wakeLock = null;
    const engine = this.engine;
    this.engine = null;
    return engine;
  }

  async discard() {
    await this.stop();
    await delKV(KEY);
  }

  static clearSaved() {
    return delKV(KEY);
  }
}
