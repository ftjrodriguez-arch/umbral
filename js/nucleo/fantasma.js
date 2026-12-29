// fantasma.js — Graba una vuelta y la reproduce. Texto: "f1;<dura>;muestra;muestra…", cada muestra en diferencias
// con la anterior, en base 36: tiempo (0,1 ms), x,y,z (cm), rumbo y la inclinación (milirradianes).
// 10 muestras/s y alguna más donde la recta entre dos se aparta de lo corrido (golpes, saltos).
const PASO = 0.1, MARGEN = 0.035, MARGEN_GIRO = 0.03, ESCALA = [10000, 100, 100, 100, 1000, 1000], DOS_PI = Math.PI * 2;
const corto = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // el camino corto entre dos rumbos
// [t, x, y, z, rumbo, inclinación]; la inclinación es la misma con la que se dibuja una moto en curva (coches.js)
const toma = (t, c) => [t, c.x, c.y, c.z, c.rumbo, -Math.atan((c.velGiro || 0) * (c.vel || 0) / 26)];
const entre = (a, b, k) => a.map((v, i) => v + (i === 4 ? corto(b[i] - v) : b[i] - v) * k);
const cabe = (a, b, m) => {
  const q = entre(a, b, (m[0] - a[0]) / (b[0] - a[0]));
  return Math.hypot(q[1] - m[1], q[2] - m[2], q[3] - m[3]) <= MARGEN && Math.abs(corto(q[4] - m[4])) <= MARGEN_GIRO;
};

export function crearGrabadora() {
  const claves = [];
  let tramo = [], t0 = null; // estados corridos desde la última clave
  return {
    paso(t, coche) {
      t0 ??= t;
      const m = toma(t - t0, coche), a = claves.at(-1);
      if (!a) { claves.push(m); return; }
      // si ya no basta con una recta hasta aquí, el estado anterior se queda como clave
      if (tramo.length && (m[0] - a[0] > PASO + 1e-6 || !tramo.every((q) => cabe(a, m, q)))) { claves.push(tramo.at(-1)); tramo = []; }
      tramo.push(m);
    },
    texto() {
      if (!claves.length) return '';
      const l = tramo.length ? [...claves, tramo.at(-1)] : claves;
      let p = [0, 0, 0, 0, 0, 0];
      return ['f1', Math.round(l.at(-1)[0] * ESCALA[0]).toString(36), ...l.map((m) => {
        const q = m.map((v, i) => Math.round(v * ESCALA[i])), s = q.map((v, i) => (v - p[i]).toString(36)).join(','); p = q; return s;
      })].join(';');
    }
  };
}

export function crearFantasma(texto) {
  if (typeof texto !== 'string') return null;
  const [marca, d, ...resto] = texto.split(';');
  if (marca !== 'f1' || !/^[0-9a-z]+$/.test(d ?? '') || !resto.length) return null;
  const l = [];
  let p = [0, 0, 0, 0, 0, 0];
  for (const m of resto) {
    if (!/^(-?[0-9a-z]+,){5}-?[0-9a-z]+$/.test(m)) return null;
    p = m.split(',').map((v, i) => p[i] + parseInt(v, 36));
    l.push(p.map((v, i) => v / ESCALA[i]));
  }
  if (p[0] !== parseInt(d, 36)) return null; // cortado o alargado
  const dura = l.at(-1)[0];
  return {
    dura,
    en(t) {
      t = Math.min(Math.max(t, 0), dura);
      let i = 0, j = l.length - 1;
      while (j - i > 1) { const k = (i + j) >> 1; if (l[k][0] <= t) i = k; else j = k; }
      const a = l[i], b = l[j], [, x, y, z, rumbo, inclinacion] = entre(a, b, b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0);
      return { x, y, z, rumbo: corto(rumbo), inclinacion };
    }
  };
}
export const claveFantasma = (p) => 'umbral.fantasma.' + p.id + (p.rev ? '.' + p.rev : ''); // p: la pista. Al cambiar su trazado (rev), el fantasma viejo no sirve
