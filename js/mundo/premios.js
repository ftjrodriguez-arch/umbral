// premios.js — Cómo se ven las cajas, las monedas y las rocas de nucleo/cajas.js: una malla repetida por tipo, así que cuestan muy poco.
import * as THREE from 'three';
import { material } from './materiales.js';
import { emisivo } from './mundo.js';

const CARA = { moneda: ['#ffc21f', '#8a5200'], sorpresa: ['#7a3cff', '#ffd34a'], municion: ['#b8231c', '#ffe9c4'], vida: ['#0f8f52', '#ffffff'] };
function cara(tipo) {
  const c = document.createElement('canvas'), n = c.width = c.height = 256, x = c.getContext('2d'), [f, t] = CARA[tipo], g = x.createLinearGradient(0, 0, n, n); g.addColorStop(0, f); g.addColorStop(1, '#' + new THREE.Color(f).multiplyScalar(0.45).getHexString()); x.fillStyle = g; x.fillRect(0, 0, n, n);
  x.strokeStyle = t; x.lineWidth = 16; x.strokeRect(14, 14, n - 28, n - 28); x.fillStyle = t; x.shadowColor = t; x.shadowBlur = 18;
  if (tipo === 'moneda') { x.shadowBlur = 0; x.fillStyle = f; x.fillRect(0, 0, n, n); x.lineWidth = 12; x.beginPath(); x.arc(n / 2, n / 2, 96, 0, 7); x.stroke(); x.fillStyle = t; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 28 : 68; x.lineTo(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r); } x.fill(); }
  else if (tipo === 'sorpresa') { x.font = '700 190px Umbral,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', n / 2, n / 2 + 12); }
  else if (tipo === 'vida') { x.fillRect(104, 54, 48, 148); x.fillRect(54, 104, 148, 48); }
  else for (const k of [-54, 0, 54]) { x.beginPath(); x.moveTo(128 + k, 52); x.quadraticCurveTo(150 + k, 84, 148 + k, 120); x.lineTo(148 + k, 204); x.lineTo(108 + k, 204); x.lineTo(108 + k, 120); x.quadraticCurveTo(106 + k, 84, 128 + k, 52); x.fill(); }
  const r = new THREE.CanvasTexture(c); r.colorSpace = THREE.SRGBColorSpace; r.anisotropy = 4; return r;
}
function roca() { // piedra partida: una esfera de pocas caras, abollada y achatada
  const g = new THREE.IcosahedronGeometry(1.25, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.82 + 0.2 * Math.sin(x * 3.1 + y * 2.3) * Math.cos(z * 2.7 - y * 1.9) + 0.09 * Math.sin(x * 9 + z * 7); p.setXYZ(i, x * k * 1.05, Math.max(-0.35, y * k * 0.9), z * k); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
export function crearPremios(esc, t, cajas, tono) {
  const grupo = new THREE.Group(), P = {}, m4 = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), tipos = {}, texturas = []; esc.add(grupo);
  const brilla = (tipo) => { const m = emisivo('#fff', 1.15); m.map = cara(tipo); texturas.push(m.map); return m; };
  const canto = new THREE.CylinderGeometry(0.7, 0.7, 0.16, 32).rotateX(Math.PI / 2);
  const FORMA = { sorpresa: () => [new THREE.BoxGeometry(1.7, 1.7, 1.7), brilla('sorpresa')], municion: () => [new THREE.BoxGeometry(1.35, 1.35, 1.35), brilla('municion')], vida: () => [new THREE.BoxGeometry(1.35, 1.35, 1.35), brilla('vida')], moneda: () => [canto, brilla('moneda')], roca: () => [roca(), material('muro', { color: tono, roughness: 0.95, flatShading: true })] };
  for (const k of Object.keys(FORMA)) { const l = cajas.cosas.filter((c) => c.tipo === k), [g, mt] = FORMA[k](), m = new THREE.InstancedMesh(g, mt, Math.max(1, l.length)); m.count = l.length; m.frustumCulled = false; m.castShadow = k === 'roca'; m.receiveShadow = k === 'roca'; m.layers.set(1); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); tipos[k] = { m, l: l.map((o) => { t.punto(o.s, o.d, P); return { o, x: P.x, y: P.y, z: P.z, r: P.rumbo, k: 1 }; }) }; grupo.add(m); }
  let T = 0;
  return {
    grupo, sitio: (i) => { const o = cajas.cosas[i]; t.punto(o.s, o.d, P); return P; },
    paso(dt, s) { // s: dónde va quien mira. Solo se mueve lo que está cerca
      T += dt; for (const [k, { m, l }] of Object.entries(tipos)) { let ve = false; l.forEach((c, i) => {
        const lejos = Math.abs(t.dif(c.o.s, s)); if (lejos > 380) { if (c.k !== -1) { c.k = -1; m.setMatrixAt(i, m4.makeScale(0, 0, 0)); ve = true; } return; } ve = true;
        c.k = c.o.falta > 0 ? 0 : Math.min(1, Math.max(0, c.k) + dt * 4); const fijo = k === 'roca'; v.set(c.x, c.y + (fijo ? 0.25 : 1.15 + Math.sin(T * 2.4 + i) * 0.14), c.z); q.setFromAxisAngle(Y, fijo ? i * 1.7 : c.r + T * (k === 'moneda' ? 3 : 1.3) + i * 0.5); m.setMatrixAt(i, m4.compose(v, q, e.setScalar(Math.max(0.0001, c.k) * (fijo ? 0.95 + (i % 3) * 0.1 : 1)))); });
        if (ve) m.instanceMatrix.needsUpdate = true; } },
    soltar() { for (const { m } of Object.values(tipos)) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } for (const x of texturas) x.dispose(); grupo.removeFromParent(); },
  };
}
