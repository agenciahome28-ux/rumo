// Motor de cálculo do Rumo.
// Recebe pontos de GPS em ordem (ao vivo ou vindos de um GPX) e calcula
// distância, tempo de movimentação, velocidades, elevação e pausa automática.

export const DEFAULTS = {
  pauseKmh: 2.5,       // abaixo disso por pauseAfterMs → pausa automática
  resumeKmh: 3.5,      // acima disso → retoma
  pauseAfterMs: 5000,
  gapMs: 15000,        // intervalo sem GPS maior que isso = app ficou em segundo plano
  maxAccuracy: 35,     // descarta pontos com precisão pior que isso (metros)
  minStep: 3,          // movimentos menores que isso são tratados como ruído
  elevThreshold: 4,    // subida mínima para contar ganho de elevação (metros)
  maxKmh: 120,         // acima disso é erro de GPS
};

const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;

export function haversine(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

const median = (arr) => {
  const s = [...arr].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export class Engine {
  constructor(opts = {}) {
    this.o = { ...DEFAULTS, ...opts };
    this.reset();
  }

  reset() {
    this.points = [];        // percurso: {lat, lon, alt, t, e?:1 (estimado), b?:1 (início após pausa manual)}
    this.distance = 0;       // metros
    this.movingMs = 0;
    this.maxKmh = 0;
    this.elevGain = 0;
    this.elevMax = null;
    this.elevRef = null;
    this.altBuf = [];
    this.speedBuf = [];
    this.currentKmh = 0;
    this.autoPaused = false;
    this.manualPaused = false;
    this.slowSince = null;
    this.anchor = null;      // último ponto usado para distância
    this.lastT = null;       // último horário processado
    this.startTime = null;
    this.estimatedMs = 0;
    this.estimatedDist = 0;
    this.lastAcc = null;
  }

  get paused() {
    return this.autoPaused || this.manualPaused;
  }

  setManualPause(paused) {
    this.manualPaused = paused;
    this.speedBuf = [];
    this.slowSince = null;
    if (!paused) {
      this.autoPaused = false;
      this._resumeFromManual = true;
    }
  }

  // p: {lat, lon, alt, acc, altAcc, t (ms), spd (m/s ou null)}
  // Retorna {gap: {ms, dist, estimated}} quando houve intervalo sem GPS.
  add(p) {
    if (this.startTime == null) this.startTime = p.t;
    this.lastAcc = p.acc ?? null;
    if (p.acc != null && p.acc > this.o.maxAccuracy) return {};
    if (this.lastT != null && p.t <= this.lastT) return {};

    const prevT = this.lastT;
    this.lastT = p.t;

    if (!this.anchor) {
      this._push(p);
      this._elev(p);
      return {};
    }

    const dt = p.t - prevT;
    const d = haversine(this.anchor, p);

    // Pausa manual: só acompanha a posição, nada conta.
    if (this.manualPaused) {
      this.currentKmh = 0;
      this.anchor = p;
      return {};
    }

    // Primeiro ponto depois de retomar uma pausa manual: começa novo trecho.
    if (this._resumeFromManual) {
      this._resumeFromManual = false;
      this._push(p, { b: 1 });
      this._elev(p);
      return {};
    }

    // Intervalo longo sem GPS (app em segundo plano, tela bloqueada).
    if (dt > this.o.gapMs) {
      const kmh = (d / dt) * 3600;
      const moving = kmh >= this.o.resumeKmh && kmh <= this.o.maxKmh;
      if (moving) {
        this.distance += d;
        this.movingMs += dt;
        this.estimatedMs += dt;
        this.estimatedDist += d;
        this.autoPaused = false;
        this._push(p, { e: 1 });
      } else {
        this.anchor = p;
        this.points.push(this._pt(p, { b: 1 }));
      }
      this.slowSince = null;
      this.speedBuf = [];
      this._elev(p);
      return { gap: { ms: dt, dist: moving ? d : 0, estimated: moving } };
    }

    // Velocidade: a do aparelho quando existe, senão calculada.
    const dtAnchor = (p.t - this.anchor.t) / 1000;
    const v = p.spd != null && p.spd >= 0 ? p.spd : dtAnchor > 0 ? d / dtAnchor : 0;
    this.speedBuf.push(v);
    if (this.speedBuf.length > 3) this.speedBuf.shift();
    const kmh = median(this.speedBuf) * 3.6;
    this.currentKmh = kmh;

    // Pausa automática.
    if (!this.autoPaused) {
      if (kmh < this.o.pauseKmh) {
        if (this.slowSince == null) this.slowSince = prevT;
        if (p.t - this.slowSince >= this.o.pauseAfterMs) {
          this.autoPaused = true;
          // devolve o tempo lento que já tinha sido contado
          this.movingMs = Math.max(0, this.movingMs - (prevT - this.slowSince));
        }
      } else {
        this.slowSince = null;
      }
    } else if (kmh >= this.o.resumeKmh) {
      this.autoPaused = false;
      this.slowSince = null;
    }

    if (this.autoPaused) {
      this.currentKmh = kmh < this.o.pauseKmh ? 0 : kmh;
      this.anchor = p; // ruído parado não vira distância
      this._elev(p);
      return {};
    }

    this.movingMs += dt;
    if (kmh <= this.o.maxKmh && kmh > this.maxKmh && this.speedBuf.length >= 3) {
      this.maxKmh = kmh;
    }
    if (d >= this.o.minStep) {
      if ((d / Math.max(dtAnchor, 0.001)) * 3.6 <= this.o.maxKmh) {
        this.distance += d;
        this._push(p);
      } else {
        this.anchor = p; // salto de GPS
      }
    }
    this._elev(p);
    return {};
  }

  _pt(p, extra) {
    const o = { lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), t: p.t };
    if (p.alt != null) o.alt = Math.round(p.alt * 10) / 10;
    return Object.assign(o, extra);
  }

  _push(p, extra = {}) {
    this.anchor = p;
    this.points.push(this._pt(p, extra));
  }

  _elev(p) {
    if (p.alt == null) return;
    if (p.altAcc != null && p.altAcc > 25) return;
    this.altBuf.push(p.alt);
    if (this.altBuf.length > 5) this.altBuf.shift();
    const alt = this.altBuf.reduce((a, b) => a + b, 0) / this.altBuf.length;
    if (this.elevRef == null) this.elevRef = alt;
    if (this.elevMax == null || alt > this.elevMax) this.elevMax = alt;
    const diff = alt - this.elevRef;
    if (diff >= this.o.elevThreshold) {
      this.elevGain += diff;
      this.elevRef = alt;
    } else if (diff <= -this.o.elevThreshold) {
      this.elevRef = alt;
    }
  }

  // Tempo de movimentação "ao vivo" (inclui o tempo desde o último ponto).
  liveMovingMs(now) {
    if (this.paused || this.lastT == null) return this.movingMs;
    const extra = now - this.lastT;
    return this.movingMs + (extra > 0 && extra < this.o.gapMs ? extra : 0);
  }

  summary(endTime = this.lastT) {
    const elapsedMs = this.startTime != null && endTime != null ? endTime - this.startTime : 0;
    return {
      distance: this.distance,
      movingMs: this.movingMs,
      elapsedMs,
      avgKmh: this.movingMs > 0 ? (this.distance / this.movingMs) * 3600 : 0,
      maxKmh: this.maxKmh,
      elevGain: this.elevGain,
      elevMax: this.elevMax,
      estimatedMs: this.estimatedMs,
      estimatedDist: this.estimatedDist,
    };
  }

  snapshot() {
    const s = {};
    for (const k of Object.keys(this)) if (k !== 'o') s[k] = this[k];
    return JSON.parse(JSON.stringify(s));
  }

  static restore(snap, opts) {
    const e = new Engine(opts);
    Object.assign(e, snap);
    return e;
  }
}

// Processa uma lista completa de pontos (ex.: GPX importado).
export function computeFromPoints(points, opts) {
  const e = new Engine(opts);
  for (const p of points) e.add(p);
  return e;
}
