-- Perfil de cada jogador: carrega/salva no DataStore, mostra no placar e envia para o cliente.
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Rules = require(ReplicatedStorage.Shared.Rules)
local Remotes = require(script.Parent.Remotes)

local PlayerData = { profiles = {}, canSave = {} }
local store = nil
pcall(function()
	store = DataStoreService:GetDataStore("RotB_Profiles_v1")
end)

local function key(p)
	return "u_" .. p.UserId
end

function PlayerData.get(p)
	return PlayerData.profiles[p]
end

local function stats(p, prof)
	local ls = p:FindFirstChild("leaderstats")
	if not ls then
		ls = Instance.new("Folder")
		ls.Name = "leaderstats"
		local f = Instance.new("IntValue")
		f.Name = "Fãs"
		f.Parent = ls
		local m = Instance.new("IntValue")
		m.Name = "Dinheiro"
		m.Parent = ls
		ls.Parent = p
	end
	ls["Fãs"].Value = prof.fans
	ls.Dinheiro.Value = prof.money
end

function PlayerData.sync(p)
	local prof = PlayerData.profiles[p]
	if not prof then
		return
	end
	stats(p, prof)
	Remotes.Data:FireClient(p, {
		money = prof.money,
		fans = prof.fans,
		rep = prof.rep,
		xp = prof.xp,
		skill = Rules.skill(prof.xp),
		diff = prof.diff,
		input = prof.input,
		best = prof.best,
		missions = prof.missions,
		objective = Rules.objective(prof),
		canSave = PlayerData.canSave[p] == true,
	})
end

local function load(p)
	local ok, data = false, nil
	if store then
		for _ = 1, 3 do
			ok, data = pcall(function()
				return store:GetAsync(key(p))
			end)
			if ok then
				break
			end
			task.wait(1)
		end
	end
	if not p.Parent then
		return
	end
	local prof = (ok and type(data) == "table") and Rules.migrate(data) or Rules.defaultProfile()
	-- se a leitura falhou, não salvamos por cima do progresso antigo
	PlayerData.canSave[p] = ok and store ~= nil
	PlayerData.profiles[p] = prof
	PlayerData.sync(p)
	if not PlayerData.canSave[p] then
		Remotes.Notify:FireClient(p, "Atenção: o progresso desta sessão não será salvo (salvamento indisponível).")
	end
end

function PlayerData.save(p)
	local prof = PlayerData.profiles[p]
	if not prof or not PlayerData.canSave[p] or not store then
		return false
	end
	local ok = pcall(function()
		store:SetAsync(key(p), prof)
	end)
	return ok
end

function PlayerData.init()
	Players.PlayerAdded:Connect(load)
	for _, p in ipairs(Players:GetPlayers()) do
		task.spawn(load, p)
	end
	Players.PlayerRemoving:Connect(function(p)
		PlayerData.save(p)
		PlayerData.profiles[p] = nil
		PlayerData.canSave[p] = nil
	end)
	task.spawn(function()
		while true do
			task.wait(120)
			for p in pairs(PlayerData.profiles) do
				PlayerData.save(p)
			end
		end
	end)
	game:BindToClose(function()
		local n = 0
		for p in pairs(PlayerData.profiles) do
			n = n + 1
			task.spawn(function()
				PlayerData.save(p)
				n = n - 1
			end)
		end
		local t = os.clock()
		while n > 0 and os.clock() - t < 20 do
			task.wait(0.2)
		end
	end)
end

return PlayerData
