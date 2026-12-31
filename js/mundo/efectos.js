// efectos.js — Partículas, lluvia/nieve/ceniza/burbujas, huellas de neumático y lo que sueltan las armas.
import * as THREE from 'three';
import { U } from './materiales.js';
import { crearProyectil } from '../coches.js';
import { CAMINO, VELOCIDAD } from '../nucleo/vuelo.js';

const plano = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

// Partículas en la tarjeta gráfica: al nacer se apunta de dónde sale, hacia dónde y cuánto vive; el camino lo calcula el sombreador (ver vuelo.js)
function sistema(max, aditivo) {
  const g = plano(), A = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  const aP = A('aP', 4), aV = A('aV', 4), aC = A('aC', 4), aE = A('aE', 4), aR = A('aR', 3), todos = [aP, aV, aC, aE, aR]; // sitio y hora de nacer · velocidad y vida · color y alfa · tamaño al nacer y al morir, gravedad, freno del aire · giro, velocidad de giro, cuánto se enfría
  const u = { uRuidoTex: U.uRuidoTex, nCol: U.nCol, nPar: U.nPar, uReflej: U.uReflej, vRef: { value: new THREE.Vector3() }, uT: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: u,
    vertexShader: `uniform vec3 vRef; uniform float uT; attribute vec4 aP,aC,aV,aE; attribute vec3 aR; varying vec4 vC; varying vec2 vU; varying float vR,vL,vS;
      float cam(float v,float g,float fr,float t){ return ${CAMINO}; } float vel(float v,float g,float fr,float t){ return ${VELOCIDAD}; }
      void main(){ float t=uT-aP.w, k=t/aV.w; vC=vec4(0.); vU=position.xy; vR=vL=vS=0.; if(t<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
      vec3 p=aP.xyz+vec3(cam(aV.x,0.,aE.w,t),cam(aV.y,aE.z,aE.w,t),cam(aV.z,0.,aE.w,t)); float tam=mix(aE.x,aE.y,sqrt(k)), e=1.-aR.z*k; vC=vec4(aC.rgb*vec3(e,pow(e,1.7),pow(e,2.5)),aC.a*min(1.,k*12.)*(1.-k)); vR=aR.x+aR.y*t;
      vec4 q=viewMatrix*vec4(p,1.); vL=length(q.xyz); vec2 o;
      ${aditivo ? 'vec3 v=(viewMatrix*vec4(vec3(vel(aV.x,0.,aE.w,t),vel(aV.y,aE.z,aE.w,t),vel(aV.z,0.,aE.w,t))-vRef,0.)).xyz; float l=length(v.xy); vec2 d=l>.01?v.xy/l:vec2(0.,1.); float es=1.+min(l*.09,9.)*step(tam,.2); o=d*position.y*tam*es+vec2(-d.y,d.x)*position.x*tam;' : 'float c=cos(vR),s=sin(vR); o=mat2(c,s,-s,c)*position.xy*tam;'}
      vS=o.y/tam; q.xy+=o; gl_Position=projectionMatrix*q; }`,
    fragmentShader: `uniform sampler2D uRuidoTex; uniform vec3 nCol; uniform vec4 nPar; uniform vec2 uReflej; varying vec4 vC; varying vec2 vU; varying float vR,vL,vS; void main(){ float r=length(vU); float a=smoothstep(1.,.0,r)*smoothstep(1.2,6.5,vL); ${aditivo ? '' : 'a*=smoothstep(.15,.75,texture2D(uRuidoTex,vU*.16+vR).a+.35*(1.-r));'} a*=vC.a; if(a<.004) discard; float n=min(1.-exp(-vL*nPar.x),nPar.w); gl_FragColor=vec4(${aditivo ? 'vC.rgb*(1.-n)' : 'mix(vC.rgb*(.82+.36*vS)*mix(.14+.86*uReflej.y,1.,smoothstep(1.,1.8,max(vC.r,max(vC.g,vC.b)))),nCol,n)' /* a oscuras el polvo se apaga; el fuego, no */},a); }` }));
  m.frustumCulled = false; m.renderOrder = aditivo ? 6 : 5; m.layers.set(1); g.instanceCount = 0;
  let sig = 0, nuevas = 0, fin = 0;
  return { malla: m,
    nace(x, y, z, vx, vy, vz, vida, t0, t1, r, gg, b, a, o = {}) { const i = sig; sig = (sig + 1) % max; nuevas++; if (i >= g.instanceCount) g.instanceCount = i + 1; const T = u.uT.value; fin = Math.max(fin, T + vida); aP.setXYZW(i, x, y, z, T); aV.setXYZW(i, vx, vy, vz, vida); aC.setXYZW(i, r, gg, b, a); aE.setXYZW(i, t0, t1, o.gr ?? 0, o.fr ?? 1); aR.setXYZ(i, Math.random() * 6.28, (Math.random() - 0.5) * 1.5, o.en ?? 0); },
    paso(dt) {
      if (nuevas) { const n = Math.min(nuevas, max), a = (sig - n + max) % max, q = Math.min(n, max - a); for (const v of todos) { v.clearUpdateRanges(); v.addUpdateRange(a * v.itemSize, q * v.itemSize); if (n > q) v.addUpdateRange(0, (n - q) * v.itemSize); v.needsUpdate = true; } nuevas = 0; } // solo se sube lo que acaba de nacer
      else if (g.instanceCount && u.uT.value > fin) { g.instanceCount = sig = 0; u.uT.value = fin = 0; } // todas muertas: el reloj vuelve a cero
      u.uT.value += dt; } };
}

// Precipitación: una caja que viaja con la cámara; todo se calcula en la tarjeta gráfica
const TIPO = { petalo: { v: [-2.2, -1.5, 1], t: 0.07, l: 0, c: [1.25, 0.66, 0.8], a: 0.95, w: 1.5 }, lluvia: { v: [1.5, -24, 0], t: 0.0075, l: 0.026, c: [0.62, 0.72, 0.95], a: 0.24, w: 0 }, nieve: { v: [-5, -2.6, 2], t: 0.045, l: 0.012, c: [1, 1, 1], a: 0.85, w: 0.8 }, arena: { v: [13, -0.6, 4], t: 0.028, l: 0.02, c: [0.95, 0.72, 0.45], a: 0.34, w: 0.5 }, ceniza: { v: [1.2, -1.1, 0.6], t: 0.045, l: 0.008, c: [0.34, 0.3, 0.29], a: 0.85, w: 1.1 }, burbuja: { v: [0.2, 1.5, 0], t: 0.05, l: 0, c: [0.6, 0.95, 1], a: 0.5, w: 0.5 } };
function precipitacion(tipo, n) {
  const T = TIPO[tipo], g = plano(), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const u = { uTiempo: U.uTiempo, cam: { value: new THREE.Vector3() }, vCam: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3(...T.v) }, desp: { value: new THREE.Vector3() }, col: { value: new THREE.Vector4(...T.c, T.a) }, par: { value: new THREE.Vector4(T.t, T.l, T.w, tipo === 'burbuja' ? 1 : tipo === 'ceniza' ? 2 : tipo === 'petalo' ? 3 : 0) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aS; uniform vec3 cam,vCam,vel,desp; uniform vec4 par; uniform float uTiempo; varying vec2 vU; varying float vA,vB; const vec3 B=vec3(44.,20.,44.);
    void main(){ vec3 p=aS.xyz*B+desp; p.xz+=sin(uTiempo*(1.+aS.w)+aS.w*40.)*par.z; p=mod(p-cam+B*.5,B)-B*.5+cam; vec3 q=(viewMatrix*vec4(p,1.)).xyz; vec3 r=mat3(viewMatrix)*(vel-vCam); float l=length(r.xy); vec2 d=l>.01?r.xy/l:vec2(0.,1.); float w=par.x*(.6+.8*aS.w); float h=w+l*par.y*.55; if(par.w>2.5){ float g=uTiempo*(1.5+aS.w*3.)+aS.w*40.; d=vec2(cos(g),sin(g)); h=w*1.45; w*=.3+.7*abs(sin(g*1.3)); q=(viewMatrix*vec4(p,1.)).xyz; q.xy+=d*position.y*h+vec2(-d.y,d.x)*position.x*w; } else q.xy+=d*position.y*h+vec2(-d.y,d.x)*position.x*w; vU=position.xy; vA=smoothstep(22.,12.,length(p-cam))*smoothstep(par.w<.5&&par.y>.02?3.:1.4,par.w<.5&&par.y>.02?8.:4.,-q.z); vB=step(.9,aS.w); gl_Position=projectionMatrix*vec4(q,1.); }`,
    fragmentShader: `uniform vec4 col,par; varying vec2 vU; varying float vA,vB; void main(){ float r=length(vU); float a=par.w>.5&&par.w<1.5?smoothstep(1.,.85,r)*(.15+.85*smoothstep(.55,.95,r)):smoothstep(1.,.2,r); vec3 c=col.rgb; if(par.w>1.5&&par.w<2.5&&vB>.5) c=vec3(5.,1.3,.2); a*=col.a*vA; if(a<.01) discard; gl_FragColor=vec4(c,a); }` }));
  m.frustumCulled = false; m.renderOrder = 7; m.layers.set(1); const vC = new THREE.Vector3(...T.v), ant = new THREE.Vector3(); let hay = false, f = 1;
  return { malla: m, fuerza(v) { f = v; g.instanceCount = Math.ceil(n * Math.min(1, v)); u.col.value.w = T.a * (0.55 + 0.45 * v); }, ver(b) { m.visible = b && f > 0.02; }, paso(dt, cam, visible) { m.visible = visible && f > 0.02; u.cam.value.copy(cam); u.desp.value.addScaledVector(vC, dt); if (hay && dt > 0) u.vCam.value.lerp(ant.subVectors(cam, ant).divideScalar(dt), 0.3).clampLength(0, 95); /* el vuelo de entrada y los saltos de cámara van mucho más deprisa que un coche: sin tope, cada mota era una raya */ ant.copy(cam); hay = true; }, soltar() { g.dispose(); m.material.dispose(); m.removeFromParent(); } };
}

function huellas(max = 1400) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(max * 12), al = new Float32Array(max * 4), ix = []; for (let i = 0; i < max; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('al', new THREE.BufferAttribute(al, 1)); g.setIndex(ix); const c = { value: new THREE.Color('#050505') };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { c }, vertexShader: 'attribute float al; varying float a; void main(){ a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying float a; void main(){ if(a<.01) discard; gl_FragColor=vec4(c,a*.62); }' })); m.frustumCulled = false; m.renderOrder = 2; let k = 0; const ult = new Map();
  return { malla: m, color: c.value, marca(id, x, y, z, rx, rz, f) { const u = ult.get(id); if (f < 0.05) { ult.delete(id); return; } const w = 0.14, n = [x - rx * w, y + 0.025, z - rz * w, x + rx * w, y + 0.025, z + rz * w]; if (u) { if (Math.hypot(x - u.x, z - u.z) < 0.5) return; if (Math.hypot(x - u.x, z - u.z) < 5) { pos.set(u.n, k * 12); pos.set(n, k * 12 + 6); al.set([u.f, u.f, f, f], k * 4); k = (k + 1) % max; g.attributes.position.needsUpdate = g.attributes.al.needsUpdate = true; } } ult.set(id, { x, z, n, f }); } };
}

// Rayo: una línea quebrada con ramas, vuelta hacia la cámara. Se rehace entera en cada descarga.
function relampago() {
  const N = 33, RAMAS = 5, K = 9, tramos = N - 1 + RAMAS * (K - 1), g = new THREE.BufferGeometry(), pos = new Float32Array(tramos * 12), bo = new Float32Array(tramos * 4), ix = []; for (let i = 0; i < tramos; i++) { ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); bo.set([-1, 1, -1, 1], i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('bo', new THREE.BufferAttribute(bo, 1)); g.setIndex(ix); const f = { value: 0 };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { f }, vertexShader: 'attribute float bo; varying float b; void main(){ b=bo; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float f; varying float b; void main(){ float k=max(1.-abs(b),0.); gl_FragColor=vec4(mix(vec3(1.2,1.7,4.),vec3(9.,10.,13.),smoothstep(.5,.8,k))*pow(k,1.6)*f,1.); }' })); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; const R = Math.random;
  const linea = (n, x, y, x1, y1, q) => { const p = [[x, y]]; for (let i = 1; i < n; i++) p.push([x + (x1 - x) * i / (n - 1), y + (y1 - y) * i / (n - 1)]); for (let paso = n - 1, a = q; paso > 1; paso >>= 1, a *= 0.55) for (let i = paso >> 1; i < n; i += paso) { const u = p[i - (paso >> 1)], w = p[Math.min(n - 1, i + (paso >> 1))]; p[i][0] = (u[0] + w[0]) / 2 + (R() - 0.5) * a; p[i][1] = (u[1] + w[1]) / 2 + (R() - 0.5) * a * 0.3; } return p; };
  return { malla: m, cae(cam, ang, d) { const cx = Math.cos(ang), sx = Math.sin(ang), ox = cam.x + sx * d, oz = cam.z + cx * d, alto = d * 0.42 + 90; let t = 0;
      const pinta = (p, an) => { for (let i = 1; i < p.length; i++, t++) { const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = d * an * (1 - 0.5 * i / p.length), nx = (b[1] - a[1]) / l * w, ny = -(b[0] - a[0]) / l * w; [[a, -1], [a, 1], [b, -1], [b, 1]].forEach(([q, s], j) => pos.set([ox + cx * (q[0] + nx * s), cam.y - 25 + q[1] + ny * s, oz - sx * (q[0] + nx * s)], (t * 4 + j) * 3)); } };
      const tr = linea(N, (R() - 0.5) * d * 0.25, alto, 0, 0, d * 0.13); pinta(tr, 0.006); for (let r = 0; r < RAMAS; r++) { const o = tr[4 + Math.floor(R() * 22)], s = R() < 0.5 ? -1 : 1, l = d * (0.08 + R() * 0.14); pinta(linea(K, o[0], o[1], o[0] + s * l, o[1] - l * (0.5 + R() * 0.7), l * 0.35), 0.0032); } g.attributes.position.needsUpdate = true; },
    brillo(b) { f.value = b; m.visible = b > 0.12; }, soltar() { g.dispose(); m.material.dispose(); } };
}

// Haz de los faros: un cono de luz que solo se ve si hay agua o niebla en el aire
function haces(max = 8) {
  const g = new THREE.CylinderGeometry(0.2, 2.5, 15, 20, 1, true); g.translate(0, -7.5, 0); g.rotateX(-Math.PI / 2); const u = { f: { value: 0 }, uRuidoTex: U.uRuidoTex, uTiempo: U.uTiempo };
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: u,
    vertexShader: 'varying float vA,vL,vC,vH; varying vec3 vP; void main(){ vH=.66+position.y-position.z*.045; vec4 p=modelMatrix*instanceMatrix*vec4(position,1.); vec3 n=normalize(mat3(instanceMatrix)*normal), e=normalize(p.xyz-cameraPosition); vA=abs(dot(n,e)); vL=clamp(position.z/15.,0.,1.); vC=length(p.xyz-cameraPosition); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: 'uniform sampler2D uRuidoTex; uniform float f,uTiempo; varying float vA,vL,vC,vH; varying vec3 vP; void main(){ float n=texture2D(uRuidoTex,vP.xz*.07+vec2(uTiempo*.05,vP.y*.1)).a; float a=pow(clamp(vA,0.,1.),2.2)*pow(clamp(1.-vL,0.,1.),1.7)*smoothstep(.0,.05,vL)*smoothstep(1.5,6.,vC)*smoothstep(.02,.6,vH)*(.45+.9*n)*f; gl_FragColor=vec4(vec3(1.,.94,.82)*a,0.); }' }), max);
  m.frustumCulled = false; m.layers.set(1); m.renderOrder = 6; m.count = 0; const o = new THREE.Object3D(), X = new THREE.Vector3(1, 0, 0);
  return { malla: m, pon(L, f) { u.f.value = f; m.count = f > 0.005 ? Math.min(max, L.length) : 0; for (let i = 0; i < m.count; i++) { const g = L[i].vista.grupo; o.position.copy(g.position); o.quaternion.copy(g.quaternion); o.translateY(0.66); o.translateZ((L[i].stats?.largo || L[i].largo || 4.4) / 2 - 0.15); o.quaternion.multiply(qH.setFromAxisAngle(X, 0.045)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; }, soltar() { g.dispose(); m.material.dispose(); m.dispose(); } };
}
const qH = new THREE.Quaternion();

// Los faros de los demás, vistos de frente: dos puntos de luz por coche. Se ven de lejos aunque el coche ya se dibuje simple
function destellos(max = 60) {
  const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('aF', a); g.instanceCount = 0;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { nPar: U.nPar },
    vertexShader: 'attribute vec4 aF; varying vec2 v; varying float k; void main(){ v=position.xy; vec3 e=cameraPosition-aF.xyz; float l=length(e); k=smoothstep(.15,.9,dot(normalize(e.xz),vec2(sin(aF.w),cos(aF.w))))*smoothstep(3.,14.,l); vec4 p=viewMatrix*vec4(aF.xyz,1.); p.xy+=position.xy*(.32+l*.007); p.z+=.3; gl_Position=projectionMatrix*p; if(k<.01) gl_Position=vec4(2.,2.,2.,1.); }',
    fragmentShader: 'varying vec2 v; varying float k; void main(){ float r=length(v), s=max(0.,1.-r); gl_FragColor=vec4(vec3(1.,.93,.78)*(s*s*s*3.4+smoothstep(.22,.08,r)*3.)*k,0.); }' }));
  m.frustumCulled = false; m.layers.set(1); m.renderOrder = 6;
  return { malla: m, pon(L) { let n = 0; for (const c of L) { const o = c.vista.grupo, r = o.rotation.y, s = Math.sin(r), k = Math.cos(r), z = (c.stats?.largo || c.largo || 4.4) / 2 + 0.05, w = (c.stats?.ancho || 1.9) * 0.36; for (const l of [-w, w]) if (n < max) a.setXYZW(n++, o.position.x + s * z - k * l, o.position.y + 0.68, o.position.z + k * z + s * l, r); } g.instanceCount = n; m.visible = n > 0; if (n) a.needsUpdate = true; }, soltar() { m.removeFromParent(); g.dispose(); m.material.dispose(); } };
}

// Llamarada del nitro: un chorro con volumen, con sus discos de choque; blanca y azul en la boca, naranja en la cola
function llamaradas(max = 48) { // dos por escape: la llama y, alrededor, su resplandor
  const g = new THREE.LatheGeometry([[0.06, 0], [0.105, 0.12], [0.12, 0.35], [0.105, 0.8], [0.07, 1.35], [0.028, 1.8], [0.001, 2.1]].map(([x, y]) => new THREE.Vector2(x, y)), 14); g.rotateX(-Math.PI / 2); // hacia -z: la trasera
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTiempo: U.uTiempo, uRuidoTex: U.uRuidoTex },
    vertexShader: 'varying float vA,vZ,vI,vH; void main(){ vH=mod(float(gl_InstanceID),2.); float i=floor(float(gl_InstanceID)*.5); vec3 q=position; q.z*=.86+.14*sin(uTiempo*61.+i*2.4)+.10*sin(uTiempo*97.+i); vec4 p=instanceMatrix*vec4(q,1.); vec3 n=normalize(mat3(instanceMatrix)*normal); vA=abs(dot(n,normalize(p.xyz-cameraPosition))); vZ=clamp(-position.z/2.1,0.,1.); vI=i; gl_Position=projectionMatrix*viewMatrix*p; }'.replace('varying', 'uniform float uTiempo; varying'),
    fragmentShader: 'uniform sampler2D uRuidoTex; uniform float uTiempo; varying float vA,vZ,vI,vH; void main(){ float A=clamp(vA,0.,1.), n=texture2D(uRuidoTex,vec2(vZ*.35-uTiempo*2.3,vI*.17+vA*.12)).a, d=pow(max(cos(vZ*31.),0.),5.)*smoothstep(.62,.05,vZ); vec3 c=mix(vec3(.12,.8,4.6),vec3(4.6,1.05,.05),smoothstep(.06,.34,vZ)); c=mix(c,vec3(7.,5.6,4.),pow(A,4.)*smoothstep(.55,.0,vZ)*(.3+.7*d)); if(vH>.5) gl_FragColor=vec4(mix(vec3(.25,.5,1.5),vec3(1.5,.5,.08),smoothstep(.05,.4,vZ))*A*A*pow(max(1.-vZ,0.),1.8)*(.2+.12*n),1.); else gl_FragColor=vec4(c*pow(A,1.6)*pow(max(1.-vZ,0.),1.4)*(.62+1.1*n+1.1*d),1.); }' }), max);
  m.frustumCulled = false; m.layers.set(1); m.renderOrder = 6; m.count = 0; const M = new THREE.Matrix4(), e = new THREE.Vector3(); let n = 0;
  return { malla: m, pon(p, q) { if (n + 1 < max) { m.setMatrixAt(n++, M.compose(p, q, e.set(1.25, 1.25, 1.25))); m.setMatrixAt(n++, M.compose(p, q, e.set(3.4, 3.4, 1.4))); } }, paso() { m.count = n; if (n) m.instanceMatrix.needsUpdate = true; n = 0; }, soltar() { g.dispose(); m.material.dispose(); m.dispose(); m.removeFromParent(); } };
}

export function crearEfectos(esc) {
  const haz = haces(), fuego = llamaradas(), brillo = destellos(); esc.add(haz.malla, fuego.malla, brillo.malla);
  const humo = sistema(2500, false), chispa = sistema(2500, true), agua = sistema(2500, true), raya = relampago(), hue = huellas(), fijo = new THREE.Group(); fijo.add(humo.malla, chispa.malla, agua.malla, raya.malla, hue.malla); let llueve = null; const cA = new THREE.Color('#fff'); esc.add(fijo);
  const luz = [0, 1].map(() => { const l = new THREE.PointLight('#ff9a4a', 0, 42, 1.6); esc.add(l); return { l, v: 0, f: 0 }; }); let cl = 0, prec = null; const lluvias = {};
  const vivos = new Map(), rayos = [], R = Math.random, c1 = new THREE.Color();
  const trazo = new THREE.CapsuleGeometry(0.13, 3.6, 3, 6).rotateX(Math.PI / 2), trazoMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 4.4, 1.1) }); // la trazadora, una sola para todas las balas
  const fogon = (x, y, z, vx, vz, tam, r, g, b, vida = 0.09) => chispa.nace(x, y, z, vx, 0, vz, vida, tam, tam * 0.35, r, g, b, 1);
  const destello = (x, y, z, col, f, v = 0.35) => { const q = luz[cl = (cl + 1) % 2]; q.l.position.set(x, y + 1.5, z); q.l.color.set(col); q.f = f; q.v = q.V = v; };
  const anillo = new THREE.RingGeometry(0.965, 1, 96); anillo.rotateX(-Math.PI / 2);
  // Libera lo creado para un disparo; las mallas de los modelos se comparten y se quedan. El material no se suelta: habría que recompilarlo en el siguiente disparo
  const quita = (m) => { m.removeFromParent(); m.traverse((o) => { if (o.geometry && o.geometry !== anillo && o.geometry !== trazo && o.geometry.type !== 'BufferGeometry') o.geometry.dispose(); }); };
  const F = {
    haces: haz.pon, destellos: brillo.pon,
    chispas(x, y, z, vx, vy, vz, n = 12, col = [5, 2.4, 0.7]) { for (let i = 0; i < n; i++) chispa.nace(x, y, z, vx + (R() - 0.5) * 11, vy + R() * 6, vz + (R() - 0.5) * 11, 0.25 + R() * 0.5, 0.045, 0.01, ...col, 1, { gr: 14, fr: 0.6, en: 0.8 }); },
    // Sin aire el polvo no flota: cada grano sube y cae en parábola
    regolito(x, y, z, vx, vz, f, col) { c1.set(col); for (let i = 0; i < 4; i++) { const g = i > 0, a = R(); humo.nace(x + (R() - 0.5) * 0.4, y + 0.05, z + (R() - 0.5) * 0.4, vx * (0.35 + 0.4 * a) + (R() - 0.5) * 3, 1 + a * (g ? 4 : 1.6), vz * (0.35 + 0.4 * a) + (R() - 0.5) * 3, 0.6 + 1.1 * a, g ? 0.05 + R() * 0.05 : 0.35, g ? 0.07 : 1.5, c1.r, c1.g, c1.b, (g ? 1 : 0.34) * f, { fr: 0, gr: 4 }); } },
    polvo(x, y, z, vx, vz, f, col, tam = 1) { c1.set(col); humo.nace(x + (R() - 0.5) * 0.5, y + 0.15, z + (R() - 0.5) * 0.5, vx * 0.25 + (R() - 0.5) * 2, 0.5 + R() * 1.2, vz * 0.25 + (R() - 0.5) * 2, 0.7 + R() * 0.9, 0.35 * tam, 2.1 * tam, c1.r, c1.g, c1.b, 0.42 * f, { fr: 1.4, gr: -0.2 }); },
    nitro(p, vx, vz, dx, dz, giro) { fuego.pon(p, giro); if (R() < 0.6) chispa.nace(p.x, p.y, p.z, vx - dx * (7 + R() * 7) + (R() - 0.5), R() * 0.7, vz - dz * (7 + R() * 7) + (R() - 0.5), 0.25 + R() * 0.3, 0.03, 0.01, 5, 2, 0.5, 0.9, { fr: 1.2, gr: 3, en: 0.7 }); },
    explosion(x, y, z, k = 1) { destello(x, y, z, '#ff9440', 420 * k, 0.4); for (let i = 0; i < 26 * k; i++) { const a = R() * 6.28, v = 3 + R() * 9; chispa.nace(x, y + 0.5, z, Math.cos(a) * v, R() * 9, Math.sin(a) * v, 0.35 + R() * 0.4, 0.7 * k, 1.9 * k, 3.4, 1.5, 0.35, 0.6, { fr: 3, en: 0.75 }); } F.chispas(x, y + 0.5, z, 0, 5, 0, 34 * k);
      for (let i = 0; i < 40 * k; i++) { const a = R() * 6.28, v = 4 + R() * 15; chispa.nace(x, y + 0.6, z, Math.cos(a) * v, 5 + R() * 13, Math.sin(a) * v, 0.9 + R() * 1.3, 0.05, 0.015, 6, 2.6, 0.6, 1, { gr: 12, fr: 0.5, en: 0.75 }); } // ascuas que caen lejos
      for (let i = 0; i < 14 * k; i++) { const a = R() * 6.28, v = 2 + R() * 5; humo.nace(x, y + 0.7, z, Math.cos(a) * v, 2 + R() * 5, Math.sin(a) * v, 0.6 + R() * 0.6, 0.7 * k, 2.6 * k, 2.6, 0.95, 0.22, 0.8, { fr: 2.2, en: 0.9 }); } // bola de fuego que se vuelve hollín
      for (let i = 0; i < 22 * k; i++) { const a = R() * 6.28; humo.nace(x, y + 0.6, z, Math.cos(a) * 4, 2 + R() * 4, Math.sin(a) * 4, 1.6 + R() * 2.2, 0.8 * k, 4.6 * k, 0.24, 0.215, 0.2, 0.5, { fr: 1.4, gr: -0.9 }); } },
    fogonazo(x, y, z, dx, dz, vx, vz) { destello(x, y, z, '#ffc070', 60, 0.07); fogon(x, y + 0.45, z, vx, vz, 1.0, 5, 2.4, 0.5, 0.07); fogon(x, y + 0.45, z, vx, vz, 0.4, 8, 6, 3, 0.07); for (let s = -1; s < 2; s += 2) fogon(x + dz * s * 1.15, y + 0.2, z - dx * s * 1.15, vx, vz, 0.8, 7, 3.2, 0.7, 0.07); // a los lados: la carrocería tapa el morro desde atrás
      for (let i = 0; i < 5; i++) chispa.nace(x, y, z, vx + dx * (18 + R() * 22), (R() - 0.5) * 3, vz + dz * (18 + R() * 22), 0.05 + R() * 0.05, 0.16, 0.05, 6, 3.4, 1, 1); },
    // Dónde pega cada arma: la bala, un chispazo amarillo; el riel, una estrella azul; los cohetes y el misil ya traen su explosión
    impacto(arma, x, y, z, vx, vz) {
      if (arma === 'riel') { fogon(x, y, z, vx, vz, 2.4, 1.2, 4, 7, 0.18); F.chispas(x, y, z, vx, 2, vz, 26, [1.2, 4, 6]); destello(x, y, z, '#7fe8ff', 200, 0.18); }
      else if (arma === 'ametralladora') { fogon(x, y, z, vx, vz, 0.9, 7, 4, 1, 0.09); F.chispas(x, y, z, vx, 1, vz, 12, [6, 3.6, 0.9]); humo.nace(x, y, z, vx * 0.4, 1.4, vz * 0.4, 0.5, 0.25, 0.9, 0.12, 0.11, 0.1, 0.55, { fr: 1.5 }); }
      else F.chispas(x, y, z, vx, 1, vz, 8);
    },
    llama(e, vx, vz) { const dx = e.x2 - e.x, dz = e.z2 - e.z, l = Math.hypot(dx, dz) || 1; for (let i = 0; i < 9; i++) chispa.nace(e.x + dx / l * 2.4, e.y + 0.6, e.z + dz / l * 2.4, vx + dx * (1.9 + R() * 0.8) + (R() - 0.5) * 6, 0.5 + R() * 2, vz + dz * (1.9 + R() * 0.8) + (R() - 0.5) * 6, 0.38 + R() * 0.2, 0.3, 1.7, 4.5, 1.9, 0.35, 0.75, { fr: 1.5, en: 0.8 }); destello(e.x + dx * 0.4, e.y, e.z + dz * 0.4, '#ff8030', 160, 0.12); },
    rayo(e) { const a = new THREE.Vector3(e.x, e.y, e.z), b = new THREE.Vector3(e.x2, e.y2, e.z2), l = a.distanceTo(b), m = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, l, 8, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 6, 9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.copy(a).lerp(b, 0.5); m.lookAt(b); m.layers.set(1); esc.add(m); rayos.push({ m, v: 0.32, V: 0.32, t: 'rayo' }); destello(b.x, b.y, b.z, '#7fe8ff', 380, 0.25); F.chispas(b.x, b.y, b.z, 0, 3, 0, 24, [1.2, 4, 6]); },
    pulso(e) { for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(anillo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 3.2, 8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(e.x, e.y + 0.6 + i * 0.6, e.z); m.layers.set(1); esc.add(m); rayos.push({ m, v: 0.6, V: 0.6, t: 'pulso', r: 26 - i * 8 }); } destello(e.x, e.y, e.z, '#6f9bff', 220, 0.3); },
    // ── Agua ── el color de las gotas sigue a la luz del cielo: de noche casi no se ven
    luzAgua(c, f) { cA.copy(c).multiplyScalar(f); },
    lluvia(f) { llueve?.fuerza(f); },
    gotea(x, y, z) { for (let i = 0; i < 3; i++) agua.nace(x, y + 0.02, z, (R() - 0.5) * 1.5, 1.1 + R() * 1.3, (R() - 0.5) * 1.5, 0.13 + R() * 0.1, 0.011, 0.007, cA.r, cA.g, cA.b, 0.9, { gr: 11 }); },
    // Estela tras una rueda (f 0..1): gotas que suben en abanico y una nube fina que se queda flotando
    quemado(x, y, z, vx, vz, col, wx, wz, a) { c1.set(col).lerp(cA, 0.55); humo.nace(x + (R() - 0.5) * 0.4, y + 0.2, z + (R() - 0.5) * 0.4, vx * 0.2 + wx * 4.6 + (R() - 0.5) * 2, 0.6 + R() * 1.3, vz * 0.2 + wz * 4.6 + (R() - 0.5) * 2, 0.9 + R() * 0.9, 0.4, 2.3 + R() * 1.2, c1.r, c1.g, c1.b, a, { fr: 0.7, gr: -0.3 }); }, // goma quemada: espesa; (wx, wz) es el aire, que la aparta de la cámara
    // Goma al frenar: sale pegada a la rueda, hacia fuera (lx, lz), y el aire la para enseguida para que no adelante al coche
    // Bajo el mar no hay humo: la frenada levanta arena y suelta burbujas
    fondo(x, y, z, vx, vz, col, f) { if (R() < 0.4) this.polvo(x, y, z, vx, vz, f * 0.8, col, 0.8); else humo.nace(x + (R() - 0.5) * 0.7, y + 0.1 + R() * 0.3, z + (R() - 0.5) * 0.7, vx * 0.5 + (R() - 0.5) * 2, 0.8 + R() * 1.6, vz * 0.5 + (R() - 0.5) * 2, 0.8 + R() * 0.8, 0.05, 0.11 + R() * 0.07, 1.3, 1.9, 2.1, 0.9 * f, { fr: 2.2, gr: -2.4 }); },
    frenada(x, y, z, vx, vz, lx, lz, col, f) { c1.set(col).lerp(cA, 0.7); humo.nace(x + (R() - 0.5) * 0.3, y + 0.12, z + (R() - 0.5) * 0.3, vx * 0.85 + lx * (1 + R() * 3), 0.5 + R() * 1.4, vz * 0.85 + lz * (1 + R() * 3), 0.6 + R() * 0.7, 0.34, 1.7 + R() * 0.9, c1.r, c1.g, c1.b, 0.8 * f, { fr: 2, gr: -0.6 }); },
    estela(x, y, z, vx, vz, f, dt) { if (R() < f * 80 * dt) humo.nace(x, y + 0.12, z, vx * 0.6 + (R() - 0.5) * 1.6, 1 + R() * 1.4, vz * 0.6 + (R() - 0.5) * 1.6, 0.45 + R() * 0.55, 0.22, 1.2 + f * 0.8, cA.r * 1.05, cA.g * 1.05, cA.b * 1.05, 0.42 * f, { fr: 1.5, gr: 0.5 });
      for (let n = f * 170 * dt; n > R(); n--) agua.nace(x + (R() - 0.5) * 0.25, y + 0.08, z + (R() - 0.5) * 0.25, vx * (0.45 + R() * 0.3) + (R() - 0.5) * 2.4, 1.5 + R() * 3.6 * f, vz * (0.45 + R() * 0.3) + (R() - 0.5) * 2.4, 0.3 + R() * 0.3, 0.02, 0.012, cA.r, cA.g, cA.b, 0.6, { gr: 13, fr: 0.8 }); },
    // Cortina de agua a los dos lados al pisar un charco. (lx, lz): hacia la derecha del coche
    charco(x, y, z, vx, vz, lx, lz, f, dt) { for (const s of [-1, 1]) { for (let n = f * 520 * dt; n > R(); n--) { const v = 2.5 + R() * 6.5 * f; agua.nace(x + lx * s * 0.9, y + 0.06, z + lz * s * 0.9, vx * 0.72 + lx * s * v + (R() - 0.5) * 2, 1.6 + R() * 7 * f, vz * 0.72 + lz * s * v + (R() - 0.5) * 2, 0.4 + R() * 0.4, 0.024, 0.012, cA.r, cA.g, cA.b, 0.85, { gr: 14, fr: 0.5 }); }
      for (let n = f * 110 * dt; n > R(); n--) humo.nace(x + lx * s * 1.1, y + 0.2, z + lz * s * 1.1, vx * 0.66 + lx * s * (2 + R() * 3), 2 + R() * 4.2 * f, vz * 0.66 + lz * s * (2 + R() * 3), 0.4 + R() * 0.4, 0.3, 1.6, cA.r * 1.1, cA.g * 1.1, cA.b * 1.1, 0.5 * f, { fr: 1.2, gr: 4 }); } },
    // La estela de cada gota se dibuja según se ve desde la cámara, que corre con el jugador
    refAgua(x, z) { agua.malla.material.uniforms.vRef.value.set(x, 0, z); },
    vapor(x, y, z) { humo.nace(x, y, z, (R() - 0.5) * 1.5, 2.2 + R() * 2.6, (R() - 0.5) * 1.5, 1.6 + R() * 1.4, 0.9, 4.2 + R() * 2, 0.62, 0.42, 0.34, 0.3, { fr: 0.5, gr: -0.3 }); },
    rayoCae: raya.cae, rayoBrillo: raya.brillo,
    // p: lo que flota en el aire del tema (ceniza, nieve…); la lluvia va aparte, con su propia fuerza
    clima(p, densidad, conLluvia) { if (p?.tipo === 'lluvia') p = null; llueve?.malla.removeFromParent(); llueve = conLluvia ? lluvias.lluvia ||= precipitacion('lluvia', Math.round(9000 * densidad)) : null; if (llueve) fijo.add(llueve.malla); prec?.malla.removeFromParent(); prec = p ? lluvias[p.tipo] ||= precipitacion(p.tipo, Math.round(p.n * densidad)) : null; if (prec) fijo.add(prec.malla); }, // se conservan: rehacerlas en el cruce daba un tirón de 65 ms
    // Mantiene una malla por cada proyectil, trampa o roca viva
    objetos(lista, t, dt, T, azulado) {
      const visto = new Set();
      for (const o of lista) {
        const k = o.k; visto.add(k); let m = vivos.get(k);
        if (!m) { const a = o.o.arma, tipo = o.o.def?.tipo; if (o.chorro) { m = new THREE.Group(); const q = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.1, 0.12), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })), s = new THREE.Mesh(anillo, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.2, 0.2), transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.add(q, s); m.userData = { q, s }; }
          else if (o.roca) { m = new THREE.Group(); const q = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.1, 0.15) })); const s = new THREE.Mesh(anillo, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.2, 0.2), transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.add(q, s); m.userData = { q, s }; }
          else if (tipo === 'mancha') { m = new THREE.Mesh(new THREE.RingGeometry(0.001, 1, 36, 5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#08070a', roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -4 })); m.userData.charco = true;
            const v = m.geometry.attributes.position, f = o.o.s; // se extiende sobre la vía: en cuesta, un disco plano se hundía a medias
            for (let i = 0; i < v.count; i++) { const x = v.getX(i), z = v.getZ(i), w = Math.atan2(z, x), r = 1 + 0.1 * Math.sin(w * 3 + f) + 0.06 * Math.sin(w * 5 + f * 2.3), q = t.punto(t.vuelta(f - z * r * o.o.def.largo), Math.max(-t.borde, Math.min(t.borde, o.o.d + x * r * o.o.def.ancho))); v.setXYZ(i, q.x, q.y + 0.04, q.z); } m.geometry.computeBoundingSphere(); }
          else if (tipo === 'mina') m = crearProyectil('trampa_mina'); else if (tipo === 'guiado') m = crearProyectil({ enjambre: 'proy_mini', tierraaire: 'proy_tierraaire' }[a] || 'proy_misil');
          if (!m) m = new THREE.Mesh(trazo, trazoMat); else if (tipo === 'guiado') m.scale.setScalar({ enjambre: 1.4, tierraaire: 1.5 }[a] || 1.9); esc.add(m); vivos.set(k, m); }
        if (m.userData.charco) continue; const p = t.punto(o.o.s, o.o.d), k0 = o.o.sentido || 1; if (k0 < 0) { p.tx = -p.tx; p.tz = -p.tz; p.rumbo += Math.PI; } // los del jefe vienen de frente
        if (o.chorro) { const u = Math.max(0, o.o.t / 1.7), e = o.o.r * (1 - u * 0.75); m.position.set(p.x, p.y, p.z); m.userData.q.position.y = 0.05; m.userData.q.scale.set(e, 1, e); m.userData.q.material.opacity = o.o.t > 0 ? 0.35 + 0.35 * Math.sin(T * 22) * (1 - u) : 1; m.userData.s.position.y = 0.12; m.userData.s.scale.setScalar(o.o.r * (1.1 + 0.15 * Math.sin(T * 18)));
          if (o.o.t <= 0) { for (let i = 0; i < 7; i++) chispa.nace(p.x + (R() - 0.5) * 1.6, p.y, p.z + (R() - 0.5) * 1.6, (R() - 0.5) * 3.5, 13 + R() * 11, (R() - 0.5) * 3.5, 0.7 + R() * 0.5, 0.75, 0.25, 5.5, 1.9, 0.25, 0.9, { gr: 24, en: 0.7 }); destello(p.x, p.y + 3, p.z, '#ff7a28', 260, 0.15); } else if (R() < 0.5) F.chispas(p.x, p.y, p.z, 0, 2, 0, 1); continue; }
        if (o.roca) { const u = o.o.t / 1.7, h = u * u * 60 + 0.8; m.position.set(p.x, p.y, p.z); m.userData.q.position.y = h; m.userData.q.rotation.x = T * 4; m.userData.s.position.y = 0.12; m.userData.s.scale.setScalar(o.o.r * (1.1 + 0.2 * Math.sin(T * 18))); m.userData.s.material.opacity = 1 - u * 0.6; chispa.nace(p.x + (R() - 0.5), p.y + h + 1, p.z + (R() - 0.5), 0, 6, 0, 0.5, 1.2, 0.2, 5, 1.8, 0.3, 0.6, { en: 0.8 }); continue; }
        const bala = !o.trampa && o.o.def.tipo === 'bala'; m.position.set(p.x, p.y + (o.trampa ? 0.03 : o.o.h) + (bala ? 0.45 : 0), p.z); // la trazadora se dibuja algo más alta, para verla por encima del capó
        m.rotation.y = p.rumbo + (o.o.vd ? Math.atan2(-o.o.vd * k0, o.o.vs) : 0); if (o.o.vh !== undefined) { m.rotation.order = 'YXZ'; m.rotation.x = -Math.atan2(o.o.vh, o.o.vs * 0.5); }
        if (bala && R() < 0.5) fogon(p.x - p.tx * 1.6, m.position.y, p.z - p.tz * 1.6, p.tx * o.o.vs, p.tz * o.o.vs, 0.4, 7, 3.6, 0.7, 0.04); // de frente la cápsula es un punto: el halo la delata
        // Misil y cohetes: llama viva detrás de la tobera y estela de humo que se queda. El tierra-aire deja la suya, fina y blanca
        if (!o.trampa && o.o.arma === 'tierraaire') fogon(p.x - p.tx * 0.7, p.y + o.o.h, p.z - p.tz * 0.7, p.tx * o.o.vs, p.tz * o.o.vs, 1.2, 8, 4, 0.9, 0.05);
        if (!o.trampa && o.o.arma === 'tierraaire') { for (let i = 0; i < 2; i++) { humo.nace(p.x - p.tx * i, p.y + o.o.h, p.z - p.tz * i, (R() - 0.5), 0.4, (R() - 0.5), 0.9, 0.14, 0.95, 0.75, 0.73, 0.7, 0.3); chispa.nace(p.x - p.tx * 0.7, p.y + o.o.h, p.z - p.tz * 0.7, 0, 0, 0, 0.09, 0.4, 0.15, 5, 2.4, 0.6, 0.9); } }
        if (!o.trampa && o.o.def.tipo === 'guiado' && o.o.arma !== 'tierraaire') { const chico = o.o.arma === 'enjambre', x = p.x - p.tx * 1.1, y = p.y + o.o.h, z = p.z - p.tz * 1.1; fogon(x, y, z, p.tx * o.o.vs, p.tz * o.o.vs, chico ? 0.5 : 1.2, 7, 3, 0.6, 0.05); for (let i = chico ? 1 : 3; i > 0; i--) { humo.nace(x - p.tx * i * 0.6, y, z - p.tz * i * 0.6, (R() - 0.5), 0.5, (R() - 0.5), chico ? 0.8 : 1.3, chico ? 0.25 : 0.5, chico ? 0.9 : 1.9, 0.17, 0.15, 0.14, chico ? 0.5 : 0.75); chispa.nace(x - p.tx * i * 0.5, y, z - p.tz * i * 0.5, (R() - 0.5) * 2, (R() - 0.5) * 2, (R() - 0.5) * 2, 0.09, chico ? 0.3 : 0.6, 0.12, 5, 1.8, 0.3, 0.8, { en: 0.8 }); } }
      }
      for (const [k, m] of vivos) if (!visto.has(k)) { quita(m); vivos.delete(k); }
    },
    // Uno de cada, para que su sombreador se compile en la carga y no en el primer disparo
    muestra(s, p, t) { const o = (arma, tipo, x = {}) => ({ arma, def: { tipo, ancho: 1, largo: 1 }, s, d: 0, h: 0.5, vd: 0, vs: 1, ...x }); F.rayo({ x: p.x, y: p.y, z: p.z, x2: p.x, y2: p.y + 1, z2: p.z + 1 }); F.pulso(p);
      F.objetos([['misil', 'guiado'], ['enjambre', 'guiado'], ['', 'bala'], ['tierraaire', 'guiado']].map(([a, b], i) => ({ k: 'm' + i, o: o(a, b) })).concat([{ k: 'n4', trampa: 1, o: o('mina', 'mina') }, { k: 'n5', trampa: 1, o: o('aceite', 'mancha') }, { k: 'n6', roca: 1, o: o('', '', { t: 0.5, r: 3 }) }, { k: 'n7', chorro: 1, o: o('', '', { t: 0.5, r: 2 }) }]), t, 0, 0); },
    huella: hue.marca, colorHuella: (c) => hue.color.set(c),
    ojo(cam, enTunel) { for (const l of [prec, llueve]) if (l) { l.malla.material.uniforms.cam.value.copy(cam); l.ver(!enTunel); } }, // la misma lluvia, vista desde otra cámara
    paso(dt, cam, enTunel) { fuego.paso(); humo.paso(dt); chispa.paso(dt); agua.paso(dt); prec?.paso(dt, cam, !enTunel); llueve?.paso(dt, cam, !enTunel); for (const q of luz) { q.v = Math.max(0, q.v - dt); q.l.intensity = q.v > 0 ? q.f * (q.v / q.V) ** 2 : 0; }
      for (let i = rayos.length - 1; i >= 0; i--) { const r = rayos[i]; r.v -= dt; const k = r.v / r.V; if (r.v <= 0) { r.m.removeFromParent(); if (r.t === 'rayo') r.m.geometry.dispose(); rayos.splice(i, 1); continue; } r.m.material.opacity = k; if (r.t === 'pulso') { r.m.scale.setScalar(1 + (1 - k) * r.r); r.m.material.opacity = k * k * 0.6; } else r.m.scale.set(k, k, 1); } },
    soltar() { fuego.soltar(); brillo.soltar(); haz.soltar(); haz.malla.removeFromParent(); for (const l of Object.values(lluvias)) l.soltar(); for (const m of vivos.values()) quita(m); vivos.clear(); for (const { m } of rayos) quita(m); rayos.length = 0; raya.soltar(); anillo.dispose(); trazo.dispose(); trazoMat.dispose(); for (const s of [humo, chispa, agua, hue]) { s.malla.geometry.dispose(); s.malla.material.dispose(); } fijo.removeFromParent(); luz.forEach((q) => q.l.removeFromParent()); },
  };
  return F;
}
