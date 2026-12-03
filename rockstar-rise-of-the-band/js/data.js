'use strict';
// Dados do jogo: músicas, locais, equipamentos, roupas, personalidades e missões.
(function (RB) {
  const D = RB.D = {};

  // Músicas originais, geradas proceduralmente a partir de semente fixa (o mapa de notas é sempre o mesmo).
  // d = dificuldade 1..5 · req = habilidade e reputação para desbloquear
  D.SONGS = [
    { id: 's1', n: 'Primeiro Acorde', d: 1, bpm: 92, key: 40, minor: false, prog: [0, 7, 9, 5], style: 'rock', seed: 11, len: 38, req: { skill: 1, rep: 0 } },
    { id: 's2', n: 'Asfalto Quente', d: 1, bpm: 100, key: 45, minor: true, prog: [0, 8, 3, 10], style: 'rock', seed: 23, len: 40, req: { skill: 1, rep: 0 } },
    { id: 's3', n: 'Neon na Chuva', d: 2, bpm: 108, key: 42, minor: true, prog: [0, 10, 8, 10], style: 'balada', seed: 37, len: 44, req: { skill: 2, rep: 0 } },
    { id: 's4', n: 'Ônibus das Seis', d: 2, bpm: 118, key: 43, minor: false, prog: [0, 5, 7, 5], style: 'punk', seed: 41, len: 44, req: { skill: 3, rep: 5 } },
    { id: 's5', n: 'Cabo Desencapado', d: 3, bpm: 124, key: 40, minor: true, prog: [0, 3, 10, 8], style: 'rock', seed: 53, len: 50, req: { skill: 4, rep: 12 } },
    { id: 's6', n: 'Fita Crepe', d: 3, bpm: 130, key: 45, minor: false, prog: [0, 9, 5, 7], style: 'punk', seed: 67, len: 50, req: { skill: 5, rep: 20 } },
    { id: 's7', n: 'Microfonia', d: 4, bpm: 136, key: 38, minor: true, prog: [0, 8, 10, 7], style: 'metal', seed: 71, len: 55, req: { skill: 6, rep: 30 } },
    { id: 's8', n: 'Viaduto em Chamas', d: 4, bpm: 142, key: 43, minor: true, prog: [0, 10, 8, 7], style: 'rock', seed: 89, len: 55, req: { skill: 7, rep: 40 } },
    { id: 's9', n: 'Lenda de Garagem', d: 5, bpm: 150, key: 40, minor: true, prog: [0, 3, 8, 10], style: 'metal', seed: 97, len: 60, req: { skill: 8, rep: 55 } },
    { id: 's10', n: 'Polígono Supremo', d: 5, bpm: 160, key: 42, minor: false, prog: [0, 7, 5, 9], style: 'punk', seed: 113, len: 62, req: { skill: 9, rep: 70 } },
  ];

  // Locais de apresentação. stam = disposição gasta; transport = custo de transporte da banda.
  D.VENUES = {
    praca: { n: 'Praça Central', fans: 0, rep: 0, mem: 0, pay: 22, fansGain: 6, repGain: 1, transport: 0, crowd: 12, stam: 10, theme: 'praca' },
    bar: { n: 'Bar do Zé', fans: 15, rep: 0, mem: 0, pay: 75, fansGain: 22, repGain: 3, transport: 5, crowd: 20, stam: 25, theme: 'bar' },
    pub: { n: 'Pub Ferro Velho', fans: 60, rep: 8, mem: 1, pay: 150, fansGain: 45, repGain: 4, transport: 12, crowd: 28, stam: 25, theme: 'pub' },
    neon: { n: 'Casa de Shows Neon', fans: 250, rep: 25, mem: 2, pay: 420, fansGain: 120, repGain: 6, transport: 35, crowd: 46, stam: 30, theme: 'neon' },
    teatro: { n: 'Teatro Municipal', fans: 800, rep: 45, mem: 3, pay: 1100, fansGain: 300, repGain: 8, transport: 70, crowd: 64, stam: 30, theme: 'teatro' },
    arena: { n: 'Festival Arena', fans: 2500, rep: 70, mem: 4, pay: 3800, fansGain: 900, repGain: 12, transport: 180, crowd: 96, stam: 40, theme: 'arena' },
  };
  D.VENUE_ORDER = ['praca', 'bar', 'pub', 'neon', 'teatro', 'arena'];

  D.GUITARS = [
    { id: 'g0', n: 'Elétrica de Feira', price: 0, q: 1, win: 0, shape: 'round', col: '#8a5a3c', d: 'Desafina se você respirar perto.' },
    { id: 'g1', n: 'Raio Custom', price: 180, q: 2, win: 0.008, shape: 'dbl', col: '#d8261c', d: 'Captadores limpos, janela de acerto maior.' },
    { id: 'g2', n: 'Vértice V', price: 650, q: 3, win: 0.015, shape: 'v', col: '#f4f1ea', d: 'Formato agressivo. A plateia adora.' },
    { id: 'g3', n: 'Monólito', price: 1500, q: 4, win: 0.021, shape: 'box', col: '#2b2b2f', d: 'Pesada, precisa e indestrutível.' },
    { id: 'g4', n: 'Cometa Dourada', price: 3400, q: 5, win: 0.028, shape: 'dbl', col: '#e8b923', d: 'O instrumento das lendas.' },
  ];
  D.GUITAR_COLORS = ['#d8261c', '#e8b923', '#f4f1ea', '#2b2b2f', '#2d6cdf', '#2fa84f', '#ff2bd6', '#8a5a3c', '#3fd0ff', '#ff8a1f'];
  D.AMPS = [
    { id: 'a0', n: 'Caixinha 15W', price: 0, q: 0, drain: 1, d: 'Mal passa da primeira fila.' },
    { id: 'a1', n: 'Valvulado 50W', price: 420, q: 1, drain: 0.85, d: 'Erros derrubam menos a galera (-15%).' },
    { id: 'a2', n: 'Paredão 100W', price: 1600, q: 2, drain: 0.7, d: 'Erros derrubam bem menos a galera (-30%).' },
  ];
  D.PEDALS = [
    { id: 'p_dist', n: 'Pedal Fuzzola', price: 90, d: 'Som mais pesado e +5% de cachê.' },
    { id: 'p_delay', n: 'Pedal Eco', price: 220, d: 'Overdrive dura 40% a mais.' },
    { id: 'p_wah', n: 'Pedal Uivo', price: 320, d: 'Frases-estrela enchem 50% mais Overdrive.' },
  ];
  D.STAGE = [
    { id: 'st_lights', n: 'Kit de Luzes', price: 500, d: 'Mais refletores no palco, +10% de fãs.' },
    { id: 'st_smoke', n: 'Máquina de Fumaça', price: 900, d: 'Clima de show grande, +1 reputação por show bom.' },
    { id: 'st_pyro', n: 'Pirotecnia', price: 2800, d: 'Labaredas no Overdrive, +20% de fãs.' },
  ];
  D.ACCESSORIES = [
    { id: 'ac_band', n: 'Bandana', price: 50, cha: 1, d: '+1 carisma' },
    { id: 'ac_glass', n: 'Óculos escuros', price: 90, cha: 1, d: '+1 carisma' },
    { id: 'ac_jacket', n: 'Jaqueta de couro', price: 240, cha: 2, d: '+2 carisma' },
  ];
  D.HAIR = ['Curto', 'Moicano', 'Comprido', 'Careca'];
  D.SKINS = ['#f1c9a5', '#e0ac69', '#c68642', '#8d5524', '#5c3a21'];
  D.HAIR_COLORS = ['#1b1410', '#5a3a22', '#c9a15a', '#c8371e', '#2d6cdf', '#e8e4dc', '#ff2bd6'];
  D.CLOTH_COLORS = ['#c8371e', '#15120f', '#2d6cdf', '#2fa84f', '#e8b923', '#f4f1ea', '#7a3fd0', '#ff8a1f', '#2a3140', '#5b5047'];

  D.ROLES = {
    vocal: { n: 'Vocalista', inst: 'mic' },
    bass: { n: 'Baixista', inst: 'bass' },
    drums: { n: 'Baterista', inst: 'drums' },
    gtr2: { n: '2º Guitarrista', inst: 'gtr' },
  };
  D.ROLE_ORDER = ['bass', 'drums', 'vocal', 'gtr2'];

  D.PERSONAS = [
    { n: 'Pontual', d: 'Ensaios rendem mais sincronia.', sync: 1.5 },
    { n: 'Carismático', d: '+10% de fãs nos shows.', fans: 0.1 },
    { n: 'Esquentado', d: 'Toca muito, mas atrapalha a sincronia.', sync: 0.6, bonus: 1 },
    { n: 'Perfeccionista', d: 'Evolui duas vezes mais rápido.', xp: 2 },
    { n: 'Festeiro', d: 'Segura a galera: erros pesam menos.', drain: 0.9 },
    { n: 'Econômico', d: 'Aceita salário 30% menor.', salary: 0.7 },
    { n: 'Tímido', d: 'Some no palco: -5% de fãs.', fans: -0.05, salary: 0.85 },
  ];
  D.FIRST = ['Lia', 'Tonhão', 'Bia', 'Dudu', 'Nina', 'Caio', 'Rita', 'Juca', 'Mel', 'Téo', 'Jade', 'Zeca', 'Lola', 'Beto', 'Íris', 'Gui', 'Kika', 'Raul', 'Duda', 'Fê'];
  D.NICK = ['Grave', 'Batuque', 'Rouca', 'Trovão', 'Palheta', 'Distorção', 'Faísca', 'Metrônomo', 'Agudo', 'Pedal', 'Ferrugem', 'Cometa', 'Volume', 'Groove'];
  D.LAST = ['Matos', 'Souza', 'Prado', 'Lima', 'Teixeira', 'Rocha', 'Campos', 'Nunes', 'Vieira', 'Barros', 'Duarte', 'Freitas'];
  D.LEVELS = ['Iniciante', 'Iniciante', 'Amador', 'Amador', 'Experiente', 'Experiente', 'Profissional', 'Profissional', 'Lenda', 'Lenda'];

  D.PROMO = [
    { id: 'flyer', n: 'Colar cartazes', price: 25, d: 'Fãs da vizinhança.', fans: 10, rep: 0 },
    { id: 'radio', n: 'Anúncio na rádio', price: 180, d: 'Alcance na cidade toda.', fans: 60, rep: 3, minRep: 5 },
    { id: 'clipe', n: 'Gravar videoclipe', price: 900, d: 'Explosão de fãs e reputação.', fans: 320, rep: 6, minRep: 25 },
  ];

  const S = () => RB.S;
  D.MISSIONS = [
    { id: 'm1', n: 'Tocar na Praça Central pela primeira vez', ok: () => S().stats.busks >= 1, money: 15 },
    { id: 'm2', n: 'Fazer o primeiro show no Bar do Zé', ok: () => !!S().venueStars.bar, money: 40, rep: 2 },
    { id: 'm3', n: 'Contratar o primeiro integrante da banda', ok: () => S().band.length >= 1, money: 50 },
    { id: 'm4', n: 'Alcançar 100 fãs', ok: () => S().fans >= 100, money: 80 },
    { id: 'm5', n: 'Comprar uma guitarra melhor', ok: () => S().gear.guitars.length >= 2, rep: 3 },
    { id: 'm6', n: 'Contratar um baterista', ok: () => S().band.some(m => m.role === 'drums'), money: 100 },
    { id: 'm7', n: 'Gravar a primeira música no Estúdio Eco', ok: () => Object.keys(S().recorded).length >= 1, money: 150 },
    { id: 'm8', n: 'Juntar $1.000', ok: () => S().money >= 1000, rep: 4 },
    { id: 'm9', n: 'Tocar na Casa de Shows Neon', ok: () => !!S().venueStars.neon, money: 300 },
    { id: 'm10', n: 'Vencer uma Batalha de Bandas', ok: () => S().stats.battles >= 1, money: 250, rep: 5 },
    { id: 'm11', n: 'Montar a banda completa (4 integrantes)', ok: () => S().band.length >= 4, money: 400 },
    { id: 'm12', n: 'Lançar um álbum', ok: () => S().albums >= 1, rep: 8 },
    { id: 'm13', n: 'Lotar o Teatro Municipal', ok: () => !!S().venueStars.teatro, money: 800 },
    { id: 'm14', n: 'Ser a atração principal do Festival Arena', ok: () => !!S().venueStars.arena, money: 2000, rep: 10 },
  ];
})(window.RB);
