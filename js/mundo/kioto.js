// kioto.js — «Kioto en Flor»: cerezos a los dos lados, torii sobre la vía, pagoda, templos, puente rojo, bambú y casas de madera.
// Todo procedural y quieto (los pétalos caen con la lluvia del tema). Aquí van el tema, las piezas repetidas y el reparto.
import * as THREE from 'three';
import { material } from './materiales.js';
import * as G from './geometria.js';
import { crearAzar, fbm, suave } from '../nucleo/util.js';

// Tramos de la vuelta (parte de la vuelta)
const TORII = [0.15, 0.23], PUENTE = [0.26, 0.335], BAMBU = [0.52, 0.63], CALLE = [0.66, 0.76];
const FILOSOFO = [0.018, 0.125], GLICINAS = [0.352, 0.405], ORO = 0.765;
const ESTANQUE = { x: 75, z: 318, r: 30 }; // el del pabellón dorado
const distEst = (x, z) => Math.hypot(x - ESTANQUE.x, z - ESTANQUE.z);
const RIO = { x: -185, z0: -640, z1: -175, ancho: 46 }; // el río cruza bajo el puente (coordenadas del mundo)
const distRio = (x, z) => Math.hypot(x - RIO.x, z - Math.max(RIO.z0, Math.min(RIO.z1, z)));
const dentro = (f, [a, b], m = 0) => f > a - m && f < b + m;

const DIA = {
  puerta: 'sillar', nublado: 0.4, celda: 300,
  sol: { dir: [0.62, 0.34, 0.5], color: '#ffd4a0', fuerza: 4.4 }, ambiente: 1.2, faros: 0, relleno: '#8a7480',
  cielo: { cenit: '#4f86c8', medio: '#a9c6e8', horizonte: '#ffdcc8', nube: '#c9a9c0', nubes: 0.4, nubeSol: 1.9, sombraNube: 0.25, sol: 1.2, suelo: '#8a8468' },
  niebla: { color: '#e8c8d4', sol: '#ffd8a8', dens: 0.00045, base: 0, caida: 0.012, max: 0.72, aire: 0.5 }, rayos: 0.3, haz: [0.6, 0.5],
  grado: { exposicion: 0.98, contraste: 0.5, saturacion: 1.22, vineta: 0.42, umbral: 1.7, resplandor: 0.18, sombras: '#e6e2f6', luces: '#fff0e0' }, onda: [0, 0],
  via: { base: '#77706e', linea: '#fbf4ec', cob: '#b59a86', par: [0, 0.28, 0.1, 1], tipo: 0 }, lluvia: { tipo: 'petalo', n: 2200 }, luzTunel: '#ffb56a', acento: '#ff8fb8', viaducto: true,
  agua: { nivel: 0, hondo: '#1d4a52', claro: '#5fa59a' }, caustica: 0.4, espejo: 'agua', polvo: '#8a7478', isleta: ['#8f8a80', 'piedra'],
  suelo: { capas: [3, 4, 8], piso: '#6f8f3c', roca: '#8d8270', alto: '#5f8038', extra: '#a2a060', par: [0.76, 150, 0, 0.8] },
  flor: 0.12,
};
const alt = (e, l, yr, x, z) => {
  let y = yr - 0.9 + suave(10, 90, e) * (fbm(x * 0.012 + 4, z * 0.012, 3) - 0.42) * 14 + suave(120, 380, e) * 46 * fbm(x * 0.0042, z * 0.0042 + 9, 3);
  const q = distEst(x, z); if (q < ESTANQUE.r + 9) y += (-2.5 - y) * suave(ESTANQUE.r + 9, ESTANQUE.r - 2, q);
  const r = distRio(x, z); if (r < RIO.ancho + 22) y += (-7 - y) * suave(RIO.ancho + 22, RIO.ancho - 8, r);
  return y;
};
DIA.alt = alt; DIA.vestir = (k) => k.kioto();
// La misma ciudad ya de noche (hanami nocturno): la segunda vuelta
const NOCHE = { ...DIA, nublado: 0.2, como: 'kioto',
  sol: { dir: [-0.45, 0.5, 0.4], color: '#9fb0ff', fuerza: 1.1 }, ambiente: 1.25, faros: 1, relleno: '#53426a', lamp: [28, 6.5, 8, 6, '#ffb070'],
  cielo: { cenit: '#070b26', medio: '#1c1c4e', horizonte: '#5a3566', nube: '#221c40', nubes: 0.3, nubeSol: 0.2, estrellas: 0.8, sol: 0.45, disco: 0.9993, suelo: '#0a0812' },
  entorno: [['#ffb070', 3, 0.5, 8, 30, 6], ['#ff8fc0', 2.2, 2.6, 14, 30, 8], ['#8fa8ff', 2, 4.4, 26, 26, 10]],
  niebla: { color: '#2e2148', sol: '#6a58b0', dens: 0.0012, base: 4, caida: 0.012, max: 0.84 }, rayos: 0,
  grado: { exposicion: 1.34, contraste: 0.34, saturacion: 1.1, vineta: 0.48, umbral: 1.25, resplandor: 0.4, sombras: '#dcdcff', luces: '#fff0e4' },
  via: { ...DIA.via, base: '#5a5662' }, polvo: '#8a6a9a', agua: { nivel: 0, hondo: '#070b1c', claro: '#1d2c4a' }, flor: 0.55,
};
export const TEMAS_KIOTO = { kioto: DIA, kiotoNoche: NOCHE };

// ── Texturas y geometría de ayuda ──
export const lienzo = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const flor = (x, px, py, r, giro, color) => { x.fillStyle = color; for (let i = 0; i < 5; i++) { const a = giro + i * 1.2566; x.beginPath(); x.ellipse(px + Math.cos(a) * r * 0.55, py + Math.sin(a) * r * 0.55, r * 0.55, r * 0.4, a, 0, 6.2832); x.fill(); } x.fillStyle = '#d8507c'; x.beginPath(); x.arc(px, py, r * 0.2, 0, 6.2832); x.fill(); };
// Un ramillete: muchas flores de cinco pétalos apretadas, con huecos en el borde
const texturaFlores = () => lienzo(256, (x) => { const R = crearAzar(21), T = ['#e9789f', '#ffb3cd', '#ffd9e6', '#fff4f8', '#d86590', '#ffc6da']; for (let i = 0; i < 260; i++) { const a = R() * 6.28, d = Math.pow(R(), 0.6) * 112; flor(x, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 8 + R() * 10, R() * 6, T[Math.floor(R() * T.length)]); } });
const texturaPetalos = () => lienzo(256, (x) => { const R = crearAzar(9), T = ['#ffc3d8', '#ffe1ec', '#f79ebd', '#fff0f5']; for (let i = 0; i < 620; i++) { const a = R() * 6.28, d = Math.pow(R(), 0.8) * 122; x.fillStyle = T[i % 4]; x.beginPath(); x.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 4.6, 2.6, R() * 6, 0, 6.2832); x.fill(); } });
const texturaTablas = () => { const t = lienzo(256, (x) => { const R = crearAzar(3); for (let i = 0; i < 16; i++) { const v = 170 + R() * 50; x.fillStyle = `rgb(${v},${v * 0.74},${v * 0.6})`; x.fillRect(0, i * 16, 256, 16); x.fillStyle = 'rgba(60,30,20,.75)'; x.fillRect(0, i * 16, 256, 2); x.fillRect(R() * 256, i * 16, 2, 16); for (let j = 0; j < 14; j++) { x.fillStyle = 'rgba(90,50,30,.22)'; x.fillRect(R() * 256, i * 16 + 3 + R() * 11, 20 + R() * 40, 1); } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1.5); return t; };
// Sillares a junta partida; la uv de extruir va en metros (a lo largo, a lo alto)
const texturaSillares = () => { const t = lienzo(256, (x) => { const R = crearAzar(13); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const v = 105 + R() * 65, px = i * 64 + (j % 2) * 32; x.fillStyle = `rgb(${v + 8},${v},${v * 0.9})`; x.fillRect(px, j * 32, 64, 32); x.fillStyle = 'rgba(40,30,28,.8)'; x.fillRect(px, j * 32, 64, 3); x.fillRect(px, j * 32, 3, 32); for (let q = 0; q < 24; q++) { x.fillStyle = `rgba(${R() < 0.5 ? '40,45,30' : '230,220,210'},.14)`; x.fillRect(px + R() * 62, j * 32 + R() * 30, 2 + R() * 5, 2 + R() * 3); } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 5.6, 1 / 3.6); return t; };
// Reflejo alargado de los faroles: más fuerte en el centro de la cinta y a trazos
const reflejo = (color, alfa) => { const map = lienzo(128, (x) => { const R = crearAzar(11); for (let i = 0; i < 260; i++) { const px = 12 + R() * 104, k = 1 - Math.abs(px - 64) / 56; x.fillStyle = `rgba(255,255,255,${0.55 * k * R()})`; x.fillRect(px, R() * 128, 3 + R() * 9, 10 + R() * 46); } }); map.wrapT = THREE.RepeatWrapping; return new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity: alfa, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); };
// Racimos de glicina: hebras de florecitas que se estrechan hacia abajo, con hojas verde lima arriba
const texturaGlicina = () => lienzo(256, (x) => { const R = crearAzar(31); for (let i = 0; i < 90; i++) { x.fillStyle = `hsl(${70 + R() * 30} 60% ${45 + R() * 25}%)`; x.beginPath(); x.ellipse(R() * 256, R() * 34, 12, 5, R() * 6, 0, 6.2832); x.fill(); } for (let h = 0; h < 7; h++) { const cx = 20 + h * 36 + (R() - 0.5) * 16, l = 150 + R() * 100; for (let y = 8; y < l; y += 4) { const k = 1 - y / l, an = 3 + 19 * k; for (let j = 0; j < 3; j++) { x.fillStyle = `hsl(${262 + R() * 26} ${55 + R() * 30}% ${48 + R() * 32 + (1 - k) * 8}%)`; x.beginPath(); x.arc(cx + (R() - 0.5) * an * 2, y + R() * 5, 2.5 + 3.5 * k, 0, 6.2832); x.fill(); } } } });
export const caja = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z).toNonIndexed();
export const cil = (r0, r1, h, x = 0, y = 0, z = 0, seg = 10) => new THREE.CylinderGeometry(r1, r0, h, seg, 1).translate(x, y + h / 2, z).toNonIndexed();
const Y = new THREE.Vector3(0, 1, 0);
// Rama de `a` a `b`
const rama = (a, b, r0, r1) => { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 6, 2).translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())).translate(a.x, a.y, a.z); return g.toNonIndexed(); };
// Cerezo: una nube ancha de ramilletes en varios cúmulos (no una bola) sobre ramas abiertas
const CUMULOS = [[0, 6.6, 0, 2.3], [3.1, 5.3, 0.6, 1.9], [-3, 5.5, -0.4, 2], [0.4, 5.1, 3, 1.8], [-0.5, 5.4, -3.1, 1.8], [2, 6.4, -2, 1.6], [-2.1, 6.2, 2, 1.6], [4.4, 3.9, -1.2, 1.35], [-4.2, 4, 1.4, 1.35], [1.6, 3.8, 2.8, 1.2], [-1.4, 3.9, -2.6, 1.2]];
const copaCerezo = (fino) => G.copa((az, f) => { const [cx, cy, cz, r] = CUMULOS[Math.floor(f * CUMULOS.length) % CUMULOS.length], u = az() * 6.283, w = az() * 2 - 1, q = r * Math.cbrt(0.3 + az() * 0.7), k = Math.sqrt(1 - w * w); return { x: cx + Math.cos(u) * k * q, y: cy + w * q * 0.66, z: cz + Math.sin(u) * k * q, cy: 4 }; }, fino ? 176 : 72, fino ? 0.84 : 1.12, 17);
const troncoCerezo = () => { const V = (x, y, z) => new THREE.Vector3(x, y, z), base = V(0, -0.4, 0), h = V(0.25, 2.3, 0.1), g = [rama(base, h, 0.52, 0.32)];
  for (const [x, y, z] of CUMULOS) { const m = V(h.x + (x - h.x) * 0.45, h.y + (y - h.y) * 0.72, h.z + (z - h.z) * 0.45); g.push(rama(h, m, 0.24, 0.13), rama(m, V(x, y, z), 0.13, 0.03)); } return G.mergeGeometries(g); };

// Tejado curvo japonés de planta rectangular: faldones cóncavos y esquinas que se levantan
export function tejado(wx, wz, h, alero = 1) {
  const g = new THREE.PlaneGeometry(wx * 2, wz * 2, 18, 14).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), u = Math.max(Math.max(0, Math.abs(x) - Math.max(0, wx - wz)) / Math.min(wx, wz), Math.abs(z) / wz); p.setY(i, h * Math.pow(Math.max(0, 1 - u), 1.7) + alero * Math.pow(Math.abs(x * z) / (wx * wz), 3)); }
  g.computeVertexNormals(); return g.toNonIndexed();
}

export function piezasKioto(detalle, p) {
  const piedra = () => material('muro', { color: '#aaa49a', roughness: 0.95 }, { uCapa: { value: new THREE.Vector3(1, 0.4, 0.8) } });
  const flores = () => { const map = texturaFlores(); return material('follaje', { map, alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.85, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: p.flor ?? 0.2 }); };
  return {
    sakura: () => [{ geo: copaCerezo(detalle), ralo: 1, mat: flores(), lejos: 2600 }, { geo: troncoCerezo(), mat: material('muro', { color: '#503230', roughness: 0.95 }), tinte: 0, lejos: 420 }],
    // Cañizo de bambú: siete cañas con sus nudos y penachos arriba
    bambu: () => { const az = crearAzar(5), c = [], h = []; for (let i = 0; i < 7; i++) { const x = (az() - 0.5) * 2.4, z = (az() - 0.5) * 2.4, l = 10 + az() * 6, caña = new THREE.CylinderGeometry(0.07, 0.12, l, 6, 1, true).translate(0, l / 2, 0).rotateZ((az() - 0.5) * 0.1).rotateX((az() - 0.5) * 0.1).translate(x, -0.3, z); c.push(caña.toNonIndexed()); for (let y = 1.2; y < l * 0.8; y += 1.5) c.push(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 6, 1, true).translate(x, y, z).toNonIndexed()); h.push([x, l, z]); }
      const hojas = G.copa((q, f) => { const [x, l, z] = h[Math.floor(f * 7) % 7], u = q(); return { x: x + (q() - 0.5) * 1.6, y: l * (0.55 + u * 0.48), z: z + (q() - 0.5) * 1.6, cy: l * 0.6 }; }, 63, 0.75, 23);
      return [{ geo: G.mergeGeometries(c), mat: material('muro', { color: '#8fb050', roughness: 0.45 }), tinte: 0, lejos: 900 }, { geo: hojas, ralo: 1, mat: material('follaje', { map: G.texturaHojas('alga'), alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.8 }), lejos: 900 }]; },
    // Farol de piedra
    toro: () => [{ geo: G.mergeGeometries([cil(0.55, 0.5, 0.25, 0, 0, 0, 6), cil(0.2, 0.17, 1.1, 0, 0.25, 0, 8), cil(0.35, 0.55, 0.22, 0, 1.35, 0, 6), ...[[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].map(([x, z]) => caja(0.09, 0.5, 0.09, x, 1.57, z)), cil(0.75, 0.12, 0.45, 0, 2.07, 0, 6), cil(0.14, 0.02, 0.28, 0, 2.52, 0, 6)]), mat: piedra(), tinte: 0, lejos: 260 }, { geo: caja(0.5, 0.46, 0.5, 0, 1.58, 0), mat: p.emisivo('#ffb45e', p.como ? 5 : 2.4), tinte: 0, sinSombra: 1, lejos: 260 }],
    // Poste con travesaño y tres farolillos de papel
    chochin: () => { const L = [-0.9, 0, 0.9].map((z) => new THREE.SphereGeometry(0.34, 10, 8).scale(1, 1.25, 1).translate(0, 3.2, z).toNonIndexed()), t = [caja(0.14, 4, 0.14, 0, 0, -1.45), caja(0.14, 4, 0.14, 0, 0, 1.45), caja(0.12, 0.12, 3.2, 0, 3.75, 0)]; for (const z of [-0.9, 0, 0.9]) t.push(cil(0.17, 0.17, 0.09, 0, 3.6, z), cil(0.17, 0.17, 0.09, 0, 2.71, z));
      return [{ geo: G.mergeGeometries(t), mat: material('muro', { color: '#2a1c18', roughness: 0.7 }), tinte: 0, lejos: 300 }, { geo: G.mergeGeometries(L), mat: p.emisivo('#ffffff', p.como ? 3 : 1.5), sinSombra: 1, lejos: 420 }]; },
    // Casa de madera: celosía abajo con luz dentro, ventanas arriba y tejado de teja
    machiya: () => { const osc = [caja(6, 5.4, 7, 0, 0, 0)], luz = [], mad = []; for (let i = 0; i <= 22; i++) mad.push(caja(0.09, 2.3, 0.09, 3.06, 0.25, -3.1 + i * 0.282)); for (const y of [0.25, 2.5, 2.9, 5.1]) mad.push(caja(0.16, 0.16, 7.1, 3.06, y, 0)); for (const z of [-3.5, 0, 3.5]) mad.push(caja(0.22, 5.4, 0.22, 3.05, 0, z));
      luz.push(caja(0.04, 2.1, 6.2, 3.01, 0.35, 0), caja(0.04, 1.3, 2.4, 3.01, 3.5, -1.7), caja(0.04, 1.3, 2.4, 3.01, 3.5, 1.7));
      return [{ geo: G.mergeGeometries(osc), mat: material('muro', { color: '#c8a888', roughness: 0.9 }, { uCapa: { value: new THREE.Vector3(2, 0.3, 0.7) } }), lejos: 800 }, { geo: G.mergeGeometries(mad), mat: material('muro', { color: '#3c241c', roughness: 0.8 }), tinte: 0, lejos: 300 }, { geo: G.mergeGeometries(luz), mat: p.emisivo('#ffbc70', p.como ? 2.4 : 0.9), tinte: 0, sinSombra: 1, lejos: 800 }, { geo: G.mergeGeometries([tejado(4.3, 4.2, 2.1, 0.5).translate(0.2, 5.4, 0), tejado(1.2, 4, 0.55, 0.15).translate(3.4, 2.75, 0)]), mat: material('muro', { color: '#4a5262', roughness: 0.6, metalness: 0.15, side: THREE.DoubleSide }), tinte: 0, lejos: 800 }]; },
    // Racimos colgantes: dos tarjetas en cruz que cuelgan del punto donde se ponen
    glicina: () => { const map = texturaGlicina(), g = [0, 1.57].map((a) => new THREE.PlaneGeometry(2.5, 4.4).translate(0, -2.2, 0).rotateY(a)); return [{ geo: G.mergeGeometries(g), mat: material('follaje', { map, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.8, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: p.como ? 0.5 : 0.22 }), sinSombra: 1, lejos: 700 }]; },
    // Rama de cerezo que cae por el muro hacia el agua
    colgante: () => [{ geo: G.copa((az, f) => ({ x: -f * 1.5 - az() * 0.5, y: 0.4 - f * f * 3.4, z: (az() - 0.5) * 1.8 * (1 - f * 0.5), cy: -1, k: 1.15 - f * 0.6 }), 22, 0.55, 41), mat: flores(), lejos: 400 }],
    lirio: () => { const g = [], az = crearAzar(8); for (let i = 0; i < 6; i++) { const x = (az() - 0.5) * 1.3, z = (az() - 0.5) * 1.3, h = 0.5 + az() * 0.35; g.push(new THREE.CylinderGeometry(0.015, 0.015, h, 3, 1, true).translate(x, h / 2, z)); for (let j = 0; j < 7; j++) g.push(new THREE.ConeGeometry(0.03, 0.34, 3, 1, true).translate(0, 0.17, 0).rotateZ(0.8 + az() * 0.6).rotateY(j * 0.9).translate(x, h, z)); } return [{ geo: G.mergeGeometries(g), mat: material('muro', { color: '#ffffff', roughness: 0.7, emissive: '#500008', emissiveIntensity: 0.6, side: THREE.DoubleSide }), sinSombra: 1, lejos: 160 }]; },
    foco: () => [{ geo: new THREE.SphereGeometry(0.22, 8, 5, 0, 6.2832, 0, 1.5708).toNonIndexed(), mat: p.emisivo('#ffb8d0', 6), tinte: 0, sinSombra: 1, lejos: 300 }],
    petalos: () => [{ geo: new THREE.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2), mat: material('muro', { map: texturaPetalos(), alphaTest: 0.4, alphaToCoverage: true, roughness: 0.9, emissive: '#ff9ab8', emissiveIntensity: (p.flor ?? 0.2) * 0.3, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), tinte: 0, sinSombra: 1, lejos: 150 }],
  };
}

// k: las herramientas del mundo (mundo.js); o: { nuevo, unir, emisivo, detalle, p }
export function vestirKioto(k, { nuevo, unir, emisivo, detalle, p }) {
  const { t, az } = k, L = t.largo, noche = !!p.como, T = detalle ? 90 : 400, m4 = new THREE.Matrix4(), ocupado = [];
  const TINTES = ['#ffffff', '#ffd2e2', '#fff2f6', '#f8a8c6', '#ffe9f0'], un = (l) => l[Math.floor(az() * l.length)];
  const libre = (x, z, r) => k.libre(x, z, r) && distRio(x, z) > RIO.ancho + r * 0.3 && distEst(x, z) > ESTANQUE.r + r * 0.3 && !ocupado.some((q) => Math.hypot(x - q[0], z - q[1]) < r + q[2]);
  const punto = (s, d) => t.punto(s, d, {});
  const MAT = {
    Rojo: () => material('muro', { color: '#cf3a22', roughness: 0.55, emissive: '#ff3a18', emissiveIntensity: noche ? 0.2 : 0.05 }), Negro: () => material('muro', { color: '#1c1a20', roughness: 0.5 }),
    Blanco: () => material('muro', { color: '#efe4d0', roughness: 0.8 }, { uCapa: { value: new THREE.Vector3(2, 0.3, 0.6) } }), Teja: () => material('muro', { color: '#465066', roughness: 0.55, metalness: 0.2, side: THREE.DoubleSide }),
    Piedra: () => material('muro', { color: '#a39c90', roughness: 0.95 }, { uCapa: { value: new THREE.Vector3(1, 0.24, 1) } }), Oro: () => material('muro', { color: '#ffc648', roughness: 0.28, metalness: 0.8, emissive: '#c88a10', emissiveIntensity: noche ? 0.5 : 0.22 }),
    Sillar: () => material('muro', { color: noche ? '#c8a8a0' : '#e8dccc', map: texturaSillares(), roughness: 0.9 }),
    Madera: () => material('muro', { color: '#6e4630', roughness: 0.8 }), Agua: () => material('muro', { color: noche ? '#101a30' : '#2f6670', roughness: 0.06, metalness: 0.5 }),
    luzShoji: () => emisivo('#ffc27a', noche ? 2.6 : 1.1),
  };
  // Cinta pegada a la calzada entre d0 y d1: tablas del puente o reflejos en el suelo mojado
  const CINTA = { tablas: () => material('muro', { map: texturaTablas(), roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), reflR: () => reflejo('#ff4a22', noche ? 0.75 : 0.34), reflA: () => reflejo('#4a7cff', noche ? 0.4 : 0.2) };
  const cinta = (a, b, d0, d1, mat) => { for (let u = a; u < b; u += T) { const v = Math.min(b, u + T), n = Math.ceil((v - u) / 4), pos = [], uv = [], ix = [];
    for (let i = 0; i <= n; i++) { const s = u + (v - u) * i / n; for (let j = 0; j <= 6; j++) { const p = punto(s, d0 + (d1 - d0) * j / 6); pos.push(p.x, p.y + 0.03, p.z); uv.push(j / 6, s / 9); if (i && j) { const q = (i - 1) * 7 + j - 1, w = q + 7; ix.push(q, q + 1, w, w, q + 1, w + 1); } } }
    const g = G.malla(pos, ix, { uv: [uv, 2] }); if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); } if (mat === 'tablas') unir('jpTablas' + u, CINTA[mat], g); else unir('luzJp' + mat + u, CINTA[mat], g); } };
  // Las obras se juntan por material y por sector de la vuelta: así se descarta lo que queda detrás
  const pon = (mat, g, sec) => unir((mat === 'luzShoji' ? 'luzJp' : 'jp' + mat) + sec, MAT[mat], g);
  const obra = (sec, x, y, z, ry) => { m4.makeRotationY(ry).setPosition(x, y, z); const M = m4.clone(); return (mat, g) => pon(mat, g.applyMatrix4(M), sec); };

  // Bordes: murete blanco con albardilla de teja; en el puente, barandilla roja
  const enPuente = (s) => dentro(s / L, PUENTE);
  for (const l of [-1, 1]) {
    k.muro([[0, -1.2], [0, 0.5], [0.34, 0.5], [0.34, -3]], l, 'claro', { alto: (s) => enPuente(s) ? 0.5 : dentro(s / L, FILOSOFO) || dentro(s / L, GLICINAS) ? 0.2 : 1 });
    for (let a = 0, P = detalle ? 300 : 900; a < L; a += P) { const b = Math.min(L, a + P); if (t.enTunel(a) && t.enTunel(b - 1)) continue; const x0 = Math.max(a, PUENTE[0] * L), x1 = Math.min(b, PUENTE[1] * L);
      let tramos = x0 < x1 ? [[a, x0], [x1, b]] : [[a, b]]; for (const [c, d] of [FILOSOFO, GLICINAS]) tramos = tramos.flatMap(([u, v]) => { const i = Math.max(u, c * L), j = Math.min(v, d * L); return i < j ? [[u, i], [j, v]] : [[u, v]]; });
      for (const [u, v] of tramos) if (v - u > 2) pon('Teja', G.extruir(t, [[-0.06, 0.5], [0.17, 0.68], [0.42, 0.5]], l, { a: u, b: v }), a);
    }
    const a = PUENTE[0] * L, b = PUENTE[1] * L;
    for (const [y, h] of [[1.05, 0.22], [0.62, 0.12]]) pon('Rojo', G.extruir(t, [[-0.02, y], [-0.02, y + h], [0.24, y + h], [0.24, y]], l, { a, b }), 'P');
    pon('Rojo', G.extruir(t, [[0.36, 0.2], [0.55, 0.2], [0.55, -1.1], [-2.5, -1.4]], l, { a, b }), 'P');
    for (let s = a, i = 0; s <= b; s += 3.6, i++) { const q = punto(s, l * (t.borde + 0.12)), o = obra('P', q.x, q.y, q.z, q.rumbo); o('Rojo', caja(0.26, 1.35, 0.26)); if (i % 4 === 0) { o('Negro', cil(0.22, 0.22, 0.14, 0, 1.35, 0)); o('Oro', new THREE.SphereGeometry(0.23, 10, 8).translate(0, 1.66, 0).toNonIndexed()); } }
  }
  // Pilas y arcos del puente
  { const w = t.borde + 0.3; let ant = null; for (let s = PUENTE[0] * L; s < PUENTE[1] * L; s += 26) { const q = punto(s, 0); if (distRio(q.x, q.z) > RIO.ancho + 14) { ant = null; continue; }
      for (const l of [-1, 1]) { const c = punto(s, l * (w - 1.6)); pon('Rojo', cil(0.75, 0.6, c.y + 7.5, c.x, -8, c.z), 'P'); if (ant) { const a = punto(s - 26, l * (w - 1.6)), curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a.x, a.y - 7, a.z), new THREE.Vector3((a.x + c.x) / 2, (a.y + c.y) / 2 + 3.6, (a.z + c.z) / 2), new THREE.Vector3(c.x, c.y - 7, c.z)); pon('Rojo', new THREE.TubeGeometry(curva, 14, 0.4, 6).toNonIndexed(), 'P'); } }
      { const o = obra('P', q.x, q.y - 2.2, q.z, q.rumbo); o('Rojo', caja(w * 2, 0.8, 1.2)); } ant = q; } }
  // Puente de tambor, muy curvo, sobre el río y a la vista desde la vía
  { const x0 = RIO.x - RIO.ancho - 8, x1 = RIO.x + RIO.ancho + 8, q = punto(0.295 * L, 0), z = q.z + 52, o = obra('T', (x0 + x1) / 2, 0, z, 0), R = (x1 - x0) / 2, H = 15, y = (x) => 0.6 + H * (1 - (x / R) ** 2);
    for (let i = 0; i < 36; i++) { const a = -R + i * R / 18, b = a + R / 18, m = (a + b) / 2, inc = Math.atan2(y(b) - y(a), b - a), l = Math.hypot(b - a, y(b) - y(a)) + 0.15, tabla = (h, ancho, dy, z2) => new THREE.BoxGeometry(l, h, ancho).rotateZ(inc).translate(m, y(m) + dy, z2).toNonIndexed();
      o('Rojo', tabla(0.55, 7, 0, 0)); for (const z2 of [-3.4, 3.4]) { o('Rojo', tabla(0.22, 0.22, 1.5, z2)); if (i % 3 === 0) { o('Rojo', caja(0.3, 1.9, 0.3, m, y(m), z2)); o('Oro', new THREE.SphereGeometry(0.28, 8, 6).translate(m, y(m) + 2.05, z2).toNonIndexed()); } } }
    for (const x of [-R * 0.55, 0, R * 0.55]) for (const z2 of [-2.6, 2.6]) o('Rojo', cil(0.6, 0.5, y(x) + 7, x, -7, z2)); }

  // Torii: dos pilares, travesaño y dintel curvo con su remate negro
  const torii = (s, esc = 1) => {
    const q = punto(s, 0), w = (t.borde + 0.85) * t.ancha(s) * esc, H = 8.2 * esc, o = obra(Math.floor(s / (detalle ? 260 : 900)) + 't', q.x, q.y, q.z, q.rumbo), r = 0.36 * esc;
    for (const l of [-1, 1]) { o('Rojo', cil(r * 1.15, r, H + 1.2, l * w, -1.2, 0, 12)); o('Negro', cil(r * 1.55, r * 1.45, 0.75 * esc, l * w, 0, 0, 12)); }
    o('Rojo', caja(w * 2 + 1.5 * esc, 0.45 * esc, 0.32 * esc, 0, H - 1.55 * esc, 0));
    for (const [mat, y, h, f, mas] of [['Rojo', H - 0.1, 0.55, 0.62, 1.7], ['Negro', H + 0.45 * esc, 0.34, 0.85, 2.1]]) { const g = new THREE.BoxGeometry((w + mas * esc) * 2, h * esc, f * esc, 20, 1, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) + 1.25 * esc * Math.pow(Math.abs(a.getX(i)) / (w + 2 * esc), 3.2)); g.computeVertexNormals(); o(mat, g.translate(0, y + h * esc / 2, 0).toNonIndexed()); }
    o('Negro', caja(1.1 * esc, 1.1 * esc, 0.42 * esc, 0, H - 1.15 * esc, 0));
  };
  for (let s = TORII[0] * L; s < TORII[1] * L; s += detalle ? 2.7 : 3.8) torii(s);
  // Zorros de piedra a la entrada, sobre su peana y con babero rojo
  for (const l of [-1, 1]) { const q = punto(TORII[0] * L - 7, l * (t.borde + 2.6)), o = obra('z', q.x, q.y - 0.5, q.z, q.rumbo + Math.PI), bola = (r, x, y, z, a = 1, b = 1, c = 1) => new THREE.SphereGeometry(r, 10, 8).scale(a, b, c).translate(x, y, z).toNonIndexed(), cono = (r, h, x, y, z) => new THREE.ConeGeometry(r, h, 8).translate(x, y, z).toNonIndexed();
    o('Piedra', caja(1.5, 1.6, 2)); o('Piedra', bola(0.62, 0, 2.3, -0.2, 1, 1.25, 1.1)); for (const x of [-0.25, 0.25]) { o('Piedra', cil(0.13, 0.11, 1.1, x, 1.6, 0.45, 8)); o('Piedra', cono(0.14, 0.45, x, 4.05, 0.35)); } o('Piedra', bola(0.4, 0, 3.55, 0.35)); o('Piedra', cono(0.2, 0.55, 0, 3.45, 0.35).rotateX(0).translate(0, 0, 0)); o('Piedra', bola(0.17, 0, 3.45, 0.72, 0.9, 0.8, 1.9)); o('Piedra', bola(0.3, 0, 2.7, -1, 1, 2.6, 1)); o('Rojo', cil(0.5, 0.3, 0.55, 0, 2.6, 0.28, 10)); ocupado.push([q.x, q.z, 2]); }
  torii(46, 1.25); torii(PUENTE[0] * L - 8, 1.15); torii(PUENTE[1] * L + 8, 1.15); torii(t.tunel.a - 14, 1.2); torii(BAMBU[0] * L - 6);

  // Pagoda de cinco pisos
  const pagoda = (x, z, esc, sec, pisos = 5, cuerpo = 'Blanco') => {
    const y0 = k.alt(x, z) - 0.6, o = obra(sec, x, y0, z, 0.3), sc = (g) => g.scale(esc, esc, esc);
    o('Piedra', sc(caja(17, 2.2, 17))); let y = 2.2;
    for (let i = 0; i < pisos; i++) { const w = 5 - i * 0.55, h = i ? 3.3 : 4.6;
      o(cuerpo, sc(caja(w * 2, h, w * 2, 0, y, 0))); for (let a = 0; a < 4; a++) { for (const u of [-1, -0.34, 0.34, 1]) o('Rojo', sc(caja(0.42, h, 0.42, u * w, y, w).rotateY(a * Math.PI / 2))); o('Rojo', sc(caja(w * 2 + 0.4, 0.35, 0.3, 0, y + h * 0.72, w + 0.1).rotateY(a * Math.PI / 2))); o('luzShoji', sc(caja(w * 0.5, h * 0.45, 0.08, 0, y + h * 0.2, w + 0.03).rotateY(a * Math.PI / 2))); }
      y += h; o('Rojo', sc(caja(w * 2 + 1.6, 0.4, w * 2 + 1.6, 0, y - 0.1, 0))); const R = w + 3.4 - i * 0.1; o('Teja', sc(tejado(R, R, 2.2, 1.3).translate(0, y + 0.15, 0))); y += 1.45; }
    o('Oro', sc(cil(0.22, 0.12, 9, 0, y + 0.5, 0))); for (let i = 0; i < 7; i++) o('Oro', sc(new THREE.TorusGeometry(0.9 - i * 0.07, 0.11, 5, 16).rotateX(Math.PI / 2).translate(0, y + 2.4 + i * 0.75, 0).toNonIndexed())); o('Oro', sc(new THREE.SphereGeometry(0.45, 10, 8).translate(0, y + 9.6, 0).toNonIndexed()));
    ocupado.push([x, z, 13 * esc]);
  };
  // Sala de templo: plataforma, columnas rojas, puertas de papel encendidas y gran tejado doble
  const templo = (x, z, ry, esc, sec) => {
    const o = obra(sec, x, k.alt(x, z) - 0.5, z, ry), sc = (g) => g.scale(esc, esc, esc);
    o('Piedra', sc(caja(26, 1.8, 17))); o('Piedra', sc(caja(8, 0.9, 3, 0, 0, 9.8))); o('Blanco', sc(caja(20, 6, 11, 0, 1.8, -0.5)));
    for (let i = 0; i <= 8; i++) { for (const zz of [5.6, -6.4]) o('Rojo', sc(cil(0.33, 0.3, 6, -11 + i * 2.75, 1.8, zz))); if (i < 8 && i !== 0 && i !== 7) o('luzShoji', sc(caja(1.9, 3.6, 0.08, -9.62 + i * 2.75, 2.1, 5.04))); }
    for (const y of [1.8, 6.1, 7.4]) o('Rojo', sc(caja(23.4, 0.4, 13, 0, y, -0.4))); for (let i = 0; i <= 26; i++) o('Rojo', sc(caja(0.14, 1.1, 0.14, -12.6 + i * 0.97, 1.8, 8.2))); o('Rojo', sc(caja(25.4, 0.16, 0.2, 0, 2.85, 8.2)));
    o('Teja', sc(tejado(15.5, 10.5, 3.6, 1.6).translate(0, 7.8, -0.4))); o('Blanco', sc(caja(14, 2.6, 6, 0, 9.2, -0.4))); o('Teja', sc(tejado(10.6, 6.6, 4.4, 1.3).translate(0, 11.6, -0.4))); o('Oro', sc(caja(7.4, 0.5, 0.5, 0, 15.9, -0.4)));
    ocupado.push([x, z, 15 * esc]);
  };
  { const q = punto(0, 0), x = q.x + q.tx * 440 + 14, z = q.z + q.tz * 440; if (k.libre(x, z, 14)) pagoda(x, z, 1.25, 'pa'); } // al fondo de la recta de salida
  for (const [f, l, e] of [[0.37, 1, 34], [0.8, -1, 30]]) { const q = punto(f * L, l * (t.borde + e)); if (libre(q.x, q.z, 13)) pagoda(q.x, q.z, 0.85, 'pb' + f); }
  for (const [f, l, e, esc] of [[0.045, 1, 30, 1], [0.1, -1, 34, 1.15], [0.19, 1, 36, 0.9], [0.245, -1, 30, 1], [0.41, -1, 30, 1.1], [0.45, 1, 32, 1], [0.49, 1, 34, 0.95], [0.645, -1, 36, 1.1], [0.8, 1, 30, 1], [0.86, -1, 34, 1.2], [0.93, 1, 30, 0.9]]) {
    const s = f * L, q = punto(s, l * (t.borde + e)), c = punto(s, 0); if (libre(q.x, q.z, 13 * esc)) templo(q.x, q.z, Math.atan2(c.x - q.x, c.z - q.z), esc, detalle ? Math.floor(f * 8) : Math.floor(f * 2));
  }
  // Kiyomizu-dera: terraza de madera sobre pilares altísimos, su sala encima y la pagoda bermellón de tres pisos al lado
  { const s = 0.442 * L, q = punto(s, -(t.borde + 34)), c = punto(s, 0), ry = Math.atan2(c.x - q.x, c.z - q.z), y0 = Math.min(k.alt(q.x, q.z), c.y) - 1, o = obra('k', q.x, y0, q.z, ry), H = 17;
    for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) o('Madera', cil(0.55, 0.45, H + 3, i * 5, -3, j * 5.5, 10));
    for (const y of [4.5, 9, 13.5]) { for (let j = -1; j <= 1; j++) o('Madera', caja(31, 0.35, 0.35, 0, y, j * 5.5)); for (let i = -3; i <= 3; i++) o('Madera', caja(0.35, 0.35, 12, i * 5, y, 0)); }
    o('Madera', caja(34, 0.8, 16, 0, H, 0)); for (let i = 0; i <= 34; i++) o('Madera', caja(0.18, 1.2, 0.18, -17 + i, H + 0.8, 7.9)); o('Madera', caja(34, 0.2, 0.3, 0, H + 2, 7.9));
    o('Blanco', caja(24, 5.5, 8, 0, H + 0.8, -2.5)); for (let i = 0; i <= 8; i++) { o('Madera', cil(0.32, 0.3, 5.5, -12 + i * 3, H + 0.8, 1.9)); if (i < 8) o('luzShoji', caja(2, 3.4, 0.08, -10.5 + i * 3, H + 1.1, 1.56)); }
    o('Teja', tejado(17, 9.5, 7.5, 2).translate(0, H + 6.3, -2)); o('Oro', caja(14, 0.45, 0.45, 0, H + 13.5, -2)); ocupado.push([q.x, q.z, 19]);
    const p3 = punto(s + 34, -(t.borde + 26)); pagoda(p3.x, p3.z, 0.95, 'k3', 3, 'Rojo'); }
  // Pabellón dorado, en medio de su estanque
  { const c = punto(ORO * L, 0), { x, z, r } = ESTANQUE, o = obra('o', x, 0, z, Math.atan2(c.x - x, c.z - z));
    o('Piedra', cil(10.5, 10, 2, 0, -1.2, 0, 24)); let y = 0.8;
    for (let i = 0; i < 3; i++) { const w = [6.4, 5.2, 3.2][i], h = [3.6, 3.4, 3][i];
      o(i ? 'Oro' : 'Blanco', caja(w * 2, h, w * 1.5, 0, y, 0)); for (let a = -w; a <= w + 0.1; a += w / 3) for (const zz of [-w * 0.75, w * 0.75]) o(i ? 'Oro' : 'Madera', caja(0.24, h, 0.24, a, y, zz)); o(i ? 'Oro' : 'Madera', caja(w * 2 + 1.4, 0.22, w * 1.5 + 1.4, 0, y, 0)); o('luzShoji', caja(w * 1.2, h * 0.55, 0.08, 0, y + h * 0.18, w * 0.75 + 0.06));
      y += h; o('Teja', tejado(w + 2.6, w * 0.75 + 2.4, i === 2 ? 2.6 : 1.2, 1.1).translate(0, y, 0)); y += i === 2 ? 2.6 : 0.9; }
    o('Oro', new THREE.SphereGeometry(0.5, 10, 8).scale(0.7, 1, 1.6).translate(0, y + 0.5, 0).toNonIndexed()); for (const l of [-1, 1]) o('Oro', new THREE.ConeGeometry(0.35, 1.8, 4).rotateZ(l * 1.1).translate(l * 0.8, y + 0.9, 0).toNonIndexed());
    for (let i = 0; i < 26; i++) { const a = i * 0.2417 + az() * 0.2, d = r + 2 + az() * 3, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (!k.libre(px, pz, 2)) continue; if (i % 3 && k.libre(px, pz, 13)) k.poner('sakura', px, Math.max(0.2, k.alt(px, pz)) - 0.4, pz, { e: 0.8 + az() * 0.3, ry: az() * 6, c: un(TINTES) }); else k.poner('roca', px, k.alt(px, pz) - 0.4, pz, { e: 1.2 + az(), ry: az() * 6, c: '#8a8a72' }); }
    for (let i = 0; i < 40; i++) { const a = az() * 6.28, d = 12 + az() * 16; k.poner('petalos', x + Math.cos(a) * d, 0.06, z + Math.sin(a) * d, { e: 0.3 + az() * 0.6, ry: az() * 6, fijo: 1 }); } }
  // Puente largo de madera sobre el río (Arashiyama), al otro lado del de la carretera
  { const q = punto(0.295 * L, 0), R = RIO.ancho + 12, o = obra('m', RIO.x, 0, q.z - 62, 0);
    o('Madera', caja(R * 2, 0.6, 6, 0, 4.2, 0)); for (const z of [-2.9, 2.9]) { o('Madera', caja(R * 2, 0.18, 0.2, 0, 5.9, z)); for (let x = -R; x <= R; x += 2.4) o('Madera', caja(0.16, 1.3, 0.16, x, 4.8, z)); }
    for (let x = -R + 4; x < R; x += 7.5) { for (const z of [-2.2, 0, 2.2]) o('Madera', cil(0.28, 0.26, 11.5, x, -7, z, 8)); o('Madera', caja(0.5, 0.5, 5.4, x, 2.4, 0)); } }
  // El canal de la foto: dos muros de sillares, agua a los pies, la vía mojada entre reflejos rojos y los cerezos cerrando por arriba
  { const a = FILOSOFO[0] * L, b = FILOSOFO[1] * L, W = 2.3, H = 4.3;
    for (const l of [-1, 1]) {
      for (let u = a; u < b; u += T) { const v = Math.min(b, u + T);
        pon('Agua', G.extruir(t, [[0.4, -0.06], [W, -0.06]], l, { a: u, b: v }), 'f' + u);
        pon('Sillar', G.extruir(t, [[W, -1.2], [W + 0.35, H], [W + 1.3, H], [W + 1.3, -1.2]], l, { a: u, b: v, paso: 3 }), 'f' + u);
        pon('Rojo', G.extruir(t, [[W + 0.45, H + 0.95], [W + 0.45, H + 1.12], [W + 0.6, H + 1.12], [W + 0.6, H + 0.95]], l, { a: u, b: v }), 'f' + u);
        unir('luzJpf' + u, () => emisivo('#ff9a48', noche ? 3 : 1.4), G.extruir(t, [[W + 0.02, 0.28], [W + 0.04, 0.4]], l, { a: u, b: v })); }
      for (let s = a, i = 0; s < b; s += 2.4, i++) { const q = punto(s, l * (t.borde + W + 0.55)); obra('f' + Math.floor(s / T) * T, q.x, q.y + H, q.z, q.rumbo)('Rojo', caja(0.12, 1, 0.12));
        if (i % 3 === 0) { const c = punto(s, l * (t.borde + W + 0.9)); k.poner('chochin', c.x, c.y + H - 1.6, c.z, { ry: c.rumbo, c: un(['#ff5a32', '#ffa040', '#ff7040']), fijo: 1 }); } }
      for (let s = a + (l > 0 ? 2 : 6); s < b; s += detalle ? 8.5 : 11) { const q = punto(s, l * (t.borde + W + 1.1)); k.poner('sakura', q.x, q.y + H + 0.3, q.z, { e: 1.45 + az() * 0.3, ry: q.rumbo, inc: -l * (0.2 + az() * 0.08), c: un(TINTES), fijo: 1 }); ocupado.push([q.x, q.z, 4]); }
      for (let s = a + 1; detalle && s < b; s += 3.1) { const q = punto(s + az(), l * (t.borde + W + 0.25)); k.poner('colgante', q.x, q.y + H - az() * 0.7, q.z, { e: 0.8 + az() * 0.6, ry: q.rumbo + (l > 0 ? 0 : Math.PI), c: un(TINTES), fijo: 1 }); }
    }
    // Reflejos largos en el suelo mojado, como en el agua
    cinta(a, b, -t.borde + 0.3, -t.borde + 4.6, 'reflR'); cinta(a, b, t.borde - 4.6, t.borde - 0.3, 'reflR'); if (detalle) cinta(a, b, -2.6, 2.6, 'reflA');
    for (let s = a + 3; s < b - 3; s += 3.6) { const p = punto(s, (az() < 0.5 ? -1 : 1) * (t.borde + 0.7 + az())); k.poner('petalos', p.x, p.y - 0.03, p.z, { e: 0.25 + az() * 0.25, ry: az() * 6, fijo: 1 }); } }

  // Túnel de glicinas: pérgola en arco cuajada de racimos, con muretes de piedra
  { const a = GLICINAS[0] * L, b = GLICINAS[1] * L, R = t.borde + 2.2, H = 10.2, arco = (u) => [-Math.cos(u * Math.PI) * R, Math.pow(Math.sin(u * Math.PI), 0.7) * H];
    for (const l of [-1, 1]) pon('Sillar', G.extruir(t, [[0.6, -1.2], [0.6, 1.25], [1.5, 1.25], [1.5, -1.2]], l, { a, b }), 'g');
    for (let s = a; s <= b; s += 9) { const q = punto(s, 0), o = obra('g' + Math.floor(s / T), q.x, q.y, q.z, q.rumbo); o('Madera', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3(...arco(i / 12), 0))), 30, 0.16, 5).toNonIndexed()); }
    for (let s = a + 1, i = 0; s < b; s += detalle ? 2.1 : 3.4, i++) for (let j = 0, J = detalle ? 12 : 9; j <= J; j++) { const u = (j + (i % 2) * 0.5) / (J + 0.5) + 0.01, [d, h] = arco(u), p = punto(s + az() * 1.4, -d); k.poner('glicina', p.x, p.y + h + 0.3 + az() * 0.5, p.z, { ry: p.rumbo + (az() - 0.5) * 0.9, e: [1, 0.7 + az() * 0.45 + 0.25 * Math.abs(u - 0.5), 1], c: un(['#ffffff', '#e8d6ff', '#c9b0ff', '#ffe4fb', '#b9a0f4']), fijo: 1 }); } }

  // Puente rojo de madera sobre la vía: tablas claras, postes gordos con remate negro y cerezos en islotes a los dos lados
  { const a = PUENTE[0] * L, b = PUENTE[1] * L; cinta(a, b, -t.borde, t.borde, 'tablas');
    for (const s of [a, b]) for (const l of [-1, 1]) { const q = punto(s, l * (t.borde + 0.45)), o = obra('P', q.x, q.y - 0.3, q.z, q.rumbo); o('Rojo', caja(0.8, 2.7, 0.8)); o('Negro', cil(0.5, 0.5, 0.45, 0, 2.7, 0)); o('Negro', new THREE.SphereGeometry(0.55, 12, 9).scale(1, 1.1, 1).translate(0, 3.6, 0).toNonIndexed()); o('Negro', new THREE.ConeGeometry(0.2, 0.55, 8).translate(0, 4.4, 0).toNonIndexed()); }
    for (const l of [-1, 1]) for (let s = a + (l > 0 ? 6 : 15); s < b - 4; s += 17) { const q = punto(s, l * (t.borde + 6.5 + az() * 2)); if (distRio(q.x, q.z) > RIO.ancho) continue; k.poner('roca', q.x, 0.5, q.z, { e: [3, 2.4, 3], ry: az() * 6, c: '#8a8a72', fijo: 1 }); k.poner('sakura', q.x, q.y - 4.2, q.z, { e: 1.65 + az() * 0.35, ry: az() * 6, c: un(TINTES), fijo: 1 }); ocupado.push([q.x, q.z, 3]); } }

  // Lirios araña rojos al borde y el puentecillo curvo de piedra del estanque dorado
  for (const [f, l, n] of [[0.135, -1, 260], [0.745, -1, 200], [0.79, -1, 160]]) for (let i = 0; i < (detalle ? n : n / 2); i++) { const q = punto(f * L + az() * 45, l * (t.borde + 1.2 + az() * 5)); if (k.libre(q.x, q.z, 0.3)) k.poner('lirio', q.x, k.alt(q.x, q.z) - 0.05, q.z, { e: 0.7 + az() * 0.6, ry: az() * 6, c: un(['#ff1a2e', '#e8102a', '#ff3b30']) }); }
  { const { x, z, r } = ESTANQUE, o = obra('o', x - r * 0.55, 0, z, 0); for (let i = 0; i < 14; i++) { const u = (i + 0.5) / 14 - 0.5, y = 0.3 + 3.2 * (1 - 4 * u * u), inc = Math.atan(-25.6 * u / r); o('Piedra', new THREE.BoxGeometry(r / 14 + 0.25, 0.5, 3).rotateZ(inc).translate(u * r, y, 0).toNonIndexed()); for (const zz of [-1.4, 1.4]) o('Piedra', new THREE.BoxGeometry(r / 14 + 0.25, 0.25, 0.2).rotateZ(inc).translate(u * r, y + 0.9, zz).toNonIndexed()); } }

  // Calle de casas de madera
  for (const l of [-1, 1]) for (let s = CALLE[0] * L, i = 0; s < CALLE[1] * L; s += 7.6, i++) { if (t.enTunel(s)) continue; const q = punto(s, l * (t.borde + 6.4)); if (!libre(q.x, q.z, 3.2)) continue;
    k.poner('machiya', q.x, k.alt(q.x, q.z) - 0.2, q.z, { ry: q.rumbo + (l > 0 ? 0 : Math.PI), e: [1, 0.85 + az() * 0.35, 1.06], c: un(['#ffffff', '#e6cfae', '#d9b898']) }); ocupado.push([q.x, q.z, 3.6]);
    if (i % 2 === 0) { const f = punto(s + 3.8, l * (t.borde + 1.7)); k.poner('chochin', f.x, f.y - 0.3, f.z, { ry: f.rumbo, c: un(['#ff5a32', '#ffb070', '#ff7a48']) }); } }

  // Faroles de piedra y de papel a lo largo de la vía
  for (let s = 16, i = 0; s < L; s += 15, i++) { const f = s / L; if (t.enTunel(s) || dentro(f, PUENTE, 0.005) || dentro(f, TORII, 0.004) || dentro(f, CALLE) || dentro(f, FILOSOFO, 0.003) || dentro(f, GLICINAS, 0.003)) continue;
    for (const l of [-1, 1]) { const q = punto(s, l * (t.borde + 1.25)); if (i % 6 < 4) k.poner('toro', q.x, q.y - 0.4, q.z, { ry: q.rumbo, e: 1.15, c: '#fff' }); else k.poner('chochin', q.x, q.y - 0.3, q.z, { ry: q.rumbo, c: un(['#ff5a32', '#ffa45e', '#ff8fa8']) }); } }

  // Cerezos: dos hileras que abovedan la vía, bosquetes detrás y laderas enteras en flor a lo lejos
  const cerezo = (x, z, e) => { const y = k.alt(x, z); if (y < 0.4) return false; k.poner('sakura', x, y - 0.3, z, { e, ry: az() * 6.28, c: un(TINTES) }); ocupado.push([x, z, 1.8 * e]); return true; };
  const alfombra = (x, y, z) => k.poner('petalos', x, y, z, { ry: az() * 6, e: 0.7 + az() * 0.7, fijo: 1 });
  for (const l of [-1, 1]) for (let s = 8 + (l > 0 ? 4 : 0); s < L; s += 8.4) { const f = s / L; if (t.enTunel(s) || dentro(f, PUENTE, 0.004) || dentro(f, BAMBU) || dentro(f, CALLE) || dentro(f, TORII, -0.002) || dentro(f, FILOSOFO, 0.004) || dentro(f, GLICINAS, 0.006)) continue;
    const q = punto(s + az() * 2, l * (t.borde * t.ancha(s) + 3.6 + az() * 2.2)); if (!libre(q.x, q.z, 1.8) || distEst(q.x, q.z) < ESTANQUE.r + 34) continue; // claro para ver el pabellón
    if (cerezo(q.x, q.z, 0.92 + az() * 0.4)) { if (noche) { const u = punto(s, l * (t.borde + 1.9)); k.poner('foco', u.x, u.y - 0.2, u.z, { c: '#fff', fijo: 1 }); } const c = punto(s, l * (t.medio - 0.6 + az() * 0.8)); if (Math.abs(t.enS(t.per, s)) < 0.02 && !t.altRampa(s, 0)) alfombra(c.x, c.y + 0.035, c.z); const g = punto(s + 3, l * (t.borde + 2.4)); alfombra(g.x, k.alt(g.x, g.z) + 0.06, g.z); } }
  for (let i = 0, n = 0; i < 2600 && n < (detalle ? 620 : 130); i++) { const s = az() * L, l = az() < 0.5 ? -1 : 1, f = s / L, e = 10 + Math.pow(az(), 1.4) * 90, q = punto(s, l * (t.borde + e)); if ((dentro(f, BAMBU) && e < 30) || t.enTunel(s) || !libre(q.x, q.z, 3)) continue; if (cerezo(q.x, q.z, 0.85 + az() * 0.7)) n++; }
  for (let i = 0, n = 0; i < 5000 && n < (detalle ? 520 : 80); i++) { const x = -720 + az() * 1400, z = -700 + az() * 1400; if (fbm(x * 0.012 + 3, z * 0.012, 2) < 0.52 || !libre(x, z, 40)) continue; k.poner('sakura', x, k.alt(x, z) - 1, z, { e: 1.5 + az(), ry: az() * 6, c: un(TINTES) }); n++; }
  // Pinos y arces oscuros para dar contraste
  for (let i = 0; i < (detalle ? 2400 : 1200); i++) { const x = -800 + az() * 1600, z = -780 + az() * 1550; if (fbm(x * 0.008 + 20, z * 0.008, 2) < 0.5 || !libre(x, z, 9)) continue; k.poner(az() < 0.6 ? 'abeto' : 'redonda', x, k.alt(x, z) - 0.4, z, { e: 0.8 + az() * 0.7, ry: az() * 6, c: un(['#46663a', '#587a3a', '#3c5a40', '#6f8a3c']) }); }

  // Bambú: un pasillo cerrado a los dos lados
  for (const l of [-1, 1]) for (let fila = 0; fila < (detalle ? 4 : 2); fila++) for (let s = BAMBU[0] * L; s < BAMBU[1] * L; s += 2.6 + fila * 0.5) { const q = punto(s + az() * 2, l * (t.borde + 2.6 + fila * 3.2 + az() * 1.6)); if (libre(q.x, q.z, 1.4)) k.poner('bambu', q.x, k.alt(q.x, q.z), q.z, { e: 0.85 + az() * 0.35, ry: az() * 6, c: un(['#8fc060', '#b4d06a', '#74a850']) }); }

  // Azaleas, matas, hierba y rocas musgosas
  k.espesura(detalle ? 1500 : 800, 0, [1.6, 9], [['mata', 0.6, 1.2, ['#e8659a', '#f590b8', '#d0487c']], ['mata', 0.6, 1.3, ['#5f7a30', '#7a9238', '#4d6a2c']], ['helecho', 0.8, 1.5, ['#7fa050', '#94b060']]], 0.45);
  k.hierba(7000, ['#86a044', '#9ab452', '#6f8a38', '#a8b860'], [1.2, 18]);
  for (let i = 0; i < 500; i++) { const s = az() * L, q = punto(s, (az() < 0.5 ? -1 : 1) * (t.borde + 3 + az() * 30)); if (libre(q.x, q.z, 2.5) || distRio(q.x, q.z) < RIO.ancho + 6 && k.libre(q.x, q.z, 3)) k.poner('roca', q.x, k.alt(q.x, q.z) - 0.3, q.z, { e: 0.5 + az() * 1.8, ry: az() * 6, c: un(['#8a8a72', '#767a66', '#9a9484']) }); }
  k.aves({ color: '#f4f0ea', tam: 0.8, bandadas: 5, posadas: 4 });
  // Montes: uno verde cercano y, detrás, la sierra azulada con nieve
  k.anillo(1150, noche ? 190 : 210, 12, noche ? '#1c2440' : '#5d7a58', noche ? '#2a3050' : '#8a9a78', 0.5);
  k.anillo(2000, 560, 31, noche ? '#232a52' : '#6f7fa8', noche ? '#8d96c8' : '#f4f0fa', 1, null, [9, -9, 1]);
}
