-- Gerador de mapa de notas e simulador de pontuação.
-- Código puro (sem APIs do Roblox): o cliente usa para desenhar/mostrar e o servidor usa
-- o MESMO cálculo para validar e pontuar (o cliente não decide a própria pontuação).
local Config = require(script.Parent.Config)

local Chart = {}
Chart.HIT_WINDOW = 0.1 -- segundos para cada lado da nota
Chart.OD_DRAIN = 0.075 -- quanto de Overdrive gasta por segundo

-- gerador pseudoaleatório determinístico (igual no cliente e no servidor)
local function rng(seed)
	local s = (seed * 9301 + 49297) % 2147483647
	if s <= 0 then
		s = s + 2147483646
	end
	return function()
		s = (s * 16807) % 2147483647
		return (s - 1) / 2147483646
	end
end
Chart.rng = rng

local function clamp(v, a, b)
	if v < a then
		return a
	elseif v > b then
		return b
	end
	return v
end

local STEPS = { -2, -1, -1, 0, 1, 1, 2 }

-- song: entrada de Config.Songs; diffIndex 1..4; roleIndex 1..5
function Chart.generate(song, diffIndex, roleIndex)
	local D = Config.Difficulties[diffIndex] or Config.Difficulties[1]
	local role = Config.Roles[roleIndex] or Config.Roles[1]
	local r = rng(song.seed * 7 + roleIndex * 131 + diffIndex * 17)
	local beat = 60 / song.bpm
	local lanes, grid = D.lanes, D.grid
	local dens = math.min(0.95, D.dens * role.dens)
	local first = song.offset + 4 * beat
	local last = song.offset + song.length - 2 * beat
	local bars = math.max(2, math.floor((last - first) / (4 * beat)))
	local notes = {}
	local lane = math.floor(lanes / 2)

	local function add(t, ln, bar)
		local ph = math.floor(bar / 2)
		table.insert(notes, { t = t, lane = ln, bar = bar, ph = ph, star = (ph % 3 == 2) })
	end

	local sections = math.ceil(bars / 8)
	for sec = 0, sections - 1 do
		local riff = {}
		for st = 0, 31, grid do
			if st == 0 or r() < dens then
				lane = clamp(lane + STEPS[math.floor(r() * #STEPS) + 1], 0, lanes - 1)
				table.insert(riff, { st = st, lane = lane, chord = r() < D.chord })
			end
		end
		for rep = 0, 3 do
			local bar0 = sec * 8 + rep * 2
			if bar0 < bars then
				for _, n in ipairs(riff) do
					local bar = bar0 + math.floor(n.st / 16)
					if bar < bars then
						local ln = n.lane
						if rep == 3 and r() < 0.5 then
							ln = clamp(ln + (r() < 0.5 and -1 or 1), 0, lanes - 1)
						end
						local t = first + (bar0 * 16 + n.st) * beat / 4
						add(t, ln, bar)
						if n.chord then
							local l2 = (ln + 2 < lanes) and (ln + 2) or (ln - 2)
							if l2 >= 0 then
								add(t, l2, bar)
							end
						end
					end
				end
			end
		end
	end
	-- acorde final
	local tEnd = first + bars * 4 * beat
	add(tEnd, 0, -1)
	add(tEnd, math.min(2, lanes - 1), -1)
	notes[#notes].star, notes[#notes - 1].star = false, false

	table.sort(notes, function(a, b)
		if a.t ~= b.t then
			return a.t < b.t
		end
		return a.lane < b.lane
	end)

	local starCount = {}
	for _, n in ipairs(notes) do
		if n.star then
			starCount[n.ph] = (starCount[n.ph] or 0) + 1
		end
	end
	return {
		notes = notes,
		lanes = lanes,
		beat = beat,
		first = first,
		endT = tEnd + 2 * beat,
		starCount = starCount,
		total = #notes,
		lead = D.speed, -- segundos que a nota leva para descer a pista
		window = Chart.HIT_WINDOW,
	}
end

-- Simula a apresentação até o instante upTo (segundos de música).
-- hits: tabela [índice da nota] = true; od: lista crescente de instantes em que o Overdrive foi acionado.
-- drain: multiplicador de quanto um erro derruba o desempenho.
function Chart.simulate(c, hits, od, upTo, drain)
	drain = drain or 1
	local st = { score = 0, combo = 0, maxCombo = 0, hits = 0, misses = 0, meter = 0.6, energy = 0, odUntil = -1, failed = false, failAt = nil, mult = 1 }
	local phHit, phFail = {}, {}
	local oi = 1
	local W = c.window

	local function activate(t)
		if t >= st.odUntil and st.energy >= 0.5 then
			st.odUntil = t + st.energy / Chart.OD_DRAIN
			st.energy = 0
		end
	end

	for i, n in ipairs(c.notes) do
		while od[oi] and od[oi] <= n.t and od[oi] <= upTo do
			activate(od[oi])
			oi = oi + 1
		end
		local hit = hits[i] == true
		local missed = (not hit) and (n.t + W < upTo)
		if hit then
			st.combo = st.combo + 1
			if st.combo > st.maxCombo then
				st.maxCombo = st.combo
			end
			st.mult = math.min(4, 1 + math.floor(st.combo / 10))
			local active = n.t < st.odUntil
			st.score = st.score + 50 * st.mult * (active and 2 or 1)
			st.meter = math.min(1, st.meter + 0.025)
			st.hits = st.hits + 1
			if n.star then
				phHit[n.ph] = (phHit[n.ph] or 0) + 1
				if not phFail[n.ph] and phHit[n.ph] == c.starCount[n.ph] then
					st.energy = math.min(1, st.energy + 0.25)
				end
			end
		elseif missed then
			st.combo = 0
			st.mult = 1
			st.misses = st.misses + 1
			st.meter = st.meter - 0.065 * drain
			if n.star then
				phFail[n.ph] = true
			end
			if st.meter <= 0 then
				st.meter = 0
				if not st.failed then
					st.failed = true
					st.failAt = n.t
				end
			end
		end
	end
	while od[oi] and od[oi] <= upTo do
		activate(od[oi])
		oi = oi + 1
	end
	st.odActive = upTo < st.odUntil
	if st.odActive then
		st.energyShown = (st.odUntil - upTo) * Chart.OD_DRAIN
	else
		st.energyShown = st.energy
	end
	st.accuracy = c.total > 0 and st.hits / c.total or 0
	return st
end

function Chart.stars(acc)
	if acc >= 0.95 then
		return 5
	elseif acc >= 0.85 then
		return 4
	elseif acc >= 0.7 then
		return 3
	elseif acc >= 0.5 then
		return 2
	end
	return 1
end

-- Palhetada no modo guitarra: com os trastes "held" (held[lane0] = true) segurados no instante t,
-- devolve os índices das notas acertadas (nota simples ou acorde inteiro) ou nil se errou.
-- Nota simples: o traste mais alto segurado tem que ser o da nota (segurar trastes mais baixos é permitido).
-- Acorde: os trastes segurados têm que ser exatamente os do acorde.
function Chart.strumMatch(c, hits, held, t, from)
	local W = c.window
	local target = nil
	for i = from or 1, c.total do
		local n = c.notes[i]
		if n.t - t > W then
			break
		end
		if not hits[i] and n.t >= t - W then
			target = n.t
			break
		end
	end
	if not target then
		return nil
	end
	local idx, need = {}, {}
	for i = from or 1, c.total do
		local n = c.notes[i]
		if n.t > target + 1e-6 then
			break
		end
		if not hits[i] and math.abs(n.t - target) < 1e-6 then
			table.insert(idx, i)
			need[n.lane] = true
		end
	end
	local highest = -1
	for ln = 0, c.lanes - 1 do
		if held[ln] then
			highest = ln
		end
	end
	if #idx == 1 then
		local ln = c.notes[idx[1]].lane
		if held[ln] and highest == ln then
			return idx
		end
		return nil
	end
	for ln = 0, c.lanes - 1 do
		if (held[ln] == true) ~= (need[ln] == true) then
			return nil
		end
	end
	return idx
end

-- O servidor só aceita um acerto se ele chegar depois da nota existir e dentro de uma tolerância de rede.
function Chart.validHit(c, index, songTimeAtServer, already)
	local n = c.notes[index]
	if not n or already[index] then
		return false
	end
	return songTimeAtServer >= n.t - c.window - 0.05 and songTimeAtServer <= n.t + 3
end

return Chart
