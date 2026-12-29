// restos.js — Lo que se rompe y lo que queda marcado: agujeros de bala, quemaduras, piezas que saltan y objetos de la pista que se derriban.
// Solo se ve: no frena, no puntúa y no cambia la carrera, así que cada aparato puede dibujar los suyos.
import * as THREE from 'three';
import { U, material } from './materiales.js';
import { mergeGeometries } from './geometria.js';
import { lim } from '../nucleo/util.js';

const R = Math.random, EJE = new THREE.Vector3(0, 0, 1), NADA = new THREE.Matrix4().makeScale(0, 0, 0);
const v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Vector3(), m4 = new THREE.Matrix4(), mI = new THREE.Matrix4();

// ── Marcas ── aM: tipo (0 agujero en chapa, 1 en asfalto, 2 quemadura, 3 desconchón en muro) y semilla
const VIDA_ALFA = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }; // el alfa del lienzo dice qué se emborrona con la velocidad: no se toca
let matMarca = null;
const marcaMat = () => matMarca ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, ...VIDA_ALFA, uniforms: { uRuidoTex: U.uRuidoTex, uCielo: U.uCielo, uSolCol: U.uSolCol },
  vertexShader: 'attribute vec2 aM; varying vec2 vU,vM; varying float vL; void main(){ vU=position.xy*2.; vM=aM; vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); vL=length(p.xyz); gl_Position=projectionMatrix*p; }',
  fragmentShader: `uniform sampler2D uRuidoTex; uniform vec3 uCielo,uSolCol; varying vec2 vU,vM; varying float vL; void main(){
    float an=atan(vU.y,vU.x), r=length(vU), no=texture2D(uRuidoTex,vec2(an*.32+vM.y,vM.y*3.)).a, n2=texture2D(uRuidoTex,vU*.13+vM.y).a; vec3 luz=uCielo*.55+uSolCol*.12, c; float a;
    if(vM.x<.5){ float b=.30+.12*no, pica=smoothstep(.95,.35,r+(no-.5)*.9); c=mix(vec3(.62)*luz,vec3(.004),smoothstep(b+.05,b-.05,r)); c=mix(c,vec3(.95)*luz,smoothstep(.09,.0,abs(r-b-.07))*(.45+.55*vU.y)); a=max(smoothstep(b+.16,b+.08,r),pica*.85*step(.42,no)); }
    else if(vM.x<1.5){ c=vec3(.012); a=smoothstep(.34,.2,r)+.55*smoothstep(1.,.3,r+(no-.5)*1.1); }
    else if(vM.x>2.5){ float b=.2+.1*no, q=r+(no-.5)*.7; c=mix(vec3(.27,.255,.235)*luz*(.6+.8*n2),vec3(.006),smoothstep(b+.07,b-.03,r)); a=max(smoothstep(b+.1,b,r),.8*smoothstep(.72,.42,q)); }
    else { c=vec3(.006,.005,.005); a=.88*smoothstep(1.,.15,r+(no-.5)*.55+(n2-.5)*.5); }
    bool le=vM.x>1.5&&vM.x<2.5; a*=smoothstep(le?190.:70.,le?90.:30.,vL); if(a<.01) discard; gl_FragColor=vec4(c,min(a,1.)); }` });
function capaMarcas(max) {
  const g = new THREE.PlaneGeometry(1, 1), a = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2), m = new THREE.InstancedMesh(g, marcaMat(), max); g.setAttribute('aM', a); m.count = 0; m.frustumCulled = false; m.layers.set(1); m.renderOrder = 2; let sig = 0;
  return { malla: m, limpia() { m.count = sig = 0; }, pon(p, nor, tam, tipo) { const i = sig % max; sig++; q.setFromUnitVectors(EJE, nor).multiply(q2.setFromAxisAngle(EJE, R() * 6.28)); m.setMatrixAt(i, m4.compose(p, q, e.set(tam, tam, tam))); a.setXY(i, tipo, R()); a.needsUpdate = m.instanceMatrix.needsUpdate = true; m.count = Math.min(max, sig); }, soltar() { m.removeFromParent(); g.dispose(); m.dispose(); } };
}
// Puntos repartidos por la chapa de cada modelo, con su dirección: ahí se clavan las balas
const chapas = new Map();
function chapaDe(vista, modelo) {
  if (chapas.has(modelo)) return chapas.get(modelo); const L = []; vista.grupo.updateMatrixWorld(true); mI.copy(vista.caja.matrixWorld).invert();
  vista.caja.traverse((o) => { if (!o.isMesh || o.userData.sombra || o.material !== vista.pintura) return; const p = o.geometry.attributes.position, k = o.geometry.attributes.normal, ix = o.geometry.index, T = (ix ? ix.count : p.count) / 3; m4.multiplyMatrices(mI, o.matrixWorld); const N = new THREE.Matrix3().getNormalMatrix(m4);
    for (let i = 0; i < 500; i++) { const t = Math.floor(R() * T) * 3, a = [0, 1, 2].map((j) => ix ? ix.getX(t + j) : t + j), P = new THREE.Vector3(), D = new THREE.Vector3(); for (const j of a) { P.add(v.fromBufferAttribute(p, j)); D.add(n.fromBufferAttribute(k, j)); } P.divideScalar(3).applyMatrix4(m4); D.applyMatrix3(N).normalize(); if (P.y > 0.25) L.push({ P: P.addScaledVector(D, 0.006), D }); } });
  chapas.set(modelo, L); return L;
}

// ── Objetos que se derriban ──
const pinta = (g, c) => { const k = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([k.r, k.g, k.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const caja = (x, y, z, a, h, b, c) => pinta(new THREE.BoxGeometry(a, h, b).translate(x, y, z), c);
const FORMA = {
  cono: () => { const f = (y0, y1, c) => { const r = (y) => 0.17 * (1 - y / 0.82) + 0.018; return pinta(new THREE.CylinderGeometry(r(y1), r(y0), y1 - y0, 18, 1).translate(0, (y0 + y1) / 2, 0), c); }; return mergeGeometries([caja(0, 0.02, 0, 0.44, 0.04, 0.44, '#1a1614'), f(0.04, 0.3, '#ff4a12'), f(0.3, 0.44, '#f4f1ea'), f(0.44, 0.56, '#ff4a12'), f(0.56, 0.66, '#f4f1ea'), f(0.66, 0.78, '#ff4a12')]); },
  valla: () => mergeGeometries([0, 1, 2, 3, 4, 5].map((i) => caja(-0.833 + i * 0.333, 0.78, 0, 0.333, 0.3, 0.05, i % 2 ? '#f2eee6' : '#d5281b')).concat([0, 1, 2, 3, 4, 5].map((i) => caja(-0.833 + i * 0.333, 0.36, 0, 0.333, 0.2, 0.05, i % 2 ? '#d5281b' : '#f2eee6')), [-0.8, 0.8].flatMap((x) => [caja(x, 0.5, 0.03, 0.07, 1.0, 0.06, '#8d9298'), caja(x, 0.03, 0, 0.09, 0.06, 0.7, '#8d9298')]))),
  bidon: () => mergeGeometries([[0.3, 0.88, 0.44, '#b8461e'], [0.315, 0.05, 0.03, '#7a2f16'], [0.315, 0.05, 0.3, '#d8602c'], [0.315, 0.05, 0.6, '#d8602c'], [0.315, 0.05, 0.86, '#7a2f16'], [0.302, 0.16, 0.45, '#efe6d2']].map(([r, h, y, c]) => pinta(new THREE.CylinderGeometry(r, r, h, 20).translate(0, y, 0), c))),
  caja: () => mergeGeometries([caja(0, 0.4, 0, 0.72, 0.74, 0.72, '#a8793f'), ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [caja(a * 0.36, 0.4, b * 0.36, 0.1, 0.8, 0.1, '#c99a58'), caja(0, 0.4 + a * 0.35, b * 0.37, 0.8, 0.1, 0.06, '#c99a58'), caja(b * 0.37, 0.4 + a * 0.35, 0, 0.06, 0.1, 0.8, '#c99a58')]))]),
  panel: () => flecha(1), panelIzq: () => flecha(-1),
};
function flecha(l) { const L = [caja(-0.55, 0.45, -0.04, 0.06, 0.9, 0.06, '#8d9298'), caja(0.55, 0.45, -0.04, 0.06, 0.9, 0.06, '#8d9298'), caja(0, 1.05, 0, 1.5, 0.9, 0.05, '#0c0c0e')]; for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.2, 0.52, 0.03); g.rotateZ(s * l * 0.72).translate(0, 1.05 + s * 0.17, 0.03); L.push(pinta(g, '#ffc21c')); } return mergeGeometries(L); } // panel de curva: la punta mira a la derecha (1) o a la izquierda (−1) de quien llega
const RADIO = { bidon: 0.4, caja: 0.5, cono: 0.3, valla: 0.9, panel: 0.75, panelIzq: 0.75 }, ALTO = { bidon: 0.44, caja: 0.4, cono: 0.3, valla: 0.5, panel: 0.8, panelIzq: 0.8 };

export function crearRestos(esc, t, az, densidad = 1) {
  const grupo = new THREE.Group(), suelo = capaMarcas(Math.round(140 * densidad)), enCoche = new Map(), P = {}; esc.add(grupo); grupo.add(suelo.malla);
  // Objetos: conos antes de cada rampa y sueltos por el borde, vallas, y paneles por fuera de las curvas
  const tipos = {}, L = []; let activo = true;
  let pilas = 0; const pon = (tipo, s, d, giro = 0, h = 0, pila = 0) => { if (t.enTunel(s) || t.dif(s, 0) > -30 && t.dif(s, 0) < 30 || t.altRampa(s, d) > 0.02) return; t.punto(s, d, P); L.push({ tipo, pila, s: t.vuelta(s), d, x: P.x, y: P.y + h, z: P.z, q: new THREE.Quaternion().setFromAxisAngle(v.set(0, 1, 0), P.rumbo + giro), v: null, w: null }); };
  for (const r of t.rampas) for (let i = 1; i <= 4; i++) for (const l of [-1, 1]) pon('cono', r.s - i * 5, l * (t.medio - 0.35 - (4 - i) * 0.22));
  for (let s = 90; s < t.largo - 120; s += 150 + az() * 120) { const l = az() < 0.5 ? -1 : 1; const u = az(); if (u < 0.34) { const q = u < 0.17 ? 'bidon' : 'caja', a = q === 'caja' ? 0.84 : 0.64, H = q === 'caja' ? 0.8 : 0.89, n = ++pilas; for (let f = 0; f < 3; f++) for (let i = 0; i < 3 - f; i++) pon(q, s + (i - (2 - f) / 2) * a, l * (t.borde - 0.62), (az() - 0.5) * 0.2, f * H, n); } else if (!t.def.tierra) if (u < 0.7) for (let i = 0; i < 4; i++) pon('cono', s + i * 3.2, l * (t.borde - 1.2)); else for (let i = 0; i < 2; i++) pon('valla', s + i * 2.6, l * (t.borde - 0.55), Math.PI / 2); }
  if (!t.def.tierra) for (let s = 40; s < t.largo - 60; s += 13) { const c = t.curvatura(s); if (Math.abs(c) > 0.0095) pon(c > 0 ? 'panel' : 'panelIzq', s, -Math.sign(c) * (t.borde - 0.35), Math.PI); }
  L.sort((a, b) => a.s - b.s);
  for (const k of Object.keys(FORMA)) { const l = L.filter((o) => o.tipo === k), g = FORMA[k](); g.deleteAttribute('uv'); const m = new THREE.InstancedMesh(g, material('muro', { vertexColors: true, roughness: 0.5 }), Math.max(1, l.length)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.layers.set(1); m.count = l.length; l.forEach((o, i) => { o.i = i; o.m = m; m.setMatrixAt(i, m4.compose(v.set(o.x, o.y, o.z), o.q, e.set(1, 1, 1))); }); tipos[k] = m; grupo.add(m); }

  // ── Piezas sueltas ── trozos de chapa doblada, y las ruedas y las armas del propio coche
  const NC = Math.round(60 * densidad), gc = new THREE.PlaneGeometry(0.8, 0.55, 4, 3); { const p = gc.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, x + 0.07 * Math.sin(y * 9 + 1), y + 0.06 * Math.sin(x * 11), 0.22 * x * x + 0.09 * Math.sin(x * 7 + y * 6)); } gc.deleteAttribute('uv'); gc.computeVertexNormals(); }
  const trozos = new THREE.InstancedMesh(gc, material('muro', { roughness: 0.42, metalness: 0.5, side: THREE.DoubleSide }), NC); trozos.frustumCulled = false; trozos.castShadow = true; for (let i = 0; i < NC; i++) { trozos.setMatrixAt(i, NADA); trozos.setColorAt(i, new THREE.Color('#888')); } grupo.add(trozos);
  trozos.visible = false; let mira = 0; const cuerpos = Array(NC).fill(null), sueltas = []; let sigC = 0; const tinte = new THREE.Color();

  // Un cuerpo: cae, rebota en la calzada y en los muros, y se va parando
  function mueve(c, dt) {
    if (c.quieto) return; c.v.y -= 9.8 * c.g * dt; c.p.addScaledVector(c.v, dt); const k = t.cercano(c.p.x, c.p.z, c.s); c.s = k.s; const b = t.borde - c.r;
    if (Math.abs(k.d) > b && c.p.y < t.altura(k.s, b) + 1.4) { t.punto(k.s, Math.sign(k.d) * b, P); const nx = P.tz * Math.sign(k.d), nz = -P.tx * Math.sign(k.d), h = c.v.x * nx + c.v.z * nz; if (h < 0) { c.v.x -= 1.4 * h * nx; c.v.z -= 1.4 * h * nz; } c.p.x = P.x; c.p.z = P.z; k.d = Math.sign(k.d) * b; }
    const y = t.altura(k.s, k.d) + c.r * 0.8;
    if (c.p.y < y) { c.p.y = y; if (c.v.y < 0) c.v.y *= -0.38; const f = Math.exp(-dt * 5); c.v.x *= f; c.v.z *= f; c.w.multiplyScalar(Math.exp(-dt * 4)); if (c.v.lengthSq() < 0.3) c.quieto = true; }
    const w = c.w.length(); if (w > 0.01) c.q.premultiply(q.setFromAxisAngle(v.copy(c.w).divideScalar(w), w * dt)).normalize();
  }
  // Chapas de la carrocería que saltan: fondo fijo de mallas, y la geometría la pone el coche
  const fondo = Array.from({ length: 8 }, () => new THREE.Mesh()); let sigF = 0;
  // Trozos de chapa del color del coche (uno de cada tres, oscuro), desde un punto
  function astillas(x, y, z, vx, vz, color, n, tam = 1, g = 1, s = 0) {
    if (!activo) return; for (let i = 0; i < n * densidad; i++) { const j = sigC++ % NC, a = R() * 6.28, f = (3 + R() * 7) * tam; cuerpos[j] = cuerpo(v.set(x + Math.cos(a) * 0.7 * tam, y + R() * 0.6, z + Math.sin(a) * 0.7 * tam), new THREE.Vector3(vx + Math.cos(a) * f, (4 + R() * 7) * tam, vz + Math.sin(a) * f), 0.12, g, s); cuerpos[j].e = (0.5 + R() * 0.9) * tam; trozos.setColorAt(j, tinte.set(i % 3 ? color : '#141416')); } trozos.instanceColor.needsUpdate = true;
  }
  const cuerpo = (p, vel, r, g, s) => ({ p: p.clone(), v: vel, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), w: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(26), r, g, s, vida: 6, quieto: false });

  return {
    grupo, objetos: L, ver(b) { activo = b; grupo.visible = b; for (const { capa } of enCoche.values()) capa.malla.visible = b; },
    // Agujero en la chapa que mira hacia quien dispara. (dx, dz): por dónde viaja la bala
    bala(c, dx, dz) {
      if (!activo || !c.vista) return; const l = chapaDe(c.vista, c.modelo); if (!l.length) return; let k = enCoche.get(c); if (!k) { k = { capa: capaMarcas(28) }; enCoche.set(c, k); c.vista.caja.add(k.capa.malla); }
      const s = Math.sin(c.rumbo), h = Math.cos(c.rumbo), lx = dx * h - dz * s, lz = dx * s + dz * h; // la dirección, vista desde el coche
      for (let i = 0; i < 24; i++) { const o = l[Math.floor(R() * l.length)]; if (o.D.x * lx + o.D.z * lz < -0.35) { k.capa.pon(o.P, o.D, 0.13 + R() * 0.07, 0); return; } }
    },
    calzada(x, y, z, tam, tipo) { if (activo) suelo.pon(v.set(x, y + 0.03, z), n.set(0, 1, 0), tam, tipo); },
    // En el muro del lado l. `pared` la da el mundo (mundo.js). Devuelve dónde ha dado, o null si ahí no hay muro
    muro(s, l, pared, tam = 0.2 + R() * 0.14, tipo = 3) {
      if (!activo) return null; let c, h; for (let i = 0; i < 4 && !c; i++) { h = 0.12 + R() * (0.75 - i * 0.17); c = pared(l, s, h); } if (!c) return null; while (tam > 0.12 && !(pared(l, s, h + tam * 0.36) && pared(l, s, h - tam * 0.36))) tam *= 0.75; // que no asome por encima ni por debajo
      t.punto(s, l * (t.borde + c.x), P); const y = P.y - t.altRampa(s, l * t.borde) + h; let a = P.tz * -l, b = P.tx * l; // a, b: hacia fuera de la vía, en el suelo
      n.set(a * c.nx, c.ny, b * c.nx).normalize(); v.set(P.x, y, P.z).addScaledVector(n, 0.05); suelo.pon(v, n, tam, tipo); return { x: P.x, y, z: P.z };
    },
    limpia(c) { enCoche.get(c)?.capa.limpia(); },
    astillas, ves: () => activo,
    // El coche pasa del tramo de daño `antes` a `n`: saltan sus piezas, queda la chapa negra con quemaduras, o vuelve a estar entero
    dano(c, n, antes, g = 1) {
      c.vista.danar(n); if (!n) { this.limpia(c); return; }
      for (let k = antes + 1; k <= n; k++) {
        const p = c.vista.pieza(k), sx = Math.sin(c.rumbo), cz = Math.cos(c.rumbo);
        if (p) { const m = fondo[sigF++ % fondo.length]; m.geometry = p.g; m.material = c.vista.pintura; m.scale.setScalar(0.6); // más grande tapaba la cámara
         c.vista.caja.localToWorld(v.copy(p.centro)); const b = cuerpo(v, new THREE.Vector3((c.vx || 0) + (v.x - c.x) * 4, 2.5 + R() * 2, (c.vz || 0) + (v.z - c.z) * 2), 0.2, g, c.s); c.vista.caja.getWorldQuaternion(b.q); b.w.multiplyScalar(0.4); b.o = m; b.vida = 4; m.position.copy(v); m.quaternion.copy(b.q); const i = sueltas.findIndex((x) => x.o === m); if (i >= 0) sueltas.splice(i, 1); grupo.add(m); sueltas.push(b); }
        astillas(c.x - sx, c.y + 0.7, c.z - cz, c.vx || 0, c.vz || 0, c.color, 8, 0.8, g, c.s);
        const l = chapaDe(c.vista, c.modelo); if (!l.length) continue; let q = enCoche.get(c); if (!q) { q = { capa: capaMarcas(28) }; enCoche.set(c, q); c.vista.caja.add(q.capa.malla); }
        for (let i = 0; i < 4; i++) { const h = l[Math.floor(R() * l.length)]; q.capa.pon(h.P, h.D, 0.3 + R() * 0.2, 2); }
      }
    },
    revienta(c, g = 1) {
      if (!activo) return; const vx = c.vx || 0; astillas(c.x, c.y + 0.6, c.z, vx, c.vz || 0, c.color, 11, 1, g, c.s);
      for (const o of c.vista.piezas()) { const k = o.clone(true); o.getWorldPosition(v); const b = cuerpo(v, new THREE.Vector3(vx + (v.x - c.x) * (4 + R() * 3), 5 + R() * 5, (c.vz || 0) + (v.z - c.z) * (4 + R() * 3)), 0.3, g, c.s); o.getWorldQuaternion(b.q); k.position.copy(v); k.visible = true; b.o = k; grupo.add(k); sueltas.push(b); }
    },
    // Al tocar una pila se viene abajo entera: lo de arriba cae con menos empuje
    derrumba(o, vx, vz) { if (o.pila) for (const q of L) if (q.pila === o.pila && !q.c) { const k = 0.25 + R() * 0.4; q.c = cuerpo(v.set(q.x, q.y + ALTO[q.tipo], q.z), new THREE.Vector3(vx * k + R() * 2 - 1, 1 + R() * 2.5, vz * k + R() * 2 - 1), ALTO[q.tipo] * 0.7, 1, q.s); q.c.q.copy(q.q); q.c.w.multiplyScalar(0.35); q.c.vida = 14; } },
    // Un coche que roza un objeto lo manda por los aires. `golpe` recibe el sitio y la velocidad
    choca(c, golpe) {
      if (!activo || c.enAire || !(Math.abs(c.vel) > 2)) return; const la = (c.stats?.largo || c.largo || 4.4) / 2, an = (c.stats?.ancho || 1.9) / 2; let a = 0, b = L.length; while (a < b) { const m = a + b >> 1; if (L[m].s < c.s - la - 1.2) a = m + 1; else b = m; }
      for (; a < L.length && L[a].s < c.s + la + 1.2; a++) { const o = L[a], r = RADIO[o.tipo]; if (o.c || Math.abs(o.d - c.d) > an + r * 0.6 || Math.abs(o.s - c.s) > la + r * 0.5) continue;
        const k = 0.75 + R() * 0.35, la2 = Math.sign(o.d - c.d || 1); t.punto(o.s, o.d, P); o.c = cuerpo(v.set(o.x, o.y + ALTO[o.tipo], o.z), new THREE.Vector3(c.vx * k - P.tz * la2 * 3, 2.5 + R() * 2 + Math.abs(c.vel) * 0.06, c.vz * k + P.tx * la2 * 3), ALTO[o.tipo] * 0.6, 1, o.s); o.c.q.copy(o.q); o.c.w.multiplyScalar(0.7); o.c.vida = 14; this.derrumba(o, c.vx, c.vz); golpe?.(o); }
    },
    onda(x, z, radio) { if (activo) for (const o of L) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (o.c || d > radio) continue; const f = 11 * (1 - d / radio) + 3; o.c = cuerpo(v.set(o.x, o.y + ALTO[o.tipo], o.z), new THREE.Vector3(dx / (d || 1) * f, f * 0.8, dz / (d || 1) * f), ALTO[o.tipo] * 0.6, 1, o.s); o.c.q.copy(o.q); o.c.vida = 14; } },
    paso(dt, ojos) {
      if (!activo) return; let toca = false;
      if (--mira < 0) { mira = 12; for (const k in tipos) { let d = 1e9; for (const o of L) if (o.tipo === k) for (const c of ojos) d = Math.min(d, o.c ? 0 : Math.abs(o.x - c.x) + Math.abs(o.z - c.z)); tipos[k].visible = d < 420; tipos[k].castShadow = d < 90; } } // lo que queda lejos no se manda a dibujar
      for (const o of L) { if (!o.c) continue; o.c.vida -= dt; mueve(o.c, dt); if (o.c.vida <= 0 && ojos.every((c) => Math.hypot(c.x - o.x, c.z - o.z) > 160)) { o.c = null; o.m.setMatrixAt(o.i, m4.compose(v.set(o.x, o.y, o.z), o.q, e.set(1, 1, 1))); } else if (o.c.quieto && o.c.puesto) continue; else { o.c.puesto = o.c.quieto; n.set(0, -ALTO[o.tipo], 0).applyQuaternion(o.c.q); o.m.setMatrixAt(o.i, m4.compose(v.copy(o.c.p).add(n), o.c.q, e.set(1, 1, 1))); } o.m.instanceMatrix.needsUpdate = true; }
      for (let i = 0; i < NC; i++) { const c = cuerpos[i]; if (!c) continue; toca = true; c.vida -= dt; mueve(c, dt); if (c.vida <= 0) { cuerpos[i] = null; trozos.setMatrixAt(i, NADA); } else trozos.setMatrixAt(i, m4.compose(c.p, c.q, e.setScalar(c.e * lim(c.vida * 2, 0, 1)))); } trozos.visible = toca; if (toca) trozos.instanceMatrix.needsUpdate = true;
      for (let i = sueltas.length - 1; i >= 0; i--) { const c = sueltas[i]; c.vida -= dt; mueve(c, dt); c.o.position.copy(c.p); c.o.quaternion.copy(c.q); if (c.vida <= 0) { c.o.removeFromParent(); sueltas.splice(i, 1); } }
    },
    muestra(c, todos) { for (const q of todos) chapaDe(q.vista, q.modelo); trozos.visible = true; suelo.pon(v.set(c.x, c.y, c.z), n.set(0, 1, 0), 0.01, 0); }, // para que se prepare en la carga
    borra() { suelo.limpia(); },
    soltar() { suelo.soltar(); for (const { capa } of enCoche.values()) capa.soltar(); for (const m of [...Object.values(tipos), trozos]) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } for (const c of sueltas) c.o.removeFromParent(); grupo.removeFromParent(); },
  };
}
