'use strict';
// Utilitários compartilhados: matemática, aleatoriedade, cache de materiais/geometrias e textos em textura.
window.RB = window.RB || {};
(function (RB) {
  const U = RB.U = {};
  U.$ = id => document.getElementById(id);
  U.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.rand = (a, b) => a + Math.random() * (b - a);
  U.ri = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  U.pick = (a, r) => a[Math.floor((r || Math.random)() * a.length)];
  U.rng = seed => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  U.fmt = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('pt-BR');
  U.num = n => Math.round(n).toLocaleString('pt-BR');
  U.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.col = c => typeof c === 'string' ? parseInt(c.slice(1), 16) : c;
  U.stars = n => '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n));

  // ---- materiais (Lambert = barato e combina com o visual low poly)
  const mats = {};
  U.mat = (c, emis) => {
    c = U.col(c); const k = c + '_' + (emis || 0);
    if (!mats[k]) { mats[k] = new THREE.MeshLambertMaterial({ color: c }); if (emis) { mats[k].emissive = new THREE.Color(c); mats[k].emissiveIntensity = emis; } }
    return mats[k];
  };
  U.glow = (c, op) => {
    c = U.col(c); op = op == null ? 1 : op; const k = 'g' + c + '_' + op;
    return mats[k] || (mats[k] = new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, depthWrite: op >= 1 }));
  };
  U.addMat = (c, op) => new THREE.MeshBasicMaterial({ color: U.col(c), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

  // ---- geometrias em cache, com sombreamento facetado
  const geos = {};
  U.flat = g => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };
  U.geo = (k, f) => geos[k] || (geos[k] = f());
  U.box = (w, h, d) => U.geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
  U.cyl = (rt, rb, h, s) => U.geo(`c${rt},${rb},${h},${s || 8}`, () => U.flat(new THREE.CylinderGeometry(rt, rb, h, s || 8)));
  U.cone = (r, h, s) => U.geo(`k${r},${h},${s || 6}`, () => U.flat(new THREE.ConeGeometry(r, h, s || 6)));
  U.ico = r => U.geo('i' + r, () => new THREE.IcosahedronGeometry(r, 0));
  U.mesh = (g, m, x, y, z, shadow) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); if (shadow) o.castShadow = true; return o; };

  // ---- texto em textura (letreiros, placas e etiquetas flutuantes)
  U.textCanvas = (txt, o) => {
    o = Object.assign({ w: 512, h: 128, bg: '#15120f', fg: '#ffd23f', size: 64, font: 'Bungee', border: null, sub: null }, o);
    const c = document.createElement('canvas'); c.width = o.w; c.height = o.h; const x = c.getContext('2d');
    if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, o.w, o.h); }
    if (o.border) { x.strokeStyle = o.border; x.lineWidth = 10; x.strokeRect(5, 5, o.w - 10, o.h - 10); }
    let size = o.size; const fam = s => `${s}px ${o.font}, Impact, sans-serif`;
    x.font = fam(size); while (x.measureText(txt).width > o.w - 40 && size > 12) { size -= 3; x.font = fam(size); }
    x.fillStyle = o.fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(txt, o.w / 2, o.sub ? o.h * 0.4 : o.h / 2 + 3);
    if (o.sub) { x.font = `600 ${Math.round(o.h * 0.2)}px Rubik, sans-serif`; x.fillStyle = '#f6efe4'; x.fillText(o.sub, o.w / 2, o.h * 0.78); }
    return c;
  };
  U.textTex = (txt, o) => { const t = new THREE.CanvasTexture(U.textCanvas(txt, o)); t.anisotropy = 4; return t; };
  U.sprite = (txt, o, sx, sy) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: U.textTex(txt, o), transparent: true }));
    s.scale.set(sx || 12, sy || 3, 1); return s;
  };
})(window.RB);
