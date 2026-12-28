// tormenta.js — Lluvia que empieza y para, agua que queda en el suelo y rayos con su trueno. Sin three.js.
import { acercar } from './util.js';

const SONIDO = 343; // m/s: el trueno llega después que la luz
// Como mucho dos destellos seguidos: por debajo del límite de tres por segundo recomendado para la epilepsia fotosensible
export const fulgor = (t, suave) => suave ? 0.3 * Math.min(1, t / 0.25) * Math.exp(-Math.max(0, t - 0.25) * 3) : Math.exp(-t * 15) + (t > 0.17 ? 0.75 * Math.exp(-(t - 0.17) * 8) : 0);

// def (datos/temas.json): { min, max: lluvia 0..1 · seco, dura: [s, s] · rayos: s entre rayos · moja: cuánto cambia el agarre (0..1) }
export function crearTormenta(def, azar) {
  const entre = ([a, b]) => a + azar() * (b - a), base = def.min > 0 ? 1 : 0;
  let quiere = def.min, queda = entre(def.seco), rayoEn = def.rayos * 0.3; const truenos = [];
  const T = {
    lluvia: def.min, agua: base, brillo: 0, rayo: null, eventos: [], fija: null, // fija: lluvia impuesta (fotos y pruebas)
    // o: { activa, suave (destellos suavizados) }
    paso(dt, { activa = true, suave = false } = {}) {
      if (!activa) { quiere = def.min; truenos.length = 0; T.rayo = null; } else if (T.fija !== null) quiere = T.fija;
      else if ((queda -= dt) <= 0) { const empieza = quiere <= def.min; quiere = empieza ? def.max * (0.75 + 0.25 * azar()) : def.min; queda = entre(empieza ? def.dura : def.seco); T.eventos.push({ tipo: empieza ? 'llueve' : 'escampa' }); }
      T.lluvia = acercar(T.lluvia, quiere, dt / 5);
      T.agua = T.lluvia > 0.05 ? acercar(T.agua, 1, dt * T.lluvia / 7) : acercar(T.agua, base, dt / 26); // se moja en segundos y tarda en secarse
      if (activa && T.lluvia > 0.3 && (rayoEn -= dt) <= 0) { rayoEn = def.rayos * (0.5 + azar()); const d = 260 + azar() * 1000; T.rayo = { d, ang: (azar() - 0.5) * 2.4, semilla: azar(), t: 0 }; truenos.push({ d, en: d / SONIDO }); T.eventos.push({ tipo: 'rayo', ...T.rayo }); }
      T.brillo = 0; if (T.rayo) { T.brillo = fulgor(T.rayo.t, suave) * (1.15 - T.rayo.d / 1500); T.rayo.t += dt; if (T.rayo.t > 1.6) T.rayo = null; }
      for (let i = truenos.length - 1; i >= 0; i--) if ((truenos[i].en -= dt) <= 0) T.eventos.push({ tipo: 'trueno', d: truenos.splice(i, 1)[0].d });
    },
  };
  return T;
}
