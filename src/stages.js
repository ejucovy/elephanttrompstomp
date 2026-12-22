// Each world is rebuilt around the player at height 1. A thing of size s can be stomped once height >= s / 1.2.
// spawn: [model, count, min size, max size, inner radius, outer radius, behaviour, placement]
export const STAGES = [
  {
    name: 'The meadow', sub: 'You are small. The mushrooms are smaller.', form: 0, look: { fur: 0x5a3318, tip: 0xb87a42 }, ground: 0, radius: 62, lo: 0.4, hi: 3.2, goal: ['barn', 5.4],
    sky: ['#2f6fc4', '#b9cfe0', '#4d5530'], fog: '#b3c3c8', sunColor: '#ffdcae', sun: [0.62, 0.62, 0.42], sunI: 4.2, envI: 0.75, exp: 1, bend: 0.0012, grass: 1, music: 0,
    spawn: [['mushroom', 70, 0.2, 0.42, 2, 34], ['flower', 60, 0.3, 0.5, 2.5, 50], ['pumpkin', 42, 0.4, 0.7, 4, 38], ['chicken', 34, 0.45, 0.55, 4, 34, 'wander'], ['rock', 26, 0.5, 1.3, 6, 58], ['bush', 34, 0.8, 1.2, 8, 56], ['sheep', 26, 1.05, 1.25, 11, 46, 'wander'], ['hay', 24, 1.25, 1.55, 15, 52], ['fence', 26, 1.5, 1.7, 15, 54], ['cow', 18, 1.8, 2.2, 19, 54, 'wander'], ['scarecrow', 7, 1.9, 2.1, 18, 50], ['tractor', 5, 2.5, 2.8, 24, 54], ['tree', 42, 2.7, 4.2, 22, 62], ['windmill', 3, 4.6, 4.9, 38, 56]],
  },
  {
    name: 'The town', sub: 'They called animal control. Bring your appetite.', form: 1, look: { fur: 0x42210f, tip: 0xa8662c }, ground: 1, radius: 70, pitch: 24, hw: 2, lo: 3.2, hi: 45, goal: ['townhall', 5.8],
    sky: ['#3a78c8', '#cfd8dc', '#55583f'], fog: '#bcc8cc', sunColor: '#ffe6c4', sun: [-0.5, 0.75, 0.45], sunI: 4, envI: 0.75, exp: 1, bend: 0.0016, music: 1,
    spawn: [['hydrant', 40, 0.3, 0.34, 2, 60, '', 'curb'], ['mailbox', 34, 0.36, 0.42, 2, 60, '', 'curb'], ['person', 60, 0.42, 0.52, 3, 50, 'wander'], ['bench', 34, 0.55, 0.65, 3, 55, '', 'curb'], ['bush', 40, 0.5, 0.9, 4, 65, '', 'yard'], ['car', 44, 1.05, 1.2, 5, 64, 'traffic', 'road'], ['police', 7, 1.1, 1.15, 26, 60, 'attack', 'road'], ['lamp', 46, 1.35, 1.5, 6, 66, '', 'curb'], ['tree', 50, 1.6, 2.3, 8, 68, '', 'yard'], ['bus', 9, 2.1, 2.3, 14, 62, 'traffic', 'road'], ['house', 40, 2.6, 3.1, 11, 68, '', 'lot'], ['brickhouse', 26, 2.8, 3.4, 16, 68, '', 'lot'], ['shop', 16, 3.3, 3.8, 22, 68, '', 'lot'], ['watertower', 3, 4.6, 4.9, 34, 62, '', 'lot']],
  },
  {
    name: 'The city', sub: 'Skyline by day. Side dish by dusk.', form: 2, look: { fur: 0x32180b, tip: 0x9c5622 }, ground: 2, radius: 66, pitch: 12, hw: 1.15, lo: 45, hi: 1400, goal: ['megatower', 6.6],
    sky: ['#34548c', '#e6b896', '#453b37'], fog: '#c9ab98', sunColor: '#ffd6ae', sun: [-0.72, 0.42, -0.35], sunI: 4.4, envI: 0.8, exp: 1.3, bend: 0.003, music: 2,
    spawn: [['car', 70, 0.34, 0.4, 2, 60, 'traffic', 'road'], ['tree', 80, 0.45, 0.7, 2, 60, '', 'curb'], ['bus', 26, 0.62, 0.72, 3, 60, 'traffic', 'road'], ['tank', 9, 0.8, 0.9, 20, 55, 'attack', 'road'], ['heli', 7, 0.9, 1, 22, 55, 'attack'], ['shop', 40, 0.95, 1.15, 3, 46, '', 'lot'], ['brownstone', 84, 1.3, 1.8, 5, 60, '', 'lot'], ['apartment', 84, 2, 2.7, 10, 64, '', 'lot'], ['stadium', 3, 3, 3.3, 24, 52, '', 'lot'], ['crane', 8, 2.8, 3.4, 16, 60, '', 'lot'], ['office', 76, 2.8, 3.8, 15, 64, '', 'lot'], ['glasstower', 30, 4, 4.8, 22, 62, '', 'lot'], ['skyscraper', 46, 4.2, 5.4, 20, 64, '', 'lot']],
  },
  {
    name: 'The world', sub: 'Mountains are just crunchy hills.', form: 3, look: { fur: 0x26130a, tip: 0x8a4c20, frost: 0.8 }, ground: 3, radius: 68, lo: 1400, hi: 9e6, goal: ['everest', 6.8],
    sky: ['#0b2a63', '#8fb6dc', '#0a2740'], fog: '#8fb4d6', sunColor: '#fff0d8', sun: [0.55, 0.6, -0.4], sunI: 4.4, envI: 0.75, exp: 1, bend: 0.0035, bend1: 0.0125, music: 3,
    spawn: [['forest', 70, 0.35, 0.65, 2, 62, '', 'land'], ['village', 34, 0.4, 0.55, 2, 60, '', 'land'], ['ship', 34, 0.35, 0.5, 4, 62, 'drift', 'sea'], ['cloud', 46, 0.7, 1.5, 4, 64, 'drift', 'air'], ['jet', 9, 0.5, 0.6, 20, 55, 'attack', 'air'], ['pyramid', 9, 0.6, 0.8, 6, 50, '', 'land'], ['iceberg', 26, 0.6, 1.2, 8, 64, '', 'sea'], ['hill', 40, 1, 1.7, 5, 62, '', 'land'], ['metropolis', 24, 1.2, 1.7, 8, 60, '', 'land'], ['mountain', 56, 2, 4.4, 12, 64, '', 'land'], ['volcano', 9, 3.2, 4.8, 20, 60, '', 'land']],
  },
  {
    name: 'The solar system', sub: 'The Earth is right there. It fits in your mouth now.', form: 3, look: { fur: 0x10102a, tip: 0x5a7ac8, cosmic: 0.45 }, space: 1, radius: 70, lo: 9e6, hi: 1.5e9, goal: ['sun', 7],
    sky: ['#04081c', '#2a1e58', '#123468'], fog: '#02030a', sunColor: '#fff1dc', sun: [0.6, 0.55, 0.5], sunI: 4.6, envI: 1, exp: 1.1, bend: 0, grid: '#2a58b8', music: 4,
    spawn: [['earth', 1, 1.18, 1.18, 4.2, 4.3], ['moon', 1, 0.45, 0.45, 5.6, 5.7, 'drift'], ['satellite', 34, 0.25, 0.4, 2, 34, 'drift'], ['asteroid', 110, 0.3, 0.95, 3, 62, 'drift'], ['comet', 20, 0.7, 1.1, 7, 60, 'drift'], ['ufo', 9, 0.8, 0.95, 18, 50, 'attack', 'air'], ['moon', 20, 0.6, 1.2, 7, 58, 'drift'], ['icemoon', 18, 0.8, 1.5, 9, 60, 'drift'], ['mars', 12, 1.4, 2, 13, 60], ['lava', 9, 1.7, 2.3, 16, 60], ['neptune', 9, 2.6, 3.4, 22, 60], ['saturn', 7, 4, 4.9, 28, 58], ['jupiter', 6, 4.2, 5.2, 32, 60]],
  },
  {
    name: 'The universe', sub: 'Everything that is, was, or will be. With gravy.', form: 3, look: { fur: 0x180830, tip: 0xd070ff, cosmic: 1 }, space: 2, radius: 72, lo: 1.5e9, hi: 8.8e26, goal: ['universe', 7.6],
    sky: ['#0c0626', '#5a1c80', '#145078'], fog: '#05020c', sunColor: '#d8c8ff', sun: [-0.4, 0.7, 0.5], sunI: 3.4, envI: 1.3, exp: 1.1, bend: 0, grid: '#8a3ac8', music: 5,
    spawn: [['reddwarf', 60, 0.28, 0.5, 2, 50, 'drift'], ['yellowstar', 44, 0.4, 0.7, 3, 55, 'drift'], ['bluestar', 26, 0.7, 1.1, 6, 58, 'drift'], ['pulsar', 14, 0.9, 1.3, 8, 58], ['nebula', 20, 1.2, 1.9, 8, 60], ['cluster', 18, 1.2, 1.7, 10, 60], ['ufo', 6, 0.7, 0.8, 22, 50, 'attack', 'air'], ['blackhole', 9, 1.7, 2.4, 14, 60], ['spiral', 24, 2.2, 3.8, 16, 62], ['elliptical', 12, 2.6, 3.8, 20, 62], ['quasar', 7, 3.4, 4.2, 24, 60], ['supercluster', 9, 4.4, 5.6, 28, 60], ['milkyway', 1, 3.2, 3.2, 20, 26]],
  },
];
export const REACH = 1.2;
const UNITS = [[9.46e24, 'billion light-years', 9.46e24], [9.46e21, 'million light-years', 9.46e21], [9.46e15, 'light-years', 9.46e15], [1e15, 'trillion km', 1e15], [1e12, 'billion km', 1e12], [1e9, 'million km', 1e9], [1e3, 'km', 1e3], [1, 'm', 1], [0, 'cm', 0.01]];
export function tall(m) { const [, u, d] = UNITS.find(q => m >= q[0]); const v = m / d; return (v >= 100 ? Number(v.toPrecision(3)).toLocaleString('en-US') : v.toPrecision(v < 10 ? 2 : 3)) + ' ' + u; }
export const heightAt = (st, S) => { const f = (S - 1) / (st.goal[1] / REACH - 1); return st.lo * Math.pow(st.hi / st.lo, f); };
