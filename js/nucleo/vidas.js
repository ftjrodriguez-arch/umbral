// vidas.js — Tres vidas por coche de carrera: a la tercera destrucción queda eliminado. Lógica pura.
// Solo tiene vidas quien lleva `vidas` (ni tráfico, ni jefe, ni contrarreloj). Eliminado = `destruido` que no se acaba nunca:
// así ya lo ignoran la mira, las armas, los choques, las cajas y la reaparición, y viaja en la foto por wifi.
export const VIDAS = 3, ELIMINADO = 1e9, PAUSA_FINAL = 2.5; // segundos que se ve el desenlace antes de acabar
export const ESPECTA = 6; // por wifi y en la tele, lo que se mira cuando ya no corre ninguna persona
export const desde = (c) => c.destruido > ELIMINADO / 2 ? ELIMINADO - c.destruido : 0; // s que lleva eliminado

export const eliminado = (c) => c.vidas === 0 || c.destruido > ELIMINADO / 2; // lo segundo, por si se perdió el aviso
export const enPie = (lista) => lista.filter((c) => !eliminado(c));

// Lo llama solo el aparato que decide la destrucción. Quien ya cruzó la meta no pierde nada
export function quitaVida(c) { if (c.vidas > 0 && !c.llego && --c.vidas === 0) c.destruido = ELIMINADO; }
// Los demás copian cuántas le quedan: aunque el aviso llegue dos veces o tarde, no se cuenta dos veces
export function anotaVidas(c, quedan) {
  if (!(c?.vidas > 0) || !Number.isInteger(quedan) || quedan < 0 || quedan >= c.vidas) return;
  c.vidas = quedan; if (!quedan) c.destruido = ELIMINADO;
}

// Protección de quien juega (datos/vidas.json, hoy solo en Fácil): va en `protege`, en su coche
export const perdonado = (c) => !!c.protege && (c.vidas <= c.protege.perdona || c.vida < c.protege.poca * c.stats.vidaMax); // el rival no le dispara
export function golpeChoque(c, dano) { const p = c.protege; if (!p) return dano; const d = dano * p.choque; return c.vidas <= 1 ? Math.min(d, Math.max(0, c.vida - 1)) : d; } // un choque pega poco y nunca quita la última

// Llegados por tiempo; luego los que siguen y al final los eliminados, cada grupo por distancia recorrida
export const clasifica = (lista) => [...lista].sort((a, b) => a.llego && b.llego ? a.llego - b.llego : a.llego ? -1 : b.llego ? 1 : eliminado(a) - eliminado(b) || b.avance - a.avance);

// ¿Se acaba sin esperar a la meta? Solo queda uno en pie, o hay eliminados y a ninguna persona le queda carrera
export const sinCarrera = (lista, persona) => lista.length > 1 && enPie(lista).length < 2 || lista.some(eliminado) && lista.every((c) => !persona(c) || c.llego || eliminado(c));
// El último en pie gana: se le da por llegado en T y se devuelve
export function ultimoEnPie(lista, T) { const q = enPie(lista); if (lista.length < 2 || q.length !== 1 || q[0].llego) return null; q[0].llego = T; return q[0]; }
