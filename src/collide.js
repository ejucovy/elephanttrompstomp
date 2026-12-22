// Exact 2.5D collision. Every model carries convex footprints cut from its own triangles, each valid over a height range.
export function hull2(P) { // monotone chain, counter-clockwise, flat [x,z,...]
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), H = [];
  for (const pass of [P, P.slice().reverse()]) { const s = H.length; for (const p of pass) { while (H.length >= s + 2 && c(H[H.length - 2], H[H.length - 1], p) <= 1e-9) H.pop(); H.push(p); } H.pop(); }
  return H;
}
const area = H => { let a = 0; for (let i = 0, n = H.length; i < n; i++) { const p = H[i], q = H[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
// drop the vertices that matter least; the shape never grows, and shrinks by at most a sliver
function simplify(H, max) { while (H.length > max) { let b = 0, m = 1e9; for (let i = 0, n = H.length; i < n; i++) { const p = H[(i + n - 1) % n], q = H[i], r = H[(i + 1) % n], a = Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); if (a < m) { m = a; b = i; } } H.splice(b, 1); } return H; }
function clipBand(tri, y0, y1, out) { let P = tri; for (const [y, s] of [[y0, 1], [y1, -1]]) { const Q = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = (a[1] - y) * s, db = (b[1] - y) * s; if (da >= 0) Q.push(a); if (da * db < 0) { const t = da / (da - db); Q.push([a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t]); } } P = Q; if (!P.length) return; } for (const p of P) out.push([p[0], p[2]]); }
// parts: index ranges [start, end) of one primitive each. Positions are normalised model space (largest side 1, base y=0).
export function buildHulls(pos, idx, parts) {
  let out = [];
  for (const [i0, i1] of parts) {
    let a = 1e9, b = -1e9; for (let i = i0; i < i1; i++) { const y = pos[idx[i] * 3 + 1]; a = Math.min(a, y); b = Math.max(b, y); } a = Math.max(a, 0); if (b - a < 0.004) continue;
    const n = Math.min(8, Math.max(1, Math.ceil((b - a) / 0.09))), bands = Array.from({ length: n }, () => []);
    for (let i = i0; i < i1; i += 3) { const t = [0, 1, 2].map(k => { const v = idx[i + k] * 3; return [pos[v], pos[v + 1], pos[v + 2]]; }), lo = Math.min(t[0][1], t[1][1], t[2][1]), hi = Math.max(t[0][1], t[1][1], t[2][1]); for (let k = Math.max(0, Math.floor((lo - a) / (b - a) * n - 1e-6)); k < n && a + (b - a) * k / n <= hi; k++) clipBand(t, a + (b - a) * k / n, a + (b - a) * (k + 1) / n, bands[k]); }
    let last = null; bands.forEach((B, k) => { if (B.length < 3) { last = null; return; } const H = simplify(hull2(B), 14); if (H.length < 3) { last = null; return; } const ar = area(H), y0 = a + (b - a) * k / n, y1 = a + (b - a) * (k + 1) / n; if (last && Math.abs(last.ar - ar) < 0.02 * Math.max(ar, last.ar) && last.H.length === H.length) { last.y1 = y1; return; } out.push(last = { H, ar, y0, y1 }); });
  }
  out = out.map(({ H, y0, y1 }) => { const p = new Float64Array(H.flat()); let cx = 0, cz = 0; for (const h of H) { cx += h[0] / H.length; cz += h[1] / H.length; } let r = 0; for (const h of H) r = Math.max(r, Math.hypot(h[0] - cx, h[1] - cz)); return { p, y0, y1, cx, cz, r }; }).filter(h => h.r > 0.006);
  return out.filter((a, i) => !out.some((b, j) => i !== j && b.y0 <= a.y0 + 1e-6 && b.y1 >= a.y1 - 1e-6 && (b.r > a.r || (b.r === a.r && j < i)) && inside(a, b)));
}
function inside(a, b) { for (let i = 0; i < a.p.length; i += 2) if (gapSeg(a.p[i], a.p[i + 1], a.p[i], a.p[i + 1], b.p).d > 1e-5) return false; return true; }

const R = { d: 0, nx: 0, nz: 0 };
// Signed distance from segment AB to a convex polygon (negative = depth), with the push-out normal.
export function gapSeg(ax, az, bx, bz, p) {
  const n = p.length; let best = -1e18, nx = 0, nz = 0;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) { let ex = p[i + 1] - p[j + 1], ez = p[j] - p[i]; const l = Math.hypot(ex, ez); if (l < 1e-12) continue; ex /= l; ez /= l; const o = p[i] * ex + p[i + 1] * ez, s = Math.min(ax * ex + az * ez, bx * ex + bz * ez) - o; if (s > best) { best = s; nx = ex; nz = ez; } }
  let sx = bz - az, sz = ax - bx; const sl = Math.hypot(sx, sz);
  if (sl > 1e-12) { sx /= sl; sz /= sl; const o = ax * sx + az * sz; let mx = -1e18, mn = 1e18; for (let i = 0; i < n; i += 2) { const q = p[i] * sx + p[i + 1] * sz; if (q > mx) mx = q; if (q < mn) mn = q; } if (o - mx > best) { best = o - mx; nx = sx; nz = sz; } if (mn - o > best) { best = mn - o; nx = -sx; nz = -sz; } }
  if (best <= 0) { R.d = best; R.nx = nx; R.nz = nz; return R; }
  let d2 = 1e36; const pt = (px, pz, x0, z0, x1, z1, flip) => { const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz; let t = l ? ((px - x0) * dx + (pz - z0) * dz) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = px - x0 - dx * t, qz = pz - z0 - dz * t, d = qx * qx + qz * qz; if (d < d2) { d2 = d; nx = flip ? -qx : qx; nz = flip ? -qz : qz; } };
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) { pt(ax, az, p[j], p[j + 1], p[i], p[i + 1], false); if (sl > 1e-12) { pt(bx, bz, p[j], p[j + 1], p[i], p[i + 1], false); pt(p[i], p[i + 1], ax, az, bx, bz, true); } }
  const d = Math.sqrt(d2) || 1e-12; R.d = d; R.nx = nx / d; R.nz = nz / d; return R;
}
// Deepest contact between capsules (each [x0,z0,x1,z1,radius,yLow,yHigh], player plane) and a posed model.
// pose: x, z, heading a, horizontal scale s, vertical scale sy, altitude y
export function contact(caps, hulls, o, out) {
  const c = Math.cos(o.a), s = Math.sin(o.a), k = 1 / o.s; out.gap = 1e9;
  for (const q of caps) {
    const x0 = q[0] - o.x, z0 = q[1] - o.z, x1 = q[2] - o.x, z1 = q[3] - o.z, ax = (x0 * c + z0 * s) * k, az = (z0 * c - x0 * s) * k, bx = (x1 * c + z1 * s) * k, bz = (z1 * c - x1 * s) * k, r = q[4] * k, mx = (ax + bx) / 2, mz = (az + bz) / 2, hl = Math.hypot(bx - ax, bz - az) / 2 + r;
    for (const h of hulls) {
      if (o.y + h.y0 * o.sy > q[6] || o.y + h.y1 * o.sy < q[5]) continue; const far = Math.hypot(h.cx - mx, h.cz - mz) - h.r - hl; if (far * o.s > out.gap || far > 0.9) continue;
      const g = gapSeg(ax, az, bx, bz, h.p), d = (g.d - r) * o.s; if (d < out.gap) { out.gap = d; out.nx = g.nx * c - g.nz * s; out.nz = g.nx * s + g.nz * c; }
    }
  }
  return out;
}
// Nearest triangle hit of a ray in model space, or Infinity.
export function rayMesh(o, d, geo) {
  const p = geo.attributes.position.array, ix = geo.index.array; let best = Infinity;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ex = p[b] - p[a], ey = p[b + 1] - p[a + 1], ez = p[b + 2] - p[a + 2], fx = p[c] - p[a], fy = p[c + 1] - p[a + 1], fz = p[c + 2] - p[a + 2];
    const hx = d.y * fz - d.z * fy, hy = d.z * fx - d.x * fz, hz = d.x * fy - d.y * fx, det = ex * hx + ey * hy + ez * hz; if (det > -1e-14 && det < 1e-14) continue; const f = 1 / det, sx = o.x - p[a], sy = o.y - p[a + 1], sz = o.z - p[a + 2], u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue;
    const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = f * (d.x * qx + d.y * qy + d.z * qz); if (v < 0 || u + v > 1) continue; const t = f * (fx * qx + fy * qy + fz * qz); if (t > 1e-9 && t < best) best = t;
  } return best;
}
