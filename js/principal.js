// principal.js — Arranque, estados del juego y bucle. La lógica vive en nucleo/, el dibujo en mundo/ y los menús en ui/.
import { giro } from './ui/giro.js';
import * as THREE from 'three';
import { U, iniciarMateriales, material, cargarTexturas } from './mundo/materiales.js';
import { crearDibujo } from './mundo/dibujo.js';
import { crearMundo } from './mundo/mundo.js';
import { crearPortales } from './mundo/portales.js';
import { crearDerrumbe } from './mundo/derrumbe.js';
import { crearGigante } from './nucleo/gigante.js';
import { crearGiganteVista } from './mundo/gigante.js';
import { portalesDe, mundoEn, cruza, lanza } from './nucleo/portales.js';
import { TEMAS } from './mundo/temas.js';
import { crearEfectos } from './mundo/efectos.js';
import { crearRestos } from './mundo/restos.js';
import { cargarModelos, hay, crearVista, crearCabina, crearAparcados, modeloTrafico } from './coches.js';
import { crearTrazado } from './nucleo/trazado.js';
import { crearCoche, colocar, pasoCoche, chocar, vientoEn, DT, guiar } from './nucleo/fisica.js';
import { crearFestejo, pasoFestejo, DURA, CORTE } from './nucleo/festejo.js';
import { DIFICULTAD, crearPiloto, pensar, pasoTrafico } from './nucleo/piloto.js';
import { crearPeligros } from './nucleo/peligros.js';
import { crearCajas, VALE } from './nucleo/cajas.js';
import { oscuridad, enciende } from './nucleo/camino.js';
import { crearPremios } from './mundo/premios.js';
import { crearTormenta } from './nucleo/tormenta.js';
import { crearCombate, crearHuecos, crearArsenal, buscarBlanco, fijar, tramoDano, MARCA } from './nucleo/armas.js';
import { VIDAS, PAUSA_FINAL, ESPECTA, ELIMINADO, desde, golpeChoque, eliminado, enPie, anotaVidas, clasifica, sinCarrera, ultimoEnPie } from './nucleo/vidas.js';
import { crearPuntos } from './nucleo/puntos.js';
import { crearRitmo } from './nucleo/ritmo.js';
import { crearCaja } from './nucleo/motor.js';
import { empezarCopa, carreraDeCopa, anotarCopa } from './nucleo/copa.js';
import { crearGrabadora, crearFantasma, claveFantasma } from './nucleo/fantasma.js';
import { comprobarRetos } from './nucleo/retos.js';
import * as GA from './nucleo/garaje.js';
import { crearAzar, lim, mezcla, acercar, ladoMuro } from './nucleo/util.js';
import { crearDron, VUELO } from './nucleo/dron.js';
import { crearHud, ensayo, tiempoTxt } from './ui/hud.js';
import { crearMenu } from './ui/menu.js';
import { crearEscaparate } from './mundo/escaparate.js';
import { crearPortada } from './mundo/portada.js';
import { crearControles } from './ui/controles.js';
import { crearSonido } from './sonido.js';
import { STATS_JEFE, jefePara, vidaJefe, entraJefe, sitioJefe, nuevaPasada, pasoPasada, otraPasada, saltaJefe, sinRebote, furioso, cobrarJefe } from './nucleo/jefe.js';
import { crearVoz } from './voz.js';
import { icono } from './ui/iconos.js';
import { crearTele } from './tele.js';
import { crearVersion } from './ui/version.js';
import { crearRed, foto, aplica, desliza, fotoTrafico, aplicaTrafico } from './red.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), QA = Q.has('qa');
// Dónde está el servidor de las salas: en casa, el mismo que sirve la página (?wifi); en la web publicada y en la app, el de internet. Dentro de un marco no se puede
const NUBE = 'umbral-salas.onrender.com', SERVIDOR = Q.has('wifi') ? location.host : window.top === window ? NUBE : '', TELE = Q.has('tele') && !!SERVIDOR; // ?tele: esta pantalla es la grande y los teléfonos, los mandos (tele.js)
const carga = (f, texto) => dispatchEvent(new CustomEvent('carga', { detail: { f, texto } })), respiro = () => new Promise((r) => setTimeout(r, 0));
const lee = async (n) => { const r = await fetch(`datos/${n}.json`); if (!r.ok) throw new Error('datos/' + n); return r.json(); };
const guardado = { leer() { try { return localStorage.getItem('umbral.perfil'); } catch { return null; } }, poner(p) { try { localStorage.setItem('umbral.perfil', JSON.stringify(p)); } catch { /* sin almacenamiento: se juega igual */ } } };

carga(0.02, 'Leyendo datos');
const [coches, armas, mejoras, pistas, temas, copas, retos, jefes, motores] = await Promise.all(['coches', 'armas', 'mejoras', 'pistas', 'temas', 'copas', 'retos', 'jefes', 'motores'].map(lee)), PROTEGE = await lee('vidas');
const datos = { coches, armas, mejoras, pistas, copas, retos, jefes }, previo = QA ? null : guardado.leer();
let perfil = GA.cargarPerfil(previo, datos); if (QA && Q.get('coche')) { perfil.coche = Q.get('coche'); perfil.coches[perfil.coche] ||= structuredClone(perfil.coches.cuna); }
const movil = matchMedia('(pointer: coarse)').matches;
if (!previo && movil) { perfil.ajustes.imagen.calidad = 'baja'; for (const e of ['oclusion', 'reflejo', 'profundidad']) perfil.ajustes.efectos[e] = false; }
const aj = perfil.ajustes; if (TELE) { guardado.poner = () => {}; aj.imagen.calidad = 'baja'; aj.imagen.escala = Math.min(1, 2560 / (innerWidth * Math.min(devicePixelRatio, 2))); /* nítido hasta 2560 de ancho; si no llega, baja el ritmo */ aj.controles.ayudaGiro = true; for (const e of ['oclusion', 'reflejo', 'profundidad', 'causticas']) aj.efectos[e] = false; } // un televisor dibuja despacio; y nada de esto cambia la partida guardada
if (Q.get('calidad')) aj.imagen.calidad = Q.get('calidad');

iniciarMateriales();
const D = crearDibujo($('lienzo')), cams = [0, 1, 2].map(() => new THREE.PerspectiveCamera(62, 1, 0.3, 6500)), camR = new THREE.PerspectiveCamera(24, 512 / 144, 0.5, 700);
let cam = cams[0]; // la de la vista que se está atendiendo
carga(0.08, 'Cargando coches'); const modeloDe = (id) => coches.find((c) => c.id === id).modelo; await cargarModelos(['armas', modeloDe(perfil.coche)], (f) => carga(0.08 + f * 0.5));
// El menú solo necesita tu coche. Lo demás llega por detrás mientras se mira la portada, y correr() espera lo que falte
const texturas = () => cargarTexturas(aj.imagen.calidad === 'baja' ? 512 : 1024), DE_CARRERA = ['turismo', 'furgoneta', 'camion', 'armas', 'cabina']; let vestido = false;
// Las cinco vistas. Se eligen en el menú y el botón de la cámara las recorre en este orden.
const VISTAS = { 1: ['Primera persona', 'A los mandos'], 0: ['Tercera persona', 'Detrás del coche'], 3: ['Vista aérea', 'Alta y por detrás'], 5: ['Satélite', 'Desde arriba del todo'], 2: ['De perfil', 'Desde un lado'], 4: ['Capó', 'Sobre el morro'] }, SIGUE = { 0: 3, 3: 5, 5: 2, 2: 1, 1: 4, 4: 0 }, ANTES = Object.fromEntries(Object.entries(SIGUE).map(([a, b]) => [b, +a]));
giro.pon(aj.controles.horizontal); const controles = crearControles(aj, TELE ? null : () => { perfil.ajustes.controles.tactil.sabe = aj.controles.tactil.sabe = true; if (!QA) guardado.poner(perfil); }), sonido = crearSonido(aj); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => sonido.despertar());

// ───────── Lo que se ve detrás de los menús ─────────
// La letra, antes de dibujar el primer rótulo en un lienzo; si no llega, se sigue con la del aparato
await Promise.race([document.fonts.load('700 40px Umbral'), new Promise((r) => setTimeout(r, 3000))]).catch(() => {});
const escaparate = crearEscaparate(D, { baja: aj.imagen.calidad === 'baja', rotulo, armas: armas.map((a) => a.id) }), veloz = coches.reduce((a, c) => c.stats.velMax > a.stats.velMax ? c : a);
const vitrinaDe = (p) => ({ cocheId: p.coche, color: GA.colorDe(p, p.coche, datos), huecos: p.coches[p.coche].huecos });
// o: { cocheId, color, huecos } · { jefe } · { lista: […] } (la sala) · { trailer: 1 }. Lo que aún no ha llegado se pide, y mientras se ve lo anterior
let pedida = null;
function alVitrina(o) {
  pedida = o; const uno = (q) => q.jefe ? { ...q.jefe, modelo: 'jefe', stats: STATS_JEFE } : (({ modelo, stats, neon }) => ({ modelo, stats, neon, color: q.color, huecos: q.huecos, nombre: q.nombre }))(coches.find((c) => c.id === q.cocheId));
  const modo = o.trailer ? 'trailer' : o.taller ? 'taller' : 'calle', L = o.trailer ? [{ ...uno({ cocheId: veloz.id, color: veloz.colores[0], huecos: { frontal: 'ametralladora', techo: 'misil', trasero: null } }) }] : (o.lista || [o]).map(uno), faltan = L.map((q) => q.modelo).filter((m) => !hay(m));
  if (faltan.length) { cargarModelos(faltan).then(() => pedida === o && L.every((q) => hay(q.modelo)) && escaparate.poner(L, modo)); if (!escaparate.coches.length || modo === 'taller') escaparate.poner([uno(vitrinaDe(perfil))], modo); } else escaparate.poner(L, modo);
}

// ───────── Carrera ─────────
let ensayado = false; // el marcador se ensaya con el menú delante; a quien corre nada más abrir, en la carga
let C = null, estado = 'menu', pausa = false, ultimaCfg = null, menuFin = null;
const NOMBRES = ['Nadia', 'Bruno', 'Ivo', 'Lena', 'Marco', 'Tariq', 'Sol', 'Greta'];

// Pantalla partida: C.vs tiene una vista por jugador. Lo que es de cada uno vive en C mientras se le atiende y se guarda en su vista al pasar al otro.
const PROPIO = 'jug foco vista camIni camIniS camA camY camD camS eraAtras sacude tunel moja limpia flash desenf prim hud ent caja puntos mejor estira abriendo tVuelta vMax res fija quieto tGolpe tDer eraNitro eraVia blanco marca elegido avisado'.split(' ');
function usar(v) { const a = C.v; if (v === a) return; for (const k of PROPIO) { a[k] = C[k]; C[k] = v[k]; } C.v = v; cam = v.cam; }
function cada(f) { for (const v of C.vs) { usar(v); f(v); } usar(C.vs[0]); }
function con(id, f) { const v = C.vs.find((q) => q.jug.id === id), a = C.v; if (v) { usar(v); f(); usar(a); } }
const resumen = () => ({ choques: 0, derrapes: 0, saltos: 0, casi: 0, adelantamientos: 0, destruidos: 0, velMax: 0, lluvia: 0, fantasmaBatido: false });
function partir(n) { D.partes = n; document.body.classList.toggle('duo', n === 2); document.body.classList.toggle('trio', n === 3); controles.dos(n > 1); talla(); }
// El segundo jugador lleva el vehículo que elija, con las mismas mejoras, neumáticos y armas que el primero: gana quien conduce mejor
function cocheDos(id, color, pj) {
  const c = coches.find((q) => q.id === id) || coches[0], p = structuredClone(pj); { const q = structuredClone(pj.coches[pj.coche]); if (q.huecos.techo === 'tierraaire') q.huecos.techo = 'misil'; p.coches[c.id] = { ...q, color: null, huecos: GA.conTorreta(c, q.huecos) }; } p.coche = c.id;
  return { c, j: crearCoche({ id: 'j2', nombre: 'Jugador 2', jugador: true, stats: GA.statsDe(p, c.id, datos), modelo: c.modelo, color: c.colores.find((q) => q !== color), huecos: crearHuecos(p.coches[c.id].huecos, p.armas, armas) }) };
}

// Por wifi todos llevan lo mismo (mejoras 2, el neumático de la pista y un arma por hueco): gana quien conduce mejor
function perfilWifi(id, color, tema) {
  const p = GA.perfilNuevo(datos), c = coches.find((q) => q.id === id) || coches[0], goma = GA.mejorNeumatico(GA.SUPERFICIE_DE[tema], datos).id; p.coche = c.id;
  p.coches[c.id] = { color: c.colores[color % c.colores.length], neumatico: goma, neumaticos: ['calle', goma], mejoras: Object.fromEntries(mejoras.mejoras.map((m) => [m.id, 2])), huecos: GA.conTorreta(c, { frontal: 'ametralladora', techo: 'misil', trasero: 'mina' }) }; p.armas = Object.fromEntries(armas.map((a) => [a.id, 1])); /* las nueve para todos */ return p;
}
function cocheWifi(g, i, tema) {
  const p = perfilWifi(g.coche, i, tema), c = coches.find((q) => q.id === p.coche);
  const hu = crearHuecos(p.coches[c.id].huecos, p.armas, armas); return crearCoche({ id: 'w' + g.id, humano: g.id, nombre: g.nombre, jugador: true, stats: GA.statsDe(p, c.id, datos), modelo: c.modelo, color: p.coches[c.id].color, huecos: hu, arsenal: crearArsenal(hu, p.armas, armas) });
}
// Nombre sobre cada coche: blanco, y de lejos no baja de unos 14 px de letra en pantalla
const TAM = new THREE.Vector2();
function letraMinima(r, _e, cam) {
  const d = -(this.matrixWorld.elements[12] * cam.matrixWorldInverse.elements[2] + this.matrixWorld.elements[13] * cam.matrixWorldInverse.elements[6] + this.matrixWorld.elements[14] * cam.matrixWorldInverse.elements[10] + cam.matrixWorldInverse.elements[14]);
  const k = Math.max(1, 14 * d / (0.225 * cam.projectionMatrix.elements[5] * r.getSize(TAM).y)); // 0,45 m mide la letra con k = 1
  this.scale.set(3.6 * k, 0.675 * k, 1); this.updateMatrix(); this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
}
function rotulo(texto, alto) {
  const l = document.createElement('canvas'), x = l.getContext('2d'); l.width = 512; l.height = 96; x.font = '700 64px Umbral, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 12; x.strokeStyle = '#100b16'; x.fillStyle = '#fff'; x.lineJoin = 'round'; x.strokeText(texto, 256, 50, 490); x.fillText(texto, 256, 50, 490);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(l), transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.material.map.colorSpace = THREE.SRGBColorSpace; s.material.map.anisotropy = 8; s.scale.set(3.6, 0.675, 1); s.center.set(0.5, 0); s.position.y = alto + 0.55; s.onBeforeRender = letraMinima; return s;
}

async function correr(cfg) {
  if (estado === 'cargando') return; if (cfg.modo === 'prueba' && GA.pruebasDe(perfil, cfg.coche, datos) === 0) { terminar(); estado = 'menu'; pausa = false; menu.abrir('garaje', { perfil }); return; } estado = 'cargando'; ultimaCfg = cfg; menu.cerrar(); terminar(); $('carga').classList.remove('fuera'); if (!ensayado) ensayo($('hud')); ensayado = true; carga(0.05, 'Trazando la pista'); await respiro(); await respiro();
  const def = pistas.find((p) => p.id === cfg.pista), t = crearTrazado(def), esc = new THREE.Scene(), wifi = cfg.modo === 'wifi', az = crearAzar(cfg.semilla ?? def.semilla + (QA ? 1 : Date.now() % 99991)), mundos = [];
  const sol = new THREE.DirectionalLight('#fff', 3); sol.castShadow = true; sol.shadow.mapSize.set(D.nivel.sombra, D.nivel.sombra); Object.assign(sol.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 1, far: 420 }); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.06; sol.shadow.radius = 3; esc.add(sol, sol.target);
  const foco = new THREE.SpotLight('#ffe9cc', 0, 110, 0.5, 0.8, 0.45); esc.add(foco, foco.target); const luces = { sol, foco };
  const port = portalesDe(def, t.largo), claves = port ? def.mundos : cfg.cruce ? [def.tema, def.cruce] : [def.tema]; // con portales, los mundos los pone la pista: «Cruzar de mundo» no cuenta
  for (const [i, k] of claves.entries()) { carga(0.12 + i * 0.68 / claves.length, 'Construyendo ' + temas[k].nombre.toLowerCase()); await respiro(); await respiro(); esc.userData.quieto = () => C?.mundos[C.iM]?.grupo; const m = crearMundo(D.r, t, k, aj.imagen.calidad !== 'baja'); esc.add(m.grupo); mundos.push(m); }
  const crono = cfg.modo === 'crono'; let pj = perfil; if (cfg.modo === 'prueba') { pj = GA.perfilNuevo(datos); pj.coches[cfg.coche] ||= structuredClone(pj.coches.cuna); pj.coche = cfg.coche; } // prueba libre: de serie, aunque no sea tuyo
  const tv = cfg.modo === 'tele', varios = tv || cfg.modo === 'duelo'; if (tv) pj = perfilWifi(cfg.gente[0].coche, 0, def.tema);
  const puestoW = wifi ? cfg.gente.findIndex((g) => g.id === red.yo) : -1; if (wifi) pj = perfilWifi(cfg.gente[puestoW].coche, puestoW, def.tema);
  const ef = crearEfectos(esc), statsJ = GA.statsDe(pj, pj.coche, datos), cocheJ = coches.find((c) => c.id === pj.coche), lista = [];
  const jug = crearCoche({ id: 'j', nombre: 'Tú', jugador: true, stats: statsJ, modelo: cocheJ.modelo, color: GA.colorDe(pj, pj.coche, datos), huecos: crearHuecos(crono ? {} : pj.coches[pj.coche].huecos, pj.armas, armas) });
  if (!crono && !tv) jug.arsenal = crearArsenal(jug.huecos, pj.armas, armas);
  if (wifi) Object.assign(jug, { id: 'w' + red.yo, humano: red.yo, nombre: cfg.gente[puestoW].nombre }); const gente = wifi ? cfg.gente.map((g, i) => i === puestoW ? jug : cocheWifi(g, i, def.tema)) : tv ? cfg.gente.map((g, i) => Object.assign(i ? cocheWifi(g, i, def.tema) : jug, { id: 'w' + g.id, nombre: g.nombre, color: g.color, arsenal: null })) : []; // en la tele, el coche lleva el color de su mando
  // Rivales: coches del mismo catálogo con las mejoras que pide la dificultad
  const nivel = (DIFICULTAD[cfg.dificultad] || DIFICULTAD.normal).mejoras;
  const otros = GA.rivales(coches, wifi ? cfg.gente[0].coche : cocheJ.id, wifi ? Math.min(cfg.rivales, 8 - gente.length) : cfg.rivales, az), duo = cfg.modo === 'duelo', dos = duo && cocheDos(cfg.coche2, jug.color, pj); if (duo) jug.nombre = 'Jugador 1'; carga(0.8, 'Cargando coches'); await texturas(); await cargarModelos([...DE_CARRERA, cocheJ.modelo, ...(dos ? [dos.c.modelo] : []), ...gente.map((c) => c.modelo), ...otros.map((c) => c.modelo)]);
  for (const [i, c] of otros.entries()) {
    const pf = GA.perfilNuevo(datos), goma = GA.mejorNeumatico(GA.SUPERFICIE_DE[def.tema], datos).id; pf.coches[c.id] = { color: c.colores[(i * 3 + 1) % c.colores.length], neumatico: nivel ? goma : 'calle', neumaticos: ['calle', goma], mejoras: Object.fromEntries(mejoras.mejoras.map((m) => [m.id, nivel])), huecos: {} };
    const de = (h) => { const L = GA.encajan(armas, c, h); return L[Math.floor(az() * L.length)].id; }, hu = { frontal: de('frontal'), techo: az() < 0.4 + nivel * 0.12 || c.torreta ? de('techo') : null, trasero: az() < 0.4 + nivel * 0.12 ? de('trasero') : null };
    const r = crearCoche({ id: 'r' + i, nombre: NOMBRES[cfg.modo === 'copa' ? i : (i + def.semilla) % 8], stats: GA.statsDe(pf, c.id, datos), modelo: c.modelo, color: pf.coches[c.id].color, huecos: crearHuecos(hu, {}, armas) }); r.piloto = crearPiloto(cfg.dificultad, az, i); lista.push(r);
  }
  if (dos) lista.push(dos.j); if (gente.length) lista.push(...gente); else lista.push(jug); lista.forEach((c, i) => { colocar(c, t, t.largo - 9 - i * 6.5, i % 2 ? 3 : -3); c.vuelta = -1; c.avance = c.s - t.largo; if (!crono) c.vidas = VIDAS; if (c.jugador) c.protege = PROTEGE[cfg.dificultad]; });
  const trafico = []; for (let i = 0; i < (crono ? 0 : def.trafico); i++) { const m = modeloTrafico(az), se = az() < 0.6 || 170 + i * (t.largo - 330) / def.trafico < def.salidaLibre ? 1 : -1, q = { id: 't' + i, trafico: true, ...m, sentido: se, carril: se * (t.medio * (az() < 0.5 ? 0.3 : 0.68)), crucero: 17 + az() * 9, vel: 18, golpe: 0, d: 0, s: t.vuelta(170 + i * (t.largo - 330) / def.trafico), stats: { masa: m.modelo === 'camion' ? 3 : 1 }, vida: 1, vy: 0, vx: 0, vz: 0, escudo: 0, aturdido: 0, destruido: 0, velGiro: 0 }; q.d = q.carril; pasoTrafico(q, t, 0); trafico.push(q); }
  const jefe = cfg.jefe && !def.gigante ? await cocheJefe(cfg, def) : null; /* en la muralla el coloso es el jefe: otro lo atravesaría */ // se monta y se dibuja en la carga, y espera fuera de la pista hasta la última vuelta
  const todos = [...lista, ...trafico, ...(jefe ? [jefe] : [])]; for (const c of todos) { c.vista = crearVista({ modelo: c.modelo, color: c.color, stats: c.stats, huecos: c.trafico ? {} : Object.fromEntries(GA.HUECOS.map((h) => [h, c.huecos[h]?.arma])) }); esc.add(c.vista.grupo); }
  for (const c of [jug, ...(dos ? [dos.j] : [])]) c.vista.neon(coches.find((q) => q.modelo === c.modelo)?.neon, 0.65); // neón: solo el de quien juega, más suave que en el garaje
  for (const c of gente) if (c !== jug || tv) { c.rotulo = rotulo(c.nombre, c.stats.alto); c.vista.grupo.add(c.rotulo); }
  const cabina = varios || jug.vista.abierto ? null : crearCabina(jug.color); if (cabina) { cabina.espejo(D.retroTex); esc.add(cabina.grupo); }
  const restos = crearRestos(esc, t, crearAzar(def.semilla), aj.imagen.calidad === 'baja' ? 0.5 : 1); restos.ver(aj.efectos.destrozos); const cajas = def.cajas && !crono ? crearCajas(t, armas, crearAzar(def.semilla + 5), Math.random) : null, premios = cajas && crearPremios(esc, t, cajas, { volcan: '#3b302e', galaxia: '#4a3a3a' }[def.tema] || '#a4633f');
  const combate = crearCombate({ armas, trazado: t, azar: az }), hud = crearHud($('hud'), t, tv, tv ? null : controles.deArma);
  C = { varios, cajas, premios, cfg, dif: DIFICULTAD[cfg.dificultad] || DIFICULTAD.normal, coche: cocheJ, vMax: -1, crono: crono ? { graba: null } : null, res: resumen(), def, t, esc, az, mundos, luces, ef, restos, jug, foco: jug, lista, trafico, todos, jefe: jefe && { c: jefe, def: jefe.jefe, fase: 'espera', t: 0 }, cabina, combate, puntos: crearPuntos(), peligros: crearPeligros(t, wifi ? crearAzar(cfg.semilla + 1) : az), tormentas: claves.map((k, i) => temas[k].tormenta && !port ? /* con cuatro mundos a la vista por tramos, sin tormentas */ crearTormenta(temas[k].tormenta, wifi ? crearAzar(cfg.semilla + 2 + i) : az) : null), hud, iM: -1, clima: null, T: 0, tVuelta: 0, mejor: null, cuenta: 4.2, ultCuenta: 9, acum: 0, vista: QA && Q.get('vista') ? +Q.get('vista') : VISTAS[aj.imagen.vista] ? aj.imagen.vista : 0, fin: null, sacude: 0, camP: new THREE.Vector3(), camL: new THREE.Vector3(), camIni: false, ocultar: [], tVista: 0, llegados: [], desenf: 0, tunel: 0, oscuro: 0 };
  C.v = { i: 0, cam, jug }; C.vs = [C.v]; jug.mando = C.v;
  if (port) { C.port = port; C.climas = claves.map((k) => ({ ...temas[k].fisica, tema: k, muro: C.dif.muro })); C.portales = crearPortales(t, port, mundos, aj.imagen.calidad !== 'baja'); esc.add(C.portales.grupo); }
  if (def.gigante) { C.gig = crearGigante(def.gigante, t); C.gigV = crearGiganteVista(t, C.gig, esc, aj.imagen.calidad !== 'baja'); C.gigV.paso(0, 0); } // el coloso de la muralla (nucleo/gigante.js)
  if (mundos.some((m) => m.grupo.userData.caen)) C.derrumbe = crearDerrumbe(t, esc, mundos, { ef, sonido, poco: aj.imagen.calidad === 'baja', alto: () => C.vista === 3 || C.vista === 5, suave: () => aj.imagen.suavizar || CALMA.matches, sacude: (i, f) => { const q = C.vs[i] === C.v ? C : C.vs[i]; if (q) q.sacude = Math.max(q.sacude, f); }, lado: () => C.vs.length > 1 ? [0, 0] : [cam.matrixWorld.elements[0], cam.matrixWorld.elements[2]] });
  if (wifi) { C.red = { dentro: new Set(cfg.gente.map((g) => g.id)), dormidos: new Set(), jefe: 0, t0: 0, tE: 0, n: 0, aviso: 0 }; C.espera = true; repartir(); }
  if (tv || dos && C.vista === 1) C.vista = 0; const mas = dos ? [dos.j] : tv ? gente.slice(1) : [];
  for (const [k, j] of mas.entries()) { const v = { i: k + 1, cam: cams[k + 1], jug: j, foco: j, vista: C.vista, hud: crearHud($('hud' + (k + 2)), t, true), puntos: crearPuntos(), res: resumen(), vMax: -1, tVuelta: 0, mejor: null, camIni: false, sacude: 0, tunel: 0, desenf: 0 }; j.mando = v; C.vs.push(v); } if (mas.length) partir(C.vs.length);
  if (tv) for (const [k, g] of cfg.gente.entries()) { const h = $('hud' + (k ? k + 1 : '')); h.style.setProperty('--yo', g.color); h.querySelector('.h-cab').dataset.nombre = g.nombre; }
  if (crono) { for (const [i, q] of C.tormentas.entries()) if (q) q.fija = temas[claves[i]].tormenta.min; const f = huecoFantasma.leer(def.id); C.crono.previo = !!f; if (f) { await cargarModelos([coches.find((c) => c.id === f.coche)?.modelo].filter(Boolean)); sombra(f); }
    if (!C.crono.vista) { const g = crearGrabadora(); g.paso(0, jug); sombra({ coche: cocheJ.id, tiempo: Infinity, texto: g.texto() }); C.crono.previo = false; } } // sin fantasma aún, uno vacío prepara el dibujo y evita el tirón en la segunda vuelta. Y siempre el mismo tiempo: si no, el fantasma no sería justo
  for (const m of mundos) if (m.aparcados.length) { await cargarModelos(['turismo', 'furgoneta']); const g = crearAparcados(m.aparcados, aj.imagen.calidad !== 'baja', m.p.chatarra && material('muro', { color: m.p.chatarra, roughness: 0.7, metalness: 0.5 }, { uCapa: { value: new THREE.Vector3(3, 0.6, 0.9) } })); m.grupo.add(g); g.updateMatrixWorld(true); m.estorbos.push(...g.children); }
  carga(0.82, 'Encendiendo los motores'); cada(() => C.hud.mostrar(true)); await respiro();
  // Todos los sombreadores a la vez y sin parar la página: uno tras otro, al dibujar, eran 6 s en el ordenador
  ponerMundo(mundos.length - 1, true); D.r.setRenderTarget(D.post.destino); await D.r.compileAsync(esc, cam);
  // Se dibujan los dos mundos una vez detrás de la pantalla de carga, con lluvia y rayo: así ni el cruce ni la tormenta dan tirones
  for (let i = mundos.length - 1; i >= 0; i--) { ponerMundo(i, true); if (C.tor) { const q = C.tor; ef.rayoCae(cam.position, 0, 500); Object.assign(q, { lluvia: 1, agua: 1, brillo: 1 }); tiempoTormenta(0); pinta(0.016); await respiro(); Object.assign(q, { lluvia: temas[mundos[i].clave].tormenta.min, agua: temas[mundos[i].clave].tormenta.min > 0 ? 1 : 0, brillo: 0 }); tiempoTormenta(0); } camara(0.016, 1); if (jug.vista.abierto) jug.vista.primera(false); mundos[i].paso(0, cam.position); ef.muestra(jug.s + 8, jug, t); restos.muestra(jug, todos); const deLejos = todos.map((c) => c.mando && !(TELE && C.vs.length > 1) ? null : c.vista.alejar(aj.imagen.calidad === 'baja' ? 2 : 1)).filter(Boolean); for (const c of todos) { c.vista.grupo.visible = true; c.vista.escudo.visible = true; } for (const m of deLejos) m.visible = true; for (const m of mundos[i].estorbos) m.visible = true; /* también lo que está lejos: subirlo en plena carrera daba un tirón */ if (cabina) cabina.grupo.visible = true;
    esc.traverse((o) => { o.userData.fc = o.frustumCulled; o.frustumCulled = false; }); pinta(0.016); esc.traverse((o) => { o.frustumCulled = o.userData.fc; }); for (const m of deLejos) m.visible = false; await respiro(); }
  if (C.portales) { // las fotos de cada destino, sin coches ni partículas delante
    carga(0.92, C.derrumbe ? 'Cargando derrumbes' : 'Abriendo portales'); const vis = todos.map((c) => c.vista.grupo.visible); for (const c of todos) c.vista.grupo.visible = false; restos.borra(); ef.paso(1, cam.position, false); foco.intensity = 0; U.uNCo.value = 0;
    C.portales.fotos(D.r, esc, (i, x, y, z) => { vestir(i); const m = C.mundos[i]; sol.target.position.set(x, y, z); sol.position.copy(sol.target.position).addScaledVector(m.cielo.solDir, 190); sol.target.updateMatrixWorld(); return { paso: (p) => m.paso(0, p) }; });
    todos.forEach((c, i) => { c.vista.grupo.visible = vis[i]; }); ponerMundo(0, true); await respiro();
  }
  if (jefe) { todos.pop(); jefe.vista.grupo.visible = false; }
  restos.borra(); ef.objetos([], t, 0, 0); ef.paso(1, cam.position, false); for (const c of todos) c.vista.escudo.visible = false;
  C.enMenu = true; carrera(0); C.enMenu = false; for (let i = 0; i < 4; i++) await respiro(); // un fotograma entero, con el marcador ya relleno: si no, se pintaba de golpe al acabar la presentación. Con enMenu no atiende a los mandos: una pausa pulsada durante la carga se quedaría a medias
  controles.tactil(!varios);
  C.voló = !!cfg.directo || QA && !Q.has('intro'); if (!C.voló && !wifi) { C.voló = true; if (!REDUCIDO.matches) empiezaIntro(VUELO); } sonido.musica(true, claves[0]); estado = 'carrera'; pausa = false; ultimo = performance.now(); carga(1, ''); if (wifi) red.manda({ t: 'listo' });
}

function terminar() { $('hud').hidden = $('hud2').hidden = $('hud3').hidden = true; if (!C) return; for (const c of C.lista) if (c.rotulo) { c.rotulo.removeFromParent(); c.rotulo.material.map.dispose(); c.rotulo.material.dispose(); } cam = cams[0]; if (D.partes > 1) partir(1); controles.tactil(false); sonido.motor(null); sonido.musica(false); sonido.lluvia(0); sonido.silbido(0); sonido.ambiente(null); for (const c of C.todos) c.vista.soltar(); if (C.jefe && !C.todos.includes(C.jefe.c)) C.jefe.c.vista.soltar(); C.crono?.vista?.soltar(); C.crono?.mat?.dispose(); C.premios?.soltar(); C.portales?.soltar(); C.derrumbe?.soltar(); C.gigV?.soltar(); C.restos.soltar(); C.ef.soltar(); C.mundos.forEach((m) => m.soltar()); C.luces.sol.shadow.map?.dispose(); U.uReflej.value.set(0, 1); U.uOsc.value.w = 0; C = null; $('fuera').hidden = true; D.post.cortar(); }

function vestir(i) {
  C.mundos.forEach((m, k) => k !== i && m.desactivar()); C.iM = i; const m = C.mundos[i], p = m.p; m.activar(C.esc, C.luces);
  C.tor = C.tormentas[i]; C.ef.clima(p.lluvia, aj.imagen.calidad === 'baja' ? 0.4 : 1, !!C.tor); C.ef.colorHuella(p.nieve ? '#6f7f90' : m.clave === 'desierto' ? '#6b4527' : '#060607');
  C.ocultar = C.cabina ? [C.cabina.grupo] : []; C.ocultar.push(...(m.tapa ||= m.grupo.children.filter((o) => o.userData.via || o.userData.agua)));
  return m;
}
function ponerMundo(i, callado) {
  if (C.iM === i) return; const m = vestir(i); C.clima = C.climas?.[i] || { ...temas[m.clave].fisica, tema: m.clave, muro: C.dif.muro }; C.moja = 0;
  farosSolos(); sonido.ambiente(m.clave); if (estado === 'carrera') sonido.musica(true, C.jefe?.fase === 'dentro' ? 'jefe' : m.clave);
  if (!callado) { C.hud.destello(); sonido.efecto('cruce', 1); C.hud.aviso('CRUCE DE MUNDO', temas[m.clave].nombre, 'cruce'); C.flash = 1; D.post.cortar(); }
}

// Los faros se encienden solos con poca luz: a oscuras, dentro del túnel y en los mundos sin sol. Cada coche, por donde va, tráfico incluido
function farosSolos() { const f = Math.max(C.mundos[C.iM].p.faros, C.oscuro); for (const c of C.todos) { const on = enciende(c.faros, C.t.enTunel(c.s) ? 1 : C.port ? C.mundos[mundoEn(C.port, c.s)].p.faros : f); if (on !== c.faros) c.vista.faros(c.faros = on); } }
const NOCHE = { color: '#0a0e18', cielo: '#0b1222', tapa: 0.9, dens: 0.0012, luz: 0.45, aviso: ['ANOCHECE', 'Con faros'] }; // mundos sin su propia forma de oscurecer (`oscuro` en temas.js)
// Por wifi manda el reloj de la salida, que es el mismo para todos
function oscurece() {
  if (!C.def.oscurece) return; const a = C.oscuro, o = C.oscuro = C.cuenta > 0 || C.fin?.f ? 0 : oscuridad(C.red ? (performance.now() - C.red.t0) / 1000 : C.T, C.def.oscurece), p = C.mundos[C.iM].p;
  if (o > a && a <= 0.05 && o > 0.05) cada(() => C.hud.aviso(...(p.oscuro || NOCHE).aviso, 'cruce')); else if (o < a && a >= 0.5 && o < 0.5 && !C.fin) cada(() => C.hud.aviso('VUELVE LA LUZ'));
}

const fuego = { frontal: 0, techo: 0, trasero: 0 };
// Un golpe quita blindaje y, si lo agota, destruye. Al jefe solo le hacen daño las armas (de frente, cada choque le quitaba tanto como un misil), y al coche de otro teléfono lo decide el suyo
const abolla = (c, dano, de) => { if (c.jefe) return; c.vida -= golpeChoque(c, dano); if (c.vida > 0) return; if (c.ajeno) c.vida = 1; else C.combate.destruir(c, 'choque', de); };
// La física de donde está cada coche: en una pista de portales, la de su mundo
const climaDe = (c) => C.port ? C.climas[mundoEn(C.port, c.s)] : C.clima;
function pasaPortal(c, dt) {
  if (c.destruido > 0 || c.sp === undefined) { c.sp = c.s; return; }
  if (c.portal > 0 && !c.enAire) c.portal -= dt; // sin daño hasta un momento después de aterrizar
  const i = cruza(C.port, c.sp, c.s, C.t.largo); c.sp = c.s; if (i < 0) return;
  const p = C.port[i], w = mundoEn(C.port, c.s);
  if (p.tipo === 'corte') { // cambio de escenario de golpe: nadie salta, solo se quiebra la imagen de quien pasa
    if (c.mando) con(c.id, () => { const suave = aj.imagen.suavizar || CALMA.matches, k = C.mundos[w].clave; D.post.cortar(); if (C.derrumbe) { C.derrumbe.corte(c.mando.i, k, C.T, suave); sonido.derrumbe({ finmar: 'agua', finhielo: 'hielo' }[k] || 'quiebro', 0, 0); C.sacude = Math.max(C.sacude, 0.45); } else { C.flash = suave ? 0.25 : 0.6; sonido.efecto('cruce', 1); } /* en la muralla se cambia de estación al cruzar la torre */ C.hud.aviso(temas[k].nombre.toUpperCase(), '', 'cruce'); });
    return;
  } lanza(c, p, C.t.altura(c.s, c.d), C.climas[w].gravedad); c.portal = 0.9;
  if (c.mando) con(c.id, () => {
    const suave = aj.imagen.suavizar || CALMA.matches; C.camIni = false; C.flash = suave ? 0.3 : 0.65; C.estira = CALMA.matches ? 0 : suave ? 0.4 : 1; D.post.cortar();
    sonido.efecto('portal', 1); C.hud.aviso(p.tipo === 'caida' ? 'CAES EN ' + temas[C.mundos[w].clave].nombre.toUpperCase() : 'SALES DISPARADO', p.tipo === 'caida' ? 'Portal cruzado' : temas[C.mundos[w].clave].nombre, 'cruce');
  });
}
function paso(dt) { // un paso fijo de física y reglas
  const { t, jug, lista, trafico, todos, clima } = C, corre = C.cuenta <= 0; if (corre) { C.T += dt; if (!C.fin) cada(() => { C.tVuelta += dt; }); }
  const primero = (l) => l.reduce((a, c) => c.avance > a.avance ? c : a, l[0]), lider = primero(enPie(C.red ? lista.filter((c) => c.humano) : C.vs.map((v) => v.jug))) || lista[0]; // los rivales miden su ritmo con el que va delante
  for (const c of todos) { c.px = c.x; c.py = c.y; c.pz = c.z; c.pr = c.rumbo; }
  if (C.fin?.f) { pasoFestejo(C.foco, t, C.fin.f, dt); return; } // en la escena final solo se mueve el ganador
  for (const c of lista) {
    if (c.ajeno) { if (performance.now() - c.oido > 900) Object.assign(c.entrada, { acel: 0, freno: 1, nitro: false }); // sin noticias suyas: que frene
    } else if (c.mando && !C.fin && !c.llego && !C.auto && !c.auto) {
      const k = c.mando === C.v ? C.ent : c.mando.ent, en = c.entrada; en.acel = k.acel; en.freno = k.freno; en.mano = k.mano; en.nitro = k.nitro;
      guiar(c, t, climaDe(c), k.giro, dt, aj.controles.ayudaGiro ? C.dif.ayuda : 0);
      if (corre) { for (const h of GA.HUECOS) if (k[h]) combateDispara(c, h); if (c.arsenal && k.armas) for (const a of k.armas) combateDispara(c, a); }
    } else { c.piloto ||= crearPiloto('normal', C.az, 0); c.piloto.frena = C.gig?.tope(c, reloj()); const u = pensar(c, c.piloto, t, climaDe(c), todos, c.mando ? null : lider, dt); if (u && corre && C.T > 5) combateDispara(c, u); if (c.piloto.atasco > 2.5) { colocar2(c); c.piloto.atasco = 0; } }
    if (!corre) { c.entrada.acel = 0; c.entrada.freno = 1; c.entrada.nitro = false; if (Math.abs(c.vel) < 0.5) { c.vx = c.vz = 0; } }
    pasoCoche(c, t, climaDe(c), dt, C.T); if (c.ajeno) { desliza(c, dt); continue; }
    if (c.choque > 10 && c.escudo <= 0 && !(c.portal > 0)) abolla(c, (c.choque - 9) * 0.9, c.id);
    if (c.eraDestruido && c.destruido <= 0) { colocar2(c, 16); C.restos.limpia(c); } c.eraDestruido = c.destruido > 0;
    if (c.mando && !c.llego) con(c.id, () => { if (c.vuelta > C.vMax) vueltaHecha(); C.crono?.graba?.paso(C.tVuelta, c); });
    if (c.vuelta >= C.cfg.vueltas && !c.llego) { c.llego = C.red ? (performance.now() - C.red.t0) / 1000 : C.T; C.llegados.push(c); if (C.red) { di({ t: 'meta', c: c.id, T: c.llego }); if (c.mando) llegaWifi(c); } else if (c.mando) { if (C.varios) llegaDuelo(c); else meta(); if (C.fin?.f) return; } }
  }
  pasoEliminados(dt); if (C.fin?.f) return;
  C.gig?.trafico(trafico, reloj());
  for (const c of trafico) pasoTrafico(c, t, dt, trafico);
  if (C.jefe && !C.fin) pasoJefe(dt, primero(lista.filter((c) => (C.red ? C.red.dentro.has(c.humano) : c.mando) && !c.llego && !eliminado(c))) || lider); // quien ya cruzó la meta deja de ser su presa
  if (C.port) for (const c of todos) pasaPortal(c, dt);
  for (let i = 0; i < todos.length; i++) for (let j = i + 1; j < todos.length; j++) {
    const a = todos[i], b = todos[j]; if (a.trafico && b.trafico || a.destruido > 0 || b.destruido > 0 || Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 11) continue; const f = chocar(a, b); if (f < 1) continue; if (b.jefe && !a.ajeno) sinRebote(a); else if (a.jefe && !b.ajeno) sinRebote(b);
    for (const [q, w] of [[a, b], [b, a]]) { if (q.trafico) { q.golpe = 1.6; q.velGiro = (C.az() - 0.5) * f * 0.35; } else if (f > 7 && q.escudo <= 0 && !(a.portal > 0 || b.portal > 0)) abolla(q, (f - 6) * 0.5, w.trafico ? q.id : w.id); }
    for (const q of [a, b]) if (q.mando) q.topa = Math.max(q.topa || 0, f); if (f > 3) { const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; C.ef.chispas(x, a.y + 0.6, z, a.vx * 0.7, 2, a.vz * 0.7, Math.min(40, 10 + f * 2)); if (f > 6) { C.ef.impacto('ametralladora', x, a.y + 0.7, z, a.vx, a.vz); for (const q of [a, b]) if (q.color) C.restos.astillas(x, a.y + 0.7, z, q.vx * 0.8, q.vz * 0.8, q.color, 2, 0.6, 1, q.s); } }
  }
  pasoGigante(dt);
  C.combate.paso(dt, blancos()); if (corre) C.cajas?.paso(dt, todos); C.peligros.paso(dt, corre && !C.port && C.mundos[C.iM].p.rocas, todos, C.red ? jug : lider); if (corre && !C.fin) cada(() => { if (!C.jug.llego) C.puntos.paso(dt, C.jug, todos, t); });
}
// El gigante: su ritmo sale del reloj de la carrera (por wifi, el de la salida), y con él golpes, avisos y ruido
const reloj = () => C.red ? Math.max(0, (performance.now() - C.red.t0) / 1000) : C.T, blancos = () => C.gig ? C.todos.concat(C.gig.vivos()) : C.todos;
function pasoGigante(dt) {
  const g = C.gig; if (!g) return; g.paso(C.cuenta > 0 ? 0 : reloj(), dt, C.lista);
  for (const e of g.eventos.splice(0)) {
    if (e.tipo === 'dado') { con(e.c.id, () => { C.sacude = Math.max(C.sacude, 0.9); sonido.efecto('choque', 1); C.hud.aviso('¡APLASTADO!', 'Frena y espera el hueco', 'malo'); }); continue; }
    const p = C.t.punto(g.brazos[e.i ?? 0].s, 0), d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z), cerca = lim(1 - d / 160, 0, 1);
    if (e.tipo === 'aviso') { C.gigV.aviso(e.i); if (d < 220) { sonido.derrumbe('crujido', d, 0); cada(() => { C.sacude = Math.max(C.sacude, 0.2 * cerca); }); } }
    else if (e.tipo === 'golpe') { C.gigV.golpe(e.i); if (d < 280) sonido.derrumbe('impacto', d, 0); cada(() => { C.sacude = Math.max(C.sacude, 0.8 * cerca); }); for (const l of [-1, 1]) C.restos.onda(p.x, p.z + l, 12); }
    else if (e.tipo === 'roto') { C.gigV.rompe(e.i); sonido.derrumbe('boom', Math.min(d, 60), 0); cada(() => { C.sacude = Math.max(C.sacude, 0.7 * cerca); C.hud.aviso('BRAZO DESTROZADO', g.vivos().length ? 'Queda el otro' : '', 'arma'); }); }
    else cada(() => C.hud.aviso('PASO LIBRE', 'El gigante ya no golpea', 'arma'));
  }
  cada(() => { const q = C.t.dif(g.s, C.jug.s), cerca = q > 0 && q < 200 && g.vivos().length; if (cerca && !C.gigCerca) C.hud.aviso('GIGANTE', 'Frena o rómpele los brazos', 'malo'); C.gigCerca = cerca; });
}
// Tres vidas (nucleo/vidas.js). Con solo uno en pie se acaba ya. Sin ninguna persona corriendo: por wifi y en la tele, tras mirar un rato; si no, cuando alguien llegue o se pida el resultado
function pasoEliminados(dt) {
  const k = C.red; if (C.fin) return; const uno = C.lista.length > 1 && enPie(C.lista).length < 2;
  if (!uno && !sinCarrera(C.lista, k ? (c) => k.dentro.has(c.humano) : (c) => c.mando)) return;
  if ((C.tFin = (C.tFin || 0) + dt) >= (uno ? PAUSA_FINAL : k || TELE ? ESPECTA : C.llegados.length ? PAUSA_FINAL : Infinity)) acaba();
}
function acaba() {
  const k = C.red, g = ultimoEnPie(C.lista, k ? (performance.now() - k.t0) / 1000 : C.T); if (g) C.llegados.push(g);
  C.tFin ||= PAUSA_FINAL; if (k) k.acaba = true; /* la cierra `emite`, en el teléfono que manda */ else if (C.varios) finDuelo(); else meta();
}
// Eliminado: un momento sobre tus restos y después su pantalla sigue a quien queda (antes a otra persona, que va por el mismo mundo)
function pasoEspectador() {
  const { jug, hud } = C; if (C.fin || !eliminado(jug)) return;
  if (desde(jug) < PAUSA_FINAL) { if (!C.avisado) { C.avisado = 1; hud.cine(); hud.win('ELIMINADO', 'Sin vidas', false); if (C.vs.length < 2) controles.tactil(false); } return; }
  if (C.avisado === 1) { C.avisado = 2; hud.cine(false); }
  if (C.foco !== jug && !eliminado(C.foco)) return;
  const pie = enPie(C.lista), gente = C.vs.length > 1 ? pie.filter((c) => c.mando) : [], l = gente.length ? gente : pie; if (!l.length) return;
  C.foco = l.reduce((a, c) => c.avance > a.avance ? c : a); C.camIni = false; D.post.cortar();
}
// El botón de quien ya no corre. Por wifi el resultado aún no existe mientras otra persona corre: solo se puede salir a la sala
const bFuera = $('fuera');
function pintaFuera() {
  const ver = !!C && !TELE && !C.fin && C.vs.every((v) => eliminado(v.jug) && desde(v.jug) >= PAUSA_FINAL) && (!C.red || C.lista.some((c) => C.red.dentro.has(c.humano) && !c.llego && !eliminado(c)));
  if (bFuera.hidden === ver) { bFuera.hidden = !ver; if (ver) bFuera.textContent = C.red ? 'Salir a la sala' : 'Ver resultado'; }
}
const padPulsa = () => [...(navigator.getGamepads?.() || [])].some((p) => p?.buttons.some((b) => b.pressed)), padA = () => [...(navigator.getGamepads?.() || [])].some((p) => p?.buttons[0]?.pressed); let padAntes = false; // con mando de juego, A pulsa el botón de salida
function padFuera() { const a = !bFuera.hidden && padA(); if (a && !padAntes) bFuera.click(); padAntes = a || bFuera.hidden; }
bFuera.addEventListener('click', () => { if (!C || C.fin) return; if (C.red) salirCarrera(); else { acaba(); if (C.fin?.f) C.fin.t = DURA; } bFuera.hidden = true; });
function salirCarrera() { sonido.silencio(false); const juntos = !!C?.red; if (juntos) red.manda({ t: 'fuera' }); terminar(); estado = 'menu'; pausa = false; menu.abrir(juntos ? 'sala' : 'inicio', { perfil }); }
// ───────── Jefe final ─────────
// Va aparte de la clasificación: no quita puesto ni puntos. Va a por el jugador que va primero, de frente y en contramano, en pasadas (nucleo/jefe.js)
async function cocheJefe(cfg, def) {
  const j = jefePara(datos, { copa: cfg.modo === 'copa' ? perfil.copa?.id : null, dificultad: cfg.dificultad, pista: def.id }), goma = GA.mejorNeumatico(GA.SUPERFICIE_DE[def.tema], datos); await cargarModelos(['jefe']);
  const c = crearCoche({ id: 'jefe', nombre: j.nombre, stats: { ...STATS_JEFE, vidaMax: vidaJefe(j, cfg.gente?.length), superficie: goma.superficie }, modelo: 'jefe', color: j.color, huecos: crearHuecos(j.huecos, Object.fromEntries(Object.values(j.huecos).map((a) => [a, j.nivel])), armas) });
  return Object.assign(c, { jefe: j, sentido: -1, s: 0, d: 0, piloto: { ...crearPiloto('dificil', Math.random, 0), ritmo: j.ritmo, punteria: j.punteria, ritmoPropio: 1, espera: Infinity } }); // Infinity: sus armas las decide pasoPasada
}
function traeJefe(av) { // en el metro `av`, mirando a su presa y ya en marcha
  const { t, jefe: k } = C, c = k.c, s = t.vuelta(av), v = 18; colocar(c, t, s, t.esquiva(s, 0, 2)); c.rumbo += Math.PI; c.vuelta = Math.round((av - s) / t.largo); c.avance = av; const p = t.punto(s);
  Object.assign(c, { vx: -p.tx * v, vz: -p.tz * v, vel: v, px: c.x, py: c.y, pz: c.z, pr: c.rumbo }); c.piloto.apunta = undefined; c.piloto.atasco = 0; nuevaPasada(c.piloto); asomaJefe(c);
}
function asomaJefe(c) {
  C.ef.pulso(c); C.ef.explosion(c.x, c.y + 1, c.z, 0.9); C.restos.onda(c.x, c.z, 14); const nuevo = C.jefe.t < 1; sonido.efecto('explosion', nuevo ? 0.8 : 0.3); if (nuevo) cada(() => { C.sacude = Math.max(C.sacude, 0.7); }); // las demás pasadas empiezan lejos y sin sacudida
}
function meteJefe() {
  const k = C.jefe, c = k.c; k.fase = 'dentro'; c.ajeno = !!C.red && !C.red.mando; c.oido = 0; C.todos.push(c);
  cada(() => { C.hud.aviso(k.def.nombre.toUpperCase(), eliminado(C.jug) ? 'Ya no corres: míralo' : 'Destrúyelo antes de la meta', 'malo'); }); sonido.efecto('sirena', 1); sonido.musica(true, 'jefe');
}
// Por wifi lo mueve un solo aparato, el que lleva a los rivales; los demás lo siguen y, si ese se va, otro lo continúa donde estaba
function pasoJefe(dt, lider) {
  const { t, jefe: k, clima } = C, c = k.c; if (k.fase === 'fin') return;
  if (k.fase === 'espera') {
    if (C.red && !C.red.mando || !entraJefe(lider.avance, C.cfg.vueltas, t.largo) || lider.destruido > 0) return; const av = sitioJefe(t, lider.avance, C.cfg.vueltas * t.largo); if (av !== null) { meteJefe(); traeJefe(av); } return;
  }
  k.t += dt; if (c.ajeno) { if (performance.now() - c.oido > 900) Object.assign(c.entrada, { acel: 0, freno: 1, nitro: false }); pasoCoche(c, t, clima, dt, C.T); desliza(c, dt); return; }
  const p = c.piloto; if (otraPasada(c, p, lider)) { const av = sitioJefe(t, lider.avance, C.cfg.vueltas * t.largo); if (av !== null) traeJefe(av); } // sin sitio antes de la meta, sigue su camino
  const u = pasoPasada(c, p, lider, t.medio, dt); pensar(c, p, t, clima, [lider, ...C.trafico], null, dt); if (u) combateDispara(c, u);
  if (furioso(c)) for (const h of GA.HUECOS) if (c.huecos[h]?.espera > 0) c.huecos[h].espera = Math.max(0, c.huecos[h].espera - dt * 0.7); // malherido, recarga antes
  saltaJefe(c, t, clima.gravedad); pasoCoche(c, t, clima, dt, C.T);
}
function caeJefe(de) {
  const k = C.jefe, c = k.c; if (k.fase === 'fin') return; k.por = C.red && C.lista.find((x) => x.id === de)?.nombre; const cae = (r, g) => { C.ef.explosion(c.x + (Math.random() - 0.5) * r, c.y + 0.6 + Math.random(), c.z + (Math.random() - 0.5) * r, g); }; k.fase = 'fin'; k.vencido = true; for (let i = 0; i < 4; i++) cae(4, 1.2); C.restos.revienta(c, C.clima.gravedad); C.restos.onda(c.x, c.z, 16);
  C.todos.splice(C.todos.indexOf(c), 1); c.vista.grupo.visible = false; sonido.efecto('victoria', 0.7); sonido.musica(true, C.mundos[C.iM].clave); cada(() => { C.sacude = 1; C.hud.jefe(''); C.hud.aviso('JEFE DERROTADO', C.red ? `Lo ha tumbado ${k.por || 'la pista'}` : C.vs.length > 1 ? k.def.nombre : `${k.def.nombre}: premio en la meta`, 'arma'); });
}
// h: hueco o arma suelta del arsenal, que se monta al usarla para que se vea en el coche. Si la mira tiene a alguien marcado, el tiro va a por él
function combateDispara(c, h) {
  const v = c.mando && C.vs.find((q) => q.jug === c), mio = v === C.v ? C : v, b = v && mio.marca >= MARCA ? mio.blanco : null, n = C.combate.trampas.length; const ta = tierraAire(c); if (v && ta && (c.huecos?.[h] || c.arsenal?.[h]) === ta && !(mio.fija?.f >= 1 && b)) { if (ta.municion > 0 && !(ta.espera > 0) && C.T - (mio.fija?.dijo || -9) > 1.2) { (mio.fija ||= {}).dijo = C.T; (v === C.v ? C.hud : v.hud).aviso(b ? 'FIJANDO' : 'SIN OBJETIVO', b ? b.nombre : 'Acércate a un rival', 'leve'); } return; }
  if (!C.combate.disparar(c, h, blancos(), b)) return; const a = c.arsenal?.[h]; if (a && c.puesta !== h) { c.puesta = h; const k = armas.find((x) => x.id === h).hueco; if (k !== 'techo' || !ta) c.vista.montar({ ...Object.fromEntries(GA.HUECOS.map((q) => [q, c.huecos[q]?.arma])), [k]: h }); }
  if (C.red) di({ t: 'tiro', c: c.id, h, b: b?.id, k: C.combate.trampas[n]?.clave });
}
const tierraAire = (c) => Object.values(c.arsenal || c.huecos || {}).find((h) => h?.arma === 'tierraaire');
// La mira: elige a quién apuntar, tarda un instante en marcarlo y se dibuja encima de él
function pasoMira(dt) {
  const { jug, hud, t } = C, puede = C.cuenta <= 0 && !C.fin && !C.intro && !jug.llego && !(jug.destruido > 0) && GA.HUECOS.some((h) => jug.huecos[h]), o = puede ? buscarBlanco(jug, blancos(), t, C.blanco?.id, C.elegido) : null;
  if (o !== C.blanco) { C.blanco = o; C.marca = 0; } if (C.elegido && o?.id !== C.elegido) C.elegido = null; const ta = tierraAire(jug), fj = C.fija ||= { id: null, t: 0, f: 0 }; if (ta) { const f0 = fj.f, seg = armas.find((a) => a.id === 'tierraaire').fija; fj.f = C.marca >= MARCA ? fijar(fj, o?.id ?? null, dt, seg) : fijar(fj, null, 0, seg); if (fj.f >= 1 && f0 < 1) sonido.efecto('fijado', 0.7); else if (fj.f > 0 && fj.f < 1 && Math.floor(fj.f * 4) !== Math.floor(f0 * 4)) sonido.efecto('fijando', 0.5); jug.apunta = o ? Math.atan2(o.x - jug.x, o.z - jug.z) - jug.rumbo : 0; }
  hud.fija(ta && o ? fj.f : 0); if (!o) { hud.mira(''); return; }
  const antes = C.marca; C.marca = Math.min(MARCA, C.marca + dt); if (antes < MARCA && C.marca >= MARCA) sonido.efecto('marca', 0.5);
  const g = o.vista.grupo.position, al = (o.stats.alto || 1.3) / 2; v1.set(g.x, g.y + al, g.z).project(cam); if (v1.z > 1 || Math.abs(v1.x) > 1.05 || Math.abs(v1.y) > 1.05) { hud.mira(''); return; }
  const m = Math.hypot(g.x - cam.position.x, g.z - cam.position.z), H = VH, lado = Math.max(34, Math.min(H * 0.34, (o.stats.largo > 6 ? 5 : 2.7) / m / Math.tan(cam.fov * Math.PI / 360) * H / 2)); hud.mira(o.nombre, (v1.x * 0.5 + 0.5) * ancho(), (0.5 - v1.y * 0.5) * H, lado, C.marca / MARCA, Math.round(t.dif(o.s, jug.s)));
}
// Tocar un coche en la pantalla lo marca a él
addEventListener('pointerdown', (ev) => {
  if (estado !== 'carrera' || !C || C.fin || C.vs.length > 1 || ev.target.closest?.('button, .t-zona, #menu')) return; let me = null, md = Math.max(60, VH * 0.1);
  for (const o of blancos()) { if (o === C.jug || o.trafico || o.destruido > 0) continue; const g = o.vista.grupo.position; v1.set(g.x, g.y + 0.7, g.z).project(cam); if (v1.z > 1) continue; const d = Math.hypot((v1.x * 0.5 + 0.5) * VW - ev.clientX, (0.5 - v1.y * 0.5) * VH - ev.clientY); if (d < md) { md = d; me = o; } } if (me) C.elegido = me.id;
});

// ───────── Jugar juntos ─────────
// El QR de la sala lleva a esta misma página con ?sala=CÓDIGO. Quien lo abre entra una vez; al recargar ya no
const invita = /^[A-Z]{4}$/i.test(Q.get('sala') || '') && SERVIDOR ? Q.get('sala').toUpperCase() : ''; if (Q.has('sala')) history.replaceState(null, '', aqui((q) => q.delete('sala')));
function aqui(cambia) { const u = new URL(location.href); cambia(u.searchParams); return u; }
function invitacion(codigo) { const u = aqui((q) => { q.delete('qa'); q.set('sala', codigo); }); if (red.casa && /^(localhost|127\.)/.test(u.hostname)) u.host = red.casa; return u.href; } // «localhost» solo vale en este ordenador
// Quién mueve cada coche: el suyo cada uno; rivales, tráfico y los que se han ido, el jefe (el primero que sigue en carrera con la pantalla encendida)
function repartir() {
  const k = C.red, yo = C.jug.humano; k.jefe = [...k.dentro].filter((i) => !k.dormidos.has(i)).sort((a, b) => a - b)[0] ?? yo; k.mando = k.jefe === yo;
  for (const c of C.todos) { const antes = c.ajeno; c.ajeno = c !== C.jug && (k.dentro.has(c.humano) || !k.mando); if (!antes && c.ajeno) c.oido = 0; }
}
function sale(id) { if (!C?.red?.dentro.delete(id) || C.fin) return; repartir(); C.hud.aviso(C.lista.find((c) => c.humano === id).nombre.toUpperCase(), 'ha salido'); }
const di = (m) => { if (!C.red.solo) red.manda(m); };
function emite(dt) {
  const k = C.red; if (C.espera || C.fin || (k.tE -= dt) > 0) return; k.tE = 0.05;
  di({ t: 'e', l: [...C.lista, ...(C.jefe?.fase === 'dentro' ? [C.jefe.c] : [])].filter((c) => !c.ajeno).map(foto) }); if (k.mando && k.n++ % 5 === 0) di({ t: 'tr', l: C.trafico.map(fotoTrafico) });
  if (!k.mando) return; const g = C.lista.filter((c) => c.humano), primero = Math.min(...g.map((c) => c.llego || Infinity)), va = (performance.now() - k.t0) / 1000 - primero;
  if (k.acaba || primero < Infinity && g.every((c) => c.llego || eliminado(c) || !k.dentro.has(c.humano)) || va > ESPERA * 2) { const o = orden(), tabla = tablaDe(o).map((f, i) => ({ ...f, id: o[i].id })); di({ t: 'fin', tabla }); finWifi(tabla); } // se espera a todos, pero no para siempre
}
function llegaWifi(c) { C.puntos.guardar(); C.hud.cuenta(orden().indexOf(c) + 1 + '.º'); C.hud.aviso('HAS LLEGADO', 'Esperando a los demás'); sonido.efecto('salida', 1); }
function finWifi(tabla) {
  const gana = tabla.find((f) => !f.eliminado && C.lista.find((c) => c.id === f.id).humano) || tabla[0], g = C.lista.find((c) => c.id === gana.id); /* la escena es para la mejor persona, no para un rival inventado */ if (C.enMenu) { C.enMenu = false; menu.cerrar(); }
  g.llego = gana.tiempo; C.llegados = [g]; C.fin = { t: 0, puesto: tabla.find((f) => f.id === C.jug.id).puesto }; menuFin = { modo: 'wifi', cfg: (({ pista, vueltas, rivales, dificultad, cruce, jefe }) => ({ pista, vueltas, rivales, dificultad, cruce, jefe }))(C.cfg), tabla: tabla.map((f) => ({ ...f, jugador: f.id === C.jug.id, humano: !!C.lista.find((c) => c.id === f.id).humano })), perfil, jefe: C.jefe && { nombre: C.jefe.def.nombre, vencido: !!C.jefe.vencido, por: C.jefe.por } }; festejo();
}
const enPista = () => C?.red && !C.red.solo && !C.fin, porId = (id) => id === 'jefe' ? C.jefe?.fase === 'dentro' && C.jefe.c : C.lista.find((c) => c.id === id) || C.gig?.brazos.find((b) => b.id === id);
const PARADAS = Q.has('wifi') ? [] : ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'], red = SERVIDOR ? crearRed({
  hola() { menu.sala({ yo: red.yo }); },
  salas(m) { menu.sala({ salas: m.l, gente: [], codigo: '' }); },
  nosala(m) { red.codigo = ''; menu.sala({ codigo: '', aviso: m.m }); },
  sala(m) { menu.sala({ gente: m.gente, codigo: m.c, aviso: '' }); if (m.c !== salaVoz) { salaVoz = m.c; if (!callado) voz.pon(true); } // al entrar se abre el micrófono solo; si no hay permiso, se oye a los demás y ya está
    if (C?.red && !C.red.solo) for (const i of [...C.red.dentro]) if (!m.gente.some((g) => g.id === i)) sale(i); },
  correr(m) { if (m.gente.some((g) => g.id === red.yo)) correr({ ...m.cfg, modo: 'wifi', gente: m.gente }).catch(fallo); },
  ya() { if (C?.espera) { C.espera = false; C.red.t0 = performance.now() + 4200; } },
  fuera(m) { sale(m.de); },
  duerme(m) { if (C?.red) { m.v ? C.red.dormidos.add(m.de) : C.red.dormidos.delete(m.de); repartir(); } },
  e(m, viaje) { if (enPista()) for (const a of m.l) { if (a[0] === 'jefe' && C.jefe?.fase === 'espera' && m.de === C.red.jefe) meteJefe(); const c = porId(a[0]), x = c?.x, z = c?.z; if (c?.ajeno && (c.humano === m.de || m.de === C.red.jefe && !C.red.dentro.has(c.humano))) { const nuevo = !c.oido; aplica(c, a, C.t, performance.now(), viaje); if (c.jefe && (nuevo || Math.hypot(c.x - x, c.z - z) > 40)) asomaJefe(c); } } },
  tr(m) { if (enPista() && m.de === C.red.jefe) C.trafico.forEach((c, i) => aplicaTrafico(c, m.l[i])); },
  tiro(m) { const c = enPista() && porId(m.c), h = c?.huecos?.[m.h] || c?.arsenal?.[m.h]; if (!c?.ajeno || !h) return; const a = c.aturdido; h.municion = Math.max(1, h.municion); h.espera = c.aturdido = 0; C.combate.disparar(c, m.h, blancos(), m.b && porId(m.b), m.k); c.aturdido = a; },
  dano(m) { if (enPista()) C.combate.recibe(m, porId(m.c), porId(m.k)); }, // quien dispara ha acertado a un coche que llevo yo
  gi(m) { if (enPista()) C.gig?.dano(m.i, m.v); }, // otro teléfono ha acertado en un brazo del gigante
  pisa(m) { if (enPista()) C.combate.pisada(m, C.todos.find((c) => c.id === m.c)); },
  caja(m) { if (enPista()) C.cajas?.quita(m.i); },
  roto(m) { if (!enPista()) return; anotaVidas(porId(m.e.a), m.e.vidas); if (m.e.a === 'jefe' && C.jefe?.fase === 'espera') meteJefe(); C.combate.eventos.push({ ...m.e, red: 1 }); },
  meta(m) { const c = enPista() && porId(m.c); if (c && !c.llego) { c.llego = m.T; C.llegados.push(c); if (c.humano) C.hud.aviso(c.nombre.toUpperCase(), 'ha llegado'); } },
  fin(m) { if (enPista()) finWifi(m.tabla); },
  voz(id, pista) { voz.llega(id, pista); }, calla(quedan) { voz.sale(quedan); },
  corte() { menu.sala({ yo: 0, salas: [], gente: [] }); if (C?.red) { C.red.solo = true; for (const i of [...C.red.dentro]) if (i !== C.jug.humano) C.red.dentro.delete(i); if (C.espera) this.ya(); repartir(); C.hud.aviso('SIN CONEXIÓN', 'Sigues tú solo', 'malo'); } },
}, SERVIDOR, PARADAS) : null;
// Hablar: el botón redondo, quién está hablando, y el juego más bajo mientras tanto
let salaVoz = '', callado = false; // callado: quien se silencia sigue silenciado en la siguiente sala
const voz = red && crearVoz(red, () => menu.sala({ voz: voz.on, vozMal: '' })), bVoz = $('voz'), hablar = async (b = !voz.on) => { callado = !b; const mal = await voz.pon(b); if (mal) { menu.sala({ voz: false, vozMal: mal }); C?.hud.aviso('SIN MICRÓFONO', voz.puede ? 'Falta el permiso' : 'Hace falta la web segura', 'malo'); } };
if (voz) {
  let pin = ''; bVoz.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); hablar(); }); bVoz.addEventListener('keydown', (ev) => { if (['Enter', 'Space'].includes(ev.code)) hablar(); });
  setInterval(() => {
    const ids = red.codigo ? voz.hablan() : [], ve = !!(C?.red && !C.red.solo && !C.fin && estado === 'carrera' && !menu.abierta); if (!red.codigo) { salaVoz = ''; if (voz.on) voz.pon(false); } sonido.agacha(ids.length > 0); if (C?.red) C.hud.habla(ids);
    const f = `${ve}${voz.on}${ids}`; if (f === pin) return; pin = f; bVoz.hidden = !ve; bVoz.classList.toggle('on', voz.on); bVoz.setAttribute('aria-pressed', voz.on); bVoz.setAttribute('aria-label', voz.on ? 'Cerrar micrófono' : 'Abrir micrófono'); bVoz.innerHTML = icono(voz.on ? 'micro' : 'sinMicro') + '<span></span>'; bVoz.querySelector('span').textContent = C?.red ? C.lista.filter((c) => ids.includes(c.humano)).map((c) => c.nombre).join(', ') : '';
  }, 180);
}
function colocar2(c, v = 8) { const vu = c.vuelta; colocar(c, C.t, c.s, C.t.esquiva(c.s, lim(c.d, -2.5, 2.5), 2, 25)); c.vuelta = vu; const p = C.t.punto(c.s); c.vx = p.tx * v; c.vz = p.tz * v; c.px = c.x; c.py = c.y; c.pz = c.z; c.pr = c.rumbo; }

const orden = () => clasifica(C.lista);
// Una vuelta más del jugador, contada dentro de la física: la última también entra en la mejor marca
function vueltaHecha() {
  const { jug: j, crono: k } = C, de = C.vMax; C.vMax = j.vuelta; const tv = C.tVuelta; C.tVuelta = 0;
  if (de >= 0) {
    if (!C.mejor || tv < C.mejor) C.mejor = tv; C.hud.aviso('VUELTA', `${tv.toFixed(2)} s`);
    if (k && !(k.fantasma?.tiempo <= tv)) { if (k.previo) C.res.fantasmaBatido = true; const f = { coche: C.coche.id, color: j.color, tiempo: tv, texto: k.graba.texto() }; huecoFantasma.poner(C.def.id, f); sombra(f); }
  }
  if (k) k.graba = crearGrabadora();
}
// El fantasma: tu mejor vuelta en esta pista, translúcida y sin choques
const huecoFantasma = { mem: {}, leer(id) { try { return JSON.parse(QA ? this.mem[id] || null : localStorage.getItem(claveFantasma(pistas.find((p) => p.id === id)))); } catch { return null; } }, poner(id, f) { try { if (QA) this.mem[id] = JSON.stringify(f); else localStorage.setItem(claveFantasma(pistas.find((p) => p.id === id)), JSON.stringify(f)); } catch { /* sin almacenamiento: vale para esta carrera */ } } };
function sombra(f) {
  const k = C.crono, def = coches.find((c) => c.id === f?.coche), viaje = f && crearFantasma(f.texto); if (!def || !viaje || !hay(def.modelo)) return;
  k.vista?.soltar(); k.mat ||= new THREE.ShaderMaterial({ transparent: true, vertexShader: 'varying vec3 n,v; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-q.xyz); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying vec3 n,v; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(v))),1.6); gl_FragColor=vec4(mix(vec3(.05,.22,.34),vec3(.35,.85,1.),f),.28+f*.55); }' });
  const v = crearVista({ modelo: def.modelo, color: f.color || def.colores[0], stats: def.stats, huecos: {} }); v.grupo.traverse((o) => { if (o.isMesh && o !== v.escudo) { o.material = k.mat; o.castShadow = o.receiveShadow = false; } });
  Object.assign(k, { fantasma: f, viaje, vista: v, c: { stats: def.stats, entrada: {}, s: 0, d: 0, vy: 0, vida: 1, escudo: 0, destruido: 0 } }); C.esc.add(v.grupo);
}
function pasoSombra(dt) {
  const k = C.crono; if (!k?.viaje) return; const c = k.c, q = k.viaje.en(C.tVuelta), n = C.t.cercano(q.x, q.z, c.s), giro = Math.atan2(Math.sin(q.rumbo - (c.rumbo ?? q.rumbo)), Math.cos(q.rumbo - (c.rumbo ?? q.rumbo))), h = Math.max(dt, 0.001);
  Object.assign(c, { vel: Math.min(110, Math.hypot(q.x - (c.x ?? q.x), q.z - (c.z ?? q.z)) / h), velGiro: lim(giro / h, -2, 2), x: q.x, y: q.y, z: q.z, px: q.x, py: q.y, pz: q.z, rumbo: q.rumbo, pr: q.rumbo, s: n.s, d: n.d }); k.vista.paso(c, C.t, 1, dt);
  k.vista.grupo.visible = C.vMax >= 0 && !C.fin && C.tVuelta < k.viaje.dura && Math.hypot(c.x - cam.position.x, c.z - cam.position.z) > 5;
}
const tablaDe = (ord) => { let t = 0; return ord.map((c, i) => ({ puesto: i + 1, nombre: c.nombre, jugador: !!c.mando, eliminado: eliminado(c), tiempo: t = Math.max(t, c.llego || C.T + (C.cfg.vueltas * C.t.largo - c.avance) / Math.max(30, C.t.largo * C.cfg.vueltas / C.T)) })); }; // el tiempo calculado de quien no llegó nunca mejora el del puesto anterior
// Dos jugadores: el que llega espera al otro, y la escena final ya ocupa la pantalla entera
const ESPERA = 30;
function llegaDuelo(c) {
  con(c.id, () => { C.puntos.guardar(); C.hud.cuenta(orden().indexOf(c) + 1 + '.º'); }); sonido.efecto('salida', 1);
  if (C.vs.every((v) => v.jug.llego || eliminado(v.jug))) finDuelo();
}
function finDuelo() {
  if (TELE) C.llegados.sort((a, b) => !!b.mando - !!a.mando); // la escena es para la mejor persona
  const ord = orden(), puesto = (v) => ord.indexOf(v.jug) + 1; C.fin = { t: 0, puesto: puesto(C.vs[0]), detalle: C.vs.map((v) => `${v.jug.nombre}, ${puesto(v)}.º`).join(' · ') };
  menuFin = { modo: 'duelo', tabla: tablaDe(ord).map((f, i) => ({ ...f, id: ord[i].id })), perfil }; C.vs = [C.v]; $('hud2').hidden = $('hud3').hidden = true; partir(1); festejo();
}
function meta() {
  C.puntos.guardar(); const j = C.jug, pu = orden().indexOf(j) + 1, tT = eliminado(j) ? null : C.T /* sin acabar no hay marca de tiempo */, modo = C.cfg.modo || 'carrera', solo = C.lista.length < 2; C.fin = { t: 0, puesto: pu }; if (solo) C.hud.cuenta('META'); sonido.efecto('salida', 1);
  const ord = orden(), tabla = tablaDe(ord);
  const anterior = perfil.records[C.def.id]?.vuelta, r = GA.aplicarResultado(perfil, { modo, pista: C.def.id, puesto: pu, total: C.lista.length, vueltas: eliminado(j) ? Math.max(0, j.vuelta) /* solo las que dio */ : C.cfg.vueltas, dificultad: C.cfg.dificultad, puntos: C.puntos.total, monedas: (j.monedas || 0) * VALE, tiempo: tT, mejorVuelta: C.mejor }, datos);
  menuFin = { modo, desglose: r.desglose, record: r.record, tabla, ...(modo === 'prueba' && { prueba: C.cfg.coche }) }; perfil = r.perfil;
  if (C.jefe) { const { def, vencido } = C.jefe, q = cobrarJefe(perfil, def, vencido); perfil = q.perfil; menuFin.jefe = { nombre: def.nombre, vencido: !!vencido, premio: q.premio }; }
  if (modo === 'crono') menuFin.crono = { mejor: C.mejor, anterior, nuevo: r.record };
  if (modo === 'copa') { const a = carreraDeCopa(perfil, datos), q = anotarCopa(perfil, ord, datos); perfil = q.perfil; menuFin.copa = { tabla: q.tabla, ronda: a?.ronda, rondas: a?.rondas, fin: q.fin }; }
  const q = comprobarRetos(perfil, { ...C.res, modo, pista: C.def.id, coche: C.coche.id, tipo: C.coche.tipo, dificultad: C.cfg.dificultad, puesto: pu, total: C.lista.length, tiempo: tT, mejorVuelta: C.mejor, vueltas: C.cfg.vueltas, ...(eliminado(j) && { choques: NaN /* no acabó: «acaba con pocos choques» no vale */ }) }, datos);
  perfil = menuFin.perfil = q.perfil; menuFin.retos = q.nuevos; if (!QA) guardado.poner(perfil);
  if (!solo) festejo();
}
// La escena del ganador, sea quien sea: corte de cámara, derrape con humo y el WIN. El que mira pasa a ser C.foco.
function festejo() {
  const g = C.foco = C.llegados[0] || (C.llegados = [orden()[0]])[0], { t } = C; // puede que nadie haya cruzado la meta
  if (C.red || C.tFin || !(C.T <= g.llego)) { /* ya había llegado: vuelve a la meta */ const y = t.punto(6); colocar(g, t, 6, 0); g.vuelta = C.cfg.vueltas; g.vx = y.tx * 45; g.vz = y.tz * 45; g.vel = 45; }
  Object.assign(g, { px: g.x, py: g.y, pz: g.z, pr: g.rumbo, destruido: 0, aturdido: 0, escudo: 0, enAire: false });
  for (const l of [C.combate.proyectiles, C.combate.trampas, C.peligros.rocas, C.peligros.chorros]) l.length = 0;
  for (const c of C.lista) if (c.rotulo) c.rotulo.visible = false;
  g.vida = g.stats.vidaMax; // sin el humo negro de las averías, que taparía al ganador
  C.fin.f = crearFestejo(g, t); C.flash = 0.8; D.post.cortar(); C.hud.cuenta(''); C.hud.cine(); controles.tactil(false);
}

// Tormenta: lo que cae, lo que moja y el rayo. La física recibe solo el agua del suelo.
const LL = { nub: 0 }, gris = new THREE.Color(), grisN = new THREE.Color(), rayoCol = new THREE.Color('#cfdcff');
function tiempoTormenta(dt) {
  const { tor: q, foco: j, ef, t } = C, hud = { aviso: (...a) => cada(() => C.hud.aviso(...a)) }, m = C.mundos[C.iM], p = m.p, seca = 1 - C.tunel; if (!q) { U.uLluvia.value.set(0, 0, 0, 0); U.uPerlas.value = Math.max(0, U.uPerlas.value - dt * 0.2); LL.nub = 0; ef.rayoBrillo(0); cada(() => { C.moja = 0; }); sonido.lluvia(0); return; }
  if (dt) q.paso(dt, { activa: aj.efectos.tormenta && C.cuenta <= 0, suave: aj.imagen.suavizar });
  C.clima.agua = q.agua * temas[m.clave].tormenta.moja; LL.nub = q.lluvia * p.nublado;
  U.uLluvia.value.set(q.lluvia, p.via.par[0] > 0.6 ? 0 : q.agua, LL.nub, q.brillo); U.uPerlas.value = acercar(U.uPerlas.value, Math.max(q.lluvia, q.agua * 0.6) > 0.2 ? 1 : 0, dt ? dt * 0.25 : 1);
  ef.lluvia(q.lluvia); ef.rayoBrillo(q.brillo * seca); ef.refAgua(j.vx, j.vz); ef.luzAgua(gris.set(p.cielo.medio).lerp(rayoCol, 0.25), 0.9 + q.brillo * 2);
  cada(() => { C.moja = Math.max(0, C.moja - dt * 0.55); }); C.limpia = (C.limpia || 0) + ((q.lluvia > 0.08 || C.moja > 0.1) && seca > 0.5 || (C.limpia % 1) > 0.03 ? dt / mezcla(2.1, 0.95, Math.max(q.lluvia, C.moja)) : 0);
  if (!dt) return;
  if ((C.tLl = (C.tLl || 0) - dt) < 0) { sonido.lluvia(q.lluvia * seca, C.vista === 1); C.tLl = 0.2; }
  for (const e of q.eventos.splice(0)) {
    if (e.tipo === 'llueve') hud.aviso('LLUEVE', p.lava !== undefined ? 'El agua hierve sobre la lava' : 'La pista se moja', 'cruce'); else if (e.tipo === 'escampa') hud.aviso('ESCAMPA', 'La pista se irá secando');
    else if (e.tipo === 'rayo') { const a = j.rumbo + e.ang; ef.rayoCae(cam.position, a, e.d); U.uRayoD.value.set(Math.sin(a), 0.22, Math.cos(a)).normalize(); }
    else sonido.efecto(e.d < 600 ? 'trueno' : 'truenoLejos', (1.15 - e.d / 1700) * mezcla(0.35, 1, seca));
  }
  if (q.lluvia > 0.05 && seca > 0.5) for (const v of C.vs) {
    const j = C.vs.length > 1 ? v.jug : C.foco;
    for (let n = q.lluvia * 420 * dt; n > Math.random(); n--) { const s = j.s - 8 + Math.random() ** 1.5 * 42, d = (Math.random() - 0.5) * 2 * t.borde; if (!t.enTunel(s)) { t.punto(s, d, P); ef.gotea(P.x, P.y, P.z); } }
    if (p.lava !== undefined && Math.random() < q.lluvia * 45 * dt) { const s = j.s + 5 + Math.random() * 110; t.punto(s, (Math.random() < 0.5 ? -1 : 1) * (t.borde + 3 + Math.random() * 45), P); if (m.ter.altura(P.x, P.z) < p.lava + 1) ef.vapor(P.x, p.lava + 0.5, P.z); }
  }
}

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), P = {}, P2 = {};
const FUERZA = { ametralladora: 0.16, riel: 1.2, lanzallamas: 0.05, misil: 0.7, enjambre: 0.9, tierraaire: 0.9, pulso: 0.8 }; // retroceso de cada arma
const CUENTA = { DERRAPE: 'derrapes', SALTO: 'saltos', 'CASI CHOQUE': 'casi', ADELANTAMIENTO: 'adelantamientos' };
const FLOTA = [[-0.7, 1.7], [0.7, 1.7]]; // por donde sopla el que no tiene ruedas
const PREMIO = { municion: ['MUNICIÓN', 'Armas llenas'], nitro: ['NITRO', 'A tope'], turbo: ['TURBO', 'Agárrate'], escudo: ['ESCUDO', '5 s'], vida: ['REPARADO', 'Blindaje arriba'], mejora: ['MEJORA', ''], moneda: ['MONEDA', ''], roca: ['ROCA', '¡Cuidado!'] };
function recoge(dt) { // cajas, monedas y rocas de las pistas anchas
  C.premios.paso(dt, C.foco.s); for (const e of C.cajas.quitarEventos()) {
    const c = C.lista.find((x) => x.id === e.c), p = C.premios.sitio(e.i), [ti, de] = PREMIO[e.que], v = lim(1.1 - Math.hypot(p.x - cam.position.x, p.z - cam.position.z) / 110, 0, 1); if (C.red) di({ t: 'caja', i: e.i });
    if (e.que === 'roca') { C.ef.explosion(p.x, p.y + 0.4, p.z, 0.7); C.ef.chispas(p.x, p.y + 0.6, p.z, c.vx * 0.4, 3, c.vz * 0.4, 14); sonido.efecto('choque', v); con(e.c, () => { C.sacude = Math.max(C.sacude, 0.9); C.puntos.golpe(); C.hud.aviso(ti, de, 'malo'); }); continue; }
    C.ef.chispas(p.x, p.y + 1, p.z, c.vx * 0.7, 3, c.vz * 0.7, e.que === 'moneda' ? 5 : 16, e.que === 'moneda' ? [4, 2.6, 0.5] : e.que === 'vida' ? [0.6, 4, 1.4] : [3, 1.6, 5]); sonido.efecto(e.que === 'moneda' ? 'moneda' : 'caja', v);
    con(e.c, () => C.hud.aviso(ti, e.que === 'moneda' ? `×${c.monedas}` : e.detalle || de, e.que === 'moneda' ? 'leve' : 'arma'));
  }
}
function sucesos(dt) { if (C.cajas) recoge(dt); // sonido y chispas de lo que ha pasado en este fotograma
  const { ef, combate, t, restos } = C, p = C.mundos[C.iM].p, dist = (e) => Math.min(...C.vs.map((v) => Math.hypot(e.x - v.cam.position.x, e.z - v.cam.position.z))), vol = (e) => lim(1.1 - dist(e) / 110, 0, 1), tiembla = (e, f) => cada(() => { C.sacude = Math.max(C.sacude, lim(1.1 - Math.hypot(e.x - cam.position.x, e.z - cam.position.z) / 110, 0, 1) * f); }), pan = (e) => C.vs.length > 1 ? 0 : lim(((e.x - cam.position.x) * cam.matrixWorld.elements[0] + (e.z - cam.position.z) * cam.matrixWorld.elements[2]) / 30, -1, 1);
  // Los tierra-aire silban todo el vuelo: suena el que más cerca esté, y los de quien juega aquí se oyen aunque ya vayan lejos
  { let v = 0, pa = 0, alto = 0; for (const m of combate.proyectiles) if (m.def.sube) { t.punto(m.s, m.d, P); const q = Math.max(vol(P), C.vs.some((w) => w.jug === m.autor) ? 0.35 : 0); if (q > v) { v = q; pa = pan(P); alto = m.h; } } sonido.silbido(v, pa, alto); }
  for (const e of combate.quitarEventos()) {
    if (e.tipo === 'red') { if (C.red) di(e.m); continue; }
    const c = C.todos.find((x) => x.id === e.de), v = vol(e), pa = pan(e);
    if (e.tipo === 'disparo') { sonido.efecto(e.arma, v, pa); const w = armas.find((x) => x.id === e.arma), fu = FUERZA[w.id] || 0; if (fu) { c?.vista?.patea(w.hueco, fu); con(e.de, () => { C.patada = Math.min(1.6, (C.patada || 0) + fu); C.patLado = (Math.random() - 0.5) * fu; }); } if (c && ['bala', 'rayo'].includes(w.tipo)) { const b = c.vista.boca; c.vista.punto('hueco_frontal', v1); ef.fogonazo(v1.x + Math.sin(c.rumbo) * 1.2 * b, v1.y + 0.15 * b, v1.z + Math.cos(c.rumbo) * 1.2 * b, Math.sin(c.rumbo), Math.cos(c.rumbo), c.vx, c.vz); } }
    else if (e.tipo === 'toca') { const q = t.cercano(e.x, e.z, C.foco.s), l = ladoMuro(t.curvatura(q.s), q.d, t.borde), m = l && restos.muro(q.s, l, C.mundos[C.iM].pared); if (m) ef.chispas(m.x, m.y, m.z, 0, 2, 0, 6); else { restos.calzada(e.x, e.y, e.z, 0.45, 1); ef.chispas(e.x, e.y + 0.1, e.z, 0, 2, 0, 5); } }
    else if (e.tipo === 'explosion') { const gr = e.arma === 'tierraaire'; ef.explosion(e.x, e.y, e.z, gr ? 1.5 : 1); const s = t.cercano(e.x, e.z, C.foco.s); if (Math.abs(s.d) < t.borde) { restos.calzada(e.x, t.altura(s.s, s.d), e.z, 4.5, 2); if (t.borde - Math.abs(s.d) < 2.5) restos.muro(s.s, Math.sign(s.d) || 1, C.mundos[C.iM].pared, 1.1, 2); } restos.onda(e.x, e.z, gr ? 13 : 8); sonido.efecto('explosion', gr ? v * 1.4 : v, pa); tiembla(e, gr ? 1.3 : 0.8); }
    else if (e.tipo === 'rayo') { ef.rayo(e); if (!e.a) { const q = t.cercano(e.x2, e.z2); if (Math.abs(q.d) > t.medio) { restos.muro(q.s, Math.sign(q.d), C.mundos[C.iM].pared, 0.55); ef.chispas(e.x2, e.y2, e.z2, 0, 3, 0, 16, [2, 4, 6]); } } } else if (e.tipo === 'pulso') ef.pulso(e); else if (e.tipo === 'llama') ef.llama(e, c?.vx || 0, c?.vz || 0);
    else if (e.tipo === 'bloqueado') { ef.chispas(e.x, e.y + 0.8, e.z, 0, 0, 0, 10, [0.6, 3, 5]); sonido.efecto('bloqueado', v, pa); }
    else if (e.tipo === 'impacto') { const o = C.todos.find((x) => x.id === e.a); if (o && c && ['ametralladora', 'riel', 'enjambre'].includes(e.arma)) { const h = Math.hypot(o.x - c.x, o.z - c.z) || 1; for (let i = e.arma === 'riel' ? 4 : 1; i > 0; i--) restos.bala(o, (o.x - c.x) / h, (o.z - c.z) / h); } if (o?.trafico) { o.golpe = 1.4; o.velGiro = (C.az() - 0.5) * 3; } ef.impacto(e.arma, e.x, e.y + 0.8, e.z, o?.vx || 0, o?.vz || 0); if (o?.color && ['ametralladora', 'riel'].includes(e.arma) && (e.arma === 'riel' || Math.random() < 0.5)) restos.astillas(e.x, e.y + 0.8, e.z, o.vx, o.vz, o.color, e.arma === 'riel' ? 4 : 1, 0.45, 1, o.s); sonido.efecto('impacto', v * 0.8, pa); con(e.a, () => { C.sacude = Math.max(C.sacude, 0.4); }); }
    else if (e.tipo === 'destruido' && C.gig && String(e.a).startsWith('brazo')) continue;
    else if (e.tipo === 'destruido') { if (C.red && !e.red) di({ t: 'roto', e }); ef.explosion(e.x, e.y, e.z, 1.1); const roto = C.todos.find((x) => x.id === e.a); if (roto?.vista) { restos.revienta(roto, C.clima.gravedad); restos.calzada(roto.x, roto.y, roto.z, 6, 2); } sonido.efecto('destruido', v, pa); if (roto?.jefe) { caeJefe(e.de); continue; } if (e.a !== e.de) con(e.de, () => { C.res.destruidos++; C.hud.aviso('DESTRUIDO', C.todos.find((x) => x.id === e.a)?.nombre || '', 'arma'); }); con(e.a, () => eliminado(roto) ? C.hud.aviso('ELIMINADO', 'Sin vidas', 'malo') : C.hud.aviso('COCHE DESTRUIDO', 'Reapareces en 2 s', 'malo')); }
  }
  for (const c of C.todos) if (!(c.destruido > 0)) restos.choca(c, (o) => { ef.chispas(o.x, o.y + 0.4, o.z, c.vx * 0.6, 2, c.vz * 0.6, 5, [2, 1.4, 0.8]); sonido.efecto('choque', vol(o) * (o.tipo === 'cono' ? 0.18 : 0.4), pan(o)); con(c.id, () => { C.sacude = Math.max(C.sacude, o.tipo === 'cono' ? 0.2 : 0.4); }); });
  // Carrocería según el blindaje que queda: sale de la vida, así que por wifi no hace falta mandar nada. El destruido se queda como está hasta reaparecer
  for (const c of C.jefe?.fase === 'dentro' ? [...C.lista, C.jefe.c] : C.lista) { if (c.destruido > 0) continue; const n = restos.ves() ? tramoDano(c.vida, c.stats.vidaMax, mejoras.danos) : 0; if (n !== (c.tramo || 0)) { restos.dano(c, n, c.tramo || 0, C.clima.gravedad); c.tramo = n; } }
  restos.paso(dt, C.vs.map((v) => v.jug));
  for (const g of C.peligros.golpes.splice(0)) { ef.explosion(g.x, g.y, g.z, g.chorro ? 0.6 : 1.2); sonido.efecto('explosion', vol(g), pan(g)); tiembla(g, 0.7); }
  cada(() => { const { jug, hud, puntos } = C;
  for (const e of puntos.quitarEventos()) { const cu = CUENTA[e.tipo]; if (cu) C.res[cu]++; hud.aviso(e.titulo, e.detalle, 'leve'); if (/CASI/.test(e.titulo)) sonido.efecto('casi', 0.7); }
  if (jug.choque > 3 || jug.topa > 3) { const f = Math.max(jug.choque, jug.topa || 0); if (!C.tGolpe || C.tGolpe < 0) { sonido.efecto('choque', lim(f / 16, 0.2, 1)); C.tGolpe = 0.22; C.res.choques++; C.sacude = Math.max(C.sacude, lim(f / 18, 0, 1)); if (f > 8) puntos.golpe(); } } jug.topa = 0; C.tGolpe -= dt; });
  if (C.fin?.f && C.fin.f.t < 5) for (let n = lim(C.foco.derrape * 1.4, 0, 1) * 55 * dt; n > Math.random(); n--) for (const [l, b] of C.foco.vista.huellas.length ? C.foco.vista.huellas : FLOTA) { const c = C.foco, sx = Math.sin(c.rumbo), cz = Math.cos(c.rumbo), wx = c.x - cam.position.x, wz = c.z - cam.position.z, w = Math.hypot(wx, wz) || 1; ef.quemado(c.x - sx * b - cz * l, c.y, c.z - cz * b + sx * l, c.vx, c.vz, p.polvo, wx / w, wz / w, (sx * wx + cz * wz) / w > 0 ? 0.16 : 0.62); } // delante del coche, un velo: que se le vea
  for (const c of C.fin?.f ? [C.foco] : C.jefe?.fase === 'dentro' ? [...C.lista, C.jefe.c] : C.lista) {
    if (c.destruido > 0) { if (c.visto !== false && Math.random() < 0.5) ef.polvo(c.x, c.y + 0.8, c.z, 0, 0, 1.3, '#3a3634', 1.8); continue; }
    const ve = Math.abs(c.vel), sx = Math.sin(c.rumbo), cz = Math.cos(c.rumbo), rx = -cz, rz = sx, lejos = dist(c) > 130; if (lejos) continue;
    if (c.roce > 0.2 && c.choque > 0.3) { const l = Math.sign(c.d); C.t.punto(c.s, l * (t.borde - 0.1), P); ef.chispas(P.x, P.y + 0.5, P.z, c.vx * 0.7, 1, c.vz * 0.7, 4); }
    const suelto = p.nieve || ['desierto', 'volcan', 'galaxia', 'luna', 'abismo', 'selva'].includes(C.mundos[C.iM].clave), agua = C.tor ? C.tor.agua * (t.enTunel(c.s) ? 0.15 : 1) : 0, mojado = agua > 0.3; let f = c.derrape * 1.1 + (c.entrada.mano && ve > 8 ? 0.4 : 0) + (suelto && ve > 14 ? 0.3 : 0) ; if (c.enAire) f = 0;
    if (mojado && ve > 7 && !c.enAire) { const k = lim((ve - 5) / 45, 0, 1) * agua; if (c.parche > 0.45) { ef.charco(c.x + sx * 0.9, c.y, c.z + cz * 0.9, c.vx, c.vz, rx, rz, lim(ve / 40, 0.25, 1) * (c.enCharco ? 1 : 1.6), c.enCharco ? dt : dt * 4); if (!c.enCharco) sonido.efecto('salpica', vol(c) * lim(ve / 35, 0.3, 1), pan(c)); cada(() => { const { jug } = C; if (c === jug || Math.hypot(c.x - jug.x, c.z - jug.z) < 11) C.moja = Math.max(C.moja, c === jug ? 0.75 : 0.95); }); } c.enCharco = c.parche > 0.45; for (const [l, b] of c.vista.huellas.length ? c.vista.huellas : FLOTA) ef.estela(c.x - sx * (b + 0.3) + rx * l, c.y, c.z - cz * (b + 0.3) + rz * l, c.vx, c.vz, k, dt); }
    if (c.stats.flota && ve > 8 && !c.enAire && Math.random() < 30 * dt) ef.polvo(c.x - sx * 1.8, c.y, c.z - cz * 1.8, c.vx, c.vz, 0.35, p.polvo, 0.8);
    for (const [l, b] of c.vista.huellas) { const x = c.x - sx * b + rx * l, z = c.z - cz * b + rz * l; if (f > 0.15 && !C.fin?.f && Math.random() < Math.min(1, f * 60 * dt)) ef[p.vacio ? 'regolito' : 'polvo'](x, c.y, z, c.vx, c.vz, Math.min(1, f), p.polvo, mojado ? 0.8 : 1); C.t.punto(c.s, c.d, P); ef.huella(c.id + l, x, c.y, z, rx, rz, c.enAire ? 0 : Math.max(c.derrape, c.entrada.mano && ve > 6 ? 0.6 : 0, c.vel > 8 ? c.entrada.freno * 0.55 : 0, suelto && ve > 4 ? 0.3 : 0)); }
    { const k = c.vel > 8 && !c.enAire && !(c.aturdido > 0) ? c.entrada.freno * lim((ve - 6) / 22, 0.25, 1) * (mojado ? 0.5 : 1) : 0; // frenada: humo de las cuatro ruedas
      if (k > 0.05) for (const [l, b0] of c.vista.huellas.length ? c.vista.huellas : FLOTA) for (let n = k * 95 * dt; n > Math.random(); n--) { const b = Math.random() < 0.65 ? b0 : -b0, x = c.x - sx * b + rx * l, z = c.z - cz * b + rz * l; if (p.vacio) ef.regolito(x, c.y, z, c.vx, c.vz, k, p.polvo); else if (p.sumergido) ef.fondo(x, c.y, z, c.vx, c.vz, p.polvo, k); else ef.frenada(x, c.y, z, c.vx, c.vz, rx * Math.sign(l), rz * Math.sign(l), p.polvo, k); } }
    if (c.usaNitro) for (const q of ['escape_i', 'escape_d']) ef.nitro(c.vista.punto(q, v1), c.vx, c.vz, sx, cz, c.vista.grupo.quaternion);
    // Averiado: humo gris en el primer tramo; en el segundo, negro y espeso, con chispazos. Parado casi no echa: taparía la vía
    if (c.tramo && Math.random() < (c.tramo > 1 ? 14 : 5) * lim(Math.abs(c.vel) / 14, 0, 1) * dt) { ef.polvo(c.x - sx * 1.2, c.y + 0.9, c.z - cz * 1.2, c.vx * 2, c.vz * 2, c.tramo > 1 ? 1.7 : 1, c.tramo > 1 ? '#1d1a18' : '#8a857e', 0.9); if (c.tramo > 1 && Math.random() < 0.25) ef.chispas(c.x - sx * 1.5, c.y + 0.6, c.z - cz * 1.5, c.vx, 1, c.vz, 4, [5, 1.8, 0.3]); }
    if (c.saltoS > 0.35) { for (let i = 0; i < 8; i++) ef[p.vacio ? 'regolito' : 'polvo'](c.x, c.y, c.z, c.vx, c.vz, 1, p.polvo, 1.3); con(c.id, () => { C.sacude = Math.max(C.sacude, c.portal > 0 ? 0.9 : 0.5); sonido.efecto('choque', c.portal > 0 ? 0.75 : 0.35); }); } c.saltoS = 0;
  }
  if (C.port) cada(() => { const i = C.portales.chispas(ef, C.foco.s, dt / C.vs.length); if (i >= 0 && i !== C.abriendo) sonido.efecto('abre', 0.9); C.abriendo = i; });
  cada(() => { const { jug } = C; if (C.foco.derrape > 0.3 && (C.tDer = (C.tDer || 0) - dt) < 0) { sonido.efecto('derrape', C.foco.derrape * (C.tor?.agua > 0.4 || p.nieve ? 0.25 : 0.7)); C.tDer = 0.28; }
  if (jug.usaNitro && !C.eraNitro) sonido.efecto('nitro', 0.9); C.eraNitro = jug.usaNitro; });
}

const CALMA = matchMedia('(prefers-reduced-motion: reduce)');
const ancho = () => VW / D.partes, esAlta = () => ancho() < VH * 0.8;
// Dos planos: a ras de suelo con teleobjetivo mientras llega de lado, y rodeándolo de cerca cuando gira
function camaraFestejo(c, x, y, z) {
  const { t } = C, f = C.fin.f, u = f.t, alta = esAlta(), dm = t.borde - 0.6;
  if (u < CORTE) { t.punto(f.sFin + 10, f.sg * dm * 0.7, P2); v2.set(P2.x, P2.y + 0.75, P2.z); v3.set(x, y + 0.65, z); cam.fov = lim(Math.atan((alta ? 7.5 : 3.1) / v2.distanceTo(v3)) * 115, 7, alta ? 84 : 44); }
  else {
    if (!f.corte) { f.corte = true; D.post.cortar(); const g = !!c.mando, dos = C.fin.detalle; C.hud.win(g ? 'WIN' : 'GANA ' + c.nombre.toUpperCase(), g ? `${dos ? c.nombre : C.def.nombre} · ${tiempoTxt(c.llego)}` : dos || `Tú, ${C.fin.puesto}.º de ${C.lista.length}`, g); if (g) sonido.efecto('victoria', 1); }
    const an = f.rumboFin + 0.75 + (u - 5) * 0.28, R = alta ? 9.5 : 6.6; t.punto(f.sFin, 0, P2); v3.set(mezcla(P2.x, x, 0.5), y + (alta ? 1.2 : 1.35), mezcla(P2.z, z, 0.5)); v2.set(P2.x + Math.sin(an) * R, 0, P2.z + Math.cos(an) * R);
    const n = t.cercano(v2.x, v2.z, f.sFin); if (Math.abs(n.d) > dm) { t.punto(n.s, Math.sign(n.d) * dm, P2); v2.x = P2.x; v2.z = P2.z; } v2.y = t.altura(n.s, lim(n.d, -dm, dm)) + 1.05; cam.fov = alta ? 66 : 46;
  }
  cam.position.copy(v2); cam.up.set(0, 1, 0); cam.lookAt(v3);
}

// La entrada de cine: un vuelo sobre la pista que acaba en la cámara de conducir (nucleo/dron.js). Un toque o una tecla la corta
const REDUCIDO = matchMedia('(prefers-reduced-motion: reduce)'), qFin = new THREE.Quaternion(), FIN = { p: [0, 0, 0], fov: 60 };
function empiezaIntro(dur) { C.intro = { t: 0, dur, alcance: 3, niebla: 0.5, w: 0 }; for (const v of C.vs) v.dron = crearDron(C.t, v.jug); cada(() => C.hud.cine()); C.hud.pista(C.def.nombre, C.def.condicion); controles.tactil(false); D.post.cortar(); }
function finIntro() { if (!C?.intro) return; C.intro = null; cada(() => C.hud.cine(false)); controles.tactil(C.vs.length < 2 && !TELE); C.camIni = false; D.post.cortar(); }
// La cámara de juego ya está puesta: el dron parte de lejos y se funde con ella
function camaraDron(v) {
  const i = C.intro; FIN.p[0] = cam.position.x; FIN.p[1] = cam.position.y; FIN.p[2] = cam.position.z; FIN.fov = i.fovJ = cam.fov; qFin.copy(cam.quaternion);
  const q = v.dron(i.t / i.dur, FIN); cam.position.set(...q.p); cam.rotation.set(q.cabeceo, q.rumbo + Math.PI, 0, 'YXZ'); cam.rotateZ(q.alabeo); cam.quaternion.slerp(qFin, q.w); cam.fov = q.fov; i.w = q.w; i.s = q.s; i.alcance = q.alcance; i.niebla = q.niebla;
  if (q.w < 0.9) { C.prim = false; if (C.cabina) C.cabina.grupo.visible = false; const c = C.foco; c.vista.grupo.visible = true; c.vista.primera(false); cam.near = 0.3; } // por fuera hasta que entra en el coche
}

function camara(dt, a) {
  const { t, foco: c } = C, v = c.vista.grupo, x = v.position.x, y = v.position.y, z = v.position.z, r = v.rotation.y, ve = Math.max(0, c.vel), atras = C.ent?.atras && !C.auto, k = lim(ve / 75, 0, 1.2), fov = aj.imagen.fov;
  if (C.intro) { C.camIni = false; if (C.intro.fovJ) cam.fov = C.intro.fovJ; } // la cámara de conducir, ya en su sitio, no la del dron
  const prim = C.prim = C.vista === 1 && (C.cabina || c.vista.abierto) && !C.fin && !atras && !eliminado(C.jug), enCab = prim && !!C.cabina; if (C.cabina) C.cabina.grupo.visible = enCab; v.visible = !enCab; c.vista.primera(prim); cam.near = prim ? 0.06 : 0.3;
  C.patada = (C.patada || 0) * Math.exp(-dt * 11); const pat = aj.imagen.sacudida ? C.patada : 0;
  C.sacude = Math.max(0, C.sacude - dt * 2.2); const sa = aj.imagen.sacudida ? C.sacude * C.sacude * 0.35 + k * k * 0.006 : 0, sh = (f) => (Math.sin(C.T * 61 * f + f * 9) + Math.sin(C.T * 37 * f)) * sa * 0.5;
  if (C.fin?.f) camaraFestejo(c, x, y, z);
  else if (prim) {
    v.updateMatrixWorld(true); if (c.vista.camara) c.vista.camara.getWorldPosition(cam.position); else cam.position.set(x, y + 1, z); v.children[0].getWorldQuaternion(cam.quaternion); if (!enCab) cam.quaternion.slerp(v.quaternion, 0.5); /* al tumbar, la cabeza se queda a medio camino */ else { C.cabina.grupo.position.copy(cam.position); C.cabina.grupo.quaternion.copy(cam.quaternion); C.cabina.paso(c.entrada.giro, C.caja?.rpm || 0, ve / 90, dt); C.cabina.grupo.updateMatrixWorld(true); }
    cam.rotateY(Math.PI - lim(c.velGiro * 0.12, -0.12, 0.12)); cam.position.y += sh(1) * 0.1; cam.rotateX(pat * 0.016); cam.rotateZ((C.patLado || 0) * pat * 0.02); cam.fov = mezcla(cam.fov, fov - 2 + k * 6, Math.min(1, dt * 5));
    camR.position.set(x - Math.sin(r) * 1.5, y + 1.35, z - Math.cos(r) * 1.5); camR.lookAt(x - Math.sin(r) * 30, y + 0.8, z - Math.cos(r) * 30); camR.updateMatrixWorld();
  } else if (C.vista === 4 && !C.fin && !atras) { // sobre el morro, sujeta a la carrocería: cabecea y se inclina con ella
    v.updateMatrixWorld(true); const [cy, cz] = c.vista.morro(); v.children[0].localToWorld(cam.position.set(0, cy + (c.vista.armas.frontal ? 0.16 : 0), cz)); v.children[0].getWorldQuaternion(cam.quaternion); cam.quaternion.slerp(v.quaternion, 0.5); cam.rotateY(Math.PI - lim(c.velGiro * 0.1, -0.1, 0.1)); cam.rotateX(-0.075 + pat * 0.016); cam.position.y += sh(1) * 0.12; cam.near = 0.08; cam.fov = mezcla(cam.fov, fov - 2 + k * 9 + (c.usaNitro ? 6 : 0), Math.min(1, dt * 5));
  } else {
    const alta = esAlta(), lejos = (alta ? 6.6 : C.vs.length > 1 ? 6.1 : 5.4) - (4.44 - Math.min(4.44, c.stats.largo)) * 0.5, alto = alta ? 2.15 : C.vs.length > 1 ? 1.95 : 1.82, /* por encima del techo propio se ve al de delante, que es a quien se dispara */ sagital = C.vista === 2 && !atras && !C.fin, sat = C.vista === 5 && !atras && !C.fin, aerea = sat || C.vista === 3 && !atras && !C.fin; let rv = Math.atan2(c.vx, c.vz); let q = rv - r; q = Math.atan2(Math.sin(q), Math.cos(q)); if (ve < 6) q = 0;
    let ang = r + q * 0.45 + (atras ? Math.PI : 0); if (C.fin) ang += C.fin.t * 0.35 + 0.4; else if (eliminado(c)) ang += desde(c) * 0.5;
    if (!C.camIni) { C.camIniS = false; C.camA = ang; C.camY = y; C.camIni = true; } let da = ang - C.camA; da = Math.atan2(Math.sin(da), Math.cos(da)); C.camA += atras !== C.eraAtras ? da : da * Math.min(1, dt * (aerea ? 4 : 7.5)); C.eraAtras = atras; C.camY += (y - C.camY) * Math.min(1, dt * (c.enAire ? C.port && c.vy > 0 ? 18 : 5 : 16)); // al salir disparado la cámara sube con el coche, o se le escaparía por arriba
    const L = lejos + k * 0.8 + (c.usaNitro ? 0.7 : 0); C.camD = mezcla(C.camD ?? L, L, Math.min(1, dt * 4));
    if (sagital) { // de perfil, desde el lado exterior y adelantada: el coche queda en el tercio de atrás y se ve lo que viene
      const T = t.tunel, dentro = c.s > T.a - 45 && c.s < T.b + 12, dC = t.cercano(x, z, c.s).d, meta = dentro ? (dC < 1.5 ? 1 : -1) * (t.borde - 0.7) - dC : Math.min(7.6, t.borde + 3.6 - dC); // en el túnel, por el lado con más hueco
      C.camS = C.camIniS ? mezcla(C.camS, meta, Math.min(1, dt * 2.6)) : meta; C.camIniS = true; const ad = 0.5 + k * 0.9, sn = Math.sin(C.camA), cs = Math.cos(C.camA);
      v2.set(x + sn * ad - cs * C.camS, 0, z + cs * ad + sn * C.camS); const suelo = C.mundos[C.iM].ter.altura(v2.x, v2.z), n = t.cercano(v2.x, v2.z, c.s), via = Math.abs(n.d) < t.borde ? t.altura(n.s, n.d) : -99;
      const tapa = Math.min(4.6, 1.2 * (1 + Math.max(0, n.d - t.borde) / Math.max(0.4, t.borde - dC + 0.4))); // desde fuera del muro, lo bastante alta para ver el coche entero por encima
      v2.y = Math.max(C.camY + 2.15 + 2.2 * (1 - Math.min(1, Math.abs(C.camS) / 4)), C.camY + tapa, via + 0.8, dentro ? -99 : suelo + 0.9); v3.set(x + sn * (ad + 0.6 + k * 0.9), C.camY + 0.7, z + cs * (ad + 0.6 + k * 0.9));
    }
    else if (aerea) { // sube en cuanto hay cielo; bajo el túnel, a la altura de siempre
      const T = t.tunel, techo = c.s > T.a - 40 && c.s < T.b + 6; C.camS = C.camIniS ? mezcla(C.camS, techo ? 0 : 1, Math.min(1, dt * (techo ? 4 : 1.6))) : techo ? 0 : 1; C.camIniS = true; const h = C.camS, sn = Math.sin(C.camA), cs = Math.cos(C.camA), det = mezcla(C.camD, sat ? -3 - k * 9 : 9 + k * 2, h), ade = mezcla(5, sat ? 7 + k * 10 : 8 + k * 5, h); // el satélite mira casi a plomo y se adelanta al coche
      v2.set(x - sn * det, 0, z - cs * det); const n = t.cercano(v2.x, v2.z, c.s), dm = t.borde - 0.5; if (Math.abs(n.d) > dm && (!sat || h < 0.6)) { t.punto(n.s, Math.sign(n.d) * dm, P2); v2.x = P2.x; v2.z = P2.z; }
      v2.y = Math.max(C.camY + mezcla(alto, sat ? 29 + k * 15 : 19 + k * 5, h), t.altura(n.s, lim(n.d, -dm, dm)) + 0.7); v3.set(x + sn * ade, C.camY + 1 - h, z + cs * ade);
    }
    else {
      v2.set(x - Math.sin(C.camA) * C.camD, 0, z - Math.cos(C.camA) * C.camD); const n = t.cercano(v2.x, v2.z, c.s), dm = t.borde - 0.5; if (Math.abs(n.d) > dm) { t.punto(n.s, Math.sign(n.d) * dm, P2); v2.x = P2.x; v2.z = P2.z; }
      let cu = 0; if (!atras && !C.fin && ve > 15) { t.punto(c.s + 8 + ve * 0.6, c.d * 0.6, P2); cu = Math.atan2(P2.x - x, P2.z - z) - r; cu = lim(Math.atan2(Math.sin(cu), Math.cos(cu)) * 0.5, -0.17, 0.17) * Math.min(1, k * 1.4); } // la vista se adelanta hacia la curva que viene
      C.camC = mezcla(C.camC || 0, cu, Math.min(1, dt * 3)); const am = C.camA + C.camC;
      v2.y = Math.max(C.camY + alto, t.altura(n.s, lim(n.d, -dm, dm)) + 0.7); v3.set(x + Math.sin(am) * 5, C.camY + 1.12 - (C.port && c.enAire && c.vy < 0 ? lim((y - t.altura(c.s, c.d)) * 0.22, 0, 2.6) : 0), z + Math.cos(am) * 5);
    }
    cam.position.copy(v2); cam.position.x += sh(1); cam.position.y += sh(1.3); cam.up.set(0, 1, 0); cam.lookAt(v3); if (pat > 0.01 && !aerea) { cam.position.addScaledVector(v1.set(Math.sin(r), 0, Math.cos(r)), -pat * 0.16); cam.rotateX(pat * 0.011); cam.rotateZ((C.patLado || 0) * pat * 0.02); } if (!sagital && !aerea) cam.rotateZ(lim(c.velGiro * k * 0.035, -0.05, 0.05)); cam.fov = mezcla(cam.fov, sagital ? fov - 4 + k * 5 : fov - (alta ? 2 : 13) + k * k * 15 + (c.usaNitro ? 7 : 0), Math.min(1, dt * 4));
  }
  if (C.intro) camaraDron(C.v);
  cam.aspect = ancho() / VH; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
// Un coche pegado a la cámara taparía la pantalla: se deja de dibujar
function despeja() {
  if (C.vs.length > 1) for (const o of C.todos) o.vista.grupo.visible = o.visto; // lo que quitó la otra vista
  const c = C.foco; if (!C.prim && !(C.intro && C.intro.w < 0.9)) for (const o of C.todos) { if (o === c) continue; const dx = cam.position.x - o.x, dz = cam.position.z - o.z, so = Math.sin(o.rumbo), co = Math.cos(o.rumbo), lg = (o.trafico ? o.largo || 1.4 : 1) * 2.4 + 1.3; if (Math.abs(dx * so + dz * co) < lg && Math.abs(dx * co - dz * so) < 1.9 && Math.abs(cam.position.y - o.y) < 3.2) o.vista.grupo.visible = false; }
}

let ritmo = crearRitmo(), VW = 1, VH = 1; /* preguntar el tamaño de la ventana en cada fotograma obligaba al navegador a recolocar la página */ const talla = () => { VW = innerWidth; VH = innerHeight; D.tam({ ...aj.imagen, tope: estado === 'menu' && 2.5, ms: (estado === 'menu' ? ritmoMenu : ritmo).ligero && 2, escala: aj.imagen.escala * (estado === 'menu' ? ritmoMenu : ritmo).escala }); }, fxLigero = { reflejo: false, oclusion: false, causticas: false, profundidad: false };
const plano = { p: new THREE.Vector3(), n: new THREE.Vector3(0, 1, 0) }, onda = new THREE.Vector3(), hazCol = new THREE.Color();
function pinta(dt) {
  const { t, foco: c, luces } = C, m = C.mundos[C.iM], p = m.p, dentro = t.enTunel(c.s) && !(C.intro && C.intro.w < 0.5) ? 1 : 0; C.tunel = C.intro ? (t.enTunel(c.s) ? C.intro.w ** 3 : 0) : C.tunel + (dentro - C.tunel) * Math.min(1, dt * 5); U.uTiempo.value = C.T; U.uCalma.value = +(aj.imagen.suavizar || REDUCIDO.matches);
  const g = c.vista.grupo.position, sx = Math.sin(c.rumbo), cz = Math.cos(c.rumbo); v1.set(Math.round((g.x + sx * 26) / 9) * 9, Math.round(g.y / 6) * 6, Math.round((g.z + cz * 26) / 9) * 9); /* a saltos: mientras no salte, la sombra del mundo se aprovecha (dibujo.js) */ luces.sol.target.position.copy(v1); luces.sol.position.copy(v1).addScaledVector(m.cielo.solDir, 190);
  luces.sol.castShadow = true; luces.sol.shadow.intensity = aj.efectos.sombras ? 1 : 0; const br = (C.tor?.brillo || 0) * (1 - C.tunel), nb = LL.nub, os = C.oscuro, dia = 1 - os, osc = p.oscuro || NOCHE; luces.sol.color.set(p.sol.color).lerp(rayoCol, Math.min(1, br * 1.5 + nb * 0.6)); luces.sol.intensity = p.sol.fuerza * (1 - nb * 0.8) * (1 - C.tunel * 0.94) * (1 - os * 0.95) + br * 5; C.esc.environmentIntensity = p.ambiente * (1 - C.tunel * 0.62) * (1 - nb * 0.3) * (1 - os * (1 - osc.luz)) + br * 1.6;
  if (C.def.oscurece) { U.uSolCol.value.set(p.sol.color).multiplyScalar(p.sol.fuerza * 0.5 * (1 - os * 0.95)); U.uCielo.value.set(p.cielo.medio).multiplyScalar(1 - os * 0.8); U.uRelleno.value.set(p.relleno || p.cielo.medio).multiplyScalar((p.relleno ? 1 : 0.35) * (1 - os * 0.6)); gris.set(osc.cielo); U.uOsc.value.set(gris.r, gris.g, gris.b, os * osc.tapa); } else U.uOsc.value.w = 0;
  const f = Math.max(p.faros, C.tunel * 0.7, os); luces.foco.intensity = f * (26 + 40 * os); U.uReflej.value.set(f, dia); luces.foco.position.set(g.x + sx * 2, g.y + 0.75, g.z + cz * 2); luces.foco.target.position.set(g.x + sx * 26, g.y - 1.2 + t.enS(t.pend, c.s) * 26, g.z + cz * 26);
  // Luz de cada coche cercano sobre la calzada, y sus haces cuando hay agua o niebla en el aire
  { const no = Math.max(p.faros, C.tunel * 0.6, os), L = C.todos.filter((o) => o.vista.grupo.visible && !(o.destruido > 0) && Math.hypot(o.x - g.x, o.z - g.z) < 90).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z)); if (!L.includes(c)) L.unshift(c); const n = no < 0.2 ? 0 : Math.min(L.length, aj.imagen.calidad === 'baja' ? 2 : 6); U.uNCo.value = n;
    for (let i = 0; i < n; i++) { const o = L[i], q = o.vista.grupo.position; U.uCo.value[i].set(q.x, q.z, Math.sin(o.rumbo), Math.cos(o.rumbo)); U.uFr.value[i].set(no * (0.1 + 0.5 * (o.entrada?.freno || C.cuenta > 0 ? 1 : 0)), no * (o === c ? 0.75 + 1.9 * os : 0.9 + os)); }
    C.ef.haces(L.filter((o) => o !== c || !C.prim), (aj.imagen.calidad === 'baja' ? p.faros : no) < 0.5 ? 0 : (0.05 + 0.10 * (C.tor?.lluvia || 0) + 0.02 * os) * (1 - C.tunel * 0.5)); C.ef.destellos(C.todos.filter((o) => o !== c && o.faros && o.vista.grupo.visible && !(o.destruido > 0))); }
  // Farolas que resbalan por la carrocería: las del túnel o las de la calle
  { const L = dentro ? [7, 3.4, 6.9, 7 * C.tunel, p.luzTunel] : p.lamp || [40, 6, 8, 0, '#fff'], q = t.punto(c.s, c.d, P2); U.uViaO.value.set(g.x, q.y, g.z); U.uViaT.value.set(q.tx, q.tz, c.s, c.d); U.uLamp.value.set(L[0], L[1], L[2], L[3]); U.uLampCol.value.set(L[4]); }
  // Tormenta de arena por tramos
  let dens = p.niebla.dens; if (p.tormenta) { const q = c.s / t.largo, k = lim((q - p.tormenta.a) * 14, 0, 1) * lim((p.tormenta.b - q) * 14, 0, 1); dens += k * p.tormenta.dens; U.nCol.value.set(p.niebla.color).lerp(new THREE.Color(p.tormenta.color), k); U.nPar.value.w = mezcla(p.niebla.max, 0.985, k); } if (C.tor) { const n = nb * 0.8; gris.set(p.niebla.color); const g = (gris.r + gris.g + gris.b) / 3 * 0.8; gris.lerp(grisN.setRGB(g, g, g * 1.08), n); U.nCol.value.copy(gris).lerp(rayoCol, br * 0.35); U.nColSol.value.set(p.niebla.sol).lerp(gris, n); dens += nb * 0.0016; } if (os > 0) { U.nCol.value.lerp(grisN.set(osc.color), os * 0.94); U.nColSol.value.lerp(grisN, os * 0.94); dens += os * osc.dens; } U.nPar.value.x = dens * (1 - C.tunel * 0.6) * (C.intro?.niebla ?? 1);
  let esp = null; const via = p.espejo === 'via' || C.tor?.agua > 0.12; if (p.espejo === 'agua' && !via) { plano.n.set(0, 1, 0); plano.p.set(g.x, p.agua.nivel, g.z); plano.turno = C.vs.length < 2; esp = plano; } else if (via && C.tunel < 0.9) { const s = c.s + 10, q = t.punto(s, 0, P2), pe = t.enS(t.pend, s), pr = t.enS(t.per, s); plano.turno = p.espejo === 'agua' && C.vs.length < 2; plano.n.set(-pe * q.tx + pr * q.tz, 1, -pe * q.tz - pr * q.tx).normalize(); plano.p.set(q.x, q.y - t.altRampa(s, 0), q.z); esp = plano; }
  U.uEspVia.value = esp && via ? 1 : 0; if (C.eraVia !== via) { D.sinEspejo(); C.eraVia = via; }
  C.flash = Math.max(0, (C.flash || 0) - dt * 2.4); const es = C.estira = Math.max(0, (C.estira || 0) - dt * 1.6); const fov = cam.fov; if (es) { cam.fov += es * es * 14; cam.updateProjectionMatrix(); } /* solo para este dibujo: camara() parte del suyo */ const o = p.onda; onda.set(o[0], o[1], Math.max(c.usaNitro ? 1 : 0, es * es * 7)); D.post.uf.onda.value.copy(onda); D.post.uf.dest.value.set(1, 0.96, 0.9, C.flash * C.flash * 0.9);
  U.uInt.value = C.cabina?.grupo.visible ? 1 : 0; U.uViento.value = lim(c.vel / 45, 0, 1);
  { const enC = C.cabina?.grupo.visible, l = C.tor?.lluvia || 0; D.post.uf.gotas.value.set((enC ? Math.max(l * 1.1, C.moja) : C.prim ? Math.max(l * 0.55, C.moja) : 0) * (1 - C.tunel), enC ? 1 : 0, (C.limpia || 0) % 1, enC ? cam.near : 0); }
  C.desenf = aj.imagen.desenfoque && !C.intro ? lim((dt > 0 ? 1 / (dt * 60) : 1), 0.4, 1.6) * (0.75 + 0.45 * (C.empuje = mezcla(C.empuje || 0, c.usaNitro ? 1 : 0, Math.min(1, dt * 5)))) : 0; // con el nitro, el mundo se estira más
  // Foco: el ganador en su escena; dentro, el salpicadero queda suave; en carrera, solo lo muy lejano
  const dF = C.fin?.f ? cam.position.distanceTo(g) : 0; C.enfoca = dF ? [Math.max(0.3, dF - 3), dF + 4, 14, 0.016] : U.uInt.value ? [0.55, 90, 160, 0.006] : C.vista === 4 ? [1.1, 100, 160, 0.006] : C.vista === 0 ? [1.6, 85 - Math.min(35, c.vel * 0.4), 130, c.usaNitro ? 0.009 : 0.0045] : null;
  D.cuadro({ foco: C.enfoca, esc: C.esc, cam, fx: ritmo.ligero ? { ...aj.efectos, ...fxLigero } : TELE && C.vs.length > 1 ? { ...aj.efectos, resplandor: false } : aj.efectos, grado: p.grado, haz: p.haz && { f: p.haz[0] * (1 - nb * 0.85) * dia, luz: luces.sol, color: hazCol.set(p.sol.color).multiplyScalar(p.sol.fuerza), nubes: p.haz[1], dibujo: p.haz[2] || 0.0007, base: g.y, caida: p.haz[3] ?? 0.03 }, solDir: m.cielo.solDir, rayos: p.rayos * (1 - C.tunel) * dia, desenfoque: C.desenf, tiempo: C.T, espejo: esp, parte: C.v.i, vivo: C.vs.length > 1 ? null : { // el cubo de reflejos sigue a un solo coche
     p: v3.set(g.x, g.y + 1.1, g.z), ocultar: [c.vista.grupo, C.cabina?.grupo] }, ocultarEspejo: via ? C.ocultar : C.ocultar.filter((o) => !o.userData?.via), retro: C.vista === 1 && C.cabina && !C.fin ? camR : null, cabina: C.cabina?.grupo });
  cam.fov = fov;
}

const ajenos = (n) => { if (TELE && C.vs.length > 1) for (const v of C.vs) if (v.jug !== C.jug) v.jug.vista.detalle(n); }; // en la tele, los otros coches con mando se dibujan simples: son 17 llamadas menos por coche y vista
function pintaTodo(dt) { cada(() => { despeja(); ajenos(2); if (!C.fin) for (const c of C.lista) if (c.rotulo) c.rotulo.visible = c !== C.blanco && !(TELE && c === C.foco); /* el marcado ya lleva su nombre en la mira, y en la tele el propio taparía la vista */ if (C.vs.length > 1) C.ef.ojo(cam.position, C.t.enTunel(C.foco.s)); if (C.port) { const i = mundoEn(C.port, C.foco.s); if (i !== C.iM) vestir(i); C.portales.paso(C.intro?.s ?? C.foco.s, C.T, cam.position); } C.derrumbe?.paso(C.v.i, C.foco, C.T, cam.position, C.iM, dt); C.mundos[C.iM].paso(C.T, cam.position, C.intro?.alcance, C.intro?.s ?? C.foco.s, C.vista); sonido.mar(C.mundos[C.iM].grupo.userData.oido); pinta(dt); ajenos(0); }); if (C.port) { const i = mundoEn(C.port, C.foco.s); if (i !== C.iM) vestir(i); } /* la física y el sonido siguen con el mundo de la primera vista */ }

const QUIETO = { acel: 0, freno: 0, giro: 0 };
function carrera(dt) {
  const { t } = C, duo = C.vs.length > 1 || TELE; let alto = false;
  cada((v) => { const { jug, hud } = C, m = TELE && !C.fin ? tele.lee(v.i) : null, k = C.ent = C.enMenu || TELE && !m ? QUIETO : m || controles.leer(v.i); if (TELE) jug.auto = !m; // sin su mando, el coche sigue solo
  if (C.intro?.t > 0.4 && (TELE ? Object.values(m || QUIETO).some(Boolean) : padPulsa())) finIntro(); // cualquier botón de un mando salta el vuelo de entrada
  if (k.pausa && C.fin?.f) C.fin.t = DURA; else if (k.pausa && !C.fin) alto = true; if (k.camara || k.camaraAtras) { C.vista = (k.camara ? SIGUE : ANTES)[C.vista]; if (duo && C.vista === 1) C.vista = 4; if (!duo) aj.imagen.vista = C.vista; hud.aviso(...VISTAS[C.vista]); if (!QA && !duo) guardado.poner(perfil); C.camIni = false; D.post.cortar(); } if (k.volver && jug.destruido <= 0 && C.cuenta <= 0) { colocar2(jug, 6); D.post.cortar(); C.camIni = false; }
  // Atascado: pide moverse y no se mueve (muro, tráfico encima…) → de vuelta al centro sin tener que pulsar nada
  C.quieto = C.cuenta <= 0 && !C.fin && !jug.llego && !C.auto && Math.max(k.acel, k.freno) > 0.5 && Math.hypot(jug.vx, jug.vz) < 1.5 && jug.aturdido <= 0 && jug.destruido <= 0 ? (C.quieto || 0) + dt : 0;
  if (C.quieto > 1.3) { C.quieto = 0; colocar2(jug, 6); D.post.cortar(); C.camIni = false; hud.aviso('DE VUELTA A LA PISTA', ''); }
  });
  if (alto) { ponerPausa(true); return; }
  if (C.espera && (C.red.aviso -= dt) < 0) { C.red.aviso = 2; C.hud.aviso('PREPARADOS', 'Esperando a que carguen todos'); }
  if (C.red && !C.espera && !C.voló) { C.voló = true; const d = (C.red.t0 - performance.now()) / 1000 - 0.2; if (!REDUCIDO.matches && d > 2) empiezaIntro(d); } // por wifi, todos a la vez y dentro de la cuenta atrás: la salida no se retrasa
  if (C.intro) { const i = C.intro; i.t = C.red ? i.dur + 0.2 - (C.red.t0 - performance.now()) / 1000 : i.t + dt; if (i.t >= i.dur) finIntro(); else C.ent = QUIETO; }
  if (C.cuenta > 0 && !C.espera && (!C.intro || C.red)) { C.cuenta = C.red ? (C.red.t0 - performance.now()) / 1000 : C.cuenta - dt; const n = Math.ceil(C.cuenta); if (n !== C.ultCuenta && n <= 3) { cada(() => C.hud.cuenta(n > 0 ? String(n) : 'YA')); sonido.efecto(n > 0 ? 'cuenta' : 'salida', 1); C.ultCuenta = n; } if (n <= 0 && C.cfg.modo === 'prueba') gastaPrueba(); }
  if (duo && !C.fin && C.T - Math.min(...C.vs.map((v) => v.jug.llego || Infinity)) > ESPERA) finDuelo();
  C.acum += Math.min(dt, 0.1); while (C.acum >= DT) { paso(DT); C.acum -= DT; } if (C.red) emite(dt); const a = C.acum / DT;
  if (C.port) ponerMundo(mundoEn(C.port, C.foco.s), true); else if (C.mundos.length > 1) ponerMundo(Math.abs(C.foco.vuelta + (C.foco.s > t.tunel.medio ? 1 : 0)) % 2);
  oscurece(); farosSolos();
  const flojo = aj.imagen.calidad === 'baja', varias = TELE && C.vs.length > 1, dc = flojo && C.vs.length < 2 && C.vista !== 1 && C.vista !== 5 && cam.getWorldDirection(v3); for (const c of C.todos) { const le = Math.min(...C.vs.map((v) => Math.hypot(c.x - v.cam.position.x, c.z - v.cam.position.z))), lej = le > 420 || !!C.fin?.f && c !== C.foco || desde(c) >= PAUSA_FINAL && eliminado(c) /* los restos se retiran: no chocan con nadie */ || dc && !c.mando && le > 34 && (c.x - cam.position.x) * dc.x + (c.z - cam.position.z) * dc.z < 0; /* a la espalda no se dibuja */ c.cerca = le < 28 && (!!c.mando || aj.imagen.calidad !== 'baja') && !varias; /* en calidad baja, el detalle de ruedas y matrícula solo en el tuyo */ c.lejos = !c.mando && le > (varias ? 9 : flojo ? 26 : 130) && (flojo ? 2 : 1); c.vista.grupo.visible = c.visto = !lej; if (!lej || c.mando) c.vista.paso(c, t, a, dt); }
  cada((v) => { const { jug, ent: k } = C;
  { const u = C.fin?.f || desde(jug) >= PAUSA_FINAL ? C.foco : jug, quieto = C.fin?.menu, e = u.entrada, atras = u.vel < -0.5, para = quieto || u.aturdido > 0 || u.destruido > 0, tipo = motores.find((m) => m.id === jug.stats.motor) || motores[0], q = C.caja ||= crearCaja(tipo, jug.stats.marchas); // al terminar se oye el coche del festejo, ganes o no, y en los resultados, al ralentí
    q.paso({ vel: quieto ? 0 : u.vel, velMax: u.stats.velMax, acel: para ? 0 : C.cuenta > 0 ? k.acel : atras ? e.freno : e.acel, freno: atras ? 0 : e.freno, aire: u.enAire, salida: C.cuenta > 0 }, Math.min(dt, 0.1)); sonido.motor(q, tipo, quieto ? 0 : Math.abs(u.vel), !C.intro && t.enTunel(u.s), [0, v.i * 2 - 1, v.i - 0.99][C.vs.length - 1]); } // con tres, el de en medio va casi en el centro: el 0 justo es el de una sola vista y calla a los de los lados
  if (!C.fin) { C.res.velMax = Math.max(C.res.velMax, jug.vel * 3.6); C.res.lluvia = Math.max(C.res.lluvia, C.tor?.lluvia || 0); }
  });
  tiempoTormenta(C.espera ? 0 : dt); sucesos(dt); cada(() => camara(dt, a)); pasoSombra(dt); const objs = []; for (const p of C.combate.proyectiles) objs.push({ k: 'p' + p.id, o: p }); for (const p of C.combate.trampas) objs.push({ k: 't' + p.id, o: p, trampa: 1 }); for (const p of C.peligros.rocas) objs.push({ k: 'r' + p.s, o: p, roca: 1 }); for (const p of C.peligros.chorros) objs.push({ k: 'g' + p.s, o: p, chorro: 1 }); C.ef.objetos(objs, t, dt, C.T);
  C.gigV?.paso(C.cuenta > 0 ? 0 : reloj(), dt); C.ef.paso(dt, cam.position, !C.intro && t.enTunel(C.foco.s));
  const ord = orden(); nHud++; // en la tele se dibuja un marcador por fotograma, por turnos
  cada((v) => { const { jug, hud } = C; if (varias && nHud % C.vs.length !== v.i) return; if (hud.actualizar({ cabina: !!C.cabina?.grupo.visible, vuelta: lim(jug.vuelta + 1, 1, C.cfg.vueltas), vueltas: C.cfg.vueltas, tiempo: C.tVuelta, mejor: C.mejor ?? perfil.records[C.def.id]?.vuelta, puesto: C.fin?.puesto || ord.indexOf(jug) + 1, total: C.lista.length, kmh: Math.abs(jug.vel) * 3.6, kmhMax: 330, marcha: jug.vel < -0.5 ? 'R' : C.caja.marcha, rpm: C.caja.rpm, nitro: jug.nitro / jug.stats.nitroMax, vida: jug.vida / jug.stats.vidaMax, puntos: C.puntos.puntos, multiplicador: C.puntos.multiplicador, cadena: C.puntos.cadena, puntosTotal: C.puntos.total, huecos: jug.huecos, arsenal: jug.arsenal, vidas: jug.vidas, viendo: eliminado(jug) && C.foco !== jug ? C.foco.nombre : '', contramano: jug.contramano && !C.fin, orden: ord, jugador: jug, coches: [...C.lista.filter((c) => c !== jug && !eliminado(c)), ...(C.jefe?.fase === 'dentro' ? [C.jefe.c] : [])] }, varias ? dt * C.vs.length : dt) && !eliminado(jug)) sonido.efecto('listo'); if (C.jefe?.fase === 'dentro') hud.jefe(C.jefe.def.nombre, C.jefe.c.vida / C.jefe.c.stats.vidaMax, furioso(C.jefe.c)); });
  if (TELE && !C.fin) tele.emite(dt, () => C.vs.map(({ jug: j }) => [ord.indexOf(j) + 1, C.lista.length, r2(Math.max(0, j.vida) / j.stats.vidaMax), r2(j.nitro / j.stats.nitroMax), GA.HUECOS.map((h) => { const a = j.huecos[h]; return a ? [a.arma, a.municion, a.municion > 0 ? 1 : r2(1 - a.espera / a.recarga)] : ['', 0, 0]; }), j.vidas]));
  cada(() => { pasoMira(dt); pasoEspectador(); }); pintaFuera(); padFuera(); pintaTodo(dt); if (C.fin && (C.fin.t += dt) > (C.fin.f ? DURA : 3.4) && !C.fin.menu) { C.fin.menu = true; C.hud.mostrar(false); controles.tactil(false); if (TELE) tele.fin(menuFin.tabla); else menu.abrir('resultado', menuFin); }
}
let nHud = 0; const r2 = (v) => Math.round(v * 100) / 100;
// La prueba se gasta al salir: si la carga falla o se sale antes, no cuenta
function gastaPrueba() { const r = GA.gastarPrueba(perfil, C.cfg.coche, datos); if (!r.ok || r.perfil === perfil) return; perfil = r.perfil; if (!QA) guardado.poner(perfil); }
function ponerPausa(b) { if (b && C?.fin) return; /* ya anotada: ni pausa ni «Reiniciar» */
  if (C.red) { C.enMenu = b; if (b) menu.abrir('pausa', { perfil, wifi: true }); else menu.cerrar(); controles.tactil(!b && !eliminado(C.jug)); return; } // los demás siguen corriendo
  if (TELE) { pausa = b; sonido.silencio(b); ultimo = performance.now(); tele.pausada(b); return; }
  pausa = b; sonido.silencio(b); if (b) { controles.tactil(false); menu.abrir('pausa', { perfil, duo: C.vs.length > 1, prueba: C.cfg.modo === 'prueba' ? C.cfg.coche : null, salido: C.cuenta <= 0 }); } else { menu.cerrar(); controles.tactil(C.vs.length < 2 && !eliminado(C.jug)); ultimo = performance.now(); } }

let nMenu = 0, ritmoMenu = crearRitmo();
$('lienzo').addEventListener('webglcontextlost', () => { pausa = true; sonido.silencio(true); }); // el aviso lo pone index.html
const portada = crearPortada(D);
function vitrina(dt) {
  if (menu.viva) { portada.paso(dt, aj.imagen.suavizar); return; }
  const lig = ritmoMenu.ligero;
  escaparate.paso(dt, cam, { aparta: ['garaje', 'jefe'].includes(menu.pantalla) ? 1 : 0, aj: aj.imagen, fx: lig ? { ...aj.efectos, ...fxLigero } : aj.efectos, suave: aj.imagen.suavizar, rayos: aj.efectos.tormenta, foto: `fotos/${menu.pista}.jpg`, trueno: (d) => sonido.efecto(d < 600 ? 'trueno' : 'truenoLejos', 0.4), corte: (g) => menu.plano(g.cartel, !g.i && g.vuelta > 0) });
}

const version = crearVersion(() => !TELE && estado === 'menu' && menu.pantalla !== 'sala', () => menu.repinta());
const menu = crearMenu($('menu'), { datos, perfil, version, estrella: { nombre: veloz.nombre, kmh: Math.round(veloz.stats.velMax * 3.6) },
  // Instalar: solo en una web segura, fuera de un marco y si no está ya instalada. false: el navegador no lo ofrece y el menú explica los pasos
  instalable: () => isSecureContext && window.top === window && /^https?:$/.test(location.protocol) && location.hostname !== 'umbral.invalid' && !navigator.standalone && !matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches,
  async instalar() { const p = window.instalacion; if (!p) return false; window.instalacion = null; p.prompt(); await p.userChoice; return true; },
  alGuardar(p) { perfil = p; Object.assign(aj, p.ajustes); if (!QA) guardado.poner({ ...p, ajustes: aj }); }, alCorrer: (c) => correr(c).catch(fallo),
  alAjustes(n) { for (const k in n) Object.assign(aj[k], n[k]); perfil.ajustes = aj; C?.restos.ver(aj.efectos.destrozos); if (C && C.vs.length < 2 && C.vista !== aj.imagen.vista) { C.vista = aj.imagen.vista; C.camIni = false; } sonido.ajustar(aj); giro.pon(aj.controles.horizontal); controles.acomodar(); ritmo = crearRitmo(); talla(); if (!QA) guardado.poner(perfil); },
  alColocar: (al) => controles.editar(al),
  giro, vestido: () => vestido, portada: () => portada.lista, alVitrina, alTrailer: () => escaparate.corta(), alGirar: (d) => escaparate.empuja(d), alReanudar: () => ponerPausa(false), alReiniciar: (cambia) => { sonido.silencio(false); correr({ ...ultimaCfg, ...cambia, directo: true }).catch(fallo); }, alSalir: salirCarrera,
  sala: red && { tele: () => { location.href = aqui((q) => q.set('tele', '')); }, invita, invitacion, abre: () => red.abre(), cierra: () => { voz.pon(false); red.cierra(); }, habla: () => hablar(), deja: () => { voz.pon(false); red.deja(); }, ficha: (nombre, coche) => { red.ficha = { nombre, coche }; }, presenta: () => red.manda({ t: 'soy', ...red.ficha }), entra: (t, c) => red.entra(t, c), empieza: (cfg) => red.manda({ t: 'correr', cfg: { ...cfg, semilla: Math.floor(Math.random() * 1e6) } }) } });
const tele = TELE ? crearTele($('tele'), { datos, servidor: SERVIDOR, paradas: PARADAS, pausa: ponerPausa,
  correr: async (cfg) => { sonido.silencio(false); try { await correr(cfg); tele.empieza(); return true; } catch (e) { console.error(e); terminar(); estado = 'menu'; carga(1, ''); return false; } },
  sala() { sonido.silencio(false); terminar(); estado = 'menu'; pausa = false; } }) : null; if (TELE) document.body.classList.add('en-tele');
function fallo(e) { console.error(e); const juntos = ultimaCfg?.modo === 'wifi'; if (juntos) red.manda({ t: 'fuera' }); terminar(); estado = 'menu'; carga(1, ''); menu.abrir(juntos ? 'sala' : 'inicio', { perfil }); }

addEventListener('resize', talla); talla();
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (estado === 'carrera' && C?.intro?.t > 0.4) finIntro(); });
addEventListener('pointerdown', () => { if (estado === 'carrera' && C?.fin?.f && C.fin.t > 1.2) C.fin.t = DURA; }); // tocar la pantalla salta la escena
document.addEventListener('visibilitychange', () => {
  if (C?.red) { const m = { v: document.hidden, de: red.yo }; m.v ? C.red.dormidos.add(m.de) : C.red.dormidos.delete(m.de); repartir(); red.manda({ t: 'duerme', v: m.v }); return; }
  if (document.hidden && estado === 'carrera' && !pausa && !C.fin && !QA) ponerPausa(true); });
let ultimo = performance.now(), eraE = estado;
function bucle(ahora) {
  requestAnimationFrame(bucle); const dt = Math.max(0, Math.min(0.1, (ahora - ultimo) / 1000)); /* el primer aviso llega con la hora de antes de cargar: un dt negativo dejaba luces en NaN y el garaje en blanco y negro */ ultimo = ahora; if (api.congelado) return; if (eraE !== estado) { eraE = estado; talla(); } const t0 = performance.now();
  if (estado === 'carrera') { if (!pausa) { carrera(dt); if (C && ritmo.paso(dt)) talla(); } else pintaTodo(0); } else if (estado === 'menu' && !TELE && (nMenu++ < 30 || !menu.tapado)) { vitrina(dt); if (ritmoMenu.paso(dt)) talla(); } /* tras la foto del mapa no se ve: se ahorra */ api.ms.push(performance.now() - t0, dt * 1000); if (api.ms.length > 1200) api.ms.splice(0, 600);
}
const api = { tele, escaparate, portada, vitrina, hay, red, voz, get perfil() { return perfil; }, ponPerfil(p) { perfil = p; }, datos, copa: { empezarCopa, carreraDeCopa }, get C() { return C; }, get ritmo() { return ritmo; }, get estado() { return estado; }, D, get cam() { return cam; }, aj, menu, correr, ms: [], congelado: false, avanza(dt) { carrera(dt); }, pinta: () => pintaTodo(0), U, THREE }; if (QA) window.__umbral = api;
carga(1, '');
if (Q.get('pista')) { await correr({ pista: Q.get('pista'), vueltas: +(Q.get('vueltas') || 2), rivales: +(Q.get('rivales') || 5), dificultad: Q.get('dif') || 'normal', cruce: Q.get('cruce') !== '0', jefe: Q.has('jefe') }).catch(fallo); if (C && Q.has('auto')) C.auto = true; } else if (TELE) tele.abre(); else { menu.abrir(Q.has('wifi') || invita ? 'salas' : 'inicio', { perfil }); }
requestAnimationFrame(bucle);
const cansada = (e) => console.warn('Se reintentará al correr:', e.message), quieto = async () => { while (estado !== 'menu') await new Promise((r) => setTimeout(r, 500)); };
if (!TELE) await portada.carga().then(() => menu.avisaPortada(), cansada); if (!ensayado && !TELE) { ensayo($('hud')); setTimeout(() => { if (ensayado) return; ensayado = true; $('hud').hidden = true; }, 2500); } await texturas().then(() => { vestido = true; }, cansada); await quieto(); if (!TELE) await escaparate.prepara(cam); await cargarModelos(DE_CARRERA);
// Los demás vehículos llegan de uno en uno y solo con el menú abierto: prepararlos en plena carrera daría tirones
for (const c of coches) { await quieto(); await cargarModelos([c.modelo]); }
dispatchEvent(new Event('completo')); // ya se puede guardar la copia sin conexión sin quitarle red al juego
