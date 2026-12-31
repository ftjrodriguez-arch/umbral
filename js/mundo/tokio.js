// tokio.js — «Noche de Tokio»: el gran cruce en diagonal, la torre de celosía, el puente colgante sobre la bahía, la puerta del farol
// gigante con su pagoda, los rascacielos, el callejón de farolillos, el tren elevado y el monte nevado. Rótulos inventados.
import * as THREE from 'three';
import { U, material } from './materiales.js';
import * as G from './geometria.js';
import { caja, cil, lienzo, tejado } from './kioto.js';
import { crearAzar, fbm, suave } from '../nucleo/util.js';

// Tramos de la vuelta (parte de la vuelta)
const CRUCE = 0.056, PUENTE = [0.165, 0.315], PUERTA = 0.412, PUESTOS = [0.425, 0.49], CALLEJON = [0.655, 0.745], TREN = [0.765, 0.895];
const BAHIA = { x0: -370, x1: 320, z0: -950, z1: -240 }; // coordenadas del mundo
const FUERA = (x, z) => Math.max(BAHIA.x0 - x, x - BAHIA.x1, BAHIA.z0 - z, z - BAHIA.z1); // metros a la orilla; negativo: en el agua
const dentro = (f, [a, b], m = 0) => f > a - m && f < b + m;

const NOCHE = {
  puerta: 'neon', nublado: 0.25, celda: 420, como: 'tokio',
  sol: { dir: [-0.5, 0.45, -0.4], color: '#9fb0ff', fuerza: 0.9 }, ambiente: 1.55, faros: 1, relleno: '#6a5a9c', lamp: [19, 6.6, 8.4, 9, '#ffd9b0'],
  cielo: { cenit: '#080f2e', medio: '#1d2f6e', horizonte: '#8a4a8c', nube: '#2a2a5c', nubes: 0.34, nubeSol: 0.18, estrellas: 0.55, sol: 0.4, disco: 0.9996, suelo: '#0a0a18' },
  entorno: [['#ff7ab0', 2.8, 0.4, 3, 30, 5], ['#6fe8ff', 2, 2.1, 5, 24, 5], ['#ffb060', 2, 3.6, 4, 26, 5], ['#ffd9a0', 4, 5.1, 8, 12, 10], ['#8fa8ff', 2.6, 1.2, 14, 26, 6], ['#c070ff', 2.4, 4.4, 3, 34, 5]],
  niebla: { color: '#3a2e62', sol: '#8a5ac0', dens: 0.00095, base: 0, caida: 0.01, max: 0.76 }, rayos: 0,
  grado: { exposicion: 1.4, contraste: 0.36, saturacion: 1.14, vineta: 0.45, umbral: 1.25, resplandor: 0.38, sombras: '#d4dcff', luces: '#fff0e4' }, onda: [0, 0],
  bruma: ['#ff4a8a', '#2fb0e0', 0.09],
  via: { base: '#4c4a52', linea: '#f4ecd4', cob: '#444', par: [0.9, 0, 0.14, 0.7], tipo: 1 }, lluvia: null, luzTunel: '#ff9d4d', acento: '#ff5fb0', viaducto: true,
  agua: { nivel: 0, hondo: '#050a1c', claro: '#10283e' }, caustica: 0.3, espejo: 'via', polvo: '#56617c',
  suelo: { capas: [5, 5, 5], piso: '#23222c', roca: '#282834', alto: '#23222c', extra: '#2c2c38', par: [0.6, 999, 0, 0.92] },
  flor: 0.45,
  alt: (e, l, yr, x, z) => { const q = FUERA(x, z); return q < 6 ? yr - 0.9 + (-8 - yr + 0.9) * suave(6, -10, q) : yr - 0.9; },
  vestir: (k) => k.tokio(),
};
// La misma ciudad al amanecer: la segunda vuelta
const ALBA = { ...NOCHE, nublado: 0.4,
  sol: { dir: [0.7, 0.2, -0.35], color: '#ffb48a', fuerza: 3.4 }, ambiente: 1.35, faros: 0.4, relleno: '#8a7a96',
  cielo: { cenit: '#4a6ab4', medio: '#c9a0c8', horizonte: '#ffc09a', nube: '#a87898', nubes: 0.45, nubeSol: 1.7, sol: 1.3, suelo: '#5a4a5a' },
  niebla: { color: '#d8a8b0', sol: '#ffc49a', dens: 0.00075, base: 0, caida: 0.012, max: 0.76 },
  grado: { exposicion: 1.08, contraste: 0.44, saturacion: 1.12, vineta: 0.42, umbral: 1.5, resplandor: 0.26, sombras: '#e2e2f8', luces: '#ffeedd' },
  via: { ...NOCHE.via, par: [0.5, 0, 0.14, 0.8] }, agua: { nivel: 0, hondo: '#3a4a7a', claro: '#9a86a8' }, flor: 0.15,
};
export const TEMAS_TOKIO = { tokio: NOCHE, tokioAlba: ALBA };

// Pantallas gigantes: anuncios inventados de formas y colores que cambian con la hora de la carrera
function pantallas(geos) {
  return new THREE.Mesh(G.mergeGeometries(geos), new THREE.ShaderMaterial({ uniforms: { uTiempo: U.uTiempo, uRuidoTex: U.uRuidoTex }, side: THREE.DoubleSide,
    vertexShader: 'attribute float aS; varying vec2 v; varying float s; void main(){ v=uv; s=aS; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTiempo; uniform sampler2D uRuidoTex; varying vec2 v; varying float s;
    vec3 tono(float h){ return clamp(abs(fract(h+vec3(0.,.666,.333))*6.-3.)-1.,0.,1.); }
    void main(){ float t=uTiempo*.22+s*7.31, n=floor(t), f=fract(t), tipo=mod(n+floor(s*13.),4.); vec3 a=tono(fract(n*.37+s)), b=tono(fract(n*.37+s+.45)); vec2 p=v-.5; vec3 c;
      if(tipo<1.) c=mix(a,b,step(.5,fract((v.x+v.y*.6)*4.-uTiempo*.5)));
      else if(tipo<2.) c=mix(b*.25,a,smoothstep(.02,.0,abs(fract(length(p*vec2(1.6,1.))*5.-uTiempo*.8)-.5)-.22))+step(length(p*vec2(1.6,1.)),.16)*vec3(1.);
      else if(tipo<3.) c=mix(b,a,v.y)*(.35+.9*step(.45,texture2D(uRuidoTex,floor(v*vec2(14.,9.))/32.+n*.1-vec2(0.,floor(uTiempo*3.)/32.)).r));
      else { float h=.18+.55*texture2D(uRuidoTex,vec2(floor(v.x*10.)/16.+s,uTiempo*.05)).a; c=mix(vec3(.02,.02,.08),mix(a,b,v.y),step(v.y,h)*step(.15,fract(v.x*10.))); }
      float marco=step(.02,v.x)*step(v.x,.98)*step(.03,v.y)*step(v.y,.97), punto=.82+.18*step(.3,fract(v.x*90.))*step(.3,fract(v.y*60.));
      gl_FragColor=vec4(c*marco*punto*1.9*smoothstep(0.,.08,f+step(1.,tipo)),1.); }` }));
}
// Neones verticales y horizontales en una sola lámina
const ROTULOS = ['ラーメン', '寿司', 'カラオケ', 'ホテル', 'NEKO', '酒場', 'HOSHI', '薬', '喫茶', 'ゲーム'], NEON = ['#ff4b6a', '#5dfff0', '#ffb03a', '#ff5fd0', '#7db4ff'];

// k: las herramientas del mundo (mundo.js); o: { nuevo, unir, emisivo, texto, vivos, detalle, p }
export function vestirTokio(k, { nuevo, unir, emisivo, texto, vivos, detalle, p }) {
  const { t, az } = k, L = t.largo, alba = p.flor < 0.3, m4 = new THREE.Matrix4(), ocupado = [], un = (l) => l[Math.floor(az() * l.length)];
  const punto = (s, d) => t.punto(s, d, {});
  const libre = (x, z, r) => k.libre(x, z, r, true) && FUERA(x, z) > r && !ocupado.some((q) => Math.hypot(x - q[0], z - q[1]) < r + q[2]);
  const MAT = {
    Rojo: () => material('muro', { color: '#d03a24', roughness: 0.55, emissive: '#ff3a18', emissiveIntensity: alba ? 0.08 : 0.3 }), Negro: () => material('muro', { color: '#1c1a22', roughness: 0.5 }),
    Blanco: () => material('muro', { color: '#e8e6ee', roughness: 0.45, metalness: 0.2, emissive: '#8890c0', emissiveIntensity: alba ? 0.05 : 0.3 }), Teja: () => material('muro', { color: '#38404e', roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide }),
    Madera: () => material('muro', { color: '#5a3426', roughness: 0.8 }), Gris: () => material('muro', { color: '#5a6072', roughness: 0.6, metalness: 0.3 }),
    luzCalida: () => emisivo('#ffb45e', alba ? 1.4 : 3), luzTorre: () => emisivo('#ff5a14', alba ? 1.2 : 3.2), luzCanto: () => emisivo('#fff2dc', alba ? 1.2 : 3.4), luzFarol: () => emisivo('#ff2a18', alba ? 1.2 : 1.9),
    luzIris0: () => emisivo('#ff4a8a', 4), luzIris1: () => emisivo('#ffb23a', 4), luzIris2: () => emisivo('#5affb0', 4), luzIris3: () => emisivo('#4ac8ff', 4), luzIris4: () => emisivo('#a870ff', 4),
  };
  const pon = (mat, g, sec = '') => unir((mat.startsWith('luz') ? mat.replace('luz', 'luzTk') : 'tk' + mat) + sec, MAT[mat], g.index ? g.toNonIndexed() : g);
  const obra = (sec, x, y, z, ry) => { m4.makeRotationY(ry).setPosition(x, y, z); const M = m4.clone(); return (mat, g) => pon(mat, g.applyMatrix4(M), sec); };
  const barra = (a, b, r, seg = 5) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const c = a.clone().add(b).multiplyScalar(0.5); return g.translate(c.x, c.y, c.z); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const enPuente = (s) => dentro(s / L, PUENTE);

  // Bordes: barrera con tiras de luz
  for (const l of [-1, 1]) { k.muro([[0, -1], [0, 0.7], [0.2, 0.9], [0.45, 0.9], [0.45, -1.6], [-2.5, -2.4]], l, 'hormigon'); k.muro([[-0.03, 0.5], [-0.03, 0.62]], l, l > 0 ? 'ledA' : 'ledMar'); }
  // Pilares de la autopista sobre la bahía y calzada con canto
  for (let s = PUENTE[0] * L; s < PUENTE[1] * L; s += 34) { const q = punto(s, 0); k.poner('pilar', q.x, -9, q.z, { e: [t.borde * 1.5, q.y + 7.6, 2.4], ry: q.rumbo, c: '#4a4c5c', fijo: 1 }); }

  // El gran cruce: cebras en los cuatro lados y en las dos diagonales
  { const s0 = CRUCE * L, largo = 58, map = lienzo(512, (x) => { x.clearRect(0, 0, 512, 512); x.fillStyle = 'rgba(238,236,228,.92)';
      const cebra = (ax, ay, bx, by, ancho) => { const d = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax); x.save(); x.translate(ax, ay); x.rotate(a); for (let u = 6; u < d - 14; u += 24) x.fillRect(u, -ancho / 2, 13, ancho); x.restore(); };
      cebra(20, 40, 492, 40, 56); cebra(20, 472, 492, 472, 56); cebra(40, 76, 40, 436, 48); cebra(472, 76, 472, 436, 48); cebra(66, 76, 446, 436, 50); cebra(446, 76, 66, 436, 50); });
    const n = 30, pos = [], uv = [], ix = [];
    for (let i = 0; i <= n; i++) { const s = s0 - largo / 2 + largo * i / n; for (let j = 0; j <= 10; j++) { const q = punto(s, (j / 5 - 1) * (t.borde - 0.1)); pos.push(q.x, q.y + 0.035, q.z); uv.push(j / 10, i / n); if (i && j) { const a = (i - 1) * 11 + j - 1, b = a + 11; ix.push(a, a + 1, b, b, a + 1, b + 1); } } }
    const g = G.malla(pos, ix, { uv: [uv, 2] }); if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
    nuevo(g, material('muro', { map, transparent: true, depthWrite: false, roughness: 0.6, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: alba ? 0.05 : 0.22, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { sombra: false }); }

  // Pantallas gigantes: en los edificios del cruce y repartidas por el centro
  const pant = [];
  const pantalla = (x, y, z, ry, w, h) => { const g = new THREE.PlaneGeometry(w, h); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(4).fill(az()), 1)); m4.makeRotationY(ry).setPosition(x, y, z); pant.push(g.applyMatrix4(m4)); };
  // Edificio con su pantalla mirando a quien llega
  const bloque = (s, l, fuera, w, h, color, pw, ph, py) => { const q = punto(s, l * (t.borde * t.ancha(s) + fuera + w / 2)); if (!libre(q.x, q.z, w * 0.6)) return; ocupado.push([q.x, q.z, w * 0.62]);
    k.poner('torre', q.x, q.y - 9, q.z, { e: [w, h + 8, w], ry: q.rumbo, c: color, fijo: 1 });
    // cara hacia la vía y cara hacia quien viene
    const lado = punto(s, l * (t.borde * t.ancha(s) + fuera - 0.3)); pantalla(lado.x, q.y + py, lado.z, q.rumbo + (l > 0 ? Math.PI / 2 : -Math.PI / 2), pw, ph);
    pantalla(q.x - q.tx * (w / 2 + 0.3), q.y + py, q.z - q.tz * (w / 2 + 0.3), q.rumbo + Math.PI, w * 0.82, ph * 0.9); };
  { const s = CRUCE * L; let i = 0; for (const l of [-1, 1]) for (const [ds, w, h, py] of [[-46, 20, 34, 16], [40, 24, 52, 24], [66, 18, 40, 14], [-84, 18, 46, 20]]) bloque(s + ds, l, 6, w, h, ['#5a5560', '#4b5266', '#665d5c'][i++ % 3], w * 0.85, py * 0.75, py); }
  for (const [f, l] of [[0.012, 1], [0.1, -1], [0.34, 1], [0.37, -1], [0.54, 1], [0.575, -1], [0.62, 1], [0.93, -1], [0.965, 1]]) bloque(f * L, l, 9, 20, 40 + az() * 24, '#4b5266', 16, 11, 14 + az() * 8);
  { const m = pantallas(pant); nuevo(m.geometry, m.material, { sombra: false }); }

  // Neones repartidos, todos en una lámina
  { const LA = 1024, sitio = (j, v) => v ? [j * 102, 512, 100, 500] : [(j % 2) * 512, Math.floor(j / 2) * 102, 500, 100];
    const c = document.createElement('canvas'); c.width = c.height = LA; const x = c.getContext('2d');
    for (const v of [false, true]) ROTULOS.forEach((w, j) => { const q = texto(w, NEON[j % 5], { vertical: v, w: 500, h: 100 }); x.drawImage(q.image, ...sitio(j, v)); q.dispose(); });
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const mat = emisivo('#fff', alba ? 1.3 : 2.4); mat.map = map; mat.side = THREE.DoubleSide;
    const g = [];
    const rotulo = (s, l, e, y, j, vert, h) => { const q = punto(s, l * (t.borde * t.ancha(s) + e)), w = vert ? h * 0.2 : h * 5, q2 = new THREE.PlaneGeometry(w, h), uv = q2.attributes.uv, [lx, ly, lw, lh] = sitio(j, vert); for (let i = 0; i < 4; i++) uv.setXY(i, (lx + 1 + uv.getX(i) * (lw - 2)) / LA, 1 - (ly + 1 + (1 - uv.getY(i)) * (lh - 2)) / LA); m4.makeRotationY(q.rumbo + Math.PI + l * 0.3).setPosition(q.x, q.y + y, q.z); g.push(q2.applyMatrix4(m4)); pon('Gris', caja(0.18, y - h / 2 + 1, 0.18, q.x, q.y - 1, q.z), Math.floor(s / 600)); };
    for (let i = 0, n = detalle ? 190 : 110; i < n; i++) { const s = az() * L, f = s / L, l = az() < 0.5 ? -1 : 1, vert = az() < 0.65, h = vert ? 8 + az() * 7 : 1.7 + az() * 1.2; if (t.enTunel(s) || enPuente(s) || dentro(f, TREN) && l < 0 || Math.abs(f - PUERTA) < 0.02) continue; rotulo(s, l, 3 + az() * 14, (vert ? h / 2 : 0) + 5 + az() * 7, Math.floor(az() * 10), vert, h); }
    nuevo(G.mergeGeometries(g), mat, { sombra: false }); }

  // Torre de celosía roja y blanca, al fondo de la recta de salida
  { const q = punto(0, 0), o = obra('torre', 500, q.y - 2, -570, 0.3), H = 150, ancho = (y) => 29 * Math.pow(1 - y / H, 2.1) + 2.2;
    const niv = [0, 12, 24, 36, 48, 60, 72, 84, 96, 108];
    for (let i = 0; i < niv.length - 1; i++) { const y0 = niv[i], y1 = niv[i + 1], a = ancho(y0), b = ancho(y1), mat = i % 3 === 2 ? 'luzCanto' : 'luzTorre', C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let c = 0; c < 4; c++) { const [x0, z0] = C[c], [x1, z1] = C[(c + 1) % 4]; o(mat, barra(V(x0 * a, y0, z0 * a), V(x0 * b, y1, z0 * b), 0.85 - i * 0.05, 6)); o(mat, barra(V(x0 * a, y0, z0 * a), V(x1 * b, y1, z1 * b), 0.26, 4)); o(mat, barra(V(x1 * a, y0, z1 * a), V(x0 * b, y1, z0 * b), 0.26, 4)); o(mat, barra(V(x0 * b, y1, z0 * b), V(x1 * b, y1, z1 * b), 0.34, 4)); } }
    for (const [y, w, h] of [[50, 24, 6], [96, 12, 4]]) { o('Blanco', caja(w, h, w, 0, y, 0)); o('luzCalida', caja(w + 0.3, h * 0.45, w + 0.3, 0, y + h * 0.28, 0)); }
    o('Gris', caja(1, 0.2, 1)); o('luzTorre', cil(2.2, 0.9, 22, 0, 108, 0, 8)); o('luzCanto', cil(0.9, 0.5, 14, 0, 130, 0, 8)); o('luzTorre', cil(0.45, 0.15, 14, 0, 144, 0, 6)); ocupado.push([500, -570, 44]); }

  // Puente colgante blanco sobre la bahía, con luces de colores
  { const a = (PUENTE[0] + 0.004) * L, b = (PUENTE[1] - 0.004) * L, t1 = a + (b - a) * 0.2, t2 = a + (b - a) * 0.8, H = 46, w = t.borde + 1.4;
    for (const s of [t1, t2]) { const q = punto(s, 0), o = obra('rb', q.x, q.y, q.z, q.rumbo);
      for (const l of [-1, 1]) { o('Blanco', caja(2.8, H + 14, 3.6, l * (w + 0.6), -14, 0)); o('luzCanto', caja(0.22, H - 2, 0.22, l * (w - 0.9), 1, -1.9)); o('luzFarol', new THREE.SphereGeometry(0.6, 8, 6).translate(l * (w + 0.6), H + 0.8, 0)); }
      for (const y of [13, 30, H - 4]) o('Blanco', caja(w * 2, 2.6, 2.6, 0, y, 0)); }
    const altura = (s) => s < t1 ? 1.5 + (H - 2.5) * Math.max(0, (s - a) / (t1 - a)) ** 1.6 : s > t2 ? 1.5 + (H - 2.5) * Math.max(0, (b - s) / (b - t2)) ** 1.6 : 5 + (H - 6) * ((2 * (s - t1) / (t2 - t1)) - 1) ** 2;
    for (const l of [-1, 1]) { let ant = null; for (let s = a, i = 0; s <= b + 0.1; s += (b - a) / 66, i++) { const q = punto(s, l * w), P = V(q.x, q.y + altura(s), q.z);
        if (ant) { pon('Blanco', barra(ant, P, 0.34), 'rb'); pon('luzIris' + (i % 5), barra(ant.clone().setY(ant.y + 0.5), P.clone().setY(P.y + 0.5), 0.13, 4), 'rb'); }
        pon('Gris', barra(V(q.x, q.y + 0.6, q.z), P, 0.07, 4), 'rb'); ant = P; }
      for (let s = a, i = 0; s < b; s += 40, i++) pon('luzIris' + (i % 5), G.extruir(t, [[0.5, -1.15], [0.5, -0.75]], l, { a: s, b: Math.min(b, s + 40) }), 'rb'); }
    // Ciudad al otro lado de la bahía
    for (let i = 0; i < (detalle ? 150 : 90); i++) { const x = -360 + az() * 760, z = -985 - az() * 330, h = 30 + az() ** 2 * 120, e = 16 + az() * 18; if (!k.libre(x, z, e, true)) continue; k.poner('torre', x, -3, z, { e: [e, h, e], c: un(['#4b5266', '#3c4152', '#5a5560', '#38424f']), fijo: 1 }); } }

  // La puerta del farol gigante: se pasa por debajo
  { const s = PUERTA * L, q = punto(s, 0), w = t.borde + 0.9, o = obra('pt', q.x, q.y, q.z, q.rumbo);
    for (const l of [-1, 1]) { for (const z of [-2.6, 2.6]) { o('Rojo', cil(0.75, 0.68, 11, l * (w + 0.4), -0.6, z, 14)); o('Rojo', cil(0.6, 0.55, 11, l * (w + 5.6), -0.6, z, 12)); o('Negro', cil(0.95, 0.9, 0.9, l * (w + 0.4), -0.1, z, 14)); }
      o('Madera', caja(3.8, 6.8, 4.4, l * (w + 3), 0, 0)); for (const x of [w + 2.1, w + 3.9]) { o('luzFarol', new THREE.SphereGeometry(0.55, 10, 8).scale(1, 1.5, 1).translate(l * x, 4.6, -2.7)); o('Negro', cil(0.3, 0.3, 0.2, l * x, 5.4, -2.7)); o('Negro', cil(0.3, 0.3, 0.2, l * x, 3.6, -2.7)); } }
    o('Rojo', caja(w * 2 + 13, 1.5, 6, 0, 10.4, 0)); o('Rojo', caja(w * 2 + 11, 0.5, 5.4, 0, 9.2, 0));
    o('Teja', tejado(w + 9.5, 6.4, 4.4, 1.6).translate(0, 11.9, 0)); o('luzCalida', caja(w * 2 + 16, 0.14, 0.14, 0, 12, -6.3));
    // El farol: barril rojo con aros negros y una inscripción inventada
    const perfil = Array.from({ length: 13 }, (_, i) => new THREE.Vector2(1.9 + 1.25 * Math.sin(Math.PI * i / 12), 4.6 + 4.9 * i / 12));
    o('luzFarol', new THREE.LatheGeometry(perfil, 28)); for (let i = 1; i < 12; i++) o('Negro', new THREE.TorusGeometry(perfil[i].x + 0.02, 0.035, 4, 28).rotateX(Math.PI / 2).translate(0, perfil[i].y, 0));
    for (const y of [4.1, 9.45]) o('Negro', cil(2.05, 2.05, 0.6, 0, y, 0, 24)); o('Negro', cil(0.08, 0.08, 0.6, 0, 9.9, 0, 6));
    for (const dz of [-3.25, 3.25]) { const g = new THREE.PlaneGeometry(1.7, 3.3); if (dz < 0) g.rotateY(Math.PI); m4.makeRotationY(q.rumbo).setPosition(q.x, q.y, q.z); g.translate(0, 7.2, dz).applyMatrix4(m4); const mt = emisivo('#fff', 1.4); mt.map = texto('夜祭', '#ffffff', { vertical: true, w: 300, h: 150, marco: false, fondo: '#000000' }); mt.transparent = true; mt.blending = THREE.AdditiveBlending; mt.depthWrite = false; nuevo(g, mt, { sombra: false }); }
    ocupado.push([q.x, q.z, 1]); }
  // Calle de puestos con toldos y farolillos, y la pagoda de cinco pisos al lado
  for (const l of [-1, 1]) for (let s = PUESTOS[0] * L, i = 0; s < PUESTOS[1] * L; s += 6.4, i++) { const q = punto(s, l * (t.borde + 3.2)), o = obra('pu' + Math.floor(i / 8), q.x, q.y, q.z, q.rumbo);
    o('Madera', caja(2, 1.3, 4.6, l * -0.0, 0, 0)); o('luzCalida', caja(0.2, 1.5, 4.2, -l * 0.6, 1.35, 0)); o(i % 2 ? 'Rojo' : 'Blanco', caja(3.2, 0.22, 5.4, l * 0.2, 3.25, 0).rotateZ(0)); for (const z of [-2.2, 2.2]) o('Madera', caja(0.16, 3.3, 0.16, l * 1.1, 0, z));
    if (i % 2 === 0) { const f = punto(s + 3.2, l * (t.borde + 1.3)); k.poner('chochin', f.x, f.y - 0.3, f.z, { ry: f.rumbo, c: un(['#ff3a28', '#ff8a40']), fijo: 1 }); } ocupado.push([q.x, q.z, 3]); }
  { const s = (PUESTOS[0] + PUESTOS[1]) / 2 * L, q = punto(s, -(t.borde + 22)), o = obra('pa', q.x, q.y - 1, q.z, q.rumbo); let y = 0;
    o('Gris', caja(16, 2, 16)); y = 2;
    for (let i = 0; i < 5; i++) { const w = 4.6 - i * 0.5, h = i ? 3.2 : 4.4; o('Rojo', caja(w * 2, h, w * 2, 0, y, 0)); for (let a = 0; a < 4; a++) o('luzCalida', caja(w * 1.1, h * 0.4, 0.08, 0, y + h * 0.25, w + 0.04).rotateY(a * Math.PI / 2)); y += h; o('Teja', tejado(w + 3.2, w + 3.2, 2.1, 1.3).translate(0, y, 0)); for (let a = 0; a < 4; a++) o('luzCalida', caja((w + 3) * 2, 0.1, 0.1, 0, y + 0.05, w + 3.1).rotateY(a * Math.PI / 2)); y += 1.5; }
    o('luzCalida', cil(0.25, 0.1, 9, 0, y + 0.4, 0, 8)); for (let i = 0; i < 6; i++) o('luzCalida', new THREE.TorusGeometry(0.8 - i * 0.07, 0.1, 5, 14).rotateX(Math.PI / 2).translate(0, y + 2 + i * 0.8, 0)); ocupado.push([q.x, q.z, 13]); }
  // Unos cerezos junto al templo y en el arranque
  for (let i = 0; i < (detalle ? 70 : 36); i++) { const s = (i % 2 ? PUERTA + 0.012 + az() * 0.1 : 0.12 + az() * 0.03) * L, l = az() < 0.5 ? -1 : 1, q = punto(s, l * (t.borde + 7 + az() * 9)); if (libre(q.x, q.z, 2)) { k.poner('sakura', q.x, q.y - 1.2, q.z, { e: 0.8 + az() * 0.4, ry: az() * 6, c: '#ffd9ec', fijo: 1 }); ocupado.push([q.x, q.z, 2]); } }

  // Callejón de farolillos: tiendas pegadas, cables que cruzan y farolillos colgando
  k.comercios(-1, [[CALLEJON[0] * L, CALLEJON[1] * L]]); k.comercios(1, [[CALLEJON[0] * L, CALLEJON[1] * L]]);
  { const bolas = [[], []];
    for (const l of [-1, 1]) for (let s = CALLEJON[0] * L; s < CALLEJON[1] * L; s += 4) { const q = punto(s, l * (t.borde + 1.2)); bolas[0].push(new THREE.SphereGeometry(0.42, 10, 8).scale(1, 1.3, 1).translate(q.x, q.y + 4.3, q.z)); ocupado.push([q.x, q.z, 7]); }
    for (const l of [-1, 1]) pon('Negro', G.extruir(t, [[1.2, 4.82], [1.2, 4.9]], l, { a: CALLEJON[0] * L, b: CALLEJON[1] * L }), 'cj');
    for (let s = CALLEJON[0] * L + 5, i = 0; s < CALLEJON[1] * L; s += 11, i++) { const a = punto(s, -(t.borde + 5)), b = punto(s + 3, t.borde + 5), A = V(a.x, a.y + 9.2, a.z), B = V(b.x, b.y + 8.6, b.z), M = A.clone().lerp(B, 0.5); M.y -= 1;
      pon('Negro', barra(A, M, 0.05, 4), 'cj'); pon('Negro', barra(M, B, 0.05, 4), 'cj'); pon('Negro', barra(A.clone().setY(A.y + 1.3), B.clone().setY(B.y + 1), 0.035, 3), 'cj');
      for (let j = 1; j < 10; j++) { const P = j < 5 ? A.clone().lerp(M, j / 5) : M.clone().lerp(B, (j - 5) / 5); bolas[(i + j) % 2].push(new THREE.SphereGeometry(0.34, 8, 6).scale(1, 1.25, 1).translate(P.x, P.y - 0.55, P.z)); } }
    bolas.forEach((g, i) => nuevo(G.mergeGeometries(g), emisivo(i ? '#ffb25e' : '#ff3a24', alba ? 1.4 : 2.6), { sombra: false })); }

  // Tren elevado: viaducto junto a la vía y seis vagones que van y vienen
  { const a = TREN[0] * L, b = TREN[1] * L, d = -(t.borde + 7.5), H = 9;
    for (let s = a; s < b; s += 90) pon('Gris', G.extruir(t, [[5.3, H - 0.9], [5.3, H], [9.7, H], [9.7, H - 0.9], [5.3, H - 0.9]], -1, { a: s, b: Math.min(b, s + 90) }), 'tr' + Math.floor(s / 270));
    for (let s = a + 6; s < b; s += 22) { const q = punto(s, d); pon('Gris', caja(1.8, H + 5, 1.8, q.x, q.y - 6, q.z), 'tr' + Math.floor(s / 270)); ocupado.push([q.x, q.z, 4]); }
    const chapa = material('muro', { color: '#c9d4de', roughness: 0.3, metalness: 0.6 }), franja = emisivo('#ffe6b0', alba ? 1.3 : 2.6), verde = emisivo('#3affa0', 1.8), vag = [];
    for (let i = 0; i < 6; i++) { const m = [[new THREE.BoxGeometry(2.8, 2.9, 13).translate(0, 1.55, 0), chapa], [new THREE.BoxGeometry(2.86, 1, 11.6).translate(0, 2, 0), franja], [new THREE.BoxGeometry(2.88, 0.24, 13.05).translate(0, 0.9, 0), verde]].map(([g, mt]) => nuevo(g, mt, { movil: true, sombra: false })); vag.push(m); }
    const q = {}; vivos.push((T) => { for (let i = 0; i < 6; i++) { const s = a + (T * 24 + i * 13.8) % (b - a); t.punto(s, d, q); for (const o of vag[i]) { o.position.set(q.x, q.y + H, q.z); o.rotation.y = q.rumbo; } } }); }

  // Rascacielos: primera línea baja y detrás cada vez más altos, con un barrio de gigantes
  const GR = ['#4b5266', '#3c4152', '#5a5560', '#38424f', '#665d5c', '#2f3442'];
  for (let i = 0, n = detalle ? 2100 : 1300; i < n; i++) { const s = az() * L, f = s / L, l = az() < 0.5 ? -1 : 1, e = 12 + Math.pow(az(), 1.3) * 290, q = punto(s, l * (t.borde + e)), w = 12 + az() * 17, r = w * 0.72;
    if (!libre(q.x, q.z, r) || (q.x > 440 && q.z < -300 && Math.abs(q.x - 500) < 40) || (dentro(f, PUESTOS, 0.01) && e < 40)) continue; const centro = f > 0.5 && f < 0.65, h = (14 + Math.pow(az(), 2.3) * (centro ? 210 : 120)) * (e < 34 ? 0.55 : 1), ry = Math.round(q.rumbo * 4) / 4, c = un(GR);
    ocupado.push([q.x, q.z, r * 0.75]); k.poner('torre', q.x, q.y - 10, q.z, { e: [w, h, w], ry, c });
    if (h > 50) k.poner('torre', q.x, q.y - 10 + h, q.z, { e: [w * 0.62, h * 0.16, w * 0.62], ry, c });
    if (h > 90 && az() < 0.7) k.poner('antena', q.x, q.y - 10 + h * 1.16, q.z, { e: 1 + az(), c: '#ffffff' });
    else if (h > 45 && az() < 0.4) k.poner('canto_', q.x, q.y - 10 + h - 0.4, q.z, { ry, e: [w * 1.02, 1.6, w * 1.02], c: un(NEON) }); }
  k.farolas(38, 1, 'farolBlanco'); k.semaforos(300);

  // Monte nevado cónico y horizonte encendido
  { const R = 820, H = 470, g = new THREE.CylinderGeometry(R * 0.07, R, H, 96, 24, true), a = g.attributes.position, col = [], n = new THREE.Color(), roca = new THREE.Color(alba ? '#5a5a8a' : '#252c58'), nieve = new THREE.Color(alba ? '#ffd8d8' : '#aab4ea');
    for (let i = 0; i < a.count; i++) { const u = a.getY(i) / H + 0.5, an = Math.atan2(a.getZ(i), a.getX(i)), r = fbm(Math.cos(an) * 6 + 3, Math.sin(an) * 6, 3), c = (1 - 0.35 * Math.sin(u * Math.PI)) * (0.94 + 0.12 * r); a.setX(i, a.getX(i) * c); a.setZ(i, a.getZ(i) * c);
      const q = suave(0.6, 0.66, u + (fbm(Math.cos(an) * 14, Math.sin(an) * 14, 3) - 0.5) * 0.34); n.copy(roca).lerp(nieve, q).multiplyScalar(0.75 + 0.5 * r); col.push(n.r, n.g, n.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const mt = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }); g.translate(-1750, H / 2 - 40, -720); nuevo(g, mt, { sombra: false, recibe: false }); }
  k.anillo(2250, 130, 9, alba ? '#4a4a70' : '#0b1030', alba ? '#5a507a' : '#0d1334', 1, [1, 230]);
}
