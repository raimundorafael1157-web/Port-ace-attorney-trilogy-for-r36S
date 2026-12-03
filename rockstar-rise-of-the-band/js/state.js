'use strict';
// Estado do jogo, atributos derivados, economia, dias, eventos, missões e salvamento.
(function (RB) {
  const U = RB.U, D = RB.D;
  const KEY = 'rockstar-rotb-save-v1';

  RB.newState = (artist, band, look) => ({
    v: 1, artist, bandName: band, band: [], look,
    money: 60, fans: 0, rep: 0, day: 1, stamina: 100,
    xp: 0, chaXp: 0, acc: [], sync: 0, cond: 100,
    gear: { guitars: ['g0'], guitar: 'g0', gcol: {}, amps: ['a0'], amp: 'a0', pedals: [], stage: [], acc: [], accOwned: [] },
    band: [], cands: [], recorded: {}, albums: 0, albumSongs: 0, contracts: {},
    played: {}, venueStars: {}, venueGood: {}, promo: {}, missions: {}, event: null,
    stats: { gigs: 0, busks: 0, earned: 0, battles: 0, busksToday: 0 },
    settings: { shadows: true, low: false }, pos: null, won: false,
  });
  // o nome da banda fica em S.bandName; S.band é a lista de integrantes
  RB.start = (artist, bandName, look) => { const s = RB.newState(artist, bandName, look); RB.S = s; RB.genCands(); return s; };

  RB.save = () => { try { if (RB.W && RB.W.player) RB.S.pos = [RB.W.player.position.x, RB.W.player.position.z]; localStorage.setItem(KEY, JSON.stringify(RB.S)); return true; } catch (e) { return false; } };
  RB.load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) { RB.S = Object.assign(RB.newState('', '', s.look), s); return true; } } catch (e) { } return false; };
  RB.hasSave = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };
  RB.wipe = () => { try { localStorage.removeItem(KEY); } catch (e) { } };

  // ---------- atributos derivados
  RB.skill = () => Math.min(10, 1 + Math.floor(Math.sqrt(RB.S.xp / 40)));
  RB.skillNext = () => { const l = RB.skill(); return l >= 10 ? null : l * l * 40; };
  RB.accCha = () => RB.S.gear.acc.reduce((a, id) => a + (D.ACCESSORIES.find(x => x.id === id) || { cha: 0 }).cha, 0);
  RB.charisma = () => Math.min(10, 1 + Math.floor(Math.sqrt(RB.S.chaXp / 30)) + RB.accCha());
  RB.precision = () => RB.S.acc.length ? Math.round(RB.S.acc.reduce((a, b) => a + b, 0) / RB.S.acc.length * 100) : 0;
  RB.guitar = () => D.GUITARS.find(g => g.id === RB.S.gear.guitar);
  RB.guitarColor = () => RB.S.gear.gcol[RB.S.gear.guitar] || RB.guitar().col;
  RB.amp = () => D.AMPS.find(a => a.id === RB.S.gear.amp);
  RB.has = id => RB.S.gear.pedals.includes(id) || RB.S.gear.stage.includes(id) || RB.S.gear.acc.includes(id);
  RB.member = role => RB.S.band.find(m => m.role === role);
  RB.persona = m => D.PERSONAS[m.pers];
  RB.mSkill = m => Math.min(10, m.skill + (RB.persona(m).bonus || 0));
  RB.hitWindow = () => 0.075 + RB.skill() * 0.003 + RB.guitar().win - (RB.S.cond < 40 ? 0.015 : 0);
  RB.bandQuality = () => {
    const s = RB.S, sk = RB.skill() + s.band.reduce((a, m) => a + RB.mSkill(m), 0);
    return Math.round(U.clamp(sk / 5 * 6 + RB.guitar().q * 4 + RB.amp().q * 4 + s.sync * 0.2, 0, 100));
  };
  RB.payMult = () => 1 + RB.bandQuality() / 100 + (RB.has('p_dist') ? 0.05 : 0);
  RB.fansMult = () => 1 + RB.charisma() * 0.06 + (RB.has('st_lights') ? 0.1 : 0) + (RB.has('st_pyro') ? 0.2 : 0)
    + RB.S.band.reduce((a, m) => a + (RB.persona(m).fans || 0), 0);
  RB.meterDrain = () => RB.amp().drain * (1 - RB.S.sync / 250) * RB.S.band.reduce((a, m) => a * (RB.persona(m).drain || 1), 1);
  RB.salaries = () => RB.S.band.reduce((a, m) => a + m.salary, 0);
  RB.songUnlocked = s => RB.skill() >= s.req.skill && RB.S.rep >= s.req.rep;
  RB.level = sk => D.LEVELS[U.clamp(Math.round(sk) - 1, 0, 9)];
  RB.layers = () => { const L = {}; RB.S.band.forEach(m => L[m.role] = true); return L; };

  // ---------- disponibilidade dos locais
  RB.venueStatus = id => {
    const v = D.VENUES[id], s = RB.S, ev = s.event;
    if (s.fans < v.fans) return { ok: false, why: `Precisa de ${U.num(v.fans)} fãs` };
    if (s.rep < v.rep) return { ok: false, why: `Precisa de reputação ${v.rep}` };
    if (s.band.length < v.mem) return { ok: false, why: `Precisa de ${v.mem} integrante(s) na banda` };
    if (id !== 'praca' && s.played[id] === s.day && !(ev && ev.venue === id && !ev.used)) return { ok: false, why: 'Já tocou aqui hoje' };
    if (s.stamina < v.stam) return { ok: false, why: `Disposição insuficiente (${v.stam})` };
    return { ok: true };
  };

  // ---------- integrantes candidatos (aparecem pela cidade)
  const SPOTS = ['praca', 'bar', 'loja', 'estudio', 'pub', 'roupas'];
  RB.makeMusician = (role, skill) => {
    const pers = U.ri(0, D.PERSONAS.length - 1), P = D.PERSONAS[pers];
    const name = `${U.pick(D.FIRST)} "${U.pick(D.NICK)}" ${U.pick(D.LAST)}`;
    return {
      id: 'mu' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), role, name, skill, pers, xp: 0,
      fee: Math.round(skill * 35 + skill * skill * 9), salary: Math.round((6 + skill * 7) * (P.salary || 1)),
      reqFans: (skill - 1) * (skill - 1) * 25,
      look: { skin: U.pick(D.SKINS), hair: U.ri(0, 3), hairCol: U.pick(D.HAIR_COLORS), shirt: U.pick(D.CLOTH_COLORS), pants: U.pick(['#2a3140', '#15120f', '#5b5047', '#3b3f6b']) },
    };
  };
  RB.genCands = () => {
    const s = RB.S, missing = D.ROLE_ORDER.filter(r => !RB.member(r)), n = U.ri(3, 4), spots = SPOTS.slice().sort(() => Math.random() - 0.5);
    s.cands = [];
    for (let i = 0; i < n; i++) {
      const role = missing.length && Math.random() < 0.75 ? U.pick(missing) : U.pick(D.ROLE_ORDER);
      const sk = U.clamp(Math.round(U.rand(1, 3 + s.rep / 11 + s.fans / 900)), 1, 10);
      const m = RB.makeMusician(role, sk); m.spot = spots[i]; s.cands.push(m);
    }
  };
  RB.hire = id => {
    const s = RB.S, c = s.cands.find(x => x.id === id); if (!c) return 'Candidato não encontrado.';
    if (s.fans < c.reqFans) return `${c.name} só toca com bandas de ${U.num(c.reqFans)}+ fãs.`;
    if (s.money < c.fee) return 'Dinheiro insuficiente para a luva de contratação.';
    const old = RB.member(c.role); if (old) RB.fire(old.id, true);
    s.money -= c.fee; delete c.spot; s.band.push(c); s.cands = s.cands.filter(x => x !== c);
    s.sync = Math.max(0, s.sync - 12); return null;
  };
  RB.fire = (id, replacing) => {
    const s = RB.S, m = s.band.find(x => x.id === id); if (!m) return;
    s.band = s.band.filter(x => x !== m); s.sync = Math.max(0, s.sync - (replacing ? 5 : 10));
  };

  // ---------- resultado de apresentações
  // r = {mode, venue, song, acc, hits, total, stars, failed, score, maxCombo, battleWin}
  RB.applyResult = r => {
    const s = RB.S, v = r.venue ? D.VENUES[r.venue] : null, out = { lines: [], money: 0, fans: 0, rep: 0 };
    const song = r.song, d = song.d, ev = s.event;
    const xpGain = Math.round(r.hits * (0.4 + 0.2 * d) * (r.mode === 'rehearse' ? 1.3 : 1));
    s.xp += xpGain; out.lines.push(['Experiência na guitarra', '+' + xpGain + ' xp']);
    s.band.forEach(m => { m.xp += xpGain * (RB.persona(m).xp || 1); const need = m.skill * 70; if (m.xp >= need && m.skill < 10) { m.xp -= need; m.skill++; out.lines.push([m.name.split(' ')[0] + ' evoluiu', 'nível ' + m.skill]); } });
    if (!r.quit) { s.acc.push(r.acc); if (s.acc.length > 6) s.acc.shift(); }

    if (r.mode === 'rehearse') {
      const syn = s.band.length ? Math.round((4 + r.acc * 8) * s.band.reduce((a, m) => a * (RB.persona(m).sync || 1), 1) ** (1 / Math.max(1, s.band.length))) : 0;
      s.sync = Math.min(100, s.sync + syn); if (syn) out.lines.push(['Sincronia da banda', '+' + syn]);
      s.stamina -= 20; return out;
    }
    if (r.mode === 'record') {
      const prev = s.recorded[song.id] || 0;
      if (!r.failed && r.stars > prev) {
        s.recorded[song.id] = r.stars; const f = Math.round((10 + d * 6) * r.stars * RB.fansMult());
        s.fans += f; out.fans = f; out.lines.push(['Faixa gravada', U.stars(r.stars)], ['Fãs com o lançamento', '+' + f]);
      } else out.lines.push(['Faixa gravada', prev ? 'versão anterior era melhor' : 'take descartado']);
      s.stamina -= 20; return out;
    }
    // show ou rua
    const mult = ev && ev.venue === r.venue && !ev.used ? (ev.mult || 1) : 1;
    if (ev && ev.venue === r.venue && !ev.used) ev.used = true;
    let money, fans, rep;
    if (r.mode === 'busk') {
      const dim = Math.pow(0.7, s.stats.busksToday);
      money = r.failed ? 0 : v.pay * (0.3 + r.acc) * (1 + RB.charisma() * 0.08) * (0.7 + 0.15 * d) * dim;
      fans = r.failed ? 0 : v.fansGain * (0.3 + r.acc) * RB.fansMult() * dim; rep = r.acc > 0.8 ? 1 : 0;
      s.stats.busks++; s.stats.busksToday++; s.chaXp += 6;
      out.lines.push(['Gorjetas no chapéu', U.fmt(money)]);
    } else {
      const base = v.pay * (0.55 + 0.15 * d) * mult;
      money = r.failed ? 0 : base * (0.25 + r.acc) * RB.payMult();
      fans = r.failed ? -v.fansGain * 0.3 : v.fansGain * (0.2 + r.acc) * (0.7 + 0.15 * d) * RB.fansMult() * mult;
      rep = r.failed ? -3 : v.repGain * (r.stars - 2.5) / 2.5 + (RB.has('st_smoke') && r.stars >= 4 ? 1 : 0);
      if (rep > 0) rep *= (1 - s.rep / 130);
      out.lines.push(['Cachê' + (mult > 1 ? ' (em dobro!)' : ''), U.fmt(money)]);
      if (v.transport) { s.money -= v.transport; out.lines.push(['Transporte da banda', '-' + U.fmt(v.transport)]); }
      s.played[r.venue] = s.day; s.stats.gigs++; s.chaXp += 10;
      if (!r.failed) {
        s.venueStars[r.venue] = Math.max(s.venueStars[r.venue] || 0, r.stars);
        if (r.stars >= 4) s.venueGood[r.venue] = (s.venueGood[r.venue] || 0) + 1;
        if (['bar', 'pub', 'neon'].includes(r.venue) && s.venueGood[r.venue] >= 3 && !s.contracts[r.venue]) {
          s.contracts[r.venue] = Math.round(v.pay * 0.2); out.lines.push(['Contrato de residência!', '+' + U.fmt(s.contracts[r.venue]) + '/dia']);
        }
      }
      if (r.battle) {
        if (r.battleWin) { s.stats.battles++; money += r.battle.prize; rep += 4; out.lines.push(['Batalha de Bandas: VITÓRIA', '+' + U.fmt(r.battle.prize)]); }
        else out.lines.push(['Batalha de Bandas', 'derrota']);
      }
      if (r.merch !== false && s.fans > 50 && !r.failed) { const m = Math.round(s.fans * 0.01 * r.acc); if (m > 0) { money += m; out.lines.push(['Venda de camisetas', U.fmt(m)]); } }
      if (r.venue === 'arena' && !r.failed && r.stars >= 3) s.won = true;
    }
    s.cond = Math.max(0, s.cond - (3 + d));
    s.stamina -= v.stam;
    money = Math.round(money); fans = Math.round(fans); rep = Math.round(rep * 10) / 10;
    s.money += money; s.stats.earned += Math.max(0, money); s.fans = Math.max(0, s.fans + fans); s.rep = U.clamp(Math.round((s.rep + rep) * 10) / 10, 0, 100);
    out.money = money; out.fans = fans; out.rep = rep;
    out.lines.push(['Fãs', (fans >= 0 ? '+' : '') + U.num(fans)], ['Reputação', (rep >= 0 ? '+' : '') + rep]);
    return out;
  };

  // ---------- dia seguinte: renda passiva, despesas, candidatos e eventos
  RB.royalties = () => {
    const s = RB.S, sum = Object.values(s.recorded).reduce((a, b) => a + b, 0);
    return Math.round(sum * (4 + s.fans / 160) * (1 + s.albums * 0.5));
  };
  RB.newDay = () => {
    const s = RB.S, L = [];
    s.day++; s.stamina = 100; s.played = {}; s.promo = {}; s.stats.busksToday = 0;
    const roy = RB.royalties(); if (roy) { s.money += roy; L.push(['Vendas de músicas', '+' + U.fmt(roy)]); }
    const con = Object.values(s.contracts).reduce((a, b) => a + b, 0); if (con) { s.money += con; L.push(['Contratos de residência', '+' + U.fmt(con)]); }
    const sal = RB.salaries(); if (sal) { s.money -= sal; L.push(['Salários da banda', '-' + U.fmt(sal)]); }
    if (s.money < 0) { s.sync = Math.max(0, s.sync - 10); L.push(['Salários atrasados!', 'sincronia -10']); }
    if (s.fans > 40) { const lost = Math.round(s.fans * 0.01); s.fans -= lost; if (lost) L.push(['Fãs esquecendo a banda', '-' + lost]); }
    RB.genCands();
    s.event = null; const e = RB.rollEvent(); if (e) L.push(['Novidade', e]);
    return L;
  };

  RB.rollEvent = () => {
    const s = RB.S; if (s.day < 2 || Math.random() > 0.65) return null;
    const open = D.VENUE_ORDER.filter(id => id !== 'praca' && s.fans >= D.VENUES[id].fans && s.rep >= D.VENUES[id].rep && s.band.length >= D.VENUES[id].mem);
    const opts = ['viral', 'corda'];
    if (open.length) opts.push('convite', 'convite', 'batalha', 'batalha');
    if (s.band.length) opts.push('aumento');
    if (s.rep >= 25) opts.push('patrocinio');
    const t = U.pick(opts);
    if (t === 'convite') { const v = U.pick(open); s.event = { type: 'convite', venue: v, mult: 2 }; return `Ligação: show de última hora no ${D.VENUES[v].n} com cachê em dobro!`; }
    if (t === 'batalha') { const bs = open.filter(v => ['bar', 'pub', 'neon', 'teatro'].includes(v)); if (!bs.length) return null; const v = U.pick(bs); s.event = { type: 'batalha', venue: v, prize: Math.round(D.VENUES[v].pay * 1.5), target: 0.62 }; return `Batalha de Bandas hoje no ${D.VENUES[v].n}! Prêmio de ${U.fmt(s.event.prize)}.`; }
    if (t === 'viral') { const f = Math.round(15 + s.fans * 0.06); s.fans += f; return `Um vídeo seu tocando viralizou: +${f} fãs.`; }
    if (t === 'corda') { s.cond = Math.max(0, s.cond - 15); return 'Uma corda arrebentou no ensaio: guitarra -15% de conservação.'; }
    if (t === 'patrocinio') { const m = 100 + Math.round(s.rep * 6); s.money += m; return `Uma marca de cordas patrocinou a banda: +${U.fmt(m)}.`; }
    if (t === 'aumento') { const m = U.pick(s.band); s.event = { type: 'aumento', member: m.id }; return `${m.name} quer conversar sobre salário. Abra o celular (Banda).`; }
    return null;
  };

  RB.checkMissions = () => {
    const s = RB.S, done = [];
    for (const m of D.MISSIONS) {
      if (!s.missions[m.id] && m.ok()) {
        s.missions[m.id] = s.day; if (m.money) s.money += m.money; if (m.rep) s.rep = Math.min(100, s.rep + m.rep);
        done.push(m);
      }
    }
    return done;
  };
  RB.currentMission = () => D.MISSIONS.find(m => !RB.S.missions[m.id]);
})(window.RB);
