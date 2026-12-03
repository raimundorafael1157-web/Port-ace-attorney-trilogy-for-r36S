'use strict';
// Modelos low poly: pessoas, instrumentos, amplificador e carros. Tudo com geometrias em cache.
(function (RB) {
  const U = RB.U, M = RB.M = {};
  const C = U.col;

  // look = {skin, hair (0..3), hairCol, shirt, pants, acc:[ids]}
  M.person = (look, opt) => {
    opt = opt || {}; const g = new THREE.Group(), sh = opt.shadow !== false, acc = look.acc || [];
    const skin = U.mat(look.skin), pants = U.mat(look.pants), shirt = U.mat(look.shirt);
    const torsoMat = acc.includes('ac_jacket') ? U.mat('#1d1a18') : shirt;
    const mk = (geo, m, x, y, z) => U.mesh(geo, m, x, y, z, sh);
    const legL = new THREE.Group(), legR = new THREE.Group();
    legL.position.set(-0.22, 1.0, 0); legR.position.set(0.22, 1.0, 0);
    legL.add(mk(U.box(0.32, 1.0, 0.34), pants, 0, -0.5, 0), mk(U.box(0.34, 0.16, 0.46), U.mat('#15120f'), 0, -0.95, 0.05));
    legR.add(mk(U.box(0.32, 1.0, 0.34), pants, 0, -0.5, 0), mk(U.box(0.34, 0.16, 0.46), U.mat('#15120f'), 0, -0.95, 0.05));
    const torso = mk(U.box(0.92, 1.0, 0.5), torsoMat, 0, 1.5, 0);
    g.add(legL, legR, torso);
    if (acc.includes('ac_jacket')) g.add(mk(U.box(0.36, 0.9, 0.02), shirt, 0, 1.52, 0.26));
    const armL = new THREE.Group(), armR = new THREE.Group();
    armL.position.set(-0.6, 1.95, 0); armR.position.set(0.6, 1.95, 0);
    armL.add(mk(U.box(0.26, 0.62, 0.28), torsoMat, 0, -0.28, 0), mk(U.box(0.24, 0.34, 0.26), skin, 0, -0.74, 0));
    armR.add(mk(U.box(0.26, 0.62, 0.28), torsoMat, 0, -0.28, 0), mk(U.box(0.24, 0.34, 0.26), skin, 0, -0.74, 0));
    g.add(armL, armR);
    const head = new THREE.Group(); head.position.set(0, 2.38, 0); g.add(head);
    head.add(mk(U.box(0.22, 0.2, 0.22), skin, 0, -0.32, 0));
    const hd = mk(U.ico(0.4), skin, 0, 0, 0); head.add(hd);
    const eye = U.mat('#15120f');
    if (acc.includes('ac_glass')) head.add(mk(U.box(0.62, 0.13, 0.06), eye, 0, 0.05, 0.36));
    else { head.add(mk(U.box(0.08, 0.1, 0.04), eye, -0.14, 0.05, 0.36), mk(U.box(0.08, 0.1, 0.04), eye, 0.14, 0.05, 0.36)); }
    const hc = U.mat(look.hairCol);
    if (look.hair === 0) head.add(mk(U.box(0.74, 0.24, 0.74), hc, 0, 0.28, -0.04));
    else if (look.hair === 1) head.add(mk(U.box(0.16, 0.42, 0.82), hc, 0, 0.42, -0.02));
    else if (look.hair === 2) head.add(mk(U.box(0.76, 0.24, 0.76), hc, 0, 0.28, -0.04), mk(U.box(0.78, 0.8, 0.22), hc, 0, -0.18, -0.3));
    if (acc.includes('ac_band')) head.add(mk(U.box(0.82, 0.12, 0.82), U.mat('#c8371e'), 0, 0.2, 0));
    g.userData = { legL, legR, armL, armR, head, torso, walk: 0 };
    return g;
  };
  // animação de caminhada (amp 0..1)
  M.walk = (p, dt, speed) => {
    const u = p.userData; u.walk += dt * speed * 1.6;
    const a = Math.min(1, speed / 6) * 0.75, s = Math.sin(u.walk) * a;
    u.legL.rotation.x = s; u.legR.rotation.x = -s; u.armL.rotation.x = -s * 0.8; u.armR.rotation.x = s * 0.8;
    p.children[2].position.y = 1.5 + Math.abs(Math.cos(u.walk)) * 0.06 * a;
  };

  // ---- guitarras (formatos diferentes por modelo)
  M.guitar = (shape, color, bass) => {
    const g = new THREE.Group(), body = U.mat(color), wood = U.mat('#3a2615'), dark = U.mat('#15120f');
    if (shape === 'round') { g.add(U.mesh(U.cyl(0.42, 0.42, 0.12, 7), body, 0, 0, 0)); g.add(U.mesh(U.cyl(0.32, 0.32, 0.12, 7), body, 0, 0.0, -0.38)); g.children.forEach(c => c.rotation.x = 0); }
    else if (shape === 'v') { const a = U.mesh(U.box(0.24, 0.12, 1.0), body, -0.2, 0, 0.1), b = U.mesh(U.box(0.24, 0.12, 1.0), body, 0.2, 0, 0.1); a.rotation.y = -0.45; b.rotation.y = 0.45; g.add(a, b); }
    else if (shape === 'box') g.add(U.mesh(U.box(0.72, 0.12, 0.9), body, 0, 0, 0));
    else { g.add(U.mesh(U.box(0.82, 0.12, 0.66), body, 0, 0, 0), U.mesh(U.box(0.16, 0.12, 0.32), body, -0.3, 0, -0.42), U.mesh(U.box(0.16, 0.12, 0.26), body, 0.3, 0, -0.38)); }
    const nl = bass ? 1.45 : 1.1;
    g.add(U.mesh(U.box(0.1, 0.07, nl), wood, 0, 0.06, -0.35 - nl / 2));
    g.add(U.mesh(U.box(0.18, 0.08, 0.26), dark, 0, 0.06, -0.4 - nl));
    g.add(U.mesh(U.box(0.3, 0.04, 0.1), dark, 0, 0.08, 0.15));
    // orientação: corpo deitado no plano XZ -> girar para ficar em pé (braço para cima)
    const w = new THREE.Group(); g.rotation.x = Math.PI / 2; w.add(g); return w;
  };
  // pendura o instrumento no personagem: 'back' (nas costas) ou 'play' (tocando)
  M.hold = (p, inst, mode) => {
    if (p.userData.inst) p.remove(p.userData.inst);
    if (!inst) { p.userData.inst = null; return; }
    if (mode === 'back') { inst.position.set(0.1, 1.55, -0.34); inst.rotation.set(0, 0, 0.5); inst.scale.setScalar(0.85); }
    else { inst.position.set(0.05, 1.35, 0.42); inst.rotation.set(0, 0, -1.15); inst.scale.setScalar(0.85); p.userData.armL.rotation.set(-1.1, 0, 0.6); p.userData.armR.rotation.set(-0.7, 0, -0.3); }
    p.add(inst); p.userData.inst = inst;
  };
  M.drums = () => {
    const g = new THREE.Group(), shell = U.mat('#c8371e'), skin = U.mat('#e8e4dc'), metal = U.mat('#d9c36a');
    const kick = U.mesh(U.cyl(0.6, 0.6, 0.5, 10), shell, 0, 0.6, 0.6, true); kick.rotation.x = Math.PI / 2; g.add(kick);
    g.add(U.mesh(U.cyl(0.58, 0.58, 0.02, 10), skin, 0, 0.6, 0.86)); g.children[1].rotation.x = Math.PI / 2;
    [[-0.5, 1.15, 0.9], [0.5, 1.15, 0.9]].forEach(p => g.add(U.mesh(U.cyl(0.28, 0.28, 0.25, 8), shell, p[0], p[1], p[2])));
    g.add(U.mesh(U.cyl(0.3, 0.3, 0.2, 8), skin, -0.85, 0.85, 0.55));
    [[-1.0, 1.8, 0.95], [1.0, 1.9, 0.7]].forEach(p => { g.add(U.mesh(U.cyl(0.03, 0.03, p[1], 4), U.mat('#555'), p[0], p[1] / 2, p[2])); g.add(U.mesh(U.cyl(0.42, 0.42, 0.03, 10), metal, p[0], p[1], p[2])); });
    g.add(U.mesh(U.cyl(0.3, 0.25, 0.5, 6), U.mat('#15120f'), 0, 0.25, -0.15));
    return g;
  };
  M.mic = () => { const g = new THREE.Group(), m = U.mat('#2b2b2f'); g.add(U.mesh(U.cyl(0.25, 0.3, 0.05, 8), m, 0, 0.03, 0), U.mesh(U.cyl(0.03, 0.03, 1.6, 4), m, 0, 0.8, 0), U.mesh(U.ico(0.09), U.mat('#9a9a9a'), 0, 1.65, 0.05)); return g; };
  M.amp = (scale, color) => {
    const g = new THREE.Group(); g.add(U.mesh(U.box(1.2, 1.0, 0.6), U.mat(color || '#1d1a18'), 0, 0.5, 0, true), U.mesh(U.box(1.0, 0.7, 0.02), U.mat('#3a322b'), 0, 0.48, 0.31), U.mesh(U.box(1.0, 0.12, 0.02), U.mat('#d9c36a'), 0, 0.92, 0.31));
    g.scale.setScalar(scale || 1); return g;
  };
  M.car = color => {
    const g = new THREE.Group(), b = U.mat(color), dark = U.mat('#15120f'), glass = U.mat('#2a3a48');
    g.add(U.mesh(U.box(2.0, 0.8, 4.2), b, 0, 0.75, 0, true), U.mesh(U.box(1.7, 0.7, 2.1), glass, 0, 1.45, -0.2, true));
    [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]].forEach(p => { const w = U.mesh(U.cyl(0.38, 0.38, 0.3, 8), dark, p[0], 0.38, p[1]); w.rotation.z = Math.PI / 2; g.add(w); });
    g.add(U.mesh(U.box(0.4, 0.2, 0.05), U.glow('#fff6c8'), -0.6, 0.85, 2.11), U.mesh(U.box(0.4, 0.2, 0.05), U.glow('#fff6c8'), 0.6, 0.85, 2.11));
    return g;
  };
  // instrumento de cada função na banda
  M.instFor = (role, color) => role === 'bass' ? M.guitar('dbl', color || '#2d6cdf', true) : role === 'gtr2' ? M.guitar('round', color || '#2fa84f') : null;
})(window.RB);
