// islandia.js — Islandia arriba (basalto, cascada, géiseres, lava con musgo, glaciar) y, abajo, el tubo de cristal por el fondo del mar con ballenas y mantarrayas.
import * as THREE from 'three';
import { U } from './materiales.js';
import * as G from './geometria.js';
import { fbm, cresta, suave, lim, crearAzar } from '../nucleo/util.js';
import { NIVEL, momentos, CRUCE, SALTO, SALPICA, LADO, AVANCE, dispara, cruceEn, saltoEn, tapaEn, bajoAgua } from '../nucleo/islandia.js';

const TAU = Math.PI * 2, col = (c) => new THREE.Color(c);
// Parte submarina según el ángulo desde el centro: así el relieve no da saltos entre tramos
const hondo = (x, z) => { const f = ((Math.atan2(-z, x) / TAU) + 1) % 1; return suave(0.39, 0.45, f) * (1 - suave(0.86, 0.9, f)); };
export function relieve(e, l, yr, x, z) {
  const w = hondo(x, z), lejos = suave(14, 70, e), n = fbm(x * 0.03, z * 0.03, 3) - 0.5;
  // Tierra: playa negra que baja al mar por fuera; llano de lava y montaña por dentro
  const tierra = l > 0 ? yr - 0.9 - suave(16, 62, e) * (yr + 9) + n * 3 * suave(5, 14, e) * (1 - suave(30, 60, e))
    : yr - 0.9 + n * 7 * suave(5, 25, e) + suave(55, 200, e) * (20 + 130 * cresta(x * 0.0042 + 2, z * 0.0042, 5)) * suave(470, 200, e);
  // Mar: fondo de arena y arrecife, nunca por encima de -5 lejos de la vía
  const fondo = Math.min(yr - 1.2 + (cresta(x * 0.018, z * 0.018, 4) - 0.35) * 22 * suave(13, 55, e) - lejos * 6, yr + (e < 14 ? 0 : 20));
  return tierra + (Math.min(fondo, e > 24 ? -5 : 99) - tierra) * w;
}

// Materiales de los animales: con la niebla del mundo, un relleno de luz propia y el cuerpo que se mueve en la tarjeta gráfica
const vivo = (mueve, o = {}, relleno = 0.16, niebla = 0.8, borde = [0.05, 0.22, 0.3], filo = 3) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, ...o });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { nCol: U.nCol, nPar: U.nPar, uTiempo: U.uTiempo });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTiempo; varying float vL_;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n{ mat4 M=modelMatrix;\n#ifdef USE_INSTANCING\nM=modelMatrix*instanceMatrix;\n#endif\nfloat F=(M[3].x+M[3].z)*.07; ${mueve} }`).replace('#include <fog_vertex>', 'vL_=length(mvPosition.xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 nCol; uniform vec4 nPar; varying float vL_;')
      .replace('#include <fog_fragment>', `{ float b=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),${filo.toFixed(1)}); gl_FragColor.rgb+=diffuseColor.rgb*${relleno.toFixed(2)}+vec3(${borde.join(',')})*b; }
      gl_FragColor.rgb=mix(gl_FragColor.rgb,nCol,min(1.-exp(-vL_*nPar.x*${niebla.toFixed(2)}),nPar.w));`);
  };
  m.customProgramCacheKey = () => 'islandia' + mueve + relleno + niebla + borde + filo; return m;
};
// Pinta por vértice: f(x, y, z, ny, color)
function pinta(g, f) { g.computeVertexNormals(); g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i), n.getY(i), k); k.toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; }
// Cuerpo hecho de secciones ovaladas: perfil [z, ancho, alto, centro y]
function fuselaje(perfil, lados) {
  const pos = [], ix = [];
  for (const [z, a, h, y = 0] of perfil) for (let j = 0; j <= lados; j++) { const q = j / lados * TAU; pos.push(Math.cos(q) * a, y + Math.sin(q) * h, z); }
  for (let i = 1; i < perfil.length; i++) for (let j = 0; j < lados; j++) { const a = (i - 1) * (lados + 1) + j, b = a + lados + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  return G.malla(pos, ix);
}
// Lámina con grosor a partir de un contorno [x, z] (aletas y cola)
function aleta(cont, grueso) { const f = new THREE.Shape(cont.map(([x, z]) => new THREE.Vector2(x, z))); const g = new THREE.ExtrudeGeometry(f, { depth: grueso, bevelEnabled: true, bevelThickness: grueso * 0.6, bevelSize: grueso * 0.6, bevelSegments: 1, steps: 1 }); g.rotateX(Math.PI / 2); g.translate(0, grueso / 2, 0); return g; }

// Ballena jorobada de 1 m de largo, el morro hacia +z
function ballena() {
  const P = [[-0.5, 0.006, 0.006], [-0.44, 0.018, 0.022], [-0.34, 0.03, 0.045], [-0.22, 0.055, 0.075], [-0.08, 0.092, 0.102], [0.08, 0.112, 0.118, -0.008], [0.2, 0.11, 0.112, -0.012], [0.3, 0.096, 0.09, -0.012], [0.38, 0.076, 0.062, -0.01], [0.45, 0.05, 0.036, -0.004], [0.49, 0.024, 0.018], [0.5, 0.002, 0.002]];
  const oscuro = col('#050b12'), lomo = col('#132535'), blanco = col('#e2eef2'), surco = col('#46606c');
  const cuerpo = pinta(fuselaje(P, 28), (x, y, z, ny, k) => {
    const vientre = y < -0.02 - 0.03 * (z < 0 ? 1 : 0) && z > -0.2; k.copy(oscuro).lerp(lomo, fbm(x * 30 + 3, z * 14, 3));
    if (vientre) k.copy(Math.abs(Math.sin(Math.atan2(x, -y) * 17)) > 0.55 && z > 0.05 ? surco : blanco).lerp(lomo, suave(0.55, 0.75, fbm(x * 26, z * 17 + 5, 3))); // surcos de la garganta
  });
  const mancha = (x, y, z, ny, k) => { k.copy(ny < -0.3 ? blanco : lomo).lerp(blanco, suave(0.5, 0.68, fbm(x * 30, z * 30, 3))); };
  const L = [cuerpo];
  for (const l of [-1, 1]) { // aletas larguísimas, con los nudos del borde
    const c = [[0, 0.04], [0.07, 0.035], [0.11, 0.022], [0.16, 0.012], [0.21, -0.01], [0.25, -0.038], [0.3, -0.082], [0.315, -0.105], [0.27, -0.092], [0.19, -0.062], [0.1, -0.036], [0, -0.028]];
    const g = pinta(aleta(c, 0.008), mancha); if (l < 0) { g.scale(-1, 1, 1); const p = g.attributes.position.array, c2 = g.attributes.color.array; for (let i = 0; i < p.length; i += 9) for (let j = 0; j < 3; j++) { let v = p[i + j]; p[i + j] = p[i + 3 + j]; p[i + 3 + j] = v; v = c2[i + j]; c2[i + j] = c2[i + 3 + j]; c2[i + 3 + j] = v; } g.computeVertexNormals(); }
    g.rotateZ(-l * 0.28); g.translate(l * 0.09, -0.055, 0.17); L.push(g);
    L.push(pinta(new THREE.SphereGeometry(0.009, 8, 6).translate(l * 0.088, -0.012, 0.33), (x, y, z, ny, k) => k.set('#05080a')));
  }
  L.push(pinta(aleta([[0, -0.455], [0.06, -0.47], [0.13, -0.505], [0.19, -0.565], [0.12, -0.55], [0.05, -0.54], [0, -0.52], [-0.05, -0.54], [-0.12, -0.55], [-0.19, -0.565], [-0.13, -0.505], [-0.06, -0.47]], 0.007), mancha));
  const d = aleta([[-0.1, 0], [-0.19, 0], [-0.21, 0.035], [-0.16, 0.028]], 0.008); d.rotateZ(Math.PI / 2); d.rotateY(Math.PI / 2); d.computeBoundingBox(); const bb = d.boundingBox; d.translate(-(bb.min.x + bb.max.x) / 2, 0.055 - bb.min.y, -0.17 - (bb.min.z + bb.max.z) / 2); L.push(pinta(d, mancha));
  for (let i = 0; i < 26; i++) { const a = i * 2.4, z = 0.34 + (i % 9) * 0.017; const r = 0.078 - (z - 0.34) * 0.3; L.push(pinta(new THREE.SphereGeometry(0.0055, 6, 4).translate(Math.cos(a) * r * 0.75, 0.004 + Math.abs(Math.sin(a)) * r * 0.55, z), (x, y, zz, ny, k) => k.copy(lomo))); } // tubérculos de la cabeza
  return G.mergeGeometries(L);
}
const NADA = 'float t=uTiempo*1.5+F; transformed.y+=sin(t+position.z*5.)*.05*smoothstep(.25,-.55,position.z); transformed.y+=sin(t*.7)*.22*max(abs(position.x)-.11,0.);';

// Mantarraya de 1 m de envergadura: dos caras, cola y los dos «cuernos»
function manta() {
  const N = 28, M = 10, pos = [], ix = [];
  for (const cara of [1, -1]) {
    const o = pos.length / 3;
    for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, a = Math.abs(u), zd = 0.2 - 0.23 * a ** 1.4, zt = -0.2 + 0.17 * a ** 0.75 - 0.05 * a * (1 - a) * 4;
      for (let j = 0; j <= M; j++) { const v = j / M, z = zt + (zd - zt) * v, g = 0.075 * (1 - a) ** 2.2 * Math.sin(Math.PI * (0.06 + v * 0.9)); pos.push(u * 0.5, cara * g * (cara > 0 ? 1 : 0.6), z); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = o + i * (M + 1) + j, b = a + M + 1; cara > 0 ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const negro = col('#0d1a26'), azul = col('#22394a'), blanco = col('#cfdde0');
  const color = (x, y, z, ny, k) => { if (ny < 0) return k.copy(blanco).lerp(azul, suave(0.6, 0.74, fbm(x * 14, z * 14, 3)) + suave(0.32, 0.5, Math.abs(x))); k.copy(negro).lerp(azul, fbm(x * 9, z * 9, 3)); const hombro = Math.hypot((Math.abs(x) - 0.11) * 1.6, z - 0.075); k.lerp(blanco, suave(0.085, 0.05, hombro)); };
  const L = [pinta(G.malla(pos, ix), color)];
  for (const l of [-1, 1]) { const g = fuselaje([[0.16, 0.022, 0.012], [0.22, 0.016, 0.014], [0.29, 0.003, 0.003]], 8); g.translate(l * 0.05, 0, 0); L.push(pinta(g, (x, y, z, ny, k) => k.copy(negro))); }
  L.push(pinta(fuselaje([[-0.72, 0.0015, 0.0015], [-0.4, 0.004, 0.004], [-0.17, 0.016, 0.012]], 6), (x, y, z, ny, k) => k.copy(negro)));
  return G.mergeGeometries(L);
}
const ALETEA = 'float a=abs(position.x)*2.; transformed.y+=sin(uTiempo*1.25+F-a*1.9)*pow(a,1.6)*.17; transformed.y+=sin(uTiempo*1.25+F+position.z*7.)*.02*smoothstep(-.2,-.7,position.z);';

export function vestirIslandia(k, { entornoDe, p, nuevo, grupo, unir, emisivo, material, vivos, ter, detalle }) {
  const { t } = k, az = crearAzar(t.def.semilla * 3 + 5), L = t.largo, M = momentos(t), P = {}, Q = {}, m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const seco = (s) => s < M.a - 8 || s > M.fin + 8;
  const pon = (m, i, x, y, z, ry, rx, rz, e) => { q4.setFromEuler(e3.set(rx, ry, rz, 'YXZ')); m.setMatrixAt(i, m4.compose(v3.set(x, y, z), q4, s3.setScalar(e))); };
  const piedra = (c) => () => material('muro', { color: c, roughness: 0.85 }, { uCapa: { value: new THREE.Vector3(1, 0.3, 1.2) } });
  const oido = grupo.userData.oido = { agua: 0, cascada: 0, cerca: 0, salto: 0, pan: 0 };

  // ── Borde de la vía: basalto bajo con su luz, y luces azules en el tubo ──
  for (const l of [-1, 1]) { k.muro([[0, -1], [0, 0.55], [0.3, 0.75], [0.7, 0.65], [0.9, -2.5]], l, 'basalto'); k.muro([[-0.04, 0.34], [-0.04, 0.44]], l, 'ledMar'); }
  for (let s = 12; s < L; s += 52) if (!t.enTunel(s) && seco(s)) { t.punto(s, -(t.borde + 0.25), P); k.poner('farol', P.x, P.y - t.altRampa(s, -t.borde), P.z, { ry: P.rumbo + Math.PI }); }

  // ── Columnas de basalto ──
  const columnas = [], prisma = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0).toNonIndexed(); prisma.computeVertexNormals();
  const columna = (x, y, z, r, h) => columnas.push(prisma.clone().scale(r, h, r).rotateY(az() * 0.3).translate(x, y, z));
  const organo = (s, d, n, radio, alto) => { t.punto(s, d, P); for (let i = 0; i < n; i++) for (let j = -2; j <= 2; j++) { const x = P.x + P.tx * (i - n / 2) * radio * 1.75 + P.tz * j * radio * 1.6 * Math.sign(-d), z = P.z + P.tz * (i - n / 2) * radio * 1.75 - P.tx * j * radio * 1.6 * Math.sign(-d); if (!k.libre(x, z, radio + 0.4)) continue; const h = alto * (0.55 + 0.45 * Math.sin(i * 0.7 + j) ** 2) * (1 - j * -0.13) + az() * 1.5; columna(x, k.alt(x, z) - 3, z, radio * (0.94 + az() * 0.1), h + 3); } };
  for (const [f, l, e, n, r, h] of [[0.035, -1, 15, 14, 1.3, 13], [0.075, 1, 11, 9, 1.0, 6], [0.19, -1, 22, 12, 1.5, 16], [0.3, -1, 14, 10, 1.1, 9], [0.83, -1, 14, 13, 1.3, 14], [0.87, 1, 12, 8, 1.1, 7], [0.965, -1, 13, 10, 1.2, 10]]) organo(f * L, l * (t.borde + e), detalle ? n : n - 4, r, h);
  for (const [x, z, h] of [[0.06, 62, 30], [0.075, 75, 22], [0.33, 95, 19], [0.82, 80, 26]].map(([f, d, h]) => { t.punto(f * L, t.borde + d, P); return [P.x, P.z, h]; })) for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i) * 1.9; columna(x + Math.cos(a) * r, -6, z + Math.sin(a) * r, 1.5, h * (1 - r / 16) + 6 + az() * 3); } // farallones en el mar

  // ── La gran cascada: se pasa por detrás, entre el paredón y la cortina de agua ──
  const sc = L * 0.135, largoC = 56;
  for (let s = sc - 44; s < sc + largoC + 44; s += 2.6) { const borde = s < sc || s > sc + largoC ? 0.55 : 1; for (let j = 0; j < 3; j++) { t.punto(s, -(t.borde + 2.6 + j * 2.5), P); columna(P.x, P.y - 3, P.z, 1.5, (16 + j * 5 + 2.5 * az()) * borde + 3); } }
  { const N = 26, Mv = 14, pos = [], ix = [];
    for (const cara of [0, 1]) { const o = pos.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= Mv; j++) { const s = sc + largoC * i / N + (fbm(i * 0.9, j * 0.7 + 3, 3) - 0.5) * 4, d = -(t.borde + 4) + (2 * t.borde + 8.5) * j / Mv + (fbm(i * 0.6 + 9, j * 0.9, 3) - 0.5) * 3, punta = Math.sin(Math.PI * lim(i / N, 0.04, 0.96)) ** 0.3;
      t.punto(s, d, P); const bajo = 11.4 + 6 * Math.max(0, fbm(s * 0.13, d * 0.16, 4) - 0.3) + (d / t.borde) ** 2, alto = 15.5 + 7 * fbm(s * 0.08 + 4, d * 0.1, 4); pos.push(P.x, P.y + (cara ? bajo + (alto - bajo) * punta : bajo), P.z);
      if (i && j) { const q = o + (i - 1) * (Mv + 1) + j - 1, w = q + Mv + 1; cara ? ix.push(q, w, q + 1, w, w + 1, q + 1) : ix.push(q, q + 1, w, w, q + 1, w + 1); } } }
    const n = (N + 1) * (Mv + 1), cose = (a, b) => ix.push(a, b, a + n, b, b + n, a + n, a, a + n, b, b, a + n, b + n);
    for (let i = 0; i < N; i++) for (const j of [0, Mv]) cose(i * (Mv + 1) + j, (i + 1) * (Mv + 1) + j); for (let j = 0; j < Mv; j++) for (const i of [0, N]) cose(i * (Mv + 1) + j, i * (Mv + 1) + j + 1);
    const g = G.malla(pos, ix).toNonIndexed(); g.computeVertexNormals(); nuevo(g, material('roca', { color: '#4a4b55', roughness: 0.9, side: THREE.DoubleSide }));
    for (let i = 0; i < 90; i++) { const s = sc + az() * largoC, d = -(t.borde + 3) + az() * (2 * t.borde + 7); t.punto(s, d, P); const e = 0.6 + az() * az() * 2.4; k.poner('roca', P.x, P.y + 16 + 7 * (fbm(s * 0.08 + 4, d * 0.1, 4) - 0.45), P.z, { fijo: 1, e, ry: az() * 6, c: ['#3c3d46', '#55565f', '#4c5230'][i % 3] }); } }
  const agua = (a, b, d0, y0, y1, vel) => { const pos = [], uv = [], ix = [], n = Math.ceil((b - a) / 3), Mv = 10; for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n; for (let j = 0; j <= Mv; j++) { const v = j / Mv, d = d0 + Math.sign(d0) * v * v * 3.2; t.punto(s, d, P); pos.push(P.x, P.y + y0 + (y1 - y0) * v, P.z); uv.push((s - a), v); if (i && j) { const q = (i - 1) * (Mv + 1) + j - 1, w = q + Mv + 1; ix.push(q, w, q + 1, w, w + 1, q + 1); } } }
    const g = G.malla(pos, ix, { uv: [uv, 2] }), m = nuevo(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uRuidoTex: U.uRuidoTex, uTiempo: U.uTiempo, ancho: { value: b - a }, vel: { value: vel } }, vertexShader: 'varying vec2 v; varying float l; void main(){ v=uv; vec4 e=modelViewMatrix*vec4(position,1.); l=length(e.xyz); gl_Position=projectionMatrix*e; }', fragmentShader: 'uniform sampler2D uRuidoTex; uniform float uTiempo, ancho, vel; varying vec2 v; varying float l; void main(){ float n=texture2D(uRuidoTex,vec2(v.x*.055,v.y*.35-uTiempo*vel)).a, m=texture2D(uRuidoTex,vec2(v.x*.17,v.y*.8-uTiempo*vel*1.7)).r; float e=smoothstep(0.,5.,v.x)*smoothstep(0.,5.,ancho-v.x); float a=clamp((n*.9+m*.8-.55)*1.7+.28+v.y*v.y*.5,0.,.92)*e*smoothstep(1.,6.,l); gl_FragColor=vec4(mix(vec3(.28,.45,.55),vec3(1.05,1.12,1.2),smoothstep(.35,.95,m*.6+n*.5+v.y*.25)),a); }' }), { sombra: false, recibe: false }); m.renderOrder = 5; };
  agua(sc, sc + largoC, t.borde + 4.2, 14.5, -8, 0.55);
  const salto2 = L * 0.31; agua(salto2, salto2 + 20, -(t.borde + 44), 42, 0, 0.45); for (let s = salto2 - 24; s < salto2 + 44; s += 3.4) for (let j = 0; j < 2; j++) { t.punto(s, -(t.borde + 48 + j * 3.6), P); columna(P.x, P.y - 8, P.z, 2.1, (j ? 56 : 49) - (Math.abs(s - salto2 - 10) > 22 ? 14 : 0) + az() * 3); }
  unir('isBasalto', piedra('#686a76'), G.mergeGeometries(columnas)); columnas.length = 0;

  // ── Bruma, vapor, géiseres y salpicaduras: velos que miran a la cámara ──
  const velo = (n, centro, cuerpo, color, extra = {}) => { const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); const al = new Float32Array(n * 4), o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { for (let j = 0; j < 4; j++) al[i * 4 + j] = az(); o.set(centro(i), i * 3); } g.setAttribute('aS', new THREE.InstancedBufferAttribute(al, 4)); g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 3)); g.instanceCount = n;
    const m = nuevo(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTiempo: U.uTiempo, uT0: { value: -99 }, uC: { value: col(color) }, uO: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3() }, ...extra }, vertexShader: `attribute vec4 aS; attribute vec3 aO; uniform float uTiempo,uT0; uniform vec3 uO,uDir; varying vec2 v; varying float k; void main(){ vec3 p=aO; float r=1.; k=0.; ${cuerpo} vec4 e=viewMatrix*vec4(p,1.); e.xy+=position.xy*r; k*=smoothstep(1.5,9.,-e.z); v=position.xy; gl_Position=projectionMatrix*e; }`, fragmentShader: 'uniform vec3 uC; varying vec2 v; varying float k; void main(){ float a=smoothstep(1.,0.,length(v))*k; if(a<.004) discard; gl_FragColor=vec4(uC,a); }' }), { sombra: false, recibe: false }); m.frustumCulled = false; m.renderOrder = 6; return m; };
  velo(70, (i) => { t.punto(sc + az() * largoC, t.borde + 6 + az() * 6, P); return [P.x, P.y - 6 + az() * 3, P.z]; }, 'float t=fract(uTiempo*.16+aS.w); p+=vec3((aS.x-.5)*6.,t*9.,(aS.y-.5)*6.); r=2.+t*6.; k=sin(t*3.14159)*.22;', '#dfeaf2');
  const geiseres = [[0.215, 1, 15, 0], [0.235, -1, 16, 3.1], [0.262, -1, 30, 6.3], [0.278, 1, 10, 8.2]].map(([f, l, e, fase]) => { t.punto(f * L, l * (t.borde + e), P); return { x: P.x, y: Math.max(k.alt(P.x, P.z), 0.4), z: P.z, fase }; });
  for (const g of geiseres) {
    const ciclo = `float c=mod(uTiempo+${g.fase.toFixed(1)},9.);`;
    velo(detalle ? 130 : 70, () => [g.x, g.y, g.z], `${ciclo} float t=c-aS.w*1.6; if(t>0.&&t<3.2){ float an=aS.x*6.283, V=23.+12.*aS.y; p.y+=V*t-6.5*t*t; p.xz+=vec2(cos(an),sin(an))*aS.z*(.4+t*1.9); r=.5+t*1.1+aS.z*.5; k=smoothstep(3.2,1.2,t)*.55*smoothstep(-1.,1.,p.y-aO.y); } else r=0.;`, '#eef6fc');
    velo(14, () => [g.x, g.y, g.z], 'float t=fract(uTiempo*.11+aS.w); p+=vec3((aS.x-.5)*2.+t*5.,t*8.,(aS.y-.5)*2.); r=1.2+t*3.; k=sin(t*3.14159)*.2;', '#cfdbe6');
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = 3 + az(); k.poner('roca', g.x + Math.cos(a) * r, g.y - 0.3, g.z + Math.sin(a) * r, { e: 0.8 + az() * 0.7, ry: az() * 6, c: '#9a8a70' }); }
    const pz = new THREE.CircleGeometry(3, 24).rotateX(-Math.PI / 2).translate(g.x, g.y + 0.15, g.z); unir('isPoza', () => material('muro', { color: '#3fb6b0', roughness: 0.15, metalness: 0.3 }), pz);
  }

  // ── Campo de lava con musgo ──
  for (let i = 0; i < (detalle ? 2600 : 900); i++) { const s = L * (0.16 + 0.22 * az() + (az() < 0.3 ? 0.66 : 0)), l = az() < 0.68 ? -1 : 1, e = 2.2 + az() * az() * (l < 0 ? 75 : 30); if (!seco(s)) continue; t.punto(s, l * (t.borde + e), P); const y = k.alt(P.x, P.z); if (y < 0.3 || !k.libre(P.x, P.z, 2)) continue; const tam = 0.6 + az() * az() * 3.4, ry = az() * 6;
    k.poner('roca', P.x, y - tam * 0.2, P.z, { e: tam, ry, c: '#35343a' }); if (az() < 0.75) k.poner('roca', P.x, y + tam * 0.22, P.z, { e: [tam * 1.06, tam * 0.55, tam * 1.06], ry, c: ['#6f8a2a', '#86992f', '#5c7a2c', '#97a53c'][Math.floor(az() * 4)] }); }
  k.hierba(3500, ['#9a8f4a', '#b5a25c', '#6f7a34'], [1.2, 12]);
  // Cantos negros en la playa
  for (let i = 0; i < 700; i++) { const s = az() * L; if (!seco(s)) continue; t.punto(s, t.borde + 2 + az() * 26, P); const y = k.alt(P.x, P.z); if (y > -0.5 && k.libre(P.x, P.z, 1)) k.poner('canto', P.x, y, P.z, { e: 0.2 + az() * az() * 1.2, ry: az() * 6, c: '#2a2b31' }); }

  // ── Glaciar, laguna con témpanos y focas ──
  { const sg = L * 0.355, pos = [], ix = [], cl = [], N = 40, Mg = 26, c = new THREE.Color();
    for (let i = 0; i <= N; i++) for (let j = 0; j <= Mg; j++) { const u = i / N, v = j / Mg, e = 16 + v * 170, s = sg + (u - 0.5) * (70 + v * 150); t.punto(s, -(t.borde + e), P); const g = fbm(u * 11 + 3, v * 7, 4), y = Math.max(k.alt(P.x, P.z), 0) - 3 + (4 + v * 30 + 9 * g + 3.5 * Math.abs(Math.sin(u * 34 + g * 9))) * suave(0, 0.12, v) * (1 - suave(0.86, 1, Math.abs(u - 0.5) * 2)); pos.push(P.x, y, P.z); c.set('#e8f6ff').lerp(col('#2f9fd0'), suave(0.62, 0.38, g) * 0.9).lerp(col('#4a5660'), suave(0.64, 0.72, fbm(u * 23, v * 3, 2)) * 0.8); c.toArray(cl, cl.length); if (i && j) { const q = (i - 1) * (Mg + 1) + j - 1, w = q + Mg + 1; ix.push(q, w, q + 1, w, w + 1, q + 1); } }
    let g = G.malla(pos, ix, { color: [cl, 3] }).toNonIndexed(); g.computeVertexNormals(); if (g.attributes.normal.getY(Mg * 6) < 0) { g = G.malla(pos, ix.reverse(), { color: [cl, 3] }).toNonIndexed(); g.computeVertexNormals(); }
    nuevo(g, material('muro', { vertexColors: true, roughness: 0.3, emissive: '#0a3550', emissiveIntensity: 0.5 }), { sombra: false });
    const hielo = () => material('muro', { color: '#bfe8ff', roughness: 0.18, metalness: 0.05, emissive: '#1a6a90', emissiveIntensity: 0.35 }), tr = [G.roca(3.1, 1, 0.8), G.roca(6.7, 1, 0.9), G.roca(9.2, 1, 0.6)], T = [], focas = [];
    for (let i = 0; i < 46; i++) { const s = sg + (az() - 0.5) * 260; t.punto(s, t.borde + 26 + az() * az() * 110, P); if (!k.libre(P.x, P.z, 14) || k.alt(P.x, P.z) > -1) continue; const e = 2 + az() * az() * 9, alto = e * (0.45 + az() * 0.8); T.push(tr[i % 3].clone().scale(e, alto, e).rotateY(az() * 6).translate(P.x, NIVEL + alto * 0.15, P.z));
      if (e < 6 && focas.length < 7) { const losa = new THREE.CylinderGeometry(e * 0.9, e * 1.05, 1, 7).translate(P.x + e, 0.35, P.z); losa.deleteAttribute('uv'); T.push(losa.index ? losa.toNonIndexed() : losa); const f = fuselaje([[-1.6, 0.05, 0.05], [-1.1, 0.25, 0.22], [-0.2, 0.55, 0.5], [0.5, 0.45, 0.42, 0.1], [0.9, 0.24, 0.3, 0.45], [1.15, 0.26, 0.26, 0.62], [1.4, 0.05, 0.05, 0.6]], 10).rotateY(az() * 6).translate(P.x + e, 1.3, P.z); f.deleteAttribute('uv'); focas.push(f.toNonIndexed()); } }
    unir('isHielo', hielo, G.mergeGeometries(T.map((q) => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); q.computeVertexNormals(); return q; }))); if (focas.length) unir('isFocas', () => material('muro', { color: '#5a5552', roughness: 0.5 }), G.mergeGeometries(focas)); }
  k.anillo(1750, 330, 27, '#3c465a', '#dfe9f5', 1.4, null, [0.3, 0.42, 0.6, '#222c28']);
  k.aves({ color: '#e8edf0', tam: 0.8, bandadas: 5, posadas: 4 });

  // ── El mar: se abre donde pasa el tubo ──
  let mar;
  { const [x0, z0, x1, z1] = ter.caja, pos = [], ix = [], G_ = 96, R = t.borde + 0.9; let n = 0;
    const celda = (x, z, l) => { pos.push(x, NIVEL, z, x + l, NIVEL, z, x, NIVEL, z + l, x + l, NIVEL, z + l); ix.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); n += 4; };
    const parte = (x, z, l) => { const d = ter.distancia(x + l / 2, z + l / 2); if (d > R + l) return celda(x, z, l); if (l > 4) { for (const a of [0, l / 2]) for (const b of [0, l / 2]) parte(x + a, z + b, l / 2); return; } const c = t.cercano(x + l / 2, z + l / 2); if (!(Math.abs(c.d) < R && t.enS(t.y, c.s) < 2.4)) celda(x, z, l); };
    for (let x = x0 - G_ * 14; x < x1 + G_ * 14; x += G_) for (let z = z0 - G_ * 14; z < z1 + G_ * 14; z += G_) parte(x, z, G_);
    const g = G.malla(pos, ix); mar = nuevo(g, material('agua', { roughness: 0.08, metalness: 0 }, { uFondo: { value: ter.tex }, uFonR: { value: ter.marco }, gHondo: { value: col('#06222e') }, gClaro: { value: col('#1f7a80') }, gEspejo: { value: 0 } }), { sombra: false }); mar.userData.agua = 1; mar.material.transparent = true; }

  // ── El tubo de cristal ──
  const R = t.borde + 1.15, H = 9.4, perfil = (j, n) => { const a = j / n * Math.PI; return [-Math.cos(a) * R, Math.pow(Math.max(0, Math.sin(a)), 0.7) * H - 0.6]; };
  const tramoTubo = (a, b) => { const n = Math.ceil((b - a) / 7), m = 18, pos = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n; for (let j = 0; j <= m; j++) { const [d, h] = perfil(j, m); t.punto(s, d, P); pos.push(P.x, t.enS(t.y, s) + h, P.z); uv.push(s, j / m); if (i && j) { const q = (i - 1) * (m + 1) + j - 1, w = q + m + 1; ix.push(q, q + 1, w, w, q + 1, w + 1); } } } return G.malla(pos, ix, { uv: [uv, 2] }); };
  const cristal = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uRuidoTex: U.uRuidoTex, uTiempo: U.uTiempo }, vertexShader: 'varying vec2 v; varying vec3 n,e; void main(){ v=uv; vec4 q=modelViewMatrix*vec4(position,1.); e=q.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*q; }', fragmentShader: 'uniform sampler2D uRuidoTex; uniform float uTiempo; varying vec2 v; varying vec3 n,e; void main(){ float l=length(e), c=1.-abs(dot(normalize(n),e/l)); float r=texture2D(uRuidoTex,vec2(v.x*.006,v.y*1.7)).r; float brillo=smoothstep(.66,.74,r)*.025+pow(c,6.)*.16; float luz=pow(max(1.-abs(texture2D(uRuidoTex,vec2(v.x*.02+uTiempo*.02,v.y*1.3)).r+texture2D(uRuidoTex,vec2(v.x*.031-uTiempo*.017,v.y*.9)).a-1.)*5.,0.),3.)*.025*smoothstep(.2,.5,v.y)*smoothstep(.8,.5,v.y); float borde=smoothstep(.07,0.,abs(fract(v.x/3.5)-.5)-.47)*.02; gl_FragColor=vec4(vec3(.55,.9,1.),min(brillo+luz+borde+.015,.4)*smoothstep(1.,7.,l)); }' });
  for (let a = M.a; a < M.fin; a += 120) nuevo(tramoTubo(a, Math.min(a + 120, M.fin)), cristal, { sombra: false, recibe: false }).renderOrder = 8;
  const acero = () => material('muro', { color: '#8fa3ad', roughness: 0.35, metalness: 0.8 });
  const arco = (s, grueso, resalte = 0) => { const pts = []; for (let j = 0; j <= 18; j++) { const [d, h] = perfil(j, 18); t.punto(s, d * (1 + resalte), P); pts.push(new THREE.Vector3(P.x, t.enS(t.y, s) + h * (1 + resalte), P.z)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, grueso, 6); };
  for (let a = M.a + 14; a < M.fin - 8; a += 14) unir('isCostillas' + Math.floor((a - M.a) / 180), acero, arco(a, 0.22));
  for (const s of [M.a, M.fin]) { unir('isBoca', piedra('#4a4c55'), arco(s, 1.5, 0.08)); unir('luzIsBoca', () => emisivo('#7fe8ff', 3.5), arco(s + (s === M.a ? -1.7 : 1.7), 0.16, 0.03)); }
  for (const j of [4, 9, 14]) { const pts = [], [d, h] = perfil(j, 18); for (let s = M.a; s <= M.fin; s += 9) { t.punto(s, d, P); pts.push(new THREE.Vector3(P.x, t.enS(t.y, s) + h, P.z)); } unir('isRieles', acero, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, j === 9 ? 0.2 : 0.12, 5)); }

  // ── El fondo: arrecife, algas, pecio ──
  const CO = ['#ff6f7d', '#ffa24d', '#c86bff', '#5df0d0', '#ffd35c', '#ff4fa0'];
  for (let i = 0; i < (detalle ? 2400 : 500); i++) { const s = M.a + 30 + az() * (M.b - M.a - 60), l = az() < 0.5 ? -1 : 1, e = 2.5 + Math.pow(az(), 1.5) * 75; t.punto(s, l * (t.borde + e), P); const y = k.alt(P.x, P.z), r = az(); if (y > -7 || !k.libre(P.x, P.z, 2.5)) continue;
    if (r < 0.34 && e > 9 && az() < 0.55) k.poner('alga', P.x, y - 0.6, P.z, { e: 0.7 + az() * 0.9, ry: az() * 6, c: ['#3f8f4e', '#7a9a3a', '#2f7f6a'][Math.floor(az() * 3)] }); else if (r >= 0.34 && r < 0.62) k.poner('coral', P.x, y - 0.2, P.z, { e: 0.7 + az() * 1.8, ry: az() * 6, c: CO[Math.floor(az() * 6)] }); else if (r < 0.7) k.poner('coralLuz', P.x, y - 0.2, P.z, { e: 0.6 + az() * 1.2, ry: az() * 6, c: '#ffffff' }); else k.poner('roca', P.x, y - 0.8, P.z, { e: 1 + az() * az() * 7, ry: az() * 6, c: '#47606a' }); }
  { const s = M.a + (M.b - M.a) * 0.68; t.punto(s, -(t.borde + 30), P); const casco = fuselaje([[-19, 3, 3.4], [-12, 5, 4.4], [0, 5.6, 4.6], [11, 4.2, 4.4, 0.4], [18, 1.6, 3.4, 1.4], [22, 0.1, 2, 2.6]], 14), p = casco.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.2) p.setY(i, 1.2 + (p.getY(i) - 1.2) * 0.15); casco.computeVertexNormals();
    const pz = [casco]; for (const [z, h, inc] of [[-6, 17, 0.1], [7, 12, -0.45]]) { pz.push(new THREE.CylinderGeometry(0.25, 0.4, h, 6).translate(0, h / 2, 0).rotateZ(inc).translate(0, 1, z), new THREE.CylinderGeometry(0.14, 0.14, 8, 5).rotateZ(Math.PI / 2 + inc).translate(-Math.sin(inc) * h * 0.7, 1 + h * 0.7, z)); } pz.push(new THREE.BoxGeometry(6, 3.4, 8).translate(0, 2.4, -13));
    const g = G.mergeGeometries(pz.map((q) => { q.deleteAttribute('uv'); return q.index ? q.toNonIndexed() : q; })); g.rotateZ(0.3); g.rotateY(P.rumbo + 0.45); g.translate(P.x, k.alt(P.x, P.z) + 3, P.z); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); unir('isPecio', piedra('#3d4a3e'), g); }

  // ── Todo lo que nada. `submarino` se enciende solo con la cámara bajo el agua ──
  const submarino = new THREE.Group(); grupo.add(submarino);
  const enTubo = (f) => M.a + 50 + f * (M.b - M.a - 100), enHondo = (f) => enTubo(0.17 + f * 0.64); // lo grande, solo donde hay agua de sobra sobre el cristal
  const nB = ballena(), piel = vivo(NADA, { roughness: 0.45 }), suelta = (e, mat = piel) => { const m = new THREE.Mesh(nB, mat); m.scale.setScalar(e); m.visible = false; grupo.add(m); return m; };
  // Ballenas que pasean a los lados
  const paseo = [[0.12, 38, 14, 17], [0.36, -46, 20, 22], [0.6, 34, 24, 15], [0.66, 46, 17, 9], [0.86, -36, 15, 19], [0.97, 52, 12, 14]].filter((q, i) => detalle || i % 2 === 0).map(([f, d, h, e], i) => { t.punto(enTubo(f), d, P); const m = suelta(e); return { m, x: P.x, y: Math.min(t.enS(t.y, enTubo(f)) + h, -6), z: P.z, r: 16 + i * 2, w: 0.09 + i * 0.008, f: i * 1.7 }; });
  // Mantarrayas gigantes: cinco planean sobre el cristal, de cara a quien llega, y cuatro a los lados
  const nM = 9, mantas = new THREE.InstancedMesh(manta(), vivo(ALETEA, { roughness: 0.55 }, 0.3, 0.22), nM), MN = [];
  for (let i = 0; i < nM; i++) { const lado = i < 5, j = lado ? i : i - 5, s = enHondo(lado ? (j + 0.4) / 5 : (j + 0.85) / 4.2);
    MN.push(lado ? { s, d: (j % 2 ? 1 : -1) * 3.5, h: 12.6 + (j % 3) * 1.2, e: 18, incl: 0, w: 0.13 + az() * 0.05, f: az() * 6 } : { s, d: (j % 2 ? 1 : -1) * (t.borde + 12), h: 6 + j % 3, e: 14 + j, incl: (j % 2 ? 1 : -1) * 0.4, w: 0.11 + az() * 0.05, f: az() * 6 }); }
  mantas.frustumCulled = false; submarino.add(mantas);
  // Bancos de peces
  const pez = G.mergeGeometries([fuselaje([[-0.5, 0.02, 0.05], [0, 0.1, 0.22], [0.5, 0.01, 0.03]], 6), new THREE.ConeGeometry(0.2, 0.3, 3).rotateX(Math.PI / 2).scale(0.15, 1, 1).translate(0, 0, -0.62)].map((q) => { q.deleteAttribute('uv'); return q.index ? q.toNonIndexed() : q; }));
  const nP = detalle ? 90 : 30, bancos = [0.06, 0.24, 0.48, 0.74, 0.92].map((f, j) => { const s = enTubo(f); t.punto(s, (j % 2 ? 1 : -1) * (t.borde + 15), P); return { x: P.x, z: P.z, y: Math.min(t.enS(t.y, s) + 7, -5), o: Array.from({ length: nP }, () => [az() * TAU, 3 + az() * 7, (az() - 0.5) * 5, az(), 0.6 + az() * 0.7]) }; });
  const peces = new THREE.InstancedMesh(pez, vivo('transformed.x+=sin(uTiempo*9.+F*9.+position.z*5.)*.08*(.5-position.z);', { metalness: 0.6, roughness: 0.3, color: '#cfe8f0', vertexColors: false }, 0.3), bancos.length * nP); peces.frustumCulled = false; submarino.add(peces);
  // Medusas luminosas
  { const campana = new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, 1.75), pz = [campana]; for (let i = 0; i < 7; i++) { const q = new THREE.PlaneGeometry(0.09, 3, 1, 4), a = q.attributes.position; for (let j = 0; j < a.count; j++) a.setX(j, a.getX(j) + Math.sin(a.getY(j) * 2 + i) * 0.2); q.translate(Math.cos(i * 0.9) * 0.6, -1.6, Math.sin(i * 0.9) * 0.6); pz.push(q); }
    const g = G.mergeGeometries(pz), n = 60, o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const s = enTubo(az()); t.punto(s, (az() < 0.5 ? -1 : 1) * (t.borde + 3 + az() * 22), P); o.set([P.x, Math.min(t.enS(t.y, s) + 4 + az() * 12, -3), P.z, az() * 6], i * 4); } g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4));
    const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.setAttribute('position', g.attributes.position); ig.setAttribute('aO', g.attributes.aO); ig.instanceCount = n;
    const m = new THREE.Mesh(ig, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTiempo: U.uTiempo, nPar: U.nPar }, vertexShader: 'attribute vec4 aO; uniform float uTiempo; uniform vec4 nPar; varying float k; void main(){ float u=sin(uTiempo*1.6+aO.w); vec3 p=position*(.5+.12*aO.w); p.xz*=1.+u*.14; p.y*=1.-u*.16; p+=aO.xyz; p.y+=sin(uTiempo*.45+aO.w)*2.; vec4 e=viewMatrix*vec4(p,1.); k=exp(-length(e.xyz)*nPar.x*.6); gl_Position=projectionMatrix*e; }', fragmentShader: 'varying float k; void main(){ gl_FragColor=vec4(vec3(.9,.35,.9)*k*.5,1.); }' })); m.frustumCulled = false; m.renderOrder = 7; submarino.add(m); }
  // Rayos de luz que bajan de la superficie
  { const q = new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const n = detalle ? 30 : 8, o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const s = enTubo((i + az()) / n); t.punto(s, (i % 2 ? 1 : -1) * (t.borde + 4 + az() * 24), P); o.set([P.x, NIVEL - 0.5, P.z, az() * 9], i * 4); } g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTiempo: U.uTiempo, uRuidoTex: U.uRuidoTex }, vertexShader: 'attribute vec4 aO; uniform float uTiempo; varying vec2 v; varying float k; void main(){ v=uv; k=.55+.45*sin(uTiempo*.6+aO.w*3.); vec3 d=normalize(cameraPosition-aO.xyz), x=normalize(vec3(d.z,0.,-d.x)); vec3 p=aO.xyz+x*(position.x*(2.+aO.w*.45)*(1.6-uv.y*.8)+(position.y)*7.)+vec3(0.,position.y*30.,0.); vec4 e=viewMatrix*vec4(p,1.); k*=smoothstep(6.,22.,-e.z)*exp(e.z*.006); gl_Position=projectionMatrix*e; }', fragmentShader: 'uniform sampler2D uRuidoTex; uniform float uTiempo; varying vec2 v; varying float k; void main(){ float a=pow(max(1.-abs(v.x-.5)*2.,0.),2.)*v.y*v.y*(.6+.8*texture2D(uRuidoTex,vec2(v.x*.6,uTiempo*.03)).a); gl_FragColor=vec4(vec3(.08,.72,.78)*a*k*.55,1.); }' })); m.frustumCulled = false; m.renderOrder = 6; submarino.add(m); }
  // Burbujas que suben junto al tubo
  velo(detalle ? 260 : 60, (i) => { const s = enTubo(Math.floor(i / 20) / (detalle ? 13 : 6)); t.punto(s, (i % 40 < 20 ? 1 : -1) * (t.borde + 3.5), P); return [P.x, t.enS(t.y, s) - 1, P.z]; }, 'float t=fract(uTiempo*.09+aS.w); p+=vec3(sin(t*19.+aS.x*6.)*.4+(aS.x-.5)*1.6,t*(-aO.y),(aS.y-.5)*1.6); r=.07+aS.z*.13; k=.5*smoothstep(0.,.06,t)*smoothstep(1.,.9,t);', '#bfefff');

  // El agua vista desde dentro: hondura, la superficie con su ventana de luz y los haces. Tapa el cielo
  const domo = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { uRuidoTex: U.uRuidoTex, uTiempo: U.uTiempo, nCol: U.nCol, a: { value: 0 }, h: { value: 20 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 q=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position*100.,1.); gl_Position=q.xyww; }', fragmentShader: `uniform sampler2D uRuidoTex; uniform float uTiempo,a,h; uniform vec3 nCol; varying vec3 vD; void main(){ vec3 d=normalize(vD); float y=d.y, s=max(y,0.);
    vec3 c=mix(nCol,nCol*.2,smoothstep(0.,-.4,y)); c=mix(c,vec3(.0,.17,.38),smoothstep(.02,.28,y)); c=mix(c,vec3(.0,.38,.58),smoothstep(.22,.75,y));
    if(y>0.){ vec2 p=d.xz/(y+.12)*h; float o=texture2D(uRuidoTex,p*.006+uTiempo*.012).r+texture2D(uRuidoTex,p*.0093-uTiempo*.015).a; float red=pow(max(1.-abs(o-1.)*3.,0.),3.); float ven=smoothstep(.45,.95,y); c+=vec3(.12,.75,.82)*red*(.1+.75*ven)*smoothstep(.06,.35,y); c=mix(c,vec3(.03,.55,.72),ven*.4);
      float an=atan(d.z,d.x); float r=texture2D(uRuidoTex,vec2(an*1.9+uTiempo*.008,.3)).r*texture2D(uRuidoTex,vec2(an*3.1-uTiempo*.011,.7)).a; c+=vec3(.03,.42,.5)*pow(smoothstep(.2,.55,r),2.)*smoothstep(.02,.25,y)*smoothstep(1.,.5,y)*.8; }
    gl_FragColor=vec4(c,a); }` })); domo.frustumCulled = false; domo.renderOrder = -9; grupo.add(domo);

  // Aurora boreal: cortinas que ondean por encima de las montañas
  const aurora = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, TAU, 0, Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uRuidoTex: U.uRuidoTex, uTiempo: U.uTiempo, f: { value: p.cielo.aurora } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 q=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position*100.,1.); gl_Position=q.xyww; }', fragmentShader: `uniform sampler2D uRuidoTex; uniform float uTiempo,f; varying vec3 vD; void main(){ vec3 d=normalize(vD); float an=atan(d.z,d.x)/6.2831853, y=d.y; vec3 c=vec3(0.);
    for(int i=0;i<2;i++){ float k=float(i); float base=.09+.13*k+.09*sin(an*18.85+uTiempo*.07+k*2.)+(texture2D(uRuidoTex,vec2(an*3.+k*.3,uTiempo*.004)).r-.5)*.16; float h=y-base; if(h<0.) h*=9.;
      float raya=.25+1.6*pow(texture2D(uRuidoTex,vec2(an*(23.+k*9.)+uTiempo*.006*(1.-2.*k),.37+k*.2)).a,3.); float a=(h<0.?exp(h*14.):exp(-h*(7.-k*2.)))*raya*smoothstep(.25,.75,texture2D(uRuidoTex,vec2(an*2.-uTiempo*.003,.7+k*.11)).r+.15);
      c+=mix(vec3(.12,1.,.55),vec3(.55,.2,.95),smoothstep(.02,.22,h))*a*(.34-.12*k); }
    gl_FragColor=vec4(c*f*smoothstep(.02,.09,y),1.); }` })); aurora.frustumCulled = false; aurora.renderOrder = -10; grupo.add(aurora);

  // ── Los dos momentos de cine ──
  const grande = suelta(29, vivo(NADA, { roughness: 0.5 }, 0.3, 0.1)), saltarina = suelta(40, vivo(NADA + ' transformed.y-=position.z*position.z*.55;', { roughness: 0.3 }, 0.55, 0.05, [0.45, 1.5, 1.3], 2));
  // Sombra que barre la calzada: una tira sobre la vía que se oscurece con la silueta
  const uS = { p: { value: new THREE.Vector4() }, f: { value: 0 } }, sombra = (() => { const n = 60, m = 8, g = new THREE.BufferGeometry(), pos = new Float32Array((n + 1) * (m + 1) * 3), ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const s = M.cruce - 80 + i * 6; t.punto(s, (j / m * 2 - 1) * (t.borde - 0.1), P); pos.set([P.x, P.y + 0.06, P.z], (i * (m + 1) + j) * 3); if (i && j) { const q = (i - 1) * (m + 1) + j - 1, w = q + m + 1; ix.push(q, q + 1, w, w, q + 1, w + 1); } } g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix);
    const s = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, uniforms: uS, vertexShader: 'varying vec2 w; void main(){ w=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec4 p; uniform float f; varying vec2 w; float ov(vec2 q,vec2 c,vec2 r){ return 1.-smoothstep(.6,1.25,length((q-c)/r)); } void main(){ vec2 d=w-p.xy; vec2 q=vec2(d.x*p.w-d.y*p.z,d.x*p.z+d.y*p.w)/42.; vec2 a=vec2(abs(q.x),q.y); float k=ov(q,vec2(0.,.06),vec2(.13,.46)); k=max(k,ov(vec2(a.x,a.y+a.x*.45),vec2(.2,.2),vec2(.17,.05))); k=max(k,ov(vec2(a.x,a.y+a.x*.6),vec2(.08,-.42),vec2(.13,.06))); gl_FragColor=vec4(0.,.012,.025,k*f*.5); }' })); s.renderOrder = 3; s.visible = false; grupo.add(s); return s; })();
  const salpica = [velo(detalle ? 1100 : 450, () => [0, 0, 0], '', '#eaf6ff'), velo(detalle ? 1100 : 450, () => [0, 0, 0], '', '#eaf6ff')];
  const bruma = velo(170, () => [0, 0, 0], 'p=uO; float t=uTiempo-uT0-aS.w*.3; if(t>0.&&t<2.8){ p+=vec3((aS.x-.5)*(9.+t*9.),aS.y*aS.y*(3.+t*4.),(aS.z-.5)*(9.+t*9.)); r=1.6+t*2.2+aS.x; k=smoothstep(2.8,.3,t)*.17; } else r=0.;', '#dfeefa'); bruma.visible = false;
  // Agua que le chorrea al cuerpo y el anillo de espuma que deja en el mar
  const chorreo = velo(detalle ? 500 : 220, () => [0, 0, 0], 'float t=fract(uTiempo*1.1+aS.w); p=uO+uDir*(aS.x-.5)*31.+vec3((aS.y-.5)*7.,-t*t*12.-1.,(aS.z-.5)*7.); r=.1+t*.22; k=(1.-t)*.85*smoothstep(-.5,1.,p.y);', '#e6f6ff'); chorreo.visible = false; chorreo.material.vertexShader = chorreo.material.vertexShader.replace('e.xy+=position.xy*r;', 'e.xy+=position.xy*vec2(r,r*4.);');
  const espuma = [0, 1].map(() => { const m = nuevo(new THREE.RingGeometry(0.55, 1, 48, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, depthWrite: false }), { sombra: false, recibe: false, movil: true }); m.visible = false; return m; });
  for (const s of salpica) { s.material.vertexShader = s.material.vertexShader.replace('vec3 p=aO; float r=1.; k=0.; ', 'vec3 p=uO; float r=0.; k=0.; float t=uTiempo-uT0-aS.w*.25; if(t>0.&&t<2.6){ float an=aS.x*6.283, V=7.+25.*aS.y*aS.y; float ra=2.+10.*aS.z+t*13.*aS.z; p+=vec3(cos(an)*ra,V*t-9.*t*t,sin(an)*ra); r=.2+t*.7*aS.z+aS.x*aS.x*1.3*aS.z; k=smoothstep(2.6,.8,t)*.42*smoothstep(-2.,.5,p.y); } '); s.material.vertexShader = s.material.vertexShader.replace('e.xy+=position.xy*r;', 'e.xy+=position.xy*vec2(r,r*1.7);'); s.visible = false; }
  const salto = { tx: 0, tz: 1 }; // el sitio de la vía sobre el que va ahora
  const enSalto = (w, sCoche, o) => { const sv = Math.min(sCoche + AVANCE, M.fin); t.punto(sv, 0, salto); saltoEn(w, t.enS(t.y, sv), pos2); return o.set(salto.x - salto.tz * pos2.lado * LADO, NIVEL + pos2.y, salto.z + salto.tx * pos2.lado * LADO); };

  const estados = new WeakMap(), pos = {}, pos2 = {}, coche = { x: 0, y: 0, z: 0 };
  t.punto(sc + largoC / 2, t.borde + 4, Q); const cas = { x: Q.x, z: Q.z };
  const A = new THREE.Vector3(), B = new THREE.Vector3();
  // Debajo del agua todo es otro: sol, niebla, entorno que se refleja y revelado. principal.js los lee de `p` en cada fotograma
  const aire = { sol: p.sol, niebla: p.niebla, ambiente: p.ambiente, haz: p.haz, rayos: p.rayos, grado: p.grado };
  const solMar = col('#35c8e8'), aguaMar = col('#032a52'), solSeco = col(aire.sol.color), aireSeco = col(aire.niebla.color), tinte = col('');
  const marGrado = { exposicion: 1.55, contraste: 0.42, saturacion: 1.22, vineta: 0.55, umbral: 1.15, resplandor: 0.34, sombras: '#c2dcff', luces: '#e4fbff' };
  const entMar = entornoDe({ sol: { dir: [0.25, 0.9, 0.3], color: '#7fe0ff' }, cielo: { cenit: '#1c7f9c', medio: '#06385a', horizonte: '#032a52', sol: 0.5, mar: 1, suelo: '#010a14' }, entorno: [['#3fd0ff', 1.3, 0.6, 24, 30, 10], ['#1f7aa8', 1, 3.5, 14, 30, 10]] });
  let entSeco = null, foco = null;
  p.sol = { ...aire.sol, color: solSeco.clone() }; p.niebla = { ...aire.niebla };
  grupo.userData.soltar = () => { Object.assign(p, aire); entMar.dispose(); };
  let frio = 2;
  const luz = (bajo, tapa, cam) => {
    const esc = grupo.parent, m = (a, b) => a + (b - a) * bajo, dentro = bajo > 0.5;
    if (!foco) { foco = esc.children.find((o) => o.isSpotLight); entSeco = esc.environment; }
    p.sol.color.copy(solSeco).lerp(solMar, bajo); p.sol.fuerza = m(aire.sol.fuerza, 2.6) * (1 - 0.55 * tapa);
    p.ambiente = m(aire.ambiente, 1.5) * (1 - 0.34 * tapa); p.rayos = aire.rayos * (1 - bajo); p.haz = dentro ? null : aire.haz;
    p.grado = dentro ? marGrado : aire.grado; marGrado.exposicion = 1.55 * (1 - 0.14 * tapa);
    tinte.copy(aireSeco).lerp(aguaMar, bajo); p.niebla.color = tinte; p.niebla.dens = m(aire.niebla.dens, 0.012); p.niebla.max = m(aire.niebla.max, 0.99);
    U.nCol.value.copy(tinte); U.nColSol.value.set(aire.niebla.sol).lerp(aguaMar, bajo); U.nPar.value.y = m(aire.niebla.base, cam.y); U.nPar.value.z = aire.niebla.caida * (1 - bajo); U.nPar.value.w = p.niebla.max; U.uAire.value = (aire.niebla.aire || 0) * (1 - bajo);
    if (bajo > 0) U.nPar.value.x = p.niebla.dens;
    U.uSolCol.value.copy(p.sol.color).multiplyScalar(m(aire.sol.fuerza * 0.5, 2) * (1 - 0.35 * tapa)); U.uCielo.value.set(p.cielo.medio).lerp(solMar, bajo * 0.35).multiplyScalar(1 - 0.75 * bajo); U.uRelleno.value.set(p.relleno).lerp(aguaMar, bajo); U.uCauFuerza.value = m(p.caustica, 2.6) * (1 - 0.5 * tapa);
    if (foco) foco.color.set('#ffe9cc').lerp(solMar, bajo * 0.8);
    esc.environment = dentro ? entMar : entSeco;
  };

  vivos.push((T, cam, sCoche, vista) => {
    // Cada vista (cada cámara) lleva sus dos ballenas. Manda por dónde va su coche: las vistas altas quedan por encima del mar
    let v = estados.get(cam); if (!v) estados.set(cam, v = { T, d: [1e9, 1e9], t0: [-99, -99], agua: [new THREE.Vector3(), new THREE.Vector3()] });
    const dt = T - v.T; v.T = T;
    const s = sCoche ?? t.cercano(cam.x, cam.z).s, alta = vista === 3 || vista === 5, perfil = vista === 2; t.punto(s, 0, coche);
    if (dt < 0) v.t0 = [-99, -99];
    for (const [i, m, lugar] of [[0, CRUCE, M.cruce], [1, SALTO, M.salto]]) { const d = t.dif(lugar, s); if (dt > 0 && dt < 0.3 && T - v.t0[i] > m.dura + 4 && dispara(v.d[i], d, dt, m)) v.t0[i] = T; if (dt > 0) v.d[i] = d; }

    // La que cruza por encima del cristal
    const u = (T - v.t0[0]) / CRUCE.dura; grande.visible = sombra.visible = u >= 0 && u < 1;
    let cerca = 0;
    if (grande.visible) { // viaja con la cámara, de través: así se le ve el cuerpo entero
      cruceEn(u, pos); let giro = 0.9;
      if (alta) { pos.x = 24 + pos.x * 0.15; pos.y = 3; }
      else if (perfil) { const lado = Math.sign(t.cercano(cam.x, cam.z, s).d) || 1; pos.x = -lado * 21; pos.y = 3.5; pos.avance = 18 - 36 * u; giro = 0.05; }
      const sb = lim(s - 5 + pos.avance, M.a + 30, M.b - 30); t.punto(sb, pos.x, P); A.set(P.x, t.enS(t.y, sb) + pos.y, P.z); const dx = P.tx * (1 - giro * 0.6) - P.tz * giro, dz = P.tz * (1 - giro * 0.6) + P.tx * giro, l = Math.hypot(dx, dz);
      grande.position.copy(A); grande.lookAt(B.set(A.x + dx, A.y, A.z + dz)); cerca = suave(0, 0.2, u) * (1 - suave(0.85, 1, u)); uS.p.value.set(A.x, A.z, dx / l, dz / l); uS.f.value = suave(0.25, 0.5, u) * suave(1, 0.85, u); }
    // La que salta de un mar al otro por encima del cristal
    const w = (T - v.t0[1]) / SALTO.dura; saltarina.visible = w >= 0 && w < 1;
    if (saltarina.visible) { enSalto(w, s, saltarina.position); saltarina.rotation.set(-pos2.cabeceo, Math.atan2(salto.tz, -salto.tx), 0.45 + Math.sin(w * Math.PI * 2) * 0.2, 'YXZ'); /* algo volcada: enseña el vientre claro a quien llega */ if (alta && Math.abs(pos2.lado * LADO) < 26) saltarina.visible = false; /* desde arriba no tapa el coche */ }
    chorreo.visible = saltarina.visible && saltarina.position.y > 0; if (chorreo.visible) { const h = chorreo.material.uniforms; h.uO.value.copy(saltarina.position); h.uDir.value.set(0, 0, 1).applyQuaternion(saltarina.quaternion); }
    for (const [i, cuando] of SALPICA.entries()) if (w <= cuando) enSalto(cuando, s, v.agua[i]).y = NIVEL; // dónde rompe el agua: se queda quieto al llegar
    for (const [i, cuando] of SALPICA.entries()) { const e = T - v.t0[1] - cuando * SALTO.dura, m = espuma[i]; m.visible = e > 0 && e < 3; if (m.visible) { m.position.copy(v.agua[i]).y += 0.2 + i * 0.05; m.scale.setScalar(6 + e * (i ? 9 : 6)); m.material.opacity = 0.75 * (1 - e / 3); m.updateMatrix(); } }
    for (const [i, cuando] of SALPICA.entries()) { const m = salpica[i], u0 = m.material.uniforms; m.visible = w >= cuando - 0.02 && T - v.t0[1] < SALTO.dura + 2.6; u0.uT0.value = v.t0[1] + cuando * SALTO.dura; u0.uO.value.copy(v.agua[i]);
      if (i === 0 ? w < SALPICA[1] : w >= cuando - 0.02) { bruma.visible = m.visible; bruma.material.uniforms.uT0.value = u0.uT0.value; bruma.material.uniforms.uO.value.copy(u0.uO.value); }
      if (w >= cuando && v.dicho !== v.t0[1] + i && w < cuando + 0.15) { v.dicho = v.t0[1] + i; oido.salto++; } }

    const bajo = bajoAgua(t, s); mar.material.opacity = 1 - bajo; mar.visible = bajo < 0.97;
    for (const p of paseo) { const a = p.f + T * p.w; p.m.visible = bajo > 0; if (bajo > 0) { A.set(p.x + Math.cos(a) * p.r, p.y + Math.sin(a * 1.7) * 2.5, p.z + Math.sin(a) * p.r); B.set(p.x + Math.cos(a + 0.05) * p.r, p.y + Math.sin((a + 0.05) * 1.7) * 2.5, p.z + Math.sin(a + 0.05) * p.r); p.m.position.copy(A); p.m.lookAt(B); cerca = Math.max(cerca, lim(1 - Math.hypot(A.x - coche.x, A.z - coche.z) / 70, 0, 1) * 0.7); } }
    submarino.visible = domo.visible = bajo > 0; aurora.visible = bajo < 1; aurora.position.copy(cam); domo.material.uniforms.a.value = bajo; domo.material.uniforms.h.value = Math.max(8, NIVEL - cam.y + 6); domo.position.copy(cam);
    if (submarino.visible) {
      for (let i = 0; i < nM; i++) { const q = MN[i], a = q.f + T * q.w, s = q.s + Math.sin(a) * 7; t.punto(s, q.d + Math.sin(a * 1.7) * 2.5 + (alta && i < 5 ? Math.sign(q.d) * 24 : 0), P); pon(mantas, i, P.x, Math.min(t.enS(t.y, s) + q.h + Math.sin(a * 2.3), -4), P.z, P.rumbo + Math.PI + Math.sin(a * 1.3) * 0.3, Math.sin(a * 2) * 0.07, q.incl + Math.cos(a * 1.7) * 0.12, q.e); }
      mantas.instanceMatrix.needsUpdate = true;
      for (let j = 0; j < bancos.length; j++) { const b = bancos[j]; for (let i = 0; i < nP; i++) { const [a, r, h, f, e] = b.o[i], q = a + T * (0.45 + f * 0.12); pon(peces, j * nP + i, b.x + Math.cos(q) * r, b.y + h + Math.sin(T * 1.3 + a) * 0.5, b.z + Math.sin(q) * r, -q, 0, 0, e); } }
      peces.instanceMatrix.needsUpdate = true;
    }
    luz(bajo, grande.visible ? tapaEn(u) * bajo : 0, cam);
    // Al cargar se dibuja todo una vez, también lo escondido: si no, el primer túnel o la primera ballena dan un tirón al compilar
    if (frio > 0) { frio--; for (const o of [submarino, domo, aurora, grande, saltarina, sombra, bruma, chorreo, ...espuma, ...salpica, ...paseo.map((q) => q.m)]) o.visible = true; }
    oido.agua = bajo; oido.cerca = cerca; oido.cascada = lim(1 - Math.hypot(coche.x - cas.x, coche.z - cas.z) / 110, 0, 1) * (1 - bajo);
  });
}
