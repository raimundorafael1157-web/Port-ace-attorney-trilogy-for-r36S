-- Animação dos shows feita no cliente (sem arquivos de animação): músicos balançam e tocam no ritmo,
-- a plateia pula e levanta os braços conforme a empolgação e as luzes pulsam na batida.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local Anim = {}
local musicians = {} -- [character] = { joints = { {motor, baseC0, kind} }, role, start, bpm }
local venues = {} -- [venueId] = { hype, start, bpm, crowd = {...}, lights = {...} }

local function now()
	return workspace:GetServerTimeNow()
end

-- ===== músicos =====
local function joint(char, r15Part, r15Name, r6Name)
	local p = char:FindFirstChild(r15Part)
	local m = p and p:FindFirstChild(r15Name)
	if not m then
		local torso = char:FindFirstChild("Torso")
		m = torso and torso:FindFirstChild(r6Name)
	end
	if m and m:IsA("Motor6D") then
		return m
	end
	return nil
end

local function stopMusician(char)
	local m = musicians[char]
	if not m then
		return
	end
	for _, j in ipairs(m.joints) do
		if j.motor.Parent then
			j.motor.C0 = j.base
		end
	end
	musicians[char] = nil
end

local function startMusician(char)
	stopMusician(char)
	local role = char:GetAttribute("StageRole")
	if not role then
		return
	end
	local m = { role = role, start = char:GetAttribute("GigStart") or now(), bpm = char:GetAttribute("GigBpm") or 120, joints = {} }
	local function add(kind, a, b, c)
		local motor = joint(char, a, b, c)
		if motor then
			table.insert(m.joints, { motor = motor, base = motor.C0, kind = kind })
		end
	end
	add("neck", "Head", "Neck", "Neck")
	add("rarm", "RightUpperArm", "RightShoulder", "Right Shoulder")
	add("larm", "LeftUpperArm", "LeftShoulder", "Left Shoulder")
	musicians[char] = m
end

local function watchCharacter(char)
	char:GetAttributeChangedSignal("StageRole"):Connect(function()
		if char:GetAttribute("StageRole") then
			task.wait() -- espera GigStart/GigBpm chegarem juntos
			startMusician(char)
		else
			stopMusician(char)
		end
	end)
	if char:GetAttribute("StageRole") then
		startMusician(char)
	end
	char.AncestryChanged:Connect(function()
		if not char.Parent then
			musicians[char] = nil
		end
	end)
end

local function animateMusician(m, t)
	local beat = 60 / m.bpm
	local songT = t - m.start
	if songT < 0 then
		return
	end
	local ph = (songT / beat) % 1
	local half = (songT / (beat / 2)) % 1
	local pulse = math.exp(-ph * 5) -- pico em cada batida
	for _, j in ipairs(m.joints) do
		local off = CFrame.new()
		if j.kind == "neck" then
			off = CFrame.Angles(-0.25 * pulse, 0, 0)
		elseif m.role == "drums" then
			local hit = (j.kind == "rarm") and half or ((half + 0.5) % 1)
			off = CFrame.Angles(0.6 + 0.7 * math.exp(-hit * 6), 0, 0)
		elseif m.role == "vocal" then
			if j.kind == "rarm" then
				off = CFrame.Angles(1.6, 0, 0.2) -- segurando o microfone
			else
				off = CFrame.Angles(0.4 + 1.2 * math.max(0, math.sin(songT * math.pi / (beat * 4))), 0, 0)
			end
		else
			-- guitarra/baixo: mão direita palheta em colcheias, mão esquerda no braço do instrumento
			if j.kind == "rarm" then
				off = CFrame.Angles(0.5 + 0.35 * math.sin(half * math.pi * 2), 0, 0)
			else
				off = CFrame.Angles(0.9, 0, -0.3)
			end
		end
		j.motor.C0 = j.base * off
	end
end

-- ===== plateia e luzes =====
local function venueFolder(id)
	local city = workspace:FindFirstChild("City")
	local vf = city and city:FindFirstChild("Venues")
	return vf and vf:FindFirstChild(id)
end

local function collectVenue(id)
	local f = venueFolder(id)
	if not f then
		return nil
	end
	local v = { crowd = {}, lights = {} }
	local plateia = f:FindFirstChild("Plateia", true)
	if plateia then
		for _, npc in ipairs(plateia:GetChildren()) do
			if npc:IsA("Model") then
				local pivot = npc:GetPivot()
				local entry = { model = npc, base = pivot, seed = math.random() * 10, arms = {} }
				for _, name in ipairs({ "ArmL", "ArmR" }) do
					local a = npc:FindFirstChild(name)
					if a then
						table.insert(entry.arms, { part = a, rel = pivot:ToObjectSpace(a.CFrame), side = name == "ArmL" and -1 or 1 })
					end
				end
				table.insert(v.crowd, entry)
			end
		end
	end
	local luzes = f:FindFirstChild("Luzes", true)
	if luzes then
		for _, l in ipairs(luzes:GetDescendants()) do
			if l:IsA("SpotLight") or l:IsA("PointLight") then
				table.insert(v.lights, { light = l, base = l.Brightness })
			end
		end
	end
	return v
end

local function stopVenue(id)
	local v = venues[id]
	if not v then
		return
	end
	for _, e in ipairs(v.crowd) do
		if e.model.Parent then
			e.model:PivotTo(e.base)
			for _, a in ipairs(e.arms) do
				a.part.CFrame = e.base * a.rel
			end
		end
	end
	for _, l in ipairs(v.lights) do
		if l.light.Parent then
			l.light.Brightness = l.base
		end
	end
	venues[id] = nil
end

function Anim.state(s)
	if s.ended then
		stopVenue(s.venueId)
		return
	end
	local v = venues[s.venueId]
	if not v then
		v = collectVenue(s.venueId)
		if not v then
			return
		end
		venues[s.venueId] = v
	end
	v.hype, v.start, v.bpm = s.hype or 0.5, s.start, s.bpm or 120
end

local camPos = Vector3.new()
local function animateVenue(v, t)
	local songT = t - v.start
	if songT < 0 then
		return
	end
	local beat = 60 / v.bpm
	local ph = (songT / beat) % 1
	local pulse = math.exp(-ph * 5)
	local hype = v.hype or 0.5
	for _, e in ipairs(v.crowd) do
		if (e.base.Position - camPos).Magnitude < 220 and e.model.Parent then
			local jump = hype > 0.35 and (0.25 + 0.9 * hype) * math.abs(math.sin((songT / beat + e.seed) * math.pi)) or 0
			local p = e.base * CFrame.new(0, jump, 0)
			e.model:PivotTo(p)
			local raise = hype > 0.6 and (1.8 + 0.6 * math.sin(songT * 3 + e.seed)) or (hype > 0.35 and 0.4 or 0)
			for _, a in ipairs(e.arms) do
				a.part.CFrame = p * a.rel * CFrame.new(0, 1, 0) * CFrame.Angles(0, 0, a.side * raise) * CFrame.new(0, -1, 0)
			end
		end
	end
	for _, l in ipairs(v.lights) do
		if l.light.Parent then
			l.light.Brightness = l.base * (0.55 + 0.9 * pulse * (0.5 + hype))
		end
	end
end

function Anim.init()
	local function onPlayer(p)
		p.CharacterAdded:Connect(watchCharacter)
		if p.Character then
			watchCharacter(p.Character)
		end
	end
	Players.PlayerAdded:Connect(onPlayer)
	for _, p in ipairs(Players:GetPlayers()) do
		onPlayer(p)
	end
	RunService.RenderStepped:Connect(function()
		local t = now()
		camPos = workspace.CurrentCamera.CFrame.Position
		for _, m in pairs(musicians) do
			animateMusician(m, t)
		end
		for _, v in pairs(venues) do
			animateVenue(v, t)
		end
	end)
end

return Anim
