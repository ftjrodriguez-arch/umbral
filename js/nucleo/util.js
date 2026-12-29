// util.js — Funciones pequeñas sin three.js ni DOM: se usan en el juego y en las pruebas.
export const lim = (v, a, b) => v < a ? a : v > b ? b : v;
export const mezcla = (a, b, t) => a + (b - a) * t;
export const suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const acercar = (v, obj, paso) => v < obj ? Math.min(v + paso, obj) : Math.max(v - paso, obj);

// Azar con semilla (mulberry32): la misma pista sale siempre igual
export function crearAzar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const h2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function ruido(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return mezcla(mezcla(h2(xi, yi), h2(xi + 1, yi), u), mezcla(h2(xi, yi + 1), h2(xi + 1, yi + 1), u), v);
}
export function fbm(x, y, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * ruido(x, y); n += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; }
  return s / n;
}
export const cresta = (x, y, oct = 4) => { const v = 1 - Math.abs(2 * fbm(x, y, oct) - 1); return v * v; };

// Dónde está la cara de un muro que mira a la vía a la altura h. perfiles: [{ perfil: [[hacia fuera, altura], …], alto: escala }]. null: ahí no hay muro
export function caraMuro(perfiles, h) {
  let me = null;
  for (const { perfil, alto } of perfiles) for (let i = 1; i < perfil.length; i++) {
    const [x0, a] = perfil[i - 1], [x1, b] = perfil[i], y0 = a > 0 ? a * alto : a, y1 = b > 0 ? b * alto : b; if (!(y1 > y0) || h < y0 || h > y1) continue; // solo los tramos que suben: los demás son tapa o espalda
    const x = x0 + (x1 - x0) * (h - y0) / (y1 - y0), l = Math.hypot(x1 - x0, y1 - y0); if (x < 1.5 && (!me || x < me.x)) me = { x, nx: -(y1 - y0) / l, ny: (x1 - x0) / l };
  }
  return me;
}
// La bala sigue la vía, pero en una curva o pegada al borde acaba en el muro. Devuelve el lado (−1 o 1), o 0 si acaba en el suelo
export const ladoMuro = (curva, d, borde) => Math.abs(curva) > 0.003 ? -Math.sign(curva) : Math.abs(d) > borde * 0.5 ? Math.sign(d) : 0;

// Los mismos estilos con ancho y alto cambiados, para verlos con la página girada (ui/giro.js)
export const acuesta = (t) => t.replace(/([\d.])([dsl]?v)([wh])\b/g, (_, n, v, e) => n + v + (e === 'w' ? 'h' : 'w')).replace(/safe-area-inset-(top|right|bottom|left)/g, (_, l) => 'safe-area-inset-' + { left: 'top', top: 'right', right: 'bottom', bottom: 'left' }[l]).replace(/\bpan-([xy])\b/g, (_, e) => 'pan-' + (e === 'x' ? 'y' : 'x'));
export const acuestaMedia = (t) => t.replace(/\b(portrait|landscape)\b/g, (o) => o === 'portrait' ? 'landscape' : 'portrait').replace(/\b(width|height)\b/g, (e) => e === 'width' ? 'height' : 'width');
