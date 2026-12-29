// cajas.js — Lo que se recoge en las pistas anchas (cajas sorpresa, munición, vida y monedas) y las rocas que hay que esquivar. Reglas puras, en coordenadas de pista.
import { armaEnNivel } from './armas.js';
import { lim } from './util.js';

export const VUELVE = { sorpresa: 9, municion: 12, vida: 14, moneda: 20, roca: 16 }; // segundos hasta que reaparece
export const TURBO = 2.6, VALE = 10; // segundos de turbo y lo que se cobra por moneda
const RADIO = { sorpresa: 1.5, municion: 1.5, vida: 1.5, moneda: 1.3, roca: 1.15 };
const SUERTE = [['municion', 0.26], ['nitro', 0.2], ['turbo', 0.22], ['escudo', 0.13], ['vida', 0.11], ['mejora', 0.08]];

// Da el premio al coche y dice qué ha sido. armas: datos/armas.json
export function premiar(c, que, armas) {
  const A = Object.values(c.arsenal || c.huecos || {}).filter(Boolean);
  if (que === 'mejora') { // sube un nivel, solo para esta carrera, el arma montada que menos tenga
    const h = Object.values(c.huecos || {}).filter((x) => x && x.nivel < 3).sort((a, b) => a.nivel - b.nivel)[0]; if (!h) return premiar(c, 'municion', armas);
    const a = armaEnNivel(armas.find((x) => x.id === h.arma), ++h.nivel); h.municion = Math.max(h.municion, a.municion); h.max = a.municion; h.recarga = a.recarga * (h.suelta || 1); h.espera = 0; return { que, detalle: h.nombre };
  }
  if (que === 'municion') for (const h of A) { h.municion = Math.min(h.max * 2, Math.max(h.municion, 0) + h.max); h.espera = 0; } // hasta el doble de lo normal
  if (que === 'nitro') c.nitro = c.stats.nitroMax;
  if (que === 'turbo') { c.turbo = TURBO; c.nitro = Math.min(c.stats.nitroMax, c.nitro + c.stats.nitroMax * 0.3); }
  if (que === 'escudo') c.escudo = Math.max(c.escudo, 5);
  if (que === 'vida') c.vida = Math.min(c.stats.vidaMax, c.vida + c.stats.vidaMax * 0.45);
  if (que === 'moneda') c.monedas = (c.monedas || 0) + 1;
  return { que };
}
export const sorpresa = (u) => { for (const [q, p] of SUERTE) if ((u -= p) < 0) return q; return 'municion'; };

// Con la misma semilla salen en el mismo sitio en todos los teléfonos
export function crearCajas(t, armas, azar, suerte = azar) {
  const cosas = [], eventos = [], L = t.medio - 1.9, libre = (s) => !t.enTunel(s) && Math.abs(t.dif(s, 0)) > 90 && t.islas.every((q) => { const u = t.dif(s, q.s); return u < -30 || u > q.largo + 25; }) && t.rampas.every((r) => { const u = t.dif(s, r.s); return u < -25 || u > r.largo + 70; });
  const pon = (tipo, s, d) => { s = t.vuelta(s); if (libre(s)) cosas.push({ i: cosas.length, tipo, s, d: tipo === 'roca' ? lim(d, 3.6 - t.medio, t.medio - 3.6) : lim(d, -L, L) /* junto a la roca, siempre cabe un coche por los dos lados */, largo: 2.4, medio: RADIO.roca, falta: 0 }); };
  const calle = () => (Math.floor(azar() * 6) - 2.5) / 2.5 * L;
  for (let s = 110, n = 0; s < t.largo - 100; s += 62 + azar() * 26, n++) {
    if (n % 4 === 0) for (const k of [-0.62, 0, 0.62]) pon('sorpresa', s, k * L);
    else if (n % 4 === 1) { const a = calle(), b = calle(); for (let i = 0; i < 6; i++) pon('moneda', s + i * 7, a + (b - a) * i / 5 * 0.5); }
    else if (n % 4 === 2) { const a = calle(); pon('roca', s, a); pon('roca', s + 16, a > 0 ? a - L * 0.95 : a + L * 0.95); } // siempre quedan cuatro carriles
    else { pon(n % 8 === 3 ? 'municion' : 'vida', s, calle()); const a = calle(); for (let i = 0; i < 4; i++) pon('moneda', s + 18 + i * 7, a); }
  }
  cosas.sort((a, b) => a.s - b.s).forEach((c, i) => { c.i = i; });
  t.estorbos = cosas.filter((c) => c.tipo === 'roca'); // rivales, tráfico y ayuda al volante las esquivan
  const quita = (i) => { const o = cosas[i]; if (o) o.falta = VUELVE[o.tipo]; };
  return {
    cosas, eventos, quita, quitarEventos: () => eventos.splice(0),
    paso(dt, coches) {
      for (const o of cosas) if (o.falta > 0) o.falta = Math.max(0, o.falta - dt);
      for (const c of coches) {
        if (c.turbo > 0) { c.turbo = Math.max(0, c.turbo - dt); if (c.vel < c.stats.velMax * 1.25 && !c.enAire && !(c.destruido > 0)) { c.vx += Math.sin(c.rumbo) * 26 * dt; c.vz += Math.cos(c.rumbo) * 26 * dt; } c.usaNitro = true; }
        if (c.ajeno || c.trafico || c.jefe || c.destruido > 0) continue; // cada teléfono, lo suyo
        const largo = (c.stats?.largo || 4.4) / 2, medio = (c.stats?.ancho || 1.9) / 2;
        for (const o of cosas) {
          if (o.falta > 0 || o.tipo === 'moneda' && !c.jugador) continue; const r = RADIO[o.tipo];
          const u = Math.abs(o.s - c.s); if (Math.min(u, t.largo - u) > largo + r * 0.6 || Math.abs(o.d - c.d) * t.ancha(o.s) > medio + r) continue; // primero lo barato: casi todas están lejos
          if (o.tipo !== 'roca') { if (c.enAire && c.y > t.altura(c.s, c.d) + 2.6) continue; quita(o.i); eventos.push({ c: c.id, i: o.i, tipo: o.tipo, ...premiar(c, o.tipo === 'sorpresa' ? sorpresa(suerte()) : o.tipo, armas) }); continue; }
          if (c.enAire && c.y > t.altura(c.s, c.d) + 1.6) continue;
          quita(o.i); const v = Math.abs(c.vel); eventos.push({ c: c.id, i: o.i, tipo: 'roca', que: 'roca', v }); if (c.escudo > 0) continue;
          c.vx *= 0.5; c.vz *= 0.5; c.velGiro += (c.d > o.d ? -1 : 1) * 0.5; c.vida = Math.max(1, c.vida - Math.min(18, v * 0.3)); // hiere, pero no remata
        }
      }
    },
  };
}
