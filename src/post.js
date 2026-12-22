import * as T from '../vendor/three.module.min.js';
// HDR pipeline: MSAA scene -> depth AO -> energy-conserving bloom -> focus blur -> filmic grade.
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(r) {
    this.r = r; this.scale = 1; this.ao = true; this.flash = 0; this.warm = new T.Color(1, 1, 1); this.sat = 1.08;
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.quad);
    const M = (u, f) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + f, depthTest: false, depthWrite: false });
    const v = x => ({ value: x });
    this.mAO = M({ tD: v(null), uInv: v(new T.Matrix4()), uP: v(new T.Matrix4()), uR: v(0.4), uPx: v(new T.Vector2()) }, `uniform sampler2D tD;uniform mat4 uInv,uP;uniform float uR;uniform vec2 uPx;
      vec3 pos(vec2 u){vec4 p=uInv*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.);return p.xyz/p.w;}
      void main(){float d=texture2D(tD,v).r;if(d>.99999){gl_FragColor=vec4(1.);return;}vec3 p=pos(v);
       vec3 a=pos(v+vec2(uPx.x,0.))-p,b=p-pos(v-vec2(uPx.x,0.)),c=pos(v+vec2(0.,uPx.y))-p,e=p-pos(v-vec2(0.,uPx.y));
       vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
       float an=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),o=0.;float rr=uR*uP[1][1]*.5/-p.z;
       for(int i=0;i<12;i++){float f=(float(i)+.5)/12.;an+=2.4;vec2 u=v+vec2(cos(an),sin(an))*rr*f*vec2(uP[0][0]/uP[1][1],1.);vec3 q=pos(u)-p;float l=length(q);o+=max(dot(q,n)/(l+1e-5)-.12,0.)*smoothstep(1.,.2,l/uR/1.4);}
       gl_FragColor=vec4(vec3(clamp(1.-o/12.*2.1,0.,1.)),1.);}`);
    this.mBlur = M({ t: v(null), uPx: v(new T.Vector2()) }, `uniform sampler2D t;uniform vec2 uPx;void main(){float s=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++)s+=texture2D(t,v+(vec2(x,y)+.5)*uPx).r;gl_FragColor=vec4(vec3(s/16.),1.);}`);
    this.mDown = M({ t: v(null), uPx: v(new T.Vector2()), uFirst: v(0) }, `uniform sampler2D t;uniform vec2 uPx;uniform float uFirst;vec3 g(vec2 o){vec3 c=max(texture2D(t,v+o*uPx).rgb,0.);c=min(c,vec3(40.));return uFirst>.5?c/(1.+max(c.r,max(c.g,c.b))*.25):c;}
      void main(){vec3 c=g(vec2(0.))*.25+(g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,-2.))+g(vec2(0.,2.)))*.0625;gl_FragColor=vec4(c,1.);}`);
    this.mUp = M({ t: v(null), uPx: v(new T.Vector2()) }, `uniform sampler2D t;uniform vec2 uPx;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(t,v+vec2(x,y)*uPx).rgb*(2.-abs(float(x)))*(2.-abs(float(y)));gl_FragColor=vec4(c/16.*.85,1.);}`);
    this.mUp.blending = T.AdditiveBlending; this.mUp.transparent = true;
    this.mOut = M({ t: v(null), tAO: v(null), tB: v(null), tH: v(null), tD: v(null), uInv: v(new T.Matrix4()), uFoc: v(8), uTime: v(0), uFlash: v(0), uAO: v(1), uBloom: v(0.05), uExp: v(1), uW: v(this.warm), uSat: v(1), uHit: v(0), uDof: v(1) },
      `uniform sampler2D t,tAO,tB,tH,tD;uniform mat4 uInv;uniform float uFoc,uTime,uFlash,uAO,uBloom,uExp,uSat,uHit,uDof;uniform vec3 uW;
      vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
      void main(){vec2 k=v-.5;vec3 c=max(texture2D(t,v).rgb,0.);vec4 q=uInv*vec4(vec3(v,texture2D(tD,v).r)*2.-1.,1.);float z=-q.z/q.w;
       float coc=clamp(abs(z-uFoc)/uFoc*1.5-.45,0.,1.)*uDof;c=mix(c,texture2D(tH,v).rgb,coc*.85);
       c*=mix(1.,texture2D(tAO,v).r,uAO);c=mix(c,texture2D(tB,v).rgb*.22,uBloom);
       c*=uExp*uW*1.55;c*=1.-dot(k,k)*.75;c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,uSat),0.);
       c=mix(c,vec3(.9,.12,.06),uHit*dot(k,k)*1.6);
       c=mix(c,vec3(1.,.97,.9),uFlash);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
       c+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;gl_FragColor=vec4(c,1.);}`);
    this.mips = [];
  }
  size(w, h) {
    this.w = w = Math.max(2, w | 0); this.h = h = Math.max(2, h | 0);
    for (const t of [this.rt, this.a0, this.a1, ...this.mips, ...(this.ups || [])]) t?.dispose();
    const hf = { type: T.HalfFloatType, depthBuffer: false };
    this.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: this.msaa ?? 4 });
    this.rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
    this.a0 = new T.WebGLRenderTarget(w >> 1 || 1, h >> 1 || 1, { depthBuffer: false }); this.a1 = this.a0.clone();
    this.mips = []; let a = w, b = h;
    for (let i = 0; i < 6; i++) { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); this.mips.push(new T.WebGLRenderTarget(a, b, hf)); }
    this.half?.dispose(); this.half = new T.WebGLRenderTarget(this.mips[0].width, this.mips[0].height, hf);
  }
  pass(m, target, clear = true) { this.quad.material = m; this.r.setRenderTarget(target); this.r.autoClear = clear; this.r.render(this.sc, this.cam); this.r.autoClear = true; }
  render(scene, cam, focus, aoR, time) {
    const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam);
    const D = this.rt.depthTexture;
    if (this.ao) {
      const u = this.mAO.uniforms; u.tD.value = D; u.uInv.value = cam.projectionMatrixInverse; u.uP.value = cam.projectionMatrix; u.uR.value = aoR; u.uPx.value.set(1 / this.w, 1 / this.h);
      this.pass(this.mAO, this.a0); this.mBlur.uniforms.t.value = this.a0.texture; this.mBlur.uniforms.uPx.value.set(2 / this.w, 2 / this.h); this.pass(this.mBlur, this.a1);
    }
    let src = this.rt;
    this.mips.forEach((m, i) => { const u = this.mDown.uniforms; u.t.value = src.texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uFirst.value = 0; this.pass(this.mDown, m); if (!i) this.pass(this.mDown, this.half); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const u = this.mUp.uniforms; u.t.value = this.mips[i].texture; u.uPx.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); this.pass(this.mUp, this.mips[i - 1], false); }
    const u = this.mOut.uniforms; u.t.value = this.rt.texture; u.tAO.value = this.a1.texture; u.uAO.value = this.ao ? 1 : 0; u.tB.value = this.mips[0].texture; u.tH.value = this.half.texture; u.tD.value = D; u.uInv.value = cam.projectionMatrixInverse; u.uFoc.value = focus; u.uTime.value = time; u.uFlash.value = this.flash; u.uSat.value = this.sat;
    this.pass(this.mOut, null);
  }
}
