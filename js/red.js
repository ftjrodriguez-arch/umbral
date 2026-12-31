// red.js — Jugar juntos: el enlace entre aparatos y cómo se cuentan los coches unos a otros.
// Cada teléfono manda en su coche (así responde sin retraso) y el «jefe» de la carrera, en rivales y tráfico. Los demás los mueven con la misma física y se corrigen con lo que llega.
const SALTO = 9; // m a partir de los cuales no se desliza: se recoloca
const r3 = (v) => Math.round((v || 0) * 1000) / 1000, corto = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const foto = (c) => { const e = c.entrada; return [c.id, ...[c.x, c.y, c.z, c.rumbo, c.vx, c.vy, c.vz, c.velGiro, c.avance, e.giro, e.acel, e.freno].map(r3), (e.mano ? 1 : 0) | (e.nitro ? 2 : 0) | (c.enAire ? 4 : 0), ...[c.vida, c.escudo, c.aturdido, c.destruido, c.resbala, c.nitro].map(r3)]; };
export function aplica(c, a, t, ahora, viaje = 0.04) { // viaje: s que tardó en llegar
  const [, x, y, z, rumbo, vx, vy, vz, velGiro, avance, giro, acel, freno, b, vida, escudo, aturdido, destruido, resbala, nitro] = a;
  if (!a.slice(1).every(Number.isFinite) || a.length !== 20) return;
  const qx = x + vx * viaje, qz = z + vz * viaje, nuevo = !c.oido || Math.hypot(qx - c.x, qz - c.z) > SALTO || (destruido > 0) !== (c.destruido > 0);
  if (nuevo) { Object.assign(c, { x: qx, y, z: qz, px: qx, py: y, pz: qz, rumbo, pr: rumbo, s: t.vuelta(avance), ex: 0, ez: 0, er: 0, enAire: !!(b & 4) }); const q = t.cercano(c.x, c.z, c.s); c.s = q.s; c.d = q.d; }
  else { c.ex = qx - c.x; c.ez = qz - c.z; c.er = corto(rumbo + velGiro * viaje - c.rumbo); if (Math.abs(y - c.y) > 1.5) { c.y = y; c.enAire = !!(b & 4); } }
  c.vuelta = Math.round((avance - c.s) / t.largo); c.avance = c.vuelta * t.largo + c.s;
  Object.assign(c, { vx, vz, velGiro, vida, escudo, aturdido, destruido, resbala, nitro, oido: ahora }); if (c.enAire) c.vy = vy;
  Object.assign(c.entrada, { giro, acel, freno, mano: !!(b & 1), nitro: !!(b & 2) });
}
// Lo que falta hasta donde está de verdad se reparte en una décima: no se ve el tirón
export function desliza(c, dt) { const k = Math.min(1, dt * 12); for (const [e, p] of [['ex', 'x'], ['ez', 'z'], ['er', 'rumbo']]) { const q = (c[e] || 0) * k; c[p] += q; c[e] = (c[e] || 0) - q; } }

// El navegador repite hasta 10 s el último nivel de quien ya calló: si en VIVO ms no ha llegado audio nuevo, cuenta como silencio. p: lo que se recuerda de cada enlace
const VIVO = 400;
export function nivelVivo(p, fuente, ahora) { if (fuente?.timestamp !== p.sello) { p.sello = fuente?.timestamp; p.oida = ahora; } return fuente && ahora - p.oida < VIVO ? fuente.audioLevel || 0 : 0; }

export const fotoTrafico = (c) => [c.s, c.d, c.vel, c.golpe, c.x, c.z, c.rumbo, c.vx, c.vz, c.velGiro].map(r3);
export function aplicaTrafico(c, a) {
  if (a?.length !== 10 || !a.every(Number.isFinite)) return; const [s, d, vel, golpe, x, z, rumbo, vx, vz, velGiro] = a;
  if (golpe > 0) { c.sordo = 0; Object.assign(c, { s, d, vel, golpe, x, z, rumbo, vx, vz, velGiro }); return; }
  if (c.golpe > 0 && (c.sordo = (c.sordo || 0) + 1) < 3) return; // acaba de chocar aquí y el jefe aún no lo sabe
  c.sordo = 0; Object.assign(c, { s, d, vel, golpe: 0 });
}

// El servidor presenta a los aparatos y guarda la sala. Las posiciones y los tiros van directos de uno a otro (WebRTC, dentro de la propia wifi);
// con quien no se logre el enlace directo, pasan por el servidor. al: una función por tipo de mensaje; al.corte() si se pierde el enlace
const DIRECTO = { e: 'v', tr: 'v', tiro: 'r', dano: 'r', gi: 'r', pisa: 'r', caja: 'r', mi: 'v', me: 'v', mg: 'r', mo: 'r', mh: 'r' }; // v: rápido, lo perdido no se repite · r: seguro. Los que empiezan por m, entre el televisor y sus mandos (tele.js, mando.js)
// paradas: servidores que dicen a cada aparato su dirección en internet (STUN); hacen falta cuando cada uno está en su casa. No ven la partida ni la voz
export function crearRed(al, servidor, paradas = []) {
  let ws = null, quiere = false, tP = 0, micro = null, pide = ''; const pares = new Map(), envia = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  const R = {
    yo: 0, codigo: '', ficha: {}, viaje: 0.04,
    get directos() { return [...pares.values()].filter((p) => p.v.readyState === 'open').length; },
    abre() { if (!quiere) { quiere = true; conecta(); } },
    cierra() { quiere = false; R.codigo = ''; ws?.close(); },
    entra(t, codigo) { if (t === 'entra' && (codigo === pide || codigo === R.codigo)) return; pide = t === 'entra' ? codigo : ''; envia({ t, c: codigo, ...R.ficha }); },
    deja() { R.codigo = pide = ''; envia({ t: 'deja' }); suelta(); },
    // La voz: cada enlace lleva un canal de audio desde el principio; abrir el micrófono solo le pone la señal
    micro(pista) { micro = pista; for (const p of pares.values()) p.voz?.sender.replaceTrack(pista).catch(() => {}); },
    niveles() { return [...pares].map(([id, p]) => [id, nivelVivo(p, p.voz?.receiver.getSynchronizationSources?.()[0], performance.now())]); },
    manda(m) {
      const via = DIRECTO[m.t]; if (!via) { envia(m); return; }
      const a = [], txt = JSON.stringify(m); for (const [id, p] of pares) if (p[via].readyState !== 'open') a.push(id); else if (via === 'r' || p.v.bufferedAmount < 20000) p[via].send(txt); // con la wifi atascada, las posiciones viejas sobran
      if (a.length && (via === 'r' || ws?.bufferedAmount < 20000)) envia({ ...m, a });
    },
  };
  const suelta = (quedan = []) => { al.calla?.(quedan); for (const [id, p] of pares) if (!quedan.includes(id)) { pares.delete(id); p.pc?.close(); } };
  function par(id, n = 0) { // n: veces que ya se ha intentado
    pares.get(id)?.pc?.close(); const cerrado = { readyState: 'closed' }, p = { v: cerrado, r: cerrado, n, t: performance.now() }; pares.set(id, p); if (!window.RTCPeerConnection) return p;
    const pc = p.pc = new RTCPeerConnection({ iceServers: paradas.map((urls) => ({ urls })) }); pc.ontrack = (ev) => al.voz?.(id, ev.track); if (R.yo < id) canta(p, pc.addTransceiver('audio', { direction: 'sendrecv' })); p.v = pc.createDataChannel('v', { negotiated: true, id: 0, maxRetransmits: 0 }); p.r = pc.createDataChannel('r', { negotiated: true, id: 1 });
    p.v.onmessage = p.r.onmessage = (ev) => { const m = JSON.parse(ev.data); if (Object.hasOwn(DIRECTO, m.t)) al[m.t]?.({ ...m, de: id }, 0.03); };
    pc.onicecandidate = (ev) => { if (ev.candidate) envia({ t: 'rtc', a: [id], c: ev.candidate }); };
    if (R.yo < id) pc.setLocalDescription().then(() => envia({ t: 'rtc', a: [id], d: pc.localDescription })).catch(() => {});
    return p;
  }
  const canta = (p, tr) => { if (!tr) return; p.voz = tr; tr.direction = 'sendrecv'; if (micro) tr.sender.replaceTrack(micro).catch(() => {}); };
  async function presenta(m) {
    const ya = pares.get(m.de), { pc } = !ya || m.d?.type === 'offer' && ya.pc?.remoteDescription ? par(m.de) : ya; if (!pc) return; // cada oferta es un enlace nuevo: si ya había uno, el otro lo ha rehecho
    try { if (m.d) { await pc.setRemoteDescription(m.d); if (m.d.type === 'offer') { canta(pares.get(m.de), pc.getTransceivers()[0]); await pc.setLocalDescription(); envia({ t: 'rtc', a: [m.de], d: pc.localDescription }); } } else await pc.addIceCandidate(m.c); } catch { /* sin enlace directo: seguirá por el servidor */ }
  }
  function conecta() {
    const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${servidor}/sala`);
    w.onmessage = (ev) => {
      if (w !== ws) return; const m = JSON.parse(ev.data);
      if (m.t === 'p') { R.viaje = Math.min(0.25, 0.02 + (performance.now() - tP) / 1000); return; }
      if (m.t === 'rtc') { presenta(m); return; }
      if (m.t === 'nosala' || m.t === 'hola') pide = '';
      if (m.t === 'hola') { R.yo = m.id; R.casa = m.casa; if (R.codigo) envia({ t: 'entra', c: R.codigo, otra: 1, ...R.ficha }); late(); }
      if (m.t === 'sala') { R.codigo = m.c; const otros = (al.pares?.(m.gente) || m.gente).map((g) => g.id).filter((i) => i !== R.yo); suelta(otros); for (const i of otros) if (!pares.has(i)) par(i); }
      if (Object.hasOwn(al, m.t)) al[m.t](m, R.viaje);
    };
    w.onclose = () => { if (w !== ws) return; const estaba = R.yo; R.yo = 0; suelta(); if (estaba || !quiere) al.corte(); if (quiere) setTimeout(() => { if (quiere && w === ws) conecta(); }, 2000); };
  }
  const late = () => { tP = performance.now(); envia({ t: 'p' }); };
  setInterval(late, 5000); // el servidor da por perdido a quien calla 20 s
  setInterval(() => { // el enlace directo que no sale o se rompe se rehace solo, cada vez con más espera; sin él no hay voz
    if (ws?.readyState === 1 && R.yo) for (const [id, p] of pares) if (p.pc && R.yo < id) {
      if (p.v.readyState === 'open' && p.pc.connectionState !== 'failed') { p.n = 0; p.t = performance.now(); }
      else if (performance.now() - p.t > Math.min(64, 8 * 2 ** p.n) * 1000) par(id, p.n + 1);
    }
  }, 1000);
  return R;
}
