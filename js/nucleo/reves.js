// reves.js — Ciudad del Revés: dónde cuelga cada torre. Lógica pura.
// Regla: sobre la calzada (o a menos de ARCEN_LIBRE de ella) nada baja a menos de ALTO_LIBRE metros: ni misiles ni cámaras aérea y satélite (44 m) se meten dentro.
import { suave } from './util.js';

export const ALTO_LIBRE = 52, ARCEN_LIBRE = 8, CENTRO = 122, CLARO = 265; // en 0,0 está la torre grande: dentro de CENTRO no cuelga nada más, y hasta CLARO solo por arriba, para que se vea
export const TORRE = [[4, 24, 14], [24, 50, 26], [50, 86, 36], [86, 134, 46]]; // pisos de la torre grande: desde, hasta, medio lado
export const techo = (d) => 132 - 100 * suave(280, 1500, d); // el suelo de arriba se curva hacia el horizonte; d: metros a la pista

// Metros a la pista y altura de la calzada más alta a menos de `r`
function mira(t, x, z, r) {
  let d2 = 1e18, alto = -1e9; const r2 = r * r;
  for (let i = 0; i < t.n; i += 3) { const q = (t.x[i] - x) ** 2 + (t.z[i] - z) ** 2; if (q < d2) d2 = q; if (q < r2 && t.y[i] > alto) alto = t.y[i]; }
  return [Math.sqrt(d2), alto];
}

// Torres: { x, z, ry, w, f, bajo (altura de la punta), alto (del suelo de arriba), cerca (metros de la calle o 0) }
export function torres(t, az) {
  const L = [], pon = (x, z, ry, w, f, bajo, cerca = 0) => {
    const r = Math.hypot(w, f) / 2, [d, via] = mira(t, x, z, r + t.borde + ARCEN_LIBRE);
    const c = Math.hypot(x, z); if (c < CENTRO + r) return; if (c < CLARO) bajo = Math.max(bajo, 82); if (bajo < via + ALTO_LIBRE) return; // sin calzada debajo, via = −1e9
    const alto = techo(d) + 2; if (alto - bajo > 8) L.push({ x, z, ry, w, f, bajo, alto, cerca });
  };
  const P = {}, lado = () => 11 + az() * 13;
  // A los dos lados, casi hasta la vía
  for (let s = 0; s < t.largo; s += 17) for (const l of [-1, 1]) { const w = lado(), f = lado(), e = t.borde + ARCEN_LIBRE + Math.hypot(w, f) / 2 + 1 + az() ** 2 * 30, q = t.punto(s + az() * 9, l * e, P); pon(q.x, q.z, q.rumbo, w, f, q.y + 6 + az() ** 1.6 * 30, e); }
  // Por encima de la calzada, muy arriba
  for (let s = 60; s < t.largo; s += 120) { const q = t.punto(s, (az() - 0.5) * 20, P); pon(q.x, q.z, q.rumbo, lado(), lado(), q.y + ALTO_LIBRE + 6 + az() * 18); }
  // La ciudad de alrededor y la de lejos
  for (let i = 0; i < 2100; i++) {
    const s = az() * t.largo, e = i < 700 ? 55 + az() * 260 : 300 + az() * 1200, q = t.punto(s, (az() < 0.5 ? -1 : 1) * e, P), x = q.x, z = q.z, d = mira(t, x, z, 0)[0]; if (d < 40) continue;
    pon(x, z, Math.round(q.rumbo * 4) / 4, lado() * (i < 700 ? 1 : 1.8), lado() * (i < 700 ? 1 : 1.8), techo(d) * (i < 700 ? 0.12 + az() * 0.68 : 0.3 + az() * 0.6));
  }
  return L;
}
