// iconos.js — Iconos SVG propios, de trazo, sobre una rejilla de 24.
const P = {
  izquierda: 'M15 4 6 12l9 8', derecha: 'M9 4l9 8-9 8', acelerar: 'M5 14l7-8 7 8M5 20l7-8 7 8', frenar: 'M4 8h16v8H4z',
  mano: 'M12 3a9 9 0 1 0 .1 0M10 16V8h3a2.5 2.5 0 0 1 0 5h-3', nitro: 'M13 2 5 14h6l-1 8 9-13h-6z', camara: 'M3 7h13v11H3zM16 11l5-3v9l-5-3', pausa: 'M8 5v14M16 5v14', volver: 'M4 4v6h6M4.5 10a8 8 0 1 1-.4 4',
  frontal: 'M3 12h12M15 8l6 4-6 4zM3 8h6M3 16h6', techo: 'M12 3c3 3 3 8 0 13-3-5-3-10 0-13zM9 14l-3 5h4M15 14l3 5h-4', trasero: 'M12 8a6 6 0 1 0 .1 0M12 2v6M4 8l4 4M20 8l-4 4',
  bala: 'M3 8h9M3 12h13M3 16h9M16 8h2a4 4 0 0 1 0 8h-2', rayo: 'M2 12h20M5 8l4 8M11 8l4 8M17 9l3 6', llama: 'M12 2c1 5 7 7 7 12a7 7 0 0 1-14 0c0-3 2-5 3-6 0 3 2 4 3 4 1-4-1-6 1-10z',
  antiaereo: 'M8 14V6l2-3 2 3v8zM14 14V8l2-3 2 3v6zM5 14h16M9 14v3h8v-3M7 21h12M13 17v4', guiado: 'M20 4c-6 0-10 3-13 9l4 4c6-3 9-7 9-13zM7 13l-4 1 3-5 4-1M11 17l-1 4 5-3 1-4M5 19l-2 2', pulso: 'M12 10a2 2 0 1 0 .1 0M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4a12 12 0 0 0 0 16M20 4a12 12 0 0 1 0 16',
  escudo: 'M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z', mina: 'M12 7a6 6 0 1 0 .1 0M12 2v5M12 19v3M2 13h4M18 13h4M5 6l3 3M19 6l-3 3', mancha: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11zM4 21h16',
  correr: 'M5 21V4M5 4c5-3 8 3 14 0v9c-6 3-9-3-14 0', copa: 'M7 4h10v6a5 5 0 0 1-10 0zM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 15v4M8 20h8', crono: 'M12 6a7.500 7.500 0 1 0 .1 0M12 9v5l3 2M9 2h6', retos: 'M12 3a9 9 0 1 0 .1 0M12 7.500a4.500 4.500 0 1 0 .1 0M12 11.500v1',
  rueda: 'M12 3a9 9 0 1 0 .1 0M12 8a4 4 0 1 0 .1 0M12 3v5M12 16v5M3.500 9.500l4.700 1.500M15.800 13l4.700 1.500', pintura: 'M4 4h13v6H4zM17 7h3v6h-9v3M9.500 16h3v5h-3z', mejoras: 'M13 21 21 13M14 4a5 5 0 0 0-5 7l-6 6 3 3 6-6a5 5 0 0 0 7-5l-3 2-3-1-1-3z',
  garaje: 'M3 20V9l9-5 9 5v11M7 20v-8h10v8M7 16h10', juntos: 'M9 5a3 3 0 1 0 .1 0M3 20c0-8 12-8 12 0M16.500 6a2.500 2.500 0 1 1 0 5M18 14c2.500 1 3 3 3 6', controles: 'M8 7h8c4 0 6 11 3 11-2 0-2-3-4-3H9c-2 0-2 3-4 3-3 0-1-11 3-11zM8 10v3M6.500 11.500h3M15.500 11.500h1', ajustes: 'M4 7h9M17 7h3M15 5v4M4 12h3M11 12h9M9 10v4M4 17h9M17 17h3M15 15v4', instalar: 'M12 3v11M7 10l5 5 5-5M4 20h16',
  micro: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M8.500 21h7', sinMicro: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M8.500 21h7M4 3l16 18',
  tele: 'M3 5h18v12H3zM8 21h8M12 17v4', girar: 'M4 9h16v9H4zM8 5.500a7 7 0 0 1 8 0M16 2.500v3h-3',
  candado: 'M6 11h12v10H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  dinero: 'M12 2 21 12 12 22 3 12zM12 8v8M9 12h6'
};
export const icono = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${P[n] || P.bala}"/></svg>`;
// Dibujos rellenos de los botones de ataque, en una rejilla de 48: cada arma se reconoce de un vistazo. currentColor, el color del arma
const MIS = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-21c4 4 5 8 5 12V8H-5V-9c0-4 1-8 5-12zM-5-1l-6 8v4l6-3zM5-1l6 8v4L5 8z"/><path d="M0-21c4 4 5 8 5 12V8H0z" fill="#000" opacity=".28"/><path d="M-5-8H5v3H-5z" fill="#fff"/><path d="M-3.500 9h7c0 5-2 8-3.500 12C-1.500 17-3.500 14-3.500 9z" fill="#ffd97a"/></g>`;
const DIBUJO = {
  ametralladora: '<g transform="rotate(-24 24 24)"><path d="M21 15h23v3.500H21zM21 21h23v3.500H21zM7 12h17v16H10l-3-4zM12 28h7l-1 9h-6z"/><path d="M7 20h17v8H10l-3-4z" fill="#000" opacity=".28"/><path d="M38 13h4v13h-4z" fill="#fff"/></g><path d="M26 33v6M31 31v6M36 29v6" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
  riel: '<g transform="rotate(-28 24 24)"><path d="M5 13h38v5H5zM5 30h38v5H5z"/><path d="M11 18h4v12h-4zM21 18h4v12h-4zM31 18h4v12h-4z" opacity=".55"/><path d="M2 22.500h44v3H2z" fill="#fff"/></g>',
  lanzallamas: '<path d="M26 3c1 9 13 14 13 26a15 15 0 0 1-30 0c0-7 4-11 7-14 0 5 2 7 4 8 3-6 1-13 6-20z"/><path d="M25 23c1 5 7 7 7 13a8 8 0 0 1-16 0c0-4 3-6 4-8 1 2 2 3 3 3 2-3 1-5 2-8z" fill="#ffe9a8"/>',
  misil: `<g transform="rotate(42 24 24)">${MIS(24, 24, 1.05)}</g>`,
  enjambre: `<g transform="rotate(42 24 24)">${MIS(11, 28, 0.62)}${MIS(24, 20, 0.7)}${MIS(37, 28, 0.62)}</g>`,
  tierraaire: `${MIS(14, 22, 0.72)}${MIS(27, 22, 0.72)}<path d="M4 39h32v5H4z"/><path d="M38 6l6 7h-4v14h-4V13h-4z" fill="#fff"/>`,
  pulso: '<circle cx="24" cy="24" r="6" fill="#fff"/><g fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M15.500 15.500a12 12 0 0 0 0 17M32.500 15.500a12 12 0 0 1 0 17"/><path d="M9 9a21 21 0 0 0 0 30M39 9a21 21 0 0 1 0 30" opacity=".6"/></g>',
  escudo: '<path d="M24 3l17 6v13c0 12-8 18-17 23C15 40 7 34 7 22V9z"/><path d="M24 3l17 6v13c0 12-8 18-17 23z" fill="#000" opacity=".28"/><path d="M22 13h4v8h8v4h-8v8h-4v-8h-8v-4h8z" fill="#fff"/>',
  mina: '<g stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M24 4v8M7 11l6 6M41 11l-6 6M3 28h6M39 28h6M10 43l4-5M38 43l-4-5"/></g><circle cx="24" cy="28" r="14"/><path d="M10 28a14 14 0 0 0 28 0z" fill="#000" opacity=".3"/><circle cx="24" cy="25" r="5" fill="#fff"/>',
  aceite: '<ellipse cx="24" cy="42" rx="20" ry="4" opacity=".55"/><path d="M24 3s14 15 14 24a14 14 0 0 1-28 0C10 18 24 3 24 3z"/><path d="M17 27a7 7 0 0 0 6 8" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>',
  nitro: '<g transform="rotate(18 24 24)"><path d="M20 3h8v7h-8zM14 16a6 6 0 0 1 6-6h8a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6z"/><path d="M26 15l-9 13h6l-1 11 9-14h-6z" fill="#fff"/></g>'
};
export const dibujo = (arma) => DIBUJO[arma] ? `<svg viewBox="0 0 48 48" aria-hidden="true" fill="currentColor">${DIBUJO[arma]}</svg>` : icono(TIPO_ARMA[arma] || arma);
// id de arma → tipo (para el HUD, que no recibe los datos)
export const TIPO_ARMA = { ametralladora: 'bala', riel: 'rayo', lanzallamas: 'llama', misil: 'guiado', enjambre: 'guiado', tierraaire: 'antiaereo', pulso: 'pulso', escudo: 'escudo', mina: 'mina', aceite: 'mancha' };

// Una palabra que cabe debajo del botón
export const CORTO = { ametralladora: 'Balas', riel: 'Riel', lanzallamas: 'Fuego', misil: 'Misil', enjambre: 'Cohetes', tierraaire: 'Tierra-aire', pulso: 'Pulso', escudo: 'Escudo', mina: 'Mina', aceite: 'Aceite', mano: 'Derrape', nitro: 'Nitro' };

// Trazado → recorrido SVG ajustado a un cuadro de lado 100
export function mapaSvg(t) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < t.n; i++) { x0 = Math.min(x0, t.x[i]); x1 = Math.max(x1, t.x[i]); z0 = Math.min(z0, t.z[i]); z1 = Math.max(z1, t.z[i]); }
  const k = 90 / Math.max(x1 - x0, z1 - z0), ox = 50 - (x0 + x1) / 2 * k, oz = 50 - (z0 + z1) / 2 * k;
  const px = (x) => +(x * k + ox).toFixed(1), pz = (z) => +(z * k + oz).toFixed(1);
  const tramo = (a, b) => { let d = ''; for (let s = a; s <= b; s += 14) { const p = t.punto(s, 0); d += (d ? 'L' : 'M') + px(p.x) + ' ' + pz(p.z); } return d; };
  const meta = t.punto(0, 0);
  return { px, pz, todo: tramo(0, t.largo), tunel: tramo(t.tunel.a, t.tunel.b), meta: { x: px(meta.x), y: pz(meta.z) } };
}
