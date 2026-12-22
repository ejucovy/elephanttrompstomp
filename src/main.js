import * as T from '../vendor/three.module.min.js';
import { U, propMaterial, glowMaterial, groundMaterial, gridMaterial, skyMaterial, NOISE } from './materials.js';
import { Post } from './post.js';
import { Elephant, FORMS } from './elephant.js';
import { model, LABEL } from './props.js';
import { STAGES, REACH, tall, heightAt } from './stages.js';
import { Sound } from './audio.js';

const $ = i => document.getElementById(i), R = Math.random, rr = (a, b) => a + (b - a) * R(), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
const smooth = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

let renderer;
try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); } catch { $('title').hidden = true; $('fail').hidden = false; throw new Error('WebGL 2 unavailable'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.LinearSRGBColorSpace;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(33, 1, 0.1, 600), post = new Post(renderer), snd = new Sound(), pm = new T.PMREMGenerator(renderer);
const sun = new T.DirectionalLight(0xffffff, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
const hemi = new T.HemisphereLight(0xffffff, 0x665544, 0.35); scene.add(hemi);
const el = new Elephant(); scene.add(el.root);
const propM = propMaterial(), glowM = glowMaterial(), sky = new T.Mesh(new T.SphereGeometry(1, 48, 32)); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

// ---------- game state
const G = { mode: 'load', stage: 0, S: 1, x: 0, z: 0, a: 0, v: 0, orders: [], ents: [], types: {}, time: 0, eaten: 0, tally: {}, combo: 0, comboT: 0, cd: { slam: 0, charge: 0, trumpet: 0 }, charge: 0, call: 0, shake: 0, hit: 0, t: 0, reach: 0, zoom: 1, yaw: 0.6, bot: false, best: null, hover: null, seqT: 0 };
const CD = { slam: 6, charge: 8, trumpet: 11 }; let st = STAGES[0], world = null, goal = null, landMap = null;
try { G.best = +localStorage.getItem('ets-best') || null; } catch { /* private mode */ }

// ---------- effects: dust and sparks, rubble, rings, footprints
const NP = 700, P = { i: 0, d: Array.from({ length: NP }, () => ({ l: 0 })) };
{
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2); g.setAttribute('position', q.attributes.position); g.setIndex(q.index);
  P.a = new T.InstancedBufferAttribute(new Float32Array(NP * 4), 4); P.b = new T.InstancedBufferAttribute(new Float32Array(NP * 4), 4); g.setAttribute('aP', P.a); g.setAttribute('aC', P.b); g.instanceCount = NP;
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uFocus: U.uFocus, uBend: U.uBend, uL: { value: new T.Color(1, 1, 1) } },
    vertexShader: 'attribute vec4 aP,aC;uniform vec3 uFocus;uniform float uBend;varying vec4 vC;varying vec2 v;varying float s;void main(){v=position.xy;vC=aC;s=float(gl_InstanceID);vec3 w=aP.xyz;vec2 d=w.xz-uFocus.xz;w.y-=dot(d,d)*uBend;vec4 p=viewMatrix*vec4(w,1.);p.xy+=position.xy*aP.w;gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform vec3 uL;varying vec4 vC;varying vec2 v;varying float s;${NOISE}void main(){float r=length(v);if(r>1.||vC.a==0.)discard;if(vC.a<0.){float a=pow(1.-r,2.5);gl_FragColor=vec4(vC.rgb*a*-vC.a*3.,0.);return;}float n=fbm(vec3(v*1.8+s*3.1,s));float a=smoothstep(1.,.2,r+(n-.5)*1.1)*vC.a;gl_FragColor=vec4(vC.rgb*uL*(.55+.45*v.y+.5*n)*a,a);}` });
  P.m = m; const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; scene.add(o);
}
function puff(x, y, z, vx, vy, vz, size, life, col, a = 0.5, grow = 1.6, grav = 0) { const p = P.d[P.i = (P.i + 1) % NP]; Object.assign(p, { x, y, z, vx, vy, vz, size, life, l: life, r: col.r, g: col.g, b: col.b, a, grow, grav }); }
const NC = 220, chunkG = new T.IcosahedronGeometry(0.5, 0), chunks = new T.InstancedMesh(chunkG, new T.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), NC), CK = Array.from({ length: NC }, () => ({ l: 0 })); let ci = 0; chunks.castShadow = true; chunks.frustumCulled = false; scene.add(chunks); chunks.setColorAt(0, new T.Color());
function chunk(x, y, z, s, sp, col) { const a = R() * TAU, k = ci = (ci + 1) % NC; Object.assign(CK[k], { x, y, z, vx: Math.cos(a) * sp * rr(0.3, 1), vz: Math.sin(a) * sp * rr(0.3, 1), vy: sp * rr(0.8, 1.7), s, l: 1.4, rx: R() * 6, w: rr(-9, 9) }); chunks.setColorAt(k, col); chunks.instanceColor.needsUpdate = true; }
const ringM = c => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uA: { value: 0 }, uC: { value: new T.Color(c) }, uW: { value: 0.1 } }, vertexShader: 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float uA,uW;uniform vec3 uC;void main(){float r=length(v);float a=smoothstep(1.-uW,1.-uW*.2,r)*smoothstep(1.,1.-uW*.2,r);gl_FragColor=vec4(uC*a*uA,1.);}' });
const flat = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), rings = Array.from({ length: 5 }, () => { const m = new T.Mesh(flat, ringM('#ffe2b0')); m.visible = false; m.userData.t = 1; m.renderOrder = 4; scene.add(m); return m; }), mark = new T.Mesh(flat, ringM('#ff5b4a')); mark.renderOrder = 4; mark.userData.t = 1; scene.add(mark);
function ring(x, z, r, a = 1) { const m = rings.sort((p, q) => q.userData.t - p.userData.t)[0]; m.position.set(x, 0.04 * G.S, z); m.userData = { t: 0, r, a }; }
const ND = 90, dec = new T.InstancedMesh(flat, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uFocus: U.uFocus, uBend: U.uBend }, vertexShader: 'varying vec2 v;uniform vec3 uFocus;uniform float uBend;void main(){v=position.xz;vec4 w=instanceMatrix*vec4(position,1.);vec2 d=w.xz-uFocus.xz;w.y-=dot(d,d)*uBend;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec2 v;${NOISE}void main(){float a=atan(v.y,v.x),r=length(v)*(1.+.25*vn(vec3(cos(a)*3.,sin(a)*3.,1.)));float d=smoothstep(.62,.35,r)*.5+smoothstep(.12,.0,abs(r-.64))*.25;float ck=smoothstep(.06,.0,abs(fract(a*1.1+vn(vec3(v*6.,2.))*.5)-.5))*smoothstep(1.,.4,r)*.5;gl_FragColor=vec4(.03,.022,.015,max(d,ck));}` }), ND); let di = 0; dec.frustumCulled = false; dec.renderOrder = 2; scene.add(dec);
const m4 = new T.Matrix4(), qt = new T.Quaternion(), eu = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), tipP = new T.Vector3(), zero = new T.Matrix4().makeScale(0, 0, 0), dust = new T.Color(), col = new T.Color();
function print(x, z, r) { if (st.space) return; dec.setMatrixAt(di = (di + 1) % ND, m4.compose(v1.set(x, 0.012 * G.S + di * 0.0001, z), qt.setFromEuler(eu.set(0, R() * 6, 0)), v2.set(r, 1, r))); dec.instanceMatrix.needsUpdate = true; }
const shotM = new T.InstancedMesh(new T.SphereGeometry(1, 12, 10), new T.MeshBasicMaterial({ color: new T.Color(9, 2.6, 0.8) }), 30), shots = []; shotM.frustumCulled = false; scene.add(shotM);

// ---------- world building
function terrain(radius) { // continents, shared by the shader and by placement
  const N = 640, d = new Float32Array(N * N), h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let x = i / N * 26, y = j / N * 26, a = 0.5, s = 0; for (let k = 0; k < 4; k++) { s += a * vn(x + 5 + k * 9, y + 5); x *= 2; y *= 2; a *= 0.5; } const wx = (i / N - 0.5) * radius * 3, wy = (j / N - 0.5) * radius * 3; s = s / 0.9375 + 0.035; s += 0.16 * Math.exp(-(wx * wx + wy * wy) / 60); d[j * N + i] = s; }
  const hf = new Uint16Array(N * N); for (let i = 0; i < d.length; i++) hf[i] = T.DataUtils.toHalfFloat(d[i]);
  const tex = new T.DataTexture(hf, N, N, T.RedFormat, T.HalfFloatType); tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
  return { tex, at: (x, z) => { const i = cl(Math.floor((x / (radius * 3) + 0.5) * N), 0, N - 1), j = cl(Math.floor((z / (radius * 3) + 0.5) * N), 0, N - 1); return d[j * N + i]; } };
}
function grass(g) {
  const pos = [], nor = [], c = [], k = 9; for (let i = 0; i < k; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 0.32, x = Math.cos(a) * r, z = Math.sin(a) * r, h = rr(0.07, 0.24), b = R() * TAU, w = 0.008, lx = rr(-0.09, 0.09), lz = rr(-0.09, 0.09), dx = Math.cos(b) * w, dz = Math.sin(b) * w, t = rr(0.7, 1.25);
    const P0 = [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [x - dx * .7 + lx * .35, h * .55, z - dz * .7 + lz * .35], [x + dx * .7 + lx * .35, h * .55, z + dz * .7 + lz * .35], [x + lx, h, z + lz]]; for (const q of [0, 1, 2, 1, 3, 2, 2, 3, 4]) { pos.push(...P0[q]); nor.push(lx, 1, lz); const e = P0[q][1] / 0.3; c.push((0.05 + 0.13 * e) * t, (0.085 + 0.15 * e) * t, (0.014 + 0.03 * e) * t); } }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.75, envMapIntensity: 0.6 });
  m.onBeforeCompile = sh => { sh.uniforms.uFocus = U.uFocus; sh.uniforms.uBend = U.uBend; sh.uniforms.uTime = U.uTime; sh.uniforms.uS = U.uS;
    sh.vertexShader = 'uniform vec3 uFocus;uniform float uBend,uTime,uS;\n' + sh.vertexShader.replace('#include <project_vertex>', `vec4 w=instanceMatrix*vec4(transformed,1.);float hh=w.y;vec2 d=w.xz-uFocus.xz;float l=length(d);w.xz+=normalize(d+1e-4)*hh*1.3*smoothstep(.75*uS,.2*uS,l);w.y*=mix(.12,1.,smoothstep(.12*uS,.6*uS,l));
      float wn=sin(w.x*.55+uTime*1.6)*sin(w.z*.42+uTime*1.1)+.4*sin(uTime*4.+w.x*3.+w.z*2.);w.x+=wn*hh*.3;w.z+=wn*hh*.16;w.y-=dot(d,d)*uBend;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', 'normal=normalize(vNormal);'); };
  const cell = st.radius * 2.3 / 9, per = Math.round(950 * quality.grass); for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
    const cx = (i - 4) * cell, cz = (j - 4) * cell; if (Math.hypot(cx, cz) > st.radius * 1.25) continue; const im = new T.InstancedMesh(geo, m, per);
    for (let q = 0; q < per; q++) { const x = cx + rr(-.5, .5) * cell, z = cz + rr(-.5, .5) * cell, s = rr(0.7, 1.5); im.setMatrixAt(q, m4.compose(v1.set(x, -0.01, z), qt.setFromEuler(eu.set(0, R() * TAU, 0)), v2.set(s, s * rr(0.7, 1.2), s))); }
    im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); }
}
const quality = { grass: 1, scale: 1 };
function free(o) { o.traverse(c => { if (c.isInstancedMesh) c.dispose(); if (c.userData.own) { c.geometry.dispose(); c.material.dispose(); } }); scene.remove(o); }
function place(how, r0, r1, s, tries = 24) {
  let bx = 0, bz = 0, ba = R() * TAU;
  for (let t = 0; t < tries; t++) {
    const r = Math.sqrt(rr(r0 * r0, r1 * r1)), an = R() * TAU; let x = Math.cos(an) * r, z = Math.sin(an) * r, a = R() * TAU, axis = 0; const p = st.pitch, h = st.hw;
    if (how === 'lot') { const L = world.lots; let q = null; for (let k = 0; k < 40 && !q; k++) { const o = L[R() * L.length | 0], d = Math.hypot(o.x, o.z); if (!o.used && d > r0 && d < r1 && o.w >= s * 0.62) q = o; } if (!q) q = L.find(o => !o.used && Math.hypot(o.x, o.z) > 5); if (!q) return null; q.used = true; return q; }
    if (how === 'road' || how === 'curb') { const g = Math.round((R() < 0.5 ? x : z) / p) * p, d = how === 'road' ? h * 0.45 : h + 0.42, sd = R() < 0.5 ? 1 : -1; axis = R() < 0.5 ? 1 : 0; if (axis) { x = g + sd * d; a = sd > 0 ? Math.PI / 2 : -Math.PI / 2; } else { z = g + sd * d; a = sd > 0 ? 0 : Math.PI; } if (how === 'curb') { const q = axis ? z : x, m = Math.abs(((q + p / 2) % p + p) % p - p / 2); if (m < h + 0.9) continue; a += axis ? Math.PI : 0; } }
    else if (how === 'yard') { const f = q => Math.abs(((q + p / 2) % p + p) % p - p / 2); if (f(x) < h + 1.2 || f(z) < h + 1.2) continue; }
    if (how === 'land' || how === 'sea') { const e = landMap.at(x, z); if (how === 'land' ? e < 0.525 : e > 0.48) continue; }
    bx = x; bz = z; ba = a; if (Math.hypot(x - G.x, z - G.z) < G.S * 1.2 + s * 0.6) continue;
    let ok = true; for (const e of G.ents) if (e.st === 0 && (e.x - x) ** 2 + (e.z - z) ** 2 < ((e.rad + s * 0.42) * 0.92) ** 2) { ok = false; break; } if (ok) return { x, z, a };
  } return how === 'land' || how === 'sea' ? null : { x: bx, z: bz, a: ba };
}
function mesh(id, n) {
  const m = model(id), geo = m.geo.clone(), inst = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); inst.setUsage(T.DynamicDrawUsage); geo.setAttribute('aInst', inst); const im = new T.InstancedMesh(geo, propM, n); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; world.g.add(im);
  const ty = G.types[id] = { id, m, im, inst, free: [], n, glow: null }; for (let i = n - 1; i >= 0; i--) { ty.free.push(i); im.setMatrixAt(i, zero); }
  if (m.glow) { const g = m.glow.clone(); g.setAttribute('aInst', inst); const gm = ty.glow = new T.InstancedMesh(g, glowM, n); gm.instanceMatrix = im.instanceMatrix; gm.frustumCulled = false; gm.renderOrder = 5; world.g.add(gm); } return ty;
}
function spawn(id, s, p, ai, how) {
  const ty = G.types[id], slot = ty.free.pop(); if (slot === undefined || !p) return null;
  const e = { ty, slot, id, x: p.x, z: p.z, a: p.a, s, y: how === 'air' || id === 'heli' ? rr(0.7, 1.5) * (id === 'cloud' ? 2 : 1) : 0, rad: ty.m.rad * s, h: ty.m.h * s, st: 0, t: 0, dmg: 0, hp: 1, ai: ai || '', wt: R() * 3, dir: p.a, sh: 0, hot: 0, spin: st.space && !ai ? rr(0.05, 0.2) : 0, cool: rr(2, 5), dirty: true };
  const k = slot * 4, a = ty.inst.array; a[k] = R(); a[k + 1] = a[k + 2] = a[k + 3] = 0; ty.inst.needsUpdate = true; G.ents.push(e); return e;
}
function load(i) {
  st = STAGES[i]; G.stage = i; if (world) free(world.g); world = { g: new T.Group(), lots: [] }; scene.add(world.g); G.ents.length = 0; G.types = {}; shots.length = 0; G.orders.length = 0;
  G.S = 1; G.x = G.z = 0; G.v = 0; G.charge = 0; G.call = 0; for (const k in G.cd) G.cd[k] = 0; for (let k = 0; k < ND; k++) dec.setMatrixAt(k, zero); dec.instanceMatrix.needsUpdate = true;
  landMap?.tex.dispose(); landMap = st.ground === 3 ? terrain(st.radius) : null;
  sky.material.dispose?.(); sky.material = skyMaterial(st); U.uSun.value.set(...st.sun).normalize(); scene.fog = st.space ? null : new T.Fog(st.fog, 20, 100); sun.color.set(st.sunColor); sun.intensity = st.sunI; hemi.color.set(st.sky[1]); hemi.groundColor.set(st.sky[2]); hemi.intensity = st.space ? 0.6 : 0.8; post.mOut.uniforms.uExp.value = st.exp;
  P.m.uniforms.uL.value.set(st.sunColor).multiplyScalar(st.space ? 1 : 1.5); dust.set(['#8a7350', '#8f8878', '#8d8175', '#a59274', '#5a6cb0', '#8a4ac0'][i]);
  const c = sky.material.uniforms.uSunC.value.clone(); sky.material.uniforms.uSunC.value.setRGB(0.15, 0.13, 0.1); const s2 = new T.Scene(), sk = sky.clone(); sk.scale.setScalar(20); s2.add(sk); envRT?.dispose(); envRT = pm.fromScene(s2, 0.01); scene.environment = envRT.texture; scene.environmentIntensity = st.envI; sky.material.uniforms.uSunC.value.copy(c);
  let gm; if (st.space) gm = new T.Mesh(new T.PlaneGeometry(st.radius * 4, st.radius * 4, 200, 200), gridMaterial(st.grid)); else { gm = new T.Mesh(new T.PlaneGeometry(st.radius * 7, st.radius * 7, 180, 180), groundMaterial(st.ground, st, landMap?.tex)); gm.receiveShadow = true; }
  gm.geometry.rotateX(-Math.PI / 2); gm.frustumCulled = false; gm.userData.own = true; if (st.space) gm.renderOrder = 1; world.g.add(gm); if (st.grass) grass(world.g);
  if (st.pitch) { const p = st.pitch, n = Math.ceil(st.radius / p), town = i === 1, inn = p / 2 - st.hw - 1.1, k = town ? 4 : 2, w = inn * 2 / k; for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let c = 0; c < k; c++) for (let d = 0; d < k; d++) { if (town && c % 3 && d % 3) continue; const x = (a + .5) * p - inn + (c + .5) * w, z = (b + .5) * p - inn + (d + .5) * w; if (Math.hypot(x, z) < st.radius) world.lots.push({ x, z, w, a: d === 0 ? Math.PI : d === k - 1 ? 0 : c === 0 ? -Math.PI / 2 : Math.PI / 2 }); } }
  const cnt = { [st.goal[0]]: 1 }; for (const [id, n] of st.spawn) cnt[id] = (cnt[id] || 0) + n; for (const id in cnt) mesh(id, cnt[id]);
  const ga = rr(0, TAU); let gp = { x: Math.cos(ga) * st.radius * 0.62, z: Math.sin(ga) * st.radius * 0.62, a: 0 }; if (st.pitch) { const L = world.lots.slice().sort((a, b) => Math.hypot(a.x - gp.x, a.z - gp.z) - Math.hypot(b.x - gp.x, b.z - gp.z)); const c = L[0]; gp = { x: (Math.floor(c.x / st.pitch) + .5) * st.pitch, z: (Math.floor(c.z / st.pitch) + .5) * st.pitch, a: 0 }; for (const o of world.lots) if (Math.hypot(o.x - gp.x, o.z - gp.z) < st.goal[1] * .75 + o.w * .4) o.used = true; }
  if (landMap) for (let k = 0; k < 400 && landMap.at(gp.x, gp.z) < .53; k++) { const a = R() * TAU, r = st.radius * rr(.5, .75); gp = { x: Math.cos(a) * r, z: Math.sin(a) * r, a: 0 }; }
  goal = spawn(st.goal[0], st.goal[1], gp); goal.goal = true; goal.spin = st.space ? 0.05 : 0;
  for (const q of st.spawn.slice().sort((a, b) => b[3] - a[3])) for (let k = 0; k < q[1]; k++) { const s = rr(q[2], q[3]); spawn(q[0], s, place(q[7], q[4], q[5], s), q[6], q[7]); }
  G.supply = st.spawn; el.setForm(st.form, st.look); G.a = Math.PI * 0.25; if (i === 4) { const e = G.ents.find(e => e.id === 'earth'); G.a = Math.atan2(e.z, e.x); }
  el.root.scale.setScalar(1); hudStage(); mapBase = null; drawMap(true);
}
let envRT = null, mapBase = null;

// ---------- things getting squashed and eaten
const canEat = e => e.s <= G.S * REACH;
function smash(e, power) {
  if (e.st) return; const k = e.s / G.S, need = e.goal ? 5 : k > 0.95 ? 3 : k > 0.62 ? 2 : 1; e.dmg += power / need; e.sh = 1; e.dirty = true; if (e.dmg > 0.01) e.ty.inst.array[e.slot * 4 + 1] = cl(e.dmg);
  e.ty.inst.needsUpdate = true; col.fromBufferAttribute(e.ty.m.geo.attributes.color, (R() * e.ty.m.geo.attributes.color.count) | 0); const n = Math.min(12, 2 + k * 9) | 0, big = e.dmg >= 0.99;
  for (let i = 0; i < n; i++) { chunk(e.x + rr(-.5, .5) * e.rad, e.h * rr(.1, .7), e.z + rr(-.5, .5) * e.rad, e.s * rr(.03, .09), G.S * rr(1, 2.4), col); const a = R() * TAU; puff(e.x + Math.cos(a) * e.rad * .6, .1 * e.s, e.z + Math.sin(a) * e.rad * .6, Math.cos(a) * G.S * .9, G.S * rr(.1, .5), Math.sin(a) * G.S * .9, e.s * rr(.18, .4), rr(.6, 1.2), dust, .45); }
  if (big) { e.st = 1; e.t = 0; e.y0 = e.y; snd.crunch(e.s / G.S); if (k > .4) print(e.x, e.z, e.rad * 1.5); G.shake = Math.max(G.shake, .12 * k); }
}
function swallow(e) {
  const k = e.s / G.S; G.comboT = 2.6; G.combo++; const f = (e.goal ? .1 : .052 * Math.pow(cl(k, .12, 1.2), 1.7)) * (1 + Math.min(G.combo, 25) * .016) * (G.S > goal.s / REACH ? .35 : 1); G.S *= 1 + f; G.eaten++; G.tally[e.id] = (G.tally[e.id] || 0) + 1; el.gulp(); snd.gulp(G.combo);
  if (k > .3 || e.goal) say(LABEL[e.id]); if (e.goal) { G.seqT = 0; G.mode = G.stage === STAGES.length - 1 ? 'swallowall' : 'evolve'; snd.evolve(); }
  if (e.id === 'earth') card('You swallowed the world', 'Eight billion little crunches. The Sun is next.'); if (e.id === 'milkyway') card('There goes the neighbourhood', 'That was your home galaxy.');
}
function kill(e) { e.ty.im.setMatrixAt(e.slot, zero); e.ty.im.instanceMatrix.needsUpdate = true; e.ty.free.push(e.slot); e.st = 9; }
const upd = new Set();
function entities(dt) {
  const S = G.S, tr = st.space; el.tip(tipP); let near = 0; const mo = el.mouth(v3);
  for (let i = G.ents.length - 1; i >= 0; i--) {
    const e = G.ents[i], dx = G.x - e.x, dz = G.z - e.z, d = Math.hypot(dx, dz) || 1e-4; let sx = 1, sy = 1, y = e.y, tilt = 0;
    if (e.st === 0) {
      if (e.ai) {
        const eat = canEat(e), scare = d < S * 4.5 + e.s && e.ai !== 'attack'; e.wt -= dt; let v = 0, want = e.dir; const stun = G.call > 0 && d < S * 9;
        if (e.ai === 'wander') { if (e.wt < 0) { e.wt = rr(1.5, 5); e.go = R() < .6; e.dir = R() * TAU; } v = e.go ? .35 : 0; if (scare && G.mode === 'play') { want = Math.atan2(-dz, -dx); v = eat ? 1.15 + .25 * S : .5; } want = turn(0, want); y = v ? Math.abs(Math.sin(G.t * (e.id === 'person' ? 9 : 7) + e.slot)) * .05 * e.s : 0; }
        else if (e.ai === 'traffic') { v = scare ? 2.6 : 1.3; for (const q of G.ents) if (q !== e && q.ai === 'traffic' && !q.st) { const ax = q.x - e.x, az = q.z - e.z; if (ax * ax + az * az < (e.s + q.s) ** 2 * .5 && ax * Math.cos(e.a) + az * Math.sin(e.a) > 0 && Math.abs(turn(q.a, e.a)) < 1) v = 0; } }
        else if (e.ai === 'drift') { v = .12; e.a += dt * .1; want = e.a; }
        else if (e.ai === 'attack') { const rng = S * 3.6 + e.s, seen = d < S * 13; want = seen ? Math.atan2(dz, dx) : e.dir; v = seen ? (d > rng ? 1.9 + S * .2 : 0) : .7; if (e.wt < 0) { e.wt = rr(2, 4); if (!seen) e.dir = R() * TAU; } if (e.y) { want += d < rng ? 1.3 : 0; v = 1.7 + S * .25; y += Math.sin(G.t * 2 + e.slot) * .1; e.y = Math.max(e.y, S * .55); }
          e.cool -= dt; if (seen && e.cool < 0 && !stun && G.mode === 'play' && !G.bot && d < rng * 2) { e.cool = rr(3, 5.5); if (shots.length < 30) { const tt = .9 + d / (S * 9), lead = .5; shots.push({ x0: e.x, y0: y + e.h * .6, z0: e.z, x1: G.x + Math.cos(G.a) * G.v * tt * lead, z1: G.z + Math.sin(G.a) * G.v * tt * lead, t: 0, d: tt, r: e.s * .09 }); snd.shot(); } } }
        if (stun) { v = 0; tilt = Math.sin(G.t * 30 + e.slot) * .06; } if (v) { const q = turn(e.a, want); if (e.ai !== 'traffic' && e.ai !== 'drift') e.a += q * Math.min(1, dt * 5); const c = Math.cos(e.a), s = Math.sin(e.a); let nx = e.x + c * v * dt, nz = e.z + s * v * dt; if (Math.hypot(nx, nz) > st.radius) { if (e.ai === 'traffic') { nx *= -.98 * Math.abs(c) + Math.abs(s); nz *= -.98 * Math.abs(s) + Math.abs(c); } else { e.a = e.dir = Math.atan2(-nz, -nx); nx *= .995; nz *= .995; } } if (landMap && e.id === 'ship' && landMap.at(nx, nz) > .49) { e.a += Math.PI * .6; } else { e.x = nx; e.z = nz; } } e.dirty = true;
      }
      if (e.spin) { e.a += e.spin * dt; e.dirty = true; } if (e.sh > 0) { e.sh = Math.max(0, e.sh - dt * 2.4); e.dirty = true; } sy = 1 - .42 * cl(e.dmg) - Math.sin(e.sh * 22) * e.sh * .07; sx = 1 + .12 * cl(e.dmg); tilt += Math.sin(e.sh * 28) * e.sh * .05;
      const h = e === G.hover ? 1 : 0; if (h !== e.hot) { e.hot = h; e.ty.inst.array[e.slot * 4 + 2] = h * (canEat(e) ? .55 : 0); e.ty.inst.needsUpdate = true; } if (canEat(e) && d < S * 16) near++;
    } else if (e.st === 1) { // pancake
      e.t += dt; const k = cl(e.t / .16); sy = (1 - .42) * (1 - k) + .055 * k + .05 * Math.sin(k * 9) * (1 - k); sx = 1.12 + .3 * k; y = e.y0 * (1 - k) + .01; e.dirty = true;
      const pull = G.call > 0 ? 9 : 2.3; if (e.t > .3 && d < S * pull + e.rad && G.mode === 'play') { e.st = 2; e.t = 0; e.x0 = e.x; e.z0 = e.z; e.dur = .32 + .1 * R() + d / S * .05; }
      if (e.t > 40) { kill(e); G.ents.splice(i, 1); continue; }
    } else { // up the trunk
      e.t += dt; const k = cl(e.t / e.dur), u = k * k, tk = smooth(.7, 1, k); G.reachT = Math.max(G.reachT || 0, .16); v1.copy(tipP).lerp(mo, tk); e.x = e.x0 + (v1.x - e.x0) * u; e.z = e.z0 + (v1.z - e.z0) * u; y = v1.y * u + Math.sin(k * 3.14) * S * .16; const q = Math.min(1, .3 * S / e.s); sx = (1.42 + (q * .5 - 1.42) * smooth(0, .75, k)) * (1 - .85 * tk); sy = (.055 + .3 * k * q) * (1 - .8 * tk); tilt = k * 2.4; e.dirty = true;
      if (k >= 1) { kill(e); G.ents.splice(i, 1); swallow(e); continue; }
    }
    if (e.dirty) { const s = e.s; m4.compose(v1.set(e.x, y, e.z), qt.setFromEuler(eu.set(tilt, -e.a, tilt * .4)), v2.set(s * sx, s * sy, s * sx)); e.ty.im.setMatrixAt(e.slot, m4); upd.add(e.ty); e.dirty = false; }
  }
  for (const t of upd) t.im.instanceMatrix.needsUpdate = true; upd.clear();
  // never run dry: restock off screen when the neighbourhood is picked clean
  if ((G.stock = (G.stock || 0) - dt) < 0 && G.mode === 'play') { G.stock = .5; if (near < 14) for (const q of G.supply) if (q[3] <= S * REACH && q[3] > S * .22 && q[6] !== 'attack' && q[1] > 1) { const s = rr(q[2], q[3]); if (!G.types[q[0]].free.length || q[7] === 'lot') continue; const p = place(q[7], 0, st.radius, s, 12); if (p && Math.hypot(p.x - G.x, p.z - G.z) > S * 6) spawn(q[0], s, p, q[6], q[7]); } }
}

// ---------- commanding the mammoth
const order = (o, q) => { if (!q) G.orders.length = 0; if (G.orders.length < 12) G.orders.push(o); };
function impact(big) {
  const S = G.S, r = big ? S * 2.3 : S * .72, cx = G.x + Math.cos(G.a) * S * (big ? 0 : .42), cz = G.z + Math.sin(G.a) * S * (big ? 0 : .42); snd.stomp(big ? 1 : .55); G.shake = Math.max(G.shake, big ? .55 : .16); ring(cx, cz, big ? S * 3 : S * 1.15, big ? 1.4 : .5); print(cx, cz, S * (big ? .95 : .4));
  const n = big ? 46 : 14; for (let i = 0; i < n; i++) { const a = i / n * TAU + R() * .3, v = S * (big ? rr(1.6, 3.6) : rr(.7, 1.5)); puff(cx + Math.cos(a) * S * .25, S * .05, cz + Math.sin(a) * S * .25, Math.cos(a) * v, S * rr(.1, big ? 1.1 : .5), Math.sin(a) * v, S * rr(.14, big ? .5 : .28), rr(.7, big ? 1.8 : 1.1), dust, st.space ? -.35 : .5); }
  for (const e of G.ents) if (!e.st && Math.hypot(e.x - cx, e.z - cz) < r + e.rad * .85) { if (canEat(e)) smash(e, big ? 2 : 1); else if (e.goal || e === G.target) e.sh = .6; }
}
function ability(k) {
  if (G.mode !== 'play' || G.cd[k] > 0 || (el.act && el.act.type !== 'stomp')) return; G.cd[k] = CD[k];
  if (k === 'slam') el.play('slam', .95); if (k === 'charge') { G.charge = 1.7; snd.trumpet(G.S * 1.6); } if (k === 'trumpet') { el.play('trumpet', 1.15); snd.trumpet(1 + G.stage * .6); }
}
function player(dt) {
  const S = G.S; let tx = null, tz, o = G.orders[0], stop = .12 * S; G.target = null;
  if (keys.x || keys.y) { const a = Math.atan2(keys.x, -keys.y) , f = G.yaw; const wx = Math.sin(a) * Math.cos(f) + Math.cos(a) * -Math.sin(f) , wz = -Math.sin(a) * Math.sin(f) + Math.cos(a) * -Math.cos(f); tx = G.x + wx * S * 2; tz = G.z + wz * S * 2; G.orders.length = 0; o = null; }
  else if (o) { if (o.e) { if (o.e.st) { G.orders.shift(); return player(dt); } G.target = o.e; tx = o.e.x; tz = o.e.z; stop = o.e.rad * .8 + S * .52; } else { tx = o.x; tz = o.z; } }
  let v = 0; const busy = el.act && el.act.type !== 'charge';
  if (tx !== null) {
    const dx = tx - G.x, dz = tz - G.z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx), off = turn(G.a, a); G.a += off * Math.min(1, dt * (busy ? 1.5 : 7));
    if (d > stop) v = S * (2.35 + .5 / S) * (Math.abs(off) > 1.4 ? .35 : 1) * (d < S * .6 && !o?.e ? .6 : 1); else if (o && !o.e) G.orders.shift(); else if (o?.e && !el.act && Math.abs(off) < .5) { if (canEat(o.e)) el.play('stomp', .5); else { tipToo(o.e); G.orders.shift(); } }
  }
  if (G.charge > 0) { G.charge -= dt; v = S * 6.4; if (R() < dt * 40) puff(G.x - Math.cos(G.a) * S * .4, .1 * S, G.z - Math.sin(G.a) * S * .4, rr(-.3, .3) * S, S * .4, rr(-.3, .3) * S, S * rr(.2, .4), 1, dust, st.space ? -.3 : .5); } else if (busy) v *= .12;
  G.v += (v - G.v) * Math.min(1, dt * 7); G.x += Math.cos(G.a) * G.v * dt; G.z += Math.sin(G.a) * G.v * dt; const rad = Math.hypot(G.x, G.z); if (rad > st.radius) { G.x *= st.radius / rad; G.z *= st.radius / rad; }
  let want = null, wd = 1e9; const fx = G.x + Math.cos(G.a) * S * .4, fz = G.z + Math.sin(G.a) * S * .4;
  for (const e of G.ents) { if (e.st) continue; const dx = e.x - G.x, dz = e.z - G.z, d = Math.hypot(dx, dz), min = e.rad * .82 + S * .36; if (d > min + S) continue; const ok = canEat(e), k = e.s / S;
    if (ok && (G.charge > 0 ? d < min + S * .3 : k < .42 && Math.min(d, Math.hypot(e.x - fx, e.z - fz)) < S * .34 + e.rad)) { smash(e, G.charge > 0 ? 2 : 1); if (!(G.stepT > 0)) { snd.stomp(.3); G.stepT = .09; } continue; }
    if (d < min && e.y < S * .8 && e.id !== 'cloud' && !(ok && k < .5)) { const p = (min - d) / (d || 1); G.x -= dx * p; G.z -= dz * p; }
    const fd = Math.hypot(e.x - fx, e.z - fz) - e.rad; if (ok && fd < S * .55 && Math.abs(turn(G.a, Math.atan2(dz, dx))) < 1.1 && fd < wd) { want = e; wd = fd; } }
  G.stepT = Math.max(0, (G.stepT || 0) - dt); if (want && !el.act && G.charge <= 0 && (!o?.e || o.e === want || G.v < S)) el.play('stomp', .5);
}
let botT = 0; function bot(dt) { botT -= dt; if (botT > 0 && G.orders.length) return; botT = 3; let b = null, bs = -1; for (const e of G.ents) if (!e.st && canEat(e)) { const d = Math.hypot(e.x - G.x, e.z - G.z), s = (e.goal ? 60 : Math.pow(e.s / G.S, 1.7)) / (d / G.S + 1.2); if (s > bs) { bs = s; b = e; } } if (b) order({ e: b }); for (const k in CD) if (!G.cd[k] && R() < .4) ability(k); }

// ---------- camera
const camP = new T.Vector3(), look = new T.Vector3(); let dist = 8, titleA = 0.5;
function camera(dt, snap) {
  const S = G.S, port = cam.aspect < 1; let D = S * 8.4 * G.zoom * (port ? 1.25 : 1), pitch = .5 + .42 * smooth(.3, 1, G.zoom), yaw = G.yaw, h = S * .55;
  if (G.mode === 'title') { D = port ? 5.2 : 4.1; pitch = .12; titleA += dt * .05; yaw = .95 + Math.sin(titleA) * .22; h = .6; }
  if (G.mode === 'evolve' || G.mode === 'arrive') { const k = G.mode === 'evolve' ? smooth(0, 1.4, G.seqT) : 1 - smooth(1, 3, G.seqT); D += (S * 3.4 - D) * k; pitch += (.22 - pitch) * k; yaw += k * (G.mode === 'evolve' ? 1 : -1) * .9; h = S * .7; }
  if (G.mode === 'swallowall' || G.mode === 'win') { const k = smooth(0, 3, G.seqT); D += (S * 4.6 - D) * k; pitch += (.2 - pitch) * k; yaw += G.seqT * .12; h = S * (G.mode === 'win' ? .86 : .7); }
  dist = snap ? D : dist + (D - dist) * Math.min(1, dt * 4); G.cy = snap || G.cy === undefined ? yaw : G.cy + turn(G.cy, yaw) * Math.min(1, dt * 6); G.cp = snap || !G.cp ? pitch : G.cp + (pitch - G.cp) * Math.min(1, dt * 4);
  v1.set(G.x + Math.cos(G.a) * G.v * .22, h, G.z + Math.sin(G.a) * G.v * .22); snap ? look.copy(v1) : look.lerp(v1, Math.min(1, dt * 7));
  if (G.mode === 'title' && !port) { v2.set(Math.cos(G.cy), 0, -Math.sin(G.cy)); look.copy(v1).addScaledVector(v2, -.5); }
  if (G.mode === 'title' && port) look.y = .1;
  camP.set(Math.sin(G.cy) * Math.cos(G.cp), Math.sin(G.cp), Math.cos(G.cy) * Math.cos(G.cp)).multiplyScalar(dist).add(look); G.shake = Math.max(0, G.shake - dt * 1.3); const q = calm ? 0 : G.shake * G.shake * S * .5 + G.shake * .03 * S;
  cam.position.copy(camP); cam.position.x += Math.sin(G.t * 71) * q; cam.position.y += Math.sin(G.t * 83) * q; cam.lookAt(look); cam.near = Math.max(.03, dist * .04); cam.far = 500 + dist * 4; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  U.uFocus.value.set(G.x, 0, G.z); if (scene.fog) { scene.fog.near = dist * 2; scene.fog.far = dist * 7 + 40; } const e = (G.mode === 'title' ? 5 : 6.4 * Math.max(.6, G.zoom)) * S, sc = sun.shadow.camera; sc.left = sc.bottom = -e; sc.right = sc.top = e; sc.near = .1; sc.far = 60 * S + 40; sc.updateProjectionMatrix(); sun.target.position.set(G.x, 0, G.z); sun.position.copy(U.uSun.value).multiplyScalar(25 * S + 15).add(sun.target.position); sun.shadow.normalBias = .02 * S;
}

// ---------- HUD
let logN = 0; const last = {};
function say(t) { const L = $('log'); if (last.t === t && last.e?.isConnected) { last.n++; last.e.textContent = t + ' ×' + last.n; last.e.style.animation = 'none'; void last.e.offsetWidth; last.e.style.animation = ''; return; } const d = document.createElement('div'); d.textContent = t; d.onanimationend = () => d.remove(); L.prepend(d); Object.assign(last, { t, e: d, n: 1 }); while (L.children.length > 6) L.lastChild.remove(); logN++; }
function card(a, b) { const c = $('card'); c.hidden = false; c.children[0].textContent = a; c.children[1].textContent = b; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; clearTimeout(card.t); card.t = setTimeout(() => c.hidden = true, 4200); }
function hudStage() { $('qname').textContent = st.name; $('form').textContent = st.space === 1 ? 'Cosmic mammoth' : st.space === 2 ? 'The Devourer' : FORMS[st.form].name; }
const mmss = t => `${t / 60 | 0}:${String(t % 60 | 0).padStart(2, '0')}`; let tipT = 0; function tipToo(e) { if (G.bot) return; snd.no(); tipT = 1.6; const t = $('tip'); t.className = 'no'; t.textContent = `${LABEL[e.id]}: too big. Grow to ${tall(heightAt(st, e.s / REACH))}`; project(e, v1); t.style.transform = `translate(${v1.x}px,${v1.y}px) translate(-50%,-140%)`; t.style.opacity = 1; }
function project(e, o) { const dx = e.x - G.x, dz = e.z - G.z; o.set(e.x, e.y + e.h * .5 - (dx * dx + dz * dz) * U.uBend.value, e.z).project(cam); o.set((o.x * .5 + .5) * W, (-o.y * .5 + .5) * H, o.z); return o; }
let hudT = 0; function hud(dt) {
  if ((hudT -= dt) > 0) return; hudT = .1; const need = goal.s / REACH, k = cl((G.S - 1) / (need - 1)), ready = G.S >= need, name = LABEL[st.goal[0]].replace(/^The /, 'the '); $('qtext').textContent = ready ? `Stomp ${/^the/.test(name) ? name : 'the ' + name}!` : `Grow big enough to stomp ${/^the/.test(name) ? name : 'the ' + name}`;
  $('bar').className = ready ? 'full' : ''; $('bar').firstChild.style.width = k * 100 + '%'; $('tall').textContent = tall(heightAt(st, G.S)); $('hint').textContent = `${G.eaten.toLocaleString('en-US')} ${G.eaten === 1 ? 'thing' : 'things'} eaten`; $('clock').textContent = mmss(G.time); const c = $('combo'); c.style.opacity = G.combo > 4 && G.comboT > 0 ? 1 : 0; if (G.combo > 4) c.textContent = `${G.combo} in one breath`;
  for (const b of document.querySelectorAll('#cmds button')) { const q = G.cd[b.dataset.a] / CD[b.dataset.a]; b.lastElementChild.style.height = cl(q) * 100 + '%'; } drawMap();
  project(goal, v1); const ar = $('arrow'), off = v1.x < 40 || v1.x > W - 40 || v1.y < 70 || v1.y > H - 190 || v1.z > 1; if (off && !goal.st) { let ax = v1.x - W / 2, ay = v1.y - H / 2; if (v1.z > 1) { ax = -ax; ay = -ay; } const q = Math.min((W / 2 - 60) / Math.abs(ax), (H / 2 - (ay > 0 ? 200 : 110)) / Math.abs(ay)), x = W / 2 + ax * q, y = H / 2 + ay * q, a = Math.atan2(ay, ax); ar.style.opacity = 1; ar.style.transform = `translate(${x}px,${y}px)`; ar.children[0].style.transform = `rotate(${a}rad)`; ar.children[1].textContent = LABEL[st.goal[0]]; const lx = cl(x - Math.cos(a) * 60, 80, W - 80) - x; ar.children[1].style.left = lx + 'px'; ar.children[1].style.top = -Math.sin(a) * 34 + (Math.abs(Math.sin(a)) < .4 ? 30 : 0) + 'px'; } else ar.style.opacity = 0;
  if (tipT > 0) tipT -= .1; else { const h = G.hover, t = $('tip'); if (h && !h.st && fine) { const ok = canEat(h); t.className = ok ? '' : 'no'; t.textContent = ok ? LABEL[h.id] : `${LABEL[h.id]}: too big. Grow to ${tall(heightAt(st, h.s / REACH))}`; t.style.transform = `translate(${cl(ptr.x, 110, W - 110)}px,${ptr.y}px) translate(-50%,-170%)`; t.style.opacity = 1; } else t.style.opacity = 0; }
}
const mc = $('map').getContext('2d');
function drawMap() {
  const n = 168, k = n / 2 / st.radius, X = x => n / 2 + x * k, c = mc; if (!mapBase) { mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = n; const b = mapBase.getContext('2d'); b.fillStyle = ['#3d4a22', '#4d5238', '#55504a', '#0d2c44', '#070a1c', '#150a26'][G.stage]; b.fillRect(0, 0, n, n); if (landMap) { b.fillStyle = '#4c6636'; for (let i = 0; i < n; i += 2) for (let j = 0; j < n; j += 2) if (landMap.at((i - n / 2) / k, (j - n / 2) / k) > .5) b.fillRect(i, j, 2, 2); } if (st.pitch) { b.fillStyle = '#26262a'; for (let q = -6; q <= 6; q++) { const w = st.hw * 2 * k; b.fillRect(X(q * st.pitch) - w / 2, 0, w, n); b.fillRect(0, X(q * st.pitch) - w / 2, n, w); } } }
  c.drawImage(mapBase, 0, 0); for (const e of G.ents) { if (e.st) continue; const r = Math.max(1.3, e.rad * k); c.fillStyle = e.ai === 'attack' ? '#ff5b4a' : canEat(e) ? '#f4e7cf' : '#0009'; c.beginPath(); c.arc(X(e.x), X(e.z), r, 0, 7); c.fill(); }
  if (!goal.st) { const q = 7 + Math.sin(G.t * 5) * 2; c.strokeStyle = '#ff5b4a'; c.lineWidth = 3; c.beginPath(); c.arc(X(goal.x), X(goal.z), q, 0, 7); c.stroke(); } c.save(); c.translate(X(G.x), X(G.z)); c.rotate(G.a); c.fillStyle = '#ff5b4a'; c.strokeStyle = '#251a14'; c.lineWidth = 2; c.beginPath(); c.moveTo(10, 0); c.lineTo(-7, 7); c.lineTo(-4, 0); c.lineTo(-7, -7); c.closePath(); c.fill(); c.stroke(); c.restore();
}

// ---------- input
let W = 1, H = 1, fine = true; const ptr = { x: 0, y: 0, down: false, btn: 0, t: 0, id: null }, touches = new Map(), keys = { x: 0, y: 0, s: {} }, ray = new T.Raycaster(), view = $('view');
function ground(px, py) { ray.setFromCamera(v2.set(px / W * 2 - 1, 1 - py / H * 2, 0), cam); const { origin: o, direction: d } = ray.ray; let y = 0, x = 0, z = 0; for (let i = 0; i < 5; i++) { const t = d.y < -.01 ? (y - o.y) / d.y : 200; x = o.x + d.x * t; z = o.z + d.z * t; y = -Math.min(((x - G.x) ** 2 + (z - G.z) ** 2) * U.uBend.value, 60); } const r = Math.hypot(x, z), m = Math.min(1, st.radius / r); return { x: x * m, z: z * m }; }
function pick(px, py) { let b = null, bs = 1; const f = H / (2 * Math.tan(cam.fov * Math.PI / 360)); for (const e of G.ents) { if (e.st) continue; project(e, v1); if (v1.z > 1) continue; const d = Math.hypot(e.x - cam.position.x, e.h * .5 - cam.position.y, e.z - cam.position.z), rx = Math.max(e.rad * f / d, 9), ry = Math.max(e.h * .5 * f / d * .8 + e.rad * f / d * .4, 9), q = Math.hypot((v1.x - px) / rx, (v1.y - py) / ry); if (q < bs) { bs = q; b = e; } } return b; }
function command(px, py, q) { const e = pick(px, py); if (e) { if (!canEat(e)) { tipToo(e); if (e.s > G.S * 1.2) { const g = ground(px, py); order(g, q); } } else order({ e }, q); marker(e.x, e.z, e.rad * 1.3); } else { const g = ground(px, py); order(g, q); marker(g.x, g.z, G.S * .4); } }
function marker(x, z, r) { mark.position.set(x, .05 * G.S - ((x - G.x) ** 2 + (z - G.z) ** 2) * U.uBend.value, z); mark.userData = { t: 0, r }; }
view.addEventListener('pointerdown', e => { snd.start(); fine = e.pointerType !== 'touch'; touches.set(e.pointerId, [e.clientX, e.clientY]); try { view.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } if (touches.size === 2) { ptr.down = false; ptr.pinch = null; return; } Object.assign(ptr, { x: e.clientX, y: e.clientY, down: true, btn: e.button, t: 0, moved: 0, id: e.pointerId, q: e.shiftKey }); if (G.mode === 'play' && e.button === 0) command(e.clientX, e.clientY, e.shiftKey); });
view.addEventListener('pointermove', e => { const o = touches.get(e.pointerId); if (o) touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), an = Math.atan2(a[1] - b[1], a[0] - b[0]); if (ptr.pinch) { G.zoom = cl(G.zoom * ptr.pinch[0] / d, .28, 2); G.yaw += turn(ptr.pinch[1], an); } ptr.pinch = [d, an]; return; } if (ptr.down && ptr.btn) { ptr.moved += Math.abs(e.clientX - ptr.x); G.yaw -= (e.clientX - ptr.x) * .006; } ptr.x = e.clientX; ptr.y = e.clientY; });
const up = e => { touches.delete(e.pointerId); if (ptr.down && ptr.btn === 2 && ptr.moved < 5 && G.mode === 'play') command(e.clientX, e.clientY, e.shiftKey); ptr.down = false; }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', e => { touches.delete(e.pointerId); ptr.down = false; }); view.addEventListener('contextmenu', e => e.preventDefault());
view.addEventListener('wheel', e => { e.preventDefault(); G.zoom = cl(G.zoom * Math.exp(Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) * .0012), .28, 2); }, { passive: false });
const mapGo = e => { if (G.mode !== 'play') return; const r = $('map').getBoundingClientRect(), x = ((e.clientX - r.left) / r.width * 2 - 1) * st.radius, z = ((e.clientY - r.top) / r.height * 2 - 1) * st.radius; order({ x, z }, e.shiftKey); marker(x, z, G.S * .4); }; $('map').addEventListener('pointerdown', mapGo); $('map').addEventListener('pointermove', e => { if (e.buttons) mapGo(e); });
const KEY = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }, rek = () => { keys.x = keys.y = 0; for (const k in keys.s) if (keys.s[k]) { keys.x += KEY[k][0]; keys.y += KEY[k][1]; } };
addEventListener('keydown', e => { if (KEY[e.code] && G.mode === 'play') { keys.s[e.code] = 1; rek(); e.preventDefault(); } if (e.repeat) return; if (G.mode === 'play') { const a = { Space: 'slam', KeyQ: 'charge', KeyE: 'trumpet' }[e.code]; if (a) { ability(a); e.preventDefault(); } } if (e.code === 'Escape' || e.code === 'KeyP') pause(); if (e.code === 'KeyM') mute(); });
addEventListener('keyup', e => { if (KEY[e.code]) { keys.s[e.code] = 0; rek(); } }); addEventListener('blur', () => { keys.s = {}; rek(); });
for (const b of document.querySelectorAll('#cmds button')) b.onclick = () => { ability(b.dataset.a); b.blur(); };
const mute = () => { snd.start(); snd.mute(snd.on); $('bmute').textContent = snd.on ? 'Sound on' : 'Sound off'; $('bmute').setAttribute('aria-pressed', !snd.on); }; $('bmute').onclick = e => { mute(); e.target.blur(); };
const pause = () => { if (G.mode === 'play') { G.mode = 'pause'; $('paused').hidden = false; $('resume').focus(); } else if (G.mode === 'pause') { G.mode = 'play'; $('paused').hidden = true; } }; $('bpause').onclick = e => { pause(); e.target.blur(); }; $('resume').onclick = pause;
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && !G.bot) pause(); });
function begin() { snd.start(); $('title').hidden = $('end').hidden = $('paused').hidden = true; $('hud').hidden = false; post.flash = 0; el.u.uGlow.value = 0; U.uVoid.value = 0; Object.assign(G, { time: 0, eaten: 0, tally: {}, combo: 0, zoom: 1 }); if (G.stage || G.S > 1 || G.mode !== 'title') load(0); G.mode = 'play'; G.yaw = .6; card(st.name, st.sub); snd.trumpet(1); }
$('play').onclick = begin; $('again').onclick = begin; $('restart').onclick = begin;

// ---------- sequences: transformations and the last supper
function sequence(dt) {
  G.seqT += dt; const t = G.seqT;
  if (G.mode === 'evolve') {
    el.u.uGlow.value = smooth(.2, 1.7, t) * 1.6; el.root.position.y += smooth(0, 1.6, t) * G.S * .25; G.a += dt * smooth(0, 1.5, t) * 5; post.flash = smooth(1.55, 1.95, t);
    if (R() < dt * 60) { const a = R() * TAU, r = G.S * rr(.8, 2); puff(G.x + Math.cos(a) * r, rr(0, 1.4) * G.S, G.z + Math.sin(a) * r, -Math.cos(a) * r, G.S * .6, -Math.sin(a) * r, G.S * .06, .9, col.set('#ffc070'), -1, 0); }
    if (t > 2.02) { load(G.stage + 1); G.mode = 'arrive'; G.seqT = 0; camera(0, true); el.play('trumpet', 1.5); snd.trumpet(1 + G.stage * .6); card(st.name, st.sub); G.call = 0; ring(0, 0, 9, 1.5); }
  } else if (G.mode === 'arrive') { post.flash = 1 - smooth(0, .9, t); el.u.uGlow.value = 1.4 * (1 - smooth(.2, 2, t)); if (t > 2.6) { G.mode = 'play'; post.flash = 0; el.u.uGlow.value = 0; } }
  else if (G.mode === 'swallowall') { // whatever is left spirals in, then the stars go out
    for (const e of G.ents) if (!e.st) { const d = Math.hypot(e.x - G.x, e.z - G.z), a = Math.atan2(e.z - G.z, e.x - G.x) + dt * 1.4, r = Math.max(0, d - dt * (6 + t * t * 9)); e.x = G.x + Math.cos(a) * r; e.z = G.z + Math.sin(a) * r; e.s *= 1 - dt * .55; e.dirty = true; if (r < G.S * .8) { kill(e); e.st = 9; G.eaten++; if (R() < .4) { el.gulp(); snd.gulp(R() * 20); } } }
    for (const e of G.ents) if (e.st === 1) kill(e); G.ents = G.ents.filter(e => e.st !== 9); U.uVoid.value = smooth(2.2, 5.5, t); G.reachT = .2; if (t > 6) { G.mode = 'win'; G.seqT = 0; el.play('trumpet', 1.6); snd.trumpet(5); let nb = false; if (!G.best || G.time < G.best) { nb = !!G.best; G.best = G.time; try { localStorage.setItem('ets-best', G.time); } catch { /* private mode */ } }
      $('hud').hidden = $('card').hidden = true; $('end').hidden = false; $('endp').textContent = `${G.eaten.toLocaleString('en-US')} things eaten in ${mmss(G.time)}. ${nb ? 'Your fastest universe yet.' : `Fastest: ${mmss(G.best)}.`} There is nothing left but you.`; $('menu').replaceChildren(...Object.entries(G.tally).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => { const l = document.createElement('li'), b = document.createElement('b'); b.textContent = n; l.append(b, ' ' + LABEL[k]); return l; })); $('again').focus(); }
  }
}

// ---------- frame
function step(dt) {
  G.t += dt; U.uTime.value = G.t; el.root.position.set(G.x, 0, G.z);
  if (G.mode === 'play') { G.time += dt; if (G.bot) bot(dt); for (const k in G.cd) G.cd[k] = Math.max(0, G.cd[k] - dt); G.call = Math.max(0, G.call - dt); if ((G.comboT -= dt) < 0) G.combo = 0; if (ptr.down && !ptr.btn && touches.size < 2 && (ptr.t += dt) > .28) { const g = ground(ptr.x, ptr.y); order(g); } player(dt); if (fine && !ptr.down) G.hover = pick(ptr.x, ptr.y); else G.hover = null; } else { G.v *= 1 - Math.min(1, dt * 5); G.hover = null; if (G.mode !== 'title') sequence(dt); }
  G.reachT = Math.max(0, (G.reachT || 0) - dt); entities(dt); G.reach += ((G.reachT > 0 ? 1 : 0) - G.reach) * Math.min(1, dt * 12);
  const S = G.S; el.root.position.x = G.x; el.root.position.z = G.z; el.root.rotation.y = -G.a; const cur = el.root.scale.x; el.root.scale.setScalar(cur + (S - cur) * Math.min(1, dt * 6)); U.uS.value = el.root.scale.x; U.uBend.value = st.bend1 ? st.bend + (st.bend1 - st.bend) * smooth(1, st.goal[1] / REACH, S) : st.bend; if (G.mode === 'title') U.uBend.value = .0004;
  const ev = el.update(dt, G.v / S, G.reach); if (ev === 'stomp') impact(false); if (ev === 'slam') impact(true); if (ev === 'trumpet' && G.mode === 'play') { G.call = 3.4; ring(G.x, G.z, S * 9, 1.6); shots.length = 0; }
  if (G.mode === 'play' && G.v > S * .8 && (G.foot = (G.foot || 0) + dt * G.v / S) > .62) { G.foot = 0; G.side = !G.side; const o = (G.side ? 1 : -1) * .17 * S, x = G.x - Math.sin(G.a) * o, z = G.z + Math.cos(G.a) * o; print(x, z, S * .15); snd.stomp(.16); for (let i = 0; i < 2; i++) puff(x, .03 * S, z, rr(-.3, .3) * S, .12 * S, rr(-.3, .3) * S, S * rr(.08, .16), .8, dust, st.space ? -.2 : .3); }
  for (let i = shots.length - 1; i >= 0; i--) { const q = shots[i]; q.t += dt / q.d; const k = q.t; q.x = q.x0 + (q.x1 - q.x0) * k; q.z = q.z0 + (q.z1 - q.z0) * k; q.y = q.y0 * (1 - k) + S * .4 * k + Math.sin(k * 3.14) * S * .8; if (k >= 1) { if (Math.hypot(q.x - G.x, q.z - G.z) < S * .62 && !(el.act?.type === 'slam') && G.charge <= 0) { G.S = Math.max(1, G.S * .982); G.hit = 1; G.shake = Math.max(G.shake, .2); snd.hurt(); } for (let j = 0; j < 7; j++) puff(q.x, S * .3, q.z, rr(-1, 1) * S, rr(0, 1) * S, rr(-1, 1) * S, S * .14, .5, col.set('#ff8a40'), -1); shots.splice(i, 1); } }
  for (let i = 0; i < 30; i++) { const q = shots[i]; shotM.setMatrixAt(i, q ? m4.makeScale(q.r, q.r, q.r).setPosition(q.x, q.y, q.z) : zero); } shotM.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < NP; i++) { const p = P.d[i], a = P.a.array, b = P.b.array; if (p.l <= 0) { b[i * 4 + 3] = 0; a[i * 4 + 3] = 0; continue; } p.l -= dt; const k = 1 - p.l / p.life, dr = 1 - Math.min(1, dt * 2.6); p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; a[i * 4] = p.x; a[i * 4 + 1] = p.y; a[i * 4 + 2] = p.z; a[i * 4 + 3] = p.size * (1 + p.grow * k); b[i * 4] = p.r; b[i * 4 + 1] = p.g; b[i * 4 + 2] = p.b; b[i * 4 + 3] = p.l <= 0 ? 0 : p.a * (1 - k) * Math.min(1, k * 8 + .3); } P.a.needsUpdate = P.b.needsUpdate = true;
  for (let i = 0; i < NC; i++) { const c = CK[i]; if (c.l <= 0) { if (!c.z0) { chunks.setMatrixAt(i, zero); c.z0 = 1; } continue; } c.z0 = 0; c.l -= dt; c.vy -= S * 9 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.y < c.s * .4) { c.y = c.s * .4; c.vy *= -.35; c.vx *= .6; c.vz *= .6; c.w *= .6; } c.rx += c.w * dt; const s = c.s * cl(c.l * 3); chunks.setMatrixAt(i, m4.compose(v1.set(c.x, c.y, c.z), qt.setFromEuler(eu.set(c.rx, c.rx * .7, i)), v2.set(s, s * .7, s * 1.2))); } chunks.instanceMatrix.needsUpdate = true;
  for (const m of rings) { const u = m.userData; u.t += dt * 1.7; m.visible = u.t < 1; if (m.visible) { const k = 1 - Math.pow(1 - u.t, 3); m.scale.setScalar(u.r * k + .01); m.material.uniforms.uA.value = (1 - u.t) * u.a * .3; m.material.uniforms.uW.value = Math.min(.2, .3 * G.S / u.r); } }
  { const u = mark.userData; u.t += dt * 2; mark.visible = u.t < 1; if (mark.visible) { mark.scale.setScalar(u.r * (1.6 - .6 * smooth(0, .5, u.t))); mark.material.uniforms.uA.value = (1 - u.t) * 2.2; mark.material.uniforms.uW.value = .16; } }
  G.hit = Math.max(0, G.hit - dt * 2.2); post.mOut.uniforms.uHit.value = G.hit; camera(dt); if (G.mode === 'play' || G.mode === 'arrive') hud(dt);
}
function draw() { post.mOut.uniforms.uDof.value = G.mode === 'title' ? .8 : G.mode === 'play' ? .55 : .8; post.render(scene, cam, dist, .3 * G.S, G.t); }
function size() { W = innerWidth; H = innerHeight; const r = Math.min(devicePixelRatio || 1, 1.75) * quality.scale; renderer.setPixelRatio(r); renderer.setSize(W, H, false); cam.aspect = W / H; cam.fov = W < H ? 42 : 33; post.size(W * r, H * r); }
addEventListener('resize', size);
// Trade resolution, then effects, for frame rate on slower machines.
let slow = 0, prev = 0, frames = 0; function tune(ms) { if (document.hidden || ++frames < 40) return; slow += ((ms > 26 ? 1 : -.5) - slow * .002); slow = Math.max(-40, slow); if (slow > 50) { slow = 0; frames = 0; if (quality.scale > .5) { quality.scale *= .8; if (quality.scale < .65) { post.ao = false; post.msaa = 0; el.thin(14); sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } size(); } } }
function loop(now) { requestAnimationFrame(loop); const ms = now - prev; prev = now; if (G.manual) return; tune(ms); if (G.mode === 'pause') { draw(); return; } step(Math.min(ms / 1000, .05)); snd.music(G.stage, cl(G.combo / 12)); draw(); }

// ---------- boot
self.__ets = { camP0: camP, G, step, draw, load, el, post, cam, camera, begin, U, scene, ability, order, STAGES };
const start = d => { d = d || {}; setTimeout(() => { size(); load(0); G.mode = 'title'; G.a = -.35; camera(0, true); step(.016); draw(); const b = $('play'); b.disabled = false; b.textContent = 'Start stomping';
  if (d.stage !== undefined) { begin(); if (d.stage) load(d.stage); G.S = d.S; G.time = d.time; G.eaten = d.eaten; G.tally = d.tally; camera(0, true); }
  requestAnimationFrame(t => { prev = t; loop(t); }); const warm = i => { if (i < FORMS.length) (self.requestIdleCallback || setTimeout)(() => { el.build(i); warm(i + 1); }); }; setTimeout(() => warm(1), 1500); }, 30); };
const hot = self.claude?.hot; hot?.snapshot?.(() => G.mode === 'play' || G.mode === 'pause' ? { stage: G.stage, S: G.S, time: G.time, eaten: G.eaten, tally: G.tally } : {}); hot?.ready ? hot.ready(start) : start(hot?.data);
