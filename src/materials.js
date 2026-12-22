import * as T from '../vendor/three.module.min.js';
import { LANDGLSL, R } from './world.js';

// Uniforms shared by every material. uF turns the player's local frame into planet coordinates.
export const U = {
  uTime: { value: 0 }, uS: { value: 1 }, uSun: { value: new T.Vector3(0.62, 0.62, 0.42).normalize() }, uVoid: { value: 0 }, uF: { value: new T.Matrix3() }, uSeed: { value: 1 }, uBumps: { value: Array.from({ length: 14 }, () => new T.Vector4()) },
  uK: { value: 0 }, uK2: { value: 0 }, uOdo: { value: new T.Vector2() }, uMask: { value: null }, uCrack: { value: 0 },
  uPC: { value: [0, 1].map(() => new T.Vector3(0, -1, 0)) }, uPE: { value: [0, 1].map(() => new T.Vector3(1, 0, 0)) }, uPZ: { value: [0, 1].map(() => new T.Vector3(0, 0, 1)) }, uPP: { value: [0, 1].map(() => new T.Vector4()) }, uPT: { value: [0, 0] },
};

export const NOISE = /* glsl */`
float hash1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 hash3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash1(i),hash1(i+vec3(1,0,0)),f.x),mix(hash1(i+vec3(0,1,0)),hash1(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash1(i+vec3(0,0,1)),hash1(i+vec3(1,0,1)),f.x),mix(hash1(i+vec3(0,1,1)),hash1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s/.9375;}
vec2 voro(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z);vec3 r=g+hash3(i+g)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}
 return sqrt(vec2(a,b));}
`;
export const BUMP = /* glsl */`
vec3 bumpN(vec3 n,float h,vec3 vp){vec3 sx=dFdx(vp),sy=dFdy(vp);vec3 a=cross(sy,n),b=cross(n,sx);float d=dot(sx,a);
 vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(d)*n-g+n*1e-9);}
`;
export function common(sh) {
  sh.uniforms.uTime = U.uTime; sh.uniforms.uS = U.uS; sh.vertexShader = 'uniform float uTime,uS;\n' + sh.vertexShader; sh.fragmentShader = 'uniform float uTime,uS;\n' + sh.fragmentShader;
}

// ---------- One physically based material for every edible thing. "mat" = roughness, metalness, emissive (-1 = tintable), pattern+param
export const PAT = { plain: 0, wood: 1, brick: 2, glass: 3, roof: 4, leaf: 5, rock: 6, wool: 7, plaster: 8, moon: 9, gas: 10, earth: 11, sun: 12, mountain: 13, city: 14, cloud: 15, web: 16 };
export function propMaterial() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 1 });
  m.onBeforeCompile = sh => {
    common(sh);
    sh.vertexShader = 'attribute vec4 mat;attribute vec4 aInst;varying vec4 vMat;varying vec4 vInst;varying vec3 vO,vON;varying float vSc;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vMat=mat;vInst=aInst;vO=position;vON=normal;
      #ifdef USE_INSTANCING
      vSc=length(instanceMatrix[0].xyz);
      #else
      vSc=1.;
      #endif
      if(floor(mat.w+.001)==5.)transformed+=.006*sin(uTime*1.7+position.zxy*9.+aInst.x*40.)*position.y;`);
    sh.fragmentShader = 'varying vec4 vMat;varying vec4 vInst;varying vec3 vO,vON;varying float vSc;\n' + NOISE + BUMP + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
      vec3 base=vColor.rgb; float pr=vMat.x,pm=vMat.y,pe=max(vMat.z,0.),ph=0.; vec3 emi=vec3(0.);
      if(vMat.z<-.5){ vec3 tn=.55+.45*cos(6.283*(vInst.x*3.7+vec3(0.,.33,.67))); base=mix(base,tn*.75,.8); }
      int pat=int(floor(vMat.w+.001)); float q=fract(vMat.w+.001); vec3 p=vO, sd=vec3(vInst.x*71.3), an=abs(vON);
      vec2 uv=an.y>.7?p.xz:(an.x>an.z?p.zy:p.xy); float px=max(length(fwidth(p)),1e-5);
      if(pat==0){ float n=fbm(p*14.+sd); base*=.86+.28*n; pr=clamp(pr+.18*(n-.5),.04,1.); }
      else if(pat==1){ vec2 w=vec2(uv.x/max(q*.2,.01),uv.y); float id=floor(w.x),gx=abs(fract(w.x)-.5); float gr=fbm(vec3(uv.x*90.,uv.y*7.+id*9.,id+vInst.x*9.));
        base*=.62+.6*gr; base*=.8+.4*hash1(vec3(id,3.,vInst.x)); float ln=smoothstep(.42,.5,gx); base*=1.-.65*ln; ph=(gr*.25-ln)*.006; pr=.78; }
      else if(pat==2){ vec2 b=uv/(vec2(.24,.1)*max(q,.05)); b.x+=.5*mod(floor(b.y),2.); vec2 f=abs(fract(b)-.5); float aw=clamp(1.4-length(fwidth(b))*1.6,0.,1.);
        float mo=max(smoothstep(.44,.5,f.x),smoothstep(.36,.46,f.y))*aw; base*=.7+.55*hash1(vec3(floor(b),1.)); base*=.8+.4*fbm(p*20.+sd); base=mix(base,vec3(.42,.39,.35),mo); ph=-mo*.003; pr=.88; }
      else if(pat==3){ if(an.y<.6){ vec2 w=uv/(vec2(.09,.12)*max(q,.03)); vec2 f=abs(fract(w)-.5); vec2 fw=fwidth(w); float aw=clamp(1.5-max(fw.x,fw.y)*1.5,0.,1.);
          float win=(1.-smoothstep(.32,.32+fw.x+.02,f.x))*(1.-smoothstep(.31,.31+fw.y+.02,f.y)); win=mix(.55,win,aw); float r=hash1(vec3(floor(w),floor(vInst.x*99.)+floor(dot(vON,vec3(3.,5.,7.)))));
          base*=.85+.3*fbm(p*9.+sd); base=mix(base,mix(vec3(.05,.085,.115),vec3(.13,.18,.22),r*r)*(.7+.6*p.y),win); pr=mix(pr,.08+.1*r,win); pm=mix(pm,.35,win);
          emi+=mix(vec3(.07,.045,.025),win*step(.84,hash1(vec3(floor(w)*1.7,3.+floor(vInst.x*50.))))*mix(vec3(1.,.62,.28),vec3(.8,.9,1.),step(.93,r))*(.25+r*.6),aw)*vMat.z; ph=-win*.004*aw; }
        else base=vec3(.17)*(.7+.6*fbm(p*20.)); }
      else if(pat==4){ vec2 b=vec2(uv.x,p.y*1.4)/(.07*max(q,.05)); b.x+=.5*mod(floor(b.y),2.); vec2 f=fract(b); float aw=clamp(1.4-length(fwidth(b))*1.4,0.,1.);
        base*=mix(1.,(.6+.6*f.y)*(1.-.5*smoothstep(.42,.5,abs(f.x-.5))),aw)*(.75+.5*hash1(vec3(floor(b),2.))); ph=f.y*-.004*aw; pr=.8; }
      else if(pat==5){ float n=fbm(p*5.+sd); base*=.55+.95*n; base=mix(base,base*vec3(1.5,1.15,.5),.35*hash1(vec3(vInst.x*31.,2.,1.))); base*=.5+.6*smoothstep(-.2,.7,length(p-vec3(0.,.6,0.))*2.); pr=.62; }
      else if(pat==6){ float n=fbm(p*6.+sd),c=vn(p*26.+sd); base*=.5+.8*n; base=mix(base,vec3(.2,.24,.1),smoothstep(.56,.75,fbm(p*4.+sd+9.))*smoothstep(.2,.8,vON.y)*step(q,.5)); ph=(n*.05+c*.012); pr=.9; }
      else if(pat==7){ float n=voro(p*(22.+q*60.)+sd).x; float l=fbm(p*8.+sd); base*=.55+.35*l+.45*(1.-n); ph=(1.-n)*.014; pr=.95; }
      else if(pat==8){ float n=fbm(p*vec3(9.,3.,9.)+sd); base*=.78+.36*n; ph=vn(p*120.)*.0012; pr=.88; }
      else if(pat==9){ vec3 s=p*2.+sd; float h=fbm(s*3.),cr=0.; for(int i=0;i<3;i++){ float k=float(i)*2.6+4.; float v=voro(p*k+sd+float(i)*7.).x; cr+=(smoothstep(.18,.3,v)-1.2*smoothstep(.3,.42,v)*.5)*(.5/float(i+1)); }
        base*=.45+.8*h+.25*cr; ph=h*.05+cr*.018; pr=.95; }
      else if(pat==10){ vec3 n=normalize(p-vec3(0.,.5,0.)); float w=fbm(vec3(n.x*3.,n.y*5.,n.z*3.)+sd+uTime*.02); float b=n.y*9.+w*1.9; float s=.5+.5*sin(b*2.+vInst.x*20.),s2=.5+.5*sin(b*5.3);
        float st=smoothstep(.2,.0,length((n-normalize(vec3(.6,-.25,.75)))*vec3(1.,2.,1.))); base=mix(base*1.15,base*vec3(.6,.45,.38),s*.75); base*=.85+.3*s2; base=mix(base,vec3(.62,.17,.07),st*.8*q*2.); pr=.75; }
      else if(pat==11){ vec3 n=normalize(p-vec3(0.,.5,0.)); float h=fbm(n*2.1+4.7)+.35*(fbm(n*8.+2.)-.5); float land=smoothstep(.5,.52,h); vec3 lc=mix(vec3(.06,.16,.035),vec3(.42,.31,.15),smoothstep(.45,.62,fbm(n*3.+20.))); lc=mix(lc,vec3(.85),smoothstep(.76,.86,abs(n.y)+.08*h));
        base=mix(mix(vec3(.006,.03,.1),vec3(.015,.12,.2),smoothstep(.42,.5,h)),lc,land); pr=mix(.18,.85,land); ph=land*h*.03; float cl=smoothstep(.5,.72,fbm(n*4.+vec3(uTime*.02,0.,3.)+fbm(n*6.)*1.4)); base=mix(base,vec3(.9),cl); pr=mix(pr,.9,cl);
        emi+=vec3(.12,.35,1.)*pow(1.-max(dot(normalize(vNormal),normalize(vViewPosition)),0.),3.)*1.1; }
      else if(pat==12){ vec3 n=p*(3.+q*5.); float a=fbm(n*2.+uTime*.12),b=voro(n*4.+a*2.+uTime*.1).x; float g=a*.7+(1.-b)*.6; emi=base*(.5+2.6*g*g)*vMat.z; base=vec3(0.); pr=1.; }
      else if(pat==13){ float n=fbm(p*9.+sd),r=vn(p*32.+sd); float sl=vON.y; base=mix(vec3(.05,.1,.028),vec3(.23,.19,.15),smoothstep(.1,.32,p.y+n*.2)); base*=.55+.8*n; float sn=smoothstep(q*2.-.06,q*2.+.06,p.y+(n-.5)*.35)*smoothstep(.12,.42,sl+n*.3); base=mix(base,vec3(.86,.9,.96),sn); ph=(n*.06+r*.012); pr=mix(.92,.5,sn); }
      else if(pat==14){ vec2 w=p.xz*30.; vec2 f=abs(fract(w)-.5); float r=step(.42,max(f.x,f.y)); base*=.7+.5*hash1(vec3(floor(w),1.)); emi+=vec3(1.,.55,.2)*step(.6,hash1(floor(p*85.)))*.8*step(an.y,.6); pr=.8; }
      else if(pat==15){ float n=fbm(p*5.+sd+uTime*.05); base*=.82+.25*n; ph=n*.05; pr=1.; }
      else if(pat==16){ vec3 n=p*5.; vec2 v=voro(n+uTime*.03); float fl=smoothstep(.22,.0,v.y-v.x); vec2 v2=voro(n*2.7+4.); float f2=smoothstep(.16,.0,v2.y-v2.x); vec3 c=mix(vec3(.9,.25,.75),vec3(.25,.55,1.),fbm(n*.6)); emi=c*(fl*2.2+f2*.8+.05)+vec3(1.,.9,.8)*fl*f2*4.; base=vec3(.01); pr=.3; }
      emi+=vColor.rgb*pe*(pat==12||pat==3||pat==16?0.:1.);
      float dg=vInst.y; if(dg>.01){ float ck=smoothstep(.09,.0,voro(p*7.+sd).y-voro(p*7.+sd).x); base*=1.-dg*.7*ck; base*=1.-.25*dg; }
      emi+=vInst.z*vec3(1.,.32,.22)*(.12+.5*pow(1.-max(dot(normalize(vNormal),normalize(vViewPosition)),0.),2.));
      diffuseColor.rgb=base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(pr,.04,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(pm,0.,1.);')
      .replace('#include <normal_fragment_maps>', 'if(ph!=0.)normal=bumpN(normal,ph*vSc,-vViewPosition);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=emi;');
  };
  return m;
}

// Additive billboards and discs attached to props: nebulae, coronas, spiral arms, accretion discs.
export function glowMaterial() {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uTime: U.uTime },
    vertexShader: `attribute vec3 aCorner;attribute float aKind;attribute vec3 color;attribute vec4 aInst;varying vec2 vC;varying vec3 vCol;varying float vK,vS;
    void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);float sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz);vC=aCorner.xy;vCol=color;vK=aKind;vS=aInst.x;
     vec4 mv; if(aKind<.5){mv=viewMatrix*w;mv.xy+=aCorner.xy*aCorner.z*vec2(sx,mix(sy,sx,.3));}else{w=modelMatrix*instanceMatrix*vec4(position+vec3(aCorner.x,0.,aCorner.y)*aCorner.z,1.);mv=viewMatrix*w;}
     gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uTime;varying vec2 vC;varying vec3 vCol;varying float vK,vS;${NOISE}
    void main(){float r=length(vC);if(r>1.)discard;float a;vec3 c=vCol;
     if(vK<.5){a=pow(1.-r,2.2)*(.45+1.1*fbm(vec3(vC*2.4,vS*50.+vCol.x*9.)));}
     else if(vK<1.5){float th=atan(vC.y,vC.x);float arm=.5+.5*cos(2.*th-9.*log(r+.06)+uTime*.25);float n=fbm(vec3(vC*7.,vS*30.));a=pow(1.-r,1.4)*(.18+1.5*pow(arm,2.5)*n)+exp(-r*r*50.)*2.4;c=mix(vCol,vec3(1.,.82,.6),exp(-r*r*18.));c=mix(c,vec3(1.,.35,.55),smoothstep(.62,.8,n)*arm*.6);}
     else if(vK<2.5){float th=atan(vC.y,vC.x);float s=fbm(vec3(r*16.-uTime*.4,th*1.2+r*6.-uTime*2.,vS*9.));a=smoothstep(.3,.38,r)*pow(1.-r,1.3)*(.5+2.8*s);c=mix(vec3(1.,.9,.75),vCol,smoothstep(.35,.7,r));}
     else {float b=.5+.5*sin(r*70.);a=smoothstep(.55,.6,r)*smoothstep(1.,.96,r)*(.25+.5*b*vn(vec3(r*40.)))*(1.-smoothstep(.79,.8,r)*smoothstep(.835,.825,r));}
     gl_FragColor=vec4(c*a,1.);}`,
  });
}

// ---------- Ground: the whole planet, drawn as a disc of rings centred under the player and tightest at their feet
export function planetGeometry() {
  const nr = 120, ns = 144, p = [], ix = []; for (let i = 0; i <= nr; i++) { const t = i / nr, th = i === 0 ? 0 : 0.00025 * Math.pow(Math.PI / 0.00025, t); for (let j = 0; j <= ns; j++) { const a = j / ns * Math.PI * 2; p.push(Math.sin(th) * Math.cos(a) * R, Math.cos(th) * R, Math.sin(th) * Math.sin(a) * R); } }
  for (let i = 0; i < nr; i++) for (let j = 0; j < ns; j++) { const a = i * (ns + 1) + j, b = a + ns + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.map(v => v / R), 3)); g.setIndex(ix); return g;
}
export function groundMaterial() {
  const m = new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.7 });
  m.onBeforeCompile = sh => {
    common(sh); for (const k of ['uF', 'uSeed', 'uBumps', 'uPC', 'uPE', 'uPZ', 'uPP', 'uPT', 'uK', 'uCrack']) sh.uniforms[k] = U[k];
    sh.vertexShader = 'uniform mat3 uF;varying vec3 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=uF*position;');
    sh.fragmentShader = 'varying vec3 vP;uniform float uK,uCrack;uniform vec3 uPC[2],uPE[2],uPZ[2];uniform vec4 uPP[2];uniform float uPT[2];\n' + NOISE + LANDGLSL + BUMP + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
      vec3 nn=normalize(vP),e3=nn*${R.toFixed(1)};float px=length(fwidth(e3)),pr=.95,ph=0.;
      #define FD(f) clamp(1.3-px*f,0.,1.)
      float n1=ifb(e3*.09,4),n2=mix(.5,ifb(e3*.7+3.,3),FD(.7)),n3=mix(.5,ivn(e3*9.),FD(5.)),n4=mix(.5,ivn(e3*31.),FD(16.)),n0=ifb(e3*.011+9.,4);
      float h=landH(nn)+(n0-.5)*.05+(n1-.5)*.012*FD(.02),wt=wetH(nn),land=smoothstep(.498,.498+.0012+px*.0004,h),cd=smoothstep(.82,.86,abs(nn.x)+(wt-.5)*.12+(n1-.5)*.03);
      vec3 grs=mix(vec3(.045,.085,.016),vec3(.15,.155,.035),n1);grs=mix(grs,vec3(.21,.18,.06),smoothstep(.55,.75,n2)*.5);grs=mix(grs,vec3(.028,.07,.018),smoothstep(.5,.4,wt)*.6);
      vec3 dirt=mix(vec3(.13,.085,.05),vec3(.25,.175,.105),n2);float di=smoothstep(.6,.72,ivn(e3*.16+40.)*.6+n1*.4);vec3 lc=mix(grs,dirt,di);
      vec3 sand=mix(vec3(.33,.235,.12),vec3(.44,.34,.19),n2)*(.85+.3*sin(dot(e3,vec3(1.1,.4,.9))*2.+n1*14.)*.3*FD(1.)+.1);lc=mix(lc,sand,smoothstep(.53,.6,wt+(n0-.5)*.1));lc=mix(lc,vec3(.21,.18,.15)*(.6+.8*n2),smoothstep(.6,.74,n0)*.6);
      lc*=(.45+.5*n3+.45*n4)*(.75+.5*mix(.5,ivn(e3*90.),FD(45.)));lc=mix(sand*1.15,lc,smoothstep(.503,.515,h));lc=mix(lc,vec3(.74,.79,.86)*(.8+.25*n2+.1*n4),cd);
      float dp=smoothstep(.36,.498,h);vec3 sea=mix(vec3(.004,.022,.06),vec3(.012,.125,.155),dp*dp);sea=mix(sea,vec3(.6,.66,.66),smoothstep(.4935,.4985,h+.0016*sin(uTime*.9+n1*40.))*(.35+.5*n2));sea=mix(sea,vec3(.62,.7,.76)*(.75+.4*n1),cd*smoothstep(.46,.52,n0+(h-.45)*2.));
      vec3 base=mix(sea,lc,land);pr=mix(mix(.14,.4,smoothstep(1.,30.,px)),.95,land);ph=land*(n2*.22+n3*.03+n4*.012)*FD(.5)+(1.-land)*.018*FD(.6)*(sin(e3.x*3.+uTime+n2*9.)*sin(e3.z*2.6-uTime*.8+n3*2.)+sin(e3.y*4.1+uTime*1.3));
      for(int k=0;k<2;k++){vec4 P=uPP[k];if(P.x<=0.)continue;vec3 t=nn-uPC[k]*dot(nn,uPC[k]);float st=length(t);if(dot(nn,uPC[k])<.5)continue;vec2 g=vec2(dot(t,uPE[k]),dot(t,uPZ[k]))/max(st,1e-7)*asin(min(st,1.))*${R.toFixed(1)};float dc=length(g);float town=1.-smoothstep(P.x-.6-px,P.x+.6+px,dc);if(town<=0.)continue;
       float uP=P.y,uHW=P.z,wk=P.w;vec2 c=abs(mod(g+uP*.5,uP)-uP*.5);float d=min(c.x,c.y),al=c.x<c.y?g.y:g.x,road=1.-smoothstep(uHW-px,uHW+px,d),walk=(1.-smoothstep(uHW+wk-px,uHW+wk+px,d))*(1.-road),xr=step(max(c.x,c.y),uHW);
       vec3 asp=vec3(.05,.05,.053)*(.7+.35*n2+.35*n4+.2*n3);asp*=1.-.35*smoothstep(.012,.0,abs(ivn(e3*.55)-.5))*FD(3.);float mk=(1.-smoothstep(.09,.09+px,d))*step(.5,fract(al/4.))*(1.-xr),ed=(1.-smoothstep(.07,.07+px,abs(d-uHW*.9)))*(1.-xr),mc=max(c.x,c.y),zb=step(uHW+.3,mc)*step(mc,uHW+2.6)*road*step(.5,fract((c.x<c.y?g.x:g.y)*.8));
       asp=mix(asp,vec3(.62,.6,.52)*(.7+.4*n3),max(max(mk,ed*.7),zb)*.85*FD(1.2));vec2 sl=abs(fract(g*.8)-.5);vec3 pav=vec3(.3,.29,.27)*(.65+.3*n2+.25*n3)*(1.-.45*smoothstep(.475,.5,max(sl.x,sl.y))*FD(3.));
       vec3 lot=uPT[k]>.5?vec3(.16,.16,.16)*(.55+.5*n2+.3*n3):mix(vec3(.04,.09,.018),vec3(.1,.135,.035),n1)*(.6+.5*n3+.4*n4)*(.9+.2*step(.5,fract(g.x*.35)));vec3 tc=mix(mix(lot,pav,walk),asp,road);base=mix(base,tc,town);pr=mix(pr,mix(.95,.72-.2*smoothstep(.55,.7,n2),road),town);ph=mix(ph,(n4*.008+n3*.012)*(1.-.5*road)+(1.-road)*.08*FD(1.),town);}
      vec3 emi=vec3(.1,.32,1.)*pow(1.-max(dot(normalize(vNormal),normalize(vViewPosition)),0.),3.5)*uK*1.6;
      if(uCrack>0.){vec2 v=voro(nn*5.);float ck=smoothstep(.02+.16*uCrack,.0,v.y-v.x)*smoothstep(0.,.15,uCrack);base*=1.-ck;emi+=vec3(5.,1.1,.15)*ck*uCrack;}
      diffuseColor.rgb=base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pr;')
      .replace('#include <normal_fragment_maps>', 'normal=bumpN(normal,ph,-vViewPosition);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=emi;');
  };
  return m;
}

// The fabric of spacetime: a glowing lattice that sags under the player. Lives in the player's frame, scrolls by uAt.
export function gridMaterial() {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...U, uAt: { value: new T.Vector2() }, uOn: { value: 0 } },
    vertexShader: `uniform float uS;varying vec2 vL;varying float vD;void main(){vec3 p=position*uS;vL=p.xz/uS;vD=length(vL);p.y-=uS*.75/(1.+vD*vD*1.4)+.02*uS;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform vec2 uAt;uniform float uS,uTime,uVoid,uOn,uK2;varying vec2 vL;varying float vD;
    float ln(float k){vec2 f=abs(fract(fract(uAt/k)+vL*uS/k-.5)-.5)/fwidth(vL*uS/k);return 1.-min(min(f.x,f.y)/1.3,1.);}
    void main(){float o=log(uS)/log(4.),b=pow(4.,floor(o))*2.,m=fract(o);float l=ln(b)*.5*(1.-m)+ln(b*4.)*.8;float w=.6+.6*exp(-pow(vD-mod(uTime*3.,18.),2.));gl_FragColor=vec4(mix(vec3(.02,.1,.5),vec3(.25,.04,.55),uK2)*l*exp(-vD*.2)*w*uOn*.6*(1.-uVoid),1.);}`,
  });
}

// Day sky that thins into space (uK), then into the coloured deep field between galaxies (uK2).
export function skyMaterial() {
  return new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { uTime: U.uTime, uS: U.uS, uSun: U.uSun, uVoid: U.uVoid, uK: U.uK, uK2: U.uK2, uGlare: { value: 1 }, uDay: { value: 0.5 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}',
    fragmentShader: `uniform vec3 uSun;uniform float uS,uK,uK2,uTime,uVoid,uGlare,uDay;varying vec3 vD;${NOISE}
    void main(){vec3 d=normalize(vD),c=vec3(0.);float s=max(dot(d,normalize(uSun)),0.);
     if(uK<1.){vec3 A=mix(vec3(.028,.16,.55),vec3(.05,.12,.36),uDay),B=mix(vec3(.48,.62,.75),vec3(.86,.55,.36),uDay),S=mix(vec3(1.,.9,.72),vec3(1.,.62,.32),uDay);c=mix(B,A,pow(clamp(d.y,0.,1.),.45));float cl=smoothstep(.5,.8,fbm(d/max(d.y+.15,.08)*1.6+uTime*.004));c=mix(c,mix(vec3(.9),S,.4)*.95,cl*.6*smoothstep(0.,.2,d.y));c=mix(c,mix(mix(vec3(.08,.09,.03),B*.35,.3),mix(B*.55,A*.8,smoothstep(0.,-.7,d.y)),smoothstep(18.,70.,uS)),smoothstep(.02,-.1,d.y));c+=S*(pow(s,900.)*30.*uGlare+pow(s,24.)*.35+pow(s,5.)*.12);}
     if(uK>0.){float n=fbm(d*2.2+3.),m=fbm(d*4.6+n*2.4);vec3 a=mix(vec3(.0012,.0024,.012),vec3(.0037,.0018,.02),uK2),b=mix(vec3(.023,.013,.098),vec3(.1,.012,.22),uK2),g=mix(vec3(.006,.034,.14),vec3(.007,.08,.19),uK2);
      vec3 q=mix(a,b,smoothstep(.3,.72,m))*pow(n,1.6)*3.4+g*pow(smoothstep(.42,.8,fbm(d*3.3+n*2.+9.)),1.6)*2.6;q*=.35+.9*vn(d*9.+m*5.);
      for(int i=0;i<3;i++){float k=70.+float(i)*75.;vec3 r=d*k,id=floor(r);vec3 h=hash3(id+float(i)*31.);float l=length(fract(r)-.5-(h-.5)*.6);q+=step(.93,h.x)*smoothstep(.16,.0,l)*mix(vec3(.6,.75,1.),vec3(1.,.75,.5),h.y)*(.4+h.z*3.);}
      q+=vec3(1.,.9,.75)*(1.-uK2)*uGlare*(pow(s,700.)*14.+pow(s,40.)*.25);c=mix(c,q,uK);}
     gl_FragColor=vec4(c*(1.-uVoid),1.);}`,
  });
}
