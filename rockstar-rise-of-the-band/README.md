# Rockstar: Rise of the Band

Jogo 3D de mundo aberto (low poly) em que você é o guitarrista e o dono de uma banda. Ele junta exploração, simulação de carreira musical, gerenciamento de recursos e um minigame de ritmo com 5 botões.

Roda no navegador com Three.js (incluído em `lib/`, funciona offline). Não precisa de build.

## Como jogar

```bash
cd rockstar-rise-of-the-band
python3 -m http.server 8000
# abra http://localhost:8000
```

| Ação | Teclado | Controle | Toque |
|---|---|---|---|
| Andar / correr | WASD ou setas / Shift | analógico esquerdo ou direcional / gatilhos | analógico virtual |
| Interagir | E, Enter ou Espaço | botão inferior (A) | botão OK |
| Girar câmera | Q / R ou arrastar o mouse | analógico direito ou L1/R1 | arrastar |
| Celular (gerenciamento) / mapa | Tab / M | Start | botão Celular |
| Notas no show | A S D F G (ou 1–5, ou H J K L Ç) | ← ↑ → e botões de face | botões na tela |
| Overdrive / sair do show | Espaço / Esc | L1/R1 ou gatilhos / Select | botão OD |

## O que já funciona

**Etapa 1 – protótipo jogável**
- Personagem low poly com animação de caminhada, guitarra nas costas e câmera em terceira pessoa.
- Cidade explorável de 6×6 quarteirões com colisões, pedestres, carros que param para você e minimapa.
- Minigame de ritmo: 3 a 5 pistas conforme a dificuldade, combos, multiplicador até 4x, frases-estrela que enchem o Overdrive (pontos em dobro), barra de desempenho (a galera vaia se ela zerar) e tempo restante.

**Etapa 2 – sistemas principais**
- Dinheiro, fãs, reputação, disposição (energia diária) e dias.
- Cachê, fãs e reputação dependem da precisão e da dificuldade da música.
- Contratação de vocalista, baixista, baterista e 2º guitarrista. Cada um tem nome, aparência, personalidade (com efeito real), habilidade, nível, luva de contratação e salário. Também dá para demitir e substituir.
- Cada integrante acrescenta o próprio instrumento à música do show e aparece no palco e seguindo você pela cidade.

**Etapa 3 – expansão (primeira versão)**
- 11 locais: Casa, Garagem de Ensaio, Praça, Loja de Instrumentos, Brechó, Estúdio, Bar, Pub, Casa de Shows, Teatro e Festival Arena.
- 10 músicas originais, geradas proceduralmente, liberadas por habilidade e reputação.
- Gravação de faixas (vendas diárias) e lançamento de álbuns.
- 14 missões com recompensas.
- Eventos aleatórios: convites de última hora com cachê dobrado, batalhas de bandas, vídeo viral, patrocínio, corda arrebentada e integrante pedindo aumento.
- Personalização: nomes da banda e do artista, pele, cabelo, roupas, acessórios (que dão carisma), modelo e cor da guitarra, amplificador e equipamentos de palco (luzes, fumaça e pirotecnia, que aparecem no show).

**Economia**
- Receitas: shows, gorjetas na rua, contratos de residência (depois de 3 shows bons no mesmo lugar), vendas de músicas e álbuns, batalhas, patrocínio e camisetas.
- Despesas: salários diários, compra de equipamentos, manutenção da guitarra (ela se desgasta), aluguel do estúdio, transporte da banda, táxi e divulgação (cartazes, rádio, videoclipe).

**Atributos**
- Do personagem: habilidade (sobe com experiência e aumenta a janela de acerto), precisão, carisma e popularidade.
- Da banda: sincronia (sobe com ensaios), qualidade musical, reputação e fãs.

**Etapa 4 – polimento (parcial)**
- Áudio 100% sintetizado: bateria por estilo, baixo, voz, guitarra base, power chords do jogador, plateia aplaudindo ou vaiando.
- A plateia reage ao seu desempenho e o palco tem refletores animados.
- Salvamento automático ao dormir e depois de cada show (localStorage), com opção de salvar manualmente.
- Opções de sombras e de modo desempenho, para computadores modestos.

## Estrutura

```
js/util.js     utilitários, cache de materiais e geometrias, textos em textura
js/data.js     músicas, locais, equipamentos, personalidades, missões
js/state.js    estado, atributos, economia, dias, eventos, missões, save
js/audio.js    sintetizador e sequenciador musical
js/models.js   modelos low poly (pessoas, guitarras, bateria, carros)
js/world.js    cidade, movimento, colisão, NPCs, câmera, minimapa
js/gig.js      minigame de ritmo e cena do palco
js/input.js    teclado, controle e toque
js/ui.js       HUD, menus, lojas, celular, resultados
js/main.js     inicialização e laço principal
```
