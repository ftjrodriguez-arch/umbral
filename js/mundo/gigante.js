// gigante.js — El coloso de piedra de la muralla: un guerrero tallado, con musgo, de pie junto al adarve. Solo dibuja; las reglas, en nucleo/gigante.js.
// Va en la escena y no en un mundo: es el mismo en las cuatro estaciones.
import * as THREE from 'three';
import { material, CAPA } from './materiales.js';
import * as G from './geometria.js';
import { crearAzar, fbm } from '../nucleo/util.js';

export function crearGiganteVista(t, gig, esc, detalle) {
  const az = crearAzar(88), B = t.borde, p = t.punto(gig.s, 0, {}), largo = gig.def.largo, raiz = new THREE.Group(), m4 = new THREE.Matrix4();
  raiz.position.set(p.x, p.y, p.z); raiz.rotation.y = p.rumbo; esc.add(raiz); // local: +x a la izquierda de quien corre, +z adelante
  const de = (color, o = {}, c = ['piedra', 0.16, 1.6]) => material('muro', { color, roughness: 0.92, ...o }, { uCapa: { value: new THREE.Vector3(CAPA[c[0]], c[1], c[2]) } });
  const granito = de('#a8a8ac', { emissive: '#34384a', emissiveIntensity: 0.5 }), oscuro = de('#55586a', { emissive: '#1c2032', emissiveIntensity: 0.6 }), musgo = de('#5c8434', { emissive: '#14240c' }, ['hierba', 0.3, 1]), ojo = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb020').multiplyScalar(5), toneMapped: false });
  const limpia = (g) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; };
  const bloque = (a, h, b, x, y, z, ry = 0, rz = 0) => limpia(new THREE.BoxGeometry(a, h, b, 2, 2, 2)).rotateZ(rz).rotateY(ry).translate(x, y, z);
  const pena = (r, x, y, z, sx = 1, sy = 1, sz = 1) => limpia(G.roca(2 + az() * 9, 2, 0.9)).scale(r * sx, r * sy, r * sz).translate(x, y, z);
  // El coloso son tres mallas (granito, piedra oscura y musgo) con el mismo esqueleto: cada tramo del brazo es un hueso que las mueve
  const trozos = new Map([[granito, []], [oscuro, []], [musgo, []]]), huesos = [];
  const hueso = (padre) => { const h = new THREE.Bone(); padre.add(h); huesos.push(h); return h; };
  // Cuelga las piezas de un hueso; con `b`, cada punto se reparte entre h y b según su altura (0..1): así un tramo se estira sin deformar la luz
  const pon = (h, lista, mat, b) => { const g = G.mergeGeometries(lista), p = g.attributes.position, num = p.count, ind = new Uint16Array(num * 4), peso = new Float32Array(num * 4), i = huesos.indexOf(h), j = b ? huesos.indexOf(b) : i;
    for (let v = 0; v < num; v++) { const u = b ? p.getY(v) : 0; if (b) p.setY(v, 0); ind[v * 4] = i; ind[v * 4 + 1] = j; peso[v * 4] = 1 - u; peso[v * 4 + 1] = u; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(ind, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(peso, 4)); trozos.get(mat).push(g); };
  // Peñasco tallado: un sólido redondeado al que se le arruga la piel
  const talla = (g, rug = 0.07) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + (fbm(x * 0.4 + z * 0.3, y * 0.4 - z * 0.2, 3) - 0.5) * rug * 2; q.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return limpia(g); };
  const tonel = (r0, r1, h, x, y, z, fondo = 0.75, lados = 14) => talla(new THREE.CylinderGeometry(r1, r0, h, Math.min(lados, detalle ? 12 : 9), detalle ? 2 : 1).scale(1, 1, fondo)).translate(x, y + h / 2, z);
  const domo = (rx, ry, rz, x, y, z, media = false) => talla(new THREE.SphereGeometry(1, detalle ? 14 : 10, detalle ? 8 : 6, 0, 6.283, 0, media ? Math.PI / 2 : Math.PI).scale(rx, ry, rz)).translate(x, y, z);
  // El guerrero, mirando a quien llega y hacia la vía (su frente es −z): piernas hasta el fondo del barranco, faldón de láminas, peto, hombreras, cara con barba y yelmo con cresta
  const figura = hueso(raiz); figura.position.set(B + 17, 0, 5); figura.rotation.y = 0.66;
  const cuerpo = [], placas = [], verde = [];
  for (const x of [-5.5, 5.5]) cuerpo.push(tonel(3.2, 4.2, 26, x, -26, 0, 1), tonel(4.6, 4.6, 3, x, -9, 0, 1));
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; placas.push(bloque(3.3, 9, 0.9, Math.sin(a) * 9.6, -1, Math.cos(a) * 7.4, a)); }
  cuerpo.push(tonel(8.6, 7.4, 8, 0, 2, 0), tonel(7.4, 11.5, 11, 0, 9, 0), domo(11.5, 4.5, 8.6, 0, 20, 0));
  placas.push(tonel(9.4, 9.4, 2.4, 0, 2.6, 0, 0.8), domo(3.2, 3.2, 1.4, 0, 6, -7.6), domo(7.5, 5.5, 3, 0, 16.5, -7.2));
  for (const x of [-12.5, 12.5]) { placas.push(domo(6, 5, 6, x, 21.5, 0, true), tonel(6.3, 6.1, 1.2, x, 20.6, 0, 1), domo(1.3, 2.6, 1.3, x * 1.08, 26.5, 0)); verde.push(domo(3.6, 1.2, 3.4, x * 0.92, 25.8, 1)); }
  cuerpo.push(tonel(3.4, 3.4, 3, 0, 22.5, 0, 1), domo(5.6, 6.2, 5.4, 0, 30, -0.5), bloque(1.6, 3.4, 1.8, 0, 29.3, -5.9), bloque(9.4, 1.5, 2, 0, 32.2, -4.8));
  placas.push(domo(6.4, 5.6, 6.4, 0, 33, -0.2, true), tonel(6.8, 6.8, 1.3, 0, 32.6, -0.2, 1), tonel(1.6, 0.2, 5.5, 0, 38.2, -0.2, 1, 8), bloque(1.3, 4.4, 9, 0, 37, 0.8), bloque(1.6, 6, 3.4, -5.5, 27.5, -1, 0, -0.1), bloque(1.6, 6, 3.4, 5.5, 27.5, -1, 0, 0.1), tonel(1.2, 3.6, 5, 0, 22.6, -4.6, 0.45, 9), bloque(5.6, 0.9, 1, 0, 27.3, -5.4));
  for (let i = 0; i < 22; i++) { const a = az() * 6.283, y = -8 + az() * 26, r = y < 2 ? 9.6 : y < 9 ? 8.2 : 9.5; verde.push(pena(0.8 + az() * 1.6, Math.sin(a) * r, y, Math.cos(a) * r * 0.78, 1, 0.55, 1)); }
  pon(figura, cuerpo, granito); pon(figura, placas, oscuro); pon(figura, verde, musgo);
  const ojos = new THREE.Mesh(G.mergeGeometries([bloque(2.1, 0.8, 0.5, -2.3, 30.9, -5.6, 0.25), bloque(2.1, 0.8, 0.5, 2.3, 30.9, -5.6, -0.25)]), ojo); figura.add(ojos);
  figura.updateMatrix(); const hombro = (lado) => new THREE.Vector3(lado * 12.5, 21.5, 0).applyMatrix4(figura.matrix);
  // Brazos: dos tramos articulados y un puño tan ancho como la calzada
  const Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), tramo = ([m, n], a, b) => { m.position.copy(a); n.position.copy(b); m.quaternion.setFromUnitVectors(Y, v.subVectors(b, a).normalize()); n.quaternion.copy(m.quaternion); };
  const W = 2 * B - 1.4, brazos = gig.brazos.map((br) => {
    const lado = br.i ? 1 : -1;
    const palo = (r0, r1) => { const a = hueso(raiz), b = hueso(raiz), g = limpia(new THREE.CylinderGeometry(r1, r0, 1, 9, 3)).translate(0, 0.5, 0), n = g.attributes.normal; // las normales, como si ya estuviera estirado a unos 14 m
      for (let i = 0; i < n.count; i++) if (Math.abs(n.getY(i)) < 0.99) { v.set(n.getX(i), n.getY(i) / 14, n.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
      pon(a, [g], granito, b); return [a, b]; };
    const arriba = palo(3.6, 2.9), ante = palo(2.8, 3.7), codo = hueso(raiz), puno = hueso(raiz); pon(codo, [pena(4, 0, 0, 0)], oscuro);
    const dedos = [bloque(W, 3, largo * 0.55, 0, 2.4, -0.6)], nudillos = [];
    for (let i = 0; i < 4; i++) { const x = -W / 2 + W / 8 + i * W / 4; dedos.push(domo(W / 8 + 0.25, 2.5, largo / 2, x, 2.4, 0)); nudillos.push(domo(W / 10, 1.5, 2.2, x, 4.3, -1.8)); }
    dedos.push(talla(new THREE.CylinderGeometry(1.5, 1.8, W * 0.6, 10, 6).rotateZ(Math.PI / 2)).translate(-lado * 2, 2.6, largo / 2 - 1), domo(4.4, 3, 3.4, 4, 5, 1));
    pon(puno, dedos, granito); pon(puno, nudillos, oscuro); pon(puno, [domo(1.8, 0.5, 1.4, lado * 6, 4.9, 1), domo(1.2, 0.4, 1, -lado * 3, 5, 1.6)], musgo);
    br.vista = { grupo: { position: new THREE.Vector3() } }; // lo que la mira necesita para apuntar
    return { br, lado, arriba, ante, codo, puno, hombro: hombro(lado), F: new THREE.Vector3(), E: new THREE.Vector3(), W: new THREE.Vector3(), roto: false };
  });
  const esqueleto = new THREE.Skeleton(huesos, huesos.map(() => new THREE.Matrix4())), alcance = new THREE.Sphere(new THREE.Vector3(B / 2, 10, 0), 75);
  for (const [mat, lista] of trozos) { const m = new THREE.SkinnedMesh(G.mergeGeometries(lista), mat); for (const g of lista) g.dispose();
    m.castShadow = mat === granito; m.receiveShadow = true; m.layers.set(1); /* fuera del cubo de reflejos de la chapa, donde no se distingue */
    raiz.add(m); m.bind(esqueleto, new THREE.Matrix4()); m.boundingSphere = alcance; /* a la espalda o fuera de cuadro no se dibuja */ }
  // En el suelo, una marca por franja: la sombra del puño y el aviso rojo (cerco ancho, relleno y una cortina de luz que se ve de lejos)
  const sep = gig.def.separacion, marcas = gig.brazos.map((br) => {
    const z = (br.i - 0.5) * sep, q = t.punto(br.s, 0, {}), g = new THREE.Group(); g.position.set(q.x, q.y + 0.16, q.z); g.rotation.order = 'YXZ'; g.rotation.set(-Math.atan(t.enS(t.pend, br.s)), q.rumbo, 0); esc.add(g);
    const plano = (lista, c) => { const m = new THREE.Mesh(G.mergeGeometries(lista.map(([a, b, x, y, zz, vertical]) => (vertical ? new THREE.PlaneGeometry(a, b) : new THREE.PlaneGeometry(a, b).rotateX(-Math.PI / 2)).translate(x, y, zz))), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -4, toneMapped: false })); m.visible = false; g.add(m); return m; };
    const rojo = new THREE.Color(5, 0.15, 0.05), sombra = plano([[W, largo, 0, 0, 0]], '#000000'), relleno = plano([[2 * B - 0.4, largo, 0, 0.02, 0]], rojo);
    const cerco = plano([[2 * B - 0.4, 1.3, 0, 0.04, largo / 2], [2 * B - 0.4, 1.3, 0, 0.04, -largo / 2], [1.2, largo, B - 0.6, 0.04, 0], [1.2, largo, 0.6 - B, 0.04, 0]], rojo);
    const cortina = plano([[2 * B - 0.4, 1.8, 0, 0.9, -largo / 2, true], [2 * B - 0.4, 1.8, 0, 0.9, largo / 2, true]], rojo);
    return { z, g, sombra, relleno, cerco, cortina };
  });
  // Polvo y cascotes
  const N = detalle ? 90 : 45, polvo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#b8ac98', transparent: true, opacity: 0.3, depthWrite: false }), N), piedras = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), granito, 90);
  polvo.frustumCulled = piedras.frustumCulled = false; polvo.count = piedras.count = 0; raiz.add(polvo, piedras);
  let nubes = [], cae = [];
  const nube = (x, y, z, n, r) => { for (let i = 0; i < n && nubes.length < N; i++) nubes.push({ x: x + (az() - 0.5) * r * 2, y: y + az(), z: z + (az() - 0.5) * r, vx: (az() - 0.5) * 9, vy: 1 + az() * 4, vz: (az() - 0.5) * 9, t: 0, r: 0.8 + az() * 1.6 }); };
  return {
    // Puesto en la postura del instante T. `T` puede ir por delante de las reglas: no cambia nada
    paso(T, dt) {
      let avisa = 0;
      for (const q of brazos) {
        let sombra = 0, aviso = 0; const M = marcas[q.br.i];
        const e = gig.estado(q.br.i, T), h = q.br.roto ? 0 : e.h, k = Math.min(1, h / gig.def.alto), tiembla = e.fase === 'aviso' && !q.br.roto ? Math.sin(T * 55) * 0.35 : 0;
        q.F.set(2 * k + tiembla, h + 0.05, M.z); q.puno.position.copy(q.F);
        if (!q.br.roto) { q.W.set(q.F.x + 4, q.F.y + 5, q.F.z + 0.6); q.E.addVectors(q.hombro, q.W).multiplyScalar(0.5); q.E.y += 6; q.E.z += q.lado * 3; q.E.x += 2; tramo(q.arriba, q.hombro, q.E); tramo(q.ante, q.E, q.W); q.codo.position.copy(q.E);
          if (e.fase === 'aviso') { avisa = Math.max(avisa, e.k); aviso = 1; sombra = 0.25 + 0.4 * e.k; } else if (e.fase === 'cae') { aviso = 1; sombra = 0.75; } else if (e.fase !== 'arriba') sombra = 0.5 * (1 - k); }
        else if (!q.roto) { q.roto = true; for (const h of [...q.ante, q.codo, q.puno]) h.scale.setScalar(0); q.E.copy(q.hombro); q.E.x -= 4; q.E.y -= 6; tramo(q.arriba, q.hombro, q.E); } // queda el muñón
        const pulso = 0.75 + 0.25 * Math.sin(T * 14);
        M.sombra.material.opacity = sombra; M.relleno.material.opacity = aviso * 0.3 * pulso; M.cerco.material.opacity = aviso * pulso; M.cortina.material.opacity = aviso * 0.45 * pulso;
        for (const m of M.g.children) m.visible = m.material.opacity > 0; // con opacidad 0 también costaban una llamada de dibujo
        raiz.updateMatrixWorld(); q.br.vista.grupo.position.copy(q.F).applyMatrix4(raiz.matrixWorld);
      }
      ojos.visible = gig.vivos().length > 0;
      nubes = nubes.filter((q) => (q.t += dt) < 1.3); polvo.count = nubes.length; polvo.visible = polvo.count > 0;
      nubes.forEach((q, i) => { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const r = q.r * (0.5 + q.t * 1.8) * (1 - (q.t / 1.3) ** 3); m4.makeScale(r, r * 0.7, r).setPosition(q.x, q.y, q.z); polvo.setMatrixAt(i, m4); }); polvo.instanceMatrix.needsUpdate = true;
      cae = cae.filter((q) => (q.t += dt) < 4); piedras.count = cae.length; piedras.visible = piedras.count > 0;
      cae.forEach((q, i) => { q.vy -= 22 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.r / 2 && Math.abs(q.x) < B) { q.y = q.r / 2; q.vy *= -0.3; q.vx *= 0.7; q.vz *= 0.7; } const r = q.r * Math.min(1, (4 - q.t) * 1.5); m4.makeRotationFromEuler(new THREE.Euler(q.t * q.g, q.g, q.t * 2)).scale(v.set(r, r, r)).setPosition(q.x, q.y, q.z); piedras.setMatrixAt(i, m4); }); piedras.instanceMatrix.needsUpdate = true;
      const luz = T % 0.2; ojo.color.set('#ffb020').multiplyScalar(avisa ? 7 + luz * 10 : 4);
    },
    aviso(i) { const q = brazos[i]; nube(q.hombro.x - 4, q.hombro.y + 2, q.hombro.z, 8, 3); },
    golpe(i) { nube(0, 0.5, marcas[i].z - largo / 2, 16, B); nube(0, 0.5, marcas[i].z + largo / 2, 16, B); },
    // El brazo salta en bloques
    rompe(i) { const q = brazos[i]; for (let n = 0; n < 45 && cae.length < 90; n++) { const a = n < 25 ? q.F : n < 35 ? q.E : q.W; cae.push({ x: a.x + (az() - 0.5) * (n < 25 ? W * 0.8 : 5), y: a.y + 2 + az() * 3, z: a.z + (az() - 0.5) * 5, vx: (az() - 0.5) * 10, vy: az() * 9, vz: (az() - 0.5) * 12, t: 0, r: 1 + az() * 2.2, g: az() * 5 }); } nube(q.F.x, q.F.y, q.F.z, 24, B * 0.8); nube(q.E.x, q.E.y, q.E.z, 10, 3); },
    soltar() { for (const g of [raiz, ...marcas.map((m) => m.g)]) { g.traverse((o) => o.geometry?.dispose()); g.removeFromParent(); } },
  };
}
