-- Monetização: passes (compra única) e produtos (consumíveis). Fica inativo enquanto os IDs forem 0.
-- Tudo aqui é cosmético por decisão de design (veja docs/MONETIZACAO.md).
local Players = game:GetService("Players")
local MarketplaceService = game:GetService("MarketplaceService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)

local Mon = {}

local function passKeyById(id)
	for k, v in pairs(Config.Monetization.GamePasses) do
		if v.id ~= 0 and v.id == id then
			return k
		end
	end
	return nil
end

local function checkPasses(p)
	for k, v in pairs(Config.Monetization.GamePasses) do
		if v.id ~= 0 then
			local ok, owns = pcall(function()
				return MarketplaceService:UserOwnsGamePassAsync(p.UserId, v.id)
			end)
			if ok and owns then
				p:SetAttribute("Pass_" .. k, true)
			end
		end
	end
end

function Mon.has(p, key)
	return p:GetAttribute("Pass_" .. key) == true
end

function Mon.init(PlayerData, notify)
	Players.PlayerAdded:Connect(checkPasses)
	for _, p in ipairs(Players:GetPlayers()) do
		task.spawn(checkPasses, p)
	end
	MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(p, passId, bought)
		local k = passKeyById(passId)
		if bought and k then
			p:SetAttribute("Pass_" .. k, true)
			notify(p, "Obrigado! " .. Config.Monetization.GamePasses[k].name .. " ativado.")
		end
	end)
	-- produtos consumíveis: entrega uma única vez por recibo, mesmo se o servidor cair no meio
	MarketplaceService.ProcessReceipt = function(info)
		local p = Players:GetPlayerByUserId(info.PlayerId)
		local prof = p and PlayerData.get(p)
		if not prof then
			return Enum.ProductPurchaseDecision.NotProcessedYet
		end
		if prof.purchases[info.PurchaseId] then
			return Enum.ProductPurchaseDecision.PurchaseGranted
		end
		local granted = false
		for k, v in pairs(Config.Monetization.Products) do
			if v.id ~= 0 and v.id == info.ProductId then
				if k == "CONFETE" then
					prof.confetti = (prof.confetti or 0) + 1
				end
				granted = true
			end
		end
		if not granted then
			return Enum.ProductPurchaseDecision.NotProcessedYet
		end
		prof.purchases[info.PurchaseId] = true
		if PlayerData.canSave[p] and not PlayerData.save(p) then
			-- não conseguiu salvar: desfaz e deixa o Roblox tentar de novo depois
			prof.purchases[info.PurchaseId] = nil
			prof.confetti = math.max(0, (prof.confetti or 1) - 1)
			return Enum.ProductPurchaseDecision.NotProcessedYet
		end
		notify(p, "Compra recebida!")
		PlayerData.sync(p)
		return Enum.ProductPurchaseDecision.PurchaseGranted
	end
end

return Mon
