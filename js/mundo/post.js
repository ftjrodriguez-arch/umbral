// post.js — Lo que pasa después de dibujar: oclusión, resplandor, rayos de sol, desenfoque por velocidad y color de cine.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U } from './materiales.js';

const V = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }';
const mat = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: 'varying vec2 v;\n' + f, depthTest: false, depthWrite: false, toneMapped: false });
const t = (v = null) => ({ value: v });

export function crearPost(renderer) {
  const qd = new FullScreenQuad(), HF = { type: THREE.HalfFloatType, depthBuffer: false };
  let W = 0, H = 0, esc, ao, aob, ray, dof, niv = [], muestras = 4;
  const mAO = mat({ tz: t(), pI: t(new THREE.Matrix4()), P: t(new THREE.Matrix4()), px: t(new THREE.Vector2()) }, `
    uniform sampler2D tz; uniform mat4 pI,P; uniform vec2 px;
    vec3 pos(vec2 u){ vec4 q=pI*vec4(vec3(u,texture2D(tz,u).r)*2.-1.,1.); return q.xyz/q.w; }
    void main(){ float z=texture2D(tz,v).r; if(z>=1.){gl_FragColor=vec4(1.);return;}
      vec3 p=pos(v),a=pos(v+vec2(px.x,0.)),b=pos(v-vec2(px.x,0.)),c=pos(v+vec2(0.,px.y)),d=pos(v-vec2(0.,px.y));
      vec3 dx=abs(a.z-p.z)<abs(b.z-p.z)?a-p:p-b, dy=abs(c.z-p.z)<abs(d.z-p.z)?c-p:p-d; vec3 n=normalize(cross(dx,dy));
      float g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))), R=clamp(-p.z*.05,.35,2.6), o=0.;
      for(int i=0;i<12;i++){ float f=(float(i)+g)/12., an=(float(i)+g)*2.39996; vec2 of=vec2(cos(an),sin(an))*R*sqrt(f); vec4 q=P*vec4(p+vec3(of,0.),1.); vec2 u=q.xy/q.w*.5+.5;
        vec3 w=pos(u)-p; float l=length(w); o+=max(dot(w/max(l,.001),n)-.12,0.)*smoothstep(R*1.6,0.,l); }
      gl_FragColor=vec4(clamp(1.-o*.17,0.,1.)); }`);
  const mBl = mat({ ta: t(), tz: t(), px: t(new THREE.Vector2()) }, `uniform sampler2D ta,tz; uniform vec2 px;
    void main(){ float z=texture2D(tz,v).r,s=0.,w=0.; for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){ vec2 u=v+(vec2(x,y)+.5)*px; float k=exp(-abs(texture2D(tz,u).r-z)*3e3)+.001; s+=texture2D(ta,u).r*k; w+=k; } gl_FragColor=vec4(s/w); }`);
  const mBaja = mat({ te: t(), px: t(new THREE.Vector2()), umb: t(0) }, `uniform sampler2D te; uniform vec2 px; uniform float umb;
    vec3 c(float x,float y){ return min(texture2D(te,v+vec2(x,y)*px).rgb,vec3(24.)); }
    void main(){ vec3 s=c(0.,0.)*.25+(c(-1.,-1.)+c(1.,-1.)+c(-1.,1.)+c(1.,1.))*.125+(c(-2.,0.)+c(2.,0.)+c(0.,-2.)+c(0.,2.))*.0625;
      if(umb>0.){ float b=max(s.r,max(s.g,s.b)); s*=smoothstep(umb,umb*2.4,b); } gl_FragColor=vec4(s,1.); }`);
  const mSube = mat({ te: t(), px: t(new THREE.Vector2()) }, `uniform sampler2D te; uniform vec2 px; void main(){ vec3 s=vec3(0.); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++) s+=texture2D(te,v+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor=vec4(s/16.*.82,1.); }`);
  mSube.blending = THREE.AdditiveBlending; mSube.transparent = true;
  // Haces de luz: el rayo que sale del ojo se recorre a pasos y en cada uno se mira en el mapa de sombras si ahí da el sol. Así los árboles, los muros y las bocas de túnel cortan la luz en el aire.
  // vol: fuerza, pasos, lo que tapan las nubes (o el oleaje) y tamaño de ese dibujo. Alfa: profundidad, para no manchar los bordes al ampliar
  const mRay = mat({ te: t(), tz: t(), sol: t(new THREE.Vector3()), som: t(), mS: t(new THREE.Matrix4()), iVP: t(new THREE.Matrix4()), ojo: t(new THREE.Vector3()), dS: t(new THREE.Vector3()), cS: t(new THREE.Color()), vol: t(new THREE.Vector4()), aire: t(new THREE.Vector2()), rui: U.uRuidoTex, tpo: U.uTiempo }, `uniform sampler2D te,tz,rui; uniform sampler2DShadow som; uniform mat4 mS,iVP; uniform vec3 sol,ojo,dS,cS; uniform vec4 vol; uniform vec2 aire; uniform float tpo;
    vec3 haces(float z){ vec4 w=iVP*vec4(vec3(v,z)*2.-1.,1.); vec3 d=w.xyz/w.w-ojo; float L=length(d), M=min(L,170.), s=0., g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); d/=L;
      for(int i=0;i<20;i++){ if(float(i)>=vol.y) break; float a=(float(i)+g)/vol.y, l=M*a*a; vec3 p=ojo+d*l, q=(mS*vec4(p,1.)).xyz; vec2 b=min(q.xy,1.-q.xy); float da=1.;
        if(min(b.x,b.y)>0.&&q.z<1.) da=mix(1.,texture(som,vec3(q.xy,q.z-.0008)),smoothstep(0.,.22,min(b.x,b.y)));
        if(vol.z>0.){ vec2 n=(p.xz-dS.xz*p.y/max(dS.y,.15))*vol.w+tpo*vec2(.0022,.0013)*(1.+vol.w*300.); da*=1.-vol.z*smoothstep(.46,.66,texture2D(rui,n).r*.7+texture2D(rui,n*2.7).a*.3); }
        s+=(da-.3)*a*exp(-max(p.y-aire.x,0.)*aire.y); }
      float c=dot(d,dS), f=.09+.91*pow(max(.5+.5*c,0.),9.); return cS*(s*2.*M/vol.y)*f*vol.x*.001; }
    void main(){ float z=texture2D(tz,v).r; vec3 h=vol.x>0.?haces(z):vec3(0.); if(sol.z<=0.){ gl_FragColor=vec4(h,z); return; } vec2 d=(sol.xy-v)/26.; vec2 u=v+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec3 s=vec3(0.); float k=1.;
      for(int i=0;i<26;i++){ vec2 q=clamp(u,0.,1.); s+=min(texture2D(te,q).rgb,vec3(3.))*step(.99999,texture2D(tz,q).r)*k; k*=.955; u+=d; } gl_FragColor=vec4(s/26.*sol.z+h,z); }`);
  // Profundidad de campo a media resolución. foco: distancia nítida (de, hasta), metros hasta el máximo y radio en alturas de pantalla
  const mDof = mat({ te: t(), tz: t(), pr: t(new THREE.Vector2()), foco: t(new THREE.Vector4()), asp: t(1.7) }, `uniform sampler2D te,tz; uniform vec2 pr; uniform vec4 foco; uniform float asp;
    float coc(vec2 u){ float d=pr.y/(texture2D(tz,u).r*2.-1.+pr.x); return clamp(d>foco.y?(d-foco.y)/(foco.z*4.):(foco.x-d)/(foco.x*.6),0.,1.); }
    void main(){ float c0=coc(v), g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.2831; vec3 s=min(texture2D(te,v).rgb,vec3(18.)); float w=1., m=c0; for(int i=0;i<30;i++){ float f=sqrt((float(i)+.6)/30.), an=float(i)*2.39996+g; vec2 u=v+vec2(cos(an)/asp,sin(an))*f*foco.w; float c=coc(u), k=smoothstep(f-.25,f+.1,c)*step(.001,c); s+=min(texture2D(te,u).rgb,vec3(18.))*k; w+=k; m=max(m,k*c*step(coc(u),1.)*.9); } gl_FragColor=vec4(s/w,c0); }`);
  const uf = { td: t(), pr: t(new THREE.Vector2()), foco: t(new THREE.Vector4()), te: t(), tz: t(), ta: t(), tb: t(), tr: t(), iVP: t(new THREE.Matrix4()), pVP: t(new THREE.Matrix4()), fz: t(new THREE.Vector4()), gr: t(new THREE.Vector4()), tinteS: t(new THREE.Color()), tinteL: t(new THREE.Color()), tpo: t(0), onda: t(new THREE.Vector3()), dest: t(new THREE.Vector4()), asp: t(1.7), gotas: t(new THREE.Vector4()) }; // gotas: cantidad, 1 = con limpiaparabrisas, fase del barrido, plano cercano (0 = gotas en el objetivo, delante de todo)
  const mFin = mat(uf, `
    uniform sampler2D te,tz,ta,tb,tr,td; uniform vec2 pr; uniform vec4 foco; uniform mat4 iVP,pVP; uniform vec4 fz,gr,dest; uniform vec3 tinteS,tinteL,onda; uniform float tpo,asp; uniform vec4 gotas;
    float az(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    // Gotas del parabrisas: quietas que aparecen y se secan, y otras que el viento arrastra hacia arriba
    vec3 gota(vec2 u,float n,float vel){ vec2 q=u*vec2(n*asp,n); float c0=floor(q.x); q.y-=tpo*vel*(.5+az(vec2(c0,7.))); vec2 id=floor(q),f=fract(q)-.5; float h=az(id+n),h2=az(id*1.7+n); vec2 o=f-(vec2(h,h2)-.5)*.6; o.y*=mix(1.,.55,step(.01,vel)); float r=(.05+.2*h*h2)*smoothstep(0.,.25,fract(h2*9.+tpo*.12)); r*=.78; float d=length(o); float m=smoothstep(r,r*.55,d)*step(1.02-.72*min(gotas.x,1.),h2); return vec3(o/max(r,.01)*m,m); }
    bool fuera(vec2 u){ return gotas.w<=0.||gotas.w>1.9*(1.-texture2D(tz,u).r); } // el salpicadero y las manos están por dentro del cristal
    // Escobilla: devuelve la parte de vuelta que hace que pasó por aquí, y en x si estamos sobre ella
    vec2 barrido(vec2 u,vec2 piv,float L){ vec2 r=(u-piv)*vec2(asp,1.); float l=length(r), a=(atan(r.x,r.y)+1.22)/2.2, f=fract(gotas.z), x=acos(1.-2.*clamp(a,0.,1.))/6.28318, s=min(fract(f-x),fract(f+x)); float an=-1.22+2.2*(.5-.5*cos(6.28318*f)); vec2 e=vec2(sin(an),cos(an)); float al=dot(r,e), la=abs(r.x*e.y-r.y*e.x);
      float en=step(0.,a)*step(a,1.)*step(L*.16,l)*step(l,L); return vec2(max(smoothstep(.0078,.0058,la)*step(L*.16,al),smoothstep(.015,.012,la)*step(0.,al)*step(al,L*.3))*step(al,L),en>0.?s:1.); }
    // fz: desenfoque, resplandor, oclusión, tono · gr: exposición, contraste, saturación, viñeta · onda: calor, agua, velocidad
    vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
    vec3 luzAire(vec2 u,float z){ vec2 p=1.1/vec2(textureSize(tr,0)); vec3 s=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec4 q=texture2D(tr,u+p*vec2(i%2==0?-1.:1.,i<2?-1.:1.)); float k=.002+exp(-3.*abs(log2((1.000001-q.a)/(1.000001-z)))); s+=q.rgb*k; w+=k; } return s/w; }
    void main(){ vec2 u=v; float z0=texture2D(tz,u).r;
      if(onda.x>0.) u+=onda.x*vec2(sin(u.y*90.+tpo*5.),cos(u.x*70.+tpo*4.))*.0016*smoothstep(.985,.9995,z0)*smoothstep(.75,.45,u.y);
      if(onda.y>0.) u+=onda.y*vec2(sin(u.y*14.+tpo*1.3),cos(u.x*11.+tpo*1.1))*.0016;
      float mg=0.,esc_=0.; if(gotas.x>.01&&fuera(u)){ vec3 g=gota(v,17.,0.)+gota(v+.37,31.,0.)*.8+gota(v+.11,11.,gotas.w>0.?.9:-.25); float seca=1.; if(gotas.y>.5){ vec2 b1=barrido(v,vec2(.20,.13),.66),b2=barrido(v,vec2(.66,.13),.66); seca=smoothstep(.03,.75,min(b1.y,b2.y)); esc_=max(b1.x,b2.x); }
        g*=seca; mg=min(g.z,1.); vec2 w=u-g.xy*.045; if(fuera(w)) u=w; }
      vec4 c0=texture2D(te,u); vec3 c=c0.rgb; float ocl=mix(1.,texture2D(ta,u).r,fz.z*smoothstep(1.,.9999,z0));
      if(fz.x>0.){ vec4 w=iVP*vec4(vec3(u,z0)*2.-1.,1.); w/=w.w; vec4 p=pVP*w; vec2 ve=(u-(p.xy/p.w*.5+.5))*fz.x*step(.01,c0.a); float l=length(ve*vec2(asp,1.)); ve*=min(1.,(.075+.045*onda.z)/max(l,1e-5));
        float g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec3 s=c*ocl; float n=1.;
        if(l>.0008) for(int i=0;i<9;i++){ vec2 q=u-ve*((float(i)+g)/9.); vec4 m=texture2D(te,q); float k=m.a>.5?1.:.0; s+=min(m.rgb,vec3(14.))*ocl*k; n+=k; } c=s/n; } else c*=ocl;
      if(foco.w>0.){ float d=pr.y/(z0*2.-1.+pr.x), k=clamp(d>foco.y?(d-foco.y)/(foco.z*4.):(foco.x-d)/(foco.x*.6),0.,1.); c=mix(c,texture2D(td,u).rgb,smoothstep(.02,.3,k)*(z0<1.?1.:.25)); }
      c=mix(c,vec3(.010,.011,.013),esc_);
      c+=texture2D(tb,u).rgb*fz.y; c=max(c+luzAire(u,z0),0.);
      if(onda.z>0.){ vec2 k=(u-.5)*onda.z*.0025*dot(u-.5,u-.5)*4.; c.r=mix(c.r,texture2D(te,u+k).r,.6*step(.5,c0.a)); c.b=mix(c.b,texture2D(te,u-k).b,.6*step(.5,c0.a)); }
      c*=gr.x*mix(1.,.72+.7*smoothstep(-.2,.6,mg-.4),mg);
      if(fz.w>.5){ c=aces(c*1.15); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,gr.z); c=mix(c,c*c*(3.-2.*c),gr.y); c*=mix(tinteS,tinteL,smoothstep(.0,.75,l)); vec2 q=v-.5; c*=1.-gr.w*dot(q,q)*1.5; }
      else c=clamp(c,0.,1.);
      c=mix(c,dest.rgb,dest.a);
      c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(fract(sin(dot(gl_FragCoord.xy+tpo,vec2(12.9898,78.233)))*43758.5453)-.5)*(fz.w>.5?.022:.006);
      gl_FragColor=vec4(c,1.); }`);
  const sinSombra = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }); sinSombra.depthTexture.compareFunction = THREE.LessEqualCompare; renderer.initRenderTarget(sinSombra); mRay.uniforms.som.value = sinSombra.depthTexture; // el sombreador siempre necesita un mapa de sombras válido
  const negro = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); negro.needsUpdate = true;
  const blanco = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blanco.needsUpdate = true;

  const libre = () => { [esc, ao, aob, ray, dof, ...niv].forEach((r) => r && r.dispose()); esc?.depthTexture?.dispose(); };
  function tam(w, h, ms = muestras) {
    if (w === W && h === H && ms === muestras && esc) return; libre(); W = w; H = h; muestras = ms;
    esc = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: ms, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    const m = [w >> 1, h >> 1]; ao = new THREE.WebGLRenderTarget(...m, { depthBuffer: false }); aob = new THREE.WebGLRenderTarget(...m, { depthBuffer: false }); ray = new THREE.WebGLRenderTarget(w >> 2, h >> 2, HF); dof = new THREE.WebGLRenderTarget(...m, HF);
    niv = []; for (let i = 1; i <= 6; i++) niv.push(new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), HF));
    pasa(mRay, ray); pasa(mDof, dof); // se compila ya: si no, lo hacía en plena carrera al aparecer el sol (50-75 ms)
  }
  const pasa = (m, d, limpia = true) => { qd.material = m; renderer.setRenderTarget(d); const a = renderer.autoClear; renderer.autoClear = limpia; qd.render(renderer); renderer.autoClear = a; };
  const vp = new THREE.Matrix4(), previa = new WeakMap(), sol = new THREE.Vector3(); let corte = 0; // cada cámara recuerda su fotograma anterior

  return {
    uf, tam, get destino() { return esc; }, cortar() { corte++; }, soltar: libre,
    // o: { fx (efectos), desenfoque 0..1, grado, solDir, rayos, haz: { f, luz, color, nubes, dibujo, base, caida }, dt }
    dibujar(cam, o) {
      vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); let q = previa.get(cam); if (!q) previa.set(cam, q = { m: new THREE.Matrix4(), corte: -1 }); const pv = q.m; if (q.corte !== corte) { pv.copy(vp); q.corte = corte; }
      uf.te.value = esc.texture; uf.tz.value = esc.depthTexture; uf.iVP.value.copy(vp).invert(); uf.pVP.value.copy(pv); uf.asp.value = W / H; uf.tpo.value = o.tiempo % 100;
      if (o.fx.oclusion) {
        mAO.uniforms.tz.value = mBl.uniforms.tz.value = esc.depthTexture; mAO.uniforms.pI.value.copy(cam.projectionMatrixInverse); mAO.uniforms.P.value.copy(cam.projectionMatrix); mAO.uniforms.px.value.set(1 / W, 1 / H); pasa(mAO, ao);
        mBl.uniforms.ta.value = ao.texture; mBl.uniforms.px.value.set(2 / W, 2 / H); pasa(mBl, aob); uf.ta.value = aob.texture;
      } else uf.ta.value = blanco;
      uf.tb.value = negro;
      if (o.fx.resplandor) {
        let src = esc.texture, sw = W, sh = H;
        niv.forEach((r, i) => { mBaja.uniforms.te.value = src; mBaja.uniforms.px.value.set(1 / sw, 1 / sh); mBaja.uniforms.umb.value = i ? 0 : o.grado.umbral; pasa(mBaja, r); src = r.texture; sw = r.width; sh = r.height; });
        for (let i = niv.length - 1; i > 0; i--) { mSube.uniforms.te.value = niv[i].texture; mSube.uniforms.px.value.set(1 / niv[i].width, 1 / niv[i].height); pasa(mSube, niv[i - 1], false); }
        uf.tb.value = niv[0].texture;
      }
      uf.foco.value.w = 0; uf.td.value = negro; if (o.fx.profundidad && o.foco) { const P = cam.projectionMatrix.elements, d = mDof.uniforms; uf.foco.value.set(...o.foco); uf.pr.value.set(P[10], P[14]); d.foco.value.copy(uf.foco.value); d.pr.value.copy(uf.pr.value); d.asp.value = W / H; d.te.value = esc.texture; d.tz.value = esc.depthTexture; pasa(mDof, dof); uf.td.value = dof.texture; }
      uf.tr.value = negro; sol.copy(o.solDir).multiplyScalar(1000).add(cam.position).project(cam);
      const r = mRay.uniforms, b = o.rayos > 0 && sol.z < 1 ? Math.max(0, 1 - Math.max(Math.abs(sol.x), Math.abs(sol.y)) / 1.6) : 0, h = o.haz, vol = h && h.f > 0.01 && o.pasosHaz && h.luz.shadow.map; r.vol.value.x = 0;
      if (o.fx.niebla && (b > 0 || vol)) {
        if (vol) { const S = h.luz.shadow; r.som.value = S.map.depthTexture; r.mS.value.copy(S.matrix); r.iVP.value.copy(uf.iVP.value); r.ojo.value.copy(cam.position); r.dS.value.copy(o.solDir); r.cS.value.copy(h.color); r.vol.value.set(h.f, o.pasosHaz, h.nubes, h.dibujo); r.aire.value.set(h.base, h.caida); }
        r.te.value = esc.texture; r.tz.value = esc.depthTexture; r.sol.value.set(sol.x * 0.5 + 0.5, sol.y * 0.5 + 0.5, o.rayos * b); pasa(mRay, ray); uf.tr.value = ray.texture;
      }
      const g = o.grado; uf.fz.value.set(o.desenfoque, o.fx.resplandor ? g.resplandor : 0, o.fx.oclusion ? 1 : 0, o.fx.tono ? 1 : 0); uf.gr.value.set(g.exposicion, g.contraste, g.saturacion, g.vineta);
      uf.tinteS.value.set(g.sombras); uf.tinteL.value.set(g.luces); pasa(mFin, null); pv.copy(vp);
    },
  };
}
