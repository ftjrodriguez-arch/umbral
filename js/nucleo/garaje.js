// garaje.js — Perfil, economía y prestaciones. Lógica pura: ninguna función modifica el perfil recibido.
// `datos` = { coches, armas, mejoras } (el contenido de datos/*.json).
import { lim } from './util.js';

export const SUPERFICIES = ['asfalto', 'mojado', 'nieve', 'arena', 'ceniza', 'fondo'];
export const SUPERFICIE_DE = { puerto: 'asfalto', puertoNoche: 'asfalto', islandia: 'asfalto', islandiaNoche: 'asfalto', costa: 'asfalto', muralla: 'asfalto', muOtono: 'asfalto', muInvierno: 'asfalto', muNoche: 'asfalto', singapur: 'asfalto', ciudad: 'mojado', ruinas: 'asfalto', derrumbe: 'asfalto', finmar: 'asfalto', selva: 'asfalto', finhielo: 'asfalto', nieve: 'nieve', desierto: 'arena', volcan: 'ceniza', galaxia: 'ceniza', luna: 'ceniza', abismo: 'fondo', reves: 'asfalto', kioto: 'asfalto', kiotoNoche: 'asfalto', tokio: 'asfalto', tokioAlba: 'asfalto' };
export const HUECOS = ['frontal', 'techo', 'trasero'];
export const EFECTOS = ['ruido', 'rugosidad', 'sombras', 'reflejo', 'fresnel', 'resplandor', 'normales', 'oclusion', 'subsuperficial', 'causticas', 'niebla', 'tono', 'rebote', 'profundidad', 'destrozos', 'tormenta'];
export const TECLAS = {
  acelerar: ['KeyW', 'ArrowUp'], frenar: ['KeyS', 'ArrowDown'], izquierda: ['KeyA', 'ArrowLeft'], derecha: ['KeyD', 'ArrowRight'],
  mano: ['Space'], nitro: ['ShiftLeft', 'ShiftRight'], frontal: ['KeyJ', 'Digit1'], techo: ['KeyK', 'Digit2'], trasero: ['KeyL', 'Digit3'],
  camara: ['KeyC'], atras: ['KeyV'], volver: ['KeyR'], pausa: ['Escape']
};

export const ajustesNuevos = () => ({
  imagen: { calidad: 'alta', escala: 1, desenfoque: true, sacudida: true, suavizar: false, fov: 68, vista: 0 },
  sonido: { general: 0.8, motor: 0.7, efectos: 0.8, musica: 0.35 },
  controles: { autoAcelerar: false, horizontal: false, ayudaGiro: true, teclas: structuredClone(TECLAS), tactil: { palanca: 'semi', zurdo: false, nombres: true, mas: false, sabe: false, sitios: {} } },
  efectos: Object.fromEntries(EFECTOS.map((e) => [e, true]))
});

// Botones táctiles colocados por el jugador: sitios = { h: { id: [x, y, tamaño] }, v: {…} }, en partes de pantalla; h acostado, v de pie
export const TACTILES = ['palanca', 'frontal', 'techo', 'trasero', 'mano', 'nitro', 'volver', 'camara', 'pausa'];
export function sitiosLegibles(s) {
  const r = {}; for (const o of ['h', 'v']) if (esObj(s?.[o])) { const q = {}; for (const id of TACTILES) { const a = s[o][id]; if (Array.isArray(a) && a.length === 3 && a.every(Number.isFinite)) q[id] = [lim(a[0], 0.03, 0.97), lim(a[1], 0.05, 0.95), lim(a[2], 0.75, 1.7)]; } if (Object.keys(q).length === TACTILES.length) r[o] = q; } return r; // a medias no vale: los demás botones se moverían solos
}
// Cambiar la palanca de lado lleva los botones al otro
export const espejo = (s) => Object.fromEntries(Object.entries(s).map(([o, q]) => [o, Object.fromEntries(Object.entries(q).map(([id, [x, y, k]]) => [id, [['volver', 'camara', 'pausa'].includes(id) ? x : 1 - x, y, k]]))]));

// Con esto sale todo el mundo: un arma montada por hueco, y las demás sueltas pero a mano. En el garaje se elige cuáles van montadas (recargan antes) y se mejoran
const DE_SERIE = { frontal: 'ametralladora', techo: 'misil', trasero: 'mina' };
const cocheNuevo = (c) => ({ color: null, neumatico: 'calle', neumaticos: ['calle'], mejoras: {}, huecos: conTorreta(c, { ...DE_SERIE }) });
// Los superdeportivos (coches.json, `torreta`) se tienen desde el principio, y su torreta va fija en el techo. Esa arma no se monta en ningún otro
export const conTorreta = (c, huecos) => c?.torreta ? { ...huecos, techo: c.torreta } : huecos;
export const encajan = (armas, c, hueco) => armas.filter((a) => a.hueco === hueco && (hueco === 'techo' && c?.torreta ? a.id === c.torreta : !a.torreta));

export const perfilNuevo = (datos) => ({
  v: 1, dinero: datos?.mejoras?.dineroInicial ?? 1500, coche: 'cuna', coches: { cuna: cocheNuevo(), ...Object.fromEntries((datos?.coches || []).filter((c) => c.torreta).map((c) => [c.id, cocheNuevo(c)])) },
  armas: Object.fromEntries((datos?.armas?.map((a) => a.id) || Object.values(DE_SERIE)).map((id) => [id, 1])), records: {}, ajustes: ajustesNuevos(),
  pruebas: {}, // carreras de prueba que quedan de cada vehículo que no es tuyo; sin entrada, todas
  copa: null, copas: {}, retos: {}, jefes: {}, quiereJefe: null // la respuesta a «¿Quieres jefe final?»; null: aún no se le ha preguntado
});

const esObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, def) => Number.isFinite(v) ? v : def;

// Copia sobre `base` lo que de `dado` tenga el mismo tipo; lo demás queda como estaba.
function fundir(base, dado) {
  if (!esObj(dado)) return base;
  for (const k of Object.keys(base)) {
    const b = base[k], d = dado[k];
    if (esObj(b)) fundir(b, d);
    else if (Array.isArray(b)) { if (Array.isArray(d) && d.every((x) => typeof x === 'string')) base[k] = d.slice(); }
    else if (typeof d === typeof b && (typeof d !== 'number' || Number.isFinite(d))) base[k] = d;
  }
  return base;
}

// La copa a medias: o entera y legible, o ninguna (unos puntos a medias falsearían la clasificación)
function copaLegible(c) {
  if (!esObj(c) || typeof c.id !== 'string' || !Number.isInteger(c.ronda) || c.ronda < 0 || !esObj(c.puntos)) return null;
  const bien = (v) => esObj(v) && typeof v.nombre === 'string' && Number.isFinite(v.puntos) && Array.isArray(v.puestos) && v.puestos.every(Number.isInteger);
  return Object.values(c.puntos).every(bien) ? structuredClone({ id: c.id, ronda: c.ronda, puntos: c.puntos, ...(typeof c.jefe === 'boolean' && { jefe: c.jefe }) }) : null;
}

// Nunca quita dinero, coches ni armas que se puedan leer; lo ilegible se rellena con lo de serie.
export function cargarPerfil(texto, datos) {
  const p = perfilNuevo(datos);
  let g;
  try { g = JSON.parse(texto); } catch { return p; }
  if (!esObj(g)) return p;
  p.dinero = Math.max(0, num(g.dinero, p.dinero));
  if (esObj(g.coches)) for (const [id, c] of Object.entries(g.coches)) {
    const n = fundir(cocheNuevo(), c), cat = datos?.coches?.find((x) => x.id === id);
    if (esObj(c)) {
      if (typeof c.color === 'string') n.color = c.color;
      if (esObj(c.mejoras)) for (const [m, niv] of Object.entries(c.mejoras)) if (Number.isFinite(niv)) n.mejoras[m] = lim(Math.floor(niv), 0, 5);
      for (const h of HUECOS) if (c.huecos && (typeof c.huecos[h] === 'string' || c.huecos[h] === null)) n.huecos[h] = c.huecos[h];
    }
    if (!n.neumaticos.includes('calle')) n.neumaticos.unshift('calle');
    if (!n.neumaticos.includes(n.neumatico)) n.neumaticos.push(n.neumatico);
    n.huecos = conTorreta(cat, n.huecos); p.coches[id] = n;
  }
  if (esObj(g.armas)) for (const [id, niv] of Object.entries(g.armas)) if (Number.isFinite(niv)) p.armas[id] = lim(Math.floor(niv), 1, 3);
  if (esObj(g.armas) && !g.armas.misil && !g.armas.mina) for (const c of Object.values(p.coches)) for (const h of HUECOS) c.huecos[h] ||= DE_SERIE[h]; // partida de antes de que todos llevaran un arma por hueco
  if (p.coches[g.coche]) p.coche = g.coche;
  if (esObj(g.pruebas)) for (const [id, n] of Object.entries(g.pruebas)) if (Number.isFinite(n) && datos?.coches?.some((c) => c.id === id)) p.pruebas[id] = lim(Math.floor(n), 0, datos.mejoras.pruebas);
  if (esObj(g.records)) for (const [id, r] of Object.entries(g.records)) if (esObj(r) && (r.rev || 1) === (datos.pistas?.find((x) => x.id === id)?.rev || 1)) p.records[id] = { ...r }; // si la pista cambió de trazado, aquella marca ya no vale
  fundir(p.ajustes, g.ajustes); { const q = p.ajustes.controles.tactil; q.sitios = sitiosLegibles(g.ajustes?.controles?.tactil?.sitios); if (!['semi', 'toque', 'invisible'].includes(q.palanca)) q.palanca = 'semi'; q.sabe ||= Object.keys(g.records || {}).length > 0; } // sabe: ya ha conducido; quien tiene marcas de antes no necesita el aviso
  if (esObj(g.copas)) for (const [id, n] of Object.entries(g.copas)) if (Number.isInteger(n) && n > 0) p.copas[id] = n;
  if (esObj(g.retos)) for (const [id, v] of Object.entries(g.retos)) if (v === true) p.retos[id] = true;
  if (esObj(g.jefes)) for (const [id, n] of Object.entries(g.jefes)) if (Number.isInteger(n) && n > 0) p.jefes[id] = n;
  if (typeof g.quiereJefe === 'boolean') p.quiereJefe = g.quiereJefe;
  p.copa = copaLegible(g.copa);
  return p;
}

const busca = (lista, id) => lista.find((x) => x.id === id);
const no = (motivo) => ({ ok: false, motivo });
const si = (perfil) => ({ ok: true, perfil });
function cobrar(perfil, precio, cambio) {
  if (perfil.dinero < precio) return no('No te alcanza el dinero');
  const p = structuredClone(perfil); p.dinero -= precio; cambio(p); return si(p);
}

export function comprarCoche(perfil, cocheId, datos) {
  const c = busca(datos.coches, cocheId);
  if (!c) return no('Ese coche no existe');
  if (perfil.coches[cocheId]) return no('Ya es tuyo');
  return cobrar(perfil, c.precio, (p) => { p.coches[cocheId] = cocheNuevo(); p.coche = cocheId; });
}
export function elegirCoche(perfil, cocheId) {
  if (!perfil.coches[cocheId]) return no('Primero cómpralo');
  const p = structuredClone(perfil); p.coche = cocheId; return si(p);
}
// Carreras de prueba de un vehículo que no es tuyo. null: es tuyo, sin límite
export const pruebasDe = (perfil, cocheId, datos) => perfil.coches[cocheId] ? null : perfil.pruebas[cocheId] ?? datos.mejoras.pruebas;
export function gastarPrueba(perfil, cocheId, datos) {
  const n = pruebasDe(perfil, cocheId, datos);
  if (n === null) return si(perfil);
  if (n < 1) return no('Pruebas agotadas');
  const p = structuredClone(perfil); p.pruebas[cocheId] = n - 1; return si(p);
}
export function comprarArma(perfil, armaId, datos) {
  const a = busca(datos.armas, armaId);
  if (!a) return no('Esa arma no existe');
  if (perfil.armas[armaId]) return no('Ya es tuya');
  return cobrar(perfil, a.precio, (p) => { p.armas[armaId] = 1; });
}
export function mejorarArma(perfil, armaId, datos) {
  const a = busca(datos.armas, armaId), n = perfil.armas[armaId];
  if (!a || !n) return no('Primero compra el arma');
  if (n >= a.niveles.length) return no('Ya está al máximo');
  return cobrar(perfil, a.niveles[n].precio, (p) => { p.armas[armaId] = n + 1; });
}
export function mejorarCoche(perfil, cocheId, mejoraId, datos) {
  const m = busca(datos.mejoras.mejoras, mejoraId), c = perfil.coches[cocheId];
  if (!m || !c) return no('No se puede mejorar');
  const n = c.mejoras[mejoraId] || 0;
  if (n >= m.precios.length) return no('Ya está al máximo');
  return cobrar(perfil, m.precios[n], (p) => { p.coches[cocheId].mejoras[mejoraId] = n + 1; });
}
// Compra y monta; si ya lo tiene ese coche, solo lo monta.
export function comprarNeumatico(perfil, cocheId, neumaticoId, datos) {
  const n = busca(datos.mejoras.neumaticos, neumaticoId), c = perfil.coches[cocheId];
  if (!n || !c) return no('No disponible');
  return cobrar(perfil, c.neumaticos.includes(neumaticoId) ? 0 : n.precio, (p) => {
    const q = p.coches[cocheId]; q.neumatico = neumaticoId; if (!q.neumaticos.includes(neumaticoId)) q.neumaticos.push(neumaticoId);
  });
}
export function equiparArma(perfil, cocheId, hueco, armaId, datos) {
  if (!perfil.coches[cocheId] || !HUECOS.includes(hueco)) return no('No disponible');
  if (armaId !== null) {
    if (!perfil.armas[armaId]) return no('Primero compra el arma');
    if (busca(datos.armas, armaId)?.hueco !== hueco) return no('No encaja en ese hueco');
  }
  const c = busca(datos.coches, cocheId); if (hueco === 'techo' && c?.torreta && armaId !== c.torreta) return no('La torreta va fija en este coche'); if (armaId && !encajan(datos.armas, c, hueco).some((a) => a.id === armaId)) return no('Solo en los superdeportivos');
  const p = structuredClone(perfil); p.coches[cocheId].huecos[hueco] = armaId; return si(p);
}
export function pintar(perfil, cocheId, color, datos) {
  if (!perfil.coches[cocheId] || !busca(datos.coches, cocheId)?.colores.includes(color)) return no('Color no disponible');
  const p = structuredClone(perfil); p.coches[cocheId].color = color; return si(p);
}

export const colorDe = (perfil, cocheId, datos) => perfil.coches[cocheId]?.color || busca(datos.coches, cocheId).colores[0];

export function statsDe(perfil, cocheId, datos) {
  const base = (busca(datos.coches, cocheId) || datos.coches[0]).stats, mio = perfil.coches[cocheId];
  const s = { ...base };
  for (const m of datos.mejoras.mejoras) {
    const n = mio?.mejoras[m.id] || 0;
    for (const [k, f] of Object.entries(m.efecto)) s[k] += base[k] * f * n;
  }
  s.superficie = { ...(busca(datos.mejoras.neumaticos, mio?.neumatico) || datos.mejoras.neumaticos[0]).superficie };
  return s;
}

// Rivales de una carrera: vehículos distintos al del jugador y entre sí mientras alcance el catálogo
export function rivales(coches, propio, n, azar) {
  const l = coches.filter((c) => c.id !== propio);
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return Array.from({ length: n }, (_, i) => l[i % l.length]);
}

export const mejorNeumatico = (superficie, datos) => datos.mejoras.neumaticos.reduce((a, b) => b.superficie[superficie] > a.superficie[superficie] ? b : a);

// resultado = { pista, puesto, total, vueltas, dificultad:'facil'|'normal'|'dificil', puntos, tiempo (s), mejorVuelta (s) }
export function desglosePremio(resultado, datos) {
  const R = datos.mejoras.premios, r = resultado, f = R.dificultad[r.dificultad] ?? 1, lineas = [];
  const pon = (concepto, v) => { v = Math.round(v); if (v > 0) lineas.push([concepto, v]); };
  if (r.total > 1) pon(`Puesto ${r.puesto}.º`, (R.puesto[r.puesto - 1] ?? R.puesto.at(-1)) * f);
  else pon('Contrarreloj', R.solo);
  pon('Vueltas', (r.vueltas || 0) * R.porVuelta);
  pon('Puntos de estilo', Math.min((r.puntos || 0) * R.porPuntos, R.topePuntos)); // con tope: una cadena larga no vale más que ganar
  pon('Monedas', Math.min(r.monedas || 0, R.topePuntos));
  if (r.record) pon('Récord de vuelta', R.porRecord);
  return { lineas, total: lineas.reduce((a, l) => a + l[1], 0) };
}
export const premio = (resultado, datos) => desglosePremio(resultado, datos).total;

// Al acabar: suma el premio y guarda récords. `modo` 'prueba' no toca nada; 'crono' solo cuenta la mejor vuelta.
export function aplicarResultado(perfil, resultado, datos) {
  if (['prueba', 'duelo', 'wifi'].includes(resultado.modo)) return { perfil, desglose: { lineas: [], total: 0 }, record: false };
  const crono = resultado.modo === 'crono';
  const p = structuredClone(perfil), antes = p.records[resultado.pista] || {};
  const record = resultado.mejorVuelta > 0 && !(antes.vuelta <= resultado.mejorVuelta);
  const mejora = record && antes.vuelta > 0;
  // crono no paga puesto, vueltas ni estilo: solo batir un récord propio, para que repetirlo no rente más que correr
  const extra = mejora ? datos.mejoras.premios.porRecord : 0;
  const desglose = crono ? { lineas: extra ? [['Récord de vuelta', extra]] : [], total: extra }
    : desglosePremio({ ...resultado, record: mejora }, datos);
  p.dinero += desglose.total;
  if (resultado.pista) {
    const r = p.records[resultado.pista] = { ...antes }, rev = datos.pistas?.find((x) => x.id === resultado.pista)?.rev; if (rev) r.rev = rev;
    if (record) r.vuelta = resultado.mejorVuelta;
    if (!crono && resultado.tiempo > 0 && !(antes.total <= resultado.tiempo)) r.total = resultado.tiempo;
  }
  return { perfil: p, desglose, record };
}
