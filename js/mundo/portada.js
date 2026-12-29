// portada.js — La bienvenida: una sola imagen (herramientas/portada.py) que se mueve de verdad. Guarda a qué distancia está cada punto y hacia dónde mira,
// así que el mar ondula y el haz del faro ilumina casas, carretera y agua en su sitio. Es un rectángulo con un sombreador: va fluido en cualquier teléfono.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U } from './materiales.js';
import { luzRotulo } from '../nucleo/trailer.js';

export const VUELTA = 13; // segundos que tarda el faro; con dos haces, uno pasa por el rótulo cada seis y medio
export function crearPortada(D) {
  const v3 = (a) => ({ value: new THREE.Vector3(...a) }); let q = null, T = 4.2, D0 = null, lamp = 0;
  const imagen = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const textura = (b, color) => { const t = new THREE.Texture(b); t.flipY = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  async function carga() {
    const [j, c, n, z] = await Promise.all([fetch('datos/portada.json').then((r) => r.json()), ...['portada.jpg', 'portada_n.jpg', 'portada_z.png'].map((f) => imagen('fotos/' + f))]), l = document.createElement('canvas'); l.width = z.width; l.height = z.height; const x = l.getContext('2d', { willReadFrequently: true }); x.drawImage(z, 0, 0);
    const p = x.getImageData(0, 0, z.width, z.height).data, d = new Float32Array(z.width * z.height); for (let i = 0; i < d.length; i++) d[i] = 2 ** ((p[i * 4] * 16 + (p[i * 4 + 1] >> 4)) / 4095 * 13) - 1; const tz = new THREE.DataTexture(d, z.width, z.height, THREE.RedFormat, THREE.FloatType); tz.needsUpdate = true;
    lamp = Math.atan2(j.cam.ojo[0] - j.faro[0], j.cam.ojo[2] - j.faro[2]); D0 = c.width / c.height;
    q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tC: { value: textura(c, true) }, tN: { value: textura(n) }, tZ: { value: tz }, rui: U.uRuidoTex, ojo: v3(j.cam.ojo), der: v3(j.cam.der), arr: v3(j.cam.arr), del: v3(j.cam.del), lam: v3(j.faro), h: { value: new THREE.Vector2(Math.tan(j.cam.fov * Math.PI / 360) * D0, Math.tan(j.cam.fov * Math.PI / 360)) }, rec: { value: new THREE.Vector4(1, 1, 0, 0) }, tp: { value: 0 }, an: { value: 0 }, fz: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: `varying vec2 v; uniform sampler2D tC,tN,rui; uniform highp sampler2D tZ; uniform vec3 ojo,der,arr,del,lam; uniform vec2 h; uniform vec4 rec; uniform float tp,an,fz;
      const vec3 CAL=vec3(1.,.80,.50);
      vec3 rayo(vec2 u){ return del+der*(u.x*2.-1.)*h.x+arr*(1.-u.y*2.)*h.y; } // u: de arriba abajo
      float lejos(vec2 u){ return texelFetch(tZ,ivec2(clamp(u,0.,.9999)*vec2(textureSize(tZ,0))),0).r; }
      bool agua(vec2 u,float z,out vec3 p){ p=ojo+rayo(u)*z; return z<2600.&&abs(p.y)<.9&&texture2D(tN,u).g>.55; }
      // olas medianas que van hacia la costa: cresta afilada y valle ancho. xy: pendiente · z: altura, de 0 a 1
      vec3 ola(vec2 w){ vec3 o=vec3(0.); float des=texture2D(rui,w*.0042).r*6., t=0.; vec2 m=normalize(-del.xz); for(int i=0;i<4;i++){ float k=float(i), a=(k-1.)*.34+.12, f=.19*(1.+k*.55), g=1./(1.+k*k*.55); vec2 d=mat2(cos(a),sin(a),-sin(a),cos(a))*m; float s=dot(w,d)*f-tp*(1.15+.32*k)+des*(1.+k*.35), b=.5+.5*sin(s); o+=vec3(d*cos(s)*b*1.9,b*b*b)*g; t+=g; } vec2 g=texture2D(rui,w*.03+tp*vec2(.012,.008)).ra+texture2D(rui,w*.071-tp*vec2(.016,.011)).ar-1.; return vec3(o.xy*.62+g*.5,o.z/t); }
      float haz(vec3 p){ vec3 d=p-lam; float l=length(d.xz); return smoothstep(.978,.9995,abs(dot(d.xz/max(l,1.),vec2(sin(an),cos(an)))))*exp(-l*.0022)*smoothstep(6.,45.,l); }
      vec3 aire(vec3 d,float D){ vec3 r=lam-ojo, s=vec3(0.); for(int i=0;i<2;i++){ vec3 b=vec3(sin(an),-.035,cos(an))*(i==0?1.:-1.); b=normalize(b); float c=dot(d,b), n=max(1.-c*c,.0015), l=max((dot(r,d)*c-dot(r,b))/n,0.), t=max(dot(lam+b*l-ojo,d),0.); vec3 q=ojo+d*t-lam-b*l; float w=1.5+l*.055, e=length(q)/w; // punto del haz más cercano a la mirada
          float ni=.55+.9*texture2D(rui,(lam+b*min(l,300.)).xz*.0022+vec2(tp*.014,tp*.009)).a; s+=exp(-e*e*2.2)*(1.8*exp(-l*.035)+.62*exp(-l*.0045))/(sqrt(n)+.16)*smoothstep(-9.,9.,D-t)*ni; } return s*CAL; }
      void main(){ vec2 u=vec2(v.x,1.-v.y)*rec.xy+rec.zw; float z=lejos(u); vec3 r=rayo(u), d=normalize(r), P=ojo+r*z, p, c, n=texture2D(tN,u).rgb*2.-1.; n=normalize(der*n.x+arr*n.y-del*n.z); float D=length(r)*z, L=length(P-ojo); vec3 luz=vec3(0.);
        if(agua(u,z,p)){ float at=1./(1.+D*.0045)*mix(.35,1.,smoothstep(1100.,260.,D)); vec3 o=ola(p.xz); vec3 q=p+vec3(o.x,0.,o.y)*3.6-ojo; float k=dot(q,del); vec2 w=vec2(dot(q,der)/k/h.x*.5+.5,.5-dot(q,arr)/k/h.y*.5); vec3 p2; if(agua(w,lejos(w),p2)) c=texture2D(tC,w).rgb; else c=texture2D(tC,u).rgb;
          c=min(c,vec3(.17,.14,.23)+c*.25); // sin manchas claras: abajo no alumbra nada
          float cara=dot(o.xy,normalize(d.xz)); c*=mix(1.,(.50+1.9*o.z)*(1.-.60*clamp(cara,-1.,1.)),min(at*1.5,1.)); c+=vec3(.40,.34,.46)*smoothstep(.46,.80,o.z)*smoothstep(.40,.70,texture2D(rui,p.xz*.045+tp*.01).a+.18*texture2D(rui,p.xz*.21-tp*.02).r)*.38*at; n=normalize(vec3(-o.x*.30*at,1.,-o.y*.30*at));
          vec3 a=normalize(normalize(lam-p)-d); float es=pow(max(dot(n,a),0.),150.); luz+=CAL*es*.03*fz; // el agua no devuelve el haz: la única luz es la de arriba
        } else { c=texture2D(tC,u).rgb;
        if(z<2600.) luz+=CAL*haz(P)*(c*9.+.018)*(.22+.78*max(dot(n,normalize(lam-P)),0.))*fz; }
        luz+=aire(d,D)*.46*fz; vec3 e=normalize(lam-ojo); float q=length(d-e*dot(d,e)), k=pow(abs(dot(normalize((ojo-lam).xz),vec2(sin(an),cos(an)))),140.); luz+=CAL*(exp(-q*70.)*.7+k*(exp(-q*13.)*.95+exp(-abs(dot(d-e,arr))*260.)*exp(-q*5.)*1.2))*fz*step(-40.,D-distance(lam,ojo)); // la linterna, y el destello cuando mira hacia aquí
        c=1.-(1.-min(c,1.))*exp(-luz); c*=1.-.35*dot(v-.5,v-.5); c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)*.012,1.); }` }));
    await D.r.compileAsync(new THREE.Mesh(q._mesh.geometry, q.material), new THREE.PerspectiveCamera());
  }
  return {
    carga, get lista() { return !!q; }, get angulo() { return T / VUELTA * Math.PI * 2; }, luz: () => luzRotulo(T / VUELTA * Math.PI * 2, lamp),
    paso(dt, suave) {
      T += dt; const u = q.material.uniforms, W = innerWidth, H = innerHeight, k = W / H / D0; u.tp.value = T; u.an.value = T / VUELTA * Math.PI * 2;
      u.fz.value = suave ? 0.6 : 1; if (k > 1) u.rec.value.set(1, 1 / k, 0, (1 - 1 / k) * 0.4); else u.rec.value.set(k, 1, (1 - k) * (k < 0.6 ? 0.885 : 0.62), k < 0.6 ? -0.11 : 0); // de pie, el encuadre se va hacia el faro y lo baja al hueco que dejan los mapas
      const r = D.r; r.setRenderTarget(null); r.setViewport(0, 0, W, H); r.setScissorTest(false); q.render(r);
    },
  };
}
