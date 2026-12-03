-- Testes da lógica compartilhada: mapa de notas, pontuação, regras e economia.
local Config, Chart, Rules = require("Config"), require("Chart"), require("Rules")
local passed = 0
local function check(cond, msg) if not cond then error("FALHA: " .. msg, 2) end passed = passed + 1 end

-- 1. mapas determinísticos, ordenados e dentro da música, para todas as combinações
for _, song in ipairs(Config.Songs) do
  for d = 1, #Config.Difficulties do
    for r = 1, #Config.Roles do
      local a, b = Chart.generate(song, d, r), Chart.generate(song, d, r)
      check(a.total == b.total and a.total > 10, "mapa determinístico " .. song.id .. d .. r)
      check(a.lanes == Config.Difficulties[d].lanes, "pistas")
      for i, n in ipairs(a.notes) do
        check(n.t == b.notes[i].t and n.lane == b.notes[i].lane, "mesma nota")
        check(n.lane >= 0 and n.lane < a.lanes, "pista válida")
        check(n.t >= song.offset and n.t <= song.offset + song.length, "nota dentro da música")
        if i > 1 then check(n.t >= a.notes[i - 1].t, "ordenado") end
      end
    end
  end
end
-- dificuldade maior => mais notas
local s = Config.Songs[3]
check(Chart.generate(s, 4, 1).total > Chart.generate(s, 1, 1).total, "Expert tem mais notas que Fácil")

-- 2. simulação: tudo certo / nada certo
local c = Chart.generate(Config.Songs[2], 2, 1)
local all = {} for i = 1, c.total do all[i] = true end
local perfect = Chart.simulate(c, all, {}, 1e9)
check(perfect.hits == c.total and perfect.misses == 0 and perfect.maxCombo == c.total, "acertou tudo")
check(Chart.stars(perfect.accuracy) == 5 and not perfect.failed, "5 estrelas")
check(perfect.energy > 0, "frases-estrela enchem Overdrive")
local none = Chart.simulate(c, {}, {}, 1e9)
check(none.failed and none.hits == 0 and none.score == 0, "errar tudo = vaiado")
-- notas futuras não contam como erro
local early = Chart.simulate(c, {}, {}, c.first - 1)
check(early.misses == 0 and not early.failed, "nada é erro antes da hora")

-- 3. Overdrive dobra pontos e só ativa com energia
local noOd = Chart.simulate(c, all, {}, 1e9)
local tOd
local acc = 0
for i, n in ipairs(c.notes) do -- acha um instante com energia >= 0.5
  local partial = {} for j = 1, i do partial[j] = true end
  local st = Chart.simulate(c, partial, {}, n.t + 0.001)
  if st.energy >= 0.5 then tOd = n.t + 0.01 break end
end
check(tOd ~= nil, "energia suficiente em algum ponto")
local withOd = Chart.simulate(c, all, { tOd }, 1e9)
check(withOd.score > noOd.score, "Overdrive aumenta a pontuação")
local fake = Chart.simulate(c, all, { c.first }, 1e9)
check(fake.score == noOd.score, "Overdrive sem energia não faz nada (anti-trapaça)")

-- 4. validação de acerto no servidor
check(Chart.validHit(c, 1, c.notes[1].t, {}), "acerto no tempo é válido")
check(not Chart.validHit(c, 1, c.notes[1].t - 1, {}), "acerto antes da nota aparecer é recusado")
check(not Chart.validHit(c, 1, c.notes[1].t, { [1] = true }), "acerto repetido é recusado")
check(not Chart.validHit(c, 99999, 0, {}), "nota inexistente é recusada")

-- 5. regras: requisitos, cooldown, recompensas
local p = Rules.defaultProfile()
check(Rules.canBook("praca", p, 0), "praça sempre liberada")
check(not Rules.canBook("bar", p, 0), "bar exige fãs")
p.fans = 20
check(Rules.canBook("bar", p, 0), "bar liberado com 20 fãs")
p.cool.bar = 100
check(not Rules.canBook("bar", p, 200), "cooldown do bar")
check(Rules.canBook("bar", p, 100 + Config.Venues.bar.cooldown + 1), "cooldown termina")

local song = Config.Songs[1]
local function res(accv, fail, prof) return { acc = accv, hits = math.floor(accv * 100), stars = Chart.stars(accv), failed = fail, diff = 2, profile = prof } end
local p1, p2 = Rules.defaultProfile(), Rules.defaultProfile()
local good = Rules.reward("bar", song, { res(0.95, false, p1) }, false, 0)[1]
local bad = Rules.reward("bar", song, { res(0.5, false, p1) }, false, 0)[1]
check(good.money > bad.money and good.fans > bad.fans, "tocar melhor paga mais")
local hard = Rules.reward("bar", Config.Songs[5], { res(0.95, false, p1) }, false, 0)[1]
check(hard.money > good.money, "música difícil paga mais")
local failed = Rules.reward("bar", song, { res(0.9, true, p1) }, false, 0)[1]
check(failed.money == 0 and failed.fans < 0, "vaiado não recebe")
local duo = Rules.reward("bar", song, { res(0.9, false, p1), res(0.9, false, p2) }, false, 0)
check(duo[1].money < good.money * 1.0 and duo[1].money > 0, "cachê dividido na banda")
check(duo[1].money + duo[2].money > Rules.reward("bar", song, { res(0.9, false, p1) }, false, 0)[1].money, "banda ganha mais no total")

-- gorjetas diminuem quando repete a praça
local pb = Rules.defaultProfile()
local m1 = Rules.reward("praca", song, { res(0.9, false, pb) }, false, 1000)[1]
Rules.apply(pb, "praca", m1, 4, false, false, 1000)
local m2 = Rules.reward("praca", song, { res(0.9, false, pb) }, false, 1010)[1]
check(m2.money < m1.money, "gorjeta diminui ao repetir")
local m3 = Rules.reward("praca", song, { res(0.9, false, pb) }, false, 1010 + 1300)[1]
check(m3.money == m1.money, "gorjeta volta ao normal depois de um tempo")

-- 6. missões e objetivo; missão de multiplayer é opcional
local pm = Rules.defaultProfile()
check(Rules.objective(pm) == Config.Missions[1].name, "primeiro objetivo")
Rules.apply(pm, "praca", m1, 4, false, false, 0)
local done = Rules.checkMissions(pm)
check(#done == 1 and done[1].id == "m1", "missão da praça cumprida")
pm.fans, pm.best = 600, { bar = 3, pub = 3, neon = 4 }
Rules.checkMissions(pm)
check(not pm.missions.mb1, "missão de banda continua pendente")
check(Rules.objective(pm):find("dominaram") ~= nil, "solo termina tudo sem multiplayer")

-- 7. progressão de habilidade e migração de save antigo
check(Rules.skill(0) == 1 and Rules.skill(40) == 2 and Rules.skill(1e9) == 10, "níveis de habilidade")
local old = { money = 5, fans = 1, rep = 0, xp = 0, stats = { gigs = 1 }, best = {}, cool = {}, missions = {} }
Rules.migrate(old)
check(old.busk and old.stats.busks == 0 and old.diff == 1 and old.input == "pad", "save antigo é completado")

-- 8. modo guitarra: segurar trastes + palhetar
do
	local c = { window = 0.1, lanes = 5, total = 4, notes = {
		{ t = 1.0, lane = 2 },
		{ t = 2.0, lane = 0 }, { t = 2.0, lane = 2 },
		{ t = 3.0, lane = 4 },
	} }
	local function m(held, t, hits) return Chart.strumMatch(c, hits or {}, held, t, 1) end
	local r = m({ [2] = true }, 1.05)
	check(r and #r == 1 and r[1] == 1, "nota simples com o traste certo")
	r = m({ [0] = true, [2] = true }, 1.0)
	check(r and r[1] == 1, "segurar trastes mais baixos é permitido")
	check(m({ [3] = true }, 1.0) == nil, "traste errado erra")
	check(m({ [2] = true, [3] = true }, 1.0) == nil, "traste mais alto segurado erra a nota")
	check(m({ [2] = true }, 1.2) == nil, "palhetada fora da janela erra")
	check(m({}, 1.0) == nil, "palhetar sem traste erra")
	r = m({ [0] = true, [2] = true }, 2.0, { [1] = true })
	check(r and #r == 2, "acorde completo acerta as duas notas")
	check(m({ [2] = true }, 2.0, { [1] = true }) == nil, "acorde incompleto erra")
	check(m({ [0] = true, [1] = true, [2] = true }, 2.0, { [1] = true }) == nil, "acorde com traste a mais erra")
	r = m({ [4] = true }, 3.0, { [1] = true, [2] = true, [3] = true })
	check(r and r[1] == 4, "pula notas já acertadas")
	-- em uma música real: tocar perfeitamente pela palhetada dá 100%
	local song = Config.Songs[4]
	for d = 1, 4 do
		local ch = Chart.generate(song, d, 1)
		local hits, i = {}, 1
		while i <= ch.total do
			local held, j = {}, i
			while j <= ch.total and ch.notes[j].t == ch.notes[i].t do held[ch.notes[j].lane] = true; j = j + 1 end
			local got = Chart.strumMatch(ch, hits, held, ch.notes[i].t, 1)
			check(got and #got == j - i, "palhetada perfeita acerta tudo (dif " .. d .. ")")
			for _, k in ipairs(got or {}) do hits[k] = true end
			i = j
		end
		check(Chart.simulate(ch, hits, {}, 1e9).accuracy == 1, "precisão 100% na palhetada")
	end
end

print(("OK: %d verificações passaram"):format(passed))
