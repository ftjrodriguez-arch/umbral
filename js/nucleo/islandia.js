// islandia.js — «Islandia Profunda»: dónde va el tubo de cristal, cuándo pasa la ballena por encima y cuándo salta. Sin three.js ni Math.random.
import { lim, suave } from './util.js';

export const NIVEL = 0, MOJA = 1.6; // nivel del mar y altura de la vía por debajo de la cual va dentro del tubo
// El tramo más largo de vía bajo MOJA: ahí va el cristal
export function tubo(t) {
  let mejor = { a: 0, b: 0 }, a = null;
  for (let s = 0; s <= t.largo; s += 2) {
    const dentro = s < t.largo && t.enS(t.y, s) < MOJA;
    if (dentro) a ??= s; else if (a !== null) { if (s - a > mejor.b - mejor.a) mejor = { a, b: s }; a = null; }
  }
  return mejor;
}
// Dónde cruza la ballena (dentro del tubo, en lo hondo), dónde salta por encima (ya fuera del agua, con el cristal aún sobre la vía) y hasta dónde llega el cristal
export function momentos(t) { const { a, b } = tubo(t); return { a, b, cruce: a + (b - a) * 0.42, salto: b + 45, fin: b + 250 }; }
// Cuánto se ve como bajo el agua según por dónde va el coche (no la cámara: las vistas altas quedan por encima del mar)
export const bajoAgua = (t, s) => lim((MOJA - t.enS(t.y, s)) / 4.5, 0, 1);

export const CRUCE = { dura: 6.2, antes: 56, ventaja: 2.8 }, SALTO = { dura: 4, antes: 85, ventaja: 0.7 };
// Se dispara cuando quien mira se ACERCA y le faltan `antes` m más lo que recorre en `ventaja` s: así pasa a la vista a cualquier velocidad.
// d0, d: metros que faltaban antes y ahora. Yendo hacia atrás (vuelo de entrada), de muy lejos o de un salto, no
export function dispara(d0, d, dt, m) { const v = (d0 - d) / dt; return v > 3 && v < 160 && d > 8 && d <= m.antes + v * m.ventaja; }

// La que pasa por encima, u de 0 a 1: viaja con quien mira para que se la vea entera. x metros a un lado del eje, y sobre la calzada,
// avance por delante de la cámara: llega de lejos, se queda cruzando despacio delante y al final pasa por encima y queda atrás
export function cruceEn(u, o = {}) {
  o.x = -34 + 68 * u; o.y = 14.2 - 1.3 * Math.sin(Math.PI * lim(u, 0, 1));
  o.avance = u < 0.25 ? 84 - 160 * u : u < 0.72 ? 44 - (u - 0.25) * 34 : 28 - (u - 0.72) * 180; return o;
}
// Cuánta luz quita al pasar (0 nada, 1 toda la que puede)
export const tapaEn = (u) => suave(0.3, 0.52, u) * (1 - suave(0.84, 1, u));
// La que salta de un mar al otro por encima del tubo, u de 0 a 1, acompañando a quien mira para que dure en pantalla: AVANCE m por delante de su coche,
// lado de 1 (mar) a −1 (el otro mar), altura sobre el nivel del mar (arco de techo plano: casi todo el vuelo se la ve arriba) y cabeceo.
// `via`: altura de la calzada ahí; sobre el cristal pasa a ARCO m de ella, poco más: así queda bajo los avisos del centro
export const ARCO = 15.5, LADO = 46, AVANCE = 55;
export function saltoEn(u, via = 0, o = {}) {
  const k = lim(u, 0, 1), q = 2 * k - 1, h = 8 + via + ARCO; o.lado = -q; o.y = -8 + h * (1 - q ** 4); o.cabeceo = Math.atan(-4 * h * q ** 3 / LADO); return o;
}
export const SALPICA = [0.05, 0.95]; // parte del salto en que rompe el agua al salir y al caer
