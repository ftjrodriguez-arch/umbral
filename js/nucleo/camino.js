// camino.js — Pistas de tierra (`tierra` en datos/pistas.json): por dónde se señala el camino, cuándo oscurece y cuándo se encienden los faros. Sin three.js.
import { suave } from './util.js';

export const CURVA = 0.0042, AVISO = 150; // desde qué curvatura (radio de 240 m) lleva flechas, y metros antes a los que va la primera: dos segundos a 270 km/h
// Curvas de la pista: { a, b (metros), c: +1 gira a la derecha }
export function curvas(t) {
  const L = []; let q = null;
  for (let s = 0; s < t.largo; s += 4) { const k = t.curvatura(s), c = Math.abs(k) > CURVA ? Math.sign(k) : 0; if (q && c === q.c) { q.b = s; continue; } if (q) { L.push(q); q = null; } if (c) q = { a: s, b: s, c }; }
  if (q) L.push(q); return L.filter((u) => u.b - u.a > 16);
}
// Lo que marca el camino: { tipo: 'flecha' | 'estaca' | 'mojon', s, l (lado), c (hacia dónde apunta la flecha) }. Las flechas, por fuera de la curva
export function senales(t) {
  const L = [], C = curvas(t), libre = (s) => !t.enTunel(s) && !t.enTunel(s + 12) && Math.abs(t.dif(s, 0)) > 14, pon = (tipo, s, l, c = 0) => { if (libre(s)) L.push({ tipo, s: t.vuelta(s), l, c }); };
  for (const [i, { a, b, c }] of C.entries()) { if (a - AVISO > (i ? C[i - 1].b : C.at(-1).b - t.largo) + 20) pon('flecha', a - AVISO, -c, c); /* si no, la tapa la curva anterior */ for (let s = a - 6; s < b; s += 22) pon('flecha', s, -c, c); }
  for (let s = 10; s < t.largo;) { for (const l of [-1, 1]) pon('estaca', s, l); s += Math.abs(t.curvatura(s + 12)) > CURVA * 0.6 ? 12 : 24; }
  for (let s = 130, i = 0; s < t.largo - 60; s += 240, i++) pon('mojon', s, i % 2 ? 1 : -1);
  return L;
}

// Oscurece de vez en cuando: [segundos hasta la primera vez, a oscuras, con luz]. Depende solo del reloj de la carrera, así que por wifi pasa a la vez en todos los teléfonos
export const CAE = 5, VUELVE_LUZ = 6;
export function oscuridad(T, [desde, dura, luz]) { if (!(T > desde)) return 0; const u = (T - desde) % (CAE + dura + VUELVE_LUZ + luz); return suave(0, CAE, u) * (1 - suave(CAE + dura, CAE + dura + VUELVE_LUZ, u)); }
// penumbra: 0 a pleno sol, 1 a oscuras o en el túnel. Con margen, para que no parpadeen
export const enciende = (antes, penumbra) => penumbra > (antes ? 0.42 : 0.5);
