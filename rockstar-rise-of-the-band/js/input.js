'use strict';
// Entrada unificada: teclado, controle (gamepad) e toque. Converte botões em "ações" do jogo.
(function (RB) {
  const U = RB.U, I = RB.I = {};
  const keys = new Set();
  const KEYMAP = {
    KeyW: ['up'], ArrowUp: ['up'], KeyS: ['down', 'lane1'], ArrowDown: ['down'], KeyA: ['left', 'lane0'], ArrowLeft: ['left'], KeyD: ['right', 'lane2'], ArrowRight: ['right'],
    KeyF: ['lane3'], KeyG: ['lane4'], Digit1: ['lane0'], Digit2: ['lane1'], Digit3: ['lane2'], Digit4: ['lane3'], Digit5: ['lane4'],
    KeyH: ['lane0'], KeyJ: ['lane1'], KeyK: ['lane2'], KeyL: ['lane3'], Semicolon: ['lane4'],
    Enter: ['ok', 'overdrive'], Space: ['ok', 'overdrive'], KeyE: ['ok'], Escape: ['back', 'quit'], Backspace: ['back'],
    Tab: ['phone'], KeyM: ['map'], KeyP: ['phone'], KeyQ: ['camL'], KeyR: ['camR'],
  };
  const LANE_KEYS = [['KeyA', 'Digit1', 'KeyH'], ['KeyS', 'Digit2', 'KeyJ'], ['KeyD', 'Digit3', 'KeyK'], ['KeyF', 'Digit4', 'KeyL'], ['KeyG', 'Digit5', 'Semicolon']];
  // controle padrão: 0 baixo, 1 direita, 2 esquerda, 3 cima, 4/5 ombros, 6/7 gatilhos, 8 select, 9 start, 12-15 direcional
  const PADMAP = { 0: ['ok', 'lane4'], 1: ['back', 'lane4'], 2: ['lane3'], 3: ['lane3', 'phone'], 4: ['camL', 'overdrive'], 5: ['camR', 'overdrive'], 6: ['overdrive'], 7: ['overdrive'], 8: ['quit'], 9: ['phone'], 12: ['up', 'lane1'], 13: ['down', 'lane1'], 14: ['left', 'lane0'], 15: ['right', 'lane2'] };
  const PAD_LANES = [[14], [12, 13], [15], [2, 3], [0, 1]];
  let handler = () => { }, padPrev = [], padAxes = [0, 0, 0, 0];
  I.touch = { x: 0, z: 0 };
  I.setHandler = f => handler = f;
  I.emit = acts => acts.forEach(a => handler(a));

  addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const a = KEYMAP[e.code]; if (!a) return;
    e.preventDefault(); if (e.repeat) return; keys.add(e.code); I.emit(a);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  I.poll = () => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; const p = pads && Array.from(pads).find(x => x && x.connected);
    if (!p) { padAxes = [0, 0, 0, 0]; return; }
    p.buttons.forEach((b, i) => { const on = b.pressed || b.value > 0.5; if (on && !padPrev[i] && PADMAP[i]) I.emit(PADMAP[i]); padPrev[i] = on; });
    padAxes = [0, 1, 2, 3].map(i => { const v = p.axes[i] || 0; return Math.abs(v) < 0.18 ? 0 : v; });
    I.pad = p;
  };
  const padBtn = i => I.pad && I.pad.buttons[i] && I.pad.buttons[i].pressed;
  I.move = () => {
    let x = 0, z = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp') || padBtn(12)) z += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown') || padBtn(13)) z -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft') || padBtn(14)) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight') || padBtn(15)) x += 1;
    x += padAxes[0] + I.touch.x; z += -padAxes[1] + I.touch.z;
    return { x: U.clamp(x, -1, 1), z: U.clamp(z, -1, 1) };
  };
  I.run = () => keys.has('ShiftLeft') || keys.has('ShiftRight') || padBtn(7) || padBtn(6) || Math.hypot(I.touch.x, I.touch.z) > 0.95;
  I.camAxis = () => padAxes[2] + (keys.has('KeyQ') ? -1 : 0) + (keys.has('KeyR') ? 1 : 0) + (padBtn(4) ? -1 : 0) + (padBtn(5) ? 1 : 0);
  I.laneHeld = l => LANE_KEYS[l].some(k => keys.has(k)) || PAD_LANES[l].some(padBtn);

  // ---- toque: analógico virtual + botão de ação
  I.isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  I.initTouch = () => {
    document.body.classList.add('touch');
    const st = U.$('stick'), knob = st.querySelector('i'); let id = null, cx = 0, cy = 0;
    st.addEventListener('pointerdown', e => { id = e.pointerId; const r = st.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; st.setPointerCapture(id); mv(e); });
    const mv = e => { if (e.pointerId !== id) return; let dx = (e.clientX - cx) / 55, dy = (e.clientY - cy) / 55; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } I.touch.x = dx; I.touch.z = -dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`; };
    st.addEventListener('pointermove', mv);
    const end = e => { if (e.pointerId !== id) return; id = null; I.touch.x = I.touch.z = 0; knob.style.transform = ''; };
    st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
    U.$('act').addEventListener('pointerdown', e => { e.preventDefault(); I.emit(['ok']); });
    U.$('tPhone').addEventListener('pointerdown', e => { e.preventDefault(); I.emit(['phone']); });
  };
  // arrastar na tela gira a câmera
  I.initDrag = (el, onDrag) => {
    let id = null, lx = 0;
    el.addEventListener('pointerdown', e => { id = e.pointerId; lx = e.clientX; });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; onDrag(e.clientX - lx); lx = e.clientX; });
    const end = e => { if (e.pointerId === id) id = null; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('pointerleave', end);
  };
})(window.RB);
