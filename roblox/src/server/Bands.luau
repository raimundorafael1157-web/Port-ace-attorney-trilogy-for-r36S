-- Bandas multiplayer (opcionais). Quem não tem banda toca sozinho, como uma banda de uma pessoa.
local Players = game:GetService("Players")
local TextService = game:GetService("TextService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(script.Parent.Remotes)

local Bands = { bands = {}, of = {}, invites = {}, busy = nil }
local nextId = 0

local function notify(p, msg)
	Remotes.Notify:FireClient(p, msg)
end

function Bands.get(p)
	local id = Bands.of[p]
	return id and Bands.bands[id] or nil
end

-- lista de músicos que sobem ao palco quando este jogador marca um show
function Bands.members(p)
	local b = Bands.get(p)
	if not b then
		return { { player = p, role = "guitar" } }
	end
	return b.members
end

function Bands.name(p)
	local b = Bands.get(p)
	return b and b.name or p.DisplayName
end

local function freeRole(b)
	for _, r in ipairs(Config.Roles) do
		local taken = false
		for _, m in ipairs(b.members) do
			if m.role == r.id then
				taken = true
			end
		end
		if not taken then
			return r.id
		end
	end
	return nil
end

local function tag(p, text)
	local char = p.Character
	local head = char and char:FindFirstChild("Head")
	if not head then
		return
	end
	local old = head:FindFirstChild("BandTag")
	if old then
		old:Destroy()
	end
	if not text then
		return
	end
	local bb = Instance.new("BillboardGui")
	bb.Name = "BandTag"
	bb.Size = UDim2.fromOffset(200, 26)
	bb.StudsOffset = Vector3.new(0, 3.2, 0)
	bb.MaxDistance = 80
	bb.AlwaysOnTop = false
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.Font = Enum.Font.Bangers
	t.TextScaled = true
	t.TextColor3 = Color3.fromRGB(255, 210, 63)
	t.TextStrokeTransparency = 0.3
	t.Text = text
	t.Parent = bb
	bb.Parent = head
end
Bands.tag = function(p)
	local b = Bands.get(p)
	tag(p, b and b.name or nil)
end

local function broadcast(b)
	local list = {}
	for _, m in ipairs(b.members) do
		table.insert(list, { userId = m.player.UserId, name = m.player.DisplayName, role = m.role })
	end
	for _, m in ipairs(b.members) do
		Remotes.BandUpdate:FireClient(m.player, { id = b.id, name = b.name, leader = b.leader.UserId, members = list })
		tag(m.player, b.name)
	end
end

local function filterName(p, name)
	local ok, res = pcall(function()
		local r = TextService:FilterStringAsync(name, p.UserId)
		return r:GetNonChatStringForBroadcastAsync()
	end)
	if ok then
		return res
	end
	return nil
end

function Bands.remove(p)
	local b = Bands.get(p)
	if not b then
		return
	end
	for i, m in ipairs(b.members) do
		if m.player == p then
			table.remove(b.members, i)
			break
		end
	end
	Bands.of[p] = nil
	if p.Parent then
		Remotes.BandUpdate:FireClient(p, nil)
		tag(p, nil)
	end
	if #b.members == 0 then
		Bands.bands[b.id] = nil
		return
	end
	if b.leader == p then
		b.leader = b.members[1].player
		notify(b.leader, "Você agora é o líder da banda " .. b.name .. ".")
	end
	broadcast(b)
end

local ACTIONS = {}
function ACTIONS.create(p, name)
	if Bands.get(p) then
		return notify(p, "Você já está em uma banda.")
	end
	if type(name) ~= "string" then
		return
	end
	name = name:sub(1, 24):gsub("^%s+", ""):gsub("%s+$", "")
	if #name < 2 then
		return notify(p, "Escolha um nome com pelo menos 2 letras.")
	end
	local safe = filterName(p, name)
	if not safe then
		return notify(p, "Não foi possível verificar o nome agora. Tente de novo.")
	end
	nextId = nextId + 1
	local b = { id = nextId, name = safe, leader = p, members = { { player = p, role = "guitar" } } }
	Bands.bands[b.id] = b
	Bands.of[p] = b.id
	broadcast(b)
	notify(p, "Banda criada: " .. safe .. ". Convide amigos pelo menu Banda!")
end

function ACTIONS.invite(p, userId)
	if workspace:GetAttribute("Solo") then
		return notify(p, "Você está no modo solo.")
	end
	local b = Bands.get(p)
	if not b or b.leader ~= p then
		return notify(p, "Crie uma banda (ou seja o líder) para convidar.")
	end
	local target = type(userId) == "number" and Players:GetPlayerByUserId(userId) or nil
	if not target or target == p then
		return
	end
	if Bands.get(target) then
		return notify(p, target.DisplayName .. " já está em uma banda.")
	end
	if #b.members >= Config.MAX_BAND then
		return notify(p, "A banda está completa.")
	end
	Bands.invites[target] = { band = b.id, from = p, t = os.clock() }
	Remotes.BandInvite:FireClient(target, { bandName = b.name, from = p.DisplayName })
	notify(p, "Convite enviado para " .. target.DisplayName .. ".")
end

function ACTIONS.accept(p)
	local inv = Bands.invites[p]
	Bands.invites[p] = nil
	if not inv or os.clock() - inv.t > 120 then
		return notify(p, "O convite expirou.")
	end
	local b = Bands.bands[inv.band]
	if not b or Bands.get(p) then
		return
	end
	if Bands.busy and Bands.busy(p) then
		return notify(p, "Termine o show atual primeiro.")
	end
	local role = freeRole(b)
	if not role then
		return notify(p, "A banda já está completa.")
	end
	table.insert(b.members, { player = p, role = role })
	Bands.of[p] = b.id
	broadcast(b)
	for _, m in ipairs(b.members) do
		notify(m.player, p.DisplayName .. " entrou na banda!")
	end
end

function ACTIONS.decline(p)
	local inv = Bands.invites[p]
	Bands.invites[p] = nil
	if inv and inv.from.Parent then
		notify(inv.from, p.DisplayName .. " recusou o convite.")
	end
end

function ACTIONS.leave(p)
	if Bands.busy and Bands.busy(p) then
		return notify(p, "Não dá para sair da banda no meio do show.")
	end
	local b = Bands.get(p)
	if b then
		Bands.remove(p)
		notify(p, "Você saiu da banda. Agora você toca solo.")
	end
end

function ACTIONS.kick(p, userId)
	local b = Bands.get(p)
	if not b or b.leader ~= p then
		return
	end
	local target = type(userId) == "number" and Players:GetPlayerByUserId(userId) or nil
	if target and target ~= p and Bands.get(target) == b then
		if Bands.busy and Bands.busy(target) then
			return notify(p, "Espere o show acabar.")
		end
		Bands.remove(target)
		notify(target, "Você saiu da banda " .. b.name .. ".")
	end
end

function ACTIONS.role(p, roleId)
	local b = Bands.get(p)
	if not b or type(roleId) ~= "string" then
		return
	end
	local valid = false
	for _, r in ipairs(Config.Roles) do
		if r.id == roleId then
			valid = true
		end
	end
	if not valid then
		return
	end
	for _, m in ipairs(b.members) do
		if m.role == roleId and m.player ~= p then
			return notify(p, "Esse instrumento já tem dono na banda.")
		end
	end
	for _, m in ipairs(b.members) do
		if m.player == p then
			m.role = roleId
		end
	end
	broadcast(b)
end

function Bands.init()
	Remotes.BandAction.OnServerEvent:Connect(function(p, action, arg)
		local f = type(action) == "string" and ACTIONS[action] or nil
		if f then
			f(p, arg)
		end
	end)
	Players.PlayerRemoving:Connect(function(p)
		Bands.remove(p)
		Bands.invites[p] = nil
	end)
end

return Bands
