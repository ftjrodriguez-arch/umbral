// sigue.js — Qué proponer al acabar una carrera: la pista siguiente, algo que comprar y el reto más cercano. Lógica pura.
import { mejorNeumatico, SUPERFICIE_DE } from './garaje.js';
import { retos } from './retos.js';

export function sigue(perfil, datos, pista) {
  const n = datos.pistas.length, i = datos.pistas.findIndex((p) => p.id === pista), L = Array.from({ length: n - 1 }, (_, k) => datos.pistas[(i + 1 + k) % n]);
  const otra = L.find((p) => !(perfil.records[p.id]?.vuelta > 0)) || L[0], c = perfil.coches[perfil.coche], sup = SUPERFICIE_DE[otra.tema];
  // Primero lo que cambia la próxima carrera; luego, lo más caro que ya se pueda pagar; si no llega para nada, lo más barato y cuánto falta
  const goma = mejorNeumatico(sup, datos), mia = datos.mejoras.neumaticos.find((x) => x.id === c.neumatico), cosas = [];
  if ((mia?.superficie[sup] ?? 1) < 0.9 && goma.id !== mia?.id) cosas.push({ que: 'neumaticos', id: goma.id, nombre: `Neumáticos de ${goma.nombre.toLowerCase()}`, precio: c.neumaticos.includes(goma.id) ? 0 : goma.precio, urge: true });
  for (const x of datos.coches) if (!perfil.coches[x.id]) cosas.push({ que: 'coches', id: x.id, nombre: x.nombre, precio: x.precio });
  for (const x of datos.armas) if (!perfil.armas[x.id]) cosas.push({ que: 'armas', id: x.id, nombre: x.nombre, precio: x.precio, hueco: x.hueco });
  for (const x of datos.mejoras.mejoras) { const nv = c.mejoras[x.id] || 0; if (nv < x.precios.length) cosas.push({ que: 'mejoras', id: x.id, nombre: `${x.nombre}, nivel ${nv + 1}`, precio: x.precios[nv] }); }
  const llega = cosas.filter((x) => x.precio <= perfil.dinero).sort((a, b) => (b.urge || 0) - (a.urge || 0) || b.precio - a.precio), barata = [...cosas].sort((a, b) => a.precio - b.precio)[0], compra = llega[0] || barata || null;
  const R = datos.retos ? retos(perfil, datos).filter((r) => !r.hecho).map((r) => ({ ...r, aqui: datos.retos.find((x) => x.id === r.id).si?.some(([k, , v]) => k === 'pista' && v === otra.id) })) : [];
  return { pista: otra, compra: compra && { ...compra, falta: Math.max(0, compra.precio - perfil.dinero) }, reto: R.sort((a, b) => (b.aqui || 0) - (a.aqui || 0) || b.avance - a.avance)[0] || null };
}
