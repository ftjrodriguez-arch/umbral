// mando.js — El teléfono como mando del televisor (mando.html): palanca, botones y órdenes. No dibuja el mundo ni carga three.js.
import { giro } from './ui/giro.js';
import { crearControles } from './ui/controles.js';
import { dibujo, icono, TIPO_ARMA, CORTO } from './ui/iconos.js';
import { despierta } from './ui/despierta.js';
import { crearRed } from './red.js';
import { COLORES, empaqueta } from './nucleo/mando.js';
const NUBE = 'umbral-salas.onrender.com', Q = new URLSearchParams(location.search), SERVIDOR = Q.has('wifi') || !NUBE ? location.host : NUBE, $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mem = (caja, k, v) => { try { if (v === undefined) return window[caja].getItem(k) || ''; window[caja].setItem(k, v); } catch { /* sin almacenamiento */ } return ''; };
let clave = mem('localStorage', 'umbral.mando'); if (!clave) mem('localStorage', 'umbral.mando', clave = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('')); // con ella, el televisor te devuelve tu coche

const aj = { controles: { autoAcelerar: false, tactil: { palanca: 'semi', nombres: true } } }, controles = crearControles(aj), raiz = $('#mando');
let nombre = mem('localStorage', 'umbral.nombre'), codigo = /^[A-Z]{4}$/i.test(Q.get('sala') || '') ? Q.get('sala').toUpperCase() : '', dentro = false, aviso = '', tele = 0, tSaludo = 0, G = null, E = null, visto = '';
const yo = () => G?.l.find((p) => p.id === red.yo), jugando = () => G?.f === 'carrera' && !!yo()?.z;
const red = crearRed({
  hola() { if (dentro && !red.codigo) red.entra('entra', codigo); },
  pares: (g) => g.filter((x) => x.tv).slice(-1), // solo con el televisor; si acaba de volver, el último
  sala(m) { aviso = ''; codigo = m.c; mem('sessionStorage', 'umbral.mando.sala', codigo); const t = m.gente.filter((g) => g.tv).pop()?.id || 0; if (!t) G = E = null; if (t !== tele || !yo()) { tele = t; saluda(); } pinta(); },
  nosala(m) { red.codigo = ''; dentro = false; aviso = m.m; pinta(); },
  corte() { tele = 0; G = E = null; pinta(); },
  mg(m) { G = m; if (!yo() && performance.now() - tSaludo > 1500) saluda(); pinta(); },
  me(m) { E = m.l.find((x) => x[0] === red.yo) || null; marca(); },
}, SERVIDOR, SERVIDOR === location.host && Q.has('wifi') ? [] : ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478']);
red.ficha = { nombre, coche: '', mando: 1 };
function saluda() { if (tele) { tSaludo = performance.now(); red.manda({ t: 'mh', k: clave, n: nombre }); } }
function entra() {
  aviso = !nombre.trim() ? 'Escribe tu nombre.' : !/^[A-Z]{4}$/.test(codigo) ? 'El código de la tele tiene cuatro letras.' : ''; if (aviso) { pinta(); return; }
  mem('localStorage', 'umbral.nombre', nombre); red.ficha.nombre = nombre; dentro = true; despierta(); pinta(); if (red.yo) red.entra('entra', codigo); else red.abre();
}

const boton = (o, texto, v = '', clase = '', etiqueta = '') => `<button type="button" data-o="${o}" data-v="${v}" class="${clase}"${etiqueta ? ` aria-label="${etiqueta}"` : ''}>${texto}</button>`, pasa = (o, texto, que) => `<div class="ma-pasa">${boton(o, '‹', -1, '', que + ' anterior')}<b>${esc(texto)}</b>${boton(o, '›', 1, '', que + ' siguiente')}</div>`;
function pantalla() {
  if (!dentro) return `<h1>Mando</h1>${aviso ? `<p class="ma-nota" role="alert">${esc(aviso)}</p>` : ''}<label>Tu nombre<input type="text" data-a="nombre" maxlength="12" autocomplete="off" enterkeyhint="done" value="${esc(nombre)}"></label><label>Código de la tele<input type="text" data-a="codigo" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(codigo)}"></label>${boton('entra', 'Entrar', '', 'grande')}`;
  if (!G) return `<h1>${tele ? 'Entrando…' : red.yo ? 'Buscando la tele…' : 'Conectando…'}</h1><p class="ma-nota">${red.codigo && !tele ? 'La tele se ha desconectado. Déjala abierta: volverás solo.' : 'Puede tardar hasta un minuto.'}</p>${boton('fuera', 'Cambiar el código')}`;
  const p = yo(), j = G.j === red.yo, otro = `<p class="ma-nota">${esc(G.jn)} lo decide desde su teléfono.</p>`; if (!p) return G.l.length >= 3 ? '<h1>No cabes</h1><p class="ma-nota">Ya hay tres mandos. Si alguno se va, entras tú.</p>' : '<h1>Entrando…</h1>';
  if (G.f === 'sala') return `<h1>${esc(p.n)}</h1><div class="ma-coche"><img src="fotos/coche_${esc(p.c)}.jpg" alt="">${pasa('coche', p.cn, 'Coche')}</div><div class="ma-coche"><img src="fotos/${esc(G.p)}_mini.jpg" alt="">${j ? pasa('pista', G.pn, 'Pista') : `<div class="ma-pasa"><b>${esc(G.pn)}</b></div>`}</div>${j ? boton('correr', `Empezar${G.l.length > 1 ? ` los ${G.l.filter((q) => q.id).length}` : ''}`, '', 'grande') : `<p class="ma-nota">${esc(G.jn)} elige la pista y empieza.</p>`}`;
  if (G.f === 'carga') return '<h1>Mira la tele</h1><p class="ma-nota">Pulgar izquierdo: arriba acelera, a los lados gira. Pulgar derecho: disparos, nitro y freno.</p>';
  if (G.f === 'carrera') return '<h1>Carrera en marcha</h1><p class="ma-nota">Entras en la próxima.</p>';
  if (G.f === 'pausa') return `<h1>Pausa</h1>${j ? boton('sigue', 'Seguir', '', 'grande') + boton('sala', 'Dejar la carrera') : otro}`;
  return `<h1>${p.r ? `${esc(p.n)}, ${p.r | 0}.º` : esc(p.n)}</h1>${j ? boton('correr', 'Revancha', '', 'grande') + boton('sala', 'Cambiar de pista') : otro}`;
}
function pinta() {
  const p = yo(), mando = dentro && jugando(); document.body.classList.toggle('en-carrera', mando); if (G?.f === 'sala' || G?.f === 'carga') document.body.classList.remove('sin-vidas'); /* solo otra carrera devuelve los botones */ document.body.classList.toggle('manda', !!G && G.j === red.yo); document.body.style.setProperty('--yo', COLORES[p?.i] || '#ffb52e');
  const h = mando ? 'mando' : pantalla(); if (h === visto) return; visto = h;
  if (mando) {
    if (!$('#tactil')) dispatchEvent(new Event('touchstart')); // monta la palanca y los botones sin esperar al primer toque
    raiz.innerHTML = `<div class="ma-estado"><b>${esc(p.n)}</b><div class="ma-puesto"><span></span><i>.º</i></div><div class="ma-vida" role="meter" aria-label="Blindaje" aria-valuemin="0" aria-valuemax="100"><u></u></div><em class="h-vidas"><i></i><i></i><i></i></em></div><p class="ma-fuera" role="status">Eliminado. Mira la tele.</p>`; E = null; armas = '';
  } else raiz.innerHTML = h;
  giro.pon(mando); controles.tactil(mando); // de pie, el mando se dibuja girado; los menús no, que hay que escribir
}
// Munición, recarga y nitro en los propios botones, como en el juego
let armas = '';
function marca() {
  if (!E || !visto || visto !== 'mando') return; const [, puesto, , vida, nitro, A, vidas] = E, H = ['frontal', 'techo', 'trasero'];
  document.querySelectorAll('#mando .h-vidas i').forEach((n, i) => n.classList.toggle('off', i >= vidas));
  if (vidas === 0 !== document.body.classList.contains('sin-vidas')) { document.body.classList.toggle('sin-vidas', vidas === 0); if (vidas === 0) navigator.vibrate?.(400); }
  if (A.map((a) => a[0]).join() !== armas) { armas = A.map((a) => a[0]).join(); A.forEach(([a], i) => { const q = $(`#tactil [data-b=${H[i]}]`); for (const c of [...q.classList]) if (c.startsWith('a-')) q.classList.remove(c); q.classList.toggle('vacio', !a); if (a) q.classList.add('a-' + TIPO_ARMA[a]); q.innerHTML = a ? `${dibujo(a)}<s></s><b></b><em>${CORTO[a]}</em>` : `${icono(H[i])}<b></b><em>Vacío</em>`; }); }
  A.forEach(([a, n, f], i) => { if (!a) return; const q = $(`#tactil [data-b=${H[i]}]`), t = n > 0 ? String(n) : '…'; const b = q.querySelector('b'); if (b.textContent !== t) { q.classList.toggle('cargada', b.textContent === '…' && n > 0); b.textContent = t; } q.classList.toggle('recarga', n <= 0); q.style.setProperty('--f', f); });
  $('#tactil [data-b=nitro]').style.setProperty('--f', nitro); $('.ma-puesto span').textContent = puesto; $('.ma-vida u').style.transform = `scaleX(${vida})`; $('.ma-vida').setAttribute('aria-valuenow', Math.round(vida * 100));
}
raiz.addEventListener('click', (ev) => {
  const q = ev.target.closest('[data-o]'); if (!q) return; const { o, v } = q.dataset; document.documentElement.requestFullscreen?.().catch(() => {});
  if (o === 'entra') entra(); else if (o === 'fuera') { dentro = false; red.deja(); pinta(); } else red.manda({ t: 'mo', o, v: +v });
});
raiz.addEventListener('input', (ev) => { if (ev.target.dataset.a === 'nombre') nombre = ev.target.value; else codigo = ev.target.value.trim().toUpperCase(); });
raiz.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.dataset.a) { ev.target.blur(); entra(); } });

// Lo que se pulsa: al cambiar, enseguida y repetido 80 ms por si se pierde alguno (el canal rápido no repite); si no, un latido cada 100 ms
let ult = '', tC = 0, tM = 0;
(function late() {
  requestAnimationFrame(late); if (!jugando()) return; const e = controles.leer(), m = empaqueta(e), f = m.join(), ah = performance.now(); if (f !== ult) { ult = f; tC = ah; }
  if (ah - tM > (ah - tC < 80 ? 14 : 100)) { tM = ah; red.manda({ t: 'mi', e: m }); }
  for (const o of ['camara', 'camaraAtras', 'volver', 'pausa']) if (e[o]) red.manda({ t: 'mo', o });
})();
window.listo = true; if (Q.has('qa')) window.__mando = { red, get G() { return G; }, get E() { return E; } };
if (codigo && nombre && mem('sessionStorage', 'umbral.mando.sala') === codigo) entra(); else pinta(); // al recargar, vuelve sin preguntar
