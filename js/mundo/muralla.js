// muralla.js — «La Gran Muralla»: se corre por el adarve, entre crestas. Cuatro mundos con el mismo trazado (primavera, otoño, invierno y noche);
// se cambia de uno a otro al cruzar una torre (pistas.json › portales, tipo corte). Todo procedural.
import * as THREE from 'three';
import { U, material, CAPA } from './materiales.js';
import * as G from './geometria.js';
import { fbm, cresta, suave, crearAzar } from '../nucleo/util.js';
import { carteles } from './ruinas.js';

export const TORRES = [0.06, 0.18, 0.31, 0.43, 0.56, 0.68, 0.81, 0.93]; // partes de la vuelta; las pares de la lista son las de cambio de estación (pistas.json)
const RUINAS = [[0.12, 0.155, 1], [0.48, 0.53, -1], [0.62, 0.655, 1]]; // [desde, hasta, lado]
const capa = (n, esc, fuerza) => ({ uCapa: { value: new THREE.Vector3(CAPA[n], esc, fuerza) } });

// ───────── Aspecto ─────────
const alt = (e, l, yr, x, z) => { const cerca = yr - 7 - Math.min(e, 60) * 0.5 + (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 12 * suave(3, 30, e), lejos = -40 + cresta(x * 0.0042 + 3, z * 0.0042, 5) * 175 * (0.45 + fbm(x * 0.0015, z * 0.0015, 2)); return cerca + (lejos - cerca) * suave(45, 260, e); };
const via = (base, mojado, cob, tono) => ({ base, linea: base, cob: tono, par: [mojado, cob, 0, 0.5], tipo: 4, grietas: 0 });
const tema = (est, o) => ({ nublado: 0.4, viaducto: true, celda: 640, losa: 520, rayos: 0.3, haz: [1.6, 0.6], onda: [0, 0], lluvia: null, caustica: 0, espejo: null, luzTunel: '#ffcf8a', acento: '#ffb347', alt, vestir(k) { k.muralla(est); }, ...o });
const grado = (exposicion, contraste, saturacion, sombras, luces) => ({ exposicion, contraste, saturacion, vineta: 0.45, umbral: 1.3, resplandor: 0.3, sombras, luces });
export const TEMAS_MURALLA = {
  muralla: tema('primavera', {
    sol: { dir: [0.55, 0.42, -0.6], color: '#ffe2b8', fuerza: 4.6 }, ambiente: 1.45, faros: 0, relleno: '#6a7a78',
    cielo: { cenit: '#2f6fc0', medio: '#8ec4e8', horizonte: '#f6e4d4', nube: '#dfe6f2', nubes: 0.36, nubeSol: 1.7, sombraNube: 0.45, sol: 1.1, suelo: '#5a6a40' },
    niebla: { color: '#c4d8e6', sol: '#ffe6c4', dens: 0.0007, base: 0, caida: 0.012, max: 0.86, aire: 0.8 },
    grado: grado(1.06, 0.55, 1.12, '#d4e4f4', '#fff4e4'), via: via('#a89a86', 0, 0.08, '#7d8a58'), polvo: '#b8a888',
    suelo: { capas: [3, 4, 8], piso: '#4f7a2c', roca: '#8a8072', alto: '#6c8c3c', extra: '#8a9444', par: [0.72, 120, 0, 0.9] },
  }),
  muOtono: tema('otono', {
    sol: { dir: [-0.75, 0.24, -0.4], color: '#ffb266', fuerza: 5.4 }, ambiente: 1.3, faros: 0, relleno: '#7a5a60',
    cielo: { cenit: '#3a5a98', medio: '#c89a98', horizonte: '#ffbc6a', nube: '#d89078', nubes: 0.42, nubeSol: 1.9, sombraNube: 0.55, sol: 1.3, suelo: '#6a4a30' },
    niebla: { color: '#d4a48a', sol: '#ffc070', dens: 0.0008, base: 0, caida: 0.012, max: 0.85, aire: 0.6 },
    grado: grado(1.08, 0.58, 1.16, '#e0dcf0', '#ffedd4'), via: via('#a08a74', 0, 0.3, '#b0602a'), polvo: '#b89468', acento: '#ff7a30',
    suelo: { capas: [3, 4, 8], piso: '#8a5a22', roca: '#86705c', alto: '#a44c20', extra: '#b0882c', par: [0.72, 100, 0, 0.9] },
  }),
  muInvierno: tema('invierno', {
    sol: { dir: [0.3, 0.3, 0.8], color: '#e8f0ff', fuerza: 3.4 }, ambiente: 1.5, faros: 0.2, relleno: '#6a80b0', nieve: 1, lluvia: { tipo: 'nieve', n: 1700 },
    cielo: { cenit: '#4a6a9a', medio: '#96b0cc', horizonte: '#e6ecf4', nube: '#c0ccdc', nubes: 0.6, nubeSol: 0.9, sombraNube: 0.2, sol: 0.8, suelo: '#a0b0c4' },
    niebla: { color: '#c2d0e0', sol: '#eef2fa', dens: 0.001, base: 0, caida: 0.011, max: 0.88 },
    grado: grado(1.02, 0.5, 0.95, '#d0defa', '#f8fbff'), via: via('#7c8290', 0.35, 0.34, '#e8f0fa'), polvo: '#e8f2ff', acento: '#9fdcff',
    suelo: { capas: [7, 4, 7], piso: '#dce6f2', roca: '#5c6676', alto: '#f0f6ff', extra: '#c4d0e0', par: [0.66, 60, 0, 0.6] },
  }),
  muNoche: tema('noche', {
    nublado: 0.1, sol: { dir: [-0.4, 0.45, -0.75], color: '#9fb4ff', fuerza: 2.2 }, ambiente: 2.4, faros: 1, relleno: '#46509a',
    cielo: { cenit: '#04061c', medio: '#101a4a', horizonte: '#4a3a70', nube: '#20285a', nubes: 0.2, nubeSol: 0.5, estrellas: 1, sol: 0.7, disco: 0.9993, suelo: '#06081a' },
    niebla: { color: '#28305e', sol: '#6a5ac0', dens: 0.0009, base: 0, caida: 0.01, max: 0.82 },
    grado: { ...grado(1.5, 0.4, 1.1, '#d0dcff', '#ffe8d0'), umbral: 1.15, resplandor: 0.42 }, via: via('#706458', 0.1, 0.1, '#3a3a30'), polvo: '#6a6a90', acento: '#ff5a3c',
    suelo: { capas: [3, 4, 8], piso: '#202c30', roca: '#2c2c3c', alto: '#242c38', extra: '#282a30', par: [0.7, 120, 0, 0.8] },
  }),
};

// ───────── La torre ─────────
const limpia = (g) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; };
const caja = (a, h, b, x = 0, y = 0, z = 0) => limpia(new THREE.BoxGeometry(a, h, b).translate(x, y + h / 2, z));
const une = (L) => G.mergeGeometries(L.map(limpia));
// Varias piezas de distinto color en una sola malla (una llamada en vez de varias): el color va en los vértices
const pinta = (L) => G.mergeGeometries(L.map(([g, color]) => { g = limpia(g).clone(); const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }));
// Tejado chino: cumbrera a lo largo de x, faldones cóncavos y esquinas levantadas
function tejado(w, d, h, y) {
  const g = new THREE.PlaneGeometry(2, 2, 20, 12).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getZ(i), m = Math.max(0, Math.min(1 - Math.abs(v), (1 - Math.abs(u)) * 2.4)); p.setXYZ(i, u * w / 2, y + h * m ** 1.5 + 1.5 * Math.abs(u * v) ** 3, v * d / 2); }
  g.computeVertexNormals(); return limpia(g);
}
// Vano con arco sobre la calzada (media luz B + 0,9 m, clave a 12 m): se pasa por dentro. z: a lo largo de la vía
function torre(B) {
  const a = B + 0.9, W = a + 4.4, H = 15, f = new THREE.Shape();
  f.moveTo(-W, -18); f.lineTo(-W, H); f.lineTo(W, H); f.lineTo(W, -18); f.lineTo(a, -18); f.lineTo(a, 5); f.absellipse(0, 5, a, 7, 0, Math.PI, false); f.lineTo(-a, -18);
  const cuerpo = [new THREE.ExtrudeGeometry(f, { depth: 9, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -4.5), caja(2 * W + 0.8, 0.6, 9.8, 0, H)];
  for (let x = -W; x <= W + 0.1; x += 2 * W / 14) for (const z of [-4.6, 4.6]) cuerpo.push(caja(1.2, 1.1, 0.6, x, H + 0.6, z));
  const hueco = []; for (const z of [-4.52, 4.52]) for (let x = -12; x <= 12; x += 4) hueco.push(caja(1.1, 1.5, 0.1, x, 12.6, z)); // troneras sobre el arco
  for (const z of [-4.52, 4.52]) for (const l of [-1, 1]) for (const y of [2, 6.5]) hueco.push(caja(1.2, 1.7, 0.1, l * (a + 2.2), y, z));
  const madera = [caja(19, 3.8, 6, 0, H + 0.6)]; for (let x = -9.5; x <= 9.5; x += 3.8) for (const z of [-3.1, 3.1]) madera.push(limpia(new THREE.CylinderGeometry(0.28, 0.28, 3.8, 8).translate(x, H + 2.5, z)));
  madera.push(caja(12, 2.6, 4.6, 0, H + 6.4));
  const tejas = [tejado(26, 11, 3, H + 4.2), tejado(18, 9, 3.6, H + 8.8), caja(10, 0.35, 0.5, 0, H + 12.2)];
  const ventana = []; for (const z of [-3.04, 3.04]) for (let x = -7.6; x <= 7.6; x += 3.8) ventana.push(caja(2, 2, 0.08, x, H + 1.5, z));
  const faroles = []; for (const z of [-4.9, 4.9]) for (const x of [-a + 1.4, -a * 0.5, a * 0.5, a - 1.4]) { const y = Math.abs(x) > a * 0.8 ? 7.4 : 9.9, arriba = 5 + 7 * Math.sqrt(1 - (x / a) ** 2); faroles.push(limpia(new THREE.SphereGeometry(0.55, 10, 8).scale(1, 1.25, 1).translate(x, y, z))); madera.push(caja(0.07, Math.max(0.1, arriba - y), 0.07, x, y, z)); } // cuelgan del arco
  return { cuerpo: une(cuerpo), hueco: une(hueco), madera: une(madera), tejas: une(tejas), ventana: une(ventana), faroles: une(faroles) };
}

// Ventana en arco: un hueco oscuro pegado a la fachada
const arco = (a, h, x, y, z, ry = 0) => { const f = new THREE.Shape(); f.moveTo(-a / 2, 0); f.lineTo(a / 2, 0); f.lineTo(a / 2, h - a / 2); f.absarc(0, h - a / 2, a / 2, 0, Math.PI, false); f.lineTo(-a / 2, 0); return limpia(new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -0.05).rotateY(ry).translate(x, y, z)); };
// Torre de vigilancia al costado del muro: cuadrada, dos pisos de ventanas en arco, almenas y, arriba, el hogar de la almenara
function atalaya(L = 9, H = 10) {
  const cuerpo = [caja(L + 1, 12, L + 1, 0, -20), caja(L, H + 8, L, 0, -8), caja(L + 0.8, 0.7, L + 0.8, 0, H)], hueco = [];
  for (let i = 0; i <= 4; i++) { const u = -L / 2 + i * L / 4; for (const l of [-1, 1]) cuerpo.push(caja(1.2, 1.2, 0.6, u, H + 0.7, l * (L / 2 + 0.1)), caja(0.6, 1.2, 1.2, l * (L / 2 + 0.1), H + 0.7, u)); }
  for (let i = 0; i < 4; i++) { const ry = i * Math.PI / 2, c = Math.cos(ry), n = Math.sin(ry); for (const y of [1.2, 5.8]) for (const u of [-L / 4, L / 4]) hueco.push(arco(1.3, 2.3, u * c + (L / 2 + 0.03) * n, y, -u * n + (L / 2 + 0.03) * c, ry)); }
  return { cuerpo: une(cuerpo), hueco: une(hueco) };
}
export const piezasMuralla = (B) => {
  const piedra = () => material('muro', { color: '#aaa49a', roughness: 0.92 }, capa('piedra', 0.45, 1.2)), de = (color, o = {}) => material('muro', { color, roughness: 0.8, ...o });
  const luz = (c, f) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(f), toneMapped: false }), brillo = () => luz('#ffffff', 1);
  const pintada = () => material('muro', { color: '#ffffff', vertexColors: true, roughness: 0.92 }, capa('piedra', 0.45, 1.2)), lisa = () => material('muro', { color: '#ffffff', vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
  const por = (c, f) => new THREE.Color(c).multiplyScalar(f); // color encendido, para la malla que brilla
  let T = null; const partes = () => T || (T = torre(B));
  // La torre, en tres mallas: sillería (con sus huecos), madera y tejados, y lo que brilla. encendida: color de las ventanas con luz, o null
  const arcoTorre = (tejas, encendida, farol) => () => { const g = partes(), maderas = [[g.madera, '#9c2a1c'], [g.tejas, tejas]], luces = farol ? [[g.faroles, farol]] : []; (encendida ? luces : maderas).push([g.ventana, encendida || '#3a1c10']);
    return [{ geo: pinta([[g.cuerpo, '#aaa49a'], [g.hueco, '#1c140e']]), mat: pintada(), tinte: 0 }, { geo: pinta(maderas), mat: lisa(), tinte: 0 },
      ...(luces.length ? [{ geo: pinta(luces), mat: Object.assign(brillo(), { vertexColors: true }), tinte: 0, sinSombra: 1 }] : []), ...(farol ? [] : [{ geo: g.faroles, mat: de('#c22a1a', { emissive: '#7a1408', emissiveIntensity: 0.6 }), tinte: 0, sinSombra: 1 }])]; }; // de día los faroles llevan luz y sombra: son bolas, no discos
  // Las de las cumbres, a cientos de metros: cuerpo, pabellón y tejados en una sola malla
  const lejana = (tejas) => () => { const g = partes(); return [{ geo: pinta([[g.cuerpo, '#aaa49a'], [g.madera, '#9c2a1c'], [g.tejas, tejas]]), mat: lisa(), tinte: 0, sinSombra: 1 }]; };
  const TEJAS = { primavera: '#35555a', otono: '#4a4038', invierno: '#e4ecf6', noche: '#232c50' };
  return {
    torreM_primavera: arcoTorre(TEJAS.primavera, null), torreM_otono: arcoTorre(TEJAS.otono, null), torreM_invierno: arcoTorre(TEJAS.invierno, por('#ffb050', 1.6)), torreM_noche: arcoTorre(TEJAS.noche, por('#ffa63a', 2.6), por('#ff3a1c', 3.4)),
    ...Object.fromEntries(Object.entries(TEJAS).map(([e, c]) => ['torreLejos_' + e, lejana(c)])),
    almena: () => [{ geo: pinta([[caja(0.7, 0.85, 1.6), '#aaa49a'], [caja(0.04, 0.45, 0.2, -0.36, 0.2), '#171310'], [caja(0.04, 0.45, 0.2, 0.36, 0.2), '#171310']]), mat: pintada() }], // con su tronera
    gargola: () => [{ geo: une([caja(1.1, 0.25, 0.45, 0.4, 0), caja(0.5, 0.45, 0.6, 1, -0.1)]), mat: piedra(), tinte: 0, sinSombra: 1 }],
    escombro: () => [{ geo: caja(1, 0.45, 0.6), mat: piedra(), sinSombra: 1 }],
    atalaya: () => { const g = atalaya(); return [{ geo: pinta([[g.cuerpo, '#aaa49a'], [g.hueco, '#171310']]), mat: pintada(), tinte: 0 }]; },
    tejadillo: () => [{ geo: une([tejado(10, 9, 2.6, 2.6), caja(4.6, 2.8, 4.6)]), mat: de('#3c4650', { side: THREE.DoubleSide }), tinte: 0 }],
    banderin: () => [{ geo: pinta([[new THREE.CylinderGeometry(0.06, 0.08, 4.4, 6).translate(0, 2.2, 0), '#3a2c20'], [new THREE.PlaneGeometry(0.1, 1), '#c4301c'], [caja(0.05, 1.3, 1.9, 0, 3, 0.98), '#c4301c']]), mat: lisa(), tinte: 0 }],
    farolillo: () => [{ geo: une([new THREE.CylinderGeometry(0.05, 0.05, 1.1, 5).translate(0, 0.55, 0)]), mat: de('#2a1c14'), tinte: 0, sinSombra: 1 }, { geo: une([new THREE.SphereGeometry(0.34, 10, 8).scale(1, 1.15, 1).translate(0, 1.4, 0)]), mat: luz('#ff4420', 3.4), tinte: 0, sinSombra: 1 }],
  };
};

// ───────── Lo que flota ─────────
const cuadros = (n, semilla) => { const az = crearAzar(semilla), q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = az(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
// Pétalos u hojas que caen dentro de una caja que acompaña a la cámara
function caen(n, color, tam) {
  const m = new THREE.Mesh(cuadros(n, 31), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTiempo: U.uTiempo, c: { value: new THREE.Color(color) }, r: { value: tam } },
    vertexShader: 'attribute vec4 aS; uniform float uTiempo,r; varying vec2 v; varying float k; void main(){ vec3 B=vec3(56.,20.,56.); vec3 p=aS.xyz*B+uTiempo*vec3(1.6,-1.3-aS.w,.6)+vec3(sin(uTiempo*1.7+aS.w*40.),0.,cos(uTiempo*1.3+aS.x*30.))*.9; p=mod(p-cameraPosition+B*.5,B)+cameraPosition-B*.5; vec4 e=viewMatrix*vec4(p,1.); float a=uTiempo*(2.+aS.w*3.)+aS.y*40.; e.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*(position.xy*vec2(1.,.35+.65*abs(sin(a*1.7))))*r*(.6+aS.w*.8); v=position.xy*2.; k=.7+.5*aS.z; gl_Position=-e.z<7.?vec4(2.,2.,2.,1.):projectionMatrix*e; }',
    fragmentShader: 'uniform vec3 c; varying vec2 v; varying float k; void main(){ if(dot(v,v)>1.) discard; gl_FragColor=vec4(c*k,1.); }' }));
  m.frustumCulled = false; return m;
}
// Fuegos artificiales: cada bola nace, se abre y cae; sitio y color cambian en cada salva
function fuegos(bolas, cada, x, z) {
  const g = cuadros(bolas * cada, 77), id = new Float32Array(bolas * cada); for (let i = 0; i < id.length; i++) id[i] = Math.floor(i / cada); g.setAttribute('aB', new THREE.InstancedBufferAttribute(id, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTiempo: U.uTiempo, o: { value: new THREE.Vector2(x, z) } },
    vertexShader: `attribute vec4 aS; attribute float aB; uniform float uTiempo; uniform vec2 o; varying vec2 v; varying vec3 col; float h(float n){ return fract(sin(n*91.345)*47453.21); }
    void main(){ float T=uTiempo/3.4+h(aB+1.), n=floor(T), f=fract(T), s=aB*17.+n*5.3; float an=h(s)*6.283, R=230.+420.*h(s+2.);
      vec3 c=vec3(o.x+cos(an)*R, 150.+130.*h(s+4.), o.y+sin(an)*R); float th=aS.x*6.283, w=aS.y*2.-1., q=sqrt(1.-w*w); vec3 d=vec3(cos(th)*q,w,sin(th)*q)*(.62+.38*step(.5,aS.z)*aS.w+.38*(1.-step(.5,aS.z)));
      vec3 p=c+d*(46.+34.*h(s+6.))*(1.-exp(-f*4.5))-vec3(0.,f*f*26.,0.); vec4 e=viewMatrix*vec4(p,1.); float r=2.4*(1.-f*.6); e.xy+=position.xy*r; v=position.xy*2.;
      float k=h(s+9.); col=(k<.25?vec3(1.,.25,.12):k<.5?vec3(1.,.75,.2):k<.75?vec3(.3,.9,1.):vec3(1.,.3,.8))*5.*pow(1.-f,1.4)*(.75+.25*sin(uTiempo*18.+aS.w*60.)); gl_Position=projectionMatrix*e; }`,
    fragmentShader: 'varying vec2 v; varying vec3 col; void main(){ float r=max(0.,1.-dot(v,v)); gl_FragColor=vec4(col*r,1.); }' }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}
// Banco de niebla: una pared de gasa alrededor, entre dos filas de montañas
function bruma(x, z, radio, base, alto, color, fuerza) {
  const g = new THREE.CylinderGeometry(radio, radio, alto, 96, 1, true).translate(x, base + alto / 2, z);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { uRuidoTex: U.uRuidoTex, uTiempo: U.uTiempo, c: { value: new THREE.Color(color) }, f: { value: fuerza } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D uRuidoTex; uniform float uTiempo,f; uniform vec3 c; varying vec2 v; void main(){ float n=texture2D(uRuidoTex,vec2(v.x*5.+uTiempo*.002,v.y*.6)).r; gl_FragColor=vec4(c,f*smoothstep(1.,.15,v.y+(n-.5)*.9)); }' }));
  m.frustumCulled = false; m.renderOrder = -1; return m;
}

// k: las herramientas del mundo (mundo.js)
export function vestirMuralla(k, est, { nuevo, grupo, detalle }) {
  const giganteS = k.t.def.gigante.f * k.t.largo;
  const { t, az } = k, P = {}, B = t.borde, L = t.largo, noche = est === 'noche', nieva = est === 'invierno', otono = est === 'otono', de = (l) => l[Math.floor(az() * l.length)];
  // Lo poco que se repite va junto en una sola malla por pieza: una llamada para toda la vuelta, en vez de una por pieza y casilla
  const sueltas = new Map(), PZ = piezasMuralla(B), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), E = new THREE.Vector3(), EU = new THREE.Euler();
  const junto = (c, x, y, z, { ry = 0, e = 1, inc = 0 } = {}) => (sueltas.get(c) || sueltas.set(c, []).get(c)).push(M.compose(V.set(x, y, z), Q.setFromEuler(EU.set(0, ry, inc, 'YXZ')), E.setScalar(e)).clone());
  let cx = 0, cz = 0; for (let i = 0; i < t.n; i++) { cx += t.x[i] / t.n; cz += t.z[i] / t.n; }
  const torres = TORRES.map((f) => f * L), enTorre = (s, m) => torres.some((q) => Math.abs(t.dif(s, q)) < m), enRuina = (s, l) => RUINAS.some(([a, b, q]) => q === l && s > a * L && s < b * L);
  for (const l of [-1, 1]) {
    k.muro([[0, -0.6], [0, 0.85], [0.75, 0.85], [0.75, -0.7], [1.05, -0.9], [1.05, -3]], l, 'ladrillo'); // ladrillo gris arriba
    k.muro([[1.05, -3], [1.45, -3], [1.45, -4], [3, -19]], l, 'granito'); // y sillares de granito abajo
    for (let s = 9; s < L; s += 17) if (!enTorre(s, 8)) { t.punto(s, l * (B + 1.05), P); junto('gargola', P.x, P.y - 0.3, P.z, { ry: P.rumbo + (l > 0 ? Math.PI : 0) }); }
    k.muro([[-0.03, 0.85], [-0.03, 1], [0.8, 1], [0.8, 0.85]], l, 'claro'); // albardilla (en invierno, la nieve que la cubre)
    for (let s = 1.3; s < L; s += 3) if (!enTorre(s, 5.2) && !(enRuina(s, l) && fbm(s * 0.15, l + 3, 2) > 0.4)) { t.punto(s, l * (B + 0.38), P); k.poner('almena', P.x, P.y + 0.95, P.z, { ry: P.rumbo, c: nieva ? '#f4f8ff' : noche ? '#c8c0d8' : '#ffffff' }); }
    for (let s = 14; s < L; s += noche ? 9 : 46) if (!enTorre(s, 8)) { t.punto(s, l * (B + 1), P); noche ? k.poner('farolillo', P.x, P.y + 0.7, P.z, { ry: P.rumbo + az() * 0.3, c: '#ffffff' }) : junto('banderin', P.x, P.y, P.z, { ry: P.rumbo + az() * 0.3 }); }
  }
  // Atalayas entre torre y torre, alternando de lado, y la terraza de las tres torres juntas
  const fuegos_ = [], humos = [], enciende = (x, y, z, w) => { if (!noche) return; for (let i = 0; i < 3; i++) fuegos_.push([x + (az() - 0.5) * 2, y, z + (az() - 0.5) * 2, w, w * 1.3, az()]); humos.push([x, y + 2, z, w * 2, 34, az()]); };
  const atalayas = (s, l, e, con) => { t.punto(s, l * (B + 6.3), P); junto('atalaya', P.x, P.y - 1 + (e - 1) * 6, P.z, { ry: P.rumbo, e }); const y = P.y - 1 + (e - 1) * 6 + 11 * e; if (con) junto('tejadillo', P.x, y, P.z, { ry: P.rumbo, e }); else enciende(P.x, y, P.z, 4 * e); };
  torres.forEach((s, i) => { const m = (s + (torres[(i + 1) % torres.length] - s + L) % L / 2) % L; if (Math.abs(t.dif(m, giganteS)) > 70 && Math.abs(t.dif(m, 0.745 * L)) > 60) atalayas(m, i % 2 ? 1 : -1, 1, i % 3 === 0); });
  for (const [ds, e, con] of [[-13, 0.8, 0], [0, 1.05, 1], [13, 0.8, 0]]) atalayas(0.745 * L + ds, 1, e, con);
  // Tramos en ruinas: ladrillo caído y matojos
  for (let i = 0; i < 520; i++) { const [a, b, l] = RUINAS[i % RUINAS.length], s = (a + az() * (b - a)) * L, fuera = az() ** 1.6; t.punto(s, l * (B + 0.5 + fuera * 9), P); const y = i % 4 === 0 ? P.y + 0.9 : fuera < 0.1 ? P.y - 1 : k.alt(P.x, P.z);
    if (i % 5) junto('escombro', P.x, i % 4 === 0 ? P.y + 0.9 : y, P.z, { ry: az() * 6, inc: (az() - 0.5) * 0.9, e: 0.6 + az() }); else if (!nieva) k.poner('mata', P.x, y, P.z, { e: 1 + az() * 1.4, ry: az() * 6, c: otono ? '#a86820' : '#5c8434', fijo: 1 }); }
  if (noche) { grupo.add(carteles(fuegos_, 0), carteles(humos, 1)); }
  for (const s of torres) { t.punto(s, 0, P); k.poner('torreM_' + est, P.x, P.y, P.z, { ry: P.rumbo, fijo: 1 }); }
  // Torres lejanas en las cumbres, con su lienzo de muralla
  for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, R = 620 + 240 * fbm(i * 0.7, 3, 2), x = cx + Math.cos(a) * R * 1.2, z = cz + Math.sin(a) * R * 0.95; if (!k.libre(x, z, 60)) continue; const y = k.alt(x, z); junto('torreLejos_' + est, x, y + 8, z, { ry: -a, e: 0.55 }); }
  // Bosque: ladera abajo desde el pie del muro
  const HOJAS = { primavera: ['#ffb8d0', '#ff94bc', '#ffe0ea', '#8cbc48', '#6ca438', '#a4cc54'], otono: ['#e0401c', '#f0801c', '#f4b828', '#b82c18', '#d86018', '#8a8a30'], invierno: ['#a8c0b0', '#c8d8d4'], noche: ['#35506a', '#2c4458', '#6a4a70'] }[est];
  const N = detalle ? 5200 : 1900;
  for (let i = 0; i < N; i++) { const s = az() * L, l = az() < 0.5 ? -1 : 1, e = 7 + az() ** 1.7 * 170; t.punto(s, l * (B + e), P); if (!k.libre(P.x, P.z, 6)) continue; const y = k.alt(P.x, P.z); if (fbm(P.x * 0.012 + 5, P.z * 0.012, 2) < 0.4) continue;
    const r = az(), sube = y > t.enS(t.y, s) - 3 - e * 0.15 ? 1.5 : 0; // cerca del muro no asoman por encima del adarve
    k.poner(nieva ? (r < 0.72 ? 'abeto' : 'arbolSeco') : r < 0.74 ? 'redonda' : 'abeto', P.x, y - 0.6 - sube, P.z, { e: 0.6 + az() * 0.75, ry: az() * 6, c: nieva ? de(HOJAS) : r < 0.74 ? de(HOJAS) : noche ? '#22384a' : '#3c6438' }); }
  // Flores y matas al pie
  if (!nieva) for (let i = 0; i < (detalle ? 2600 : 700); i++) { const s = az() * L, l = az() < 0.5 ? -1 : 1; t.punto(s, l * (B + 4 + az() * 30), P); if (!k.libre(P.x, P.z, 3)) continue; k.poner('mata', P.x, k.alt(P.x, P.z) - 0.2, P.z, { e: 0.9 + az() * 1.7, ry: az() * 6, c: de(est === 'primavera' ? ['#ff78a8', '#ffd040', '#c87cf0', '#7ca83c', '#ff5c70'] : HOJAS) }); }
  for (let i = 0; i < (detalle ? 420 : 160); i++) { const s = az() * L, l = az() < 0.5 ? -1 : 1; t.punto(s, l * (B + 9 + az() * 110), P); if (!k.libre(P.x, P.z, 9)) continue; k.poner('roca', P.x, k.alt(P.x, P.z) - 1.5, P.z, { e: [3 + az() * 5, 3 + az() * 9, 3 + az() * 5], ry: az() * 6, c: nieva ? '#7a8496' : noche ? '#3a3a52' : '#8c8272' }); }
  for (const [c, lista] of sueltas) for (const pz of PZ[c]()) nuevo(G.mergeGeometries(lista.map((m) => pz.geo.clone().applyMatrix4(m))), pz.mat, { sombra: !pz.sinSombra && !pz.mat.isMeshBasicMaterial });
  // Montañas en capas, con niebla entre ellas
  const S = { primavera: ['#5c7a50', '#6c86a0', '#98b0cc', 1.2], otono: ['#8a5430', '#8a6468', '#b08a98', 1.2], invierno: ['#6c7a90', '#8a9cb8', '#aabcd4', 0.34], noche: ['#3a4878', '#4a5490', '#68689c', 1.2] }[est], nieve = ['#eef4ff', '#dce6f8', '#e8eefc'];
  [[1250, 260], [1750, 420], [2350, 640]].forEach(([r, h], i) => k.anillo(r, h, 11 + i * 3, S[i], noche ? '#7a86b8' : nieve[i], 1, [i === 2 ? 0.55 : S[3], 0.4, est === 'primavera' ? '#3f6034' : otono ? '#9a3c1c' : nieva ? '#4a5a70' : '#141c34']));
  const nb = { primavera: '#e4eef6', otono: '#f0c4a4', invierno: '#e4ecf6', noche: '#3a4274' }[est];
  nuevo(...malla(bruma(cx, cz, 1120, -40, 120, nb, 0.85))); if (detalle) nuevo(...malla(bruma(cx, cz, 1600, -20, 190, nb, 0.75)));
  if (est === 'primavera') grupo.add(caen(detalle ? 650 : 260, '#ffc4da', 0.16));
  if (otono) grupo.add(caen(detalle ? 420 : 180, '#f06a18', 0.3));
  if (noche) { grupo.add(fuegos(detalle ? 14 : 8, detalle ? 110 : 60, cx, cz)); }
  function malla(m) { return [m.geometry, m.material, { sombra: false, recibe: false }]; }
}
