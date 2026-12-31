// dron.js — La entrada de cine: el dron sigue la calzada, desde más adelante hasta la cámara de conducir. Sin three.js ni DOM.
// Siempre mira hacia donde se corre y va hacia atrás, así que acaba detrás del coche sin media vuelta y con la vía a la vista todo el rato
// (ir hacia delante obligaba a saltar por encima del túnel de salida, a oscuras y sin calzada).
// `pistas.json › dron`: `desde` (m por delante del coche donde empieza), `alto` (m sobre la calzada), `arriba` (si empieza más alto y baja, donde
// se ve el circuito) y `mira` [x,y,z] (lo que mira al arrancar antes de bajar la vista a la vía).
import { lim, mezcla } from './util.js';

export const VUELO = 6;
const sm = (a, b, v) => { const u = lim((v - a) / (b - a), 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); }; // arranca y frena sin tirones
const SUBE = 0.08, FRENA = 0.38, TOTAL = 1 - SUBE / 2 - FRENA / 2; // parte del vuelo que acelera y que frena
const area = (q) => q * q * q * q * (q * (q - 3) + 2.5); // lo recorrido mientras la velocidad sube con sm
// Parte del camino hecha en el instante u (0..1)
export function avance(u) {
  const q = (u - 1 + FRENA) / FRENA;
  return (u < SUBE ? SUBE * area(u / SUBE) : u < 1 - FRENA ? u - SUBE / 2 : 1 - FRENA - SUBE / 2 + FRENA * (q - area(q))) / TOTAL;
}

// coche: {s, d} en la pista. Devuelve en(u 0..1, fin) → { p, s (metro de la vía sobre el que va), rumbo, cabeceo, alabeo, w (cuánto es ya la cámara de juego), fov, alcance, niebla }
export function crearDron(t, coche) {
  const cfg = t.def.dron || {}, desde = cfg.desde ?? 580, alto = cfg.alto ?? 22, P = {}, q = [0, 0, 0], o = { p: [0, 0, 0] };
  // la calzada alrededor de s, promediada: corta un poco las curvas y la cámara no da volantazos
  const via = (s, d, out) => { out[0] = out[1] = out[2] = 0; for (let k = -3; k <= 3; k++) { const sk = t.vuelta(s + k * 12); t.punto(sk, d, P); out[0] += P.x / 7; out[1] += t.enS(t.y, sk) / 7; /* sin las rampas: daban un brinco */ out[2] += P.z / 7; } return out; };
  const sale = via(coche.s, coche.d, [0, 0, 0]); sale[1] += 5; // donde acaba el camino por la vía: de ahí a la cámara de juego solo se corre esa diferencia
  return (u, fin) => {
    u = lim(u, 0, 1);
    const x = desde * (1 - avance(u)), k = sm(0, 70, x), s = t.vuelta(coche.s + x), d = coche.d * (1 - sm(10, 90, x)); // k: cuánto queda para soltarse de la cámara de juego
    via(s, d, o.p);
    const y = o.p[1] + mezcla(mezcla(5, alto, sm(60, 220, x)), cfg.arriba ?? alto, sm(desde * 0.45, desde, x)); // bajo el arco de salida y luego arriba
    o.p[1] = y; for (let i = 0; i < 3; i++) o.p[i] += (fin.p[i] - sale[i]) * (1 - k);
    via(s + 75, d * 0.5, q);
    if (cfg.mira) { const m = sm(0.12, 0.42, u); for (let i = 0; i < 3; i++) q[i] = mezcla(cfg.mira[i], q[i], m); }
    const dx = q[0] - o.p[0], dz = q[2] - o.p[2];
    o.s = s; o.w = 1 - sm(0, 45, x);
    o.rumbo = Math.atan2(dx, dz); o.cabeceo = Math.atan2(q[1] + 1 - o.p[1], Math.hypot(dx, dz)); o.alabeo = 0; // sin alabeo: es lo que marea
    o.fov = mezcla(72, fin.fov, sm(0.5, 1, u));
    o.alcance = 3 - 2 * sm(0.6, 1, u); // cuánto más lejos hay que dibujar mientras se ve desde arriba
    o.niebla = mezcla(cfg.niebla ?? 0.5, 1, sm(0.45, 0.9, u));
    return o;
  };
}
