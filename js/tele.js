// tele.js — La pantalla grande cuando los mandos son los teléfonos: el QR, quién ha entrado, el resultado y los mensajes con cada mando.
// El televisor lleva la carrera entera; los mandos solo dicen lo que se pulsa y reciben lo que enseñan sus botones.
import { crearRed } from './red.js';
import { crearPuestos, MAX, COLORES } from './nucleo/mando.js';
import { qrSvg } from './nucleo/qr.js';
import { tiempoTxt } from './ui/hud.js';
import { despierta } from './ui/despierta.js';
const PARRILLA = 6, VUELTAS = 2, esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// op: { datos, servidor, paradas, correr(cfg) → true si arrancó, pausa(b), sala() }
export function crearTele(raiz, op) {
  const { coches, pistas } = op.datos, P = crearPuestos(coches.map((c) => c.id), pistas.map((p) => p.id)), pistaDe = () => pistas.find((p) => p.id === P.pista), cocheDe = (id) => coches.find((c) => c.id === id);
  let fase = 'sala', corren = [], tE = 0, tabla = null, aviso = '', visto = '', faltan = '';
  const direccion = (codigo) => { const u = new URL('mando.html', location.href); if (red.casa && /^(localhost|127\.)/.test(u.hostname)) u.host = red.casa; if (new URLSearchParams(location.search).has('wifi')) u.searchParams.set('wifi', ''); if (codigo) u.searchParams.set('sala', codigo); return u; };
  const qr = () => qrSvg(direccion(red.codigo).href, 'Código QR para usar tu teléfono como mando');
  const red = crearRed({
    hola() { aviso = ''; if (!red.codigo) red.entra('crea'); },
    sala(m) { aviso = ''; try { sessionStorage.setItem('umbral.tele', m.c); } catch { /* sin memoria */ } P.quedan(m.gente.map((g) => g.id)); avisa(); }, pares: (g) => g.filter((x) => !x.tv),
    nosala(m) { aviso = m.m; red.codigo = ''; pinta(); }, corte() { aviso = 'Sin conexión con el servidor. Reintentando…'; pinta(); },
    mh(m) { P.entra(m.de, m.k, m.n); avisa(); },
    mi(m) { P.oye(m.de, m.e, performance.now()); },
    mo: (m) => ordena(m.de, m.o, m.v),
  }, op.servidor, op.paradas);
  red.ficha = { nombre: 'Tele', coche: '', tv: 1 };
  try { red.codigo = sessionStorage.getItem('umbral.tele') || ''; } catch { /* sin memoria */ } // si se recarga la página, la misma sala: los mandos vuelven solos

  function ordena(de, que, v) {
    const o = P.orden(de, que, v, fase); if (!o) return;
    if (o === 'correr') correr(fase === 'fin'); else if (o === 'sala') { op.sala(); pon('sala'); } else if (o === 'pausa' || o === 'sigue') op.pausa(o === 'pausa'); else avisa();
  }
  async function correr(repite) { // la primera carrera lleva el vuelo de entrada; la revancha, no
    P.poda(); corren = [...P.lista].sort((a, b) => a.i - b.i); if (!corren.length) return; pon('carga');
    const ok = await op.correr({ modo: 'tele', pista: P.pista, vueltas: VUELTAS, rivales: PARRILLA - corren.length, dificultad: 'facil', cruce: false, jefe: false, directo: repite, gente: corren.map((p) => ({ id: p.i, nombre: p.nombre, coche: p.coche, color: COLORES[p.i] })) });
    if (!ok) aviso = 'No se ha podido cargar la carrera. Prueba otra vez.'; pon(ok ? 'carrera' : 'sala');
  }
  function pon(f) { fase = f; if (f === 'sala') { P.poda(); tabla = null; corren = []; } avisa(); }
  // A los mandos: en qué punto está el televisor. Al cambiar y una vez por segundo, por si alguno acaba de llegar o se perdió uno
  function avisa() { pinta(); if (!red.codigo) return; const j = P.primero(); red.manda({ t: 'mg', f: fase, j: j?.id || 0, jn: j?.nombre || '', p: P.pista, pn: pistaDe().nombre, l: P.lista.map((p) => ({ id: p.id, i: p.i, n: p.nombre, c: p.coche, cn: cocheDe(p.coche).nombre, z: corren.includes(p) ? 1 : 0, r: tabla?.find((f) => f.id === 'w' + p.i)?.puesto || 0 })) }); }
  setInterval(avisa, 1000);

  const ficha = (i) => { const p = P.lista.find((q) => q.i === i); return p ? `<li class="${p.id ? '' : 'fuera'}" style="--c:${COLORES[i]}"><img src="fotos/coche_${p.coche}.jpg" alt=""><div><b>${esc(p.nombre)}</b><span>${p.id ? esc(cocheDe(p.coche).nombre) : 'Sin conexión'}</span></div></li>` : `<li class="vacio" style="--c:${COLORES[i]}"><div><b>Libre</b><span>Escanea el código</span></div></li>`; };
  const pie = () => { const j = P.primero(); return j ? `<b>${esc(j.nombre)}</b>` : ''; };
  const PANT = {
    sala: () => `<section class="te-qr">${red.codigo ? qr() : '<div class="te-espera">Conectando…<small>Puede tardar hasta un minuto</small></div>'}<p>Apunta con la cámara de tu teléfono</p>${red.codigo ? `<p class="te-cod">Código <b>${esc(red.codigo)}</b></p><small>o abre ${esc(direccion().href.replace(/^https?:\/\/|\?.*$/g, ''))}</small>` : ''}</section>
      <section class="te-lado"><h1>Tu teléfono es el mando</h1>${aviso ? `<p class="te-aviso" role="alert">${esc(aviso)}</p>` : ''}<ul>${[...Array(MAX).keys()].map(ficha).join('')}</ul>
      <div class="te-pista"><img src="fotos/${P.pista}_mini.jpg" alt=""><div><h2>${esc(pistaDe().nombre)}</h2><p>${P.primero() ? pie() + ' elige la pista y empieza desde su teléfono' : 'Quien entre primero elige la pista'}</p></div></div><small>Pulsa OK en el mando de la tele para verlo a pantalla completa y con sonido.</small></section>`,
    fin: () => { const g = tabla.filter((f) => f.jugador); return `<section class="te-fin"><h1>${g[0].eliminado ? 'Gana ' + esc(tabla[0].nombre) : g.length > 1 ? 'Gana ' + esc(g[0].nombre) : g[0].puesto === 1 ? '¡Victoria!' : `${esc(g[0].nombre)}, ${g[0].puesto}.º`}</h1><ol>${tabla.map((f) => `<li${f.jugador ? ` class="yo" style="--c:${COLORES[+f.id.slice(1)]}"` : ''}><b>${f.puesto}</b><span>${esc(f.nombre)}</span><i>${f.eliminado ? 'Eliminado' : tiempoTxt(f.tiempo)}</i></li>`).join('')}</ol><p>${P.primero() ? pie() + ' pide la revancha o cambia de pista desde su teléfono' : 'Escanea el código para seguir'}</p></section><section class="te-qr chico">${qr()}<p class="te-cod"><b>${esc(red.codigo)}</b></p></section>`; },
    pausa: () => `<section class="te-fin"><h1>Pausa</h1><p>${P.primero() ? pie() + ' puede seguir desde su teléfono' : 'Escanea el código para seguir'}</p></section><section class="te-qr chico">${qr()}<p class="te-cod"><b>${esc(red.codigo)}</b></p></section>`,
  };
  function pinta() {
    const h = PANT[fase]?.() || ''; if (h !== visto) { visto = h; raiz.innerHTML = h; raiz.dataset.p = fase; raiz.style.setProperty('--foto', `url("../fotos/${P.pista}.jpg")`); } raiz.hidden = !h; falta();
  }
  // En la vista de quien ha perdido el mando, el código para volver
  const hueco = document.createElement('div'); hueco.id = 'tefalta'; raiz.after(hueco);
  function falta() {
    const ah = performance.now(), q = fase === 'carrera' ? corren.map((p) => (!p.id || ah - p.oido > 2500 && ah - tInicio > 4000 ? 1 : 0)) : [], f = q.includes(1) ? q.join() + red.codigo : ''; if (f === faltan) return; faltan = f;
    hueco.innerHTML = f ? q.map((x, k) => `<div>${x ? `<div style="--c:${COLORES[corren[k].i]}">${qr()}<p><b>${esc(corren[k].nombre)}, sin mando</b>El coche sigue solo. Para volver: <b>${esc(red.codigo)}</b></p></div>` : ''}</div>`).join('') : '';
  }
  let tInicio = 0;
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { document.documentElement.requestFullscreen?.().catch(() => {}); despierta(); });
  return {
    abre() { red.abre(); pinta(); despierta(); },
    get red() { return red; }, get puestos() { return P; }, get fase() { return fase; }, ordena,
    empieza() { tInicio = performance.now(); },
    lee: (i) => P.lee(corren[i], performance.now()),
    pausada(b) { pon(b ? 'pausa' : 'carrera'); },
    fin(t) { tabla = t; pon('fin'); },
    // Diez veces por segundo, lo que cada mando enseña en sus botones
    emite(dt, datos) { if ((tE -= dt) > 0) return; tE = 0.1; red.manda({ t: 'me', l: datos().map((d, i) => [corren[i].id, ...d]) }); },
  };
}
