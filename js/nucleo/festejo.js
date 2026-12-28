// festejo.js — El derrape del ganador tras la meta: entra de lado frenando y acaba dando vueltas sobre el morro. Sin three.js.
import { lim, acercar, suave } from './util.js';

export const DURA = 6.6, CORTE = 2.1; // segundos: de la escena entera y del cambio de cámara, cuando sale el WIN
const FRENA = 2.3, CURVA = 1.6, LADO = 1.15, GIROS = 4 * Math.PI, GIRA = [1.3, 4.7];

export function crearFestejo(c, t) {
  const eje = c.stats.largo * 0.3, q = t.cercano(c.x + Math.sin(c.rumbo) * eje, c.z + Math.cos(c.rumbo) * eje, c.s), v0 = lim(c.vel, 25, 60);
  const a = c.rumbo - t.punto(q.s).rumbo, sg = q.d > 0 ? -1 : 1; // la cola sale hacia el centro, no contra el muro
  const sFin = q.s + v0 * FRENA / (CURVA + 1);
  return { t: 0, eje, s: q.s, d: q.d, v0, sg, a0: Math.atan2(Math.sin(a), Math.cos(a)), sFin, rumboFin: t.punto(sFin).rumbo + sg * LADO };
}

export function pasoFestejo(c, t, f, dt) {
  const u = f.t += dt, L = c.stats.largo / 2, W = c.stats.ancho / 2;
  f.s += f.v0 * (1 - lim(u / FRENA, 0, 1)) ** CURVA * dt; f.d = acercar(f.d, 0, 4 * dt * suave(0, 0.5, u) * (u < FRENA ? 1 : 0));
  const a = f.a0 * (1 - suave(0, 0.4, u)) + f.sg * (LADO * suave(0, 1, u) + GIROS * suave(...GIRA, u)), sn = Math.sin(a), cs = Math.cos(a);
  // Lo que asoma a cada lado del morro, para que ninguna esquina toque el muro
  const m = Math.max((L - f.eje) * -sn, (L + f.eje) * sn) + W * Math.abs(cs), n = Math.min((L - f.eje) * -sn, (L + f.eje) * sn) - W * Math.abs(cs), b = t.borde - 0.15;
  const p = t.punto(f.s, lim(f.d, -b - n, b - m)), rumbo = p.rumbo + a, x = p.x - Math.sin(rumbo) * f.eje, z = p.z - Math.cos(rumbo) * f.eje, g = rumbo - c.rumbo;
  c.vx = (x - c.x) / dt; c.vz = (z - c.z) / dt; c.velGiro = Math.atan2(Math.sin(g), Math.cos(g)) / dt; c.x = x; c.z = z; c.rumbo = rumbo;
  const q = t.cercano(x, z, c.s), fx = Math.sin(rumbo), fz = Math.cos(rumbo); c.s = q.s; c.d = q.d; c.y = t.altura(q.s, q.d); c.vy = 0; c.enAire = false;
  c.vel = c.vx * fx + c.vz * fz; c.derrape = lim(Math.abs(-c.vx * fz + c.vz * fx) / 4, 0, 1);
  const gira = u < GIRA[1] - 0.4; Object.assign(c.entrada, { acel: gira ? 1 : 0, freno: gira ? 0 : 1, giro: gira ? f.sg : 0, mano: false, nitro: false }); c.usaNitro = false;
}
