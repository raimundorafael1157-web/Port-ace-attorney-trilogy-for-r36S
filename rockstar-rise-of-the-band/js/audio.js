'use strict';
// Áudio 100% sintetizado (Web Audio): bateria, baixo, voz, guitarra base, guitarra do jogador e plateia.
(function (RB) {
  const A = RB.A = {};
  let AC = null, master, music, sfx, noiseBuf, curveHeavy, curveLight, song = null, timer = null;

  const mkCurve = k => { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } return c; };
  A.init = () => {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; return; }
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master = AC.createGain(); master.gain.value = 0.7; master.connect(comp); comp.connect(AC.destination);
    music = AC.createGain(); music.gain.value = 0.8; music.connect(master);
    sfx = AC.createGain(); sfx.connect(master);
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    curveHeavy = mkCurve(80); curveLight = mkCurve(10);
  };
  A.now = () => AC ? AC.currentTime : performance.now() / 1000;
  A.setVolume = v => { if (master) master.gain.value = v; };

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const env = (g, t, a, p, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const osc = (type, f, t, stop) => { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(stop); return o; };
  const noise = (t, dur) => { const s = AC.createBufferSource(); s.buffer = noiseBuf; s.start(t, Math.random() * 1.2); s.stop(t + dur); return s; };
  const filt = (type, f, q) => { const b = AC.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; };
  const gain = () => AC.createGain();
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); };

  A.kick = (t, v) => { const o = osc('sine', 150, t, t + 0.4), g = gain(); o.frequency.exponentialRampToValueAtTime(42, t + 0.13); env(g, t, 0.003, v || 1, 0.3); chain(o, g, music); };
  A.snare = (t, v) => { v = v || 0.6; const g = gain(); env(g, t, 0.002, v, 0.17); chain(noise(t, 0.25), filt('highpass', 1500), g, music); const g2 = gain(); env(g2, t, 0.002, v * 0.6, 0.08); chain(osc('triangle', 190, t, t + 0.12), g2, music); };
  A.hat = (t, v, open) => { const g = gain(); env(g, t, 0.001, v || 0.15, open ? 0.25 : 0.045); chain(noise(t, 0.4), filt('highpass', 7500), g, music); };
  A.crash = (t, v) => { const g = gain(); env(g, t, 0.002, v || 0.3, 1.3); chain(noise(t, 1.6), filt('highpass', 4500), g, music); };
  A.stick = t => { const g = gain(); env(g, t, 0.001, 0.5, 0.03); chain(noise(t, 0.06), filt('bandpass', 2500, 2), g, music); };
  A.bass = (t, m, d) => { const g = gain(); env(g, t, 0.006, 0.42, d); chain(osc('sawtooth', mtof(m), t, t + d + 0.05), filt('lowpass', 420, 6), g, music); };
  A.vox = (t, m, d) => {
    const f0 = mtof(m), o = osc('sawtooth', f0, t, t + d + 0.1), o2 = osc('triangle', f0 * 1.005, t, t + d + 0.1);
    const l = osc('sine', 5.5, t, t + d + 0.1), lg = gain(); lg.gain.value = f0 * 0.012; chain(l, lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    const b1 = filt('bandpass', 800, 4), b2 = filt('bandpass', 1150, 6), g = gain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.25, t + 0.06); g.gain.setValueAtTime(0.25, t + d * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + d);
    o.connect(b1); o.connect(b2); o2.connect(b1); b1.connect(g); b2.connect(g); g.connect(music);
  };
  A.chug = (t, m, d, v) => {
    const ws = AC.createWaveShaper(); ws.curve = curveHeavy; const g = gain(); env(g, t, 0.004, v || 0.1, d);
    [1, 1.498].forEach(r => osc('sawtooth', mtof(m) * r, t, t + d + 0.05).connect(ws)); chain(ws, filt('lowpass', 1500, 1), g, music);
  };
  // nota do jogador: power chord (fundamental + quinta + oitava) distorcido
  A.guitar = (m, heavy) => {
    if (!AC) return; const t = AC.currentTime, ws = AC.createWaveShaper(); ws.curve = heavy ? curveHeavy : curveLight;
    [1, 1.498, 2].forEach((r, i) => { const og = gain(); og.gain.value = i === 2 ? 0.25 : 0.5; chain(osc('sawtooth', mtof(m) * r * (1 + i * 0.002), t, t + 0.9), og, ws); });
    const g = gain(); env(g, t, 0.004, 0.26, 0.7); chain(ws, filt('lowpass', heavy ? 3200 : 2400, 1), g, sfx);
  };
  A.dud = () => { if (!AC) return; const t = AC.currentTime, g = gain(); env(g, t, 0.002, 0.45, 0.14); chain(noise(t, 0.2), filt('lowpass', 350), g, sfx); const g2 = gain(); env(g2, t, 0.002, 0.15, 0.1); chain(osc('square', 70, t, t + 0.15), g2, sfx); };
  A.cheer = (v, dur) => {
    if (!AC) return; v = v || 0.4; dur = dur || 2.5; const t = AC.currentTime, g = gain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    chain(noise(t, dur + 0.1), filt('bandpass', 1300, 0.6), g, sfx);
    for (let i = 0; i < 3; i++) { const s = t + Math.random() * dur * 0.6, o = osc('triangle', 700 + Math.random() * 500, s, s + 0.5), og = gain(); o.frequency.linearRampToValueAtTime(1500 + Math.random() * 600, s + 0.35); env(og, s, 0.03, v * 0.08, 0.4); chain(o, og, sfx); }
  };
  A.boo = () => { if (!AC) return; const t = AC.currentTime, g = gain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + 2.2); const o = osc('sawtooth', 120, t, t + 2.3); o.frequency.linearRampToValueAtTime(85, t + 2.2); chain(o, filt('lowpass', 500), g, sfx); const g2 = gain(); g2.gain.value = 0.3; chain(noise(t, 2.3), filt('lowpass', 600), g2, g); };
  A.coin = () => { if (!AC) return; const t = AC.currentTime;[988, 1319].forEach((f, i) => { const g = gain(); env(g, t + i * 0.08, 0.002, 0.12, 0.18); chain(osc('square', f, t + i * 0.08, t + i * 0.08 + 0.25), g, sfx); }); };
  A.click = () => { if (!AC) return; const t = AC.currentTime, g = gain(); env(g, t, 0.001, 0.06, 0.04); chain(osc('triangle', 660, t, t + 0.06), g, sfx); };
  A.fanfare = () => { if (!AC) return; const t = AC.currentTime;[60, 64, 67, 72].forEach((m, i) => { const g = gain(); env(g, t + i * 0.11, 0.01, 0.13, 0.4); chain(osc('square', mtof(m + 12), t + i * 0.11, t + i * 0.11 + 0.5), g, sfx); }); };

  // ---------- sequenciador da música de fundo da apresentação
  // terça do acorde: menor (3) ou maior (4) conforme o grau no campo harmônico
  A.third = (sg, root) => sg.minor ? ([0, 5, 7].includes(root) ? 3 : 4) : ([2, 4, 9].includes(root) ? 3 : 4);
  A.play = sg => {
    A.stop(); song = sg; sg.spb = 60 / sg.bpm; sg.start = A.now() + 0.6; sg.k = 0;
    if (AC) { timer = setInterval(tick, 25); tick(); }
    return sg.start;
  };
  A.stop = () => { if (timer) clearInterval(timer); timer = null; song = null; };
  function tick() {
    if (!song || !AC) return; const ahead = AC.currentTime + 0.12, total = song.bars * 16;
    while (song.k < total) { const t = song.start + song.k * song.spb / 4; if (t > ahead) break; step(song.k, t); song.k++; }
  }
  function step(k, t) {
    const sg = song, L = sg.layers, bar = Math.floor(k / 16), s = k % 16, spb = sg.spb;
    if (bar === 0) { if (s % 4 === 0) A.stick(t); return; }
    const root = sg.prog[(bar - 1) % sg.prog.length], third = A.third(sg, root);
    if (bar === sg.bars - 1) {
      if (s === 0) { A.crash(t, 0.4); A.kick(t); if (L.bass) A.bass(t, sg.key + root, spb * 3.5); if (L.gtr2) A.chug(t, sg.key + 12 + root, spb * 3.5, 0.14); if (L.vocal) A.vox(t, sg.key + 24 + root + 7, spb * 3.5); }
      return;
    }
    if (L.drums) {
      const st = sg.style;
      if (s === 0 && (bar - 1) % 4 === 0) A.crash(t, 0.22);
      if (bar % 8 === 0 && s >= 12) A.snare(t, 0.35 + 0.05 * (s - 12));
      else if (st === 'punk') { if (s % 4 === 0) A.kick(t); if (s % 8 === 4) A.snare(t); if (s % 2 === 0) A.hat(t, 0.1); }
      else if (st === 'metal') { if (s % 2 === 0) A.kick(t, 0.8); if (s % 8 === 4) A.snare(t, 0.7); if (s % 4 === 0) A.hat(t, 0.12, true); }
      else if (st === 'balada') { if (s === 0 || s === 10) A.kick(t); if (s === 8) A.snare(t, 0.5); if (s % 2 === 0) A.hat(t, 0.08); }
      else { if (s === 0 || s === 8 || (s === 10 && bar % 2 === 0) || (s === 6 && bar % 4 === 3)) A.kick(t); if (s === 4 || s === 12) A.snare(t); if (s % 2 === 0) A.hat(t, 0.11); }
    } else { if (s === 0 || s === 8) A.kick(t, 0.55); if (s % 4 === 0) A.hat(t, 0.07); }
    if (L.bass && s % 2 === 0) A.bass(t, sg.key + root + (s === 6 || s === 14 ? 12 : 0), spb * 0.45);
    if (L.gtr2) { if (sg.style === 'balada') { if (s === 0) A.chug(t, sg.key + 12 + root, spb * 3.8, 0.06); } else if (s % 2 === 0) A.chug(t, sg.key + 12 + root, spb * 0.4, 0.06); }
    if (L.vocal && s % 8 === 0) { const v = sg.vocal[((bar - 1) % 4) * 2 + s / 8]; if (v != null) A.vox(t, sg.key + 24 + root + [0, third, 7, 12][v], spb * 1.8); }
  }
})(window.RB);
