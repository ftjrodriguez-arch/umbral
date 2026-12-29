// trailer.js — Guion del escaparate del menú: planos de cámara, cámara lenta y rayos. Sin three.js.
// Todo se mide desde el centro del coche, en metros: [a un lado, alto, hacia delante]. de/a: por dónde va la cámara; mira: a dónde; fov; lento: [desde, hasta, cuánto]
export const PLANOS = [
  { id: 'llegada', dura: 4.4, de: [2.3, 0.5, 25], a: [2.0, 0.62, 6.6], mira: [0, 0.75, 0], fov: 27, rayo: 0.5, cartel: 1 },
  { id: 'rueda', dura: 3.0, de: [2.75, 0.4, -1.2], a: [2.45, 0.34, 3.2], mira: [0.75, 0.46, 1.1], fov: 46 },
  { id: 'nitro', dura: 4.2, de: [-1.9, 0.7, -9.5], a: [1.3, 1.15, -6.4], mira: [0, 1.25, 9], fov: 50, rayo: 1.1, nitro: [0.9, 4.2] },
  { id: 'instante', dura: 5.2, de: [-4.9, 0.85, 5.4], a: [-5.6, 1.35, 0.6], mira: [0, 0.6, 0.2], fov: 47, rayo: 0.9, lento: [0.85, 4.1, 0.06], cartel: 1 },
  { id: 'arcos', dura: 4.2, de: [4.4, 7.5, 13], a: [2.6, 2.4, 9.5], mira: [0, 0.5, 0.5], fov: 38 },
  { id: 'perfil', dura: 3.8, de: [6.9, 0.6, 2.8], a: [6.5, 0.75, -1.8], mira: [0, 0.62, 0], fov: 45, nitro: [1.6, 3.8] },
];
const suave = (u) => u * u * (3 - 2 * u), dentro = (r, t) => !!r && t >= r[0] && t < r[1];
export const CICLO = PLANOS.reduce((s, p) => s + p.dura, 0);

// t: segundos de menú abierto → plano que toca, cámara y a qué paso va el tiempo del mundo (1 normal)
export function enTrailer(t) {
  let q = t % CICLO, i = 0; while (q >= PLANOS[i].dura) q -= PLANOS[i++].dura;
  const p = PLANOS[i], u = q / p.dura, k = 0.25 * u + 0.75 * suave(u), L = p.lento;
  return { i, t: q, vuelta: Math.floor(t / CICLO), cam: p.de.map((v, j) => v + (p.a[j] - v) * k), mira: p.mira, fov: p.fov, nitro: dentro(p.nitro, q), cartel: !!p.cartel, rayo: p.rayo,
    paso: L ? 1 - (1 - L[2]) * suave(Math.min(1, Math.max(0, (q - L[0]) / 0.25))) * suave(Math.min(1, Math.max(0, (L[1] - q) / 0.5))) : 1 };
}

// Coches de la sala en parrilla de salida: el tuyo delante y los demás detrás, de dos en dos. n: cuántos → [[x, z], …]
export const parrilla = (n) => Array.from({ length: n }, (_, i) => { const f = Math.ceil(i / 2); return [i ? (i % 2 ? 1 : -1) * 1.9 : 0, -4.9 * f]; });

const giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Luz del faro sobre el rótulo: x, por dónde va (0 principio, 1 final); f, cuánta. `lamp`: dirección del faro a la cámara
export function luzRotulo(ang, lamp) { let a = giro(ang - lamp); if (Math.abs(a) > Math.PI / 2) a = giro(a + Math.PI); const u = a / 0.34; return { x: 0.5 + u * 0.5, f: Math.exp(-u * u * 0.9) }; }
