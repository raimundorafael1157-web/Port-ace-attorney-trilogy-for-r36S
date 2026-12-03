-- Ponto de entrada do servidor: constrói a cidade e liga todos os sistemas.
local Players = game:GetService("Players")
local TeleportService = game:GetService("TeleportService")

local Remotes = require(script.Parent.Remotes)
local City = require(script.Parent.City)
local PlayerData = require(script.Parent.PlayerData)
local Bands = require(script.Parent.Bands)
local Gigs = require(script.Parent.Gigs)
local Mon = require(script.Parent.Monetization)

local function notify(p, msg)
	Remotes.Notify:FireClient(p, msg)
end

-- servidor reservado (criado pelo botão "Jogar sozinho") = modo solo
local isReserved = game.PrivateServerId ~= "" and game.PrivateServerOwnerId == 0
workspace:SetAttribute("Solo", isReserved)

City.build()
PlayerData.init()
Bands.init()
Mon.init(PlayerData, notify)
Gigs.init(City)

local function onCharacter(p, char)
	char:WaitForChild("HumanoidRootPart", 10)
	local torso = char:WaitForChild("UpperTorso", 5) or char:FindFirstChild("Torso")
	if torso then
		Gigs.giveGuitar(char)
	end
	char:WaitForChild("Head", 5)
	Bands.tag(p)
end

local function onPlayer(p)
	p.CharacterAdded:Connect(function(char)
		onCharacter(p, char)
	end)
	if p.Character then
		task.spawn(onCharacter, p, p.Character)
	end
end
Players.PlayerAdded:Connect(onPlayer)
for _, p in ipairs(Players:GetPlayers()) do
	onPlayer(p)
	-- quem entrou antes de a cidade existir nasce de novo no ponto da casa
	if p.Character then
		p:LoadCharacter()
	end
end

-- "Jogar sozinho": leva o jogador para um servidor privado só dele; "public" volta ao servidor aberto
Remotes.PlaySolo.OnServerEvent:Connect(function(p, mode)
	if Gigs.busy(p) then
		return notify(p, "Termine o show primeiro.")
	end
	PlayerData.save(p)
	local ok, err = pcall(function()
		local opts = Instance.new("TeleportOptions")
		if mode ~= "public" then
			opts.ShouldReserveServer = true
		end
		TeleportService:TeleportAsync(game.PlaceId, { p }, opts)
	end)
	if not ok then
		warn("Teleporte falhou:", err)
		notify(p, "O modo solo só funciona no jogo publicado (no Studio o teleporte não roda). Aqui você já pode jogar sozinho normalmente.")
	end
end)
