// cielo.js — Cúpula del cielo por tema y su mapa de entorno para los reflejos de la carrocería.
import * as THREE from 'three';
import { U } from './materiales.js';

const F = /* glsl */`
uniform sampler2D uRuidoTex; uniform vec3 cCenit,cMedio,cHor,cSol,sDir; uniform vec4 cPar; uniform float uTiempo, uViv; uniform vec3 cMar,uRayoD,nLuz,nSom; uniform vec4 uLluvia,uOsc; uniform sampler2D tNube; // cPar: nubes, estrellas, aurora, tamaño del sol · cMar.x: bajo el agua
varying vec3 vD;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
#ifdef GALAXIA
#ifdef LUNA
uniform vec3 gTierra,gCen,gVia; uniform sampler2D tTierra; // dirección de la Tierra, centro y plano de la Vía Láctea
#else
uniform vec3 gPlaneta,gLuna; // dirección; el planeta con anillos y la luna
#endif
vec4 ru(vec2 p){ return textureLod(uRuidoTex,p,0.); } // sin niveles de detalle: el corte del ángulo dejaría una costura
float nube4(vec2 p){ return ru(p).r*.52+ru(p*vec2(2.,2.3)+.17).r*.26+ru(p*vec2(5.,5.2)+.4).a*.14+ru(p*vec2(11.,11.)+.7).a*.08; }
// Estrellas en las caras de un cubo: nítidas y del mismo tamaño en todo el cielo
vec3 estrellas(vec3 d, float n, float um, float brillo){ vec3 a=abs(d); vec3 q=a.x>a.y&&a.x>a.z?vec3(d.yz/a.x,sign(d.x)):a.y>a.z?vec3(d.xz/a.y,2.*sign(d.y)):vec3(d.xy/a.z,3.*sign(d.z));
  vec2 u=q.xy*n, g=floor(u)+q.z*97.; float e=h(g); if(e<um) return vec3(0.); vec2 c=vec2(h(g+3.1),h(g+7.7))*.6+.2; float r=length(fract(u)-c), k=(e-um)/(1.-um), m=pow(h(g+1.7),7.); float px=length(fwidth(u));
  vec3 col=mix(vec3(1.,.72,.48),vec3(.62,.76,1.),smoothstep(.2,.8,h(g+5.3))); return col*smoothstep(max(.10+.16*m,px*1.2),0.,r)*(.25+3.6*m)*brillo*(.75+.25*sin(uTiempo*(1.5+3.*k)+e*900.)); }
vec3 esfera(vec3 d, vec3 c, float rad, out float dentro, out vec3 n){ // disco con volumen: n es la normal vista desde aquí
  vec3 x=normalize(cross(vec3(0.,1.,0.),c)), y=cross(c,x); float pr=dot(d,c); vec2 p=vec2(dot(d,x),dot(d,y))/(rad*max(pr,.001)); float r2=dot(p,p), z=sqrt(max(1.-r2,0.)); dentro=pr>0.?smoothstep(1.02,.985,sqrt(r2)):0.; n=vec3(p,z); return x*p.x+y*p.y-c*z; }
vec3 universo(vec3 d){
#ifdef LUNA
  vec3 N=gVia, B=gCen, A=cross(N,B);
#else
  vec3 N=normalize(vec3(-.30,.80,.52)), A=normalize(cross(N,vec3(0.,1.,0.))), B=cross(N,A); // plano de la Vía Láctea: el arco sube hacia el centro B
#endif
  float b=dot(d,N), l=atan(dot(d,A),dot(d,B))/6.28318; float bul=exp(-l*l*90.); vec2 p=vec2(l*3.,b*.62);
  float n1=nube4(p), n2=nube4(vec2(l*6.,b*1.5)+n1*.11+.3), w=.085+.10*bul; float bb=b+(n1-.5)*.10; float banda=exp(-bb*bb/(w*w)), halo=exp(-b*b/(.075+.05*bul));
  float polvo=smoothstep(.40,.66,n2+.20*exp(-bb*bb*420.)-.04)*exp(-bb*bb/(w*w*.55));
  vec3 c=mix(vec3(.006,.008,.020),vec3(.014,.011,.028),n1);
  c+=vec3(.045,.045,.095)*halo*(.2+1.1*n1);
  vec3 lu=mix(vec3(.46,.54,.95),vec3(1.35,.98,.66),smoothstep(.05,.9,bul+banda*.30)); c+=lu*banda*(.14+1.5*pow(n1*1.25,2.6)+1.15*bul)*(.45+.8*n2)*.95;
  c*=1.-.86*polvo; c+=vec3(.30,.09,.05)*polvo*banda*.16;
  c+=vec3(1.3,.16,.38)*pow(smoothstep(.60,.80,nube4(vec2(l*9.+.2,b*2.6)+.55)),2.)*exp(-bb*bb*70.)*.55; // regiones de hidrógeno
#ifndef LUNA
  // Dos nebulosas fuera de la banda, para que ningún lado del cielo quede vacío
  { vec3 q=normalize(vec3(.72,.36,.58)); float r=1.-dot(d,q); float m=exp(-r*16.); vec2 z=d.xz/(1.2+d.y)*.55; float k=nube4(z+.2), k2=nube4(z*1.9+k*.2); c+=m*(vec3(.10,.55,.72)*pow(k,2.)*.9+vec3(.95,.18,.52)*pow(k2,3.)*2.2)*smoothstep(.40,.66,k)*.9; }
  { vec3 q=normalize(vec3(-.55,.42,.70)); float r=1.-dot(d,q); float m=exp(-r*22.); vec2 z=d.zy*.62; float k=nube4(z+.6), k2=nube4(z*2.2+k*.25); c+=m*(vec3(.35,.22,.95)*pow(k,2.)*.8+vec3(1.,.46,.16)*pow(k2,3.)*2.)*smoothstep(.42,.66,k)*.7; }
#else
  c=max(c-vec3(.012,.013,.022),0.)*vec3(1.08,1.,1.); c=pow(c,vec3(1.22))*mix(.95,.34,smoothstep(.1,.9,bul)); // sin aire el fondo es negro del todo
#endif
  float tapa=1.-.75*polvo; c+=(estrellas(d,240.,.88-.30*banda,.5)+estrellas(d,110.,.972-.03*banda,.9)+estrellas(d,40.,.982,1.5))*tapa;
#ifdef LUNA
  // El Sol, desnudo: disco, corona corta y destello en cruz
  { float sd=dot(d,sDir), a=acos(clamp(sd,-1.,1.)); c+=cSol*(smoothstep(.020,.0175,a)*30.+.9*exp(-a*26.)+.16*exp(-a*6.)); vec3 x=normalize(cross(vec3(0.,1.,0.),sDir)); float h1=abs(dot(d,x)), v1=abs(dot(d,cross(sDir,x))); if(sd>0.) c+=cSol*(exp(-v1*420.)*exp(-h1*7.)+.5*exp(-h1*420.)*exp(-v1*11.))*.7; }
  // La Tierra: mapa real, nubes, brillo del Sol en el mar, noche y el borde azul del aire
  { const float RT=.125; float de; vec3 n; esfera(d,gTierra,RT,de,n); vec3 x=normalize(cross(vec3(0.,1.,0.),gTierra)), y=cross(gTierra,x); vec3 L=normalize(vec3(dot(sDir,x),dot(sDir,y),-dot(sDir,gTierra)));
    if(de>0.){ vec2 g=vec2(n.x*.92-n.y*.39,n.y*.92+n.x*.39); float lat=asin(clamp(g.y,-1.,1.)), lon=atan(g.x,max(n.z,1e-4))-1.05+uTiempo*.0035; vec3 m=texture2D(tTierra,vec2(lon/6.28318+.5,lat/3.14159+.5)).rgb;
    float ld=dot(n,L), dia=smoothstep(-.10,.42,ld), agua=smoothstep(.02,.12,m.b-m.r*1.35)*smoothstep(.5,.2,m.r), fi=pow(1.-n.z,2.6); vec3 H=normalize(L+vec3(0.,0.,1.));
    vec3 tc=m*dia*2.1+vec3(1.,.93,.8)*pow(max(dot(n,H),0.),46.)*agua*1.3*dia; tc=mix(tc,vec3(.30,.58,1.25)*1.5*dia,fi*.8); tc+=vec3(.9,.34,.12)*smoothstep(.16,.0,abs(ld-.02))*.10+m*vec3(.006,.009,.018);
    c=mix(c,tc,de); }
    float pr=dot(d,gTierra), r=length(vec2(dot(d,x),dot(d,y)))/(RT*max(pr,.001)); vec2 q=vec2(dot(d,x),dot(d,y))/max(length(vec2(dot(d,x),dot(d,y))),1e-4); if(pr>0.) c+=vec3(.16,.42,1.15)*smoothstep(-.35,.6,dot(q,L.xy))*(1.-de)*(exp(-max(r-1.,0.)*30.)*1.5+exp(-max(r-1.,0.)*6.)*.16); }
  return c;
#else
  // Estrella fugaz: una cada pocos segundos, en un sitio distinto
  { float t=uTiempo/3.7, i=floor(t), f=fract(t)*3.7; float az=h(vec2(i,1.3))*6.283, el=.28+.4*h(vec2(i,4.1)); vec3 a=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)), x=normalize(cross(a,vec3(0.,1.,0.))), y=cross(x,a); float s=h(vec2(i,8.7))<.5?-1.:1.; vec2 di=normalize(vec2(s,-.55)), q=vec2(dot(d,x),dot(d,y)); float av=dot(q,di)-f*.62, la=abs(dot(q,vec2(-di.y,di.x))); if(f<.75&&dot(d,a)>0.) c+=vec3(1.5,1.9,2.6)*smoothstep(.0022,.0,la)*smoothstep(-.17,0.,av)*step(av,0.)*sin(f/.75*3.1416)*2.; }
  // Gigante gaseoso con anillos
  { float de; vec3 n; esfera(d,gPlaneta,.155,de,n); vec3 L=normalize(vec3(-.72,.42,.36)); float ld=dot(n,L), dia=smoothstep(-.12,.55,ld); vec2 q=vec2(n.x*.94+n.y*.34,n.y*.94-n.x*.34); float la=q.y+.03*sin(q.x*7.+q.y*21.); float ban=ru(vec2(.13,la*.42)).r*.6+ru(vec2(q.x*.10+uTiempo*.0006,la*1.3)).a*.4;
    vec3 pc=mix(vec3(.42,.17,.13),vec3(.98,.70,.44),smoothstep(.3,.68,ban)); pc=mix(pc,vec3(.95,.88,.80),smoothstep(.62,.78,ru(vec2(.4,la*.9)).a)*.55); pc=pc*dia*1.15+vec3(.30,.42,.95)*pow(1.-n.z,3.)*(.10+dia)*.9+pc*vec3(.05,.03,.06);
    vec3 x=normalize(cross(vec3(0.,1.,0.),gPlaneta)), y=cross(gPlaneta,x); float pr=dot(d,gPlaneta); vec2 an=vec2(dot(d,x),dot(d,y))/(.155*max(pr,.001)); an=vec2(an.x*.94+an.y*.34,an.y*.94-an.x*.34); float ra=length(vec2(an.x,an.y/.24)); float hu=ru(vec2(ra*.33,.5)).a*.6+ru(vec2(ra*.9,.2)).a*.4; float an1=pr>0.?smoothstep(1.32,1.38,ra)*smoothstep(2.35,2.2,ra)*(1.-.85*smoothstep(.03,.0,abs(ra-1.92)))*(.35+.9*hu):0.;
    vec2 so=an-vec2(1.25,-.18); float som=1.-.88*smoothstep(.98,.72,length(vec2(so.x*.8,so.y))); // sombra del planeta en el anillo
    vec3 ac=vec3(.80,.64,.48)*.6*som; c=mix(c,ac,an1*.8*step(0.,an.y)); c=mix(c,pc,de); c=mix(c,ac,an1*.8*step(an.y,0.)); }
  // Luna rota, con grietas de lava
  { float de; vec3 n; esfera(d,gLuna,.052,de,n); float ld=dot(n,normalize(vec3(-.8,.3,.35))); float k=ru(n.xy*.22+.3).a, k2=ru(n.xy*.5).b; vec3 mc=vec3(.46,.44,.50)*(.45+.9*k)*smoothstep(-.05,.5,ld)+vec3(2.2,.42,.06)*smoothstep(.10,.0,k2)*smoothstep(.45,-.2,ld); c=mix(c,mc,de); }
  return c;
#endif
 }
#endif
#ifdef RUINAS
uniform vec3 gGrieta; uniform float uCalma;
// Cielo roto: jirones verdosos, una grieta de luz y relámpagos lejanos
vec3 roto(vec3 d, vec3 c){ float y=d.y, yy=max(y,0.); vec2 q=d.xz/(yy+.22);
  float n=textureLod(uRuidoTex,q*.075+uTiempo*.0015,0.).r, n2=textureLod(uRuidoTex,q*.21-uTiempo*.002,0.).a;
  c=mix(c,vec3(.09,.17,.08)*(.35+1.7*n2),smoothstep(.5,.7,n+.3*(n2-.5))*smoothstep(.02,.2,y)*.8);
  vec3 g=normalize(gGrieta), gx=normalize(cross(vec3(0.,1.,0.),g)), gy=cross(g,gx); float pr=dot(d,g);
  if(pr>.4){ vec2 a=vec2(dot(d,gx),dot(d,gy))/pr; vec2 r=vec2(a.x*.8-a.y*.6, a.y*.8+a.x*.6);
    float z=(textureLod(uRuidoTex,vec2(r.y*.9,.31),0.).r-.5)*.3+(textureLod(uRuidoTex,vec2(r.y*4.,.77),0.).a-.5)*.09, di=abs(r.x-z), la=smoothstep(.62,.08,abs(r.y));
    c+=vec3(1.,.66,.5)*smoothstep(.004+.016*la,0.,di)*la*4.5+vec3(.85,.2,.16)*exp(-di*17.)*la*.8+vec3(.2,.6,.45)*exp(-di*6.)*la*.14; }
  float t=uTiempo/4.3, i=floor(t), f=fract(t)*4.3, az=h(vec2(i,2.))*6.283; float pu=exp(-f*9.)+.6*exp(-abs(f-.34)*16.); float ce=pow(max(dot(normalize(d.xz+1e-5),vec2(cos(az),sin(az))),0.),26.)*exp(-yy*5.);
  return c+vec3(.42,.66,.6)*pu*ce*(.5+1.4*n2)*(1.-.85*uCalma); }
#endif
void main(){ vec3 d=normalize(vD); float y=d.y; vec3 c;
  if(cMar.x>.5){ float s=max(y,0.); c=mix(cHor,cMedio,smoothstep(0.,.5,s)); vec2 p=d.xz/(s+.25); float o=texture2D(uRuidoTex,p*.09+uTiempo*.012).r+texture2D(uRuidoTex,p*.14-uTiempo*.015).a;
    c=mix(c,cCenit,smoothstep(.35,1.,s)); c+=cSol*pow(max(1.-abs(o-1.)*2.4,0.),3.)*smoothstep(.25,.95,s)*1.3; c+=cSol*pow(max(dot(d,sDir),0.),14.)*.7; }
#ifdef GALAXIA
#ifdef LUNA
  else c=universo(d);
#else
  else { c=universo(d); float yy=max(y,0.), hu=texture2D(uRuidoTex,vec2(d.x,d.z)*.35+uTiempo*.0015).r;
    c*=smoothstep(-.01,.16,y+.05*hu); c+=cHor*(exp(-yy*17.)*(.55+.75*hu)+.07*exp(-yy*5.)); c=mix(c,cHor*.55,smoothstep(.0,-.10,y)); }
#endif
#else
  else {
    c=mix(cHor,cMedio,smoothstep(-.02,.24,y)); c=mix(c,cCenit,smoothstep(.16,.85,y));
    float sd=max(dot(d,sDir),0.); c+=cSol*(pow(sd,6.)*.18+pow(sd,60.)*.35)*smoothstep(-.12,.05,y); c+=cSol*smoothstep(cPar.w,cPar.w+.0006,sd)*14.;
    if(cPar.y>0.&&y>0.){ vec3 q=d*170.; vec2 g=floor(vec2(atan(d.z,d.x)*150.,y*170.)); vec2 f=fract(vec2(atan(d.z,d.x)*150.,y*170.))-.5; float e=h(g); c+=vec3(.8,.9,1.)*step(.975,e)*smoothstep(.22,.0,length(f))*cPar.y*(.5+.5*sin(uTiempo*2.+e*900.))*smoothstep(0.,.25,y); }
    if(cPar.z>0.&&y>0.){ vec2 p=d.xz/(y+.22); float a=texture2D(uRuidoTex,vec2(p.x*.06+uTiempo*.004,p.y*.022)).r; float b=pow(max(1.-abs(a-.52)*9.,0.),2.); c+=mix(vec3(.1,.95,.55),vec3(.45,.25,.95),smoothstep(.25,.6,y))*b*cPar.z*smoothstep(.04,.3,y)*(1.-smoothstep(.6,.95,y))*(.6+.4*texture2D(uRuidoTex,vec2(p.x*.7,uTiempo*.03)).g); }
    if(cPar.x>0.&&y>.0){ vec2 p=vec2(atan(d.z,d.x)/6.2831853+.5+uTiempo*.00004,sqrt(y)); vec2 o=texture2D(uRuidoTex,d.xz/(y+.12)*.35+uTiempo*.004).ra-.5; p+=o*vec2(.0012,.004); // el borde hierve despacio
      if(uViv>0.){ vec2 q=d.xz/(y+.3); vec2 m=texture2D(uRuidoTex,q*.8+uTiempo*vec2(.011,.007)).ra-.5; p+=vec2(sin(uTiempo*.02)*.05*(.5+p.y)+uTiempo*.00025, 0.)+m*vec2(.012,.03)*(.4+y); } // y en calidad alta se desplazan, se estiran y crecen
      vec4 n=textureLod(tNube,p,0.)*smoothstep(.0,.035,y); float le=n.b/max(n.a,.001); c=c*(1.-n.a+n.b)+(nLuz*n.r*(1.-.85*uLluvia.z)+nSom*n.g*(1.-.45*uLluvia.z))*(1.-le); } // con tormenta se apagan
    c=mix(c,cHor*.82,smoothstep(.0,-.12,y));
#ifdef RUINAS
    c=roto(d,c);
#endif
  }
#endif
  // Nubes de tormenta: tapan el cielo a trozos y el rayo las enciende por dentro
  if(uLluvia.z+uLluvia.w>0.&&cMar.x<.5&&y>-.12){ float yy=max(y,0.); vec2 p=d.xz/(yy+.16)*.05+uTiempo*vec2(.0035,.002); float n=textureLod(uRuidoTex,p,0.).r*.62+textureLod(uRuidoTex,p*2.9+.3,0.).a*.38, b=textureLod(uRuidoTex,p+vec2(.02,.012),0.).r;
    float cu=smoothstep(.92-uLluvia.z*1.05,1.12-uLluvia.z*.86,n)*smoothstep(-.12,.03,y)*min(uLluvia.z*3.,1.); vec3 g=mix(vec3(dot(cMedio,vec3(.333)))*.62+cMedio*.12,cHor*.34,.35*exp(-yy*7.)); g*=.42+.95*n+clamp((n-b)*1.6,-.2,.35); c=mix(c,g,cu*.96);
    float cerca=max(dot(normalize(vec3(d.x,yy*.6,d.z)),uRayoD),0.); c+=vec3(.60,.70,1.)*uLluvia.w*(.10+.35*cu*n+pow(cerca,14.)*(.35+2.4*n*n)*(.4+.6*cu)); }
  if(uOsc.w>0.){ float n=textureLod(uRuidoTex,d.xz/(max(y,0.)+.3)*.09+uTiempo*vec2(.006,.003),0.).r; c=mix(c,uOsc.rgb*(.45+1.1*n),uOsc.w*smoothstep(-.02,.3,uOsc.w*1.5-.5+n*.6)); } // tormenta de arena, nube de ceniza o eclipse
  gl_FragColor=vec4(c,1.); }`;

let tierra; // se pide solo al correr en la Luna, y se queda
const laTierra = () => { if (!tierra) { tierra = new THREE.TextureLoader().load('texturas/tierra.jpg'); tierra.colorSpace = THREE.SRGBColorSpace; tierra.wrapS = THREE.RepeatWrapping; tierra.anisotropy = 8; } return tierra; };

export function crearCielo(p, nube = null, vivo = false) { // p: definición visual del tema
  const solDir = new THREE.Vector3(...p.sol.dir).normalize(), C = (v) => ({ value: new THREE.Color(v) });
  const u = { uViv: { value: +vivo }, uRuidoTex: U.uRuidoTex, uTiempo: U.uTiempo, uLluvia: U.uLluvia, uOsc: U.uOsc, uRayoD: U.uRayoD, cCenit: C(p.cielo.cenit), cMedio: C(p.cielo.medio), cHor: C(p.cielo.horizonte), cSol: { value: new THREE.Color(p.sol.color).multiplyScalar(p.cielo.sol ?? 1) }, tNube: { value: nube }, nSom: C(p.cielo.nube || '#888'), nLuz: { value: new THREE.Color(p.sol.color).multiplyScalar(p.cielo.nubeSol ?? 1) }, sDir: { value: solDir }, cPar: { value: new THREE.Vector4(p.cielo.nubes || 0, p.cielo.estrellas || 0, p.cielo.aurora || 0, p.cielo.disco || 0.9994) }, cMar: { value: new THREE.Vector3(p.cielo.mar ? 1 : 0) } };
  if (p.cielo.planeta) { u.gPlaneta = { value: new THREE.Vector3(...p.cielo.planeta).normalize() }; u.gLuna = { value: new THREE.Vector3(...p.cielo.luna).normalize() }; }
  if (p.cielo.tierra) { const n = (v) => new THREE.Vector3(...v).normalize(), c = n(p.cielo.centro), h = new THREE.Vector3(0, 1, 0).cross(c).normalize(), a = c.clone().cross(h); u.gTierra = { value: n(p.cielo.tierra) }; u.gCen = { value: c }; u.gVia = { value: h.multiplyScalar(0.72).addScaledVector(a, 0.69).cross(c).normalize() }; u.tTierra = { value: laTierra() }; } // la banda cruza inclinada
  if (p.cielo.grieta) Object.assign(u, { gGrieta: { value: new THREE.Vector3(...p.cielo.grieta).normalize() }, uCalma: U.uCalma });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ uniforms: u, defines: p.cielo.planeta ? { GALAXIA: 1 } : p.cielo.tierra ? { GALAXIA: 1, LUNA: 1 } : p.cielo.grieta ? { RUINAS: 1 } : {}, side: THREE.BackSide, depthWrite: false, depthTest: true, toneMapped: false, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 q=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position*100.,1.); gl_Position=q.xyww; }', fragmentShader: F }));
  m.frustumCulled = false; m.renderOrder = -10; return { malla: m, solDir };
}

export function crearEntorno(renderer, p, nube = null) {
  const esc = new THREE.Scene(), { malla } = crearCielo(p); malla.material = malla.material.clone(); malla.material.uniforms.tNube.value = nube; malla.material.uniforms.uTiempo = { value: 0 }; malla.material.uniforms.uLluvia = { value: new THREE.Vector4() }; malla.material.uniforms.uOsc = { value: new THREE.Vector4(0, 0, 0, 0) }; /* Vector4() nace con w = 1: horneaba el entorno a oscuras */
  if (tierra && p.cielo.tierra) malla.material.uniforms.tTierra.value = tierra; // la copia, aún sin imagen, da un aviso
  malla.material.uniforms.cPar.value.w = 0.9985; malla.material.vertexShader = 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position*60.,1.); }'; esc.add(malla);
  const piso = new THREE.Mesh(new THREE.CircleGeometry(58, 32), new THREE.MeshBasicMaterial({ color: p.cielo.suelo || '#333' })); piso.rotation.x = -Math.PI / 2; piso.position.y = -5; esc.add(piso);
  // Luces de ciudad o de lava alrededor: sin ellas la carrocería de noche queda negra
  (p.entorno || []).forEach(([col, f, ang, alt, an, al]) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(an, al), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(f), side: THREE.DoubleSide })); b.position.set(Math.sin(ang) * 40, alt, Math.cos(ang) * 40); b.lookAt(0, alt, 0); esc.add(b); });
  const g = new THREE.PMREMGenerator(renderer), r = g.fromScene(esc, 0.015, 0.1, 100); g.dispose(); esc.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); r.texture.dispose = () => r.dispose(); return r.texture; // al soltar la textura se suelta todo el destino
}
