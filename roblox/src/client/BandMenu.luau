-- Menu da banda (opcional): criar, convidar, trocar de instrumento, expulsar, sair e responder convites.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Ui = require(script.Parent.Ui)

local BandMenu = { band = nil }
local Remotes, Hud
local me = Players.LocalPlayer

local function roleName(id)
	for _, r in ipairs(Config.Roles) do
		if r.id == id then
			return r.name
		end
	end
	return id
end

local function myRole(b)
	for _, m in ipairs(b.members) do
		if m.userId == me.UserId then
			return m.role
		end
	end
	return nil
end

local function act(action, arg)
	Remotes.BandAction:FireServer(action, arg)
end

local openMain

local function createDialog()
	Ui.modal({
		title = "Criar banda",
		text = "Dê um nome para a sua banda. Depois é só convidar quem estiver no servidor.",
		input = { placeholder = "Nome da banda", text = "" },
		buttons = { { text = "Criar", cb = function(name)
			act("create", name or "")
		end } },
	})
end

local function inviteDialog()
	local buttons = {}
	for _, p in ipairs(Players:GetPlayers()) do
		if p ~= me then
			local inBand = false
			for _, m in ipairs(BandMenu.band.members) do
				if m.userId == p.UserId then
					inBand = true
				end
			end
			if not inBand then
				table.insert(buttons, { text = p.DisplayName .. "  (@" .. p.Name .. ")", cb = function()
					act("invite", p.UserId)
				end })
			end
		end
	end
	local text = #buttons > 0 and "Escolha quem convidar:" or "Não há outros jogadores livres neste servidor agora."
	Ui.modal({ title = "Convidar", text = text, buttons = buttons, close = "Voltar" })
end

local function roleDialog()
	local b = BandMenu.band
	local buttons = {}
	local mine = myRole(b)
	for _, r in ipairs(Config.Roles) do
		local owner = nil
		for _, m in ipairs(b.members) do
			if m.role == r.id and m.userId ~= me.UserId then
				owner = m.name
			end
		end
		table.insert(buttons, {
			text = (r.id == mine and "▶ " or "") .. r.name .. (owner and ("  — " .. owner) or ""),
			disabled = owner ~= nil,
			cb = function()
				act("role", r.id)
			end,
		})
	end
	Ui.modal({ title = "Seu instrumento", text = "Cada instrumento tem notas diferentes na mesma música.", buttons = buttons, close = "Voltar" })
end

local function kickDialog()
	local buttons = {}
	for _, m in ipairs(BandMenu.band.members) do
		if m.userId ~= me.UserId then
			table.insert(buttons, { text = "Tirar " .. m.name .. " (" .. roleName(m.role) .. ")", hot = true, cb = function()
				act("kick", m.userId)
			end })
		end
	end
	Ui.modal({ title = "Tirar da banda", text = "", buttons = buttons, close = "Voltar" })
end

openMain = function()
	local b = BandMenu.band
	if not b then
		local solo = workspace:GetAttribute("Solo")
		local text = "Você está tocando solo. Shows funcionam normalmente assim."
		if not solo then
			text = text .. "<br/>Quer tocar com amigos? Crie uma banda e convide jogadores deste servidor (até " .. Config.MAX_BAND .. " músicos). Banda é opcional."
		end
		Ui.modal({ title = "Banda", text = text, buttons = { { text = "Criar banda", cb = createDialog } } })
		return
	end
	local leader = b.leader == me.UserId
	local lines = {}
	for _, m in ipairs(b.members) do
		table.insert(lines, string.format("%s%s — %s", m.userId == b.leader and "👑 " or "", m.name, roleName(m.role)))
	end
	local buttons = { { text = "Trocar meu instrumento", cb = roleDialog } }
	if leader then
		if not workspace:GetAttribute("Solo") and #b.members < Config.MAX_BAND then
			table.insert(buttons, { text = "Convidar jogador", cb = inviteDialog })
		end
		if #b.members > 1 then
			table.insert(buttons, { text = "Tirar alguém da banda", cb = kickDialog })
		end
	end
	table.insert(buttons, { text = "Sair da banda", hot = true, cb = function()
		act("leave")
	end })
	local text = table.concat(lines, "<br/>")
	if not leader then
		text = text .. "<br/><i>Quem marca os shows é o líder.</i>"
	end
	Ui.modal({ title = b.name, text = text, buttons = buttons })
end
BandMenu.open = openMain

function BandMenu.update(b)
	BandMenu.band = b
end

function BandMenu.invite(inv)
	Ui.modal({
		title = "Convite!",
		text = string.format("<b>%s</b> chamou você para tocar na banda <b>%s</b>.", inv.from, inv.bandName),
		buttons = {
			{ text = "Aceitar", cb = function()
				act("accept")
			end },
			{ text = "Recusar", cb = function()
				act("decline")
			end },
		},
		close = "Depois",
	})
end

function BandMenu.init(remotes, hud)
	Remotes, Hud = remotes, hud
end

return BandMenu
