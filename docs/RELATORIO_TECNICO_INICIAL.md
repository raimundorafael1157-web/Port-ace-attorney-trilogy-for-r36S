# Relatório Técnico Inicial — Ace Attorney Trilogy nativo para R36H

**Data:** 2026-11-26
**Escopo desta etapa:** investigação técnica do jogo 1 (Gyakuten Saiban, GBA, Japão). Nenhum código de motor foi escrito.
**Status:** etapa E0 (investigação) concluída. Aguarda decisão do responsável do projeto sobre a arquitetura e as pendências da seção 12.

---

## Legenda de confiança

Cada afirmação neste documento vem marcada com um destes níveis:

| Marca | Significado |
|---|---|
| **[COMPROVADO]** | Executado nesta investigação, com resultado observado e reproduzível (scripts em `research/experiments/`). |
| **[LIDO]** | Verificado lendo código-fonte ou arquivos dos repositórios, sem executar. |
| **[FONTE EXTERNA]** | Vem de documentação ou de páginas de terceiros. Não foi verificado no aparelho. |
| **[HIPÓTESE]** | Inferência técnica que ainda precisa ser testada. |
| **[PENDENTE]** | Ainda não investigado, ou depende de algo que só você pode fornecer. |

---

## 1. Resumo executivo

1. **O jogo 1 de GBA está 100% decompilado em C.** [LIDO + COMPROVADO] O repositório `atasro2/pwaa1` tem 30 arquivos `.c` (~26,5 mil linhas) e nenhuma função restante em assembly. Compilei o projeto com o compilador original (agbcc) e ele gera uma ROM **byte a byte idêntica** à original (`pwaa1.gba: OK`, SHA-1 `15C0E338…`).
2. **O jogo 2 também está decompilado em C.** [LIDO] `atasro2/pwaa2` tem 31 arquivos `.c` (~38 mil linhas) e zero assembly. **O jogo 3 não tem decompilação.** Existe apenas a desmontagem de uma *demo* de quiosque (`atasro2/pwaa3demo`).
3. **O código do jogo compila quase sem mudanças em GCC moderno e em ARM.** [COMPROVADO] Com GCC 13 (x86-64) e com `aarch64-linux-gnu-gcc` aparecem só 21 erros de sintaxe, concentrados em 3 arquivos e todos triviais: falta de `;` depois de macros e `INCBIN`. Também aparecem 20 avisos de truncamento entre ponteiro e inteiro em 64 bits.
4. **Já existe uma tentativa de port nativo, ainda imatura.** [LIDO] `atasro2/raylibpwaa1` (nov/2025, 2 commits sobre o decomp) reescreve a renderização com raylib e **desativa o áudio** (`m4aSoundMain` comentado) e o SRAM. Serve de referência, mas não de base.
5. **Os scripts do jogo podem ser editados de forma confiável.** [COMPROVADO] O desmontador e o montador de scripts do `phoenixtools` refazem **18 de 18** arquivos `.phscr` do GS1 byte a byte (desmontar → montar → comparar).
6. **O save precisa de serialização explícita.** [COMPROVADO] O save original é um despejo cru de structs de memória (0x29D0 bytes). Compilado nativamente, o layout muda: 0x2B20 bytes em aarch64 e 0x2950 em armhf.
7. **Recomendação: Arquitetura A**, um port nativo baseado na decompilação, com uma camada de plataforma que reproduz o hardware gráfico e sonoro do GBA em software. A justificativa está na seção 9. Entre os motivos principais: grande parte da lógica do jogo **está em C, não nos scripts**. As investigações têm ~10,2 mil linhas de código específico por episódio em `investigation_segment_*.c`. Um motor próprio (B) teria de reescrever tudo isso à mão, com alto risco de perder fidelidade.
8. **O maior risco não é técnico, é de licença.** [LIDO] `pwaa1`, `pwaa2`, `raylibpwaa1` e `phoenixtools` **não têm arquivo de licença**. Por padrão, todos os direitos ficam reservados aos autores. Para uso pessoal e estudo isso não é problema. **Para distribuir o port é preciso autorização dos autores** (seção 10, risco R1).

---

## 2. Hardware de destino

### 2.1 O que se sabe (fontes externas, NÃO verificado no aparelho)

| Item | R36H padrão | R36H ProMax | Fonte |
|---|---|---|---|
| SoC | Rockchip RK3326 | (variante, a confirmar) | [FONTE EXTERNA] handhelds.wiki, notebookcheck, retrohandhelds.gg |
| CPU | 4× Cortex-A35 (ARMv8-A, 64 bits) | — | [FONTE EXTERNA] |
| GPU | Mali-G31 MP2 | — | [FONTE EXTERNA] |
| Tela | 3,5" IPS **640×480** (4:3) | 4,2" **1024×768** (4:3) | [FONTE EXTERNA] |
| Firmware | ArkOS (opção de dispositivo "R36H/R33S"), dArkOS, ROCKNIX (imagem R36S) | ArkOS 2.0 customizado de fábrica | [FONTE EXTERNA] |

**Pontos de atenção:**
- "R36H" é o nome de várias revisões e clones, com painéis e DTBs diferentes. As fontes se contradizem até sobre o estado do ArkOS (descontinuado; o sucessor mantido é o dArkOS).
- Não consegui acessar handhelds.wiki nem portmaster.games a partir deste ambiente porque a rede bloqueia esses domínios. **Nada desta tabela deve ser tomado como verdade sobre o seu aparelho.**

### 2.2 Como fechar essa lacuna (ação sua)

Criei `scripts/probe_device.sh`. O script **só lê** informações e coleta:
- kernel e distribuição;
- device-tree (modelo e compatível);
- CPU, frequências e memória;
- **userland aarch64 ou armhf**;
- versões de SDL2, EGL/GLES (Mali), DRM/GBM e ALSA;
- modos de vídeo;
- dispositivos de entrada (para mapear os botões);
- placas de som;
- presença do PortMaster, gptokeyb e `control.txt`.

Rode-o no R36H e me envie o arquivo `.txt` gerado. Só depois disso as decisões de empacotamento, de arquitetura de binário (aarch64 ou armhf) e de backend de vídeo e áudio serão tomadas.

### 2.3 Consequências técnicas já conhecidas

- O GBA desenha 240×160. Em 640×480 cabem estas escalas:
  - **2× inteira** = 480×320, com bordas de 80 px nas laterais e de 80 px em cima e embaixo;
  - **escala 8/3** (2,667×) = 640×427, ocupando a largura toda.

  É uma decisão de produto: nitidez (2×) ou uso da tela (8/3). Proponho oferecer as duas como opção.
- Uma ProMax (1024×768) aceita 4× inteira = 960×640.
- **[HIPÓTESE]** Desempenho folgado. Emuladores completos de GBA, que emulam a CPU inteira, rodam em velocidade total no RK3326. A Arquitetura A executa a lógica nativamente e só "emula" o PPU (renderização 240×160) e o mixer de áudio. O custo deve ser bem menor que o de um emulador. Isso será **medido** na etapa E3/E8.

---

## 3. Estado dos projetos existentes

Todos os repositórios foram clonados e analisados nos commits indicados.

| Repositório | Commit / data | Licença | O que é | Estado |
|---|---|---|---|---|
| `atasro2/pwaa1` | `744219a` (2026-09-13) | **nenhuma** | Decompilação matching de Gyakuten Saiban (JP) | **Completo**: 0 funções em asm; build = ROM original [COMPROVADO]. Branch `debug` recria o menu de debug. |
| `atasro2/pwaa2` | `91cd5f6` (2026-09-13) | **nenhuma** | Decompilação de Gyakuten Saiban 2 (JP) | 31 `.c`, ~38 mil linhas, 0 `.s` [LIDO]. O README ainda diz "disassembly". Build não testado [PENDENTE]. |
| `atasro2/pwaa3demo` | 2026-10-30 | **nenhuma** | Desmontagem da *demo* de quiosque do GS3 | Não é o jogo completo. **Não existe decomp do GS3.** |
| `atasro2/raylibpwaa1` | `e52cbcc` (2025-11-01) | **nenhuma** | Port do pwaa1 para PC com raylib | Protótipo inicial. Janela 1280×800, áudio m4a desativado, SRAM removido, renderização reescrita em alto nível. Não segue a fidelidade do PPU. |
| `atasro2/pwaanim` | 2026-07-01 | **nenhuma** | Ferramenta para o formato de animação | Exporta e cria animações (C++) [LIDO superficialmente]. |
| `Missingmew/phoenixtools` | `000f4ad` (2024-09-30) | **nenhuma** (lodepng tem a própria) | Ferramentas para AA de DS/3DS/GBA | `script-dis`/`script-as` suportam **GS1GBA (g=5)** e **GS2GBA (g=6)**. Round-trip 18/18 [COMPROVADO]. O foco principal é NDS. |
| `Acer-2006/Gyakuten-Saiban_1_GBA-English-translation` | `10c68ca` (2026-10-27) | **MIT** (código) | Fork do pwaa1 + tradução EN | Usa o **roteiro oficial em inglês do DS** e gráficos do DS. Fonte **VWF** (`src/vwf.c`, 583 linhas), 3 linhas de texto, ~60 ferramentas Python (`tools/en/`) para alinhar seções DS↔GBA. |
| `Acer-2006/Gyakuten-Saiban-2-English-GBA-` | 2026-10-27 | MIT | Equivalente para o GS2 | Não analisado em profundidade [PENDENTE]. |
| `Acer-2006/Gyakuten-Saiban_3_GBA-English-translation` | 2026-10-07 | nenhuma | Tradução do GS3 | **O repositório só tem um README.** Nenhum código foi publicado. |
| `funkkiy/GSTools` | 2022-12 | AGPL-3.0 | Ferramentas para a *Trilogy* (PC/consoles) | Não analisado [PENDENTE]. Pouco útil para GBA. |
| `SAT-R/sa2` (`src/platform/`) | — | nenhuma (decomp); renderizador **GPL-2** | Decomp de Sonic Advance 2 com port para PC | **Referência técnica importante:** SDL2, renderizador PPU por software (derivado do gpSP, GPL-2), mixer m4a em C, DMA, entrada. O código veio do `pokeemerald` branch `pc_port` (Kurausukun et al.). |

### 3.1 Observação crítica sobre conteúdo protegido nos repositórios

**[LIDO]** `pwaa1` e `pwaa2` incluem os **recursos do jogo** no próprio repositório: 522 PNGs de gráficos, 106 arquivos de amostras de som e os scripts `.phscr`, que contêm todo o texto japonês. Esse material pertence à Capcom.

**Regra deste projeto:** nosso repositório **nunca** vai conter esses arquivos. Todo recurso será **extraído da ROM que você fornecer**, no momento do build ou da instalação (seção 6.1). O `.gitignore` já bloqueia `*.gba`, saves e diretórios de extração.

---

## 4. O que já foi decompilado (jogo 1)

[LIDO] Mapa dos módulos do `pwaa1`. Contagem de linhas aproximada:

| Módulo | Linhas | Função |
|---|---|---|
| `main.c` | 489 | Loop principal, despachante de "processos" (15 estados: logo, título, tribunal, investigação, testemunho, interrogatório, Court Record, verdito, save etc.), interrupções VBlank/HBlank |
| `script_main.c` + `script_commands{,2,3}.c` | ~2,8 mil | **VM de scripts**: 77 opcodes (0x00–0x4C), texto como tokens ≥ 0x80 |
| `animation.c` | 2.287 | Sistema de animação de personagens (sprites OAM, quadros, sincronia da boca) |
| `court_record.c` | 1.936 | Court Record (provas e perfis) |
| `investigation.c` + `investigation_segment_*.c` (8 arquivos) | ~11,7 mil | Investigação: examinar, mover, falar, apresentar. **Lógica específica de cada episódio em C.** |
| `court.c`, `bg.c`, `bg3.c` | ~2,5 mil | Tribunal, rolagem do tribunal, fundos, descompressão em faixas |
| `m4a.c` (+ `m4a_1.s`, mixer em ARM asm) | 1.560 | Driver de som MusicPlayer2000 (Nintendo SDK) |
| `save_processes.c`, `agb_sram.c` | — | Save em SRAM (32 KB, "SRAM_V112") |
| `case_data.c`, `utils.c`, `sound.c`, `title_processes.c`, `gameover_process.c`, `episode_load_processes.c` | — | Dados de casos, utilitários, telas |

**Acoplamento ao hardware do GBA** [COMPROVADO por contagem com grep]:
- 123 acessos a registradores `REG_*`;
- 326 chamadas de DMA (`DmaCopy`/`DmaFill`);
- 161 usos de `VRAM`/`OAM`/`PLTT`.

Em compensação, só existem **4 endereços fixos de EWRAM** (`include/ewram.h`), 13 endereços fixos de RAM/IO e 4 de ROM no código. As syscalls de BIOS usadas são poucas: `LZ77UnCompWram` (9 chamadas) e `RegisterRamReset` (2).

**Conclusão [HIPÓTESE forte]:** o acoplamento é amplo, mas **uniforme**. Tudo passa por macros e regiões conhecidas, o que é ideal para uma camada de abstração (HAL) que simula VRAM, OAM, paletas e registradores em RAM comum.

---

## 5. Formatos de dados (jogo 1)

| Tipo | Formato | Evidência | Ferramenta existente |
|---|---|---|---|
| **Gráficos (tiles)** | 4bpp/8bpp em tiles 8×8, paletas GBA BGR555, muitos comprimidos com **LZ77 (BIOS)** | [LIDO] `data/graphics.s` tem 794 `.incbin` (`.4bpp`, `.8bpp.lz`, `.gbapal`) | `gbagfx` (no pwaa1) converte PNG↔4bpp/8bpp |
| **Fundos** | "Striped images": fundos 240×160 descomprimidos **em faixas ao longo de vários quadros** (`DecompressCurrentBGStripe`) | [LIDO] `main.c`, `bg3.c`, `graphics/striped_images` (44 imagens + 14 fundos) | No pwaa1 |
| **Animações de personagens** | `.seq` (57 arquivos), formato próprio | [LIDO] `graphics/animations/` | `atasro2/pwaanim`, `phoenixtools/dump-person-animations.c` |
| **Fonte** | Bitmap de **glifos 16×16 a 4bpp, largura fixa**, 1.360 glifos (128×2720 px) | [COMPROVADO] cabeçalho PNG de `charset.png`; código `characterCode*0x80` em `script_main.c` | — |
| **Scripts** | `.phscr`: cabeçalho `u32 n` + `n` offsets de seção, depois tokens `u16`. Tokens < 0x80 são opcodes com aridade fixa; tokens ≥ 0x80 são caracteres (`token−0x80` = índice do glifo). Os cenários são comprimidos com LZ77. | [LIDO] `script_main.c`, `tools/en/phscr.py`; [COMPROVADO] round-trip | `phoenixtools` `script-dis`/`script-as` (-g 5) |
| **Música** | Sequências **m4a/MP2K** ("Sappy"), voicegroups, amostras DirectSound (87 arquivos) e ondas programáveis do PSG (18) | [LIDO] `data/sound_data*.s`, `gSongTable` em 0x0804132C | `mid2agb` (no pwaa1); mixer em C no `sa2`/`pokeemerald pc_port` |
| **Efeitos sonoros e vozes** | Também m4a (DirectSound) | [LIDO] | idem |
| **Save** | 0x29D0 bytes (despejo de structs) em SRAM, com versão e checksum | [LIDO] `save.h`; [COMPROVADO] layout diferente em ARM nativo | — |
| **Vídeo/FMV** | Não há | [LIDO] | — |

---

## 6. Recursos reaproveitáveis e recursos a desenvolver

### 6.1 Reaproveitáveis

| Recurso | Como | Condição |
|---|---|---|
| Lógica completa do jogo (C do `pwaa1`) | Compilada nativamente sobre a HAL | **Autorização do autor (atasro2) para redistribuir** |
| Mapa de símbolos e offsets da ROM | O `pwaa1.map` gerado pelo build matching dá o offset exato de cada recurso na ROM | [COMPROVADO] o build bate o SHA-1, logo os offsets são exatos. Isso permite um **extrator que lê só a ROM do usuário** e produz os mesmos blobs que o build do GBA embute (sem conversão de imagem na primeira fase). |
| Desmontador/montador de scripts | Pipeline de tradução | Autorização (phoenixtools sem licença) ou reimplementação limpa. O formato é simples e está documentado acima. |
| Renderizador PPU por software | Derivado do gpSP (via `sa2`) | **GPL-2**: se for usado, o port inteiro passa a ser distribuído sob GPL-2 |
| Mixer m4a em C | `pokeemerald pc_port` / `sa2` | Verificar licença e origem com os autores |
| VWF e ferramentas de alinhamento DS↔GBA | `Acer-2006` (MIT) | Livre, com crédito. **O texto inglês dentro dele é da Capcom e não será usado.** |
| Menu de debug (branch `debug` do pwaa1) | Pular para qualquer cena nos testes | Autorização |

### 6.2 A desenvolver

1. **HAL GBA→Linux** (`platform/`):
   - memória virtual de VRAM (96 KB), OAM, paletas e registradores de IO;
   - DMA convertido em `memcpy`;
   - syscalls de BIOS (LZ77, CpuSet, RegisterRamReset);
   - laço de VBlank e HBlank (raster por linha);
   - PPU por software (modos 0/1 em tiles, sprites, janelas e alpha-blend usados pelo jogo);
   - mixer m4a;
   - entrada SDL2 / gamecontroller;
   - SRAM persistida em arquivo.
2. **Extrator de recursos**: verifica o SHA-1 da ROM do usuário e corta os blobs pelo manifesto gerado do `.map`.
3. **Serialização de save** campo a campo, compatível com o formato GBA. Bônus possível: importar saves de emulador.
4. **Pipeline de tradução** (seção 7) e **fonte PT-BR com VWF**.
5. **Correção de portabilidade 64 bits**: os 20 pontos de truncamento ponteiro↔inteiro. Alternativa: compilar armhf, se o firmware oferecer userland 32 bits.
6. **Empacotamento**: script de lançamento no estilo PortMaster e configuração dos botões.
7. **Infraestrutura de testes** (seção 11).

---

## 7. Tradução PT-BR

### 7.1 Situação

- **Não existe tradução oficial em PT-BR.** [FONTE EXTERNA] A Capcom informou que a Trilogy remasterizada não terá PT-BR (errata na Folha Vitória).
- **Existe tradução de fãs completa da trilogia de DS**, chamada "Advogados de Primeira", da equipe **Jacutem Sabão**. [FONTE EXTERNA] tecnoblog.net. Ela adota localização profunda: Phoenix → "Fênix Veríssimo", Edgeworth → "Eduardo Spada", passaporte trocado pelo brasileiro.
  - É obra dos tradutores. **Só pode ser aproveitada com autorização explícita da equipe.** Também é preciso decidir se você quer adotar os nomes localizados por eles ou manter os nomes originais.
  - A tradução é **da versão DS**, baseada no roteiro em inglês. A estrutura das seções do DS **não coincide** com a do GBA japonês: o projeto `Acer-2006` registra seções removidas e inseridas em cada alinhamento DS→GBA. As ferramentas dele (MIT) servem de ponto de partida para alinhar o texto PT-BR às seções do GBA. **[HIPÓTESE]** viável com revisão manual de cada seção.
- Fora isso, a tradução é feita a partir do **japonês do GBA**, que é a fonte autoritativa deste jogo, com o roteiro em inglês como apoio de contexto.
- Não haverá tradução automática em massa, conforme solicitado.

### 7.2 Restrições técnicas do original [COMPROVADO/LIDO]

- Fonte de **largura fixa 16×16** projetada para japonês. Na caixa de texto do GBA, o PT-BR caberia em pouquíssimos caracteres por linha. O projeto EN resolveu isso com **VWF + 3 linhas**.
- Os caracteres são tokens `u16` (≥ 0x80 = glifo). Há espaço de sobra para novos glifos (á à â ã é ê í ó ô õ ú ü ç e maiúsculas, «», travessão).

### 7.3 Proposta [HIPÓTESE de projeto — para aprovação]

- **Formato-fonte editável:** um arquivo de texto por cenário (por exemplo `localization/pt-BR/scenario_1_0.txt`), gerado do script desmontado. Cada fala fica com um ID estável (`seção:índice`). Os comandos de controle (cor, espera, nome, animação) aparecem como marcadores que o tradutor **não pode** remover. Um linter garante isso.
- **Sem recompilar o motor:** o motor carrega em tempo de execução um pacote por idioma (scripts remontados + fonte + tabela de glifos). Atualizar o texto significa só regenerar o pacote com uma ferramenta, sem tocar no executável.
- **Renderização:** VWF implementado na HAL, com métricas por glifo. Quebra automática de linha sujeita a revisão: o linter mede a largura em pixels com a fonte real e acusa estouro de linha e de caixa.
- **Glossário** de nomes de personagens e locais, termos jurídicos ("Protesto!" e similares, a decidir) e tom de cada personagem. Fica em `localization/pt-BR/GLOSSARIO.md` antes da tradução em massa.
- Menus, Court Record, descrições de provas e etiquetas de nome são **gráficos** (`evidence_profile_descriptions`, `nametags`, `ui/*`) e exigem um pipeline de imagem à parte. Esse trabalho é maior do que parece e entra na estimativa.

---

## 8. Dependências

| Dependência | Uso | Status |
|---|---|---|
| ROM Gyakuten Saiban (JP) — SHA-1 `15C0E3389709BB275C42E99ED25212D09E49E361` ou rev1 `D23B788C80732898C6CFE344A6811900EB060F23` | Fonte de todos os recursos | **[PENDENTE] fornecida por você** |
| agbcc + binutils-arm-none-eabi | Apenas para gerar o `.map` de referência e testes de equivalência | [COMPROVADO] funciona |
| GCC cross `aarch64-linux-gnu` / `arm-linux-gnueabihf` + qemu-user | Build e testes sem o aparelho | [COMPROVADO] instalados e funcionando neste ambiente |
| SDL2 (vídeo KMSDRM, áudio, gamecontroller) | Camada de plataforma | [HIPÓTESE] presente nos firmwares; confirmar com `probe_device.sh` |
| Sysroot do firmware (glibc compatível) | Linkar sem incompatibilidade de glibc | [PENDENTE] depende da sondagem |
| mGBA (headless) | Gerar quadros e áudio de referência para testes de fidelidade | [PENDENTE] |
| Python 3 | Ferramentas de extração e tradução | disponível |

---

## 9. Comparação das arquiteturas

### A) Port nativo baseado na decompilação + HAL que simula o hardware do GBA
O C original roda nativamente. VRAM, OAM, paletas e registradores viram buffers em RAM. A cada quadro, um PPU em software produz a imagem 240×160, que é escalada via SDL2. O m4a gera PCM para o SDL. Esse modelo já foi validado no `sa2` e no `pokeemerald pc_port`.

### A′) Port nativo com renderização reescrita em alto nível (modelo `raylibpwaa1`)
Substitui as rotinas de desenho do jogo por chamadas de uma API gráfica moderna.

### B) Motor próprio que interpreta os dados extraídos
Reimplementação limpa: VM de scripts, animação, tribunal, investigação etc.

| Critério | A (decomp + HAL) | A′ (decomp + render reescrito) | B (motor próprio) |
|---|---|---|---|
| **Complexidade** | Média. HAL estimada em 3–5 mil linhas, com referências prontas. A lógica do jogo não muda. | Média-alta. Cada sistema visual é reescrito (o raylibpwaa1 mudou ~5 mil linhas e ainda está incompleto). | **Muito alta.** 77 opcodes, animação (~2,3 mil linhas de referência), Court Record, tribunal e **~11,7 mil linhas de investigação específica por episódio** em C. |
| **Reuso** | Máximo (~26 mil linhas de lógica + formatos) | Alto na lógica, baixo no visual | Só os formatos. Todo o comportamento é reescrito. |
| **Fidelidade** | **Máxima por construção.** É o código original. Bugs originais (por exemplo `Command39`) também são reproduzidos e podem ser isolados com flag. | Média. Efeitos de raster, blend e rolagem em faixas precisam ser recriados. | Depende da engenharia reversa de cada comportamento, com risco alto de divergências sutis em tempos, animações e penalidades. |
| **ARM Linux** | Bom [COMPROVADO]: compila em aarch64 com poucos ajustes. Pontos conhecidos: 20 truncamentos de ponteiro e o layout do save. | Bom | Bom |
| **Desempenho no R36H** | [HIPÓTESE] Folgado: 240×160 em software + mixer, sem emulação de CPU. Será medido. | Depende do backend GL (Mali/GLES) | Potencialmente o melhor, mas não é um gargalo real aqui |
| **Tradução PT-BR** | Exige VWF na HAL, um mecanismo já demonstrado (EN). Sem limites de ROM, VRAM ou EWRAM do GBA no port nativo. | Mais fácil (fonte TTF) | Mais fácil |
| **Expansão para jogos 2 e 3** | **Jogo 2:** decomp C completo e a mesma família de motor, então a HAL é reaproveitada quase integralmente [HIPÓTESE forte]. **Jogo 3: sem decomp.** Exige decompilar ou recorrer a B só para ele. | Mesma situação que A | Um motor poderia servir aos três, mas cada jogo traz lógica própria em C que também teria de ser reimplementada |
| **Licença** | Depende de autorização do atasro2 (e GPL-2 se usar o renderizador do gpSP) | Idem | Não depende do código dos decomps (risco legal menor no código). Os formatos podem ser estudados livremente. |

### Recomendação

**Arquitetura A**, com estas condições:
1. Pedir **autorização formal** ao atasro2 (pwaa1/pwaa2) e ao Missingmew (phoenixtools) antes de distribuir qualquer coisa. Para desenvolvimento e uso privado, podemos avançar.
2. Escrever a HAL de forma **genérica para o "motor GBA da Capcom"**, para que sirva ao GS1 e ao GS2 sem reescrita.
3. **GS3 fica em aberto.** A decisão (decompilar o GS3 ou fazer uma reimplementação dirigida) sai de uma investigação própria depois do GS1. Não tenho evidência suficiente para decidir agora.
4. Decidir se o PPU será **escrito do zero** (licença livre, mais trabalho, ~1,5–2,5 mil linhas para os modos que o jogo usa) ou **derivado do gpSP** (GPL-2, mais rápido). Recomendo escrever do zero, limitado ao que o jogo usa, tendo o gpSP só como referência de comportamento. Isso mantém a licença do projeto em aberto.

**Por que não B:** a evidência mais forte é que **a lógica de investigação de cada episódio está compilada em C**, não nos scripts. Um motor próprio exigiria reproduzir à mão ~26 mil linhas de comportamento já decompiladas e verificadas por build matching. Isso é mais trabalho com menos fidelidade, contra a prioridade declarada do projeto.

---

## 10. Riscos técnicos

| # | Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|---|
| R1 | Decomps e ferramentas **sem licença** impedem a distribuição | Alta | **Alto** | Contato formal com os autores. Em caso de recusa: distribuir só a HAL e as ferramentas próprias + um patch aplicado sobre o decomp clonado pelo usuário, ou partir para B. |
| R2 | Tradução de fãs PT-BR indisponível (sem permissão) | Média | Alto (prazo) | Contatar a Jacutem Sabão. Plano B: tradução própria a partir do JP, com glossário e revisão. |
| R3 | Layout do save difere [COMPROVADO] | Certa | Médio | Serialização campo a campo + teste de ida e volta |
| R4 | Truncamento ponteiro↔inteiro em 64 bits (20 pontos) [COMPROVADO] | Certa | Alto se ignorado (crash) | Corrigir com `uintptr_t` ou compilar armhf. `-Werror` nesses avisos. |
| R5 | Efeitos por linha (HBlank, `HBlankIntr`), rolagem em faixas, blend | Alta | Médio | PPU por linha que chama o callback de HBlank. Testes com quadros dourados do mGBA. |
| R6 | Temporização: o GBA roda a ~59,73 Hz e a tela a 60 Hz; o áudio m4a é sincronizado por VBlank | Média | Médio | Relógio do jogo desacoplado do vsync. Buffer de áudio dimensionado. Medição no aparelho. |
| R7 | Variação de firmware e painel nos clones R36H | Alta | Médio | `probe_device.sh`, SDL2/KMSDRM genérico, empacotamento estilo PortMaster, testes em mais de um firmware |
| R8 | Comportamentos indefinidos de que o original depende (ex.: `Command39` corrompe o buffer de som; cópia excessiva em close-ups) [LIDO nas notas do decomp] | Média | Baixo-médio | Reproduzir fielmente na RAM simulada. Correção atrás de flag. |
| R9 | Gráficos com texto (provas, menus, placas) exigem edição de imagem para PT-BR | Certa | Médio (esforço) | Pipeline de imagem separado. Inventário completo de gráficos com texto. |
| R10 | Diferenças estruturais DS↔GBA no alinhamento de uma tradução vinda do DS | Alta | Médio | Ferramentas de alinhamento (Acer-2006, MIT) + revisão humana por seção |
| R11 | GS3 sem decompilação | Certa | Alto (para a trilogia) | Investigação dedicada depois do GS1 |
| R12 | O padding de structs do agbcc difere do GCC (armhf deu 0x2950 vs 0x29D0) [COMPROVADO] | Certa | Baixo (só afeta o save, se serializado) | Coberto pela mitigação de R3 |

---

## 11. Plano de testes

1. **Equivalência de dados:** os blobs extraídos da ROM do usuário são comparados byte a byte com os embutidos pelo build matching. Também há round-trip dos scripts (já 18/18).
2. **Unitários da HAL:**
   - LZ77 comparado com a saída de referência;
   - PPU por modo (tiles 4/8bpp, flip, prioridades, sprites, blend, janelas) com imagens de teste sintéticas;
   - mixer m4a (RMS e espectro comparados com gravação do mGBA, com tolerância definida).
3. **Quadros dourados:** com a mesma ROM e a mesma sequência de entradas, comparar o hash ou o PSNR de quadros-chave entre o port e o mGBA headless.
4. **Replay determinístico:** as entradas gravadas por quadro e a semente de `Random()` fixa permitem reproduzir uma partida inteira. O teste verifica o estado do jogo (flags, seção de script, Court Record) em checkpoints.
5. **Save:** salvar → carregar → comparar o estado. Opcionalmente, importar um save do mGBA.
6. **Tradução (lint):** marcadores preservados, glifos existentes, largura de linha ≤ caixa, nenhuma fala sem tradução, glossário respeitado.
7. **Cobertura de jogo:** checklist por episódio cobrindo todas as rotas de investigação, todos os interrogatórios, apresentações erradas (penalidades) e game over. A tradução **só é considerada completa** depois disso.
8. **No aparelho:** tempo de quadro (p99), uso de CPU e RAM, falhas de áudio, latência de entrada, saída e retorno ao menu, retomada após suspender.
9. **CI:** build x86-64 + aarch64 (+ armhf), testes unitários e testes sob qemu-user. Nenhum teste que dependa da ROM roda em CI pública.

---

## 12. Plano de desenvolvimento por etapas

As estimativas são de **complexidade relativa**, não de prazo: P = pequeno, M = médio, G = grande, GG = muito grande.

| Etapa | Conteúdo | Complexidade | Critério objetivo de conclusão |
|---|---|---|---|
| **E0** | Investigação (este documento) | — | ✅ Relatório + experimentos reproduzíveis |
| **E1** | Infraestrutura: verificador de ROM (SHA-1), extrator por manifesto gerado do `.map`, estrutura do repositório, CI cross aarch64/armhf, sondagem do aparelho | M | Extrator gera 100% dos blobs idênticos aos do build matching. Relatório da sondagem recebido e documentado. |
| **E2** | HAL mínima: memória simulada, DMA, BIOS, VBlank/HBlank, entrada, SRAM em arquivo | M | O jogo compila e linka para x86-64 e aarch64 sem `-Wint-to-pointer-cast` |
| **E3** | PPU por software + saída SDL2 | G | Logo da Capcom e tela de título idênticas ao mGBA (quadros dourados) em x86-64 e sob qemu-aarch64 |
| **E4** | Áudio m4a nativo | G | Música do título e 3 efeitos dentro da tolerância contra o mGBA. Sem falhas de áudio em 10 min. |
| **E5** | **Marco 1 (protótipo)**: trecho do Episódio 1 no R36H | M | Os 7 itens do marco (abaixo) verificados no aparelho e gravados em vídeo |
| **E6** | Pipeline de texto: extração → arquivos editáveis → pacote; VWF; fonte PT-BR; linter | G | Round-trip sem perdas. Uma seção completa traduzida e exibida sem estouro. |
| **E7** | Save serializado, menus, opções de escala, empacotamento | M | Teste de save aprovado. Instalação limpa no firmware alvo. |
| **E8** | Tradução e testes completos do jogo 1 | GG | Checklist de cobertura 100% para os 4 episódios. Replay determinístico de uma partida completa sem divergência. |
| **E9** | Desempenho no aparelho | P–M | p99 do tempo de quadro < 16,7 ms; RAM < (limite a definir após a sondagem) |
| **E10** | Jogo 2 (pwaa2) sobre a mesma HAL | G | Os mesmos critérios de E3–E8 |
| **E11** | Investigação do jogo 3 | ? | Relatório próprio |

### Marco 1 — observação crítica

O pedido é "um pequeno trecho" com cenário, personagem, animação, caixa de diálogo, texto PT-BR, áudio e controles. Na Arquitetura A o "trecho" **não é uma demo separada**. É o motor real iniciando e chegando a uma cena do Episódio 1, porque a lógica do jogo é monolítica. Isso é positivo: o protótipo já valida a arquitetura de verdade.

A proposta é:
- a cena de abertura do Episódio 1 (ou a primeira fala do tribunal), alcançada pelo fluxo normal ou pelo menu de debug;
- **uma seção de script** com texto em PT-BR, passando pelo pipeline real de tradução (versão mínima);
- VWF com acentos;
- música e efeitos m4a;
- botões físicos mapeados;
- tudo executado no R36H.

**Itens da seção 9 da sua solicitação, status:**

| # | Item | Status |
|---|---|---|
| 1 | Analisar repositórios | ✅ seção 3 |
| 2 | O que foi decompilado | ✅ seção 4 |
| 3 | Ferramentas de extração | ✅ seções 3, 5 e 6 |
| 4 | Formatos | ✅ seção 5 |
| 5 | Tradução PT-BR | ✅ seção 7 (licenças pendentes) |
| 6 | Dependências | ✅ seção 8 |
| 7 | Compatibilidade ARM Linux | ✅ comprovada em compilação e qemu; **no aparelho: PENDENTE** |
| 8 | Obstáculos | ✅ seção 10 |
| 9 | Comparação de arquiteturas | ✅ seção 9 |
| 10 | Plano por etapas | ✅ seção 12 |

---

## 13. Estrutura proposta do repositório

```
/docs                      relatórios, decisões (ADR), registro de problemas
/docs/hardware             relatórios de sondagem do aparelho
/research/experiments      experimentos reproduzíveis desta investigação
/research/refs             (ignorado) clones dos repositórios de referência
/tools/extract             verificador de ROM + extrator por manifesto
/tools/script              desmontador/montador de scripts e lint de tradução
/tools/font                gerador da fonte VWF PT-BR
/engine/gs1                lógica do jogo 1 (decomp + patches de portabilidade, ver R1)
/engine/gs2                (futuro)
/platform/agbhal           HAL comum: memória simulada, PPU, m4a, BIOS, DMA
/platform/linux-sdl2       backend SDL2 (vídeo, áudio, entrada, arquivos)
/assets                    (ignorado) recursos extraídos da ROM do usuário
/localization/pt-BR        textos editáveis, glossário, gráficos traduzidos
/tests                     unitários, quadros dourados, replays
/scripts                   sondagem, empacotamento, utilitários
/build                     (ignorado) saída de compilação
```

Nesta etapa criei apenas `docs/`, `research/experiments/`, `scripts/` e o `.gitignore`. O resto será criado quando houver conteúdo real, para evitar diretórios vazios.

---

## 14. Decisões que dependem de você

1. **Aprovar a Arquitetura A** (ou pedir mais evidência).
2. **Rodar `scripts/probe_device.sh` no R36H** e enviar a saída. Dizer também qual firmware usa e se o modelo é R36H padrão ou ProMax.
3. **Fornecer a ROM** (ou só confirmar o SHA-1 dela) quando chegarmos à E1. Nunca a enviaremos ao git.
4. **Licenças:** autoriza que eu redija as mensagens de pedido de autorização para atasro2, Missingmew e a equipe Jacutem Sabão? Quem envia é você.
5. **Localização:** nomes originais (Phoenix Wright) ou localizados (estilo "Fênix Veríssimo")?
6. **Escala de tela padrão:** 2× nítida com bordas ou 8/3 tela cheia?
7. **PPU:** escrever do zero (licença livre) ou derivar do gpSP (GPL-2)?

---

## 15. Reprodutibilidade

| Experimento | Script | Resultado obtido |
|---|---|---|
| E01 — build matching do pwaa1 | `research/experiments/01_build_pwaa1_matching.sh` | `pwaa1.gba: OK` (ROM gerada apagada em seguida) |
| E02 — round-trip dos scripts | `research/experiments/02_script_roundtrip.sh` | `ok=18 falhas=0` |
| E03 — compilação com GCC moderno | `research/experiments/03_host_compile.sh` (`CC=aarch64-linux-gnu-gcc` para ARM) | 21 erros em 3 arquivos; 20 avisos de ponteiro↔inteiro (x86-64 e aarch64) |
| E04 — layout do save | `research/experiments/04_save_layout.sh` | aarch64 0x2B20, armhf 0x2950, GBA 0x29D0 |

Ambiente: Ubuntu 24.04, GCC 13.3, cross-compiladores Ubuntu, qemu-user.

## Fontes externas

- [handhelds.wiki — R36H](https://handhelds.wiki/R36H), [R36H ProMax](https://handhelds.wiki/R36H_ProMax) (via resultado de busca; acesso direto bloqueado neste ambiente)
- [Notebookcheck — R36H](https://www.notebookcheck.net/R36H-New-budget-gaming-handheld-with-dual-memory-card-slots.955033.0.html)
- [retrohandhelds.gg — R36H ProMax review](https://retrohandhelds.gg/game-console-r36h-promax-review/)
- [heldgames.com — R36S vs R36H vs R36 Ultra](https://heldgames.com/comparisons/r36s-vs-r36h-vs-r36-ultra)
- [Tecnoblog — "Tradução de fã para fã: os casos e acasos dos Advogados de Primeira"](https://tecnoblog.net/especiais/traducao-de-fa-para-fa-os-casos-e-acasos-dos-advogados-de-primeira/)
- [Folha Vitória — review da Trilogy (errata sobre PT-BR)](https://www.folhavitoria.com.br/games/review-apollo-justice-ace-attorney-trilogy-chega-sem-objecoes/)
- [PortsMaster/PortMaster-New README](https://github.com/PortsMaster/PortMaster-New/blob/main/README.md): estrutura `port.json`, script `.sh`, `arch: ["aarch64","armhf"]`
- Repositórios GitHub citados na seção 3
