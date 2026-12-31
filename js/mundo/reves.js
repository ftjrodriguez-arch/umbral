// reves.js — La ciudad colgada del cielo: torres boca abajo, la torre grande, calles con tráfico allá arriba y neones del revés.
// Todo lo que se mueve va por uTiempo (la hora de la carrera): por wifi se ve igual en todos los teléfonos.
import * as THREE from 'three';
import { U } from './materiales.js';
import { torres, techo, TORRE } from '../nucleo/reves.js';

const AIRE = /* glsl */`vec3 aire(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float L=length(v); float h=1.-smoothstep(.03,.34,v.y/max(L,1.)); return mix(c,mix(vec3(.20,.045,.24),vec3(.95,.30,.14),h*h),(1.-exp(-L*.0013))*.92); }`;
const VS = 'varying vec3 w; varying vec2 v; void main(){ v=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }';

// El suelo de arriba: manzanas, calles con farolas y dos ríos de faros por avenida
const SUELO = /* glsl */`uniform float uTiempo; varying vec3 w; varying vec2 v; ${AIRE}
float az(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float raya(float d, float a, float px){ return clamp((a-d)/px+.5,0.,1.); }
vec3 calles(vec2 p, float px){ // calles cada 'P' metros a lo largo de x; las avenidas, una de cada tres
  float n=floor(p.y/34.+.5), d=abs(p.y-n*34.), av=step(mod(n,3.),.5), ancho=mix(2.6,7.5,av);
  vec3 c=mix(vec3(.10,.035,.09),vec3(.30,.12,.10),av)*raya(d,ancho,px);
  float far=abs(fract(p.x/17.)-.5)*17.; c+=vec3(2.6,1.35,.35)*raya(length(vec2(far,d-ancho)),1.1,px)*min(1.,2.4/px); c+=vec3(.55,.25,.07)*(1.-raya(d,ancho,px))*exp(-abs(d-ancho)*.5)*.25;
  if(av>.5){ float s=p.y>n*34.?1.:-1., x=p.x*s-uTiempo*(17.+9.*az(vec2(n,s))), k=floor(x/19.), u=fract(x/19.)*19.;
    float hay=step(.3,az(vec2(k,n*3.+s))), luz=raya(abs(d-3.4),1.1,px)*hay;
    vec3 col=s>0.?vec3(3.6,2.9,1.9):vec3(3.2,.28,.22); float cola=smoothstep(11.,0.,u)*step(0.,u);
    c+=col*luz*mix(cola,.3,smoothstep(3.,9.,px)); }
  return c; }
void main(){
  vec2 p=w.xz; float px=max(length(fwidth(p)),.05);
  vec2 g=floor(p/8.5), q=abs(fract(p/8.5)-.5); float h=az(g), m=az(floor(p/34.));
  vec3 c=mix(vec3(.020,.010,.042),vec3(.055,.022,.075),m);
  vec3 tono=h>.93?vec3(.25,1.6,1.5):h>.9?vec3(1.8,.35,1.1):vec3(1.7,.95,.32);
  float vent=raya(max(q.x,q.y)*8.5,1.6,px)*step(.62,h); c+=tono*mix(vent*(.35+.65*az(g+3.)),.075,smoothstep(2.5,8.,px));
  c+=calles(p,px)+calles(p.yx+vec2(0.,13.),px);
  float lejos=length(p-cameraPosition.xz);
  gl_FragColor=vec4(aire(c,w),1.-smoothstep(850.,2100.,lejos)); }`;

// Autopista colgada que cruza por encima: se le ve el asfalto, con el tráfico boca abajo. v: metros a lo ancho y a lo largo
const AUTOPISTA = /* glsl */`uniform float uTiempo; varying vec3 w; varying vec2 v; ${AIRE}
float az(float p){ return fract(sin(p*127.1)*43758.5453); }
void main(){
  float x=v.x, px=max(fwidth(v.y),.05), ax=abs(x);
  vec3 c=vec3(.035,.022,.055);
  c+=vec3(.2,2.4,2.3)*smoothstep(.55,.2,abs(ax-9.4)); c+=vec3(2.2,1.3,.4)*smoothstep(.35,.1,ax);
  c+=vec3(1.6,.85,.25)*exp(-length(vec2(ax-8.,abs(fract(v.y/22.)-.5)*22.))*.55);
  for(int i=0;i<2;i++){ float s=x>0.?1.:-1., cx=ax-(2.6+float(i)*3.6), y=v.y*s-uTiempo*(21.+float(i)*8.), k=floor(y/27.), u=fract(y/27.)*27.-8.;
    float hay=step(.35,az(k+s*7.+float(i)*13.)); if(hay<.5) continue;
    float caja=smoothstep(1.35,1.1,abs(cx))*smoothstep(2.6+px,2.3,abs(u));
    c=mix(c,vec3(.10,.07,.16),caja);
    float ojo=smoothstep(.45,.15,abs(abs(cx)-.75)); vec3 col=s>0.?vec3(5.,4.3,3.):vec3(4.5,.3,.2);
    c+=col*ojo*smoothstep(.7+px,.2,abs(u-2.4)); c+=col*.16*smoothstep(1.6,0.,abs(cx))*smoothstep(10.,0.,u-2.6)*step(2.6,u); }
  gl_FragColor=vec4(aire(c,w),1.); }`;

export function vestirReves(k, { nuevo, unir, emisivo, material, texto, vivos, detalle }) {
  const { t, az } = k, COL = ['#5b4a7a', '#43355f', '#6d5270', '#39406a', '#7a5a68', '#332b52'], NEON = ['#4dfff0', '#ffc24a', '#ff4fc0', '#4dfff0', '#ffc24a'], de = (L) => L[Math.floor(az() * L.length)];
  // Torres colgadas, con su canto de neón en la azotea de abajo, depósitos y antenas
  const L = torres(t, az), rotulos = [];
  for (const q of L) {
    if (!detalle && !q.cerca && az() < 0.4) continue;
    const { x, z, ry, w, f, bajo, alto } = q, h = alto - bajo, c = de(COL), o = { ry, c, inv: 1 };
    k.poner('colgada', x, alto, z, { ...o, e: [w, h, f] });
    if (h > 40 && az() < 0.7) k.poner('colgada', x, bajo, z, { ...o, e: [w * 0.55, Math.min(9, (bajo - 3) * 0.4), f * 0.55] });
    const lejos = !q.cerca && alto < 120; if (lejos) continue;
    k.poner('canto_', x, bajo + 0.15, z, { ry, e: [w, 1, f], c: de(NEON) });
    if (az() < 0.75) k.poner('pilar', x + (az() - 0.5) * w * 0.5, bajo - 2.4, z + (az() - 0.5) * f * 0.5, { ry, e: [w * 0.25, 2.4, f * 0.25], c: '#3a3150' });
    if (az() < 0.5) { const l = Math.min(10, (bajo - 3) * 0.6), ax = x + (az() - 0.5) * w * 0.7, az_ = z + (az() - 0.5) * f * 0.7; if (l > 2) { k.poner('pilar', ax, bajo - l, az_, { e: [0.25, l, 0.25], c: '#8a80a8' }); k.poner('piloto_', ax, bajo - l, az_, { c: '#ffffff' }); } }
    if (q.cerca && h > 30 && az() < 0.3) rotulos.push(q);
  }
  // Rótulos de neón en banderola, escritos del revés: perpendiculares a la calle, para leerlos al llegar
  const PAL = ['REVÉS', 'ÁTICO', 'CÉNIT', 'VÉRTIGO', 'NIMBO', 'HOTEL ORO'], TINTA = ['#4dfff0', '#ffc24a', '#ff4fc0'];
  const lamina = (() => { const c = document.createElement('canvas'); c.width = 960; c.height = 640; const x = c.getContext('2d'); PAL.forEach((p, i) => { const q = texto(p, TINTA[i % 3], { vertical: true }); x.drawImage(q.image, i * 160, 0, 160, 640); q.dispose(); }); const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 4; const m = emisivo('#fff', 2.4); m.map = q; m.side = THREE.DoubleSide; return m; })();
  for (const q of rotulos) {
    const n = t.cercano(q.x, q.z), p = t.punto(n.s, n.d), dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), alto = 13 + az() * 6, ancho = alto / 4, s = Math.min(q.w, q.f) / 2 + ancho / 2, i = Math.floor(az() * PAL.length);
    const g = new THREE.PlaneGeometry(ancho, alto), uv = g.attributes.uv; for (let j = 0; j < 4; j++) uv.setX(j, (i + uv.getX(j)) / 6);
    g.rotateZ(Math.PI).rotateY(Math.atan2(-p.tx, -p.tz)).translate(q.x + dx / d * s, q.bajo + 2 + alto / 2, q.z + dz / d * s); unir('neonR', () => lamina, g);
  }
  // La torre grande: pisos de planta estrellada que se estrechan hacia abajo, con las aristas y los aros encendidos
  TORRE.forEach(([a, b, m], i) => {
    for (const ry of [0, Math.PI / 4]) k.poner('colgada', 0, b - (ry ? 0.4 : 0), 0, { e: [m * 2, b - a, m * 2], ry, inv: 1, fijo: 1, c: '#8a6a50' });
    const c = i % 2 ? '#ffc24a' : '#4dfff0';
    for (let j = 0; j < 8; j++) { const g = j * Math.PI / 4; unir('aro' + (i % 2), () => emisivo(c, 3.2), new THREE.BoxGeometry(0.9, b - a, 0.9).translate(Math.cos(g) * m * 1.415, (a + b) / 2, Math.sin(g) * m * 1.415)); }
    unir('aro' + (i % 2), () => emisivo(c, 3.2), new THREE.TorusGeometry(m * 1.5, 0.8, 6, 64).rotateX(Math.PI / 2).translate(0, a + 0.3, 0));
  });
  unir('aro0', () => emisivo('#4dfff0', 3.2), new THREE.CylinderGeometry(0.6, 0.05, 16, 8).translate(0, -3, 0)); // la aguja casi toca el agua
  // Anillos que giran alrededor de ella, hechos de tramos. El último es un halo por encima de la propia vía (84 m: sobre la cámara satélite)
  [[34, 36, '#ff4fc0', 0.22], [62, 56, '#4dfff0', -0.14], [104, 80, '#ffc24a', 0.1], [84, 124, '#ff4fc0', -0.05]].forEach(([y, r, c, v], i) => {
    const g = []; for (let j = 0; j < 16; j++) g.push(new THREE.TorusGeometry(r, i > 2 ? 1.3 : 0.7, 5, 10, 0.28).rotateX(Math.PI / 2).rotateY(j / 16 * 6.2832));
    const m = nuevo(juntar(g), emisivo(c, 2.8), { movil: true, sombra: false }); m.position.y = y; vivos.push((T) => { m.rotation.y = T * v + i; });
  });
  // El suelo de arriba
  const m = (frag, extra) => new THREE.ShaderMaterial({ uniforms: { uTiempo: U.uTiempo }, vertexShader: VS, fragmentShader: frag, side: THREE.DoubleSide, toneMapped: false, ...extra });
  { const N = 90, R = 5200, g = new THREE.PlaneGeometry(R, R, N, N).rotateX(Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let d = 1e18; for (let j = 0; j < t.n; j += 12) d = Math.min(d, (t.x[j] - x) ** 2 + (t.z[j] - z) ** 2); p.setY(i, techo(Math.sqrt(d)) + 2); }
    const s = nuevo(g, m(SUELO, { transparent: true }), { sombra: false, recibe: false }); s.renderOrder = -5; s.frustumCulled = false; }
  // Autopistas colgadas que cruzan por encima de la vía, con sus pilares hasta el suelo de arriba
  [[0.07, 80, 0.2], [0.3, 92, -0.5], [0.55, 80, 0.4], [0.68, 98, -0.1], [0.86, 84, 0.3]].forEach(([fr, y, giro]) => {
    const q = t.punto(fr * t.largo), a = q.rumbo + Math.PI / 2 + giro, ux = Math.sin(a), uz = Math.cos(a), pos = [], uv = [], ix = [], N = 60, LG = 800;
    for (let i = 0; i <= N; i++) { const s = (i / N - 0.5) * LG, yy = y + (s / LG) ** 2 * 60, x = q.x + ux * s, z = q.z + uz * s; for (const l of [-10, 10]) { pos.push(x - uz * l, yy, z + ux * l); uv.push(l, s); } if (i) { const b = i * 2; ix.push(b - 2, b - 1, b, b, b - 1, b + 1); }
      if (i % 6 === 3 && Math.hypot(x, z) > 80) k.poner('pilar', x, yy + 0.3, z, { e: [2.4, Math.max(1, 134 - yy), 2.4], ry: a, c: '#3a2f55', fijo: 1 }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    nuevo(g, m(AUTOPISTA), { sombra: false, recibe: false });
  });
}
const juntar = (L) => { const g = new THREE.BufferGeometry(), pos = [], ix = []; let n = 0; for (const q of L) { pos.push(...q.attributes.position.array); for (const i of q.index.array) ix.push(i + n); n += q.attributes.position.count; q.dispose(); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); return g; };
