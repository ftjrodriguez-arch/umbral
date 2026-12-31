// menu.js — Todas las pantallas. Trabaja con una copia del perfil; cada cambio llama a alGuardar(perfil).
import * as G from '../nucleo/garaje.js';
import { crearTrazado } from '../nucleo/trazado.js';
import { armaEnNivel } from '../nucleo/armas.js';
import { jefePara, vidaJefe } from '../nucleo/jefe.js';
import { icono, mapaSvg, TIPO_ARMA } from './iconos.js';
import { tiempoTxt } from './hud.js';
import { qrSvg } from '../nucleo/qr.js';
import { claveFantasma } from '../nucleo/fantasma.js';
import { sigue } from '../nucleo/sigue.js';

const NOMBRE_SUP = { asfalto: 'asfalto', mojado: 'mojado', nieve: 'nieve', arena: 'arena', ceniza: 'ceniza', fondo: 'fondo marino', luna: 'polvo lunar' };
const TIPO_COCHE = { coche: 'Coche', moto: 'Moto', tres: 'Tres ruedas', futuro: 'Futurista' };
const NOMBRE_HUECO = { frontal: 'Frontal', techo: 'Techo', trasero: 'Trasero' };
const TXT_EFECTOS = {
  ruido: ['Ruido procedural', 'Manchas y grano: el suelo deja de ser liso'],
  rugosidad: ['Mapa de rugosidad', 'Zonas pulidas que brillan y zonas mates'],
  sombras: ['Sombras suaves', 'Los coches se apoyan en la calzada'],
  reflejo: ['Reflejo planar', 'Agua y asfalto mojado devuelven las luces'],
  fresnel: ['Borde Fresnel', 'Un filo de luz recorta los contornos'],
  resplandor: ['Resplandor emisivo', 'Faros, neón y lava derraman luz'],
  normales: ['Mapa de normales', 'Relieve y grietas sin más polígonos'],
  oclusion: ['Oclusión ambiental', 'Rincones y bajos se oscurecen'],
  subsuperficial: ['Dispersión subsuperficial', 'La nieve y las hojas dejan pasar el sol'],
  causticas: ['Cáusticas', 'Redes de luz que se mueven bajo el agua'],
  niebla: ['Niebla volumétrica', 'Lo lejano se pierde en el aire'],
  tono: ['Tono fílmico', 'El cielo no se quema y los colores asientan'],
  rebote: ['Luz rebotada', 'El suelo, los muros y los neones tiñen lo que tienen al lado'],
  profundidad: ['Profundidad de campo', 'Enfoca el coche y suaviza lo que queda lejos o muy cerca'],
  destrozos: ['Marcas y destrozos', 'Agujeros de bala, quemaduras, piezas que saltan y conos que vuelan'],
  tormenta: ['Tormenta', 'La lluvia va y viene, con rayos. Aviso: hay destellos']
};
const ACCIONES = { acelerar: 'Acelerar', frenar: 'Frenar', izquierda: 'Izquierda', derecha: 'Derecha', mano: 'Freno de mano', nitro: 'Nitro', frontal: 'Arma frontal', techo: 'Arma de techo', trasero: 'Arma trasera', camara: 'Cámara', atras: 'Mirar atrás', volver: 'Volver a la pista', pausa: 'Pausa' };
export const nombreTecla = (c) => ({ Space: 'Espacio', ShiftLeft: 'Mayús izq.', ShiftRight: 'Mayús der.', ArrowUp: 'Arriba', ArrowDown: 'Abajo', ArrowLeft: 'Izq.', ArrowRight: 'Der.', Escape: 'Esc', Enter: 'Intro', ControlLeft: 'Ctrl izq.', ControlRight: 'Ctrl der.', Tab: 'Tab' }[c] || c.replace(/^(Key|Digit|Numpad)/, ''));
const din = (n) => `<span class="din">${icono('dinero')}${Math.round(n).toLocaleString('es-ES')}</span>`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CAMARAS = [[1, '1.ª persona'], [0, '3.ª persona'], [5, 'Satélite'], [3, 'Aérea'], [4, 'Capó'], [2, 'De perfil']];
const DE_CAMARA = { 1: 'A los mandos, desde dentro del vehículo.', 0: 'Detrás del vehículo.', 5: 'Desde arriba del todo, como un mapa que te sigue.', 3: 'Alta y por detrás: se ve el coche y lo que viene.', 4: 'Sobre el morro.', 2: 'Desde un lado.' };
const DIF = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' };
const hayAlmacen = () => { try { localStorage.setItem('umbral.prueba', '1'); localStorage.removeItem('umbral.prueba'); return true; } catch { return false; } };
function fantasmaDe(p) { try { const f = JSON.parse(localStorage.getItem(claveFantasma(p))); return f?.texto ? f : null; } catch { return null; } }

// Una copia de partida viene de fuera: se exige que lo parezca y se descarta lo que no esté en el catálogo
export function leerCopia(texto, D) {
  let g;
  try { g = JSON.parse(texto); } catch { return null; }
  if (g?.v !== 1 || typeof g.dinero !== 'number' || !g.coches || typeof g.coches !== 'object' || Array.isArray(g.coches)) return null;
  const p = G.cargarPerfil(texto, D), hay = (l, id) => l.some((x) => x.id === id);
  for (const [id, c] of Object.entries(p.coches)) {
    const def = D.coches.find((x) => x.id === id);
    if (!def) { delete p.coches[id]; continue; }
    if (!def.colores.includes(c.color)) c.color = null;
    c.neumaticos = c.neumaticos.filter((n) => hay(D.mejoras.neumaticos, n));
    if (!c.neumaticos.includes(c.neumatico)) c.neumatico = 'calle';
    for (const h of G.HUECOS) if (c.huecos[h] && !hay(D.armas, c.huecos[h])) c.huecos[h] = null;
  }
  for (const id of Object.keys(p.armas)) if (!hay(D.armas, id)) delete p.armas[id];
  if (!p.coches[p.coche]) p.coche = 'cuna';
  if (p.copa && D.copas && !hay(D.copas, p.copa.id)) p.copa = null;
  return p;
}

export function crearMenu(raiz, op) {
  const D = op.datos;
  let perfil = structuredClone(op.perfil), pantalla = null, info = {}, aviso = '';
  const E = { pista: D.pistas[0].id, vueltas: 2, rivales: 5, dificultad: 'facil', cruce: true, garaje: 'coches', coche: perfil.coche, tipo: 'todos', hueco: 'frontal', ajustes: 'camara', volverA: 'inicio', escuchando: null, probar: null, jugadores: 1, coche2: D.coches.find((c) => c.id !== perfil.coche).id };
  const conTeclado = matchMedia('(any-pointer: fine)').matches, conDedos = matchMedia('(any-pointer: coarse)').matches; // dos jugadores necesitan teclado o mandos
  E.enQue = conDedos ? 'movil' : 'pc';
  // Jugar juntos: yo 0 = aún sin conexión; codigo '' = todavía en ninguna sala
  const S = { salas: [], gente: [], yo: 0, codigo: '', aviso: '', coche: perfil.coche, nombre: '', invita: op.sala?.invita || '' }; try { S.nombre = localStorage.getItem('umbral.nombre') || ''; } catch { /* sin almacenamiento */ }
  const mapas = {}, almacen = hayAlmacen();
  // Los módulos de copa y retos son opcionales: sin ellos, sus pantallas lo dicen y el resto funciona
  let copa = null, retos = null, pendiente = null, pide = null; // pide: la pregunta del jefe que está en pantalla
 
  const cargaModulo = (n) => import(`../nucleo/${n}.js`).catch(() => null);
  Promise.all([cargaModulo('copa'), cargaModulo('retos')]).then(([c, r]) => { copa = c; retos = r; if (pantalla === 'copas' || pantalla === 'retos') pintar(); });
  // Fuera del menú, para que repintar no los corte: la cortina de cada cambio de pantalla y el rótulo del coche del tráiler
  const cortina = document.createElement('div'), cartel = document.createElement('div'); cortina.id = 'cortina'; cortina.innerHTML = '<i></i><i></i><i></i>'; cartel.id = 'cartel'; for (const q of [cortina, cartel]) { q.setAttribute('aria-hidden', 'true'); raiz.after(q); }
  if (op.estrella) cartel.innerHTML = `<small>El más rápido</small><b>${esc(op.estrella.nombre)}</b><span><u>0</u> km/h</span>`;
  const corre = () => { cortina.className = ''; void cortina.offsetWidth; cortina.className = 'va'; };
  let conCartel = false, tMapa = 0, asoma = false, viva = false, saluda = false; // saluda: recién llegado al inicio, la bienvenida del faro sea cual sea el mapa elegido
  function plano(b, repite) {
    conCartel = b; if (repite && pantalla === 'inicio' && !asoma) paisaje(); b &&= pantalla === 'inicio' && !asoma && !!op.estrella; if (cartel.classList.contains('on') === b) return; cartel.classList.toggle('on', b); if (!b) return;
    const u = cartel.querySelector('u'), t0 = performance.now(), sube = () => { const k = reducido() ? 1 : Math.min(1, (performance.now() - t0) / 1100); u.textContent = Math.round(op.estrella.kmh * (1 - (1 - k) ** 3)); if (k < 1 && cartel.classList.contains('on')) requestAnimationFrame(sube); }; sube();
  }
  // La portada: el paisaje del mapa elegido unos segundos, luego el tráiler entero, y vuelta a empezar
  function paisaje() { clearTimeout(tMapa); asoma = true; plano(false); ponerFondo(); const sigue = () => { if (op.vestido && !op.vestido()) { tMapa = setTimeout(sigue, 700); return; } /* aún sin texturas: sigue la foto */ asoma = false; if (pantalla === 'inicio') { corre(); op.alTrailer?.(); ponerFondo(); } }; tMapa = setTimeout(sigue, saluda || E.pista === 'costa' ? 20000 : 7000); } // la cornisa, tres pasadas del faro
  const voz = document.createElement('p');
  voz.className = 'sr'; voz.setAttribute('aria-live', 'polite'); raiz.after(voz);
  const mapa = (p) => mapas[p.id] ||= mapaSvg(crearTrazado(p));
  const reducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  raiz.classList.add('menu');
  raiz.hidden = true;

  const guardar = () => op.alGuardar?.(structuredClone(perfil));
  const avisarAjustes = () => {
    const a = structuredClone(perfil.ajustes);
    if (reducido()) { a.imagen.sacudida = a.imagen.desenfoque = false; a.imagen.suavizar = true; }
    op.alAjustes?.(a);
  };
  const enGaraje = [...D.coches].sort((a, b) => !b.precio - !a.precio); // primero los que se tienen desde el principio
  function vitrina() {
    if (pantalla === 'jefe') { op.alVitrina?.({ jefe: pide.def }); return; }
    if (pantalla === 'sala' && S.gente.length) { const L = S.gente.map((g, i) => { const c = D.coches.find((x) => x.id === g.coche) || D.coches[0]; return { cocheId: c.id, color: c.colores[i % c.colores.length], nombre: g.nombre, huecos: G.conTorreta(c, { frontal: 'ametralladora', techo: 'misil', trasero: 'mina' }), yo: g.id === S.yo }; }); op.alVitrina?.({ lista: L.sort((a, b) => b.yo - a.yo) }); return; } // el tuyo, delante
    if (pantalla !== 'garaje') { op.alVitrina?.({ trailer: 1 }); return; }
    const id = pantalla === 'garaje' ? E.coche : perfil.coche, c = perfil.coches[id];
    op.alVitrina?.({ taller: 1, cocheId: id, color: G.colorDe(perfil, id, D), huecos: c ? { ...c.huecos } : { frontal: null, techo: null, trasero: null } });
  }
  function transaccion(r) {
    if (r.ok) { perfil = r.perfil; aviso = ''; guardar(); vitrina(); } else aviso = r.motivo;
    pintar();
  }

  const boton = (acc, texto, { v = '', clase = '', off = false, pulsado = null, etiqueta = '' } = {}) =>
    `<button type="button" class="${clase}" data-a="${acc}" data-v="${esc(v)}"${off ? ' disabled' : ''}${pulsado === null ? '' : ` aria-pressed="${pulsado}"`}${etiqueta ? ` aria-label="${esc(etiqueta)}"` : ''}>${texto}</button>`;
  const cabecera = (titulo, volver = true, extra = '') => `<header class="cab">${volver ? boton('volver', 'Volver', { clase: 'volver' }) : ''}<h1><span>${titulo}</span></h1>${extra}</header>`;
  // Lo que cuesta, o de quién es, en una placa; y lo que queda de prueba
  const placa = (c) => `<em class="placa">${perfil.coche === c.id ? 'En uso' : perfil.coches[c.id] ? 'Tuyo' : din(c.precio)}</em>`;
  const dePrueba = (n) => n ? `<span class="pre">Prueba: </span>${n === 1 ? 'queda' : 'quedan'} ${n} de ${D.mejoras.pruebas}` : `${icono('candado')}<span class="en2">Pruebas </span>agotadas`;
  const nuevo = (p) => p.nuevo && !perfil.records[p.id] ? '<i class="marca-nuevo">Nuevo</i>' : ''; // mapa recién puesto y sin marca
  const saldo = () => `<div class="saldo">${din(perfil.dinero)}</div>`;
  const pestanas = (acc, lista, activa) => `<nav class="pest">${lista.map(([id, n]) => boton(acc, n, { v: id, pulsado: id === activa })).join('')}</nav>`;
  const nombreDe = (lista, id) => lista.find((x) => x.id === id)?.nombre || id;
  const trazo = (p) => { const m = mapa(p); return `<svg viewBox="0 0 100 100" aria-hidden="true"><path class="m-base" d="${m.todo}Z"/><path class="m-tunel" d="${m.tunel}"/><circle cx="${m.meta.x}" cy="${m.meta.y}" r="3"/></svg>`; };
  // La foto del mapa elegido llena el fondo. Vive fuera del menú para que repintar no la haga parpadear
  const fondo = document.createElement('div'); fondo.id = 'fondo'; fondo.hidden = true; raiz.before(fondo);
  function ponerFondo() {
    fondo.hidden = !(['pistas', 'crono'].includes(pantalla) || asoma && pantalla === 'inicio'); const faro = pantalla === 'inicio' && (saluda || E.pista === 'costa'); viva = !fondo.hidden && faro && !!op.portada?.(); fondo.classList.toggle('viva', viva); if (fondo.hidden) return;
    const v = faro ? 'portada' : E.pista; let im = fondo.querySelector(`[data-v="${v}"]`); // en la bienvenida, la cornisa al anochecer: primero quieta y, en cuanto puede, viva (mundo/portada.js)
    if (!im) { im = new Image(); im.alt = ''; im.dataset.v = v; im.src = `fotos/${v}.jpg`; fondo.append(im); }
    im.decode().catch(() => {}).then(() => { for (const x of fondo.children) x.classList.toggle('on', x.dataset.v === v && !viva); });
  }
  const enHorizontal = (solo) => op.giro?.sirve ? boton('control', (solo ? '' : icono('girar')) + (perfil.ajustes.controles.horizontal ? 'Ver en vertical' : 'Jugar en horizontal'), { v: 'horizontal', clase: 'juntos' }) : '';
  const conmutador = (acc, v, titulo, detalle, on) => `<button type="button" role="switch" class="conm" aria-checked="${!!on}" data-a="${acc}" data-v="${v}"><i></i><span><b>${titulo}</b><small>${detalle}</small></span></button>`;
  const sinJefe = (id) => !!D.pistas.find((q) => q.id === id)?.gigante; // en la muralla el coloso hace de jefe: ni se pregunta ni hay interruptor
  const conmJefe = () => perfil.quiereJefe === null || sinJefe(E.pista) ? '' : conmutador('jefeFinal', '', 'Jefe final', 'Sale en la última vuelta', perfil.quiereJefe);
  const opciones = (etiqueta, acc, lista, actual) => `<div class="opc"><span>${etiqueta}</span><div>${lista.map(([v, n]) => boton(acc, n, { v, pulsado: String(v) === String(actual) })).join('')}</div></div>`;

  // Controles del teléfono: la palanca, dónde va cada botón y qué arma dispara cada uno
  const tactilHtml = (q) => { const h = perfil.coches[perfil.coche].huecos; return opciones('Palanca', 'palanca', [['semi', 'Semitransparente'], ['toque', 'Solo al tocar'], ['invisible', 'Invisible']], q.palanca) +
    '<p>Apoya el pulgar y muévelo: arriba acelera, abajo frena, a los lados gira.</p>' + opciones('Pulgar de la palanca', 'zurdo', [['', 'Izquierdo'], [1, 'Derecho']], q.zurdo ? 1 : '') +
    (conDedos ? boton('colocar', 'Mover y agrandar los botones', { clase: 'grande' }) : '<p class="nota">Abre el juego en el teléfono para mover los botones.</p>') + conmutador('nombres', '', 'Nombres en los botones', 'Balas, misil, cohetes, mina…', q.nombres) +
    `<h2>Botones de disparo</h2>${G.HUECOS.map((k) => `<div class="fila arma"><span class="ico">${icono(h[k] ? TIPO_ARMA[h[k]] : k)}</span><div class="nombre"><b>${h[k] ? nombreDe(D.armas, h[k]) : 'Vacío'}</b><small>${ACCIONES[k]}</small></div>${E.volverA === 'pausa' ? '' : boton('aArmas', h[k] ? 'Cambiar' : 'Poner arma', { v: k, etiqueta: `${ACCIONES[k]}: cambiar en el garaje` })}</div>`).join('')}`; };

  const comoCambia = (p) => { const otro = D.pistas.find((q) => q.tema === p.cruce && !q.portales); return p.abierto ? 'Cambia de escenario de golpe' : p.portales ? 'Los portales cambian de mundo' : otro ? 'Cruza a ' + otro.nombre : 'La segunda vuelta, de noche'; };

  const PANT = {
    inicio() {
      const p = D.pistas.find((q) => q.id === E.pista), r = perfil.records[p.id];
      return `<div class="inicio"><h1 class="logo"><span>UMBRAL</span></h1><p class="lema">Cruza el túnel. La carretera sigue; el mundo, no.</p>
      <nav class="principal">${boton('ir', `Correr<small>${p.nombre}</small>`, { v: 'pistas', clase: 'grande' })}<div class="modos">${enHorizontal()}${op.sala ? boton('ir', icono('juntos') + 'Jugar juntos', { v: 'salas', clase: 'juntos' }) : ''}${op.sala && !matchMedia('(pointer: coarse)').matches ? boton('tele', icono('tele') + 'Jugar en la tele', { clase: 'juntos' }) : ''}${[['copas', 'copa', 'Campeonato'], ['crono', 'crono', 'Contrarreloj'], ['garaje', 'garaje', 'Garaje'], ['retos', 'retos', 'Retos'], ['controles', 'controles', 'Controles'], ['ajustes', 'ajustes', 'Ajustes']].map(([v, i, n]) => boton('ir', icono(i) + n, { v })).join('')}${op.instalable?.() ? boton('instalar', icono('instalar') + 'Instalar la app') : ''}</div></nav>
      ${almacen ? '' : '<p class="nota">Este navegador no deja guardar: la partida se perderá al cerrar.</p>'}${saldo()}</div>
      <section class="mapas t-${p.tema}" aria-label="Mapas"><div class="elegido">${trazo(p)}<div><h2>${p.nombre}</h2><b>${p.condicion}</b><p>${p.resumen}</p><small>${r?.vuelta ? 'Mejor vuelta ' + tiempoTxt(r.vuelta) : 'Sin marca'}</small></div></div>
        <div class="tira">${D.pistas.map((q) => `<button type="button" class="t-${q.tema}" data-a="pista" data-v="${q.id}" aria-pressed="${q.id === E.pista}"><img src="fotos/${q.id}_mini.jpg" alt="" width="320" height="180">${nuevo(q)}<span>${q.nombre}</span></button>`).join('')}</div></section>${op.version?.nueva ? `<div class="version" role="alertdialog" aria-label="Versión nueva"><b>${op.version.poniendo ? 'Actualizando…' : 'Hay una versión nueva'}</b>${boton('actualizar', 'Actualizar', { off: op.version.poniendo, clase: 'si' })}${boton('luego', 'Ahora no', { off: op.version.poniendo })}</div>` : ''}`;
    },

    salas() {
      const lista = S.salas.map((x) => `<div class="fila"><div class="nombre"><b>Sala de ${esc(x.nombre)}</b><small>${x.n === 1 ? '1 jugador' : x.n + ' jugadores'} · código ${esc(x.c)}</small></div>${boton('unirse', 'Entrar', { v: x.c, off: x.n >= 8, etiqueta: `Entrar en la sala de ${x.nombre}` })}</div>`).join('');
      return `${cabecera('Jugar juntos')}<div class="panel lista"><label class="opc"><span>Tu nombre</span><input type="text" data-a="nombre" data-v="" maxlength="12" autocomplete="off" enterkeyhint="done" value="${esc(S.nombre)}" placeholder="Escríbelo"></label>
        ${S.aviso ? `<p class="nota" role="alert">${esc(S.aviso)}</p>` : ''}${!S.yo ? '<p class="nota">Conectando… Puede tardar hasta un minuto.</p>' : `${S.invita ? `<p class="nota">Te han invitado. Escribe tu nombre y entra. Al entrar se abre tu micrófono; puedes silenciarlo.</p>${boton('unirse', `Entrar en la sala ${S.invita}`, { v: S.invita, clase: 'grande' })}` : ''}${boton('crearSala', 'Crear una sala', { clase: S.invita ? '' : 'grande' })}
        <h2>Salas en tu red</h2>${lista || '<p class="nota busca"><i class="radar"></i>Ninguna todavía. Cuando alguien de tu misma wifi cree una, saldrá aquí sola.</p>'}
        <div class="opc"><span>¿No sale? Entra con su código</span><div><input type="text" data-a="codigo" data-v="" maxlength="4" size="5" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Código de la sala" value="${esc(S.escrito || '')}">${boton('conCodigo', 'Entrar')}</div></div>`}</div>`;
    },

    sala() {
      const pasa = (acc, texto, que) => `<div>${boton(acc, '‹', { v: -1, etiqueta: que + ' anterior' })}<b class="pasa">${texto}</b>${boton(acc, '›', { v: 1, etiqueta: que + ' siguiente' })}</div>`, cab = cabecera(S.jefe ? `Sala de ${esc(S.jefe)}` : 'Sala');
      if (!S.yo || !S.gente.length) return `${cab}<div class="panel lista"><p class="nota">Se ha cortado la conexión. Volviendo a la sala…</p></div>`;
      const jefe = S.gente[0], manda = jefe.id === S.yo;
      const invita = S.gente.length < 8 ? `<div class="fila invita">${qrSvg(op.sala.invitacion(S.codigo), 'Código QR para entrar en esta sala')}<div class="nombre"><b>Invita con el QR</b><small>Que apunten aquí con la cámara de su teléfono y abran el enlace: entran directos en esta sala.</small></div></div>` : '';
      return `${cab}<div class="panel lista"><h2>${S.gente.length === 1 ? '1 jugador' : S.gente.length + ' jugadores'} · código <b class="cod">${esc(S.codigo)}</b></h2>${manda ? invita : ''}
        <div class="pilotos">${S.gente.map((g, i) => { const c = D.coches.find((x) => x.id === g.coche) || D.coches[0]; return `<div class="fila piloto${g.id === S.yo ? ' sel' : ''}" style="--c:${c.colores[i % c.colores.length]}"><em>${i + 1}</em><div class="nombre"><b>${esc(g.nombre)}${g.id === S.yo ? ' <i>tú</i>' : ''}</b><small>${c.nombre}</small></div></div>`; }).join('')}${S.gente.length < 8 ? `<div class="fila piloto libre"><em>${S.gente.length + 1}</em><div class="nombre"><b>Esperando<i>.</i><i>.</i><i>.</i></b><small>Sitio libre</small></div></div>` : ''}</div>
        <div class="opc"><span>Tu vehículo</span>${pasa('miCoche', nombreDe(D.coches, S.coche), 'Vehículo')}</div>${opciones('Cámara', 'vista', CAMARAS, perfil.ajustes.imagen.vista)}
        ${conmutador('voz', '', 'Hablar con la sala', S.voz ? 'Tu micrófono está abierto: todos te oyen. Mejor con auriculares' : 'Tu micrófono está cerrado. A ellos sí les oyes', S.voz)}${S.vozMal ? `<p class="nota" role="alert">${esc(S.vozMal)}</p>` : ''}
        ${manda ? `<div class="opc"><span>Pista</span>${pasa('otraPista', nombreDe(D.pistas, E.pista), 'Pista')}</div>${opciones('Vueltas', 'vueltas', [1, 2, 3, 5].map((v) => [v, v]), E.vueltas)}${opciones('Rivales', 'rivales', [0, 3, 5, 7].map((v) => [v, v]), E.rivales)}${opciones('Dificultad', 'dificultad', [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']], E.dificultad)}${conmutador('cruce', '', 'Cruzar de mundo', 'El túnel cambia el escenario', E.cruce)}${conmJefe()}
          ${boton('empezarSala', S.gente.length > 1 ? 'Empezar' : 'Empezar (estás solo)', { clase: 'grande' })}` : `<p class="nota">Cuando estéis todos, ${esc(jefe.nombre)} empieza la carrera.</p>${invita}`}
        <p class="nota">Todos corren con las mismas mejoras y armas. Sin premio, récord ni retos.</p></div>`;
    },

    instalar() {
      const ios = /iPhone|iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
      return `${cabecera('Instalar la app')}<div class="panel tablero"><p>${ios ? 'En iPhone y iPad se instala desde Safari:' : 'Este navegador no abre la instalación solo. Desde su menú:'}</p><ol class="pasos">${(ios ? ['Abre esta página en Safari.', 'Toca el botón Compartir, el cuadrado con una flecha hacia arriba.', 'Elige «Añadir a pantalla de inicio» y toca «Añadir».'] : ['Abre el menú del navegador, los tres puntos o las tres rayas.', 'Elige «Instalar aplicación» o «Añadir a pantalla de inicio».', 'Si no aparece, prueba con Chrome o con Edge.']).map((x) => `<li>${x}</li>`).join('')}</ol><p class="nota">Una vez instalado se abre a pantalla completa y se puede correr sin internet. Para jugar juntos sí hace falta conexión.</p></div>`;
    },

    copas() {
      const cab = cabecera('Campeonato', true, saldo());
      if (!copa || !D.copas) return `${cab}<div class="panel tablero"><p class="nota">El campeonato aún no está disponible.</p></div>`;
      const curso = perfil.copa && copa.carreraDeCopa(perfil, D);
      const actual = !curso ? '' : `<section class="fila sel curso"><div class="nombre"><b>${curso.copa.nombre ?? nombreDe(D.copas, perfil.copa.id)} en curso</b><small>Carrera ${curso.ronda} de ${curso.rondas}: ${nombreDe(D.pistas, curso.cfg.pista)}${perfil.copa.jefe ? ' · Jefe final en la última' : ''}</small>
        <small>${copa.tablaDeCopa(perfil).map((f, i) => `${i + 1}.º ${esc(f.nombre)} ${f.suma ?? f.puntos}`).join(' · ')}</small></div>
        <div class="acc">${boton('seguirCopa', 'Continuar', { clase: 'grande' })}${boton('dejarCopa', pendiente === 'dejar' ? 'Confirmar abandono' : 'Abandonar')}</div></section>`;
      const lista = D.copas.map((c) => {
        const r = copa.empezarCopa(perfil, c.id, D), mejor = perfil.copas?.[c.id], en = perfil.copa?.id === c.id;
        return `<div class="fila"><div class="nombre"><b>${c.nombre}${mejor ? ` <i>mejor: ${mejor}.º</i>` : ''}</b><small>${c.resumen}</small>
          <small>${c.pistas.map((id) => nombreDe(D.pistas, id)).join(' › ')} · ${c.vueltas} vueltas · ${DIF[c.dificultad] || c.dificultad}</small>
          <small>Premios: ${c.premios.map((v, i) => `${i + 1}.º ${din(v)}`).join(' ')}</small>${r.ok || en ? '' : `<small class="sig">${esc(r.motivo)}</small>`}</div>
          ${en ? '<em>En curso</em>' : boton('empezarCopa', 'Empezar', { v: c.id, off: !r.ok, etiqueta: `Empezar ${c.nombre}` })}</div>`;
      }).join('');
      return `${cab}<div class="panel tablero">${aviso ? `<p class="nota" role="alert">${esc(aviso)}</p>` : ''}${actual}${lista}</div>`;
    },

    // ¿Con jefe o sin él? La primera vez y al empezar cada copa; después se cambia en Pistas
    jefe() {
      const { def, copa: c } = pide, h = perfil.coches[perfil.coche].huecos, hechas = perfil.jefes?.[def.id];
      return `${cabecera('¿Quieres jefe final?')}<div class="panel lista jefe"><h2>${def.nombre}</h2><p>${def.descripcion}</p>
        <p>${c ? `Aparece en la última vuelta de la última carrera de la ${c.nombre} y viene de frente a por ti.` : `Aparece en la última vuelta y viene de frente a por ${pide.sala ? 'quien vaya primero' : 'ti'}.`} ${pide.sala ? 'Entre todos, destruidlo antes de la meta. Si se escapa, el puesto de cada uno vale igual.' : 'Destrúyelo antes de la meta y cobras. Si llegas sin vencerlo, tu puesto vale igual.'}</p>
        <p class="sups">${G.HUECOS.map((k) => `<i>${NOMBRE_HUECO[k]} <b>${nombreDe(D.armas, def.huecos[k])}</b></i>`).join('')}<i>Blindaje <b>${vidaJefe(def, pide.sala ? S.gente.length : 1)}</b></i></p>
        <p class="record"><span>Premio${hechas ? ' por repetirlo' : ''}</span>${pide.sala ? 'Sin premio al jugar juntos' : pide.duo ? 'Sin premio con dos jugadores' : din(Math.round(def.premio * (hechas ? 0.3 : 1)))}</p>
        ${pide.sala || G.HUECOS.some((k) => h[k]) ? '' : '<p class="nota">Tu vehículo no lleva armas. Móntalas en el garaje o no podrás pararlo.</p>'}${c ? '' : `<p class="nota">Se recuerda para las siguientes. Se cambia en ${pide.sala ? 'la sala' : 'Pistas'}.</p>`}
        <div class="todos">${boton('conJefe', 'Sí, con jefe', { v: 1, clase: 'grande' })}${boton('conJefe', 'No, sin jefe', { v: '', clase: 'grande sin' })}</div></div>`;
    },

    crono() {
      const lista = D.pistas.map((p) => {
        const t = perfil.records[p.id]?.vuelta, f = fantasmaDe(p);
        return `<button type="button" class="fila t-${p.tema}" data-a="pista" data-v="${p.id}" aria-pressed="${p.id === E.pista}"><span class="nombre"><b>${p.nombre}</b>${nuevo(p)}
          <small>${t ? 'Mejor vuelta ' + tiempoTxt(t) : 'Sin marca'} · ${f ? 'Fantasma ' + tiempoTxt(f.tiempo) : 'Sin fantasma'}</small></span></button>`;
      }).join('');
      return `${cabecera('Contrarreloj', true, saldo())}<div class="panel tablero"><p>Tres vueltas sin rivales, tráfico ni armas. Cuenta la mejor vuelta.</p>
        <div class="rejilla">${lista}</div>${boton('correrCrono', 'A la pista', { clase: 'grande' })}</div>`;
    },

    retos() {
      const cab = cabecera('Retos', true, saldo());
      if (!retos || !D.retos) return `${cab}<div class="panel tablero"><p class="nota">Los retos aún no están disponibles.</p></div>`;
      const l = retos.retos(perfil, D);
      return `${cab}<div class="panel tablero"><p>${l.filter((r) => r.hecho).length} de ${l.length} conseguidos</p><div class="rejilla">${l.map((r) => {
        const pct = Math.round((r.hecho ? 1 : r.avance || 0) * 100);
        return `<div class="fila reto${r.hecho ? ' sel' : ''}"><div class="nombre"><b>${r.nombre}</b><small>${r.detalle}</small>
          <div class="barra" role="progressbar" aria-label="${esc(r.nombre)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><u class="mas" style="width:${pct}%"></u></div></div>
          <span class="premio">${r.hecho ? '<em>Conseguido</em>' : din(r.premio)}</span></div>`;
      }).join('')}</div></div>`;
    },

    pistas() {
      const fichas = D.pistas.map((p) => {
        const sup = G.SUPERFICIE_DE[p.tema], n = G.mejorNeumatico(sup, D), r = perfil.records[p.id];
        return `<button type="button" class="ficha t-${p.tema}" data-a="pista" data-v="${p.id}" aria-pressed="${p.id === E.pista}">
          <i class="foto" style="background-image:url(fotos/${p.id}_mini.jpg)">${trazo(p)}${nuevo(p)}</i>
          <span><b>${p.nombre}</b><em>${p.condicion}</em>
          <small>Neumático: <strong>${n.nombre}</strong> (${NOMBRE_SUP[p.tema] ?? NOMBRE_SUP[sup]})</small>
          <small>${comoCambia(p)}</small>
          <small>${r?.vuelta ? 'Mejor vuelta ' + tiempoTxt(r.vuelta) : 'Sin marca'}</small></span></button>`;
      }).join('');
      const p = D.pistas.find((q) => q.id === E.pista), sup = G.SUPERFICIE_DE[p.tema], mio = perfil.coches[perfil.coche].neumatico;
      const n = D.mejoras.neumaticos.find((x) => x.id === mio);
      const prueba = E.probar && D.coches.find((x) => x.id === E.probar), duo = conTeclado && !prueba && E.jugadores === 2;
      const mejor = G.mejorNeumatico(sup, D), mal = !prueba && n.superficie[sup] < 0.9 && mejor.id !== mio, tengo = perfil.coches[perfil.coche].neumaticos.includes(mejor.id), falta = tengo ? 0 : mejor.precio - perfil.dinero, pc = Math.round(n.superficie[sup] * 100);
      const goma = prueba ? '' : mal ? `<b>Mal agarre: ${pc} %</b>${boton('goma', falta > 0 ? `Te faltan ${din(falta)} para los de ${mejor.nombre.toLowerCase()}` : `Montar los de ${mejor.nombre.toLowerCase()}${tengo ? '' : ' ' + din(mejor.precio)}`, { v: mejor.id, off: falta > 0 })}` : `Neumáticos de ${n.nombre.toLowerCase()}: agarre ${pc} %`; // en el teléfono acostado va en la cabecera: abajo no cabe
      const cruce = D.pistas.find((q) => q.id === E.pista).portales ? '' : conmutador('cruce', '', 'Cruzar de mundo', 'El túnel cambia el escenario', E.cruce), jefe = prueba ? '' : conmJefe();
      return `${cabecera(prueba ? 'Probar' : 'Pistas', true, (goma && `<div class="goma${mal ? ' floja' : ''}">${goma}</div>`) + saldo())}<div class="panel pistas">${prueba ? `<p class="nota">Prueba libre con ${prueba.nombre}: de serie, sin premio, récord ni retos.${perfil.coches[prueba.id] ? '' : ` ${dePrueba(G.pruebasDe(perfil, prueba.id, D))}; se gasta al salir.`}</p>` : duo ? '<p class="nota">Dos jugadores en pantalla partida, con las mismas mejoras y armas. Sin premio, récord ni retos. Los mandos de cada uno están en Ajustes › Controles.</p>' : ''}<div class="fichas">${fichas}</div>
        <div class="resumen"><p>${p.resumen}</p><span class="linea">${[p.condicion, comoCambia(p), perfil.records[p.id]?.vuelta ? 'Mejor vuelta ' + tiempoTxt(perfil.records[p.id].vuelta) : 'Sin marca'].join(' · ')}</span>${goma && `<div class="goma${mal ? ' floja' : ''}">${goma}</div>`}</div>
        <div class="previa">${conTeclado && !prueba ? opciones('Jugadores', 'jugadores', [[1, 1], [2, 2]], E.jugadores) : ''}${opciones('Vueltas', 'vueltas', [1, 2, 3, 5].map((v) => [v, v]), E.vueltas)}
          ${opciones('Rivales', 'rivales', [0, 3, 5, 7].map((v) => [v, v]), E.rivales)}
          ${opciones('Dificultad', 'dificultad', [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']], E.dificultad)}
          ${duo ? `${jefe && '<div class="conms">'}<div class="opc"><span>Jugador 2</span><div>${boton('coche2', nombreDe(D.coches, E.coche2), { etiqueta: `Vehículo del jugador 2: ${nombreDe(D.coches, E.coche2)}. Cambiar` })}</div></div>${jefe}${jefe && '</div>'}` : jefe ? `<div class="conms">${cruce}${jefe}</div>` : cruce}
          ${duo ? '' : opciones('Cámara', 'vista', CAMARAS, perfil.ajustes.imagen.vista)}</div>${boton('correr', 'A la pista', { clase: 'grande' })}</div>`;
    },

    garaje() {
      const c = D.coches.find((x) => x.id === E.coche), mio = perfil.coches[E.coche], quedan = G.pruebasDe(perfil, c.id, D), falta = c.precio - perfil.dinero;
      const barras = (antes, despues) => {
        const sup = (s) => Object.values(s.superficie).reduce((a, b) => a + b, 0) / 6;
        const filas = [['Punta', 'velMax', 100], ['Aceleración', 'acel', 23], ['Frenos', 'freno', 44], ['Manejo', 'manejo', 1.5], ['Agarre', 'agarre', 1.25], ['Blindaje', 'vidaMax', 300], ['Nitro', 'nitroMax', 10]];
        return `<div class="barras">${filas.map(([n, k, max]) => {
          const a = antes[k] / max, b = (despues || antes)[k] / max;
          return `<div role="img" aria-label="${n}: ${Math.round(b * 100)} de 100${b > a ? ', sube' : b < a ? ', baja' : ''}"><span>${n}</span><div class="barra"><u style="width:${Math.min(a, b) * 100}%"></u>${b !== a ? `<u class="${b > a ? 'mas' : 'menos'}" style="left:${Math.min(a, b) * 100}%;width:${Math.abs(b - a) * 100}%"></u>` : ''}</div><b${b < a ? ' class="mal"' : ''}>${b > a ? '+' : b < a ? '−' : ''}</b></div>`;
        }).join('')}</div>`;
      };
      const stats = (p) => G.statsDe(p, E.coche, D);
      const ya = stats(perfil);
      // las barras muestran lo que pasaría con la fila enfocada (data-prevista)
      const previa = (cambio) => { const p = structuredClone(perfil); p.coches[E.coche] ||= { mejoras: {}, neumatico: 'calle' }; cambio(p.coches[E.coche]); return encodeURIComponent(barras(ya, stats(p))); };
      const T = { todos: 'Todos', coche: 'Coches', moto: 'Motos', tres: '3 ruedas', futuro: 'Futuristas' }, usa = D.coches.find((x) => x.id === perfil.coche); let cuerpo = '', filtro = '';
      if (E.garaje === 'coches') {
        filtro = Object.entries(T).map(([k, n]) => boton('tipo', n, { v: k, pulsado: k === E.tipo })).join('');
        cuerpo = enGaraje.filter((x) => E.tipo === 'todos' || x.tipo === E.tipo).map((x) => boton('ver', `<span class="retrato"><img src="fotos/coche_${x.id}.jpg" alt="" width="320" height="180">${placa(x)}${perfil.coches[x.id] ? '' : `<small class="prueba">${dePrueba(G.pruebasDe(perfil, x.id, D))}</small>`}</span><b>${x.nombre}</b>`, { v: x.id, clase: 'carta' + (x.id === E.coche ? ' sel' : '') + (perfil.coches[x.id] ? '' : ' ajeno'), pulsado: x.id === E.coche })).join('');
      } else if (!mio) {
        cuerpo = `<p class="nota">Compra ${c.nombre} para prepararlo.</p>`;
      } else if (E.garaje === 'mejoras') {
        cuerpo = D.mejoras.mejoras.map((m) => {
          const n = mio.mejoras[m.id] || 0, precio = m.precios[n];
          return `<div class="fila" data-prevista="${previa((q) => { q.mejoras[m.id] = Math.min(5, n + 1); })}"><div class="nombre"><b>${m.nombre}</b><small>${m.descripcion}</small><span class="niv" role="img" aria-label="Nivel ${n} de 5">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span></div>
            ${n >= 5 ? '<em>Al máximo</em>' : boton('mejorar', din(precio), { v: m.id, off: perfil.dinero < precio, clase: 'compra', etiqueta: `Mejorar ${m.nombre} por ${precio}` })}</div>`;
        }).join('');
      } else if (E.garaje === 'neumaticos') {
        cuerpo = D.mejoras.neumaticos.map((n) => {
          const tengo = mio.neumaticos.includes(n.id), puesto = mio.neumatico === n.id;
          return `<div class="fila${puesto ? ' sel' : ''}" data-prevista="${previa((q) => { q.neumatico = n.id; })}"><div class="nombre"><b>${n.nombre}</b><small>${n.descripcion}</small>
            <span class="sups">${G.SUPERFICIES.map((s) => `<i class="${G.mejorNeumatico(s, D).id === n.id ? 'top' : ''}">${NOMBRE_SUP[s]} <b>${Math.round(n.superficie[s] * 100)}</b></i>`).join('')}</span></div>
            ${boton('neumatico', puesto ? 'Montado' : tengo ? 'Montar' : din(n.precio), { v: n.id, off: puesto || (!tengo && perfil.dinero < n.precio), clase: tengo ? '' : 'compra' })}</div>`;
        }).join('');
      } else if (E.garaje === 'armas') {
        filtro = G.HUECOS.map((h) => boton('hueco', NOMBRE_HUECO[h], { v: h, pulsado: h === E.hueco })).join('');
        cuerpo = G.encajan(D.armas, D.coches.find((x) => x.id === perfil.coche), E.hueco).map((a) => {
            const n = perfil.armas[a.id] || 0, puesta = mio.huecos[E.hueco] === a.id, x = armaEnNivel(a, n || 1), sig = n && a.niveles[n];
            const datos = a.tipo === 'escudo' ? `Dura ${x.duracion} s · recarga ${x.recarga} s` : a.tipo === 'mancha' ? `${x.municion} cargas · recarga ${x.recarga} s` : `Daño ${String(x.dano).replace('.', ',')}${x.cantidad > 1 ? ' ×' + x.cantidad : ''} · munición ${x.municion} · recarga ${x.recarga} s`;
            return `<div class="fila arma${puesta ? ' sel' : ''}"><span class="ico">${icono(a.tipo)}</span><div class="nombre"><b>${a.nombre}${n ? ` <i>Nv ${n}</i>` : ''}</b><small>${a.descripcion}</small><small>${datos}</small>${sig ? `<small class="sig">Siguiente: ${sig.texto}</small>` : ''}</div>
              <div class="acc">${a.torreta ? '<em>Fija</em>' : n ? boton('equipar', puesta ? 'Quitar' : 'Montar', { v: puesta ? '' : a.id }) : boton('comprarArma', din(a.precio), { v: a.id, off: perfil.dinero < a.precio, clase: 'compra', etiqueta: `Comprar ${a.nombre} por ${a.precio}` })}
              ${sig ? boton('mejorarArma', 'Mejorar ' + din(sig.precio), { v: a.id, off: perfil.dinero < sig.precio, clase: 'compra' }) : ''}</div></div>`;
          }).join('');
      } else {
        cuerpo = `<div class="colores">${c.colores.map((col, i) => boton('pintar', `<i style="background:${col}"></i>`, { v: col, pulsado: G.colorDe(perfil, c.id, D) === col, etiqueta: `Color ${i + 1}` })).join('')}</div>`;
      }
      const otro = E.garaje === 'coches' && c.id !== usa.id, P = [['coches', 'garaje', 'Vehículos'], ['mejoras', 'mejoras', 'Mejoras'], ['neumaticos', 'rueda', 'Neumáticos'], ['armas', 'frontal', 'Armas'], ['pintura', 'pintura', 'Pintura']];
      return `${cabecera('Garaje', true, saldo())}${pestanas('garaje', P.map(([id, i, n]) => [id, icono(i) + `<span>${n}</span>`]), E.garaje)}
        <div class="taller"><section class="dato panel"><small>${TIPO_COCHE[c.tipo]} · ${perfil.coche === c.id ? 'en uso' : mio ? 'tuyo' : 'en venta'}</small><h2>${c.nombre}</h2><div class="cuanto">${placa(c)}</div><p>${c.descripcion}</p>${aviso ? `<p class="nota" role="alert">${esc(aviso)}</p>` : ''}
          <div id="barras">${otro ? barras(G.statsDe(perfil, perfil.coche, D), ya) : barras(ya)}</div>${otro ? `<small>Comparado con tu ${usa.nombre}</small>` : ''}
          <div class="acc">${perfil.coche === c.id ? '' : mio ? boton('elegir', 'Usar', { v: c.id, clase: 'grande' }) : boton('comprarCoche', quedan === 0 && falta > 0 ? `<small>Te faltan</small>${din(falta)}` : `Comprar <span class="importe">${din(c.precio)}</span>`, { v: c.id, off: falta > 0, clase: 'compra grande', etiqueta: falta > 0 ? `Te faltan ${falta} para comprar ${c.nombre}` : `Comprar ${c.nombre} por ${c.precio}` })}${boton('probar', quedan === null ? 'Probar' : quedan ? `Probar<small>${dePrueba(quedan)}</small>` : `<small>${dePrueba(0)}</small>`, { v: c.id, off: quedan === 0, etiqueta: `Probar ${c.nombre}${quedan === null ? '' : quedan ? `, quedan ${quedan} de ${D.mejoras.pruebas}` : ', pruebas agotadas'}` })}</div></section>
        <section class="gama">${filtro ? `<div class="sub">${filtro}</div>` : ''}<div class="cartas">${cuerpo}</div></section></div>`;
    },

    ajustes() {
      const a = perfil.ajustes;
      const desliza = (ruta, n, min, max, paso, fmt) => { const [g, k] = ruta.split('.'); return `<label class="opc"><span>${n}</span><input type="range" data-r="${ruta}" min="${min}" max="${max}" step="${paso}" value="${a[g][k]}"><output>${fmt(a[g][k])}</output></label>`; };
      const pct = (v) => Math.round(v * 100) + ' %';
      let cuerpo;
      if (E.ajustes === 'imagen') cuerpo = opciones('Calidad', 'calidad', [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta']], a.imagen.calidad) +
        desliza('imagen.escala', 'Resolución', 0.5, 1, 0.05, pct) +
        conmutador('imagen', 'desenfoque', 'Desenfoque de velocidad', 'Los bordes se estiran al correr', a.imagen.desenfoque);
      else if (E.ajustes === 'camara') cuerpo = opciones('Cámara', 'vista', CAMARAS, a.imagen.vista) + `<p class="nota">${DE_CAMARA[a.imagen.vista]} También se cambia conduciendo: con el botón de la cámara o, en el teléfono, deslizando el dedo arriba o abajo en el lado de los botones.</p>` +
        desliza('imagen.fov', 'Campo de visión', 55, 85, 1, (v) => v + '°') +
        conmutador('imagen', 'sacudida', 'Sacudida de cámara', 'Los golpes y el nitro mueven la vista', a.imagen.sacudida);
      else if (E.ajustes === 'sonido') cuerpo = ['general', 'motor', 'efectos', 'musica'].map((k) => desliza('sonido.' + k, { general: 'General', motor: 'Motor', efectos: 'Efectos', musica: 'Música' }[k], 0, 1, 0.05, pct)).join('');
      else if (E.ajustes === 'controles') cuerpo = opciones('Juego con', 'enQue', [['movil', 'Teléfono'], ['pc', 'Teclado'], ['mando', 'Mando']], E.enQue) + (E.enQue === 'movil' ? tactilHtml(a.controles.tactil) : '') +
        (E.enQue === 'movil' ? conmutador('control', 'horizontal', 'Siempre en horizontal', 'El juego se ve acostado aunque el teléfono tenga el giro bloqueado', a.controles.horizontal) : '') +
        conmutador('control', 'autoAcelerar', 'Acelerar solo', 'Solo frenas y giras', a.controles.autoAcelerar) +
        conmutador('control', 'ayudaGiro', 'Ayuda en las curvas', 'Sigue la vía, evita volantazos y frena si entras pasado. Ayuda más en Fácil', a.controles.ayudaGiro) +
        (E.enQue === 'mando' ? '<p class="nota">Gatillos para acelerar y frenar, A nitro, B freno de mano, X / Y / RB armas, LB mirar atrás. Con dos jugadores y un solo mando, el mando es del jugador 2.</p>' : E.enQue === 'movil' ? '' : `<p>Toca una acción y pulsa la tecla que quieras.</p><div class="teclas">${Object.entries({ ...ACCIONES, frontal: 'Disparo frontal', techo: 'Misiles y cohetes', trasero: 'Minas y aceite' }).map(([k, n]) => `<div><span>${n}</span>${boton('tecla', E.escuchando === k ? 'Pulsa una tecla…' : a.controles.teclas[k].map(nombreTecla).join(' · '), { v: k, etiqueta: `${n}: cambiar tecla` })}</div>`).join('')}</div>${boton('teclasDeSerie', 'Teclas de serie')}<p class="nota">Dos jugadores. Jugador 1: WASD, Mayús nitro, Espacio freno de mano, F G H armas, C cámara, R volver. Jugador 2: flechas, L nitro, M freno de mano, K O P armas, U cámara, Retroceso volver. Con un mando, es del jugador 2; con dos, uno para cada uno.</p>`);
      else if (E.ajustes === 'partida') cuerpo = `<p>Dinero, vehículos, mejoras, marcas y ajustes. Los fantasmas no van en la copia.</p>
        <div class="todos">${boton('guardarCopia', 'Guardar copia')}${boton('copiarCopia', 'Copiar texto')}</div>
        <label class="copia">Texto de la copia (pégalo aquí para recuperarla)<textarea id="copia" rows="5" spellcheck="false">${esc(E.texto || '')}</textarea></label>
        <div class="todos">${boton('abrirCopia', 'Recuperar de archivo')}${boton('pegarCopia', 'Recuperar del texto')}<input type="file" id="archivo" accept=".json,application/json" hidden></div>
        ${pendiente?.copia ? `<p class="nota" role="alert">La copia tiene ${pendiente.copia.dinero} de dinero y ${Object.keys(pendiente.copia.coches).length} vehículo(s). Sustituirá tu partida actual.</p>
          <div class="todos">${boton('sustituir', 'Sustituir mi partida', { clase: 'grande' })}${boton('noSustituir', 'Cancelar')}</div>` : aviso ? `<p class="nota" role="alert">${esc(aviso)}</p>` : ''}<p><small>Imagen de la Tierra: Solar System Scope (CC BY 4.0), a partir de datos de la NASA; mar y nubes modificados. Letra: Roboto Condensed, de Google (Apache 2.0).</small></p>`;
      else cuerpo = `<div class="efectos">${G.EFECTOS.map((k) => conmutador('efecto', k, ...TXT_EFECTOS[k], a.efectos[k])).join('')}${conmutador('imagen', 'suavizar', 'Suavizar destellos', 'Los rayos iluminan poco a poco, sin parpadeo', a.imagen.suavizar)}</div><div class="todos">${boton('todos', 'Activar todos', { v: 1 })}${boton('todos', 'Quitar todos', { v: '' })}</div>`;
      return `${cabecera('Ajustes')}${pestanas('ajustes', [['camara', 'Cámara'], ['imagen', 'Imagen'], ['sonido', 'Sonido'], ['controles', 'Controles'], ['efectos', 'Efectos'], ['partida', 'Partida']], E.ajustes)}<div class="panel lista">${cuerpo}</div>`;
    },

    pausa() {
      const q = info.prueba ? G.pruebasDe(perfil, info.prueba, D) : null, otra = info.salido && q !== null; // reiniciar después del «YA» gasta otra
      return `<div class="centro">${cabecera('Pausa', false)}<nav class="principal">${boton('reanudar', 'Reanudar', { clase: 'grande' })}${info.duo ? '' : opciones('Cámara', 'vista', CAMARAS, perfil.ajustes.imagen.vista)}${info.wifi ? boton('voz', S.voz ? 'Cerrar micrófono' : 'Hablar con la sala') : ''}${enHorizontal(true)}${info.wifi ? '' : boton('reiniciar', !otra ? 'Reiniciar' : q ? `Reiniciar (gasta otra: quedan ${q})` : 'Reiniciar: pruebas agotadas', { off: otra && !q })}${boton('ir', 'Controles', { v: 'controles' })}${boton('ir', 'Ajustes', { v: 'ajustes' })}${boton('salir', info.wifi ? 'Salir de la carrera' : 'Salir al menú')}</nav></div>`;
    },

    resultado() {
      const t = info.tabla || [], d = info.desglose || { lineas: [], total: 0 }, modo = info.modo || 'carrera';
      const yo = t.find((f) => f.jugador), c = info.copa, k = info.crono;
      const titulo = c?.fin ? (c.fin.puesto === 1 ? 'Campeón' : 'Fin de copa') : modo === 'crono' ? 'Contrarreloj' : modo === 'prueba' ? 'Prueba' : modo === 'duelo' ? 'Gana ' + t[0].nombre : modo === 'wifi' ? 'Gana ' + (t.find((f) => f.humano && !f.eliminado) || t[0]).nombre : yo?.puesto === 1 ? 'Victoria' : 'Resultado';
      const fila = (celdas, mia) => `<tr class="${mia ? 'yo' : ''}">${celdas.map((x) => `<td>${x}</td>`).join('')}</tr>`;
      const tabla = (nombre, cabeza, filas) => `<table><caption class="sr">${nombre}</caption><thead><tr>${cabeza.map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table>`;
      const carrera = modo === 'crono' ? `<div class="crono"><p>Mejor vuelta</p><b>${tiempoTxt(k?.mejor)}</b><p>${k?.nuevo ? 'Nueva marca. ' : ''}${k?.anterior > 0 ? 'Marca anterior ' + tiempoTxt(k.anterior) : 'Primera marca en esta pista'}</p></div>`
        : tabla('Clasificación de la carrera', ['Puesto', 'Piloto', 'Tiempo'], t.map((f) => fila([f.puesto, esc(f.nombre), f.eliminado ? 'Eliminado' : f.tiempo > 0 ? tiempoTxt(f.tiempo) : '—'], f.jugador)).join(''));
      const general = !c?.tabla ? '' : `<div><h2>${c.fin ? 'Clasificación final' : `General · carrera ${c.ronda} de ${c.rondas}`}</h2>${tabla('Clasificación general de la copa', ['Puesto', 'Piloto', 'Hoy', 'Total'], c.tabla.map((f, i) => fila([i + 1, esc(f.nombre), '+' + f.puntos, f.suma], f.jugador)).join(''))}</div>`;
      const sinPremio = modo === 'prueba' ? '<p>Prueba libre: sin premio, récord ni retos.</p>' : modo === 'duelo' ? '<p>Dos jugadores: sin premio, récord ni retos.</p>' : modo === 'wifi' ? '<p>Por wifi: sin premio, récord ni retos.</p>' : '';
      const ganado = sinPremio || (modo === 'crono' && !d.total ? '<p>La contrarreloj no da dinero: cuenta la vuelta.</p>' : `<h2>Dinero ganado</h2>${d.lineas.map(([n, v]) => `<p><span>${esc(n)}</span>${din(v)}</p>`).join('')}<p class="suma"><span>Total</span>${din(d.total)}</p>${c?.fin ? `<p class="record"><span>Premio de copa (${c.fin.puesto}.º)</span>${din(c.fin.premio)}</p>` : ''}${info.record ? '<p class="record">Nuevo récord de vuelta</p>' : ''}`);
      const jefe = !info.jefe ? '' : `<h2>Jefe final</h2><p class="record"><span>${info.jefe.nombre}: ${info.jefe.vencido ? 'derrotado' + (info.jefe.por ? ' por ' + esc(info.jefe.por) : '') : modo === 'wifi' ? 'se escapó' : 'se te escapó'}</span>${info.jefe.premio ? din(info.jefe.premio) : ''}</p>`;
      const logros = info.retos?.length ? `<h2>Retos conseguidos</h2>${info.retos.map((r) => `<p class="record"><span>${esc(r.nombre)}</span>${din(r.premio)}</p>`).join('')}` : '';
      const deprueba = info.prueba ? G.pruebasDe(perfil, info.prueba, D) : null; // null: ya es tuyo
      const acciones = c ? (c.fin || !perfil.copa ? boton('aCopas', 'Campeonatos', { clase: 'grande' }) : boton('seguirCopa', 'Siguiente carrera', { clase: 'grande' }) + boton('aCopas', 'Ver copa')) : deprueba !== null ? boton('reiniciar', deprueba ? `Otra prueba (quedan ${deprueba})` : icono('candado') + 'Pruebas agotadas', { clase: 'grande', off: !deprueba }) + boton('aComprar', `Comprar ${din(D.coches.find((x) => x.id === info.prueba).precio)}`, { v: info.prueba, clase: 'compra' })
        : boton('reiniciar', 'Repetir', { clase: modo === 'carrera' ? '' : 'grande' });
      if (modo === 'wifi') { // el podio es de la familia; los rivales inventados, solo en la tabla
        const P = t.filter((f) => f.humano).slice(0, 3), manda = S.gente[0]?.id === S.yo, podio = P.length < 2 ? '' : `<ol class="podio">${P.map((f, i) => `<li class="p${i + 1}${f.jugador ? ' yo' : ''}"><b>${esc(f.nombre)}</b><span>${i + 1}</span></li>`).join('')}</ol>`;
        return `${cabecera(titulo, false)}<div class="panel resultado">${carrera}<div class="ganado">${podio}${jefe}${sinPremio}</div><div class="todos">${manda ? boton('revancha', 'Revancha', { clase: 'grande' }) : ''}${boton('salir', 'Volver a la sala', { clase: manda ? '' : 'grande' })}${manda || !S.gente.length ? '' : `<p class="nota">Si ${esc(S.gente[0].nombre)} pide la revancha, empiezas sin tocar nada.</p>`}</div></div>`;
      }
      const q = modo === 'carrera' ? sigue(perfil, D, E.pista) : null, propone = !q ? '' : `<div class="sigue"><button type="button" class="grande t-${q.pista.tema}" data-a="siguiente" data-v="${q.pista.id}"><img src="fotos/${q.pista.id}_mini.jpg" alt="" width="320" height="180"><span><small>Siguiente carrera</small><b>${q.pista.nombre}</b></span></button>
        ${q.compra ? `<button type="button" data-a="aCompra" data-v="${q.compra.que}|${q.compra.hueco || ''}"><span class="ico">${icono({ coches: 'garaje', armas: 'frontal', neumaticos: 'rueda', mejoras: 'mejoras' }[q.compra.que])}</span><span><small>${q.compra.falta ? `Te faltan ${din(q.compra.falta)} para` : q.compra.precio ? 'Ya puedes comprar' : 'Ya tienes y no llevas'}</small><b>${q.compra.nombre}</b></span></button>` : ''}
        ${q.reto ? `<button type="button" data-a="aRetos" data-v=""><span class="ico">${icono('retos')}</span><span><small>Reto · ${din(q.reto.premio)}</small><b>${q.reto.nombre}</b><small>${q.reto.detalle}</small></span></button>` : ''}</div>`;
      return `${cabecera(titulo, false, saldo())}<div class="panel resultado">${carrera}<div class="ganado">${ganado}${jefe}${logros}</div>${general}${propone}
        <div class="todos">${acciones}${boton('aGaraje', 'Garaje')}${boton('salir', 'Menú')}</div></div>`;
    }
  };

  function pintar() {
    const f = document.activeElement, clave = f && raiz.contains(f) ? [f.dataset.a || f.dataset.r, f.dataset.v] : null;
    const rollo = raiz.querySelector('.panel')?.scrollTop || 0, tira = raiz.querySelector('.fichas, .tira, .cartas')?.scrollLeft || 0, misma = raiz.dataset.p === pantalla;
    raiz.dataset.p = pantalla;
    raiz.classList.toggle('entra', !misma); if (!misma) saluda = pantalla === 'inicio'; raiz.innerHTML = PANT[pantalla](); ponerFondo(); if (!misma) { corre(); clearTimeout(tMapa); asoma = false; if (pantalla === 'inicio') paisaje(); else { ponerFondo(); plano(false); } }
    const titulo = raiz.querySelector('h1')?.textContent || 'Umbral';
    raiz.setAttribute('aria-label', titulo);
    if (!misma) { voz.textContent = titulo; raiz.querySelector('.fichas [aria-pressed=true], .tira [aria-pressed=true], .cartas .sel')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    const panel = raiz.querySelector('.panel');
    if (panel && misma) panel.scrollTop = rollo; else if (pantalla === 'resultado') panel?.querySelector('tr.yo')?.scrollIntoView({ block: 'nearest' });
    if (misma && tira) raiz.querySelector('.fichas, .tira, .cartas').scrollLeft = tira;
    for (const t of raiz.querySelectorAll('.tira, .fichas')) { const bordes = () => { t.dataset.mas = (t.scrollLeft > 4 ? 'i' : '') + (t.scrollLeft < t.scrollWidth - t.clientWidth - 4 ? 'd' : ''); }; t.addEventListener('scroll', bordes, { passive: true }); bordes(); } // el borde por el que hay más mapas se desvanece
    let n = clave && [...raiz.querySelectorAll('[data-a],[data-r]')].find((x) => (x.dataset.a || x.dataset.r) === clave[0] && x.dataset.v === clave[1] && !x.disabled);
    for (const q of ['.grande:not([disabled])', '.pest [aria-pressed=true]', '.panel button:not([disabled])', 'button']) n ||= raiz.querySelector(q); // en este orden: «Volver» solo si no hay otra cosa
    n?.focus({ preventScroll: true }); if (n?.type === 'text') n.setSelectionRange(99, 99);
  }
  function abrir(p, inf = {}) {
    if (p === 'ajustes' && pantalla !== 'ajustes') E.volverA = pantalla || 'inicio';
    if (inf.perfil) perfil = structuredClone(inf.perfil);
    if (p !== 'ajustes') info = inf;
    if (inf.pestana) E[p === 'garaje' ? 'garaje' : 'ajustes'] = inf.pestana;
    pantalla = p; aviso = ''; pendiente = null; E.escuchando = null; E.texto = '';
    if (p === 'inicio' || p === 'garaje') E.probar = null;
    if (p === 'sala' && !S.codigo) p = pantalla = 'salas';
    if (p === 'salas') op.sala.abre();
    previo = botonesMando(); // lo que ya venía pulsado de la carrera no cuenta
    if (p === 'garaje') { E.coche = inf.coche || perfil.coche; if (inf.coche) E.tipo = 'todos'; }
    raiz.hidden = false;
    pintar(); vitrina(); sondear();
  }
  function cerrar() { raiz.hidden = fondo.hidden = true; pantalla = null; plano(false); raiz.innerHTML = ''; raiz.dataset.p = ''; voz.textContent = ''; }
  function atras() {
    if (pantalla === 'ajustes') abrir(E.volverA, { ...info, perfil: undefined }); // la pausa recuerda si es de una carrera compartida
    else if (pantalla === 'jefe') { if (pide.trasCarrera) op.alSalir?.(); abrir(pide.volver); }
    else if (pantalla === 'pistas' && E.probar) abrir('garaje');
    else if (['pistas', 'garaje', 'copas', 'crono', 'retos', 'instalar'].includes(pantalla)) abrir('inicio');
    else if (pantalla === 'salas') { S.invita = ''; op.sala.cierra(); abrir('inicio'); }
    else if (pantalla === 'sala') { op.sala.deja(); S.codigo = ''; abrir('salas'); }
    else if (pantalla === 'pausa') { cerrar(); op.alReanudar?.(); }
  }

  const presentar = () => { op.sala.ficha(S.nombre, S.coche); op.sala.presenta(); }, otro = (l, id, v) => l[(l.findIndex((x) => x.id === id) + +v + l.length) % l.length].id;
  // sigue(si): lo que viene después de contestar. Contestado una vez, no se vuelve a preguntar; la copa sí, porque vale para todas sus carreras
  function preguntarJefe(o, sigue) { if (sinJefe(o.copa ? o.copa.pistas.at(-1) : E.pista)) { sigue(false); return; } /* sin tocar lo que tenga guardado */ if (!o.copa && perfil.quiereJefe !== null) { sigue(perfil.quiereJefe); return; } pide = { def: jefePara(D, { copa: o.copa?.id, dificultad: E.dificultad, pista: E.pista }), copa: o.copa, duo: o.duo, trasCarrera: pantalla === 'resultado', sala: o.sala, volver: o.sala ? 'sala' : o.copa ? 'copas' : 'pistas', sigue }; abrir('jefe', { ...info, perfil: undefined }); }
  const ACC = {
    actualizar: () => op.version.pon(), luego: () => op.version.luego(),
    conJefe: (v) => { if (!pide.copa) { perfil.quiereJefe = !!v; guardar(); } pide.sigue(!!v); }, jefeFinal: () => { perfil.quiereJefe = !perfil.quiereJefe; guardar(); pintar(); },
    voz: () => op.sala.habla(), nombre: () => {}, codigo: () => {}, crearSala: () => unirse('crea'), unirse: (v) => unirse('entra', v), conCodigo: () => unirse('entra', raiz.querySelector('[data-a=codigo]').value.trim().toUpperCase()),
    instalar: () => { op.instalar().then((hecho) => { if (!hecho) abrir('instalar'); else pintar(); }); },
    miCoche: (v) => { S.coche = otro(D.coches, S.coche, v); presentar(); vitrina(); pintar(); }, otraPista: (v) => { E.pista = otro(D.pistas, E.pista, v); pintar(); },
    empezarSala: () => preguntarJefe({ sala: true }, (jefe) => { abrir('sala'); op.sala.empieza({ pista: E.pista, vueltas: E.vueltas, rivales: E.rivales, dificultad: E.dificultad, cruce: E.cruce, jefe }); }),
    ir: (v) => { if (v === 'pistas') E.probar = null; if (v === 'controles') abrir('ajustes', { pestana: v }); else abrir(v); }, volver: atras,
    probar: (v) => { E.probar = v; abrir('pistas'); },
    empezarCopa: (v) => { const r = copa.empezarCopa(perfil, v, D); if (!r.ok) { aviso = r.motivo; pintar(); return; } preguntarJefe({ copa: D.copas.find((c) => c.id === v) }, (si) => { perfil = copa.empezarCopa(perfil, v, D, si).perfil; guardar(); ACC.seguirCopa(); }); },
    seguirCopa: () => { const c = copa?.carreraDeCopa(perfil, D); if (!c) { abrir('copas'); return; } if (perfil.copa.jefe === undefined && c.ronda === c.rondas) { preguntarJefe({ copa: c.copa }, (si) => { perfil = copa.conJefe(perfil, si); guardar(); ACC.seguirCopa(); }); return; } /* copa empezada antes de que hubiera jefes */ cerrar(); op.alCorrer?.(c.cfg); },
    dejarCopa: () => { if (pendiente !== 'dejar') { pendiente = 'dejar'; pintar(); return; } pendiente = null; const r = copa.abandonarCopa(perfil); perfil = r.perfil || r; guardar(); pintar(); },
    aCopas: () => { op.alSalir?.(); abrir('copas'); },
    correrCrono: () => { const o = { modo: 'crono', pista: E.pista, vueltas: 3, rivales: 0, dificultad: 'normal', cruce: false }; cerrar(); op.alCorrer?.(o); },
    guardarCopia: () => {
      if (window.UmbralApp) { window.UmbralApp.guardarCopia(JSON.stringify(perfil)); return; } // app de Android: pregunta dónde guardarla
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(perfil)], { type: 'application/json' }));
      a.download = 'umbral-partida.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      aviso = 'Copia enviada a tus descargas. Si no aparece, usa «Copiar texto».'; pintar();
    },
    copiarCopia: async () => {
      E.texto = JSON.stringify(perfil);
      let ok = true;
      try { await navigator.clipboard.writeText(E.texto); } catch { ok = false; }
      aviso = ok ? 'Copiado. Pégalo en un lugar seguro.' : 'Selecciona el texto y cópialo a mano.'; pintar();
      if (!ok) raiz.querySelector('#copia')?.select();
    },
    abrirCopia: () => raiz.querySelector('#archivo').click(),
    pegarCopia: () => proponer(raiz.querySelector('#copia').value),
    sustituir: () => { perfil = pendiente.copia; pendiente = null; E.coche = perfil.coche; guardar(); avisarAjustes(); vitrina(); aviso = 'Partida recuperada.'; pintar(); },
    noSustituir: () => { pendiente = null; pintar(); },
    pista: (v) => { E.pista = v; saluda = false; pintar(); if (pantalla === 'inicio') paisaje(); },
    vueltas: (v) => { E.vueltas = +v; pintar(); }, rivales: (v) => { E.rivales = +v; pintar(); }, dificultad: (v) => { E.dificultad = v; pintar(); },
    jugadores: (v) => { E.jugadores = +v; pintar(); }, coche2: () => { const l = D.coches; E.coche2 = l[(l.findIndex((c) => c.id === E.coche2) + 1) % l.length].id; pintar(); },
    cruce: () => { E.cruce = !E.cruce; pintar(); },
    correr: () => { const o = { modo: E.probar ? 'prueba' : 'carrera', pista: E.pista, vueltas: E.vueltas, rivales: E.rivales, dificultad: E.dificultad, cruce: E.cruce }; if (E.probar) o.coche = E.probar; else if (conTeclado && E.jugadores === 2) Object.assign(o, { modo: 'duelo', coche2: E.coche2, cruce: false }); const va = (jefe) => { cerrar(); op.alCorrer?.({ ...o, jefe }); }; if (o.modo === 'prueba') va(false); else preguntarJefe({ duo: o.modo === 'duelo' }, va); },
    garaje: (v) => { E.garaje = v; aviso = ''; pintar(); alInicio(); },
    ver: (v) => { E.coche = v; aviso = ''; vitrina(); pintar(); },
    tipo: (v) => { E.tipo = v; const l = enGaraje.filter((x) => v === 'todos' || x.tipo === v); if (!l.some((x) => x.id === E.coche)) { E.coche = l[0].id; aviso = ''; vitrina(); } pintar(); alInicio(); },
    elegir: (v) => { E.coche = v; transaccion(G.elegirCoche(perfil, v)); },
    comprarCoche: (v) => { E.coche = v; transaccion(G.comprarCoche(perfil, v, D)); },
    mejorar: (v) => transaccion(G.mejorarCoche(perfil, E.coche, v, D)),
    neumatico: (v) => transaccion(G.comprarNeumatico(perfil, E.coche, v, D)),
    goma: (v) => transaccion(G.comprarNeumatico(perfil, perfil.coche, v, D)),
    hueco: (v) => { E.hueco = v; pintar(); alInicio(); },
    comprarArma: (v) => { const r = G.comprarArma(perfil, v, D); transaccion(r.ok ? G.equiparArma(r.perfil, E.coche, E.hueco, v, D) : r); }, // se compra y se monta
    mejorarArma: (v) => transaccion(G.mejorarArma(perfil, v, D)),
    equipar: (v) => transaccion(G.equiparArma(perfil, E.coche, E.hueco, v || null, D)),
    pintar: (v) => transaccion(G.pintar(perfil, E.coche, v, D)),
    ajustes: (v) => { E.ajustes = v; E.escuchando = null; aviso = ''; pendiente = null; pintar(); },
    calidad: (v) => cambia((a) => { a.imagen.calidad = v; }),
    vista: (v) => cambia((a) => { a.imagen.vista = +v; }),
    imagen: (v) => cambia((a) => { a.imagen[v] = !a.imagen[v]; }),
    control: (v) => cambia((a) => { a.controles[v] = !a.controles[v]; }),
    efecto: (v) => cambia((a) => { a.efectos[v] = !a.efectos[v]; }),
    todos: (v) => cambia((a) => { for (const k of G.EFECTOS) a.efectos[k] = !!v; }),
    enQue: (v) => { E.enQue = v; E.escuchando = null; pintar(); }, palanca: (v) => cambia((a) => { a.controles.tactil.palanca = v; }), nombres: () => cambia((a) => { a.controles.tactil.nombres = !a.controles.tactil.nombres; }),
    zurdo: (v) => cambia((a) => { const q = a.controles.tactil; if (q.zurdo !== !!v) { q.zurdo = !!v; q.sitios = G.espejo(q.sitios); } }), aArmas: (v) => { E.hueco = v; abrir('garaje', { pestana: 'armas' }); },
    colocar: () => op.alColocar?.((r) => { if (r) cambia((a) => { if (r.sitios) a.controles.tactil.sitios[r.lado] = r.sitios; else delete a.controles.tactil.sitios[r.lado]; }); }),
    tecla: (v) => { E.escuchando = v; pintar(); },
    teclasDeSerie: () => cambia((a) => { a.controles.teclas = structuredClone(G.TECLAS); }),
    reanudar: () => { cerrar(); op.alReanudar?.(); },
    reiniciar: () => { const va = (jefe) => { cerrar(); op.alReiniciar?.(jefe === undefined ? {} : { jefe }); }; if (pantalla === 'resultado' && ['carrera', 'duelo'].includes(info.modo || 'carrera')) preguntarJefe({ duo: info.modo === 'duelo' }, va); else va(); },
    salir: () => { cerrar(); op.alSalir?.(); },
    siguiente: (v) => { op.alSalir?.(); E.pista = v; E.probar = null; ACC.correr(); },
    aCompra: (v) => { const [que, hueco] = v.split('|'); op.alSalir?.(); if (hueco) E.hueco = hueco; abrir('garaje', { pestana: que }); },
    aRetos: () => { op.alSalir?.(); abrir('retos'); },
    tele: () => op.sala.tele(),
    revancha: () => { const c = info.cfg; op.alSalir?.(); op.sala.empieza(c); },
    aComprar: (v) => { op.alSalir?.(); abrir('garaje', { pestana: 'coches', coche: v }); },
    aGaraje: () => { op.alSalir?.(); abrir('garaje'); }
  };
  function unirse(t, codigo = '') {
    S.aviso = !S.nombre.trim() ? 'Escribe primero tu nombre.' : t === 'entra' && codigo.length !== 4 ? 'El código tiene cuatro letras.' : '';
    if (S.aviso) { pintar(); raiz.querySelector(S.nombre.trim() ? '[data-a=codigo]' : '[data-a=nombre]')?.focus(); return; }
    op.sala.ficha(S.nombre, S.coche); op.sala.entra(t, codigo);
  }
  const alInicio = () => { const q = raiz.querySelector('.cartas'); if (q) q.scrollLeft = 0; };
  function cambia(fn) { fn(perfil.ajustes); guardar(); avisarAjustes(); pintar(); }
  function proponer(texto) {
    const copia = leerCopia(texto, D);
    E.texto = texto; pendiente = copia && { copia };
    aviso = copia ? '' : 'Eso no es una copia de Umbral. Tu partida no ha cambiado.';
    pintar();
  }
  // En el garaje, arrastrar donde no hay botones gira el vehículo
  let agarra = 0; raiz.addEventListener('pointerdown', (ev) => { if (pantalla === 'garaje' && ev.target === raiz) { agarra = ev.clientX; raiz.setPointerCapture(ev.pointerId); } }); raiz.addEventListener('pointermove', (ev) => { if (agarra) { op.alGirar?.((ev.clientX - agarra) * 0.009); agarra = ev.clientX; } }); for (const e of ['pointerup', 'pointercancel']) raiz.addEventListener(e, () => { agarra = 0; });
  raiz.addEventListener('change', async (ev) => { if (ev.target.id === 'archivo' && ev.target.files[0]) { const f = ev.target.files[0]; proponer(f.size < 1e6 ? await f.text() : ''); } });

  raiz.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-a]');
    if (b && !b.disabled) ACC[b.dataset.a](b.dataset.v);
  });
  raiz.addEventListener('input', (ev) => {
    if (ev.target.dataset.a === 'codigo') { S.escrito = ev.target.value; return; }
    if (ev.target.dataset.a === 'nombre') { S.nombre = ev.target.value; try { localStorage.setItem('umbral.nombre', S.nombre); } catch { /* sin almacenamiento */ } return; }
    const r = ev.target.dataset.r;
    if (!r) return;
    const [g, k] = r.split('.'), v = +ev.target.value;
    perfil.ajustes[g][k] = v;
    ev.target.nextElementSibling.textContent = k === 'fov' ? v + '°' : Math.round(v * 100) + ' %';
    guardar(); avisarAjustes();
  });
  const prever = (ev) => {
    const b = raiz.querySelector('#barras'), f = ev.target.closest?.('[data-prevista]');
    if (b && f) b.innerHTML = decodeURIComponent(f.dataset.prevista);
  };
  raiz.addEventListener('focusin', prever);
  raiz.addEventListener('pointerover', prever);

  // Flechas: mueve el foco al control más cercano en esa dirección
  function mover(dx, dy) {
    const l = [...raiz.querySelectorAll('button:not([disabled]), input, textarea')].filter((n) => n.offsetWidth), a = document.activeElement;
    if (!l.includes(a)) { l[0]?.focus(); return; }
    // lo de al lado cuenta poco si comparte franja: bajar desde un botón ancho lleva a la fila siguiente, no a la más centrada
    const ra = a.getBoundingClientRect();
    let mejor = null, md = Infinity;
    for (const n of l) {
      if (n === a) continue;
      const r = n.getBoundingClientRect(), u = r.x + r.width / 2 - ra.x - ra.width / 2, v = r.y + r.height / 2 - ra.y - ra.height / 2;
      const hueco = dy ? Math.max(0, r.left - ra.right, ra.left - r.right) : Math.max(0, r.top - ra.bottom, ra.top - r.bottom);
      const largo = u * dx + v * dy, punto = largo + hueco * 2.5 + (dy ? Math.abs(r.left - ra.left) * 0.1 : Math.abs(v) * 2.5);
      if (largo > 4 && punto < md) { md = punto; mejor = n; }
    }
    if (mejor) { mejor.focus(); mejor.scrollIntoView({ block: 'nearest' }); }
    else raiz.querySelector('.panel')?.scrollBy(0, dy * 90); // lo que no tiene botones también se lee
  }
  addEventListener('keydown', (ev) => {
    if (!pantalla) return;
    if (E.escuchando) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const k = E.escuchando; E.escuchando = null;
      if (ev.code === 'Escape' && k !== 'pausa') { pintar(); return; }
      cambia((a) => {
        for (const l of Object.values(a.controles.teclas)) { const i = l.indexOf(ev.code); if (i >= 0) l.splice(i, 1); }
        a.controles.teclas[k] = [ev.code];
      });
      return;
    }
    const f = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[ev.code];
    if (ev.code === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); atras(); } // que no vuelva a pausar
    else if (f && ev.target.type !== 'textarea' && !(ev.target.type === 'range' && f[0])) { ev.preventDefault(); mover(...f); }
  }, true);

  // Mando en los menús: cruceta o palanca para moverse, A acepta, B vuelve; Start reanuda
  let sondeando = false, previo = [];
  function botonesMando() {
    const g = [...(navigator.getGamepads?.() || [])].find((p) => p && p.mapping === 'standard');
    if (!g) return [];
    const b = (i) => !!g.buttons[i]?.pressed;
    return [b(12) || g.axes[1] < -0.6, b(13) || g.axes[1] > 0.6, b(14) || g.axes[0] < -0.6, b(15) || g.axes[0] > 0.6, b(0), b(1), b(9)];
  }
  function sondear() {
    if (sondeando) return;
    sondeando = true;
    const paso = () => {
      if (!pantalla) { sondeando = false; return; }
      const ahora = botonesMando(), antes = previo, n = (i) => ahora[i] && !antes[i], a = document.activeElement;
      previo = ahora;
      if (n(0)) mover(0, -1);
      if (n(1)) mover(0, 1);
      for (const [i, d] of [[2, -1], [3, 1]]) if (n(i)) { if (a?.type === 'range') { d > 0 ? a.stepUp() : a.stepDown(); a.dispatchEvent(new Event('input', { bubbles: true })); } else mover(d, 0); }
      if (n(4) && raiz.contains(a)) a.click();
      if (n(5) || (n(6) && pantalla === 'pausa')) atras();
      requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }

  avisarAjustes();
  function sala(o) {
    Object.assign(S, o); if (o.codigo || o.aviso) S.invita = ''; if (o.yo && S.invita && S.nombre.trim()) unirse('entra', S.invita); if (o.gente) S.jefe = o.gente[0]?.nombre;
    if (pantalla === 'salas' && S.codigo) abrir('sala'); else if (pantalla === 'sala' && !S.codigo) abrir('salas'); else if (pantalla === 'sala' || pantalla === 'salas' || pantalla === 'pausa' && 'voz' in o) { pintar(); vitrina(); }
  }
  return { abrir, cerrar, sala, plano, repinta: () => { if (pantalla === 'inicio') pintar(); }, avisaPortada: () => { if (pantalla === 'inicio' && asoma) ponerFondo(); }, get viva() { return viva && pantalla === 'inicio'; }, get abierta() { return !!pantalla; }, get pantalla() { return pantalla; }, get pista() { return E.pista; }, get tapado() { return !fondo.hidden && !!fondo.querySelector('.on'); } };
}
