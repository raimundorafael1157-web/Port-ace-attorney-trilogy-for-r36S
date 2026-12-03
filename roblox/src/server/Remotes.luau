-- Cria os canais de comunicação cliente <-> servidor em ReplicatedStorage.Remotes
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local NAMES = {
	"Notify", -- servidor -> cliente: aviso na tela
	"Data", -- servidor -> cliente: perfil do jogador
	"BandUpdate", -- servidor -> cliente: banda atual
	"BandInvite", -- servidor -> cliente: convite recebido
	"BandAction", -- cliente -> servidor: criar/convidar/aceitar/sair/expulsar/trocar papel
	"OpenVenue", -- servidor -> cliente: abrir menu do local
	"RequestGig", -- cliente -> servidor: escolher música e começar
	"GigStart", -- servidor -> cliente: começa o show
	"GigHits", -- cliente -> servidor: acertos e Overdrive
	"GigQuit", -- cliente -> servidor: abandonar
	"GigState", -- servidor -> clientes: placar da banda e animação da plateia
	"GigEnd", -- servidor -> cliente: resultado
	"SetDifficulty", -- cliente -> servidor
	"SetInput", -- cliente -> servidor: tipo de controle (controle comum ou guitarra)
	"PlaySolo", -- cliente -> servidor: ir para um servidor privado só seu
}

local folder = Instance.new("Folder")
folder.Name = "Remotes"
local Remotes = {}
for _, n in ipairs(NAMES) do
	local e = Instance.new("RemoteEvent")
	e.Name = n
	e.Parent = folder
	Remotes[n] = e
end
folder.Parent = ReplicatedStorage
return Remotes
