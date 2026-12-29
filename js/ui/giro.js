// giro.js — Jugar en horizontal aunque el teléfono no gire la pantalla (giro bloqueado, iPhone, o abierto dentro de otra app).
// Gira la página entera 90° y hace que el resto del juego vea una pantalla acostada: tamaño, dedos, orientación y estilos. Solo actúa con la pantalla de pie:
// si el aparato sí gira, no hace nada. Se importa el primero, para ver los sucesos antes que nadie.
import { acuesta, acuestaMedia } from '../nucleo/util.js';
const mide = (n) => Object.getOwnPropertyDescriptor(window, n).get.bind(window), W = mide('innerWidth'), H = mide('innerHeight'), consulta = window.matchMedia.bind(window), caja = Element.prototype.getBoundingClientRect;
const dedos = consulta('(any-pointer: coarse)').matches; let quiere = false, on = false, hoja = null;

const reglas = (l) => [...l].map((r) => r instanceof CSSMediaRule ? `@media ${acuestaMedia(r.media.mediaText)} {${reglas(r.cssRules)}}` : acuesta(r.cssText)).join('\n');

function mira() {
  const antes = on; on = quiere && dedos && H() > W(); const r = document.documentElement; r.style.setProperty('--gw', W() + 'px'); r.style.setProperty('--gh', H() + 'px'); if (on === antes) return false;
  const l = document.querySelector('link[rel=stylesheet]'); if (on && !hoja) { hoja = document.createElement('style'); hoja.textContent = reglas(l.sheet.cssRules).replace(/url\("?(?!data:|https?:)([^")]+)"?\)/g, (_, u) => `url("${new URL(u, l.href).href}")`); l.after(hoja); }
  if (hoja) { hoja.disabled = !on; l.disabled = on; } r.classList.toggle('girado', on); return true;
}
for (const [n, a, b] of [['innerWidth', W, H], ['innerHeight', H, W]]) Object.defineProperty(window, n, { configurable: true, get: () => on ? b() : a() });
window.matchMedia = (q) => {
  if (!/orientation|width|height/.test(q)) return consulta(q);
  const ve = () => consulta(on ? acuestaMedia(q) : q).matches; return { get matches() { return ve(); }, addEventListener(_, f) { let era = ve(); addEventListener('resize', () => { const es = ve(); if (es !== era) { era = es; f({ matches: es }); } }); } };
};
Element.prototype.getBoundingClientRect = function () { const r = caja.call(this); return on ? new DOMRect(r.top, W() - r.right, r.height, r.width) : r; };
for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) addEventListener(n, (ev) => { if (!on) return; const x = ev.clientX, y = ev.clientY; Object.defineProperty(ev, 'clientX', { value: y }); Object.defineProperty(ev, 'clientY', { value: W() - x }); }, true);
addEventListener('resize', mira);

export const giro = {
  get on() { return on; },
  get sirve() { return dedos && H() > W(); }, // de pie y con dedos: es cuando tiene sentido ofrecerlo
  pon(b) { quiere = !!b; if (mira()) dispatchEvent(new Event('resize')); },
};
