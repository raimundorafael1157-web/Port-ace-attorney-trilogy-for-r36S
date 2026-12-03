-- Constrói a cidade low poly por código: ruas, quarteirões, prédios, parques, casa,
-- praça com palco e casas de show (com interior, palco, plateia e balcão para marcar show).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lighting = game:GetService("Lighting")
local Config = require(ReplicatedStorage.Shared.Config)
local Props = require(script.Parent.Props)
local part, wedge = Props.part, Props.wedge

local City = { venues = {} }
local B, ROAD = Config.BLOCK, Config.ROAD
local HALF = (B - ROAD) / 2 -- meia largura útil do quarteirão
local CURB = 0.6 -- altura da calçada
local rnd = Random.new(2024)

local C = {
	asphalt = Color3.fromRGB(46, 44, 48),
	sidewalk = Color3.fromRGB(141, 136, 128),
	grass = Color3.fromRGB(79, 107, 57),
	line = Color3.fromRGB(232, 198, 74),
	ink = Color3.fromRGB(21, 18, 15),
	warm = Color3.fromRGB(255, 207, 122),
	glass = Color3.fromRGB(58, 68, 78),
}
local WALLS = { Color3.fromRGB(201, 183, 156), Color3.fromRGB(163, 93, 72), Color3.fromRGB(125, 139, 153), Color3.fromRGB(214, 198, 168), Color3.fromRGB(140, 109, 90), Color3.fromRGB(108, 125, 106), Color3.fromRGB(184, 162, 122) }

local function folder(name, parent)
	local f = Instance.new("Folder")
	f.Name = name
	f.Parent = parent
	return f
end

local function setupLighting()
	Lighting.ClockTime = 17.7
	Lighting.Brightness = 2
	Lighting.OutdoorAmbient = Color3.fromRGB(128, 110, 110)
	Lighting.Ambient = Color3.fromRGB(70, 60, 60)
	Lighting.FogColor = Color3.fromRGB(184, 112, 78)
	Lighting.FogStart = 250
	Lighting.FogEnd = 1100
	local atm = Instance.new("Atmosphere")
	atm.Density = 0.3
	atm.Color = Color3.fromRGB(230, 160, 110)
	atm.Decay = Color3.fromRGB(110, 70, 90)
	atm.Glare = 0.4
	atm.Haze = 1.2
	atm.Parent = Lighting
	local bloom = Instance.new("BloomEffect")
	bloom.Intensity = 0.6
	bloom.Size = 20
	bloom.Threshold = 1.6
	bloom.Parent = Lighting
end

-- prédio genérico com faixas de janelas (algumas acesas)
local function building(parent, cx, cz, w, d, h)
	local col = WALLS[rnd:NextInteger(1, #WALLS)]
	part(parent, Vector3.new(w, h, d), CFrame.new(cx, CURB + h / 2, cz), col)
	local floors = math.floor((h - 4) / 10)
	for f = 1, floors do
		local y = CURB + f * 10 - 2
		local lit = rnd:NextNumber() < 0.5
		local m = lit and Enum.Material.Neon or Enum.Material.Glass
		local c = lit and C.warm or C.glass
		part(parent, Vector3.new(w - 4, 3.2, 0.4), CFrame.new(cx, y, cz + d / 2 + 0.2), c, m)
		part(parent, Vector3.new(w - 4, 3.2, 0.4), CFrame.new(cx, y, cz - d / 2 - 0.2), c, m)
		part(parent, Vector3.new(0.4, 3.2, d - 4), CFrame.new(cx + w / 2 + 0.2, y, cz), c, m)
		part(parent, Vector3.new(0.4, 3.2, d - 4), CFrame.new(cx - w / 2 - 0.2, y, cz), c, m)
	end
	if h > 40 then
		part(parent, Vector3.new(6, 4, 6), CFrame.new(cx + w * 0.2, CURB + h + 2, cz - d * 0.2), Color3.fromRGB(107, 107, 112))
	end
end

local function genericBlock(parent, cx, cz)
	if rnd:NextNumber() < 0.2 then
		part(parent, Vector3.new(B - ROAD - 4, 0.2, B - ROAD - 4), CFrame.new(cx, CURB + 0.1, cz), C.grass, Enum.Material.Grass)
		for _ = 1, 8 do
			Props.tree(parent, Vector3.new(cx + rnd:NextNumber(-45, 45), CURB, cz + rnd:NextNumber(-45, 45)), rnd:NextNumber(0.9, 1.3), rnd)
		end
		return
	end
	for _, q in ipairs({ { -1, -1 }, { 1, -1 }, { -1, 1 }, { 1, 1 } }) do
		if rnd:NextNumber() < 0.12 then
			Props.tree(parent, Vector3.new(cx + q[1] * 27, CURB, cz + q[2] * 27), 1.1, rnd)
		else
			local w, d = rnd:NextNumber(36, 46), rnd:NextNumber(36, 46)
			local h = 20 + rnd:NextNumber() ^ 1.6 * 80
			building(parent, cx + q[1] * 27, cz + q[2] * 27, w, d, h)
		end
	end
end

local function roads(parent)
	local span = B * 5
	part(parent, Vector3.new(span + ROAD, 1, span + ROAD), CFrame.new(0, -0.5, 0), C.asphalt, Enum.Material.Asphalt)
	local g = part(parent, Vector3.new(3000, 1, 3000), CFrame.new(0, -0.6, 0), C.grass, Enum.Material.Grass)
	g.Name = "Chao"
	local lines = {}
	for k = -2, 3 do
		table.insert(lines, (k - 0.5) * B)
	end
	for _, r in ipairs(lines) do
		for t = -span / 2, span / 2, 18 do
			local m = ((t % B) + B) % B
			local nearCross = math.abs(m - B / 2) < 20
			if not nearCross then
				part(parent, Vector3.new(0.6, 0.1, 8), CFrame.new(r, 0.05, t), C.line, Enum.Material.Neon).CastShadow = false
				part(parent, Vector3.new(8, 0.1, 0.6), CFrame.new(t, 0.05, r), C.line, Enum.Material.Neon).CastShadow = false
			end
		end
		-- postes nas esquinas
		for _, r2 in ipairs(lines) do
			local base = Vector3.new(r + ROAD / 2 + 2, CURB, r2 + ROAD / 2 + 2)
			part(parent, Vector3.new(0.6, 16, 0.6), CFrame.new(base + Vector3.new(0, 8, 0)), Color3.fromRGB(58, 58, 64), Enum.Material.Metal)
			local lamp = part(parent, Vector3.new(2, 0.8, 2), CFrame.new(base + Vector3.new(0, 16.2, 0)), Color3.fromRGB(255, 231, 168), Enum.Material.Neon)
			local l = Instance.new("PointLight")
			l.Range = 32
			l.Brightness = 1.2
			l.Color = Color3.fromRGB(255, 214, 150)
			l.Shadows = false
			l.Parent = lamp
		end
	end
end

local function spotlights(parent, origin, colors, n, width)
	local list = {}
	for i = 1, n do
		local x = -width / 2 + (i - 1) * width / math.max(1, n - 1)
		local c = colors[(i - 1) % #colors + 1]
		local fix = part(parent, Vector3.new(1.6, 1.6, 1.6), origin * CFrame.new(x, 0, 0) * CFrame.Angles(0, math.pi, 0) * CFrame.Angles(math.rad(-50), 0, 0), c, Enum.Material.Neon)
		fix.Name = "Refletor"
		local s = Instance.new("SpotLight")
		s.Face = Enum.NormalId.Front
		s.Angle = 50
		s.Range = 45
		s.Brightness = 4
		s.Color = c
		s.Parent = fix
		table.insert(list, fix)
	end
	return list
end

-- palco reaproveitado pela praça e pelas casas de show. top = CFrame no centro do piso do palco, olhando para a plateia (+Z)
local function stage(parent, venue, top, w, d, color)
	local f = folder("Palco", parent)
	local floor = part(f, Vector3.new(w, 3, d), top * CFrame.new(0, -1.5, 0), Color3.fromRGB(29, 26, 24))
	floor.Name = "Piso"
	part(f, Vector3.new(w + 0.4, 0.4, 0.5), top * CFrame.new(0, 0.1, d / 2), color, Enum.Material.Neon)
	part(f, Vector3.new(12, 2, 8), top * CFrame.new(0, 1, -d / 2 + 4.5), Color3.fromRGB(43, 43, 47)) -- tablado da bateria
	part(f, Vector3.new(w, 1, 1), top * CFrame.new(0, 16, -d / 2 + 2), Color3.fromRGB(58, 58, 64), Enum.Material.Metal)
	part(f, Vector3.new(1, 16, 1), top * CFrame.new(-w / 2 + 0.5, 8, -d / 2 + 2), Color3.fromRGB(58, 58, 64), Enum.Material.Metal)
	part(f, Vector3.new(1, 16, 1), top * CFrame.new(w / 2 - 0.5, 8, -d / 2 + 2), Color3.fromRGB(58, 58, 64), Enum.Material.Metal)
	local screen = Props.sign(f, venue.name, Vector3.new(w * 0.6, 8, 0.5), top * CFrame.new(0, 10, -d / 2 + 0.5) * CFrame.Angles(0, math.pi, 0), color, C.ink)
	screen.Name = "Telao"
	local lights = folder("Luzes", f)
	spotlights(lights, top * CFrame.new(0, 15, -d / 2 + 3), { color, Color3.fromRGB(79, 216, 255), Color3.fromRGB(255, 210, 63) }, 4, w - 8)
	Props.amp(f, top * CFrame.new(-9, 0, -d / 2 + 3), 1.2)
	Props.amp(f, top * CFrame.new(9, 0, -d / 2 + 3), 1.2)
	-- posições de cada papel (CFrame do HumanoidRootPart, olhando para a plateia)
	local face = CFrame.Angles(0, math.pi, 0) -- personagem olhando para a plateia (+Z)
	local spots = {
		guitar = top * CFrame.new(-8, 3, 1) * face,
		bass = top * CFrame.new(8, 3, 1) * face,
		drums = top * CFrame.new(0, 5, -d / 2 + 3.5) * face,
		vocal = top * CFrame.new(0, 3, d / 2 - 3) * face,
		gtr2 = top * CFrame.new(-w / 2 + 5, 3, 0) * face,
	}
	return f, spots, floor
end

local function crowd(parent, center, w, d, n)
	local f = folder("Plateia", parent)
	for _ = 1, n do
		local pos = center * CFrame.new(rnd:NextNumber(-w / 2, w / 2), 0, rnd:NextNumber(-d / 2, d / 2))
		Props.npc(f, pos * CFrame.Angles(0, math.rad(180 + rnd:NextNumber(-25, 25)), 0), rnd)
	end
	return f
end

local function promptOn(p, action, object)
	local pr = Instance.new("ProximityPrompt")
	pr.ActionText = action
	pr.ObjectText = object
	pr.HoldDuration = 0
	pr.MaxActivationDistance = 12
	pr.RequiresLineOfSight = false
	pr.Parent = p
	return pr
end

local function buildPlaza(parent, id, v, cx, cz)
	local f = folder(id, parent)
	part(f, Vector3.new(B - ROAD, 0.2, B - ROAD), CFrame.new(cx, CURB + 0.1, cz), Color3.fromRGB(156, 148, 134), Enum.Material.Pavement)
	local top = CFrame.new(cx, CURB + 3, cz - 30) -- eixo local +Z aponta para a plateia
	local _, spots, floor = stage(f, v, top, 44, 20, v.color)
	-- fonte e árvores
	part(f, Vector3.new(2, 14, 14), CFrame.new(cx, CURB + 1, cz + 32) * CFrame.Angles(0, 0, math.rad(90)), Color3.fromRGB(154, 145, 132), nil, Enum.PartType.Cylinder)
	part(f, Vector3.new(0.3, 12, 12), CFrame.new(cx, CURB + 2.05, cz + 32) * CFrame.Angles(0, 0, math.rad(90)), Color3.fromRGB(79, 163, 199), Enum.Material.Glass, Enum.PartType.Cylinder)
	for _, p in ipairs({ { -46, -46 }, { 46, -46 }, { -46, 40 }, { 46, 40 } }) do
		Props.tree(f, Vector3.new(cx + p[1], CURB, cz + p[2]), 1.2, rnd)
	end
	local case = part(f, Vector3.new(3, 1, 1.6), CFrame.new(cx + 8, CURB + 0.5, cz - 16), Color3.fromRGB(21, 18, 15))
	case.Name = "Estojo"
	local pr = promptOn(case, "Tocar na rua", v.name)
	local cr = crowd(f, CFrame.new(cx, CURB, cz + 4), 34, 16, v.crowd)
	return {
		id = id,
		folder = f,
		spots = spots,
		stagePart = floor,
		prompt = pr,
		crowd = cr,
		camera = CFrame.lookAt(Vector3.new(cx, 16, cz + 24), Vector3.new(cx, CURB + 7, cz - 30)),
		exit = Vector3.new(cx + 12, CURB + 3, cz - 6),
	}
end

local function buildHall(parent, id, v, cx, cz)
	local f = folder(id, parent)
	local W, D, H = 84, 92, 26
	local front, back = cz + 42, cz - 50
	local zc = (front + back) / 2
	local wall = WALLS[(#id % #WALLS) + 1]
	part(f, Vector3.new(W, 0.4, D), CFrame.new(cx, CURB + 0.2, zc), Color3.fromRGB(92, 62, 40), Enum.Material.WoodPlanks)
	part(f, Vector3.new(W, H, 2), CFrame.new(cx, CURB + H / 2, back), wall, Enum.Material.Brick)
	part(f, Vector3.new(2, H, D), CFrame.new(cx - W / 2, CURB + H / 2, zc), wall, Enum.Material.Brick)
	part(f, Vector3.new(2, H, D), CFrame.new(cx + W / 2, CURB + H / 2, zc), wall, Enum.Material.Brick)
	local seg = (W - 14) / 2
	part(f, Vector3.new(seg, H, 2), CFrame.new(cx - 7 - seg / 2, CURB + H / 2, front), wall, Enum.Material.Brick)
	part(f, Vector3.new(seg, H, 2), CFrame.new(cx + 7 + seg / 2, CURB + H / 2, front), wall, Enum.Material.Brick)
	part(f, Vector3.new(14, H - 14, 2), CFrame.new(cx, CURB + 14 + (H - 14) / 2, front), wall, Enum.Material.Brick)
	part(f, Vector3.new(W + 2, 2, D + 2), CFrame.new(cx, CURB + H + 1, zc), Color3.fromRGB(60, 55, 52))
	Props.sign(f, v.name, Vector3.new(44, 6, 1), CFrame.new(cx, CURB + H - 5, front + 1.6) * CFrame.Angles(0, math.pi, 0), v.color, C.ink)
	part(f, Vector3.new(18, 0.6, 4), CFrame.new(cx, CURB + 15, front + 3), v.color) -- marquise
	-- luz interna
	for _, x in ipairs({ -24, 0, 24 }) do
		local lamp = part(f, Vector3.new(3, 0.5, 3), CFrame.new(cx + x, CURB + H - 0.5, zc + 10), C.warm, Enum.Material.Neon)
		local l = Instance.new("PointLight")
		l.Range = 40
		l.Brightness = 1
		l.Color = C.warm
		l.Parent = lamp
	end
	local top = CFrame.new(cx, CURB + 3.4, back + 10)
	local _, spots, floor = stage(f, v, top, 60, 18, v.color)
	-- balcão para marcar show (fala com o dono)
	local counter = part(f, Vector3.new(4, 4, 16), CFrame.new(cx + 34, CURB + 2, front - 14), Color3.fromRGB(70, 45, 25), Enum.Material.Wood)
	counter.Name = "Balcao"
	local pr = promptOn(counter, "Marcar show", v.name)
	local cr = crowd(f, CFrame.new(cx - 4, CURB + 0.4, back + 40), 50, 34, v.crowd)
	return {
		id = id,
		folder = f,
		spots = spots,
		stagePart = floor,
		prompt = pr,
		crowd = cr,
		camera = CFrame.lookAt(Vector3.new(cx, 14, front - 26), Vector3.new(cx, CURB + 8, back + 10)),
		exit = Vector3.new(cx, CURB + 3, front + 8),
	}
end

local function buildHome(parent, cx, cz)
	local f = folder("Casa", parent)
	local fz = cz + 30
	part(f, Vector3.new(40, 20, 28), CFrame.new(cx, CURB + 10, fz - 14), Color3.fromRGB(224, 207, 168))
	wedge(f, Vector3.new(42, 10, 15), CFrame.new(cx, CURB + 25, fz - 7.5) * CFrame.Angles(0, math.pi, 0), Color3.fromRGB(138, 58, 42))
	wedge(f, Vector3.new(42, 10, 15), CFrame.new(cx, CURB + 25, fz - 22.5), Color3.fromRGB(138, 58, 42))
	part(f, Vector3.new(5, 9, 0.6), CFrame.new(cx, CURB + 4.5, fz + 0.1), Color3.fromRGB(90, 58, 34))
	part(f, Vector3.new(6, 4, 0.6), CFrame.new(cx - 12, CURB + 11, fz + 0.1), C.warm, Enum.Material.Neon)
	part(f, Vector3.new(6, 4, 0.6), CFrame.new(cx + 12, CURB + 11, fz + 0.1), C.warm, Enum.Material.Neon)
	Props.sign(f, "CASA", Vector3.new(12, 3, 0.5), CFrame.new(cx, CURB + 17, fz + 0.4) * CFrame.Angles(0, math.pi, 0), Color3.fromRGB(255, 210, 63), C.ink)
	local spawn = Instance.new("SpawnLocation")
	spawn.Anchored = true
	spawn.Size = Vector3.new(10, 1, 10)
	spawn.CFrame = CFrame.new(cx, CURB + 0.5, fz + 14)
	spawn.Color = Color3.fromRGB(255, 59, 47)
	spawn.Material = Enum.Material.SmoothPlastic
	spawn.Neutral = true
	spawn.Duration = 0
	spawn.Parent = f
	local d = spawn:FindFirstChildOfClass("Decal")
	if d then
		d:Destroy()
	end
	City.spawn = spawn
	Props.tree(f, Vector3.new(cx - 30, CURB, fz + 8), 1, rnd)
	Props.tree(f, Vector3.new(cx + 30, CURB, fz + 8), 1, rnd)
end

function City.build()
	setupLighting()
	local root = folder("City", workspace)
	local blocks = folder("Quarteiroes", root)
	local vf = folder("Venues", root)
	roads(folder("Ruas", root))
	local byBlock = {}
	for id, v in pairs(Config.Venues) do
		byBlock[v.block[1] .. "," .. v.block[2]] = id
	end
	for i = -2, 2 do
		for j = -2, 2 do
			local cx, cz = i * B, j * B
			part(blocks, Vector3.new(B - ROAD, 1.2, B - ROAD), CFrame.new(cx, 0, cz), C.sidewalk, Enum.Material.Concrete)
			local vid = byBlock[i .. "," .. j]
			if vid then
				local v = Config.Venues[vid]
				local info = v.kind == "plaza" and buildPlaza(vf, vid, v, cx, cz) or buildHall(vf, vid, v, cx, cz)
				City.venues[vid] = info
			elseif i == Config.HOME_BLOCK[1] and j == Config.HOME_BLOCK[2] then
				buildHome(blocks, cx, cz)
			else
				genericBlock(blocks, cx, cz)
			end
		end
	end
	-- morros no horizonte
	for k = 1, 16 do
		local a = k / 16 * math.pi * 2
		local h = rnd:NextNumber(80, 160)
		wedge(root, Vector3.new(200, h, 120), CFrame.new(math.cos(a) * 900, h / 2 - 2, math.sin(a) * 900) * CFrame.Angles(0, -a + math.pi / 2, 0), Color3.fromRGB(95, 90, 74))
	end
	return City
end

return City
