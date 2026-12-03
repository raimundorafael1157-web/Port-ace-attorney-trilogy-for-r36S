-- Minigame de ritmo: pista com notas caindo, entrada por teclado/controle/toque, música sincronizada
-- com o relógio do servidor e envio dos acertos para validação.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local SoundService = game:GetService("SoundService")
local UserInputService = game:GetService("UserInputService")
local ContextActionService = game:GetService("ContextActionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Chart = require(ReplicatedStorage.Shared.Chart)
local Rules = require(ReplicatedStorage.Shared.Rules)
local Ui = require(script.Parent.Ui)
local new = Ui.new

local Rhythm = { active = nil }
local Remotes, Hud
local player = Players.LocalPlayer

local HIT_Y = 0.86 -- altura da linha de acerto na pista (proporção)
local KEYS = {
	{ Enum.KeyCode.A, Enum.KeyCode.One, Enum.KeyCode.DPadLeft },
	{ Enum.KeyCode.S, Enum.KeyCode.Two, Enum.KeyCode.DPadUp },
	{ Enum.KeyCode.D, Enum.KeyCode.Three, Enum.KeyCode.ButtonX },
	{ Enum.KeyCode.F, Enum.KeyCode.Four, Enum.KeyCode.ButtonY },
	{ Enum.KeyCode.G, Enum.KeyCode.Five, Enum.KeyCode.ButtonB },
}
local KEY_LABEL = { "A", "S", "D", "F", "G" }
local OD_KEYS = { Enum.KeyCode.Space, Enum.KeyCode.ButtonR1, Enum.KeyCode.ButtonL1, Enum.KeyCode.ButtonR2, Enum.KeyCode.ButtonL2 }
local QUIT_KEYS = { Enum.KeyCode.Backspace, Enum.KeyCode.ButtonSelect }

local function controls()
	local ok, pm = pcall(function()
		return require(player:WaitForChild("PlayerScripts"):WaitForChild("PlayerModule"))
	end)
	if ok and pm then
		return pm:GetControls()
	end
	return nil
end

local function songTime(g)
	return workspace:GetServerTimeNow() - g.start
end

local function fmtTime(s)
	s = math.max(0, math.floor(s))
	return string.format("%d:%02d", math.floor(s / 60), s % 60)
end

-- ===== montagem da tela =====
local function buildGui(g)
	local gui = Ui.gui("Ritmo", 10)
	g.gui = gui
	local lanes = g.chart.lanes
	local hw = new("Frame", {
		Name = "Pista",
		AnchorPoint = Vector2.new(0.5, 1),
		Position = UDim2.new(0.5, 0, 1, -8),
		Size = UDim2.new(0, 74 * lanes, 0.8, 0),
		BackgroundColor3 = Color3.fromRGB(12, 10, 9),
		BackgroundTransparency = 0.25,
		ClipsDescendants = true,
		Parent = gui,
	})
	new("UISizeConstraint", { MaxSize = Vector2.new(74 * lanes, 700), Parent = hw })
	Ui.corner(hw, 10)
	Ui.stroke(hw, Ui.C.edge, 3)
	g.hw = hw
	-- separadores de trilha
	for i = 1, lanes - 1 do
		new("Frame", { Size = UDim2.new(0, 2, 1, 0), Position = UDim2.new(i / lanes, -1, 0, 0), BackgroundColor3 = Color3.fromRGB(60, 52, 46), BorderSizePixel = 0, ZIndex = 1, Parent = hw })
	end
	-- linhas de compasso (reaproveitadas)
	g.beatLines = {}
	for i = 1, 12 do
		g.beatLines[i] = new("Frame", { Size = UDim2.new(1, 0, 0, 2), BackgroundColor3 = Color3.fromRGB(90, 80, 70), BackgroundTransparency = 0.5, BorderSizePixel = 0, ZIndex = 1, Visible = false, Parent = hw })
	end
	-- linha de acerto e "botões" de cada trilha
	new("Frame", { Size = UDim2.new(1, 0, 0, 3), Position = UDim2.new(0, 0, HIT_Y, -1), BackgroundColor3 = Ui.C.ink, BorderSizePixel = 0, ZIndex = 2, Parent = hw })
	g.pads = {}
	for i = 1, lanes do
		local pad = new("Frame", {
			AnchorPoint = Vector2.new(0.5, 0.5),
			Position = UDim2.new((i - 0.5) / lanes, 0, HIT_Y, 0),
			Size = UDim2.fromOffset(54, 54),
			BackgroundColor3 = Ui.LANE[i],
			BackgroundTransparency = 0.75,
			ZIndex = 2,
			Parent = hw,
		})
		Ui.corner(pad, 27)
		Ui.stroke(pad, Ui.LANE[i], 3)
		local keyLabel = UserInputService.GamepadEnabled and "" or KEY_LABEL[i]
		Ui.label(keyLabel, 18, { Size = UDim2.fromScale(1, 1), Font = Enum.Font.GothamBlack, ZIndex = 3, Parent = pad })
		g.pads[i] = pad
	end
	g.noteLayer = new("Frame", { BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), ZIndex = 4, Parent = hw })

	-- painel lateral: pontos, multiplicador, combo, desempenho, overdrive, tempo
	local side = new("Frame", { AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(0.5, -74 * lanes / 2 - 12, 1, -8), Size = UDim2.fromOffset(200, 250), BackgroundColor3 = Ui.C.bg, BackgroundTransparency = 0.15, Parent = gui })
	Ui.corner(side, 10)
	Ui.stroke(side)
	Ui.pad(side, 10)
	new("UIListLayout", { Padding = UDim.new(0, 4), SortOrder = Enum.SortOrder.LayoutOrder, Parent = side })
	local function line(order, size, color)
		return Ui.label("", size, { Size = UDim2.new(1, 0, 0, size + 4), TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = color or Ui.C.ink, Font = Enum.Font.GothamBlack, LayoutOrder = order, Parent = side })
	end
	g.lScore = line(1, 26, Ui.C.yel)
	g.lMult = line(2, 18)
	g.lCombo = line(3, 15, Ui.C.mute)
	local function bar(order, title, color)
		Ui.label(title, 11, { Size = UDim2.new(1, 0, 0, 12), TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = Ui.C.mute, Font = Enum.Font.GothamBold, LayoutOrder = order, Parent = side })
		local back = new("Frame", { Size = UDim2.new(1, 0, 0, 14), BackgroundColor3 = Ui.C.dark, LayoutOrder = order + 1, Parent = side })
		Ui.corner(back, 7)
		local fill = new("Frame", { Size = UDim2.fromScale(0.5, 1), BackgroundColor3 = color, Parent = back })
		Ui.corner(fill, 7)
		return fill
	end
	g.fMeter = bar(4, "DESEMPENHO", Ui.C.green)
	g.fOd = bar(6, "OVERDRIVE (" .. (UserInputService.GamepadEnabled and "R1" or "Espaço") .. ")", Ui.C.blue)
	g.lTime = line(8, 15, Ui.C.mute)

	-- placar da banda (vem do servidor)
	g.board = Ui.label("", 13, { AnchorPoint = Vector2.new(0, 1), Position = UDim2.new(0.5, 74 * lanes / 2 + 12, 1, -8), Size = UDim2.fromOffset(210, 0), AutomaticSize = Enum.AutomaticSize.Y, BackgroundColor3 = Ui.C.bg, BackgroundTransparency = 0.15, TextXAlignment = Enum.TextXAlignment.Left, TextYAlignment = Enum.TextYAlignment.Top, RichText = true, Visible = false, Parent = gui })
	Ui.corner(g.board, 10)
	Ui.pad(g.board, 10)

	-- título e contagem
	Ui.label(string.format("%s — %s", g.song.name, g.data.venueName), 20, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 8), Size = UDim2.new(0.8, 0, 0, 26), Font = Enum.Font.Bangers, TextColor3 = Ui.C.yel, TextStrokeTransparency = 0.3, Parent = gui })
	g.count = Ui.label("", 90, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.4), Size = UDim2.fromOffset(300, 120), Font = Enum.Font.Bangers, TextColor3 = Ui.C.yel, TextStrokeTransparency = 0.2, ZIndex = 10, Parent = gui })
	g.feedback = Ui.label("", 30, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, 0, 0.3, 0), Size = UDim2.fromOffset(300, 40), Font = Enum.Font.Bangers, TextColor3 = Ui.C.blue, TextStrokeTransparency = 0.2, ZIndex = 10, Parent = gui })

	-- sair
	local quit = Ui.button("Sair (" .. (UserInputService.GamepadEnabled and "Select" or "Backspace") .. ")", function()
		Rhythm.quit()
	end, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -10, 0, 8), Size = UDim2.fromOffset(150, 34), TextSize = 14, Selectable = false })
	quit.Parent = gui

	-- toque: botões grandes abaixo de cada trilha e um de overdrive
	if UserInputService.TouchEnabled then
		for i = 1, lanes do
			local b = new("TextButton", {
				Text = "",
				AutoButtonColor = false,
				BackgroundTransparency = 1,
				AnchorPoint = Vector2.new(0.5, 0.5),
				Position = UDim2.new((i - 0.5) / lanes, 0, HIT_Y, 0),
				Size = UDim2.new(1 / lanes, -2, 0.28, 0),
				ZIndex = 6,
				Parent = hw,
			})
			b.InputBegan:Connect(function(input)
				if input.UserInputType == Enum.UserInputType.Touch then
					Rhythm.press(i)
				end
			end)
		end
		local od = Ui.button("OVERDRIVE", function()
			Rhythm.overdrive()
		end, { AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -10, 1, -10), Size = UDim2.fromOffset(130, 60), BackgroundColor3 = Color3.fromRGB(20, 50, 70), TextSize = 16 })
		od.Parent = gui
	end
end

-- ===== áudio =====
local function setupAudio(g)
	if g.song.soundId ~= "" then
		local s = new("Sound", { Name = "MusicaLocal", SoundId = g.song.soundId, Volume = 0.8, Parent = SoundService })
		g.sound = s
	else
		g.click = new("Sound", { SoundId = "rbxasset://sounds/electronicpingshort.wav", Volume = 0.35, Parent = SoundService })
		g.lastBeat = -1
	end
end

local function updateAudio(g, t)
	if g.sound then
		if t >= 0 and not g.sound.IsPlaying and not g.ended then
			g.sound.TimePosition = t
			g.sound:Play()
		elseif g.sound.IsPlaying and math.abs(g.sound.TimePosition - t) > 0.12 then
			g.sound.TimePosition = t -- corrige desvio entre a música e o relógio do servidor
		end
	elseif g.click and t >= g.song.offset then
		local b = math.floor((t - g.song.offset) / g.chart.beat)
		if b > g.lastBeat and t < g.chart.endT then
			g.lastBeat = b
			g.click.PlaybackSpeed = (b % 4 == 0) and 1.25 or 1
			SoundService:PlayLocalSound(g.click)
		end
	end
	-- os músicos ouvem a própria cópia sincronizada; o som do palco (para a plateia) fica mudo aqui
	local venue = workspace:FindFirstChild("City") and workspace.City:FindFirstChild("Venues") and workspace.City.Venues:FindFirstChild(g.data.venueId)
	if venue then
		local stageSound = venue:FindFirstChild("MusicaDoShow", true)
		if stageSound and stageSound.Volume > 0 then
			stageSound.Volume = 0
		end
	end
end

-- ===== notas =====
local function noteFrame(g, i, n)
	local lanes = g.chart.lanes
	local f = new("Frame", {
		AnchorPoint = Vector2.new(0.5, 0.5),
		Size = UDim2.fromOffset(48, 22),
		BackgroundColor3 = n.star and Color3.fromRGB(150, 235, 255) or Ui.LANE[n.lane + 1],
		ZIndex = 4,
		Parent = g.noteLayer,
	})
	f.Position = UDim2.new((n.lane + 0.5) / lanes, 0, 0, 0)
	Ui.corner(f, 11)
	Ui.stroke(f, n.star and Ui.C.ink or Color3.fromRGB(20, 18, 16), 2)
	g.frames[i] = f
	return f
end

local function drawNotes(g, t)
	local c = g.chart
	local lead = c.lead
	-- avança o início da janela visível
	while g.firstVisible <= c.total and c.notes[g.firstVisible].t < t - 0.35 do
		local f = g.frames[g.firstVisible]
		if f then
			f:Destroy()
			g.frames[g.firstVisible] = nil
		end
		g.firstVisible = g.firstVisible + 1
	end
	local od = g.st and g.st.odActive
	local i = g.firstVisible
	while i <= c.total do
		local n = c.notes[i]
		local dt = n.t - t
		if dt > lead then
			break
		end
		if g.hits[i] then
			if g.frames[i] then
				g.frames[i]:Destroy()
				g.frames[i] = nil
			end
		else
			local f = g.frames[i] or noteFrame(g, i, n)
			f.Position = UDim2.new((n.lane + 0.5) / c.lanes, 0, HIT_Y * (1 - dt / lead), 0)
			if od then
				f.UIStroke.Color = Ui.C.blue
			end
			if dt < -c.window then
				f.BackgroundTransparency = 0.6
			end
		end
		i = i + 1
	end
	-- linhas de compasso
	local beat = c.beat
	local bt = math.ceil((t - 0.3) / beat)
	for k = 1, #g.beatLines do
		local lt = (bt + k - 1) * beat
		local dt = lt - t
		local ln = g.beatLines[k]
		if dt <= lead and lt <= c.endT then
			ln.Visible = true
			ln.Position = UDim2.new(0, 0, HIT_Y * (1 - dt / lead), 0)
			local isBar = ((bt + k - 1) % 4 == 0)
			ln.BackgroundTransparency = isBar and 0.2 or 0.65
		else
			ln.Visible = false
		end
	end
end

local function flashPad(g, lane, good)
	local pad = g.pads[lane]
	if not pad then
		return
	end
	pad.BackgroundTransparency = good and 0.05 or 0.5
	pad.Size = UDim2.fromOffset(good and 62 or 54, good and 62 or 54)
	task.delay(0.09, function()
		if pad.Parent then
			pad.BackgroundTransparency = 0.75
			pad.Size = UDim2.fromOffset(54, 54)
		end
	end)
end

function Rhythm.press(lane)
	local g = Rhythm.active
	if not g or g.ended then
		return
	end
	local t = songTime(g)
	local c = g.chart
	local best, bestD = nil, c.window
	for i = g.firstVisible, c.total do
		local n = c.notes[i]
		if n.t - t > c.window then
			break
		end
		if n.lane + 1 == lane and not g.hits[i] then
			local d = math.abs(n.t - t)
			if d <= bestD then
				best, bestD = i, d
			end
		end
	end
	if best then
		g.hits[best] = true
		table.insert(g.pendingHits, best)
		flashPad(g, lane, true)
	else
		flashPad(g, lane, false)
	end
end

function Rhythm.overdrive()
	local g = Rhythm.active
	if not g or g.ended then
		return
	end
	local t = songTime(g)
	local st = Chart.simulate(g.chart, g.hits, g.od, t)
	if st.odActive or st.energy < 0.5 then
		return
	end
	table.insert(g.od, t)
	table.insert(g.pendingOd, t)
	g.feedback.Text = "OVERDRIVE!"
	task.delay(1.2, function()
		if g.feedback.Parent and g.feedback.Text == "OVERDRIVE!" then
			g.feedback.Text = ""
		end
	end)
end

local function flush(g)
	if #g.pendingHits == 0 and #g.pendingOd == 0 then
		return
	end
	local hits, od = {}, {}
	for i = 1, math.min(64, #g.pendingHits) do
		hits[i] = g.pendingHits[i]
	end
	for i = 1, math.min(4, #g.pendingOd) do
		od[i] = g.pendingOd[i]
	end
	local rest = {}
	for i = #hits + 1, #g.pendingHits do
		table.insert(rest, g.pendingHits[i])
	end
	local restOd = {}
	for i = #od + 1, #g.pendingOd do
		table.insert(restOd, g.pendingOd[i])
	end
	g.pendingHits, g.pendingOd = rest, restOd
	Remotes.GigHits:FireServer(g.sid, hits, od)
end

local function updateStats(g, t)
	local st = Chart.simulate(g.chart, g.hits, g.od, t)
	g.st = st
	g.lScore.Text = Hud.fmt(st.score)
	g.lMult.Text = "x" .. st.mult .. (st.odActive and "  x2 OVERDRIVE" or "")
	g.lMult.TextColor3 = st.odActive and Ui.C.blue or Ui.C.ink
	g.lCombo.Text = "Combo " .. st.combo .. "   (" .. st.hits .. "/" .. g.chart.total .. ")"
	g.fMeter.Size = UDim2.fromScale(math.clamp(g.hype or st.meter, 0, 1), 1)
	local m = g.hype or st.meter
	g.fMeter.BackgroundColor3 = m > 0.5 and Ui.C.green or (m > 0.25 and Ui.C.yel or Ui.C.red)
	g.fOd.Size = UDim2.fromScale(math.clamp(st.energyShown, 0, 1), 1)
	g.fOd.BackgroundTransparency = (st.energy >= 0.5 or st.odActive) and 0 or 0.4
	g.lTime.Text = "Tempo " .. fmtTime(g.chart.endT - t)
	if st.energy >= 0.5 and not st.odActive and not g.odHinted then
		g.odHinted = true
		g.feedback.Text = "OVERDRIVE PRONTO!"
		task.delay(1.5, function()
			if g.feedback.Parent and g.feedback.Text == "OVERDRIVE PRONTO!" then
				g.feedback.Text = ""
			end
		end)
	elseif st.energy < 0.5 then
		g.odHinted = false
	end
end

-- ===== entrada =====
local function bindInput()
	for i = 1, 5 do
		ContextActionService:BindActionAtPriority("RotB_Lane" .. i, function(_, state)
			if state == Enum.UserInputState.Begin then
				local g = Rhythm.active
				if g and i <= g.chart.lanes then
					Rhythm.press(i)
				end
			end
			return Enum.ContextActionResult.Sink
		end, false, 3000, table.unpack(KEYS[i]))
	end
	ContextActionService:BindActionAtPriority("RotB_OD", function(_, state)
		if state == Enum.UserInputState.Begin then
			Rhythm.overdrive()
		end
		return Enum.ContextActionResult.Sink
	end, false, 3000, table.unpack(OD_KEYS))
	ContextActionService:BindActionAtPriority("RotB_Quit", function(_, state)
		if state == Enum.UserInputState.Begin then
			Rhythm.quit()
		end
		return Enum.ContextActionResult.Sink
	end, false, 3000, table.unpack(QUIT_KEYS))
end

local function unbindInput()
	for i = 1, 5 do
		ContextActionService:UnbindAction("RotB_Lane" .. i)
	end
	ContextActionService:UnbindAction("RotB_OD")
	ContextActionService:UnbindAction("RotB_Quit")
end

-- ===== ciclo de vida =====
local function cleanup(g)
	if g.ended then
		return
	end
	g.ended = true
	flush(g)
	if g.conn then
		g.conn:Disconnect()
	end
	unbindInput()
	if g.sound then
		g.sound:Stop()
		g.sound:Destroy()
	end
	if g.click then
		g.click:Destroy()
	end
	if g.gui then
		g.gui:Destroy()
	end
	local cam = workspace.CurrentCamera
	cam.CameraType = Enum.CameraType.Custom
	local hum = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
	if hum then
		cam.CameraSubject = hum
	end
	if g.controls then
		g.controls:Enable()
	end
	Hud.setVisible(true)
	if Rhythm.active == g then
		Rhythm.active = nil
	end
end

function Rhythm.start(data)
	if Rhythm.active then
		cleanup(Rhythm.active)
	end
	Ui.closeModal()
	local song = Rules.song(data.songId)
	if not song then
		return
	end
	local g = {
		sid = data.sid,
		data = data,
		song = song,
		start = data.start,
		chart = Chart.generate(song, data.diff, data.roleIndex),
		hits = {},
		od = {},
		pendingHits = {},
		pendingOd = {},
		frames = {},
		firstVisible = 1,
		ended = false,
	}
	Rhythm.active = g
	Hud.setVisible(false)
	buildGui(g)
	setupAudio(g)
	bindInput()
	g.controls = controls()
	if g.controls then
		g.controls:Disable()
	end
	local cam = workspace.CurrentCamera
	cam.CameraType = Enum.CameraType.Scriptable
	cam.CFrame = data.camera
	if #data.roster > 1 then
		g.board.Visible = true
		g.board.Text = "<b>" .. (data.bandName or "") .. "</b>"
	end
	local acc, sendAcc = 0, 0
	g.conn = RunService.RenderStepped:Connect(function(dt)
		local t = songTime(g)
		if t < 0 then
			g.count.Text = tostring(math.ceil(-t))
		elseif t < 0.8 then
			g.count.Text = "VAI!"
		else
			g.count.Text = ""
		end
		-- câmera balança de leve no ritmo
		local b = (math.max(t, 0) / g.chart.beat) % 1
		cam.CFrame = data.camera * CFrame.new(0, -0.25 * math.exp(-b * 6), 0)
		updateAudio(g, t)
		drawNotes(g, t)
		acc = acc + dt
		if acc >= 0.1 then
			acc = 0
			updateStats(g, t)
		end
		sendAcc = sendAcc + dt
		if sendAcc >= 0.2 then
			sendAcc = 0
			flush(g)
		end
	end)
end

function Rhythm.state(s)
	local g = Rhythm.active
	if not g or s.venueId ~= g.data.venueId or s.ended or s.sid ~= g.sid then
		return
	end
	g.hype = s.hype
	if #s.board > 1 then
		local lines = { "<b>" .. (g.data.bandName or "Banda") .. "</b>" }
		for _, m in ipairs(s.board) do
			local roleName = m.role
			for _, r in ipairs(Config.Roles) do
				if r.id == m.role then
					roleName = r.name
				end
			end
			table.insert(lines, string.format("%s <font color='#bfb3a5'>(%s)</font>  %s", m.name, roleName, Hud.fmt(m.score)))
		end
		g.board.Visible = true
		g.board.Text = table.concat(lines, "<br/>")
	end
end

function Rhythm.finish(r)
	local g = Rhythm.active
	if g and r.sid == g.sid then
		cleanup(g)
	end
	Hud.results(r)
end

function Rhythm.quit()
	local g = Rhythm.active
	if not g or g.ended then
		return
	end
	flush(g)
	Remotes.GigQuit:FireServer()
end

function Rhythm.init(remotes, hud)
	Remotes, Hud = remotes, hud
	player.CharacterAdded:Connect(function()
		-- se o personagem renascer no meio do show, devolve a câmera normal
		local g = Rhythm.active
		if g then
			cleanup(g)
		end
	end)
end

return Rhythm
