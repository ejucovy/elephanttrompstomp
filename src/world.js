import * as T from '../vendor/three.module.min.js';
// One continuous world. A seeded planet of radius R that you can walk all the way round, then the space it hangs in.
// Everything is generated on demand from the seed, biggest things first, so the same seed always gives the same world.
export const R = 1100, EARTH_S = 760, SUN = [42000, 9000], SOLAR = 95000;
let seed = 1; export const setSeed = s => { seed = s | 0; }, getSeed = () => seed;
const ih = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683) + Math.imul(seed, 974711) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 16) / 65536; };
const vn = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); const l = (p, q, t) => p + (q - p) * t;
  return l(l(l(ih(i, j, k), ih(i + 1, j, k), a), l(ih(i, j + 1, k), ih(i + 1, j + 1, k), a), b), l(l(ih(i, j, k + 1), ih(i + 1, j, k + 1), a), l(ih(i, j + 1, k + 1), ih(i + 1, j + 1, k + 1), a), b), c); };
const fb = (x, y, z, o) => { let a = 0.5, s = 0, t = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y, z); t += a; x = x * 2 + 17; y = y * 2 + 17; z = z * 2 + 17; a *= 0.5; } return s / t; };
export let bumps = []; // [x,y,z,angle]: places guaranteed to be dry land
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const land = n => { let h = fb(n.x * 2.6 + 31, n.y * 2.6 + 57, n.z * 2.6 + 11, 5) + 0.015; for (const b of bumps) h += 0.3 * sm(Math.cos(b[3] * 1.5), Math.cos(b[3]), n.x * b[0] + n.y * b[1] + n.z * b[2]); return h; }; // > 0.5 is land
export const wet = n => fb(n.x * 4.1 + 71, n.y * 4.1 + 13, n.z * 4.1 + 37, 3) - (bumps[0] ? .22 * sm(Math.cos(.42), Math.cos(.12), n.y) : 0), cold = n => Math.abs(n.x) + (wet(n) - 0.5) * 0.12 > 0.84;
// The waterline as drawn, ragged edge included. Above .498 is dry; below it the sea deepens with the difference.
export const shore = n => land(n) + (fb(n.x * R * .011 + 9, n.y * R * .011 + 9, n.z * R * .011 + 9, 4) - .5) * .05 + (fb(n.x * R * .09, n.y * R * .09, n.z * R * .09, 4) - .5) * .012;
export const DEEP = 300, depth = n => Math.max(0, (.498 - shore(n)) * DEEP);
// The same functions in GLSL, bit for bit.
export const LANDGLSL = /* glsl */`
uniform int uSeed;uniform vec4 uBumps[14];
float ih(ivec3 p){uint n=uint(p.x)*374761393u+uint(p.y)*668265263u+uint(p.z)*1440662683u+uint(uSeed)*974711u;n=(n^(n>>13u))*1274126177u;return float((n^(n>>16u))>>16u)/65536.;}
float ivn(vec3 p){vec3 f=floor(p);ivec3 i=ivec3(f);f=p-f;f=f*f*(3.-2.*f);ivec2 e=ivec2(1,0);return mix(mix(mix(ih(i),ih(i+e.xyy),f.x),mix(ih(i+e.yxy),ih(i+e.xxy),f.x),f.y),mix(mix(ih(i+e.yyx),ih(i+e.xyx),f.x),mix(ih(i+e.yxx),ih(i+e.xxx),f.x),f.y),f.z);}
float ifb(vec3 p,int o){float a=.5,s=0.,t=0.;for(int i=0;i<o;i++){s+=a*ivn(p);t+=a;p=p*2.+17.;a*=.5;}return s/t;}
float landH(vec3 n){float h=ifb(n*2.6+vec3(31.,57.,11.),5)+.015;for(int i=0;i<14;i++)if(uBumps[i].w>0.)h+=.3*smoothstep(cos(uBumps[i].w*1.5),cos(uBumps[i].w),dot(n,uBumps[i].xyz));return h;}
float wetH(vec3 n){return ifb(n*4.1+vec3(71.,13.,37.),3)-.22*smoothstep(cos(.42),cos(.12),n.y);}
`;
export const rng = h => { h = Math.imul(h ^ Math.imul(seed, 2654435761), 1597334677) >>> 0; return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const hash = (...a) => { let h = 2166136261; for (const v of a) { h = Math.imul(h ^ v, 16777619); h ^= h >>> 13; } return h; };

// ---- frames on the sphere: a quaternion whose +y is "up" at that spot and whose +x is the heading
const ax = new T.Vector3(), q1 = new T.Quaternion(), Y = new T.Vector3(0, 1, 0);
export const roll = (x, z, out) => { const d = Math.hypot(x, z); return d < 1e-12 ? out.identity() : out.setFromAxisAngle(ax.set(z / d, 0, -x / d), d / R); };
export const spot = (F, x, z, a, out) => out.copy(F).multiply(roll(x, z, q1)).multiply(q1.setFromAxisAngle(Y, -a));
export const frameAt = (n, a = 0) => new T.Quaternion().setFromUnitVectors(Y, n).multiply(new T.Quaternion().setFromAxisAngle(Y, -a));
const upOf = q => new T.Vector3(0, 1, 0).applyQuaternion(q);

// ---- what lives where. [key, model, label, min size, max size, density, place, behaviour]
const L = (key, id, label, s0, s1, c, where, ai) => ({ key, id, label, s0, s1, c, where, ai: ai || '', air: where === 'air', space: false });
export const TYPES = [
  L('mushroom', 'mushroom', 'Toadstool', .2, .42, .0030, 'land'), L('flower', 'flower', 'Wildflowers', .3, .5, .0032, 'green'), L('pumpkin', 'pumpkin', 'Pumpkin', .4, .7, .0036, 'land'),
  L('chicken', 'chicken', 'Chicken', .45, .55, .0040, 'land', 'wander'), L('rock', 'rock', 'Rock', .5, 1.2, .0034, 'any'), L('bush', 'bush', 'Berry bush', .8, 1.2, .0050, 'green'), L('sheep', 'sheep', 'Sheep', 1.05, 1.25, .0050, 'land', 'wander'),
  L('hay', 'hay', 'Hay bale', 1.3, 1.55, .0040, 'land'), L('fence', 'fence', 'Fence', 1.5, 1.7, .0030, 'land'), L('cow', 'cow', 'Cow', 1.8, 2.2, .0052, 'land', 'wander'), L('scarecrow', 'scarecrow', 'Scarecrow', 1.9, 2.1, .0016, 'land'),
  L('tractor', 'tractor', 'Tractor', 2.5, 2.8, .0030, 'land'), L('tree', 'tree', 'Oak tree', 2.8, 4.4, .0085, 'green'), L('pine', 'pine', 'Pine tree', 3.5, 6, .0080, 'cold'), L('boulder', 'rock', 'Giant boulder', 4, 7, .0040, 'any'), L('mill', 'windmill', 'Windmill', 6, 8, .0030, 'land'),
  L('cottage', 'house', 'Farmhouse', 8, 9.5, .0032, 'land'), L('elder', 'tree', 'Ancient oak', 10, 17, .0050, 'green'), L('crag', 'rock', 'Crag', 11, 26, .0050, 'any'), L('tower', 'watertower', 'Water tower', 15, 18, .0022, 'land'), L('bigpine', 'pine', 'Giant pine', 14, 24, .0050, 'cold'),
  L('ship', 'ship', 'Container ship', 20, 55, .0060, 'sea', 'drift'), L('berg', 'iceberg', 'Iceberg', 22, 130, .0050, 'coldsea'), L('pyramid', 'pyramid', 'Pyramid', 30, 90, .0045, 'dry'), L('forest', 'forest', 'Forest', 34, 72, .0130, 'green'), L('puff', 'cloud', 'Cloud', 36, 90, .0035, 'air', 'drift'),
  L('jet', 'jet', 'Fighter jet', 32, 40, .0009, 'air', 'attack'), L('village', 'village', 'Village', 56, 92, .0065, 'land'), L('hill', 'hill', 'Hill', 90, 190, .0130, 'land'), L('front', 'cloud', 'Weather front', 130, 260, .0120, 'air', 'drift'),
  L('mountain', 'mountain', 'Mountain', 170, 430, .0300, 'any'), L('metropolis', 'metropolis', 'Metropolis', 200, 320, .0090, 'land'), L('volcano', 'volcano', 'Volcano', 240, 420, .0100, 'any'),
  ...[['sat', 'satellite', 'Satellite', 220, 380, .004, 'solar', 'drift'], ['asteroid', 'asteroid', 'Asteroid', 260, 1000, .011, 'solar', 'drift'], ['comet', 'comet', 'Comet', 800, 1300, .003, 'solar', 'drift'], ['ufo', 'ufo', 'Flying saucer', 800, 980, .0009, 'solar', 'attack'], ['moonlet', 'moon', 'Moon', 700, 1500, .0060, 'solar', 'drift'], ['ice', 'icemoon', 'Ice moon', 900, 1800, .0060, 'solar', 'drift'], ['dwarf', 'mars', 'Dwarf planet', 1500, 2400, .0065, 'solar'], ['lava', 'lava', 'Lava world', 2100, 3000, .0045, 'solar'], ['rogue', 'neptune', 'Rogue ice giant', 3300, 4600, .0045, 'solar'],
    ['reddwarf', 'reddwarf', 'Red dwarf', 1900, 3500, .006, 'cosmos', 'drift'], ['star', 'yellowstar', 'Star', 2800, 5000, .006, 'cosmos', 'drift'], ['bluestar', 'bluestar', 'Blue giant', 4900, 7800, .005, 'cosmos', 'drift'], ['pulsar', 'pulsar', 'Pulsar', 6300, 9100, .003, 'cosmos'], ['nebula', 'nebula', 'Nebula', 8400, 14000, .006, 'cosmos'], ['cluster', 'cluster', 'Star cluster', 8800, 13000, .005, 'cosmos'], ['hole', 'blackhole', 'Black hole', 12000, 17000, .004, 'cosmos'], ['spiral', 'spiral', 'Spiral galaxy', 15000, 27000, .009, 'cosmos'], ['elliptical', 'elliptical', 'Elliptical galaxy', 18000, 27000, .005, 'cosmos'], ['quasar', 'quasar', 'Quasar', 24000, 30000, .003, 'cosmos'], ['super', 'supercluster', 'Galaxy cluster', 31000, 40000, .006, 'cosmos']].map(a => ({ ...L(...a), space: true })),
];
TYPES.forEach((t, i) => { t.i = i; t.big = t.s1; }); const ORDER = TYPES.slice().sort((a, b) => b.big - a.big);
const extra = (key, id, label, ai) => ({ key, id, label, ai: ai || '', air: key === 'heli', space: false, i: -1, big: 0 });
export const TOWN = Object.fromEntries([['hydrant', 'hydrant', 'Fire hydrant'], ['barrel', 'barrel', 'Fuel barrel'], ['fireworks', 'fireworks', 'Fireworks stand'], ['mailbox', 'mailbox', 'Mailbox'], ['person', 'person', 'Townsfolk', 'wander'], ['bench', 'bench', 'Park bench'], ['car', 'car', 'Car', 'traffic'], ['police', 'police', 'Animal control', 'attack'], ['lamp', 'lamp', 'Street lamp'], ['bus', 'bus', 'City bus', 'traffic'], ['streettree', 'tree', 'Street tree'], ['house', 'house', 'House'], ['brickhouse', 'brickhouse', 'Brick house'], ['shop', 'shop', 'Corner shop'], ['tank', 'tank', 'Tank', 'attack'], ['heli', 'heli', 'Helicopter', 'attack'], ['brownstone', 'brownstone', 'Brownstone'], ['apartment', 'apartment', 'Apartment block'], ['office', 'office', 'Office tower'], ['glasstower', 'glasstower', 'Glass tower'], ['skyscraper', 'skyscraper', 'Skyscraper'], ['stadium', 'stadium', 'Stadium'], ['crane', 'crane', 'Tower crane'],
  ['barn', 'barn', 'The Great Barn'], ['townhall', 'townhall', 'The Town Hall'], ['megatower', 'megatower', 'The Megatower'], ['everest', 'everest', 'The Roof of the World'], ['moon', 'moon', 'The Moon'], ['mercury', 'moon', 'Mercury'], ['venus', 'lava', 'Venus'], ['mars', 'mars', 'Mars'], ['jupiter', 'jupiter', 'Jupiter'], ['saturn', 'saturn', 'Saturn'], ['uranus', 'neptune', 'Uranus'], ['neptune', 'neptune', 'Neptune'], ['sun', 'sun', 'The Sun'], ['milkyway', 'milkyway', 'The Milky Way'], ['universe', 'universe', 'The Universe']].map(a => [a[0], extra(...a)]));
export const LABEL = Object.fromEntries([...TYPES, ...Object.values(TOWN)].map(t => [t.key, t.label])); LABEL.earth = 'The Earth';
export const MARKS = [['barn', 5.4], ['townhall', 23], ['megatower', 105], ['everest', 800], ['earth', EARTH_S * 1.2], ['sun', 8400], ['universe', 53000]];

// ---- towns, cities and the one-off landmarks
export let places = []; let fixed = [];
export function buildWorld(s, radOf) {
  setSeed(s); const r = rng(991), n = (d, a) => upOf(roll(Math.cos(a) * d, Math.sin(a) * d, new T.Quaternion())), a0 = r() * 6.283; bumps = []; places = []; fixed = [];
  const ok = (v, gap) => Math.abs(v.x) < .66 && v.y < Math.cos(gap / R) && places.every(p => v.angleTo(p.n) * R > gap + p.r), add = (v, city) => { const p = { n: v, city, r: city ? 330 : 125, pitch: city ? 84 : 44, hw: city ? 7.5 : 3.6, walk: city ? 4 : 1.7, Q: frameAt(v, r() * 6.283), i: places.length }; places.push(p); return p; };
  let v = null; for (let k = 0; k < 400 && !v; k++) { const c = n(255 + r() * 30, a0 + r() * 6.283); if (Math.abs(c.x) < .66) v = c; } add(v || n(260, 1.57), false); v = null;
  const pick = (d0, d1, gap) => { for (let k = 0; k < 3000; k++) { const c = n(d0 + r() * (d1 - d0), r() * 6.283); if (ok(c, gap)) return c; } return null; };
  for (const [city, d0, d1, gap] of [[1, 720, 1000, 480], [0, 500, 3300, 260], [1, 1500, 3200, 480], [0, 700, 3300, 260], [0, 700, 3300, 240], [0, 700, 3300, 240]]) { const c = pick(d0, d1, gap); if (c) add(c, !!city); }
  const names = ['Little Tusk', 'Great Stompton', 'Peanut Falls', 'New Trumpet', 'Mudwick', 'Lower Trample', 'Ivoryville']; places.forEach((p, i) => p.name = names[i]);
  let ev = null; for (const gap of [560, 480, 420, 360]) if (!ev) for (let k = 0; k < 2500 && !ev; k++) { const c = n(1500 + r() * 1700, r() * 6.283); if (places.every(p => c.angleTo(p.n) * R > gap + p.r)) ev = c; } ev = ev || n(2600, 1);
  bumps.push([0, 1, 0, 190 / R]); for (const p of places) bumps.push([p.n.x, p.n.y, p.n.z, p.r * 1.12 / R]); bumps.push([ev.x, ev.y, ev.z, 420 / R]); { const a = places[0].n, b = places.find(p => p.city).n, w = new T.Vector3(); for (const t of [.3, .5, .7, .86]) { w.copy(a).lerp(b, t).normalize(); bumps.push([w.x, w.y, w.z, 105 / R]); } }
  const put = (id, key, size, q, o = {}) => fixed.push({ id, type: TOWN[key], s: size, q, rad: radOf(TOWN[key].id) * size, ...o }), sp = (id, key, size, x, z, o = {}) => fixed.push({ id, type: TOWN[key], s: size, x, z, a: r() * 6.283, space: true, rad: radOf(TOWN[key].id) * size, ...o });
  const ba = r() * 6.283; put('L.barn', 'barn', 5.4, spot(new T.Quaternion(), Math.cos(ba) * 46, Math.sin(ba) * 46, r() * 6.283, new T.Quaternion()), { mark: 1 }); put('L.everest', 'everest', 800, frameAt(ev), { mark: 1 });
  places.forEach((p, i) => settle(p, i, put, r));
  sp('L.moon', 'moon', 640, 3300, -1500, { mark: 1 }); const orb = [['mercury', 1250, 13500], ['venus', 2300, 21000], ['mars', 1750, 53000], ['jupiter', 6000, 64000], ['saturn', 5400, 73000], ['uranus', 3900, 82000], ['neptune', 3700, 90000]]; for (const [k, s, d] of orb) { const a = r() * 6.283; let x = SUN[0] + Math.cos(a) * d, z = SUN[1] + Math.sin(a) * d; if (Math.hypot(x, z) < 7000) x += 14000; sp('L.' + k, k, s, x, z, { mark: 1 }); }
  sp('L.sun', 'sun', 8400, SUN[0], SUN[1], { mark: 1 }); const ua = r() * 6.283; sp('L.milkyway', 'milkyway', 24000, SUN[0] + Math.cos(ua + .4) * 230000, SUN[1] + Math.sin(ua + .4) * 230000, { mark: 1 }); sp('L.universe', 'universe', 53000, SUN[0] + Math.cos(ua) * 620000, SUN[1] + Math.sin(ua) * 620000, { mark: 1 });
  return { places, bumps };
}
function settle(p, pi, put, r) {
  const n = Math.ceil(p.r / p.pitch), inn = p.pitch / 2 - p.hw - p.walk, k = p.city ? 2 : 3, w = inn * 2 / k; let c = 0; const at = (key, s, u, v, a, o) => put(`S${pi}.${c++}`, key, s, spot(p.Q, u, v, a, new T.Quaternion()), { place: pi, u, v, ya: a, ...o }), lots = [];
  for (let a = -n; a < n; a++) for (let b = -n; b < n; b++) { const mid = a === 0 && b === 0; if (mid) { put(p.i === 0 ? 'L.townhall' : p.i === 1 ? 'L.megatower' : `S${pi}.hall`, p.city ? 'megatower' : 'townhall', p.city ? 105 : 23, spot(p.Q, p.pitch / 2, p.pitch / 2, 0, new T.Quaternion()), { place: pi, mark: p.i < 2 ? 1 : 0 }); continue; }
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { if (!p.city && i === 1 && j === 1) continue; const u = (a + .5) * p.pitch - inn + (i + .5) * w, v = (b + .5) * p.pitch - inn + (j + .5) * w; if (Math.hypot(u, v) > p.r - w * .5) continue; lots.push({ u, v, w, a: j === 0 ? Math.PI : j === k - 1 ? 0 : i === 0 ? -Math.PI / 2 : Math.PI / 2, d: Math.hypot(u, v) / p.r }); } }
  if (p.city) for (const l of lots) { const q = r(), t = l.d < .5 ? (q < .4 ? ['skyscraper', 58, 84] : q < .65 ? ['glasstower', 56, 72] : ['office', 40, 54]) : l.d < .78 ? (q < .4 ? ['office', 36, 50] : q < .8 ? ['apartment', 26, 34] : q < .9 ? ['crane', 26, 29] : ['brownstone', 18, 22]) : (q < .45 ? ['brownstone', 15, 21] : q < .8 ? ['apartment', 24, 31] : ['shop', 13, 16]); at(t[0], t[1] + r() * (t[2] - t[1]), l.u, l.v, l.a); }
  else for (const l of lots) { const q = r(); if (q < .22) { at('streettree', 3.4 + r() * 2.2, l.u, l.v, r() * 6.283); continue; } const t = q < .55 ? ['house', 7.6, 9] : q < .84 ? ['brickhouse', 7.8, 9.2] : ['shop', 8.6, 9.8]; at(t[0], t[1] + r() * (t[2] - t[1]), l.u, l.v, l.a); }
  // pavement furniture on a fixed rhythm so nothing overlaps
  let extra = 0; const kerb = (key, s, u, v, a) => put(`S${pi}.x${extra++}`, key, s, spot(p.Q, u, v, a, new T.Quaternion()), { place: pi, u, v, ya: a }); const curb = p.hw + p.walk * .55; for (let g = -n; g <= n; g++) for (const axis of [0, 1]) for (const sd of [1, -1]) for (let t = -n; t < n; t++) { const slots = p.city ? 5 : 5, len = p.pitch - 2 * (p.hw + p.walk) - 1; for (let i = 0; i < slots; i++) { const q = r(), f = (t + .5) * p.pitch + ((i + .5) / slots - .5) * len, d = g * p.pitch + sd * curb, u = axis ? d : f, v = axis ? f : d; if (Math.hypot(u, v) > p.r - 2) continue; const a = axis ? (sd > 0 ? -Math.PI / 2 : Math.PI / 2) : (sd > 0 ? Math.PI : 0) + (0), face = axis ? (sd > 0 ? Math.PI / 2 : -Math.PI / 2) : (sd > 0 ? 0 : Math.PI);
    if (i === 2) { if (q < .85) at('lamp', p.city ? 6.4 : 5, u, v, axis ? (sd > 0 ? Math.PI : 0) : (sd > 0 ? -Math.PI / 2 : Math.PI / 2)); } else if (q < .13) at('hydrant', .85 + r() * .15, u, v, a); else if (q < .24) at('mailbox', 1.05 + r() * .15, u, v, face); else if (q < .36) at('bench', 1.5 + r() * .15, u, v, face); else if (q < .5 && p.city) at('streettree', 4 + r() * 1.5, u, v, a); else if (q < .72) at('person', 1.4 + r() * .25, u, v, r() * 6.283); else if (q < .77) { for (const o of [0, -1, 1]) kerb('barrel', 1.15, axis ? u : u + o, axis ? v + o : v, face); } else if (q < .795) kerb('fireworks', 2.1, u, v, face); } }
  const lane = p.hw * .48; for (let g = -n; g <= n; g++) for (const axis of [0, 1]) for (const sd of [1, -1]) for (let t = -n; t < n; t++) { if (r() > (p.city ? .75 : .42)) continue; const f = (t + .35 + r() * .3) * p.pitch, d = g * p.pitch + sd * lane, u = axis ? d : f, v = axis ? f : d; if (Math.hypot(u, v) > p.r - 5) continue; const a = axis ? (sd > 0 ? -Math.PI / 2 : Math.PI / 2) : (sd > 0 ? 0 : Math.PI), q = r(); if (q < .1) at(p.city ? 'tank' : 'police', p.city ? 6.2 : 3.9, u, v, a); else if (q < .22) at('bus', p.city ? 7.2 : 6.2, u, v, a, { axis }); else at('car', 3.6 + r() * .4, u, v, a, { axis }); }
  if (p.city) for (let i = 0; i < 7; i++) { const a = r() * 6.283, d = p.r * Math.sqrt(r()); at('heli', 8 + r() * 1.5, Math.cos(a) * d, Math.sin(a) * d, r() * 6.283); }
}

// ---- streaming
const FACE = [[1, 0, 0, 0, 1, 0, 0, 0, 1], [-1, 0, 0, 0, 1, 0, 0, 0, 1], [0, 1, 0, 1, 0, 0, 0, 0, 1], [0, -1, 0, 1, 0, 0, 0, 0, 1], [0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, 1, 0, 0, 0, 1, 0]];
const dir = (f, u, v, o) => { const m = FACE[f]; return o.set(m[0] + m[3] * u + m[6] * v, m[1] + m[4] * u + m[7] * v, m[2] + m[5] * u + m[8] * v).normalize(); };
for (const t of TYPES) { const s = (t.s0 + t.s1) / 2; if (t.space) { t.cell = 15 * s; t.exp = t.c * 225 * 1.0; } else { t.L = Math.max(0, Math.min(9, Math.round(Math.log2(1.7 * R / (13 * s))))); t.exp = t.c / (s * s) * 4 * Math.PI * R * R / (6 * 4 ** t.L); } }
export const REGROW = 170; // seconds until something wild grows back; big terrain is quicker, there is only one planet
const regrow = r => r.s > 60 ? 30 : REGROW;
export class Stream {
  constructor(radOf, onAdd, onDrop) { Object.assign(this, { radOf, onAdd, onDrop, eaten: new Map(), now: 0, cells: new Map(), big: [], fix: new Map() }); }
  reset(eaten = [], now = 0) { this.now = now; this.eaten = new Map(eaten.map(e => { const [id, t] = e.split('~'); return [id, t ? now - t : now]; })); this.cells.clear(); this.fix.clear(); this.big = []; }
  blocked(r, air) { for (const b of this.big) if (b.type.air === air && b.space === r.space && (r.space ? Math.hypot(b.x - r.x, b.z - r.z) : Math.acos(Math.min(1, b.n.dot(r.n))) * R) < b.rad + r.rad + .12 * r.s) return true; return false; }
  make(t, key, a, b, c, out) {
    const r = rng(hash(t.i, a, b, c)), n = Math.floor(t.exp + r()), own = []; for (let k = 0; k < n; k++) {
      const s = t.s0 + r() * (t.s1 - t.s0), rad = this.radOf(t.id) * s, u0 = r(), v0 = r(), ya = r() * 6.283, id = `${t.key}.${key}.${k}`, rec = { id, type: t, s, rad, space: t.space }; let at;
      if (t.space) { const m = Math.min(.48, rad / t.cell); rec.x = (a + m + u0 * (1 - 2 * m)) * t.cell; rec.z = (b + m + v0 * (1 - 2 * m)) * t.cell; rec.a = ya; at = Math.hypot(rec.x - SUN[0], rec.z - SUN[1]); if (t.where === 'solar' ? at > SOLAR : at < SOLAR) continue; if (Math.hypot(rec.x, rec.z) < R + 1500 + rad) continue; }
      else { const N = 2 ** t.L, m = Math.min(.48, rad / R / (2 / N) * 1.9), v = dir(a, (b + m + u0 * (1 - 2 * m)) / N * 2 - 1, (c + m + v0 * (1 - 2 * m)) / N * 2 - 1, new T.Vector3()); rec.n = v; const h = t.air ? 1 : shore(v), w = t.where;
        if (t.air ? 0 : (w === 'sea' || w === 'coldsea') ? h > .485 : h < .515) continue; if (!t.air) { if (w === 'cold' ? !cold(v) : w === 'coldsea' ? Math.abs(v.x) < .6 : (w !== 'any' && w !== 'sea' && cold(v))) continue; if (w === 'dry' && wet(v) < .52) continue; if (w === 'green' && wet(v) > .54) continue;
          if (places.some(p => v.angleTo(p.n) * R < p.r + rad + 3)) continue; if (v.angleTo(Y) * R < (s > 6 ? 62 : 3) + rad) continue; } rec.q = frameAt(v, ya); }
      if (own.some(o => t.space ? Math.hypot(o.x - rec.x, o.z - rec.z) < o.rad + rad + .1 * s : o.n.angleTo(rec.n) * R < o.rad + rad + .1 * s) || this.blocked(rec, t.air)) continue; own.push(rec);
    } out.push(...own); return own;
  }
  // F: player frame on the planet; X: position in space
  update(S, F, X, onPlanet, zoom = 1) {
    const here = upOf(F), reach = s => Math.max(Math.min(19, Math.max(9.5, s / S * 40)) * Math.max(1, zoom) * S, s * 9), dist = r => r.space ? Math.hypot(r.x - X.x, r.z - X.z) : here.angleTo(r.n) * R, keep = new Set();
    this.big = []; const live = r => { r.space ??= false; if (!r.space && !r.n) r.n = upOf(r.q); };
    for (const r of fixed) { live(r); const on = (r.space ? !onPlanet || S > 220 : onPlanet) && r.s > S * (r.place !== undefined && r.s > 6 ? .045 : .1), d = on ? dist(r) - r.rad : 1e9, lim = reach(r.s), had = this.fix.has(r.id); if (on && r.type.key !== 'person' && r.type.ai === '' && d < lim * 1.6 + 20) this.big.push(r); if (d < (had ? lim * 1.25 : lim)) { if (!had) { this.fix.set(r.id, r); if (!this.eaten.has(r.id)) this.onAdd(r); } } else if (had) { this.fix.delete(r.id); this.onDrop(r); } }
    for (const t of ORDER) {
      if (t.space ? onPlanet && S < 220 : !onPlanet) continue; if (t.s1 < S * .11) continue; if (t.ai === 'attack' && (S < t.s0 / 4 || S > t.s1 * 5)) continue; const lim = reach(t.s1) + t.s1 * .5, seen = [];
      if (t.space) { const g = t.cell, a = Math.floor((X.x - lim * 1.2) / g), b = Math.floor((X.x + lim * 1.2) / g), c = Math.floor((X.z - lim * 1.2) / g), d = Math.floor((X.z + lim * 1.2) / g); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) seen.push([i, j, 0, Math.hypot(Math.max(i * g - X.x, 0, X.x - (i + 1) * g), Math.max(j * g - X.z, 0, X.z - (j + 1) * g))]); }
      else { const v = new T.Vector3(), rec = (f, l, i, j) => { const N = 2 ** l; dir(f, (i + .5) / N * 2 - 1, (j + .5) / N * 2 - 1, v); const d = v.angleTo(here) * R - 1.42 / N * R; if (d > lim * 1.2) return; if (l === t.L) { seen.push([f, i, j, d]); return; } for (let k = 0; k < 4; k++) rec(f, l + 1, i * 2 + (k & 1), j * 2 + (k >> 1)); }; for (let f = 0; f < 6; f++) rec(f, 0, 0, 0); }
      for (const [a, b, c, d] of seen) { const key = `${a}_${b}_${c}`, ck = t.key + key; let cell = this.cells.get(ck); if (!cell) { if (d > lim) continue; cell = []; this.make(t, key, a, b, c, cell); this.cells.set(ck, cell); for (const r of cell) if (!this.eaten.has(r.id)) this.onAdd(r); } keep.add(ck); for (const r of cell) { if (t.ai === '' || t.ai === 'drift') this.big.push(r); const at = this.eaten.get(r.id); if (at !== undefined && this.now - at > regrow(r) && dist(r) > r.rad + S * 4) { this.eaten.delete(r.id); this.onAdd(r); } } }
    }
    for (const [k, c] of this.cells) if (!keep.has(k)) { this.cells.delete(k); for (const r of c) this.onDrop(r); }
  }
  // only what could still be streamed in at this size needs remembering
saveIds(S) { const m = Object.fromEntries(TYPES.map(t => [t.key, t.s1])), wild = id => id[0] !== 'L' && !/^S\d/.test(id); return [...this.eaten].filter(([id, t]) => !wild(id) || m[id.slice(0, id.indexOf('.'))] > S * .09 && this.now - t < REGROW).map(([id, t]) => wild(id) ? `${id}~${Math.round(this.now - t)}` : id); }
}
export const landmark = k => fixed.find(r => r.id === 'L.' + k);
export const allFixed = () => fixed;
// Metres, stretched on a log scale so the numbers keep pace with what you are eating.
const H = [[1, 1.1], [20, 22], [100, 400], [600, 9500], [EARTH_S, 1.1e7], [7000, 1.3e9], [44200, 8.8e26]];
const UN = [[9.46e24, 'billion light-years'], [9.46e21, 'million light-years'], [9.46e15, 'light-years'], [1e12, 'billion km'], [1e9, 'million km'], [1e3, 'km'], [0, 'm']];
export function tall(S) { let i = 0; while (i < H.length - 2 && S > H[i + 1][0]) i++; const [a, b] = [H[i], H[i + 1]], m = Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * Math.log(S / a[0]) / Math.log(b[0] / a[0])), [d, u] = UN.find(q => m >= q[0]), v = m / (d || 1); return (v >= 100 ? Number(v.toPrecision(3)).toLocaleString('en-US') : v.toPrecision(v < 10 ? 2 : 3)) + ' ' + u; }
