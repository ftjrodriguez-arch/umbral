// hud.js — Información en carrera. Solo toca el DOM cuando un valor cambia.
import { icono, dibujo, TIPO_ARMA, CORTO, mapaSvg } from './iconos.js';
import { HUECOS } from '../nucleo/garaje.js';
const esSistema = (a) => ['pulso', 'escudo'].includes(a.arma); // no apuntan a nadie: van con el nitro y el freno

const tiempoTxt = (t) => { if (!(t >= 0)) return '—'; const c = Math.floor(t * 100); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
export { tiempoTxt };

// Cuentarrayas del velocímetro: 40 en un arco tendido
const rayas = () => Array.from({ length: 40 }, (_, i) => { const x = 3 + i * 194 / 39, y = 4 + ((x - 100) / 100) ** 2 * 7; return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + 7).toFixed(1)}"/>`; }).join('');
const FILAS = 4; // en el teléfono, solo los de alrededor de quien juega
const cara = (a) => `${dibujo(a.arma)}<s></s><b></b><em>${CORTO[a.arma]}</em>`;

// La primera vez que el navegador pinta un aro de recarga, el salto de cada dibujo, un nombre tachado (y su fondo solo) o un destello tarda hasta 130 ms.
// Se pintan todos una vez, casi transparentes, antes de la primera carrera; crearHud lo borra
export function ensayo(raiz) {
  const arma = (a, c) => `<div class="h-arma puesta a-${TIPO_ARMA[a]} ${c}" style="--f:.4">${cara({ arma: a })}</div>`, lista = (li) => `<ol class="h-orden">${li}</ol>`;
  raiz.classList.add('hud', 'ensayo'); raiz.hidden = false;
  raiz.innerHTML = arma('ametralladora', 'recarga') + arma('ametralladora', 'on') + Object.keys(TIPO_ARMA).map((a) => arma(a, 'cargada')).join('') + lista('<li class="ko">Ana</li>') + lista('<li class="ko" style="width:60px;height:20px"></li>') + lista('<li class="habla">Ana</li>') + '<div class="h-cuenta salta">3</div><div class="h-destello on"></div>';
}

const VA = 320; // metros de camino que se resaltan por delante en el mapa
export function crearHud(raiz, trazado, segundo = false, deArma = null) { // segundo: el del jugador 2, sin botones táctiles
  const m = mapaSvg(trazado);
  raiz.classList.add('hud'); raiz.classList.remove('cine', 'con-jefe', 'ensayo');
  raiz.innerHTML = `
  <div class="h-izq"><div class="h-cab"><div class="h-puesto"><b data-k="puesto">1</b><i>.º</i><span>/<span data-k="de">1</span></span></div>
    <div class="h-vuelta"><div>VUELTA <b data-k="vuelta">1</b><i>/<span data-k="vueltas">2</span></i></div><div class="h-tiempo" data-k="tiempo">0:00.00</div></div></div>
    <div class="h-mejor">MEJOR <span data-k="mejor">—</span></div><ol class="h-orden" aria-label="Clasificación"></ol></div>
  <div class="h-puntos"><div><b data-k="puntos">0</b><i data-k="mult">×1</i></div><div class="h-cadena"><u data-k="cadena"></u></div><div class="h-total">TOTAL <span data-k="total">0</span></div></div>
  <div class="h-jefe" role="meter" aria-label="Blindaje del jefe" aria-valuemin="0" aria-valuemax="100" hidden><span></span><div><u></u></div></div>
  <div class="h-mira" hidden><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M6 30V6h24M70 6h24v24M94 70v24H70M30 94H6V70"/><circle class="m-fija" cx="50" cy="50" r="62" pathLength="1"/></svg><b></b><i></i></div>
  <div class="h-avisos" aria-live="polite"></div>
  <div class="h-contra">SENTIDO CONTRARIO</div>
  <div class="h-viendo" hidden></div>
  <svg class="h-mapa" viewBox="0 0 100 100" role="img" aria-label="Mapa de la pista">
    <path class="m-fondo" d="${m.todo}Z"/><path class="m-base" d="${m.todo}Z"/><path class="m-va" d="${m.todo}Z" pathLength="1" stroke-dasharray="${VA / trazado.largo} ${1 - VA / trazado.largo}"/><path class="m-tunel" d="${m.tunel}"/>
    <path class="m-meta" d="M${m.meta.x - 2.5} ${m.meta.y}h5M${m.meta.x} ${m.meta.y - 2.5}v5"/><g class="m-coches"></g></svg>
  <div class="h-armas"></div>
  <div class="h-velo"><svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true"><g class="v-rayas">${rayas()}</g></svg>
    <div class="h-vida" role="meter" aria-label="Vida" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><span><em class="h-vidas" hidden><i></i><i></i><i></i></em>BLINDAJE</span><div><u data-k="vida"></u></div></div>
    <div class="v-num"><b data-k="kmh">0</b><span><i data-k="marcha">1</i><small>km/h</small></span></div>
    <div class="h-nitro"><span>NITRO</span><div><u data-k="nitro"></u></div></div></div>
  <div class="h-cuenta" aria-live="assertive"></div><div class="h-destello"></div><div class="h-win" role="status"></div>`;

  const $ = (s) => raiz.querySelector(s), k = {}, ultimo = {};
  for (const n of raiz.querySelectorAll('[data-k]')) k[n.dataset.k] = n;
  const marcas = $('.h-vidas'), viendo = $('.h-viendo'), rayitas = [...raiz.querySelectorAll('.v-rayas line')], avisos = $('.h-avisos'), capaCoches = $('.m-coches'), armas = $('.h-armas');
  const puntosMapa = [], filas = [], tabla = $('.h-orden'); let tOrden = 0, tPuesto = 0, tMapa = 0;
  let firmaArmas = '', casillas = [], rayasOn = -1, tCuenta = 0;
  const texto = (n, v) => { if (ultimo[n] !== v) { ultimo[n] = v; k[n].textContent = v; } };
  const barra = (n, f) => { const v = Math.round(Math.max(0, Math.min(1, f)) * 200) / 200; if (ultimo[n] !== v) { ultimo[n] = v; k[n].style.transform = `scaleX(${v})`; } };

  // En pantalla táctil la munición y la recarga se ven en los propios botones de disparo
  function montarArmas(huecos, arsenal) {
    document.body.classList.toggle('sin-armas', !HUECOS.some((h) => huecos?.[h])); // contrarreloj: nada que enseñar
    if (arsenal) { // todas las que tienes, cada una con su botón: se toca y dispara
      const L = Object.values(arsenal).sort((a, b) => esSistema(a) - esSistema(b)), q = (s) => document.querySelector('#tactil ' + s), mas = q('.t-mas'), montada = (a) => HUECOS.find((h) => huecos[h] === a), sueltas = L.filter((a) => !montada(a)), boton = (a) => `<button type="button" data-arma="${a.arma}" class="a-${TIPO_ARMA[a.arma]}" aria-label="${a.nombre}">${cara(a)}</button>`;
      armas.innerHTML = [...L].reverse().sort((a, b) => !!montada(a) - !!montada(b)).map((a) => `<button type="button" tabindex="-1" data-arma="${a.arma}" class="h-arma a-${TIPO_ARMA[a.arma]}${montada(a) ? ' puesta' : ''}" aria-label="${a.nombre}">${cara(a)}</button>`).join('');
      if (mas) { const x = sueltas.filter((a) => !esSistema(a)); mas.innerHTML = x.map(boton).join(''); q('.t-ex').innerHTML = sueltas.filter(esSistema).map(boton).join(''); q('.t-abre').hidden = !x.length; q('.t-abre b').textContent = x.length || ''; }
      casillas = L.map((a) => { const c = armas.querySelector(`[data-arma=${a.arma}]`), h = montada(a), t = q(h ? `[data-b=${h}]` : `[data-arma=${a.arma}]`); if (t && h) { t.innerHTML = cara(a); t.classList.remove('vacio'); for (const k of [...t.classList]) if (k.startsWith('a-')) t.classList.remove(k); t.classList.add('a-' + TIPO_ARMA[a.arma]); } deArma?.(c, a.arma); if (t && !h) deArma?.(t, a.arma); return { a, c, t, b: c.querySelector('b'), v: '', f: -1, n: a.municion }; });
      for (const h of HUECOS) if (!huecos[h]) { const t = q(`[data-b=${h}]`); if (t) { t.innerHTML = icono(h) + '<b></b><em>Vacío</em>'; t.classList.add('vacio'); } }
      return;
    }
    armas.innerHTML = HUECOS.map((h) => { const a = huecos?.[h]; return `<div class="h-arma puesta${a ? ' a-' + TIPO_ARMA[a.arma] : ' vacio'}">${a ? cara(a) : icono(h) + '<b></b>'}</div>`; }).join('');
    casillas = [...armas.children].map((c, i) => {
      const a = huecos?.[HUECOS[i]], t = segundo ? null : document.querySelector(`#tactil [data-b=${HUECOS[i]}]`);
      if (t) { t.innerHTML = a ? cara(a) : icono(HUECOS[i]) + '<b></b><em>Vacío</em>'; t.classList.toggle('vacio', !a); }
      return { c, t, b: c.querySelector('b'), v: '', f: -1, n: a?.municion };
    });
  }

  return {
    mostrar(b) { raiz.hidden = !b; },
    actualizar(e, dt) { // devuelve true cuando alguna arma acaba de recargarse, para que suene
      let listo = false;
      texto('vuelta', e.vuelta); texto('vueltas', e.vueltas); texto('tiempo', tiempoTxt(e.tiempo)); texto('mejor', tiempoTxt(e.mejor));
      texto('puntos', Math.round(e.puntos || 0)); texto('mult', '×' + (e.multiplicador || 1)); barra('cadena', e.cadena ?? 0); texto('total', Math.round(e.puntosTotal ?? 0));
      texto('puesto', e.puesto); texto('de', e.total); raiz.classList.toggle('solo', e.total < 2);
      texto('kmh', Math.round(e.kmh)); texto('marcha', e.marcha); barra('nitro', e.nitro); barra('vida', e.vida); if (!segundo && ultimo.nitro !== ultimo.ani) { ultimo.ani = ultimo.nitro; document.querySelector('#tactil [data-b=nitro]')?.style.setProperty('--f', ultimo.nitro); } raiz.classList.toggle('sin-puntos', !(e.puntos > 0));
      const pv = Math.round(Math.max(0, e.vida) * 100); if (pv !== ultimo.pv) { ultimo.pv = pv; k.vida.closest('[role=meter]').setAttribute('aria-valuenow', pv); }
      if (e.vidas !== ultimo.vidas) { ultimo.vidas = e.vidas; marcas.hidden = e.vidas === undefined; [...marcas.children].forEach((n, i) => n.classList.toggle('off', i >= e.vidas)); k.vida.closest('[role=meter]').setAttribute('aria-label', e.vidas === undefined ? 'Vida' : `Vida. Quedan ${e.vidas} vidas`); raiz.classList.toggle('eliminado', e.vidas === 0); }
      if (e.viendo !== ultimo.viendo) { ultimo.viendo = e.viendo; viendo.hidden = !e.viendo; viendo.textContent = 'Eliminado · viendo a ' + e.viendo; }
      raiz.classList.toggle('herido', e.vida < 0.3); raiz.classList.toggle('turbo', !!e.jugador?.usaNitro);
      raiz.classList.toggle('contramano', !!e.contramano); raiz.classList.toggle('en-cabina', !!e.cabina);
      const on = Math.round(Math.max(0, Math.min(1, e.kmh / (e.kmhMax || 300))) * rayitas.length);
      if (on !== rayasOn) { rayasOn = on; rayitas.forEach((r, i) => r.classList.toggle('on', i < on)); }

      let firma = document.body.classList.contains('tactil') ? 't' : '';
      for (const h of HUECOS) firma += (e.huecos?.[h]?.arma || '-') + ' '; if (e.arsenal) firma += Object.keys(e.arsenal);
      if (firma !== firmaArmas) { firmaArmas = firma; ultimo.ani = -1; montarArmas(e.huecos, e.arsenal); }
      for (let i = 0; i < casillas.length; i++) {
        const c = casillas[i], a = c.a || e.huecos?.[HUECOS[i]];
        if (!a) continue;
        const recargando = a.municion <= 0, v = recargando ? '…' : String(a.municion);
        const f = recargando && a.recarga ? Math.round((1 - a.espera / a.recarga) * 50) / 50 : 1;
        if (v !== c.v) { const ya = c.v === '…' && !recargando; listo ||= ya; c.v = v; c.b.textContent = v; if (c.t) c.t.querySelector('b').textContent = v; for (const q of [c.c, c.t]) { q?.classList.toggle('recarga', recargando); q?.classList.toggle('cargada', ya); } }
        if (f !== c.f) { c.f = f; c.c.style.setProperty('--f', f); c.t?.style.setProperty('--f', f); }
        if (a.municion < c.n) for (const q of [c.c, c.t]) q?.querySelector('s')?.animate([{ opacity: .8, transform: 'scale(.8)' }, { opacity: 0, transform: 'scale(1.45)' }], 240); // toque de luz al disparar
        c.n = a.municion;
      }

      if ((tMapa -= dt) <= 0) { tMapa = 0.045; // el mapa, unas 20 veces por segundo: redibujarlo en cada fotograma costaba más que se notaba
      const va = Math.round((e.jugador?.s || 0) / 6); if (va !== ultimo.va) { ultimo.va = va; $('.m-va').style.strokeDashoffset = -va * 6 / trazado.largo; }
      const lista = e.coches || [];
      while (puntosMapa.length < lista.length + 1) {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        capaCoches.prepend(c); puntosMapa.push(c); // el del jugador queda el último: se dibuja encima
      }
      for (let i = 0; i < puntosMapa.length; i++) {
        const p = i === 0 ? e.jugador : lista[i - 1], c = puntosMapa[i];
        c.style.display = p ? '' : 'none';
        if (!p) continue;
        c.setAttribute('cx', m.px(p.x)); c.setAttribute('cy', m.pz(p.z)); c.setAttribute('r', i === 0 ? 3.4 : 2);
        c.setAttribute('class', i === 0 ? 'yo' : p.jefe ? 'jefe' : 'otro');
      } }
      // Cuatro veces por segundo, o al cambiar tu puesto: dos coches emparejados no hacen parpadear los nombres
      if ((tOrden -= dt) <= 0 || e.puesto !== tPuesto) {
        tOrden = 0.25; tPuesto = e.puesto; const o = e.orden || [];
        while (filas.length < o.length) { const li = document.createElement('li'); li.dataset.n = filas.length + 1; tabla.append(li); filas.push({ li, v: '' }); }
        const ini = Math.max(0, Math.min(o.length - FILAS, o.indexOf(e.jugador) - 1)); filas.forEach((f, i) => { f.li.classList.toggle('lejos', i < ini || i >= ini + FILAS); const c = f.c = o[i], ko = c.vidas === 0, v = `${c.nombre}${c === e.jugador ? ' yo' : ''}${ko ? ' ko' : ''}`; if (v !== f.v) { f.v = v; f.li.textContent = c.nombre; f.li.classList.toggle('yo', c === e.jugador); f.li.classList.toggle('ko', ko); } });
      }
      if (tCuenta > 0 && (tCuenta -= dt) <= 0) $('.h-cuenta').textContent = '';
      return listo;
    },
    // Barra del jefe. Sin nombre, se esconde
    jefe(nombre, f = 0, furia = false) {
      const j = $('.h-jefe'), v = nombre ? Math.round(Math.max(0, f) * 100) : -1; if (ultimo.jefe === v && ultimo.furia === furia) return; ultimo.jefe = v; ultimo.furia = furia;
      j.hidden = !nombre; raiz.classList.toggle('con-jefe', !!nombre); if (!nombre) return; j.firstChild.textContent = nombre; j.querySelector('u').style.transform = `scaleX(${v / 100})`; j.setAttribute('aria-valuenow', v); j.classList.toggle('furia', furia);
    },
    habla(ids) { for (const f of filas) f.li.classList.toggle('habla', ids.includes(f.c?.humano)); }, // quién está hablando
    // Uno cada vez, y los de puntos («leve») no quitan de en medio a los importantes
    // Mira sobre el coche marcado. x, y y lado en píxeles; f: de 0 (apuntando) a 1 (marcado). Sin nombre, se esconde
    mira(nombre, x, y, lado, f, m) {
      const q = $('.h-mira'); if (q.hidden === !!nombre) { q.hidden = !nombre; if (!nombre) document.body.classList.remove('marcado'); } if (!nombre) return; q.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; const l = Math.round(lado * (1.5 - 0.5 * f)); if (ultimo.miraL !== l) { ultimo.miraL = l; q.style.setProperty('--l', l + 'px'); }
      q.classList.toggle('fija', f >= 1); document.body.classList.toggle('marcado', f >= 1); q.classList.toggle('bajo', y - l / 2 < 44); /* sin sitio arriba (vista aérea), nombre y distancia van debajo */ if (ultimo.miraN !== nombre) { ultimo.miraN = nombre; q.querySelector('b').textContent = nombre; } const t = (ultimo.fija >= 1 ? 'FIJADO · ' : ultimo.fija > 0 ? 'FIJANDO · ' : f >= 1 ? 'MARCADO · ' : '') + m + ' m'; if (ultimo.miraT !== t) { ultimo.miraT = t; q.querySelector('i').textContent = t; }
    },
    // Tierra-aire: un aro que se cierra alrededor de la mira; entero y con rombo, fijado. f: 0..1
    fija(f) { const v = Math.round(f * 24) / 24; if (ultimo.fija === v) return; ultimo.fija = v; const q = $('.h-mira'); q.style.setProperty('--fj', v); q.classList.toggle('busca', v > 0); q.classList.toggle('fijado', v >= 1); if (!segundo) document.body.classList.toggle('fijado', v >= 1); },
    aviso(titulo, detalle = '', clase = '') {
      const hay = avisos.firstChild; if (clase === 'leve' && hay && !hay.classList.contains('leve')) return;
      const d = document.createElement('div');
      d.className = 'h-aviso ' + clase;
      d.innerHTML = '<b></b><i></i>';
      d.firstChild.textContent = titulo; d.lastChild.textContent = detalle;
      avisos.replaceChildren(d);
      setTimeout(() => d.remove(), 1800);
    },
    cuenta(t) {
      const c = $('.h-cuenta');
      c.classList.toggle('ancha', String(t).length > 3); c.textContent = t; tCuenta = t ? 1.1 : 0;
      c.classList.remove('salta'); void c.offsetWidth; c.classList.add('salta');
    },
    cine(b = true) { raiz.classList.toggle('cine', b); if (!b) $('.h-win').classList.remove('on', 'pista'); },
    pista(nombre, detalle) { this.win(nombre, detalle, false); $('.h-win').classList.add('pista'); $('.h-win').insertAdjacentHTML('beforeend', '<small class="h-saltar">Saltar ›</small>'); },
    win(titulo, detalle, gana) { const w = $('.h-win'); w.innerHTML = '<b></b><i></i>'; w.firstChild.textContent = titulo; w.lastChild.textContent = detalle; w.classList.toggle('gana', gana); w.classList.toggle('elim', titulo === 'ELIMINADO'); w.classList.add('on'); },
    destello(ver = true) { const d = $('.h-destello'); d.classList.remove('on'); if (!ver) return; void d.offsetWidth; d.classList.add('on'); }
  };
}
