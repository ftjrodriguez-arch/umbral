// armas.js — Combate: disparos, proyectiles, trampas y daño. Lógica pura en coordenadas de pista.
// paso() es quien descuenta coche.aturdido, resbala, escudo y destruido (la física solo los lee).
import { lim } from './util.js';
import { HUECOS } from './garaje.js';
import { quitaVida } from './vidas.js';

// Tramo de daño de la carrocería (0 entera, 1, 2…): cuántos cortes de blindaje ha bajado. Sale solo de la vida, así vale igual por wifi
export const tramoDano = (vida, max, cortes) => cortes.reduce((n, k) => n + (vida <= max * k), 0);

export const ATURDE_MAX = 1.2, INMUNE = 1.5, DESTRUIDO = 2, ESCUDO_REAPARECE = 2;
const medioLargo = (c) => ((c.medidas || c.stats)?.largo || 4.44) / 2 + 0.2, medioAncho = (c) => ((c.medidas || c.stats)?.ancho || 2) / 2 + 0.1; // para el contacto

// Valores del arma en un nivel: la base más los cambios de cada nivel alcanzado
export function armaEnNivel(def, nivel = 1) {
  const a = { ...def };
  for (let i = 0; i < nivel && i < def.niveles.length; i++) Object.assign(a, def.niveles[i].cambios);
  return a;
}

// Lo que va en coche.huecos, a partir de { frontal: armaId|null, … } y { armaId: nivel }
export function crearHuecos(montadas, niveles, armas) {
  const o = {};
  for (const h of HUECOS) {
    const def = armas.find((a) => a.id === montadas?.[h]);
    if (!def) { o[h] = null; continue; }
    const nivel = niveles?.[def.id] || 1, a = armaEnNivel(def, nivel);
    o[h] = { arma: def.id, nombre: def.nombre, nivel, municion: a.municion, max: a.municion, recarga: a.recarga, espera: 0 };
  }
  return o;
}

// Todas las armas que tienes, listas para disparar. Las que van montadas son las mismas fichas que `huecos`: munición y recarga no se cuentan dos veces.
// Las sueltas tardan más en recargar: por eso importa cuáles montas
export const SUELTA = 2;
export function crearArsenal(huecos, niveles, armas) {
  const o = {};
  for (const h of HUECOS) for (const a of armas) if (a.hueco === h && niveles?.[a.id] && (!a.torreta || huecos[h]?.arma === a.id)) { if (huecos[h]?.arma === a.id) { o[a.id] = huecos[h]; continue; } const f = o[a.id] = crearHuecos({ [h]: a.id }, niveles, armas)[h]; f.recarga *= SUELTA; f.suelta = SUELTA; }
  return o;
}

// Sentido de la marcha: 1 con la carrera, −1 en contra (el jefe y parte del tráfico). Metros de c a o, positivos si lo tiene delante; y velocidad de o vista por quien va en el sentido k
export const hacia = (c) => c.sentido || 1;
const enVia = (o, k) => o.vel * hacia(o) * k;

// A quién apunta la mira: al rival de delante más a mano. Con uno ya marcado hace falta otro bastante mejor para cambiar: si no, bailaría entre dos
export const MARCA = 0.3, ALCANCE_MIRA = 170, DE_CARA = 1.9, URGE = 100; // a quien viene de frente se le ve de más lejos y va antes que los demás: dura unos segundos
export function buscarBlanco(c, coches, T, previo, elegido) {
  let mejor = null, mp = Infinity;
  for (const o of coches) {
    if (o === c || o.trafico || o.destruido > 0) continue;
    const l = Math.abs(o.d - c.d), v = T.dif(o.s, c.s), q = hacia(o) === hacia(c) ? v : v / DE_CARA; if (v < 3 || q > ALCANCE_MIRA) continue;
    const p = o.id === elegido ? -Infinity : q + l * 4 - (hacia(o) === hacia(c) ? 0 : URGE) - (o.id === previo ? 30 : 0); if (p < mp) { mp = p; mejor = o; }
  }
  return mejor;
}

// Fijar para los misiles tierra-aire: hay que tener al mismo rival en la mira `seg` segundos. q: { id, t }; devuelve de 0 a 1
export function fijar(q, id, dt, seg) { if (q.id !== id) { q.id = id; q.t = 0; } else if (id != null) q.t = Math.min(seg, q.t + dt); return id != null ? q.t / seg : 0; }
export const TECHO_TUNEL = 5; // metros: dentro del túnel no suben más

export function crearCombate({ armas, trazado, azar }) {
  const T = trazado, proyectiles = [], trampas = [], eventos = [], inmune = new Map(), P = {};
  let t = 0, serie = 0;

  const ev = (tipo, arma, de, a, p, p2) => eventos.push({ tipo, arma, de, a, x: p.x, y: p.y, z: p.z, x2: p2?.x ?? p.x, y2: p2?.y ?? p.y, z2: p2?.z ?? p.z });
  const enPista = (s, d, h) => { T.punto(s, d, P); return { x: P.x, y: P.y + h, z: P.z }; };
  const vivo = (c) => !(c.destruido > 0), falta = (c, o) => T.dif(o.s, c.s) * hacia(c);

  function empujar(c, frena, lado) {
    const k = 1 / (c.stats?.masa || 1.4), f = 1 - lim(frena * k, 0, 0.6);
    c.vx *= f; c.vz *= f;
    if (lado) { T.punto(c.s, c.d, P); c.vx += -P.tz * lado * k; c.vz += P.tx * lado * k; }
  }
  function aturdir(c, seg) {
    if (!seg || c.jefe || t < (inmune.get(c.id) || 0)) return;
    c.aturdido = Math.min(seg, ATURDE_MAX); inmune.set(c.id, t + c.aturdido + INMUNE);
  }
  // Por wifi cada golpe lo decide un solo teléfono, y los demás lo saben por un mensaje (k: quién dispara, w: arma; «a» y «de» son del servidor) (`avisa` → principal.js → `recibe` o `pisada`):
  // en balas, riel, fuego, misiles y pulso, el de quien dispara, que es quien ve si acierta; en minas y aceite, el de quien las pisa.
  const avisa = (m) => eventos.push({ tipo: 'red', m });
  // Único camino por el que un arma afecta a un coche. Devuelve false si el escudo lo paró.
  // El daño que de verdad quita se apunta en `autor.danoHecho`: es lo que puntúa (puntos.js).
  function golpear(c, a, autor, { dano = a.dano, frena = 0, lado = 0, aturde = a.aturde, firme = false } = {}) { // firme: ya decidido (trampa, o aviso de quien disparó)
    const de = autor.id; if (!firme && autor.ajeno && !c.ajeno && !c.trafico) return true; // disparo de otro teléfono: aquí solo se ve pasar, y si acierta lo dirá él
    if (a.torreta && !autor.jugador) dano *= 0.5; // en manos de los rivales, a la mitad: seis seguidos decidían la carrera
    if (autor.jefe) dano *= autor.jefe.dano ?? 1; // los primeros jefes pegan más flojo
    if ((c.jefe || c.gigante) && !autor.jugador) dano *= 0.25; // el jefe es cosa del jugador: que no lo tumben los rivales
    if (c.escudo > 0) { ev('bloqueado', a.id, de, c.id, c); return false; }
    ev('impacto', a.id, de, c.id, c);
    if (c.ajeno) { if (!c.trafico && autor !== c) autor.danoHecho = (autor.danoHecho || 0) + Math.min(dano, c.vida); if (!firme && !autor.ajeno && !c.trafico) avisa({ t: 'dano', c: c.id, k: de, w: a.id, n: a.nivel, f: frena, l: lado }); return true; }
    empujar(c, frena, lado);
    if (c.trafico) return true;
    if (c.gigante && !autor.ajeno) avisa({ t: 'gi', i: c.i, v: dano }); // los demás teléfonos le quitan lo mismo
    aturdir(c, aturde);
    if (autor !== c) autor.danoHecho = (autor.danoHecho || 0) + Math.min(dano, c.vida);
    c.vida -= dano;
    if (c.vida <= 0) destruir(c, a.id, de);
    return true;
  }
  // Sin blindaje: fuera de la carrera DESTRUIDO segundos. También lo llaman los golpes (principal.js), con arma 'choque'
  function destruir(c, arma, de) {
    if (!vivo(c)) return;
    c.vida = 0; c.destruido = DESTRUIDO; c.vx = c.vz = 0; c.aturdido = c.resbala = 0; quitaVida(c); ev('destruido', arma, de, c.id, c);
    if (c.vidas !== undefined) eventos.at(-1).vidas = c.vidas; // los demás teléfonos la copian (vidas.js)
  }

  // El tiro recto del rayo no atraviesa muros: se corta donde la línea sale de la calzada
  function hayLinea(a, x, z) {
    const n = Math.ceil(Math.hypot(x - a.x, z - a.z) / 4);
    let s = a.s;
    for (let i = 1; i <= n; i++) {
      const c = T.cercano(a.x + (x - a.x) * i / n, a.z + (z - a.z) * i / n, s);
      s = c.s;
      if (Math.abs(c.d) > T.borde) return false;
    }
    return true;
  }
  function delante(coche, coches, alcance, ancho) {
    let mejor = null, md = alcance;
    for (const c of coches) {
      if (c === coche || !vivo(c)) continue;
      const q = falta(coche, c);
      if (q > 0 && q < md && Math.abs(c.d - coche.d) <= ancho) { md = q; mejor = c; }
    }
    return mejor;
  }

  const DISPARO = {
    bala(c, a, coches, blanco) {
      proyectiles.push({ id: ++serie, arma: a.id, def: a, de: c.id, autor: c, sentido: hacia(c), s: T.vuelta(c.s + 2.5 * hacia(c)), d: c.d, h: 0.8, vs: Math.max(c.vel, 0) + a.velocidad, vd: 0, vida: a.alcance / a.velocidad, objetivo: blanco?.id });
    },
    rayo(c, a, coches, blanco) {
      const o = blanco && falta(c, blanco) <= a.alcance ? blanco : delante(c, coches, a.alcance, a.ancho);
      const ini = { x: c.x, y: c.y + 1, z: c.z };
      if (o && hayLinea(c, o.x, o.z)) { ev('rayo', a.id, c.id, o.id, ini, { x: o.x, y: o.y + 0.8, z: o.z }); golpear(o, a, c, { frena: 0.3 }); return; }
      let q = 8; const k = hacia(c);
      for (; q < a.alcance; q += 6) { T.punto(c.s + q * k, c.d, P); if (!hayLinea(c, P.x, P.z)) break; }
      ev('rayo', a.id, c.id, null, ini, enPista(c.s + q * k, c.d, 0.8));
    },
    llama(c, a, coches) {
      ev('llama', a.id, c.id, null, c, enPista(c.s + a.alcance * hacia(c), c.d, 0.8));
      for (const o of coches) {
        if (o === c || !vivo(o)) continue;
        const q = falta(c, o);
        if (q > 0 && q <= a.alcance && Math.abs(o.d - c.d) <= 1 + (a.ancho - 1) * q / a.alcance) golpear(o, a, c, { frena: 0.01 });
      }
    },
    guiado(c, a, coches, blanco) {
      let objetivo = blanco?.id ?? null, md = a.alcance;
      if (!blanco) for (const o of coches) {
        if (o === c || !vivo(o) || o.trafico) continue;
        const q = falta(c, o);
        if (q > 0 && q < md) { md = q; objetivo = o.id; }
      }
      const n = a.cantidad || 1;
      for (let i = 0; i < n; i++) {
        const abre = n > 1 ? (i / (n - 1) - 0.5) * 2 : 0;
        proyectiles.push({ id: ++serie, arma: a.id, def: a, de: c.id, autor: c, sentido: hacia(c), s: T.vuelta(c.s + 2.5 * hacia(c)), d: c.d, h: 1.3, vs: Math.max(c.vel, 30) + a.velocidad + (n > 1 ? azar() * 6 : 0),
          vd: abre * 9, vh: 0, vida: 5, objetivo, desvio: abre * 0.9, fino: !!c.jugador && objetivo != null });
      }
    },
    pulso(c, a, coches) {
      ev('pulso', a.id, c.id, null, c);
      for (const o of coches) if (o !== c && vivo(o) && Math.hypot(o.x - c.x, o.z - c.z) <= a.alcance) golpear(o, a, c, { frena: 0.35, lado: o.d >= c.d ? 4 : -4 });
    },
    escudo(c, a) { c.escudo = Math.max(c.escudo || 0, a.duracion); c.resbala = 0; ev('escudo', a.id, c.id, c.id, c); },
    mina(c, a, coches, blanco, clave) { poner(c, a, clave); },
    mancha(c, a, coches, blanco, clave) { poner(c, a, clave); }
  };
  function poner(c, a, clave = `${c.id}:${serie}`) {
    trampas.push({ id: ++serie, clave, arma: a.id, def: a, de: c.id, autor: c, s: T.vuelta(c.s - 4.5 * hacia(c)), d: lim(c.d, -T.medio, T.medio), vida: a.duracion, edad: 0, pisada: new Set() });
  }

  // cual: hueco o arma del arsenal. blanco: el coche marcado por la mira; balas, riel, misiles y cohetes van a por él. clave: el nombre que le puso a su trampa el teléfono que la soltó; cada uno la ve caer detrás del coche tal como lo ve
  function disparar(coche, cual, coches, blanco, clave) {
    const h = coche.huecos?.[cual] || coche.arsenal?.[cual];
    if (!h || !vivo(coche) || coche.aturdido > 0 || h.espera > 0 || h.municion <= 0) return false;
    const def = armas.find((x) => x.id === h.arma);
    if (!def || def.fija && coche.jugador && !coche.ajeno && !(blanco && vivo(blanco))) return false; // sin fijar a nadie no salen, ni se gastan
    const a = { ...armaEnNivel(def, h.nivel), nivel: h.nivel };
    h.municion--;
    h.espera = h.municion > 0 ? a.cadencia : a.recarga * (h.suelta || 1);
    ev('disparo', a.id, coche.id, null, coche);
    DISPARO[a.tipo](coche, a, coches, blanco && vivo(blanco) ? blanco : null, clave);
    return true;
  }

  function paso(dt, coches) {
    t += dt;
    for (const c of coches) {
      if (c.aturdido > 0) c.aturdido = Math.max(0, c.aturdido - dt);
      if (c.resbala > 0) c.resbala = Math.max(0, c.resbala - dt);
      if (c.escudo > 0) c.escudo = Math.max(0, c.escudo - dt);
      if (c.destruido > 0) {
        c.destruido -= dt;
        if (c.destruido <= 0) { c.destruido = 0; c.vida = c.stats.vidaMax; c.escudo = ESCUDO_REAPARECE; }
      }
      if (!c.huecos) continue;
      for (const h of Object.values(c.arsenal || c.huecos)) {
        if (!h || !(h.espera > 0)) continue;
        h.espera = Math.max(0, h.espera - dt);
        if (h.espera === 0 && h.municion <= 0) h.municion = h.max;
      }
    }

    for (let i = proyectiles.length - 1; i >= 0; i--) {
      const p = proyectiles[i], a = p.def;
      p.vida -= dt;
      let o = null, corre = p.vs;
      if (a.tipo === 'bala' && p.objetivo != null) { const b = coches.find((c) => c.id === p.objetivo); if (b && falta(p, b) > 0) { p.vd = lim((b.d - p.d) * 9, -20, 20); if (b.gigante) p.h += lim(b.h + 1.5 - p.h, -40 * dt, 40 * dt); } /* al puño, esté donde esté */ }
      if (a.tipo === 'guiado') {
        if (p.objetivo != null) for (const c of coches) if (c.id === p.objetivo) { o = c; break; }
        // primero se abre en abanico y luego gira hacia el objetivo con velocidad lateral limitada
        // el de quien juega calcula lo que le queda para llegar y gira lo que haga falta: de cerca no se pasa de largo. Y salta por encima del tráfico
        const lado = o ? o.d + p.desvio - p.d : 0, q = o ? falta(p, o) : 0, cerca = p.fino && q > 0 && (a.cantidad < 2 || p.vida < 4.85) ? 1.6 * Math.max(p.vs - enVia(o, p.sentido), 10) / Math.max(q, 1) : 0, giro = Math.max(a.giro, Math.min(45, Math.abs(lado) * cerca)), tira = cerca ? 260 : 40;
        p.vd += lim(lim(lado * Math.max(5, cerca), -giro, giro) - p.vd, -tira * dt, tira * dt);
        if (p.fino && q > 0) corre = Math.min(corre, Math.max(0, enVia(o, p.sentido) + q / Math.max(Math.abs(lado) / 28, 0.01))); // si aún está de lado, espera a ponerse en línea
        if (p.fino) { let alto = o?.gigante ? o.h + 1.5 : 1.3; for (const c of coches) if (c.trafico && Math.abs(c.d - p.d) < 2.5) { const k = falta(p, c); if (k > -6 && k < 22) alto = Math.max(alto, (c.stats.masa > 2 ? 3.2 : 1.6) + 1); } p.h += lim(alto - p.h, -5 * dt, 14 * dt); }
      }
      if (a.sube) { // tierra-aire: sube a plomo, pasa por encima de todos y cae sobre el suyo; si llega antes de haber bajado, espera encima
        if (!o || !vivo(o)) p.vida = Math.min(p.vida, 0.5); const q = o ? falta(p, o) : 0, techo = T.enTunel(p.s) || T.enTunel(p.s + 30 * p.sentido) ? TECHO_TUNEL : a.sube, quiere = 5 - p.vida < 0.45 ? techo : lim(q * 0.5, o?.gigante ? Math.min(o.h + 1.5, techo) : 0.9, techo), h = p.h; p.h += lim(quiere - p.h, -42 * dt, 34 * dt); p.vh = (p.h - h) / dt;
        if (o && q > -30) corre = Math.min(corre, Math.max(0, enVia(o, p.sentido) + q / (q > 0 ? Math.max((p.h - 1.2) / 40, 0.01) : 0.2))); // si se pasa (con retraso de red el suyo salta atrás), frena y lo espera
      }
      const antes = p.s, avance = corre * dt;
      p.s = T.vuelta(p.s + avance * p.sentido);
      p.d = lim(p.d + p.vd * dt, -T.medio, T.medio); // nunca cruza el muro
      let dado = null;
      for (const c of coches) {
        if (c.id === p.de || !vivo(c) || p.fino && c.trafico || a.sube && (c.id !== p.objetivo || p.h > 3 + (c.gigante ? c.h : 0))) continue;
        const q = T.dif(c.s, antes) * p.sentido; // barrido: no se salta coches aunque vaya muy rápido
        if (q >= -medioLargo(c) && q <= avance + medioLargo(c) && Math.abs(c.d - p.d) <= medioAncho(c) + (a.tipo === 'guiado' ? 0.4 : 0.1)) { dado = c; break; }
      }
      if (dado) {
        if (a.tipo === 'guiado') { ev('explosion', a.id, p.de, dado.id, enPista(p.s, p.d, p.h)); golpear(dado, a, p.autor, { frena: a.cantidad > 1 ? 0.08 : 0.4, lado: (p.vd >= 0 ? 1 : -1) * (a.cantidad > 1 ? 1 : 5) }); }
        else golpear(dado, a, p.autor, { frena: 0.02 });
        proyectiles.splice(i, 1);
      } else if (p.vida <= 0) {
        if (a.tipo === 'guiado') ev('explosion', a.id, p.de, null, enPista(p.s, p.d, p.h)); else ev('toca', a.id, p.de, null, enPista(p.s, p.d, 0)); // la bala que no da a nadie acaba en el suelo
        proyectiles.splice(i, 1);
      }
    }

    for (let i = trampas.length - 1; i >= 0; i--) {
      const m = trampas[i], a = m.def;
      m.vida -= dt; m.edad += dt;
      let gastada = m.vida <= 0;
      if (!gastada && m.edad > 0.4) for (const c of coches) {
        if (c.ajeno || !vivo(c) || c.enAire || (c.id === m.de && m.edad < 1.5)) continue;
        const largo = a.tipo === 'mancha' ? a.largo : medioLargo(c);
        if (Math.abs(T.dif(c.s, m.s)) > largo || Math.abs(c.d - m.d) > a.ancho) continue;
        if (a.tipo === 'mina') {
          avisa({ t: 'pisa', c: c.id, k: m.clave }); ev('explosion', a.id, m.de, c.id, enPista(m.s, m.d, 0.3));
          golpear(c, a, m.autor, { frena: 0.45, lado: c.d >= m.d ? 5 : -5, firme: true });
          gastada = true; break;
        }
        if (m.pisada.has(c.id)) continue;
        m.pisada.add(c.id);
        if (c.escudo > 0) ev('bloqueado', a.id, m.de, c.id, c);
        else if (!(c.resbala > 0)) { c.resbala = a.resbala; ev('impacto', a.id, m.de, c.id, c); }
      }
      if (gastada) trampas.splice(i, 1);
    }
  }

  // Avisos de otro teléfono. dano: acertó a un coche que se mueve aquí · pisa: uno de los suyos ha pisado una mina
  function recibe(m, c, autor) {
    const def = armas.find((x) => x.id === m.w); if (!def || !c || c.ajeno || c.trafico || !vivo(c) || !autor?.ajeno || ![m.f, m.l].every(Number.isFinite)) return;
    golpear(c, armaEnNivel(def, lim(m.n | 0, 1, 3)), autor, { frena: lim(m.f, 0, 1), lado: lim(m.l, -5, 5), firme: true });
  }
  function pisada(m, c) {
    const i = trampas.findIndex((x) => x.def.tipo === 'mina' && x.clave === m.k); if (i < 0 || !c) return;
    const [x] = trampas.splice(i, 1); ev('explosion', x.arma, x.de, c.id, enPista(x.s, x.d, 0.3)); ev(c.escudo > 0 ? 'bloqueado' : 'impacto', x.arma, x.de, c.id, c);
    if (!c.trafico && !x.autor.ajeno && x.autor !== c && !(c.escudo > 0)) x.autor.danoHecho = (x.autor.danoHecho || 0) + Math.min(x.def.dano, c.vida); // la mina era de un coche de aquí: puntúa
  }

  return { proyectiles, trampas, eventos, recibe, pisada, disparar, destruir, paso, quitarEventos: () => eventos.splice(0) };
}
