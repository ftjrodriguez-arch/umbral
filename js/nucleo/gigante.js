// gigante.js — El coloso de la muralla: sus dos puños caen uno detrás de otro sobre la calzada, cada uno en su franja. Lógica pura.
// Todo sale del tiempo de carrera (T), así que por wifi se ve igual en todos los teléfonos; el daño a los brazos lo decide quien dispara (armas.js).
// El desfase hace que a fondo casi nunca se pasen las dos franjas: hay que parar, cruzar una y, si hace falta, esperar antes de la otra.
// Números en datos/pistas.json › gigante: f (parte de la vuelta), periodo de cada brazo, desfase del segundo, separación y largo de las franjas (m),
// fases (aviso, cae, abajo, sube), alto del puño (m), daño y vida de cada brazo.
import { lim } from './util.js';

export const BAJO = 3.2; // con el puño a menos de esto no se pasa
const medioLargo = (c) => ((c.medidas || c.stats)?.largo || 4.44) / 2;

export function crearGigante(def, t) {
  const s = def.f * t.largo, P = def.periodo, reposo = P - def.aviso - def.cae - def.abajo - def.sube, H = def.alto, ev = [], Q = {};
  let antes = null; // el instante anterior de verdad: por wifi el reloj salta un cuadro entero entre pasos, o se repite
  const brazos = [0, 1].map((i) => ({
    id: 'brazo' + i, gigante: true, i, nombre: '', s: t.vuelta(s + (i - 0.5) * def.separacion), d: i ? 4 : -4, h: H, x: 0, y: 0, z: 0, vx: 0, vz: 0, vel: 0, vida: def.vida, escudo: 0, destruido: 0, roto: false, pct: -1,
    enAire: true, // así no pisa minas ni aceite
    stats: { vidaMax: def.vida, masa: 99, largo: def.largo, ancho: 7, alto: 5 },
  }));
  // Fase y altura del puño del brazo i en el instante T; el segundo va `desfase` segundos detrás
  function estado(i, T) {
    let u = ((Math.max(T, 0) - i * def.desfase) % P + P) % P;
    if (u < reposo) return { fase: 'arriba', h: H, k: u / reposo }; u -= reposo;
    if (u < def.aviso) { const k = u / def.aviso; return { fase: 'aviso', h: H + 2 * Math.min(1, k * 2), k }; } u -= def.aviso;
    if (u < def.cae) { const k = u / def.cae; return { fase: 'cae', h: (H + 2) * (1 - k * k), k }; } u -= def.cae;
    if (u < def.abajo) return { fase: 'abajo', h: 0, k: u / def.abajo }; u -= def.abajo;
    const k = u / def.sube; return { fase: 'sube', h: H * k, k };
  }
  const vivos = () => brazos.filter((b) => !b.roto);
  // ¿Se puede pasar la franja del brazo b todo el rato entre T0 y T1?
  function libre(b, T0, T1) { for (let T = T0; !b.roto && T <= T1; T += 0.08) if (estado(b.i, T).h < BAJO) return false; return true; }
  const alcance = (c) => def.largo / 2 + medioLargo(c);
  // Cuántas veces ha pasado ya el brazo i por el segundo `u` de su ciclo: comparar dos instantes dice si ocurrió entre ellos, sea cual sea el salto
  const veces = (i, u, T) => Math.floor((T - i * def.desfase - u) / P);
  return {
    def, s, brazos, eventos: ev, estado, vivos, libre,
    // Velocidad máxima a la que debe ir un rival para pararse ante la franja a la que no le da tiempo a cruzar (Infinity: adelante)
    tope(c, T) {
      let max = Infinity; const a = alcance(c), v = Math.max(c.vel, 0), ac = v < 30 ? c.stats.acel * 0.45 : 0, en = (x) => ac ? (Math.sqrt(v * v + 2 * ac * x) - v) / ac : x / v;
      for (const b of brazos) {
        const D = t.dif(b.s, c.s) - a; if (b.roto || D < -0.4 || D > 200) continue;
        if (!libre(b, T + en(Math.max(D, 0)) - 0.15, T + en(D + 2 * a) + 0.35)) max = Math.min(max, Math.sqrt(2 * c.stats.freno * 0.35 * Math.max(D - 2.5, 0)));
      }
      return max;
    },
    // Un paso: coches = los que se mueven en este aparato
    paso(T, dt, coches) {
      const T0 = antes ?? T; antes = T;
      for (const b of brazos) {
        const e = estado(b.i, T), paso = (u) => dt > 0 && T > 0 && veces(b.i, u, T) > veces(b.i, u, T0);
        if (b.vida <= 0 && !b.roto) { b.roto = true; ev.push({ tipo: 'roto', i: b.i }); if (brazos.every((q) => q.roto)) ev.push({ tipo: 'libre' }); }
        const pct = Math.max(0, Math.ceil(100 * b.vida / def.vida)); if (pct !== b.pct) { b.pct = pct; b.nombre = `Brazo ${b.i ? 'derecho' : 'izquierdo'} · ${pct} %`; }
        b.h = e.h; t.punto(b.s, b.d, Q); b.x = Q.x; b.z = Q.z; b.y = Q.y + Math.max(e.h, 0);
        if (b.roto) continue;
        if (paso(reposo)) ev.push({ tipo: 'aviso', i: b.i });
        const golpe = paso(reposo + def.aviso + def.cae), muro = e.fase !== 'cae' && e.h < BAJO; // cayendo todavía no es muro: es el golpe
        if (golpe) ev.push({ tipo: 'golpe', i: b.i });
        const marca = 'puno' + b.i;
        for (const c of coches) {
          if (c.ajeno || c.destruido > 0) continue;
          const q = t.dif(c.s, b.s), a = alcance(c);
          if (!(muro || golpe) || Math.abs(q) >= a) { c[marca] = 0; continue; }
          if (c.y - t.altura(c.s, c.d) > BAJO + 1) continue;
          if (golpe && !(c.escudo > 0)) { // le cae encima: daño fuerte (nunca remata), frenado y por los aires
            c.vida = Math.max(1, c.vida - def.dano); c.vx *= 0.2; c.vz *= 0.2; c.aturdido = Math.max(c.aturdido || 0, 0.8); c.vy = 7; c.y += 0.1; c.enAire = true; c.tAire = 0; ev.push({ tipo: 'dado', c });
          }
          // El puño es un muro: se sale por donde se venía; a quien ya había pasado el centro se le deja salir por delante
          c[marca] ||= q > 1 ? 1 : -1; const s1 = t.vuelta(b.s + c[marca] * a); t.punto(s1, c.d, Q);
          const va = c.vx * Q.tx + c.vz * Q.tz; if (va * c[marca] < 0) { if (Math.abs(va) > 12 && !golpe && !(c.escudo > 0)) { c.vida = Math.max(1, c.vida - def.dano * 0.3); ev.push({ tipo: 'dado', c }); } c.vx -= Q.tx * va; c.vz -= Q.tz * va; }
          c.x = Q.x; c.z = Q.z; c.s = s1;
        }
      }
    },
    // El tráfico va sin física: espera antes de la zona
    trafico(l, T) {
      for (const c of l) for (const b of brazos) { const D = t.dif(b.s, c.s) * c.sentido - def.largo / 2 - 3; if (D > 0 && D < 60 && !libre(b, T + D / c.crucero - 0.2, T + (D + def.largo + 8) / c.crucero + 0.2)) c.vel = Math.min(c.vel, D * 0.8); }
    },
    // Daño que llega de otro teléfono
    dano(i, v) { const b = brazos[i]; if (b && !b.roto && Number.isFinite(v)) b.vida = Math.max(0, b.vida - lim(v, 0, def.vida)); },
  };
}
