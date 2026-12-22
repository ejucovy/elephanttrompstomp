import { PARTS, NODES, canBuy, compare, species } from './genes.js';
// The evolution screen: seven little trees, one per body part. Pick a node to see it on the creature before you pay.
export class EvoPanel {
  constructor(root, api) { this.root = root; this.api = api; this.sel = null; root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.n) this.pick(b.dataset.n); else if (b.dataset.r) this.base(b.dataset.r); }); this.el = k => root.querySelector('.' + k); this.el('close').onclick = () => api.close(); this.el('act').onclick = () => this.act(); }
  open() { this.sel = null; this.draw(); }
  draw() {
    const G = this.api.state, esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;'), st = id => { const n = NODES[id]; return G.on[n.part] === id ? 'on' : G.own.includes(id) ? 'own' : canBuy(n, G, G.marks) ? (G.ep >= n.cost ? 'buy' : 'dear') : 'lock'; }, tag = { on: 'Worn', own: 'Owned' };
    const node = (id, c) => { const n = NODES[id], s = st(id); return `<button data-n="${id}" class="node ${s} ${c}${this.sel === id ? ' sel' : ''}" aria-pressed="${this.sel === id}"><b>${esc(n.name)}</b><span>${tag[s] || (n.need && s === 'lock' ? 'Eat the Sun' : n.cost + ' EP')}</span></button>`; };
    this.el('tree').innerHTML = PARTS.map(p => `<section class="part${p.c ? ' three' : ''}"><button data-r="${p.id}" class="node root ${G.on[p.id] ? 'own' : 'on'}${this.sel === '-' + p.id ? ' sel' : ''}"><b>${esc(p.root)}</b><span>${esc(p.name)}</span></button><i class="fork"></i>${node(p.a[0][0], 'a1')}${node(p.a[1][0], 'a2')}${node(p.b[0][0], 'b1')}${node(p.b[1][0], 'b2')}${p.c ? node(p.c[0], 'c1') : ''}</section>`).join('');
    this.el('points').textContent = Math.floor(G.ep).toLocaleString('en-US') + ' evo points'; const info = this.el('info'), act = this.el('act'); act.hidden = false; const n = NODES[this.sel];
    if (n) { const s = st(n.id), d = compare(G.on, n); info.innerHTML = `<h3>${esc(n.name)}</h3><p>${esc(n.text)}</p><ul>${d.map(([k, a, b, up]) => `<li>${k}: ${a} to <b class="${up ? 'up' : 'down'}">${b}</b></li>`).join('')}</ul>`; act.disabled = s === 'on' || s === 'lock' || s === 'dear'; act.textContent = s === 'on' ? 'Wearing this' : s === 'own' ? 'Wear this' : s === 'lock' ? (n.need ? 'Eat the Sun first' : `Needs ${NODES[n.from].name}`) : s === 'dear' ? `${n.cost - Math.floor(G.ep)} more points needed` : `Evolve for ${n.cost} points`; }
    else if (this.sel) { const p = PARTS.find(p => '-' + p.id === this.sel); info.innerHTML = `<h3>${esc(p.root)}</h3><p>What you were born with. Costs nothing, does nothing special.</p>`; act.disabled = !G.on[p.id]; act.textContent = G.on[p.id] ? 'Go back to this' : 'Wearing this'; }
    else { info.innerHTML = `<h3>${esc(species(G.on))}</h3><p>Every bite earns evo points. Each body part forks into two lines. Tap a part to try it on; you can swap between parts you own whenever you like.</p>`; act.hidden = true; }
  }
  pick(id) { this.sel = id; this.draw(); requestAnimationFrame(() => setTimeout(() => this.api.preview(id), 0)); this.focus(`[data-n="${id}"]`); }
  base(p) { this.sel = '-' + p; this.draw(); this.focus(`[data-r="${p}"]`); }
  focus(q) { this.root.querySelector(q)?.focus({ preventScroll: true }); }
  act() { const n = NODES[this.sel]; if (n) this.api.buy(n.id); else if (this.sel) this.api.shed(this.sel.slice(1)); this.draw(); }
}
