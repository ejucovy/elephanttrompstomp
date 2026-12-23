// Saves live in this browser; a save code carries one anywhere else.
const K = k => 'ets2-' + k, mem = {}; export let persistent = true;
export const read = k => { try { const v = localStorage.getItem(K(k)); return v ? JSON.parse(v) : mem[k] || null; } catch { return mem[k] || null; } };
export function write(k, v) { mem[k] = v; try { localStorage.setItem(K(k), JSON.stringify(v)); persistent = true; return true; } catch { try { localStorage.setItem(K(k), JSON.stringify({ ...v, shot: '' })); return true; } catch { persistent = false; return false; } } }
export const drop = k => { delete mem[k]; try { localStorage.removeItem(K(k)); } catch { /* blocked storage */ } };
const sum = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
export const encode = v => { const b = btoa(unescape(encodeURIComponent(JSON.stringify({ ...v, shot: '' })))); return `STOMP1.${sum(b)}.${b}`; };
export function decode(t) { const m = /STOMP1\.([a-z0-9]+)\.([A-Za-z0-9+/=]+)/.exec(t.replace(/\s+/g, '')); if (!m) throw new Error('That is not a save code. It should start with STOMP1.'); if (sum(m[2]) !== m[1]) throw new Error('That code is incomplete. Copy the whole thing and try again.'); return check(JSON.parse(decodeURIComponent(escape(atob(m[2]))))); }
const num = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
// Accept only what the game understands, whatever the file says.
export function check(s, nodes) {
  if (!s || s.v !== 2) throw new Error('This save is from a different version of the game.'); const q = Array.isArray(s.F) && s.F.length === 4 && s.F.every(Number.isFinite) && Math.hypot(...s.F) > .5 ? s.F : [0, 0, 0, 1], ids = a => Array.isArray(a) ? a.filter(x => typeof x === 'string' && x.length < 60) : [];
  const own = ids(s.own).filter(x => !nodes || nodes[x]), on = {}; if (s.on && typeof s.on === 'object') for (const k in s.on) if (own.includes(s.on[k]) && (!nodes || nodes[s.on[k]].part === k)) on[k] = s.on[k];
  const tally = {}; if (s.tally && typeof s.tally === 'object') for (const k in s.tally) if (Number.isFinite(s.tally[k])) tally[k] = s.tally[k];
  const fin = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite), mv = Array.isArray(s.moved) ? s.moved.filter(m => m && typeof m.id === 'string' && m.id.length < 60 && Number.isFinite(m.s) && m.s > 0 && (fin(m.q, 4) || fin([m.x, m.z, m.a], 3)) && (m.t === undefined || fin(m.t, 4))).slice(-80) : [];
  const jt = Array.isArray(s.jets) ? s.jets.filter(j => j && typeof j.id === 'string' && j.id.length < 60 && j.s > 0 && j.s < 99 && fin(j.q, 4)).slice(-160) : [];
  return { v: 2, moved: mv, jets: jt, at: num(s.at, 0, 1e14, 0), seed: num(s.seed, 1, 2147483647, 1) | 0, F: q, a: num(s.a, -1e9, 1e9, 0), X: [num(s.X?.[0], -1e8, 1e8, 0), num(s.X?.[1], -1e8, 1e8, 0)], planet: s.planet !== false, S: num(s.S, 1, 1e6, 1), hp: num(s.hp, 1, 1000, 100), ep: num(s.ep, 0, 1e9, 0), own, on, marks: ids(s.marks), eat: ids(s.eat), time: num(s.time, 0, 1e8, 0), eaten: num(s.eaten, 0, 1e9, 0), tally, yaw: num(s.yaw, -1e9, 1e9, .6), zoom: num(s.zoom, .28, 2, 1), kos: num(s.kos, 0, 1e6, 0), herd: num(s.herd, 0, 8, 0) | 0, dares: num(s.dares, 0, 1e6, 0) | 0, mice: num(s.mice, 0, 99, 0) | 0, dom: num(s.dom, 0, 1e6, 0) | 0, shot: typeof s.shot === 'string' && s.shot.startsWith('data:image/jpeg') ? s.shot : '' };
}
