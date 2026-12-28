// trazado.js — La pista como curva cerrada. Coordenadas de pista: s (metros recorridos) y d (metros a la DERECHA del eje).
// Ejes de three.js: Y arriba. Adelante con rumbo r = (sin r, cos r). Derecha de la tangente (tx,tz) = (-tz, tx).
import { crearAzar, lim, suave } from './util.js';

const PASO = 2;           // metros entre muestras
export const ARCEN = 1.6; // metros de arcén antes del muro

export function crearTrazado(def) {
  const P = def.puntos, m = P.length, fino = [];
  // Catmull-Rom centrípeta: no hace lazos en curvas cerradas
  for (let i = 0; i < m; i++) {
    const p = [P[(i + m - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]];
    const t = [0];
    for (let k = 1; k < 4; k++) t[k] = t[k - 1] + Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
    for (let j = 0; j < 80; j++) {
      const u = t[1] + (t[2] - t[1]) * j / 80, r = [];
      for (let c = 0; c < 3; c++) {
        const L = (a, b, ta, tb) => a + (b - a) * (u - ta) / (tb - ta);
        const a1 = L(p[0][c], p[1][c], t[0], t[1]), a2 = L(p[1][c], p[2][c], t[1], t[2]), a3 = L(p[2][c], p[3][c], t[2], t[3]);
        r[c] = L(L(a1, a2, t[0], t[2]), L(a2, a3, t[1], t[3]), t[1], t[2]);
      }
      fino.push(r);
    }
  }
  const ac = [0];
  for (let i = 0; i < fino.length; i++) { const a = fino[i], b = fino[(i + 1) % fino.length]; ac.push(ac[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const n = Math.round(ac[fino.length] / PASO), paso = ac[fino.length] / n, largo = n * paso;
  const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n);
  for (let i = 0, k = 0; i < n; i++) {
    const s = i * paso; while (ac[k + 1] < s) k++;
    const u = (s - ac[k]) / (ac[k + 1] - ac[k]), a = fino[k], b = fino[(k + 1) % fino.length];
    x[i] = a[0] + (b[0] - a[0]) * u; z[i] = a[1] + (b[1] - a[1]) * u; y[i] = a[2] + (b[2] - a[2]) * u;
  }
  const alisar = (v, r, veces) => {
    for (let k = 0; k < veces; k++) { const c = v.slice(); for (let i = 0; i < n; i++) { let q = 0; for (let j = -r; j <= r; j++) q += c[(i + j + n) % n]; v[i] = q / (2 * r + 1); } }
  };
  alisar(y, 10, 2);
  const tx = new Float32Array(n), tz = new Float32Array(n), cur = new Float32Array(n), per = new Float32Array(n), pend = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n, dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz);
    tx[i] = dx / l; tz[i] = dz / l; pend[i] = (y[b] - y[a]) / l;
  }
  for (let i = 0; i < n; i++) { const b = (i + 1) % n, a = (i + n - 1) % n; cur[i] = -(tz[a] * tx[b] - tx[a] * tz[b]) / (2 * paso); } // + = gira a la derecha
  alisar(cur, 5, 2);
  for (let i = 0; i < n; i++) per[i] = lim(cur[i] * -7, -0.09, 0.09); // peralte: el exterior de la curva queda más alto
  alisar(per, 8, 2);

  const ancho = def.ancho, medio = ancho / 2, borde = medio + ARCEN;
  const vuelta = (s) => ((s % largo) + largo) % largo;
  const dif = (a, b) => { let v = vuelta(a - b); return v > largo / 2 ? v - largo : v; }; // a − b por el camino corto
  // El túnel cruza de un mundo a otro justo antes de la meta
  const tunel = { a: vuelta(largo - 330), b: vuelta(largo - 40), medio: vuelta(largo - 150) };
  const enTunel = (s) => { s = vuelta(s); return s > tunel.a && s < tunel.b; };
  const rampas = (def.rampas || []).map((r) => ({ s: r.f * largo, d: r.d, ancho: r.ancho, largo: r.largo, alto: r.alto }));
  const altRampa = (s, d) => {
    for (const r of rampas) {
      const q = dif(s, r.s);
      if (q >= 0 && q <= r.largo && Math.abs(d - r.d) <= r.ancho / 2) { const u = q / r.largo; return r.alto * u * u * (1.6 - 0.6 * u); }
    }
    return 0;
  };
  // Parches resbaladizos: charcos, hielo, arena o ceniza según el tema. El dibujo usa esta misma lista.
  const az = crearAzar(def.semilla * 7 + 1), parches = [];
  for (let s = 120; s < tunel.a - 60; s += 45 + az() * 95) parches.push({ s, d: (az() - 0.5) * (ancho - 4), rs: 6 + az() * 13, rd: 1.4 + az() * 2.4 });
  const parche = (s, d) => {
    let v = 0;
    for (const p of parches) { const a = dif(s, p.s) / p.rs; if (a > 1 || a < -1) continue; const b = (d - p.d) / p.rd; v = Math.max(v, 1 - suave(0.7, 1, Math.sqrt(a * a + b * b))); }
    return v;
  };

  const enS = (v, s) => { const q = vuelta(s) / paso, i = Math.floor(q) % n, f = q - Math.floor(q); return v[i] + (v[(i + 1) % n] - v[i]) * f; };
  const altura = (s, d) => enS(y, s) + d * enS(per, s) + altRampa(s, d);
  const punto = (s, d = 0, o = {}) => {
    const ux = enS(tx, s), uz = enS(tz, s), l = Math.hypot(ux, uz);
    o.tx = ux / l; o.tz = uz / l; o.x = enS(x, s) - o.tz * d; o.z = enS(z, s) + o.tx * d; o.y = altura(s, d); o.rumbo = Math.atan2(o.tx, o.tz);
    return o;
  };
  // Punto del eje más cercano. Con sPrev solo mira cerca (rápido); sin él, toda la pista.
  const cercano = (px, pz, sPrev) => {
    let mejor = -1, md = Infinity;
    const c = sPrev === undefined ? 0 : Math.round(vuelta(sPrev) / paso), r = sPrev === undefined ? n : 24;
    for (let k = sPrev === undefined ? 0 : -r; k < r; k++) { const i = (c + k + n) % n, q = (x[i] - px) ** 2 + (z[i] - pz) ** 2; if (q < md) { md = q; mejor = i; } }
    const dx = px - x[mejor], dz = pz - z[mejor];
    return { s: vuelta(mejor * paso + dx * tx[mejor] + dz * tz[mejor]), d: -dx * tz[mejor] + dz * tx[mejor] };
  };
  return { def, n, paso, largo, x, y, z, tx, tz, cur, per, pend, ancho, medio, borde, tunel, enTunel, rampas, parches, parche, vuelta, dif, enS, altura, altRampa, punto, cercano,
    curvatura: (s) => enS(cur, s) };
}
