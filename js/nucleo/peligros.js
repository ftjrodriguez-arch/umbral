// peligros.js — Rocas ardiendo que caen y chorros de lava que brotan del asfalto. Avisan antes: siempre se pueden esquivar.
export const CAIDA = 1.7; // segundos entre la marca en el suelo y el golpe
export const BROTE = 1.1; // segundos que un chorro sigue quemando después de brotar
export function crearPeligros(trazado, azar) {
  const rocas = [], chorros = [], golpes = []; let falta = 6;
  const hiere = (r, coches, margen) => {
    for (const c of coches) {
      const ds = trazado.dif(c.s, r.s), dd = c.d - r.d; if (Math.hypot(ds, dd) > r.r + margen || c.trafico || c.destruido > 0 || c.escudo > 0 || r.dados?.has(c)) continue;
      r.dados?.add(c); const k = r.dados ? 0.7 : 0.45; c.vx *= k; c.vz *= k; c.aturdido = Math.max(c.aturdido, r.dados ? 0.4 : 0.7); c.vida = Math.max(1, c.vida - (r.dados ? 16 : 22)); // hieren, pero nunca rematan
    }
  };
  return {
    rocas, chorros, golpes,
    paso(dt, activo, coches, jugador) { // activo: falso, verdadero (solo rocas) o 'chorro' (rocas y chorros)
      if (activo && (falta -= dt) < 0) {
        falta = 1.8 + azar() * 2.6; const s = trazado.vuelta(jugador.s + Math.max(jugador.vel, 12) * CAIDA + 14 + azar() * 60), d = (azar() - 0.5) * (trazado.ancho - 3);
        if (!trazado.enTunel(s)) activo === 'chorro' && azar() < 0.6 ? chorros.push({ s, d, t: CAIDA, r: 1.8, dados: new Set() }) : rocas.push({ s, d, t: CAIDA, r: 2.6 });
      }
      for (let i = rocas.length - 1; i >= 0; i--) {
        const r = rocas[i]; r.t -= dt; if (r.t > 0) continue;
        const p = trazado.punto(r.s, r.d); golpes.push({ x: p.x, y: p.y, z: p.z }); rocas.splice(i, 1); hiere(r, coches, 1.4);
      }
      for (let i = chorros.length - 1; i >= 0; i--) {
        const r = chorros[i], antes = r.t; r.t -= dt; if (r.t > 0) continue;
        if (antes > 0) { const p = trazado.punto(r.s, r.d); golpes.push({ x: p.x, y: p.y, z: p.z, chorro: 1 }); }
        if (r.t < -BROTE) chorros.splice(i, 1); else hiere(r, coches, 1.0);
      }
    },
  };
}
