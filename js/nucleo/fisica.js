// fisica.js — Conducción arcade a paso fijo. Sin three.js. Todo en metros, segundos y radianes.
import { lim, acercar, mezcla } from './util.js';

export const DT = 1 / 120;
export const RECARGA = 0.12; // segundos de nitro que entran por segundo a la velocidad punta
// Volante del jugador: a fondo en una décima; volver al centro o cambiar de lado, aún más rápido. A mucha velocidad entra más suave: un toque corrige, no da un volantazo
export const volante = (antes, quiere, dt, v = 0) => acercar(antes, quiere, dt * (Math.abs(quiere) < Math.abs(antes) || quiere * antes < 0 ? 22 : 13 - 7 * lim((v - 25) / 40, 0, 1)));
const BATALLA = 2.6, AGARRE_LAT = 24, AIRE_LAT = 14, AYUDA_CURVA = 0.4; // m/s² laterales con agarre 1 y durante un salto
// Cuanto más corre, más lo aprieta el aire contra el suelo: a partir de 70 km/h las curvas se agarran mejor
export const apoyo = (v) => 1 + 0.4 * lim((v - 20) / 45, 0, 1);

// Ayuda al giro. Con las manos quietas sigue la vía (`ayuda`: 0 nada, 1 entera; la pone la dificultad); si giras hacia la curva, suma siempre entera; si giras al otro lado, mandas tú.
// Si llega más rápido de lo que la curva aguanta, suelta gas y, si hace falta, toca el freno (c.alivio, 0..1).
export function guiar(c, t, clima, g, dt, ayuda = 1) {
  const e = c.entrada, v = Math.max(0, c.vel), g0 = Math.abs(g) > 0.08; c.alivio = 0;
  if (ayuda && !c.contramano) {
    const q = t.punto(c.s + 12 + v * 0.35, t.esquiva(c.s + 12, lim(c.d * 0.92, 2.6 - t.medio, t.medio - 2.6), 1.6, v * 0.8)); let a = Math.atan2(q.x - c.x, q.z - c.z) - c.rumbo; a = Math.atan2(Math.sin(a), Math.cos(a));
    // A mucha velocidad, un volantazo no cruza el coche: el giro afloja cuando el morro ya apunta de sobra hacia ese lado (con el freno de mano, no: ahí se quiere derrapar)
    if (v > 20 && !e.mano) { const p = t.punto(c.s + v * 0.35, 0); let h = c.rumbo - p.rumbo; h = -Math.atan2(Math.sin(h), Math.cos(h)) * Math.sign(g); const f = lim((v - 20) / 30, 0, 1); g *= 1 - f * lim((h - 0.06) / 0.14, 0, 1); }
    if (Math.abs(a) < 1.2) { const b = lim(-a * 2.2 + t.curvatura(c.s + v * 0.12) * v * v / (AGARRE_LAT * agarreEn(c, clima) * apoyo(v) * c.stats.manejo) * AYUDA_CURVA, -0.95, 0.95); g = lim(g + b * (b * g > 0 ? 1 : ayuda * Math.max(0, 1 - Math.abs(g) * 2) ** 2), -1, 1); }
    if (v > 20 && !e.mano && !c.enAire) {
      const ag = agarreEn(c, clima), cede = c.stats.freno * lim(ag, 0.35, 1.2) * 0.6; let sobra = 0;
      for (let m = 0; m < v * 1.1; m += 6) { const k = Math.abs(t.curvatura(c.s + m)); if (k > 1e-3) sobra = Math.max(sobra, v - Math.sqrt(AGARRE_LAT * ag * apoyo(v) * 0.95 / k + 2 * cede * m)); }
      c.alivio = lim(sobra / 5, 0, 1); e.acel *= 1 - c.alivio; e.freno = Math.max(e.freno, c.alivio * 0.7);
    }
  }
  // Quien conduce no se come el muro: si en 0,6 s va a tocarlo, el volante se abre solo un poco. No actúa con las manos quietas
  c.manos = g0 ? 0.8 : Math.max(0, (c.manos || 0) - dt);
  if (ayuda && c.manos > 0 && v > 12 && !e.mano && !c.enAire && !c.contramano) { const q = t.cercano(c.x + c.vx * 0.6, c.z + c.vz * 0.6, c.s), l = t.borde - 1.9, pasa = Math.abs(q.d) - l; if (pasa > 0) { const k = lim(pasa / 2.5, 0, 1), sg = Math.sign(q.d); g = lim(g * (g * sg > 0 ? 1 - k : 1) - sg * k * 0.55, -1, 1); } }
  // A mucha velocidad, el volante a fondo gira algo menos: se dosifica mejor. En las curvas que lo piden, gira entero
  const pide = ayuda && !e.mano && !c.contramano && v > 30 ? lim(Math.abs(t.curvatura(c.s + v * 0.3)) * v * v / (AGARRE_LAT * agarreEn(c, clima) * apoyo(v)) * 1.1, 0, 1) : 1;
  e.giro = volante(e.giro, g * (1 - 0.4 * (1 - pide) * lim((v - 30) / 40, 0, 1)), dt, v);
}

export function crearCoche(o) {
  return Object.assign({
    x: 0, y: 0, z: 0, rumbo: 0, vx: 0, vy: 0, vz: 0, s: 0, d: 0, vuelta: 0, avance: 0, vel: 0, enAire: false, tAire: 0, derrape: 0, choque: 0, roce: 0,
    velGiro: 0, cabeceo: 0, alabeo: 0, parche: 0, contramano: false,
    entrada: { acel: 0, freno: 0, giro: 0, mano: false, nitro: false },
    nitro: o.stats ? o.stats.nitroMax : 0, vida: o.stats ? o.stats.vidaMax : 1, aturdido: 0, resbala: 0, escudo: 0, destruido: 0,
    huecos: { frontal: null, techo: null, trasero: null },
  }, o);
}

export function colocar(c, t, s, d) {
  const p = t.punto(s, d);
  c.x = p.x; c.y = p.y; c.z = p.z; c.rumbo = p.rumbo; c.s = t.vuelta(s); c.d = d;
  c.vx = c.vy = c.vz = c.velGiro = 0; c.enAire = false; c.tAire = 0; c.sp = undefined; // recolocado: no ha cruzado nada
}

// Quien juega lleva el coche mejor sujeto que los rivales: algo más de agarre, y nunca menos de MINIMO aunque pise hielo o aceite. Así el volante siempre responde
const SUJETO = 1.08, MINIMO = 0.5;
// clima: { superficie, parche (agarre que queda dentro de un parche), gravedad, viento (m/s²), agua (0..1, suelo mojado por la tormenta), muro (cuánto frena rozarlo: 1 en Fácil) }
export function agarreEn(c, clima) {
  const S = c.stats.superficie, seco = S?.[clima.superficie] ?? 1, w = clima.agua || 0, sup = mezcla(seco, Math.min(seco, S?.mojado ?? 1), w), f = c.stats.flota ? 0.3 : 1; // el que flota apenas nota el suelo
  const ag = c.stats.agarre * mezcla(1, sup, f) * mezcla(1, mezcla(clima.parche, Math.min(clima.parche, 0.55), w), c.parche * f) * (c.resbala > 0 ? 0.28 : 1);
  return c.jugador ? Math.max(ag * SUJETO, c.resbala > 0 ? 0 : MINIMO) : ag;
}

export function vientoEn(s, tiempo, clima) {
  if (!clima.viento) return 0;
  return clima.viento * (0.35 + 0.65 * Math.sin(tiempo * 0.7 + s * 0.004)) * Math.sin(tiempo * 0.23 + 1.3);
}

export function pasoCoche(c, t, clima, dt, tiempo) {
  const st = c.stats, e = c.entrada;
  c.choque = 0; c.roce = 0;
  const parado = c.aturdido > 0 || c.destruido > 0;
  const acel = parado ? 0 : e.acel, freno = parado ? 0.15 : e.freno, giro = parado ? 0 : e.giro;

  c.parche = c.enAire ? 0 : t.parche(c.s, c.d);
  const ag = agarreEn(c, clima);
  let fx = Math.sin(c.rumbo), fz = Math.cos(c.rumbo);
  let vf = c.vx * fx + c.vz * fz, vl = -c.vx * fz + c.vz * fx; // vl > 0: se va a la derecha

  if (!c.enAire) {
    if (c.nitro <= 0) c.seco = true; else if (c.nitro > (e.nitro ? 1.5 : 0.15)) c.seco = false; // vacío, se apaga hasta soltar el botón o recargar segundo y medio: la recarga no lo mantiene encendido, ni da fogonazos a cada toque
    const sopla = e.nitro && !c.seco && !parado, tope = st.velMax * (sopla ? 1.2 : 1);
    if (sopla && acel > 0) { c.nitro = Math.max(0, c.nitro - dt); if (!c.nitro) c.seco = true; if (vf < tope) vf += st.nitroEmpuje * dt; c.usaNitro = true; } else c.usaNitro = false;
    // El motor empuja menos al acercarse al tope y según el agarre de la superficie
    const traccion = lim(0.45 + 0.55 * ag, 0.4, 1.15);
    if (acel > 0) { const u = lim(vf / tope, 0, 1); if (vf < tope) vf += st.acel * acel * traccion * (1 - u * u) * dt; }
    vf -= (0.35 + 0.00016 * vf * vf) * Math.sign(vf) * dt * (acel > 0 ? 0.4 : 3.2);
    if (vf > tope) vf = Math.max(tope, vf - 9 * dt);
    if (freno > 0) vf = vf > 0.5 ? Math.max(0, vf - st.freno * freno * lim(ag, 0.35, 1.2) * dt) : Math.max(-9, vf - 6 * freno * dt);
    if (e.mano && !parado) vf = acercar(vf, 0, 7 * dt);
    vf -= t.enS(t.pend, c.s) * (fx * t.enS(t.tx, c.s) + fz * t.enS(t.tz, c.s)) * 7 * dt;

    // Giro: a baja velocidad manda la dirección; a alta, el agarre
    const av = Math.abs(vf), lat = AGARRE_LAT * ag * apoyo(av), latMax = lat * (e.mano ? 1.55 : 1), avG = c.enMuro && (acel || freno) ? Math.max(av, 5) : av; // contra el muro gira aunque esté parado
    const wDir = avG / (BATALLA / Math.tan(0.52)), wAg = latMax / Math.max(av, 1);
    const w = -giro * Math.min(wDir, wAg) * st.manejo * Math.sign(vf || 1); // + rumbo = izquierda
    c.velGiro += (w - c.velGiro) * Math.min(1, dt * (12 + 12 * ag));
    c.rumbo += c.velGiro * dt;
    fx = Math.sin(c.rumbo); fz = Math.cos(c.rumbo);
    // La velocidad no gira con el morro: el neumático la va enderezando. Eso es el derrape.
    vf = c.vx * fx + c.vz * fz + (vf - (c.vx * Math.sin(c.rumbo - c.velGiro * dt) + c.vz * Math.cos(c.rumbo - c.velGiro * dt)));
    vl = -c.vx * fz + c.vz * fx;
    const sujeta = lat * (e.mano ? 0.42 : c.jugador ? 1.9 : 1.05) * dt; // cuánto tarda en dejar de irse de lado
    const antes = Math.abs(vl); vl = acercar(vl, 0, sujeta); vf += (antes - Math.abs(vl)) * 0.35 * Math.sign(vf || 1);
    vl += vientoEn(c.s, tiempo, clima) * dt;
    c.derrape = lim((Math.abs(vl) - 1.6) / 9, 0, 1) * lim(av / 12, 0, 1);
    if (c.derrape > 0.25) c.nitro = Math.min(st.nitroMax, c.nitro + dt * 0.32 * c.derrape);
    if (!c.usaNitro) c.nitro = Math.min(st.nitroMax, c.nitro + dt * RECARGA * lim(av / st.velMax, 0, 1)); // se carga conduciendo: parado, nada
  } else {
    c.velGiro *= 1 - 1.5 * dt; c.rumbo += (c.velGiro - giro * 0.5) * dt; c.derrape = 0; c.usaNitro = false;
    fx = Math.sin(c.rumbo); fz = Math.cos(c.rumbo); vf = c.vx * fx + c.vz * fz; vl = acercar(-c.vx * fz + c.vz * fx, 0, AIRE_LAT * dt); // en el aire también se corrige, a medias: hay saltos que caen en curva
  }
  c.vx = fx * vf - fz * vl; c.vz = fz * vf + fx * vl;
  c.x += c.vx * dt; c.z += c.vz * dt;

  // Situación en la pista y muros
  const antesS = c.s, q = t.cercano(c.x, c.z, c.s);
  // Lo que ocupa hacia el muro depende de cómo esté girado: de morro, su largo; de lado, su ancho
  const ru = c.rumbo - Math.atan2(t.enS(t.tx, q.s), t.enS(t.tz, q.s)), ocupa = (Math.abs(Math.cos(ru)) * (st.ancho || 2) + Math.abs(Math.sin(ru)) * (st.largo || 4.4)) / 2 / t.ancha(q.s), lado = t.borde - ocupa, I = t.isla(q.s), dI = I && q.d - I.d;
  const enIsla = I && Math.abs(dI) < I.w + ocupa; c.enMuro = Math.abs(q.d) > lado - 0.05 || enIsla;
  if (Math.abs(q.d) > lado || enIsla) {
    const sg = enIsla ? -(Math.sign(dI) || 1) : Math.sign(q.d), dm = enIsla ? I.d - sg * (I.w + ocupa) : sg * lado, p = t.punto(q.s, dm), // sg: hacia dónde queda la pared
      rx = -p.tz * sg, rz = p.tx * sg, vn = c.vx * rx + c.vz * rz;
    c.x = p.x; c.z = p.z; q.d = dm;
    if (vn > 0) {
      c.vx -= rx * vn * 1.25; c.vz -= rz * vn * 1.25;
      const mu = clima.muro || 1, roz = Math.max(1 - 0.07 * mu, 1 - vn * 0.012 * mu); if (vn > 1.5) { c.vx *= roz; c.vz *= roz; }
      c.vx *= 1 - 0.35 * mu * dt; c.vz *= 1 - 0.35 * mu * dt;
      c.choque = vn; c.roce = Math.min(1, Math.abs(c.vel) / 30);
      // El muro endereza el morro para no quedarse clavado
      let g = p.rumbo - c.rumbo; g = Math.atan2(Math.sin(g), Math.cos(g)); if (Math.abs(g) > 1.9) g -= Math.sign(g) * Math.PI; // casi de espaldas: hacia el otro lado
      if (c.velGiro * g < 0) c.velGiro = 0; // girar contra el muro no lo clava: resbala a lo largo
      c.rumbo += g * Math.min(1, (2.5 + vn * 0.25) * dt * 4);
    }
  }
  c.s = q.s; c.d = q.d;
  if (antesS > t.largo * 0.75 && c.s < t.largo * 0.25) c.vuelta++; else if (antesS < t.largo * 0.25 && c.s > t.largo * 0.75) c.vuelta--;
  c.avance = c.vuelta * t.largo + c.s;

  // Suelo, saltos y caída
  const suelo = t.altura(c.s, c.d), g = 17 * clima.gravedad;
  if (c.enAire) {
    c.vy -= g * dt; c.y += c.vy * dt; c.tAire += dt;
    if (c.y <= suelo) { c.caida = -c.vy; c.y = suelo; c.enAire = false; c.vy = 0; c.saltoS = c.tAire; c.tAire = 0; }
  } else {
    const sube = (suelo - c.y) / dt;
    if (sube < c.vy - g * dt - 1.2 && Math.abs(vf) > 9) { c.enAire = true; c.tAire = 0; c.y += c.vy * dt; }
    else { c.vy = lim(sube, -40, 14); c.y = suelo; }
  }
  c.vel = c.vx * fx + c.vz * fz;
  const rel = Math.cos(c.rumbo - Math.atan2(t.enS(t.tx, c.s), t.enS(t.tz, c.s)));
  c.contramano = rel < -0.3 && c.vel > 3;
}

// Choque entre dos coches como rectángulos con su largo y ancho reales (ejes separadores); devuelve la fuerza del golpe.
// Se separan por el lado en que menos se pisan: un roce de esquina resbala de costado en vez de frenar en seco.
const MEDIDA = { largo: 4.4, ancho: 2, alto: 1.3 }, SEPARA = 0.3; // metros que se corrigen como mucho en un paso
export function chocar(a, b) {
  const A = a.medidas || (a.stats.largo ? a.stats : MEDIDA), B = b.medidas || (b.stats.largo ? b.stats : MEDIDA), dy = a.y - b.y;
  if (dy > B.alto * 0.85 || -dy > A.alto * 0.85) return 0;
  const sa = Math.sin(a.rumbo), ca = Math.cos(a.rumbo), sb = Math.sin(b.rumbo), cb = Math.cos(b.rumbo), dx = b.x - a.x, dz = b.z - a.z;
  const pa = Math.abs(sa * sb + ca * cb), cr = Math.abs(sa * cb - ca * sb), la = A.largo / 2, wa = A.ancho / 2, lb = B.largo / 2, wb = B.ancho / 2;
  let h = Infinity, nx = 0, nz = 0;
  for (let i = 0; i < 4; i++) { // morro y costado de cada uno
    const ux = i === 0 ? sa : i === 1 ? ca : i === 2 ? sb : cb, uz = i === 0 ? ca : i === 1 ? -sa : i === 2 ? cb : -sb;
    const mide = i === 0 ? la + lb * pa + wb * cr : i === 1 ? wa + lb * cr + wb * pa : i === 2 ? lb + la * pa + wa * cr : wb + la * cr + wa * pa;
    const p = dx * ux + dz * uz, pisa = mide - Math.abs(p);
    if (pisa <= 0) return 0;
    if (pisa < h) { h = pisa; const sg = p < 0 ? -1 : 1; nx = ux * sg; nz = uz * sg; }
  }
  h = Math.min(h, SEPARA);
  const ma = a.stats.masa, mb = b.stats.masa, k = mb / (ma + mb);
  a.x -= nx * h * k; a.z -= nz * h * k; b.x += nx * h * (1 - k); b.z += nz * h * (1 - k);
  const v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (v <= 0) return 0;
  const im = v * 1.3; a.vx -= nx * im * k; a.vz -= nz * im * k; b.vx += nx * im * (1 - k); b.vz += nz * im * (1 - k);
  return v;
}
