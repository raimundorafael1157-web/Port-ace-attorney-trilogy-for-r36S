'use strict';
// Mundo aberto: cidade low poly, jogador em terceira pessoa, colisões, pedestres, carros,
// candidatos a integrantes, pontos de interação, câmera e minimapa.
(function (RB) {
  const U = RB.U, D = RB.D, M = RB.M, W = RB.W = {};
  const BL = 50, LIM = 163;
  const LOCS = W.LOCS = [
    { id: 'home', n: 'Casa', sub: 'descansar · salvar', b: [-1, 0], c: '#c98a4b', kind: 'house' },
    { id: 'garagem', n: 'Garagem de Ensaio', sub: 'ensaiar com a banda', b: [-2, 0], c: '#9aa3ad', kind: 'garage' },
    { id: 'praca', n: 'Praça Central', sub: 'tocar na rua', b: [0, 0], c: '#5dbb63', kind: 'plaza' },
    { id: 'loja', n: 'Loja Volume Máximo', sub: 'instrumentos', b: [-1, -1], c: '#ff3b2f', kind: 'shop' },
    { id: 'roupas', n: 'Brechó Palco', sub: 'roupas e visual', b: [0, -1], c: '#ff8a1f', kind: 'shop' },
    { id: 'estudio', n: 'Estúdio Eco', sub: 'gravar músicas', b: [-2, 1], c: '#4fd8ff', kind: 'studio' },
    { id: 'bar', n: 'Bar do Zé', sub: 'shows pequenos', b: [1, 0], c: '#ffd23f', kind: 'venue' },
    { id: 'pub', n: 'Pub Ferro Velho', sub: 'shows', b: [1, 1], c: '#c9d1d9', kind: 'venue' },
    { id: 'neon', n: 'Casa de Shows Neon', sub: 'shows grandes', b: [2, -1], c: '#ff2bd6', kind: 'venue' },
    { id: 'teatro', n: 'Teatro Municipal', sub: 'shows de prestígio', b: [-3, -2], c: '#e3b778', kind: 'venue' },
    { id: 'arena', n: 'Festival Arena', sub: 'o maior palco', b: [1, -3], c: '#ff3b2f', kind: 'arena' },
  ];
  const locAt = {}; LOCS.forEach(l => locAt[l.b.join(',')] = l);
  let scene, cam, sun, cols = [], inter = [], npcs = [], cars = [], candMeshes = [], band = [], markers = [], wallMats = [], mapCache = null;
  W.yaw = 0; W.pitch = 0.42; W.dist = 11;

  const door = l => new THREE.Vector3(l.b[0] * BL + 25, 0, (l.b[1] + 1) * BL - (l.kind === 'plaza' ? 23 : 7.5));
  W.locPos = id => { const l = LOCS.find(x => x.id === id), p = door(l); p.z += 1.5; return p; };
  W.loc = id => LOCS.find(x => x.id === id);

  W.init = () => {
    scene = W.scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xb8704e, 70, 280);
    cam = W.cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.5, 700);
    // céu em degradê (pôr do sol)
    const sg = new THREE.SphereGeometry(500, 16, 10), cs = [], top = new THREE.Color(0x22344d), hor = new THREE.Color(0xb8704e), glowC = new THREE.Color(0xe9a15f);
    for (let i = 0; i < sg.attributes.position.count; i++) { const y = sg.attributes.position.getY(i) / 500; const c = y < 0.08 ? hor.clone().lerp(glowC, Math.max(0, y) / 0.08) : glowC.clone().lerp(top, Math.min(1, (y - 0.08) / 0.5)); cs.push(c.r, c.g, c.b); }
    sg.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
    scene.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
    const sunDisc = U.mesh(new THREE.CircleGeometry(26, 20), new THREE.MeshBasicMaterial({ color: 0xffd98a, fog: false }), -420, 40, -160); sunDisc.lookAt(0, 0, 0); scene.add(sunDisc);
    scene.add(new THREE.HemisphereLight(0xffe2c4, 0x3a2f33, 0.78));
    sun = new THREE.DirectionalLight(0xffb27a, 0.85); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 }); sun.shadow.bias = -0.0015;
    scene.add(sun, sun.target);
    buildGround(); buildCity(); buildPeople(); buildCars();
    W.player = null; W.rebuildPlayer();
    const s = RB.S; if (s.pos) W.player.position.set(s.pos[0], 0, s.pos[1]); else W.player.position.copy(W.locPos('home'));
    W.rebuildBand(); W.refreshCands(); W.snapCam();
  };

  // ---------- chão, ruas, postes
  function buildGround() {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), U.mat('#4f6b39')); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
    const a = new THREE.Mesh(new THREE.PlaneGeometry(2 * LIM + 10, 2 * LIM + 10), U.mat('#2e2c30')); a.rotation.x = -Math.PI / 2; a.position.y = 0.02; a.receiveShadow = true; scene.add(a);
    const dash = [], ROADS = []; for (let r = -150; r <= 150; r += BL) ROADS.push(r);
    ROADS.forEach(r => { for (let t = -160; t <= 160; t += 5) { const m = ((t % BL) + BL) % BL; if (m < 9 || m > 41) continue; dash.push([r, t, 0], [t, r, 1]); } });
    const dm = new THREE.InstancedMesh(U.box(0.3, 0.02, 2.2), U.glow('#e8c64a'), dash.length), o = new THREE.Object3D();
    dash.forEach((d, i) => { o.position.set(d[0], 0.04, d[1]); o.rotation.y = d[2] ? Math.PI / 2 : 0; o.updateMatrix(); dm.setMatrixAt(i, o.matrix); }); scene.add(dm);
    const poles = []; ROADS.forEach(x => ROADS.forEach(z => [[-7.5, -7.5], [7.5, 7.5]].forEach(c => poles.push([x + c[0], z + c[1]]))));
    const pm = new THREE.InstancedMesh(U.cyl(0.12, 0.15, 6, 5), U.mat('#3a3a40'), poles.length), lm = new THREE.InstancedMesh(U.box(0.7, 0.25, 0.7), U.glow('#ffe7a8'), poles.length);
    poles.forEach((p, i) => { o.rotation.y = 0; o.position.set(p[0], 3, p[1]); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); o.position.set(p[0], 6.05, p[1]); o.updateMatrix(); lm.setMatrixAt(i, o.matrix); });
    scene.add(pm, lm);
  }

  // ---------- cidade
  function winTex(lit, r) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = lit ? '#000' : '#fff'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      if (!lit) { x.fillStyle = '#3a444e'; x.fillRect(i * 32 + 8, j * 32 + 7, 16, 18); }
      else if (r() < 0.42) { x.fillStyle = '#ffcf7a'; x.fillRect(i * 32 + 8, j * 32 + 7, 16, 18); }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function wallBox(w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) { const su = (f < 2 ? d : w) / 12, sv = h / 12; for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); } }
    return g;
  }
  function building(x, z, w, d, h, mi) {
    const m = wallMats[mi % wallMats.length], b = new THREE.Mesh(wallBox(w, h, d), [m.wall, m.wall, m.roof, m.roof, m.wall, m.wall]);
    b.position.set(x, h / 2 + 0.2, z); b.castShadow = true; b.receiveShadow = true; scene.add(b);
    if (h > 14) scene.add(U.mesh(U.box(2.5, 1.6, 2.5), U.mat('#6b6b70'), x + w * 0.2, h + 1, z - d * 0.2));
    cols.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  }
  function solid(mesh, w, d) { scene.add(mesh); mesh.castShadow = true; mesh.receiveShadow = true; cols.push({ x0: mesh.position.x - w / 2, x1: mesh.position.x + w / 2, z0: mesh.position.z - d / 2, z1: mesh.position.z + d / 2 }); }
  function sign(txt, w, h, fg, bg, x, y, z) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: U.textTex(txt, { fg, bg, border: fg, w: 512, h: Math.round(512 * h / w) }) })); p.position.set(x, y, z); scene.add(p); return p; }

  function buildCity() {
    const r = U.rng(2024), lit = winTex(true, r), base = winTex(false, r);
    ['#c9b79c', '#a35d48', '#7d8b99', '#d6c6a8', '#8c6d5a', '#6c7d6a', '#b8a27a', '#9c5f6b'].forEach(c => wallMats.push({
      wall: new THREE.MeshLambertMaterial({ color: U.col(c), map: base, emissive: 0xffffff, emissiveMap: lit, emissiveIntensity: 0.85 }), roof: U.mat(new THREE.Color(U.col(c)).multiplyScalar(0.55).getHex()),
    }));
    const trees = [];
    for (let i = -3; i <= 2; i++) for (let j = -3; j <= 2; j++) {
      const x0 = i * BL, z0 = j * BL, cx = x0 + 25, cz = z0 + 25, l = locAt[i + ',' + j];
      const slab = new THREE.Mesh(U.box(38, 0.2, 38), U.mat(l && l.kind === 'plaza' ? '#9c9486' : '#8d8880')); slab.position.set(cx, 0.1, cz); slab.receiveShadow = true; scene.add(slab);
      if (l) { buildLoc(l, cx, cz, trees); continue; }
      if (r() < 0.2) { const pk = U.mesh(U.box(34, 0.05, 34), U.mat('#5b8a3e'), cx, 0.22, cz); pk.receiveShadow = true; scene.add(pk); for (let k = 0; k < 9; k++) trees.push([cx + (r() - 0.5) * 28, cz + (r() - 0.5) * 28, 0.8 + r() * 0.6]); continue; }
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => {
        if (r() < 0.12) { trees.push([cx + q[0] * 8, cz + q[1] * 8, 1]); return; }
        const w = 12 + r() * 4, d = 12 + r() * 4, h = 6 + Math.pow(r(), 1.6) * 30;
        building(cx + q[0] * 8, cz + q[1] * 8, w, d, h, Math.floor(r() * 8));
      });
    }
    for (let k = 0; k < 220; k++) { const a = r() * Math.PI * 2, d = LIM + 10 + r() * 60; trees.push([Math.cos(a) * d, Math.sin(a) * d, 1 + r()]); }
    const o = new THREE.Object3D(), tm = new THREE.InstancedMesh(U.cyl(0.25, 0.35, 2.4, 5), U.mat('#5a3a22'), trees.length), cm = new THREE.InstancedMesh(U.ico(1.9), new THREE.MeshLambertMaterial({ color: 0xffffff }), trees.length);
    trees.forEach((t, i) => { o.position.set(t[0], 1.2 * t[2], t[1]); o.scale.setScalar(t[2]); o.rotation.y = i; o.updateMatrix(); tm.setMatrixAt(i, o.matrix); o.position.y = 3.4 * t[2]; o.updateMatrix(); cm.setMatrixAt(i, o.matrix); cm.setColorAt(i, new THREE.Color().setHSL(0.24 + r() * 0.08, 0.45, 0.3 + r() * 0.12)); });
    tm.castShadow = cm.castShadow = true; scene.add(tm, cm);
    // morros no horizonte
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, h = 40 + r() * 50; const hill = U.mesh(U.cone(60 + r() * 30, h, 5), U.mat('#5f5a4a'), Math.cos(a) * 340, h / 2 - 2, Math.sin(a) * 340); scene.add(hill); }
  }

  function buildLoc(l, cx, cz, trees) {
    const fz = cz + 25 - 11, c = l.c; let topY = 12;
    if (l.kind === 'plaza') {
      const st = U.mesh(U.box(12, 1, 7), U.mat('#6b4a32'), cx, 0.7, cz - 4); solid(st, 12, 7);
      scene.add(U.mesh(U.box(12.4, 0.2, 7.4), U.mat('#c8371e'), cx, 1.25, cz - 4));
      const fo = U.mesh(U.cyl(3, 3.3, 1, 10), U.mat('#9a9184'), cx, 0.7, cz + 10); solid(fo, 5.5, 5.5); scene.add(U.mesh(U.cyl(2.6, 2.6, 0.1, 10), U.glow('#4fa3c7'), cx, 1.2, cz + 10));
      const cart = U.mesh(U.box(3, 2, 1.8), U.mat('#e8b923'), cx + 13, 1.2, cz + 12); solid(cart, 3, 1.8); scene.add(U.mesh(U.box(3.4, 0.2, 2.4), U.mat('#c8371e'), cx + 13, 3.2, cz + 12), U.mesh(U.cyl(0.06, 0.06, 1.1, 4), U.mat('#555'), cx + 13, 2.6, cz + 12));
      inter.push({ type: 'food', pos: new THREE.Vector3(cx + 13, 0, cz + 14.5), r: 2.6, label: 'Carrinho de cachorro-quente' });
      [[-14, -14], [14, -14], [-14, 4], [-12, 14]].forEach(p => trees.push([cx + p[0], cz + p[1], 1.1]));
      topY = 8;
    } else if (l.kind === 'house') {
      const b = U.mesh(U.box(16, 7, 12), U.mat('#e0cfa8'), cx, 3.7, fz - 6); solid(b, 16, 12);
      const roof = U.mesh(U.cone(11.5, 5, 4), U.mat('#8a3a2a'), cx, 9.7, fz - 6); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.75; scene.add(roof);
      scene.add(U.mesh(U.box(2.2, 3.6, 0.2), U.mat('#5a3a22'), cx, 2, fz + 0.05), U.mesh(U.box(2, 1.6, 0.2), U.glow('#ffcf7a'), cx - 5, 4, fz + 0.05), U.mesh(U.box(2, 1.6, 0.2), U.glow('#ffcf7a'), cx + 5, 4, fz + 0.05));
      topY = 14;
    } else if (l.kind === 'garage') {
      const b = U.mesh(U.box(14, 6, 12), U.mat('#7d8b99'), cx, 3.2, fz - 6); solid(b, 14, 12);
      for (let k = 0; k < 6; k++) scene.add(U.mesh(U.box(9, 0.55, 0.2), U.mat(k % 2 ? '#c9ced4' : '#aeb5bd'), cx, 0.6 + k * 0.62, fz + 0.05));
      sign('ENSAIO', 9, 1.6, c, '#15120f', cx, 5.3, fz + 0.12); topY = 10;
    } else if (l.kind === 'arena') {
      const a = U.mesh(U.cyl(15, 16, 13, 14), U.mat('#5a5560'), cx, 6.7, cz); solid(a, 28, 28);
      scene.add(U.mesh(U.cyl(15.3, 15.3, 1, 14), U.glow(c), cx, 13.2, cz));
      sign('FESTIVAL ARENA', 18, 3.4, '#ffd23f', '#15120f', cx, 9.5, cz + 15.6); topY = 20;
      scene.add(U.mesh(U.box(4, 5, 0.3), U.mat('#15120f'), cx, 2.7, cz + 15.6));
    } else {
      const h = l.id === 'teatro' ? 16 : l.id === 'neon' ? 13 : l.kind === 'shop' ? 8 : 9;
      building(cx, fz - 12, 26, 24, h, l.id.length);
      sign(l.n.toUpperCase(), 18, 3.2, c, '#15120f', cx, h - 1.6, fz + 0.25);
      scene.add(U.mesh(U.box(3.2, 4.2, 0.3), U.mat('#15120f'), cx, 2.3, fz + 0.1));
      const aw = U.mesh(U.box(10, 0.4, 2.4), U.mat(c), cx, 4.9, fz + 1.2); aw.castShadow = true; scene.add(aw);
      if (l.kind === 'shop') { scene.add(U.mesh(U.box(6, 3, 0.2), U.glow('#ffe7b0'), cx - 8, 2.3, fz + 0.12), U.mesh(U.box(6, 3, 0.2), U.glow('#ffe7b0'), cx + 8, 2.3, fz + 0.12)); }
      if (l.id === 'teatro') [-10, -5, 5, 10].forEach(x => { const col = U.mesh(U.cyl(0.7, 0.7, 10, 6), U.mat('#efe3c8'), cx + x, 5.2, fz + 2); solid(col, 1.4, 1.4); });
      topY = h + 5;
    }
    // marcador de entrada: anel + feixe de luz
    const p = door(l);
    const ring = U.mesh(new THREE.TorusGeometry(1.6, 0.14, 4, 20), U.glow(c), p.x, 0.3, p.z); ring.rotation.x = Math.PI / 2; scene.add(ring);
    const beam = U.mesh(new THREE.CylinderGeometry(1.3, 1.3, 16, 12, 1, true), U.addMat(c, 0.13), p.x, 8, p.z); scene.add(beam);
    const lab = U.sprite(l.n, { fg: c, bg: 'rgba(21,18,15,.82)', sub: l.sub, h: 160 }, 15, 4.7); lab.position.set(cx, topY + 4, l.kind === 'plaza' ? cz - 4 : fz - 6); scene.add(lab);
    markers.push({ l, ring, beam });
    inter.push({ type: 'loc', id: l.id, pos: p, r: 2.6, label: l.n });
  }

  // ---------- pedestres e carros
  function randomLook() { return { skin: U.pick(D.SKINS), hair: U.ri(0, 3), hairCol: U.pick(D.HAIR_COLORS.slice(0, 4)), shirt: U.pick(D.CLOTH_COLORS), pants: U.pick(['#2a3140', '#15120f', '#5b5047', '#6b4a32']) }; }
  function buildPeople() {
    const n = RB.S.settings.low ? 16 : 34;
    for (let i = 0; i < n; i++) {
      const p = M.person(randomLook(), { shadow: false }); scene.add(p);
      const a = [U.ri(-3, 3), U.ri(-3, 3)], ox = U.pick([-8.5, 8.5]), oz = U.pick([-8.5, 8.5]);
      const np = { m: p, a, b: a.slice(), t: 1, ox, oz, sp: U.rand(2.5, 4.2) }; npcs.push(np); nextLeg(np); np.t = Math.random();
    }
  }
  function nextLeg(n) { n.a = n.b; const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => [n.a[0] + d[0], n.a[1] + d[1]]).filter(p => Math.abs(p[0]) <= 3 && Math.abs(p[1]) <= 3); n.b = U.pick(opts); n.t = 0; }
  function buildCars() {
    const n = RB.S.settings.low ? 5 : 10;
    for (let i = 0; i < n; i++) {
      const m = M.car(U.pick(['#c8371e', '#2d6cdf', '#e8b923', '#f4f1ea', '#2fa84f', '#15120f'])); scene.add(m);
      const axis = i % 2 ? 'x' : 'z', dir = U.pick([1, -1]), line = U.ri(-3, 3) * BL;
      cars.push({ m, axis, dir, line, off: (axis === 'z' ? dir : -dir) * 3, s: U.rand(-160, 160), v: 0, max: U.rand(9, 14) });
    }
  }

  // ---------- personagem e banda
  W.lookWithAcc = () => Object.assign({}, RB.S.look, { acc: RB.S.gear.acc });
  W.rebuildPlayer = () => {
    const old = W.player, p = M.person(W.lookWithAcc());
    M.hold(p, M.guitar(RB.guitar().shape, RB.guitarColor()), 'back');
    if (old) { p.position.copy(old.position); p.rotation.y = old.rotation.y; scene.remove(old); }
    W.player = p; scene.add(p);
  };
  W.rebuildBand = () => {
    band.forEach(b => scene.remove(b.m)); band = [];
    RB.S.band.forEach((mb, i) => {
      const m = M.person(mb.look); const inst = M.instFor(mb.role); if (inst) M.hold(m, inst, 'back');
      m.position.copy(W.player.position).add(new THREE.Vector3(-1.5 - i * 1.2, 0, 2 + i * 1.5)); scene.add(m); band.push({ m, id: mb.id });
    });
  };
  W.refreshCands = () => {
    candMeshes.forEach(c => scene.remove(c.g)); candMeshes = []; inter = inter.filter(x => x.type !== 'cand');
    RB.S.cands.forEach(c => {
      if (!c.spot) return; const l = LOCS.find(x => x.id === c.spot), p = door(l).add(new THREE.Vector3(5.5, 0, 2.5));
      const g = new THREE.Group(), m = M.person(c.look); const inst = M.instFor(c.role); if (inst) M.hold(m, inst, 'back');
      g.add(m); const tag = U.sprite('MÚSICO', { fg: '#15120f', bg: '#ffd23f', sub: null, h: 110, size: 54 }, 3.2, 0.7); tag.position.y = 3.5; g.add(tag);
      g.position.copy(p); g.rotation.y = 0.4; scene.add(g); candMeshes.push({ g, m, c });
      inter.push({ type: 'cand', id: c.id, pos: p, r: 2.4, label: `${D.ROLES[c.role].n}: ${c.name}` });
    });
  };

  // ---------- colisão círculo x caixas
  function collide(p, r) {
    for (const c of cols) {
      const nx = U.clamp(p.x, c.x0, c.x1), nz = U.clamp(p.z, c.z0, c.z1), dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); p.x = nx + dx / d * r; p.z = nz + dz / d * r; }
      else { const a = [p.x - c.x0, c.x1 - p.x, p.z - c.z0, c.z1 - p.z], m = Math.min(...a), k = a.indexOf(m); if (k === 0) p.x = c.x0 - r; else if (k === 1) p.x = c.x1 + r; else if (k === 2) p.z = c.z0 - r; else p.z = c.z1 + r; }
    }
    p.x = U.clamp(p.x, -LIM, LIM); p.z = U.clamp(p.z, -LIM, LIM);
  }
  const angLerp = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };

  W.snapCam = () => { W.camUpdate(1); };
  W.camUpdate = t => {
    const p = W.player.position, tx = p.x, tz = p.z, ch = Math.cos(W.pitch), d = W.dist * (cam.aspect < 1 ? 1.5 : 1);
    const want = new THREE.Vector3(tx + Math.sin(W.yaw) * d * ch, 2 + Math.sin(W.pitch) * d, tz + Math.cos(W.yaw) * d * ch);
    cam.position.lerp(want, t); cam.lookAt(tx, 2.2, tz);
  };

  let clock = 0;
  W.update = (dt, mv, run) => {
    clock += dt; const P = W.player, pos = P.position;
    // movimento relativo à câmera
    const sy = Math.sin(W.yaw), cy = Math.cos(W.yaw);
    let dx = cy * mv.x - sy * mv.z, dz = -sy * mv.x - cy * mv.z; const len = Math.hypot(dx, dz);
    if (len > 1) { dx /= len; dz /= len; }
    const sp = (run ? 19 : 11) * Math.min(1, len);
    if (len > 0.08) { pos.x += dx * sp * dt; pos.z += dz * sp * dt; P.rotation.y = angLerp(P.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 12)); M.walk(P, dt, sp); }
    else M.walk(P, dt, 0);
    collide(pos, 0.7);
    // banda segue em fila
    let lead = pos;
    band.forEach(b => {
      const m = b.m.position, vx = lead.x - m.x, vz = lead.z - m.z, d = Math.hypot(vx, vz);
      if (d > 2.6) { const s = Math.min((d - 2.6) * 4, 20); m.x += vx / d * s * dt; m.z += vz / d * s * dt; b.m.rotation.y = angLerp(b.m.rotation.y, Math.atan2(vx, vz), Math.min(1, dt * 10)); M.walk(b.m, dt, s); }
      else M.walk(b.m, dt, 0);
      lead = m;
    });
    // pedestres
    const fanMode = RB.S.fans >= 60;
    npcs.forEach(n => {
      const ax = n.a[0] * BL + n.ox, az = n.a[1] * BL + n.oz, bx = n.b[0] * BL + n.ox, bz = n.b[1] * BL + n.oz, L = BL;
      const m = n.m, near = fanMode && Math.hypot(m.position.x - pos.x, m.position.z - pos.z) < 7;
      if (near) { m.rotation.y = Math.atan2(pos.x - m.position.x, pos.z - m.position.z); M.walk(m, dt, 0); m.userData.armR.rotation.x = -2.7 + Math.sin(clock * 10) * 0.3; return; }
      n.t += n.sp * dt / L; if (n.t >= 1) nextLeg(n);
      m.position.set(U.lerp(ax, bx, Math.min(1, n.t)), 0, U.lerp(az, bz, Math.min(1, n.t)));
      m.rotation.y = Math.atan2(bx - ax, bz - az); M.walk(m, dt, n.sp);
    });
    // carros param se o jogador estiver na frente
    cars.forEach(c => {
      const cx = c.axis === 'x' ? c.s : c.line + c.off, cz = c.axis === 'z' ? c.s : c.line + c.off;
      const along = (c.axis === 'x' ? pos.x - cx : pos.z - cz) * c.dir, lat = Math.abs(c.axis === 'x' ? pos.z - cz : pos.x - cx);
      const block = along > 0 && along < 9 && lat < 2.4;
      c.v = U.lerp(c.v, block ? 0 : c.max, Math.min(1, dt * (block ? 6 : 1)));
      c.s += c.v * c.dir * dt; if (c.s > 175) c.s = -175; if (c.s < -175) c.s = 175;
      c.m.position.set(c.axis === 'x' ? c.s : c.line + c.off, 0, c.axis === 'z' ? c.s : c.line + c.off);
      c.m.rotation.y = c.axis === 'z' ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    });
    // marcadores (cinza quando bloqueado)
    markers.forEach((k, i) => { k.ring.rotation.z = clock * 1.5; const s = 1 + Math.sin(clock * 3 + i) * 0.08; k.ring.scale.set(s, s, 1); });
    candMeshes.forEach((c, i) => { c.m.userData.head.rotation.y = Math.sin(clock * 0.8 + i) * 0.5; c.g.children[1].position.y = 3.5 + Math.sin(clock * 3 + i) * 0.12; });
    // sombra acompanha o jogador
    sun.position.set(pos.x - 40, 70, pos.z + 30); sun.target.position.set(pos.x, 0, pos.z);
    W.camUpdate(Math.min(1, dt * 6));
    // interação mais próxima
    let best = null, bd = 1e9;
    inter.forEach(it => { const d = Math.hypot(it.pos.x - pos.x, it.pos.z - pos.z); if (d < it.r && d < bd) { bd = d; best = it; } });
    return best;
  };
  W.refreshMarkers = () => markers.forEach(k => {
    const v = D.VENUES[k.l.id === 'praca' ? 'praca' : k.l.id]; const locked = v && RB.S.fans < v.fans;
    k.beam.material.color.set(locked ? 0x777777 : U.col(k.l.c)); k.beam.material.opacity = locked ? 0.06 : 0.14;
  });
  W.teleport = id => { const p = W.locPos(id); W.player.position.copy(p); W.player.rotation.y = 0; band.forEach((b, i) => b.m.position.set(p.x - 1.5 - i, 0, p.z + 2 + i)); W.yaw = 0; W.snapCam(); };
  W.setShadows = (renderer, on) => { renderer.shadowMap.enabled = on; sun.castShadow = on; scene.traverse(o => { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); } }); };

  // ---------- mapa (minimapa e mapa grande)
  W.drawMap = (cv, big) => {
    const x = cv.getContext('2d'), S = cv.width, k = S / (2 * LIM + 14), tx = v => (v + LIM + 7) * k;
    if (!mapCache || mapCache.width !== S) {
      mapCache = document.createElement('canvas'); mapCache.width = mapCache.height = S; const m = mapCache.getContext('2d');
      m.fillStyle = '#2e2c30'; m.fillRect(0, 0, S, S);
      for (let i = -3; i <= 2; i++) for (let j = -3; j <= 2; j++) { const l = locAt[i + ',' + j]; m.fillStyle = l ? (l.kind === 'plaza' ? '#6f8a54' : '#5b5047') : '#4a4642'; m.fillRect(tx(i * BL + 6), tx(j * BL + 6), 38 * k, 38 * k); }
      LOCS.forEach(l => { m.fillStyle = l.c; const p = door(l); m.fillRect(tx(p.x) - 7 * k * 1.4, tx(p.z) - 16 * k * 1.4, 14 * k * 1.4, 12 * k * 1.4); });
    }
    x.drawImage(mapCache, 0, 0);
    x.font = `700 ${big ? 13 : 11}px Rubik, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (big) LOCS.forEach(l => { const p = door(l), up = l.b[0] % 2 !== 0, ly = up ? tx(p.z) - 16 * k * 1.4 - 12 : tx(p.z) + 12; x.fillStyle = 'rgba(21,18,15,.85)'; const w = x.measureText(l.n).width + 8; x.fillRect(tx(p.x) - w / 2, ly - 8, w, 16); x.fillStyle = l.c; x.fillText(l.n, tx(p.x), ly); });
    RB.S.cands.forEach(c => { if (!c.spot) return; const p = door(W.loc(c.spot)); x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(tx(p.x + 5.5), tx(p.z + 2.5), big ? 5 : 4, 0, 7); x.fill(); });
    const pp = W.player.position; x.save(); x.translate(tx(pp.x), tx(pp.z)); x.rotate(-W.player.rotation.y + Math.PI);
    x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -9); x.lineTo(6, 7); x.lineTo(-6, 7); x.closePath(); x.stroke(); x.fill(); x.restore();
  };
})(window.RB);
