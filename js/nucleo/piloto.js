// piloto.js — Rivales y tráfico. El rival usa la misma física que el jugador: solo decide volante, pedales y armas.
import { perdonado } from './vidas.js';
import { lim, acercar, suave } from './util.js';
import { agarreEn } from './fisica.js';

// mejoras: nivel de las piezas de los rivales; ritmo: parte del límite que se atreven a usar; goma: cuánto aflojan delante y aprietan detrás
// ayuda: cuánto sigue la vía el coche del jugador con las manos quietas; muro: cuánto frena rozarlo. En Fácil se gana casi solo; en las demás hay que girar
export const DIFICULTAD = { facil: { ayuda: 1, muro: 1, mejoras: 0, ritmo: 0.80, punteria: 0.35, goma: 0.10 }, normal: { ayuda: 0.6, muro: 1.5, mejoras: 2, ritmo: 0.86, punteria: 0.5, goma: 0.10 }, dificil: { ayuda: 0.6, muro: 2, mejoras: 3, ritmo: 1.115, punteria: 0.75, goma: 0.21 } };

export function crearPiloto(nivel, azar, i) {
  return { ...DIFICULTAD[nivel], ritmoPropio: 1 - i * 0.012 + (azar() - 0.5) * 0.02, carril: (azar() - 0.5) * 6, cambio: 2 + azar() * 4, espera: 4 + azar() * 6, atasco: 0, azar };
}

export function pensar(c, p, t, clima, coches, jugador, dt) {
  const k = c.sentido || 1, e = c.entrada, // k: −1 si va contra la carrera
    v = Math.max(c.vel, 5), lado = t.medio - 1.6;
  // Trazada: por dentro de la curva que viene, más un carril propio que cambia de vez en cuando
  if ((p.cambio -= dt) < 0) { p.cambio = 3 + p.azar() * 5; p.carril = (p.azar() - 0.5) * 6; }
  const mira = 9 + v * 0.42, k1 = t.curvatura(c.s + k * mira * 1.4);
  let d = lim(k1 * 380, -1, 1) * lado * 0.6 + p.carril * 0.5;
  if (p.apunta !== undefined) d = p.apunta; // el jefe se pone en la línea de su presa y no la esquiva
  // Esquivar a quien va delante y más lento, o viene de frente
  for (const o of coches) {
    if (o === c || p.apunta !== undefined && !o.trafico) continue;
    const ds = t.dif(o.s, c.s) * k, rel = c.vel - k * (o.sentido === -1 ? -Math.abs(o.vel) : o.vel);
    if (ds > 0 && ds < 10 + rel * 1.5 && rel > -2 && Math.abs(o.d - (p.apunta === undefined ? c.d : d)) < 2.8) { d = o.d + (o.d > 0 ? -3.6 : 3.6); if (ds < 9 && rel > 3) e.freno = 0.5; }
  }
  d = k > 0 ? t.esquiva(c.s, lim(d, -lado, lado), 1.9, 12 + v) : t.esquiva(c.s - 12 - v, lim(d, -lado, lado), 1.9, 12 + v); // la isleta, por el lado en que ya va
  const q = t.punto(c.s + k * mira, d), a = Math.atan2(q.x - c.x, q.z - c.z); let g = a - c.rumbo; g = Math.atan2(Math.sin(g), Math.cos(g));
  const des = -g * 3.4; e.giro = acercar(e.giro, lim(des, -1, 1), dt * 7);

  // Velocidad: la que aguanta el agarre en la peor curva que alcanza a frenar
  const ag = agarreEn(c, clima); let vMax = 999;
  for (let m = 0; m < 10 + v * 2.1; m += 8) {
    const q = Math.abs(t.curvatura(c.s + k * m)); if (q < 1e-4) continue;
    const vc = Math.sqrt(24 * lim(ag, 0.3, 1.6) * 0.86 / q); vMax = Math.min(vMax, Math.sqrt(vc * vc + 2 * c.stats.freno * lim(ag, 0.35, 1.2) * 0.62 * m));
  }
  const dif = jugador ? (jugador.avance - c.avance) / 160 : 0; // el que va atrás aprieta; el que va delante afloja
  vMax *= p.ritmo * p.ritmoPropio * (1 + lim(dif, -1, 1) * p.goma);
  const tope = c.stats.velMax * p.ritmo * p.ritmoPropio * (1 + lim(dif, -1, 1) * p.goma);
  const obj = Math.min(vMax, tope, p.tope ?? Infinity, p.frena ?? Infinity); // p.frena: espera su hueco ante el gigante // p.tope: el jefe, a la velocidad que da tiempo a dispararle
  e.acel = c.vel < obj ? 1 : 0; e.freno = c.vel > obj + 2 ? lim((c.vel - obj) / 8, 0.2, 1) : 0; e.mano = false;
  if (p.frena < Infinity && c.vel > obj && c.vel > 1) { e.acel = 0; e.freno = lim((c.vel - obj) / 4, 0.25, 1); } // parado no pisa el freno: daría marcha atrás
  e.nitro = c.nitro > 0.8 && obj > c.stats.velMax * 0.9 && dif > -0.3 && Math.abs(k1) < 0.004;
  // Si se queda clavado, pide volver a la pista
  p.atasco = Math.abs(c.vel) < 3 && c.aturdido <= 0 && c.destruido <= 0 && !(p.frena < 12) ? p.atasco + dt : 0;

  // Armas: dispara cuando tiene a alguien donde le sirve
  p.espera -= dt; let usa = null;
  if ((p.rafaga = (p.rafaga || 0) - dt) > 0) return 'frontal'; // las armas de ráfaga necesitan el gatillo apretado
  if (p.espera <= 0 && c.destruido <= 0) {
    for (const o of coches) {
      if (o === c || o.trafico || o.destruido > 0 || perdonado(o)) continue;
      const ds = t.dif(o.s, c.s), dd = Math.abs(o.d - c.d);
      if (c.huecos.frontal && ds > 4 && ds < 45 && dd < 2.2) usa = 'frontal';
      else if (c.huecos.techo && Math.abs(ds) < 90 && ds > -12 && dd < 7) usa = 'techo';
      else if (c.huecos.trasero && ds < -5 && ds > -30 && dd < 3) usa = 'trasero';
      if (usa) break;
    }
    if (usa) p.espera = p.azar() < p.punteria ? 0.6 + p.azar() * 2 : 3 + p.azar() * 4; if (usa === 'frontal') { p.rafaga = 0.8; p.espera += 0.8; }
  }
  return usa;
}

// Tráfico: va por su carril sin física; si lo golpean, sale despedido y vuelve al carril
export const TRAFICO = { turismo: ['#d9d2c0', '#7a2f28', '#35506b', '#8c8f94', '#c2a24a'], furgoneta: ['#e6e2d8', '#4c6b5a', '#c56a35'], camion: ['#b9bdc2', '#3f5f8a', '#a8452f'] };
// Medidas de la carrocería en metros, tomadas de los GLB: con ellas choca nucleo/fisica.js (las de los coches del garaje van en datos/coches.json)
const MEDIDAS = { turismo: { largo: 4.45, ancho: 1.88, alto: 1.41 }, furgoneta: { largo: 5.14, ancho: 2.22, alto: 2.26 }, camion: { largo: 7.61, ancho: 2.74, alto: 3.12 } };
export const modeloTrafico = (az) => { const m = ['turismo', 'turismo', 'turismo', 'furgoneta', 'camion'][Math.floor(az() * 5)], c = TRAFICO[m]; return { modelo: m, color: c[Math.floor(az() * c.length)], largo: m === 'camion' ? 2.6 : 1.4, medidas: MEDIDAS[m] }; };

// `otros` (opcional): el resto del tráfico, para no meterse dentro del que va delante
export function pasoTrafico(c, t, dt, otros) {
  let p;
  if (c.golpe > 0) {
    c.golpe -= dt; c.x += c.vx * dt; c.z += c.vz * dt; c.vx *= 1 - 1.4 * dt; c.vz *= 1 - 1.4 * dt; c.rumbo += (c.velGiro || 0) * dt;
    const q = t.cercano(c.x, c.z, c.s); c.s = q.s; c.d = lim(q.d, -t.medio + 0.6, t.medio - 0.6);
    p = t.punto(c.s, c.d); if (c.golpe <= 0) c.vel = 2;
  } else {
    let obj = c.crucero;
    if (otros) for (const o of otros) {
      if (o === c || o.sentido !== c.sentido || Math.abs(o.d - c.d) > 2.6) continue;
      const q = t.dif(o.s, c.s) * c.sentido; if (q > 0 && q < 16) obj = Math.min(obj, o.golpe > 0 ? 0 : o.vel * (q < 11 ? 0.8 : 1));
    }
    c.vel = acercar(c.vel, obj, 7 * dt); c.s = t.vuelta(c.s + c.vel * c.sentido * dt); c.d = acercar(c.d, t.esquiva(c.s, c.carril, 1.8, 60), 2.2 * dt);
    p = t.punto(c.s, c.d); c.rumbo = p.rumbo + (c.sentido < 0 ? Math.PI : 0);
    c.vx = p.tx * c.vel * c.sentido; c.vz = p.tz * c.vel * c.sentido; c.avance = c.s;
  }
  c.x = p.x; c.z = p.z;
  // Rampas: quien va a favor sube y cae por el borde; quien viene de frente salta antes de llegar al escalón
  const salta = c.sentido < 0 ? saltoContra(c, t) : 0, suelo = p.y + salta;
  if (!dt) { c.y = suelo; c.vy = 0; c.enAire = false; return; }
  const sube = (suelo - c.y) / dt;
  if (salta || sube >= c.vy - 17 * dt - 1.2) { c.vy = lim(sube, -8, 8); c.y = suelo; c.enAire = salta > 0; }
  else { c.vy -= 17 * dt; c.y = Math.max(suelo, c.y + c.vy * dt); c.enAire = c.y > suelo; }
}
const IMPULSO = 14; // metros antes del escalón en los que se eleva
function saltoContra(c, t) {
  for (const r of t.rampas) { const q = t.dif(c.s, r.s + r.largo); if (q > 0 && q < IMPULSO && Math.abs(c.d - r.d) <= r.ancho / 2) return r.alto * suave(IMPULSO, 0, q); }
  return 0;
}
