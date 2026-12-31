// portales.js — Pistas de portales: qué mundo toca en cada metro, qué portal acaba de cruzar un coche y qué le hace. Sin three.js.
import { lim } from './util.js';

// def.portales: [{f: parte de la vuelta, a: índice en def.mundos, tipo: 'caida'|'subida', alto: m}]
export const portalesDe = (def, largo) => def.portales ? def.portales.map((p) => ({ ...p, s: p.f * largo })).sort((a, b) => a.s - b.s) : null;
// Depende solo de s: antes del primer portal de la vuelta se sigue en el mundo al que llevó el último. Así vale para cualquier vuelta y es igual en todos los aparatos
export function mundoEn(ps, s) { let a = ps[ps.length - 1].a; for (const p of ps) if (s >= p.s) a = p.a; return a; }
// Índice del portal cruzado al ir de `antes` a `s` (en los dos sentidos: el jefe y medio tráfico van en contra), o −1. Un salto de más de 30 m es recolocar, no cruzar
export function cruza(ps, antes, s, largo) {
  const corto = (v) => v > largo / 2 ? v - largo : v < -largo / 2 ? v + largo : v, d = corto(s - antes);
  if (!d || Math.abs(d) > 30) return -1;
  return ps.findIndex((p) => { const q = corto(p.s - antes); return d > 0 ? q > 0 && q <= d : q <= 0 && q > d; });
}
// Caída: aparece `alto` m sobre la vía. Subida: sale lanzado y llega a `alto` m. La altura es la misma en todos los mundos; con poca gravedad dura más
export function lanza(c, p, suelo, gravedad) {
  if (p.tipo === 'subida') { c.y = suelo + 0.05; c.vy = Math.sqrt(2 * 17 * gravedad * p.alto); }
  else { c.y = suelo + p.alto; c.vy = 0; }
  c.py = c.y; c.enAire = true; c.tAire = 0;
}
// Lo abierto que se ve el portal desde quien mira, a `d` m antes de él (negativo: ya pasado, se cierra detrás)
export const abre = (d) => d < 0 ? lim(1 + d / 30, 0, 1) : lim((120 - d) / 50, 0, 1);
