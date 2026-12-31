// retos.js — Retos escritos como datos (datos/retos.json). Lógica pura.
// Dos clases: `si: [[campo, operador, valor]…]` mira el resumen de una carrera; `cuenta` + `meta` mira lo acumulado en el perfil.
const OPERA = {
  '=': (a, b) => a === b,
  '<=': (a, b) => Number.isFinite(a) && a <= b,
  '>=': (a, b) => Number.isFinite(a) && a >= b,
  en: (a, b) => b.includes(a)
};
const CUENTAS = {
  coches: (p, datos) => Object.keys(p.coches).filter((id) => !datos.coches?.find((c) => c.id === id)?.torreta).length,
  armas: (p) => Object.values(p.armas).filter((n) => n > 1).length,
  pistas: (p) => Object.values(p.records).filter((r) => r.vuelta > 0).length,
  copas: (p) => Object.values(p.copas ?? {}).filter((n) => n === 1).length
};
const avance = (r, perfil, datos) => r.cuenta ? Math.min(CUENTAS[r.cuenta](perfil, datos) / r.meta, 1) : 0;

export const retos = (perfil, datos) => datos.retos.map((r) => {
  const hecho = !!perfil.retos?.[r.id];
  return { id: r.id, nombre: r.nombre, detalle: r.detalle, premio: r.premio, hecho, avance: hecho ? 1 : avance(r, perfil, datos) };
});

export function comprobarRetos(perfil, resumen, datos) {
  if (resumen.modo === 'prueba') return { perfil, nuevos: [] };
  const p = structuredClone(perfil); p.retos ||= {};
  const nuevos = datos.retos.filter((r) => !p.retos[r.id] &&
    (r.cuenta ? avance(r, p, datos) >= 1 : r.si.every(([campo, op, valor]) => OPERA[op](resumen[campo], valor))));
  for (const r of nuevos) { p.retos[r.id] = true; p.dinero += r.premio; }
  return { perfil: p, nuevos };
}
