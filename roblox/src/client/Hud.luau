-- HUD da cidade: dinheiro, fãs, reputação, habilidade, objetivo, avisos e botões de menu.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")
local Config = require(ReplicatedStorage.Shared.Config)
local Ui = require(script.Parent.Ui)
local new = Ui.new

local Hud = { data = nil, onBand = nil }
local Remotes
local gui, chips, objective, toasts, buttons, soloBtn

local function chip(name, color, order)
	local f = new("Frame", { Size = UDim2.fromOffset(118, 34), BackgroundColor3 = Ui.C.bg, BackgroundTransparency = 0.1, LayoutOrder = order })
	Ui.corner(f, 8)
	Ui.stroke(f)
	Ui.label(name, 11, { Size = UDim2.new(1, -10, 0, 12), Position = UDim2.fromOffset(8, 3), TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = Ui.C.mute, Font = Enum.Font.GothamBold, Parent = f })
	local v = Ui.label("—", 17, { Name = "V", Size = UDim2.new(1, -10, 0, 18), Position = UDim2.fromOffset(8, 14), TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = color, Font = Enum.Font.GothamBlack, Parent = f })
	f.Parent = chips
	return v
end

local function fmt(n)
	n = math.floor(n or 0)
	local s = tostring(math.abs(n))
	local out = s:reverse():gsub("(%d%d%d)", "%1."):reverse()
	if out:sub(1, 1) == "." then
		out = out:sub(2)
	end
	return (n < 0 and "-" or "") .. out
end
Hud.fmt = fmt

function Hud.toast(msg)
	local l = Ui.label(msg, 15, {
		Size = UDim2.new(1, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		BackgroundTransparency = 0.15,
		BackgroundColor3 = Ui.C.dark,
		TextColor3 = Ui.C.ink,
		Font = Enum.Font.GothamBold,
	})
	Ui.corner(l, 8)
	Ui.pad(l, 8)
	Ui.stroke(l, Ui.C.yel, 1)
	l.Parent = toasts
	task.delay(4.5, function()
		l:Destroy()
	end)
	local list = toasts:GetChildren()
	local n = 0
	for _, c in ipairs(list) do
		if c:IsA("TextLabel") then
			n = n + 1
		end
	end
	if n > 4 then
		for _, c in ipairs(list) do
			if c:IsA("TextLabel") then
				c:Destroy()
				break
			end
		end
	end
end

local V = {}
function Hud.setData(d)
	Hud.data = d
	V.money.Text = "$" .. fmt(d.money)
	V.fans.Text = fmt(d.fans)
	V.rep.Text = tostring(math.floor(d.rep or 0))
	V.skill.Text = "Nv " .. tostring(d.skill or 1)
	objective.Text = "🎯 " .. (d.objective or "")
end

function Hud.setVisible(on)
	if gui then
		gui.Enabled = on
	end
end

-- ===== janelas =====
local function starsText(n)
	return string.rep("★", n) .. string.rep("☆", 5 - n)
end

function Hud.venue(info)
	local text
	if info.ok then
		text = string.format("Tocando como <b>%s</b> (%d músico%s). Cachê base: $%d.", info.bandName, info.members, info.members > 1 and "s" or "", info.pay or 0)
	else
		text = "<font color='#ff8a7a'>" .. (info.why or "Indisponível.") .. "</font>"
	end
	local buttons = {}
	for _, s in ipairs(info.songs) do
		local best = Hud.data and Hud.data.best and Hud.data.best[s.id]
		local label
		if s.unlocked then
			label = string.format("%s   %s%s", s.name, string.rep("♪", s.d), best and ("   recorde " .. fmt(best)) or "")
		else
			label = string.format("🔒 %s   (precisa de %d fãs)", s.name, s.fans)
		end
		table.insert(buttons, {
			text = label,
			disabled = not (info.ok and s.unlocked),
			cb = function()
				Remotes.RequestGig:FireServer(info.venueId, s.id)
			end,
		})
	end
	Ui.modal({ title = info.name, text = text .. "<br/>Escolha a música:", buttons = buttons })
end

function Hud.results(r)
	if r.quit then
		Hud.toast("Você saiu do show. Sem cachê dessa vez.")
		return
	end
	local lines = {}
	if r.failed then
		table.insert(lines, "<font color='#ff8a7a'><b>A plateia vaiou e o show acabou antes da hora.</b></font>")
	else
		table.insert(lines, "<font color='#ffd23f'><b>" .. starsText(r.stars or 1) .. "</b></font>")
	end
	table.insert(lines, string.format("Pontos: <b>%s</b>   Notas: %d/%d   Maior combo: %d", fmt(r.score), r.hits or 0, r.total or 0, r.maxCombo or 0))
	for _, l in ipairs(r.lines or {}) do
		table.insert(lines, "• " .. l)
	end
	for _, m in ipairs(r.missions or {}) do
		table.insert(lines, "<font color='#5dff7a'>✔ Missão concluída: " .. m .. "</font>")
	end
	Ui.modal({ title = (r.songName or "") .. " — " .. (r.venueName or ""), text = table.concat(lines, "<br/>"), close = "Continuar" })
end

function Hud.difficulty()
	local buttons = {}
	local cur = Hud.data and Hud.data.diff or 1
	for i, d in ipairs(Config.Difficulties) do
		table.insert(buttons, {
			text = string.format("%s%s  —  %d trilhas, recompensa x%.2f", i == cur and "▶ " or "", d.name, d.lanes, d.mult),
			cb = function()
				Remotes.SetDifficulty:FireServer(i)
			end,
		})
	end
	Ui.modal({ title = "Dificuldade", text = "Vale só para você: cada músico da banda escolhe a sua.", buttons = buttons })
end

function Hud.controls()
	local cur = Hud.data and Hud.data.input or "pad"
	local text = table.concat({
		"<b>Teclado</b> (sempre funciona): trilhas A S D F G ou 1 a 5 · Overdrive Espaço · Sair Backspace",
		"<b>Controle comum</b>: trilhas ◀ ▲ X Y B (ou LT LB RB RT) · Overdrive A ou ▼ · Sair Select",
		"<b>Guitarra</b>: segure os trastes e <b>palhete</b> para tocar · Overdrive no Back/Select ou inclinando a guitarra · Sair: segure Back por 2 s",
		"<font color='#bfb3a5'>Guitarras compatíveis: as que o PC reconhece como controle de Xbox (modelos para Xbox 360 com fio ou com o receptor). Guitarras de PlayStation ou Wii, em geral, o Roblox não reconhece. No celular a guitarra não funciona.</font>",
	}, "<br/>")
	Ui.modal({
		title = "Controles",
		text = text,
		buttons = {
			{ text = (cur == "pad" and "▶ " or "") .. "Controle comum / teclado", cb = function()
				Remotes.SetInput:FireServer("pad")
			end },
			{ text = (cur == "guitar" and "▶ " or "") .. "Guitarra (trastes + palheta)", cb = function()
				Remotes.SetInput:FireServer("guitar")
			end },
		},
	})
end

local function shop()
	local buttons = {}
	for _, v in pairs(Config.Monetization.GamePasses) do
		if v.id ~= 0 then
			table.insert(buttons, { text = "🎟 " .. v.name .. " — " .. v.desc, cb = function()
				MarketplaceService:PromptGamePassPurchase(Players.LocalPlayer, v.id)
			end })
		end
	end
	for _, v in pairs(Config.Monetization.Products) do
		if v.id ~= 0 then
			table.insert(buttons, { text = "✨ " .. v.name .. " — " .. v.desc, cb = function()
				MarketplaceService:PromptProductPurchase(Players.LocalPlayer, v.id)
			end })
		end
	end
	Ui.modal({ title = "Loja", text = "Só itens visuais. Nada aqui dá vantagem no jogo.", buttons = buttons })
end

local function hasShop()
	for _, v in pairs(Config.Monetization.GamePasses) do
		if v.id ~= 0 then
			return true
		end
	end
	for _, v in pairs(Config.Monetization.Products) do
		if v.id ~= 0 then
			return true
		end
	end
	return false
end

local function refreshSolo()
	if not soloBtn then
		return
	end
	if workspace:GetAttribute("Solo") then
		soloBtn.Text = "Voltar ao público"
	else
		soloBtn.Text = "Jogar sozinho"
	end
end

function Hud.init(remotes)
	Remotes = remotes
	gui = Ui.gui("Hud", 5)
	chips = new("Frame", { BackgroundTransparency = 1, Position = UDim2.fromOffset(10, 10), Size = UDim2.new(1, -20, 0, 34), Parent = gui })
	new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder, Parent = chips })
	V.money = chip("DINHEIRO", Ui.C.green, 1)
	V.fans = chip("FÃS", Ui.C.yel, 2)
	V.rep = chip("REPUTAÇÃO", Ui.C.blue, 3)
	V.skill = chip("HABILIDADE", Ui.C.ink, 4)
	objective = Ui.label("🎯 Carregando...", 15, {
		Position = UDim2.fromOffset(10, 50),
		Size = UDim2.new(0.6, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		TextXAlignment = Enum.TextXAlignment.Left,
		Font = Enum.Font.GothamBold,
		TextStrokeTransparency = 0.4,
		Parent = gui,
	})
	toasts = new("Frame", { BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 90), Size = UDim2.new(0, 420, 0, 260), Parent = gui })
	new("UISizeConstraint", { MaxSize = Vector2.new(420, 260), Parent = toasts })
	new("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder, Parent = toasts })

	buttons = new("Frame", { BackgroundTransparency = 1, AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -10, 0, 50), Size = UDim2.fromOffset(170, 260), Parent = gui })
	new("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder, Parent = buttons })
	local function btn(text, order, cb)
		local b = Ui.button(text, cb, { Size = UDim2.new(1, 0, 0, 38), LayoutOrder = order, TextSize = 15, BackgroundTransparency = 0.1 })
		b.Parent = buttons
		return b
	end
	btn("Banda", 1, function()
		if Hud.onBand then
			Hud.onBand()
		end
	end)
	btn("Dificuldade", 2, Hud.difficulty)
	btn("Controles", 3, Hud.controls)
	soloBtn = btn("Jogar sozinho", 4, function()
		if workspace:GetAttribute("Solo") then
			Ui.modal({ title = "Voltar ao público", text = "Você vai para um servidor aberto, com outros jogadores. Seu progresso vai junto.", buttons = { { text = "Ir agora", cb = function()
				Remotes.PlaySolo:FireServer("public")
			end } } })
		else
			Ui.modal({ title = "Jogar sozinho", text = "Você vai para um servidor só seu: a cidade inteira para você e mais ninguém. Seu progresso vai junto. (O multiplayer é opcional: aqui no servidor público você também pode tocar sozinho sem formar banda.)", buttons = { { text = "Ir para um servidor só meu", cb = function()
				Remotes.PlaySolo:FireServer("solo")
			end } } })
		end
	end)
	if hasShop() then
		btn("Loja", 5, shop)
	end
	refreshSolo()
	local hinted = false
	local function gamepadHint()
		if not hinted and Hud.data and Hud.data.input ~= "guitar" then
			hinted = true
			Hud.toast("Controle conectado! Se for uma guitarra de jogo de ritmo, escolha o modo Guitarra no botão Controles.")
		end
	end
	UserInputService.GamepadConnected:Connect(gamepadHint)
	workspace:GetAttributeChangedSignal("Solo"):Connect(refreshSolo)
end

return Hud
