// derrumbe.js — «Fin del Mundo» en marcha: tumba las piezas, levanta polvo y ruido, pinta el GPS y quiebra la imagen al cambiar de escenario.
// Todo sale del metro de quien mira y del reloj de la carrera: igual en todos los aparatos y, en la tele, cada vista con su coche.
import * as THREE from 'three';
import { U } from './materiales.js';
import { carteles } from './ruinas.js';
import { salta, tanda, VUELTAS, caida, postura, mueve, trazada, altoApoyo, APOYO } from '../nucleo/derrumbe.js';
import { curvas } from '../nucleo/camino.js';

export const CORTE = 0.3; // s que dura el quiebro al cambiar de escenario
const POLVO = { derrumbe: '#a48a74', finmar: '#eefaff', selva: '#98905c', finhielo: '#f2f8ff' };

// ───────── Nubes de polvo, espuma, bolas de fuego y destellos: un anillo de carteles que se reescribe, sin memoria nueva ─────────
function bocanadas(n, suma) {
  const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
  const P = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), V = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4), K = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  for (const [k, a] of [['aP', P], ['aV', V], ['aK', K]]) g.setAttribute(k, a.setUsage(THREE.DynamicDrawUsage)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: suma ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: { value: 0 }, uRuidoTex: U.uRuidoTex, nCol: U.nCol, fuerza: { value: 1 } },
    // aP: sitio y radio; aV: velocidad y hora de nacer; aK: color y cuánto dura
    vertexShader: `attribute vec4 aP,aV,aK; uniform float uT; varying vec2 v; varying vec3 c; varying float a,s;
    void main(){ float e=uT-aV.w, u=e/aK.w; if(e<0.||u>1.){ gl_Position=vec4(2.,2.,2.,1.); return; } float f=(1.-exp(-e*2.2))/2.2; vec3 p=aP.xyz+aV.xyz*f; p.y+=aP.w*.22*u; vec4 q=viewMatrix*vec4(p,1.); float r=aP.w*(.35+.85*sqrt(u)); q.xy+=position.xy*r;
      v=position.xy; c=aK.rgb; s=fract(aP.x*.173+aP.z*.291); a=smoothstep(0.,.05,u)*(1.-u*u)*smoothstep(9.,34.,-q.z); gl_Position=projectionMatrix*q; }`,
    fragmentShader: suma ? 'uniform sampler2D uRuidoTex; uniform float fuerza; varying vec2 v; varying vec3 c; varying float a,s; void main(){ float n=texture2D(uRuidoTex,v*.4+s).r; float f=smoothstep(1.,.15,length(v)+(n-.5)*.9); gl_FragColor=vec4(c*f*a*fuerza,1.); }'
      : 'uniform sampler2D uRuidoTex; uniform vec3 nCol; varying vec2 v; varying vec3 c; varying float a,s; void main(){ float n=texture2D(uRuidoTex,v*.38+s).r*.65+texture2D(uRuidoTex,v*1.1-s).a*.35; float f=smoothstep(1.,.35,length(v)+(n-.5)*1.3)*a; if(f<.01) discard; gl_FragColor=vec4(mix(c*(.6+.75*n+.25*v.y),nCol,.12),f*.82); }' }));
  m.frustumCulled = false; m.renderOrder = suma ? 6 : 4;
  let i = 0, sucio = false; const col = new THREE.Color(), b = suma ? 1 : 1.6; // el polvo no recibe luz: se sube para que no salga negro
  return { malla: m,
    borra() { for (let k = 0; k < n; k++) V.setW(k, -99); sucio = true; },
    nace(x, y, z, r, vx, vy, vz, t, color, dura) { col.set(color); P.setXYZW(i, x, y, z, r); V.setXYZW(i, vx, vy, vz, t); K.setXYZW(i, col.r * b, col.g * b, col.b * b, dura); i = (i + 1) % n; sucio = true; },
    paso(T) { m.material.uniforms.uT.value = T; if (sucio) { P.needsUpdate = V.needsUpdate = K.needsUpdate = true; sucio = false; } } };
}

// ───────── GPS: línea guía por la trazada, flechas antes de cada curva, baliza en la siguiente ─────────
const VG = 'attribute vec3 aG; uniform float uS,uL; varying vec3 g; varying float a,lejos; void main(){ g=aG; a=mod(aG.x-uS+40.,uL)-40.; vec4 w=modelMatrix*vec4(position,1.); lejos=length(w.xyz-cameraPosition); gl_Position=projectionMatrix*viewMatrix*w; }';
// g: x metros de pista, y a lo ancho (−1..1), z tipo (0 línea, 1 flecha)
const FG = 'uniform float uT; uniform vec3 col; varying vec3 g; varying float a,lejos; void main(){ float ver=smoothstep(-12.,2.,a)*smoothstep(230.,120.,a); float f; if(g.z<.5){ float q=fract((g.x+abs(g.y)*1.6-uT*26.)/9.); float punta=smoothstep(.0,.06,q)*smoothstep(.34,.28,q); float eje=smoothstep(.34,.2,abs(g.y)); f=max(punta*.75,eje*.5)*ver+.07*smoothstep(1.,.7,abs(g.y)); } else { float on=step(.55,fract(g.x/26.-uT*2.2)); f=ver*(.35+.9*on); } if(f<.01) discard; gl_FragColor=vec4(col*f*(1.+.7*smoothstep(30.,200.,lejos)),f*.8); }';
function cinta(t, C) {
  const grupo = new THREE.Group(), u = { uS: { value: 0 }, uL: { value: t.largo }, uT: U.uTiempo, col: { value: new THREE.Color() } };
  const m = new THREE.ShaderMaterial({ vertexShader: VG, fragmentShader: FG, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const P = {}, malla = (pos, g, ix) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('aG', new THREE.Float32BufferAttribute(g, 3)); q.setIndex(ix); q.computeBoundingSphere(); const x = new THREE.Mesh(q, m); x.renderOrder = 2; x.matrixAutoUpdate = false; grupo.add(x); };
  const poner = (pos, s, d) => { t.punto(s, d, P); pos.push(P.x, P.y + 0.07, P.z); };
  for (let s0 = 0; s0 < t.largo; s0 += 320) { const pos = [], g = [], ix = [], n = Math.round(Math.min(320, t.largo - s0) / 4);
    for (let i = 0; i <= n; i++) { const s = s0 + i * Math.min(320, t.largo - s0) / n, d = trazada(t, s); for (const y of [-1, 1]) { poner(pos, s, d + y * 1.5); g.push(s, y, 0); } if (i) { const a = (i - 1) * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    malla(pos, g, ix); }
  // Flechas grandes en el suelo, por el lado de fuera, apuntando hacia donde gira
  for (const { a, c } of C) { const pos = [], g = [], ix = [];
    for (let i = 0; i < 4; i++) { const s = t.vuelta(a - 70 + i * 26), d = -c * t.medio * 0.62, q = [[-3, -2.6], [0, 0.4], [3, -2.6], [3, 0], [0, 3], [-3, 0]]; const b = pos.length / 3;
      for (const [x, z] of q) { poner(pos, s + z * 1.4, d + x + c * z * 0.8); g.push(a - 70 + i * 26, 0, 1); } ix.push(b, b + 5, b + 1, b + 5, b + 4, b + 1, b + 1, b + 4, b + 2, b + 4, b + 3, b + 2); }
    malla(pos, g, ix); }
  // La baliza: una columna de luz al fondo, con los metros que faltan y hacia dónde
  const haz = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 150, 12, 1, true).translate(0, 75, 0), new THREE.ShaderMaterial({ uniforms: { col: u.col, uT: U.uTiempo }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v; varying float k; void main(){ v=uv; vec4 w=modelMatrix*vec4(position,1.); k=smoothstep(25.,90.,length(w.xz-cameraPosition.xz)); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform vec3 col; uniform float uT; varying vec2 v; varying float k; void main(){ float f=pow(1.-v.y,1.6)*(.55+.45*step(.5,fract(v.y*24.-uT*1.6)))*k; gl_FragColor=vec4(col*f*1.3,1.); }' }));
  const lienzo = document.createElement('canvas'); lienzo.width = 256; lienzo.height = 96; const x = lienzo.getContext('2d'), tex = new THREE.CanvasTexture(lienzo); tex.colorSpace = THREE.SRGBColorSpace;
  const rotulo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false, sizeAttenuation: false })); rotulo.scale.set(0.15, 0.056, 1); rotulo.renderOrder = 6; haz.renderOrder = 5; haz.frustumCulled = false; grupo.add(haz, rotulo);
  let dicho = '';
  return { grupo, paso(s, color) {
    u.uS.value = s; u.col.value.set(color).multiplyScalar(1.5);
    let q = null, falta = Infinity; for (const c of C) { const f = t.vuelta(c.a - s); if (f > 25 && f < falta) { falta = f; q = c; } }
    haz.visible = rotulo.visible = !!q; if (!q) return;
    const p = t.punto(q.a + Math.min(60, q.b - q.a), -q.c * (t.borde + 14), P); haz.position.set(p.x, p.y - 6, p.z); haz.updateMatrix(); rotulo.position.set(p.x, p.y + 17, p.z);
    const texto = (q.c > 0 ? '' : '◀ ') + Math.ceil(falta / 20) * 20 + ' m' + (q.c > 0 ? ' ▶' : ''); if (texto === dicho) return; dicho = texto;
    x.clearRect(0, 0, 256, 96); x.fillStyle = 'rgba(6,10,16,.72)'; x.fillRect(4, 12, 248, 72); x.fillStyle = color; x.fillRect(4, 80, 248, 4); x.font = '700 52px Umbral,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(texto, 128, 48); tex.needsUpdate = true;
  } };
}

// ───────── El quiebro: la imagen se rompe como un cristal, la barre una ola o la cierran las hojas ─────────
const quiebro = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { e: { value: 0 }, tipo: { value: 0 }, f: { value: 1 } },
  vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `uniform float e,tipo,f; varying vec2 v;
  vec2 az(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
  void main(){ float a=0.; vec3 c=vec3(1.);
    if(tipo<.5){ vec2 q=v*vec2(4.,2.6); vec2 i=floor(q), r=fract(q); float d1=8., d2=8.; vec2 id=vec2(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), o=g+az(i+g)-r; float d=dot(o,o); if(d<d1){ d2=d1; d1=d; id=i+g; } else if(d<d2) d2=d; }
      float borde=smoothstep(.09,.0,sqrt(d2)-sqrt(d1)); float cae=az(id).x; a=max(borde,step(e*1.15,cae)*(.25+.6*cae)*(1.-e)); c=mix(vec3(.55,.75,.95)+.4*az(id).y,vec3(1.),borde); a*=1.-e*e; }
    else if(tipo<1.5){ float cresta=1.35-e*2.9+sin(v.x*7.+e*9.)*.12+sin(v.x*17.-e*23.)*.05; float d=v.y-cresta; a=smoothstep(-.06,.02,d)*smoothstep(1.7,.1,d); c=mix(vec3(.92,1.,1.),vec3(.02,.3,.36),smoothstep(0.,.45,d)); }
    else if(tipo<2.5){ float r=length(v*vec2(1.,.8)), g=atan(v.y,v.x); float hojas=r-(.15+e*1.9)+.22*abs(sin(g*9.+e*6.))+.1*sin(g*23.); a=smoothstep(-.05,.05,hojas)*(1.-e); c=mix(vec3(.04,.2,.03),vec3(.5,.85,.14),abs(sin(g*31.+r*5.))*smoothstep(1.6,.3,r)); a=max(a,.5*(1.-e*3.)); c=mix(c,vec3(1.,1.,.75),step(e,.2)); }
    else { float d=max(abs(v.x),abs(v.y)); float agujas=abs(fract(atan(v.y,v.x)*7.+az(floor(v*3.)).x)-.5); a=smoothstep(1.25-(1.-e)*1.3,1.1,d+agujas*.5); c=mix(vec3(.75,.9,1.),vec3(1.),agujas*2.); a=max(a*(1.-e),(1.-e*4.)); }
    gl_FragColor=vec4(c,clamp(a,0.,1.)*f); }` }));
  m.frustumCulled = false; m.renderOrder = 20; return m; }; // visible desde la carga: así se compila allí y no en el primer cambio
const TIPO_CORTE = { derrumbe: 0, finmar: 1, selva: 2, finhielo: 3 };

// mundos: los de la carrera; o: { ef, sonido, sacude, lado, poco, suave }
export function crearDerrumbe(t, esc, mundos, o) {
  const todos = mundos.flatMap((m, i) => (m.grupo.userData.caen?.L || []).map((c) => ({ ...c, i }))), n = todos.length;
  const gps = cinta(t, curvas(t)), q = quiebro(); esc.add(gps.grupo, q);
  const polvo = bocanadas(o.poco ? 170 : 340, false), fuego = bocanadas(o.poco ? 60 : 110, true); esc.add(polvo.malla, fuego.malla);
  // Lo ya caído sigue ardiendo: llamas y columnas de humo negro (los mismos carteles de las ruinas)
  const ARDEN = o.poco ? 10 : 22, llamas = carteles(Array.from({ length: ARDEN * 2 }, () => [0, -99, 0, 1, 1, 0]), 0), humos = carteles(Array.from({ length: ARDEN }, () => [0, -99, 0, 1, 1, 0]), 1); esc.add(llamas, humos);
  let nl = 0, nh = 0;
  const cartel = (m, k, x, y, z, w, h, s) => { m.geometry.attributes.aP.setXYZW(k, x, y, z, w); m.geometry.attributes.aT.setXY(k, h, s); };
  const V = Array.from({ length: 3 }, () => ({ fase: new Uint8Array(n), tanda: new Uint16Array(n), t0: new Float64Array(n), t1: new Float64Array(n), corte: -9, a: 0, ola: 0, pum: 0 }));
  const M = new THREE.Matrix4(), N = new THREE.Matrix4(), P = {}, p = [], p3 = [0, 0, 0], Q = {};
  // En aérea y satélite no se dibuja lo que quedaría entre la cámara y la vía (el coche y lo que viene): se mira cada pieza contra esas líneas
  const MIRA = [[0, 0], [8, 0], [18, 0], [30, 0], [46, 0], [64, 0], [14, -1], [14, 1], [34, -1], [34, 1], [0, -1], [0, 1]], blancos = MIRA.map(() => new THREE.Vector3()), rayo = new THREE.Ray(), inversa = new THREE.Matrix4(), hasta = new THREE.Vector3(), toca = new THREE.Vector3(), aire = { alto: false, cam: null };
  function apunta(foco, cam) { aire.cam = cam; MIRA.forEach(([ds, l], i) => { t.punto(foco.s + ds, ds || l ? l * t.medio * 0.8 : foco.d, Q); blancos[i].set(Q.x, Q.y + 0.8, Q.z); }); }
  function estorba(z) {
    const g = z.parte.geo; if (!g.boundingBox) g.computeBoundingBox(); inversa.copy(M).invert(); rayo.origin.copy(aire.cam).applyMatrix4(inversa);
    return blancos.some((b) => { hasta.copy(b).applyMatrix4(inversa).sub(rayo.origin); const L = hasta.length(); rayo.direction.copy(hasta).divideScalar(L); return rayo.intersectBox(g.boundingBox, toca) && toca.distanceTo(rayo.origin) < L; });
  }
  const pon = (z) => { if (!aire.alto || !estorba(z)) z.malla.setMatrixAt(z.n++, M); };
  function monta(c, P_) { // coloca las piezas en la postura P_
    const ev = c.ev, alto = ev.h - ev.h0;
    for (const z of c.cae) { const q_ = z.parte, e = q_.e || [1, 1, 1], h = ev.tipo === 'hunde' ? ev.h : alto;
      M.copy(c.sitio).multiply(N.makeTranslation(0, ev.h0 - P_.baja, 0)).multiply(P_.eje === 'z' ? N.makeRotationZ(P_.giro) : N.makeRotationX(P_.giro)).multiply(N.makeTranslation(0, (q_.y || 0) * h, 0));
      if (q_.rompe) M.multiply(N.makeRotationX(q_.rompe * 0.6 * P_.u));
      M.multiply(N.makeScale(ev.w * e[0], h * e[1], ev.w * e[2])); pon(z); }
    for (const z of c.base) { const e = z.parte.e || [1, 1, 1]; M.copy(c.sitio).multiply(N.makeTranslation(0, -c.prof, 0)).multiply(N.makeScale(ev.w * e[0], ev.h0 + c.prof, ev.w * e[2])); pon(z); }
    for (const z of c.apoyo) { M.copy(c.sitio).multiply(N.makeTranslation(ev.lado * (Math.abs(ev.d) + t.borde + APOYO), -c.prof, 0)).multiply(N.makeScale(ev.w, altoApoyo(ev) + c.prof, ev.w)); pon(z); }
  }
  // Un punto de la pieza en el mundo
  function donde(c, P_, x, y, z) { mueve(c.ev, P_, x, y, z, p); const e = c.sitio.elements; p3[0] = c.x + e[0] * p[0] + e[8] * p[2]; p3[1] = e[13] + p[1]; p3[2] = c.z + e[2] * p[0] + e[10] * p[2]; return p3; }
  // Nube que nace ahí y se abre hacia fuera de la vía: `ax, az` es el «fuera» del sitio
  function nube(x, y, z, ax, az, T, color, cuantas, radio, fuerza = 1) {
    for (let j = o.poco ? Math.ceil(cuantas * 0.6) : cuantas; j > 0; j--) polvo.nace(x + (Math.random() - 0.5) * 9, y + Math.random() * 3, z + (Math.random() - 0.5) * 9, radio * (0.7 + Math.random() * 0.7), (ax * (4 + Math.random() * 16) + (Math.random() - 0.5) * 12) * fuerza, (2 + Math.random() * 9) * fuerza, (az * (4 + Math.random() * 16) + (Math.random() - 0.5) * 12) * fuerza, T + Math.random() * 0.15, color, 2.2 + Math.random() * 1.6);
  }
  function explota(x, y, z, T, k, luz) {
    fuego.nace(x, y, z, 17 * k, 0, 0, 0, T, '#ffd9a0', 0.22); // destello
    for (let j = 0; j < 7; j++) fuego.nace(x + (Math.random() - 0.5) * 5 * k, y + Math.random() * 4, z + (Math.random() - 0.5) * 5 * k, (4 + Math.random() * 4) * k, (Math.random() - 0.5) * 14, 6 + Math.random() * 12, (Math.random() - 0.5) * 14, T + Math.random() * 0.12, j % 2 ? '#ff7a1c' : '#ffb040', 0.6 + Math.random() * 0.5);
    nube(x, y + 2, z, 0, 0, T + 0.15, '#2a221e', 4, 5 * k);
    if (luz) o.ef.explosion(x, y, z, 1.6);
  }
  // Coloca en las mallas lo que hay a la vista de `foco` (delante y un poco detrás)
  function coloca(v, m, foco, T, iM, cam, dt, vivo) {
    const pozos = m.grupo.userData.caen.pozos, avance = foco.s + foco.vuelta * t.largo, col = POLVO[m.clave], agua = m.clave === 'finmar', ciudad = m.clave === 'derrumbe';
    const lejosDe = o.poco ? 230 : 340; nl = nh = 0; for (const z of pozos) z.n = 0;
    aire.alto = o.alto(); if (aire.alto) apunta(foco, cam); for (const x of m.grupo.userData.caen.techo) x.visible = !aire.alto; // copas y lianas sobre la vía, fuera
    for (let k = 0; k < n; k++) {
      const c = todos[k]; if (c.i !== iM) continue;
      const ev = c.ev, ds = t.dif(ev.s, foco.s); if (ds > lejosDe || ds < -60) continue;
      const lejos = Math.hypot(c.x - cam.x, c.z - cam.z), e = c.sitio.elements, ax = -e[0] * ev.lado, az = -e[2] * ev.lado; // «fuera» de la vía en el mundo (x local = izquierda)
      const nt = tanda(ev, avance, t.largo), va = avance - nt * VUELTAS * t.largo; if (nt !== v.tanda[k]) { v.tanda[k] = nt; v.fase[k] = 0; } // vuelve a estar en pie
      if (!v.fase[k] && vivo && T > 0 && salta(ev, va, t.largo)) { // empieza a caer (si ya se pasó hace mucho, está caído)
        const tarde = va - (ev.s + ev.v * t.largo) > 40; v.fase[k] = tarde ? 2 : 1; v.t0[k] = v.t1[k] = tarde ? -1e6 : T;
        if (!tarde) { this_.suena(c, cam, lejos, agua ? 'agua' : 'crujido'); nube(c.x, c.y + (ciudad ? ev.h0 : 1), c.z, ax, az, T, col, 4, 4);
          if (ciudad && ev.var === 2) explota(c.x + ax * -2, c.y + Math.max(6, ev.h0), c.z + az * -2, T, 1, false); }
      }
      let u = v.fase[k] === 2 ? 1 : v.fase[k] ? caida(ev, va, t.largo, T - v.t0[k]) : 0;
      const tau = v.fase[k] === 2 ? ev.dura + (T - v.t1[k]) : v.fase[k] ? u * ev.dura : -1; monta(c, postura(ev, tau, P));
      if (v.fase[k] && ciudad && (v.fase[k] === 2 || u > 0.6) && ds < 200 && nh < ARDEN) { // humo y llamas en lo roto
        const y = c.y + (ev.h0 ? Math.min(ev.h0, 8) : -4);
        cartel(humos, nh, c.x + ax * 3, y, c.z + az * 3, 16, 52, k * 0.37); cartel(llamas, nl++, c.x, y - 1, c.z, 7, 9, k * 0.71); cartel(llamas, nl++, c.x + ax * 4, y - 3, c.z + az * 4, 5, 7, k * 0.13); nh++; }
      if (v.fase[k] !== 1) continue;
      if (u < 1) { // cascotes y polvo por el camino
        for (let j = vivo ? dt * (o.poco ? 18 : 34) : 0; j > Math.random(); j--) { const a = donde(c, P, 0, ev.tipo === 'hunde' ? 1 : ev.h0 + Math.random() * (ev.h - ev.h0), 0); polvo.nace(a[0], a[1], a[2], 3 + Math.random() * 3.5, ax * 3, -3, az * 3, T, col, 1.3); if (!agua) o.ef.chispas(a[0], a[1], a[2], 0, -2, 0, 2); }
        if (vivo && ciudad && ev.h0 && Math.random() < dt * 16) { const a = donde(c, P, (Math.random() - 0.5) * ev.w, ev.h0 + Math.random() * 5, 0); fuego.nace(a[0], a[1], a[2], 3 + Math.random() * 3, 0, 4, 0, T, '#ff8a24', 0.5); } // se parte ardiendo
      } else if (vivo) { // el golpe contra el suelo
        v.fase[k] = 2; v.t1[k] = T;
        if (ev.tipo === 'cruza') { for (const l of [ev.d, -ev.lado * (t.borde + APOYO)]) { t.punto(ev.s, l, Q); const f = l === ev.d ? 1 : -1; nube(Q.x, c.y + 14, Q.z, ax * f, az * f, T, col, 6, 5.5, 0.8); } nube(c.x, c.y - 1, c.z, ax, az, T, col, 6, 8); }
        else for (let j = 0; j < 4; j++) { const a = donde(c, P, 0, ev.tipo === 'hunde' ? 0 : ev.h0 + (ev.h - ev.h0) * (0.25 + j / 4), 0); nube(a[0], Math.max(c.y - 2, a[1]), a[2], ax, az, T, col, agua || m.clave === 'finhielo' && ev.tipo === 'hunde' ? 6 : 4, 10); }
        const boom = ciudad && ev.var === 0; if (boom) explota(c.x, c.y + 4, c.z, T, 1.5, true);
        this_.suena(c, cam, lejos, agua ? 'agua' : m.clave === 'finhielo' ? 'hielo' : boom ? 'boom' : 'impacto'); o.sacude(vivo - 1, Math.max(0, 1 - lejos / 160) * (boom ? 0.8 : 0.5));
      }
    }
    for (const z of pozos) { z.malla.count = z.n; z.malla.instanceMatrix.needsUpdate = true; }
    for (const [x, k] of [[llamas, nl], [humos, nh]]) { x.geometry.instanceCount = k; x.geometry.attributes.aP.needsUpdate = x.geometry.attributes.aT.needsUpdate = true; }
  }
  const this_ = {
    n, todos,
    // Cambio de escenario de la vista `i`: clave del mundo al que entra
    corte(i, clave, T, suave) { polvo.borra(); fuego.borra(); /* el humo del escenario que se deja no pasa al siguiente */ V[i].corte = T; V[i].a = TIPO_CORTE[clave] ?? 0; V[i].f = suave ? 0.45 : 1; },
    // Antes de dibujar cada vista
    paso(i, foco, T, cam, iM, dt) {
      const v = V[i], m = mundos[iM], u = q.material.uniforms, edad = (T - v.corte) / CORTE;
      gps.paso(foco.s, m.p.acento);
      q.visible = edad >= 0 && edad < 1; u.e.value = edad; u.tipo.value = v.a; u.f.value = v.f;
      fuego.malla.material.uniforms.fuerza.value = o.suave() ? 0.5 : 1;
      coloca(v, m, foco, T, iM, cam, dt, i + 1);
      // Cada par de segundos revienta algo al borde, delante y por turnos a cada lado: bola de fuego, tierra y hojas, hielo o agua
      if (T > 0.5 && T - v.pum > (m.clave === 'derrumbe' ? 1.7 : 2.1)) { v.pum = T; const k = Math.floor(T), l = k % 2 ? 1 : -1; t.punto(foco.s + 48 + (k * 23) % 28, l * (t.borde + 5), Q); const ax = -Q.tz * l, az = Q.tx * l;
        if (m.clave === 'derrumbe') explota(Q.x, Q.y + 2, Q.z, T, 1.15, true); else { const luz = { finmar: '#3a7a90', selva: '#ff8a20', finhielo: '#1890d0' }[m.clave]; fuego.nace(Q.x, Q.y + 4, Q.z, 14, 0, 6, 0, T, luz, 0.45); for (let j = 0; j < 5; j++) fuego.nace(Q.x + (Math.random() - 0.5) * 6, Q.y + 1 + Math.random() * 6, Q.z + (Math.random() - 0.5) * 6, 3 + Math.random() * 3, (Math.random() - 0.5) * 16, 8 + Math.random() * 14, (Math.random() - 0.5) * 16, T, luz, 0.7 + Math.random() * 0.4); o.ef.chispas(Q.x, Q.y + 3, Q.z, 0, 8, 0, 14, m.clave === 'selva' ? [5, 2, 0.4] : [1.2, 3.5, 5]); }
        if (m.clave !== 'derrumbe') for (let j = o.poco ? 6 : 10; j > 0; j--) polvo.nace(Q.x + (Math.random() - 0.5) * 6, Q.y - 1 + Math.random() * 3, Q.z + (Math.random() - 0.5) * 6, 4 + Math.random() * 5, ax * (2 + Math.random() * 8), 12 + Math.random() * 26, az * (2 + Math.random() * 8), T + Math.random() * 0.15, { finmar: '#f4fdff', selva: '#d09a48', finhielo: '#eaf8ff' }[m.clave], 1.4 + Math.random());
        o.sonido.derrumbe({ derrumbe: 'boom', finmar: 'agua', finhielo: 'hielo' }[m.clave] || 'impacto', 70, l * o.lado()[0] ? l * 0.6 : 0); o.sacude(i, 0.3); }
      // En el mar, además, el agua rompe contra el borde: un surtidor de espuma cada poco, por turnos a cada lado
      if (m.clave === 'finmar' && T > 0 && T - v.ola > 0.4) { v.ola = T; const k = Math.floor(T * 2.5), l = k % 2 ? 1 : -1; t.punto(foco.s + 35 + (k * 37) % 55, l * (t.borde + 5), Q); for (let j = 0; j < 7; j++) polvo.nace(Q.x + (Math.random() - 0.5) * 7, Q.y - 1, Q.z + (Math.random() - 0.5) * 7, 1.6 + Math.random() * 2.6, -Q.tz * l * 4, 9 + Math.random() * 20, Q.tx * l * 4, T + Math.random() * 0.2, '#f4fdff', 1 + Math.random() * 0.8); }
      polvo.paso(T); fuego.paso(T);
    },
    suena(c, cam, lejos, que) { if (lejos > 300) return; const dx = c.x - cam.x, dz = c.z - cam.z, f = o.lado(); o.sonido.derrumbe(que, lejos, Math.max(-1, Math.min(1, (dx * f[0] + dz * f[1]) / 40))); },
    soltar() { for (const x of [gps.grupo, q, polvo.malla, fuego.malla, llamas, humos]) { x.traverse((y) => { y.geometry?.dispose(); y.material?.map?.dispose(); y.material?.dispose(); }); x.removeFromParent(); } },
  };
  // En la carga todo en pie, para que las formas y sus sombreadores queden subidos
  aire.alto = false; for (const m of mundos) if (m.grupo.userData.caen) { for (const c of todos.filter((x) => mundos[x.i] === m)) monta(c, postura(c.ev, -1, P)); for (const z of m.grupo.userData.caen.pozos) { z.malla.count = z.n; z.malla.instanceMatrix.needsUpdate = true; z.n = 0; } }
  return this_;
}
