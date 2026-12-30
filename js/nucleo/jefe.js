// jefe.js — El jefe final: cuál toca, cuándo aparece, cómo ataca y qué paga. Lógica pura.
// Viene de frente, contra el sentido de la carrera (c.sentido = −1), en pasadas: aparece lejos por delante de su presa, se acerca disparando, se cruza y vuelve a aparecer delante.
import { lim } from './util.js';
import { perdonado } from './vidas.js';
export const STATS_JEFE = { largo: 6.8, ancho: 2.75, alto: 2.6, velMax: 82, acel: 17, freno: 30, agarre: 1.12, manejo: 1.0, masa: 3, nitroMax: 6, nitroEmpuje: 12, rolido: 1.6 };
const REPETIDO = 0.3;
export const LEJOS = 330, CERCA = 140, PAUSA = 1.5; // metros por delante de la presa a los que aparece (lo más lejos que se pueda) y segundos entre que se cruzan y vuelve
const CIERRE = 58, LENTO = 10, RAPIDO = 26, SUELTA = 1.6; // m/s a los que se juntan, con lo que puede correr él; y segundos antes del cruce en que deja de corregir el carril: ahí se le esquiva

// En una copa, el suyo; en una carrera suelta, según la dificultad y la pista
export function jefePara(datos, { copa, dificultad, pista } = {}) {
  const J = datos.jefes, de = copa && J.find((j) => j.copa === copa); if (de) return de;
  return dificultad === 'facil' ? J[0] : dificultad === 'dificil' ? J.at(-1) : J[1 + Math.max(0, datos.pistas.findIndex((p) => p.id === pista)) % (J.length - 2)];
}
// Entre varios aparatos aguanta la mitad más por cada persona de más: si no, caería en segundos
export const vidaJefe = (def, gente = 1) => Math.round(def.vida * (1 + 0.5 * (gente - 1)));
// Última vuelta, pasada la recta de meta. avance: metros desde la salida
export const entraJefe = (avance, vueltas, largo) => avance > (vueltas - 1) * largo + Math.min(200, largo * 0.1);
// Dónde aparece: metros desde la salida, o null si ahora no hay sitio antes de la meta (ni en el túnel ni en una rampa o justo detrás de ella: la tendría encima)
export function sitioJefe(t, avance, meta) {
  for (let m = LEJOS; m >= CERCA; m -= 8) {
    const av = avance + m, s = t.vuelta(av); if (av >= meta || t.enTunel(s) || t.enTunel(t.vuelta(s + 12)) || t.rampas.some((r) => { const q = t.dif(s, r.s); return q > -4 && q < r.largo + 20; })) continue;
    return av;
  }
  return null;
}
export function nuevaPasada(p) { p.pasada = (p.pasada || 0) + 1; p.pausa = p.racha = p.atras = p.caida = 0; p.suelta = ['techo', 'trasero'].map((h, i) => (p.pasada + i) % 2 || p.azar() < p.punteria ? h : null); p.a = [130 + p.azar() * 60, 70 + p.azar() * 50]; }
// medio: media anchura de la vía. Un paso de la pasada: pone velocidad y carril en su piloto y devuelve el arma que usa ahora, o null.
// Misiles y trampa, una vez por pasada (al menos una de las dos, por turno; las dos, según su puntería); la frontal, a ráfagas. La trampa cae detrás de él, que es por donde la presa aún tiene que pasar
export function pasoPasada(c, p, presa, medio, dt) {
  const q = c.avance - presa.avance, va = Math.max(presa.vel, 0); if (!p.pasada) nuevaPasada(p); /* por wifi, quien lo hereda a media carrera */ const junta = va + Math.max(c.vel, 0); p.tope = lim(CIERRE - va, LENTO, RAPIDO);
  if (p.apunta === undefined || q > Math.max(20, junta * SUELTA)) p.apunta = lim(presa.d, 2.8 - medio, medio - 2.8) /* pegado al muro se le puede pasar */; else if (Math.abs(q) < 20 && junta < 20) p.apunta = presa.d > 0 ? -4 : 4; // tras un choque se aparta: si no, se quedarían empujándose
  p.atras = q < 0 ? p.atras + dt : 0; p.pausa -= dt; p.racha -= dt; if (presa.destruido > 0) p.caida = 1; if (c.destruido > 0 || presa.destruido > 0 || perdonado(presa) || q < 8) return null;
  for (const i of [0, 1]) if (p.suelta[i] && q < p.a[i] && q > 40 && c.huecos[p.suelta[i]]?.espera <= 0) { const h = p.suelta[i]; p.suelta[i] = null; return h; }
  if (p.racha > 0) return 'frontal';
  if (p.pausa <= 0 && q < 130 && Math.abs(c.d - presa.d) < 2.2) { p.racha = 0.8; p.pausa = 0.8 + (p.azar() < p.punteria ? 0.6 + p.azar() * 2 : 3 + p.azar() * 4); return 'frontal'; }
  return null;
}
// ¿Toca buscarle otro sitio? Se cruzaron hace un momento, la presa cambió y queda lejísimos, está atascado, o la presa acaba de reaparecer (si no, la embestiría recién salida)
export const otraPasada = (c, p, presa) => p.atras > PAUSA || c.avance - presa.avance > LEJOS + 80 || p.atasco > 2 || !!p.caida && !(presa.destruido > 0);
// Chocar de frente con él te para en seco, pero no te lanza marcha atrás
export function sinRebote(c) { const s = Math.sin(c.rumbo), k = Math.cos(c.rumbo), v = c.vx * s + c.vz * k; if (v < 0) { c.vx -= s * v; c.vz -= k * v; } }
// Las rampas las encuentra por el escalón: salta antes y cae encima
export function saltaJefe(c, t, gravedad) {
  if (c.enAire || c.vel < 5) return; for (const r of t.rampas) {
    const q = t.dif(c.s, r.s + r.largo); if (q <= 0 || q > 8 || Math.abs(c.d - r.d) > r.ancho / 2 + 1.4) continue;
    const s = q / c.vel; c.enAire = true; c.tAire = 0; c.vy = (r.alto + 0.4) / s + 17 * gravedad * s / 2; return;
  }
}
export const furioso = (c) => c.vida > 0 && c.vida < c.stats.vidaMax * 0.4;

// Solo paga si cae. La primera vez, entero; después, una parte
export function cobrarJefe(perfil, def, vencido) {
  if (!vencido) return { perfil, premio: 0 };
  const p = structuredClone(perfil), veces = p.jefes?.[def.id] || 0, premio = Math.round(def.premio * (veces ? REPETIDO : 1));
  p.jefes = { ...p.jefes, [def.id]: veces + 1 }; p.dinero += premio; return { perfil: p, premio };
}
