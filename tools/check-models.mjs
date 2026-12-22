// Builds every model in node and prints its triangle count: node tools/check-models.mjs
import { IDS, model } from '../src/props.js';
for (const id of IDS) { const t = performance.now(), m = model(id), p = m.geo.attributes.position.array; let bad = 0; for (const v of p) if (!Number.isFinite(v)) bad++; console.log(id.padEnd(14), String(m.geo.index.count / 3 | 0).padStart(6), 'tris', (performance.now() - t).toFixed(0).padStart(5), 'ms', bad ? 'BAD VERTICES ' + bad : ''); if (bad) process.exitCode = 1; }
