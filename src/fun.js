// The choices: what to eat, how loud to be, how to bring down a landmark, what the herd does, when to spend a snack, which plan to follow.
// Everything here lives in "odo" space: flat coordinates that slide under the player, so it works on the planet and off it.
import * as T from '../vendor/three.module.min.js';
import { model, LABEL as NAME } from './props.js';
import { contact } from './collide.js';

const rnd = Math.random, rr = (a, b) => a + (b - a) * rnd(), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2, pickOne = a => a[rnd() * a.length | 0], $ = i => document.getElementById(i);
const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }, UP = new T.Vector3(0, 1, 0);
export const HERD_MAX = 8, MICE = [6, 30, 110, 1800, 9000];
const BLAST = { barrel: 5, fireworks: 3, tank: 1.6, volcano: 1, reddwarf: 1.4, yellowstar: 1.5, bluestar: 1.7, pulsar: 1.6, quasar: 1.3 }, FUEL = { car: 1.3, police: 1.3, bus: 1.3, heli: 1.4, jet: 1.5, tractor: 1.3, ship: 1.1, ufo: 1.4 }, OOMPH = { barrel: 4, fireworks: 2.2 }; // FUEL only goes up when something else sets it off
const LOUD = new Set(['village', 'metropolis', 'ship', 'sat', 'ufo', 'jet', 'moonlet', 'ice']), DIET = 10;
export const STANCE = { follow: ['Together', 'Calves help you stomp: each adds 4% to the size you can take'], forage: ['Forage', 'Calves range out and feed you, but add no strength'], guard: ['Guard', 'Calves stay close and block shots'] };
const SNACK = {
  calf: { name: 'Lost calf', beam: '#ffb35a' },
  peanut: { name: 'Golden peanut', beam: '#ffd23a', power: 'rampage' },
  chilli: { name: 'Ghost chilli', beam: '#ff5030', power: 'chilli' },
  pop: { name: 'Fizzy pop', beam: '#58c8ff', power: 'pop' },
};
export const POWER = { rampage: { name: 'RAMPAGE', t: 8 }, chilli: { name: 'FIRE STAMPEDE', t: 6.5 }, pop: { name: 'FIZZ BLAST', t: 9 } };
const LINES = {
  person: ['Not again!', 'My insurance!', 'Is that a mammoth?', 'RUN!', 'It ate my car!', 'I just moved here!', 'Nice elephant!', 'Call someone!', 'Not the shop!', 'Big. Too big.'],
  sheep: ['Baa?', 'BAAA!', 'Baad idea'], cow: ['Moo?', 'MOOO!', 'Moove!'], chicken: ['Bok?', 'BOK BOK!', 'Bawk!'],
  police: ['Sir, this is a town!', 'Drop the cow!'], tank: ['Fire! Again!', 'Do we have a bigger tank?'],
};

export class Fun {
  constructor(A) {
    this.A = A; this.G = A.G; this.time = 0; this.herd = []; this.drops = []; this.booms = []; this.mouse = null; this.power = null; this.pouch = []; this.stance = 'follow'; this.weak = {}; this.diet = []; this.alarm = 0; this.q = new T.Quaternion(); this.q2 = new T.Quaternion(); this.v = new T.Vector3(); this.s = new T.Vector3(); this.m = new T.Matrix4(); this.zero = new T.Matrix4().makeScale(0, 0, 0); this.near = []; this.root = new T.Group(); A.scene.add(this.root); this.sets = {};
    for (const [id, n] of [['calf', HERD_MAX + 3], ['mouse', 1], ['peanut', 3], ['chilli', 3], ['pop', 3]]) this.sets[id] = this.pool(id, n);
    const beam = new T.CylinderGeometry(.5, .5, 1, 20, 1, true).translate(0, .5, 0); this.beams = new T.InstancedMesh(beam, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float h;varying vec3 c;void main(){h=position.y;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;varying vec3 c;void main(){gl_FragColor=vec4(c*pow(1.-h,1.6)*.22,1.);}' }), 4); this.beams.setColorAt(0, new T.Color());
    this.dots = new T.InstancedMesh(new T.RingGeometry(.35, 1, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(1.5, .07, .03), transparent: true, opacity: .8, depthWrite: false }), 14); this.stars = new T.InstancedMesh(new T.OctahedronGeometry(1, 0), new T.MeshBasicMaterial({ color: new T.Color(1.6, .85, .06) }), 6);
    for (const o of [this.beams, this.dots, this.stars]) { o.frustumCulled = false; o.renderOrder = 6; for (let i = 0; i < o.count; i++) o.setMatrixAt(i, this.zero); this.root.add(o); }
    this.tiny = new T.Color();
  }
  pool(id, n) { const g = new T.BufferGeometry(), src = model(id).geo; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a[i * 4] = i / n; g.setAttribute('aInst', new T.InstancedBufferAttribute(a, 4)); const im = new T.InstancedMesh(g, this.A.propM, n); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; for (let i = 0; i < n; i++) im.setMatrixAt(i, this.zero); this.root.add(im); return im; }
  reset(s) {
    this.herd.length = this.drops.length = this.booms.length = 0; this.mouse = this.power = null; this.dom = this.domT = this.boomN = this.boomT = 0; this.dropT = 12; this.mouseT = 0; this.warned = 0; this.chatT = 9; this.slamT = this.slamN = this.chargeN = 0; this.alarm = 0; this.quiet = 0; this.level = 0; this.diet = [...(s.diet || [])]; this.pouch = [...(s.pouch || [])]; this.stance = STANCE[s.stance] ? s.stance : 'follow'; this.weak = { ...s.weak }; this.plan = s.plan || null; this.offers = null; this.stats = { dares: s.dares || 0, mice: s.mice || 0, dom: s.dom || 0 };
    for (let i = 0; i < (s.herd || 0); i++) this.join(-Math.cos(this.G.a) * this.G.S * 1.3, -Math.sin(this.G.a) * this.G.S * 1.3); $('pops').replaceChildren(); this.drawHerd(); this.tools();
  }
  save() { return { herd: this.herd.length, stance: this.stance, pouch: this.pouch, weak: this.weak, diet: this.diet, plan: this.plan, ...this.stats }; }
  // temporary strength, laid over whatever the evolved body can do
  buff(ST) { if (this.power) ST.growth *= .7; if (this.stance === 'follow') ST.limit *= 1 + .04 * this.herd.length; const p = this.power?.k; if (p === 'rampage') { ST.limit *= 1.45; ST.speed *= 1.3; ST.reach *= 2.4; ST.stomp *= 1.5; } if (p === 'pop') ST.reach *= 1.8; if (p === 'chilli') ST.reach *= 2; return ST; }
  get invincible() { return !!this.power; }
  start(k) { const P = POWER[k]; this.power = { k, t: P.t, d: P.t, n: 0 }; this.A.restat(); this.A.snd.power(); if (k === 'chilli') this.G.orders.length = 0; }
  use(i = 0) { const k = this.pouch[i]; if (!k || this.power || this.G.mode !== 'play') { if (!this.G.bot) this.A.snd.no(); return; } this.pouch.splice(i, 1); this.A.el.gulp(); this.start(SNACK[k].power); this.tools(); }
  order(k) { const K = Object.keys(STANCE); this.stance = k || K[(K.indexOf(this.stance) + 1) % K.length]; for (const c of this.herd) { c.tgt = null; c.think = 0; } this.A.restat(); this.tools(); if (!this.G.bot) { this.A.snd.trumpet(.5); this.callout(STANCE[this.stance][0], STANCE[this.stance][1]); } }

  // ---------- diet: a mixed one grows you faster than hoovering up one thing
  get variety() { return .5 + .09 * Math.max(1, new Set(this.diet).size); }
  isNew(id) { return !this.diet.includes(id); }
  // ---------- alarm: noise in town pays more and hurts more
  get heat() { return Math.floor(this.alarm); }
  noise(n) { this.alarm = Math.min(4.6, this.alarm + n); this.quiet = 0; }
  loud(e) { return e.rec.place !== undefined || LOUD.has(e.id); }
  // ---------- landmarks: anything heavy that lands on one lets you take it sooner
  weakable(id) { return id === 'barn' || id === 'townhall' || id === 'megatower'; }
  volatile(e) { return !!(BLAST[e.ty.id] || FUEL[e.ty.id]) && !e.mark; }
  soften(e) { return 1 + .1 * (this.weak[e.rid] || 0); }
  weaken(e) { const n = this.weak[e.rid] || 0; if (e.st || n >= 5 || this.time < (e.softT || 0)) return; e.softT = this.time + 1; this.weak[e.rid] = n + 1; e.sh = 1; this.text(`Weakened ${n + 1} of 5`, e.lx, e.lz, e.h * .8, 'hot'); this.A.snd.stomp(.9); this.planHit('weaken', 1); }

  // ---------- words that pop out of the world
  text(t, x, z, y, cls = '') { if (this.G.bot) return; const B = $('pops'), A = this.A; if (B.children.length > 5) B.firstChild.remove(); A.at3(x, z, y, this.v).project(A.cam); if (this.v.z > 1) return; const d = document.createElement('span'); d.textContent = t; d.className = cls; const W = innerWidth, pad = 18 + t.length * (cls === 'hot' || cls === 'fizz' ? 11 : 5.5); d.style.left = cl((this.v.x * .5 + .5) * W, Math.min(pad, W / 2), Math.max(W - pad, W / 2)) + 'px'; d.style.top = cl(50 - this.v.y * 50, 24, 78) + '%'; d.onanimationend = () => d.remove(); B.append(d); }
  callout(t, sub = '') { if (this.G.bot) return; const c = $('shout'); c.children[0].textContent = t; c.children[1].textContent = sub; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; }
  confetti(x, z, y, s, n = 40) { for (let i = 0; i < n; i++) { this.tiny.setHSL(rnd(), .9, .55); const a = rnd() * TAU, v = rr(.6, 2.6) * s; this.A.puff(x, y, z, Math.cos(a) * v, rr(1.5, 5) * s, Math.sin(a) * v, s * rr(.05, .11), rr(.8, 1.7), this.tiny, -1.2, 0, 5 * s); } }
  reward(ep) { const G = this.G, n = Math.round(ep * (1 + Math.log2(Math.max(1, G.S)) * .35)); G.ep += n; return n; }

  // ---------- things the main loop reports
  crushed(e, lit) { // something was just flattened or knocked over; lit: by an explosion, a falling tower or a throw
    if (this.slamT > 0) this.slamN++; if (this.G.charge > 0 && !this.power) this.planHit('charge', ++this.chargeN, true); if (this.loud(e)) this.noise(.05 + .07 * cl(e.s / this.G.S)); const r = BLAST[e.ty.id] || lit && FUEL[e.ty.id]; if (r && !e.mark) this.booms.push({ x: this.G.odo.x + e.lx, z: this.G.odo.z + e.lz, y: e.y, s: e.s, r: e.s * r, k: e.s * (OOMPH[e.ty.id] || 1), t: rr(.15, .4), sp: e.sp, gay: e.ty.id === 'fireworks', cosmic: e.sp });
  }
  eaten(e) { this.planHit('eat:' + e.id, 1); if (this.isNew(e.id)) this.planHit('new', 1); this.diet.push(e.id); if (this.diet.length > DIET) this.diet.shift(); if (e.mark && this.weak[e.rid]) { this.A.say('Clever takedown', this.reward(20 * this.weak[e.rid])); this.planHit('early', 1); } if (e.mark) { this.alarm = 0; this.mouseT = Math.max(this.mouseT, 30); this.dropT = Math.min(this.dropT, 6); } }
  strike(q, thrown) { this.planHit(thrown ? 'throw' : 'roll', 1); }
  slammed() { this.slamT = .5; this.slamN = 0; }
  // Tall things fall over. Aim them at a neighbour when there is one close to the way they were pushed.
  topple(e, dir, from) {
    const A = this.A, G = this.G, H = e.h; let best = null, bs = 1.0; for (const q of G.ents) { if (q === e || q.st || q.pop < .5 || q.y > H || q.sp !== e.sp || q.s < e.s * .3 || q.s > e.s * 1.4 || q.mark) continue; const dx = q.lx - e.lx, dz = q.lz - e.lz, d = Math.hypot(dx, dz); if (d - q.rad > H * .9) continue; const s = Math.abs(turn(dir, Math.atan2(dz, dx))) + d / H * .35 - (q.h > q.rad * 1.7 ? .3 : 0); if (s < bs) { bs = s; best = Math.atan2(dz, dx); } } if (best !== null) dir = best;
    e.st = 4; e.t = 0; e.fa = dir; e.th = .04; e.tw = from ? 1 : .6; e.hit = []; const c = Math.cos(dir), n = Math.sin(dir); for (const q of G.ents) { if (q === e || q.st || q.pop < .5 || q.ty.id === 'cloud' || q.sp !== e.sp || q.y > H) continue; const dx = q.lx - e.lx, dz = q.lz - e.lz, al = dx * c + dz * n; if (al > 0 && al - q.rad < H * .97 && Math.abs(dz * c - dx * n) < q.rad * .8 + e.rad * .6) e.hit.push([Math.max(0, al - q.rad), q]); }
    this.domT = 1.7; this.dom++; if (this.dom > 2) A.snd.clack(this.dom); A.snd.creak(e.s / G.S);
  }
  // returns true once it has hit the ground
  falling(e, dt) {
    const G = this.G, A = this.A; e.tw += Math.sin(e.th) * 15 * dt; e.th += e.tw * dt; const reach = e.h * Math.sin(Math.min(e.th, Math.PI / 2)); for (const h of e.hit) if (h[1] && reach >= h[0]) { const q = h[1]; h[1] = null; if (q.st) continue; if (q.mark) { if (e.s > q.s * .22) this.weaken(q); } else if (q.s <= e.s * 1.4) A.smash(q, 99, e.fa + rr(-.12, .12), e); else { q.sh = .7; A.smash(q, .35); } }
    if (e.th < Math.PI / 2) return false; const c = Math.cos(e.fa), n = Math.sin(e.fa), H = e.h; for (let i = 0; i < 14; i++) { const u = i / 13 * H, s = i % 2 ? 1 : -1; A.puff(e.lx + c * u, .1 * e.s, e.lz + n * u, -n * s * e.s * .7, e.s * rr(.1, .5), c * s * e.s * .7, e.s * rr(.12, .24), rr(.7, 1.4), A.dust, .5); } A.shift(e, c * H * .45, n * H * .45); A.localise(e); G.shake = Math.max(G.shake, Math.min(.5, .22 * e.s / G.S)); A.snd.stomp(Math.min(1.2, .4 + .3 * e.s / G.S)); return true;
  }
  blast(b) {
    const G = this.G, A = this.A, S = G.B, x = b.x - G.odo.x, z = b.z - G.odo.z, r = b.r; this.boomN++; this.boomT = 1.1; A.snd.boom(cl(b.r / S * .35, .3, 1.3)); G.shake = Math.max(G.shake, cl(.28 * r / S, .1, .7)); A.ring(x, z, r * 1.25, 1.6); this.planHit('boom', 1); this.noise(.15); if (!b.sp) A.print(x, z, r * .8);
    for (let i = 0; i < 16; i++) { const a = rnd() * TAU, v = r * rr(.5, 2.2); if (b.gay) this.tiny.setHSL(rnd(), 1, .55); else this.tiny.set(b.cosmic ? pickOne(['#7ab8ff', '#ff9ae0', '#fff1c0']) : pickOne(['#ff8a30', '#ffc040', '#ff5020'])); A.puff(x, b.y + b.s * .3, z, Math.cos(a) * v, r * rr(.3, b.gay ? 3.2 : 1.6), Math.sin(a) * v, r * rr(.12, b.gay ? .16 : .34), rr(.35, b.gay ? 1.3 : .8), this.tiny, -1, 1.2, b.gay ? r * 1.6 : 0); } this.tiny.set('#1c1815'); if (!b.sp && !b.gay) for (let i = 0; i < 6; i++) A.puff(x + rr(-.3, .3) * r, b.s * .5, z + rr(-.3, .3) * r, 0, r * rr(.5, 1), 0, r * rr(.2, .35), rr(1.2, 2.2), this.tiny, .55, 1.8);
    for (const q of G.ents) { if (q.st || q.pop < .5 || q.ty.id === 'cloud' || !!q.sp !== !!b.sp) continue; const dx = q.lx - x, dz = q.lz - z, d = Math.hypot(dx, dz); if (d > r + q.rad * .6 || q.y > r) continue; if (q.mark) { if (b.k > q.s * .15) this.weaken(q); continue; } if (q.s <= b.k * 1.3) A.smash(q, 99, Math.atan2(dz, dx), 1); else if (A.loose(q)) { const M = A.wake(q), v = S * 2.4 * Math.min(1, b.k / q.s) / (d || 1); M.vx += dx * v; M.vz += dz * v; M.vy = Math.max(M.vy, S * 2.4 * Math.min(1, b.k / q.s)); } else { q.sh = .6; A.smash(q, .5); } }
    const m = this.mouse; if (m && m.st !== 'flat' && Math.hypot(m.x - b.x, m.z - b.z) < r + m.s * .4) this.hitMouse(1);
  }

  // ---------- plans: no clock, one at a time, and you choose which
  offer() {
    const G = this.G, S = G.S, A = this.A, n = {}, L = A.LABEL, live = G.ents.filter(e => !e.st && !(e.sp && G.planet)); for (const e of live) if (!e.mark && A.canEat(e) && e.s > S * .12 && e.ty.id !== 'cloud') n[e.id] = (n[e.id] || 0) + 1;
    const kinds = Object.keys(n).filter(k => n[k] >= 3).sort(() => rnd() - .5).slice(0, 2), out = kinds.map(k => ({ on: 'eat:' + k, n: Math.min(8, Math.max(3, n[k] * .5 | 0)), text: `Hunt ${Math.min(8, Math.max(3, n[k] * .5 | 0))}: ${L[k].toLowerCase()}`, how: 'Follow the pale dots on the map.' }));
    out.push({ on: 'new', n: 9, text: 'Taste 9 things you have not eaten lately', how: 'Only your last ten bites count as lately.' }, { on: 'throw', n: 3, text: 'Hit 3 things by throwing', how: 'Grab with G, aim, and throw with G.' }, { on: 'slam', n: 7, text: 'Flatten 7 things with one mega stomp', how: 'Find a crowded spot first.' });
    if (live.some(e => e.mark && this.weakable(e.id) && !A.canEat(e))) out.push({ on: 'weaken', n: 2, text: 'Weaken a landmark twice', how: 'Topple, throw or blow up something heavy against it.' }); if (live.filter(e => e.h > e.rad * 1.7 && A.canEat(e) && !e.sp && !e.ai && e.s > S * .35).length > 3) out.push({ on: 'domino', n: 3, text: 'Topple 3 things in one run', how: 'Tall things fall away from you. Line them up.' }); if (live.some(e => e.ty.id === 'barrel')) out.push({ on: 'boom', n: 4, text: 'Cause 4 explosions', how: 'Fuel barrels set off anything with an engine.' }); if (live.some(e => A.shovable(e) && A.loose(e) === 1)) out.push({ on: 'roll', n: 3, text: 'Roll something over 3 things', how: 'Push a bale or boulder that is too big to eat.' });
    const pick = []; while (pick.length < 3 && out.length) { const o = out.splice(rnd() * out.length | 0, 1)[0]; if (!pick.some(q => q.on === o.on) && o.on !== this.lastPlan) pick.push(o); } const pay = ['ep', this.herd.length < HERD_MAX ? 'calf' : 'peanut', pickOne(['peanut', 'chilli', 'pop'])].sort(() => rnd() - .5); this.offers = pick.map((o, i) => ({ ...o, at: 0, pay: pay[i] })); return this.offers;
  }
  payName(k) { return k === 'ep' ? 'Evo points' : k === 'calf' ? 'A calf for the herd' : SNACK[k].name; }
  choose(i) { const o = this.offers?.[i]; if (!o) return; this.plan = o; this.lastPlan = o.on; this.offers = null; }
  planHit(on, n, set) { const d = this.plan; if (!d || d.on !== on) return; d.at = set ? Math.max(d.at, n) : d.at + n; if (d.at < d.n) return; const S = this.G.B; this.plan = null; this.stats.dares++; if (d.pay === 'calf') this.join(S, S); else if (d.pay !== 'ep' && this.pouch.length < 3) { this.pouch.push(d.pay); this.tools(); } const ep = this.reward(d.pay === 'ep' ? 70 : 15); this.A.say('Plan', ep); this.A.snd.cheer(24); this.callout('Plan complete', this.payName(d.pay)); }

  // ---------- the herd
  join(dx, dz) { if (this.herd.length >= HERD_MAX) return; this.herd.push({ x: this.G.odo.x + dx, z: this.G.odo.z + dz, a: this.G.a, v: 0, hop: 0, tgt: null, think: rnd() * .4, wait: 0, bob: rnd() * 6, i: this.herd.length }); this.A.restat(); this.tools(); }
  free(x, z, r, h, self) { // push a round body clear of everything solid; false if it will not fit
    for (let k = 0; k < 4; k++) { let g = 0, hit = null; const c = [[x, z, x, z, r, 0, h]]; for (const e of this.near) { if (e === self || e.st || Math.hypot(e.lx - x, e.lz - z) > e.rad + r) continue; const q = contact(c, e.hulls, e.pose, this.K ??= {}); if (q.gap < g) { g = q.gap; hit = [q.nx, q.nz]; } } if (!hit) return [x, z]; x += hit[0] * (1e-3 * r - g); z += hit[1] * (1e-3 * r - g); } return null;
  }
  offPlayer(x, z, r) { for (const c of this.A.caps(0, 0, this.G.a, this.G.B)) { const dx = c[2] - c[0], dz = c[3] - c[1], u = cl(((x - c[0]) * dx + (z - c[1]) * dz) / (dx * dx + dz * dz || 1)), px = c[0] + dx * u, pz = c[1] + dz * u, d = Math.hypot(x - px, z - pz) || 1e-6, m = c[4] + r; if (d < m) { x = px + (x - px) / d * m; z = pz + (z - pz) / d * m; } } return [x, z]; }
  touching(x, z, r) { const [a, b] = this.offPlayer(x, z, r); return Math.hypot(a - x, b - z) > 1e-9; }
  calves(dt) {
    const G = this.G, A = this.A, S = G.B, r = .15 * S, taken = new Set(this.herd.map(c => c.tgt)); const boss = G.target && !G.target.st ? G.target : null;
    for (const c of this.herd) {
      let x = c.x - G.odo.x, z = c.z - G.odo.z; const d0 = Math.hypot(x, z); if (d0 > 13 * S) { const a = G.a + Math.PI + rr(-.6, .6); x = Math.cos(a) * 2.4 * S; z = Math.sin(a) * 2.4 * S; c.tgt = null; }
      c.wait -= dt; if (c.tgt && (c.tgt.st || d0 > 9.5 * S)) c.tgt = null;
      if ((c.think -= dt) < 0) { c.think = .45; if (!c.tgt && !c.hold) { if (this.stance === 'follow' && boss && A.canEat(boss)) c.tgt = boss; else if (this.stance === 'forage' && d0 < 8 * S) { let bs = 1e9; for (const e of this.near) { if (e.st || e.mark || e.pop < .5 || e.s > S * .72 || e.s < S * .06 || e.y > S * .4 || e.m || taken.has(e) || e === G.held || e.sp && G.planet) continue; const d = Math.hypot(e.lx - x, e.lz - z) - e.rad; const w = d + e.ld * .25 + (this.isNew(e.id) ? 0 : 2.5 * S); if (d < 5 * S && w < bs) { bs = w; c.tgt = e; } } if (c.tgt) taken.add(c.tgt); } } }
      let tx, tz, stop = .25 * S; const h = c.hold; if (h) { tx = h.lx; tz = h.lz; stop = h.rad * .6 + .2 * S; if (h.st === 9 || h.st === 2 || (c.held += dt) > 1.6) c.hold = null; } else if (c.tgt) { tx = c.tgt.lx; tz = c.tgt.lz; stop = 0; } else { const g = this.stance === 'guard', a = g ? G.t * .25 + c.i * TAU / this.herd.length : G.a + Math.PI + (c.i % 2 ? 1 : -1) * (.35 + .33 * (c.i >> 1)), q = g ? 1.05 * S : (1.25 + .22 * (c.i % 3)) * S; tx = Math.cos(a) * q; tz = Math.sin(a) * q; }
      const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1e-6, near = c.tgt ? contact([[x, z, x, z, r * 1.7, 0, S]], c.tgt.hulls, c.tgt.pose, this.K ??= {}).gap < 0 : false;
      if (c.hop > 0) { c.hop -= dt * 2.6; if (c.hop < .3 && !c.done) { c.done = 1; const e = c.tgt; if (e && !e.st) { e.by = c; A.smash(e, 1, Math.atan2(e.lz - z, e.lx - x)); A.snd.stomp(.2); if (e.st) { c.hold = e; c.held = 0; c.tgt = null; } } } } else if (near) { c.hop = 1; c.done = 0; }
      const want = near || c.hop > 0 || d < stop ? 0 : Math.min(S * 5 + G.v, d * 3.6 + S * .5); c.v += (want - c.v) * Math.min(1, dt * 8); if (d > stop * .5) c.a += turn(c.a, Math.atan2(dz, dx)) * Math.min(1, dt * 9); x += Math.cos(c.a) * c.v * dt; z += Math.sin(c.a) * c.v * dt;
      for (const o of this.herd) if (o !== c) { const ox = o.x - G.odo.x, oz = o.z - G.odo.z, m = Math.hypot(x - ox, z - oz) || 1e-6; if (m < r * 2) { x += (x - ox) / m * (r * 2 - m) * .5; z += (z - oz) / m * (r * 2 - m) * .5; } }
      [x, z] = this.offPlayer(x, z, r); const p = this.free(x, z, r, .4 * S, c.tgt && c.tgt.s < S * .3 ? c.tgt : null); if (p) { [x, z] = p;} else { let q = null; for (let k = 1; k < 26 && !q; k++) for (let j = 0; j < 10 && !q; j++) { const a = j * .628 + k, X = x + Math.cos(a) * k * r, Z = z + Math.sin(a) * k * r; if (!this.touching(X, Z, r)) q = this.free(X, Z, r, .4 * S, null); } if (q) [x, z] = q; else { x = -Math.cos(G.a) * S; z = -Math.sin(G.a) * S; } } c.x = x + G.odo.x; c.z = z + G.odo.z; c.bob += dt * (3 + c.v / S * 5);
    }
  }
  // a guarding calf takes the shot instead of you, then needs a while to recover
  block() { if (this.stance !== 'guard') return false; const c = this.herd.find(c => !(c.sore > this.time)); if (!c) return false; c.sore = this.time + 7; c.hop = .29; c.done = 1; this.A.snd.stomp(.3); this.text('Blocked', c.x - this.G.odo.x, c.z - this.G.odo.z, this.G.B * .6); return true; }
  put(im, i, x, z, y, a, s, sy = 1, tilt = 0, roll = 0) { const A = this.A; A.at3(x, z, y, this.v); this.q.setFromAxisAngle(UP, -a); if (tilt || roll) this.q.multiply(this.q2.setFromEuler(new T.Euler(roll, 0, tilt))); if (this.G.planet) { const d = Math.hypot(x, z); if (d > 1e-6) this.q.premultiply(this.q2.setFromAxisAngle(this.s.set(z / d, 0, -x / d), d / A.R)); } im.setMatrixAt(i, this.m.compose(this.v, this.q, this.s.set(s / Math.sqrt(sy), s * sy, s / Math.sqrt(sy)))); im.instanceMatrix.needsUpdate = true; }
  mouth(c, o) { const S = this.G.B, x = c.x - this.G.odo.x + Math.cos(c.a) * .28 * S, z = c.z - this.G.odo.z + Math.sin(c.a) * .28 * S; return this.A.at3(x, z, .2 * S, o); }
  drawHerd() {
    const G = this.G, S = G.B, im = this.sets.calf; let i = 0; for (const c of this.herd) { const hop = c.hop > 0 ? Math.sin(cl(1 - c.hop) * Math.PI) : 0, run = cl(c.v / S), x = c.x - G.odo.x, z = c.z - G.odo.z, wet = G.planet && !G.stale ? Math.min(.14 * S, this.A.depthAt(x, z)) : 0; this.put(im, i++, x, z, hop * .32 * S + Math.abs(Math.sin(c.bob)) * .05 * S * run - wet, c.a, .5 * S, 1 + .12 * hop - (c.hop > 0 && c.hop < .25 ? .25 : 0), Math.sin(c.bob * 2) * .08 * run + hop * .3, Math.sin(c.bob) * .1 * run); }
    this.calfN = i;
  }

  // ---------- snacks from the sky
  dropAt(kind, near) { const G = this.G, S = G.B, A = this.A; for (let k = 0; k < 24; k++) { const a = near ? G.a + rr(-1.9, 1.9) : rnd() * TAU, d = Math.min((near ? rr(5, 7) : rr(9, 17)) * S, G.planet ? A.R * .7 : 1e9), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!A.sails() && A.depthAt(x, z) > A.wadeMax() * .6) continue; const c = [[x, z, x, z, .55 * S, 0, S]]; let ok = true; for (const e of G.ents) if (!e.st && Math.hypot(e.lx - x, e.lz - z) < e.rad + .6 * S && !(e.sp && G.planet) && e.s > S * .2 && contact(c, e.hulls, e.pose, this.K ??= {}).gap < 0) { ok = false; break; } if (!ok) continue; this.drops.push({ kind, x: G.odo.x + x, z: G.odo.z + z, y: 0, vy: 0, t: 0 }); return true; } return false; }
  snacks(dt) {
    const G = this.G, S = G.B, A = this.A; if (!this.drops.length && (this.dropT -= dt) < 0) { this.dropT = rr(45, 70); if (!G.planet || S < 330) { const first = !this.herd.length && !this.fed, u = rnd(), kind = first || u < .3 && this.herd.length < HERD_MAX ? 'calf' : u < .55 ? 'peanut' : u < .78 ? 'chilli' : 'pop'; if (!this.dropAt(kind, first)) this.dropT = 3; } }
    let nb = 0; const used = { calf: this.calfN || 0, peanut: 0, chilli: 0, pop: 0 };
    for (const d of this.drops) { d.t += dt; if (d.y > 0) { d.vy += 14 * S * dt; d.y -= d.vy * dt; if (d.y <= 0) { d.y = 0; A.ring(d.x - G.odo.x, d.z - G.odo.z, S, .8); A.snd.stomp(.25); } } const x = d.x - G.odo.x, z = d.z - G.odo.z, l = Math.hypot(x, z); if (l < .5 * S || this.touching(x, z, .42 * S)) { if (d.kind === 'calf' || this.pouch.length < 3) { d.got = 1; this.take(d, x, z); continue; } if (!d.full) { d.full = 1; this.text('Your pouch is full', x, z, S); } } if (d.t > 150 || l > 45 * S) { d.got = 1; continue; } const sc = Math.min(1, d.t * 4) * (d.t > 144 ? .6 + .4 * Math.sin(d.t * 14) : 1), bob = d.y + (.06 + .05 * Math.abs(Math.sin(d.t * 3.2))) * S; this.put(this.sets[d.kind], used[d.kind]++, x, z, bob, d.kind === 'calf' ? Math.atan2(-z, -x) + Math.sin(d.t * 5) * .15 : d.t * 1.7, S * .55 * sc, 1 + .06 * Math.sin(d.t * 6.4)); if (nb < 4) { this.put(this.beams, nb, x, z, 0, 0, 1); this.m.compose(this.v, this.q, this.s.set(S * .3, S * 4, S * .3)); this.beams.setMatrixAt(nb, this.m); this.beams.setColorAt(nb++, this.tiny.set(SNACK[d.kind].beam)); this.beams.instanceColor.needsUpdate = true; } if (!d.told && l < 6 * S && d.y <= 0) { d.told = 1; this.text(SNACK[d.kind].name, x, z, S * 1.1); } }
    this.drops = this.drops.filter(d => !d.got); for (const k in used) { const im = this.sets[k]; for (let i = used[k]; i < im.count; i++) im.setMatrixAt(i, this.zero); im.instanceMatrix.needsUpdate = true; } for (let i = nb; i < 4; i++) this.beams.setMatrixAt(i, this.zero); this.beams.instanceMatrix.needsUpdate = true;
  }
  take(d, x, z) { const K = SNACK[d.kind], A = this.A, S = this.G.B; this.fed = 1; this.confetti(x, z, S * .4, S * .6, 12); A.snd.pop(); if (d.kind === 'calf') { this.join(x, z); if (!this.G.bot && this.herd.length === 1) A.card('You found a lost calf', 'Press H to give the herd its orders.'); else this.callout('A calf joins the herd'); } else { this.pouch.push(d.kind); this.tools(); this.text(`${K.name} saved`, x, z, S); } }

  // ---------- the mouse
  spawnMouse() { const G = this.G, S = G.B; let a = G.a; const d = Math.min(7 * S, 900); this.mouse = { x: G.odo.x + Math.cos(a) * d, z: G.odo.z + Math.sin(a) * d, y: 11 * S, vy: 0, s: S * 1.5, a: a + Math.PI, st: 'fall', t: 0, hp: 3, sq: 0, side: rnd() < .5 ? 1 : -1, age: 0, safe: 0, bob: 0 }; this.A.snd.squeak(.6); this.A.card('A GIANT MOUSE', 'It runs in straight lines. Let it hit a wall, or step aside, then stomp it.'); }
  hitMouse(n) { const m = this.mouse, G = this.G, A = this.A; if (!m || m.safe > 0 || m.st === 'flat' || m.st === 'fall') return; m.hp -= n; m.sq = 1; m.safe = 1; const x = m.x - G.odo.x, z = m.z - G.odo.z; A.snd.squeak(1.5); G.shake = Math.max(G.shake, .5); this.confetti(x, z, m.s * .5, m.s * .5, 18); if (m.hp <= 0) { m.st = 'flat'; m.t = 0; } else { m.st = 'hop'; m.t = 0; const d = Math.hypot(x, z) || 1; m.dx = x / d; m.dz = z / d; } }
  vermin(dt) {
    const G = this.G, A = this.A, S = G.B, im = this.sets.mouse; let m = this.mouse, nd = 0, ns = 0; this.mouseT -= dt; const th = MICE[this.stats.mice]; if (!m && th && S > th && this.mouseT < 0 && !(G.planet && S > 200) && !this.heat && !this.power) { if (!this.warned) { this.warned = 1; this.mouseT = 20; this.callout('Something is sniffing your trail', 'A giant mouse is close. Pick your ground.'); } else { this.warned = 0; this.spawnMouse(); m = this.mouse; } }
    if (m) {
      m.age += dt; m.t += dt; m.safe -= dt; m.sq = Math.max(0, m.sq - dt * 2); m.s += (S * 1.5 - m.s) * Math.min(1, dt); m.bob += dt * 10; let x = m.x - G.odo.x, z = m.z - G.odo.z, mv = 0, dir = m.a, tilt = 0, sy = 1 - .35 * Math.sin(m.sq * Math.PI); const d = Math.hypot(x, z), to = Math.atan2(-z, -x), R0 = m.s * .27, x0 = x, z0 = z;
      if (m.st === 'fall') { m.vy += 16 * S * dt; m.y -= m.vy * dt; if (m.y <= 0) { m.y = 0; m.st = 'stalk'; m.t = 0; G.shake = Math.max(G.shake, .7); A.ring(x, z, m.s * 2, 1.6); A.snd.stomp(1.2); this.trample(x, z, m.s * .8, m); } }
      else if (m.st === 'stalk') { const a = Math.atan2(z, x) + m.side * .5, q = Math.min(4.2 * S, 700); dir = Math.atan2(Math.sin(a) * q - z, Math.cos(a) * q - x); mv = S * (d > 8 * S ? 5 : 2.4); if (m.t > 2.8 + (m.hp - 1) * .5 && d < 9 * S) { m.st = 'aim'; m.t = 0; A.snd.squeak(.9); } }
      else if (m.st === 'aim') { if (m.t < .7) m.a += turn(m.a, to) * Math.min(1, dt * 10); dir = m.a; tilt = -.12; sy *= .85 + .04 * Math.sin(m.t * 60); const L = 8.5 * S; for (; nd < 14; nd++) { const u = (nd + 1) / 14 * L, k = cl(m.t * 14 / .55 - nd); this.put(this.dots, nd, x + Math.cos(m.a) * u, z + Math.sin(m.a) * u, .06 * S, 0, .3 * S * k + 1e-4); } if (m.t > 1.45) { m.st = 'dash'; m.t = 0; m.hitYou = 0; A.snd.squeak(1.2); } }
      else if (m.st === 'dash') { mv = 11.5 * S; tilt = .1; if (rnd() < dt * 50) A.puff(x, .1 * S, z, 0, .4 * S, 0, .35 * S, .8, A.dust, .5); if (m.t > .78) { m.st = 'dizzy'; m.t = 0; } }
      else if (m.st === 'dizzy') { tilt = Math.sin(m.t * 7) * .12; for (; ns < 6; ns++) { const a = m.t * 4 + ns * TAU / 6; this.put(this.stars, ns, x + Math.cos(a) * m.s * .3, z + Math.sin(a) * m.s * .3, m.s * .78, a, .06 * m.s); } if (!m.told && !G.bot) { m.told = 1; this.callout('It is dizzy', 'Stomp it now'); } if (m.t > 3.2) { m.st = 'stalk'; m.t = 0; m.side *= -1; } }
      else if (m.st === 'hop') { x += m.dx * dt * 7 * S; z += m.dz * dt * 7 * S; m.y = Math.sin(cl(m.t / .55) * Math.PI) * S * 1.3; if (m.t > .55) { m.y = 0; m.st = 'stalk'; m.t = 0; } }
      else if (m.st === 'flat') { sy = .12; if (m.t > .9) { const k = cl((m.t - .9) / .5); m.k = 1 - .9 * k; A.el.tip(this.v); x += (this.v.x - x) * k * k; z += (this.v.z - z) * k * k; m.y = this.v.y * k * k; G.reachT = .2; if (k >= 1) { this.mouse = null; this.stats.mice++; this.mouseT = 60; G.S *= 1.12; G.eaten++; const ep = this.reward(90); A.say('Giant mouse', ep); A.el.gulp(); A.snd.gulp(20); A.snd.cheer(60); A.card('Mouse: eaten', `Fear conquered. +${ep.toLocaleString('en-US')} evo points.`); this.confetti(0, 0, S, S, 40); if (this.herd.length < HERD_MAX) this.join(S, S); im.setMatrixAt(0, this.zero); im.instanceMatrix.needsUpdate = true; m = null; } } }
      if (m) {
        if (mv) { if (m.st !== 'dash') m.a += turn(m.a, dir) * Math.min(1, dt * 6); const n = Math.max(1, Math.ceil(mv * dt / (R0 * .5))); for (let i = 0; i < n && m.st !== 'x'; i++) { x += Math.cos(m.a) * mv * dt / n; z += Math.sin(m.a) * mv * dt / n; if (this.trample(x, z, R0 * (m.st === 'dash' ? 1.25 : 1), m)) { if (m.st === 'dash') { m.st = 'dizzy'; m.t = -.8; G.shake = Math.max(G.shake, .5); A.snd.stomp(1); } break; } if (m.st === 'dash' && this.touching(x, z, R0)) { if (!m.hitYou) { m.hitYou = 1; A.hurt({ big: 1 }); } m.st = 'stalk'; m.t = -2; break; } } }
        if (m.st !== 'flat') { const p = this.free(x, z, R0, m.s * .6, null); if (p) [x, z] = p; if (m.y < S * .8) [x, z] = this.offPlayer(x, z, R0); } if (!Number.isFinite(x + z)) { x = x0; z = z0; }
        m.x = x + G.odo.x; m.z = z + G.odo.z; this.put(im, 0, x, z, m.y + (mv ? Math.abs(Math.sin(m.bob)) * .06 * S : 0), m.a, m.s * (m.k || 1), sy, tilt); if (m.age > 110 || d > 45 * S && m.st !== 'fall') { this.mouse = null; this.mouseT = 40; im.setMatrixAt(0, this.zero); im.instanceMatrix.needsUpdate = true; if (!G.bot) this.callout('The mouse got bored'); }
        // stand over a dizzy mouse and the foot comes down by itself
        else if (m.st === 'dizzy' && !A.el.act && this.inFront(x, z, R0)) A.el.play('stomp', .45);
      }
    }
    nd = this.preview(nd); for (let i = nd; i < 14; i++) this.dots.setMatrixAt(i, this.zero); for (let i = ns; i < 6; i++) this.stars.setMatrixAt(i, this.zero); this.dots.instanceMatrix.needsUpdate = this.stars.instanceMatrix.needsUpdate = true;
  }
  inFront(x, z, r) { const S = this.G.B, d = Math.hypot(x, z); return d - r < S * 1.15 && Math.abs(turn(this.G.a, Math.atan2(z, x))) < .8; }
  stomped(cx, cz, r, big) { const m = this.mouse; if (!m) return; const d = Math.hypot(m.x - this.G.odo.x - cx, m.z - this.G.odo.z - cz) - m.s * .27; if (d < r && (big || m.st === 'dizzy')) this.hitMouse(1); }
  trample(x, z, r, m) { const c = [[x, z, x, z, r, 0, m.s * .6]]; for (const e of this.near) { if (e.st || Math.hypot(e.lx - x, e.lz - z) > e.rad + r) continue; if (contact(c, e.hulls, e.pose, this.K ??= {}).gap >= 0) continue; if (e.s < m.s * .95 && !e.mark) this.A.smash(e, 99, m.a, 1); else if (m.st === 'dash') return true; } return false; }

  // ---------- every frame of play
  step(dt) {
    const G = this.G, A = this.A, S = G.B; this.time += dt; this.near = G.ents.filter(e => !e.st && e.pop >= .5 && e.ld < e.rad + 14 * S && !(e.sp && G.planet) && e.ty.id !== 'cloud' && e.y < S * 1.5 && e.s > S * .1 && e.id !== 'puff' && e.id !== 'front'); for (const e of this.near) A.localise(e); // the player has moved since these were last placed
    this.quiet += dt; if (this.quiet > 6) this.alarm = Math.max(0, this.alarm - dt * .13); if (this.heat !== this.level) { if (this.heat > this.level && this.level === 0) this.callout('Alarm raised', 'Food pays more while it lasts. Slip away and it fades.'); this.level = this.heat; }
    if (this.power) { const p = this.power; p.t -= dt; A.el.u.uGlow.value = Math.max(A.el.u.uGlow.value, .1 + .06 * Math.sin(G.t * 11)); const c = Math.cos(G.a), n = Math.sin(G.a);
      if (p.k === 'chilli') { // burning hooves leave a trail of fire
        G.charge = Math.max(G.charge, .08); if ((p.n -= dt) < 0) { p.n = .4; A.snd.whoosh(); A.strike(-c * S * .9, -n * S * .9, S * .8, S, 1, false); }
        for (let i = 0; i < 4; i++) { const f = i < 2 ? .3 : -.3, w = i % 2 ? .17 : -.17; this.tiny.set(pickOne(['#ffb030', '#ff7a20', '#ff4a18'])); A.puff(c * f * S - n * w * S, S * .06, n * f * S + c * w * S, rr(-.25, .25) * S, S * rr(.4, 1.1), rr(-.25, .25) * S, S * rr(.07, .15), rr(.35, .8), this.tiny, -.6, 1.4); } }
      if (p.k === 'pop' && (p.n -= dt) < 0) { // a ring of bubbles that knocks everything flat
        p.n = .95; A.snd.fizz(); G.shake = Math.max(G.shake, .3); A.ring(0, 0, S * 3, 1.3); for (let i = 0; i < 28; i++) { const q = i / 28 * TAU; this.tiny.set(i % 3 ? '#8fd8ff' : '#ffffff'); A.puff(Math.cos(q) * S * .6, S * rr(.1, .6), Math.sin(q) * S * .6, Math.cos(q) * S * 5, S * rr(.4, 1.6), Math.sin(q) * S * 5, S * rr(.05, .12), rr(.5, .9), this.tiny, -.7, .8); }
        A.strike(0, 0, S * 2.5, S * 2, 2, true); this.stomped(0, 0, S * 2.5, true); A.fling(S * 3, .7); }
      if (p.t <= 0) { this.power = null; G.charge = 0; A.restat(); A.snd.gulp(0); } }
    for (let i = 0, n = 0; i < this.booms.length && n < 3; i++) { const b = this.booms[i]; if ((b.t -= dt) <= 0) { this.booms.splice(i--, 1); n++; this.blast(b); } }
    if (this.boomT > 0 && (this.boomT -= dt) <= 0) { if (this.boomN > 2) A.say(`Chain of ${this.boomN}`, this.reward(this.boomN * 2)); this.boomN = 0; }
    if (this.domT > 0 && (this.domT -= dt) <= 0) { this.planHit('domino', this.dom, true); this.stats.dom = Math.max(this.stats.dom, this.dom); if (this.dom > 2) A.say(`Dominoes ×${this.dom}`, this.reward(this.dom * 3)); this.dom = 0; }
    if (this.slamT > 0 && (this.slamT -= dt) <= 0) this.planHit('slam', this.slamN, true); if (G.charge <= 0) this.chargeN = 0; if (G.charge > 0 && this.mouse && this.mouse.st === 'dizzy' && this.touching(this.mouse.x - G.odo.x, this.mouse.z - G.odo.z, this.mouse.s * .3)) this.hitMouse(1);
    if ((this.chatT -= dt) < 0) { this.chatT = rr(9, 18); const c = this.near.filter(e => LINES[e.id] && e.ld < S * 5 && e.ld > S); if (c.length) { const e = pickOne(c); this.text(pickOne(LINES[e.id]), e.lx, e.lz, e.h * 1.5, 'chat'); } }
    this.calves(dt); this.drawHerd(); this.snacks(dt); this.vermin(dt); this.hud();
  }
  // where a tall thing under the pointer would land if you stomped it from here
  preview(nd) { const G = this.G, e = G.hover; if (nd || !e || !this.A.topples(e) || !this.A.canEat(e) || G.bot) return nd; const a = Math.atan2(e.lz, e.lx); for (; nd < 7; nd++) { const u = e.rad + (e.h - e.rad) * (nd + .5) / 7; this.put(this.dots, nd, e.lx + Math.cos(a) * u, e.lz + Math.sin(a) * u, .06 * G.B, 0, Math.max(.06 * G.B, e.rad * .28)); } return nd; }
  tools() { const H = $('bherd'); H.hidden = !this.herd.length; H.firstElementChild.textContent = `Herd ${this.herd.length}: ${STANCE[this.stance][0]}`; H.title = STANCE[this.stance][1]; [...$('pouch').children].forEach((b, i) => { const k = this.pouch[i]; b.hidden = !k; b.firstElementChild.textContent = k ? SNACK[k].name : ''; }); }
  hud() {
    if (this.G.bot || (this.hudT = (this.hudT || 0) + 1) % 4) return; const p = this.power, c = $('combo'); c.style.opacity = p ? 1 : 0; if (p) { c.firstElementChild.textContent = POWER[p.k].name; c.lastElementChild.firstElementChild.style.width = p.t / p.d * 100 + '%'; }
    const d = this.plan, D = $('dare'); D.firstElementChild.textContent = d ? d.text : 'Choose a plan'; D.lastElementChild.textContent = d ? `${Math.min(d.at, d.n)}/${d.n}` : 'T'; D.classList.toggle('open', !d);
    const al = $('alarm'), h = this.heat; al.hidden = this.alarm < .15; al.className = h ? 'on' : ''; al.firstElementChild.textContent = h ? `Alarm: food pays +${h * 20}%` : 'They are getting suspicious'; for (let i = 0; i < 4; i++) al.children[i + 1].className = i < h ? 'full' : '';
    const m = this.mouse, M = $('mouse'); M.hidden = !m || !$('card').hidden; if (m) for (let i = 0; i < 3; i++) M.children[i + 1].className = i < m.hp ? 'full' : ''; const v = Math.round((this.variety - 1) * 100); $('hint').textContent = this.diet.length < 4 ? `${this.G.eaten} eaten` : `Diet: ${v > 15 ? 'varied' : v < -5 ? 'dull' : 'plain'} ${v > 0 ? '+' : ''}${v}%`;
  }
  show(v) { this.root.visible = v; }
}
