// controles.js — Teclado, mando estándar y pantalla táctil → una sola entrada.
// leer() devuelve SIEMPRE el mismo objeto: { acel, freno, giro, mano, nitro,            (entrada del coche)
//   frontal, techo, trasero, atras (mantenidos),  camara, volver, pausa (una vez por pulsación) }
import { TECLAS, TACTILES } from '../nucleo/garaje.js';
import { icono, dibujo, CORTO } from './iconos.js';

// Desvío del dedo en radios del aro (x a la derecha, y hacia abajo) → giro y pedales.
// Cada eje va por su cuenta: en diagonal se puede girar a fondo sin soltar el acelerador.
const VOLUMEN = { AudioVolumeUp: 'vol+', AudioVolumeDown: 'vol-' };
const MUERTA = 0.09, TOPE = 0.8;
export function palancaTactil(x, y) {
  const eje = (v) => Math.min(1, Math.max(0, Math.abs(v) - MUERTA) / (1 - MUERTA)), pedal = Math.min(1, eje(y) / 0.55); // a fondo a poco más de medio recorrido
  return { giro: Math.sign(x) * Math.min(1, eje(x) / TOPE) ** 1.15, // a fondo al 80 % del recorrido
    acel: y < 0 ? pedal : 0, freno: y > 0 ? pedal : 0 };
}

// Dos jugadores en el mismo teclado: el 1 a la izquierda y el 2 con las flechas
export const DUO = [
  { acelerar: ['KeyW'], frenar: ['KeyS'], izquierda: ['KeyA'], derecha: ['KeyD'], mano: ['Space'], nitro: ['ShiftLeft'], frontal: ['KeyF'], techo: ['KeyG'], trasero: ['KeyH'], camara: ['KeyC'], atras: ['KeyV'], volver: ['KeyR'], pausa: ['Escape'] },
  { acelerar: ['ArrowUp'], frenar: ['ArrowDown'], izquierda: ['ArrowLeft'], derecha: ['ArrowRight'], mano: ['KeyM', 'NumpadDecimal'], nitro: ['KeyL', 'Numpad0'], frontal: ['KeyK', 'Numpad1'], techo: ['KeyO', 'Numpad2'], trasero: ['KeyP', 'Numpad3'], camara: ['KeyU'], atras: ['KeyI'], volver: ['Backspace'], pausa: [] },
];

export function crearControles(ajustes, alAprender) { // alAprender: quien juega ya sabe conducir (se guarda); sin él, no hay aviso de manejo
  const bajo = new Set(), golpes = new Set(), tac = new Set(), nueva = () => ({ acel: 0, freno: 0, giro: 0, mano: false, nitro: false, frontal: false, techo: false, trasero: false, armas: [], atras: false, camara: false, volver: false, pausa: false }), lugares = [0, 1].map(() => ({ e: nueva(), antes: {}, conMando: false }));
  let duo = false;
  const teclas = (i = 0) => duo ? DUO[i] : ajustes?.controles?.teclas || TECLAS;
  const joy = { id: null, x: 0, y: 0, giro: 0, acel: 0, freno: 0 };
  let capa = null, visible = false, tocado = false, RADIO = 56, editando = null; // RADIO en px: la mitad del aro (.t-joy); cambia con el tamaño que elija el jugador

  addEventListener('keydown', (ev) => {
    if (ev.target.closest?.('#menu:not([hidden])')) return;
    const usada = Object.values(teclas()).concat(duo ? Object.values(teclas(1)) : []).some((l) => l.includes(ev.code));
    if (usada && ev.code !== 'Escape') { ev.preventDefault(); aprende(); }
    if (!ev.repeat) golpes.add(ev.code);
    if (VOLUMEN[ev.code] && !ev.repeat && window.UmbralApp) { ev.preventDefault(); golpes.add(VOLUMEN[ev.code]); } // los botones de volumen cambian la vista (petición del usuario): los manda la app de Android en carrera; un navegador de teléfono no los entrega
    bajo.add(ev.code);
  });
  addEventListener('keyup', (ev) => bajo.delete(ev.code));
  addEventListener('blur', () => { bajo.clear(); soltarTactil(); });
  // al girar el aparato, los dedos ya no están donde nacieron
  matchMedia('(orientation: portrait)').addEventListener('change', () => { soltarTactil(); if (editando) editando.gira(); else acomodar(); });
  addEventListener('touchstart', () => { if (!tocado) { tocado = true; montar(); } }, { passive: true });

  // El aviso de manejo: sale hasta que se conduce por primera vez, con lo que sea
  function aprende() { const n = capa?.querySelector('.t-aviso'); if (!n) return; n.parentNode.classList.remove('nuevo'); n.remove(); alAprender(); }
  const soltarJoy = () => { joy.id = null; joy.giro = joy.acel = joy.freno = 0; if (capa) { capa.querySelector('.t-joy').hidden = true; capa.querySelector('.t-guia').hidden = false; } };
  const soltarTactil = () => { tac.clear(); for (const b of capa?.querySelectorAll('.on') || []) b.classList.remove('on'); soltarJoy(); };

  function montar() {
    capa = document.createElement('div');
    capa.id = 'tactil';
    const N = { ...CORTO, frontal: 'Frontal', techo: 'Techo', trasero: 'Trasera' }, b = (id, nombre) => `<button type="button" data-b="${id}" aria-label="${nombre}">${dibujo(id)}${N[id] ? `<em>${N[id]}</em>` : ''}</button>`, puntas = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M42 17l8-8 8 8M42 83l8 8 8-8M17 42l-8 8 8 8M83 42l8 8-8 8"/></svg>';
    capa.innerHTML = `<div class="t-zona" aria-label="Joystick: gira a los lados, arriba acelera, abajo frena"><i class="t-guia" data-b="palanca"><i></i>${puntas}</i><i class="t-joy" hidden><i></i>${puntas}</i></div>
      <div class="t-vista"></div>
      <div class="t-der"><div class="t-sueltas"><div class="t-mas"></div><button type="button" class="t-abre" aria-label="Más armas" aria-expanded="false" hidden><i></i><b></b></button></div>
        <div class="t-sis">${b('mano', 'Freno de mano')}<div class="t-ex"></div>${b('nitro', 'Nitro')}</div>
        <div class="t-fuego">${b('trasero', 'Arma trasera')}${b('techo', 'Arma de techo')}${b('frontal', 'Arma frontal')}</div></div>
      <div class="t-arriba">${b('volver', 'Volver a la pista')}${b('camara', 'Cambiar cámara')}${b('pausa', 'Pausa')}</div>`;
    document.body.append(capa);
    document.body.classList.add('tactil');
    const abre = capa.querySelector('.t-abre'), T = ajustes?.controles?.tactil || {}, pinta = () => { capa.classList.toggle('abierto', !!T.mas); document.body.classList.toggle('mas-armas', !!T.mas); abre.setAttribute('aria-expanded', !!T.mas); }; pinta();
    if (alAprender && !T.sabe) { const g = capa.querySelector('.t-guia'); g.classList.add('nuevo'); g.insertAdjacentHTML('beforeend', '<b class="t-aviso" role="status">Apoya el pulgar y arrastra: arriba, acelera</b>'); }
    abre.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (editando) return; T.mas = !T.mas; pinta(); }); // las armas que no van montadas: se despliegan y así se quedan
    for (const btn of capa.querySelectorAll('button[data-b]')) {
      const id = btn.dataset.b;
      const suelta = () => { tac.delete(id); btn.classList.remove('on'); };
      btn.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (editando) return; tac.add(id); golpes.add('t:' + id); btn.classList.add('on'); });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(n, suelta);
      btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
    }
    // Joystick flotante: el aro nace donde se apoya el dedo y solo atiende a ese dedo
    const zona = capa.querySelector('.t-zona'), aro = zona.querySelector('.t-joy'), pomo = aro.firstElementChild, guia = zona.querySelector('.t-guia');
    zona.addEventListener('pointerdown', (ev) => {
      if (joy.id !== null || editando) return;
      ev.preventDefault(); zona.setPointerCapture(ev.pointerId);
      aprende(); joy.id = ev.pointerId; joy.x = ev.clientX; joy.y = ev.clientY;
      aro.style.left = ev.clientX + 'px'; aro.style.top = ev.clientY + 'px'; pomo.style.transform = ''; aro.hidden = false; guia.hidden = true;
    });
    zona.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== joy.id) return;
      // Si el dedo se pasa del aro, el aro lo sigue: al volver, el giro cambia en el acto y no hay que deshacer lo que sobró
      joy.x = Math.max(ev.clientX - RADIO, Math.min(ev.clientX + RADIO, joy.x)); joy.y = Math.max(ev.clientY - RADIO, Math.min(ev.clientY + RADIO, joy.y));
      const dx = ev.clientX - joy.x, dy = ev.clientY - joy.y, k = Math.min(1, RADIO / (Math.hypot(dx, dy) || 1)); // cada eje por su cuenta; el pomo se dibuja dentro del aro
      aro.style.left = joy.x + 'px'; aro.style.top = joy.y + 'px'; pomo.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      Object.assign(joy, palancaTactil(dx / RADIO, dy / RADIO));
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zona.addEventListener(n, (ev) => { if (ev.pointerId === joy.id) soltarJoy(); });
    zona.addEventListener('contextmenu', (ev) => ev.preventDefault());
    // Deslizar en la mitad libre (la de los botones, por detrás de ellos): hacia arriba, la vista siguiente; hacia abajo, la anterior. Una página no recibe los botones de volumen
    const vz = capa.querySelector('.t-vista'); let des = null;
    vz.addEventListener('pointerdown', (ev) => { if (!editando) des = { id: ev.pointerId, x: ev.clientX, y: ev.clientY }; });
    vz.addEventListener('pointerup', (ev) => { if (des?.id !== ev.pointerId) return; const dx = ev.clientX - des.x, dy = ev.clientY - des.y; des = null; if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx) * 1.3) golpes.add(dy < 0 ? 'vol+' : 'vol-'); });
    vz.addEventListener('pointercancel', () => { des = null; });
    acomodar(); tactil(visible);
  }
  // Aspecto y sitio de los botones según los ajustes. Sin sitios propios mandan los estilos
  const lado = () => matchMedia('(orientation: portrait)').matches ? 'v' : 'h', pieza = (id) => capa.querySelector(`[data-b=${id}]`);
  function acomodar(sitios = ajustes?.controles?.tactil?.sitios?.[lado()]) {
    if (!capa) return; const a = ajustes?.controles?.tactil || {};
    capa.dataset.palanca = a.palanca || 'semi'; capa.classList.toggle('zurdo', !!a.zurdo); document.body.classList.toggle('es-zurdo', !!a.zurdo); capa.classList.toggle('nombres', a.nombres !== false); capa.classList.toggle('a-medida', !!sitios);
    for (const id of TACTILES) { const q = pieza(id).style, s = sitios?.[id]; for (const [n, v] of [['--x', s && s[0] * 100 + '%'], ['--y', s && s[1] * 100 + '%'], ['--k', s && s[2]]]) if (s) q.setProperty(n, v); else q.removeProperty(n); }
    const k = sitios?.palanca[2] || 1; RADIO = 56 * k; capa.style.setProperty('--kp', k);
  }
  // Colocar los botones con el dedo. al(sitios | null): lo que queda para esta posición del aparato; null = los de serie
  function editar(al) {
    if (editando) return; if (!capa) { tocado = true; montar(); } soltarTactil();
    let S = null, sel = null, arrastra = null; const o = document.createElement('div'); o.className = 't-editor'; const zurdo = !!ajustes?.controles?.tactil?.zurdo;
    o.innerHTML = '<p>Arrastra cada botón a donde te quede cómodo. Toca uno para cambiar su tamaño.</p><div><button type="button" data-e="menos" aria-label="Más pequeño">−</button><button type="button" data-e="mas" aria-label="Más grande">+</button><button type="button" data-e="serie">Como venían</button><button type="button" data-e="no">Cancelar</button><button type="button" data-e="si">Listo</button></div>';
    capa.append(o); capa.classList.add('editando'); const estaba = visible; capa.hidden = false;
    const mide = () => { const w = innerWidth, h = innerHeight, g = ajustes?.controles?.tactil?.sitios?.[lado()]; S = {}; for (const id of TACTILES) { const r = pieza(id).getBoundingClientRect(); S[id] = [(r.x + r.width / 2) / w, (r.y + r.height / 2) / h, g?.[id]?.[2] || 1]; } };
    const elige = (id) => { sel = id; for (const x of TACTILES) pieza(x).classList.toggle('t-elegido', x === id); }, pon = () => acomodar(S);
    let propio = !!ajustes?.controles?.tactil?.sitios?.[lado()]; mide(); pon(); elige('frontal');
    const baja = (ev) => { const n = ev.target.closest?.('[data-b]'); if (!n) return; ev.preventDefault(); ev.stopPropagation(); const s = S[n.dataset.b]; elige(n.dataset.b); arrastra = { id: ev.pointerId, b: n.dataset.b, dx: s[0] * innerWidth - ev.clientX, dy: s[1] * innerHeight - ev.clientY }; };
    const mueve = (ev) => { if (ev.pointerId !== arrastra?.id) return; propio = true; const s = S[arrastra.b], r = pieza(arrastra.b).getBoundingClientRect(), mx = r.width / 2 / innerWidth, my = r.height / 2 / innerHeight, [a, b] = arrastra.b !== 'palanca' ? [mx, 1 - mx] : zurdo ? [0.5 + mx, 1 - mx] : [mx, 0.5 - mx]; // la palanca se queda en su mitad: ahí es donde se apoya el dedo
      s[0] = Math.max(a, Math.min(Math.max(a, b), (ev.clientX + arrastra.dx) / innerWidth)); s[1] = Math.max(my, Math.min(1 - my, (ev.clientY + arrastra.dy) / innerHeight)); pon(); };
    const sube = (ev) => { if (ev.pointerId === arrastra?.id) arrastra = null; };
    const pulsa = (ev) => { const e = ev.target.closest?.('[data-e]')?.dataset.e; if (!e) return; if (e === 'menos' || e === 'mas') { propio = true; S[sel][2] = Math.max(0.75, Math.min(1.7, S[sel][2] + (e === 'mas' ? 0.1 : -0.1))); pon(); } else if (e === 'serie') { propio = false; acomodar(null); S = null; const g = ajustes.controles.tactil.sitios; ajustes.controles.tactil.sitios = {}; mide(); ajustes.controles.tactil.sitios = g; } else fin(e === 'si'); };
    const fin = (si) => { capa.removeEventListener('pointerdown', baja, true); capa.removeEventListener('pointermove', mueve, true); for (const n of ['pointerup', 'pointercancel']) capa.removeEventListener(n, sube, true); o.remove(); capa.classList.remove('editando'); elige(''); editando = null; acomodar(); tactil(estaba); al(si ? { lado: lado(), sitios: propio ? S : null } : undefined); };
    capa.addEventListener('pointerdown', baja, true); capa.addEventListener('pointermove', mueve, true); for (const n of ['pointerup', 'pointercancel']) capa.addEventListener(n, sube, true); o.addEventListener('click', pulsa);
    editando = { gira() { arrastra = null; propio = !!ajustes?.controles?.tactil?.sitios?.[lado()]; acomodar(); mide(); pon(); } };
  }
  function tactil(b) {
    visible = b; try { window.UmbralApp?.carrera?.(!!b); } catch {} // la app solo se queda los botones de volumen mientras se corre
    if (capa) capa.hidden = !b;
    if (!b) soltarTactil();
  }

  // i: 0 o 1. Con dos jugadores y un solo mando, el mando es del segundo
  function leer(i = 0) {
    const L = lugares[i], { e, antes } = L, mia = teclas(i);
    const alguna = (accion, set) => mia[accion].some((c) => set.has(c));
    const mantenida = (a) => alguna(a, bajo) || !duo && tac.has(a);
    const pulsada = (a) => alguna(a, golpes) || !duo && golpes.has('t:' + a);
    const mandos = [...(navigator.getGamepads?.() || [])].filter((p) => p && p.mapping === 'standard'), g = duo && mandos.length < 2 ? (i ? mandos[0] : undefined) : mandos[i];
    const boton = (i) => { const v = g?.buttons[i]?.value || 0; return v > 0.05 ? v : 0; }; // un gatillo con holgura no frena
    const nuevo = (i) => { const v = boton(i) > 0.5, r = v && !antes[i]; antes[i] = v; return r; };
    let giro = (mantenida('derecha') ? 1 : 0) - (mantenida('izquierda') ? 1 : 0);
    const palanca = g?.axes[0] || 0;
    if (Math.abs(palanca) > 0.12) giro = Math.sign(palanca) * (Math.abs(palanca) - 0.12) / 0.88;
    giro += boton(15) - boton(14) + joy.giro;
    e.giro = Math.max(-1, Math.min(1, giro));
    e.freno = Math.max(mantenida('frenar') ? 1 : 0, boton(6), joy.freno);
    e.acel = Math.max(mantenida('acelerar') ? 1 : 0, boton(7), joy.acel);
    if (ajustes?.controles?.autoAcelerar && !e.freno) e.acel = 1;
    e.mano = mantenida('mano') || boton(1) > 0.5;
    e.nitro = mantenida('nitro') || boton(0) > 0.5;
    // Las armas también se disparan si la tecla se pulsó y soltó entre dos lecturas
    e.frontal = mantenida('frontal') || pulsada('frontal') || boton(2) > 0.5;
    e.techo = mantenida('techo') || pulsada('techo') || boton(3) > 0.5;
    e.trasero = mantenida('trasero') || pulsada('trasero') || boton(5) > 0.5;
    e.armas = duo ? [] : [...new Set([...tac, ...golpes])].filter((k) => k.startsWith('arma:')).map((k) => k.slice(5));
    e.atras = mantenida('atras') || boton(4) > 0.5;
    const camara = nuevo(12), volver = nuevo(8), pausa = nuevo(9);
    e.camara = pulsada('camara') || camara || golpes.has('vol+'); e.camaraAtras = golpes.has('vol-');
    e.volver = pulsada('volver') || volver;
    e.pausa = pulsada('pausa') || pausa;
    if (!duo || i) golpes.clear();
    // si se desconecta el mando con el que se jugaba, la carrera se pausa
    if (g && (e.acel || e.freno || e.giro || g.buttons.some((b) => b.pressed))) { L.conMando = true; aprende(); }
    else if (!g && L.conMando) { L.conMando = false; e.pausa = true; }
    return e;
  }
  // Botón de un arma concreta, en la pantalla táctil o en la lista del marcador
  function deArma(btn, id) {
    const k = 'arma:' + id, suelta = () => { tac.delete(k); btn.classList.remove('on'); };
    btn.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (editando) return; tac.add(k); golpes.add(k); btn.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(n, suelta); btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }
  return { leer, deArma, tactil, acomodar: () => acomodar(), editar, dos(b) { duo = b; for (const L of lugares) L.conMando = false; } };
}
