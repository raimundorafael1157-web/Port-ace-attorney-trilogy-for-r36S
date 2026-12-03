'use strict';
// Apresentação ao vivo: pista de notas estilo jogo de ritmo, palco, banda animada, luzes e plateia.
(function (RB) {
  const U = RB.U, D = RB.D, M = RB.M, A = RB.A, G = RB.G = {};
  const LANE_COL = G.LANE_COL = ['#3fdc5a', '#ff3b2f', '#ffd23f', '#3f8cff', '#ff8a1f'];
  const LW = 1.35, STAGE_Z = -74;
  let g = null;
  G.active = () => !!g && !g.done;

  // ---------- gerador do mapa de notas (determinístico pela semente da música)
  G.chart = song => {
    const r = U.rng(song.seed), d = song.d, spb = 60 / song.bpm;
    const body = Math.max(8, Math.round(song.len / (spb * 4))), bars = body + 2;
    const lanes = d === 1 ? 3 : d === 2 ? 4 : 5, grid = d === 1 ? 4 : d === 5 ? 1 : 2;
    const dens = [0, 0.8, 0.55, 0.62, 0.7, 0.42][d], chordP = [0, 0, 0, 0.1, 0.16, 0.2][d];
    const notes = []; let lane = Math.floor(lanes / 2);
    const add = (t, ln, bar) => { const ph = Math.floor((bar - 1) / 2); notes.push({ t, lane: ln, bar, star: ph % 3 === 2, ph }); };
    for (let sec = 0; sec * 8 < body; sec++) {
      const riff = [];
      for (let st = 0; st < 32; st += grid) {
        if (st === 0 || r() < dens) { lane = U.clamp(lane + [-2, -1, -1, 0, 1, 1, 2][Math.floor(r() * 7)], 0, lanes - 1); riff.push({ st, lane, ch: r() < chordP }); }
      }
      for (let rep = 0; rep < 4; rep++) {
        const bar0 = 1 + sec * 8 + rep * 2; if (bar0 > body) break;
        riff.forEach(n => {
          const bar = bar0 + Math.floor(n.st / 16); if (bar > body) return;
          let ln = n.lane; if (rep === 3 && r() < 0.5) ln = U.clamp(ln + (r() < 0.5 ? -1 : 1), 0, lanes - 1);
          const t = (bar0 * 16 + n.st) * spb / 4; add(t, ln, bar);
          if (n.ch) { const l2 = ln + 2 < lanes ? ln + 2 : ln - 2; if (l2 >= 0) add(t, l2, bar); }
        });
      }
    }
    const tEnd = (body + 1) * 4 * spb; add(tEnd, 0, body + 1); add(tEnd, Math.min(2, lanes - 1), body + 1);
    notes.forEach(n => { if (n.bar > body) n.star = false; });
    notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
    const vocal = []; for (let i = 0; i < 8; i++) vocal.push(r() < 0.2 ? null : Math.floor(r() * 4));
    const starCount = {}; notes.forEach(n => { if (n.star) starCount[n.ph] = (starCount[n.ph] || 0) + 1; });
    // pontuação máxima aproximada (para batalhas e estrelas)
    let max = 0; notes.forEach((n, i) => max += 50 * Math.min(4, 1 + Math.floor(i / 10)));
    return { notes, bars, spb, lanes, vocal, starCount, max, end: bars * 4 * spb };
  };

  const THEMES = {
    praca: { bg: 0x2a3446, floor: '#6f8a54', wall: null, lights: ['#ffd23f', '#ff8a1f'] },
    bar: { bg: 0x1a120c, floor: '#4a3020', wall: '#5a3a22', lights: ['#ffb347', '#ff3b2f'] },
    pub: { bg: 0x14161a, floor: '#3a3a40', wall: '#55585e', lights: ['#c9d1d9', '#ff8a1f'] },
    neon: { bg: 0x0d0a14, floor: '#1d1a24', wall: '#24202c', lights: ['#ff2bd6', '#4fd8ff', '#ffd23f'] },
    teatro: { bg: 0x120808, floor: '#3a1d14', wall: '#7a1a14', lights: ['#ffd98a', '#ff3b2f', '#ffd98a'] },
    arena: { bg: 0x0a0d14, floor: '#202530', wall: '#15181f', lights: ['#ff3b2f', '#4fd8ff', '#ffd23f', '#3fdc5a'] },
    garagem: { bg: 0x1c1c20, floor: '#55585e', wall: '#7d8b99', lights: ['#ffe7a8'] },
    estudio: { bg: 0x101418, floor: '#3a2f2a', wall: '#2a3a48', lights: ['#4fd8ff', '#ffe7a8'] },
  };

  // ---------- montagem da cena
  function build(o, ch) {
    const scene = new THREE.Scene(), th = THEMES[o.theme], S = RB.S, L = ch.lanes, HW = L * LW + 0.8;
    scene.background = new THREE.Color(th.bg); scene.fog = new THREE.Fog(th.bg, 45, 120);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 0.55));
    const dl = new THREE.DirectionalLight(0xffffff, 0.45); dl.position.set(5, 20, 10); scene.add(dl);
    const cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 300);
    const floor = U.mesh(U.box(140, 0.2, 130), U.mat(th.floor), 0, -0.6, -40); scene.add(floor);
    if (th.wall) { scene.add(U.mesh(U.box(140, 40, 1), U.mat(th.wall), 0, 19, -86)); [-1, 1].forEach(s => scene.add(U.mesh(U.box(1, 40, 130), U.mat(th.wall), s * 46, 19, -40))); }
    // palco
    const stage = new THREE.Group(); stage.position.z = STAGE_Z; scene.add(stage);
    stage.add(U.mesh(U.box(32, 1.6, 14), U.mat('#1d1a18'), 0, 0.2, 0), U.mesh(U.box(32.2, 0.25, 0.3), U.glow(th.lights[0]), 0, 1.05, 7));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(22, 6.5), new THREE.MeshBasicMaterial({ map: U.textTex(S.bandName.toUpperCase(), { fg: th.lights[0], bg: '#0b0908', sub: o.song.n, h: 180 }) }));
    screen.position.set(0, 10, -7.5); stage.add(screen);
    stage.add(U.mesh(U.box(34, 0.6, 0.6), U.mat('#3a3a40'), 0, 15, 2), U.mesh(U.box(0.6, 15, 0.6), U.mat('#3a3a40'), -16.5, 7.5, 2), U.mesh(U.box(0.6, 15, 0.6), U.mat('#3a3a40'), 16.5, 7.5, 2));
    // refletores (cones aditivos)
    const nSpots = (RB.has('st_lights') ? 6 : 3) + (o.theme === 'arena' ? 2 : 0), spots = [];
    for (let i = 0; i < nSpots; i++) {
      const c = th.lights[i % th.lights.length], piv = new THREE.Group(); piv.position.set(-14 + i * 28 / Math.max(1, nSpots - 1), 15, 2); stage.add(piv);
      const cone = U.mesh(new THREE.ConeGeometry(3.2, 15, 12, 1, true), U.addMat(c, 0.1), 0, -7.5, 0); piv.add(cone, U.mesh(U.box(0.8, 0.8, 0.8), U.glow(c), 0, 0, 0)); spots.push(piv);
    }
    const pls = th.lights.slice(0, 3).map((c, i) => { const p = new THREE.PointLight(U.col(c), 1.1, 45); p.position.set(-10 + i * 10, 9, STAGE_Z + 6); scene.add(p); return p; });
    // banda no palco
    const crew = [];
    const me = M.person(RB.W.lookWithAcc()); M.hold(me, M.guitar(RB.guitar().shape, RB.guitarColor()), 'play'); me.position.set(-3.5, 1.05, 2); stage.add(me); crew.push({ m: me, role: 'me' });
    const ampScale = [0.9, 1.4, 2.0][D.AMPS.findIndex(a => a.id === S.gear.amp)];
    const amp = M.amp(ampScale); amp.position.set(-6, 1.05, -3); stage.add(amp);
    const bandOn = o.mode !== 'busk';
    if (bandOn) S.band.forEach(mb => {
      const p = M.person(mb.look), pos = { bass: [4, 2], gtr2: [-9, 1.5], vocal: [0.5, 4.2], drums: [0, -3] }[mb.role];
      if (mb.role === 'drums') { const riser = U.mesh(U.box(7, 1, 5), U.mat('#2b2b2f'), 0, 1.5, -3.5); stage.add(riser); const kit = M.drums(); kit.position.set(0, 2, -3.4); stage.add(kit); p.position.set(0, 2, -4.6); }
      else { p.position.set(pos[0], 1.05, pos[1]); }
      if (mb.role === 'bass' || mb.role === 'gtr2') { M.hold(p, M.instFor(mb.role), 'play'); const a2 = M.amp(ampScale * 0.9); a2.position.set(pos[0] + 2, 1.05, -3); stage.add(a2); }
      if (mb.role === 'vocal') { const mic = M.mic(); mic.position.set(0.5, 1.05, 5); stage.add(mic); }
      stage.add(p); crew.push({ m: p, role: mb.role });
    });
    // pista de notas
    const hw = U.mesh(U.box(HW, 0.2, 70), U.mat('#121014'), 0, -0.1, -32); scene.add(hw);
    const odGlow = U.mesh(U.box(HW + 0.3, 0.1, 70), U.addMat('#4fd8ff', 0), 0, 0.05, -32); scene.add(odGlow);
    for (let i = 0; i <= L; i++) scene.add(U.mesh(U.box(i === 0 || i === L ? 0.12 : 0.04, 0.05, 70), U.glow(i === 0 || i === L ? '#f6efe4' : '#3a322b'), (i - L / 2) * LW, 0.03, -32));
    const frets = [], flames = [];
    for (let l = 0; l < L; l++) {
      const x = laneX(l, L), m = new THREE.MeshLambertMaterial({ color: U.col(LANE_COL[l]), emissive: U.col(LANE_COL[l]), emissiveIntensity: 0.1 });
      scene.add(U.mesh(U.cyl(0.62, 0.62, 0.1, 10), U.mat('#3a3a40'), x, 0.05, 0));
      const f = U.mesh(U.cyl(0.46, 0.46, 0.14, 10), m, x, 0.1, 0); scene.add(f); frets.push(f);
      const fl = U.mesh(U.cone(0.5, 2.2, 6), U.addMat(LANE_COL[l], 0.85), x, 1.1, 0); fl.visible = false; scene.add(fl); flames.push({ m: fl, t: 0 });
    }
    const beats = []; for (let i = 0; i < 14; i++) { const b = U.mesh(U.box(HW, 0.03, 0.08), U.glow('#f6efe4', 0.22), 0, 0.02, 0); scene.add(b); beats.push(b); }
    // notas
    const nmats = LANE_COL.map(c => new THREE.MeshLambertMaterial({ color: U.col(c), emissive: U.col(c), emissiveIntensity: 0.35 }));
    const starMat = new THREE.MeshLambertMaterial({ color: 0xe8fbff, emissive: 0x4fd8ff, emissiveIntensity: 0.7 }), grey = U.mat('#4a4642');
    const ng = U.cyl(0.5, 0.5, 0.24, 8), cap = U.cyl(0.26, 0.26, 0.3, 8);
    ch.notes.forEach(n => {
      const m = new THREE.Group(); m.add(new THREE.Mesh(ng, n.star ? starMat : nmats[n.lane]), new THREE.Mesh(cap, U.mat('#f6efe4')));
      m.position.set(laneX(n.lane, L), 0.18, -80); m.visible = false; scene.add(m); n.m = m;
    });
    // plateia nas laterais
    const crowd = [];
    const nc = o.mode === 'rehearse' || o.mode === 'record' ? 0 : Math.min(D.VENUES[o.venue].crowd, S.settings.low ? 40 : 96);
    for (let i = 0; i < nc; i++) {
      const p = M.person({ skin: U.pick(D.SKINS), hair: U.ri(0, 3), hairCol: U.pick(D.HAIR_COLORS), shirt: U.pick(D.CLOTH_COLORS), pants: '#2a3140' }, { shadow: false });
      const side = i % 2 ? 1 : -1, x = side * (HW / 2 + 2 + Math.random() * (o.mode === 'busk' ? 5 : 14)), z = -6 - Math.random() * 56;
      p.position.set(x, -0.5, z); p.rotation.y = Math.atan2(-x * 0.3, STAGE_Z - z) + (side > 0 ? 0.3 : -0.3); scene.add(p); crowd.push({ m: p, ph: Math.random() * 6 });
    }
    // fumaça e pirotecnia
    const smoke = []; if (RB.has('st_smoke') && bandOn) for (let i = 0; i < 14; i++) { const s = U.mesh(U.ico(1.6), U.glow('#d8d8e0', 0.12), U.rand(-14, 14), 1.8, STAGE_Z + U.rand(-4, 7)); scene.add(s); smoke.push(s); }
    const pyro = []; if (RB.has('st_pyro') && bandOn) [-13, -7, 7, 13].forEach(x => { const f = U.mesh(U.cone(0.9, 6, 6), U.addMat('#ff8a1f', 0.8), x, 4.2, STAGE_Z + 6.5); f.visible = false; scene.add(f); pyro.push(f); });
    return { scene, cam, frets, flames, beats, crew, crowd, spots, pls, odGlow, smoke, pyro, HW };
  }
  const laneX = (l, L) => (l - (L - 1) / 2) * LW;

  G.resize = () => {
    if (!g) return; const a = innerWidth / innerHeight, c = g.v.cam; c.aspect = a;
    const extra = a < 1 ? (1 / a - 1) * 7 : 0; c.position.set(0, 5.4 + extra * 0.5, 7.4 + extra); c.lookAt(0, -1.6, -16); c.updateProjectionMatrix();
  };

  // ---------- início
  // o = {mode:'show'|'busk'|'rehearse'|'record', venue, song, battle, theme}
  G.start = o => {
    const S = RB.S, song = o.song, ch = G.chart(song);
    o.theme = o.theme || (o.venue ? D.VENUES[o.venue].theme : 'garagem');
    const v = build(o, ch);
    const layers = o.mode === 'busk' ? {} : RB.layers();
    const sg = { bpm: song.bpm, key: song.key, minor: song.minor, prog: song.prog, style: song.style, bars: ch.bars, layers, vocal: ch.vocal };
    g = Object.assign({}, o, { ch, v, sg, score: 0, combo: 0, maxCombo: 0, mult: 1, meter: 0.6, od: 0, odOn: false, hits: 0, misses: 0, first: 0, strum: 0, phFail: {}, phHit: {}, done: false, speed: 9 + song.d * 1.5, win: RB.hitWindow(), flash: 0 });
    g.target = o.battle ? Math.round(ch.max * o.battle.target) : 0;
    G.resize();
    g.start = A.play(sg);
    RB.UI.gigHud(g);
  };

  // ---------- jogabilidade
  const songNow = () => A.now() - g.start;
  function pitch(n) { const sg = g.sg, root = sg.prog[(Math.max(1, n.bar) - 1) % sg.prog.length], sc = sg.minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]; return sg.key + 12 + root + sc[n.lane]; }
  function press(l) {
    if (!g || g.done || l >= g.ch.lanes) return;
    const now = songNow(), N = g.ch.notes; let best = null, bd = 1e9;
    for (let i = g.first; i < N.length; i++) { const n = N[i]; if (n.t - now > g.win) break; if (n.lane !== l || n.hit || n.miss) continue; const d = Math.abs(n.t - now); if (d <= g.win && d < bd) { bd = d; best = n; } }
    g.v.frets[l].material.emissiveIntensity = 1.2;
    if (!best) { // palhetada no vazio
      g.combo = 0; g.mult = 1; g.score = Math.max(0, g.score - 10); g.meter -= 0.02 * RB.meterDrain(); A.dud(); clampMeter(); return;
    }
    best.hit = true; best.m.visible = false; g.hits++; g.combo++; g.maxCombo = Math.max(g.maxCombo, g.combo);
    g.mult = Math.min(4, 1 + Math.floor(g.combo / 10));
    const perfect = bd < 0.035;
    g.score += Math.round(50 * g.mult * (g.odOn ? 2 : 1) * (perfect ? 1.2 : 1));
    g.meter = Math.min(1, g.meter + 0.025); g.strum = 1;
    A.guitar(pitch(best), RB.has('p_dist') || g.song.style === 'metal');
    const f = g.v.flames[l]; f.t = 1; f.m.visible = true;
    if (best.star) { g.phHit[best.ph] = (g.phHit[best.ph] || 0) + 1; if (!g.phFail[best.ph] && g.phHit[best.ph] === g.ch.starCount[best.ph]) { g.od = Math.min(1, g.od + (RB.has('p_wah') ? 0.375 : 0.25)); RB.UI.pop('FRASE-ESTRELA!'); } }
    if (g.combo === 25 || g.combo === 50 || g.combo % 100 === 0) { RB.UI.pop(g.combo + ' NOTAS SEGUIDAS!'); A.cheer(0.25, 1.6); }
  }
  function miss(n) {
    n.miss = true; g.misses++; g.combo = 0; g.mult = 1; g.meter -= 0.065 * RB.meterDrain(); A.dud();
    n.m.children[0].material = U.mat('#4a4642'); if (n.star) g.phFail[n.ph] = true; clampMeter();
  }
  function clampMeter() {
    if (g.meter > 0) return;
    if (g.mode === 'rehearse') { g.meter = 0.05; return; }
    g.meter = 0; finish(true);
  }
  G.input = act => {
    if (!g || g.done) return;
    if (act.startsWith('lane')) press(+act[4]);
    else if (act === 'overdrive') { if (!g.odOn && g.od >= 0.5) { g.odOn = true; A.cheer(0.35, 1.8); RB.UI.pop('OVERDRIVE!'); } }
    else if (act === 'quit') finish(false, true);
  };
  G.held = l => { if (g && g.v.frets[l]) g.v.frets[l].material.emissiveIntensity = Math.max(g.v.frets[l].material.emissiveIntensity, 0.6); };

  function finish(failed, quit) {
    if (g.done) return; g.done = true; A.stop();
    const passed = g.ch.notes.filter(n => n.hit || n.miss).length;
    const total = quit ? Math.max(1, passed) : g.ch.notes.length, acc = g.hits / Math.max(1, g.ch.notes.length);
    const stars = failed || quit ? 0 : acc >= 0.95 ? 5 : acc >= 0.85 ? 4 : acc >= 0.7 ? 3 : acc >= 0.5 ? 2 : 1;
    if (failed) { A.boo(); RB.UI.pop('A GALERA VAIOU!'); } else if (!quit) A.cheer(0.6, 3.2);
    if (!failed && !quit) g.v.pyro.forEach(p => p.visible = true);
    const r = { mode: g.mode, venue: g.venue, song: g.song, acc: quit ? 0 : acc, hits: g.hits, total, stars, failed: failed || quit, quit: !!quit, score: g.score, maxCombo: g.maxCombo, battle: g.battle, battleWin: g.battle ? g.score >= g.target && !failed && !quit : false, target: g.target };
    setTimeout(() => { const res = r; g = null; RB.onGigEnd(res); }, quit ? 200 : 1900);
  }

  // ---------- quadro a quadro
  G.update = dt => {
    if (!g) return; const v = g.v, now = songNow(), N = g.ch.notes, L = g.ch.lanes, spb = g.ch.spb;
    if (!g.done) {
      for (let i = g.first; i < N.length; i++) {
        const n = N[i], z = -(n.t - now) * g.speed;
        if (z < -66) break;
        if (!n.hit && !n.miss && now - n.t > g.win) miss(n);
        if (g.done) return;
        n.m.visible = !n.hit && z < 4; n.m.position.z = z;
        if (n.star && !n.hit) n.m.rotation.y += dt * 3;
        if ((n.hit || n.miss) && z > 4 && i === g.first) g.first++;
      }
      if (g.odOn) { g.od -= dt * 0.075 / (RB.has('p_delay') ? 1.4 : 1); if (g.od <= 0) { g.od = 0; g.odOn = false; } }
      if (now > g.ch.end + 0.4) finish(false);
    }
    // batidas na pista
    const b0 = Math.ceil(now / spb); v.beats.forEach((b, i) => { const z = -((b0 + i) * spb - now) * g.speed; b.position.z = z; b.visible = z > -66 && z < 0.5 && (b0 + i) >= 4; b.scale.y = (b0 + i) % 4 === 0 ? 3 : 1; });
    v.frets.forEach(f => f.material.emissiveIntensity = Math.max(0.1, f.material.emissiveIntensity - dt * 5));
    v.flames.forEach(f => { if (f.t > 0) { f.t -= dt * 4; f.m.scale.set(1, 0.4 + (1 - f.t), 1); f.m.material.opacity = Math.max(0, f.t); if (f.t <= 0) f.m.visible = false; } });
    v.odGlow.material.opacity = g.odOn ? 0.25 + Math.sin(now * 12) * 0.08 : 0;
    // animações do palco
    const beat = now / spb, ph = beat * Math.PI * 2, hype = g.meter;
    g.strum = Math.max(0, g.strum - dt * 6);
    v.crew.forEach((c, i) => {
      const u = c.m.userData; u.head.rotation.x = Math.max(0, Math.sin(ph + i)) * 0.35;
      if (c.role === 'me') u.armL.rotation.x = -1.1 + g.strum * 0.7;
      else if (c.role === 'drums') { u.armL.rotation.x = -1.3 + Math.sin(ph * 2) * 0.5; u.armR.rotation.x = -1.3 - Math.sin(ph * 2) * 0.5; }
      else if (c.role === 'vocal') { u.armR.rotation.x = -2.2 + Math.sin(ph / 2) * 0.4; u.armL.rotation.x = -0.4 - Math.max(0, Math.sin(ph / 4)) * 1.2; }
      else u.armL.rotation.x = -1.1 + Math.abs(Math.sin(ph)) * 0.5;
      c.m.position.y = (c.role === 'drums' ? 2 : 1.05) + Math.max(0, Math.sin(ph)) * (g.odOn ? 0.25 : 0.06);
    });
    const jump = hype > 0.75 ? 0.55 : hype > 0.45 ? 0.25 : 0.04;
    v.crowd.forEach(c => {
      const u = c.m.userData, s = Math.sin(ph + c.ph);
      c.m.position.y = -0.5 + Math.max(0, s) * jump;
      const up = hype > 0.7 || g.odOn; u.armL.rotation.x = up ? -2.8 + s * 0.2 : hype < 0.3 ? 0 : -0.5; u.armR.rotation.x = up ? -2.8 - s * 0.2 : hype < 0.3 ? 0 : -0.5;
      u.head.rotation.y = hype < 0.3 ? Math.sin(now * 3 + c.ph) * 0.5 : 0;
    });
    v.spots.forEach((s, i) => { s.rotation.z = Math.sin(now * 0.9 + i * 1.7) * 0.45; s.rotation.x = Math.sin(now * 0.7 + i) * 0.25; });
    v.pls.forEach((p, i) => p.intensity = 0.6 + Math.max(0, Math.sin(ph + i * 2)) * (0.6 + hype));
    v.smoke.forEach((s, i) => { s.position.x += Math.sin(now * 0.3 + i) * dt * 0.6; s.position.y = 1.8 + Math.sin(now * 0.5 + i) * 0.4; });
    v.pyro.forEach((p, i) => { if (g.odOn) p.visible = true; else if (!g.done) p.visible = false; if (p.visible) p.scale.y = 0.7 + Math.random() * 0.6; });
    RB.UI.gigTick(g, now);
  };
  G.render = r => { if (g) r.render(g.v.scene, g.v.cam); };
  G.lanes = () => g ? g.ch.lanes : 5;
  G.debug = () => g;
})(window.RB);
