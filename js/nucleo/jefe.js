// jefe.js — El jefe final: cuál toca, cuándo aparece, dónde quiere estar y qué paga. Lógica pura.
export const STATS_JEFE = { largo: 6.8, ancho: 2.75, alto: 2.6, velMax: 82, acel: 17, freno: 30, agarre: 1.12, manejo: 1.0, masa: 3, nitroMax: 3, nitroEmpuje: 12, rolido: 1.6 };
const REPETIDO = 0.3, FASES = [[13, 22], [14, -18]]; // [segundos, metros por delante del jugador]: de cara deja trampas; detrás dispara

// En una copa, el suyo; en una carrera suelta, según la dificultad y la pista
export function jefePara(datos, { copa, dificultad, pista } = {}) {
  const J = datos.jefes, de = copa && J.find((j) => j.copa === copa); if (de) return de;
  return dificultad === 'facil' ? J[0] : dificultad === 'dificil' ? J.at(-1) : J[1 + Math.max(0, datos.pistas.findIndex((p) => p.id === pista)) % (J.length - 2)];
}
// Entre varios aparatos aguanta la mitad más por cada persona de más: si no, caería en segundos
export const vidaJefe = (def, gente = 1) => Math.round(def.vida * (1 + 0.5 * (gente - 1)));
// Última vuelta, pasada la recta de meta. avance: metros desde la salida
export const entraJefe = (avance, vueltas, largo) => avance > (vueltas - 1) * largo + Math.min(200, largo * 0.1);
// t: segundos desde que apareció
export function sitioJefe(t) { let q = t % FASES.reduce((a, f) => a + f[0], 0); for (const [s, m] of FASES) { if (q < s) return m; q -= s; } return FASES[0][1]; }
export const furioso = (c) => c.vida > 0 && c.vida < c.stats.vidaMax * 0.4;

// Solo paga si cae. La primera vez, entero; después, una parte
export function cobrarJefe(perfil, def, vencido) {
  if (!vencido) return { perfil, premio: 0 };
  const p = structuredClone(perfil), veces = p.jefes?.[def.id] || 0, premio = Math.round(def.premio * (veces ? REPETIDO : 1));
  p.jefes = { ...p.jefes, [def.id]: veces + 1 }; p.dinero += premio; return { perfil: p, premio };
}
