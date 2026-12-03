-- Regras de progressão e economia (código puro, testável fora do Roblox).
local Config = require(script.Parent.Config)
local Chart = require(script.Parent.Chart)

local Rules = {}

function Rules.defaultProfile()
	return {
		v = 1,
		money = 60,
		fans = 0,
		rep = 0,
		xp = 0,
		diff = 1,
		input = "pad", -- "pad" = controle comum, "guitar" = guitarra estilo jogo de ritmo
		best = {}, -- melhores estrelas por local
		cool = {}, -- último show por local (os.time)
		busk = { n = 0, t = 0 },
		missions = {},
		stats = { gigs = 0, busks = 0, bandGigs = 0, earned = 0 },
		bandName = "",
		purchases = {}, -- recibos já processados (monetização)
	}
end

-- completa campos que faltarem em saves antigos
function Rules.migrate(p)
	local d = Rules.defaultProfile()
	for k, v in pairs(d) do
		if p[k] == nil then
			p[k] = v
		end
	end
	for k, v in pairs(d.stats) do
		if p.stats[k] == nil then
			p.stats[k] = v
		end
	end
	return p
end

function Rules.skill(xp)
	return math.min(10, 1 + math.floor(math.sqrt(xp / 40)))
end

function Rules.song(id)
	for _, s in ipairs(Config.Songs) do
		if s.id == id then
			return s
		end
	end
	return nil
end

function Rules.songUnlocked(song, fans)
	return fans >= song.fans
end

-- pode marcar show? (verifica o perfil de quem marca: o líder ou o jogador solo)
function Rules.canBook(venueId, profile, now)
	local v = Config.Venues[venueId]
	if not v then
		return false, "Local inválido."
	end
	if profile.fans < v.fans then
		return false, ("Precisa de %d fãs."):format(v.fans)
	end
	if profile.rep < v.rep then
		return false, ("Precisa de reputação %d."):format(v.rep)
	end
	local last = profile.cool[venueId]
	if last and v.cooldown > 0 and now - last < v.cooldown then
		return false, ("O dono pediu para voltar em %d s."):format(math.ceil(v.cooldown - (now - last)))
	end
	return true
end

-- results: lista de { acc, hits, stars, failed, diff, profile } (um por músico)
-- devolve lista de recompensas { money, fans, rep, xp, lines } na mesma ordem
function Rules.reward(venueId, song, results, bandFailed, now)
	local v = Config.Venues[venueId]
	local n = #results
	local sum = 0
	for _, r in ipairs(results) do
		sum = sum + r.acc
	end
	local bandAcc = n > 0 and sum / n or 0
	local out = {}
	for _, r in ipairs(results) do
		local D = Config.Difficulties[r.diff] or Config.Difficulties[1]
		local p = r.profile
		local money, fans, rep
		local lines = {}
		if bandFailed or r.failed then
			money, fans, rep = 0, -math.floor(v.fansGain * 0.3), -2
			table.insert(lines, { "Cachê", "a galera vaiou: nada" })
		else
			local base = v.pay * (0.55 + 0.15 * song.d)
			local total = base * (0.25 + bandAcc) * (1 + 0.2 * (n - 1))
			money = total / n * D.mult
			if venueId == "praca" then
				local b = p.busk
				if now - b.t > 1200 then
					b.n = 0
				end
				money = money * (0.7 ^ b.n)
				table.insert(lines, { "Gorjetas no chapéu", "" })
			else
				table.insert(lines, { "Cachê" .. (n > 1 and " (dividido)" or ""), "" })
			end
			fans = v.fansGain * (0.2 + r.acc) * (0.7 + 0.15 * song.d) * D.mult * (1 + 0.1 * (n - 1))
			rep = v.repGain * (r.stars - 2.5) / 2.5
			if rep > 0 then
				rep = rep * (1 - p.rep / 130)
			end
			money = math.floor(money + 0.5)
			fans = math.floor(fans + 0.5)
			rep = math.floor(rep * 10 + 0.5) / 10
			lines[1][2] = "$" .. money
		end
		local xp = math.floor(r.hits * (0.4 + 0.2 * song.d))
		table.insert(lines, { "Fãs", (fans >= 0 and "+" or "") .. fans })
		table.insert(lines, { "Reputação", (rep >= 0 and "+" or "") .. rep })
		table.insert(lines, { "Experiência", "+" .. xp .. " xp" })
		table.insert(out, { money = money, fans = fans, rep = rep, xp = xp, lines = lines })
	end
	return out
end

function Rules.apply(p, venueId, rw, stars, failed, isBand, now)
	p.money = p.money + rw.money
	p.fans = math.max(0, p.fans + rw.fans)
	p.rep = math.max(0, math.min(100, p.rep + rw.rep))
	p.xp = p.xp + rw.xp
	p.stats.earned = p.stats.earned + math.max(0, rw.money)
	if venueId == "praca" then
		p.stats.busks = p.stats.busks + 1
		p.busk.n = p.busk.n + 1
		p.busk.t = now
	else
		p.stats.gigs = p.stats.gigs + 1
	end
	if isBand and not failed then
		p.stats.bandGigs = p.stats.bandGigs + 1
	end
	if not failed then
		p.best[venueId] = math.max(p.best[venueId] or 0, stars)
	end
end

local CHECK = {
	m1 = function(p) return p.stats.busks >= 1 end,
	m2 = function(p) return (p.best.bar or 0) > 0 end,
	m3 = function(p) return p.fans >= 100 end,
	m4 = function(p) return (p.best.pub or 0) > 0 end,
	m5 = function(p) return p.fans >= 500 end,
	m6 = function(p) return (p.best.neon or 0) > 0 end,
	mb1 = function(p) return p.stats.bandGigs >= 1 end,
}

-- marca missões cumpridas, paga a recompensa e devolve as novas
function Rules.checkMissions(p)
	local done = {}
	for _, m in ipairs(Config.Missions) do
		if not p.missions[m.id] and CHECK[m.id] and CHECK[m.id](p) then
			p.missions[m.id] = true
			p.money = p.money + (m.money or 0)
			table.insert(done, m)
		end
	end
	return done
end

function Rules.objective(p)
	for _, m in ipairs(Config.Missions) do
		if not m.optional and not p.missions[m.id] then
			return m.name
		end
	end
	return "Vocês dominaram a cidade! Novos palcos chegam na próxima atualização."
end

Rules.stars = Chart.stars
return Rules
