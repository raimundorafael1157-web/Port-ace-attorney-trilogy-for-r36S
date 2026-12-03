-- Ponto de entrada do cliente: liga HUD, banda, minigame de ritmo e animações aos eventos do servidor.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local folder = ReplicatedStorage:WaitForChild("Remotes")
local Remotes = setmetatable({}, {
	__index = function(t, k)
		local e = folder:WaitForChild(k)
		rawset(t, k, e)
		return e
	end,
})

local Hud = require(script.Parent:WaitForChild("Hud"))
local BandMenu = require(script.Parent:WaitForChild("BandMenu"))
local Rhythm = require(script.Parent:WaitForChild("Rhythm"))
local StageAnimator = require(script.Parent:WaitForChild("StageAnimator"))

Hud.init(Remotes)
BandMenu.init(Remotes, Hud)
Rhythm.init(Remotes, Hud)
StageAnimator.init()
Hud.onBand = BandMenu.open

Remotes.Notify.OnClientEvent:Connect(Hud.toast)
Remotes.Data.OnClientEvent:Connect(Hud.setData)
Remotes.BandUpdate.OnClientEvent:Connect(BandMenu.update)
Remotes.BandInvite.OnClientEvent:Connect(BandMenu.invite)
Remotes.OpenVenue.OnClientEvent:Connect(function(info)
	if not Rhythm.active then
		Hud.venue(info)
	end
end)
Remotes.GigStart.OnClientEvent:Connect(Rhythm.start)
Remotes.GigState.OnClientEvent:Connect(function(s)
	StageAnimator.state(s)
	Rhythm.state(s)
end)
Remotes.GigEnd.OnClientEvent:Connect(Rhythm.finish)

Hud.toast("Bem-vindo! Vá até a Praça (siga a rua) e toque no estojo para ganhar seus primeiros trocados.")
