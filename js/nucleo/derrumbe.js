// derrumbe.js — «Fin del Mundo»: tramos de escenario, qué se cae, cuándo y por dónde. Sin three.js ni Math.random: igual en todos los aparatos.
import { crearAzar, lim, suave } from './util.js';
import { portalesDe } from './portales.js';

// Tramos de la vuelta, uno por escenario: { clave, a (metro donde empieza), largo }. El último cruza la meta
export function tramos(def, largo) {
  const P = portalesDe(def, largo);
  return P.map((p, i) => ({ clave: def.mundos[p.a], a: p.s, largo: (P[(i + 1) % P.length].s - p.s + largo) % largo }));
}

export const APOYO = 7;    // metros desde el borde al muñón de enfrente
// Alto de ese muñón: lo que queda bajo la punta de la torre atravesada
export const altoApoyo = (ev) => ev.h0 + (ev.h - ev.h0) * Math.cos(ev.giro) - ev.w / 2;
export const VUELTAS = 3; // cada derrumbe es de una vuelta: en la siguiente lo caído sigue caído y caen otras cosas
const PASO = { derrumbe: 13 }, PASO_DEMAS = 14; // metros entre derrumbes: cada vuelta usa uno de cada tres, así hay varios cayendo a la vez
// cruza: se parte y cae de lado a lado, muy alta, hasta apoyarse en el muñón de enfrente · lado: cae a lo largo de la vía, pegada · fuera: se inclina sobre la vía desde fuera y se queda colgando alto · hunde: el suelo de al lado se va abajo
const TIPOS = ['cruza', 'fuera', 'hunde', 'lado', 'cruza', 'fuera']; // por turno; los que más se ven (se vencen sobre la vía), el doble
const MEDIDA = { // w: ancho; h: alto; h0: por dónde se parte; aire: metros desde el borde; giro (rad) y duración (s)
  cruza: { w: 12, h: 0, h0: 19, aire: 1, giro: 1.68, dura: 2.5 },
  lado: { w: 13, h: 40, h0: 3, aire: 0.8, giro: 1.55, dura: 2.4 },
  fuera: { w: 11, h: 46, h0: 10, aire: 1.5, giro: 0.92, dura: 2.4 },
  hunde: { w: 13, h: 3, h0: 0, aire: 1.5, giro: 0.5, dura: 2.2 },
};
export function eventos(t, def) {
  const az = crearAzar(def.semilla * 31 + 7), L = [];
  for (const [j, q] of tramos(def, t.largo).entries()) {
    const n = Math.max(3, Math.floor((q.largo - 40) / (PASO[q.clave] || PASO_DEMAS)));
    for (let i = 0; i < n; i++) {
      const s = t.vuelta(q.a + 45 + i * (q.largo - 55) / n + az() * 8), tipo = TIPOS[(Math.floor(i / VUELTAS) + i % VUELTAS + j) % TIPOS.length], m = { ...MEDIDA[tipo] }, lado = (i + j) % 2 ? 1 : -1;
      if (Math.abs(t.dif(s, 10)) < 25) continue; // la salida y la meta, despejadas
      const k = 0.85 + az() * 0.3, dist = t.borde + m.w / 2 + m.aire + az() * 3;
      if (tipo === 'cruza') m.h = m.h0 + (dist + t.borde + APOYO) / Math.sin(m.giro); // justo para llegar al otro lado
      const h = tipo === 'cruza' ? m.h : m.h * k;
      const ev = { clave: q.clave, tipo, s, lado, v: i % VUELTAS, w: m.w, h, h0: tipo === 'cruza' ? m.h0 : m.h0 && m.h0 * Math.max(1, k), d: lado * dist, giro: m.giro, dura: m.dura * k, antes: 110 + az() * 40, golpe: 26 + az() * 22, adelante: az() < 0.5 ? 1 : -1, var: Math.floor(az() * 3) };
      // Nada puede acabar en la vía: en las curvas cerradas se prueba hacia el otro lado y, si tampoco, no hay derrumbe
      if (despejado(t, ev)) L.push(ev); else { ev.adelante *= -1; ev.lado *= -1; ev.d *= -1; if (despejado(t, ev)) L.push(ev); }
    }
  }
  return L;
}
// Las tandas se repiten cada VUELTAS vueltas: en la 4.ª vuelve a caer lo de la 1.ª. Lo caído se levanta cuando queda a una vuelta y media, al otro lado y sin dibujarse.
// Devuelve cuántas veces va ya; el avance «de esa tanda» es avance − eso·VUELTAS·largo
export const tanda = (ev, avance, largo) => Math.max(0, Math.round((avance - ev.s - ev.v * largo) / (VUELTAS * largo)));
// Empieza a caer cuando quien mira llega a `antes` metros. `avance` = s + vuelta·largo del coche que se sigue
export const salta = (ev, avance, largo) => avance >= ev.s + ev.v * largo - ev.antes;
// Cuánto lleva caído (0 en pie, 1 en el suelo). Va con la distancia, para que golpee cuando aún se ve delante (a `golpe` metros) a cualquier velocidad;
// `t` = s desde que empezó: si el coche se para acaba cayendo igual, y si aparece ya encima (tras un cambio de escenario) no salta de golpe
export function caida(ev, avance, largo, t) { const d = ev.s + ev.v * largo - avance; return lim(Math.max(Math.min((ev.antes - d) / (ev.antes - ev.golpe), t / 0.9), t / 5), 0, 1); }

// Postura a los `tau` s de empezar (< 0: en pie). Ejes del sitio: x = izquierda de la marcha, y arriba, z = adelante.
// eje 'z': se tumba de lado; 'x': a lo largo de la vía. giro en radianes alrededor de (0, h0, 0) y baja en metros
export function postura(ev, tau, o) {
  const u = lim(tau / ev.dura, 0, 1), c = u * (0.3 + 0.7 * u) /* ya se ve vencerse desde lejos */, rebote = tau > ev.dura ? Math.sin((tau - ev.dura) * 11) * 0.035 * Math.exp(-(tau - ev.dura) * 4) : 0;
  o.eje = ev.tipo === 'lado' ? 'x' : 'z'; o.u = u; o.baja = 0;
  o.giro = (ev.giro - Math.abs(rebote)) * c * (ev.tipo === 'lado' ? ev.adelante : ev.tipo === 'cruza' || ev.tipo === 'fuera' ? -ev.lado : ev.lado);
  if (ev.tipo === 'hunde') o.baja = 16 * suave(0, 1, u * u);
  return o;
}
// Un punto (x, y, z) de la parte que cae, ya en la postura: para las pruebas, las chispas y el polvo
export function mueve(ev, p, x, y, z, o = []) {
  const c = Math.cos(p.giro), s = Math.sin(p.giro), v = y - ev.h0;
  if (p.eje === 'z') { o[0] = x * c - v * s; o[1] = ev.h0 + x * s + v * c - p.baja; o[2] = z; }
  else { o[0] = x; o[1] = ev.h0 + v * c - z * s - p.baja; o[2] = v * s + z * c; }
  return o;
}

// ¿Se queda fuera de la vía (o a más de ALTO_LIBRE m sobre ella) desde que está en pie hasta que acaba de caer?
export const ALTO_LIBRE = 8;
export function despejado(t, ev) {
  const P = t.punto(ev.s, ev.d, {}), o = {}, p = [], largo = ev.tipo === 'hunde' ? 1.2 * ev.w : ev.w / 2, alto = ev.tipo === 'hunde' ? [0, 3, 8, 12] : [];
  for (let y = ev.h0; ev.tipo !== 'hunde' && y <= ev.h + 0.01; y += (ev.h - ev.h0) / 10) alto.push(y);
  for (let i = 0; i <= 8; i++) { postura(ev, ev.dura * i / 8, o);
    for (const y of alto) for (const x of [-ev.w / 2, 0, ev.w / 2]) for (const z of [-largo, 0, largo]) { mueve(ev, o, x, y, z, p); if (p[1] > ALTO_LIBRE) continue; const q = t.cercano(P.x + P.tz * p[0] + P.tx * p[2], P.z - P.tx * p[0] + P.tz * p[2], ev.s); if (Math.abs(q.d) < t.borde + 0.3) return false; } }
  return true;
}

// La trazada de la línea guía: se ciñe al interior de las curvas, suavizada
export function trazada(t, s) {
  let k = 0, n = 0; for (let j = -40; j <= 70; j += 10) { k += t.curvatura(s + j); n++; }
  return lim(k / n * 2200, -t.medio * 0.55, t.medio * 0.55);
}
