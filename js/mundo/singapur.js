// singapur.js — «Bahía Jardín»: la bahía al anochecer. Árboles gigantes de jardín con luces y pasarelas, palmeras, flores, torres de cristal,
// una noria y un invernadero sobre el agua. Formas propias: no copia edificios reales. Todo procedural.
import * as THREE from 'three';
import { material, CAPA } from './materiales.js';
import * as G from './geometria.js';
import { fbm, suave, crearAzar } from '../nucleo/util.js';

const capa = (n, esc, fuerza) => ({ uCapa: { value: new THREE.Vector3(CAPA[n], esc, fuerza) } });
const BAHIA = (x, z) => suave(225, 190, Math.hypot(x / 1.2, z / 0.9)); // 1 dentro de la bahía del centro, 0 en los jardines

export const TEMAS_SINGAPUR = {
  singapur: {
    puerta: 'neon', nublado: 0.3, celda: 420,
    sol: { dir: [-0.72, 0.17, 0.5], color: '#ff9a6a', fuerza: 3.2 }, ambiente: 1.6, faros: 0.7, relleno: '#6a5aa8', lamp: [26, 7, 8, 5, '#ffd9b0'],
    cielo: { cenit: '#14205c', medio: '#5a4a9a', horizonte: '#ff9a68', nube: '#6a3a70', nubes: 0.4, nubeSol: 1.7, sombraNube: 0.1, estrellas: 0.25, sol: 1.2, suelo: '#101a30' },
    entorno: [['#ff9a5c', 3, 0.5, 12, 30, 8], ['#c060ff', 2, 2.3, 18, 24, 6], ['#40e0c0', 2.2, 3.8, 5, 30, 4], ['#ffd9a0', 3, 5.2, 24, 16, 12]],
    niebla: { color: '#6a4a84', sol: '#ffa070', dens: 0.00075, base: 0, caida: 0.006, max: 0.8 }, rayos: 0.3, onda: [0, 0],
    grado: { exposicion: 1.3, contraste: 0.45, saturacion: 1.16, vineta: 0.45, umbral: 1.2, resplandor: 0.4, sombras: '#d4dcff', luces: '#fff0e0' },
    via: { base: '#5a5660', linea: '#f6f0ff', cob: '#3a5a3a', par: [0.55, 0.06, 0.1, 0.8], tipo: 1 }, lluvia: null, luzTunel: '#ff9ad0', acento: '#7dffd0', viaducto: true,
    agua: { nivel: 0, hondo: '#0a1438', claro: '#1c5a68' }, caustica: 0.2, espejo: 'agua', polvo: '#8a80a0',
    suelo: { capas: [3, 4, 8], piso: '#3c8a30', roca: '#4a5458', alto: '#3f8434', extra: '#5a9a3c', par: [0.7, 999, 0, 0.6] },
    alt: (e, l, yr, x, z) => { const b = BAHIA(x, z), lejos = (1.4 + (fbm(x * 0.02, z * 0.02, 3) - 0.4) * 5) * (1 - b) - 7 * b; return yr - 1.2 + (lejos - yr + 1.2) * suave(5, b > 0.5 ? 22 : 55, e); },
    vestir(k) { k.singapur(); },
  },
};

// ───────── Geometrías ─────────
const limpia = (g) => (g.index ? g.toNonIndexed() : g);
const une = (L) => G.mergeGeometries(L.map((g) => { g = limpia(g); g.deleteAttribute('uv'); return g; }));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tubo = (pts, r, seg = 14, lados = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), seg, r, lados);
// Árbol gigante: 40 m de alto y copa de 19 m de radio. Tronco de costillas entretejidas, ramas en copa abierta, jardín vertical y luces
function arbol() {
  const R = (y) => 2.2 + 2.2 * (1 - y / 30) ** 2 + (y > 24 ? (y - 24) * 0.12 : 0), costillas = [], luces = [], ramas = [new THREE.CylinderGeometry(1.6, 3.4, 30, 12, 1, true).translate(0, 15, 0)];
  const helice = (a0, g, dr, n) => Array.from({ length: n }, (_, j) => { const y = j / (n - 1) * 31, a = a0 + g * j * 1.54 / (n - 1), r = R(y) + dr; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  for (let i = 0; i < 14; i++) for (const g of [1, -1]) costillas.push(tubo(helice(i / 14 * 6.283, g, 0.15, 8), 0.14, 16, 4));
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, p = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r], q = (r, y, da) => [Math.cos(a + da) * r, y, Math.sin(a + da) * r];
    ramas.push(tubo([p(2.6, 27), p(5, 33), p(10, 37.5), p(18, 40)], 0.34, 12));
    for (const da of [-0.19, 0.19]) { ramas.push(tubo([p(7, 35), q(12, 38.4, da * 0.6), q(19, 40.6, da)], 0.17, 8, 4)); luces.push(new THREE.IcosahedronGeometry(0.42, 0).translate(...q(19, 40.6, da))); }
    luces.push(new THREE.IcosahedronGeometry(0.55, 0).translate(...p(18.2, 40))); }
  for (const [r, y] of [[6.5, 34.6], [12.5, 38.4], [18, 40]]) ramas.push(new THREE.TorusGeometry(r, 0.16, 4, 48).rotateX(Math.PI / 2).translate(0, y, 0));
  luces.push(new THREE.TorusGeometry(18.6, 0.11, 4, 64).rotateX(Math.PI / 2).translate(0, 40.4, 0), new THREE.TorusGeometry(3.1, 0.16, 4, 24).rotateX(Math.PI / 2).translate(0, 24, 0));
  for (let i = 0; i < 6; i++) luces.push(tubo(helice(i / 6 * 6.283, 1.15, 0.34, 9), 0.07, 18, 3));
  const jardin = (n, alto, sem) => G.copa((z) => { const y = z() ** 1.3 * alto, a = z() * 6.283, r = R(y) + 0.25; return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, cy: y - 0.3, rx: 0, rz: (z() - 0.5) * 0.6, ry: -a + Math.PI / 2 }; }, n, 0.85, sem);
  return { tronco: une(ramas), costillas: une(costillas), luces: une(luces), hojas: jardin(320, 29, 6), flores: jardin(90, 26, 14) };
}
// Fachada de cristal: cuadrícula de ventanas, unas encendidas. Una baldosa son 24 × 48 m
function cristal() {
  const az = crearAzar(21), lienzo = (f) => { const c = document.createElement('canvas'); c.width = 256; c.height = 512; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const celdas = Array.from({ length: 256 }, () => az()), cada = (x, f) => celdas.forEach((v, i) => f(v, (i % 16) * 16 + 1, Math.floor(i / 16) * 32 + 4));
  const base = lienzo((x) => { x.fillStyle = '#c8d8f0'; x.fillRect(0, 0, 256, 512); cada(x, (v, a, b) => { x.fillStyle = `rgb(${30 + v * 40},${60 + v * 50},${120 + v * 60})`; x.fillRect(a, b, 14, 27); }); });
  const luz = lienzo((x) => { x.fillStyle = '#000'; x.fillRect(0, 0, 256, 512); cada(x, (v, a, b) => { if (v > 0.6) { x.fillStyle = v > 0.9 ? '#8fe8ff' : '#ffc27a'; x.fillRect(a, b, 14, 27); } }); });
  return material('muro', { map: base, emissiveMap: luz, emissive: '#fff', emissiveIntensity: 1.3, roughness: 0.15, metalness: 0.65 }, capa('hormigon', 0.1, 0));
}
// Torres de cristal de 100 m: que gira y se afina (0), que se hincha (1) o que sube en vela (2)
function torreCristal(tipo) {
  const g = new THREE.CylinderGeometry(1, 1, 100, 28, 20, false).translate(0, 50, 0), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = p.getY(i) / 100, x = p.getX(i), z = p.getZ(i), giro = tipo === 0 ? u * 1.5 : 0, k = tipo === 0 ? 1 - 0.3 * u : tipo === 1 ? 0.8 + 0.3 * Math.sin(u * 2.6) - 0.25 * u ** 6 : 1 - 0.75 * u ** 2.2, a = 12 * k * x, b = (tipo === 2 ? 7 : 9.5) * k * z;
    p.setXYZ(i, a * Math.cos(giro) - b * Math.sin(giro) + (tipo === 2 ? 9 * u * u : 0), u * 100, a * Math.sin(giro) + b * Math.cos(giro)); uv.setXY(i, uv.getX(i) * 3, u * 100 / 48); }
  g.computeVertexNormals(); return g;
}

// Palma de palmera: nueve hojas largas que salen arriba y se vencen por su peso
function palma() {
  const pos = [], uv = [], ix = [], az = crearAzar(4), N = 7;
  for (let h = 0; h < 11; h++) { const a = h / 11 * 6.283 + az() * 0.4, c = Math.cos(a), s = Math.sin(a), largo = 3.6 + az() * 1.4, sube = 1 + az() * 1.8, o = pos.length / 3;
    for (let i = 0; i <= N; i++) { const u = i / N, r = largo * u, y = 7.6 + sube * u * 2.2 - (sube + 1.6) * u * u * 1.7, w = 0.75 * Math.sin(Math.PI * (0.12 + 0.86 * u));
      for (const l of [-1, 0, 1]) { pos.push(c * r - s * w * l, y - Math.abs(l) * w * 0.45, s * r + c * w * l); uv.push(0.5 + l * 0.5, u); }
      if (i) for (const j of [0, 1]) { const q = o + (i - 1) * 3 + j; ix.push(q, q + 1, q + 3, q + 3, q + 1, q + 4); } } }
  const g = G.malla(pos, ix, { uv: [uv, 2] }); return g;
}
export const piezasSingapur = () => {
  const luz = (c, f) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(f), toneMapped: false }), de = (color, o = {}) => material('muro', { color, roughness: 0.55, metalness: 0.35, ...o });
  const hoja = (tipo, extra = {}) => material('follaje', { map: G.texturaHojas(tipo), alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.8, ...extra });
  let A = null; const a = () => A || (A = arbol()), M = {}, m = (k, f) => M[k] || (M[k] = f());
  const supertree = (c) => () => { const g = a(); return [{ geo: g.tronco, mat: m('tronco', () => de('#7a3a78', { emissive: '#3a0c48', emissiveIntensity: 0.6 })), tinte: 0 }, { geo: g.costillas, mat: m('cost', () => de('#b06aa8', { emissive: '#5a1a60', emissiveIntensity: 0.5 })), tinte: 0 }, { geo: g.luces, mat: m('luz' + c, () => luz(c, 3)), tinte: 0, sinSombra: 1 },
    { geo: g.hojas, mat: m('hojas', () => hoja('hoja', { color: '#4c9a40', emissive: '#0c2a10' })), tinte: 0, sinSombra: 1 }, { geo: g.flores, mat: m('flores', () => hoja('hoja', { color: '#ff5aa0', emissive: '#7a1048' })), tinte: 0, sinSombra: 1 }]; };
  return {
    superarbolV: supertree('#c46bff'), superarbolC: supertree('#3affd8'), superarbolR: supertree('#ff5ab4'), superarbolA: supertree('#ffb648'),
    palmera: () => [{ geo: palma(), mat: hoja('palma', { color: '#b8e070', emissive: '#10240a' }), sinSombra: 1 }, { geo: G.tronco(7.6, 0.28, 0.17), mat: de('#7a5a3c', { metalness: 0 }), tinte: 0 }],
    flor: () => [{ geo: G.COPAS.mata(), mat: hoja('hoja', { emissive: '#ffffff', emissiveIntensity: 0.06 }), sinSombra: 1 }],
    torreGiro: () => [{ geo: torreCristal(0), mat: m('cristal', cristal), sinSombra: 1 }], torreBarril: () => [{ geo: torreCristal(1), mat: m('cristal', cristal), sinSombra: 1 }], torreVela: () => [{ geo: torreCristal(2), mat: m('cristal', cristal), sinSombra: 1 }],
    coronaT: () => [{ geo: new THREE.TorusGeometry(1, 0.035, 4, 40).rotateX(Math.PI / 2), mat: luz('#ffffff', 2.4), sinSombra: 1 }],
    nenufar: () => [{ geo: new THREE.CircleGeometry(1, 14, 0.4, 5.9).rotateX(-Math.PI / 2), mat: de('#2f7a44', { metalness: 0, side: THREE.DoubleSide }), sinSombra: 1 }],
  };
};

// ───────── El mundo ─────────
export function vestirSingapur(k, { nuevo, unir, emisivo, vivos, detalle }) {
  const { t, az } = k, B = t.borde, L = t.largo, P = {}, de = (l) => l[Math.floor(az() * l.length)];
  const acero = () => material('muro', { color: '#9aa0b8', roughness: 0.35, metalness: 0.75 }), ocupado = [];
  const libre = (x, z, r) => k.libre(x, z, r) && !ocupado.some((q) => Math.hypot(x - q[0], z - q[1]) < r + q[2]);
  for (const l of [-1, 1]) {
    k.muro([[0, -1], [0, 0.6], [0.2, 0.78], [0.7, 0.78], [0.7, -2.4]], l, 'claro'); k.muro([[-0.04, 0.4], [-0.04, 0.55]], l, l < 0 ? 'ledLava' : 'ledMar'); k.muro([[0.72, -0.2], [0.72, -0.05]], l, 'ledAstro');
    k.colgantes(1100, l, 0.3, () => 0.95, ['#ff4a9a', '#ff8a30', '#b860ff', '#ffd040']);
  }
  k.farolas(48, -1, 'farolBlanco');
  for (let s = 30; s < L; s += 34) if (!t.enTunel(s)) { t.punto(s, 0, P); if (k.alt(P.x, P.z) < P.y - 2.5) k.poner('pilar', P.x, -8, P.z, { e: [4, P.y + 6.8, 2.4], ry: P.rumbo, c: '#8a84a0' }); }
  // Parejas de árboles gigantes unidas por una pasarela que cruza sobre la vía, y dos arboledas
  const TINTES = ['V', 'C', 'R', 'A'], planta = (x, z, e, tinte) => { const y = k.alt(x, z) - 0.6; k.poner('superarbol' + tinte, x, y, z, { e, ry: az() * 6, fijo: 1 }); ocupado.push([x, z, 9 * e]); return { x, y, z }; };
  const pasarela = (pts) => { const c = new THREE.CatmullRomCurve3(pts), n = 40, sube = (h) => new THREE.CatmullRomCurve3(c.getPoints(n).map((v) => v.clone().setY(v.y + h)));
    unir('pasarela', acero, new THREE.TubeGeometry(c, n, 0.7, 6)); unir('pasaluz', () => emisivo('#ffd28a', 3), new THREE.TubeGeometry(sube(1.7), n, 0.12, 4));
    for (const v of c.getPoints(24)) unir('pasarela', acero, new THREE.BoxGeometry(0.14, 1.8, 0.14).translate(v.x, v.y + 0.9, v.z)); };
  for (const [f, tinte] of [[0.12, 'V'], [0.47, 'C'], [0.73, 'R']]) { const s = f * L, par = [-1, 1].map((l) => { t.punto(s, l * (B + 14), P); return planta(P.x, P.z, 0.8, tinte); }), c = t.punto(s, 0), alto = c.y + 19, medio = (p) => V((p.x + c.x) / 2, alto + 0.8, (p.z + c.z) / 2);
    pasarela([V(par[0].x, alto, par[0].z), medio(par[0]), V(c.x, alto + 1.2, c.z), medio(par[1]), V(par[1].x, alto, par[1].z)]); }
  for (const f of [0.29, 0.6]) { const arboleda = [];
    for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 26 + (i % 3) * 7 : 0; t.punto(f * L + Math.cos(a) * r * 1.6, B + 52 + Math.sin(a) * r * 0.7, P); if (libre(P.x, P.z, 9)) arboleda.push(planta(P.x, P.z, i ? 0.75 + az() * 0.45 : 1.5, TINTES[i % 4])); }
    for (let i = 1; i < arboleda.length; i++) { const p = arboleda[i - 1], q = arboleda[i], a = V(p.x, p.y + 22, p.z), b = V(q.x, q.y + 22, q.z), m = a.clone().add(b).multiplyScalar(0.5); m.y -= 1.5; if (a.distanceTo(b) < 90) pasarela([a, m, b]); } }
  for (let i = 0; i < 26; i++) { const s = az() * L, l = az() < 0.5 ? -1 : 1; t.punto(s, l * (B + 30 + az() * 110), P); if (libre(P.x, P.z, 14) && BAHIA(P.x, P.z) < 0.1) planta(P.x, P.z, 0.5 + az() * 0.7, de(TINTES)); }
  // Vegetación: palmeras en hilera, árboles, helechos y macizos de flores
  const tierra = (x, z) => k.alt(x, z) > 0.4;
  for (let s = 14; s < L; s += 13) for (const l of [-1, 1]) { if (t.enTunel(s)) continue; t.punto(s + az() * 5, l * (B + 3.5 + az() * 2), P); if (tierra(P.x, P.z) && libre(P.x, P.z, 2)) k.poner('palmera', P.x, k.alt(P.x, P.z) - 0.3, P.z, { e: 0.9 + az() * 0.5, ry: az() * 6, c: de(['#a8d860', '#80c050', '#c0e878']) }); }
  const siembra = (n, desde, hasta, pieza, e0, e1, colores, r) => { for (let i = 0; i < (detalle ? n : n * 0.35); i++) { const s = az() * L, l = az() < 0.5 ? -1 : 1; if (t.enTunel(s)) continue; t.punto(s, l * (B + desde + az() ** 1.5 * (hasta - desde)), P); if (!tierra(P.x, P.z) || !libre(P.x, P.z, r)) continue; k.poner(pieza, P.x, k.alt(P.x, P.z) - 0.2, P.z, { e: e0 + az() * (e1 - e0), ry: az() * 6, c: de(colores) }); } };
  siembra(3000, 1.5, 30, 'flor', 0.7, 1.9, ['#ff4a9a', '#ff8a30', '#c060ff', '#ffe060', '#ff5a5a', '#ffffff', '#3c8a34', '#2c7040'], 1);
  siembra(1600, 3, 40, 'helecho', 1.2, 2.6, ['#5aa048', '#3c8a50', '#86b848'], 1);
  siembra(900, 12, 160, 'redonda', 0.7, 1.4, ['#3a8a3c', '#2c7048', '#62a040', '#e86a9a', '#2a6a38'], 4);
  siembra(700, 8, 150, 'palmera', 1, 2, ['#a8d860', '#70b848'], 2.5);
  k.hierba(5000, ['#6aa040', '#4c8a38', '#8ab850'], [1.2, 16]);
  // Arcos de enredadera y flores sobre la vía
  for (const f of [0.2, 0.22, 0.24, 0.54, 0.56, 0.58]) { const s = f * L; if (t.enTunel(s)) continue; const c = t.punto(s, 0), w = B + 1.2, m = new THREE.Matrix4().makeRotationY(c.rumbo).setPosition(c.x, c.y, c.z), en = (a) => V(-Math.cos(a) * w, Math.sin(a) ** 0.6 * 11.5 - 0.6, 0).applyMatrix4(m);
    const curva = new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => en(i / 16 * Math.PI))); unir('arcoVerde', acero, new THREE.TubeGeometry(curva, 48, 0.3, 6)); unir('arcoLuz', () => emisivo('#ff9ad8', 2.8), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curva.getPoints(32).map((v) => v.clone().setY(v.y - 0.45))), 48, 0.08, 4));
    for (let i = 0; i <= 60; i++) { const v = curva.getPoint(i / 60); k.poner('flor', v.x + az() - 0.5, v.y - 0.3 + az() * 0.5, v.z + az() - 0.5, { e: 0.8 + az() * 0.9, ry: az() * 6, fijo: 1, c: de(['#3c8a34', '#3c8a34', '#ff4a9a', '#c060ff', '#ffe060']) }); if (i % 6 === 3 && v.y > c.y + 8 && Math.abs(i - 30) > 9) k.poner('flor', v.x, v.y - 2, v.z, { e: [0.5, 2.4, 0.5], fijo: 1, c: '#2c7040' }); } }
  // Nenúfares con flor en la bahía
  for (let i = 0; i < (detalle ? 420 : 160); i++) { const a = az() * 6.283, r = Math.sqrt(az()) * 185, x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r * 0.9; if (Math.hypot(x, z) < 50 || fbm(x * 0.02 + 8, z * 0.02, 2) < 0.52) continue; k.poner('nenufar', x, 0.06, z, { e: 1 + az() * 2.6, ry: a, c: '#ffffff' }); if (az() < 0.18) k.poner('flor', x, -0.1, z, { e: 0.8, fijo: 1, c: '#ff8ac8' }); }
  // Noria en mitad de la bahía
  { const R = 62, Y = 70, GIRO = 0.9, eje = new THREE.Group(), rueda = new THREE.Group(), aros = [], radios = [];
    for (const z of [-3.5, 3.5]) { aros.push(new THREE.TorusGeometry(R, 0.8, 6, 96).translate(0, 0, z), new THREE.TorusGeometry(R * 0.86, 0.35, 4, 96).translate(0, 0, z)); for (let i = 0; i < 24; i++) radios.push(new THREE.CylinderGeometry(0.2, 0.2, R, 4).translate(0, R / 2, z).rotateZ(i / 24 * 6.283)); }
    const quieto = (g, o) => nuevo(g, o, { sombra: false, movil: true }), partes = [quieto(une(aros), emisivo('#48e8ff', 2.2)), quieto(une(radios), acero()), quieto(une(Array.from({ length: 24 }, (_, i) => new THREE.TorusGeometry(R * 0.93, 0.3, 4, 6, 0.12).rotateZ(i / 24 * 6.283))), emisivo('#ff5ab4', 3))];
    partes[0].parent.add(eje); eje.position.set(0, Y, 0); eje.rotation.y = GIRO; eje.add(rueda); rueda.add(...partes);
    const caps = Array.from({ length: 24 }, () => quieto(new THREE.SphereGeometry(2.6, 12, 8).scale(1.25, 0.9, 1), emisivo('#ffd9a0', 1.7))), cg = Math.cos(GIRO), sg = Math.sin(GIRO);
    const pon = (T) => { rueda.rotation.z = T * 0.05; caps.forEach((c, i) => { const a = i / 24 * 6.283 + T * 0.05; c.position.set(Math.cos(a) * R * cg, Y + Math.sin(a) * R - 3, -Math.cos(a) * R * sg); c.updateMatrix(); }); }; pon(0); vivos.push(pon);
    const girada = (x, y, z) => [x * cg + z * sg, y, -x * sg + z * cg];
    for (const l of [-1, 1]) for (const g of [-1, 1]) unir('pasarela', acero, tubo([girada(0, Y, l * 6), girada(g * 30, -4, l * 16)], 1.3, 2, 8));
    unir('pasarela', acero, new THREE.CylinderGeometry(3, 3, 14, 16).rotateX(Math.PI / 2).rotateY(GIRO).translate(0, Y, 0)); unir('muelle', () => material('muro', { color: '#c8c0d8', roughness: 0.6 }), new THREE.CylinderGeometry(42, 46, 5, 48).translate(0, -1, 0)); unir('muelleluz', () => emisivo('#8f7bff', 2.6), new THREE.TorusGeometry(42.2, 0.25, 4, 80).rotateX(Math.PI / 2).translate(0, 1.6, 0)); }
  // Invernadero: cúpula de cristal con nervios encendidos
  { let sitio = null; for (let f = 0.86; f > 0.66 && !sitio; f -= 0.02) { t.punto(f * L, B + 85, P); if (libre(P.x, P.z, 40)) sitio = { x: P.x, z: P.z, y: k.alt(P.x, P.z) - 1 }; }
    if (sitio) { const { x, y, z } = sitio; unir('domo', () => material('muro', { color: '#7ac8d8', roughness: 0.08, metalness: 0.7, emissive: '#0e4a58', emissiveIntensity: 0.6 }), new THREE.SphereGeometry(1, 40, 16, 0, 6.283, 0, Math.PI / 2).scale(38, 24, 26).translate(x, y, z));
      for (let i = 0; i < 14; i++) unir('nervio', () => emisivo('#bff8ff', 1.8), new THREE.TorusGeometry(1, 0.008, 4, 40, Math.PI).rotateY(i / 14 * Math.PI).scale(38.4, 24.4, 26.4).translate(x, y, z)); ocupado.push([x, z, 40]); } }
  // La ciudad: torres de cristal detrás de los jardines, con su corona de luz
  for (let i = 0; i < 150; i++) { const a = i * 2.39996 + az() * 0.3, r = 470 + az() * 330, x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r * 0.9; if (!libre(x, z, 45)) continue; const tipo = de(['torreGiro', 'torreBarril', 'torreVela']), h = 0.55 + az() ** 2 * 1.35, y = k.alt(x, z) - 3, e = 0.85 + az() * 0.6;
    k.poner(tipo, x, y, z, { e: [e, h, e], ry: az() * 6, c: de(['#ffffff', '#cfe0ff', '#ffe4f4', '#d8fff0']) }); ocupado.push([x, z, 14 * e]); if (tipo !== 'torreVela') k.poner('coronaT', x, y + 100 * h + 1, z, { e: 9.5 * e, fijo: 1, c: de(['#48e8ff', '#ff5ab4', '#ffc24a', '#b880ff']) }); }
  k.anillo(1900, 190, 13, '#141c44', '#20285a', 1, [1, 230]);
}
