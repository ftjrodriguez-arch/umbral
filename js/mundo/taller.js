// taller.js — El garaje: plataforma giratoria, techo de luces en panal, suelo pulido, pantalla gigante con el mapa elegido, herramientas y la pared de las armas. Va dentro del escenario de los menús (escaparate.js).
import * as THREE from 'three';
import { material, CAPA } from './materiales.js';
import { crearEntorno } from './cielo.js';
import { emisivo } from './mundo.js';
import { crearArma } from '../coches.js';
import { crearAzar } from '../nucleo/util.js';

const FONDO = -9.6, LADO = 12.5, TECHO = 6.4;
export const ALTO_PLATAFORMA = 0.16;
const AMB = { sol: { dir: [0.35, 0.86, 0.38], color: '#fff3e2' }, cielo: { cenit: '#1a1c26', medio: '#22242f', horizonte: '#2c2d38', suelo: '#14141a', sol: 0, disco: 1 },
  entorno: [['#eef4ff', 7, 0, 32, 34, 5], ['#eef4ff', 6, 3.14, 32, 34, 5], ['#ffd2a0', 4.5, 1.5, 9, 9, 16], ['#8fd4ff', 4.5, 4.7, 9, 9, 16], ['#ffffff', 5, 0.5, 14, 30, 3], ['#ffb25a', 3, 2.6, 4, 20, 5],
    ['#ffffff', 5, 2.55, 30, 4, 14], ['#ffffff', 5, 3.75, 30, 4, 14]] }; // los dos últimos, a la espalda: dibujan el contorno

export function crearTaller(D, armas) {
  const g = new THREE.Group(), O = new THREE.Object3D(), col = new THREE.Color(), az = crearAzar(5), c = (v) => ({ value: new THREE.Color(v) }), capa = (n, e, r) => ({ uCapa: { value: new THREE.Vector3(CAPA[n], e, r) } }); g.visible = false;
  const pon = (geo, mat, L, padre = g) => { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach(([x, y, z, a, h, f, cc, rx = 0, ry = 0, rz = 0], i) => { O.position.set(x, y, z); O.scale.set(a, h, f); O.rotation.set(rx, ry, rz); O.updateMatrix(); m.setMatrixAt(i, O.matrix); if (cc) m.setColorAt(i, col.set(cc)); }); m.receiveShadow = true; m.computeBoundingSphere(); padre.add(m); return m; };
  const caja = new THREE.BoxGeometry(1, 1, 1), muro = (cc, r = 0.8, o = {}) => material('muro', { color: cc, roughness: r, ...o }, capa('hormigon', 0.3, 0.6));

  // Suelo: resina pulida. Es la calzada mojada del juego sin líneas, para que devuelva el coche y las luces
  const nada = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat); nada.needsUpdate = true;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(LADO * 2, 26).rotateX(-Math.PI / 2).translate(0, 0, 3), material('calzada', { roughness: 0.9 }, { uParches: { value: nada }, aBase: c('#4a4e5e'), aLinea: c('#4a4e5e'), aCob: c('#4a4e5e'), aPar: { value: new THREE.Vector4(1, 0, 0, 0) }, uTipoP: { value: 0 }, aMate: { value: 0 }, aCebra: { value: 0 } })); suelo.receiveShadow = true; g.add(suelo);

  // Plataforma: disco de chapa, canto de luz y anillo de aviso
  const disco = new THREE.Group(); g.add(disco); const chapa = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.2, ALTO_PLATAFORMA, 72), material('muro', { color: '#4a4d58', roughness: 0.42, metalness: 0.75 }, capa('hormigon', 0.4, 0.15))); chapa.position.y = ALTO_PLATAFORMA / 2; chapa.receiveShadow = true; disco.add(chapa);
  pon(caja, muro('#23252d', 0.5, { metalness: 0.6 }), Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return [Math.sin(a) * 2, ALTO_PLATAFORMA + 0.004, Math.cos(a) * 2, 0.05, 0.012, 1.9, null, 0, a]; }), disco);
  const canto = new THREE.Mesh(new THREE.TorusGeometry(3.22, 0.028, 6, 96).rotateX(Math.PI / 2), emisivo('#ffb030', 4)); canto.position.y = 0.05; g.add(canto);
  const l = document.createElement('canvas'), x = l.getContext('2d'); l.width = 64; l.height = 64; x.fillStyle = '#17171c'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#e0a020'; x.beginPath(); x.moveTo(0, 64); x.lineTo(32, 0); x.lineTo(64, 0); x.lineTo(32, 64); x.fill(); const raya = new THREE.CanvasTexture(l); raya.wrapS = THREE.RepeatWrapping; raya.repeat.set(1, 1); raya.colorSpace = THREE.SRGBColorSpace; raya.anisotropy = 8;
  const an = new THREE.RingGeometry(3.62, 3.88, 96, 1), uv = an.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (i % 97) / 96 * 60, i < 97 ? 0 : 1); const aviso = new THREE.Mesh(an.rotateX(-Math.PI / 2), material('muro', { map: raya, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -3 }, capa('hormigon', 0.4, 0.1))); aviso.position.y = 0.012; aviso.receiveShadow = true; g.add(aviso);

  // Techo de panal: lo que se ve reflejado en la chapa
  const R = 1.42, tubo = [], paso = R * Math.sqrt(3); for (let f = -3; f <= 3; f++) for (let k = -4; k <= 4; k++) { const cx = k * paso + (f & 1 ? paso / 2 : 0), cz = f * R * 1.5 + 0.5; if (Math.abs(cx) > LADO - 1) continue; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; tubo.push([cx + Math.cos(a) * paso / 2, TECHO - 0.55, cz + Math.sin(a) * paso / 2, 0.055, 0.045, R * 0.93, null, 0, -a]); } }
  pon(caja, emisivo('#e9f1ff', 2.6), tubo);
  pon(caja, muro('#1b1c22', 0.9), [[0, TECHO + 0.1, 3, LADO * 2, 0.2, 26], ...[-6, 0, 6].map((z) => [0, TECHO - 0.15, z, LADO * 2, 0.3, 0.25]), ...[-8, -4, 0, 4, 8].map((q) => [q, TECHO - 0.15, 3, 0.2, 0.22, 26])]);

  // Paredes: hormigón abajo, lamas oscuras y tiras de luz
  pon(caja, muro('#3a3d49', 0.85), [[0, TECHO / 2, FONDO - 0.15, LADO * 2, TECHO, 0.3], [-LADO, TECHO / 2, 3, 0.3, TECHO, 26], [LADO, TECHO / 2, 3, 0.3, TECHO, 26]]);
  const lama = []; for (let q = -LADO + 0.5; q < LADO; q += 0.42) if (Math.abs(q + 2.8) > 5.6 && (q < 3.3 || q > 10)) lama.push([q, TECHO / 2 + 0.55, FONDO + 0.08, 0.2, TECHO - 1.3, 0.16]); for (const s of [-1, 1]) for (let z = -9; z < 12; z += 0.42) lama.push([s * (LADO - 0.2), TECHO / 2 + 0.55, z, 0.16, TECHO - 1.3, 0.2]); pon(caja, muro('#1d1f27', 0.6, { metalness: 0.3 }), lama);
  pon(caja, emisivo('#ff9a3c', 3), [[0, 1.12, FONDO + 0.12, LADO * 2, 0.035, 0.05], [-LADO + 0.28, 1.12, 3, 0.05, 0.035, 26]]); pon(caja, emisivo('#4fd8ff', 2.6), [[LADO - 0.28, 1.12, 3, 0.05, 0.035, 26], ...[-8.55, 2.95, 10.3].map((q) => [q, 3.55, FONDO + 0.2, 0.05, 4.3, 0.05])]);

  // Pantalla con el mapa elegido
  pon(caja, muro('#0d0e12', 0.4, { metalness: 0.5 }), [[-2.8, 3.45, FONDO + 0.16, 10.0, 4.75, 0.22]]);
  const mFoto = new THREE.MeshBasicMaterial({ color: '#223' }), foto = new THREE.Mesh(new THREE.PlaneGeometry(9.7, 4.45), mFoto); foto.position.set(-2.8, 3.45, FONDO + 0.28); g.add(foto);

  // Rótulo de neón
  const n = document.createElement('canvas'), y = n.getContext('2d'); n.width = 1024; n.height = 256; y.font = '700 190px Umbral,sans-serif'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.lineWidth = 9; y.strokeStyle = '#ff6a2a'; y.shadowColor = '#ff4a10'; y.shadowBlur = 34; y.strokeText('UMBRAL', 512, 134); y.shadowBlur = 0; y.lineWidth = 4; y.strokeStyle = '#fff0dc'; y.strokeText('UMBRAL', 512, 134);
  const tn = new THREE.CanvasTexture(n); tn.colorSpace = THREE.SRGBColorSpace; const neon = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.35), new THREE.MeshBasicMaterial({ map: tn, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(2.6, 2.6, 2.6) })); neon.position.set(6.6, 4.95, FONDO + 0.32); g.add(neon);

  // Banco, cajoneras, ruedas apiladas y bidones
  const rojo = '#a3231c', cajon = [], tira = []; for (const [cx, cz, ry] of [[4.7, FONDO + 0.75, 0], [6.6, FONDO + 0.75, 0], [8.5, FONDO + 0.75, 0], [LADO - 0.75, -5.2, Math.PI / 2]]) { cajon.push([cx, 0.62, cz, 1.7, 1.05, 0.85, rojo, 0, ry]); for (let i = 0; i < 5; i++) tira.push([cx - (ry ? 0.435 : 0), 0.28 + i * 0.19, cz + (ry ? 0 : 0.435), 1.5, 0.022, 0.03, null, 0, ry]); }
  pon(caja, material('muro', { color: '#fff', roughness: 0.35, metalness: 0.3 }, capa('hormigon', 0.3, 0.1)), cajon); pon(caja, material('muro', { color: '#c9ccd4', roughness: 0.3, metalness: 0.8 }, capa('hormigon', 0.3, 0.1)), [...tira, [6.6, 1.2, FONDO + 0.75, 5.8, 0.07, 0.95]]);
  const goma = new THREE.TorusGeometry(0.27, 0.115, 10, 28).rotateX(Math.PI / 2), pila = []; for (const [px, pz, h] of [[-6.9, FONDO + 0.9, 4], [-6.1, FONDO + 1.0, 3], [1.9, FONDO + 0.9, 5], [2.7, FONDO + 1.2, 3], [-11.2, -4.6, 4]]) for (let i = 0; i < h; i++) pila.push([px + (az() - 0.5) * 0.05, 0.13 + i * 0.235, pz + (az() - 0.5) * 0.05, 1.15, 1, 1.15]); pon(goma, material('muro', { color: '#141416', roughness: 0.85 }, capa('hormigon', 0.5, 0.2)), pila);
  pon(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 20), material('muro', { color: '#fff', roughness: 0.4, metalness: 0.3 }, capa('hormigon', 0.4, 0.2)), [[10.8, 0.44, FONDO + 1.0, 1, 1, 1, '#c98a1c'], [11.5, 0.44, FONDO + 1.3, 1, 1, 1, '#2b5f8a'], [-11.4, 0.44, -6.1, 1, 1, 1, '#c98a1c']]);

  // Pared de las armas, sobre el banco: los mismos modelos que se montan en los coches, con su luz
  pon(caja, muro('#8a8f9e', 0.6), [[6.6, 2.9, FONDO + 0.1, 6.6, 2.7, 0.12]]); pon(caja, emisivo('#fff1dc', 3.4), [[6.6, 4.24, FONDO + 0.3, 6.5, 0.05, 0.1]]);
  armas.forEach((id, i) => { const a = crearArma(id); if (!a) return; a.position.set(4.2 + (i % 5) * 1.2 + (i > 4 ? 0.6 : 0), 3.25 - Math.floor(i / 5) * 1.15, FONDO + 0.42); a.rotation.y = -Math.PI / 2 + 0.35; a.scale.setScalar(1.15); g.add(a); });

  // Ciclorama: una pared de luz curva detrás de la plataforma, del color de cada vehículo. El coche se recorta contra ella
  const cv = document.createElement('canvas'), q = cv.getContext('2d'); cv.width = 1024; cv.height = 512;
  const luz = q.createRadialGradient(512, 470, 20, 512, 430, 520); luz.addColorStop(0, '#fff'); luz.addColorStop(0.3, '#b4b4b4'); luz.addColorStop(0.65, '#5c5c5c'); luz.addColorStop(1, '#161616'); q.fillStyle = luz; q.fillRect(0, 0, 1024, 512);
  q.strokeStyle = '#fff'; for (const [r, w, a] of [[330, 9, 0.9], [395, 3, 0.55]]) { q.lineWidth = w; q.globalAlpha = a; q.beginPath(); q.arc(512, 500, r, Math.PI, 0); q.stroke(); }
  q.globalAlpha = 1; q.globalCompositeOperation = 'destination-out'; for (const [x0, y0, x1, y1] of [[0, 0, 0, 200], [0, 0, 150, 0], [1024, 0, 874, 0]]) { const d = q.createLinearGradient(x0, y0, x1, y1); d.addColorStop(0, '#000'); d.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = d; q.fillRect(0, 0, 1024, 512); }
  const tc = new THREE.CanvasTexture(cv); tc.colorSpace = THREE.SRGBColorSpace;
  const ciclo = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 4.3, 48, 1, true, Math.PI - 1.35, 2.7), new THREE.MeshBasicMaterial({ map: tc, transparent: true, depthWrite: false, side: THREE.BackSide, toneMapped: false })); ciclo.position.y = 2.15; g.add(ciclo);

  const entorno = crearEntorno(D.r, AMB), cargador = new THREE.TextureLoader(), fotos = {}; let quiere = '';
  return { tinta(c) { ciclo.material.color.set(c || '#8fa6ff').multiplyScalar(1.15); }, grupo: g, suelo, disco, entorno, dir: new THREE.Vector3(...AMB.sol.dir).normalize(), sol: AMB.sol.color,
    pantalla(url) { if (url === quiere) return; quiere = url; const pone = (t) => { if (quiere !== url) return; mFoto.map = t; mFoto.color.setScalar(1.25); mFoto.needsUpdate = true; }; if (fotos[url]) pone(fotos[url]); else cargador.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; fotos[url] = t; pone(t); }, undefined, () => { quiere = ''; }); } };
}
