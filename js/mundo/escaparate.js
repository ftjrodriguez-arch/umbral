// escaparate.js — Lo que se ve detrás de los menús: una avenida de noche bajo la tormenta. En marcha es un tráiler del coche más rápido; parada, la sala y el jefe. El garaje es otro decorado (taller.js) dentro de la misma escena.
// Es un escenario propio y pequeño: montar aquí una pista de verdad congelaba el menú 5 s en el ordenador y 14 en un teléfono lento.
import * as THREE from 'three';
import { U, material } from './materiales.js';
import { crearCielo, crearEntorno } from './cielo.js';
import { crearEfectos } from './efectos.js';
import { emisivo } from './mundo.js';
import { crearTaller, ALTO_PLATAFORMA } from './taller.js';
import { crearVista } from '../coches.js';
import { crearAzar, lim } from '../nucleo/util.js';
import { fulgor } from '../nucleo/tormenta.js';
import { enTrailer, parrilla } from '../nucleo/trailer.js';

const P = {
  sol: { dir: [-0.45, 0.5, 0.55], color: '#8fa6ff' },
  cielo: { cenit: '#0a1430', medio: '#1b3a70', horizonte: '#5a5a8c', estrellas: 0, sol: 0.4, disco: 0.9999, suelo: '#0a0c18' },
  entorno: [['#ff9a5c', 3.4, 0.5, 3, 30, 5], ['#7fe8dc', 2.6, 2.1, 5, 26, 5], ['#ff6a7a', 2.2, 3.6, 4, 26, 5], ['#ffe2b8', 6, 5.2, 9, 14, 10], ['#9ab4ff', 5, 1.3, 14, 30, 6], ['#dfe8ff', 5, 0, 26, 18, 18]],
  grado: { exposicion: 1.5, contraste: 0.4, saturacion: 1.12, vineta: 0.5, umbral: 1.25, resplandor: 0.4, sombras: '#cfe0ff', luces: '#fff0de' },
};
const TALLER = { exposicion: 1.2, contraste: 0.36, saturacion: 1.1, vineta: 0.45, umbral: 1.35, resplandor: 0.3, sombras: '#dfe6ff', luces: '#fff2e2' };
const FRENTE = 0.7, VEL = 66, MEDIO = 7, LLANO = { tx: 0, tz: 1, pend: 0, per: 0, enS: (v) => v, altRampa: () => 0 }, BLANCO = new THREE.Color('#cfdcff');

export function crearEscaparate(D, { baja, rotulo, armas }) {
  const esc = new THREE.Scene(), az = crearAzar(88), ciudad = new THREE.Group(), O = new THREE.Object3D(), col = new THREE.Color(); esc.add(ciudad);
  const cielo = crearCielo(P); esc.add(cielo.malla); const entorno = crearEntorno(D.r, P); esc.environment = entorno;
  const sol = new THREE.DirectionalLight(P.sol.color, 1); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 }); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.04; sol.shadow.radius = 4; esc.add(sol, sol.target);

  // Calzada: la mojada del juego, en un plano. Las coordenadas de textura son metros a lo largo y a lo ancho
  const nada = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); nada.needsUpdate = true; const c = (v) => ({ value: new THREE.Color(v) });
  const via = new THREE.Mesh(new THREE.PlaneGeometry(90, 1700, 6, 60).rotateX(-Math.PI / 2).translate(0, 0, 600), material('calzada', { roughness: 0.9 }, { uParches: { value: nada }, aBase: c('#4c494c'), aLinea: c('#f1e4c4'), aCob: c('#444'), aPar: { value: new THREE.Vector4(0.95, 0, 0.16, 0.7) }, uTipoP: { value: 1 }, aMate: { value: 0 }, aCebra: { value: 0 } }));
  { const p = via.geometry.attributes.position, uv = via.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) + 400, p.getX(i)); } via.receiveShadow = true; ciudad.add(via);
  const pon = (geo, mat, L) => { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach(([x, y, z, a, h, f, cc, ry = 0], i) => { O.position.set(x, y, z); O.scale.set(a, h, f); O.rotation.set(0, ry, 0); O.updateMatrix(); m.setMatrixAt(i, O.matrix); if (cc) m.setColorAt(i, col.set(cc)); }); m.frustumCulled = false; ciudad.add(m); return m; };
  const caja = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), torres = [], GR = ['#4b5266', '#3c4152', '#5a5560', '#38424f', '#665d5c', '#2f3442'];
  for (const l of [-1, 1]) for (let fila = 0; fila < (baja ? 2 : 3); fila++) for (let z = -180 + fila * 9; z < 1250; z += 25 + az() * 13) { const w = 15 + az() * 11, h = (fila ? 46 : 20) + Math.pow(az(), 2) * (fila ? 130 : 46); torres.push([l * (25 + fila * 31 + az() * 7), 0, z, w, h, 15 + az() * 9, GR[Math.floor(az() * 6)]]); }
  pon(caja, material('edificio', { roughness: 0.7, metalness: 0.1 }, { uE: { value: new THREE.Vector2(1, 1) } }), torres);
  pon(caja, material('muro', { color: '#6a6c74', roughness: 0.85 }), [-1, 1].map((l) => [l * 8.9, 0, 600, 0.5, 0.86, 1700]));
  pon(caja, emisivo('#ffc592', 3.2), [-1, 1].map((l) => [l * 8.63, 0.62, 600, 0.04, 0.09, 1700]));
  const aro = new THREE.TorusGeometry(10.4, 0.17, 6, 40, Math.PI), postes = []; for (const [k, tinta] of [['#ff7a30', 0], ['#66ffd0', 1]].entries()) { const L = []; for (let z = -116 + k * 46; z < 1250; z += 92) L.push([0, -0.4, z, 1, 1, 1]); pon(aro, emisivo(tinta[0], 3), L); }
  for (let z = -100; z < 1250; z += 46) for (const l of [-1, 1]) postes.push([l * 15.5, 0, z, 0.22, 9 + (l > 0 ? 2 : 0), 0.22], [l * 14.4, 8.7 + (l > 0 ? 2 : 0), z, 2.4, 0.16, 0.5]); pon(caja, emisivo('#dfe6ff', 1.5), postes.filter((q) => q[3] > 1)); pon(caja, material('muro', { color: '#30333c', roughness: 0.6 }), postes.filter((q) => q[3] < 1));

  // Sombra de contacto: con la luz difusa de la noche, sin ella el coche parece flotar
  const mSom = (() => { const l = document.createElement('canvas'), x = l.getContext('2d'); l.width = 64; l.height = 128; x.filter = 'blur(7px)'; x.fillStyle = '#000'; x.fillRect(12, 14, 40, 100); return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(l), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); })(), gSom = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const ef = crearEfectos(esc); ef.clima(null, baja ? 0.4 : 1, true); ef.lluvia(1); ef.colorHuella('#060607');
  let L = [], clave = '', T = 0, tr = 0, plano = -1, marcha = false, modo = '', taller = null, tira = 0, z = 0, giro = 0.55, lejE = 0, cerca = 1, rayoT = 9, rayoEn = 2.5, brillo = 0, caido = false; const boca = new THREE.Vector3(), mira = new THREE.Vector3(), espejo = { n: new THREE.Vector3(0, 1, 0), p: new THREE.Vector3(), via: true };
  const quita = () => { for (const q of L) { q.vista.soltar(); if (q.cartel) { q.cartel.material.map.dispose(); q.cartel.material.dispose(); } } L = []; };
  const rayo = (cam, lado) => { const w = mira.x - cam.position.x, f = mira.z - cam.position.z, a = Math.atan2(w, f) + lado; ef.rayoCae(cam.position, a, 330 + Math.random() * 250); U.uRayoD.value.set(Math.sin(a), 0.22, Math.cos(a)).normalize(); rayoT = 0; };

  return {
    esc, get brillo() { return brillo; }, get enMarcha() { return marcha; }, get coches() { return L; },
    // lista: [{ modelo, color, huecos, stats, nombre? }], el primero delante. m: 'trailer' en marcha · 'calle' parados bajo la lluvia · 'taller' el garaje
    poner(lista, m) {
      const k = lista.map((o) => o.modelo + (o.nombre ?? '')).join('|');
      const marchaNueva = m === 'taller' && m !== modo, otro = marchaNueva || m === 'taller' && k !== clave;
      if (m !== modo) { modo = m; marcha = m === 'trailer'; tr = 0; plano = -1; z = 0; giro = 0.62; if (m === 'taller') { taller ||= crearTaller(D, armas); if (!taller.grupo.parent) esc.add(taller.grupo); } if (taller) taller.grupo.visible = m === 'taller'; ciudad.visible = cielo.malla.visible = m !== 'taller'; esc.environment = m === 'taller' ? taller.entorno : entorno; D.post.cortar(); D.sinEspejo(); }
      // Siempre se presenta por delante. El coche nuevo entra girando: el giro que le queda (tira/2.6) lo deja en FRENTE
      if (otro) { tira = k === clave ? 0 : 5.5; giro = FRENTE - tira / 2.6; } if (marchaNueva) cerca = 0; // al entrar, la cámara ya en su sitio
      const luces = () => L.forEach((q, i) => { q.vista.faros(m === 'taller' ? 2 : true); q.vista.neon(m === 'taller' ? lista[i].neon : null); q.entrada.mano = m === 'taller'; /* pilotos encendidos */ }); if (m === 'taller') taller.tinta(lista[0].neon);
      if (k === clave) { lista.forEach((o, i) => { L[i].vista.pintar(o.color); L[i].vista.montar(o.huecos); }); luces(); return; } clave = k; quita();
      const G = parrilla(lista.length); lista.forEach((o, i) => { const vista = crearVista(o); esc.add(vista.grupo); { const s = new THREE.Mesh(gSom, mSom); s.scale.set((o.stats?.ancho || 2) * 1.5, 1, (o.stats?.largo || 4.4) * 1.24); s.position.y = 0.015; s.renderOrder = 1; vista.grupo.add(s); } const q = { vista, stats: o.stats, x: G[i][0], y: 0, z: G[i][1], dz: G[i][1], rumbo: 0, vx: 0, vz: 0, vel: 0, velGiro: 0, s: 0, d: 0, vida: 1, escudo: 0, destruido: 0, entrada: { giro: 0, acel: 0, freno: 0 }, cerca: true }; if (o.nombre && lista.length > 1) { q.cartel = rotulo(o.nombre, o.stats.alto); vista.grupo.add(q.cartel); } L.push(q); }); luces();
    },
    // El taller se monta y se compila con calma mientras se mira la portada: entrar en frío daba un tirón de 1,3 s
    async prepara(cam) { taller ||= crearTaller(D, armas); taller.grupo.visible = true; esc.add(taller.grupo); await D.r.compileAsync(taller.grupo, cam, esc); taller.grupo.visible = modo === 'taller'; },
    fija(a) { giro = a; tira = 0; }, // para las fotos de los vehículos
    corta() { tr = 0; plano = -1; },
    empuja(d) { if (modo === 'taller') { giro += d; tira = d * 30; } }, // girarlo con el dedo
    // al: { pantalla, aparta (0 centrado…1 junto al borde), aj, fx, suave, trueno(d), corte(guion) }
    paso(dt, cam, al) {
      T += dt; const W = innerWidth, H = innerHeight, vert = H > W, h = L[0]; if (!h) return; let g = null, dm = dt;
      if (marcha) { tr += dt; g = enTrailer(tr); if (g.i !== plano) { plano = g.i; z = g.i * 47; caido = false; D.post.cortar(); al.corte?.(g); } if (!al.suave) dm = dt * g.paso; }
      const enTaller = modo === 'taller', v = marcha ? VEL : 0; z += v * dm; if (enTaller) { tira *= Math.exp(-dt * 2.6); giro += dt * (0.07 + tira); /* despacio: que no le dé enseguida la espalda */ taller.disco.rotation.y = giro; taller.pantalla(al.foto); } for (const q of L) { q.z = z + q.dz; q.y = enTaller ? ALTO_PLATAFORMA : 0; q.rumbo = q.pr = enTaller ? giro : 0; q.vz = q.vel = v; q.entrada.acel = +marcha; q.usaNitro = !!g?.nitro; q.vista.paso(q, LLANO, 1, dm); }

      // Cámara: en el tráiler, la del guion; parada, una vuelta lenta alrededor del coche con vaivén de grúa
      const largo = Math.max(1, (h.stats?.largo || 4.4) / 4.6), n = L.length; let fov;
      if (g) { const e = 0.5 + 0.5 * largo, s = vert ? 1.25 : 1; cam.position.set(g.cam[0] * e * s, g.cam[1], z + g.cam[2] * e * s); mira.set(g.mira[0], g.mira[1], z + g.mira[2]); fov = g.fov; }
      else if (enTaller) { const k = (h.stats?.largo || 4.4) / 4.6, r = (vert ? 9.6 : 6.3) * (0.55 + 0.45 * Math.max(0.55, k)); cerca = cerca ? cerca + (r - cerca) * Math.min(1, dt * 5) : r; const a = 0.16 + 0.1 * Math.sin(T * 0.13); cam.position.set(Math.sin(a) * cerca, 1.42 + 0.16 * Math.sin(T * 0.21), Math.cos(a) * cerca); mira.set(0, 1.02, 0); fov = 50; }
      else { giro += dt * (n > 1 ? 0 : 0.24); const filas = Math.ceil((n - 1) / 2), a = n > 1 ? 0.42 + 0.16 * Math.sin(T * 0.21) : giro, meta = (h.stats?.largo > 6 ? 1.35 : 0.5 + 0.5 * Math.min(1, (h.stats?.largo || 4.4) / 4.44)) * (filas ? 1.3 + 0.32 * filas : 1); cerca += (meta - cerca) * Math.min(1, dt * 6); lejE += (al.aparta - lejE) * Math.min(1, dt * 6);
        const r = (vert ? 12.5 : 8.2 + lejE * 2.4) * cerca; cam.position.set(Math.sin(a) * r, (1.35 + 0.55 * Math.sin(T * 0.17)) * cerca + filas * 0.9, z + Math.cos(a) * r); mira.set(0, vert ? -1.3 : 0.72, z - filas * 2.4); fov = 34; }
      cam.near = 0.2; cam.fov = vert ? Math.min(70, fov * 1.35) : fov; cam.aspect = W / H; cam.lookAt(mira); if (enTaller) cam.setViewOffset(W, H, vert ? 0 : -W * 0.115, H * (vert ? 0.2 : H < 420 ? 0.16 : 0.075), W, H); else if (vert) cam.setViewOffset(W, H, 0, g ? H * 0.13 : 0, W, H); else cam.setViewOffset(W, H, -W * (g ? 0.2 : 0.225 + (n > 1 ? 0.075 : lejE * 0.07)), 0, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();

      // Rayos: los del guion y, parado, uno cada pocos segundos. Nunca más de dos destellos seguidos
      if (al.rayos && !enTaller) { if (g?.rayo !== undefined && !caido && g.t >= g.rayo) { caido = true; rayo(cam, vert ? 0.05 : -0.1 + Math.random() * 0.12); al.trueno?.(420); } else if (!g && (rayoEn -= dt) <= 0) { rayoEn = 5 + Math.random() * 5; rayo(cam, (Math.random() - 0.5) * 0.5); al.trueno?.(900); } }
      rayoT += dt; brillo = rayoT < 1.6 ? fulgor(g?.paso < 0.5 && rayoT > 0.3 ? 0.3 : rayoT, al.suave) * 0.95 : 0;

      // Agua: estela de las ruedas, gotas que rebotan y haces de los faros
      ef.rayoBrillo(brillo); ef.refAgua(0, v); ef.luzAgua(col.set(P.cielo.medio).lerp(BLANCO, 0.3), 1 + brillo * 2);
      if (marcha && dm > 0) for (const [x, at] of h.vista.huellas) ef.estela(h.x - x, 0, z - at, 0, v, 1, dm);
      if (g?.i === 1) ef.charco(0, 0, z + 1.4, 0, v, 1, 0, 0.55, dm);
      for (let k = enTaller ? 0 : (baja ? 120 : 380) * dm; k > Math.random(); k--) ef.gotea((Math.random() - 0.5) * 16, 0, z - 8 + Math.random() * 26);
      if (g?.nitro) for (const s of ['escape_i', 'escape_d']) ef.nitro(h.vista.punto(s, boca), 0, v, 0, 1, h.vista.grupo.quaternion);
      ef.haces(L, enTaller ? 0 : 0.17); ef.paso(dm, cam.position, enTaller);

      // Lo compartido con la carrera se pone entero en cada fotograma: al volver de correr no queda nada suyo
      sol.position.set(h.x, 0, z).addScaledVector(enTaller ? taller.dir : cielo.solDir, 30); sol.target.position.set(h.x, 0, z); sol.intensity = (marcha ? 0.9 : 2.4) + brillo * 6; sol.color.set(P.sol.color).lerp(BLANCO, Math.min(1, brillo * 1.5)); sol.shadow.intensity = al.fx.sombras ? 1 : 0; esc.environmentIntensity = (marcha ? 1.05 : 1.7) + brillo * 1.8;
      U.uTiempo.value = T; U.uSolDir.value.copy(cielo.solDir); U.uSolCol.value.set(P.sol.color).multiplyScalar(0.4); U.uCielo.value.set(P.cielo.medio); U.nCol.value.set('#28304e').lerp(BLANCO, brillo * 0.3); U.nColSol.value.set('#4a5aa8'); U.nPar.value.set(0.0024, 0, 0.012, 0.86); U.uBruA.value.set('#ff4a6a').multiplyScalar(0.1); U.uBruB.value.set('#1fb8d0').multiplyScalar(0.1); U.uAgua.value = -999; U.uCauFuerza.value = 0; U.uMitad.value = MEDIO; U.uLargo.value = 2000; U.uNieve.value = 0; U.uAire.value = 0; U.uSomN.value = 0; U.uLavaL.value.set(0, 0); U.uTunel.value.set(1e9, 1e9); U.uRelleno.value.set('#5a679c'); U.uInt.value = 0; U.uPerlas.value = 1; U.uViento.value = marcha ? 1 : 0; U.uLluvia.value.set(1, 1, 0.55, brillo);
      if (enTaller) { sol.intensity = 3; sol.color.set(taller.sol); esc.environmentIntensity = 1.75; U.uSolDir.value.copy(taller.dir); U.uSolCol.value.set(taller.sol).multiplyScalar(0.8); U.uCielo.value.set('#3a3d4a'); U.nCol.value.set('#14151c'); U.nColSol.value.set('#14151c'); U.nPar.value.set(0.004, 0, 0, 0.4); U.uBruA.value.set(0); U.uBruB.value.set(0); U.uPerlas.value = 0; U.uLluvia.value.set(0, 0.8, 0, 0); /* suelo mojado = suelo espejo */ U.uRelleno.value.set('#5a5f70'); }
      U.uNCo.value = enTaller ? 0 : Math.min(6, n); for (let i = 0; i < U.uNCo.value; i++) { U.uCo.value[i].set(L[i].x, L[i].z, 0, 1); U.uFr.value[i].set(0.3, g?.i === 1 ? 0.2 : 0.6); }
      U.uViaO.value.set(h.x, 0, z); U.uViaT.value.set(0, 1, z, h.x); U.uLamp.value.set(23, 6.6, 8.4, enTaller ? 0 : marcha ? 9 : 5); U.uLampCol.value.set('#ffd9b0');
      espejo.p.set(0, 0, z); U.uEspVia.value = al.fx.reflejo ? 1 : 0; D.post.uf.onda.value.set(0, 0, g?.nitro ? 1 : 0); D.post.uf.dest.value.set(0.8, 0.88, 1, al.suave ? 0 : brillo * 0.08); D.post.uf.gotas.value.set(0, 0, 0, 0);
      const d = cam.position.distanceTo(h.vista.grupo.position);
      D.cuadro({ foco: [Math.max(0.3, d - 3.2), d + (n > 1 ? 10 + n * 4 : 6), 12, 0.014], esc, cam, fx: al.fx, grado: enTaller ? TALLER : P.grado, solDir: cielo.solDir, rayos: 0, desenfoque: marcha && al.aj.desenfoque ? lim(1 / (dt * 60 || 1), 0.4, 1.6) * (g.nitro ? 1.15 : 0.8) : 0, tiempo: T, espejo, ocultarEspejo: [via, taller?.suelo].filter(Boolean), retro: null, vivo: { p: boca.set(h.x, 1.1, z), ocultar: [h.vista.grupo] } }); cam.clearViewOffset();
    },
  };
}
