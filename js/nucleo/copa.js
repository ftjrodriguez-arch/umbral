// copa.js — Campeonatos. Lógica pura: ninguna función modifica el perfil recibido. `datos.copas` = datos/copas.json.
export const PUNTOS_COPA = [10, 7, 5, 3, 2, 1];
const REPETIR = 0.1; // fracción del premio al repetir: que rehacer la copa fácil no sea una mina

const buscar = (id, datos) => datos.copas.find((c) => c.id === id);
// Una copa a medias que ya no encaja con los datos se trata como inexistente
const enCurso = (perfil, datos) => {
  const def = perfil.copa && buscar(perfil.copa.id, datos);
  return def && perfil.copa.ronda < def.pistas.length ? def : null;
};

// jefe: si el jugador lo quiere en la última carrera. Sin definir, se le pregunta antes de esa carrera
export function empezarCopa(perfil, copaId, datos, jefe) {
  const c = buscar(copaId, datos);
  if (!c) return { ok: false, motivo: 'Esa copa no existe' };
  if (enCurso(perfil, datos)) return { ok: false, motivo: 'Ya tienes una copa a medias' };
  if (c.pide && !(perfil.copas?.[c.pide] <= 3)) return { ok: false, motivo: `Antes queda entre los 3 primeros en ${buscar(c.pide, datos)?.nombre ?? c.pide}` };
  const p = structuredClone(perfil); p.copa = { id: c.id, ronda: 0, puntos: {} }; if (jefe !== undefined) p.copa.jefe = jefe;
  return { ok: true, perfil: p };
}

// `ronda` es para enseñar (empieza en 1); la del perfil cuenta las ya corridas
export function carreraDeCopa(perfil, datos) {
  const c = enCurso(perfil, datos);
  if (!c) return null;
  const ronda = perfil.copa.ronda;
  return { copa: c, ronda: ronda + 1, rondas: c.pistas.length,
    cfg: { modo: 'copa', pista: c.pistas[ronda], vueltas: c.vueltas, rivales: c.rivales, dificultad: c.dificultad, cruce: true, jefe: !!perfil.copa.jefe && ronda === c.pistas.length - 1 } };
}

// Desempate: puntos, más primeros puestos (luego segundos…) y, si aún empatan, quién quedó delante en la última carrera
function comparar(a, b) {
  if (a.puntos !== b.puntos) return b.puntos - a.puntos;
  for (let n = 1; n <= PUNTOS_COPA.length; n++) {
    const d = b.puestos.filter((x) => x === n).length - a.puestos.filter((x) => x === n).length;
    if (d) return d;
  }
  return (a.puestos.at(-1) ?? 0) - (b.puestos.at(-1) ?? 0);
}
const clasificar = (puntos) => Object.entries(puntos).map(([id, v]) => ({ id, ...v })).sort(comparar);
// en la tabla, `puntos` son los de la última carrera y `suma` el total
const fila = (hoy) => ({ id, nombre, jugador, puntos }) => ({ id, nombre, jugador, puntos: hoy[id] ?? 0, suma: puntos });

export const tablaDeCopa = (perfil) => clasificar(perfil.copa?.puntos ?? {}).map(fila({}));

// `orden`: los corredores por orden de llegada
export function anotarCopa(perfil, orden, datos) {
  const c = enCurso(perfil, datos);
  if (!c) return { perfil, tabla: [], fin: null };
  const p = structuredClone(perfil), hoy = {};
  orden.forEach((o, i) => {
    const v = p.copa.puntos[o.id] ||= { nombre: o.nombre, jugador: !!o.jugador, puntos: 0, puestos: [] };
    hoy[o.id] = PUNTOS_COPA[i] ?? 0; v.puntos += hoy[o.id]; v.puestos.push(i + 1);
  });
  const clasif = clasificar(p.copa.puntos), tabla = clasif.map(fila(hoy));
  if (++p.copa.ronda < c.pistas.length) return { perfil: p, tabla, fin: null };

  const puesto = clasif.findIndex((x) => x.jugador) + 1, antes = p.copas[c.id] ?? Infinity;
  const vale = (n) => c.premios[n - 1] ?? 0;
  // se paga la diferencia al mejorar de puesto; al repetirlo, solo una parte
  const premio = puesto ? Math.max(vale(puesto) - vale(antes), Math.round(vale(puesto) * REPETIR)) : 0;
  const primera = puesto > 0 && puesto <= 3 && !(antes <= 3);
  if (puesto) p.copas[c.id] = Math.min(antes, puesto);
  p.dinero += premio; p.copa = null;
  return { perfil: p, tabla, fin: { puesto, premio, primera } };
}

export function conJefe(perfil, si) { const p = structuredClone(perfil); if (p.copa) p.copa.jefe = si; return p; }

export function abandonarCopa(perfil) {
  const p = structuredClone(perfil); p.copa = null; return p;
}
