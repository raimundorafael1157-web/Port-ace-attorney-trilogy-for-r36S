# Rockstar: Rise of the Band — versão Roblox (Etapa 1)

Você não precisa programar nada. O arquivo **`RockstarRiseOfTheBand.rbxlx`** já é o jogo pronto: é só abrir e jogar.

## Como abrir e testar

1. Instale o **Roblox Studio** (grátis): https://create.roblox.com → "Start Creating".
2. Baixe o arquivo `roblox/RockstarRiseOfTheBand.rbxlx` deste repositório. No GitHub: abra o arquivo e clique em **Download raw file**.
3. Dê dois cliques no arquivo (ou, no Studio: **File → Open from File…**).
4. Clique em **Play** (botão ▶ no topo). A cidade é construída na hora; leva uns segundos.
5. Para testar com mais de um jogador no mesmo PC: aba **Test → Clients and Servers**, escolha 2 jogadores e clique em **Start**.

### Para o progresso salvar entre testes (opcional)

No Studio: **File → Game Settings → Security → Enable Studio Access to API Services** (o jogo precisa estar publicado; veja abaixo). Sem isso o jogo funciona, mas avisa que o progresso não será salvo.

## O que testar (roteiro)

| # | Faça isto | Deve acontecer |
|---|---|---|
| 1 | Aperte Play | Você nasce na frente de uma casa, com uma guitarra nas costas. No topo da tela: Dinheiro $60, Fãs, Reputação e Habilidade |
| 2 | Siga a rua até a **Praça Central** e chegue perto do **estojo** | Aparece "Tocar na rua". Aperte **E** |
| 3 | Escolha **Primeiro Acorde** | Contagem 3-2-1, a câmera vai para a plateia e as notas começam a cair |
| 4 | Toque as notas com **A S D F G** (ou 1 a 5) quando chegarem na linha branca | Pontos, multiplicador e combo sobem. A barra de desempenho fica verde |
| 5 | Acerte as notas azuis claras (estrela) seguidas | A barra de Overdrive enche. Com metade cheia, aperte **Espaço** para pontos em dobro |
| 6 | Erre de propósito várias vezes | A barra de desempenho cai; se zerar, a plateia vaia e o show acaba |
| 7 | Termine a música | Tela de resultado com estrelas, dinheiro, fãs e missão concluída |
| 8 | Com **15 fãs**, vá ao **Bar do Zé** e fale com o **balcão** | Dá para marcar show; o palco fica dentro do bar |
| 9 | Botão **Dificuldade** | Fácil (3 trilhas) até Expert (5 trilhas) |
| 10 | Com 2 jogadores: **Banda → Criar banda**, depois **Convidar jogador** | O outro recebe o convite; ao aceitar, os dois sobem juntos ao palco, cada um com seu instrumento |
| 11 | Botão **Jogar sozinho** | No Studio aparece um aviso (só funciona com o jogo publicado). **Sem banda você já toca sozinho normalmente** |

| 12 | Com um controle (Xbox ou compatível) conectado, botão **Controles → Controle comum** | Trilhas: ◀ ▲ X Y B (ou LT LB RB RT) · Overdrive: A ou ▼ · Sair: Select |
| 13 | Com uma **guitarra** de jogo de ritmo, botão **Controles → Guitarra** | Segure o traste e **palhete** para tocar. Acordes exigem todos os trastes do acorde. Overdrive: Back/Select ou inclinar a guitarra. Sair: segure Back por 2 s |

No celular aparecem botões na tela. O teclado funciona sempre, em qualquer modo.

### Guitarras compatíveis

O Roblox reconhece guitarras que o PC enxerga como **controle de Xbox**: modelos para **Xbox 360** (com fio, ou sem fio com o receptor para PC) e alguns para Xbox One. No modo Guitarra os botões são: Verde = A, Vermelho = B, Amarelo = Y, Azul = X, Laranja = LB, palheta = direcional ▲/▼. Guitarras de PlayStation ou Wii, em geral, **não** são reconhecidas pelo Roblox. Se tiver uma, me diga o modelo e o que acontece ao apertar os botões.

**Ao me mandar um problema**, diga: o número do passo, o que você esperava e o que aconteceu. Se possível, mande um print da tela e da janela **Output** (aba View → Output), porque ela mostra os erros em vermelho.

## Músicas da biblioteca do Roblox

Por enquanto as músicas tocam um **metrônomo** (clique no ritmo) porque o ID da faixa está vazio. Para usar uma música de verdade:

1. No Studio, abra **Toolbox → Creator Store → Áudio** e filtre por **Música**. Escolha uma faixa.
2. Clique com o botão direito → **Copy Asset ID**.
3. Abra `ReplicatedStorage → Shared → Config` e cole em `soundId = "rbxassetid://NÚMERO"` de uma das músicas.
4. Ajuste o `bpm` (andamento) da faixa. Se não souber, use um site de "tap BPM" batendo junto com a música.

As notas são geradas a partir do BPM, então elas acompanham a batida da faixa.

## Publicar (quando quiser)

No Studio: **File → Publish to Roblox**. Depois de publicado, funcionam:

- o botão **Jogar sozinho** (leva para um servidor só seu);
- o salvamento do progresso;
- a loja, quando você criar os itens e colar os IDs em `Config` (veja `docs/MONETIZACAO.md`).

## Para quem for programar depois

- O código-fonte fica em `src/` (`shared`, `server`, `client`), no formato de pastas do Rojo.
- `python3 build.py` gera o `.rbxlx` de novo a partir de `src/`.
- `tests/` traz testes da lógica de pontuação e economia (rodam fora do Roblox).
