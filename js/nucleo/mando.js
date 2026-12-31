// mando.js — Teléfonos como mandos del televisor: puestos, quién manda y qué se acepta de lo que llega. Pura: sin red ni pantalla.
export const MAX = 3, SILENCIO = 1000, COLORES = ['#ffb52e', '#35d6b4', '#ff5f8a']; // ms sin noticias tras los que el coche sigue solo; color de cada puesto
export const BOTONES = ['mano', 'nitro', 'frontal', 'techo', 'trasero']; // un bit cada uno, en este orden
const DISPARO = 4 | 8 | 16, num = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : 0);
export const nombreLimpio = (v) => (typeof v === 'string' ? v : '').replace(/[\p{C}<>&"]/gu, '').trim().slice(0, 12);

// Lo que manda un mando: [giro, acel, freno, botones]. Lo que no es un número vale cero, y nada se sale de su sitio
export const limpia = (e) => (Array.isArray(e) ? { giro: num(e[0], -1, 1), acel: num(e[1], 0, 1), freno: num(e[2], 0, 1), b: num(e[3], 0, 31) | 0 } : null);
export const empaqueta = (e) => [e.giro, e.acel, e.freno].map((v) => Math.round(v * 1000) / 1000).concat(BOTONES.reduce((b, k, i) => b | (e[k] ? 1 << i : 0), 0));

// lista: por orden de llegada. i: su color y su sitio en la pantalla. id: su conexión de ahora (0 = se fue). clave: lo reconoce al volver
export function crearPuestos(coches, pistas) {
  const lista = [], quieto = () => ({ giro: 0, acel: 0, freno: 0, b: 0 });
  const P = {
    lista, pista: pistas[0],
    de: (id) => (id ? lista.find((p) => p.id === id) : undefined),
    // Vuelve a lo suyo por la clave o, desde otro navegador, por el nombre. Si no hay sitio libre, ocupa el de quien se fue. null: no cabe
    entra(id, clave, nombre) {
      if (!id) return null; clave = typeof clave === 'string' && /^[\w-]{8,40}$/.test(clave) ? clave : ''; nombre = nombreLimpio(nombre);
      let p = P.de(id) || clave && lista.find((q) => q.clave === clave) || nombre && lista.find((q) => !q.id && q.nombre === nombre);
      if (!p && lista.length < MAX) { const i = [0, 1, 2].find((n) => !lista.some((q) => q.i === n)); lista.push(p = { i, coche: coches[i * 4 % coches.length] }); }
      if (!p && !(p = lista.find((q) => !q.id))) return null;
      return Object.assign(p, { id, clave: clave || p.clave || '', nombre: nombre || p.nombre || `Jugador ${p.i + 1}`, e: quieto(), pulsos: 0, oido: -1e9, golpes: {} });
    },
    quedan(ids) { for (const p of lista) if (p.id && !ids.includes(p.id)) { p.id = 0; p.e = quieto(); p.pulsos = 0; } },
    poda() { for (let i = lista.length - 1; i >= 0; i--) if (!lista[i].id) lista.splice(i, 1); },
    primero: () => lista.find((p) => p.id), // manda quien llegó antes de los que siguen
    oye(id, e, ahora) { const p = P.de(id), l = limpia(e); if (!p || !l) return; p.e = l; p.pulsos |= l.b & DISPARO; p.oido = ahora; }, // un toque entre dos fotogramas también dispara
    // La entrada de su coche en este fotograma, o null si no se sabe nada de él: que siga solo
    lee(p, ahora) {
      if (!p.id || ahora - p.oido > SILENCIO) return null; const { giro, acel, freno, b } = p.e, x = { giro, acel, freno, camara: !!p.golpes.camara, camaraAtras: !!p.golpes.camaraAtras, volver: !!p.golpes.volver }; BOTONES.forEach((k, i) => { x[k] = !!((b | p.pulsos) & 1 << i); }); p.pulsos = 0; p.golpes = {}; return x;
    },
    // Órdenes. Devuelve lo que tiene que hacer el televisor, o '' si no le toca o no existe
    orden(id, o, v, fase) {
      const p = P.de(id); if (!p) return ''; const jefe = p === P.primero(), gira = (l, x) => l[(l.indexOf(x) + (v < 0 ? -1 : 1) + l.length) % l.length];
      if (o === 'coche' && fase === 'sala') { p.coche = gira(coches, p.coche); return o; }
      if ((o === 'camara' || o === 'camaraAtras' || o === 'volver') && fase === 'carrera') { p.golpes[o] = true; return ''; }
      if (!jefe) return '';
      if (o === 'pista' && fase === 'sala') { P.pista = gira(pistas, P.pista); return o; }
      return { correr: ['sala', 'fin'], sala: ['fin', 'pausa'], pausa: ['carrera'], sigue: ['pausa'] }[Object.hasOwn({ correr: 1, sala: 1, pausa: 1, sigue: 1 }, o) ? o : '']?.includes(fase) ? o : '';
    },
  };
  return P;
}
