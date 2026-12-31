// coches.js — Carga los modelos, les pone materiales y los mueve según la física.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { material } from './mundo/materiales.js';
import { lim, mezcla } from './nucleo/util.js';
import { aGlb } from './nucleo/ligero.js';

const modelos = {}, cargador = new GLTFLoader();
const abre = async (n) => { const r = await fetch(`modelos/${n}.bin`); if (!r.ok) throw new Error('modelos/' + n); return cargador.parseAsync(await aGlb(r.body), ''); };
const pedidos = {};
export async function cargarModelos(lista, avance) { // cada archivo se pide una sola vez
  let n = 0; await Promise.all(lista.map(async (a) => {
    await (pedidos[a] ||= abre(a).then((g) => { modelos[a] = a === 'cabina' ? g.scene : compactar(g.scene); }, () => { delete pedidos[a]; console.warn('Falta el modelo', a); }));
    avance?.(++n / lista.length);
  }));
}
export const hay = (n) => !!modelos[n];

const OPACO = { // color, rugosidad, metal
  negro: ['#0c0d0f', 0.5, 0], goma: ['#0b0b0c', 0.85, 0], llanta: ['#a9adb3', 0.28, 0.95], cromo: ['#8f959b', 0.2, 1], freno_disco: ['#7b7d80', 0.4, 0.9], metal: ['#565b62', 0.38, 0.85],
  interior: ['#1c1a1b', 0.75, 0], cuero: ['#3a2a26', 0.55, 0], tela: ['#1d2b33', 0.95, 0], guante: ['#d9c6a4', 0.7, 0], parche: ['#c8501c', 0.6, 0],
}, fijo = {};
const M = (n) => fijo[n] ||= {
  vidrio: () => material('coche', { color: '#07090c', roughness: 0.04, metalness: 0.0, envMapIntensity: 1.5 }), pantalla: () => new THREE.MeshBasicMaterial({ color: '#8899aa' }), junto: () => material('coche', { roughness: 1, metalness: 1, vertexColors: true }),
}[n]?.() ?? material('coche', { color: OPACO[n]?.[0] ?? '#888', roughness: OPACO[n]?.[1] ?? 1, metalness: OPACO[n]?.[2] ?? 0 });
const emis = (c, f) => { const m = material('coche', { color: c, roughness: 0.3, emissive: c, emissiveIntensity: f }); return m; };
const nombreMat = (m) => m.material.name.replace(/\.\d+$/, '');

// Menos llamadas de dibujo, misma imagen. Cada pieza (carrocería, rueda, arma) queda con sus materiales opacos en una malla, con el color y el acabado en los vértices,
// y con otra que solo da sombra (la sombra no distingue materiales): la ve únicamente el pase de sombras, por la capa 2 (dibujo.js).
function compactar(raiz) {
  const une = (l, pone) => mergeGeometries(l.map((m) => { m.updateMatrix(); const q = new THREE.BufferGeometry(), p = m.geometry.attributes; q.setAttribute('position', p.position.clone()); q.setAttribute('normal', p.normal.clone()); q.setIndex(m.geometry.index); pone?.(q, OPACO[nombreMat(m)], p.position.count); return q.applyMatrix4(m.matrix); }));
  const L = []; raiz.traverse((o) => { const h = o.children.filter((m) => m.isMesh && !m.children.length); if (h.length > 1) L.push([o, h]); });
  for (const [o, h] of L) {
    if (o.name !== 'brazos') { const s = new THREE.Mesh(une(h), new THREE.MeshBasicMaterial()); s.layers.set(2); s.userData.sombra = 1; h.forEach((m) => { m.userData.sinSombra = 1; }); o.add(s); } // los brazos se doblan: cada malla da la suya
    const op = h.filter((m) => OPACO[nombreMat(m)]); if (op.length < 2) continue;
    const j = new THREE.Mesh(une(op, (q, [col, ru, me], n) => { const c = new THREE.Color(col), k = new Float32Array(n * 3), a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { k.set([c.r, c.g, c.b], i * 3); a.set([ru, me], i * 2); } q.setAttribute('color', new THREE.BufferAttribute(k, 3)); q.setAttribute('acabado', new THREE.BufferAttribute(a, 2)); }), new THREE.MeshBasicMaterial({ name: 'junto' }));
    j.userData.sinSombra = op[0].userData.sinSombra; op.forEach((m) => m.removeFromParent()); o.add(j);
  }
  return raiz;
}

// De lejos: ruedas, cristales, bajos y piloto en una sola malla quieta. La pintura, los faros y los pilotos siguen siendo los del coche
const lejanas = new Map(), DE_CERCA = { vidrio: ['#07090c', 0.05, 0], acento: ['#1c1d20', 0.5, 0] }, SUYO = ['pintura', 'faro', 'piloto'];
// Con `color` (calidad baja) entran también la pintura y los faros: el coche lejano son dos llamadas, él y sus pilotos
function deLejos(modelo, color) {
  const clave = modelo + (color || ''), suyo = color ? ['piloto'] : SUYO; if (lejanas.has(clave)) return lejanas.get(clave); const raiz = modelos[modelo], L = []; raiz.updateMatrixWorld(true); const inv = raiz.matrixWorld.clone().invert(), c = new THREE.Color();
  raiz.traverse((o) => { if (!o.isMesh || o.userData.sombra) return; const n = nombreMat(o), p = o.geometry.attributes, N = p.position.count; if (suyo.includes(n)) return; const q = new THREE.BufferGeometry(), ix = o.geometry.index;
    q.setAttribute('position', p.position.clone()); q.setAttribute('normal', p.normal.clone()); q.setIndex(ix ? ix.clone() : [...Array(N).keys()]);
    if (n === 'junto') { q.setAttribute('color', p.color.clone()); q.setAttribute('acabado', p.acabado.clone()); } else { const [col, ru, me] = OPACO[n] || (color && { pintura: [color, 0.34, 0.45], faro: ['#fff1d8', 0.3, 0] }[n]) || DE_CERCA[n] || ['#222', 0.6, 0], k = new Float32Array(N * 3), a = new Float32Array(N * 2); c.set(col); for (let i = 0; i < N; i++) { k.set([c.r, c.g, c.b], i * 3); a.set([ru, me], i * 2); } q.setAttribute('color', new THREE.BufferAttribute(k, 3)); q.setAttribute('acabado', new THREE.BufferAttribute(a, 2)); }
    L.push(q.applyMatrix4(inv.clone().multiply(o.matrixWorld))); });
  const g = L.length ? mergeGeometries(L) : null; lejanas.set(clave, g); return g;
}

// Neón: un charco de luz bajo el coche y dos filos que siguen la carrocería. Un solo material por coche
let charco = null;
const texCharco = () => charco ||= (() => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 128; c.height = 256; x.filter = 'blur(13px)'; x.strokeStyle = '#fff'; x.lineWidth = 17; x.beginPath(); x.roundRect(33, 40, 62, 176, 26); x.stroke(); x.globalAlpha = 0.6; x.fillStyle = '#fff'; x.fill(); return new THREE.CanvasTexture(c); })();
const trazos = new Map(); // los filos de cada modelo se calculan una vez
// Corta la chapa pintada a dos alturas y se queda con lo más saliente de cada tramo de largo, a cada lado
function filos(mallas, base) {
  const inv = base.matrixWorld.clone().invert(), B = new THREE.Box3(), tri = [], v = new THREE.Vector3();
  for (const o of mallas) { const p = o.geometry.attributes.position, ix = o.geometry.index?.array, M = inv.clone().multiply(o.matrixWorld), n = ix ? ix.length : p.count; for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(p, ix ? ix[i + j] : i + j).applyMatrix4(M)); t.forEach((q) => B.expandByPoint(q)); tri.push(t); } }
  const T = 56, largo = B.max.z - B.min.z, medio = Math.max(B.max.x, -B.min.x), pos = [];
  for (const [f, grueso] of [[0.2, 0.034], [0.58, 0.022]]) {
    const h = B.min.y + (B.max.y - B.min.y) * f, lados = [new Array(T).fill(0), new Array(T).fill(0)];
    for (const t of tri) { const c = []; for (let j = 0; j < 3; j++) { const a = t[j], b = t[(j + 1) % 3]; if ((a.y < h) !== (b.y < h)) c.push(v.lerpVectors(a, b, (h - a.y) / (b.y - a.y)).clone()); } if (c.length < 2) continue; const [a, b] = c[0].z < c[1].z ? c : [c[1], c[0]];
      for (let k = Math.ceil((a.z - B.min.z) / largo * T - 0.5); k < T && B.min.z + (k + 0.5) / T * largo <= b.z; k++) { if (k < 0) continue; const x = a.x + (b.x - a.x) * (B.min.z + (k + 0.5) / T * largo - a.z) / (b.z - a.z || 1), l = lados[x < 0 ? 0 : 1]; l[k] = Math.max(l[k], Math.abs(x)); } }
    lados.forEach((l, i) => { const s = i ? 1 : -1; for (let k = 0; k + 1 < T; k++) { const a = l[k], b = l[k + 1]; if (a < medio * 0.45 || b < medio * 0.45 || Math.abs(a - b) > 0.12) continue; const z0 = B.min.z + (k + 0.5) / T * largo, z1 = z0 + largo / T, x0 = s * (a + 0.014), x1 = s * (b + 0.014), y0 = h - grueso / 2, y1 = h + grueso / 2; pos.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z0); } });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}

function vestir(raiz, propios) {
  raiz.traverse((o) => { if (!o.isMesh) return; o.castShadow = !o.userData.sinSombra; if (o.userData.sombra) return; o.receiveShadow = true; const n = nombreMat(o); o.material = propios[n] || M(n); });
  return raiz;
}

export { modeloTrafico } from './nucleo/piloto.js';
import { TRAFICO } from './nucleo/piloto.js';

// Lo que se ve de la llanta cuando gira deprisa: aros de luz sin radios
let matGiro = null;
const discoGiro = () => matGiro ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let r = 63; r > 0; r--) { const u = r / 63, k = u > 0.93 ? 150 : u < 0.2 ? 96 : 52 + 34 * Math.sin(u * 21) * (1 - u) + 26 * u; x.fillStyle = `rgba(${k},${k},${k + 4},1)`; x.beginPath(); x.arc(64, 64, r, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
// Matrícula del mundo de Umbral: una letra por vehículo y un número
function matricula(txt) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#ece7da'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#e8682a'; x.fillRect(0, 0, 26, 64); x.strokeStyle = '#22242a'; x.lineWidth = 5; x.strokeRect(3, 3, 250, 58); x.fillStyle = '#16181d'; x.font = '700 46px Umbral,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 140, 35); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// Flanco del neumático con letras. Opaco y del color de la goma: así no hay que mezclarlo
let matLetra = null, matPinza = null; const LETRAS = new Set(['cuna', 'filo', 'musculo', 'rally', 'voltio', 'coloso']), PINZAS = new Set(['cuna', 'musculo', 'rally']); // filo y voltio ya la llevan en el modelo; la llanta del coloso es cerrada
const letra = () => matLetra ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#0b0b0c'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#d9d5cb'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 44px Umbral,sans-serif';
  for (const [txt, giro] of [['UMBRAL', 0], ['ALTO AGARRE', Math.PI]]) [...txt].forEach((l, i) => { x.save(); x.translate(256, 256); x.rotate(giro + (i - (txt.length - 1) / 2) * 0.135); x.fillText(l, 0, -218); x.restore(); }); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; return material('coche', { map: m, roughness: 0.85 }); })();
// Pinza de freno: un sector que abraza el disco, por detrás de los radios. rl: radio de la llanta; w: medio ancho de la rueda; l: lado
function pinza(rl, w, l) { const f = new THREE.Shape(), a = 0.62, R1 = rl - 0.034, R0 = rl * 0.5, fuera = 0.84 * w - 0.056, g = (f.absarc(0, 0, R1, -a, a, false), f.absarc(0, 0, R0, a, -a, true), new THREE.ExtrudeGeometry(f, { depth: 0.066, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1, curveSegments: 8 })); return g.rotateY(Math.PI / 2).translate(l > 0 ? fuera - 0.071 : 0.005 - fuera, 0, 0); }
let matClaro = null; // cristal del tráfico: se ve quién conduce
const PLACAS = { coloso: [0.76, -2.5], musculo: [0.94, -2.438], rally: [0.4, -2.045], voltio: [0.46, -2.352] }; // [altura, z] del hueco plano de la trasera; los demás no tienen. Buscarlo con rayos costaba 4 s al empezar a correr
// Daño de la carrocería: la chapa pintada se parte una sola vez por modelo en lo que queda, lo que ha saltado (hundido y negro) y la pieza que sale volando.
// Cuál salta en cada tramo: [hacia delante desde, hasta, costado], en fracciones de la caja de la pintura. Atrás primero: es lo que se ve desde detrás.
const ZONAS = [[[0, 0.3, 1]], [[0, 0.3, -1], [0.66, 1, -1]]], partidas = new Map();
function partir(mallas, caja) {
  const inv = caja.matrixWorld.clone().invert(), B = new THREE.Box3(), c = new THREE.Vector3(), v = new THREE.Vector3();
  const L = mallas.map((o) => { const g = o.geometry, p = g.attributes.position, ix = g.index ? g.index.array : [...Array(p.count).keys()], M = inv.clone().multiply(o.matrixWorld), tri = [];
    for (let i = 0; i < ix.length; i += 3) { c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(v.fromBufferAttribute(p, ix[i + j]).applyMatrix4(M)); c.divideScalar(3); B.expandByPoint(c); tri.push({ i: [ix[i], ix[i + 1], ix[i + 2]], c: c.clone() }); }
    return { g, M, tri, cae: new Array(tri.length).fill(0) }; });
  const W = B.max.x - B.min.x, H = B.max.z - B.min.z, mx = (B.max.x + B.min.x) / 2;
  for (const q of L) q.tri.forEach((t, k) => { const u = (t.c.z - B.min.z) / H, x = (t.c.x - mx) / W; ZONAS.forEach((z, n) => { if (!q.cae[k] && z.some(([a, b, l]) => u >= a && u <= b && x * l > 0.08)) q.cae[k] = n + 1; }); });
  const de = (g, ids) => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(ids); return q; };
  // copia suelta de unos triángulos, movidos por su normal (hundir) o centrados (la pieza que vuela)
  const copia = (g, ids, f) => { const q = de(g, ids).toNonIndexed(), p = q.attributes.position, n = q.attributes.normal, P = new THREE.Vector3(), N = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { f(P.fromBufferAttribute(p, i), N.fromBufferAttribute(n, i)); p.setXYZ(i, P.x, P.y, P.z); } return q; };
  return [1, 2].map((n) => {
    let piezas = null, mayor = 0;
    const mallas = L.map((q) => {
      const queda = [], fuera = [], ya = []; q.tri.forEach((t, k) => { const a = q.cae[k]; (a && a <= n ? fuera : queda).push(...t.i); if (a === n) ya.push(k); });
      if (ya.length > mayor) { mayor = ya.length; const centro = new THREE.Vector3(); for (const k of ya) centro.add(q.tri[k].c); centro.divideScalar(ya.length); const g = copia(q.g, ya.flatMap((k) => q.tri[k].i), (P) => P.applyMatrix4(q.M).sub(centro)); g.computeVertexNormals(); piezas = { g, centro }; }
      return { queda: de(q.g, queda), negro: fuera.length ? copia(q.g, fuera, (P, N) => P.addScaledVector(N, -0.05)) : null };
    });
    return { mallas, pieza: mayor > 7 ? piezas : null };
  });
}

export function crearVista(o) { // o: { modelo, color, huecos:{frontal:armaId|null,…}, stats }
  const base = modelos[o.modelo] || modelos.cuna || new THREE.Group(), g = base.clone(true), grupo = new THREE.Group();
  const pint = material('coche', { color: o.color, roughness: o.modelo === 'coloso' ? 0.55 : 0.34, metalness: 0.45, clearcoat: o.modelo === 'coloso' ? 0.25 : 1, clearcoatRoughness: 0.05, envMapIntensity: 1.15 });
  const faro = emis('#fff1d8', 2.2), piloto = emis('#ff1c14', 1.6), acento = o.modelo === 'jefe' ? emis('#ff6a1c', 2.6) : emis('#55f2ff', o.modelo === 'aro' ? 7 : 2.2); // las ruedas del Aro alumbran
  vestir(g, { pintura: pint, faro, piloto, acento, ...(TRAFICO[o.modelo] && { vidrio: matClaro ||= material('coche', { color: '#0b1014', roughness: 0.05, envMapIntensity: 1.3, transparent: true, opacity: 0.5, depthWrite: false }) }) }); const caja = new THREE.Group(); caja.add(g); grupo.add(caja); { const f = grupo.updateMatrixWorld; grupo.updateMatrixWorld = function (b) { if (this.visible) f.call(this, b); }; } // lo que no se ve no se recalcula
  const de = (n) => g.getObjectByName(n), st = o.stats || {}, largo = st.largo || 4.44, moto = !!st.inclina;
  const ruedas = ['rueda_di', 'rueda_dd', 'rueda_d', 'rueda_ti', 'rueda_td', 'rueda_t'].map(de).filter(Boolean).map((q) => { q.rotation.order = 'YXZ'; const b = new THREE.Box3().setFromObject(q); return { q, radio: Math.max(0.1, (b.max.y - b.min.y) / 2), gira: q.name[6] === 'd' }; });
  // Discos de giro: solo en la cara de fuera (en las motos, las dos) y solo de cerca (c.cerca). El Aro no tiene llanta que emborronar
  const giros = o.modelo === 'aro' ? [] : ruedas.flatMap(({ q, radio }) => { const m = material('coche', { map: discoGiro(), roughness: 0.3, metalness: 0.7, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blendAlpha: 0 }), b = new THREE.Box3().setFromObject(q), w = (b.max.x - b.min.x) / 2; return (moto ? [-1, 1] : [Math.sign(q.position.x) || 1]).map((s) => { const d = new THREE.Mesh(new THREE.CircleGeometry(radio * 0.66, 28), m); d.rotation.y = s * Math.PI / 2; d.position.x = s * w * 1.0; d.visible = false; q.add(d); return { d, m }; }); });
  let placa = null, mPlaca = null; const sitio = PLACAS[o.modelo]; if (sitio) { const n = [...(o.modelo + o.color)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9000, 7) + 1000; placa = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.125), mPlaca = material('coche', { map: matricula(o.modelo[0].toUpperCase() + 'U ' + n), roughness: 0.45, emissive: '#fff', emissiveIntensity: 0.0 })); placa.rotation.y = Math.PI; placa.position.set(0, sitio[0], sitio[1] - 0.008); g.add(placa); }
  // De cerca y despacio: letras del neumático y pinzas. A más velocidad las tapa el disco de giro y no se dibujan
  const cercanos = []; if (LETRAS.has(o.modelo)) for (const { q, radio, gira } of ruedas) {
    const w = giros.find((k) => k.d.parent === q).d.position.x, l = Math.sign(w), rl = radio * 0.66, h = radio - rl, an = new THREE.Mesh(new THREE.RingGeometry(rl + h * 0.2, radio - h * 0.2, 48), letra()); an.rotation.y = l * Math.PI / 2; an.position.x = w + l * 0.002; q.add(an); cercanos.push({ m: an });
    if (PINZAS.has(o.modelo)) { matPinza ||= material('coche', { color: '#d0261a', roughness: 0.35, metalness: 0.2, clearcoat: 0.6 }); const p = new THREE.Mesh(pinza(rl, Math.abs(w), l), matPinza); p.position.copy(q.position); p.rotation.order = 'YXZ'; p.rotation.x = gira ? 0.25 : Math.PI - 0.25; q.parent.add(p); cercanos.push({ m: p, gira }); } // en cada eje, por el lado de dentro del coche
  }
  const sombraR = []; for (const { q } of ruedas) q.traverse((m) => { if (m.userData.sombra) sombraR.push(m); else if (TRAFICO[o.modelo]) m.castShadow = false; }); if (TRAFICO[o.modelo]) for (const m of sombraR) m.visible = false; // la sombra de las ruedas se pierde en la de la carrocería: solo de cerca, y nunca en el tráfico
  const menudas = []; // sombras de las armas, el piloto y el manillar: de lejos no se distinguen de la del coche
  const huellas = ruedas.filter((r) => !r.gira).map(({ q }) => [-q.position.x, -q.position.z]); // [a la derecha, hacia atrás] de cada rueda trasera
  // Al aire libre se ve al piloto: el manillar gira con la horquilla y el volante sobre su eje, y los brazos con ellos
  const jinete = de('piloto'), man = de('manillar'), bra = man && de('brazos'), man0 = man?.quaternion.clone(), ejeDir = de('rueda_d') ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1), qd = new THREE.Quaternion(), mB = new THREE.Matrix4(), vB = new THREE.Vector3();
  // Cada brazo se dobla: la mano va con el manillar y el hombro se queda en el cuerpo. Copia propia de la malla, porque cada vehículo gira a su aire
  const piel = []; let girado = 0; bra?.traverse((q) => { if (!q.isMesh) return; q.geometry = q.geometry.clone(); q.frustumCulled = false; piel.push({ p: q.geometry.attributes.position, b: q.geometry.attributes.position.clone() }); });
  let zA = Infinity, zB = -Infinity; for (const { b } of piel) for (let i = 0; i < b.count; i++) { zA = Math.min(zA, b.getZ(i)); zB = Math.max(zB, b.getZ(i)); }
  if (man) { man.updateMatrix(); bra?.updateMatrix(); }
  const M0 = man?.matrix.clone().invert(), B0 = bra?.matrix.clone();
  const armas = {}, AR = modelos.armas;
  // Chapa pintada (la de la carrocería; en las motos, también la del manillar): lo que puede saltar
  const chapa = []; let trozos = null, negros = null, tramo = 0;
  for (const n of ['carroceria', 'manillar']) de(n)?.traverse((m) => { if (m.isMesh && m.material === pint) chapa.push(m); }); const enteras = chapa.map((m) => m.geometry);
  const HOLLIN = [1, 0.7, 0.42];
  // n: 0 entero, 1 o 2 (nucleo/armas.js › tramoDano)
  const danar = (n) => {
    if (n === tramo) return; tramo = n; pint.color.set(o.color).multiplyScalar(HOLLIN[n]); if (!chapa.length) return;
    if (!n) { chapa.forEach((m, i) => { m.geometry = enteras[i]; }); negros?.forEach((q) => q.removeFromParent()); negros = null; return; } // se quitan, no se esconden: `detalle` volvería a enseñarlos
    if (!trozos && !(trozos = partidas.get(o.modelo))) { grupo.updateMatrixWorld(true); partidas.set(o.modelo, trozos = partir(chapa, caja)); }
    negros ||= chapa.map((m) => { const q = new THREE.Mesh(undefined, M('negro')); m.add(q); return q; });
    chapa.forEach((m, i) => { const z = trozos[n - 1].mallas[i]; m.geometry = z.queda; if (z.negro) negros[i].geometry = z.negro; negros[i].visible = !!z.negro && !lejos; });
  };
  let gT = null; // lo que gira de la torreta
  const montar = (huecos) => { for (const h of ['frontal', 'techo', 'trasero']) { if (armas[h]) { armas[h].removeFromParent(); armas[h] = null; } const id = huecos?.[h], q = de('hueco_' + h), a = id && AR?.getObjectByName('arma_' + id); if (a && q) { const c = vestir(a.clone(true), { acento }); c.position.set(0, 0, 0); if (o.modelo === 'jefe') c.scale.setScalar(1.6); q.add(c); armas[h] = c; } } gT = armas.techo?.getObjectByName('torreta_gira'); menudas.length = 0; g.traverse((m) => { if (m.userData.sombra && !sombraR.includes(m) && m.parent.name !== 'carroceria') menudas.push(m); }); };
  montar(o.huecos); let aT = 0, lejos = false, simple = null; const ocultas = []; // c.lejos: ver deLejos
  const alejar = (n) => { if (!simple && modelos[o.modelo]) { simple = new THREE.Mesh(deLejos(o.modelo, n === 2 && '#' + pint.color.getHexString()), M('junto')); simple.visible = false; g.add(simple); } return simple; };
  const escudo = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 n,v,p; void main(){ p=position; vec4 q=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-q.xyz); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying vec3 n,v,p; uniform float t; void main(){ float f=pow(1.-abs(dot(n,v)),2.2); float h=smoothstep(.9,1.,sin(p.y*26.-t*7.)); gl_FragColor=vec4(vec3(.25,.85,1.)*(f*1.5+h*.12),1.); }' }));
  escudo.scale.set((st.ancho || 2) * 0.875 + (moto ? 0.35 : 0), Math.max(1.35, (st.alto || 1.1) * 0.95), largo * 0.65); escudo.position.y = 0.5; escudo.visible = false; grupo.add(escudo);
  const retro = {}; let cabeceo = 0, roto = false, capo = null;
  let cab = 0, ala = 0, giro = 0, rod = 0, alt = 0, vAlt = 0, tt = 0;
  const v3 = new THREE.Vector3();
  let neon = null;
  const ponerNeon = (color, k = 1) => {
    if (!neon) {
      if (!color) return;
      grupo.updateMatrixWorld(true); const L = []; for (const n of ['carroceria', 'manillar']) de(n)?.traverse((m) => { if (m.isMesh && m.material === pint) L.push(m); });
      let gf = trazos.get(o.modelo); if (!gf && L.length && k === 1) trazos.set(o.modelo, gf = filos(L, caja)); // en carrera, solo los bajos: los filos costaban fotogramas
      const op = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
      const suelo = new THREE.Mesh(new THREE.PlaneGeometry((st.ancho || 2) * 1.55 + (moto ? 0.9 : 0), largo * 1.34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texCharco(), ...op, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); suelo.position.y = 0.035; suelo.renderOrder = 2; suelo.layers.set(1); /* fuera de los espejos */ grupo.add(suelo);
      const linea = new THREE.Mesh(k === 1 && gf || new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ ...op, side: THREE.DoubleSide })); if (k === 1) caja.add(linea); neon = { suelo, linea };
    }
    neon.suelo.visible = neon.linea.visible = !!color; if (color) { neon.suelo.material.color.set(color).multiplyScalar(1.7 * k); neon.linea.material.color.set(color).multiplyScalar(2.2 * k); }
    neon.on = !!color;
  };
  // n: 0 entero, 1 o 2 como en deLejos
  const detalle = (n) => { if (roto || !!n === lejos) return; lejos = !lejos; if (lejos) alejar(n); if (simple) simple.visible = lejos; if (lejos) { ocultas.length = 0; g.traverse((m) => { if (m.isMesh && m !== simple && m.visible && !m.userData.sombra && !(n === 2 ? [piloto] : [pint, faro, piloto]).includes(m.material)) { m.visible = false; ocultas.push(m); } }); } else for (const m of ocultas) m.visible = true; };
  return {
    grupo, caja, escudo, alejar, neon: ponerNeon, detalle, montar, armas, danar, pieza: (n) => trozos?.[n - 1].pieza, pintura: pint, piezas: () => [...ruedas.map((r) => r.q), ...Object.values(armas).filter(Boolean)], patea(h, f) { retro[h] = f; cabeceo = f; }, pintar: (c) => pint.color.set(c), punto: (n, out = v3) => { const q = de(n); if (q) q.getWorldPosition(out); else out.copy(grupo.position).setY(grupo.position.y + 0.6); return out; }, camara: de('camara_cabina'), huellas, abierto: !!jinete, primera(b) { if (jinete) jinete.visible = !b; }, boca: de('hueco_frontal')?.scale.x ?? 1,
    // Dónde va la cámara de capó: justo por delante del parabrisas, un palmo sobre la chapa. [altura, hacia delante]
    morro() {
      if (capo) return capo; const G = [grupo, caja].map((o) => [o, o.position.clone(), o.rotation.clone()]); for (const [o] of G) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); } grupo.updateMatrixWorld(true);
      const q = de('camara_cabina')?.position, y0 = q?.y ?? 1, z0 = q?.z ?? 0, ra = new THREE.Raycaster(), ab = new THREE.Vector3(0, -1, 0); capo = [y0, z0 + 0.9];
      for (let z = z0 + 0.3; z < z0 + 2; z += 0.08) { ra.set(v3.set(0, 4, z), ab); const h = ra.intersectObject(g, true).find((i) => i.object.visible)?.point.y; if (h !== undefined && h < y0 - 0.06) { capo = [h + 0.24, z]; break; } }
      for (const [o, p, r] of G) { o.position.copy(p); o.rotation.copy(r); } grupo.updateMatrixWorld(true); return capo;
    },
    faros(b) { faro.emissiveIntensity = b === 2 ? 3.6 /* en el garaje, sin quemar la pintura */ : b ? 7 : 1.6; },
    // a: fracción entre el paso anterior y el actual de la física
    paso(c, t, a, dt) {
      tt += dt; { const k = c.cerca === false ? 0 : Math.min(1, Math.max(0, (Math.abs(c.vel || 0) - 9) / 14)); if (placa) placa.visible = c.cerca !== false; if (!TRAFICO[o.modelo]) for (const m of sombraR) m.visible = c.cerca !== false; for (const m of menudas) m.visible = !c.lejos && !(c.mando && c.cerca === false); detalle(c.lejos); if (!lejos) for (const { d, m } of giros) { d.visible = k > 0.02 || tt < 0.1; m.blendAlpha = k * 0.9; } if (!lejos) for (const { m } of cercanos) m.visible = c.cerca !== false && k < 0.75 && !(c.destruido > 0); }
      if (neon?.on) { neon.suelo.visible = !c.enAire && !roto && !(c.destruido > 0); neon.linea.visible = !lejos && !(c.destruido > 0); }
      const x = mezcla(c.px ?? c.x, c.x, a), y = mezcla(c.py ?? c.y, c.y, a), z = mezcla(c.pz ?? c.z, c.z, a); let dr = c.rumbo - (c.pr ?? c.rumbo); dr = Math.atan2(Math.sin(dr), Math.cos(dr)); const r = (c.pr ?? c.rumbo) + dr * a;
      grupo.position.set(x, y, z);
      // Inclinación de la calzada vista desde el morro
      const rel = r - Math.atan2(t.enS(t.tx, c.s), t.enS(t.tz, c.s)), pe = t.enS(t.pend, c.s), pr = t.enS(t.per, c.s); const ram = (t.altRampa(c.s + 1.2, c.d) - t.altRampa(c.s - 1.2, c.d)) / 2.4;
      const cabO = c.enAire ? lim(-Math.atan2(c.vy, Math.max(Math.abs(c.vel), 8)) * 0.8, -0.35, 0.4) : -Math.atan((pe + ram) * Math.cos(rel) - pr * Math.sin(rel)), alaO = c.enAire ? ala : Math.atan(pr * Math.cos(rel) + pe * Math.sin(rel));
      cab += (cabO - cab) * Math.min(1, dt * (c.enAire ? 3 : 16)); ala += (alaO - ala) * Math.min(1, dt * 14);
      grupo.rotation.set(cab, r, -ala, 'YXZ');
      // Suspensión: el peso se va a los lados, atrás al acelerar y abajo al caer
      const e = c.entrada || {}, gv = (c.velGiro || 0) * (c.vel || 0), inc = st.inclina || (st.flota ? 0.24 : 0), lat = moto && c.destruido > 0 ? 1.35 : inc ? lim(-Math.atan(gv / 26) * 1.1, -inc, inc) : lim(gv * 0.0016, -0.06, 0.06) * (st.rolido || 1), lon = (moto ? 2.2 : 1) * lim((e.acel || 0) * 0.014 - (e.freno || 0) * 0.03 * Math.min(1, Math.abs(c.vel) / 12), -0.04, 0.03) + (moto && c.usaNitro ? 0.13 : 0);
      if (c.caida) { vAlt -= Math.min(c.caida, 14) * 0.09; c.caida = 0; } vAlt += (-alt * 150 - vAlt * 13) * dt; alt = lim(alt + vAlt * dt, -0.1, 0.08);
      caja.rotation.z += (lat - caja.rotation.z) * Math.min(1, dt * 8); cabeceo *= Math.exp(-dt * 9); for (const h in retro) if (armas[h]) { retro[h] *= Math.exp(-dt * 13); armas[h].position.z = -retro[h] * 0.16; } if (roto !== c.destruido > 0) { roto = !roto; for (const r of ruedas) r.q.visible = !roto; for (const h in armas) if (armas[h]) armas[h].visible = !roto; if (simple) simple.visible = lejos && !roto; }
      caja.rotation.x += (-lon - cabeceo * 0.035 - caja.rotation.x) * Math.min(1, dt * 7); caja.position.y = alt + (st.flota ? Math.sin(tt * 2.3) * 0.025 : Math.abs(c.vel) > 5 ? Math.sin(tt * 47) * 0.0025 : 0) + (moto ? Math.abs(Math.sin(caja.rotation.x)) * largo * 0.33 : 0);
      giro += ((e.giro || 0) * 0.42 * (1 - Math.min(0.7, Math.abs(c.vel) / 110)) - giro) * Math.min(1, dt * 12); rod += c.vel * dt;
      const gd = ejeDir.y ? giro * 0.5 : giro; for (const r of ruedas) { r.q.rotation.x = rod / r.radio; if (r.gira) r.q.rotation.y = -gd; } for (const p of cercanos) if (p.gira) p.m.rotation.y = -gd;
      const gm = ejeDir.y ? -gd : lim(giro * 1.6, -0.35, 0.35);
      if (man && !lejos && Math.abs(gm - girado) > 0.001) {
        girado = gm; man.quaternion.copy(man0).multiply(qd.setFromAxisAngle(ejeDir, gm)); man.updateMatrix();
        if (bra) { mB.copy(B0).invert().multiply(man.matrix).multiply(M0).multiply(B0); for (const { p, b } of piel) { for (let i = 0; i < b.count; i++) { const w = THREE.MathUtils.smoothstep((b.getZ(i) - zA) / (zB - zA), 0.3, 0.68); vB.fromBufferAttribute(b, i); const x = vB.x, y = vB.y, z = vB.z; vB.applyMatrix4(mB); p.setXYZ(i, x + (vB.x - x) * w, y + (vB.y - y) * w, z + (vB.z - z) * w); } p.needsUpdate = true; } }
      }
      if (gT) { const q = c.apunta || 0; aT += Math.atan2(Math.sin(q - aT), Math.cos(q - aT)) * Math.min(1, dt * 7); gT.rotation.y = aT; } // la torreta sigue a quien marca la mira
      piloto.emissiveIntensity = (e.freno > 0.1 || e.mano) ? 7 : 2.0; escudo.visible = c.escudo > 0; escudo.material.uniforms.t.value = tt;
      if (c.destruido > 0) { if (!moto) caja.rotation.z += dt * 0.6; pint.color.lerp(new THREE.Color('#080808'), Math.min(1, dt * 6)); } else if (c.quemado) pint.color.set(o.color).multiplyScalar(HOLLIN[tramo]); c.quemado = c.destruido > 0;
    },
    soltar() { grupo.removeFromParent(); if (neon) { neon.suelo.geometry.dispose(); neon.suelo.material.dispose(); neon.linea.material.dispose(); } /* los filos, compartidos por modelo */ for (const { d, m } of giros) { d.geometry.dispose(); m.dispose(); } for (const { m } of cercanos) m.geometry.dispose(); if (placa) { placa.geometry.dispose(); mPlaca.map.dispose(); mPlaca.dispose(); } /* por su nombre: el fantasma cambia los materiales de las mallas */ bra?.traverse((q) => q.geometry?.dispose()); pint.dispose(); faro.dispose(); piloto.dispose(); acento.dispose(); escudo.geometry.dispose(); escudo.material.dispose(); },
  };
}

const cristalEsp = (color) => { const m = new THREE.MeshBasicMaterial({ color }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace(/}\s*$/, 'gl_FragColor.a=0.; }'); }; return m; }; // alfa 0 = lo que se ve en el espejo no se emborrona con la velocidad
export function crearCabina(color) {
  if (!modelos.cabina) return null; const piel = (color, roughness, t) => material('piel', { color, roughness }, { uPiel: { value: t } }), guante = piel('#cdbb9b', 0.6, 0), tela = piel('#1f3346', 0.8, 2); const g = vestir(modelos.cabina.clone(true), { pintura: material('coche', { color, roughness: 0.34, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.05 }), interior: material('coche', { color: '#4a3b38', roughness: 0.7 }), guante, tela, parche: piel('#c8501c', 0.55, 1), cuero: material('coche', { color: '#5a443e', roughness: 0.55 }), acento: emis('#e2552c', 0.5), faro: emis('#fff', 1), piloto: emis('#f22', 1) }), de = (n) => g.getObjectByName(n);
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  const vol = de('volante'), rpm = de('aguja_rpm'), vel = de('aguja_vel'), esp = de('espejo'), z0 = vol?.rotation.z || 0, q0 = vol?.quaternion.clone(), qz = new THREE.Quaternion(), ez = new THREE.Vector3(0, 0, 1); let a = 0;
  const r0 = rpm?.quaternion.clone(), v0 = vel?.quaternion.clone();
  // Las manos siguen el aro hasta media vuelta; el brazo pivota en el codo y el resto del giro resbala entre los guantes
  const manos = ['mano_i', 'mano_d'].map(de).filter(Boolean).map((m) => {
    const p = new THREE.Vector3(), codo = new THREE.Vector3(), v = new THREE.Vector3(); let n = 0, lejos = 0;
    m.traverse((o) => { if (o.isMesh && o.material === guante) { const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) { p.add(v.fromBufferAttribute(q, i)); n++; } } }); p.divideScalar(n || 1);
    m.traverse((o) => { if (o.isMesh && o.material === tela) { const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const d = v.fromBufferAttribute(q, i).distanceTo(p); if (d > lejos) { lejos = d; codo.copy(v); } } } });
    return { m, p, codo, d0: p.clone().sub(codo).normalize() };
  }), P = new THREE.Vector3(), Q = new THREE.Vector3(), qi = new THREE.Quaternion();
  // Espejo lateral: enseña la parte izquierda de la misma imagen del retrovisor, sin dibujar la escena otra vez
  let mLat = null; de('exterior')?.traverse((o) => { if (o.isMesh && o.material === M('cromo')) { mLat = o.material = cristalEsp('#dfe6ea'); const q = o.geometry = o.geometry.clone(), p = q.attributes.position, c = (q.computeBoundingBox(), q.boundingBox), uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = (c.max.x - p.getX(i)) / (c.max.x - c.min.x) * 0.5; uv[i * 2 + 1] = (c.max.y - p.getY(i)) / (c.max.y - c.min.y); } q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); } });
  let mEsp = null; esp?.traverse((o) => { if (o.isMesh) { mEsp = o.material = cristalEsp('#fff'); } });
  return { grupo: g, espejo: (t) => { if (mEsp && mEsp.map !== t) { t.repeat.set(-1, -1); t.offset.set(1, 1); /* la cámara de atrás lo ve girado: así lo de la derecha queda a la derecha y derecho */ mEsp.map = t; mEsp.needsUpdate = true; if (mLat) { mLat.map = t; mLat.needsUpdate = true; } } },
    paso(giro, fr, fv, dt) { a += (giro * 1.35 - a) * Math.min(1, dt * 9); if (vol) vol.quaternion.copy(q0).multiply(qz.setFromAxisAngle(ez, a)); for (const h of manos) { // en el espacio del volante ya girado: se deshace el giro que la mano no acompaña
        P.copy(h.p).applyAxisAngle(ez, lim(a, -0.42, 0.42)); h.m.quaternion.setFromUnitVectors(h.d0, Q.copy(P).sub(h.codo).normalize()); h.m.position.copy(P).sub(Q.copy(h.p).applyQuaternion(h.m.quaternion));
        qi.setFromAxisAngle(ez, -a); h.m.position.applyQuaternion(qi); h.m.quaternion.premultiply(qi); }
      if (rpm) rpm.quaternion.copy(r0).multiply(qz.setFromAxisAngle(ez, (fr * 0.88 * 250 - 125) * Math.PI / 180)); if (vel) vel.quaternion.copy(v0).multiply(qz.setFromAxisAngle(ez, (lim(fv, 0, 1) * 250 - 125) * Math.PI / 180)); } };
}
// Coches aparcados: el mismo modelo repetido en un solo dibujo por malla. L: [{ x, y, z, ry, n (modelo), c (color) }]
const APARCA = ['turismo', 'turismo', 'furgoneta'];
export function crearAparcados(L, detalle = true, quemado = null) { // sin detalle: un solo modelo y sin sombra
  const g = new THREE.Group(), m4 = new THREE.Matrix4();
  for (const k of new Set(detalle ? APARCA : ['turismo'])) {
    const l = L.filter((o) => !detalle || APARCA[o.n % 3] === k); if (!l.length || !modelos[k]) continue; const v = crearVista({ modelo: k, color: '#ffffff', stats: {}, huecos: {} }), CO = TRAFICO[k]; v.grupo.updateMatrixWorld(true);
    // Todo lo del mismo material, en una sola malla: son decenas de coches quietos
    const juntas = new Map(); v.grupo.traverse((o) => { if (!o.isMesh || o === v.escudo || o.userData.sombra || !o.visible) return; const ge = o.geometry.clone().applyMatrix4(o.matrixWorld), k2 = o.material.uuid + !!ge.index + Object.keys(ge.attributes).sort(); (juntas.get(k2) || juntas.set(k2, { mat: o.material, L: [] }).get(k2)).L.push(ge); });
    const zonas = new Map(); for (const p of l) { const z = Math.floor(p.x / 220) + '_' + Math.floor(p.z / 220); (zonas.get(z) || zonas.set(z, []).get(z)).push(p); } // por zonas: los del otro lado del circuito no se dibujan
    for (const { mat, L: ges } of juntas.values()) { const ge = ges.length > 1 ? mergeGeometries(ges) : ges[0]; for (const l of zonas.values()) { const m = new THREE.InstancedMesh(ge, quemado || mat, l.length), co = new THREE.Color(); l.forEach((p, i) => { m.setMatrixAt(i, m4.makeRotationY(p.ry).setPosition(p.x, p.y, p.z)); if (!quemado && mat === v.pintura) m.setColorAt(i, co.set(CO[p.c % CO.length])); }); m.castShadow = detalle && mat === v.pintura; m.receiveShadow = true; m.computeBoundingSphere(); m.userData.comun = !quemado; m.userData.lejos = 330; g.add(m); } } // comun: el material es del coche, no se suelta con el mundo
  }
  return g;
}

export function crearProyectil(n) { const a = modelos.armas?.getObjectByName(n); return a ? vestir(a.clone(true), { acento: emis('#ff7a2c', 4) }) : null; }
export function crearArma(id) { const a = modelos.armas?.getObjectByName('arma_' + id); return a ? vestir(a.clone(true), { acento: emis('#55f2ff', 2.2) }) : null; } // suelta, para la pared del garaje
