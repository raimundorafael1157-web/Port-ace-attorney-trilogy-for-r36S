-- Modelos low poly montados com Parts: guitarras, bateria, microfone, figurantes, árvores e placas.
local Props = {}

local SMOOTH = Enum.SurfaceType.Smooth

function Props.part(parent, size, cf, color, material, shape)
	local p = Instance.new("Part")
	p.Anchored = true
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = material or Enum.Material.SmoothPlastic
	p.TopSurface = SMOOTH
	p.BottomSurface = SMOOTH
	if shape then
		p.Shape = shape
	end
	p.Parent = parent
	return p
end
local part = Props.part

function Props.wedge(parent, size, cf, color)
	local w = Instance.new("WedgePart")
	w.Anchored = true
	w.Size = size
	w.CFrame = cf
	w.Color = color
	w.Material = Enum.Material.SmoothPlastic
	w.TopSurface = SMOOTH
	w.BottomSurface = SMOOTH
	w.Parent = parent
	return w
end

-- placa com texto (a face "Front" da Part fica virada para onde o CFrame olha)
function Props.sign(parent, text, size, cf, fg, bg)
	local p = part(parent, size, cf, bg or Color3.fromRGB(21, 18, 15))
	local g = Instance.new("SurfaceGui")
	g.Face = Enum.NormalId.Front
	g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	g.PixelsPerStud = 25
	g.Parent = p
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.Font = Enum.Font.Bangers
	t.TextScaled = true
	t.TextColor3 = fg or Color3.fromRGB(255, 210, 63)
	t.Text = text
	t.Parent = g
	return p
end

-- instrumento solto (para soldar no personagem): corpo + braço + mão
function Props.guitar(color, isBass)
	local m = Instance.new("Model")
	m.Name = isBass and "Baixo" or "Guitarra"
	local body = part(m, Vector3.new(1.7, 2.0, 0.35), CFrame.new(), color)
	body.Name = "Body"
	local neckLen = isBass and 3.8 or 3.0
	local list = {
		part(m, Vector3.new(1.25, 1.0, 0.35), CFrame.new(0, 1.25, 0), color),
		part(m, Vector3.new(0.6, 0.9, 0.05), CFrame.new(0.25, -0.2, -0.2), Color3.fromRGB(21, 18, 15)),
		part(m, Vector3.new(0.26, neckLen, 0.2), CFrame.new(0, 1.6 + neckLen / 2, 0), Color3.fromRGB(70, 45, 25)),
		part(m, Vector3.new(0.5, 0.65, 0.22), CFrame.new(0, 1.9 + neckLen, 0), Color3.fromRGB(21, 18, 15)),
	}
	table.insert(list, body)
	for _, p in ipairs(list) do
		p.Anchored = false
		p.CanCollide = false
		p.CanQuery = false
		p.CanTouch = false
		p.Massless = true
		if p ~= body then
			local w = Instance.new("WeldConstraint")
			w.Part0 = body
			w.Part1 = p
			w.Parent = p
		end
	end
	m.PrimaryPart = body
	return m
end

local BACK = CFrame.new(0, 0.1, 0.75) * CFrame.Angles(0, 0, math.rad(35))
local PLAY = CFrame.new(0.35, -0.75, -0.85) * CFrame.Angles(0, 0, math.rad(62))

-- pendura o instrumento no personagem ("back" nas costas, "play" tocando)
function Props.attach(character, model, mode)
	local torso = character:FindFirstChild("UpperTorso") or character:FindFirstChild("Torso")
	if not torso then
		model:Destroy()
		return nil
	end
	local old = character:FindFirstChild("Instrumento")
	if old then
		old:Destroy()
	end
	model.Name = "Instrumento"
	model:PivotTo(torso.CFrame * (mode == "play" and PLAY or BACK))
	local w = Instance.new("Weld")
	w.Name = "InstrumentWeld"
	w.Part0 = torso
	w.Part1 = model.PrimaryPart
	w.C0 = mode == "play" and PLAY or BACK
	w.Parent = model.PrimaryPart
	model.Parent = character
	return model
end
function Props.setMode(character, mode)
	local m = character:FindFirstChild("Instrumento")
	local w = m and m.PrimaryPart and m.PrimaryPart:FindFirstChild("InstrumentWeld")
	if w then
		w.C0 = mode == "play" and PLAY or BACK
	end
end

-- bateria montada no chão, de frente para +Z
function Props.drums(parent, cf)
	local m = Instance.new("Model")
	m.Name = "Bateria"
	local red, skin, metal = Color3.fromRGB(200, 55, 30), Color3.fromRGB(232, 228, 220), Color3.fromRGB(217, 195, 106)
	local kick = part(m, Vector3.new(1.8, 3.2, 3.2), cf * CFrame.new(0, 1.6, 1.4) * CFrame.Angles(0, math.rad(90), 0), red, nil, Enum.PartType.Cylinder)
	kick.Name = "Bumbo"
	part(m, Vector3.new(0.6, 1.6, 1.6), cf * CFrame.new(-1.3, 3.4, 1.6) * CFrame.Angles(0, 0, math.rad(90)), red, nil, Enum.PartType.Cylinder)
	part(m, Vector3.new(0.6, 1.6, 1.6), cf * CFrame.new(1.3, 3.4, 1.6) * CFrame.Angles(0, 0, math.rad(90)), red, nil, Enum.PartType.Cylinder)
	part(m, Vector3.new(0.5, 1.8, 1.8), cf * CFrame.new(-2.2, 2.6, 0.6) * CFrame.Angles(0, 0, math.rad(90)), skin, nil, Enum.PartType.Cylinder)
	for _, x in ipairs({ -3, 3 }) do
		part(m, Vector3.new(0.2, 4.6, 0.2), cf * CFrame.new(x, 2.3, 1.8), Color3.fromRGB(90, 90, 95))
		part(m, Vector3.new(0.1, 2.6, 2.6), cf * CFrame.new(x, 4.6, 1.8) * CFrame.Angles(0, 0, math.rad(90)), metal, Enum.Material.Metal, Enum.PartType.Cylinder)
	end
	part(m, Vector3.new(1.6, 1.8, 1.6), cf * CFrame.new(0, 0.9, -1.2), Color3.fromRGB(21, 18, 15))
	m.Parent = parent
	return m
end

function Props.mic(parent, cf)
	local m = Instance.new("Model")
	m.Name = "Microfone"
	local dark = Color3.fromRGB(43, 43, 47)
	part(m, Vector3.new(0.3, 1.6, 1.6), cf * CFrame.new(0, 0.15, 0) * CFrame.Angles(0, 0, math.rad(90)), dark, nil, Enum.PartType.Cylinder)
	part(m, Vector3.new(0.15, 4.8, 0.15), cf * CFrame.new(0, 2.5, 0), dark)
	part(m, Vector3.new(0.5, 0.5, 0.5), cf * CFrame.new(0, 5, 0.1), Color3.fromRGB(150, 150, 150), Enum.Material.Metal, Enum.PartType.Ball)
	m.Parent = parent
	return m
end

function Props.amp(parent, cf, scale)
	scale = scale or 1
	local m = Instance.new("Model")
	m.Name = "Amplificador"
	part(m, Vector3.new(3.4, 3, 1.8) * scale, cf * CFrame.new(0, 1.5 * scale, 0), Color3.fromRGB(29, 26, 24))
	part(m, Vector3.new(2.9, 2, 0.1) * scale, cf * CFrame.new(0, 1.4 * scale, 0.92 * scale), Color3.fromRGB(58, 50, 43), Enum.Material.Fabric)
	part(m, Vector3.new(2.9, 0.3, 0.1) * scale, cf * CFrame.new(0, 2.7 * scale, 0.92 * scale), Color3.fromRGB(217, 195, 106))
	m.Parent = parent
	return m
end

-- figurante da plateia (peças ancoradas; o cliente anima localmente)
local SKINS = { Color3.fromRGB(241, 201, 165), Color3.fromRGB(224, 172, 105), Color3.fromRGB(198, 134, 66), Color3.fromRGB(141, 85, 36), Color3.fromRGB(92, 58, 33) }
local CLOTH = { Color3.fromRGB(200, 55, 30), Color3.fromRGB(21, 18, 15), Color3.fromRGB(45, 108, 223), Color3.fromRGB(47, 168, 79), Color3.fromRGB(232, 185, 35), Color3.fromRGB(244, 241, 234), Color3.fromRGB(122, 63, 208), Color3.fromRGB(255, 138, 31) }
function Props.npc(parent, cf, rnd)
	local m = Instance.new("Model")
	m.Name = "Fa"
	local skin = SKINS[rnd:NextInteger(1, #SKINS)]
	local shirt = CLOTH[rnd:NextInteger(1, #CLOTH)]
	local pants = Color3.fromRGB(42, 49, 64)
	local torso = part(m, Vector3.new(2, 2, 1), cf * CFrame.new(0, 3, 0), shirt)
	torso.Name = "Torso"
	part(m, Vector3.new(0.9, 2, 1), cf * CFrame.new(-0.5, 1, 0), pants)
	part(m, Vector3.new(0.9, 2, 1), cf * CFrame.new(0.5, 1, 0), pants)
	local la = part(m, Vector3.new(0.7, 2, 0.8), cf * CFrame.new(-1.4, 3, 0), shirt)
	la.Name = "ArmL"
	local ra = part(m, Vector3.new(0.7, 2, 0.8), cf * CFrame.new(1.4, 3, 0), shirt)
	ra.Name = "ArmR"
	local head = part(m, Vector3.new(1.3, 1.3, 1.3), cf * CFrame.new(0, 4.75, 0) * CFrame.Angles(0, math.rad(45), 0), skin)
	head.Name = "Head"
	part(m, Vector3.new(1.4, 0.4, 1.4), cf * CFrame.new(0, 5.5, 0) * CFrame.Angles(0, math.rad(45), 0), CLOTH[rnd:NextInteger(1, #CLOTH)])
	for _, p in ipairs(m:GetChildren()) do
		p.CanCollide = false
		p.CanQuery = false
		p.CastShadow = false
	end
	m.PrimaryPart = torso
	m.Parent = parent
	return m
end

function Props.tree(parent, pos, s, rnd)
	s = s or 1
	part(parent, Vector3.new(1.4, 7, 1.4) * s, CFrame.new(pos + Vector3.new(0, 3.5 * s, 0)), Color3.fromRGB(90, 58, 34))
	local g = Color3.fromRGB(60 + rnd:NextInteger(0, 30), 110 + rnd:NextInteger(0, 40), 50)
	part(parent, Vector3.new(8, 7, 8) * s, CFrame.new(pos + Vector3.new(0, 10 * s, 0)) * CFrame.Angles(math.rad(25), math.rad(40), math.rad(20)), g)
	part(parent, Vector3.new(6, 6, 6) * s, CFrame.new(pos + Vector3.new(0.5, 12.5 * s, 0.5)) * CFrame.Angles(math.rad(-20), math.rad(10), math.rad(35)), g:Lerp(Color3.new(1, 1, 0.6), 0.12))
end

return Props
