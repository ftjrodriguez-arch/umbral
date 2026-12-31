// finmundo.js — Los cuatro escenarios de «Fin del Mundo»: ciudad que se hunde, mar bravo, selva y hielo que se quiebra.
// Cada mundo solo se viste en su tramo (y lo que se ve desde él). Las piezas que caen las mueve js/mundo/derrumbe.js.
import * as THREE from 'three';
import { U, material, CAPA } from './materiales.js';
import * as G from './geometria.js';
import { torreRota, matRuina, carteles, pavesas } from './ruinas.js';
import { tramos, eventos } from '../nucleo/derrumbe.js';
import { fbm, cresta, suave, lim, crearAzar } from '../nucleo/util.js';

const capa = (n, esc, fuerza) => ({ uCapa: { value: new THREE.Vector3(CAPA[n], esc, fuerza) } });
const roca = (color, o = {}) => material('roca', { color, roughness: 0.9, ...o });
const hielo = () => material('muro', { color: '#bfe4f8', roughness: 0.16, metalness: 0.15, emissive: '#1c6a9a', emissiveIntensity: 0.3 });
const hieloVivo = () => material('muro', { color: '#30b8f0', roughness: 0.2, metalness: 0.3, emissive: '#0468b0', emissiveIntensity: 0.75 }); // el que se desprende: se distingue del quieto
const madera = (color) => material('muro', { color, roughness: 0.95 }, capa('roca', 0.35, 1.4));
const hoja = (tipo, color) => material('follaje', { map: G.texturaHojas(tipo), color, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.85 });

// ───────── Aspecto y física ─────────
const via = (base, mojado, cob, tono, grietas = 0) => ({ base, linea: base, cob: tono, par: [mojado, cob, 0, 0.5], tipo: 3, grietas }); // linea = base: explanada sin carriles
export const TEMAS_FIN = {
  derrumbe: { // la de «Última Avenida», con el suelo de los lados hundido
    como: 'ruinas', viaducto: true, celda: 520, via: via('#575250', 0, 0.3, '#6d6259', 1),
    alt: (e, l, yr, x, z) => yr - 11 * (1 - suave(12, 34, e)) + (fbm(x * 0.05, z * 0.05, 3) - 0.5) * 6 - 0.8,
    vestir(k) { k.finmundo('derrumbe'); },
  },
  finmar: {
    como: 'finmar', nublado: 1, viaducto: true, celda: 700,
    sol: { dir: [-0.5, 0.34, 0.6], color: '#cfe6ff', fuerza: 3.4 }, ambiente: 1.7, faros: 0.7, relleno: '#35586a',
    cielo: { cenit: '#0a1622', medio: '#23485a', horizonte: '#8fb4b8', nube: '#1a2a36', nubes: 0.78, nubeSol: 0.8, sol: 0.5, disco: 0.9997, suelo: '#04161e' },
    niebla: { color: '#4a6c76', sol: '#a8c8c4', dens: 0.0017, base: 6, caida: 0.012, max: 0.88 }, rayos: 0.2,
    grado: { exposicion: 1.22, contraste: 0.46, saturacion: 1.04, vineta: 0.5, umbral: 1.1, resplandor: 0.34, sombras: '#d2ecf4', luces: '#f2fbff' }, onda: [0, 0],
    via: via('#2c363b', 0.85, 0, '#2c363b'), lluvia: null, luzTunel: '#9fd8ff', acento: '#5fe8ff',
    agua: { nivel: 3.2, hondo: '#02202c', claro: '#0c4a55' }, caustica: 0, espejo: 'via', polvo: '#c8dce0',
    suelo: { capas: [6, 4, 6], piso: '#123038', roca: '#27383f', alto: '#1c3138', extra: '#20404a', par: [0.7, 90, 0, 0.8] },
    alt: () => -22,
    vestir(k) { k.finmundo('finmar'); },
  },
  selva: {
    como: 'selva', nublado: 0.5, celda: 300,
    sol: { dir: [0.5, 0.56, 0.42], color: '#f2f6d0', fuerza: 6.4 }, ambiente: 1.35, faros: 0, relleno: '#1f4a40',
    cielo: { cenit: '#1f6a9a', medio: '#6fb8ac', horizonte: '#b8dca8', nube: '#c8e4d4', nubes: 0.4, nubeSol: 1.5, sombraNube: 0.2, sol: 1.4, suelo: '#1a3a14' },
    niebla: { color: '#3f7462', sol: '#c8e8a0', dens: 0.0028, base: 8, caida: 0.03, max: 0.8, aire: 0.35 }, rayos: 0.9, haz: [3.6, 0.8],
    grado: { exposicion: 1.0, contraste: 0.66, saturacion: 1.14, vineta: 0.66, umbral: 1.15, resplandor: 0.34, sombras: '#b4dcdc', luces: '#f6ffe4' }, onda: [0, 0],
    via: via('#5c382a', 0.35, 0.36, '#1f3c1c', 1), lluvia: null, luzTunel: '#d8ff9a', acento: '#fff27a',
    caustica: 0, espejo: null, polvo: '#8a9a58',
    suelo: { capas: [3, 4, 8], piso: '#1c380e', roca: '#4a4a32', alto: '#2a4c12', extra: '#5a4a24', par: [0.75, 60, 0, 0.9] },
    alt: (e, l, yr, x, z) => yr - 0.5 - 0.6 * suave(2, 8, e) + (fbm(x * 0.03, z * 0.03, 3) - 0.45) * 7 * suave(10, 30, e) + suave(60, 260, e) * 46 * fbm(x * 0.006 + 2, z * 0.006, 3),
    vestir(k) { k.finmundo('selva'); },
  },
  finhielo: {
    como: 'finhielo', nublado: 0.25, viaducto: true, celda: 520,
    sol: { dir: [-0.6, 0.2, -0.55], color: '#ffd0f0', fuerza: 3.6 }, ambiente: 1.5, faros: 0.7, relleno: '#4a5ab0',
    cielo: { cenit: '#060a2a', medio: '#1c2a78', horizonte: '#e87ac0', nube: '#3a2a6a', nubes: 0.3, nubeSol: 0.8, estrellas: 1, sol: 0.8, disco: 0.9995, suelo: '#0a1430' },
    niebla: { color: '#5a68b0', sol: '#f09ad0', dens: 0.0009, base: 6, caida: 0.008, max: 0.82 }, rayos: 0.2,
    grado: { exposicion: 1.14, contraste: 0.46, saturacion: 1.14, vineta: 0.45, umbral: 1.25, resplandor: 0.36, sombras: '#dae0ff', luces: '#fff2fb' }, onda: [0, 0],
    via: via('#54708e', 0.7, 0.22, '#dceafa', 1), lluvia: { tipo: 'nieve', n: 1800 }, luzTunel: '#a8d8ff', acento: '#7dffd8', nieve: 1,
    agua: { nivel: 1, hondo: '#030a22', claro: '#12406a' }, caustica: 0, espejo: 'via', polvo: '#e8f2ff',
    suelo: { capas: [6, 4, 6], piso: '#cfe0f4', roca: '#5a88b8', alto: '#eef6ff', extra: '#b8d0ee', par: [0.6, 30, 0, 0.6] },
    alt: (e, l, yr, x, z) => -14 + suave(70, 120, e) * 16 + suave(130, 320, e) * 90 * cresta(x * 0.006, z * 0.006, 4),
    vestir(k) { k.finmundo('finhielo'); },
  },
};

// ───────── Piezas sembradas ─────────
// Peñasco: pedruscos montados unos sobre otros, ancho abajo y picudo arriba (nada de columnas)
const penasco = (n) => G.mergeGeometries([[0, 0.2, 0, 1, 0.5], [0.3, 0.55, -0.1, 0.66, 0.42], [-0.18, 0.86, 0.12, 0.45, 0.4], [-0.6, 0.08, 0.4, 0.5, 0.35]].map(([x, y, z, r, h], i) => sinUv(G.roca(n + i * 1.7, 1, 1).scale(r, h, r).rotateY(i * 2.1).translate(x, y, z))));
const caja = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const sinUv = (g) => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); return g; };
function ceibaTronco() { // tronco con contrafuertes, unos 22 m
  const g = [new THREE.CylinderGeometry(0.75, 1.35, 22, 9, 6).translate(0, 11, 0)];
  for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.3; g.push(new THREE.ConeGeometry(0.75, 8, 4).scale(1, 1, 0.3).rotateY(-a).rotateZ(0.2).translate(Math.cos(a) * 1.55, 3.4, Math.sin(a) * 1.55)); }
  for (let i = 0; i < 4; i++) { const r = new THREE.CylinderGeometry(0.14, 0.36, 7, 5).translate(0, 3.5, 0).rotateZ(0.9).rotateY(i * 1.57).translate(0, 17 + i * 1.1, 0); g.push(r); }
  return G.mergeGeometries(g);
}
function ceibaCopa() { const c = G.COPAS.redonda().clone(); c.computeBoundingBox(); const b = c.boundingBox, w = b.max.x - b.min.x, cen = b.getCenter(new THREE.Vector3()); c.translate(-cen.x, -cen.y, -cen.z).scale(1 / w, 1 / w, 1 / w);
  return G.mergeGeometries([[0, 22.5, 0, 15], [6, 19, 2, 9], [-5.5, 20, -3, 10], [1, 18, -6, 8], [-2, 25, 3, 9]].map(([x, y, z, e]) => c.clone().scale(e, e * 0.8, e).translate(x, y, z))); }
function lianas() { const g = [], az = crearAzar(9); for (let i = 0; i < 7; i++) { const x = (az() - 0.5) * 7, z = (az() - 0.5) * 7, l = 6 + az() * 10, p = [0, 1, 2, 3].map((j) => new THREE.Vector3(x + Math.sin(j * 1.7 + i) * 0.35, -l * j / 3, z)); g.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 10, 0.07, 4)); for (let j = 1; j < 9; j++) g.push(new THREE.ConeGeometry(0.22, 0.5, 3).rotateZ(1.9 * (j % 2 ? 1 : -1)).translate(x, -l * j / 9, z)); } return G.mergeGeometries(g.map(sinUv)); }
function dosel() { // ramas que cruzan la vía muy altas: copas planas y lianas cortas. Ancho 1: se escala al de la vía
  const c = G.COPAS.redonda().clone(); c.computeBoundingBox(); const b = c.boundingBox, w = b.max.x - b.min.x, cen = b.getCenter(new THREE.Vector3()); c.translate(-cen.x, -cen.y, -cen.z).scale(1 / w, 1 / w, 1 / w);
  return G.mergeGeometries([[-0.46, 0, 0, 0.34], [-0.29, 1.8, 2, 0.28], [-0.12, 3, -1.5, 0.24], [0.05, 3.2, 1, 0.24], [0.22, 2.6, -1.5, 0.28], [0.45, 0, 1, 0.34]].map(([x, y, z, e]) => c.clone().scale(e, e * 11, e * 34).translate(x, y, z))); }
function templo() { const g = []; for (let i = 0; i < 6; i++) g.push(caja(26 - i * 3.6, 3, 26 - i * 3.6, 0, i * 3, 0)); g.push(caja(6, 5, 6, 0, 18, 0), caja(7.5, 1.2, 7.5, 0, 23, 0)); for (let i = 0; i < 18; i++) g.push(caja(3.4, 0.5, 1, 0, i, 13 - i * 0.6)); return G.mergeGeometries(g.map(sinUv)); }
const irregular = (lados, r0, r1, h, semilla, rug = 0.22) => { const g = new THREE.CylinderGeometry(r1, r0, h, lados, 7), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), y = a.getY(i), k = 1 + (fbm(Math.atan2(z, x) * 2.3 + semilla, y * 4 / h + semilla, 2) - 0.5) * rug * 2; a.setX(i, x * k); a.setZ(i, z * k); } return sinUv(g.translate(0, h / 2, 0)); };
export const piezasFin = () => ({
  ceiba: () => [{ geo: ceibaTronco(), mat: madera('#6a5236') }, { geo: ceibaCopa(), ralo: 1, mat: hoja('hoja', '#d8ff9a'), tinte: 1, sinSombra: 1 }],
  dosel: () => [{ geo: dosel(), mat: hoja('hoja', '#5c9444') }, { geo: new THREE.TorusGeometry(0.5, 0.016, 6, 24, Math.PI).scale(1, 9, 1).translate(0, -3, 0), mat: madera('#4a3822'), tinte: 0, sinSombra: 1 }],
  lianas: () => [{ geo: lianas(), mat: material('follaje', { color: '#5a7a2a', roughness: 0.9 }), sinSombra: 1 }],
  templo: () => [{ geo: templo(), mat: roca('#8a8a68') }],
  aguja_h: () => [{ geo: G.mergeGeometries([irregular(6, 1, 0.05, 6, 3), irregular(5, 0.6, 0.03, 3.6, 8).translate(0.9, 0, 0.3), irregular(5, 0.5, 0.03, 2.6, 5).translate(-0.8, 0, -0.5)]), mat: hielo(), sinSombra: 1 }],
  tempano: () => [{ geo: irregular(7, 1, 0.82, 0.5, 4, 0.35), mat: hielo(), sinSombra: 1 }],
  farallon: () => [{ geo: penasco(6), mat: roca('#2f444c'), sinSombra: 1 }],
});

// ───────── Lo que cae ─────────
// Cada parte, en una caja de 1×1×1: x,z de −.5 a .5; y de 0 a 1 (lo que se hunde, de −1 a 0). Las escala derrumbe.js
function ajusta(g, abajo = false) { g.computeBoundingBox(); const b = g.boundingBox; return g.translate(-(b.min.x + b.max.x) / 2, abajo ? -b.max.y : -b.min.y, -(b.min.z + b.max.z) / 2).scale(1 / (b.max.x - b.min.x), 1 / (b.max.y - b.min.y), 1 / (b.max.z - b.min.z)); }
function puente() { const g = [caja(10, 1.2, 26, 0, -1.2, 0), caja(0.4, 1.1, 26, 4.8, 0, 0), caja(0.4, 1.1, 26, -4.8, 0, 0)]; for (const z of [-9, 0, 9]) g.push(caja(2, 8, 2, 0, -9, z)); for (let i = 0; i < 10; i++) g.push(caja(0.14, 0.14, 2.6, -4 + i * 0.9, -0.7, 13.6)); g.forEach((q) => q.attributes.uv.array.fill(-1)); return ajusta(G.mergeGeometries(g), true); }
function barco() { // dos mitades (popa con puente y chimenea, proa con el palo) que se abren al partirse
  const casco = (z0) => { const h = new THREE.BoxGeometry(6, 3, 11, 2, 1, 5).translate(0, -1.5, z0), p = h.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) / 11, y = p.getY(i); p.setX(i, p.getX(i) * (1 - Math.max(0, z) ** 3 * 0.95) * (y < -1.5 ? 0.55 : 1)); if (y > -0.1) p.setY(i, y + z * z * 1.2); } return h; };
  const popa = G.mergeGeometries([casco(-5.6), caja(4, 2.6, 5, 0, 0, -6), caja(3.2, 1.4, 3, 0, 2.6, -6), new THREE.CylinderGeometry(0.8, 0.9, 3, 10).translate(0, 4, -8)].map(sinUv));
  const proa = G.mergeGeometries([casco(5.6), new THREE.CylinderGeometry(0.14, 0.2, 11, 6).translate(0, 5.5, 3), caja(5, 0.16, 0.16, 0, 8, 3)].map(sinUv));
  const b = new THREE.Box3(); for (const g of [popa, proa]) { g.computeBoundingBox(); b.union(g.boundingBox); }
  return [popa, proa].map((g) => g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).scale(1 / (b.max.x - b.min.x), 1 / (b.max.y - b.min.y), 1 / (b.max.z - b.min.z)));
}
function partesDe(clave, detalle) {
  const C = {}, una = (n, f) => (C[n] ||= f());
  const P = {
    derrumbe: {
      cae: (v) => una('c' + v, () => [{ geo: ajusta(torreRota(210 + v, 9, 9, 8, detalle)), mat: material('ruina', { color: '#d9b597', roughness: 0.9, side: THREE.DoubleSide, emissive: '#8a2c08', emissiveIntensity: 0.35 }) }]), // lo que se cae, más claro y con brasa: se distingue de lo quieto
      base: (v) => una('b' + v, () => [{ geo: ajusta(torreRota(230 + v, 9, 9, 4, false)), mat: matRuina() }]),
      hunde: () => una('h', () => [{ geo: puente(), mat: material('ruina', { color: '#d9b597', roughness: 0.9, side: THREE.DoubleSide, emissive: '#8a2c08', emissiveIntensity: 0.35 }), e: [0.85, 3.4, 2.2], y: 3 }]), // paso elevado que cede
    },
    finmar: {
      cae: (v) => una('c' + v, () => [{ geo: ajusta(penasco(11 + v)), mat: roca('#93aab2', { emissive: '#12333c' }) }]),
      base: (v) => una('b' + v, () => [{ geo: ajusta(penasco(21 + v)), mat: roca('#3a525a') }]),
      hunde: () => una('h', () => { const mat = material('muro', { color: '#e06a44', roughness: 0.6, metalness: 0.2, emissive: '#5a1a0c' }, capa('hormigon', 0.2, 0.7)); return barco().map((geo, i) => ({ geo, mat, e: [0.6, 3.6, 2.3], y: -0.4, rompe: i ? -1 : 1 })); }),
    },
    selva: {
      cae: (v) => una('c' + v, () => [{ geo: ajusta(irregular(9, 0.55, 0.4, 6, 31 + v, 0.18)), mat: material('muro', { color: '#b08050', roughness: 0.95, emissive: '#3a1c08' }, capa('roca', 0.35, 1.4)), e: [0.5, 1, 0.5] }, { geo: ajusta(G.COPAS.redonda().clone()), mat: hoja('hoja', ['#ffc040', '#ff7a30', '#e8e040'][v]), e: [1.2, 0.46, 1.2], y: 0.62 }]),
      base: (v) => una('b' + v, () => [{ geo: ajusta(irregular(9, 0.8, 0.55, 2, 41 + v, 0.3)), mat: madera('#5a442c'), e: [0.65, 1, 0.65] }]),
      hunde: () => una('h', () => [{ geo: ajusta(G.mergeGeometries([0, 1, 2, 3].map((i) => sinUv(caja(10 - i * 2, 1, 10 - i * 2, 0, i - 4, 0)))), true), mat: roca('#8a8a68'), e: [0.9, 3, 1], y: 1.6 }]),
    },
    finhielo: {
      cae: (v) => una('c' + v, () => [{ geo: ajusta(irregular(6, 0.5, 0.06, 6, 51 + v, 0.3)), mat: hieloVivo() }]),
      base: (v) => una('b' + v, () => [{ geo: ajusta(irregular(7, 0.75, 0.55, 2, 61 + v, 0.3)), mat: hielo() }]),
      hunde: () => una('h', () => [{ geo: ajusta(irregular(7, 1, 0.72, 2, 71, 0.45), true), mat: hieloVivo(), e: [1, 3.6, 1.4], y: 2.2 }]),
    },
  };
  return P[clave];
}
const PROF = { derrumbe: 13, finmar: 9, selva: 2, finhielo: 8 }; // lo que baja el pie por debajo de la vía

// ───────── Olas, cascada, aurora y rayos de luz ─────────
const NIEBLA_V = 'nie=1.-exp(-length(w.xyz-cameraPosition)*nPar.x*.8);';
const sombreador = (v, f, o = {}) => new THREE.ShaderMaterial({ uniforms: { uTiempo: U.uTiempo, uRuidoTex: U.uRuidoTex, nCol: U.nCol, nPar: U.nPar, ...o.u }, vertexShader: 'uniform float uTiempo; uniform vec4 nPar; varying vec3 vW; varying vec2 v; varying float nie,h; ' + v, fragmentShader: 'uniform float uTiempo; uniform sampler2D uRuidoTex; uniform vec3 nCol; uniform vec4 nPar; varying vec3 vW; varying vec2 v; varying float nie,h; ' + f, ...o.m });
// Mar embravecido a los dos lados: nace bajo el borde y se levanta hasta 9 m
function olas(t, q, detalle) {
  const cols = detalle ? 22 : 12, paso = detalle ? 4 : 8, geos = [];
  for (let s0 = q.desde; s0 < q.hasta; s0 += detalle ? 200 : 350) for (const l of [-1, 1]) {
    const pos = [], uv = [], ix = [], n = Math.round(Math.min(detalle ? 200 : 350, q.hasta - s0) / paso);
    for (let i = 0; i <= n; i++) { const s = s0 + i * paso; for (let j = 0; j <= cols; j++) { const f = (j / cols) ** 1.5 * 85, p = t.punto(s, l * (t.borde + f - 0.3)); pos.push(p.x, p.y - 3.4, p.z); uv.push(f, s); if (i && j) { const a = (i - 1) * (cols + 1) + j - 1, b = a + cols + 1; l > 0 ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1); } } }
    geos.push(G.malla(pos, ix, { uv: [uv, 2] }));
  }
  const m = sombreador(`float ola(vec2 p,float T){ return sin(p.x*.11+p.y*.05+T*1.7)*.55+sin(p.y*.17-p.x*.07+T*2.3)*.3+sin(p.x*.31+p.y*.27-T*3.1)*.15; }
    void main(){ v=uv; vec3 p=position; float k=smoothstep(.5,17.,uv.x)*(1.-.6*smoothstep(55.,85.,uv.x)); float a=ola(p.xz,uTiempo); h=a*k; p.y+=a*7.5*k+2.2*k; float rompe=pow(max(0.,sin(uv.y*.055-uTiempo*1.9+uv.x*.14)),6.)*exp(-pow((uv.x-7.)/4.5,2.)); p.y+=rompe*11.; h+=rompe*1.5; p.y+=sin(uv.x*1.3-uTiempo*3.+uv.y*.2)*.3*(1.-k); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; ${NIEBLA_V} gl_Position=projectionMatrix*viewMatrix*w; }`,
  `void main(){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); if(n.y<0.) n=-n; vec3 e=normalize(cameraPosition-vW); float fr=pow(1.-max(dot(n,e),0.),3.);
    float r=texture2D(uRuidoTex,vW.xz*.045+uTiempo*.04).a, r2=texture2D(uRuidoTex,vW.xz*.13-uTiempo*.07).r;
    vec3 c=mix(vec3(.004,.04,.055),vec3(.02,.2,.2),smoothstep(-.3,.9,h))+vec3(.3,.45,.5)*fr*(.6+.8*r2);
    float espuma=smoothstep(.55,.85,h+(r-.5)*.8)+smoothstep(2.6,0.,v.x-(r2)*2.2)*smoothstep(.35,.65,r);
    c=mix(c,vec3(.55,.72,.76)*(.6+.7*r2),clamp(espuma,0.,1.)); gl_FragColor=vec4(mix(c,nCol,min(nie,nPar.w)),1.); }`, { m: { side: THREE.DoubleSide } });
  return geos.map((g) => { g.computeBoundingSphere(); g.boundingSphere.radius += 12; return new THREE.Mesh(g, m); });
}
const cascada = () => sombreador('void main(){ v=uv; vec3 p=position; p.z+=(1.-uv.y)*(1.-uv.y)*5.; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; h=0.; ' + NIEBLA_V + ' gl_Position=projectionMatrix*viewMatrix*w; }',
  'void main(){ float a=texture2D(uRuidoTex,vec2(v.x*3.,v.y*.8+uTiempo*.55)).r, b=texture2D(uRuidoTex,vec2(v.x*7.,v.y*1.6+uTiempo*1.1)).a; float f=smoothstep(.25,.75,a*.6+b*.4); float o=smoothstep(0.,.2,v.x)*smoothstep(1.,.8,v.x)*smoothstep(1.,.93,v.y); gl_FragColor=vec4(mix(mix(vec3(.25,.6,.55),vec3(.95,1.,.98),f),nCol,nie),o*(.6+.4*f)); }', { m: { transparent: true, depthWrite: false, side: THREE.DoubleSide } });
// Cortinas de aurora alrededor del circuito
const aurora = () => sombreador('void main(){ v=uv; vec3 p=position; p.x+=sin(uv.x*50.+uTiempo*.25)*40.*uv.y; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; nie=0.; h=0.; gl_Position=projectionMatrix*viewMatrix*w; }',
  'void main(){ float a=texture2D(uRuidoTex,vec2(v.x*9.+uTiempo*.006,.3)).r, b=texture2D(uRuidoTex,vec2(v.x*40.-uTiempo*.02,v.y*.15)).a; float f=smoothstep(.42,.75,a)*(.35+.9*b)*smoothstep(0.,.12,v.y)*pow(max(0.,1.-v.y),1.6); gl_FragColor=vec4(mix(vec3(.05,1.6,.8),vec3(.9,.25,1.3),smoothstep(.1,.7,v.y))*f,1.); }', { m: { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending } });
const rayosLuz = () => sombreador('void main(){ v=uv; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; h=length(w.xyz-cameraPosition); nie=0.; gl_Position=projectionMatrix*viewMatrix*w; }',
  'void main(){ float a=texture2D(uRuidoTex,vec2(v.x*2.+vW.x*.01,uTiempo*.02)).a; float f=smoothstep(0.,.5,v.x)*smoothstep(1.,.5,v.x)*smoothstep(0.,.35,v.y)*smoothstep(1.,.6,v.y)*(.3+a)*smoothstep(8.,40.,h); gl_FragColor=vec4(vec3(1.,.95,.55)*f*.55,1.); }', { m: { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending } });

// k: las herramientas del mundo (mundo.js); o: { nuevo, grupo, detalle }
export function vestirFin(k, clave, o) {
  const { t, az } = k, L = t.largo, q = tramos(t.def, L).find((x) => x.clave === clave), desde = q.a - 120, largo = q.largo + 540, hasta = desde + largo;
  q.desde = desde; q.hasta = hasta;
  // Alrededor de lo que va a caer se despeja el decorado: si no, el derrumbe no se ve
  const E = (t.derrumbes ||= eventos(t, t.def)).filter((e) => e.clave === clave), huecos = E.map((e) => t.punto(e.s, e.d * 1.1, {}));
  const libre = (x, z, r) => k.libre(x, z, r) && !huecos.some((h) => Math.hypot(x - h.x, z - h.z) < 9);
  // Por los dos lados de la vía, cada `paso` m: f(sitio, lado, s, metros al borde)
  const fila = (paso, e0, e1, f, prob = 1) => { for (const l of [-1, 1]) for (let s = desde; s < hasta; s += paso) { if (az() > prob) continue; const u = s + az() * paso * 0.6, e = e0 + az() * (e1 - e0), p = t.punto(u, l * (t.borde + e), {}); f(p, l, u, e); } };
  const pon = (mesh) => { o.grupo.add(mesh); mesh.matrixAutoUpdate = false; return mesh; };
  const emisivo = (c, f) => o.emisivo(c, f);
  // El borde: roto, con grietas y piedras sueltas, para que se vea dónde se acaba
  const labio = (mat, hondo, rug) => { for (const l of [-1, 1]) k.muro([[-0.1, -0.06], [0.7, 0.04], [1.5, -0.7], [1.2, -hondo * 0.5], [-1.5, -hondo]], l, mat, { paso: o.detalle ? 2 : 5, tosco: (s, j) => j < 2 || j > 3 ? 0 : (fbm(s * 0.23 + l * 5, j * 1.7, 3) - 0.5) * rug }); };
  const cascotes = (colores, n) => { for (let i = 0; i < n; i++) { const s = desde + az() * largo, l = az() < 0.5 ? -1 : 1, f = az(), p = t.punto(s, l * (t.borde + 0.4 + f * f * 2.6), {}); k.poner('canto', p.x, p.y - 0.15 - f * 1.2, p.z, { ry: az() * 6, e: [0.3 + az() * 0.9, 0.2 + az() * 0.6, 0.3 + az() * 0.9], c: colores[i % colores.length] }); } };
  // Grieta encendida que sigue el borde, a trozos, y lajas levantadas: se ve dónde se rompe el suelo
  const grieta = (color, fuerza, losa) => {
    const m = emisivo(color, fuerza); m.side = THREE.DoubleSide;
    for (let s0 = desde; s0 < hasta; s0 += 400) { const pos = [], ix = []; for (const l of [-1, 1]) { const n = Math.round(Math.min(400, hasta - s0) / 1.6), b = pos.length / 3;
      for (let i = 0; i <= n; i++) { const s = s0 + i * 1.6, c = t.borde - 0.15 + (fbm(s * 0.19 + l * 3, 5, 3) - 0.5) * 2.2, w = Math.max(0, fbm(s * 0.11 - l, 9, 2) - 0.3) * 1.3; for (const d of [c - w / 2, c + w / 2]) { const p = t.punto(s, l * d); pos.push(p.x, p.y + 0.05, p.z); } if (i) { const a = b + (i - 1) * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } }
      const g = G.malla(pos, ix); g.computeBoundingSphere(); pon(new THREE.Mesh(g, m)); }
    fila(4.5, 0.6, 2.4, (p) => k.poner('canto', p.x, p.y - 0.35, p.z, { ry: p.rumbo + (az() - 0.5), inc: (az() - 0.5) * 1.1, e: [1.2 + az() * 1.6, 0.25 + az() * 0.45, 1 + az() * 1.8], c: losa }), 0.8);
  };
  const techo = []; // lo que cuelga sobre la vía
  if (clave === 'derrumbe') {
    grieta('#ff6a1e', 3.4, '#8d8278');
    labio('corte', 9, 2.2); cascotes(['#8a8078', '#5c5450', '#9a7a62'], o.detalle ? 700 : 260);
    const TIPOS = ['ruinaA', 'ruinaB', 'ruinaC', 'ruinaD'], llamas = [], humos = [], polvos = [];
    const fuego = (x, y, z, w) => { for (let i = 0; i < 3; i++) llamas.push([x + (az() - 0.5) * w * 0.6, y, z + (az() - 0.5) * w * 0.6, w * (0.6 + az() * 0.6), w * (0.9 + az() * 0.9), az()]); };
    for (const [paso, e0, e1, esc, prob] of [[30, 24, 34, 1, 0.8], [36, 44, 80, 1.5, 0.8], [62, 100, 170, 2.2, 0.85]]) fila(paso, e0, e1, (p) => {
      const n = TIPOS[Math.floor(az() * 4)], e = esc * (0.8 + az() * 0.4); if (!libre(p.x, p.z, 8 * e)) return; const y = k.alt(p.x, p.z) - 1.5;
      k.poner(n, p.x, y, p.z, { fijo: 1, e: [e, e * (0.6 + az() * 0.7), e], ry: az() * 6, inc: az() < 0.3 ? (az() - 0.5) * 0.45 : 0, c: ['#ffffff', '#d9c6b4', '#b9bcb4', '#c9a797'][Math.floor(az() * 4)] });
      if (az() < 0.2) { fuego(p.x, y + 4, p.z, 9); if (az() < 0.6) humos.push([p.x, y + 8, p.z, 26 + az() * 20, 90 + az() * 70, az()]); }
    }, prob);
    fila(17, 3, 12, (p) => { if (az() < 0.3) fuego(p.x, k.alt(p.x, p.z) - 0.5, p.z, 2 + az() * 3); polvos.push([p.x, p.y - 7, p.z, 16 + az() * 14, 6 + az() * 6, az()]); });
    fila(22, 6, 20, (p) => { const y = k.alt(p.x, p.z); k.poner('roca', p.x, y - 0.6, p.z, { e: [2 + az() * 3, 1 + az() * 2, 2 + az() * 3], ry: az() * 6, c: '#6f665f' }); if (az() < 0.35) k.poner('autobus', p.x, y + 1, p.z, { fijo: 1, ry: az() * 6, inc: (az() - 0.5) * 1.2, c: '#c8a090' }); });
    o.grupo.add(carteles(llamas, 0), carteles(humos, 1), carteles(polvos, 2), pavesas(o.detalle ? 420 : 200));
  } else if (clave === 'finmar') {
    grieta('#d8ffff', 1.6, '#3a4a52'); for (const m of olas(t, q, o.detalle)) pon(m);
    fila(70, 55, 140, (p) => { if (libre(p.x, p.z, 20)) k.poner('farallon', p.x, -3, p.z, { fijo: 1, e: [9 + az() * 12, 8 + az() * 12, 9 + az() * 12], ry: az() * 6, inc: (az() - 0.5) * 0.3 }); }, 0.8);
    fila(150, 30, 70, (p) => k.poner('barca', p.x, 6 + az() * 3, p.z, { fijo: 1, e: 1.6 + az(), ry: az() * 6, inc: (az() - 0.5) * 0.9, c: ['#e9e4d8', '#2f5f77', '#d8a02f'][Math.floor(az() * 3)] }));
    k.anillo(2100, 200, 17, '#10242e', '#163038');
  } else if (clave === 'selva') {
    grieta('#e8ff6a', 1.5, '#8a9468'); labio('corte', 3, 1.2); cascotes(['#6a6a40', '#5a6a2a', '#7a7a58'], o.detalle ? 500 : 180);
    const V = ['#86bc58', '#35703a', '#a8cc6a', '#24563a'], col = () => V[Math.floor(az() * 4)];
    for (const [paso, e0, e1, a, b, prob] of [[15, 17, 26, 0.7, 1.15, 0.85], [13, 28, 55, 1, 1.6, 0.9], [20, 60, 140, 1.4, 2.1, o.detalle ? 0.9 : 0.6]]) fila(paso, e0, e1, (p) => { if (!libre(p.x, p.z, 4)) return; const e = a + az() * (b - a), y = k.alt(p.x, p.z) - 0.6; k.poner('ceiba', p.x, y, p.z, { fijo: 1, e, ry: az() * 6, c: col() }); if (az() < 0.5 && e0 < 60) k.poner('lianas', p.x + (az() - 0.5) * 8 * e, y + 19 * e, p.z + (az() - 0.5) * 8 * e, { fijo: 1, ry: az() * 6, e: e * 0.9, c: '#fff' }); }, prob);
    fila(2.6, 1.6, 13, (p) => { if (libre(p.x, p.z, 0.8)) k.poner('helecho', p.x, k.alt(p.x, p.z) - 0.2, p.z, { e: 1.2 + az() * 2.2, ry: az() * 6, c: col() }); }, o.detalle ? 0.95 : 0.35);
    fila(6, 3, 30, (p) => { if (libre(p.x, p.z, 1.5)) k.poner(az() < 0.7 ? 'mata' : 'roca', p.x, k.alt(p.x, p.z) - 0.4, p.z, { e: 1 + az() * 2.4, ry: az() * 6, c: az() < 0.7 ? col() : '#7a8a5a' }); }, o.detalle ? 0.9 : 0.5);
    for (const [f, l] of [[0.22, -1], [0.55, 1], [0.86, -1]]) { const s = q.a + q.largo * f, p = t.punto(s, l * (t.borde + 30), {}); k.poner('templo', p.x, p.y - 2, p.z, { fijo: 1, ry: p.rumbo + (l > 0 ? Math.PI / 2 : -Math.PI / 2), e: 1.15, c: '#e8f0c8' });
      for (let i = -3; i <= 3; i++) { const c = t.punto(s + i * 7, l * (t.borde + 6), {}); k.poner('columna', c.x, c.y - 1, c.z, { fijo: 1, e: [0.9, i % 2 ? 0.45 : 0.95, 0.9], ry: az(), c: '#b8c098' }); } }
    // Dos cascadas que caen de un farallón cubierto de verde
    for (const [f, l] of [[0.1, -1], [0.34, 1], [0.6, -1], [0.84, 1]]) { const s = q.a + q.largo * f, p = t.punto(s, l * (t.borde + 22), {}), ry = p.rumbo + (l > 0 ? Math.PI / 2 : -Math.PI / 2), g = new THREE.PlaneGeometry(19, 36, 8, 12).translate(0, 18, 0); const m = pon(new THREE.Mesh(g, cascada())); m.position.set(p.x, p.y - 2, p.z); m.rotation.y = ry; m.updateMatrix(); m.renderOrder = 3;
      for (const x of [-15, 15]) k.poner('roca', p.x - Math.cos(ry) * x, p.y + 8, p.z + Math.sin(ry) * x, { fijo: 1, e: [9, 24, 9], ry: az() * 6, c: '#4a5a32' });
      for (let i = 0; i < 9; i++) k.poner('mata', p.x + (az() - 0.5) * 26, p.y + 24 + az() * 10, p.z + (az() - 0.5) * 26, { fijo: 1, e: 4 + az() * 4, c: col() }); }
    // Ramas y lianas sobre la vía, en mallas propias: desde arriba (aérea y satélite) se quitan
    const sobre = { dosel: [], lianas: [] }, Y = new THREE.Vector3(0, 1, 0), mat4 = (p, dy, ry, e) => new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y + dy, p.z), new THREE.Quaternion().setFromAxisAngle(Y, ry), new THREE.Vector3(...e));
    for (let s = q.a + 40; s < q.a + q.largo + 200; s += 46) { const p = t.punto(s, 0, {}); sobre.dosel.push([mat4(p, 17 + az() * 3, p.rumbo, [t.borde * 2 + 12, 1, 1]), col()]);
      for (const d of [-0.6, -0.15, 0.35, 0.7]) if (az() < 0.7) sobre.lianas.push([mat4(t.punto(s + (az() - 0.5) * 6, d * t.medio, {}), 19, az() * 6, [0.55, 0.55, 0.55]), '#fff']); }
    for (const [n, L2] of Object.entries(sobre)) for (const pz of piezasFin()[n]()) { const m = pon(new THREE.InstancedMesh(pz.geo, pz.mat, L2.length)), c = new THREE.Color(); L2.forEach(([mm, color], i) => { m.setMatrixAt(i, mm); if (pz.tinte !== 0) m.setColorAt(i, c.set(color)); }); m.computeBoundingSphere(); m.receiveShadow = true; m.castShadow = !pz.sinSombra; techo.push(m); }
    const R = [], M = new THREE.Matrix4(), eu = new THREE.Euler(); fila(34, 4, 30, (p) => R.push(M.clone().compose(new THREE.Vector3(p.x, p.y + 13, p.z), new THREE.Quaternion().setFromEuler(eu.set(0.12, p.rumbo + (az() - 0.5), -0.55, 'YXZ')), new THREE.Vector3(2 + az() * 4, 36, 1))), 0.9);
    const haces = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), rayosLuz(), R.length); R.forEach((m, i) => haces.setMatrixAt(i, m)); haces.computeBoundingSphere(); haces.renderOrder = 5; pon(haces);
    k.aves({ color: '#ff5a2a', tam: 0.9, alto: [16, 30] }); k.anillo(1100, 150, 23, '#2f5a22', '#3a6a2a'); k.anillo(1900, 340, 29, '#4a7a4a', '#5a8a5a');
  } else {
    grieta('#48e0ff', 2.6, '#e4f2ff'); labio('nieve', 8, 2.4); cascotes(['#dcecff', '#a8c8f0', '#ffffff'], o.detalle ? 500 : 180);
    fila(9, 4, 60, (p) => { if (libre(p.x, p.z, 4)) k.poner('tempano', p.x, 0.3 + az() * 1.4, p.z, { fijo: 1, e: [3 + az() * 8, 1 + az() * 3, 3 + az() * 8], ry: az() * 6, inc: (az() - 0.5) * 0.3 }); }, 0.85);
    for (const [paso, e0, e1, a, b, prob] of [[30, 34, 50, 1.2, 3, 0.8], [34, 55, 100, 3, 6, 0.85], [60, 130, 200, 7, 12, 0.9]]) fila(paso, e0, e1, (p) => { if (libre(p.x, p.z, a * 2)) { const e = a + az() * (b - a); k.poner('aguja_h', p.x, -1, p.z, { fijo: 1, e: [e, e * (0.7 + az()), e], ry: az() * 6, inc: (az() - 0.5) * 0.3 }); } }, prob);
    let cx = 0, cz = 0; for (let i = 0; i < t.n; i++) { cx += t.x[i] / t.n; cz += t.z[i] / t.n; }
    const a = pon(new THREE.Mesh(new THREE.CylinderGeometry(1500, 1500, 620, 96, 6, true), aurora())); a.position.set(cx, 380, cz); a.updateMatrix(); a.frustumCulled = false;
    k.anillo(2200, 330, 37, '#7a9ad8', '#e8f2ff');
  }
  // Las piezas que se caen: una malla instanciada por forma; derrumbe.js coloca en ella solo las que hay a la vista
  const P = partesDe(clave, o.detalle), pozos = new Map(), de = (partes) => partes.map((parte) => { let z = pozos.get(parte.geo); if (!z) pozos.set(parte.geo, z = { parte, cabe: 0, n: 0 }); z.cabe++; return z; });
  const caen = E.map((ev) => {
    const p = t.punto(ev.s, ev.d, {}), sitio = new THREE.Matrix4().makeRotationY(p.rumbo).setPosition(p.x, p.y + (ev.tipo === 'hunde' ? (clave === 'finmar' ? 2.5 : -0.1) : 0) /* el barco, en la cresta de las olas */, p.z);
    return { ev, sitio, x: p.x, y: p.y, z: p.z, cae: de(ev.tipo === 'hunde' ? P.hunde() : P.cae(ev.var)), base: ev.tipo === 'hunde' ? [] : de(P.base(ev.var)), apoyo: ev.tipo === 'cruza' ? de(P.base((ev.var + 1) % 3)) : [], prof: PROF[clave] };
  });
  for (const z of pozos.values()) { const m = z.malla = new THREE.InstancedMesh(z.parte.geo, z.parte.mat, z.cabe); m.userData.comun = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.grupo.add(m); }
  o.grupo.userData.caen = { L: caen, pozos: [...pozos.values()], techo };
}
