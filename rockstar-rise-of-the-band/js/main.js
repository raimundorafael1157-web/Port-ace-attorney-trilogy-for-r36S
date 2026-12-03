'use strict';
// Inicialização, laço principal e troca de modos (título, cidade, apresentação).
(function (RB) {
  const U = RB.U, D = RB.D, W = RB.W, G = RB.G, UI = RB.UI, I = RB.I, A = RB.A, $ = U.$;
  const canvas = $('gl');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { document.body.innerHTML = '<p style="padding:24px;font:18px sans-serif;color:#fff">Este navegador não conseguiu iniciar o WebGL, necessário para o jogo 3D.</p>'; return; }
  RB.renderer = renderer; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  RB.mode = 'title';
  let near = null;

  function resize() {
    const low = RB.S && RB.S.settings.low;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 0.8 : 1.5)); renderer.setSize(innerWidth, innerHeight, false);
    if (W.cam) { W.cam.aspect = innerWidth / innerHeight; W.cam.updateProjectionMatrix(); }
    G.resize();
  }
  addEventListener('resize', resize);
  RB.applySettings = () => { resize(); if (W.scene) W.setShadows(renderer, RB.S.settings.shadows && !RB.S.settings.low); };
  RB.afterChange = () => {
    RB.checkMissions().forEach(m => { UI.toast('Missão cumprida: ' + m.n, 3200); A.fanfare(); });
    if (W.scene) { W.rebuildPlayer(); W.refreshMarkers(); }
    UI.hud(near); UI.refresh();
  };

  function show(world) {
    ['hud', 'goal', 'mini', 'bPhone'].forEach(id => $(id).classList.toggle('hide', !world));
    $('touch').classList.toggle('hide', !(world && I.isTouch));
    $('gig').classList.toggle('hide', world);
    if (!world) $('prompt').classList.add('hide');
  }
  RB.startGig = o => {
    UI.closeAll(); RB.mode = 'gig'; show(false); A.init(); G.start(o);
  };
  RB.onGigEnd = r => {
    const out = RB.applyResult(r), done = RB.checkMissions();
    if (done.length) A.fanfare();
    RB.mode = 'world'; show(true); W.refreshMarkers(); RB.save();
    UI.results(r, out, done); UI.hud(near);
  };

  // ---------- entrada
  I.setHandler(a => {
    if (RB.mode === 'title') return;
    if (UI.isOpen()) return UI.action(a);
    if (RB.mode === 'gig') return G.input(a);
    if (a === 'ok' && near) interact(near);
    else if (a === 'phone') UI.phone(0);
    else if (a === 'map') UI.phone(4);
  });
  function interact(it) {
    A.init();
    if (it.type === 'loc') UI.openLoc(it.id);
    else if (it.type === 'cand') UI.openCand(it.id);
    else if (it.type === 'food') UI.openFood();
  }
  I.initDrag(canvas, dx => { if (RB.mode !== 'gig') W.yaw -= dx * 0.006; });
  $('bPhone').addEventListener('click', () => { if (RB.mode === 'world' && !UI.isOpen()) UI.phone(0); });
  $('prompt').addEventListener('click', () => near && interact(near));

  // ---------- laço
  let last = performance.now(), frame = 0;
  function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000); last = t; frame++;
    I.poll();
    if (RB.mode === 'gig') { for (let l = 0; l < 5; l++) if (I.laneHeld(l)) G.held(l); G.update(dt); G.render(renderer); return; }
    if (!W.scene) return;
    if (RB.mode === 'title') { W.yaw = -0.5 + Math.sin(t / 4000) * 0.25; W.update(dt, { x: 0, z: 0 }, false); W.player.rotation.y = Math.sin(t / 1500) * 0.6; renderer.render(W.scene, W.cam); return; }
    W.yaw += I.camAxis() * dt * 2.2;
    near = W.update(dt, UI.isOpen() ? { x: 0, z: 0 } : I.move(), I.run());
    if (frame % 6 === 0) UI.hud(UI.isOpen() ? null : near);
    if (frame % 3 === 0) W.drawMap($('mini'), false);
    renderer.render(W.scene, W.cam);
  }

  // ---------- tela inicial e criação de personagem
  const draft = { skin: D.SKINS[1], hair: 0, hairCol: D.HAIR_COLORS[0], shirt: D.CLOTH_COLORS[0], pants: '#2a3140' };
  function picker(id, arr, key, label) {
    const el = $(id);
    el.innerHTML = arr.map((v, i) => `<button data-i="${i}" ${label ? '' : `style="background:${v}" aria-label="cor ${i + 1}"`}>${label ? U.esc(v) : ''}</button>`).join('');
    const mark = () => el.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', (label ? i : arr[i]) === draft[key]));
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; draft[key] = label ? +b.dataset.i : arr[+b.dataset.i]; mark(); RB.S.look = Object.assign({}, draft); W.rebuildPlayer(); });
    mark();
  }
  function enterWorld(fresh) {
    A.init(); W.dist = 11; W.pitch = 0.42;
    $('title').classList.add('hide'); RB.mode = 'world'; show(true);
    W.rebuildPlayer(); W.rebuildBand(); W.refreshCands(); W.refreshMarkers();
    if (fresh) { W.teleport('home'); RB.save(); }
    else if (RB.S.pos) { W.player.position.set(RB.S.pos[0], 0, RB.S.pos[1]); W.snapCam(); }
    RB.applySettings(); UI.hud(null);
    if (fresh) UI.open({
      title: 'Bem-vindo à cidade', desc: `<p>${U.esc(RB.S.artist)}, você tem uma guitarra de feira, $60 e um sonho.</p>
      <p>Comece tocando na <b>Praça Central</b> para juntar fãs. Depois faça seu primeiro show no <b>Bar do Zé</b>, encontre músicos pela cidade (marcadores amarelos <b>MÚSICO</b>) e invista em equipamentos.</p>
      <p>Durma em <b>Casa</b> para virar o dia: isso paga salários, recebe vendas de músicas e salva o jogo. Abra o <b>Celular</b> (Tab) para status, banda, missões, mapa e divulgação.</p>`, items: [{ label: 'Bora tocar!', act: () => UI.closeAll() }],
    });
  }
  async function boot() {
    try { await Promise.race([document.fonts.load('64px Bungee'), new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
    const has = RB.hasSave() && RB.load();
    if (!has) RB.start('Raio', 'Os Polígonos', Object.assign({}, draft));
    else Object.assign(draft, RB.S.look);
    W.init(); W.dist = 8; W.pitch = 0.22; W.teleport('praca'); resize(); RB.applySettings();
    picker('pkSkin', D.SKINS, 'skin'); picker('pkHair', D.HAIR, 'hair', true); picker('pkHairCol', D.HAIR_COLORS, 'hairCol'); picker('pkShirt', D.CLOTH_COLORS, 'shirt');
    if (has) { $('bCont').classList.remove('hide'); $('tWarn').classList.remove('hide'); $('tArtist').value = RB.S.artist; $('tBand').value = RB.S.bandName; }
    $('bNew').addEventListener('click', () => {
      const artist = $('tArtist').value.trim() || 'Raio', band = $('tBand').value.trim() || 'Os Polígonos';
      RB.start(artist, band, Object.assign({ acc: [] }, draft)); enterWorld(true);
    });
    $('bCont').addEventListener('click', () => { RB.load(); enterWorld(false); });
    if (I.isTouch) I.initTouch();
    requestAnimationFrame(loop);
  }
  boot();
})(window.RB);
