// qr.js — Código QR de una dirección: versiones 1 a 5, corrección L, máscara 0. Lo usan la sala del menú y la página /entrar de servidor.py
// shortcut: hasta 106 letras, ampliar con bloques repartidos si una dirección no cupiera
const TALLAS = [[19, 7], [34, 10], [55, 15], [80, 20], [108, 26]]; // datos y corrección de cada versión
export function qr(texto) {
  const d = [...new TextEncoder().encode(texto)], ver = TALLAS.findIndex(([n]) => d.length <= n - 2) + 1; if (!ver) throw new Error('Dirección demasiado larga para el QR');
  const N = 17 + 4 * ver, [nd, nc] = TALLAS[ver - 1], b8 = (v) => v.toString(2).padStart(8, '0');
  const bits = '0100' + b8(d.length) + d.map(b8).join('') + '0000', dat = bits.match(/.{8}/g).map((b) => parseInt(b, 2)); for (let i = 0; dat.length < nd; i++) dat.push(i % 2 ? 17 : 236);
  const ex = [], lg = []; for (let i = 0, x = 1; i < 255; i++) { ex[i] = ex[i + 255] = x; lg[x] = i; x = x * 2 ^ (x > 127 ? 285 : 0); }
  const mul = (a, b) => (a && b ? ex[lg[a] + lg[b]] : 0);
  let gen = [1]; for (let i = 0; i < nc; i++) gen = Array.from({ length: gen.length + 1 }, (_, j) => (gen[j] || 0) ^ (j ? mul(gen[j - 1], ex[i]) : 0));
  const r = [...dat, ...Array(nc).fill(0)]; for (let i = 0; i < nd; i++) { const c = r[i]; gen.forEach((g, j) => { r[i + j] ^= mul(g, c); }); }
  const m = Array.from({ length: N }, () => Array(N).fill(null));
  const ojo = (f, c, R) => { for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (m[f + y]?.[c + x] !== undefined) { const k = Math.max(Math.abs(x), Math.abs(y)); m[f + y][c + x] = +!(R === 4 ? k === 2 || k === 4 : k === 1); } };
  ojo(3, 3, 4); ojo(3, N - 4, 4); ojo(N - 4, 3, 4); if (ver > 1) ojo(N - 7, N - 7, 2);
  for (let i = 8; i < N - 8; i++) m[6][i] = m[i][6] = 1 - i % 2;
  [...'111011111000100'].forEach((b, i) => { // qué corrección y máscara lleva, dos veces
    const [f, c] = i < 8 ? [8, i < 6 ? i : i + 1] : [i === 8 ? 7 : 14 - i, 8]; m[f][c] = +b;
    if (i < 7) m[N - 1 - i][8] = +b; else m[8][N - 15 + i] = +b;
  }); m[N - 8][8] = 1;
  const flujo = [...dat, ...r.slice(nd)].map(b8).join('') + '0000000'; let n = 0, sube = true;
  for (let c = N - 1; c > 0; c -= 2, sube = !sube) { if (c === 6) c--; for (let i = 0; i < N; i++) { const f = sube ? N - 1 - i : i; for (const x of [c, c - 1]) if (m[f][x] === null) m[f][x] = +flujo[n++] ^ +((f + x) % 2 === 0); } }
  return m;
}
export function qrSvg(texto, etiqueta) { const m = qr(texto), n = m.length + 8; return `<svg class="qr" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="${etiqueta}"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${m.map((f, y) => f.map((v, x) => (v ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('')}"/></svg>`; }
