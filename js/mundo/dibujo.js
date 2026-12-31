// dibujo.js — Orden de dibujado de un fotograma: espejo del suelo, retrovisor, escena y posproceso.
import * as THREE from 'three';
import { U } from './materiales.js';
import { crearPost } from './post.js';

export function crearDibujo(lienzo) {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance', stencil: false });
  r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false; r.debug.checkShaderErrors = new URLSearchParams(location.search).has('qa'); // preguntar por errores obliga a esperar a cada sombreador
  const pasaSombra = r.shadowMap.render.bind(r.shadowMap), limpiar = r.clear, sinLimpiar = () => {}, fijas = []; let parte = 0;
  // La sombra de lo que no se mueve se guarda: se rehace al avanzar la luz de tramo (principal.js) y en cada fotograma solo se le añaden los coches y lo que se cae
  r.shadowMap.render = (l, s, c) => {
    if (!r.shadowMap.autoUpdate && !r.shadowMap.needsUpdate) return;
    const capas = c.layers.mask; c.layers.enable(1); c.layers.enable(2); const g = s.userData.quieto?.(), sol = l[0];
    if (!g || l.length !== 1 || !sol.shadow.map) pasaSombra(l, s, c); // capa 2: mallas que solo dan sombra; capa 1: partículas y adornos que no salen en los espejos
    else {
      const m = sol.shadow.map, n = m.width, k = fijas[parte] ||= { p: new THREE.Vector3(1e9), rt: null, g: null }, hijos = g.children, todo = s.children;
      if (k.rt?.width !== n) { k.rt?.depthTexture.dispose(); k.rt?.dispose(); k.rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: new THREE.DepthTexture(n, n, THREE.UnsignedIntType) }); r.initRenderTarget(k.rt); k.g = null; }
      if (k.g !== g || !k.p.equals(sol.position)) { k.g = g; k.p.copy(sol.position); s.children = [g]; g.children = hijos.filter((o) => !g.userData.mueven.includes(o)); sol.shadow.map = k.rt; pasaSombra(l, s, c); sol.shadow.map = m; s.children = todo; r.shadowMap.needsUpdate = false; }
      const gl = r.getContext(), fb = (x) => r.properties.get(x).__webglFramebuffer, E = r.state;
      E.setScissorTest(false); E.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(k.rt)); E.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb(m)); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST); E.bindFramebuffer(gl.READ_FRAMEBUFFER, null); E.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      g.children = g.userData.mueven; r.clear = sinLimpiar; pasaSombra(l, s, c); r.clear = limpiar; g.children = hijos;
    }
    c.layers.mask = capas;
  };
  const post = crearPost(r), refl = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), retro = new THREE.WebGLRenderTarget(512, 144, { type: THREE.HalfFloatType });
  // Lo que rodea al coche (cielo, casas, muros, rótulos) en un cubo pequeño: una cara por fotograma (en calidad baja, una cada cuatro). Es lo que refleja la carrocería.
  const cuboNada = new THREE.WebGLCubeRenderTarget(4), OP = { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }; let cubo = null, camCubo = null, cara = 0, escCubo = null; U.uVivo.value = cuboNada.texture;
  const vivo = (esc, v, cada, rebote) => {
    if (!v) { U.uVivoF.value = U.uSonda.value = 0; U.uVivo.value = cuboNada.texture; escCubo = null; return; }
    if (cubo?.width !== api.nivel.cubo) { cubo?.dispose(); cubo = new THREE.WebGLCubeRenderTarget(api.nivel.cubo, OP); camCubo = new THREE.CubeCamera(0.4, 700, cubo); camCubo.coordinateSystem = r.coordinateSystem; camCubo.updateCoordinateSystem(); escCubo = null; }
    U.uVivoF.value = U.uSonda.value = 0; U.uVivo.value = cuboNada.texture; const oc = v.ocultar.filter((m) => m?.visible); oc.forEach((m) => { m.visible = false; }); camCubo.position.copy(v.p); camCubo.updateMatrixWorld(true);
    r.shadowMap.autoUpdate = escCubo !== esc; // aquí el coche propio está oculto: las sombras son las del fotograma anterior, o se quedaría sin la suya
    for (let i = escCubo !== esc ? 6 : cuadro % cada ? 0 : 1; i > 0; i--) { r.setRenderTarget(cubo, cara); r.clear(); r.render(esc, camCubo.children[cara]); cara = (cara + 1) % 6; }
    oc.forEach((m) => { m.visible = true; }); r.shadowMap.autoUpdate = true; escCubo = esc; U.uVivo.value = cubo.texture; U.uVivoF.value = 1; U.uSonda.value = rebote; U.uNivS.value = Math.log2(api.nivel.cubo) - 2;
  };
  const vc = new THREE.PerspectiveCamera(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const n = new THREE.Vector3(), p0 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), rot = new THREE.Matrix4(), pl = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4();
  const nada = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); nada.needsUpdate = true; U.uReflTex.value = nada; let W = 0, H = 0, cuadro = 0, conAgua = false;
  const NIVEL = { alta: { ms: 4, refl: 2, sombra: 2048, px: 2, cubo: 256, cada: 1, haz: 18 }, media: { ms: 2, refl: 3, sombra: 1024, px: 1.25, cubo: 128, cada: 1, haz: 12 }, baja: { ms: 4, refl: 4, sombra: 1024, px: 1.75, cubo: 64, cada: 4, haz: 0 } };
  // Hay teléfonos que no suavizan bordes en este formato: pedirlo dejaría la pantalla en negro
  const gl = r.getContext(), msMax = Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || []));
  const api = {
    sinEspejo() { conAgua = false; }, // cambia el plano del espejo: la imagen guardada ya no vale
    partes: 1, // vistas a la vez, una al lado de otra
    r, post, nivel: NIVEL.alta, retroTex: retro.texture,
    tam(aj) {
      const N = api.nivel = NIVEL[aj.calidad] || NIVEL.alta, px = Math.min(devicePixelRatio, aj.tope || N.px) * aj.escala; /* tope: el menú, casi quieto, dibuja más denso que la carrera */ W = Math.max(2, innerWidth); H = Math.max(2, innerHeight);
      r.setPixelRatio(px); r.setSize(W, H, false); const w = Math.floor(W / api.partes * px), h = Math.floor(H * px); post.tam(w, h, Math.min(aj.ms || (api.partes > 1 && N === NIVEL.baja ? 2 : N.ms), N.ms, msMax)); /* con varias vistas o el ritmo en ligero, MSAA 2 */ refl.setSize(Math.floor(w / N.refl), Math.floor(h / N.refl)); post.cortar();
    },
    // o: { esc, cam, fx, grado, solDir, rayos, desenfoque, tiempo, espejo:{y,n,via}|null, ocultarEspejo:[…], retro:cam|null, vivo:{p,ocultar:[…]}|null }
    cuadro(o) {
      const { esc, cam, fx } = o; parte = o.parte || 0; r.info.reset(); cam.updateMatrixWorld(); r.shadowMap.autoUpdate = true; cuadro++;
      U.fRuido.value = +fx.ruido; U.fRug.value = +fx.rugosidad; U.fFres.value = +fx.fresnel; U.fNorm.value = +fx.normales; U.fSss.value = +fx.subsuperficial; U.fCau.value = +fx.causticas; U.fNie.value = +fx.niebla; U.fOcl.value = +fx.oclusion;
      U.fRef.value = 0; U.uReflTex.value = nada; vivo(esc, fx.reflejo && o.vivo, o.retro ? 4 : Math.max(api.nivel.cada, o.espejo?.turno ? 2 : 1), fx.rebote ? 0.42 : 0); // dentro del coche casi no se ve la chapa
      // El agua y el cubo se turnan: uno por fotograma. El reflejo se proyecta con la matriz con que se dibujó, así que no se despega del agua.
      const guarda = fx.reflejo && o.espejo?.turno && cuadro % 2 === 0 && conAgua; conAgua = false;
      if (guarda) { U.fRef.value = 1; U.uReflTex.value = refl.texture; conAgua = true; } else if (fx.reflejo && o.espejo) {
        n.copy(o.espejo.n); p0.copy(o.espejo.p); a.subVectors(p0, cam.position);
        if (a.dot(n) < 0) {
          a.reflect(n).negate().add(p0); vc.position.copy(a); rot.extractRotation(cam.matrixWorld); b.set(0, 0, -1).applyMatrix4(rot).add(cam.position); const t = new THREE.Vector3().subVectors(p0, b).reflect(n).negate().add(p0);
          vc.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); vc.lookAt(t); vc.near = cam.near; vc.far = cam.far; vc.updateMatrixWorld(); vc.projectionMatrix.copy(cam.projectionMatrix);
          U.uReflMat.value.copy(bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
          pl.setFromNormalAndCoplanarPoint(n, p0).applyMatrix4(vc.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = vc.projectionMatrix.elements;
          q.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w; vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
          const oc = o.ocultarEspejo.filter((m) => m.visible); oc.forEach((m) => { m.visible = false; }); r.setRenderTarget(refl); r.clear(); r.render(esc, vc); oc.forEach((m) => { m.visible = true; }); r.shadowMap.autoUpdate = false; U.fRef.value = 1; U.uReflTex.value = refl.texture; conAgua = !!o.espejo.turno;
        }
      }
      const fr = U.fRef.value;
      if (o.retro && cuadro % 2) { const v = o.cabina.visible; o.cabina.visible = false; U.fRef.value = 0; U.uReflTex.value = nada; r.setRenderTarget(retro); r.clear(); r.render(esc, o.retro); o.cabina.visible = v; if (fr) U.uReflTex.value = refl.texture; r.shadowMap.autoUpdate = false; U.fRef.value = fr; }
      cam.layers.enable(1); r.setRenderTarget(post.destino); r.clear(); r.render(esc, cam); cam.layers.disable(1); r.shadowMap.autoUpdate = true;
      const w = W / api.partes; r.setViewport(w * (o.parte || 0), 0, w, H); r.setScissor(w * (o.parte || 0), 0, w, H); r.setScissorTest(api.partes > 1);
      o.pasosHaz = fx.sombras ? api.nivel.haz : 0; post.dibujar(cam, o);
    },
  };
  return api;
}
