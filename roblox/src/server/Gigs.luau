-- Shows: marcar no local, levar a banda (ou só você) ao palco, sincronizar a música,
-- validar os acertos enviados pelos clientes e pagar cachê, fãs e reputação.
local Players = game:GetService("Players")
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Chart = require(ReplicatedStorage.Shared.Chart)
local Rules = require(ReplicatedStorage.Shared.Rules)
local Remotes = require(script.Parent.Remotes)
local PlayerData = require(script.Parent.PlayerData)
local Bands = require(script.Parent.Bands)
local Props = require(script.Parent.Props)
local Mon = require(script.Parent.Monetization)

local Gigs = { sessions = {}, byPlayer = {}, byVenue = {} }
local City
local COUNTDOWN = 4
local GRACE = 1.0 -- segundos de tolerância antes de o servidor contar uma nota como erro

local function notify(p, msg)
	Remotes.Notify:FireClient(p, msg)
end
local function now()
	return workspace:GetServerTimeNow()
end
local function roleIndex(id)
	for i, r in ipairs(Config.Roles) do
		if r.id == id then
			return i
		end
	end
	return 1
end

function Gigs.busy(p)
	return Gigs.byPlayer[p] ~= nil
end

-- quem pode marcar e o que falta
local function bookingCheck(p, venueId)
	if Gigs.byPlayer[p] then
		return false, "Você já está em um show."
	end
	local b = Bands.get(p)
	if b and b.leader ~= p then
		return false, "Só o líder da banda (" .. b.leader.DisplayName .. ") marca shows."
	end
	local prof = PlayerData.get(p)
	if not prof then
		return false, "Carregando seu perfil..."
	end
	if Gigs.byVenue[venueId] then
		return false, "O palco está ocupado por outra banda. Espere o show acabar!"
	end
	return Rules.canBook(venueId, prof, os.time())
end

function Gigs.open(p, venueId)
	local v = Config.Venues[venueId]
	local prof = PlayerData.get(p)
	if not v or not prof then
		return
	end
	local ok, why = bookingCheck(p, venueId)
	local songs = {}
	for _, s in ipairs(Config.Songs) do
		table.insert(songs, { id = s.id, name = s.name, d = s.d, fans = s.fans, unlocked = Rules.songUnlocked(s, prof.fans) })
	end
	Remotes.OpenVenue:FireClient(p, {
		venueId = venueId,
		name = v.name,
		ok = ok,
		why = why,
		songs = songs,
		members = #Bands.members(p),
		bandName = Bands.name(p),
		pay = v.pay,
		reqFans = v.fans,
		reqRep = v.rep,
	})
end

local function setOnStage(p, role, spot, s)
	local char = p.Character
	local hrp = char and char:FindFirstChild("HumanoidRootPart")
	if not hrp then
		return false
	end
	hrp.Anchored = true
	char:PivotTo(spot)
	char:SetAttribute("StageRole", role)
	char:SetAttribute("GigStart", s.start)
	char:SetAttribute("GigBpm", s.song.bpm)
	local venue = City.venues[s.venue]
	if role == "guitar" or role == "gtr2" or role == "bass" then
		if role == "guitar" and char:FindFirstChild("Instrumento") then
			Props.setMode(char, "play")
		else
			local color = role == "bass" and Color3.fromRGB(45, 108, 223) or role == "gtr2" and Color3.fromRGB(47, 168, 79) or Color3.fromRGB(216, 38, 28)
			Props.attach(char, Props.guitar(color, role == "bass"), "play")
		end
	elseif role == "drums" then
		local kit = Props.drums(venue.folder, spot * CFrame.new(0, -3, -2.2) * CFrame.Angles(0, math.pi, 0))
		table.insert(s.props, kit)
	elseif role == "vocal" then
		local mic = Props.mic(venue.folder, spot * CFrame.new(0, -3, -2) * CFrame.Angles(0, math.pi, 0))
		table.insert(s.props, mic)
	end
	return true
end

local function leaveStage(p, s, i)
	local char = p.Character
	if not char then
		return
	end
	char:SetAttribute("StageRole", nil)
	char:SetAttribute("GigStart", nil)
	char:SetAttribute("GigBpm", nil)
	local hrp = char:FindFirstChild("HumanoidRootPart")
	local venue = City.venues[s.venue]
	if hrp then
		char:PivotTo(CFrame.new(venue.exit + Vector3.new((i or 0) * 3, 0, 0)))
		hrp.Anchored = false
	end
	-- devolve a guitarra para as costas; instrumentos emprestados do palco somem
	local inst = char:FindFirstChild("Instrumento")
	if inst then
		if inst:GetAttribute("Own") then
			Props.setMode(char, "back")
		else
			inst:Destroy()
			Gigs.giveGuitar(char)
		end
	end
end

function Gigs.giveGuitar(char)
	local g = Props.attach(char, Props.guitar(Color3.fromRGB(216, 38, 28), false), "back")
	if g then
		g:SetAttribute("Own", true)
	end
end

local function stageFx(s, leader)
	local venue = City.venues[s.venue]
	local lights = venue.folder:FindFirstChild("Palco") and venue.folder.Palco:FindFirstChild("Luzes")
	s.restoreLights = {}
	if Mon.has(leader, "VIP") and lights then
		for _, l in ipairs(lights:GetChildren()) do
			table.insert(s.restoreLights, { l, l.Color })
			l.Color = Color3.fromRGB(255, 196, 60)
			local sl = l:FindFirstChildOfClass("SpotLight")
			if sl then
				table.insert(s.restoreLights, { sl, sl.Color })
				sl.Color = l.Color
			end
		end
		for _, x in ipairs({ -1, 1 }) do
			local sp = venue.stagePart
			local base = Props.part(venue.folder, Vector3.new(1.5, 1, 1.5), sp.CFrame * CFrame.new(x * (sp.Size.X / 2 - 2), 2, sp.Size.Z / 2 - 1.5), Color3.fromRGB(21, 18, 15))
			local fire = Instance.new("Fire")
			fire.Size = 8
			fire.Heat = 18
			fire.Parent = base
			table.insert(s.props, base)
		end
	end
	local prof = PlayerData.get(leader)
	if prof and (prof.confetti or 0) > 0 then
		prof.confetti = prof.confetti - 1
		local e = Props.part(venue.folder, Vector3.new(30, 1, 6), venue.spots.vocal * CFrame.new(0, 14, 0), Color3.new(1, 1, 1))
		e.Transparency = 1
		e.CanCollide = false
		local pe = Instance.new("ParticleEmitter")
		pe.Rate = 60
		pe.Lifetime = NumberRange.new(3, 5)
		pe.Speed = NumberRange.new(2, 6)
		pe.SpreadAngle = Vector2.new(60, 60)
		pe.Acceleration = Vector3.new(0, -6, 0)
		pe.Size = NumberSequence.new(0.3)
		pe.Color = ColorSequence.new(Color3.fromRGB(255, 210, 63), Color3.fromRGB(255, 43, 214))
		pe.Parent = e
		table.insert(s.props, e)
	end
end

function Gigs.start(p, venueId, songId)
	if type(venueId) ~= "string" or type(songId) ~= "string" or not Config.Venues[venueId] then
		return
	end
	local ok, why = bookingCheck(p, venueId)
	if not ok then
		return notify(p, why)
	end
	local prof = PlayerData.get(p)
	local song = Rules.song(songId)
	if not song or not Rules.songUnlocked(song, prof.fans) then
		return notify(p, "Essa música ainda está bloqueada.")
	end
	local venue = City.venues[venueId]
	local s = { id = HttpService:GenerateGUID(false), venue = venueId, song = song, start = now() + COUNTDOWN, leader = p, parts = {}, props = {}, done = false }
	for _, m in ipairs(Bands.members(p)) do
		local mp = PlayerData.get(m.player)
		if mp and not Gigs.byPlayer[m.player] and m.player.Character then
			local ri = roleIndex(m.role)
			local pt = { player = m.player, role = m.role, roleIndex = ri, diff = mp.diff, chart = Chart.generate(song, mp.diff, ri), hits = {}, od = {}, quit = false }
			if setOnStage(m.player, m.role, venue.spots[m.role], s) then
				table.insert(s.parts, pt)
				Gigs.byPlayer[m.player] = s
			end
		end
	end
	if #s.parts == 0 then
		return notify(p, "Não foi possível subir ao palco agora.")
	end
	s.isBand = #s.parts > 1
	Gigs.sessions[s.id] = s
	Gigs.byVenue[venueId] = s
	stageFx(s, p)
	-- música para quem está assistindo de fora (os músicos ouvem uma cópia local sincronizada)
	if song.soundId ~= "" then
		local snd = Instance.new("Sound")
		snd.Name = "MusicaDoShow"
		snd.SoundId = song.soundId
		snd.Volume = 0.7
		snd.RollOffMaxDistance = 220
		snd.Parent = venue.stagePart
		table.insert(s.props, snd)
		task.delay(COUNTDOWN, function()
			if not s.done then
				snd:Play()
			end
		end)
	end
	local roster = {}
	for _, pt in ipairs(s.parts) do
		table.insert(roster, { userId = pt.player.UserId, name = pt.player.DisplayName, role = pt.role })
	end
	for _, pt in ipairs(s.parts) do
		Remotes.GigStart:FireClient(pt.player, {
			sid = s.id,
			venueId = venueId,
			venueName = Config.Venues[venueId].name,
			songId = song.id,
			start = s.start,
			roleIndex = pt.roleIndex,
			diff = pt.diff,
			camera = venue.camera,
			bandName = Bands.name(p),
			roster = roster,
		})
	end
end

local function partOf(s, p)
	for _, pt in ipairs(s.parts) do
		if pt.player == p then
			return pt
		end
	end
	return nil
end

local function onHits(p, sid, hits, od)
	local s = Gigs.byPlayer[p]
	if not s or s.id ~= sid or s.done or type(hits) ~= "table" or type(od) ~= "table" then
		return
	end
	local pt = partOf(s, p)
	if not pt or pt.quit then
		return
	end
	local t = now() - s.start
	local n = 0
	for _, idx in ipairs(hits) do
		n = n + 1
		if n > 64 then
			break
		end
		if type(idx) == "number" and Chart.validHit(pt.chart, idx, t, pt.hits) then
			pt.hits[idx] = true
		end
	end
	for i, x in ipairs(od) do
		if i > 4 then
			break
		end
		local last = pt.od[#pt.od]
		if type(x) == "number" and x >= 0 and x <= t + 0.5 and (not last or x > last) then
			table.insert(pt.od, x)
		end
	end
end

local function finish(s, bandFailed)
	if s.done then
		return
	end
	s.done = true
	local song, venueId = s.song, s.venue
	local inputs, active = {}, {}
	for _, pt in ipairs(s.parts) do
		if not pt.quit and pt.player.Parent then
			local st = Chart.simulate(pt.chart, pt.hits, pt.od, 1e9)
			pt.final = st
			local prof = PlayerData.get(pt.player)
			if prof then
				table.insert(inputs, { acc = st.accuracy, hits = st.hits, stars = Chart.stars(st.accuracy), failed = false, diff = pt.diff, profile = prof })
				table.insert(active, pt)
			end
		end
	end
	local rw = Rules.reward(venueId, song, inputs, bandFailed, os.time())
	local leaderProf = PlayerData.get(s.leader)
	if leaderProf and venueId ~= "praca" then
		leaderProf.cool[venueId] = os.time()
	end
	for i, pt in ipairs(active) do
		local prof, stars = inputs[i].profile, bandFailed and 0 or inputs[i].stars
		Rules.apply(prof, venueId, rw[i], stars, bandFailed, s.isBand, os.time())
		local done = Rules.checkMissions(prof)
		local names = {}
		for _, m in ipairs(done) do
			table.insert(names, m.name)
		end
		Remotes.GigEnd:FireClient(pt.player, {
			sid = s.id,
			failed = bandFailed,
			stars = stars,
			score = pt.final.score,
			hits = pt.final.hits,
			total = pt.chart.total,
			maxCombo = pt.final.maxCombo,
			songName = song.name,
			venueName = Config.Venues[venueId].name,
			lines = rw[i].lines,
			missions = names,
		})
		PlayerData.sync(pt.player)
	end
	task.delay(bandFailed and 2.5 or 1.5, function()
		for i, pt in ipairs(s.parts) do
			if Gigs.byPlayer[pt.player] == s then
				Gigs.byPlayer[pt.player] = nil
			end
			if pt.player.Parent and not pt.quit then
				leaveStage(pt.player, s, i)
			end
		end
		for _, pr in ipairs(s.props) do
			pr:Destroy()
		end
		for _, r in ipairs(s.restoreLights or {}) do
			r[1].Color = r[2]
		end
		Gigs.sessions[s.id] = nil
		if Gigs.byVenue[venueId] == s then
			Gigs.byVenue[venueId] = nil
		end
		Remotes.GigState:FireAllClients({ venueId = venueId, ended = true })
	end)
end

local function quit(p)
	local s = Gigs.byPlayer[p]
	if not s then
		return
	end
	local pt = partOf(s, p)
	if pt and not pt.quit then
		pt.quit = true
		Gigs.byPlayer[p] = nil
		if p.Parent then
			leaveStage(p, s, 0)
			Remotes.GigEnd:FireClient(p, { sid = s.id, quit = true, songName = s.song.name, venueName = Config.Venues[s.venue].name, lines = {}, missions = {} })
		end
	end
end

local function tick()
	for _, s in pairs(Gigs.sessions) do
		if not s.done then
			local t = now() - s.start
			local sum, n, endT = 0, 0, 0
			local board = {}
			for _, pt in ipairs(s.parts) do
				if pt.chart.endT > endT then
					endT = pt.chart.endT
				end
				if not pt.quit and pt.player.Parent then
					local st = Chart.simulate(pt.chart, pt.hits, pt.od, t - GRACE)
					sum = sum + st.meter
					n = n + 1
					table.insert(board, { name = pt.player.DisplayName, role = pt.role, score = st.score, combo = st.combo, meter = st.meter })
				end
			end
			local hype = n > 0 and sum / n or 0
			Remotes.GigState:FireAllClients({ venueId = s.venue, sid = s.id, hype = hype, start = s.start, bpm = s.song.bpm, board = board })
			if n == 0 then
				finish(s, false)
			elseif hype <= 0 and t > 0 then
				finish(s, true)
			elseif t >= endT + GRACE + 0.5 then
				finish(s, false)
			end
		end
	end
end

function Gigs.init(city)
	City = city
	Bands.busy = Gigs.busy
	for id, info in pairs(City.venues) do
		info.prompt.Triggered:Connect(function(p)
			Gigs.open(p, id)
		end)
	end
	Remotes.RequestGig.OnServerEvent:Connect(Gigs.start)
	Remotes.GigHits.OnServerEvent:Connect(onHits)
	Remotes.GigQuit.OnServerEvent:Connect(quit)
	Remotes.SetDifficulty.OnServerEvent:Connect(function(p, d)
		local prof = PlayerData.get(p)
		if prof and type(d) == "number" and Config.Difficulties[d] and not Gigs.byPlayer[p] then
			prof.diff = math.floor(d)
			PlayerData.sync(p)
		end
	end)
	Remotes.SetInput.OnServerEvent:Connect(function(p, mode)
		local prof = PlayerData.get(p)
		if prof and (mode == "pad" or mode == "guitar") then
			prof.input = mode
			PlayerData.sync(p)
		end
	end)
	Players.PlayerRemoving:Connect(quit)
	task.spawn(function()
		while true do
			task.wait(0.5)
			tick()
		end
	end)
end

return Gigs
