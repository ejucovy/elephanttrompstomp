import * as T from '../vendor/three.module.min.js';
import { el, rc, blend, meshSDF } from './sdf.js';
import { common, NOISE, BUMP } from './materials.js';

const L = (a, b, t) => a + (b - a) * t, sat = x => Math.min(1, Math.max(0, x)), sm = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// Faces +x, feet on y=0, roughly 1 unit at the shoulder. F comes from body() in genes.js.
function joints(F) {
  const b = F.baby, m = F.m, leg = L(1, 0.86, b) * F.leg, up = (leg - 1) * 0.5;
  const y = v => v + up, kn = v => v * (1 + up / 0.6), hs = L(1, 1.14, b);
  const J = {
    body: [0, y(0.66), 0], neck: [0.32, y(0.79), 0], head: [0.5, y(0.86), 0],
    fl: [0.25, y(0.56), 0.165], bl: [-0.32, y(0.55), 0.155], tail: [-0.53, y(0.74), 0],
  };
  J.hc = [0.66, y(0.9 + 0.03 * m), 0]; J.hs = hs;
  const h = (x, yy, z = 0) => [J.hc[0] + (x - 0.66) * hs, J.hc[1] + (yy - 0.9) * hs, z * hs];
  J.h = h;
  const tl = L(1, 0.8, b), tp = [[0.8, 0.87], [0.905, 0.735], [0.95, 0.6], [0.967, 0.47], [0.973, 0.35], [0.982, 0.245], [1.005, 0.155], [1.045, 0.095], [1.09, 0.065]];
  const yb = 0.05 + (F.flare ? 0.02 : 0), top = h(0.8, 0.87)[1], drop = (top - yb) / (0.87 - 0.065), ext = F.trunkLen - 1;
  J.trunk = tp.map(([x, yy], i) => { const q = h(x, yy), t = i / 8; q[1] = top - (0.87 - yy) * drop * L(1, Math.min(1, tl + 0.12), Math.min(1, up < 0 ? 1 : 0)); q[0] += ext * 0.75 * t * t + ext * 0.12 * Math.sin(t * 3.14); if (ext) q[1] += ext * 0.1 * Math.max(0, t - 0.6); return q; });
  J.tr = [0.108, 0.094, 0.08, 0.069, 0.06, 0.052, 0.046, 0.041, 0.036].map((r, i) => r * hs * L(1, F.trunkR, 0.35 + 0.65 * i / 8) * (1 + F.flare * [0, 0, 0, 0, 0, 0, 0.12, 0.5, 1.15][i]));
  const k = s => [[J.fl[0], J.fl[1], s * J.fl[2]], [0.262, kn(0.31), s * 0.168], [0.262, 0.075, s * 0.168], [0.285, 0.045, s * 0.168]];
  const q = s => [[J.bl[0], J.bl[1], s * J.bl[2]], [-0.285, kn(0.32), s * 0.16], [-0.345, 0.095, s * 0.16], [-0.325, 0.045, s * 0.16]];
  J.legs = [k(1), k(-1), q(1), q(-1)];
  J.tailP = [J.tail, [-0.625, y(0.6), 0], [-0.65, y(0.44), 0], [-0.66, y(0.3), 0]];
  return J;
}
function sculpt(F, J) {
  const m = F.m, b = F.baby, up = J.body[1] - 0.66, h = J.h, hs = J.hs, P = [];
  P.push(el([0.0, 0.655 + up, 0], [0.47, L(0.3, 0.33, m), L(0.275, 0.29, m)]));
  P.push(el([0.2, 0.69 + up, 0], [0.24, 0.29, 0.245]), el([-0.31, 0.655 + up, 0], [0.24, 0.275, 0.24]));
  P.push(el([0.2, 0.84 + up, 0], [0.22, 0.12 + 0.14 * m, 0.13 + 0.04 * m], 0.12));
  P.push(rc([0.34, 0.77 + up, 0], h(0.6, 0.9), 0.205, 0.16 * hs, 0.1));
  P.push(el(h(0.665, 0.925), [0.165 * hs, 0.2 * hs, 0.155 * hs], 0.07));
  P.push(el(h(0.61, 1.06 + 0.035 * m), [0.115 * hs, (0.1 + 0.05 * m) * hs, 0.105 * hs], 0.09));
  P.push(rc(h(0.72, 0.98), J.trunk[0], 0.12 * hs, J.tr[0], 0.06));
  for (const s of [1, -1]) {
    P.push(el(h(0.755, 0.985, s * 0.085), [0.07 * hs, 0.035 * hs, 0.05 * hs], 0.05));   // brow
    P.push(el(h(0.71, 0.86, s * 0.11), [0.09 * hs, 0.085 * hs, 0.055 * hs], 0.06));     // cheek
    P.push(rc(h(0.74, 0.87, s * 0.07), h(0.855, 0.755, s * 0.083), 0.058 * hs, 0.043 * hs, 0.05)); // tusk socket
    P.push(el(h(0.765, 0.925, s * 0.122), [0.032 * hs, 0.026 * hs, 0.02 * hs], 0.03));  // eyelid
  }
  P.push(rc(h(0.7, 0.8), h(0.83, 0.7), 0.075 * hs, 0.032 * hs, 0.04));
  for (let i = 0; i < 8; i++) P.push(rc(J.trunk[i], J.trunk[i + 1], J.tr[i], J.tr[i + 1], 0.02));
  P.push(el([J.trunk[8][0] + 0.02, J.trunk[8][1] + 0.016, 0], [0.026, 0.014, 0.016], 0.02));
  J.legs.forEach((g, i) => {
    const f = i < 2, t = L(1, 1.12, b) * F.legR, ft = L(1, 1.12, b) * F.foot;
    P.push(rc(g[0], g[1], (f ? 0.128 : 0.152) * L(1, t, .6), (f ? 0.087 : 0.09) * t, 0.07), rc(g[1], g[2], (f ? 0.088 : 0.09) * t, (f ? 0.079 : 0.074) * t, 0.05));
    P.push(el([g[3][0] - 0.012, 0.045, g[3][2]], [0.108 * ft, 0.062 * L(1, F.foot, .5), 0.1 * ft], 0.05));
    P.push(el([g[1][0] + 0.02, g[1][1], g[1][2]], [0.08 * t, 0.075, 0.075 * t], 0.05));
  });
  const tp = J.tailP; for (let i = 0; i < 3; i++) P.push(rc(tp[i], tp[i + 1], 0.036 - i * 0.008, 0.028 - i * 0.008, 0.03));
  if (F.back === 'hump' || F.back === 'humps') { P.push(el([0.14, 0.94 + up, 0], [0.17, 0.2, 0.13], 0.1)); if (F.back === 'humps') P.push(el([-0.22, 0.9 + up, 0], [0.16, 0.2, 0.13], 0.1)); }
  if (F.tail === 'club' || F.tail === 'mace') P.push(el([tp[3][0] - 0.02, tp[3][1] - 0.02, 0], [0.075, 0.07, 0.07], 0.03));
  if (F.tail === 'brush' || F.tail === 'plume') P.push(el(tp[3], [0.03, 0.05, 0.03], 0.03));
  if (F.tusk === 'shovel') P.push(rc(h(0.78, 0.74), h(0.95, 0.63), 0.075 * hs, 0.05 * hs, 0.05));
  if (F.tusk === 'quad') for (const s of [1, -1]) P.push(rc(h(0.76, 0.74, s * 0.03), h(0.86, 0.68, s * 0.035), 0.05 * hs, 0.035 * hs, 0.04));
  const f = blend(P, 0.08);
  const ground = f => (x, y, z) => { const d = f(x, y, z), g = 0.003 - y, h2 = Math.max(0.02 - Math.abs(d - g), 0) / 0.02; return Math.max(d, g) + h2 * h2 * 0.005; };
  const out = ground(f); out.local = (...a) => ground(f.local(...a)); return out;
}

const SKINF = /* glsl */`
// wrinkle height plus the masks used for colour: x height, y cracks, z folds and trunk rings
vec3 hide(vec3 p,float tr,float al,float st){float n=vn(p*7.)*.6+vn(p*15.)*.4;vec2 v=voro(p*vec3(44.,72.,44.)+n*5.);float cr=(1.-smoothstep(.0,.34,v.y-v.x))*(.35+.65*vn(p*5.+9.));
 float fo=pow(abs(sin(p.y*70.+n*5.+p.x*9.+vn(p*26.)*1.6)),6.)*(.3+.7*vn(p*9.+4.))*(1.-tr)*st;float ri=tr*pow(.5+.5*sin(al*210.+n*6.),3.);
 return vec3(-(cr*.0011+fo*.0017+ri*.0034)+vn(p*70.)*.0007,cr,max(fo,ri));}
vec3 bump3(vec3 n,float h,float hx,float hy,vec3 vp){vec3 sx=dFdx(vp),sy=dFdy(vp),a=cross(sy,n),b=cross(n,sx);float d=dot(sx,a);return normalize(abs(d)*n-sign(d)*((hx-h)*a+(hy-h)*b)+n*1e-9);}
`;
const SKIN = /* glsl */`
 vec3 p=vR,px=dFdx(vR),py=dFdy(vR); float tr=vX.y; float pr=.72,ph=0.; vec3 fc=cross(px,py);float st=smoothstep(.45,.9,length(fc.xz)/max(length(fc),1e-12));vec3 h0=hide(p,tr,vX.z,st); float hx=hide(p+px,tr,vX.z+dFdx(vX.z),st).x,hy=hide(p+py,tr,vX.z+dFdy(vX.z),st).x;
 float fade=clamp(1.25-(length(px)+length(py))*42.,0.,1.); hx=mix(h0.x,hx,fade); hy=mix(h0.x,hy,fade);
 float n=fbm(p*7.),n2=mix(.5,fbm(p*31.),fade);
 vec3 base=mix(vec3(.15,.133,.12),vec3(.3,.265,.235),n*.75+n2*.35); base=mix(base,vec3(.27,.175,.11),smoothstep(.45,.72,fbm(p*3.+5.))*.55);
 base=mix(base,vec3(.3,.215,.14),smoothstep(.22,.0,p.y)*.6);
 base*=1.-(.3*h0.y+.2*h0.z)*mix(.6,1.,fade);
 float pk=smoothstep(.56,.74,fbm(p*17.+3.))*vX.w; base=mix(base,vec3(.46,.27,.22),pk*.5);
 float ao=vX.x; base*=mix(.4,1.,ao); pr=mix(.8,.56,n2);`;
const COSMIC = /* glsl */`
 vec3 emi=vec3(0.); if(uCos>0.){ float q=fbm(vR*3.+uTime*.05),w=fbm(vR*6.+q*3.-uTime*.03); vec3 neb=mix(vec3(.02,.05,.3),vec3(.65,.08,.55),smoothstep(.35,.7,w)); neb=mix(neb,vec3(.1,.8,.95),smoothstep(.55,.8,q)*uCos*.7);
  vec3 sp=vR*46.; vec3 h=hash3(floor(sp)); float st=step(.86,h.x)*smoothstep(.3,.0,length(fract(sp)-.5-(h-.5)*.4))*(.5+.5*sin(uTime*3.*h.y+h.z*40.));
  float rim=pow(1.-max(dot(normalize(vNormal),normalize(vViewPosition)),0.),2.5); emi=(neb*pow(w,1.5)*1.4+st*vec3(2.2,2.,1.7)+rim*vec3(.25,.45,1.2))*uCos; base=mix(base,base*vec3(.35,.4,.75),uCos*.8); }
 emi+=uGlow*vec3(1.,.72,.38)*(.25+1.6*pow(1.-max(dot(normalize(vNormal),normalize(vViewPosition)),0.),2.));`;

export class Elephant {
  constructor() {
    this.root = new T.Group(); this.shells = 26; this.u = { uN: { value: 26 }, uCos: { value: 0 }, uGlow: { value: 0 }, uFurC: { value: new T.Color(0x4a2a14) }, uTip: { value: new T.Color(0xa86a35) }, uFrost: { value: 0 }, uWind: { value: new T.Vector3() } };
    this.cache = []; this.phase = 0; this.speed = 0; this.t = 0; this.pose = new Float32Array(8); this.gulps = []; this.act = null; this.blink = 0;
    this.mats();
  }
  patch(m, body, vert = '', fragHead = '', color = SKIN, post = '') {
    m.onBeforeCompile = sh => {
      common(sh); Object.assign(sh.uniforms, this.u);
      sh.vertexShader = 'attribute vec4 aX;varying vec3 vR;varying vec4 vX;varying float vT;uniform vec3 uWind;\n' + (body === 2 ? 'uniform float uN;attribute float aFur;\n' : '') + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;vX=aX;vT=0.;\n' + vert);
      sh.fragmentShader = 'varying vec3 vR;varying vec4 vX;varying float vT;uniform float uCos,uGlow,uFrost;uniform vec3 uFurC,uTip;\n' + NOISE + BUMP + (color === SKIN ? SKINF : '') + fragHead + sh.fragmentShader
        .replace('#include <color_fragment>', color + COSMIC + 'diffuseColor.rgb=base;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pr;')
        .replace('#include <normal_fragment_maps>', (color === SKIN ? 'normal=bump3(normal,h0.x*uS,hx*uS,hy*uS,-vViewPosition);' : 'normal=bumpN(normal,ph*uS,-vViewPosition);') + post)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=emi;');
    };
    m.customProgramCacheKey = () => 'el' + body + color.length;
    return m;
  }
  mats() {
    this.skin = this.patch(new T.MeshStandardMaterial({ envMapIntensity: 0.8 }), 1);
    this.earM = this.patch(new T.MeshStandardMaterial({ envMapIntensity: 0.8, side: T.DoubleSide }), 1.5);
    this.nail = this.patch(new T.MeshStandardMaterial(), 3, '', '', 'float pr=.5,ph=0.;vec3 base=vec3(.36,.29,.21)*(.6+.6*fbm(vR*60.));');
    this.ivory = this.patch(new T.MeshPhysicalMaterial({ clearcoat: 0.5, clearcoatRoughness: 0.35 }), 4, '', '', `float g=vX.x;float gr=fbm(vec3(g*7.,vR.yz*70.));float pr=.34+.25*gr,ph=gr*.001;vec3 base=mix(vec3(.8,.68,.47),vec3(.74,.66,.52),gr);base*=.75+.35*gr;base=mix(base,vec3(.32,.19,.09),smoothstep(.22,.0,g)*.75+.3*smoothstep(.55,.75,fbm(vec3(g*30.,vR.yz*12.))));base*=1.-.12*pow(abs(sin(g*85.+gr*3.)),9.);`);
    this.eyeM = this.patch(new T.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.03 }), 5, '', '', 'float pr=.25,ph=0.;float e=1.-vX.x;vec3 base=mix(vec3(.004),mix(vec3(.3,.12,.025),vec3(.09,.03,.008),smoothstep(.1,.42,e)),smoothstep(.035,.075,e));base=mix(base,vec3(.09,.06,.045),smoothstep(.36,.5,e));');
    this.webM = this.patch(new T.MeshPhysicalMaterial({ side: T.DoubleSide, clearcoat: .6, clearcoatRoughness: .3 }), 7, '', '', 'float pr=.45,ph=0.;float vein=smoothstep(.5,.9,fbm(vR*vec3(60.,20.,60.)));vec3 base=mix(vec3(.3,.16,.12),vec3(.55,.24,.12),vX.x)*(1.-.35*vein);');
    this.chitin = this.patch(new T.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .18 }), 8, '', '', 'float pr=.3,ph=0.;vec3 base=mix(vec3(.02,.018,.016),vec3(.12,.05,.02),fbm(vR*40.));');
    this.plumeM = this.patch(new T.MeshPhysicalMaterial({ side: T.DoubleSide, iridescence: 1, iridescenceIOR: 1.5, roughness: .4 }), 6, '', '', `vec2 f=vec2(vX.x-.5,vX.y);float e=length((f-vec2(0.,.8))*vec2(1.,2.6));float br=.75+.25*sin((f.y*2.-abs(f.x))*90.);float pr=.38,ph=0.;vec3 base=mix(vec3(.02,.17,.1),vec3(.12,.26,.05),f.y);base=mix(base,vec3(.42,.22,.04),smoothstep(.36,.33,e));base=mix(base,vec3(.01,.3,.36),smoothstep(.27,.24,e));base=mix(base,vec3(.01,.012,.12),smoothstep(.15,.12,e));base*=br*(1.-.5*smoothstep(.04,.0,abs(f.x)));`);
    // Shell fur: one instanced draw, every instance a slightly larger skin with ever fewer strands surviving.
    this.furM = this.patch(new T.MeshStandardMaterial({ envMapIntensity: 0.55 }), 2, `
      vT=(float(gl_InstanceID)+1.)/uN; float fl=aFur*vT; vec3 comb=vec3(-.28,-1.,0.)+uWind; comb-=normal*dot(comb,normal)*.8;
      float wv=sin(uTime*2.1+position.x*8.+position.y*5.)*.12; transformed+=normal*fl*(1.-.35*vT)+(comb+vec3(wv,0.,wv))*fl*vT*.95;`, 'float furD;\n', `
      vec3 p=vR; float lk=vn(p*vec3(26.,11.,26.)); vec3 g=p*vec3(120.,40.,120.); vec3 id=floor(g); vec3 h=hash3(id); vec2 d2=(fract(g)-.5-(h-.5).yzx*.45).xz;
      float len=(.5+.5*h.x)*(.5+.65*lk); float r=length(vec3(fract(g)-.5-(h-.5)*.45)*vec3(1.,.5,1.)); if(vT>len||(vT>.1&&r>.74*(1.-.72*vT/len)))discard;
      float t=vT; float pr=.72,ph=0.; vec3 base=mix(uFurC,uTip,smoothstep(.05,.95,t)*(.3+.7*h.y))*(.65+.7*lk); base*=mix(.4,1.25,smoothstep(0.,.7,t))*mix(.55,1.,vX.x); base=mix(base,vec3(.7,.76,.82),uFrost*smoothstep(.45,1.,t)*smoothstep(.35,.7,fbm(p*5.)+.25*vNormal.y));`);
  }
  build(F) {
    const key = JSON.stringify(F), hit = this.cache.find(c => c.key === key); if (hit) return hit;
    const J = joints(F), f = sculpt(F, J), h = 0.0165;
    const M = meshSDF(f, [-0.8, -0.05, -0.36], [1.42 + Math.max(0, J.hs - 1), J.body[1] + 0.74, 0.36], h), n = M.pos.length / 3;
    // skeleton
    const bones = [], seg = [], G = new T.Group();
    const add = (name, p, parent, a, b, r) => { const o = new T.Bone(); o.name = name; o.userData.w = p; const q = parent ? parent.userData.w : [0, 0, 0]; o.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); (parent || G).add(o); bones.push(o); seg.push([a, b, r]); return o; };
    const B = {}, up = J.body[1] - 0.66;
    B.body = add('body', J.body, null, [-0.33, J.body[1], 0], [0.22, J.body[1] + 0.05, 0], 0.27);
    B.neck = add('neck', J.neck, B.body, J.neck, J.head, 0.2);
    B.head = add('head', J.head, B.neck, J.h(0.62, 0.95), J.h(0.72, 0.9), 0.17);
    B.trunk = []; for (let k = 0; k < 8; k++) B.trunk.push(add('t' + k, J.trunk[k], k ? B.trunk[k - 1] : B.head, J.trunk[k], J.trunk[k + 1], J.tr[k]));
    B.legs = J.legs.map((g, k) => { const a = add('u' + k, g[0], B.body, g[0], g[1], 0.09), b = add('l' + k, g[1], a, g[1], g[2], 0.08); return [a, b, add('f' + k, g[2], b, g[2], g[3], 0.085)]; });
    B.tail = []; for (let k = 0; k < 3; k++) B.tail.push(add('a' + k, J.tailP[k], k ? B.tail[k - 1] : B.body, J.tailP[k], J.tailP[k + 1], 0.02));
    const si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), X = new Float32Array(n * 4), fur = new Float32Array(n), P = M.pos, N = M.nor;
    const tl = [0]; for (let k = 0; k < 8; k++) tl.push(tl[k] + Math.hypot(J.trunk[k + 1][0] - J.trunk[k][0], J.trunk[k + 1][1] - J.trunk[k][1]));
    const eye = J.h(0.775, 0.925, 0.125);
    for (let v = 0; v < n; v++) {
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], ws = [];
      let tk = 0, tw = 0, ta = 0;
      for (let k = 0; k < seg.length; k++) {
        const [a, b, r] = seg[k], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
        const hh = sat(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz));
        const d = Math.max(0.006, Math.hypot(x - a[0] - dx * hh, y - a[1] - dy * hh, z - a[2] - dz * hh) - r * 0.8), w = 1 / (d * d * d);
        ws.push([w, k]); if (k >= 3 && k < 11) { tw += w; ta += w * (tl[k - 3] + hh * (tl[k - 2] - tl[k - 3])); } tk += w;
      }
      ws.sort((a, b) => b[0] - a[0]); const s = ws[0][0] + ws[1][0] + ws[2][0] + ws[3][0];
      for (let k = 0; k < 4; k++) { si[v * 4 + k] = ws[k][1]; sw[v * 4 + k] = ws[k][0] / s; }
      let ao = 0; for (const e of [0.03, 0.08, 0.16]) ao += sat(f(x + N[v * 3] * e, y + N[v * 3 + 1] * e, z + N[v * 3 + 2] * e) / e); ao /= 3;
      const tr = sat(tw / tk * 1.3 - 0.2), hd = sm(0.5, 0.62, x);
      X[v * 4] = ao * ao; X[v * 4 + 1] = tr; X[v * 4 + 2] = tw ? ta / tw : 0; X[v * 4 + 3] = Math.max(tr * sm(0.2, 0.75, y) , hd * 0.6 * sm(0.95, 0.75, y));
      // coat: back and dome short, flanks and belly skirt long, bare trunk, face and feet
      const back = sm(0.6, 1, y - up), skirt = sm(0.62, 0.42, y - up) * sm(0.3, 0.4, y - up + 0.05) * sm(0.34, 0.24, Math.abs(x + 0.02) - 0.2);
      let c = 0.05 + 0.02 * back + 0.1 * skirt * F.skirt + 0.03 * sm(0.3, 0.45, x) * sm(0.55, 0.45, x);
      c *= sm(0.1, 0.36, y) * (1 - sat(tr * 3)); const dome = sm(0.9, 1.1, y - up + 0.05 * Math.sin(x * 40) * Math.sin(z * 37) - 0.5 * Math.max(0, x - 0.68));
      c = L(c, 0.062 * Math.max(dome, 0.35 * F.m * sm(0.8, 0.66, x)), hd); c *= sm(0.05, 0.14, Math.hypot(x - eye[0], y - eye[1], Math.abs(z) - eye[2]));
      if (F.skirt < 0.5) c *= 0.75 + 0.9 * Math.max(back, dome);
      if (x < -0.6) c = F.tail === 'club' || F.tail === 'mace' ? 0.02 : F.tail === 'brush' || F.tail === 'plume' ? 0.03 + 0.14 * sm(0.48, 0.32, y - up) : 0.02 + 0.06 * sm(0.5, 0.3, y - up);
      fur[v] = Math.max(0, c) * (x < -0.6 && (F.tail === 'brush' || F.tail === 'plume') ? 1.2 : F.fur * 1.15);
    }
    const g = new T.BufferGeometry(), at = (k, a, s) => g.setAttribute(k, new T.BufferAttribute(a, s));
    at('position', P, 3); at('normal', N, 3); at('aX', X, 4); at('skinIndex', si, 4); at('skinWeight', sw, 4); g.setIndex(M.idx);
    const fg = new T.InstancedBufferGeometry(); for (const k in g.attributes) fg.setAttribute(k, g.attributes[k]); fg.setAttribute('aFur', new T.BufferAttribute(fur, 1));
    const fi = []; for (let k = 0; k < M.idx.length; k += 3) if (Math.max(fur[M.idx[k]], fur[M.idx[k + 1]], fur[M.idx[k + 2]]) > 0.004) fi.push(M.idx[k], M.idx[k + 1], M.idx[k + 2]);
    fg.setIndex(fi); fg.instanceCount = this.shells;
    G.updateMatrixWorld(true); const sk = new T.Skeleton(bones), body = new T.SkinnedMesh(g, this.skin), coat = new T.SkinnedMesh(fg, this.furM);
    for (const s of [body, coat]) { s.bind(sk, new T.Matrix4()); s.frustumCulled = false; G.add(s); } body.castShadow = body.receiveShadow = coat.receiveShadow = true;
    const attach = (geo, mat, bone, cast = true) => { geo.translate(-bone.userData.w[0], -bone.userData.w[1], -bone.userData.w[2]); const o = new T.Mesh(geo, mat); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; bone.add(o); return o; };
    B.ears = [1, -1].map(s => {
      const o = new T.Group(), p = J.h(0.6, 0.97, s * 0.125); o.position.set(p[0] - J.head[0], p[1] - J.head[1], p[2]); B.head.add(o);
      const e = new T.Mesh(this.ear(s, F.earK * J.hs, F.ear), this.earM); e.castShadow = e.receiveShadow = true; e.frustumCulled = false; o.add(e); return o;
    });
    for (const s of [1, -1]) {
      attach(this.tusk(J.h(0.8, 0.815, s * 0.076), s, F.tuskLen, F.tusk), this.ivory, B.head); if (F.tusk === 'quad') attach(this.tusk(J.h(0.85, 0.69, s * 0.036), s, 0.42, 'low'), this.ivory, B.head);
      const e = new T.SphereGeometry(0.029 * J.hs, 24, 18), a = new Float32Array(e.attributes.position.count * 4), q = e.attributes.normal, d = new T.Vector3(0.42, 0.02, s * 0.9).normalize();
      for (let k = 0; k < q.count; k++) a[k * 4] = q.getX(k) * d.x + q.getY(k) * d.y + q.getZ(k) * d.z;
      e.setAttribute('aX', new T.BufferAttribute(a, 4)); const c = J.h(0.772, 0.924, s * 0.1275); e.translate(...c); attach(e, this.eyeM, B.head, false);
    }
    J.legs.forEach((lg, k) => { const c = k < 2 ? 5 : 4; for (let i = 0; i < c; i++) { const a = (i / (c - 1) - 0.5) * 2.1, t = L(1, 1.12, F.baby) * F.foot, e = new T.SphereGeometry(1, 12, 10); e.scale(0.016 * F.foot, 0.026 * F.foot, 0.0235 * F.foot); e.rotateY(-a); e.translate(lg[3][0] - 0.012 + Math.cos(a) * 0.1 * t, 0.032, lg[3][2] + Math.sin(a) * 0.093 * t); e.setAttribute('aX', new T.BufferAttribute(new Float32Array(e.attributes.position.count * 4).fill(1), 4)); attach(e, this.nail, B.legs[k][2]); } });
    // horn, bone and membrane that ride on the skeleton
    const ivo = (geo, bone, x = 0.5) => { geo.computeVertexNormals(); geo.setAttribute('aX', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 4).fill(x), 4)); return attach(geo, this.ivory, bone); }, hornM = geo => { geo.setAttribute('aX', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 4).fill(1), 4)); return geo; };
    const top = (x, z = 0) => { let y = 1.8; for (; y > 0.3; y -= 0.004) if (f(x, y, z) < 0) break; return y; };
    if (F.feet === 'web' || F.feet === 'otter') J.legs.forEach((lg, k) => { // membrane stretched over long toes
      const big = F.feet === 'otter' ? 1.35 : 1, rad = (0.2 + 0.05 * F.foot) * big, nt = 4, nu = nt * 6, nv = 7, p = [], X = [], I = [], c = [lg[3][0] - 0.02, 0, lg[3][2]]; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, a = (u - 0.5) * 2.0, toe = Math.abs(Math.cos(u * nt * Math.PI)), r = rad * v * (0.82 + 0.18 * toe); p.push(c[0] + Math.cos(a) * r, 0.045 * (1 - v) + 0.007 + 0.012 * toe * (1 - v * 0.6), c[2] + Math.sin(a) * r); X.push(0.5 + 0.5 * v, 0.6, 0, 0.5 + 0.5 * v); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aX', new T.Float32BufferAttribute(X, 4)); g.setIndex(I); g.computeVertexNormals(); attach(g, this.webM, B.legs[k][2]);
      for (let i = 0; i <= nt; i++) { const a = (i / nt - 0.5) * 2.0, h = new T.ConeGeometry(0.011, 0.05, 8); h.rotateZ(-Math.PI / 2); h.rotateY(-a); h.translate(c[0] + Math.cos(a) * rad * 1.02, 0.017, c[2] + Math.sin(a) * rad * 1.02); attach(hornM(h), this.nail, B.legs[k][2]); } });
    if (F.feet === 'skater' || F.feet === 'storm') J.legs.forEach((lg, k) => { // jointed insect toes with a fringe of hair, resting flat on the surface
      const long = F.feet === 'storm' ? 0.36 : 0.29, side = k % 2 ? -1 : 1, c = new T.Vector3(lg[3][0], 0.07, lg[3][2]); for (const a of [-0.5, 0.35, 1.2, 2.1]) { const d = new T.Vector3(Math.cos(a), 0, side * Math.sin(a)), knee = c.clone().addScaledVector(d, 0.13 + 0.04 * F.foot).setY(0.13), tip = c.clone().addScaledVector(d, long).setY(0.012); for (const [p, q, r0, r1] of [[c, knee, 0.02, 0.013], [knee, tip, 0.014, 0.005]]) { const v = q.clone().sub(p), g = new T.CylinderGeometry(r1, r0, v.length(), 8); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize())); const m = p.clone().add(q).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); attach(hornM(g), this.chitin, B.legs[k][2]); }
        for (let i = 0; i < 9; i++) for (const s of [1, -1]) { const o = knee.clone().lerp(tip, 0.45 + i * 0.062), e = new T.Vector3(-d.z * s, 0.0, d.x * s).addScaledVector(d, 0.7).normalize(), g = new T.CylinderGeometry(0.0006, 0.0022, 0.05, 4); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), e)); g.translate(o.x + e.x * 0.025, Math.max(0.008, o.y), o.z + e.z * 0.025); attach(hornM(g), this.chitin, B.legs[k][2], false); } } });
    if (F.tusk === 'shovel') { const g = new T.PlaneGeometry(1, 1, 14, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i) + 0.5, w = p.getX(i) * 2, q = J.h(0.86 + 0.27 * u - 0.05 * w * w * u, 0.665 - 0.13 * u + 0.05 * w * w + 0.05 * u * u, w * (0.055 + 0.075 * u)); p.setXYZ(i, ...q); } const g2 = g.clone(), n = p.count; g.computeVertexNormals(); const both = new T.BufferGeometry(), A = [...p.array], I = [...g.index.array], nn = g.attributes.normal; for (let i = 0; i < n; i++) A.push(p.getX(i) - nn.getX(i) * 0.016, p.getY(i) - nn.getY(i) * 0.016, p.getZ(i)); for (let i = 0; i < g2.index.count; i += 3) I.push(I[i] + n, I[i + 2] + n, I[i + 1] + n); const W = 15, H = 13, rim = []; for (let i = 0; i < W; i++) rim.push(i); for (let j = 1; j < H; j++) rim.push(j * W + W - 1); for (let i = W - 2; i >= 0; i--) rim.push((H - 1) * W + i); for (let j = H - 2; j > 0; j--) rim.push(j * W); rim.forEach((r, i) => { const q = rim[(i + 1) % rim.length]; I.push(r, q, r + n, q, q + n, r + n, r, r + n, q, q, r + n, q + n); }); both.setAttribute('position', new T.Float32BufferAttribute(A, 3)); both.setIndex(I); ivo(both, B.head, 0.45); }
    if (F.plates) for (let i = 0; i < 9; i++) for (const s of [0, 1, -1, 2, -2]) { const x = 0.34 - i * 0.097 + (s % 2 ? 0.045 : 0), z = s * 0.088; if (Math.abs(x) > 0.46) continue; const y = top(x, z), g = new T.ConeGeometry(0.062, 0.07, 6, 2); g.scale(1.05, 1, 0.92); g.rotateX(s * 0.36); g.translate(x, y + 0.014, z); attach(hornM(g), this.nail, B.body); }
    if (F.back === 'spine') for (let i = 0; i < 11; i++) { const x = 0.42 - i * 0.092, k = Math.sin((i + 1.5) / 13 * 3.14), s = i % 2 ? 1 : -1, g = new T.ConeGeometry(0.075, 0.13 + 0.2 * k, 4, 5); g.scale(1, 1, 0.22); g.rotateX(s * 0.16); g.translate(x, top(x) + 0.045 + 0.075 * k, s * 0.022); attach(hornM(g), this.nail, B.body); }
    if (F.back === 'sail') { const nu = 40, nv = 10, p = [], X = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, x = 0.4 - 0.88 * u, hgt = 0.44 * Math.pow(Math.sin(Math.min(1, u * 0.96 + 0.04) * 3.14), 0.65) * (1 - 0.07 * Math.abs(Math.sin(u * 28))), y = top(x) - 0.03 + hgt * v; p.push(x - 0.06 * v, y, 0.007 * Math.sin(u * 56) * (1 - v * 0.6)); X.push(0.5 + 0.5 * v, 0.6, 0, 0.5 + 0.5 * v); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aX', new T.Float32BufferAttribute(X, 4)); g.setIndex(I); g.computeVertexNormals(); attach(g, this.earM, B.body); }
    if (F.tail === 'mace') for (let i = 0; i < 12; i++) { const u = 1 - 2 * (i + .5) / 12, a = i * 2.4, q = Math.sqrt(1 - u * u), d = new T.Vector3(q * Math.cos(a), u, q * Math.sin(a)), g = new T.ConeGeometry(0.018, 0.085, 8); g.translate(0, 0.085, 0); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d)); const c = J.tailP[3]; g.translate(c[0] - 0.02, c[1] - 0.02, 0); ivo(g, B.tail[2], 0.7); }
    if (F.tail === 'plume') for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.27, g = new T.PlaneGeometry(0.13, 0.62, 4, 12), p = g.attributes.position; g.translate(0, 0.31, 0); for (let k = 0; k < p.count; k++) { const v = p.getY(k) / 0.62; p.setX(k, p.getX(k) * (0.25 + 0.95 * Math.pow(Math.sin(Math.min(1, v * 0.9 + 0.08) * 3.14), 0.7))); p.setZ(k, -0.14 * v * v + 0.4 * Math.abs(p.getX(k)) * v); } g.rotateY(-Math.PI / 2); g.rotateZ(0.5); g.rotateX(a); const c = J.tailP[0]; g.translate(c[0] - 0.02, c[1] + 0.02, 0); g.computeVertexNormals(); const X = new Float32Array(p.count * 4), uv = g.attributes.uv; for (let k = 0; k < p.count; k++) { X[k * 4] = uv.getX(k); X[k * 4 + 1] = uv.getY(k); } g.setAttribute('aX', new T.BufferAttribute(X, 4)); attach(g, this.plumeM, B.tail[0]); }
    B.tip = new T.Object3D(); const w = J.trunk[8], w7 = J.trunk[7]; B.tip.position.set(w[0] - w7[0], w[1] - w7[1], 0); B.trunk[7].add(B.tip);
    B.mouth = new T.Object3D(); const mo = J.h(0.8, 0.77); B.mouth.position.set(mo[0] - J.head[0], mo[1] - J.head[1], 0); B.head.add(B.mouth);
    // collision capsules in body lengths: [x0, x1, radius, yLow, yHigh] along the spine, fitted to the sculpt
    const wide = (x0, x1, y0, y1) => { let r = 0; for (let v = 0; v < n; v++) { const x = P[v * 3], y = P[v * 3 + 1]; if (x > x0 && x < x1 && y > y0 && y < y1) r = Math.max(r, Math.abs(P[v * 3 + 2])); } return r; }, rb = wide(-0.45, 0.4, 0.08, 9), xb = Math.min(...J.legs.map(l => l[0][0])) - 0.17, rh = wide(0.52, 0.78, J.hc[1] - 0.2, 9), H = J.hc[1];
    const caps = [[xb + rb - 0.06, 0.4 - rb + 0.05, rb, 0, J.body[1] + 0.35], [0.4, J.hc[0] + 0.2 * J.hs - rh + Math.min(0.2, F.tuskLen * 0.2), rh, H - 0.34 * J.hs, H + 0.3 * J.hs]];
    const out = { key, G, B, J, F, coat, caps, y0: J.body[1], feet: J.legs.map(l => 0.115 * F.foot) }; this.cache.push(out); if (this.cache.length > 10) { const k = this.cache.findIndex(c => c !== this.cur && c !== out); if (k >= 0) this.cache.splice(k, 1)[0].G.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } return out;
  }
  ear(s, k, kind) {
    const nu = 22, nv = 30, pos = [], X = [], idx = [], c = new T.CatmullRomCurve3([[0.05, 0.15], [0.16, 0.235], [0.3, 0.2], [0.37, 0.06], [0.33, -0.11], [0.23, -0.27], [0.12, -0.33], [0.03, -0.2]].map(([a, b]) => { if (kind === 'radar') { b = b > 0 ? b * 2 : b * 0.62; a *= 0.72; } if (kind === 'wing') { a *= 1.5; b = b > 0 ? b * 1.15 : b * 0.7; } return new T.Vector3(a, b, 0); }));
    for (let j = 0; j <= nv; j++) { const e = c.getPoint(j / nv), ay = 0.1 - 0.2 * j / nv; for (let i = 0; i <= nu; i++) { const u = i / nu, x = e.x * u, y = L(ay, e.y, u);
      const z = 0.075 * Math.sin(u * 2.6) + (kind === 'wing' ? 0.045 * Math.abs(Math.sin(j * 0.52)) * u : 0) + 0.02 * u * u * Math.sin(j * 0.75) + 0.02 * u * Math.sin(j * 0.28 + 1); pos.push(-x * k, y * k, s * (z + 0.03) * k); X.push(0.6 + 0.4 * u, 0.7, 0, 0.35 + u * 0.65); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; s > 0 ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aX', new T.Float32BufferAttribute(X, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  tusk(o, s, len, kind) {
    // mammoth spiral: down and out, then sweeping up and curling in
    const pts = []; let x = o[0], y = o[1], z = o[2]; const n = 40, l = len / n * 0.95;
    for (let i = 0; i <= n; i++) { const t = i / n * Math.min(1, 0.35 + len * 0.6), straight = kind === 'lance' || kind === 'quad' || kind === 'low', a = straight ? (kind === 'low' ? -0.35 : -0.55) + 0.75 * t : -0.95 + 2.7 * t, b = straight ? 0.2 - 0.25 * t : 0.42 - 1.5 * t * t; pts.push(new T.Vector3(x, y, z)); x += Math.cos(a) * Math.cos(b) * l; y += Math.sin(a) * l; z += s * Math.sin(b) * l; }
    const c = new T.CatmullRomCurve3(pts), fr = c.computeFrenetFrames(n), R = 14, pos = [], X = [], idx = [], r0 = 0.019 + 0.021 * Math.min(1, len);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= R; j++) { const t = i / n, a = j / R * 6.2832, r = r0 * Math.pow(1 - t * 0.985, 0.55) , q = pts[i], N = fr.normals[i], Bn = fr.binormals[i]; pos.push(q.x + (N.x * Math.cos(a) + Bn.x * Math.sin(a)) * r, q.y + (N.y * Math.cos(a) + Bn.y * Math.sin(a)) * r, q.z + (N.z * Math.cos(a) + Bn.z * Math.sin(a)) * r); X.push(t, 0, 0, 0); }
    for (let i = 0; i < n; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aX', new T.Float32BufferAttribute(X, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  setForm(F) {
    const c = this.build(F), look = F.look; if (c === this.cur) return; if (this.cur) this.root.remove(this.cur.G); this.cur = c; this.root.add(c.G); c.coat.visible = F.fur > 0 || F.tail === 'brush' || F.tail === 'plume'; c.coat.geometry.instanceCount = this.shells;
    this.u.uFurC.value.set(look.fur); this.u.uTip.value.set(look.tip); this.u.uFrost.value = look.frost || 0; this.u.uCos.value = look.cosmic || 0;
  }
  thin(n) { this.shells = this.u.uN.value = n; for (const c of this.cache) if (c) c.coat.geometry.instanceCount = n; }
  gulp() { this.gulps.push(0); }
  play(type, dur) { this.act = { type, t: 0, dur, hit: false }; }
  // reach: 0..1 how much the trunk is grabbing food
  update(dt, speed, reach, tuck = 0, carry = 0) {
    const { B, J, y0 } = this.cur; this.t += dt; const t = this.t; this.speed += (speed - this.speed) * Math.min(1, dt * 8);
    const v = Math.min(this.speed / 2.6, 2.2); this.phase += (this.dir || 1) * dt * (3.2 + v * 4.6) * Math.min(1, v * 3);
    const amp = Math.min(0.52, v * 0.42) / Math.sqrt(this.cur.F.leg); let lift = 0, pitch = 0, fold = 0, plant = 0; const a = this.act; let ev = null;
    if (a) {
      a.t += dt; const k = a.t / a.dur;
      if (a.type === 'stomp') { const r = k < 0.42 ? sm(0, 0.36, k) : 1 - sm(0.42, 0.56, k); pitch = 0.42 * r - 0.07 * sm(0.5, 0.58, k) * (1 - sm(0.58, 0.95, k)); fold = r; if (k > 0.53 && !a.hit) { a.hit = true; ev = 'stomp'; } }
      else if (a.type === 'slam') { const j = sat((k - 0.18) / 0.44); lift = k < 0.18 ? -0.1 * sm(0, 0.18, k) : 4 * j * (1 - j) * 1.15 * (this.cur.F.ear === 'wing' ? 1.7 : 1); pitch = 0.32 * Math.sin(j * 3.14) * (1 - j) - 0.12 * sm(0.4, 0.62, k) * (1 - sm(0.66, 1, k)); fold = Math.sin(j * 3.14) * 0.8; if (k > 0.62 && !a.hit) { a.hit = true; ev = 'slam'; } }
      else if (a.type === 'trumpet') { plant = Math.sin(sat(k) * 3.14); pitch = 0.1 * plant; if (k > 0.2 && !a.hit) { a.hit = true; ev = 'trumpet'; } }
      else if (a.type === 'throw') { carry = k < 0.42 ? 1 + 0.4 * sm(0, 0.4, k) : 1.4 * (1 - sm(0.42, 0.66, k)); pitch = 0.12 * sm(0, 0.4, k) * (1 - sm(0.45, 0.8, k)); if (k > 0.52 && !a.hit) { a.hit = true; ev = 'throw'; } }
      if (k >= 1) this.act = null;
    }
    const bob = Math.sin(this.phase * 2) * 0.012 * Math.min(1, v), br = Math.sin(t * 1.6) * 0.004;
    B.body.position.y = y0 + bob + br + lift; B.body.position.x = -Math.sin(pitch) * 0.1; if (pitch > 0) B.body.position.y += Math.sin(pitch) * 0.3 * this.cur.F.leg; B.body.rotation.z = pitch + Math.sin(this.phase * 2 + 1) * 0.012 * v; B.body.rotation.x = Math.sin(this.phase) * 0.028 * Math.min(1, v);
    [0.25, 0.75, 0, 0.5].forEach((o, i) => {
      const ph = this.phase + o * 6.283, sw = Math.sin(ph), fly = Math.max(0, Math.cos(ph)), f = i < 2, [u, l, ft] = B.legs[i], g = Math.min(1, v * 2);
      let r = sw * amp, kn = fly * 0.85 * g * (f ? -1 : 1) * 0.8;
      if (f) { r += fold * 0.75; kn -= fold * 1.25; } else { r -= pitch * 0.95; if (a?.type === 'slam') { r -= fold * 0.35; kn += fold * 0.5; } }
      u.rotation.z = r + (f ? fly * 0.18 * g : -fly * 0.1 * g); l.rotation.z = kn; ft.rotation.z = -(r + kn) * (fly > 0.1 || fold > 0.1 ? 0.5 : 1);
    });
    B.neck.rotation.z = -pitch * 0.35 + Math.sin(this.phase * 2 + 2) * 0.02 * v - reach * 0.12 + plant * 0.18; B.head.rotation.z = -pitch * 0.35 + Math.sin(t * 0.7) * 0.02 - reach * 0.1 + plant * 0.25; B.head.rotation.y = Math.sin(t * 0.43) * 0.05 * (1 - reach);
    const flap = Math.sin(t * 2.2) * 0.12 + Math.sin(t * 5.1) * 0.03 * v; B.ears.forEach((e, i) => { const s = i ? -1 : 1; e.rotation.y = s * (0.42 + (this.cur.F.ear === 'wing' ? 0.55 : 0) + flap + 0.5 * plant + 0.45 * fold + this.speed * 0.02); e.rotation.x = s * (this.cur.F.ear === 'wing' && lift > 0 ? Math.sin(t * 26) * 0.7 : -0.1); });
    B.tail.forEach((b, i) => { b.rotation.x = Math.sin(t * 2.3 - i * 0.8) * 0.16; b.rotation.z = -0.12 * v * (i ? 0.3 : 1); });
    const eat = this.gulps.length ? 1 : 0, mouth = eat * (1 - reach);
    const R = [[.03, .02, .02, .03, .04, .05, .06, .06], [.3, .2, .08, 0, .02, .12, .22, .22], [.62, .3, -.35, -.62, -.66, -.6, -.4, -.2], [1.05, .45, .3, .2, .1, -.05, -.3, -.4]];
    for (let k = 0; k < 8; k++) {
      let y = R[0][k] + Math.sin(t * 1.3 - k * 0.55) * 0.045 + Math.sin(this.phase - k * 0.5) * 0.05 * v; y = L(y, R[1][k] + Math.sin(t * 9 + k) * 0.03, reach); y = L(y, R[2][k], Math.max(mouth, tuck * (1 - reach))); y = L(y, R[3][k], Math.max(plant, fold * 0.45, carry * 0.78));
      this.pose[k] += (y - this.pose[k]) * Math.min(1, dt * (a?.type === 'throw' ? 26 : 11)); B.trunk[k].rotation.z = this.pose[k]; B.trunk[k].rotation.x = Math.sin(t * 0.9 - k * 0.6) * 0.05 * (1 - plant);
      let s = 1; for (const g of this.gulps) s += 0.42 * Math.exp(-Math.pow((8 - g * 22) - k, 2) * 0.7); B.trunk[k].scale.setScalar(k ? s / this.ps : s); this.ps = s;
    }
    this.gulps = this.gulps.map(g => g + dt).filter(g => g < 0.42);
    this.u.uWind.value.set(-this.speed * 0.13, lift * 0.4, 0);
    return ev;
  }
  tip(v) { return this.cur.B.tip.getWorldPosition(v); }
  mouth(v) { return this.cur.B.mouth.getWorldPosition(v); }
}
