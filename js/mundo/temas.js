// temas.js — Cómo se ve y con qué se viste cada mundo. Un tema sirve para cualquier trazado: por eso la misma carretera puede cambiar de mundo.
// `alt(e, lado, yr, x, z, s)`: altura del terreno a `e` metros de la calzada. lado > 0 es el exterior del circuito.
import { fbm, cresta, suave, lim } from '../nucleo/util.js';
import { TEMAS_FIN } from './finmundo.js';
import { TEMAS_MURALLA } from './muralla.js';
import { TEMAS_SINGAPUR } from './singapur.js';
import { TEMAS_KIOTO } from './kioto.js';
import { TEMAS_TOKIO } from './tokio.js';
import { relieve } from './islandia.js';

// Cráteres del relieve, uno por casilla de `c` metros: cuenco, labio levantado y falda
const azarC = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
function crateres(x, z, c, n) {
  const i = Math.floor(x / c), j = Math.floor(z / c); let y = 0;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const h = azarC(a + n, b), R = c * (0.12 + 0.36 * h * h), d = Math.hypot(x - (a + 0.2 + 0.6 * azarC(a, b + n)) * c, z - (b + 0.2 + 0.6 * azarC(b + n * 2, a)) * c) / R; if (d < 2) y += R * ((d < 1 ? (d * d - 1) * 0.34 : 0) + 0.1 * Math.exp(-((d - 1) ** 2) * (d < 1 ? 40 : 7))); }
  return y;
}
const mares = (x, z) => 14 + crateres(x, z, 520, 3) + crateres(x, z, 210, 5) + (fbm(x * 0.0022 + 5, z * 0.0022, 3) - 0.45) * 70;

const caja = [[0, -1.2], [0, 0.95], [0.5, 0.95], [0.5, -5]];

export const TEMAS = {
  ...TEMAS_MURALLA,
  ...TEMAS_SINGAPUR,
  costa: {
    puerta: 'piedra',
    nublado: 1,
    sol: { dir: [0.82, 0.3, -0.42], color: '#ffc890', fuerza: 6.2 }, ambiente: 1.35, faros: 0, relleno: '#4c5a5e',
    cielo: { cenit: '#6189ad', medio: '#b4c2ca', horizonte: '#fbd3a4', nube: '#a7b0c4', nubes: 0.44, nubeSol: 1.9, sombraNube: 0.62, sol: 1.25, suelo: '#8a7a62' },
    niebla: { color: '#dcc3a6', sol: '#ffd09a', dens: 0.00038, base: 0, caida: 0.014, max: 0.74, aire: 0.7 }, rayos: 0.42, haz: [1.4, 0.6],
    grado: { exposicion: 1.12, contraste: 0.52, saturacion: 1.1, vineta: 0.5, umbral: 1.4, resplandor: 0.26, sombras: '#d8e8f2', luces: '#fff1da' }, onda: [0, 0],
    via: { base: '#a19d99', linea: '#f7f3ea', cob: '#a08a66', par: [0, 0.3, 0.12, 1], tipo: 0 }, lluvia: null, luzTunel: '#ffb56a', acento: '#ffb05c',
    agua: { nivel: 0, hondo: '#0d4a5e', claro: '#3fa79c' }, caustica: 0.9, espejo: 'agua', polvo: '#c9b08a',
    suelo: { terraza: 3.4, capas: [3, 4, 8], piso: '#7c8a38', roca: '#b08a64', alto: '#8a9048', extra: '#a89a58', par: [0.74, 130, 0, 0.9] },
    alt: (e, l, yr, x, z) => l > 0
      ? yr - suave(1, 26, e) * (yr + 8) * (0.86 + 0.28 * fbm(x * 0.03, z * 0.03)) - suave(30, 200, e) * 26 + (e > 90 ? 0 : (fbm(x * 0.05, z * 0.05) - 0.5) * 9 * suave(6, 20, e))
      : yr + suave(4, 60, e) * 9 + suave(20, 300, e) * 105 * fbm(x * 0.0045 + 3, z * 0.0045) + (fbm(x * 0.022, z * 0.022) - 0.4) * 16 * suave(8, 60, e),
    vestir(k) {
      const { t, az } = k, ROSAS = ['#cf9d86', '#d3b096', '#bd8c7a', '#dcc8aa', '#cfb6a2', '#c39a76', '#ddd0bb', '#ad8474'];
      k.muro([[0, -1.2], [0, 3.5], [0.7, 3.6], [0.7, -1.2]], -1, 'piedra', { alto: (s) => 0.27 + 0.73 * suave(0.42, 0.5, fbm(s * 0.007, 4, 2)) });
      k.muro([[0, -1.2], [0, 0.6], [0.45, 0.6], [0.45, -5]], 1, 'piedra'); k.muro([[-0.05, 0.6], [-0.05, 0.72], [0.5, 0.72], [0.5, 0.6]], 1, 'claro');
      // Pueblo en hileras que siguen la carretera, casa contra casa, escalonadas ladera arriba y hasta el agua. `ocupa` evita que una casa atraviese otra.
      const ocupa = new Set(), celda = (x, z) => Math.round(x / 3) + ',' + Math.round(z / 3), TEJAS = ['#a8553a', '#b8694a', '#9c4d36', '#b0603f'], de = (l) => l[Math.floor(az() * l.length)];
      const planta = (x, z, ry, a, b, f) => { const c = Math.cos(ry), n = Math.sin(ry); for (let u = -a / 2 + 1; u < a / 2; u += 2) for (let v = -b / 2 + 1; v < b / 2; v += 2) if (f(celda(x + u * c + v * n, z - u * n + v * c))) return true; return false; };
      const casa = (s, d, fondo, frente, h, hastaY) => { // fondo: hacia el monte; frente: a lo largo de la calle
        const p = t.punto(s, d), ry = p.rumbo + (az() - 0.5) * 0.1, y = k.alt(p.x, p.z); if (t.enTunel(s) || y < 0.6 || y + h > hastaY || !k.libre(p.x, p.z, Math.max(fondo, frente) * 0.62) || planta(p.x, p.z, ry, fondo, frente, (c) => ocupa.has(c))) return null;
        planta(p.x, p.z, ry, fondo, frente, (c) => { ocupa.add(c); }); const color = de(ROSAS), hacia = Math.sign(d), c = Math.cos(ry) * hacia, n = -Math.sin(ry) * hacia, tx = Math.sin(ry), tz = Math.cos(ry); // (c, n): hacia la carretera
        k.poner('casa', p.x, y - 9, p.z, { e: [fondo, h + 9, frente], ry, c: color }); const plano = az(), teja = de(TEJAS);
        if (plano < 0.5) k.poner('tejado', p.x, y + h, p.z, { e: [fondo * 0.77, 2.1, frente * 0.77], ry, c: teja }); else k.poner('tejadoDos', p.x, y + h, p.z, { e: [fondo * 1.1, 2.3, frente * 1.03], ry, c: teja });
        const u = (az() - 0.5) * frente * 0.5; k.poner('chimenea', p.x + tx * u + c * fondo * 0.2, y + h + 0.5, p.z + tz * u + n * fondo * 0.2, { ry, c: color });
        if (Math.abs(d) < t.borde + 60) { const cols = Math.max(1, Math.floor(frente / 2.75)), a = frente / cols; for (let i = 0; i < cols; i++) for (let q = 0; q < Math.floor(h / 3.1); q++) if (az() < 0.22) { const v = (i + 0.5) * a - frente / 2, by = y + h - 0.62 - (q + 0.5) * 3.1 - 0.95; if (by > y + 2) k.poner('balcon', p.x + c * fondo / 2 + tx * v, by, p.z + n * fondo / 2 + tz * v, { ry: ry + (hacia > 0 ? 0 : Math.PI), c: '#d8ccb6' }); } }
        return p;
      };
      const hilera = (lado, e, cond, alto, hasta) => { let u = null, fa = 0, fr = 7 + az() * 5; for (let s = 20; s < t.largo - 10; s += 1.5) { const p = t.punto(s, lado * (t.borde + e)); if (u && Math.hypot(p.x - u.x, p.z - u.z) < (fa + fr) / 2 + 0.1) continue; if (!cond(s, p)) continue; if (az() < 0.06) { s += 4; continue; } const q = casa(s, lado * (t.borde + e + az() * 1.5), 7.5 + az() * 2, fr, 6.4 + Math.floor(az() * alto) * 3.1, hasta(s)); if (q) { u = q; fa = fr; fr = 7 + az() * 5; } } };
      // Iglesias con campanario: se ponen antes para que las casas las rodeen
      for (let i = 0; i < 6; i++) { const s = t.largo * (0.06 + i * 0.145), d = -(t.borde + 44), p = t.punto(s, d), y = k.alt(p.x, p.z), ry = p.rumbo; if (t.enTunel(s) || !k.libre(p.x, p.z, 20) || y < 4) continue; planta(p.x, p.z, ry, 14, 26, (c) => { ocupa.add(c); });
        k.poner('casa', p.x, y - 9, p.z, { e: [12, 19, 17], ry, c: '#e0d0b0' }); k.poner('tejadoDos', p.x, y + 10, p.z, { e: [13, 3.6, 17.6], ry, c: '#a8553a' }); const q = t.punto(s + 11.5, d); k.poner('campanario', q.x, y - 6, q.z, { ry, c: '#e3d3b4' }); }
      const pobl = (u) => (s, p) => fbm(p.x * 0.006 + 9, p.z * 0.006, 2) > u;
      for (let f = 0; f < 17; f++) hilera(-1, 9.5 + f * 11, pobl(0.37 + f * 0.004), f < 2 ? 4 : 5, () => 1e9);
      for (let f = 0; f < 6; f++) hilera(1, 13 + f * 10.5, (s) => fbm(s * 0.006, 20, 2) > 0.43, 4, (s) => t.enS(t.y, s) + 4);
      hilera(1, 9.5, (s) => s < t.tunel.a - 30 && fbm(s * 0.006, 20, 2) > 0.62, 2, (s) => t.enS(t.y, s) + 14);
      k.colgantes(1500, -1, 0.15, (s) => 3.5 * (0.27 + 0.73 * suave(0.42, 0.5, fbm(s * 0.007, 4, 2))), ['#b23a72', '#c4557f', '#cc8440', '#9c3f80']); k.colgantes(900, 1, 0.45, () => 0.8, ['#c4557f', '#b23a72', '#d9803c']);
      k.espesura(2600, 0, [1.2, 11], [['helecho', 0.7, 1.4, ['#7f9a78', '#8fa88a', '#6f8a5a']], ['mata', 0.5, 1.1, ['#6f7a35', '#8a9a3c', '#b8a83c']]]); k.aves({ color: '#e9ebee', tam: 0.75 });
      k.hierba(9000, ['#8f9a48', '#a8a458', '#7b8a3c', '#b7a765'], [1.2, 20]);
      for (let i = 0; i < 3600; i++) { const s = az() * t.largo, l = az() < 0.72 ? -1 : 1, e = l < 0 ? 3 + az() * 130 : 2 + az() * 14, p = t.punto(s, l * (t.borde + e)), y = k.alt(p.x, p.z); if (y < 3 || !k.libre(p.x, p.z, 2) || ocupa.has(celda(p.x, p.z))) continue; const r = az(); k.poner(r < 0.62 ? 'mata' : r < 0.78 ? 'cipres' : r < 0.9 ? 'sombrilla' : 'redonda', p.x, y - 0.2, p.z, { e: r < 0.62 ? 0.8 + az() * 1.8 : 0.75 + az() * 0.5, ry: az() * 6, c: ['#6f7a35', '#5b6b33', '#7f8440', '#4d6136'][Math.floor(az() * 4)] }); }
      for (let i = 0; i < 420; i++) { const s = az() * t.largo, p = t.punto(s, t.borde + 9 + az() * 42), y = k.alt(p.x, p.z); if (k.libre(p.x, p.z, 5)) k.poner('roca', p.x, y - 0.5, p.z, { e: 1.5 + az() * 5, ry: az() * 6, c: '#a3825f' }); }
      for (let i = 0; i < 260; i++) { const s = az() * t.largo, p = t.punto(s, t.borde + 45 + az() * 300); if (k.alt(p.x, p.z) < -3 && k.libre(p.x, p.z, 50)) k.poner('barca', p.x, 0, p.z, { e: 0.8 + az() * 1.4, ry: az() * 6, c: ['#e9e4d8', '#2f5f77', '#a8452f'][Math.floor(az() * 3)] }); }
      k.faro({ fuerza: 1.5, luz: 7 }); k.farolas(46, 1, 'farol'); k.carteles(['CAFÉ OLIVA', 'ACEITES MARLA', 'HOTEL FARO 9', 'SAL DEL SUR', 'GELATI NONA'], 40); k.anillo(2100, 560, 4, '#8c8a6a', '#9a917f', 1, [0, 250]);
    },
  },
  ciudad: {
    puerta: 'neon',
    nublado: 0.25, celda: 480,
    sol: { dir: [-0.5, 0.42, 0.5], color: '#8fa6ff', fuerza: 0.75 }, ambiente: 1.5, faros: 1, relleno: '#5a679c', lamp: [19, 6.6, 8.4, 9, '#ffd9b0'],
    cielo: { cenit: '#0a1a3c', medio: '#1c3f7c', horizonte: '#6a6488', nube: '#26335c', nubes: 0.45, nubeSol: 0.16, estrellas: 0.5, sol: 0.4, disco: 0.9997, suelo: '#0a0c18' },
    entorno: [['#ff9a5c', 2.6, 0.4, 3, 30, 5], ['#8fd8d0', 1.6, 2.1, 5, 24, 5], ['#ff8a7a', 1.7, 3.6, 4, 26, 5], ['#ffd9a0', 4, 5.1, 8, 12, 10], ['#8fa8e0', 2.6, 1.2, 14, 26, 6], ['#ffb98a', 2.4, 4.4, 3, 34, 5]],
    niebla: { color: '#333a5c', sol: '#5b6bd0', dens: 0.0013, base: 0, caida: 0.012, max: 0.8 }, rayos: 0,
    grado: { exposicion: 1.42, contraste: 0.34, saturacion: 1.0, vineta: 0.45, umbral: 1.3, resplandor: 0.34, sombras: '#d4e2ff', luces: '#fff0de' }, onda: [0, 0],
    bruma: ['#ff4a6a', '#1fb8d0', 0.10],
    via: { base: '#4c494c', linea: '#f1e4c4', cob: '#444', par: [0.95, 0, 0.16, 0.7], tipo: 1, cebra: 290 }, lluvia: { tipo: 'lluvia', n: 5200 }, luzTunel: '#ff9d4d', acento: '#5fffd6', viaducto: true,
    agua: { nivel: 0, hondo: '#050a18', claro: '#0c2a38' }, caustica: 0.35, espejo: 'via', polvo: '#56617c',
    suelo: { capas: [5, 5, 5], piso: '#15171d', roca: '#1b1d24', alto: '#15171d', extra: '#20232c', par: [0.6, 999, 0, 0.35] },
    alt: (e, l, yr, x, z) => l > 0 ? -9 : mezclaBorde(e, 3.5),
    vestir(k) {
      const { t, az } = k, GR = ['#4b5266', '#3c4152', '#5a5560', '#38424f', '#665d5c', '#2f3442'];
      for (const l of [-1, 1]) { k.muro([[0, -1], [0, 0.85], [0.25, 1.15], [0.5, 1.15], [0.5, -2.4], [-3, -3]], l, 'hormigon'); k.muro([[-0.03, 0.7], [-0.03, 0.78]], l, 'ledA'); k.muro([[-1.2, -0.95], [-t.borde, -1.6]], l, 'hormigon'); }
      for (let s = 20; s < t.largo; s += 44) if (!t.enTunel(s)) { const p = t.punto(s, 0); k.poner('pilar', p.x, -10, p.z, { e: [5, p.y + 8.6, 3], ry: p.rumbo, c: '#4a4c55' }); }
      const torre = (x, z, base, h, w, f, ry) => { k.poner('torre', x, base, z, { e: [w, h, f], ry, c: GR[Math.floor(az() * 6)] }); if (h > 46) k.poner('torre', x, base + h, z, { e: [w * 0.62, h * 0.16, f * 0.62], ry, c: GR[Math.floor(az() * 6)] }); if (h > 80 && az() < 0.6) k.poner('antena', x, base + h * 1.16, z, { e: 1 + az(), c: '#ffffff' }); };
      for (let i = 0; i < 2300; i++) { const s = az() * t.largo, l = az() < 0.62 ? -1 : 1, e = l < 0 ? 12 + Math.pow(az(), 1.3) * 300 : 34 + Math.pow(az(), 0.8) * 380; const p = t.punto(s, l * (t.borde + e)), w = 13 + az() * 17, f = 13 + az() * 17; if (!k.libre(p.x, p.z, Math.max(w, f) * 0.72 + 2, true)) continue; if (l > 0 && fbm(p.x * 0.004, p.z * 0.004 + 7, 2) < 0.4) continue; const h = (22 + Math.pow(az(), 2.4) * 150) * (e < 30 ? 0.7 : 1); torre(p.x, p.z, l < 0 ? 2 : -9, h, w, f, Math.round(p.rumbo * 4) / 4); }
      // Aros de luz sobre la vía
      for (const [a, b] of [[0.19, 0.29], [0.5, 0.6], [0.74, 0.8]]) for (let s = a * t.largo, i = 0; s < b * t.largo; s += 23, i++) k.arco(i % 2 ? 'aroNaranja' : 'aroMenta', s);
      k.muro([[8, 12], [10.6, 12], [10.6, 13.4], [8, 13.4], [8, 12]], -1, 'metal'); k.muro([[8.2, 11.9], [10.4, 11.9]], -1, 'luzRiel'); k.muro([[7.96, 13.0], [7.96, 13.22]], -1, 'luzRiel');
      for (let s = 10; s < t.largo; s += 34) if (!t.enTunel(s) && !t.enTunel(s + 20)) { const p = t.punto(s, -(t.borde + 9.3)); k.poner('poste', p.x, 0, p.z, { e: [1.5, p.y + 12, 1.5], c: '#5a5f6c' }); }
      k.tren(); k.farolas(38, 1, 'farolBlanco'); k.neones(320); k.semaforos(290); k.faro({ fuerza: 0.7, luz: 5 }); { const L = t.largo; k.comercios(-1, [[24, 150], [0.12, 0.18], [0.3, 0.4], [0.44, 0.49], [0.61, 0.7], [0.82, 0.87]].map((q) => q[1] < 1 ? q.map((f) => f * L) : q)); k.comercios(1, [[40, 120], [0.14, 0.18], [0.33, 0.37], [0.62, 0.66]].map((q) => q[1] < 1 ? q.map((f) => f * L) : q)); }
      k.anillo(1900, 330, 9, '#0b1030', '#0d1334', 1, [1, 230]);
    },
  },
  // La carretera es normal; la ciudad cuelga boca abajo encima (js/mundo/reves.js). Atardecer violeta y oro arriba, cristal negro y cian abajo
  reves: {
    puerta: 'neon',
    nublado: 0.3, celda: 420,
    sol: { dir: [0.35, 0.16, 0.85], color: '#ffb45a', fuerza: 2.2 }, ambiente: 1.5, faros: 0.85, relleno: '#7a4a96', lamp: [30, 7, 9, 5, '#8ffff0'],
    cielo: { cenit: '#1c0c45', medio: '#7a2c74', horizonte: '#ffac3c', nube: '#5a2560', nubes: 0.34, nubeSol: 1.4, sombraNube: 0, sol: 1.2, disco: 0.9993, suelo: '#04161c' },
    entorno: [['#ffb44a', 3, 0.5, 20, 30, 8], ['#ff5fb0', 1.8, 2.3, 18, 24, 6], ['#4dfff0', 2.2, 3.8, 3, 30, 4], ['#ffd9a0', 3, 5.2, 26, 16, 12], ['#6a4ad0', 2.4, 1.4, 30, 30, 10]],
    niebla: { color: '#7c3468', sol: '#ffb04a', dens: 0.00085, base: 0, caida: 0.004, max: 0.82 }, rayos: 0.25,
    grado: { exposicion: 1.24, contraste: 0.4, saturacion: 1.1, vineta: 0.45, umbral: 1.3, resplandor: 0.34, sombras: '#d6e2ff', luces: '#fff0d8' }, onda: [0, 0],
    via: { base: '#54505e', linea: '#f4fbff', cob: '#444', par: [0.25, 0, 0.1, 0.8], tipo: 1 }, lluvia: null, luzTunel: '#ffb648', acento: '#4dfff0', viaducto: true,
    agua: { nivel: 0, hondo: '#010c12', claro: '#06414c', cuerpo: 'cristal' }, caustica: 0, espejo: 'agua', polvo: '#6a5a80',
    suelo: { capas: [5, 5, 5], piso: '#0b0d16', roca: '#181426', alto: '#141022', extra: '#1a1830', par: [0.6, 999, 0, 0.35] },
    alt: () => -14,
    vestir(k) {
      const { t } = k;
      for (const l of [-1, 1]) { k.muro([[0, -1], [0, 0.55], [0.2, 0.75], [0.45, 0.75], [0.45, -1.4], [-3, -2.2]], l, 'hormigon'); k.muro([[-0.04, 0.42], [-0.04, 0.56]], l, 'ledMar'); k.muro([[0.47, -0.9], [0.47, -0.72]], l, 'ledMar'); k.muro([[0.04, 0.76], [0.2, 0.76]], l, 'ledMar'); }
      for (let s = 20; s < t.largo; s += 36) if (!t.enTunel(s)) { const p = t.punto(s, 0); k.poner('pilar', p.x, -14, p.z, { e: [3.2, p.y + 12.6, 2.2], ry: p.rumbo, c: '#35304a' }); for (const l of [-1, 1]) { const q = t.punto(s, l * (t.borde + 0.6)); k.poner('canto_', q.x, q.y - 1.6, q.z, { ry: q.rumbo, e: [0.4, 1, 2.4], c: '#4dfff0' }); } }
      k.reves();
    },
  },
  // Puerto de montaña: roca cortada a un lado, barranco al otro y niebla en el valle. Su otro mundo es él mismo, de noche (TEMAS.puertoNoche)
  puerto: {
    puerta: 'sillar',
    nublado: 0.6,
    sol: { dir: [-0.55, 0.17, -0.8], color: '#ffb070', fuerza: 5.6 }, ambiente: 1.15, faros: 0.35, relleno: '#5c5550',
    cielo: { cenit: '#3f5f92', medio: '#c79a90', horizonte: '#ffb878', nube: '#7d5f78', nubes: 0.44, nubeSol: 1.9, sombraNube: 0.5, sol: 1.5, suelo: '#6a5a50' },
    niebla: { color: '#d9a58a', sol: '#ffc48a', dens: 0.0017, base: 18, caida: 0.034, max: 0.86, aire: 0.4 }, rayos: 0.7, haz: [4, 0.5],
    grado: { exposicion: 1.1, contraste: 0.46, saturacion: 1.12, vineta: 0.55, umbral: 1.4, resplandor: 0.28, sombras: '#dfe2f2', luces: '#ffedcf' }, onda: [0, 0],
    via: { base: '#77736f', linea: '#f3ecd8', cob: '#7a6a52', par: [0.42, 0.22, 0.12, 1], tipo: 1, mate: 0.6 }, lluvia: null, luzTunel: '#ffb56a', acento: '#ffb05c',
    caustica: 0, espejo: 'via', polvo: '#b59a80',
    suelo: { capas: [3, 4, 8], piso: '#6d6a38', roca: '#8d7a68', alto: '#77704a', extra: '#8a6a3c', par: [0.76, 190, 0, 0.9] },
    alt: (e, l, yr, x, z) => l < 0
      ? yr + suave(0, 5, e) * 7 + suave(5, 120, e) * 70 + suave(60, 420, e) * 170 * cresta(x * 0.0036 + 4, z * 0.0036, 5) + (fbm(x * 0.03, z * 0.03) - 0.4) * 18 * suave(6, 40, e)
      : yr - suave(1.5, 34, e) * (yr * 0.55 + 16) - suave(30, 160, e) * yr * 0.35 + (fbm(x * 0.022, z * 0.022) - 0.45) * 22 * suave(8, 50, e) + suave(230, 560, e) * 190 * cresta(x * 0.003 + 1, z * 0.003 + 5, 5),
    vestir(k) {
      const { t, az } = k, OT = ['#5e6a34', '#4b5a30', '#8a6a2c', '#a8602c', '#6f6a34'];
      k.muro([[0.15, -1], [0.3, 1.6], [0.95, 3.4], [1.1, 5.2], [2.4, 6.6], [6, 7.4]], -1, 'corte', { alto: (s) => 0.55 + 0.75 * fbm(s * 0.021, 3, 3) });
      k.muro([[-0.25, -0.05], [-0.25, 0.16], [0.35, 0.16], [0.5, -4]], 1, 'hormigon'); k.muro([[0.02, 0.42], [-0.06, 0.52], [0.02, 0.62], [-0.06, 0.72], [0.02, 0.82]], 1, 'metal'); k.muro([[-0.25, -0.05], [-0.25, 0.22], [0.15, 0.22]], -1, 'hormigon');
      for (let s = 4; s < t.largo; s += 4) if (!t.enTunel(s)) { const p = t.punto(s, t.borde + 0.12); k.poner('poste', p.x, p.y - 0.2, p.z, { e: [0.12, 1.0, 0.12], ry: p.rumbo, c: '#9aa0a6' }); }
      for (let s = 10; s < t.largo; s += 22) if (!t.enTunel(s)) for (const l of [-1, 1]) { const p = t.punto(s, l * (t.borde - 0.15)); k.poner('baliza', p.x, p.y - 1.5, p.z, { ry: p.rumbo, c: '#ffffff' }); }
      for (let i = 0; i < 6200; i++) { const s = az() * t.largo, l = az() < 0.5 ? -1 : 1, e = (l < 0 ? 8 : 4) + Math.pow(az(), 1.6) * 210, p = t.punto(s, l * (t.borde + e)), y = k.alt(p.x, p.z), r = az(); if (!k.libre(p.x, p.z, 4) || fbm(p.x * 0.011, p.z * 0.011, 2) < 0.4 || y > 210) continue; k.poner(r < 0.46 ? 'abeto' : r < 0.62 ? 'redonda' : 'mata', p.x, y - 0.4, p.z, { e: r < 0.62 ? 0.8 + az() * 0.8 : 0.9 + az() * 1.6, ry: az() * 6, c: r < 0.46 ? ['#33482f', '#2b4030', '#40543a'][Math.floor(az() * 3)] : OT[Math.floor(az() * 5)] }); }
      for (let i = 0; i < 620; i++) { const s = az() * t.largo, l = az() < 0.5 ? -1 : 1, p = t.punto(s, l * (t.borde + 7 + az() * 80)), y = k.alt(p.x, p.z); if (k.libre(p.x, p.z, 5.5)) k.poner('roca', p.x, y - 0.6, p.z, { e: 1.4 + az() * 5, ry: az() * 6, c: '#857464' }); }
      // Bosquetes que llegan hasta el quitamiedos: son los que cortan la luz del atardecer en haces
      for (let s = 20; s < t.largo - 10; s += 3.2) for (const l of [-1, 1]) { if (t.enTunel(s) || fbm(s * 0.011 + l * 5, 8, 2) < 0.47) continue; const p = t.punto(s + az() * 3, l * (t.borde + (l < 0 ? 7 : 3.8) + az() * 7)), r = az(); k.poner(r < 0.72 ? 'abeto' : 'redonda', p.x, k.alt(p.x, p.z) - 0.4, p.z, { e: 0.75 + az() * 0.8, ry: az() * 6, c: r < 0.72 ? ['#33482f', '#2b4030', '#40543a'][Math.floor(az() * 3)] : OT[Math.floor(az() * 5)] }); }
      k.espesura(6500, 0, [0.9, 13], [['helecho', 0.7, 1.7, ['#5f7a34', '#7a8a3a', '#8a6a2c', '#4f6a34']], ['helecho', 0.7, 1.5, ['#a8602c', '#6f7f34']], ['mata', 0.5, 1.2, OT]], 0.36); k.aves({ color: '#1d1a1c', tam: 0.9 });
      k.hierba(9000, ['#8a8a42', '#a08a48', '#6f7a38', '#b09a58'], [1.4, 16]);
      for (const f of [0.17, 0.52, 0.76]) k.arcoRoca(f * t.largo, '#8d7a68');
      k.farolas(75, -1, 'farol'); k.anillo(1500, 560, 21, '#7d6a68', '#f6e2d0', 2, null, [0.7, 0.42, 0.8, '#2c3320']);
    },
  },
  nieve: {
    puerta: 'nieve',
    sol: { dir: [-0.62, 0.24, 0.55], color: '#ffe4cf', fuerza: 2.5 }, ambiente: 1.0, faros: 0.4,
    cielo: { cenit: '#5c86b8', medio: '#a3bdd6', horizonte: '#dfe6ee', nube: '#8798b0', nubes: 0.6, nubeSol: 1.25, sombraNube: 0.45, sol: 0.7, suelo: '#dfe7f0' },
    niebla: { color: '#c3d0de', sol: '#f3e3d8', dens: 0.0024, base: 25, caida: 0.012, max: 0.94, aire: 0.5 }, rayos: 0.35, haz: [3.6, 0.45],
    grado: { exposicion: 0.88, contraste: 0.42, saturacion: 1.06, vineta: 0.42, umbral: 1.7, resplandor: 0.18, sombras: '#d2e4f8', luces: '#fff4e8' }, onda: [0, 0],
    via: { base: '#5b636d', linea: '#d9a63a', cob: '#dfe7ef', par: [0.35, 0.92, 0.05, 0.9], tipo: 2 }, lluvia: { tipo: 'nieve', n: 6500 },
    tierra: { base: '#a7afba', claro: '#e4ebf3', borde: '#edf2f8', suelta: '#cddfee', capas: [7, 8], par: [5.6, 0.5, 0.8, 0], canto: ['#8f959c', '#c9d3dd', '#6f757d'] }, luzTunel: '#ffc98a', acento: '#8fd0ff', nieve: 1,
    agua: { nivel: -14, hondo: '#5e8aa8', claro: '#9cc3d6' }, caustica: 0, espejo: 'via', polvo: '#eef4fb',
    suelo: { capas: [7, 4, 7], piso: '#e3eaf2', roca: '#56585f', alto: '#f0f4f9', extra: '#cfdcea', par: [0.68, 90, 0, 0.55] },
    alt: (e, l, yr, x, z) => l < 0 ? yr + suave(5, 40, e) * 7 + suave(20, 210, e) * 190 * cresta(x * 0.004 + 2, z * 0.004, 5) + (fbm(x * 0.03, z * 0.03) - 0.4) * 14 * suave(8, 40, e)
      : yr - suave(6, 90, e) * (18 + yr * 0.5) + (fbm(x * 0.02, z * 0.02) - 0.45) * 26 * suave(8, 50, e) + suave(150, 420, e) * 150 * cresta(x * 0.0035, z * 0.0035 + 5, 5),
    vestir(k) {
      const { t, az } = k;
      k.muro([[-0.5, -0.4], [0.1, 0.6], [1.1, 1.35], [2.6, 1.5], [5, 0.7], [9, -1.6]], -1, 'nieve', { alto: (s) => 0.6 + 0.9 * fbm(s * 0.03, 2, 3) }); k.muro([[-0.4, -0.4], [0.3, 0.35], [1.2, 0.7], [3, 0.4], [7, -1.6]], 1, 'nieve', { alto: (s) => 0.5 + 1.0 * fbm(s * 0.03, 9, 3) });
      k.muro([[0.2, 0.55], [0.12, 0.68], [0.2, 0.8], [0.12, 0.92]], 1, 'metal');
      for (let s = 6; s < t.largo; s += 14) if (!t.enTunel(s)) for (const l of [-1, 1]) { const p = t.punto(s, l * (t.borde + 0.5)); k.poner('baliza', p.x, p.y - 0.3, p.z, { ry: p.rumbo, c: '#ffffff' }); }
      for (let i = 0; i < 7000; i++) { const s = az() * t.largo, l = az() < 0.55 ? -1 : 1, e = 5 + Math.pow(az(), 1.5) * 230, p = t.punto(s, l * (t.borde + e)), y = k.alt(p.x, p.z); if (!k.libre(p.x, p.z, 4.5) || fbm(p.x * 0.012, p.z * 0.012, 2) < 0.42 || y > 150) continue; k.poner('abeto', p.x, y - 0.5, p.z, { e: 0.8 + az() * 0.95, ry: az() * 6, c: ['#2f4a3c', '#27413a', '#3a5444'][Math.floor(az() * 3)] }); }
      for (let i = 0; i < 520; i++) { const s = az() * t.largo, l = az() < 0.6 ? -1 : 1, p = t.punto(s, l * (t.borde + 6 + az() * 90)), y = k.alt(p.x, p.z); if (k.libre(p.x, p.z, 6)) k.poner('roca', p.x, y - 0.6, p.z, { e: 1.5 + az() * 5.5, ry: az() * 6, c: '#5f6066' }); }
      for (let i = 0; i < 60; i++) { const s = az() * t.largo, l = az() < 0.5 ? -1 : 1, p = t.punto(s, l * (t.borde + 14 + az() * 30)), y = k.alt(p.x, p.z), w = 8 + az() * 4, h = 5.6; if (!k.libre(p.x, p.z, 11)) continue; k.poner('cabana', p.x, y - 3, p.z, { e: [w, h + 3, w * 0.8], ry: p.rumbo + 0.3, c: '#6b4a35' }); k.poner('tejadoNieve', p.x, y + h, p.z, { e: [w * 0.86, 4.2, w * 0.72], ry: p.rumbo + 0.3, c: '#eef3f8' }); }
      k.aves({ color: '#23262c', tam: 0.8 }); k.farolas(60, -1, 'farol'); k.anillo(1500, 620, 12, '#69707c', '#eef3fa', 2, null, [0.36, 0.3, 0.5, '#243a40']);
    },
  },
  desierto: {
    puerta: 'arena', isleta: ['#a8573a', 'roca'],
    sol: { dir: [0.35, 0.72, 0.5], color: '#fff0d6', fuerza: 4.8 }, ambiente: 1.0, faros: 0,
    cielo: { cenit: '#2f6db8', medio: '#86b0d2', horizonte: '#ecd3a8', nube: '#8fa3bd', nubes: 0.36, nubeSol: 1.7, sombraNube: 0.6, sol: 0.9, suelo: '#b5763f' },
    niebla: { color: '#dcb485', sol: '#fbe0b4', dens: 0.0008, base: 0, caida: 0.02, max: 0.9, aire: 0.9 }, rayos: 0.2, haz: [0.8, 0.6], tormenta: { a: 0.44, b: 0.68, dens: 0.011, color: '#c58a4e' },
    grado: { exposicion: 0.86, contraste: 0.46, saturacion: 1.06, vineta: 0.42, umbral: 1.8, resplandor: 0.16, sombras: '#e6e8ee', luces: '#fff1d6' }, onda: [1, 0],
    via: { base: '#8a7464', linea: '#e6c35a', cob: '#c5844c', par: [0, 0.78, 0.0, 1], tipo: 3 }, lluvia: { tipo: 'arena', n: 2600 },
    tierra: { base: '#b67f55', claro: '#dcac78', borde: '#cc9362', suelta: '#e2bb8c', capas: [6, 4], par: [8.4, 1, 0.7, 0], canto: ['#a5603f', '#b9724c', '#8f5236'] }, oscuro: { color: '#432b18', cielo: '#6a4526', tapa: 0.97, dens: 0.0065, luz: 0.6, aviso: ['TORMENTA', 'Con faros'] }, luzTunel: '#ffd08a', acento: '#ffcf5c',
    caustica: 0, espejo: null, polvo: '#d79a5e',
    suelo: { capas: [6, 4, 8], piso: '#c49a68', roca: '#a5603f', alto: '#bd8055', extra: '#dcb988', par: [0.8, 70, 1, 0.95], ondas: [3.4, 0.42] },
    alt: (e, l, yr, x, z) => { const m = fbm(x * 0.0058 + 4, z * 0.0058, 3), q = fbm(x * 0.03, z * 0.03), me = suave(0.44, 0.5, m + (q - 0.5) * 0.12) * 46 + suave(0.56, 0.6, m + (q - 0.5) * 0.1) * 38, dun = 5 * cresta(x * 0.012 + q * 0.4, z * 0.006, 2);
      return yr * lim(1 - e / 260, 0.25, 1) + (me * suave(10, 34, e) + dun * suave(5, 30, e)) * (l < 0 ? 1 : 0.92); },
    vestir(k) {
      const { t, az } = k;
      for (let i = 0; i < 900; i++) { const s = az() * t.largo, l = az() < 0.5 ? -1 : 1, p = t.punto(s, l * (t.borde + 4 + az() * 120)), y = k.alt(p.x, p.z); if (!k.libre(p.x, p.z, 4)) continue; const r = az(); if (r < 0.3) if (Math.abs(k.alt(p.x + 1.5, p.z) - k.alt(p.x - 1.5, p.z)) + Math.abs(k.alt(p.x, p.z + 1.5) - k.alt(p.x, p.z - 1.5)) < 1.6) k.poner('cactus', p.x, y - 0.2, p.z, { e: 0.8 + az() * 0.9, ry: az() * 6, c: '#5f7a42' }); else if (r < 0.65) k.poner('mata', p.x, y - 0.2, p.z, { e: 0.5 + az() * 0.9, ry: az() * 6, c: '#9a8a4e' }); else k.poner('roca', p.x, y - 0.5, p.z, { e: 1 + az() * az() * 9, ry: az() * 6, c: '#a5643f' }); }
      k.espesura(2400, 0, [1, 26], [['mata', 0.35, 0.9, ['#a89a58', '#8f8a4a', '#b8a468']], ['helecho', 0.6, 1.2, ['#8a9a5a', '#a8a860']]], 0.46); k.hierba(4200, ['#c8b070', '#b8a060', '#d8c488'], [0.8, 16]); k.aves({ color: '#2a2220', tam: 1.5, bandadas: 8, posadas: 5, alto: [22, 48] });
      for (const f of [0.08, 0.35, 0.8]) k.arcoRoca(f * t.largo, '#a5603f');
      for (let i = 0; i < 9; i++) k.aerogenerador(t.largo * (0.2 + i * 0.026), t.borde + 60 + (i % 3) * 38); k.anillo(1800, 260, 20, '#b98663', '#c9976d', 0.4, null, [9, -9, 1]);
    },
  },
  volcan: {
    puerta: 'lava',
    nublado: 0.6,
    sol: { dir: [0.4, 0.35, -0.6], color: '#ffc49a', fuerza: 3.0 }, ambiente: 2.3, faros: 0.9,
    cielo: { cenit: '#1d1e26', medio: '#4a3f44', horizonte: '#c8683c', nube: '#3a2a2a', nubes: 0.72, nubeSol: 0.35, sol: 0.5, disco: 0.9999, suelo: '#3a1408' },
    entorno: [['#ff5a14', 4, 0.6, -2, 50, 4], ['#ff7a28', 4, 3.4, -2, 60, 5], ['#c9ccd6', 1.6, 5.0, 14, 24, 10]],
    niebla: { color: '#54444a', sol: '#d0703e', dens: 0.0015, base: 0, caida: 0.018, max: 0.9 }, rayos: 0, haz: [1.2, 0.5],
    grado: { exposicion: 1.34, contraste: 0.36, saturacion: 1.1, vineta: 0.48, umbral: 1.0, resplandor: 0.42, sombras: '#dde4f6', luces: '#ffe6c8' }, onda: [1, 0],
    via: { base: '#4a4443', linea: '#f0903a', cob: '#7d736f', par: [0, 0.72, 0.08, 0.8], tipo: 3 }, lluvia: { tipo: 'ceniza', n: 3200 },
    tierra: { base: '#686869', claro: '#98989a', borde: '#45413f', suelta: '#a3a09e', capas: [8, 4], par: [6.6, 0.55, 1, 0], canto: ['#3a3331', '#4b4241', '#2b2625'], faros: 0 }, oscuro: { color: '#1b1517', cielo: '#241a1c', tapa: 0.94, dens: 0.0032, luz: 0.55, aviso: ['CENIZA', 'Con faros'] }, luzTunel: '#ff6a2a', acento: '#ff7a2c',
    lava: 5, caustica: 0, espejo: null, polvo: '#6b5f5a', rocas: true,
    suelo: { capas: [8, 4, 4], piso: '#4a403c', roca: '#332d2c', alto: '#5a4c46', extra: '#6d5e56', par: [0.8, 120, 0, 0.7] },
    alt: (e, l, yr, x, z) => { const rio = Math.abs(fbm(x * 0.006 + 8, z * 0.006, 3) - 0.5); const corte = suave(0.05, 0.015, rio) * suave(9, 26, e);
      const b = l < 0 ? yr + suave(8, 260, e) * 170 * (0.55 + 0.6 * fbm(x * 0.008, z * 0.008)) + (cresta(x * 0.02, z * 0.02, 4) - 0.4) * 22 * suave(8, 40, e) : yr - suave(5, 70, e) * (yr + 2) + (cresta(x * 0.018, z * 0.018, 4) - 0.42) * 30 * suave(8, 60, e);
      return b * (1 - corte) + corte * 1; },
    vestir(k) {
      const { t, az } = k;
      for (const l of [-1, 1]) { k.muro([[0, -1.2], [0, 0.75], [0.3, 0.95], [0.7, 0.95], [0.9, -3]], l, 'basalto'); k.muro([[-0.03, 0.3], [-0.03, 0.4]], l, 'ledLava'); }
      for (let i = 0; i < 1500; i++) { const s = az() * t.largo, l = az() < 0.55 ? -1 : 1, p = t.punto(s, l * (t.borde + 4 + az() * 120)), y = k.alt(p.x, p.z); if (k.libre(p.x, p.z, 5)) k.poner(az() < 0.5 ? 'roca' : 'aguja', p.x, y - 0.6, p.z, { e: 1 + az() * az() * 8, ry: az() * 6, c: '#4b4241' }); }
      for (let i = 0; i < 260; i++) { const s = az() * t.largo, l = az() < 0.5 ? -1 : 1, p = t.punto(s, l * (t.borde + 4 + az() * 50)), y = k.alt(p.x, p.z); if (k.libre(p.x, p.z, 3)) k.poner('arbolSeco', p.x, y - 0.3, p.z, { e: 0.8 + az() * 0.8, ry: az() * 6, c: '#1b1716' }); }
      for (const f of [0.2, 0.52, 0.7]) k.arcoRoca(f * t.largo, '#4a3f3c'); k.volcan(); k.anillo(1700, 420, 33, '#4a2a22', '#1c1012', 1.4, null, [9, -9, 0.7]);
    },
  },
  galaxia: { // volcanes en erupción sobre un mar de lava, bajo la Vía Láctea
    puerta: 'anillo',
    nublado: 0.5,
    sol: { dir: [-0.5, 0.6, 0.45], color: '#dfe3e6', fuerza: 1.9 }, ambiente: 1.3, faros: 0.9, relleno: '#10101c',
    cielo: { cenit: '#0a0a18', medio: '#1d1a30', horizonte: '#8a2f14', sol: 0, disco: 2, suelo: '#5a1804', planeta: [-0.62, 0.33, -0.71], luna: [0.55, 0.3, -0.78] },
    entorno: [['#ff5a14', 4, 0.6, -2, 50, 4], ['#ff7a28', 3.4, 3.8, -2, 60, 4], ['#a8c0d8', 1.8, 5.0, 16, 30, 12], ['#c9ccd6', 1.6, 2.2, 20, 30, 10]],
    niebla: { color: '#2c1318', sol: '#2c1318', dens: 0.0005, base: 0, caida: 0.03, max: 0.7 }, rayos: 0,
    grado: { exposicion: 1.3, contraste: 0.22, saturacion: 1.1, vineta: 0.4, umbral: 1.0, resplandor: 0.42, sombras: '#eef2ff', luces: '#fff4ea' }, onda: [1, 0],
    via: { base: '#434a4b', linea: '#d9d2ff', cob: '#5c6463', par: [0, 0.3, 0.08, 0.8], tipo: 3 }, lluvia: { tipo: 'ceniza', n: 1100 },
    tierra: { base: '#4d5057', claro: '#7b7e87', borde: '#2f2f36', suelta: '#77767f', capas: [8, 4], par: [5.2, 0.35, 1, 0.55], canto: ['#33323a', '#44424c', '#26252b'], faros: 0 }, oscuro: { color: '#060409', cielo: '#030208', tapa: 0.72, dens: 0.0007, luz: 0.7, aviso: ['ECLIPSE', 'Con faros'] }, luzTunel: '#9a86ff', acento: '#a58cff',
    lava: 7.5, luzLava: 5.5, caustica: 0, espejo: null, polvo: '#57505c', rocas: 'chorro',
    suelo: { capas: [8, 4, 4], piso: '#33363a', roca: '#25272a', alto: '#3f4346', extra: '#4a4a4e', par: [0.8, 120, 0, 0.7] },
    alt: (e, l, yr, x, z) => { const q = (cresta(x * 0.019, z * 0.019, 4) - 0.42) * suave(9, 55, e);
      if (l > 0) return yr - suave(4, 26, e) * (yr + 3) + q * 7 + Math.max(0, fbm(x * 0.007 + 3, z * 0.007 + 5, 4) - 0.56) * 240 * suave(110, 200, e); // hacia fuera, mar de lava con islas
      return yr - suave(8, 40, e) * (yr - 7) * suave(260, 120, e) + q * 22 + suave(110, 240, e) * 14; },
    vestir(k) {
      const { t, az } = k;
      for (const l of [-1, 1]) { k.muro([[0, -1.2], [0, 0.5], [0.25, 0.62], [0.6, 0.62], [0.8, -3]], l, 'basalto'); k.muro([[-0.03, 0.26], [-0.03, 0.35]], l, 'ledAstro'); }
      let cx = 0, cz = 0; for (let i = 0; i < t.n; i++) { cx += t.x[i] / t.n; cz += t.z[i] / t.n; } let R = 1e9; for (let i = 0; i < t.n; i++) R = Math.min(R, Math.hypot(t.x[i] - cx, t.z[i] - cz)); R -= t.borde + 16; k.erupcion(cx, cz, R, R * 0.72, 2, 1.3);
      for (const [a, d, r, h] of [[0.5, 1250, 480, 330], [1.75, 1450, 640, 470], [2.9, 1200, 400, 260], [3.9, 1500, 680, 440], [5.2, 1300, 520, 380]]) k.erupcion(cx + Math.sin(a) * d, cz + Math.cos(a) * d, r, h, 0, 0.9);
      k.cascadas = []; for (const [f, l, e, H, W] of [[0.05, 1, 9, 24, 13], [0.2, -1, 10, 30, 15], [0.34, 1, 9, 27, 16], [0.47, -1, 11, 34, 17], [0.6, 1, 8, 22, 13], [0.88, 1, 10, 28, 16], [0.94, -1, 10, 30, 14]]) for (let i = 0; i < 6; i++) { const s = t.largo * f + i * 14; if (!t.enTunel(s) && k.cascada(s, l, e, H, W)) { k.cascadas.push([s, l, e + W]); break; } }
      for (let i = 0; i < 9; i++) { const s = t.tunel.a * (0.06 + i * 0.105); k.rio(s, -1, 3, 120, 9 + az() * 6); k.rio(s, 1, 3, 52, 8 + az() * 4, 7.1); }
      for (let i = 0; i < 1500; i++) { const s = az() * t.largo, l = az() < 0.5 ? -1 : 1, p = t.punto(s, l * (t.borde + 4 + az() * 130)), y = k.alt(p.x, p.z); if (y > 6 && k.libre(p.x, p.z, 5)) k.poner(az() < 0.45 ? 'roca' : 'aguja', p.x, y - 0.6, p.z, { e: 0.9 + az() * az() * 7, ry: az() * 6, c: '#3b3540' }); }
      for (let i = 0; i < 260; i++) { const s = az() * t.largo, l = az() < 0.6 ? -1 : 1, p = t.punto(s, l * (t.borde + 4 + az() * 60)), y = k.alt(p.x, p.z); if (y > 7.6 && k.libre(p.x, p.z, 3)) k.poner('cristal', p.x, y - 0.4, p.z, { e: 0.7 + az() * 1.6, ry: az() * 6, c: '#6f5cff' }); }
      for (const f of [0.3, 0.62]) k.arcoRoca(f * t.largo, '#3c3540'); k.anillo(2300, 300, 61, '#2a2028', '#140f16', 1.4);
    },
  },
  luna: { // al borde de un gran cráter, con la Tierra delante y la Vía Láctea al otro lado del circuito
    puerta: 'compuerta',
    umbria: 1, vacio: 1, lejos: mares,
    sol: { dir: [0.75, 0.40, 0.52], color: '#fff6ea', fuerza: 6.4 }, ambiente: 0.5, faros: 0.7, relleno: '#171c28',
    cielo: { cenit: '#05060a', medio: '#10131c', horizonte: '#0a0c12', sol: 1, suelo: '#4a4947', tierra: [-0.27, 0.27, -0.95], centro: [-0.42, 0.40, 0.82] },
    entorno: [['#8fb4e8', 1.4, 3.4, 12, 22, 10], ['#ffffff', 2.2, 1.0, 22, 26, 12], ['#c9d3e6', 0.9, 5.0, 18, 30, 10], ['#c9ccd6', 0.8, 0, 18, 30, 8]],
    niebla: { color: '#08090c', sol: '#08090c', dens: 0.00002, base: 0, caida: 0.03, max: 0.15 }, rayos: 0,
    grado: { exposicion: 1.12, contraste: 0.34, saturacion: 1.04, vineta: 0.4, umbral: 1.15, resplandor: 0.3, sombras: '#eef3ff', luces: '#fffaf2' }, onda: [0, 0],
    via: { base: '#55565a', linea: '#f1f2f4', cob: '#75736f', par: [0, 0.22, 0.14, 1], tipo: 3, mate: 0.8 }, lluvia: null, luzTunel: '#cfe2ff', acento: '#ffb24a',
    caustica: 0, espejo: null, polvo: '#a3a09b',
    suelo: { capas: [6, 4, 8], piso: '#7c7a77', roca: '#6b6967', alto: '#8a8885', extra: '#676563', par: [0.70, 95, 0, 0.95], crateres: 1 },
    alt: (e, l, yr, x, z) => { const q = fbm(x * 0.018 + 3, z * 0.018, 4) - 0.5, r = cresta(x * 0.03, z * 0.03, 3) - 0.4, c = crateres(x, z, 120, 1) + crateres(x, z, 52, 2);
      if (l < 0) { const u = e + q * 40; return yr + (34 - yr) * suave(20, 120, e) - suave(2, 24, e + q * 10) * 17 - suave(44, 66, u) * 20 - suave(96, 122, u) * 22 - suave(160, 205, u) * 11 + suave(235, 300, u) * 40 + (q * 9 + r * 7) * suave(16, 60, e) + c * 0.75 * suave(26, 60, e); } // terrazas hasta el fondo y pico central
      const m = yr + (30 - yr) * suave(30, 190, e) + q * 15 * suave(6, 50, e) + r * 9 * suave(20, 90, e) + c * suave(14, 44, e) + Math.max(0, fbm(x * 0.0062 + 9, z * 0.0062 + 2, 4) - 0.5) * 190 * suave(60, 190, e); return m + (mares(x, z) - m) * suave(250, 430, e); },
    vestir(k) {
      const { t, az } = k, L = t.largo;
      for (const l of [-1, 1]) { k.muro([[0, -1.2], [0, 0.34], [0.08, 0.42], [0.42, 0.42], [0.5, -2.5]], l, 'hormigon'); for (let s = 5, i = 0; s < L; s += 13, i++) if (!t.enTunel(s) && s > 14) { const p = t.punto(s, l * (t.borde + 0.85)); k.poner(i % 4 ? 'hito' : 'hitoBlanco', p.x, p.y - t.altRampa(s, l * t.borde), p.z, { ry: p.rumbo }); } }
      const roca = (s, l, e, m, h = 0.45) => { const p = t.punto(s, l * (t.borde + e)), y = k.alt(p.x, p.z); if (!t.enTunel(s) && k.libre(p.x, p.z, m * 1.15 + 0.6)) k.poner('roca', p.x, y + m * (0.5 - h), p.z, { e: [m * (0.8 + az() * 0.5), m * (0.8 + az() * 0.6), m * (0.8 + az() * 0.5)], ry: az() * 6, c: ['#8d8b88', '#7c7a78', '#9a9894'][Math.floor(az() * 3)] }); };
      for (let i = 0; i < 3400; i++) roca(az() * L, az() < 0.45 ? -1 : 1, 2 + az() * az() * 130, 0.25 + 1.9 * az() ** 4);
      for (let i = 0; i < 44; i++) { const s = az() * L, e = 9 + az() * 34, m = 3 + az() * 6; roca(s, 1, e + m, m, 0.6); for (let j = 0; j < 7; j++) roca(s + (az() - 0.5) * m * 6, 1, e + m + (az() - 0.5) * m * 4, m * (0.15 + az() * 0.4)); }
      k.base(L * 0.155, 1, 62); k.base(L * 0.60, 1, 70);
      for (const [f, l, e, R, ry, al] of [[0.125, 1, 58, 13, 3.6, 0.7], [0.195, 1, 88, 19, 2.6, 0.8], [0.225, 1, 48, 8, 3.2, 0.8], [0.37, 1, 60, 15, 0.6, 0.75], [0.385, 1, 95, 15, 0.6, 0.75], [0.40, 1, 60, 15, 0.6, 0.75], [0.73, 1, 70, 17, 5.6, 0.7], [0.86, 1, 60, 12, 2.6, 0.8]]) { const p = t.punto(L * f, l * (t.borde + e)); if (k.libre(p.x, p.z, R)) k.parabolica(p.x, p.z, R, ry, al); }
      for (const [f, e, h] of [[0.105, 40, 34], [0.235, 66, 46], [0.57, 44, 36], [0.66, 60, 42]]) { const p = t.punto(L * f, t.borde + e); k.torre(p.x, p.z, h); }
      k.anillo(2350, 250, 71, '#8a8885', '#5b5a58', 0.8);
    },
  },
  ruinas: { // la última avenida: la ciudad caída, bajo un cielo roto
    puerta: 'ruina', nublado: 0.6, chatarra: '#3a241c',
    sol: { dir: [0.62, 0.3, -0.45], color: '#ffb184', fuerza: 4.2 }, ambiente: 2.3, faros: 0.6, relleno: '#3c4038',
    cielo: { cenit: '#241a22', medio: '#7c3c30', horizonte: '#e8803f', nube: '#50282c', nubes: 0.66, nubeSol: 0.9, sol: 0.7, disco: 0.9998, suelo: '#2c1a12', grieta: [0.22, 0.34, -0.91] },
    entorno: [['#ff6a20', 4, 0.6, -2, 50, 4], ['#ff7a28', 3, 3.4, -2, 60, 5], ['#9ab890', 1.8, 5.0, 14, 24, 10]],
    niebla: { color: '#6e4c40', sol: '#e08a4c', dens: 0.00105, base: 8, caida: 0.016, max: 0.86 }, rayos: 0.25, haz: [1.1, 0.5],
    grado: { exposicion: 1.38, contraste: 0.4, saturacion: 1.08, vineta: 0.5, umbral: 1.0, resplandor: 0.42, sombras: '#dfe8e0', luces: '#ffe4c4' }, onda: [0, 0],
    via: { base: '#4c4744', linea: '#c9b890', cob: '#73665a', par: [0, 0.42, 0.75, 0.8], tipo: 3, grietas: 1 }, lluvia: { tipo: 'ceniza', n: 1300 }, luzTunel: '#ff8a3a', acento: '#ff7a2c',
    caustica: 0, espejo: null, polvo: '#8d7363',
    suelo: { capas: [8, 4, 4], piso: '#5c534c', roca: '#433c39', alto: '#6c5f55', extra: '#776a5e', par: [0.8, 120, 0, 0.75] },
    alt: (e, l, yr, x, z) => yr - 0.4 * suave(2, 6, e) + (fbm(x * 0.045, z * 0.045, 3) - 0.5) * 4.5 * suave(9, 30, e) + (9 - yr) * suave(120, 320, e),
    vestir(k) { k.ruinas(); },
  },
  abismo: {
    puerta: 'costillas', isleta: ['#6d7f84', 'roca'],
    sol: { dir: [0.25, 0.9, 0.3], color: '#9fe8ff', fuerza: 3.2 }, ambiente: 1.0, faros: 0.8,
    cielo: { cenit: '#7fe3f2', medio: '#1580ad', horizonte: '#0a4a70', sol: 1.0, mar: 1, suelo: '#0b2a38' },
    niebla: { color: '#0b4c74', sol: '#2fa6cc', dens: 0.0036, base: 0, caida: 0.012, max: 0.97 }, rayos: 0.6, haz: [4.5, 1, 0.022, 0],
    grado: { exposicion: 1.12, contraste: 0.25, saturacion: 1.12, vineta: 0.5, umbral: 0.9, resplandor: 0.42, sombras: '#e2f6ff', luces: '#f2ffff' }, onda: [0, 1],
    via: { base: '#3b4a50', linea: '#7dffe8', cob: '#8d8a6c', par: [0.2, 0.66, 0.14, 0.7], tipo: 3 }, lluvia: { tipo: 'burbuja', n: 1500 },
    tierra: { base: '#8a8468', claro: '#b7ac8c', borde: '#c6b98f', suelta: '#ded2a8', capas: [6, 4], par: [9.6, 1, 0.5, 0], canto: ['#5f7672', '#7d8f84', '#4c625f'] }, luzTunel: '#6fe9ff', acento: '#5cf2ff',
    sumergido: 400, caustica: 1.5, espejo: null, polvo: '#9fb7a8',
    suelo: { capas: [6, 4, 6], piso: '#b7ac8c', roca: '#5d6a78', alto: '#8f94a0', extra: '#d2c49c', par: [0.76, 90, 0, 0.8], ondas: [3.0, 0.5] },
    alt: (e, l, yr, x, z) => yr - 0.6 + (l > 0 ? -suave(20, 260, e) * 40 : suave(20, 260, e) * 50 * fbm(x * 0.006, z * 0.006)) + (cresta(x * 0.013, z * 0.013, 4) - 0.35) * 34 * suave(10, 70, e),
    vestir(k) {
      const { t, az } = k, CO = ['#ff6f7d', '#ffa24d', '#c86bff', '#5df0d0', '#ffd35c', '#ff4fa0'];
      for (const l of [-1, 1]) { k.muro([[0, -1], [0, 0.55], [0.35, 0.8], [0.8, 0.8], [1, -2]], l, 'metalMar'); k.muro([[-0.03, 0.34], [-0.03, 0.46]], l, 'ledMar'); }
      for (let i = 0; i < 2600; i++) { const s = az() * t.largo, l = az() < 0.5 ? -1 : 1, p = t.punto(s, l * (t.borde + 3 + Math.pow(az(), 1.4) * 110)), y = k.alt(p.x, p.z); if (!k.libre(p.x, p.z, 2.5)) continue; const r = az(); if (r < 0.34) k.poner('alga', p.x, y - 0.4, p.z, { e: 0.8 + az() * 1.8, ry: az() * 6, c: ['#3f8f4e', '#7a9a3a', '#2f7f6a'][Math.floor(az() * 3)] }); else if (r < 0.66) k.poner('coral', p.x, y - 0.2, p.z, { e: 0.6 + az() * 1.7, ry: az() * 6, c: CO[Math.floor(az() * 6)] }); else if (r < 0.76) k.poner('coralLuz', p.x, y - 0.2, p.z, { e: 0.6 + az() * 1.2, ry: az() * 6, c: '#ffffff' }); else k.poner('roca', p.x, y - 0.5, p.z, { e: 1 + az() * az() * 8, ry: az() * 6, c: '#4f6a68' }); }
      for (let i = 0; i < 34; i++) { const s = 120 + i * 74 + az() * 30, l = i % 2 ? 1 : -1; if (t.enTunel(s)) continue; for (let j = 0; j < 3; j++) { const p = t.punto(s + j * 9, l * (t.borde + 7 + az() * 3)), y = k.alt(p.x, p.z), roto = az() < 0.4; k.poner('columna', p.x, y - 1, p.z, { e: [1, roto ? 0.35 + az() * 0.4 : 1, 1], ry: az(), c: '#a9b8a6' }); } }
      for (const [a, b] of [[0.24, 0.31], [0.6, 0.67]]) for (let s = a * t.largo; s < b * t.largo; s += 13) k.arco('costilla', s, 1.25);
      k.medusas(70); k.peces(5); k.anillo(1300, 260, 41, '#0a3a4e', '#0c4258');
    },
  },
};
// «Islandia Profunda»: crepúsculo nórdico con aurora arriba; el fondo del mar y sus animales, en js/mundo/islandia.js
TEMAS.islandia = {
  puerta: 'nieve', nublado: 0.35, celda: 520,
  sol: { dir: [0.62, 0.3, 0.55], color: '#ffc4a2', fuerza: 3.6 }, ambiente: 1.5, faros: 0.7, relleno: '#3a5070',
  cielo: { cenit: '#0b1634', medio: '#2f4a7c', horizonte: '#e8917a', nube: '#3c4266', nubes: 0.1, nubeSol: 1.5, sombraNube: 0.3, sol: 1.1, estrellas: 0.6, aurora: 1.5, suelo: '#14181c' },
  entorno: [['#ffb08a', 2.6, 0.6, 8, 30, 8], ['#4dffb0', 1.6, 2.6, 24, 30, 10], ['#8fb4ff', 2.2, 4.4, 16, 30, 12]],
  niebla: { color: '#6a7092', sol: '#f0a088', dens: 0.0009, base: 4, caida: 0.018, max: 0.82, aire: 0.4 }, rayos: 0.3, haz: [1.6, 0.5],
  grado: { exposicion: 1.2, contraste: 0.4, saturacion: 1.08, vineta: 0.45, umbral: 1.25, resplandor: 0.3, sombras: '#d8e6ff', luces: '#fff0e2' }, onda: [0, 0],
  via: { base: '#585a60', linea: '#f2f6ff', cob: '#2c2c30', par: [0.25, 0.3, 0.1, 0.9], tipo: 1 }, lluvia: null, luzTunel: '#ffb56a', acento: '#7fffd4',
  sumergido: 0, caustica: 1.1, espejo: null, polvo: '#4a4a52',
  suelo: { capas: [6, 4, 8], piso: '#202126', roca: '#34343c', alto: '#56682c', extra: '#2e2d30', par: [0.72, 70, 0, 0.8] },
  alt: relieve,
  vestir(k) { k.islandia(); },
};
// Segunda vuelta si se cruza de mundo: noche cerrada y la aurora en todo lo alto
TEMAS.islandiaNoche = { ...TEMAS.islandia, como: 'islandia', nublado: 0.15, faros: 1, relleno: '#25405a', ambiente: 1.3,
  sol: { dir: [-0.4, 0.55, 0.5], color: '#9fc4ff', fuerza: 1.6 },
  cielo: { cenit: '#020818', medio: '#07223c', horizonte: '#1c5a62', nube: '#10243a', nubes: 0.15, nubeSol: 0.2, estrellas: 1, aurora: 1.9, sol: 0.3, disco: 0.9997, suelo: '#04080c' },
  entorno: [['#4dffb0', 3, 0.6, 24, 40, 14], ['#8a6aff', 2, 3.4, 30, 30, 12]],
  niebla: { color: '#123040', sol: '#2a7a70', dens: 0.0011, base: 4, caida: 0.018, max: 0.84 }, rayos: 0,
  grado: { exposicion: 1.35, contraste: 0.3, saturacion: 1.1, vineta: 0.45, umbral: 1.2, resplandor: 0.34, sombras: '#d4ecff', luces: '#eefff6' } };
function mezclaBorde(e, y) { return y - suave(280, 330, e) * 12; }
// El mismo puerto, ya de noche: solo faros, farolas y luna
TEMAS.puertoNoche = { ...TEMAS.puerto, como: 'puerto', nublado: 0.3,
  sol: { dir: [0.5, 0.5, -0.55], color: '#93a9ff', fuerza: 0.75 }, ambiente: 0.8, faros: 1, relleno: '#2a3350', lamp: [75, 6.6, 6.2, 5, '#ffd9a0'],
  cielo: { cenit: '#050b1e', medio: '#12234a', horizonte: '#33406a', nube: '#16203c', nubes: 0.42, nubeSol: 0.14, estrellas: 0.9, sol: 0.35, disco: 0.9997, suelo: '#06080f' },
  niebla: { color: '#1e2842', sol: '#4256a0', dens: 0.0019, base: 18, caida: 0.034, max: 0.86 }, rayos: 0,
  grado: { exposicion: 1.35, contraste: 0.26, saturacion: 0.95, vineta: 0.45, umbral: 1.3, resplandor: 0.34, sombras: '#e6ecff', luces: '#fff4e6' },
  via: { ...TEMAS.puerto.via, par: [0.8, 0.12, 0.12, 1], mate: 0 } };
// «Fin del Mundo»: la ciudad es la de ruinas con el suelo hundido; los otros tres, propios (finmundo.js)
Object.assign(TEMAS, TEMAS_KIOTO, TEMAS_TOKIO);
Object.assign(TEMAS, TEMAS_FIN, { derrumbe: { ...TEMAS.ruinas, ...TEMAS_FIN.derrumbe } });
