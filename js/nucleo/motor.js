// motor.js — Caja de cambios y revoluciones de cada vehículo. Solo para oírlo y para el cuentavueltas: no cambia lo que corre.
// Los tipos de motor, en datos/motores.json; las marchas de cada vehículo, en datos/coches.json: parte de la velocidad punta a la que cada una llega al corte.
import { lim } from './util.js';

const SUBE = 0.97, SUELTO = 0.55, A_FONDO = 0.7, FRENANDO = 0.82, ESPERA = 0.2; // vueltas (0..1 del corte) a las que cambia, y segundos entre dos cambios

export function crearCaja(motor, marchas) {
  const minimo = motor.ralenti / motor.corte, q = { marcha: 1, rpm: minimo, carga: 0, corta: 0, golpe: 0, soplo: 0, presion: 0, cambio: '' }; let espera = 0;
  // c: { vel, velMax, acel, freno, aire, salida (en la parrilla, con el coche sujeto) }. cambio: 'sube', 'baja' o ''. soplo: descarga del turbo al soltar, 0..1, solo en ese paso
  q.paso = (c, dt) => {
    const v = Math.abs(c.vel), en = (m) => v / (c.velMax * marchas[m - 1]); q.cambio = ''; q.soplo = 0; espera -= dt; q.corta = Math.max(0, q.corta - dt); q.golpe = Math.max(0, q.golpe - dt);
    if (!c.aire && !c.salida && espera <= 0) {
      if (q.marcha < marchas.length && en(q.marcha) > SUBE) { q.marcha++; q.cambio = 'sube'; q.corta = motor.cambio; espera = motor.cambio + ESPERA; }
      else if (q.marcha > 1 && en(q.marcha - 1) < (c.freno > 0.1 ? FRENANDO : c.acel > 0.5 ? A_FONDO : SUELTO)) { q.marcha--; q.cambio = 'baja'; q.golpe = 0.16; espera = 0.16; }
    }
    const patina = minimo + (c.salida ? 0.55 : 0.3) * c.acel * (motor.ralenti ? 1 : 0), obj = c.aire && c.acel > 0.1 ? 0.99 : c.salida ? patina : Math.max(en(q.marcha), q.marcha === 1 ? patina : minimo); // en parado y al arrancar patina el embrague
    q.rpm += (lim(obj, 0, 1) + (q.golpe > 0 ? 0.06 : 0) - q.rpm) * Math.min(1, dt * (c.salida ? 7 : 26)); q.rpm = lim(q.rpm, 0, 1);
    const antes = q.carga; q.carga = q.corta > 0 ? 0 : q.golpe > 0 ? Math.max(0.55, c.acel) : c.acel;
    if (motor.turbo) { if (q.presion > 0.45 && antes > 0.4 && q.carga < 0.1) { q.soplo = q.presion; q.presion *= 0.25; } q.presion += (q.carga * lim(q.rpm * 1.5 - 0.3, 0, 1) - q.presion) * Math.min(1, dt * (q.carga > 0.1 ? 3 : 9)); }
    return q;
  };
  return q;
}
