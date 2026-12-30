// puntos.js — Puntos de estilo con encadenado. Lo no guardado se pierde con un golpe fuerte.
export const CADENA = 3.2, MULT_MAX = 8, GOLPE_FUERTE = 9, DANO_IMPACTO = 25; // un impacto puntúa por cada 25 de daño hecho: ocho balas valen lo que un cañonazo

export function crearPuntos() {
  const eventos = [], visto = new Map(); // id → { q: distancia anterior, puntuado }
  let resto = 0, derrape = 0, aire = 0, rebufo = 0, sAntes = null, danoVisto = 0;
  const P = {
    puntos: 0, total: 0, multiplicador: 1, cadena: 0, eventos,
    quitarEventos: () => eventos.splice(0),
    golpe() { P.puntos = 0; P.multiplicador = 1; resto = P.cadena = 0; derrape = rebufo = 0; },
    guardar() { P.total += P.puntos; P.golpe(); },
    paso(dt, coche, coches, trazado) {
      const dano = (coche.danoHecho || 0) - danoVisto; if (dano >= DANO_IMPACTO) { danoVisto += dano; sumar('IMPACTO', dano * 6); }
      if (coche.choque > GOLPE_FUERTE || coche.destruido > 0) { P.golpe(); aire = 0; sAntes = coche.s; return; }
      if (resto > 0) { resto -= dt; P.cadena = Math.max(0, resto / CADENA); if (resto <= 0) P.guardar(); }

      if (coche.derrape > 0.35 && coche.vel > 18 && !coche.enAire) { derrape += dt; if (resto > 0) resto = Math.max(resto, 1); }
      else if (derrape > 0) { if (derrape > 0.6) sumar('DERRAPE', derrape * 150); derrape = 0; }

      if (coche.enAire) aire += dt;
      else if (aire > 0) { if (aire > 0.45) sumar('SALTO', aire * 300); aire = 0; }

      let aRebufo = false;
      for (const o of coches) {
        if (o === coche || o.destruido > 0) continue;
        const q = trazado.dif(o.s, coche.s), lado = Math.abs(o.d - coche.d);
        let v = visto.get(o.id);
        if (!v) visto.set(o.id, v = { q, puntuado: false });
        // cruce: estaba delante y ahora detrás (o viene de frente)
        if (v.q > 0 && q <= 0 && v.q - q < 30) {
          if (lado > 1.9 && lado < 3.6 && coche.vel > 22 && !(coche.choque > 0)) sumar('CASI CHOQUE', 110);
          if (!o.trafico && o.sentido !== -1 && !v.puntuado) { v.puntuado = true; sumar('ADELANTAMIENTO', 150); }
        }
        v.q = q;
        if (q > 3 && q < 18 && lado < 1.8 && coche.vel > 35) aRebufo = true;
      }
      rebufo = aRebufo ? rebufo + dt : 0;
      if (rebufo > 1.2) { sumar('REBUFO', 100); rebufo = 0; }

      // dos radares fijos por vuelta
      if (sAntes !== null) for (const f of [0.25, 0.68]) {
        const r = f * trazado.largo, antes = trazado.dif(sAntes, r), ahora = trazado.dif(coche.s, r);
        const kmh = Math.round(coche.vel * 3.6);
        if (antes < 0 && ahora >= 0 && ahora - antes < 30 && kmh > 150) sumar('RADAR', kmh, `${kmh} km/h`);
      }
      sAntes = coche.s;
    }
  };
  function sumar(titulo, base, detalle) {
    const v = Math.round(base) * P.multiplicador;
    P.puntos += v;
    eventos.push({ tipo: titulo, titulo: detalle ? `${titulo} ${detalle}` : titulo, detalle: `+${v}`, puntos: v });
    P.multiplicador = Math.min(MULT_MAX, P.multiplicador + 1);
    resto = CADENA; P.cadena = 1;
  }
  return P;
}
