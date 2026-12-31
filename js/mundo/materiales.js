// materiales.js — Un solo sombreador base (MeshStandardMaterial ampliado) para todo el mundo.
// Los efectos se encienden y apagan con uniformes compartidos: el cambio es instantáneo y no recompila nada.
import * as THREE from 'three';
import { crearAzar } from '../nucleo/util.js';

// El único foco del juego es el de tus faros: apuntan al suelo, así que de cerca dan poca luz. Sin esto quemaban a blanco al rival de delante
{ const L = THREE.ShaderChunk, de = 'light.color = spotLight.color * spotAttenuation;'; if (!L.lights_pars_begin.includes(de)) throw new Error('three.js cambió el foco'); L.lights_pars_begin = L.lights_pars_begin.replace(de, de.slice(0, -1) + ' * smoothstep( -4.0, 34.0, lightDistance );'); }

// Textura de ruido repetible: R manchas grandes, G grano fino, B grietas, A manchas medias
function texturaRuido(n = 256) {
  const az = crearAzar(7), dat = new Uint8Array(n * n * 4);
  const capa = (per) => { const v = Float32Array.from({ length: per * per }, az); return (x, y) => { const fx = x / n * per, fy = y / n * per, xi = Math.floor(fx), yi = Math.floor(fy); let u = fx - xi, w = fy - yi; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const q = (a, b) => v[(b % per) * per + a % per]; return (q(xi, yi) * (1 - u) + q(xi + 1, yi) * u) * (1 - w) + (q(xi, yi + 1) * (1 - u) + q(xi + 1, yi + 1) * u) * w; }; };
  const f = (pers) => { const c = pers.map(capa); return (x, y) => { let s = 0, a = 0.5, t = 0; for (const k of c) { s += a * k(x, y); t += a; a *= 0.55; } return s / t; }; };
  const r = f([4, 8, 16, 32, 64]), g = f([64, 128, 256]), a = f([8, 16, 32, 64, 128]);
  const pts = Array.from({ length: 90 }, () => [az() * n, az() * n]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let d1 = 1e9, d2 = 1e9; const wx = x + (a(x, y) - 0.5) * 26, wy = y + (r(y, x) - 0.5) * 26;
    for (const p of pts) { let dx = Math.abs(p[0] - wx), dy = Math.abs(p[1] - wy); if (dx > n / 2) dx = n - dx; if (dy > n / 2) dy = n - dy; const d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const i = (y * n + x) * 4, k = Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) / 3);
    const c = (v) => Math.max(0, Math.min(255, ((v - 0.5) * 1.7 + 0.5) * 255));
    dat[i] = c(r(x, y)); dat[i + 1] = c(g(x, y)); dat[i + 2] = k * 255; dat[i + 3] = c(a(x, y));
  }
  const t = new THREE.DataTexture(dat, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// Láminas fotográficas (herramientas/texturas.py): 10 superficies apiladas → textura por capas
export const CAPA = { asfalto: 0, revoque: 1, teja: 2, hierba: 3, roca: 4, hormigon: 5, arena: 6, nieve: 7, tierra: 8, piedra: 9 };
async function lamina(url, lado, color) {
  const b = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none' }), n = b.height / b.width, dat = new Uint8Array(lado * lado * 4 * n), c = document.createElement('canvas'); c.width = c.height = lado; const x = c.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < n; i++) { x.drawImage(b, 0, i * b.width, b.width, b.width, 0, 0, lado, lado); dat.set(x.getImageData(0, 0, lado, lado).data, i * lado * lado * 4); } b.close();
  const t = new THREE.DataArrayTexture(dat, lado, lado, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// Mientras llegan, un gris liso: la portada enseña una foto y no espera por ellas
let pedidas = null; const lisa = (r, g, b) => { const t = new THREE.DataArrayTexture(new Uint8Array(40).map((_, i) => [r, g, b, 255][i % 4]), 1, 1, 10); t.needsUpdate = true; return t; };
export const cargarTexturas = (lado) => pedidas ||= Promise.all([['color', true], ['relieve', false]].map(([n, c]) => lamina(`texturas/${n}${lado > 512 ? '' : '_512'}.jpg`, lado, c))).then(([c, r]) => { U.tCol.value = c; U.tRel.value = r; }).catch((e) => { pedidas = null; throw e; });

const v3 = () => ({ value: new THREE.Vector3() }), c3 = () => ({ value: new THREE.Color() }), f1 = (v = 0) => ({ value: v });
export const U = {
  uRuidoTex: { value: null }, uTiempo: f1(), uSolDir: v3(), uSolCol: c3(), uCielo: c3(), uMitad: f1(7), uLargo: f1(1000),
  fRuido: f1(1), fRug: f1(1), fFres: f1(1), fNorm: f1(1), fSss: f1(1), fCau: f1(1), fNie: f1(1), fOcl: f1(1), fRef: f1(1),
  nCol: c3(), nColSol: c3(), nPar: { value: new THREE.Vector4(0.002, 0, 0.02, 1) },
  uAgua: f1(-999), uCauFuerza: f1(0), uReflTex: { value: null }, uVivo: { value: null }, uVivoF: f1(0), uPint: f1(0.9), uLaca: f1(0.05), uSig: { value: new THREE.Vector4(1.2, 0.3, 0.6, 0.3) }, /* luz que sigue a la cámara: color, brillo, cantos y mínimo de noche */ uReflMat: { value: new THREE.Matrix4() }, uReflY: { value: new THREE.Vector4(0, 1, 0, 0) },
  uCalma: f1(0), /* suavizar destellos */ uOsc: { value: new THREE.Vector4(0, 0, 0, 0) }, uReflej: { value: new THREE.Vector2(0, 1) }, // oscurece (pistas de tierra): color que tapa el cielo y cuánto · reflejantes: fuerza de tus faros y luz del día
  uFaro: { value: new THREE.Vector4() }, uFaroC: c3(), // faro del mar: sitio y ángulo del haz; color y fuerza (negro: no hay)
  uTunel: { value: new THREE.Vector2(1e9, 1e9) }, uLuzTunel: c3(), uNieve: f1(0), tCol: { value: null }, tRel: { value: null },
  // Reflejo de las farolas en la carrocería: tramo de vía del jugador y rejilla de lámparas (cada, a los lados, altura, fuerza)
  uViaO: v3(), uViaT: { value: new THREE.Vector4(0, 1, 0, 0) }, uLamp: { value: new THREE.Vector4(38, 7, 8, 0) }, uLampCol: c3(), uRelleno: c3(), uLavaL: { value: new THREE.Vector2(0, 0) }, uInt: f1(0), // uInt: 1 = se ve la cabina; su interior recibe la luz que entra por los cristales
  uLluvia: { value: new THREE.Vector4() }, uRayoD: v3(), uEspVia: f1(0), uPerlas: f1(0), uViento: f1(0), uNCo: { value: 0 }, uCo: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uFr: { value: Array.from({ length: 6 }, () => new THREE.Vector2()) }, uBruA: c3(), uBruB: c3(), /* coches cercanos (x, z, rumbo), luz de freno y de faros de cada uno · bruma teñida por los neones */ uSonda: f1(0), uNivS: f1(5), uAire: f1(0), uSomN: f1(0), /* cuánto separa el aire los colores a lo lejos · sombra de las nubes en el suelo */ // uSonda: fuerza de la luz rebotada, leída del cubo a mucho desenfoque (nivel uNivS) · uLluvia: lo que cae, suelo mojado, cielo tapado, destello del rayo · uEspVia: el reflejo plano es el de la calzada · uPerlas: agua sobre la chapa · uViento: cuánto la empuja el aire hacia atrás (0 parado, 1 deprisa)
};
export function iniciarMateriales() { U.uRuidoTex.value = texturaRuido(); U.tCol.value = lisa(128, 128, 128); U.tRel.value = lisa(128, 128, 170); }

const COMUN = /* glsl */`
uniform sampler2D uRuidoTex, uReflTex; uniform samplerCube uVivo; uniform float uVivoF, uPint, uLaca; uniform vec4 uSig; uniform mat4 uReflMat; uniform vec4 uReflY, nPar; uniform vec2 uTunel;
uniform float uTiempo, fRuido, fRug, fFres, fNorm, fSss, fCau, fNie, fOcl, fRef, uAgua, uCauFuerza, uMitad, uLargo, uNieve;
uniform vec3 uSolDir, uSolCol, uCielo, nCol, nColSol, uLuzTunel, uViaO, uLampCol, uRelleno; uniform vec4 uViaT, uLamp; uniform float uInt, uEspVia, uPerlas, uViento, uSonda, uNivS, uAire, uSomN; uniform vec3 uBruA,uBruB; uniform vec4 uLluvia; uniform vec4 uFaro; uniform vec3 uFaroC; uniform vec2 uLavaL; // nivel de la lava y fuerza de su luz
uniform highp sampler2DArray tCol, tRel;
varying vec3 vMundo, vNorM;
float azar1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
// Anillos de las gotas al caer en el agua: inclinación de la superficie
vec2 anillos(vec2 p){ vec2 s=vec2(0.); for(int i=0;i<3;i++){ float k=float(i); vec2 q=p*(1.+.41*k)+k*.37, id=floor(q); float h=azar1(id+k*7.1), T=uTiempo*(1.1+.6*h)+h*17., t=fract(T); vec2 c=vec2(azar1(id+floor(T)*1.3+.2),azar1(id*1.7+floor(T)*.9+.6))*.5+.25, o=fract(q)-c; float d=length(o),r=t*.42; if(azar1(id+floor(T))<uLluvia.x) s+=o/max(d,.001)*sin((d-r)*58.)*smoothstep(.10,.0,abs(d-r))*(1.-t)*(1.-t); } return s; }
// Cráteres al azar en una cuadrícula: pendiente (xy) y altura (z), de -1 en el fondo a +.3 en el labio
vec3 crater(vec2 p){ vec2 id=floor(p), s=vec2(0.); float al=0.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 c=id+vec2(i,j); float h=azar1(c*.137+.31); if(h<.35) continue; vec2 o=p-c-vec2(azar1(c*.271+.7),azar1(c*.419+.2)); float R=.10+.34*(h-.35)*(h-.35)*2.4, d=length(o)/R; if(d>1.8) continue; float la=exp(-(d-1.)*(d-1.)*22.); al+=(d<1.?d*d-1.:0.)+.3*la; s+=o/max(length(o),1e-4)*((d<1.?2.*d:0.)-13.2*(d-1.)*la)*.42; } return vec3(s,al); }
float caustica(vec2 uv){
  vec2 p=mod(uv*6.2831,6.2831)-250., i=p; float c=1.;
  for(int n=0;n<4;n++){ float t=uTiempo*.7*(1.-(3.5/float(n+1)));
    i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x)); c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005))); }
  c=1.17-pow(c/4.,1.4); return min(pow(abs(c),8.),2.5);
}
float solNube(){ if(uSomN<=0.) return 1.; vec2 p=(vMundo.xz-uSolDir.xz*vMundo.y/max(uSolDir.y,.15))*.0007+uTiempo*vec2(.0022,.0013); return 1.-uSomN*smoothstep(.46,.66,texture2D(uRuidoTex,p).r*.7+texture2D(uRuidoTex,p*2.7).a*.3); }
vec3 aplicarNiebla(vec3 col){
  vec3 v=vMundo-cameraPosition; float L=length(v); vec3 dir=v/max(L,.001);
  float ll=1.-exp(-pow(L*nPar.x*.42,1.6)), f=ll; vec3 br=vec3(0.);
  if(fNie>.5){
    float k=exp(-nPar.z*(cameraPosition.y-nPar.y)), h=dir.y*L*nPar.z;
    float integ=abs(h)<.001?1.:(1.-exp(-h))/h;
    float banco=.72+.56*texture2D(uRuidoTex,vMundo.xz*.0031+vec2(uTiempo*.006,uTiempo*.003)).r;
    f=1.-exp(-nPar.x*L*(.35+k*integ*banco));
    if(uBruA.r+uBruB.g>0.){ vec4 q=texture2D(uRuidoTex,vMundo.xz*.0052+vec2(-uTiempo*.004,uTiempo*.002)); br=mix(uBruA,uBruB,smoothstep(.38,.62,q.a))*smoothstep(12.,90.,L)*exp(-max(vMundo.y-nPar.y-14.,0.)*.035)*(.35+q.r); }
  }
  f=min(f,nPar.w);
  vec3 c=mix(nCol,nColSol,(fNie>.5?1.:.0)*pow(max(dot(dir,uSolDir),0.),5.)*.9);
  // Dispersión: el aire se lleva antes el azul de lo lejano y lo devuelve como velo, así que cada sierra tiene su tono
  vec3 T=pow(vec3(1.-min(f,.999)),mix(vec3(1.),vec3(.62,1.,1.6),uAire*step(.5,fNie)));
  return col*T+c*(1.-T)+br*(1.-exp(-L*.008));
}
// Color fotográfico normalizado (media 1) y relieve de una capa
vec3 foto(float capa, vec2 uv){ return mix(vec3(1.),texture(tCol,vec3(uv,capa)).rgb*2.,fRuido); }
vec3 rel(float capa, vec2 uv){ vec3 t=texture(tRel,vec3(uv,capa)).rgb; return vec3(t.xy*2.-1.,t.z); }
// La misma capa a dos escalas y giros: rompe la repetición
vec3 foto2(float capa, vec2 uv, float k){ return mix(foto(capa,uv),foto(capa,vec2(uv.y,-uv.x)*.37+.31),k); }
vec3 relPared(float capa, float esc, vec3 n){ // relieve sobre pared, en el mundo
  bool x=abs(n.x)>abs(n.z); vec3 t=rel(capa,(x?vMundo.zy:vMundo.xy)*esc); return (x?vec3(0.,t.y,t.x):vec3(t.x,t.y,0.)); }
// Altura de ruido -> normal inclinada, en el plano que mejor mira a la superficie
vec3 relieve(vec3 n, float esc, float fuerza, int canal){
  vec3 a=abs(vNorM); vec2 p; vec3 ex, ey;
  if(a.y>a.x&&a.y>a.z){p=vMundo.xz;ex=vec3(1,0,0);ey=vec3(0,0,1);} else if(a.x>a.z){p=vMundo.zy;ex=vec3(0,0,1);ey=vec3(0,1,0);} else {p=vMundo.xy;ex=vec3(1,0,0);ey=vec3(0,1,0);}
  p*=esc; float e=1./256.;
  vec4 m=vec4(canal==0,canal==1,canal==2,canal==3);
  float h0=dot(texture2D(uRuidoTex,p),m), hx=dot(texture2D(uRuidoTex,p+vec2(e,0)),m), hy=dot(texture2D(uRuidoTex,p+vec2(0,e)),m);
  return normalize(n-mat3(viewMatrix)*((hx-h0)*ex+(hy-h0)*ey)*fuerza*fNorm);
}
vec3 reflejoPlano(vec2 empuje, float rug){
  vec4 q=uReflMat*vec4(vMundo,1.); vec2 uv=q.xy/q.w+empuje; vec3 c=vec3(0.); float w=0.;
  float g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5, niv=clamp(log2(rug*14.),0.,4.5); // con pocas muestras sueltas una línea de luz se veía repetida: niveles de detalle y un poco de azar
  for(int i=-3;i<=3;i++){ float k=float(i)+g; vec2 o=vec2(k*rug*.006,(k+.5)*rug*.055); float p=1.-abs(k)*.2; c+=min(textureLod(uReflTex,clamp(uv+o,.002,.998),niv).rgb,vec3(9.))*p; w+=p; }
  return c/w;
}`;

// La carrocería, los cristales y los cromados reflejan lo que tienen alrededor de verdad (dibujo.js); lo muy rugoso sigue con el entorno fijo
const VIVO = `{ float kv=uVivoF*smoothstep(.7,.4,material.roughness); vec3 rv=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);
  if(kv>0.) radiance=mix(radiance,min(textureLod(uVivo,rv,pow(material.roughness,.75)*7.).rgb,vec3(12.))*1.25,kv);
  #ifdef USE_CLEARCOAT
    vec3 rc=inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix); clearcoatRadiance=mix(clearcoatRadiance,min(textureLod(uVivo,rc,.6).rgb,vec3(12.))*1.25,uVivoF);
  #endif
}`;

// La sombra de las nubes apaga solo el sol, no las farolas ni los faros
const LUZ_NUBE = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', '$&\n\t\tdirectLight.color*=solNube();');

// Ondas de las gotas en los charcos, y el agua que el viento riza
const CHARCOS = `if(uLluvia.x>0.&&char_>.02){ float cr=length(vMundo-cameraPosition); if(cr<17.) nor=normalize(nor+mat3(viewMatrix)*vec3(anillos(w*2.6),0.).xzy*.55*char_*smoothstep(17.,5.,cr)*fNorm); }
    if(uTipoP==1||uLluvia.y>0.){ vec2 q=w*.35; float o=texture2D(uRuidoTex,q+uTiempo*vec2(.21,.13)).g-texture2D(uRuidoTex,q*1.3-uTiempo*vec2(.17,.2)).g; nor=normalize(nor+mat3(viewMatrix)*vec3(o,0.,o)*.07*char_*fNorm); }`;

// Trozos por tipo de superficie. Cada uno puede cambiar: color, rug (rugosidad), nor (normal de vista), luz (luz añadida al final)
// Centelleo de la nieve: granos sueltos que destellan y se apagan al moverse la cámara
const BRILLO = `if(uNieve>0.){ vec3 ve=cameraPosition-vMundo; float d=length(ve); if(d<45.){ vec3 v=ve/d; vec2 g=vMundo.xz*11., c=floor(g); float h=azar1(c*.137), on=step(.965,fract(h*7.3+dot(v,vec3(9.,17.,13.))+dot(c,vec2(.31,.17)))); 
    luz+=uNieve*on*step(.55,h)*smoothstep(.42,.05,length(fract(g)-.5))*smoothstep(45.,12.,d)*smoothstep(.32,.6,dot(diffuseColor.rgb,vec3(.333)))*(uSolCol*1.6+uCielo)*2.6; } }`;

const TIPOS = {
  // Pájaro: bate las alas a rachas y luego planea. Posado (alas encogidas por la escala) no se mueve
  ave: { cabV: 'uniform float uTiempo;', mueve: '{ float i=float(gl_InstanceID), a=abs(position.x), T=uTiempo*(8.+mod(i,3.))+i*1.7, r=smoothstep(-.35,.25,sin(uTiempo*.7+i*1.1)), v=smoothstep(.5,.9,length(instanceMatrix[0].xyz)/length(instanceMatrix[1].xyz)); transformed.y+=v*a*(.16+r*(.55*sin(T)+.35*max(a-.55,0.)*sin(T-1.1))); }' },
  basico: {},
  coche: {
    cab: 'varying vec3 vObj,vNob; varying mat3 vGiro;', cabV: 'varying vec3 vObj,vNob; varying mat3 vGiro;', vert: 'vObj=position; vNob=normal; vGiro=mat3(viewMatrix)*mat3(modelMatrix);',
    nor: `
    #ifdef USE_CLEARCOAT
    if(uPerlas>0.){ vec3 an=abs(vNob); vec2 pp; vec3 ex,ey; if(an.y>an.x&&an.y>an.z){ pp=vObj.xz; ex=vec3(1.,0.,0.); ey=vec3(0.,0.,1.); } else if(an.x>an.z){ pp=vObj.zy; ex=vec3(0.,0.,1.); ey=vec3(0.,1.,0.); } else { pp=vObj.xy; ex=vec3(1.,0.,0.); ey=vec3(0.,1.,0.); }
      // Agua sobre la chapa: una película que corre, regueros en los costados y pocas gotas, agrupadas y de tamaños distintos. Cada una se va cuando ocupa pocos píxeles: si no, se ven cuadradas
      float cer=smoothstep(12.,5.,length(vViewPosition))*uPerlas*fNorm, px=max(length(dFdx(pp)),length(dFdy(pp))); vec2 s=vec2(0.); bool lado=an.x>an.y&&an.x>an.z, techo=an.y>an.x&&an.y>an.z;
      vec2 cae=lado?normalize(mix(vec2(0.,-1.),vec2(-1.,-.12),uViento)):techo?vec2(0.,-1.):vec2(0.,-1.), tr=vec2(-cae.y,cae.x); float co=techo?uViento:1., A=dot(pp,cae), B=dot(pp,tr);
      if(cer>0.){ vec2 f=pp*1.7-cae*uTiempo*(.05+.5*uViento)*co; vec4 n1=texture2D(uRuidoTex,f*.35), n2=texture2D(uRuidoTex,f*.9+.4); s+=(vec2(n1.a,n2.a)-.5)*.085;
        float grupo=smoothstep(.44,.62,texture2D(uRuidoTex,pp*.16+.17).r)*(techo?1.:.55);
        for(int i=0;i<2;i++){ float fr=i==0?17.:41.; vec2 q=pp*fr+float(i)*7.3, id=floor(q); float h=azar1(id*.37+float(i)*3.1), h2=azar1(id*.71+2.3); vec2 o=fract(q)-.5-(vec2(h,azar1(id*.53))-.5)*.5; o.x*=1.+.25*h2; float r=mix(.10,.27,h*h), d=length(o)/r; if(h2<(i==0?.34:.5)*grupo&&d<1.) s+=o/r*3.1*(1.-d*d)*smoothstep(.12,.04,px*fr)*(i==0?1.:.6); }
        if(co>.1&&!(an.z>an.x&&an.z>an.y)){ float b=B*6.+.35*texture2D(uRuidoTex,vec2(A*.22,floor(B*6.)*.13)).a, c=floor(b), h=azar1(vec2(c,3.7)), e=fract(b)-.5-(h-.5)*.4, v=fract(A*(.55+.4*h)-uTiempo*(.10+.5*h)*(.35+2.2*uViento)+h*9.), cola=smoothstep(.0,.05,1.-v)*smoothstep(.45,1.,v), w=mix(.03,.075,smoothstep(.93,.99,v)); if(h>.35) s+=tr*e/w*exp(-e*e/(w*w))*.85*cola*co*smoothstep(.10,.03,px*6.); }
      }
      nor=normalize(nor+vGiro*(ex*s.x+ey*s.y)*.55*cer); nonPerturbedNormal=nor; }
    #endif`,
    luz: `vec3 rell=uRelleno;
    #ifdef USE_CLEARCOAT
      rell+=vec3(dot(uCielo,vec3(.333)))*uPint*uVivoF; luz+=min(textureLod(uVivo,inverseTransformDirection(reflect(-viV,normalize(normal)),viewMatrix),.4).rgb,vec3(6.))*uLaca*uVivoF*clearcoat; // laca más viva que la real, como en los juegos de carreras
      { vec3 nW=(vec4(normalize(normal),0.)*viewMatrix).xyz, vW=normalize(cameraPosition-vMundo), rW=reflect(-vW,nW); float lc=dot(uCielo,vec3(.333)); vec3 kc=mix(vec3(lc),uCielo,.4)+uSig.w; // panel de luz detrás y por encima de la cámara: la trasera nunca queda negra a contraluz
        float pa=smoothstep(.02,.28,rW.y)*smoothstep(.95,.5,rW.y)*smoothstep(.1,.75,dot(normalize(rW.xz+1e-4),normalize(vW.xz))), ca=smoothstep(.05,.4,length(fwidth(nW)))*smoothstep(-.3,.6,nW.y);
        luz+=kc*(diffuseColor.rgb*uSig.x*max(dot(nW,normalize(vW+vec3(0.,.45,0.))),0.)+(pa*uSig.y+ca*uSig.z)*clearcoat*mix(vec3(1.),diffuseColor.rgb*4.,.35)); }
    #else
      if(roughnessFactor<.1) luz+=min(textureLod(uVivo,inverseTransformDirection(reflect(-viV,normalize(normal)),viewMatrix),.4).rgb,vec3(6.))*uLaca*uVivoF;
    #endif
    luz+=diffuseColor.rgb*rell*(.55+.45*(vec4(normal,0.)*viewMatrix).y)*(1.+uInt*step(length(vMundo-cameraPosition),1.7)*2.2);
    if(uLamp.w>0.&&roughnessFactor<.5){ vec3 nw=(vec4(normalize(normal),0.)*viewMatrix).xyz, rw=reflect(normalize(vMundo-cameraPosition),nw);
      if(rw.y>.05){ vec3 h=vMundo+rw*((uLamp.z-(vMundo.y-uViaO.y))/rw.y)-uViaO; float al=dot(h.xz,uViaT.xy)+uViaT.z, tr=abs(dot(h.xz,vec2(-uViaT.y,uViaT.x))+uViaT.w)-uLamp.y; float a=(fract(al/uLamp.x+.5)-.5)*uLamp.x;
        float fo=smoothstep(3.4,1.4,abs(a))*smoothstep(1.5,.35,abs(tr)); luz+=uLampCol*fo*uLamp.w*(.07+.93*pow(1.-max(dot(normalize(normal),viV),0.),4.))*(1.-roughnessFactor*1.6); } }`,
    fin: 'gl_FragColor.a=0.;' }, // alfa 0 = no se emborrona con la velocidad
  terreno: {
    cabV: 'attribute float aSom; varying float vSom;', vert: 'vSom=aSom;', // sombra larga calculada al montar el mundo (0 si la malla no la trae)
    cab: 'varying float vSom; uniform float tCra; uniform vec3 tPiso,tRoca,tAlto,tExtra; uniform vec4 tPar; uniform vec3 tCap; uniform float tTer; uniform vec2 tOnda; // tOnda: rizos de viento o corriente (por metro, fuerza) · tPar x: pendiente de roca, y: altura de tAlto, z: estratos, w: brillo',
    color: `
    float r1=texture2D(uRuidoTex,vMundo.xz*.0117).r, r2=texture2D(uRuidoTex,vMundo.xz*.083+.3).a, r3=texture2D(uRuidoTex,vMundo.xz*.41).g;
    vec2 pl=abs(vNorM.x)>abs(vNorM.z)?vMundo.zy:vMundo.xy; float rv=texture2D(uRuidoTex,pl*.05).a, rw=texture2D(uRuidoTex,pl*.011).r;
    float roca=smoothstep(tPar.x+.1,tPar.x-.1,vNorM.y+(r2-.5)*.35*fRuido);
    vec3 piso=mix(tPiso,tExtra,smoothstep(.42,.62,mix(.4,r1*.6+r2*.4,fRuido)));
    piso=mix(piso,tAlto,smoothstep(tPar.y-9.,tPar.y+9.,vMundo.y+(r1-.5)*50.*fRuido));
    vec3 ro=tRoca*mix(1.,.55+rv*.9,fRuido);
    if(tPar.z>0.){ float b=vMundo.y*.16+rw*2.2; float e=texture2D(uRuidoTex,vec2(b*.09,.37)).a; ro*=mix(1.,mix(.35,1.75,smoothstep(.3,.7,e)),fRuido); ro=mix(ro,tExtra*1.05,.7*fRuido*smoothstep(.55,.62,texture2D(uRuidoTex,vec2(b*.05,.8)).r)); }
    vec3 col=mix(piso*mix(1.,.72+.56*(r2*.55+r3*.45),fRuido),ro,roca);
    float dt=length(vMundo-cameraPosition), lj=smoothstep(60.,420.,dt); vec2 up=vMundo.xz*.17; float mz=smoothstep(.42,.62,r1*.6+r2*.4);
    vec3 fp=mix(foto2(tCap.x,up,.35+.4*r2),foto2(tCap.z,up*1.2,.4),mz*.8); fp=mix(fp,foto(tCap.x,vMundo.xz*.021),lj*.65);
    bool px=abs(vNorM.x)>abs(vNorM.z); vec2 uw=px?vMundo.zy:vMundo.xy; vec3 fr=mix(foto(tCap.y,uw*.085),foto(tCap.y,uw*.019+.4),.35+.45*lj);
    col*=mix(fp,fr*fr*.9+.1,roca);
    if(tTer>0.){ float bt=fract(vMundo.y/tTer+r1*.5), pd=smoothstep(.04,.14,1.-vNorM.y)*(1.-roca)*step(3.,vMundo.y); float mu=smoothstep(.0,.05,bt)*smoothstep(.3,.24,bt); col=mix(col,vec3(.42,.36,.27)*fr,mu*pd*.8); col*=1.-.4*smoothstep(.3,.36,bt)*smoothstep(.6,.36,bt)*pd; }
    vec3 cr=vec3(0.); if(tCra*fNorm>0.&&dt<420.){ cr=crater(vMundo.xz*.052)*smoothstep(420.,160.,dt); if(dt<130.) cr+=crater(vMundo.xz*.19+7.3)*.8*smoothstep(130.,45.,dt); if(dt<34.) cr+=crater(vMundo.xz*.71+3.1)*.6*smoothstep(34.,12.,dt); cr*=(1.-roca)*fNorm; col*=1.+cr.z*.5; }
    col*=1.-.93*vSom;
    vec2 rz=vec2(0.); if(tOnda.y>0.&&dt<150.){ float fo=dot(vMundo.xz,vec2(.83,.56))*tOnda.x+(r1-.5)*19.+(r2-.5)*4., en=tOnda.y*(1.-roca)*smoothstep(.34,.56,r1*.5+r2*.5)*(1.-smoothstep(.6,2.2,fwidth(fo)))*smoothstep(150.,60.,dt)*fNorm;
      col*=1.+en*.5*sin(fo+.5*sin(fo)); rz=vec2(.83,.56)*(cos(fo)+.35*cos(fo*2.+.6))*en; }
    diffuseColor.rgb=col;`,
    rug: 'rug=mix(.95,mix(.98,tPar.w,smoothstep(.45,.75,r2)*(1.-roca)),fRug);',
    nor: 'nor=relieve(nor,mix(.09,.05,roca),mix(1.4,3.6,roca),3); { vec3 tp=rel(tCap.x,up); vec3 dn=mix(vec3(tp.x,0.,tp.y)*.8,relPared(tCap.y,.085,vNorM)*1.3,roca); nor=normalize(nor+mat3(viewMatrix)*dn*fNorm*(1.-lj*.6)); } nor=normalize(nor-mat3(viewMatrix)*(vec3(cr.x,0.,cr.y)*1.5+vec3(rz.x,0.,rz.y)*.6));',
    sss: '(1.-roca)*uNieve', luz: BRILLO,
  },
  calzada: {
    cab: 'uniform float aCebra, aGri; uniform int uNCo; uniform vec4 uCo[6]; uniform vec2 uFr[6]; uniform sampler2D uParches; uniform vec3 aBase,aLinea,aCob; uniform vec4 aPar; uniform int uTipoP; uniform float aMate; varying vec2 vPis; // aPar: mojado, cobertura, desgaste de las líneas, rodadas',
    cabV: 'varying vec2 vPis;', vert: 'vPis=uv;',
    color: `
    float S=vPis.x, D=vPis.y; vec2 w=vMundo.xz;
    float r1=texture2D(uRuidoTex,w*.021).r, r2=texture2D(uRuidoTex,w*.13).a, r3=texture2D(uRuidoTex,w*.9).g, gri=texture2D(uRuidoTex,w*.045).b;
    float par=texture2D(uParches,vec2(S/uLargo,D/(2.*uMitad)+.5)).r; par=smoothstep(.25,.7,par+(r2-.5)*.5*fRuido);
    vec3 col=aBase*mix(1.,.66+.4*r1+.3*r2,fRuido)*mix(1.,.72+.56*r3,fRuido);
    col*=mix(1.,.7,(1.-smoothstep(.0,.35,gri))*fRuido*smoothstep(.45,.6,r1));
    float ca=uMitad>10.?(uMitad-.35)/3.:uMitad*.5, carril=abs(fract((D+uMitad)/ca-.5)*2.-1.); // rodadas oscuras
    col*=1.-.22*aPar.w*fRuido*smoothstep(.5,.15,abs(carril-.5));
    float aa=max(fwidth(D),.008);
    float lin=1.-smoothstep(.07,.07+aa,abs(abs(D)-(uMitad-.35)));
    if(uMitad>10.){ float q=abs(D), k=min(abs(q-ca),abs(q-2.*ca)); lin=max(lin,max((1.-smoothstep(.075,.075+aa,k))*step(fract(S/9.),.45),1.-smoothstep(.07,.07+aa,abs(q-.17)))); } // seis carriles, con doble línea en medio
    else lin=max(lin,(1.-smoothstep(.065,.065+aa,abs(D)))*step(fract(S/9.),.45));
    if(aCebra>0.){ float q=mod(S,aCebra); lin=mix(lin,smoothstep(.5+aa,.5-aa,abs(fract(D/1.3)-.5)*2.)*step(abs(D),uMitad-.7),step(q,3.8)); lin=max(lin,step(abs(q-aCebra+1.2),.22)*step(abs(D),uMitad-.7)); } // paso de cebra y línea de parada
    lin*=mix(1.,smoothstep(.28,.5,r2*.6+r3*.5+aPar.z),fRuido);
    col=mix(col,aLinea,lin*.9);
    float cob=smoothstep(.58,.82,aPar.y*(.62+.38*smoothstep(uMitad*.35,uMitad,abs(D)))+(r1*.55+r2*.45-.5)*.75*fRuido);
    col=mix(col,aCob*mix(1.,.78+.4*r3,fRuido),cob);
    if(uTipoP==0) col*=1.-.5*par; else if(uTipoP==1) col*=1.-.62*par; else if(uTipoP==2) col=mix(col,vec3(.03,.055,.08)+.05*gri,par*.92); else col=mix(col,aCob*.9,par*.9);
    vec2 ua=vec2(D,S)*.23; vec3 fa=foto2(0.,ua,.45); col*=mix(max(fa,vec3(.68)),vec3(1.),cob*.7); col*=mix(vec3(1.),foto2(uTipoP==0?8.:6.,vMundo.xz*.3,.3),cob*.8);
    float dentro=smoothstep(uTunel.x-6.,uTunel.x+16.,S)*(1.-smoothstep(uTunel.y-22.,uTunel.y+6.,S));
    if(aGri>0.){ vec2 g=w*.047+(vec2(r2,r1)-.5)*.11; float n1=texture2D(uRuidoTex,g).r, n2=texture2D(uRuidoTex,g*2.7+.4).a, an=fwidth(n1)*1.2+.006;
      float gr=max(smoothstep(an+.008,an*.4,abs(n1-.5)),.7*smoothstep(fwidth(n2)+.012,0.,abs(n2-.5))*smoothstep(.45,.6,r1)); float cer=smoothstep(130.,45.,length(vMundo-cameraPosition)); col*=1.-.75*gr*mix(.4,1.,cer); }
    if(uTipoP==4){ vec2 g=vec2(D/1.7,S/2.6); g.y+=.5*mod(floor(g.x),2.); vec2 id=floor(g), q=abs(fract(g)-.5); float an=max(fwidth(D),fwidth(S))*.5+.012; float junta=max(smoothstep(.5-an,.5,q.x),smoothstep(.5-an*.7,.5,q.y)); col*=(.82+.36*azar1(id*vec2(.13,.71)))*(1.-.45*junta*smoothstep(160.,40.,length(vMundo-cameraPosition))); }
    diffuseColor.rgb=col;`,
    rug: `float ll=uLluvia.y*(1.-dentro), moj=max(aPar.x*(1.-dentro),ll*.95);
    float char_=uTipoP==1?max(par,smoothstep(.5,.75,r1)*.55)*(1.-dentro):uTipoP==2?par:0.;
    char_=max(char_,max(par,smoothstep(.56-.10*uLluvia.x,.70,r1*.7+r2*.3)*.85)*smoothstep(.15,.9,ll)); diffuseColor.rgb*=1.-ll*(.42+.25*char_); if(uTipoP!=1) cob*=1.-.7*ll;
    rug=mix(.86,mix(mix(.82,.58,r2),.3,moj*(1.-cob*.6)),fRug); rug=mix(rug,.05,char_*fRug);`,
    nor: `{ vec3 ta=rel(0.,ua); vec3 la=normalize(cross(vec3(0.,1.,0.),vNorM)+vec3(1e-4,0.,0.)); nor=normalize(nor+mat3(viewMatrix)*vec3(ta.x,0.,ta.y)*.55*(1.-moj*.45)*(1.-.5*ll)*(1.-char_)*fNorm); } if(uTipoP!=1) nor=relieve(nor,.045,.16*(1.-char_)*(1.-.88*ll),2);
    ${CHARCOS}`,
    luz: `
    ${BRILLO}
    luz=max(luz-reflectedLight.directSpecular*aMate,0.); // con el Sol bajo y de frente, la calzada seca se quemaba
    { vec3 vi=normalize(vViewPosition); float ct=max(dot(normalize(normal),vi),0.), F=.03+.97*pow(1.-ct,5.);
      float m=max(char_,moj*(.55+.2*uLluvia.y))*fRef*uEspVia; vec3 nw=(vec4(normal,0.)*viewMatrix).xyz;
      if(m>.01) luz+=reflejoPlano(nw.xz*vec2(.06,.05),rug*2.2)*F*m*(1.15+.5*uLluvia.y);
      // Rojo de los pilotos y blanco de los faros sobre la calzada: en mojado se alargan
      for(int i=0;i<6;i++){ if(i>=uNCo) break; vec2 o=w-uCo[i].xy; float os=clamp(uFr[i].y-1.,0.,1.); /* a oscuras (pistas de tierra), más largo y más ancho */ if(dot(o,o)>1100.+1700.*os) continue; float la=dot(o,uCo[i].zw), an=dot(o,vec2(-uCo[i].w,uCo[i].z)), at=-la-1.9, de=la-2.2, mo=max(char_,moj);
        float r=smoothstep(-.9,.5,at)*exp(-max(at,0.)*mix(.8,.42,mo))*exp(-an*an/(1.3+max(at,0.)*.16))*uFr[i].x; float b=smoothstep(-.4,2.,de)*exp(-max(de,0.)*(.085-.045*os))*exp(-an*an/((1.1+max(de,0.)*.55)*(1.+2.*os)))*uFr[i].y*(1.-os*smoothstep(28.,50.,de));
        luz+=vec3(1.,.035,.02)*r*(diffuseColor.rgb*2.2+.05+.30*mo*(1.-rug)*(.6+.8*r2))+vec3(1.,.93,.8)*b*(diffuseColor.rgb*1.6+.02+.05*mo); }
      if(aGri>0.){ vec2 g=w*.047+(vec2(r2,r1)-.5)*.11; float n1=texture2D(uRuidoTex,g).r, br=smoothstep(.55,.72,texture2D(uRuidoTex,w*.009+.6).r); // brasas en el fondo de las grietas, a manchas
        luz+=vec3(2.6,.5,.04)*smoothstep(fwidth(n1)+.008,0.,abs(n1-.5))*br*(.7+.3*sin(uTiempo*1.3+r2*30.))*smoothstep(140.,40.,length(vMundo-cameraPosition))*(1.-dentro); }
      float lamp=pow(.5+.5*cos(S*6.2831/14.),2.)*.75+.35;
      luz=mix(luz,diffuseColor.rgb*uLuzTunel*lamp*2.6+uLuzTunel*.05*lamp,dentro*.93); }`,
    ao: '1.-.45*smoothstep(uMitad-.2,uMitad+1.6,abs(D))',
  },
  // Hormigón de las ruinas. uv en metros sobre la fachada (negativo: forjado, pilar o hierro): ventanas rotas, hollín y algún cuarto ardiendo
  ruina: {
    cabV: 'varying vec2 vUr; varying float vSemR;', vert: 'vUr=uv; vSemR=0.;\n#ifdef USE_INSTANCING\nvSemR=fract((instanceMatrix[3].x+instanceMatrix[3].z)*.0137);\n#endif',
    cab: 'varying vec2 vUr; varying float vSemR;',
    color: `float mu=texture2D(uRuidoTex,(abs(vNorM.x)>abs(vNorM.z)?vMundo.zy:vMundo.xy)*vec2(.07,.03)).a, mg=texture2D(uRuidoTex,vMundo.xz*.33+vMundo.y*.21).g; vec3 emiR=vec3(0.); float vid=0.;
    diffuseColor.rgb*=foto2(5.,(abs(vNorM.x)>abs(vNorM.z)?vMundo.zy:vMundo.xy)*.24,.3)*mix(1.,.4+.85*mu+.3*mg,fRuido);
    if(vUr.x>=0.){ vec2 cel=vec2(2.4,3.6), q=vUr/cel, id=floor(q), f=(q-id)*cel; float sm=floor(vSemR*64.+.5), h=azar1(id*.173+sm*.113), h2=azar1(id*.41+sm*.057); float px=max(fwidth(vUr.x),fwidth(vUr.y))+.01, lejos=smoothstep(.5,1.8,px);
      float rot=step(.62,h2)*.45*(abs(fract(f.y*1.9+f.x*.7+h*7.)-.5)+abs(fract(f.x*2.6-f.y*.9+h*3.)-.5)-.5); float hu=smoothstep(-px,px,.72+rot-abs(f.x-1.2))*smoothstep(-px,px,1.05+rot-abs(f.y-1.75));
      float ard=step(.89,h); vec3 dentro=vec3(.014,.012,.012)+vec3(.05,.06,.065)*step(h,.22);
      diffuseColor.rgb*=1.-.55*ard*smoothstep(3.3,2.4,f.y)*smoothstep(1.4,3.,f.y); // hollín sobre la ventana que arde
      diffuseColor.rgb=mix(diffuseColor.rgb,dentro,hu*(1.-lejos*.55)); vid=hu;
      float lla=.5+.22*sin(vUr.x*3.1+uTiempo*5.+h*40.)*sin(vUr.y*2.3-uTiempo*7.)+.13*sin(vUr.x*7.3-uTiempo*4.); emiR=vec3(2.6,.6,.07)*ard*mix(hu*smoothstep(.25,.7,lla+(1.4-f.y)*.35),.22,lejos)*2.2; }`,
    rug: 'rug=mix(.92,1.,vid);', nor: 'nor=relieve(nor,.2,1.1*(1.-vid),3);', luz: 'luz=mix(luz,diffuseColor.rgb*.5,vid)+emiR;',
  },
  edificio: { // uE: x modo (0 pueblo, 1 rascacielos), y luz de ventanas. Todo se mide en metros sobre la propia fachada: las ventanas nunca se cortan en la esquina.
    cab: 'uniform vec2 uE; varying vec2 vSem; varying vec4 vE; varying vec3 vTan; // vE: a lo ancho, desde arriba, ancho, alto',
    cabV: 'varying vec2 vSem; varying vec4 vE; varying vec3 vTan;',
    vert: `vSem=vec2(0.); vE=vec4(0.,0.,1.,1.); vTan=vec3(1.,0.,0.);
      #ifdef USE_INSTANCING
        { vec3 es_=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); bool lx=abs(normal.x)>.5; float an_=lx?es_.z:es_.x;
          vSem=instanceMatrix[3].xz; vE=vec4((lx?position.z:position.x)*an_+an_*.5,(1.-position.y)*es_.y,an_,es_.y); vTan=normalize(lx?instanceMatrix[2].xyz:instanceMatrix[0].xyz); }
      #endif`,
    color: `
    float esPared=step(abs(vNorM.y),.5), sem=azar1(floor(vSem)*.137), sem2=fract(sem*17.31), vidrio=0., cav=1.; vec3 emi=vec3(0.);
    vec3 dV=normalize(vMundo-cameraPosition); float dn=max(dot(-dV,normalize(vNorM)),.1); vec2 dt=vec2(dot(dV,vTan),-dV.y)/dn; dt=clamp(dt,vec2(-5.),vec2(5.));
    float px=max(fwidth(vE.x),fwidth(vE.y))+.004, lejos=smoothstep(.22,1.,px); float mr=texture2D(uRuidoTex,vE.xy*.045+sem).a;
    vec2 uf=vE.xy*.22+sem*7.; float capaF=uE.x<.5?1.:5.;
    if(uE.x<.5){
      vec2 q=vec2(vE.x,vE.y-.62); float cols=max(1.,floor(vE.z/2.75)); vec2 cel=vec2(vE.z/cols,3.1), id=floor(q/cel), p=(q/cel-id-.5)*cel; float h=azar1(id*.173+sem*3.1), h2=azar1(id*.311+sem);
      vec2 hw=vec2(.44,.76); float hay=step(.12,h2)*step(0.,q.y)*esPared; vec2 pg=p+dt*.22;
      #define CAJA(P,H) (smoothstep(-px,px,(H).x-abs((P).x))*smoothstep(-px,px,(H).y-abs((P).y)))
      float hueco=CAJA(p,hw)*hay, cris=hueco*CAJA(pg,hw), marco=CAJA(p,hw+vec2(.12))*hay*(1.-hueco), alf=CAJA(p-vec2(0.,hw.y+.1),vec2(hw.x+.24,.07))*hay;
      float cerr=step(.86,h2), xs=abs(p.x)-(hw.x+.12+.24); float post=CAJA(vec2(xs,p.y),vec2(.22,hw.y+.03))*hay*step(.2,sem2); post=max(post,cerr*hueco*step(.2,sem2));
      vec3 pared=diffuseColor.rgb*foto2(1.,uf,.4)*mix(1.,.68+.5*mr,fRuido);
      pared*=mix(1.,.62+.38*smoothstep(.0,.55,texture2D(uRuidoTex,vec2(vE.x*.21+sem,vE.y*.012)).a+vE.y*.02),.7*fRuido); // chorreras bajo la cornisa
      float corn=smoothstep(.42+px,.42-px,vE.y), banda=step(.45,sem2)*smoothstep(.09+px,.09-px,abs(q.y-cel.y*floor(q.y/cel.y+.5)))*step(1.,q.y);
      vec3 clara=mix(diffuseColor.rgb,vec3(.78,.74,.67),.6)*foto(1.,uf*1.7); vec3 v=mix(pared,clara,max(max(marco,alf),max(corn*.8,banda*.7)));
      float sombra=1.-.5*smoothstep(1.05,.42,vE.y)*(1.-corn); sombra*=1.-.45*CAJA(p-vec2(0.,hw.y+.27),vec2(hw.x+.24,.1))*hay*(1.-alf); // aleros y alféizares
      vec3 made=mix(vec3(.10,.23,.19),mix(vec3(.26,.14,.08),vec3(.16,.24,.33),step(.7,sem)),step(.4,sem))*(.62+.6*step(.42,fract(p.y*9.)))*(.75+.5*h);
      v=mix(v,pared*.42,hueco); vec3 vid=mix(vec3(.022,.028,.036),vec3(.42,.38,.32)*(.5+.5*mr),step(.55,h)*step(.17,abs(pg.x))*.8); float cruz=max(smoothstep(.045,.02,abs(pg.x)),smoothstep(.04,.02,abs(pg.y+.18))); cruz=max(cruz,smoothstep(hw.x-.09,hw.x-.05,abs(pg.x))); cruz=max(cruz,smoothstep(hw.y-.1,hw.y-.05,abs(pg.y)));
      v=mix(v,mix(vid,vec3(.58,.54,.47),cruz),cris); v=mix(v,made,post); vidrio=cris*(1.-cruz)*(1.-post);
      cav=mix(sombra*mix(1.,.8,hueco),.8,lejos); vec3 media=mix(pared,vec3(.09,.085,.08),.22*esPared);
      diffuseColor.rgb=mix(mix(diffuseColor.rgb*foto(1.,uf),v,esPared),media,lejos)*cav;
      emi=vec3(1.,.55,.22)*vidrio*step(1.-uE.y*.35,h)*(1.-lejos)*1.8;
    } else {
      float tipo=floor(sem*2.99); vec2 c0=tipo<.5?vec2(1.5,3.5):tipo<1.5?vec2(2.9,3.4):vec2(1.05,3.6); vec2 q=vec2(vE.x,vE.y-1.6); float cols=max(1.,floor(vE.z/c0.x)); vec2 cel=vec2(vE.z/cols,c0.y), id=floor(q/cel), p=(q/cel-id-.5)*cel;
      vec2 hw=cel*.5-(tipo<.5?vec2(.13,.42):tipo<1.5?vec2(.03,.75):vec2(.2,.12)); float hay=step(0.,q.y)*esPared; vec2 pg=p+dt*.16; float hueco=CAJA(p,hw)*hay, cris=hueco*CAJA(pg,hw); vidrio=cris;
      float sala=tipo<.5?3.:tipo<1.5?2.:4.; float ids=floor(id.x/sala); vec2 ha=vec2(ids,id.y); float h=azar1(ha*.173+sem*3.1), h2=azar1(ha*.311+sem), h3=azar1(ha*.51+sem*1.7), piso=azar1(vec2(id.y,sem*9.));
      float on=step(1.-.24*uE.y-.4*step(.86,piso),h); vec3 tono=mix(vec3(1.,.66,.36),vec3(.72,.86,1.),step(.62,h2)); tono=mix(tono,vec3(.3,1.,.85),step(.965,h2)); tono=mix(tono,vec3(1.,.32,.3),step(.985,h2));
      // Habitación con fondo, techo y suelo: se sigue el rayo dentro de la caja
      float aw=sala*cel.x; vec2 r0=vec2(vE.x-(ids+.5)*aw,p.y), lim=vec2(aw*.5,cel.y*.5-.15), tt=(sign(dt)*lim-r0)/(abs(dt)+1e-3)*1.; float tx=max(tt.x*sign(dt.x),0.), ty=max(tt.y*sign(dt.y),0.), t=min(min(tx,ty),4.5); vec3 hi=vec3(r0+dt*t,t);
      float som=t>=4.5?.5+.35*texture2D(uRuidoTex,hi.xy*.09+h).a-.25*step(.2,hi.y)*step(.5,azar1(floor(hi.xx*1.3)+ha)):ty<tx?(dt.y<0.?.55+2.4*smoothstep(.2,.12,abs(fract(hi.z*.45)-.5))*step(abs(fract(hi.x*.4)-.5),.36):.3):.5; som*=exp(-t*.13);
      float pers=step(.62,h3)*step(fract(h3*31.),1.)*(1.-smoothstep(-.1,.1,p.y-(h3-.8)*7.)); som=mix(som,.5*(.75+.25*step(.3,fract(p.y*8.))),pers);
      vec3 pr=diffuseColor.rgb*foto2(5.,uf*.7,.4)*mix(1.,.55+.7*mr,fRuido); pr*=1.-.3*smoothstep(.06+px,.05,abs(p.x)-cel.x*.5+.05)*step(tipo,.5);
      vec3 media=tono*on*.32; diffuseColor.rgb=mix(mix(pr,pr*.35,hueco),vec3(.012,.017,.024),cris*(1.-lejos*.5));
      emi=mix(tono*som*on*(.25+1.1*h3*h3)*cris,media*hueco,lejos)*uE.y*1.35;
      emi+=pr*(vec3(1.,.46,.2)*exp(-max(vMundo.y-2.,0.)/20.)*.42+vec3(.32,.36,.9)*.16)*uE.y; // resplandor de la calle
      if(uE.x>1.5) emi+=pr*(vec3(.08,.85,1.)*exp(-max(vMundo.y-4.,0.)/26.)*1.1+vec3(1.,.55,.16)*smoothstep(45.,125.,vMundo.y)*.8+vec3(.3,.1,.4)*.3); // revés: cian del agua abajo, oro de la calle arriba
      vec3 led=sem2<.3?vec3(1.,.3,.12):sem2<.55?vec3(.2,1.,.8):sem2<.75?vec3(1.,.25,.55):vec3(.35,.5,1.); float canto=min(vE.x,vE.z-vE.x);
      emi+=led*uE.y*esPared*(step(.72,sem)*smoothstep(.22+px,.12,canto)*2.4+step(sem,.4)*smoothstep(.5+px,.35,abs(vE.y-.8))*1.9)*step(14.,vE.w); cav=mix(1.,.75,hueco*(1.-cris));
    }`,
    rug: 'rug=mix(.85,mix(rel(capaF,uf).z,.07,vidrio*(1.-lejos)),fRug);',
    nor: '{ vec3 tf=rel(capaF,uf); nor=normalize(nor+mat3(viewMatrix)*(vTan*tf.x-vec3(0.,tf.y,0.))*.55*esPared*(1.-vidrio)*(1.-lejos)*fNorm); }',
    luz: 'luz+=emi;',
  },
  teja: {
    color: `vec3 nt=normalize(vNorM), tt=normalize(cross(vec3(0.,1.,0.),nt)+vec3(1e-4,0.,0.)), ts=cross(nt,tt); vec2 ut=vec2(dot(vMundo,tt),dot(vMundo,ts))*.3; float mt=texture2D(uRuidoTex,vMundo.xz*.04).a;
    diffuseColor.rgb*=foto(2.,ut)*mix(1.,.6+.65*mt,fRuido);`,
    rug: 'rug=mix(.9,rel(2.,ut).z,fRug);', nor: '{ vec3 t=rel(2.,ut); nor=normalize(nor+mat3(viewMatrix)*(tt*t.x+ts*t.y)*1.1*fNorm); }',
  },
  // Cordillera lejana: estratos, barrancos en sombra (aSur), bosque abajo y nieve arriba según la pendiente
  sierra: {
    cab: 'uniform vec4 sPar; uniform float sEst; uniform vec3 sNieve,sBosque; varying float vSur; // sPar: base, alto, nieve desde, bosque hasta (partes del alto); y en sNieve/sBosque sus colores',
    cabV: 'attribute float aSur; varying float vSur;', vert: 'vSur=aSur;',
    color: `float an=atan(vMundo.z,vMundo.x)*length(vMundo.xz), n1=texture2D(uRuidoTex,vec2(an,vMundo.y*1.7)*.0019).r, n2=texture2D(uRuidoTex,vec2(an,vMundo.y*2.)*.009).a, n3=texture2D(uRuidoTex,vec2(an,vMundo.y*1.5)*.05).g;
    float h=(vMundo.y-sPar.x)/sPar.y+(n1-.5)*.34+(n2-.5)*.12, ba=vMundo.y*.028+n1*2.4, es=texture2D(uRuidoTex,vec2(ba*.11,.37)).a, hon=smoothstep(.22,.72,vSur);
    diffuseColor.rgb*=mix(1.,.5+1.15*smoothstep(.34,.66,es),sEst*fRuido)*mix(1.,.55+.9*hon,fRuido)*(.75+.5*n2);
    float bm=smoothstep(sPar.w+.05,sPar.w-.05,h+(n3-.5)*.16)*smoothstep(.12,.4,vNorM.y+(n2-.5)*.5); diffuseColor.rgb=mix(diffuseColor.rgb,sBosque*(.45+1.5*n3*n3)*(.7+.6*hon),bm);
    float ni=smoothstep(sPar.z-.04,sPar.z+.04,h+(.5-hon)*.22)*smoothstep(.16,.46,vNorM.y+(n3-.5)*.45); diffuseColor.rgb=mix(diffuseColor.rgb,sNieve*(.88+.2*n2),ni);`,
    rug: 'rug=.95;',
    fin: 'gl_FragColor.rgb=mix(gl_FragColor.rgb,luz,.34); // el aire no se la come del todo: si no, queda una silueta lisa',
  },
  ladera: { // cordillera habitada: de día casas de colores, de noche luces. uE.x: 0 día, 1 noche; uE.y: hasta qué altura
    cab: 'uniform vec2 uE; uniform vec3 uTecho; varying float vSur;', cabV: 'attribute float aSur; varying float vSur;', vert: 'vSur=aSur;',
    color: `float an=atan(vMundo.z,vMundo.x)*length(vMundo.xz), rl=texture2D(uRuidoTex,vec2(an,vMundo.y*1.6)*.0021).r, rm=texture2D(uRuidoTex,vec2(an,vMundo.y)*.011).a; vec3 emi=vec3(0.);
    diffuseColor.rgb*=mix(1.,.5+.95*rm,fRuido); if(uE.x<.5){ float hon=smoothstep(.22,.72,vSur), es=texture2D(uRuidoTex,vec2((vMundo.y*.028+rl*2.4)*.11,.37)).a, rf=texture2D(uRuidoTex,vec2(an,vMundo.y*1.5)*.05).g; diffuseColor.rgb*=mix(1.,(.55+.9*hon)*(.7+.65*smoothstep(.34,.66,es)),fRuido); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.095,.035)*(.45+1.6*rf*rf)*(.7+.6*hon),smoothstep(.46,.56,rm*.6+rl*.5)*smoothstep(1.3,.6,vMundo.y/uE.y)*.9); } float pob=smoothstep(uE.x<.5?.36:.44,uE.x<.5?.5:.6,rl+.12*rm)*smoothstep(uE.y,uE.y*.35,vMundo.y);
    vec2 ce=uE.x<.5?vec2(21.,15.):vec2(11.,7.), q=vec2(an,vMundo.y); q.x+=ce.x*.5*mod(floor(q.y/ce.y),2.); vec2 id=floor(q/ce), u=fract(q/ce); float h=azar1(id*.17), h2=azar1(id*.41+3.);
    if(uE.x<.5){ vec2 k=fwidth(q/ce); float casa=step(1.-pob*.95,h)*smoothstep(.08-k.x,.08+k.x,u.x)*(1.-smoothstep(.55+.4*h2-k.y,.55+.4*h2+k.y,u.y)); vec3 c=mix(vec3(.78,.36,.22),vec3(1.05,.88,.64),h2)*(.7+.55*step(.45,u.x)); c=mix(c,uTecho,smoothstep(.36+.4*h2-k.y,.36+.4*h2+k.y,u.y)); vec2 w=fract(q/ce*vec2(4.,3.)); c*=1.-mix(.6*step(.35,w.x)*step(w.x,.65)*step(.3,w.y)*step(w.y,.7),.07,smoothstep(.2,.6,max(k.x*4.,k.y*3.)))*step(u.y,.36+.4*h2); diffuseColor.rgb=mix(diffuseColor.rgb,c,casa*(1.-.6*smoothstep(.08,.35,max(k.x,k.y)))); }
    else { float on=step(1.-pob*.8,h); vec3 t=mix(vec3(1.,.6,.3),vec3(.75,.85,1.),step(.6,h2)); t=mix(t,vec3(1.,.25,.45),step(.86,h2)); t=mix(t,vec3(.2,1.,.8),step(.94,h2)); emi=t*on*smoothstep(.5,.15,length((u-.5)*vec2(1.,1.2)))*(.5+2.2*h2*h2)+vec3(.5,.25,.35)*pob*.05; }`,
    rug: 'rug=.95;', luz: 'luz+=emi;', fin: 'if(uE.x<.5) gl_FragColor.rgb=mix(gl_FragColor.rgb,luz,.22);',
  },
  // Viento: la copa se mece más cuanto más alta, y cada planta a su aire
  follaje: { cabV: 'uniform float uTiempo;', mueve: `
    #if defined(USE_MAP) && defined(USE_INSTANCING)
      { float f=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17, r=uTiempo*1.3, k=position.y*(.010+.012*sin(r*.37+f*.3)); transformed.x+=k*sin(r+f)+.018*sin(r*4.1+position.z*3.+f)*min(position.y,1.); transformed.z+=k*.8*cos(r*.83+f*1.3); }
    #endif`, sss: '1.', color: 'if(length(vMundo-cameraPosition)<4.5) discard; float rf=texture2D(uRuidoTex,vMundo.xz*.06).r; diffuseColor.rgb*=mix(1.,.6+.8*rf,fRuido); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95),uNieve*.85*smoothstep(.45,.95,vNorM.y+(rf-.5)*.7));', rug: 'rug=.82;' },
  roca: { color: 'float cx_=step(abs(vNorM.x),abs(vNorM.z)); vec2 uq=(abs(vNorM.y)>.75?vMundo.xz:cx_>.5?vMundo.xy:vMundo.zy)*.16; vec3 fq=foto2(4.,uq,.3); diffuseColor.rgb*=fq*fq*.85+.15; float rr=texture2D(uRuidoTex,vMundo.xz*.07+vMundo.y*.05).a, rg=texture2D(uRuidoTex,vMundo.xy*.33+vMundo.z*.1).g; diffuseColor.rgb*=mix(1.,.45+.75*rr+.35*rg,fRuido); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95),uNieve*smoothstep(.35,.7,vNorM.y));', rug: 'rug=mix(.9,.75+.3*rr,fRug);', nor: 'nor=relieve(nor,.11,3.6,3); nor=normalize(nor+mat3(viewMatrix)*relPared(4.,.16,vNorM)*1.2*fNorm*step(abs(vNorM.y),.75));' },
  muro: { cab: 'uniform vec3 uCapa; // capa, escala, relieve', color: 'vec2 um=(abs(vNorM.y)>.7?vMundo.xz:abs(vNorM.x)>abs(vNorM.z)?vMundo.zy:vMundo.xy)*uCapa.y; if(uCapa.z>0.) diffuseColor.rgb*=foto2(uCapa.x,um,.35); float mu=texture2D(uRuidoTex,(abs(vNorM.x)>abs(vNorM.z)?vMundo.zy:vMundo.xy)*vec2(.06,.035)).a, mg=texture2D(uRuidoTex,(abs(vNorM.x)>abs(vNorM.z)?vMundo.zy:vMundo.xy)*.5).g; diffuseColor.rgb*=mix(1.,.55+.6*mu+.3*mg,fRuido);', rug: 'rug=mix(.8,rug*(.75+.5*mu),fRug);', nor: 'nor=relieve(nor,.22,1.2,3); if(uCapa.z>0.&&abs(vNorM.y)<.7) nor=normalize(nor+mat3(viewMatrix)*relPared(uCapa.x,uCapa.y,vNorM)*uCapa.z*fNorm);' },
  tunel: {
    cab: 'varying vec2 vPis;', cabV: 'varying vec2 vPis;', vert: 'vPis=uv;',
    color: `float mu=texture2D(uRuidoTex,vPis*vec2(.05,.09)).a; float jun=smoothstep(.03,.0,abs(fract(vPis.x/6.)-.5)-.487);
    float bajo=1.-smoothstep(1.85,1.95,vMundo.y-vAltB); vec3 base=mix(vec3(.34,.33,.31),uLuzTunel*vec3(.10,.10,.10)+vec3(.02,.05,.045),bajo);
    diffuseColor.rgb=base*foto2(5.,vPis*vec2(.2,.3),.3)*mix(1.,.6+.7*mu,fRuido)*(1.-.5*jun);`,
    rug: 'rug=mix(.7,mix(.75,.22,bajo),fRug);',
    luz: `float lamp=pow(.5+.5*cos(vPis.x*6.2831/14.),2.)*.8+.3; luz=luz*.12+diffuseColor.rgb*uLuzTunel*lamp*2.3*(1.15-.4*bajo);`,
  },
  agua: {
    cab: `uniform sampler2D uFondo; uniform vec4 uFonR; uniform vec3 gHondo,gClaro; uniform float gEspejo;
    // Oleaje: tres trenes de ola cruzados. xy, pendiente; z, altura de 0 a 1 con la cresta afilada
    vec3 oleaje(vec2 w){ vec3 o=vec3(0.); float des=texture2D(uRuidoTex,w*.004).r*7.; for(int i=0;i<3;i++){ float k=float(i), an=.6+k*.9, f=.085*(1.+k*.62); vec2 d=vec2(cos(an),sin(an)); float a=dot(w,d)*f+uTiempo*(.75+.3*k)+des, s=.5+.5*sin(a); o+=vec3(d*cos(a)*s*1.2,s*s)/(1.+k*.7); } return o/2.; }`,
    color: `vec2 fu=(vMundo.xz-uFonR.xy)/uFonR.zw; float dentroF=step(0.,fu.x)*step(fu.x,1.)*step(0.,fu.y)*step(fu.y,1.);
    float prof=mix(30.,max(0.,vMundo.y-texture2D(uFondo,fu).r),dentroF); float distA=length(vMundo-cameraPosition);
    vec3 col=mix(gClaro,gHondo,1.-exp(-prof*.22));
    float on=texture2D(uRuidoTex,vMundo.xz*.03+uTiempo*.01).a; float esp=smoothstep(1.6+on*1.8,.1,prof)*smoothstep(.35,.6,texture2D(uRuidoTex,vMundo.xz*.09-uTiempo*.02).a+.25*sin(prof*3.-uTiempo*1.6));
    col+=gClaro*caustica(vMundo.xz*.035)*exp(-prof*.35)*.9*fCau; vec3 ola=oleaje(vMundo.xz)*smoothstep(1.,6.,prof); float cab_=smoothstep(.62,.95,ola.z+.5*texture2D(uRuidoTex,vMundo.xz*.06+uTiempo*.015).a-.14)*smoothstep(700.,60.,distA); col+=gClaro*ola.z*.10; col=mix(col,vec3(.85),max(esp*.75,cab_*.3)); diffuseColor.rgb=col;`,
    rug: 'rug=mix(.2,mix(.06,.35,esp)+.1*smoothstep(100.,900.,distA),fRug);',
    nor: `vec2 w=vMundo.xz; float t=uTiempo; float at=1./(1.+distA*.006);
    vec2 g=texture2D(uRuidoTex,w*.021+t*vec2(.006,.004)).ra+texture2D(uRuidoTex,w*.053-t*vec2(.009,.006)).ar+texture2D(uRuidoTex,w*.17+t*vec2(.02,-.015)).rg*.5-1.25; g+=ola.xy*.55;
    nor=normalize(nor+mat3(viewMatrix)*vec3(g.x,0.,g.y)*.34*at*mix(.25,1.,fNorm));`,
    luz: `{ vec3 vi=normalize(vViewPosition); float ct=max(dot(normalize(normal),vi),0.),F=.02+.98*pow(1.-ct,5.); vec3 nw=(vec4(normal,0.)*viewMatrix).xyz;
      if(gEspejo*fRef*(1.-uEspVia)>.5) luz=mix(luz,reflejoPlano(nw.xz*.09,.25),F*.85*(1.-esp)); }`,
  },
  // Cristal negro (Ciudad del Revés): agua quieta que solo espeja. Una muestra del espejo en vez de oleaje, orillas y siete muestras
  cristal: {
    cab: 'uniform vec3 gHondo;', color: 'diffuseColor.rgb=gHondo;', rug: 'rug=.12;',
    nor: 'vec2 g=texture2D(uRuidoTex,vMundo.xz*.021+uTiempo*vec2(.006,.004)).ra-.5; nor=normalize(nor+mat3(viewMatrix)*vec3(g.x,0.,g.y)*.06/(1.+length(vViewPosition)*.006)*fNorm);',
    luz: `if(fRef*(1.-uEspVia)>.5){ float F=pow(1.-max(dot(normalize(normal),normalize(vViewPosition)),0.),5.); vec3 nw=(vec4(normal,0.)*viewMatrix).xyz; vec4 q=uReflMat*vec4(vMundo,1.);
      luz=mix(luz,min(textureLod(uReflTex,clamp(q.xy/q.w+nw.xz*.09,.002,.998),1.6).rgb,vec3(9.)),.22+.7*F); }
      luz=min(luz*vec3(.24,.34,.5),vec3(.17,.2,.34))+vec3(0.,.006,.011);`,
    fin: 'gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.012,.02,.045),.6*smoothstep(150.,900.,length(vViewPosition)));',
  },
  lava: {
    color: `vec2 w=vMundo.xz; vec2 co=vec2(uTiempo*.012,uTiempo*.007); float a=texture2D(uRuidoTex,w*.012+co).r, b=texture2D(uRuidoTex,w*.037-co*1.6+a*.12).a, c=texture2D(uRuidoTex,w*.018+co*.5+b*.05).b;
    float cal=clamp((1.-c)*.9+smoothstep(.52,.8,a*.5+b*.55),0.,1.); diffuseColor.rgb=vec3(.02,.015,.013);`,
    rug: 'rug=.9;', nor: 'nor=relieve(nor,.03,4.,2);',
    luz: 'luz+=mix(vec3(.10,.008,.0),mix(vec3(2.4,.34,.02),vec3(5.,2.1,.35),smoothstep(.55,1.,cal)),smoothstep(.08,.6,cal))*(.8+.2*sin(uTiempo*.8+a*20.));',
  },
};

// Camino de tierra: sin líneas. Rodadas que serpentean, ondas que hace el viento, grava y, en la roca volcánica, brasas en las grietas.
// La forma se calcula en metros sobre la vía (S a lo largo, D a lo ancho) y sale como pendiente: por eso el sol y los faros la dibujan
TIPOS.camino = {
  ...TIPOS.calzada,
  cab: TIPOS.calzada.cab + '\nuniform vec3 eClaro,eBorde; uniform vec2 eCap; uniform vec4 ePar; // ePar: ondas por metro, fuerza de las ondas, grava, brasas',
  color: `
    float S=vPis.x, D=vPis.y, aD=abs(D); vec2 w=vMundo.xz; float dv=length(vMundo-cameraPosition), ce=smoothstep(150.,30.,dv);
    float r1=texture2D(uRuidoTex,w*.021).r, r2=texture2D(uRuidoTex,w*.13).a, r3=texture2D(uRuidoTex,w*.9).g, gri=texture2D(uRuidoTex,w*.045).b;
    float par=texture2D(uParches,vec2(S/uLargo,D/(2.*uMitad)+.5)).r; par=smoothstep(.25,.7,par+(r2-.5)*.5*fRuido);
    float dentro=smoothstep(uTunel.x-6.,uTunel.x+16.,S)*(1.-smoothstep(uTunel.y-22.,uTunel.y+6.,S));
    float bo=smoothstep(uMitad-2.6,uMitad+1.1,aD+(r2-.5)*3.4*fRuido); // hacia el borde, material suelto
    vec2 pe=vec2(0.); float al=0., ru=0., me=(texture2D(uRuidoTex,vec2(S*.0021,.37)).r-.5)*4.5;
    for(int i=-1;i<=1;i++){ float fi=float(i), x=D-fi*uMitad*.55-me*(1.+.35*fi), q=abs(x)-.8, lo=abs(q)-.33, g=exp(-q*q*18.), h=exp(-lo*lo*42.); ru+=g; al+=.6*h-g; pe.y+=(36.*q*g-50.*lo*sign(q)*h)*sign(x)*.055; }
    float hu=(.45+.8*r1)*(1.-.8*bo)*(1.-.6*par); ru=min(ru*hu,1.); al*=hu; pe.y*=hu;
    float fo=S*ePar.x+(r1-.5)*17.+(r2-.5)*3.4+D*.5, on=ePar.y*max(smoothstep(.44,.6,r1+.12*r2),max(par,bo*.8))*(1.-ru)*(1.-smoothstep(.7,2.4,fwidth(fo)));
    pe.x+=(cos(fo)+.35*cos(fo*2.+.6))*on*.2; al+=sin(fo)*on*.9;
    float gv=ePar.z*smoothstep(.5,.68,r2*.6+(1.-r1)*.35+.12*bo-.15*ru);
    vec3 col=mix(aBase,eClaro,smoothstep(.34,.66,r1*.6+r2*.45-.22*ru)*fRuido); col=mix(col,eBorde,bo); col=mix(col,aCob,par*.85);
    if(uTipoP==2) col=mix(col,vec3(.05,.085,.115)+.06*gri,par*.92);
    vec2 ub=w*.23, uc=w*.15+.37; vec3 fa=mix(foto2(eCap.x,ub,.4),foto2(eCap.y,uc,.35),gv); fa=mix(fa,foto(eCap.x,w*.031),.5*(1.-ce)); col*=fa*mix(1.,.74+.52*r3,fRuido);
    col*=1.+fRuido*clamp(al*.26,-.34,.3); col*=1.-.2*ru*aPar.w*fRuido; col*=mix(1.,.72+.5*r1,fRuido);
    float cob=.7; diffuseColor.rgb=col;`,
  nor: `{ vec3 dx=dFdx(vMundo), dy=dFdy(vMundo); vec2 ux=dFdx(vPis), uy=dFdy(vPis); float de=ux.x*uy.y-ux.y*uy.x; vec3 Ts=(dx*uy.y-dy*ux.y)/de, Td=(dy*ux.x-dx*uy.x)/de, ta=mix(rel(eCap.x,ub),rel(eCap.y,uc)*1.7,gv); float se=(1.-char_)*(1.-.5*ll)*fNorm;
      if(abs(de)>1e-9) nor=normalize(nor-mat3(viewMatrix)*(Ts*pe.x+Td*pe.y)*ce*se); nor=normalize(nor+mat3(viewMatrix)*vec3(ta.x,0.,ta.y)*.85*se); nor=relieve(nor,.12,1.5*se,3); }
    ${CHARCOS}`,
  luz: TIPOS.calzada.luz + 'if(ePar.w>0.) luz+=vec3(1.5,.2,.02)*ePar.w*smoothstep(.2,.02,gri)*smoothstep(.5,.68,r1+.2*r2)*(.65+.35*sin(uTiempo*.8+r1*40.))*(1.-dentro)*(1.-.7*bo);',
};

// Talud de los caminos: el mismo suelo, cortado en capas que siguen al camino (uv.y = metros subiendo por el perfil)
TIPOS.talud = { ...TIPOS.terreno, cab: TIPOS.terreno.cab + '\nvarying vec2 vPis;', cabV: TIPOS.terreno.cabV + ' varying vec2 vPis;', vert: TIPOS.terreno.vert + 'vPis=uv;',
  color: TIPOS.terreno.color + `
    { float y=vPis.y+(texture2D(uRuidoTex,vec2(vPis.x*.013,.21)).r-.5)*1.5+(r2-.5)*.22, c=texture2D(uRuidoTex,vec2(y*.23,.63)).a, f=1.-smoothstep(.25,.9,fwidth(y*3.));
      float capa=smoothstep(.40,.60,c), junta=smoothstep(.24,0.,abs(fract(y*1.35)-.5))*f; diffuseColor.rgb*=mix(1.,mix(.58,1.32,capa)*(1.-.18*junta),fRuido); }` };

// Lava que corre: x a lo ancho (0..1), y metros aguas abajo. Placas frías que arrastra la corriente
TIPOS.rio = {
  cab: 'varying vec2 vPis; uniform float uCorre, uCae; // uCae: 1 = cascada, vetas largas y bordes rotos', cabV: 'varying vec2 vPis;', vert: 'vPis=uv;',
  color: `if(uCae>.5){ float bo=min(vPis.x,1.-vPis.x); if(bo<.16*texture2D(uRuidoTex,vec2(step(.5,vPis.x)*.5+vPis.x*.3,vPis.y*.022-uTiempo*uCorre*.35)).a-.03) discard; }
    vec2 q=vec2(vPis.x*.34,vPis.y*.028-uTiempo*uCorre*(.75+.5*sin(vPis.x*3.1416))); float a=texture2D(uRuidoTex,q*mix(vec2(1.,.8),vec2(3.2,.42),uCae)).a, b=mix(texture2D(uRuidoTex,q*vec2(2.6,1.9)+.3).b,1.-1.5*texture2D(uRuidoTex,q*vec2(5.5,.5)+.3).r,uCae), c=texture2D(uRuidoTex,q*.45+.6).r; float ori=smoothstep(.0,.20,vPis.x)*smoothstep(1.,.80,vPis.x);
    float cal=clamp((1.-b)*.75+smoothstep(.42,.7,a*.6+c*.45)*.75,0.,1.)*(.25+.75*ori); if(uCae>.5) cal=.86*smoothstep(.42,1.12,cal)+.10*c; diffuseColor.rgb=vec3(.03,.022,.02);`,
  rug: 'rug=.9;', luz: 'luz=mix(luz,vec3(0.),.8)+mix(vec3(.12,.01,.0),mix(vec3(2.8,.42,.03),vec3(6.5,3.,.6),smoothstep(.6,1.,cal)),smoothstep(.12,.62,cal));',
};
// Cono volcánico: roca negra con regueros de lava. x ángulo, y altura (0 base, 1 cráter)
TIPOS.cono = {
  cab: 'varying vec2 vPis;', cabV: 'varying vec2 vPis;', vert: 'vPis=uv;',
  color: `vec3 emi=vec3(0.); { vec3 fq=foto2(4.,vec2(vPis.x*30.,vPis.y*9.),.4); diffuseColor.rgb*=fq*(.55+.8*texture2D(uRuidoTex,vMundo.xz*.012).a);
    for(int i=0;i<2;i++){ float n=i==0?11.:23.; float x=vPis.x*n+(texture2D(uRuidoTex,vec2(vPis.x*2.,vPis.y*.55+float(i)*.3)).r-.5)*2.6; float id=floor(x), az=azar1(vec2(id,n)), f=abs(fract(x)-.5), hasta=.05+.85*az; float an=(i==0?.10:.075)*(.35+.65*vPis.y); float r=smoothstep(an,an*.25,f)*smoothstep(hasta,hasta+.12,vPis.y); float co=texture2D(uRuidoTex,vec2(x*.4,vPis.y*3.+uTiempo*.05)).a; emi+=mix(vec3(1.5,.16,.01),vec3(5.2,1.7,.25),smoothstep(.45,.75,co))*r*(.35+co); }
    emi+=vec3(3.,.6,.06)*smoothstep(.90,1.,vPis.y); }`,
  rug: 'rug=.92;', nor: 'nor=relieve(nor,.05,4.5,3);', luz: 'luz+=emi;',
};

// Guantes y manga del piloto. Las coordenadas de textura traen oclusión (x) y costuras (y: 0 costura, 0,5 lisa, 1 perforada), calculadas en cabina_blender.py
TIPOS.piel = {
  cab: 'uniform float uPiel; varying vec3 vObj,vNob; varying vec2 vMas; // uPiel: 0 guante, 1 parche, 2 tela', cabV: 'varying vec3 vObj,vNob; varying vec2 vMas;', vert: 'vObj=position; vNob=normal; vMas=vec2(uv.x,1.-uv.y);',
  color: `float ocM=vMas.x, cz=vMas.y; vec3 an=abs(vNob); vec2 pq=an.x>an.y&&an.x>an.z?vObj.yz:an.y>an.z?vObj.xz:vObj.xy;
    vec4 g1=texture2D(uRuidoTex,pq*17.), g2=texture2D(uRuidoTex,pq*47.+.3), g0=texture2D(uRuidoTex,pq*5.+.6); float hP=0.;
    if(uPiel<1.5){
      float dA=length(vec2(length(vObj.xy)-.178,vObj.z)), palma=(1.-uPiel)*smoothstep(.0282,.0276,dA), cos=max(1.-smoothstep(.04,.34,cz),(1.-uPiel)*smoothstep(.0009,.0003,abs(dA-.0280)));
      float hilo=cos*step(.38,fract(dot(vObj,vec3(1.,1.,1.))*230.));
      vec2 qa=pq/.0044; qa.x+=.5*mod(floor(qa.y),2.); float agu=smoothstep(.72,.8,cz)*(1.-palma)*(1.-uPiel)*smoothstep(.27,.19,length(fract(qa)-.5));
      diffuseColor.rgb*=mix(1.,.72+.5*g0.a,fRuido)*mix(1.,.8+.4*g2.a,fRuido); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.36,.27,.21),palma);
      diffuseColor.rgb*=1.-.62*cos; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.44,.33),hilo*.55); diffuseColor.rgb*=1.-.85*agu;
      hP=.00042*g1.a+.00022*g2.a-.0006*cos+.0004*hilo-.0005*agu;
    } else { float ar=texture2D(uRuidoTex,pq*vec2(9.,4.)).a; vec2 tr=pq*900.; diffuseColor.rgb*=(.7+.6*ar)*(.88+.12*sin(tr.x)*sin(tr.y)); hP=.0022*ar+.0006*g1.a; }
    diffuseColor.rgb*=mix(1.,.25+.75*ocM,fOcl);`,
  rug: 'rug=mix(rug,clamp(rug+.3*(g1.a-.5),.3,1.),fRug);',
  nor: '{ vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), r1=cross(dy,nor), r2=cross(nor,dx); float de=dot(dx,r1); nor=normalize(abs(de)*nor-sign(de)*(dFdx(hP)*r1+dFdy(hP)*r2)*fNorm); }',
  luz: 'luz*=mix(1.,.3+.7*ocM,fOcl);' + TIPOS.coche.luz, fin: TIPOS.coche.fin,
};

export function material(tipo, params = {}, extra = {}, cuerpo = tipo) { // cuerpo: otro sombreador que se trata como `tipo`
  const m = new THREE[params.clearcoat ? 'MeshPhysicalMaterial' : 'MeshStandardMaterial'](params), T = TIPOS[cuerpo];
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uCapa: { value: new THREE.Vector3(0, 0.25, 0) } }, extra);
    const esTunel = tipo === 'tunel', esCoche = tipo === 'coche' || tipo === 'piel', junto = esCoche && params.vertexColors; // junto: rugosidad y metal van en los vértices
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo,vNorM;\n${T.cabV || ''}${esTunel ? '\nattribute float altB; varying float vAltB;' : ''}${junto ? '\nattribute vec2 acabado; varying vec2 vAcab;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${T.mueve || ''}`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vec4 mw_=vec4(transformed,1.); vec3 mn_=objectNormal;
      #ifdef USE_INSTANCING
        mw_=instanceMatrix*mw_; mn_=mat3(instanceMatrix)*mn_;
      #endif
      vMundo=(modelMatrix*mw_).xyz; vNorM=normalize(mat3(modelMatrix)*mn_);\n${T.vert || ''}${esTunel ? '\nvAltB=altB;' : ''}${junto ? '\nvAcab=acabado;' : ''}`);
    let f = sh.fragmentShader;
    // three declara `normal` dentro de main; las variables propias se cuelgan de ese orden
    f = f.replace('#include <common>', `#include <common>\n${COMUN}\n${T.cab || ''}${esTunel ? '\nvarying float vAltB;' : ''}${junto ? '\nvarying vec2 vAcab;' : ''}`);
    if (junto) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=vAcab.y;');
    if (esCoche) f = f.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${VIVO}`);
    f = f.replace('#include <lights_fragment_begin>', LUZ_NUBE);
    f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${T.color || ''}`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nfloat rug=roughnessFactor${junto ? '*vAcab.x' : ''};\n${T.rug || ''}\n${esCoche || tipo === 'lava' || tipo === 'rio' || tipo === 'agua' || tipo === 'calzada' || tipo === 'camino' || tipo === 'tunel' ? '' : 'if(uLluvia.y>0.){ float mo=uLluvia.y*(.45+.55*max(vNorM.y,0.)); diffuseColor.rgb*=1.-.38*mo; rug=mix(rug,rug*' + (tipo === 'terreno' || tipo === 'hoja' || tipo === 'aguja' ? '.8' : '.45') + ',mo*fRug); }'}\nroughnessFactor=clamp(rug,.03,1.);`);
    f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 nor=normal;\n${T.nor || ''}\nnormal=nor;}`);
    f = f.replace('#include <opaque_fragment>', `
    vec3 luz=outgoingLight; vec3 viV=normalize(vViewPosition); vec3 solV=mat3(viewMatrix)*uSolDir;
    ${T.ao ? `luz*=mix(1.,${T.ao},fOcl);` : ''}
    ${T.sss ? `{ float paso=pow(max(dot(-viV,solV),0.),3.)*.9+.22*max(dot(-normal,solV),0.); luz+=diffuseColor.rgb*(uSolCol*paso*1.1+uCielo*.35)*fSss*(${T.sss}); }` : ''}
    { float bor=pow(1.-abs(dot(normalize(normal),viV)),4.); luz+=(uSolCol*(.12+.5*pow(max(dot(-viV,solV),0.),2.))+uCielo*.35)*bor*fFres*${esCoche ? '(.8-.68*uVivoF)*(1.-uInt)' : tipo === 'calzada' || tipo === 'camino' || tipo === 'agua' || tipo === 'tunel' ? '0.' : '.6'}*(1.-.6*roughnessFactor); }
    if(uLavaL.y>0.){ float al=max(vMundo.y-uLavaL.x,0.); luz+=diffuseColor.rgb*vec3(1.,.25,.045)*uLavaL.y*(exp(-al*.16)+.16*exp(-al*.018))*(.62-.42*normalize(vNorM).y)${esCoche ? '*.3' : ''}; }
    if(uCauFuerza>0.&&vMundo.y<uAgua) luz+=diffuseColor.rgb*uSolCol*caustica(vMundo.xz*.06+vMundo.y*.02)*uCauFuerza*fCau*clamp(vNorM.y*.8+.35,0.,1.);
    ${tipo === 'agua' || tipo === 'lava' || tipo === 'rio' || tipo === 'ladera' ? '' : `if(uSonda>0.){ float ds=length(vMundo-uViaO); if(ds<60.){ vec3 nW=(vec4(normalize(normal),0.)*viewMatrix).xyz; luz+=diffuseColor.rgb*min(textureLod(uVivo,nW,uNivS).rgb,vec3(5.))*uSonda*smoothstep(60.,12.,ds)*${esCoche ? '1.' : '.7'}; } }`}
    ${tipo === 'tunel' || tipo === 'lava' || tipo === 'rio' ? '' : `if(uFaroC.r>0.){ vec3 dF=vMundo-uFaro.xyz; float lF=length(dF.xz); vec2 hF=vec2(sin(uFaro.w),cos(uFaro.w)); float aF=abs(dot(dF.xz/max(lF,1.),hF)), kF=smoothstep(.9925,.9995,aF)*exp(-lF*.0045)*smoothstep(4.,30.,lF);
      if(kF>.002){ vec3 lV=-normalize(dF); luz+=uFaroC*kF*(diffuseColor.rgb*(.25+.75*max(dot(normalize(vNorM),lV),0.))${tipo === 'agua' ? '+pow(max(dot(normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(lV+normalize(cameraPosition-vMundo))),0.),70.)*1.6+.02' : ''}); } }`}
    ${T.luz || ''}
    outgoingLight=luz;
    #include <opaque_fragment>
    gl_FragColor.rgb=aplicarNiebla(gl_FragColor.rgb);
    ${T.fin || ''}`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'umbral-' + cuerpo;
  return m;
}
