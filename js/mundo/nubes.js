// nubes.js — Nubes con volumen. Se recorren una sola vez, al montar el mundo, y quedan en una lámina del cielo: en carrera cuestan una lectura.
import * as THREE from 'three';

const V = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mat = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: 'precision highp float; varying vec2 v;\n' + f, depthTest: false, depthWrite: false, toneMapped: false });

// Ruido de tres dimensiones que se repite: R bultos grandes, G grano para roer los bordes
const RUIDO = /* glsl */`uniform float z;
vec3 h3(vec3 p){ uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z); return vec3((uvec3(n)*uvec3(1597334673u,3812015801u,2798796415u))>>8)/16777215.; }
float celdas(vec3 p,float per){ vec3 i=floor(p), f=p-i; float m=1.; for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){ vec3 o=vec3(a,b,c), q=o+h3(mod(i+o,per))-f; m=min(m,dot(q,q)); } return 1.-sqrt(m); }
float grad(vec3 p,float per){ vec3 i=floor(p), f=p-i, u=f*f*f*(f*(f*6.-15.)+10.); float r=0.; for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int c=0;c<2;c++){ vec3 o=vec3(a,b,c); vec3 w=mix(1.-u,u,o); r+=dot(h3(mod(i+o,per)+57.)*2.-1.,f-o)*w.x*w.y*w.z; } return r; }
void main(){ vec3 p=vec3(v,z); float g=0.,a=.5,k=4.; for(int i=0;i<4;i++){ g+=a*grad(p*k,k); a*=.5; k*=2.; } g=clamp(g*.9+.5,0.,1.);
  float w=celdas(p*4.,4.)*.6+celdas(p*8.,8.)*.27+celdas(p*16.,16.)*.13, d=celdas(p*8.,8.)*.55+celdas(p*16.,16.)*.3+celdas(p*32.,32.)*.15;
  gl_FragColor=vec4(clamp((w+g*(1.-w)-.45)*2.,0.,1.),d,0.,1.); }`;

// Distancias en kilómetros. Sale: r luz del sol, g luz del cielo, b lo que ya tapa el aire, a lo opaca que es
const LAMINA = /* glsl */`uniform highp sampler3D tR; uniform vec3 sol; uniform vec4 par; uniform float pasos; // par: cuánto cubren, base, grosor, semilla
const float R=600.;
float corte(float y,float h){ return -R*y+sqrt(R*R*y*y+2.*R*h+h*h); }
float dens(vec3 p,bool fino){ float h=(length(p+vec3(0.,R,0.))-R-par.y)/par.z; if(h<0.||h>1.) return 0.; vec3 q=p+vec3(par.w,0.,par.w*.7);
  float zona=texture(tR,vec3(q.xz*.034,.37)).r, cu=clamp(par.x+(zona-.5)*1.5,0.,1.), g=smoothstep(0.,.10,h)*smoothstep(1.,.25,h);
  float d=texture(tR,q*vec3(.15,.19,.15)).r*mix(.55,1.,g)*step(.001,g); d=clamp((d-(1.-cu*.72))/(cu*.72+.001),0.,1.)*g; if(d<=0.||!fino) return d;
  float e=texture(tR,q*.62).g*.62+texture(tR,q*1.9).g*.38; e=mix(1.-e,e,clamp(h*5.,0.,1.)); return clamp((d-e*.38)/(1.-e*.38),0.,1.); }
float hg(float c,float g){ return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5); }
void main(){ float az=(v.x-.5)*6.2831853, y=v.y*v.y, c=sqrt(max(1.-y*y,0.)); vec3 d=vec3(cos(az)*c,y,sin(az)*c); float a=corte(y,par.y), b=corte(y,par.y+par.z), dt=(b-a)/pasos, T=1.; vec3 L=vec3(0.);
  float cs=dot(d,sol), fase=min(hg(cs,.72)*.35+hg(cs,-.15)*.75,3.2);
  for(float i=0.;i<pasos;i++){ float t=a+(i+.5)*dt; vec3 p=d*t; float n=dens(p,true); if(n<=0.) continue; float od=0.,s=.07; vec3 q=p; for(int j=0;j<6;j++){ q+=sol*s; od+=dens(q,j<3)*s; s*=1.55; }
    float luz=(exp(-od*13.)*.72+exp(-od*2.6)*.28)*mix(1.,1.-exp(-n*9.),.45), h=(length(p+vec3(0.,R,0.))-R-par.y)/par.z, w=T*(1.-exp(-n*dt*26.));
    L+=w*vec3(luz*fase,.42+.58*h,1.-exp(-pow(t*.06,1.4))); T*=exp(-n*dt*26.); if(T<.01){ T=0.; break; } }
  gl_FragColor=vec4(L,1.-T); }`;

let ruido; // el mismo para todos los mundos
export function hornearNubes(r, p, detalle) {
  const cam = new THREE.Camera(), qd = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), antes = r.getRenderTarget(); qd.frustumCulled = false;
  const op = { depthBuffer: false, wrapS: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }, pinta = (rt, capa) => { r.setRenderTarget(rt, capa); r.render(qd, cam); };
  if (!ruido) { ruido = new THREE.WebGL3DRenderTarget(64, 64, 64, { ...op, wrapT: THREE.RepeatWrapping }); ruido.texture.wrapR = THREE.RepeatWrapping; qd.material = mat({ z: { value: 0 } }, RUIDO); for (let i = 0; i < 64; i++) { qd.material.uniforms.z.value = (i + 0.5) / 64; pinta(ruido, i); } qd.material.dispose(); }
  const [w, h, n] = detalle ? [3072, 640, 72] : [1536, 384, 40], rt = new THREE.WebGLRenderTarget(w, h, { ...op, type: THREE.HalfFloatType }), c = p.cielo;
  qd.material = mat({ tR: { value: ruido.texture }, sol: { value: new THREE.Vector3(...p.sol.dir).normalize() }, par: { value: new THREE.Vector4(c.nubes, c.nubeBase ?? 1.1, c.nubeAlto ?? 1.7, c.nubeSem ?? 3) }, pasos: { value: n } }, LAMINA);
  rt.scissorTest = true; for (let i = 0; i < 16; i++) { rt.scissor.set(i * w / 16, 0, w / 16, h); pinta(rt); } // a tiras: de una vez, un teléfono puede dar la tarjeta por colgada
  rt.scissorTest = false; qd.material.dispose(); qd.geometry.dispose(); r.setRenderTarget(antes); rt.texture.dispose = () => rt.dispose(); return rt.texture;
}
