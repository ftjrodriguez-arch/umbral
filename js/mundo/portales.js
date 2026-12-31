// portales.js — El aro que se rasga en mitad de la vía y, dentro, el otro mundo. La «ventana» es una foto de ese punto hecha en la carga: no cuesta nada al correr.
import * as THREE from 'three';
import { abre } from '../nucleo/portales.js';

const RY = 7.6, MARGEN = 1.35, VX = 1.2, VY = 0.75; // medio alto del aro (m), aire para el brillo y tangentes del medio campo de la foto
const V = 'varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
const F = `uniform sampler2D vista; uniform float a,t,dentro; uniform vec3 color,fr,de; varying vec2 vU; varying vec3 vW;
void main(){
  vec2 p=(vU-.5)*${(2 * MARGEN).toFixed(2)};
  float k=clamp((a-.45)/.55,0.,1.), sx=max(smoothstep(.12,.55,a),.001), sy=(.025+.975*smoothstep(.45,.9,a))*(1.+.14*sin(k*3.1416)); // primero se rasga a lo ancho y luego se abre
  vec2 q=p/vec2(sx,sy); float g=atan(q.y,q.x), r=length(q)*(1.+.06*sin(g*7.+t*7.)+.04*sin(g*13.-t*11.)+.025*sin(g*23.+t*17.));
  float abierto=smoothstep(.12,.2,a), in_=smoothstep(1.,.96,r)*abierto*dentro, s=smoothstep(.55,1.,r);
  vec3 d=normalize(vW-cameraPosition); float z=max(dot(d,fr),.05);
  vec2 u=vec2(dot(d,de)/z/${VX.toFixed(2)}, d.y/z/${VY.toFixed(2)})*.5+.5;
  u=mix(u,.5+p*vec2(.42,.46),.65)+s*s*.05*vec2(sin(g*3.+r*9.-t*5.),cos(g*3.+r*9.-t*5.));
  float raya=max(0.,sin(g*4.+r*17.-t*10.));
  vec3 c=texture2D(vista,clamp(u,0.,1.)).rgb*.85+color*s*s*(.25+1.6*raya*raya*raya*s);
  float borde=exp(-abs(r-1.)*15.)*abierto, halo=exp(-abs(r-1.)*4.)*.45*abierto*step(1.,r), punto=exp(-dot(p,p)*45.)*smoothstep(0.,.08,a)*(1.-smoothstep(.25,.6,a));
  float raja=exp(-abs(p.y)*38.)*smoothstep(sx*1.25,0.,abs(p.x))*(1.-smoothstep(.45,.75,a))*smoothstep(.05,.2,a);
  vec3 luz=color*(borde*3.2+halo)+vec3(1.6)*borde*borde*borde*borde+(color*2.+3.)*(punto*2.+raja);
  gl_FragColor=vec4(c*in_+luz*(1.-smoothstep(1.2,${MARGEN.toFixed(2)},length(p))),in_);
}`;

export function crearPortales(t, ps, mundos, detalle) {
  const grupo = new THREE.Group(), RX = t.borde * 1.15, geo = new THREE.PlaneGeometry(2 * MARGEN * RX, 2 * MARGEN * RY), o = {};
  const L = ps.filter((p) => p.tipo !== 'corte').map((p) => { // los cortes de «Fin del Mundo» no llevan aro
    t.punto(p.s, 0, o);
    const rt = new THREE.WebGLRenderTarget(detalle ? 768 : 512, detalle ? 480 : 320, { type: THREE.HalfFloatType }), color = new THREE.Color(mundos[p.a].p.luzTunel);
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { vista: { value: rt.texture }, a: { value: 1 }, t: { value: 0 }, dentro: { value: 1 }, color: { value: color }, fr: { value: new THREE.Vector3(o.tx, 0, o.tz) }, de: { value: new THREE.Vector3(-o.tz, 0, o.tx) } } }));
    m.position.set(o.x, o.y + RY * 0.7, o.z); m.rotation.y = o.rumbo + Math.PI; m.renderOrder = 4; grupo.add(m);
    return { p, m, rt, color: [color.r * 4, color.g * 4, color.b * 4], x: o.x, y: o.y, z: o.z, tx: o.tx, tz: o.tz };
  });
  const cam = new THREE.PerspectiveCamera(2 * Math.atan(VY) * 180 / Math.PI, VX / VY, 0.5, 6000);
  return {
    grupo,
    // La foto de lo que se verá al otro lado: `vestir` pone el mundo de destino y devuelve su sol
    fotos(r, esc, vestir) {
      grupo.visible = false;
      for (const q of L) {
        const h = q.p.tipo === 'caida' ? q.p.alto + 3 : 6, sol = vestir(q.p.a, q.x, q.y, q.z);
        cam.position.set(q.x, q.y + h, q.z); cam.lookAt(q.x + q.tx * 10, q.y + h - 2, q.z + q.tz * 10);
        cam.updateMatrixWorld(); sol.paso(cam.position); // algo picada: por la ventana se ve la vía que espera
        r.setRenderTarget(q.rt); r.clear(); r.render(esc, cam);
      }
      grupo.visible = true;
    },
    // Antes de dibujar cada vista: se abre según lo que le falta a quien mira, y se cierra detrás
    paso(s, T, ojo) { for (const q of L) { const d = t.dif(q.p.s, s), a = abre(d), u = q.m.material.uniforms; q.m.visible = a > 0 && (d >= 0 || (ojo.x - q.x) * q.tx + (ojo.z - q.z) * q.tz > 3); /* ya cruzado, solo se ve si se mira atrás: pegado a la cámara rayaba la pantalla */ u.a.value = a; u.t.value = T; u.dentro.value = d > 0 ? 1 : 0; /* hasta el último fotograma: si no, por el aro se veía la vía vieja */ } },
    // Chispas que saltan del borde. Devuelve el índice del portal que se le está abriendo a quien mira, o −1
    chispas(ef, s, dt) {
      let cual = -1;
      for (const [i, q] of L.entries()) {
        const d = t.dif(q.p.s, s), a = abre(d); if (!(a > 0.15)) continue; if (d > 0) cual = i;
        for (let n = dt * 70 * a; n > Math.random(); n--) { const g = Math.random() * 6.283, x = Math.cos(g) * RX * Math.min(1, a * 2), y = q.y + RY * 0.7 + Math.sin(g) * RY * Math.max(0, a - 0.45) * 1.8; if (y > q.y) ef.chispas(q.x - q.tz * x, y, q.z + q.tx * x, -q.tz * Math.cos(g) * 7 - q.tx * 4, Math.sin(g) * 7, q.tx * Math.cos(g) * 7 - q.tz * 4, 1, q.color); }
      }
      return cual;
    },
    soltar() { geo.dispose(); for (const q of L) { q.rt.dispose(); q.m.material.dispose(); } grupo.removeFromParent(); },
  };
}
