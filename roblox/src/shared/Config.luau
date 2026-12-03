-- Configuração central do jogo: músicas, locais, papéis na banda, missões e monetização.
-- Edite aqui para trocar músicas (IDs da biblioteca do Roblox), preços e recompensas.
local Config = {}

Config.BLOCK = 140 -- tamanho de um quarteirão (studs), ruas entre eles
Config.ROAD = 28

-- MÚSICAS
-- soundId: cole o ID de uma faixa da biblioteca do Roblox (Toolbox > Creator Store > Áudio > Música).
--          Formato "rbxassetid://123456". Enquanto estiver "", o jogo toca um metrônomo.
-- bpm:     andamento da faixa (aparece na página da faixa ou use um app de "tap tempo").
-- offset:  segundos até a primeira batida forte da faixa.
-- length:  quanto da faixa o show usa (segundos).
-- d:       dificuldade base 1..5 (multiplica a recompensa). fans: fãs para desbloquear.
Config.Songs = {
	{ id = "s1", name = "Primeiro Acorde", soundId = "", bpm = 96, offset = 0, length = 50, d = 1, fans = 0, seed = 11 },
	{ id = "s2", name = "Asfalto Quente", soundId = "", bpm = 104, offset = 0, length = 55, d = 1, fans = 0, seed = 23 },
	{ id = "s3", name = "Neon na Chuva", soundId = "", bpm = 112, offset = 0, length = 60, d = 2, fans = 40, seed = 37 },
	{ id = "s4", name = "Ônibus das Seis", soundId = "", bpm = 120, offset = 0, length = 60, d = 3, fans = 120, seed = 41 },
	{ id = "s5", name = "Cabo Desencapado", soundId = "", bpm = 128, offset = 0, length = 65, d = 4, fans = 300, seed = 53 },
	{ id = "s6", name = "Microfonia", soundId = "", bpm = 138, offset = 0, length = 70, d = 5, fans = 700, seed = 71 },
}

-- Dificuldade pessoal (cada jogador escolhe a sua; serve para bandas com níveis diferentes)
Config.Difficulties = {
	{ name = "Fácil", lanes = 3, grid = 4, dens = 0.75, chord = 0, speed = 1.9, mult = 0.8 },
	{ name = "Médio", lanes = 4, grid = 2, dens = 0.45, chord = 0, speed = 1.7, mult = 1.0 },
	{ name = "Difícil", lanes = 5, grid = 2, dens = 0.6, chord = 0.1, speed = 1.5, mult = 1.25 },
	{ name = "Expert", lanes = 5, grid = 2, dens = 0.8, chord = 0.2, speed = 1.3, mult = 1.5 },
}

-- Papéis na banda (o fundador começa na guitarra)
Config.Roles = {
	{ id = "guitar", name = "Guitarra", dens = 1.0 },
	{ id = "bass", name = "Baixo", dens = 0.8 },
	{ id = "drums", name = "Bateria", dens = 1.15 },
	{ id = "vocal", name = "Vocal", dens = 0.7 },
	{ id = "gtr2", name = "2ª Guitarra", dens = 0.9 },
}
Config.MAX_BAND = 5

-- LOCAIS DE SHOW. block = quarteirão (i,j). kind: "plaza" (palco ao ar livre) ou "hall" (casa com palco).
-- cooldown: segundos até a mesma banda poder tocar ali de novo.
Config.Venues = {
	praca = { name = "Praça Central", kind = "plaza", block = { 0, 0 }, fans = 0, rep = 0, members = 1, pay = 20, fansGain = 6, repGain = 1, crowd = 10, cooldown = 0, color = Color3.fromRGB(93, 187, 99) },
	bar = { name = "Bar do Zé", kind = "hall", block = { 1, 0 }, fans = 15, rep = 0, members = 1, pay = 75, fansGain = 22, repGain = 3, crowd = 16, cooldown = 300, color = Color3.fromRGB(255, 210, 63) },
	pub = { name = "Pub Ferro Velho", kind = "hall", block = { 1, 1 }, fans = 60, rep = 8, members = 1, pay = 150, fansGain = 45, repGain = 4, crowd = 22, cooldown = 420, color = Color3.fromRGB(201, 209, 217) },
	neon = { name = "Casa de Shows Neon", kind = "hall", block = { 0, 1 }, fans = 250, rep = 25, members = 1, pay = 420, fansGain = 120, repGain = 6, crowd = 30, cooldown = 600, color = Color3.fromRGB(255, 43, 214) },
}
Config.VenueOrder = { "praca", "bar", "pub", "neon" }
Config.HOME_BLOCK = { -1, 0 }

-- MISSÕES (optional = não trava a progressão; missões de multiplayer são opcionais)
Config.Missions = {
	{ id = "m1", name = "Tocar na Praça Central pela primeira vez", money = 15 },
	{ id = "m2", name = "Fazer o primeiro show no Bar do Zé", money = 40 },
	{ id = "m3", name = "Alcançar 100 fãs", money = 80 },
	{ id = "m4", name = "Tocar no Pub Ferro Velho", money = 120 },
	{ id = "m5", name = "Alcançar 500 fãs", money = 200 },
	{ id = "m6", name = "Lotar a Casa de Shows Neon", money = 400 },
	{ id = "mb1", name = "Fazer um show com uma banda de amigos", money = 100, optional = true },
}

-- MONETIZAÇÃO (veja docs/MONETIZACAO.md). Deixe id = 0 para desativar.
-- Crie os passes/produtos no Creator Hub e cole os IDs aqui.
Config.Monetization = {
	GamePasses = {
		VIP = { id = 0, name = "Palco VIP", desc = "Luzes douradas e pirotecnia nos seus shows + etiqueta VIP. Só visual." },
	},
	Products = {
		-- Exemplo de produto consumível (cosmético de uso único):
		CONFETE = { id = 0, name = "Chuva de confete", desc = "Confete no palco no seu próximo show." },
	},
}

return Config
