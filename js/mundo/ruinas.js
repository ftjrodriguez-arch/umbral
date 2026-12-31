// ruinas.js — La ciudad caída de «Última Avenida»: rascacielos rotos, la torre tumbada, el paso elevado partido, coches calcinados, fuego y humo.
// Todo procedural y quieto, salvo llamas, humo y pavesas, que se mueven en el sombreador con la hora de la carrera.
import * as THREE from 'three';
import { U, material } from './materiales.js';
import * as G from './geometria.js';
import { crearAzar, fbm } from '../nucleo/util.js';

const SIN = -1; // uv de lo que no lleva ventanas
function caja(w, h, d, x, y, z, uv = SIN) { const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z); if (uv === SIN) g.attributes.uv.array.fill(SIN); return g; }
// Hierro retorcido: una varilla quebrada en dos tramos
function varilla(out, x, y, z, az, l = 2.4, tramos = 2) { let p = new THREE.Vector3(x, y, z); for (let i = 0; i < tramos; i++) { const d = new THREE.Vector3(az() - 0.5, 0.5 + az() * 0.5 - i * 0.5, az() - 0.5).normalize(), g = new THREE.CylinderGeometry(0.06, 0.06, l / 2, 3, 1, true).translate(0, l / 4, 0); g.attributes.uv.array.fill(SIN); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); g.translate(p.x, p.y, p.z); out.push(g); p.addScaledVector(d, l / 2); } }

// Un rascacielos roto: forjados a la vista, pilares que acaban a distinta altura y paños de fachada que faltan más cuanto más arriba
export function torreRota(semilla, w = 12, d = 12, pisos = 14, fino = true) { // sin `fino` (teléfono), la mitad de hierros
  const hierro = (g, x, y, z, az, l) => varilla(g, x, y, z, az, l, fino ? 2 : 1);
  const az = crearAzar(semilla), g = [], H = 3.6, nx = Math.max(2, Math.round(w / 6)), nz = Math.max(2, Math.round(d / 6)), alto = [], corte = az() * 6.28;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { // cada pilar, a su altura: la rotura baja en diagonal hacia un lado
    const x = (i / nx - 0.5) * w, z = (j / nz - 0.5) * d, h = H * pisos * Math.min(1, 0.72 + 0.34 * az() + 0.18 * ((x * Math.cos(corte)) / w + (z * Math.sin(corte)) / d));
    alto[i * 10 + j] = h; g.push(caja(0.6, h, 0.6, x * 0.96, 0, z * 0.96)); for (let k = 0; k < (fino ? 2 : 1); k++) hierro(g, x * 0.96, h, z * 0.96, az); }
  const hay = (p) => Math.max(...alto.filter(Boolean)) > p * H;
  for (let p = 1; p <= pisos && hay(p); p++) { // forjado por celdas: arriba quedan a medias
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const m = [alto[i * 10 + j], alto[(i + 1) * 10 + j], alto[i * 10 + j + 1], alto[(i + 1) * 10 + j + 1]]; if (Math.min(...m) < p * H - 0.4 && az() < 0.75) continue;
      const cx = ((i + 0.5) / nx - 0.5) * w, cz = ((j + 0.5) / nz - 0.5) * d, roto = p * H > Math.min(...m) - H ? 0.55 + az() * 0.45 : 1; g.push(caja(w / nx * roto, 0.32, d / nz * roto, cx, p * H - 0.32, cz));
      if (roto < 1) hierro(g, cx + w / nx * roto / 2, p * H - 0.2, cz, az, 1.8); } }
  // Fachada: cuatro caras, paño a paño
  for (let c = 0; c < 4; c++) { const eje = c % 2, largo = eje ? d : w, n = eje ? nz : nx, fuera = (eje ? w : d) / 2, sg = c < 2 ? 1 : -1;
    for (let p = 0; p < pisos; p++) for (let i = 0; i < n; i++) { const a = eje ? [c < 2 ? nx : 0, i] : [i, c < 2 ? nz : 0], b = eje ? [a[0], i + 1] : [i + 1, a[1]]; if (Math.min(alto[a[0] * 10 + a[1]], alto[b[0] * 10 + b[1]]) < (p + 1) * H - 0.6) continue; if (az() < 0.1 + 0.62 * (p / pisos) ** 1.5) continue;
      const q = new THREE.PlaneGeometry(largo / n, H - 0.32), uv = q.attributes.uv, u0 = i * largo / n + c * 40; for (let k = 0; k < 4; k++) uv.setXY(k, u0 + uv.getX(k) * largo / n, p * H + uv.getY(k) * (H - 0.32));
      q.translate(0, p * H + (H - 0.32) / 2, fuera * 0.99); if (eje) q.rotateY(sg * Math.PI / 2); else if (sg < 0) q.rotateY(Math.PI); q.translate(eje ? 0 : (i + 0.5) * largo / n - largo / 2, 0, eje ? (i + 0.5) * largo / n - largo / 2 : 0); g.push(q); } }
  return G.mergeGeometries(g);
}
export const matRuina = () => material('ruina', { color: '#8c847c', roughness: 0.9, side: THREE.DoubleSide });
// Autobús quemado: caja alargada con los huecos de las ventanas y las ruedas sin goma
function autobus() { const g = [caja(2.5, 1.15, 11, 0, 0.5, 0), caja(2.5, 0.22, 11, 0, 2.75, 0)]; for (let i = 0; i <= 8; i++) for (const l of [-1.18, 1.18]) g.push(caja(0.14, 1.1, i % 4 ? 0.16 : 0.5, l, 1.65, -5.35 + i * 1.34)); g.push(caja(2.5, 1.1, 0.2, 0, 1.65, -5.4), caja(2.5, 0.5, 0.2, 0, 1.65, 5.4)); for (const x of [-1.15, 1.15]) for (const z of [-3.6, 3.4]) g.push(new THREE.CylinderGeometry(0.52, 0.52, 0.34, 10).rotateZ(Math.PI / 2).translate(x, 0.52, z)); return G.mergeGeometries(g.map((q) => (q.attributes.uv.array.fill(SIN), q))); }

export const piezasRuinas = (fino) => ({
  ...Object.fromEntries([['ruinaA', 3, 13, 11, 16], ['ruinaB', 8, 16, 12, 11], ['ruinaC', 15, 10, 10, 21], ['ruinaD', 22, 14, 14, 7]].map(([n, ...a]) => [n, () => [{ geo: torreRota(...a, fino), mat: matRuina(), sinSombra: 1 }]])),
  autobus: () => [{ geo: autobus(), mat: material('muro', { color: '#4a2e22', roughness: 0.75, metalness: 0.45 }, { uCapa: { value: new THREE.Vector3(3, 0.5, 0.8) } }) }],
});
const ANCHO = { ruinaA: 8.5, ruinaB: 10, ruinaC: 7.1, ruinaD: 9.9 }, TIPOS = Object.keys(ANCHO);

// Carteles que miran a la cámara: llama, humo y polvo. d = [x, y, z, ancho, alto, semilla]
export function carteles(d, modo) {
  const q = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const a = new Float32Array(d.length * 4), b = new Float32Array(d.length * 2); d.forEach((v, i) => { a.set(v.slice(0, 4), i * 4); b.set(v.slice(4), i * 2); }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = d.length;
  const F = [ // llama
    'float n=texture2D(uRuidoTex,vec2(v.x*.6+s,v.y*.45-uTiempo*.75)).r*.65+texture2D(uRuidoTex,vec2(v.x*1.4-s,v.y*1.1-uTiempo*1.5)).a*.35; float f=smoothstep(.16,.62,(1.-abs(v.x-.5)*2.)*(1.-v.y)*1.25+(n-.5)*1.5-.08)*smoothstep(0.,.08,v.y); if(f<.01) discard; vec3 c=mix(vec3(1.8,.22,.02),vec3(5.,2.3,.45),smoothstep(.45,.95,f*(1.-v.y*.6))); gl_FragColor=vec4(c*f*(1.-nie*.7),1.);',
    // humo negro: sube, se ensancha y se tumba con el viento
    'float n=texture2D(uRuidoTex,vec2(v.x*.8+s,v.y*1.6-uTiempo*.045)).r*.6+texture2D(uRuidoTex,vec2(v.x*2.+s,v.y*4.-uTiempo*.11)).a*.4; float an=.14+.34*v.y; float f=smoothstep(an,an*.25,abs(v.x-.5-(n-.5)*.5))*smoothstep(.32,.7,n)*smoothstep(0.,.05,v.y)*smoothstep(1.,.55,v.y); if(f<.01) discard; vec3 c=mix(vec3(.55,.14,.03),vec3(.028,.022,.022),smoothstep(0.,.2,v.y)); gl_FragColor=vec4(mix(c,nCol,nie*.75),f*.9);',
    // polvo a ras de suelo
    'float n=texture2D(uRuidoTex,vec2(v.x*.5+s+uTiempo*.02,v.y*.5)).r*.7+texture2D(uRuidoTex,v*1.7-uTiempo*.03).a*.3; float f=smoothstep(.5,.0,length(v-vec2(.5,.35)))*smoothstep(.3,.7,n)*smoothstep(0.,.2,v.y)*smoothstep(3.,14.,dist); if(f<.01) discard; gl_FragColor=vec4(mix(vec3(.3,.21,.16),nCol,nie),f*.34);'][modo];
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: modo ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { uRuidoTex: U.uRuidoTex, uTiempo: U.uTiempo, nCol: U.nCol, nPar: U.nPar },
    vertexShader: `attribute vec4 aP; attribute vec2 aT; uniform float uTiempo; uniform vec4 nPar; varying vec2 v; varying float s,nie,dist; void main(){ v=uv; s=aT.y; vec3 o=aP.xyz; vec2 a=cameraPosition.xz-o.xz; dist=length(a); vec2 r=normalize(vec2(a.y,-a.x)); float w=aP.w, h=aT.x; vec3 p=o+vec3(r.x,0.,r.y)*position.x*w+vec3(0.,position.y*h,0.); ${modo === 1 ? 'p.x+=uv.y*uv.y*h*.28; p.z+=uv.y*uv.y*h*.1;' : modo === 2 ? 'p.x+=sin(uTiempo*.35+aT.y*9.)*2.5;' : ''} nie=1.-exp(-dist*nPar.x*.5); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D uRuidoTex; uniform float uTiempo; uniform vec3 nCol; uniform vec4 nPar; varying vec2 v; varying float s,nie,dist; void main(){ ${F} }` }));
  m.frustumCulled = false; m.renderOrder = [5, 3, 4][modo]; return m;
}
// Pavesas y ceniza encendida alrededor de la cámara: una caja que se repite
export function pavesas(n) {
  const az = crearAzar(77), q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
  const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = az(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTiempo: U.uTiempo },
    vertexShader: 'attribute vec4 aS; uniform float uTiempo; varying vec2 v; varying float k; void main(){ vec3 B=vec3(60.,22.,60.); vec3 p=aS.xyz*B+uTiempo*vec3(2.2,1.1+aS.w,.8)+vec3(sin(uTiempo*2.+aS.w*40.),sin(uTiempo*1.3+aS.x*30.),cos(uTiempo*1.7+aS.y*20.))*.5; p=mod(p-cameraPosition+B*.5,B)+cameraPosition-B*.5; vec4 e=viewMatrix*vec4(p,1.); float r=.025+.045*aS.w*aS.w; e.xy+=position.xy*r; v=position.xy*2.; k=(.6+.4*sin(uTiempo*9.+aS.w*60.))*smoothstep(1.5,5.,-e.z); gl_Position=projectionMatrix*e; }',
    fragmentShader: 'varying vec2 v; varying float k; void main(){ float r=max(0.,1.-dot(v,v)); gl_FragColor=vec4(vec3(5.,1.5,.2)*r*k,1.); }' }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}

// k: las herramientas del mundo (mundo.js); o: { nuevo, grupo, aparcados, detalle }
export function vestirRuinas(k, o) {
  const { t, az } = k, L = t.largo, llamas = [], humos = [], polvos = [], ocupado = [];
  const libre = (x, z, r) => k.libre(x, z, r) && !ocupado.some((q) => Math.hypot(x - q[0], z - q[1]) < r + q[2]);
  const fuego = (x, y, z, w, semilla = az()) => { for (let i = 0; i < 3; i++) llamas.push([x + (az() - 0.5) * w * 0.6, y - 0.15, z + (az() - 0.5) * w * 0.6, w * (0.6 + az() * 0.6), w * (0.9 + az() * 0.9), semilla + i * 0.31]); };
  const humo = (x, y, z, w, h) => humos.push([x, y, z, w, h, az()]);
  const suelta = (s, d, P = {}) => t.punto(s, d, P);
  for (const l of [-1, 1]) k.muro([[0, -1.2], [0, 0.55], [0.18, 0.75], [0.55, 0.62], [0.9, -2.5]], l, 'hormigon', { alto: (s) => 0.55 + 0.95 * fbm(s * 0.11 + l * 5, 3, 2) });
  // La plaza (donde la avenida se ensancha) y la torre tumbada quedan despejadas
  const sPlaza = 0.085 * L, sTorre = 0.05 * L, sPuente = t.rampas[0]?.s ?? 0.45 * L;
  { const c = suelta(sPlaza, 0); ocupado.push([c.x, c.z, t.borde * t.ancha(sPlaza) + 12]); }
  // La torre caída: se apoya en el edificio de enfrente y se pasa por debajo
  { const c = suelta(sTorre, 0), w = t.borde * t.ancha(sTorre) + 13, g = torreRota(41, 10, 10, 15), m = new THREE.Matrix4().makeRotationZ(-Math.PI / 2 + 0.3);
    g.applyMatrix4(m); g.computeBoundingBox(); const bb = g.boundingBox, lx = (bb.min.x + bb.max.x) / 2; g.translate(-lx, 0, 0); g.applyMatrix4(new THREE.Matrix4().makeRotationY(c.rumbo)); g.translate(c.x, c.y + 19 - (bb.min.y + bb.max.y) / 2, c.z); o.nuevo(g, matRuina(), { sombra: false });
    for (const l of [-1, 1]) { const p = suelta(sTorre, l * w, {}); ocupado.push([p.x, p.z, 11]); if (l > 0) k.poner('ruinaD', p.x, p.y - 1, p.z, { fijo: 1, e: [1, 1.05, 1], ry: p.rumbo }); else for (let i = 0; i < 9; i++) k.poner('roca', p.x + (az() - 0.5) * 9, p.y - 1, p.z + (az() - 0.5) * 9, { fijo: 1, e: 2 + az() * 3, ry: az() * 6, c: '#6d645d' }); fuego(p.x, p.y + (l > 0 ? 24 : 1), p.z, 7); humo(p.x, p.y + (l > 0 ? 26 : 3), p.z, 34, 90); } }
  // Paso elevado partido, sobre el salto: dos tramos que llegan de los lados y se quedan cortados sobre los bordes
  { const s = sPuente + (t.rampas[0]?.largo ?? 20) + 14, c = suelta(s, 0), w = t.borde * t.ancha(s), at = new THREE.Matrix4().makeRotationY(c.rumbo).setPosition(c.x, c.y, c.z), g = [];
    for (const l of [-1, 1]) { const a = w * (l > 0 ? 0.55 : 0.82), b = w + 46, y = 11.5; g.push(caja(b - a, 0.9, 9, l * (a + b) / 2, y, 0), caja(b - a, 0.8, 0.35, l * (a + b) / 2, y + 0.9, 4.3), caja((b - a) * 0.7, 0.8, 0.35, l * (b - (b - a) * 0.35), y + 0.9, -4.3));
      for (let x = w + 4; x < b; x += 14) g.push(caja(2.2, y + 4, 2.6, l * x, -4, 0)); for (let i = 0; i < 14; i++) varilla(g, l * a, y + 0.15 + az() * 0.6, -4 + i * 0.6, az, 2.6);
      const q = new THREE.Vector3(l * (a + 1.5), y + 0.9, -2).applyMatrix4(at); fuego(q.x, q.y, q.z, 2.6); humo(q.x, q.y + 1, q.z, 14, 45); }
    const u = G.mergeGeometries(g); u.applyMatrix4(at); o.nuevo(u, material('muro', { color: '#7d756e', roughness: 0.85 }, { uCapa: { value: new THREE.Vector3(3, 0.22, 0.8) } }));
    for (let i = 0; i < 26; i++) { const l = i % 2 ? 1 : -1, p = suelta(s + (az() - 0.5) * 16, l * (t.borde + 2.5 + az() * 7), {}); k.poner('roca', p.x, p.y - 0.6, p.z, { e: [0.8 + az() * 2.4, 0.4 + az(), 0.8 + az() * 2], ry: az() * 6, c: '#77706a' }); } }
  // Avenida de rascacielos: primera fila pegada, segunda detrás y mayor
  for (const l of [-1, 1]) for (const [paso, de, a, esc, prob] of [[25, 6, 12, 1, o.detalle ? 0.92 : 0.85], [34, 34, 60, 1.35, o.detalle ? 0.85 : 0.55], [62, 90, 130, 1.9, o.detalle ? 0.85 : 0.5]]) for (let s = 4; s < L; s += paso) {
    if (az() > prob) continue; const n = TIPOS[Math.floor(az() * 4)], e = esc * (0.8 + az() * 0.35), r = ANCHO[n] * e, q = suelta(s + az() * 6, l * (t.borde * t.ancha(s) + r * 0.75 + de + az() * (a - de)), {});
    if (!libre(q.x, q.z, r * 0.75)) continue; ocupado.push([q.x, q.z, r * 0.7]); const y = k.alt(q.x, q.z) - 1.5, inc = az() < 0.16 ? (az() - 0.5) * 0.42 : 0;
    k.poner(n, q.x, y, q.z, { fijo: 1, e: [e, e * (paso === 25 ? 0.45 + az() * 0.7 : 0.75 + az() * 0.6), e], ry: q.rumbo + Math.floor(az() * 4) * Math.PI / 2 + (az() - 0.5) * 0.25, inc, c: ['#ffffff', '#d9c6b4', '#b9bcb4', '#c9a797'][Math.floor(az() * 4)] });
    for (let i = 0; i < 4; i++) k.poner('roca', q.x + (az() - 0.5) * r * 2, y + 0.6, q.z + (az() - 0.5) * r * 2, { e: 0.8 + az() * 2.2, ry: az() * 6, c: '#6a625b' });
    if (paso === 25 && az() < 0.24) { const c = suelta(s, 0), dx = c.x - q.x, dz = c.z - q.z, m = Math.hypot(dx, dz), y2 = c.y + 2 + az() * 16; fuego(q.x + dx / m * r * 0.72, y2, q.z + dz / m * r * 0.72, 3.4 + az() * 2); if (az() < 0.4) humo(q.x + dx / m * r * 0.5, y2 + 2, q.z + dz / m * r * 0.5, 16, 55); }
    if (paso === 62 && az() < 0.55) { humo(q.x, y + 6, q.z, 30 + az() * 20, 110 + az() * 70); fuego(q.x, y + 3, q.z, 12); } }
  // Coches y autobuses calcinados en los márgenes, entre escombros
  for (let s = 14, i = 0; s < L - 40; s += 9 + az() * 13, i++) { if (t.enTunel(s)) continue; const l = az() < 0.5 ? -1 : 1, bus = i % 7 === 3, q = suelta(s, l * (t.borde * t.ancha(s) + (bus ? 3.6 : 3) + az() * 1.6), {}), ry = q.rumbo + (az() - 0.5) * (bus ? 0.5 : 2.6), y = k.alt(q.x, q.z);
    if (!k.libre(q.x, q.z, 1.2)) continue; if (bus) k.poner('autobus', q.x, y - 0.1, q.z, { fijo: 1, ry, inc: az() < 0.3 ? l * 0.22 : 0, c: ['#ffffff', '#c8a090', '#8a8a86'][i % 3] }); else o.aparcados.push({ x: q.x, y: y - 0.08, z: q.z, ry, n: Math.floor(az() * 3), c: 0, quemado: 1 });
    if (az() < 0.2) { fuego(q.x, y + 0.8, q.z, 1.6 + az()); humo(q.x, y + 1.6, q.z, 5, 18); } }
  for (let i = 0; i < (o.detalle ? 2200 : 700); i++) { const s = az() * L, l = az() < 0.5 ? -1 : 1, q = suelta(s, l * (t.borde * t.ancha(s) + 1.2 + az() * az() * 14), {}); if (!t.enTunel(s) && k.libre(q.x, q.z, 0.4)) k.poner('canto', q.x, k.alt(q.x, q.z) - 0.1, q.z, { ry: az() * 6, e: [0.3 + az(), 0.2 + az() * 0.5, 0.3 + az()], c: ['#7a716a', '#5c5450', '#8d6a58'][i % 3] }); }
  // Farolas dobladas, unas encendidas y otras no
  for (let s = 30, i = 0; s < t.tunel.a; s += 34, i++) { const l = i % 2 ? 1 : -1, q = suelta(s, l * (t.borde * t.ancha(s) + 1.4), {}); k.poner(i % 3 ? 'poste' : 'farol', q.x, q.y - 0.3, q.z, { fijo: 1, ry: q.rumbo + (l > 0 ? 0 : Math.PI), inc: (az() - 0.5) * 0.7, e: i % 3 ? [0.18, 5 + az() * 3, 0.18] : 1, c: '#3a3735' }); }
  for (let s = 0; s < L; s += 16) { const l = az() < 0.5 ? -1 : 1, q = suelta(s, l * (t.borde * t.ancha(s) + 1 + az() * 7), {}); if (!t.enTunel(s)) polvos.push([q.x, q.y - 0.6, q.z, 14 + az() * 10, 3.5 + az() * 3, az()]); }
  // La plaza: un monumento partido en el centro y lo que ardió alrededor
  { const w = t.borde * t.ancha(sPlaza); for (const l of [-1, 1]) for (let i = -2; i <= 2; i++) { const q = suelta(sPlaza + i * 13, l * (w + 4.5), {}), alto = az() < 0.5 ? 1 : 0.3 + az() * 0.4; k.poner('columna', q.x, q.y - 0.8, q.z, { fijo: 1, ry: az(), e: [1.3, alto, 1.3], c: '#b0a498' }); if (i % 2 === 0) { fuego(q.x, q.y - 0.8 + 12 * alto, q.z, 2.4); } }
    const q = suelta(sPlaza, -(w + 16), {}); k.poner('columna', q.x, q.y - 1, q.z, { fijo: 1, e: [3, 3.2, 3], c: '#a89c90' }); k.poner('roca', q.x + 4, q.y + 1, q.z + 6, { fijo: 1, e: 5, c: '#8a8078' }); humo(q.x + 6, q.y, q.z + 8, 22, 80); fuego(q.x + 5, q.y, q.z + 7, 6); }
  // El horizonte: una corona de torres lejanas y, al fondo de la salida, dos gigantes apoyadas una en otra
  let cx = 0, cz = 0; for (let i = 0; i < t.n; i++) { cx += t.x[i] / t.n; cz += t.z[i] / t.n; }
  for (let i = 0; i < (o.detalle ? 90 : 55); i++) { const a = i * 6.283 / (o.detalle ? 90 : 55) + az() * 0.05, R = 760 + az() * 420, x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R, e = 3 + az() * 2.6; k.poner(TIPOS[i % 4], x, -12, z, { fijo: 1, e: [e, e * (0.9 + az() * 0.9), e], ry: az() * 6, inc: az() < 0.2 ? (az() - 0.5) * 0.35 : 0, c: '#8a807c' }); if (i % 9 === 4) humo(x * 0.93 + cx * 0.07, 20, z * 0.93 + cz * 0.07, 80, 330); }
  { const q = t.punto(0, 0, {}), x = q.x + q.tx * 620 + q.tz * 60, z = q.z + q.tz * 620 - q.tx * 60, m = matRuina();
    for (const l of [-1, 1]) { const g = torreRota(60 + l, 34, 34, l > 0 ? 78 : 66); g.applyMatrix4(new THREE.Matrix4().makeRotationZ(l * 0.3)); g.applyMatrix4(new THREE.Matrix4().makeRotationY(q.rumbo)); g.translate(x + q.tz * l * 82, -15, z - q.tx * l * 82); o.nuevo(g, m, { sombra: false }); }
    fuego(x, 150, z, 34); humo(x, 165, z, 110, 300); }
  o.grupo.add(carteles(llamas, 0), carteles(humos, 1), carteles(polvos, 2), pavesas(o.detalle ? 420 : 200));
}
