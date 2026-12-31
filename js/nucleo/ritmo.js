// ritmo.js — Si el equipo no llega a 40 cuadros por segundo, dibuja con menos resolución y luego sin reflejos. No toca los ajustes del jugador.
// Primero se quitan los efectos caros y después resolución. Cada paso baja también la resolución: uno que no sirviera de nada dejaría fijo el anterior
export const PASOS = [{ escala: 1 }, { escala: 0.85 }, { escala: 0.75, ligero: true }, { escala: 0.63, ligero: true }];
const POCO = 40, VENTANA = 2, REPOSO = 0.6;

export function crearRitmo() {
  let i = 0, t = 0, n = 0, espera = REPOSO, antes = 0, fijo = false;
  const R = {
    get escala() { return PASOS[i].escala; }, get ligero() { return !!PASOS[i].ligero; },
    // devuelve true cuando hay que volver a ajustar el tamaño del dibujo
    paso(dt) {
      if (fijo || !(dt > 0) || dt >= 0.1) return false; // un parón suelto no es falta de potencia
      if (espera > 0) { espera -= dt; return false; }
      t += dt; n++; if (t < VENTANA) return false;
      const fps = n / t; t = n = 0;
      // bajar no sirvió: el freno no es el dibujo (pantalla a 30 Hz, ahorro de batería, procesador), así que se devuelve la nitidez
      if (antes && fps < antes * 1.15) { i--; fijo = true; return true; }
      antes = 0; if (fps >= POCO) return false;
      if (i === PASOS.length - 1) { fijo = true; return false; }
      antes = fps; i++; espera = REPOSO; return true;
    }
  };
  return R;
}
