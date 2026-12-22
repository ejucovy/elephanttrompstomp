// Signed-distance sculpting: smooth-blended primitives turned into meshes with surface nets.
export const el = (c, r, k) => ({ t: 0, c, r, k });              // ellipsoid
export const rc = (a, b, r1, r2, k) => ({ t: 1, a, b, r1, r2, k }); // tapered capsule

function prim(o, x, y, z) {
  if (o.t === 0) {
    const [rx, ry, rz] = o.r;
    const px = (x - o.c[0]) / rx, py = (y - o.c[1]) / ry, pz = (z - o.c[2]) / rz;
    const k0 = Math.sqrt(px * px + py * py + pz * pz);
    const qx = px / rx, qy = py / ry, qz = pz / rz;
    const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  }
  const { a, b } = o;
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const ex = x - a[0], ey = y - a[1], ez = z - a[2];
  let h = (ex * dx + ey * dy + ez * dz) / (dx * dx + dy * dy + dz * dz);
  h = h < 0 ? 0 : h > 1 ? 1 : h;
  const fx = ex - dx * h, fy = ey - dy * h, fz = ez - dz * h;
  return Math.sqrt(fx * fx + fy * fy + fz * fz) - (o.r1 + (o.r2 - o.r1) * h);
}

export function blend(list, k = 0.05) {
  const f = (x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < list.length; i++) {
      const e = prim(list[i], x, y, z), kk = list[i].k ?? k;
      const h = Math.max(kk - Math.abs(d - e), 0) / kk;
      d = Math.min(d, e) - h * h * kk * 0.25;
    }
    return d;
  };
  // the same field restricted to primitives that can matter within r of a point
  f.local = (x, y, z, r) => { const e = list.map(o => prim(o, x, y, z)); let m = 1e9; for (const v of e) m = Math.min(m, v); return blend(list.filter((o, i) => e[i] < m + r * 3 + 0.16), k); };
  return f;
}

export function meshSDF(f, mn, mx, h) {
  const blk = new Map(), near = (i, j, k) => { if (!f.local) return f; const q = (i >> 2) + 1024 * ((j >> 2) + 1024 * (k >> 2)); let g = blk.get(q); if (!g) blk.set(q, g = f.local(mn[0] + ((i & ~3) + 1.5) * h, mn[1] + ((j & ~3) + 1.5) * h, mn[2] + ((k & ~3) + 1.5) * h, 3.6 * h)); return g; };
  const nx = Math.ceil((mx[0] - mn[0]) / h) + 1, ny = Math.ceil((mx[1] - mn[1]) / h) + 1, nz = Math.ceil((mx[2] - mn[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), B = 4;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(mn[0] + (i + 1.5) * h, mn[1] + (j + 1.5) * h, mn[2] + (k + 1.5) * h), far = Math.abs(c) > 5.5 * h, lf = far ? null : near(i, j, k);
    for (let c2 = k; c2 < Math.min(k + B, nz); c2++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++)
      F[id(a, b, c2)] = far ? c : lf(mn[0] + a * h, mn[1] + b * h, mn[2] + c2 * h);
  }
  const vid = new Int32Array(F.length).fill(-1), pos = [], idx = [], own = [], g = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    for (let c = 0; c < 8; c++) { g[c] = F[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (g[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let c = 0; c < 8; c++) for (let ax = 0; ax < 3; ax++) {
      if (c >> ax & 1) continue;
      const e = c | 1 << ax;
      if ((g[c] < 0) === (g[e] < 0)) continue;
      const t = g[c] / (g[c] - g[e]);
      sx += (c & 1) + (ax === 0 ? t : 0); sy += (c >> 1 & 1) + (ax === 1 ? t : 0); sz += (c >> 2) + (ax === 2 ? t : 0); n++;
    }
    vid[id(i, j, k)] = pos.length / 3; own.push(near(i, j, k));
    pos.push(mn[0] + (i + sx / n) * h, mn[1] + (j + sy / n) * h, mn[2] + (k + sz / n) * h);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[id(i, j, k)] < 0;
    if (s !== F[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s);
    if (s !== F[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s);
    if (s !== F[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s);
  }
  const P = new Float32Array(pos), N = new Float32Array(P.length), e = h * 0.35, whole = f;
  for (let v = 0; v < P.length; v += 3) { const f = own[v / 3] || whole; for (let it = 0; it < 3; it++) {
    const x = P[v], y = P[v + 1], z = P[v + 2];
    let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    if (it < 2) { const d = Math.max(-h, Math.min(h, f(x, y, z))) * 0.8; P[v] -= a * d; P[v + 1] -= b * d; P[v + 2] -= c * d; }
    N[v] = a; N[v + 1] = b; N[v + 2] = c;
  } }
  return { pos: P, nor: N, idx };
}
