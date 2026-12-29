// ligero.js — Abre los modelos de modelos/*.bin (herramientas/aligerar.py) y los devuelve como un GLB corriente. Lógica pura.
// shortcut: DecompressionStream pide Safari 16.4 o Chrome 80; si hiciera falta uno más viejo, servir también los GLB de originales/.
const PARTES = { SCALAR: 1, VEC2: 2, VEC3: 3 };
export async function aGlb(flujo) {
  const b = new Uint8Array(await new Response(flujo.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(b.buffer).getUint32(0, true), texto = b.subarray(4, 4 + n), j = JSON.parse(new TextDecoder().decode(texto));
  const nj = Math.ceil(n / 4) * 4, nb = j.buffers[0].byteLength, sal = new ArrayBuffer(28 + nj + nb), v = new DataView(sal), t = new Uint8Array(sal); let o = 4 + n;
  [0x46546c67, 2, sal.byteLength, nj, 0x4e4f534a].forEach((x, i) => v.setUint32(i * 4, x, true)); t.fill(32, 20, 20 + nj); t.set(texto, 20); v.setUint32(20 + nj, nb, true); v.setUint32(24 + nj, 0x004e4942, true);
  for (const a of j.accessors) {
    const k = PARTES[a.type], N = a.count, de = 28 + nj + (j.bufferViews[a.bufferView].byteOffset || 0), q = a._q, D = q ? new Float32Array(sal, de, N * k) : new Uint16Array(sal, de, N * k);
    for (let c = 0; c < k; c++, o += 2 * N) { let s = 0; const lo = q ? q[1][c] : 0, m = q ? (q[2][c] - lo) / q[0] : 1; for (let i = 0; i < N; i++) { s = s + b[o + i] + (b[o + N + i] << 8) & 65535; D[i * k + c] = lo + s * m; } }
  }
  return sal;
}
