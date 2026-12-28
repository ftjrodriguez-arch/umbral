// geometria.js — Mallas generadas por código: calzada, muros, túnel, terreno y piezas naturales.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, cresta, lim, suave, crearAzar } from '../nucleo/util.js';

export function malla(pos, idx, extra = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k][0], extra[k][1]));
  if (idx) g.setIndex(idx); g.computeVertexNormals(); return g;
}

// Calzada en tramos (así se descartan los que no se ven). uv = (s, d) en metros.
export function calzada(t, cada = 100) {
  const cols = 14, tramos = [];
  for (let i0 = 0; i0 < t.n; i0 += cada) {
    const pos = [], uv = [], ix = [], fin = Math.min(i0 + cada, t.n), pasos = [];
    for (let i = i0; i <= fin; i++) pasos.push(i * t.paso);
    for (const r of t.rampas) for (const q of [0, 0.01, r.largo, r.largo + 0.01, r.largo * 0.5]) { const s = r.s + q; if (s > i0 * t.paso && s < fin * t.paso) pasos.push(s); }
    pasos.sort((a, b) => a - b);
    pasos.forEach((s, k) => {
      for (let j = 0; j <= cols; j++) { const d = (j / cols * 2 - 1) * t.borde, p = t.punto(s, d); pos.push(p.x, p.y, p.z); uv.push(s, d); }
      if (k) for (let j = 0; j < cols; j++) { const a = (k - 1) * (cols + 1) + j, b = a + cols + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    });
    const g = malla(pos, ix, { uv: [uv, 2] }); if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
    tramos.push(g);
  }
  return tramos;
}

export function texturaParches(t) {
  const w = 2048, h = 32, dat = new Uint8Array(w * h);
  for (const p of t.parches) for (let i = Math.floor((p.s - p.rs * 1.2) / t.largo * w); i <= Math.ceil((p.s + p.rs * 1.2) / t.largo * w); i++) for (let j = 0; j < h; j++) {
    const s = (i + 0.5) / w * t.largo, d = ((j + 0.5) / h - 0.5) * t.ancho, k = Math.hypot((s - p.s) / p.rs, (d - p.d) / p.rd), q = j * w + ((i + w) % w); dat[q] = Math.max(dat[q], 255 * (1 - suave(0.55, 1.1, k)));
  }
  const x = new THREE.DataTexture(dat, w, h, THREE.RedFormat); x.magFilter = x.minFilter = THREE.LinearFilter; x.wrapS = THREE.RepeatWrapping; x.needsUpdate = true; return x;
}

// Perfil [[fuera, alto], …] arrastrado por el borde. lado: +1 derecha, −1 izquierda. `fuera` se mide desde el borde del arcén.
export function extruir(t, perfil, lado, { a = 0, b = t.largo, paso = 4, alto = null, base = null } = {}) {
  const pos = [], uv = [], ix = [], L = b - a, n = Math.max(1, Math.round(L / paso)), m = perfil.length;
  const lar = [0]; for (let j = 1; j < m; j++) lar.push(lar[j - 1] + Math.hypot(perfil[j][0] - perfil[j - 1][0], perfil[j][1] - perfil[j - 1][1]));
  let v = 0;
  for (let i = 0; i <= n; i++) {
    const s = a + L * i / n, h = alto ? alto(s) : 1, p0 = t.punto(s, lado * t.borde), y0 = p0.y - t.altRampa(s, lado * t.borde);
    for (let j = 0; j < m; j++) { const p = t.punto(s, lado * (t.borde + perfil[j][0])); const y = base !== null && perfil[j][1] === -99 ? base : y0 + perfil[j][1] * (perfil[j][1] > 0 ? h : 1); pos.push(p.x, y, p.z); uv.push(s, lar[j]); }
    if (i) for (let j = 0; j < m - 1; j++) { const q = (i - 1) * m + j, w = q + m; lado > 0 ? ix.push(q, q + 1, w, w, q + 1, w + 1) : ix.push(q, w, q + 1, w, w + 1, q + 1); }
    v += m;
  }
  const g = malla(pos, ix, { uv: [uv, 2] }), q = g.toNonIndexed(); q.computeVertexNormals(); g.dispose(); return q; // aristas vivas
}

// Túnel: bóveda por dentro, corteza de roca por fuera y dos portales
export function tunel(t, roca = 5) {
  const { a, b } = t.tunel, L = b - a, R = t.borde + 0.7, H = 7.4, perf = [];
  for (let i = 0; i <= 18; i++) { const u = i / 18 * Math.PI; perf.push([-Math.cos(u) * R * (1 - 0.04 * Math.sin(u)), Math.pow(Math.sin(u), 0.62) * H]); }
  const haz = (f, ruidoso) => {
    const pos = [], uv = [], ab = [], ix = [], n = Math.round(L / 4), m = perf.length;
    for (let i = 0; i <= n; i++) {
      const s = a + L * i / n, base = t.enS(t.y, s);
      for (let j = 0; j < m; j++) { let [d, h] = f(perf[j], j); if (ruidoso) { const q = (fbm(s * 0.09 + 50, j * 0.35, 4) - 0.4) * roca * 1.6; const l = Math.hypot(d, h) || 1; d += d / l * q; h = Math.max(-2, h + h / l * q); } const p = t.punto(s, d); pos.push(p.x, base + h + (ruidoso ? 0 : d * t.enS(t.per, s)), p.z); uv.push(s, j / m * 24); ab.push(base); }
      if (i) for (let j = 0; j < m - 1; j++) { const q = (i - 1) * m + j, w = q + m; ruidoso ? ix.push(q, q + 1, w, w, q + 1, w + 1) : ix.push(q, w, q + 1, w, w + 1, q + 1); }
    }
    return malla(pos, ix, { uv: [uv, 2], altB: [ab, 1] });
  };
  const dentro = haz((p) => [p[0], p[1]]), fuera = haz((p) => [p[0] * 1.45, p[1] * 1.45 + 1.2], true);
  // Portales: placa con hueco y aro
  const placas = [], aros = [];
  for (const [s, sg] of [[a, -1], [b, 1]]) {
    const p0 = t.punto(s, 0), base = t.enS(t.y, s), pos = [], ix = [], ar = [], ai = [], m = perf.length;
    const P = (d, h, f = 0) => [p0.x - p0.tz * d + p0.tx * f, base + h, p0.z + p0.tx * d + p0.tz * f];
    perf.forEach(([d, h], j) => { const u = (j / (m - 1)) * 2 - 1, q = Math.max(Math.abs(u) * 1.42, 1); const an = u * 27 / q * 1.42, al = j === 0 || j === m - 1 ? -2 : Math.min(15.5, 15.5 * (1.42 - Math.abs(u)) / 0.42); pos.push(...P(d, h - (j === 0 || j === m - 1 ? 2 : 0), sg * 0.3), ...P(j === 0 ? -27 : j === m - 1 ? 27 : an, al, sg * 0.3)); if (j) { const k = (j - 1) * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } });
    const g = malla(pos, ix); if (g.attributes.normal.getX(4) * p0.tx * sg + g.attributes.normal.getZ(4) * p0.tz * sg < 0) { g.index.array.reverse(); g.computeVertexNormals(); } placas.push(g);
    perf.forEach(([d, h], j) => { const l = Math.hypot(d, h) || 1; for (const [r, f] of [[0.0, 0.35], [0.0, 1.1], [0.55, 1.1], [0.55, 0.35]]) ar.push(...P(d + d / l * r, h + h / l * r, sg * f)); if (j) for (let k = 0; k < 4; k++) { const q = (j - 1) * 4, x = q + k, y = q + (k + 1) % 4; ai.push(x, y, x + 4, x + 4, y, y + 4); } });
    aros.push(malla(ar, ai));
  }
  // Tiras de luz del techo
  const luces = []; for (let s = a + 5; s < b - 4; s += 7) for (const d of [-3.4, 3.4]) { const p = t.punto(s, d), g = new THREE.BoxGeometry(0.34, 0.1, 4.2); g.rotateX(-Math.atan(t.enS(t.pend, s))); g.rotateY(p.rumbo); g.translate(p.x, t.enS(t.y, s) + H * 0.93, p.z); luces.push(g); }
  return { dentro, fuera, placas: mergeGeometries(placas), aros: mergeGeometries(aros), luces: mergeGeometries(luces) };
}

// Terreno en rejilla. alt(e, lado, yr, x, z, s): e = metros más allá del borde de la calzada.
export function terreno(t, alt, viaducto = false, margen = 460, celda = 6, TR = 48) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < t.n; i++) { x0 = Math.min(x0, t.x[i]); x1 = Math.max(x1, t.x[i]); z0 = Math.min(z0, t.z[i]); z1 = Math.max(z1, t.z[i]); }
  x0 -= margen; z0 -= margen; const nx = Math.ceil((x1 + margen - x0) / celda) + 1, nz = Math.ceil((z1 + margen - z0) / celda) + 1;
  const Y = new Float32Array(nx * nz), D = new Float32Array(nx * nz), LADO = new Int8Array(nx * nz), S = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * celda, z = z0 + j * celda; let k = 0, m = 1e18;
    for (let q = 0; q < t.n; q += 8) { const d = (t.x[q] - x) ** 2 + (t.z[q] - z) ** 2; if (d < m) { m = d; k = q; } }
    let f = k; for (let q = k - 8; q <= k + 8; q++) { const w = (q + t.n) % t.n, d = (t.x[w] - x) ** 2 + (t.z[w] - z) ** 2; if (d < m) { m = d; f = w; } }
    const dist = Math.sqrt(m), lado = -(x - t.x[f]) * t.tz[f] + (z - t.z[f]) * t.tx[f] > 0 ? 1 : -1, q = j * nx + i, s = f * t.paso, e = dist - t.borde, yr = t.y[f];
    D[q] = dist; LADO[q] = lado; S[q] = s;
    let y = e < 5 && !viaducto ? yr - 0.9 : alt(Math.max(e, 0), lado, yr, x, z, s);
    if (!viaducto && e >= 5 && e < 14) y = yr - 0.9 + (y - yr + 0.9) * suave(3, 14, e);
    // Loma que envuelve el túnel
    const T = t.tunel, q1 = suave(T.a - 2, T.a + 16, s) * (1 - suave(T.b - 16, T.b + 2, s)); if (q1 > 0 && viaducto && e <= 1) y = Math.max(y, yr - 0.9); if (q1 > 0) y = e < 9 && s > T.a && s < T.b ? yr - 0.9 : Math.max(y, yr + q1 * (13 + 9 * fbm(x * 0.03, z * 0.03)) * (1 - suave(24, 120, e)) * suave(8, 16, e) - 0.9); // bajo la bóveda el terreno no puede asomarse
    Y[q] = y;
  }
  const trozos = [];
  for (let j = 0; j < nz - 1; j += TR) for (let i = 0; i < nx - 1; i += TR) {
    const a = Math.min(TR, nx - 1 - i), b = Math.min(TR, nz - 1 - j), pos = [], nor = [], ix = [];
    for (let v = 0; v <= b; v++) for (let u = 0; u <= a; u++) {
      const p = i + u, q = j + v, k = q * nx + p; pos.push(x0 + p * celda, Y[k], z0 + q * celda);
      const l = Y[q * nx + Math.max(p - 1, 0)], r = Y[q * nx + Math.min(p + 1, nx - 1)], ab = Y[Math.max(q - 1, 0) * nx + p], ar = Y[Math.min(q + 1, nz - 1) * nx + p], N = new THREE.Vector3(l - r, 2 * celda, ab - ar).normalize(); nor.push(N.x, N.y, N.z);
      if (u < a && v < b) { const A = v * (a + 1) + u, B = A + 1, C = A + a + 1, E = C + 1; ix.push(A, C, B, B, C, E); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); trozos.push(g);
  }
  const en = (V, x, z) => { const u = lim((x - x0) / celda, 0, nx - 1.001), v = lim((z - z0) / celda, 0, nz - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * nx + i; return (V[k] * (1 - f) + V[k + 1] * f) * (1 - g) + (V[k + nx] * (1 - f) + V[k + nx + 1] * f) * g; };
  const tex = new THREE.DataTexture(Y, nx, nz, THREE.RedFormat, THREE.FloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { trozos, altura: (x, z) => en(Y, x, z), distancia: (x, z) => en(D, x, z), tex, marco: new THREE.Vector4(x0, z0, nx * celda, nz * celda), caja: [x0, z0, x0 + nx * celda, z0 + nz * celda] };
}

// Sombra larga del relieve sobre sí mismo: desde cada punto se camina hacia el Sol. Con el Sol bajo y sin aire, es lo que dibuja los cráteres.
export function umbria(g, altura, sol) {
  const p = g.attributes.position, v = new Float32Array(p.count), h = Math.hypot(sol.x, sol.z), ux = sol.x / h, uz = sol.z / h, m = sol.y / h;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + 0.6, z = p.getZ(i); let f = 0; for (let d = 9; d < 420; d *= 1.2) { const q = altura(x + ux * d, z + uz * d) - y - m * d; if (q > 0) f = Math.max(f, Math.min(1, q / (0.6 + d * 0.035))); if (f === 1) break; } v[i] = f; }
  g.setAttribute('aSom', new THREE.BufferAttribute(v, 1)); return g;
}
// Suelo hasta el horizonte, por debajo y alrededor del terreno. `alt(x, z)` da su altura; dentro de `caja` se hunde
export function llanura(alt, [x0, z0, x1, z1], lado = 5600, n = 140) {
  const g = new THREE.PlaneGeometry(lado, lado, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, b = 70; g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.min(x - x0, x1 - x, z - z0, z1 - z); p.setY(i, alt(x, z) - (d > b ? 150 : d > -45 ? 3 : 0)); }
  g.computeVertexNormals(); return g;
}

// Cordillera lejana en anillo: la cumbre baja en espolones y barrancos, y el sol rasante dibuja cada uno
export function anillo(radio, alto, semilla, { base = -20, puntas = 1, seg = 480 } = {}) {
  const pos = [], ix = [], filas = 15;
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), en = (k, u, oct) => cresta(c * k + semilla + u, s * k - semilla + u * 0.6, oct); const h = alto * (0.25 + 0.75 * Math.pow(fbm(c * 3.1 + semilla, s * 3.1 + semilla, 5), 1 + puntas * 0.6) * 1.5) * (0.88 + 0.12 * puntas * en(9, 0, 4));
    for (let j = 0; j < filas; j++) { const u = j / (filas - 1), k = u * (1 - u) * 4, e = en(11, u * 0.9, 5) * 0.65 + en(27, u * 1.7, 3) * 0.35, r = radio * (1 + u * 0.35) - (e - 0.4) * k * radio * 0.09; pos.push(c * r, base + h * (Math.pow(u, 1.15) * 0.98 + (e - 0.45) * k * (0.12 + 0.11 * puntas)), s * r); if (i && j) { const q = (i - 1) * filas + j - 1, w = q + filas; ix.push(q, w, q + 1, w, w + 1, q + 1); } } }
  const g = malla(pos, ix); if (g.attributes.normal.getY(3) < 0) { g.index.array.reverse(); g.computeVertexNormals(); } return g;
}

// ── Piezas naturales ──
export function roca(sem = 1, det = 3, achata = 0.75) {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.62 + 0.75 * fbm(v.x * 1.6 + sem * 9 + v.z, v.y * 1.6 + sem * 5 - v.z * 0.7, 4); v.multiplyScalar(k); v.x = Math.round(v.x * 5) / 5 * 0.35 + v.x * 0.65; v.y = (Math.round(v.y * 4) / 4 * 0.4 + v.y * 0.6) * achata; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); g.deleteAttribute('uv'); return g;
}

// Copas hechas de tarjetas con hojas recortadas; las normales salen del centro para que la luz las trate como un volumen
export function copa(forma, n, tam, sem = 1) {
  const az = crearAzar(sem * 31), pos = [], nor = [], uv = [], ix = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const c = forma(az, i / n), t = tam * (0.7 + az() * 0.6) * (c.k ?? 1);
    e.set(c.rx ?? (az() - 0.5) * 1.6, c.ry ?? az() * 6.28, c.rz ?? (az() - 0.5) * 1.2); q.setFromEuler(e); const o = pos.length / 3, N = new THREE.Vector3(c.x, (c.y - (c.cy ?? 0)) * 0.8 + 0.25, c.z).normalize();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(a * t, b * t * (c.al ?? 1), 0).applyQuaternion(q); pos.push(c.x + v.x, c.y + v.y, c.z + v.z); nor.push(N.x, N.y, N.z); uv.push(a * 0.5 + 0.5, b * 0.5 + 0.5); }
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
// La misma copa con una tarjeta de cada `n`, más grande: de lejos se ve igual y cuesta la cuarta parte
export function ralea(g, n = 4, k = 1.75) {
  const p = g.attributes.position.array, q = p.slice(), ix = [];
  for (let c = 0; c < p.length / 12; c += n) { const o = c * 12; for (let j = 0; j < 3; j++) { const m = (p[o + j] + p[o + 3 + j] + p[o + 6 + j] + p[o + 9 + j]) / 4; for (let v = 0; v < 4; v++) q[o + v * 3 + j] = m + (p[o + v * 3 + j] - m) * k; } const v = c * 4; ix.push(v, v + 1, v + 2, v, v + 2, v + 3); }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(q, 3)); r.setAttribute('normal', g.attributes.normal); r.setAttribute('uv', g.attributes.uv); r.setIndex(ix); return r;
}
const bola = (rx, ry, rz, cy) => (az) => { const u = az() * 6.283, w = az() * 2 - 1, r = Math.cbrt(0.35 + az() * 0.65), k = Math.sqrt(1 - w * w); return { x: Math.cos(u) * k * rx * r, y: cy + w * ry * r, z: Math.sin(u) * k * rz * r, cy }; };
export const COPAS = {
  hierba: () => copa((az, f) => ({ x: (az() - 0.5) * 1.1, y: 0.36, z: (az() - 0.5) * 1.1, cy: -1, rx: (az() - 0.5) * 0.3, rz: 0, ry: f * 6.28 }), 7, 0.42, 11),
  mata: () => copa(bola(0.95, 0.6, 0.95, 0.5), 46, 0.44, 3), redonda: () => copa(bola(2.4, 1.8, 2.4, 5.2), 170, 0.72, 4), sombrilla: () => copa(bola(3.7, 0.9, 3.7, 8.2), 190, 0.8, 5),
  cipres: () => copa((az, f) => { const y = 0.8 + f * 8.4, r = 0.95 * Math.pow(1 - f, 0.55) * (0.4 + 0.6 * az()), a = az() * 6.28; return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, cy: y - 0.2, rx: 0.1, rz: 0, k: 1.05 - f * 0.55 }; }, 90, 0.72, 6),
  abeto: () => copa((az, f) => { const y = 1.4 + f * 10, r = 3.0 * (1 - f) + 0.25, a = az() * 6.28; return { x: Math.cos(a) * r * 0.55, y: y - 0.2, z: Math.sin(a) * r * 0.55, cy: y - 1, rx: -1.05, ry: Math.PI / 2 - a, rz: 0, k: 0.35 + (1 - f) * 0.95, al: 1 }; }, 130, 1.35, 7),
  palma: () => copa((az, f) => { const a = f * 6.283 * 3, inc = -0.5 - (Math.floor(f * 3) * 0.42); return { x: Math.cos(a) * 1.5, y: 7.6 - Math.floor(f * 3) * 0.35, z: Math.sin(a) * 1.5, cy: 7, rx: -1.25 - inc * 0.3, ry: Math.PI / 2 - a, rz: 0, al: 0.9 }; }, 26, 1.7, 8),
  helecho: () => copa((az, f) => { const a = f * 6.283 * 2, d = f < 0.5 ? 0 : 1; return { x: Math.cos(a) * (0.5 - d * 0.16), y: 0.3 + d * 0.22, z: Math.sin(a) * (0.5 - d * 0.16), cy: -0.3, rx: -1.05 + d * 0.5, ry: Math.PI / 2 - a, rz: 0 }; }, 14, 0.52, 12),
  alga: () => copa((az, f) => ({ x: (az() - 0.5) * 1.4, y: 2.2 + az() * 1.4, z: (az() - 0.5) * 1.4, cy: 1, rx: 0, rz: (az() - 0.5) * 0.3, al: 3.1, k: 0.8 }), 12, 0.9, 9),
};
export function tronco(h, r0, r1, seg = 7) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 3); g.translate(0, h / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h; p.setX(i, p.getX(i) + Math.sin(y * 2.2) * 0.25 * y); } g.computeVertexNormals(); return g; }

export function texturaHojas(tipo) {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), az = crearAzar(tipo === 'aguja' ? 3 : tipo === 'palma' ? 5 : tipo === 'alga' ? 8 : 9);
  const hoja = (px, py, a, l, w, v) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * 0.5, -w, l, 0); x.quadraticCurveTo(l * 0.5, w, 0, 0); x.fill(); x.restore(); };
  if (tipo === 'aguja') { for (let r = 0; r < 9; r++) { const y0 = 250 - r * 26, l = 118 - r * 11; for (const sg of [-1, 1]) for (let k = 0; k < 26; k++) { const u = k / 26; hoja(128 + sg * u * l, y0 - u * 34, sg > 0 ? -0.2 - az() * 1.3 : Math.PI + 0.2 + az() * 1.3, 20 + az() * 12, 2.6, 150 + az() * 100); hoja(128 + sg * u * l, y0 - u * 34, sg > 0 ? 0.7 : Math.PI - 0.7, 16 + az() * 8, 2.4, 120 + az() * 60); } } }
  else if (tipo === 'palma') { for (let k = 0; k < 44; k++) { const y = 250 - k * 5.6, l = 116 * Math.sin(Math.PI * (0.12 + k / 44 * 0.86)); for (const sg of [-1, 1]) hoja(128, y, sg > 0 ? -0.55 : Math.PI + 0.55, l, 4.6, 150 + az() * 90); } }
  else if (tipo === 'hierba') { for (let k = 0; k < 70; k++) { const v = 110 + az() * 140, b = 18 + az() * 220, h = 90 + az() * 160; x.strokeStyle = `rgb(${v},${v},${v * 0.92})`; x.lineWidth = 3 + az() * 5; x.beginPath(); x.moveTo(b, 258); x.quadraticCurveTo(b + (az() - 0.5) * 20, 256 - h * 0.6, b + (az() - 0.5) * 90, 256 - h); x.stroke(); } }
  else if (tipo === 'alga') { for (let k = 0; k < 7; k++) { x.strokeStyle = `rgb(${130 + az() * 110},${130 + az() * 110},${130 + az() * 110})`; x.lineWidth = 9 + az() * 9; x.beginPath(); const b = 40 + k * 29; x.moveTo(b, 256); x.bezierCurveTo(b + 34, 170, b - 34, 90, b + (az() - 0.5) * 40, 6 + az() * 50); x.stroke(); } }
  else for (let k = 0; k < 190; k++) { const a = az() * 6.28, r = Math.sqrt(az()) * 92; hoja(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, az() * 6.28, 24 + az() * 18, 7 + az() * 4, 120 + az() * 135); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
export { mergeGeometries };
