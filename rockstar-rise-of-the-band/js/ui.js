'use strict';
// Interface: HUD, menus navegáveis (teclado/controle/mouse/toque), lojas, celular, resultados.
(function (RB) {
  const U = RB.U, D = RB.D, A = RB.A, UI = RB.UI = {};
  const $ = U.$, esc = U.esc;
  const CN = { '#c8371e': 'Vermelho', '#d8261c': 'Vermelho', '#15120f': 'Preto', '#1b1410': 'Preto', '#2d6cdf': 'Azul', '#2fa84f': 'Verde', '#e8b923': 'Amarelo', '#f4f1ea': 'Branco', '#7a3fd0': 'Roxo', '#ff8a1f': 'Laranja', '#2a3140': 'Jeans', '#5b5047': 'Marrom', '#5a3a22': 'Castanho', '#c9a15a': 'Loiro', '#2b2b2f': 'Grafite', '#ff2bd6': 'Rosa choque', '#8a5a3c': 'Madeira', '#3fd0ff': 'Azul-claro', '#e8e4dc': 'Platinado' };
  const cname = c => CN[c] || c;
  const sw = c => `<i class="sw" style="background:${c}"></i>`;

  // ---------- HUD de exploração
  UI.hud = near => {
    const s = RB.S;
    $('hMoney').textContent = U.num(s.money); $('hMoney').parentNode.classList.toggle('neg', s.money < 0);
    $('hFans').textContent = U.num(s.fans); $('hRep').textContent = Math.floor(s.rep); $('hDay').textContent = s.day;
    $('hSta').style.width = s.stamina + '%';
    const m = RB.currentMission(); let goal = m ? m.n : 'Vocês são lendas! Continue crescendo: grave, lance álbuns e lote a Arena.';
    if (s.event && s.event.type === 'convite' && !s.event.used) goal = `Convite: show no ${D.VENUES[s.event.venue].n} com cachê em dobro hoje!`;
    if (s.event && s.event.type === 'batalha' && !s.event.used) goal = `Batalha de Bandas hoje no ${D.VENUES[s.event.venue].n}!`;
    $('goal').textContent = goal;
    const pr = $('prompt');
    if (near) { pr.classList.remove('hide'); pr.textContent = (I().isTouch ? 'OK: ' : 'E / Enter: ') + near.label; } else pr.classList.add('hide');
  };
  const I = () => RB.I;
  let toastT = null; const tq = [];
  UI.toast = (msg, ms) => { tq.push([msg, ms || 2600]); if (!toastT) nextToast(); };
  function nextToast() { const t = $('toast'); const n = tq.shift(); if (!n) { toastT = null; t.style.opacity = 0; return; } t.textContent = n[0]; t.style.opacity = 1; toastT = setTimeout(nextToast, n[1]); }
  UI.pop = msg => { const p = $('gPop'); p.textContent = msg; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); };

  // ---------- sistema de menus
  const stack = []; let sel = 0;
  UI.isOpen = () => stack.length > 0;
  UI.open = def => { stack.push(def); sel = 0; render(); A.click(); };
  UI.back = () => { const d = stack.pop(); if (d && d.onClose) d.onClose(); if (stack.length) { sel = 0; render(); } else hideMenu(); A.click(); };
  UI.closeAll = () => { while (stack.length) { const d = stack.pop(); if (d.onClose) d.onClose(); } hideMenu(); };
  UI.refresh = () => { if (stack.length) render(true); };
  function hideMenu() { $('menu').classList.add('hide'); RB.onMenuClosed && RB.onMenuClosed(); }
  function current() {
    const d = stack[stack.length - 1]; let b = d;
    if (d.tabs) { d.tab = d.tab || 0; b = Object.assign({ title: d.title }, d.tabs[d.tab].build()); }
    else if (d.build) b = Object.assign({ title: d.title }, d.build());
    return { d, b };
  }
  function render(keepSel) {
    const { d, b } = current(), el = $('menu'); el.classList.remove('hide');
    $('mTabs').innerHTML = d.tabs ? d.tabs.map((t, i) => `<button class="tab${i === d.tab ? ' on' : ''}" data-t="${i}">${esc(t.n)}</button>`).join('') : '';
    $('mTitle').textContent = b.title || '';
    $('mDesc').innerHTML = b.desc || '';
    const items = b.items || [];
    if (!keepSel) sel = Math.max(0, items.findIndex(x => !x.dis));
    sel = U.clamp(sel, 0, Math.max(0, items.length - 1));
    $('mList').innerHTML = items.map((it, i) => `<button data-i="${i}" class="${i === sel ? 'sel' : ''}${it.hot ? ' hot' : ''}" ${it.dis ? 'aria-disabled="true"' : ''}><span>${it.sw ? sw(it.sw) : ''}${esc(it.label)}</span>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</button>`).join('')
      + `<button data-i="-1" class="ghost">${stack.length > 1 ? 'Voltar' : 'Fechar'}</button>`;
    $('mHint').textContent = (d.tabs ? '←/→ trocar aba · ' : '') + '↑/↓ escolher · Enter confirmar · Esc voltar';
    if (b.after) b.after($('mDesc'));
    current.items = items;
    const btn = $('mList').querySelector('.sel'); if (btn) btn.scrollIntoView({ block: 'nearest' });
  }
  $('mList').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; if (i < 0) return UI.back(); sel = i; activate(); });
  $('mTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; stack[stack.length - 1].tab = +b.dataset.t; sel = 0; render(); A.click(); });
  function activate() {
    const it = (current.items || [])[sel]; if (!it) return UI.back();
    if (it.dis) { if (it.why) UI.toast(it.why); A.dud(); return; }
    it.act(); A.click();
    if (stack.length) render(true);
  }
  UI.action = a => {
    if (!stack.length) return;
    const items = current.items || [], d = stack[stack.length - 1];
    if (a === 'up' || a === 'down') { const n = items.length + 1; sel = (sel + (a === 'up' ? n - 1 : 1)) % n; highlight(); A.click(); }
    else if ((a === 'left' || a === 'right') && d.tabs) { d.tab = (d.tab + (a === 'left' ? d.tabs.length - 1 : 1)) % d.tabs.length; sel = 0; render(); A.click(); }
    else if (a === 'ok') { if (sel >= items.length) UI.back(); else activate(); }
    else if (a === 'back') UI.back();
    else if (a === 'phone' && d.phone) UI.closeAll();
  };
  function highlight() { $('mList').querySelectorAll('button').forEach((b, i) => b.classList.toggle('sel', i === sel)); const b = $('mList').querySelector('.sel'); if (b) b.scrollIntoView({ block: 'nearest' }); }

  // ---------- utilidades de compra
  const buy = (price, fn) => { const s = RB.S; if (s.money < price) { UI.toast('Dinheiro insuficiente.'); A.dud(); return false; } s.money -= price; fn(); A.coin(); RB.afterChange(); return true; };
  const bar = (v, max, c) => `<span class="bar"><i style="width:${U.clamp(v / max * 100, 0, 100)}%;background:${c || 'var(--yel)'}"></i></span>`;
  const row = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;

  // ---------- seletor de músicas
  UI.songPick = (mode, venue, battle) => {
    const s = RB.S;
    UI.open({
      title: battle ? 'Batalha: escolha a música' : 'Escolha a música', build: () => ({
        desc: mode === 'record' ? `Aluguel do estúdio por sessão: $60 + $20 por nível de dificuldade. Faixas gravadas geram vendas todo dia.` : mode === 'rehearse' ? 'Ensaio não paga, mas dá experiência e sincronia com a banda.' : 'Músicas mais difíceis pagam mais e trazem mais fãs.',
        items: D.SONGS.map(sg => {
          const ok = RB.songUnlocked(sg), rec = s.recorded[sg.id], cost = 60 + 20 * sg.d;
          return {
            label: sg.n, dis: !ok, why: `Requer habilidade ${sg.req.skill} e reputação ${sg.req.rep}.`,
            sub: ok ? `${'●'.repeat(sg.d)}${'○'.repeat(5 - sg.d)} · ${sg.bpm} bpm${rec ? ' · gravada ' + U.stars(rec) : ''}${mode === 'record' ? ' · ' + U.fmt(cost) : ''}` : `bloqueada · hab. ${sg.req.skill} · rep. ${sg.req.rep}`,
            act: () => {
              if (mode === 'record') { if (s.money < cost) return UI.toast('Dinheiro insuficiente para o aluguel.'); s.money -= cost; }
              RB.startGig({ mode, venue, song: sg, battle, theme: mode === 'record' ? 'estudio' : mode === 'rehearse' ? 'garagem' : null });
            },
          };
        }),
      }),
    });
  };

  // ---------- menus dos locais
  UI.openLoc = id => {
    const s = RB.S, l = RB.W.loc(id);
    if (id === 'home') return UI.open({
      title: 'Casa', build: () => ({
        desc: `<p>Seu quarto alugado. Pôsteres na parede e um colchão que já viu dias melhores.</p>${row('Disposição', s.stamina + '/100')}${row('Despesas amanhã', U.fmt(RB.salaries()))}${row('Renda passiva amanhã', U.fmt(RB.royalties() + Object.values(s.contracts).reduce((a, b) => a + b, 0)))}`,
        items: [
          { label: 'Dormir até amanhã', sub: 'novo dia · salva o jogo', act: () => { const L = RB.newDay(); RB.afterChange(); RB.save(); RB.W.refreshCands(); UI.closeAll(); UI.report('Dia ' + s.day, L); } },
          { label: 'Salvar jogo', act: () => UI.toast(RB.save() ? 'Jogo salvo.' : 'Não foi possível salvar neste navegador.') },
          { label: 'Equipamentos guardados', sub: 'equipar guitarras e amplificadores', act: () => UI.phone(2) },
        ],
      }),
    });
    if (id === 'garagem') return UI.open({
      title: 'Garagem de Ensaio', build: () => ({
        desc: `<p>Espaço emprestado pelo vizinho. Ensaiar aumenta sua habilidade e a sincronia da banda (gasta 20 de disposição).</p>${row('Sincronia', Math.round(s.sync) + '/100')}${bar(s.sync, 100, '#4fd8ff')}${row('Integrantes', s.band.length + '/4')}`,
        items: [{ label: 'Ensaiar', sub: s.band.length ? 'com a banda' : 'sozinho', dis: s.stamina < 20, why: 'Você está cansado demais. Durma em casa.', act: () => UI.songPick('rehearse', null) }],
      }),
    });
    if (id === 'praca') return UI.open({
      title: 'Praça Central', build: () => {
        const st = RB.venueStatus('praca');
        return { desc: `<p>Abra o estojo, toque e torça pelas gorjetas. Quanto mais vezes no mesmo dia, menos o povo dá.</p>${row('Toques hoje', s.stats.busksToday)}${row('Carisma', RB.charisma())}`, items: [{ label: 'Tocar na rua', sub: 'gasta 10 de disposição', dis: !st.ok, why: st.why, act: () => UI.songPick('busk', 'praca') }] };
      },
    });
    if (id === 'loja') return UI.shop();
    if (id === 'roupas') return UI.clothes();
    if (id === 'estudio') return UI.studio();
    UI.venue(id);
  };

  UI.venue = id => {
    const s = RB.S, v = D.VENUES[id];
    UI.open({
      title: v.n, build: () => {
        const st = RB.venueStatus(id), ev = s.event && s.event.venue === id && !s.event.used ? s.event : null;
        const est = Math.round(v.pay * 0.7 * RB.payMult()), est2 = Math.round(v.pay * 1.8 * RB.payMult());
        let desc = `${row('Requisitos', `${U.num(v.fans)} fãs · rep. ${v.rep} · ${v.mem} integrante(s)`)}${row('Cachê estimado', `${U.fmt(est)} – ${U.fmt(est2)}`)}${row('Transporte da banda', U.fmt(v.transport))}${row('Melhor show', s.venueStars[id] ? U.stars(s.venueStars[id]) : '—')}`;
        if (s.contracts[id]) desc += row('Contrato de residência', U.fmt(s.contracts[id]) + '/dia');
        else if (['bar', 'pub', 'neon'].includes(id)) desc += row('Contrato', `${s.venueGood[id] || 0}/3 shows de 4+ estrelas`);
        if (ev) desc = `<p class="badge">${ev.type === 'batalha' ? 'BATALHA DE BANDAS HOJE · prêmio ' + U.fmt(ev.prize) : 'CONVITE DE ÚLTIMA HORA · cachê em dobro'}</p>` + desc;
        const items = [{ label: 'Fazer o show', sub: `gasta ${v.stam} de disposição`, dis: !st.ok, why: st.why, act: () => UI.songPick('show', id) }];
        if (ev && ev.type === 'batalha') items.unshift({ label: 'Entrar na Batalha de Bandas', hot: true, sub: 'atinja a meta de pontos', dis: !st.ok, why: st.why, act: () => UI.songPick('show', id, ev) });
        return { desc, items };
      },
    });
  };

  UI.shop = () => {
    const s = RB.S, G = s.gear;
    const gtab = () => ({
      desc: `<p>Guitarras melhores aumentam a janela de acerto e a qualidade da banda.</p>${row('Conservação da guitarra', s.cond + '%')}${bar(s.cond, 100, s.cond < 40 ? 'var(--red)' : '#5dff7a')}`,
      items: D.GUITARS.map(g => {
        const own = G.guitars.includes(g.id), eq = G.guitar === g.id;
        return { label: g.n, sw: G.gcol[g.id] || g.col, sub: eq ? 'equipada' : own ? 'equipar' : `${U.fmt(g.price)} · qualidade ${g.q}`, act: () => { if (own) { G.guitar = g.id; RB.afterChange(true); } else if (s.fans < (g.q - 1) * 40) UI.toast('O vendedor só vende isso para bandas conhecidas.'); else buy(g.price, () => { G.guitars.push(g.id); G.guitar = g.id; s.cond = 100; }); } };
      }).concat([
        { label: 'Pintar guitarra equipada', sub: '$25', act: () => UI.open({ title: 'Cor da guitarra', items: D.GUITAR_COLORS.map(c => ({ label: cname(c), sw: c, act: () => buy(25, () => { G.gcol[G.guitar] = c; RB.afterChange(true); }) })) }) },
        { label: 'Manutenção da guitarra', sub: s.cond >= 100 ? 'em perfeito estado' : U.fmt((100 - s.cond) * 2), dis: s.cond >= 100, act: () => buy((100 - s.cond) * 2, () => s.cond = 100) },
      ]),
    });
    const list = (arr, owned, eqKey, kind) => () => ({
      desc: kind === 'amp' ? '<p>Amplificadores maiores seguram a galera quando você erra.</p>' : kind === 'stage' ? '<p>Equipamentos de palco aparecem nos seus shows.</p>' : '<p>Pedais mudam o seu som e o Overdrive.</p>',
      items: arr.map(x => {
        const own = owned().includes(x.id), eq = eqKey && G[eqKey] === x.id;
        return { label: x.n, sub: eq ? 'equipado' : own ? (eqKey ? 'equipar' : 'comprado') : `${U.fmt(x.price)} · ${x.d}`, dis: own && !eqKey, act: () => { if (own) { G[eqKey] = x.id; RB.afterChange(); } else buy(x.price, () => { owned().push(x.id); if (eqKey) G[eqKey] = x.id; }); } };
      }),
    });
    UI.open({ title: 'Loja Volume Máximo', tabs: [{ n: 'Guitarras', build: gtab }, { n: 'Amplificadores', build: list(D.AMPS, () => G.amps, 'amp', 'amp') }, { n: 'Pedais', build: list(D.PEDALS, () => G.pedals, null, 'ped') }, { n: 'Palco', build: list(D.STAGE, () => G.stage, null, 'stage') }] });
  };

  UI.clothes = () => {
    const s = RB.S, L = s.look, G = s.gear; G.accOwned = G.accOwned || G.acc.slice();
    const colorMenu = (title, arr, key, price) => UI.open({ title, items: arr.map((c, i) => ({ label: key === 'skin' ? 'Tom ' + (i + 1) : cname(c), sw: c, sub: L[key] === c ? 'atual' : price ? U.fmt(price) : 'grátis', act: () => { const f = () => { L[key] = c; RB.afterChange(true); }; price ? buy(price, f) : f(); } })) });
    UI.open({
      title: 'Brechó Palco', tabs: [
        {
          n: 'Visual', build: () => ({
            desc: '<p>Mude o visual do seu personagem. Ele aparece na cidade e no palco.</p>',
            items: [
              { label: 'Corte de cabelo: ' + D.HAIR[L.hair], sub: 'trocar · $15', act: () => UI.open({ title: 'Corte de cabelo', items: D.HAIR.map((h, i) => ({ label: h, sub: L.hair === i ? 'atual' : '$15', act: () => buy(15, () => { L.hair = i; RB.afterChange(true); }) })) }) },
              { label: 'Cor do cabelo', sw: L.hairCol, sub: '$10', act: () => colorMenu('Cor do cabelo', D.HAIR_COLORS, 'hairCol', 10) },
              { label: 'Camisa', sw: L.shirt, sub: '$10', act: () => colorMenu('Camisa', D.CLOTH_COLORS, 'shirt', 10) },
              { label: 'Calça', sw: L.pants, sub: '$10', act: () => colorMenu('Calça', D.CLOTH_COLORS, 'pants', 10) },
              { label: 'Tom de pele', sw: L.skin, sub: 'grátis', act: () => colorMenu('Tom de pele', D.SKINS, 'skin', 0) },
            ],
          }),
        },
        {
          n: 'Acessórios', build: () => ({
            desc: `<p>Acessórios aumentam o carisma: mais fãs e gorjetas.</p>${row('Carisma atual', RB.charisma() + '/10')}`,
            items: D.ACCESSORIES.map(a => {
              const own = G.accOwned.includes(a.id), worn = G.acc.includes(a.id);
              return { label: a.n, sub: own ? (worn ? 'usando · tirar' : 'guardado · usar') : `${U.fmt(a.price)} · ${a.d}`, act: () => { if (own) { G.acc = worn ? G.acc.filter(x => x !== a.id) : G.acc.concat(a.id); RB.afterChange(true); } else buy(a.price, () => { G.accOwned.push(a.id); G.acc.push(a.id); RB.W.rebuildPlayer(); }); } };
            }),
          }),
        },
      ],
    });
  };

  UI.studio = () => {
    const s = RB.S;
    UI.open({
      title: 'Estúdio Eco', build: () => {
        const rec = Object.keys(s.recorded), need = (s.albums + 1) * 4, cost = 500 * (s.albums + 1);
        return {
          desc: `<p>Grave faixas para vender todo dia. Com 4 faixas novas, lance um álbum.</p>${row('Faixas gravadas', rec.length + '/' + D.SONGS.length)}${row('Álbuns lançados', s.albums)}${row('Vendas por dia', U.fmt(RB.royalties()))}`
            + (rec.length ? `<p class="small">${rec.map(id => esc(D.SONGS.find(x => x.id === id).n) + ' ' + U.stars(s.recorded[id])).join(' · ')}</p>` : ''),
          items: [
            { label: 'Gravar uma música', sub: 'aluguel de estúdio · 20 de disposição', dis: s.stamina < 20, why: 'Você está cansado demais.', act: () => UI.songPick('record', null) },
            { label: `Lançar álbum nº ${s.albums + 1}`, sub: rec.length >= need ? `produção e prensagem ${U.fmt(cost)}` : `precisa de ${need} faixas gravadas`, dis: rec.length < need, why: `Grave ${need} faixas primeiro.`, act: () => buy(cost, () => { s.albums++; const avg = rec.reduce((a, id) => a + s.recorded[id], 0) / rec.length, f = Math.round(150 * s.albums * avg / 3 * RB.fansMult()); s.fans += f; s.rep = Math.min(100, s.rep + 6); UI.toast(`Álbum lançado! +${f} fãs, +6 reputação.`, 3500); A.fanfare(); }) },
          ],
        };
      },
    });
  };

  UI.openCand = id => {
    const s = RB.S, c = s.cands.find(x => x.id === id); if (!c) return;
    const P = D.PERSONAS[c.pers], cur = RB.member(c.role);
    const lines = { Pontual: 'Chego dez minutos antes de todo ensaio.', 'Carismático': 'O público sempre volta pra me ver.', Esquentado: 'Toco forte. E falo forte também.', Perfeccionista: 'Ensaio até a palheta gastar.', Festeiro: 'Show bom é show com a galera pulando!', 'Econômico': 'Não preciso de muito pra tocar.', 'Tímido': 'Eu... toco bem. Prometo.' };
    UI.open({
      title: c.name, build: () => ({
        desc: `<p class="quote">“${esc(lines[P.n] || '')}”</p>${row('Função', D.ROLES[c.role].n)}${row('Nível', RB.level(c.skill) + ' (' + c.skill + '/10)')}${bar(c.skill, 10)}${row('Personalidade', P.n + ' — ' + P.d)}${row('Luva de contratação', U.fmt(c.fee))}${row('Salário', U.fmt(c.salary) + '/dia')}${c.reqFans ? row('Exige', U.num(c.reqFans) + ' fãs') : ''}`
          + (cur ? `<p class="small">Você já tem ${esc(cur.name)} como ${D.ROLES[c.role].n.toLowerCase()} (nível ${cur.skill}). Contratar substitui.</p>` : ''),
        items: [{ label: cur ? `Substituir ${cur.name.split(' ')[0]}` : 'Contratar', sub: U.fmt(c.fee), act: () => { const err = RB.hire(c.id); if (err) { UI.toast(err); A.dud(); return; } A.fanfare(); UI.closeAll(); UI.toast(`${c.name} entrou na banda!`, 3000); RB.W.rebuildBand(); RB.W.refreshCands(); RB.afterChange(); } }],
      }),
    });
  };
  UI.openFood = () => UI.open({ title: 'Carrinho de cachorro-quente', build: () => ({ desc: '<p>“Completo com purê e batata palha, artista?”</p>' + row('Disposição', RB.S.stamina + '/100'), items: [{ label: 'Comer um cachorro-quente', sub: '$8 · +30 disposição', dis: RB.S.stamina >= 100, why: 'Você está satisfeito.', act: () => buy(8, () => RB.S.stamina = Math.min(100, RB.S.stamina + 30)) }] }) });

  UI.report = (title, lines) => UI.open({ title, desc: `<div class="grid2">${lines.map(l => `<span>${esc(l[0])}</span><span>${esc(l[1])}</span>`).join('') || '<span>Um dia tranquilo.</span><span></span>'}</div>`, items: [] });

  // ---------- celular (gerenciamento)
  UI.phone = tab => {
    const s = RB.S;
    const status = () => ({
      desc: `<h3>${esc(s.artist)} · ${esc(s.bandName)}</h3>
      <div class="cols"><div><h4>Personagem</h4>${row('Habilidade', RB.skill() + '/10')}${bar(RB.skill(), 10)}${row('Experiência', U.num(s.xp) + (RB.skillNext() ? ' / ' + U.num(RB.skillNext()) : ''))}${row('Precisão', RB.precision() + '%')}${bar(RB.precision(), 100, '#5dff7a')}${row('Carisma', RB.charisma() + '/10')}${bar(RB.charisma(), 10, '#ff8a1f')}${row('Popularidade', U.num(s.fans) + ' fãs')}</div>
      <div><h4>Banda</h4>${row('Sincronia', Math.round(s.sync) + '/100')}${bar(s.sync, 100, '#4fd8ff')}${row('Qualidade musical', RB.bandQuality() + '/100')}${bar(RB.bandQuality(), 100, '#ff2bd6')}${row('Reputação', Math.floor(s.rep) + '/100')}${bar(s.rep, 100, '#ffd23f')}${row('Integrantes', s.band.length + '/4')}</div></div>
      <h4>Finanças</h4>${row('Dinheiro', U.fmt(s.money))}${row('Salários por dia', '-' + U.fmt(RB.salaries()))}${row('Vendas de músicas por dia', '+' + U.fmt(RB.royalties()))}${row('Contratos por dia', '+' + U.fmt(Object.values(s.contracts).reduce((a, b) => a + b, 0)))}${row('Total ganho na carreira', U.fmt(s.stats.earned))}`,
      items: [],
    });
    const bandTab = () => {
      const ev = s.event && s.event.type === 'aumento' ? s.event : null;
      return {
        desc: `<p>Integrantes melhores custam mais, mas elevam a qualidade dos shows. Procure músicos pela cidade (marcadores amarelos no mapa); novos aparecem a cada dia.</p>${row('Folha de pagamento', U.fmt(RB.salaries()) + '/dia')}`,
        items: D.ROLE_ORDER.map(role => {
          const m = RB.member(role);
          if (!m) return { label: D.ROLES[role].n + ': vaga aberta', sub: 'procure na cidade', dis: true, why: 'Encontre candidatos pela cidade.' };
          const asking = ev && ev.member === m.id;
          return { label: `${D.ROLES[role].n}: ${m.name}`, hot: asking, sub: asking ? 'quer aumento!' : `${RB.level(m.skill)} ${m.skill}/10 · ${U.fmt(m.salary)}/dia`, act: () => UI.member(m) };
        }),
      };
    };
    const inv = () => ({
      desc: '<p>Seus equipamentos. Escolha o que levar para os shows.</p>',
      items: s.gear.guitars.map(id => { const g = D.GUITARS.find(x => x.id === id); return { label: g.n, sw: s.gear.gcol[id] || g.col, sub: s.gear.guitar === id ? 'equipada' : 'equipar', act: () => { s.gear.guitar = id; RB.afterChange(true); } }; })
        .concat(s.gear.amps.map(id => { const a = D.AMPS.find(x => x.id === id); return { label: a.n, sub: s.gear.amp === id ? 'equipado' : 'equipar', act: () => { s.gear.amp = id; RB.afterChange(); } }; }))
        .concat(s.gear.pedals.concat(s.gear.stage).map(id => { const p = D.PEDALS.concat(D.STAGE).find(x => x.id === id); return { label: p.n, sub: p.d, dis: true, why: 'Sempre ativo.' }; })),
    });
    const miss = () => ({
      desc: `<p>${D.MISSIONS.filter(m => s.missions[m.id]).length}/${D.MISSIONS.length} missões cumpridas.</p>`,
      items: D.MISSIONS.map(m => ({ label: (s.missions[m.id] ? '✓ ' : '') + m.n, hot: m === RB.currentMission(), sub: [m.money ? U.fmt(m.money) : '', m.rep ? '+' + m.rep + ' rep.' : ''].filter(Boolean).join(' · '), dis: true, why: m.n })),
    });
    const map = () => ({
      desc: '<canvas id="bigMap" width="520" height="520"></canvas><p class="small">Amarelo: músicos procurando banda. Táxi custa conforme a distância.</p>',
      after: () => RB.W.drawMap($('bigMap'), true),
      items: RB.W.LOCS.map(l => { const p = RB.W.locPos(l.id), d = Math.hypot(p.x - RB.W.player.position.x, p.z - RB.W.player.position.z), c = Math.round(5 + d / 12); return { label: 'Táxi: ' + l.n, sw: l.c, sub: U.fmt(c), act: () => buy(c, () => { RB.W.teleport(l.id); UI.closeAll(); }) }; }),
    });
    const promo = () => ({
      desc: '<p>Divulgação custa caro, mas traz fãs e reputação. Cada tipo uma vez por dia.</p>',
      items: D.PROMO.map(p => ({ label: p.n, sub: s.promo[p.id] ? 'feito hoje' : `${U.fmt(p.price)} · ${p.d}${p.minRep ? ' · rep. ' + p.minRep : ''}`, dis: !!s.promo[p.id] || s.rep < (p.minRep || 0), why: s.promo[p.id] ? 'Já feito hoje.' : 'Reputação insuficiente.', act: () => buy(p.price, () => { const f = Math.round(p.fans * (1 + s.rep / 50) * RB.fansMult()); s.fans += f; s.rep = Math.min(100, s.rep + p.rep); s.promo[p.id] = 1; UI.toast(`+${f} fãs${p.rep ? ', +' + p.rep + ' reputação' : ''}`); }) })),
    });
    const sys = () => ({
      desc: `<label class="fld">Nome artístico <input id="inArtist" maxlength="20" value="${esc(s.artist)}"></label><label class="fld">Nome da banda <input id="inBand" maxlength="24" value="${esc(s.bandName)}"></label>`,
      items: [
        { label: 'Salvar nomes', act: () => { const a = $('inArtist').value.trim(), b = $('inBand').value.trim(); if (a) s.artist = a; if (b) s.bandName = b; UI.toast('Nomes atualizados.'); } },
        { label: 'Salvar jogo', sub: 'também salva ao dormir', act: () => UI.toast(RB.save() ? 'Jogo salvo.' : 'Não foi possível salvar.') },
        { label: 'Sombras', sub: s.settings.shadows ? 'ligadas' : 'desligadas', act: () => { s.settings.shadows = !s.settings.shadows; RB.applySettings(); } },
        { label: 'Modo desempenho', sub: s.settings.low ? 'ligado (resolução menor)' : 'desligado', act: () => { s.settings.low = !s.settings.low; RB.applySettings(); } },
        { label: 'Apagar progresso', sub: 'volta para a tela inicial', act: () => UI.open({ title: 'Apagar tudo?', desc: '<p>Isso apaga o save deste navegador.</p>', items: [{ label: 'Sim, apagar', act: () => { RB.wipe(); location.reload(); } }] }) },
      ],
    });
    UI.open({ title: 'Celular', phone: true, tab: tab || 0, tabs: [{ n: 'Status', build: status }, { n: 'Banda', build: bandTab }, { n: 'Inventário', build: inv }, { n: 'Missões', build: miss }, { n: 'Mapa', build: map }, { n: 'Divulgação', build: promo }, { n: 'Sistema', build: sys }] });
  };
  UI.member = m => {
    const s = RB.S, P = D.PERSONAS[m.pers];
    UI.open({
      title: m.name, build: () => {
        const ev = s.event && s.event.type === 'aumento' && s.event.member === m.id;
        const items = [];
        if (ev) items.push({ label: 'Dar aumento de 25%', hot: true, sub: `${U.fmt(m.salary)} → ${U.fmt(Math.round(m.salary * 1.25))}/dia · +5 sincronia`, act: () => { m.salary = Math.round(m.salary * 1.25); s.sync = Math.min(100, s.sync + 5); s.event = null; UI.toast('Combinado! Clima ótimo no ensaio.'); } },
          { label: 'Recusar aumento', sub: '-12 sincronia', act: () => { s.sync = Math.max(0, s.sync - 12); s.event = null; UI.toast(`${m.name.split(' ')[0]} ficou chateado.`); } });
        items.push({ label: 'Demitir', sub: '-10 sincronia', act: () => UI.open({ title: `Demitir ${m.name}?`, items: [{ label: 'Sim, demitir', act: () => { RB.fire(m.id); RB.W.rebuildBand(); UI.closeAll(); UI.toast(`${m.name} saiu da banda.`); RB.afterChange(); } }] }) });
        return { desc: `${row('Função', D.ROLES[m.role].n)}${row('Nível', RB.level(m.skill) + ' ' + m.skill + '/10')}${bar(m.skill, 10)}${row('Experiência', Math.round(m.xp) + '/' + m.skill * 70)}${row('Personalidade', P.n + ' — ' + P.d)}${row('Salário', U.fmt(m.salary) + '/dia')}`, items };
      },
    });
  };

  // ---------- resultados
  UI.results = (r, out, done) => {
    const title = r.failed ? (r.quit ? 'Apresentação abandonada' : 'A galera vaiou!') : r.mode === 'record' ? 'Sessão de gravação' : r.mode === 'rehearse' ? 'Ensaio concluído' : r.battle ? (r.battleWin ? 'Vitória na Batalha!' : 'Derrota na Batalha') : 'Show encerrado!';
    const L = [['Música', r.song.n], ['Pontuação', U.num(r.score) + (r.battle ? ' / meta ' + U.num(r.target) : '')], ['Acertos', `${r.hits}/${r.total} (${Math.round(r.acc * 100)}%)`], ['Maior sequência', r.maxCombo]].concat(out.lines);
    done.forEach(m => L.push(['Missão cumprida!', m.n]));
    UI.open({ title, desc: `<div class="big">${r.failed ? '' : U.stars(r.stars)}</div><div class="grid2">${L.map(l => `<span>${esc(l[0])}</span><span>${esc(l[1])}</span>`).join('')}</div>` + (RB.S.won && r.venue === 'arena' && !r.failed ? '<p class="badge">VOCÊS SÃO LENDAS DO ROCK! A cidade inteira canta suas músicas.</p>' : ''), items: [] });
  };

  // ---------- HUD da apresentação
  UI.gigHud = g => {
    $('gSong').textContent = g.song.n; $('gVenue').textContent = g.mode === 'record' ? 'Estúdio Eco · gravação' : g.mode === 'rehearse' ? 'Garagem · ensaio' : D.VENUES[g.venue].n + (g.battle ? ' · Batalha de Bandas' : '');
    $('gTarget').textContent = g.battle ? 'Meta: ' + U.num(g.target) : '';
    const pads = $('pads'); pads.innerHTML = '';
    for (let l = 0; l < g.ch.lanes; l++) { const b = document.createElement('button'); b.style.borderColor = RB.G.LANE_COL[l]; b.style.color = RB.G.LANE_COL[l]; b.textContent = 'ASDFG'[l]; b.addEventListener('pointerdown', e => { e.preventDefault(); RB.G.input('lane' + l); }); pads.appendChild(b); }
    const od = document.createElement('button'); od.className = 'odb'; od.textContent = 'OD'; od.addEventListener('pointerdown', e => { e.preventDefault(); RB.G.input('overdrive'); }); pads.appendChild(od);
    pads.classList.toggle('hide', !I().isTouch);
    $('gLanes').textContent = 'Teclas: ' + 'ASDFG'.slice(0, g.ch.lanes).split('').join(' ') + ' · Espaço: Overdrive · Esc: sair';
  };
  UI.gigTick = (g, now) => {
    $('gScore').textContent = U.num(g.score); $('gMult').textContent = 'x' + g.mult * (g.odOn ? 2 : 1); $('gCombo').textContent = g.combo > 3 ? g.combo + ' seguidas' : '';
    $('gRock').firstElementChild.style.width = g.meter * 100 + '%'; $('gEn').firstElementChild.style.width = g.od * 100 + '%';
    $('gEnTip').textContent = g.odOn ? 'ATIVO' : g.od >= 0.5 ? 'PRONTO: Espaço' : '';
    const left = Math.max(0, g.ch.end - now); $('gTime').textContent = Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0');
    $('prog').style.width = U.clamp(now / g.ch.end, 0, 1) * 100 + '%';
    $('gRock').classList.toggle('danger', g.meter < 0.25);
  };
})(window.RB);
