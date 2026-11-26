# Registro de problemas e soluções

Formato: ID · data · descrição · evidência · status · solução adotada.

| ID | Data | Problema | Evidência | Status | Solução |
|---|---|---|---|---|---|
| P-001 | 2026-11-26 | Layout de `struct SaveData` difere do GBA ao compilar nativamente (aarch64 0x2B20, armhf 0x2950, GBA 0x29D0) | `research/experiments/04_save_layout.sh` | Aberto | Proposta: serialização campo a campo (E7) |
| P-002 | 2026-11-26 | 20 avisos de truncamento ponteiro↔inteiro em 64 bits | `research/experiments/03_host_compile.sh` | Aberto | Proposta: `uintptr_t` ou build armhf (E2) |
| P-003 | 2026-11-26 | 21 erros de sintaxe com GCC moderno (`;` após macros, `INCBIN`) em 3 arquivos | idem | Aberto | Ajustes triviais + substituto de `INCBIN` (E2) |
| P-004 | 2026-11-26 | pwaa1/pwaa2/phoenixtools/raylibpwaa1 sem licença | Ausência de arquivo LICENSE | Aberto | Pedir autorização aos autores (decisão do responsável) |
| P-005 | 2026-11-26 | handhelds.wiki e portmaster.games inacessíveis neste ambiente de desenvolvimento | Falha de DNS pelo proxy | Contornado | Dados do hardware a obter com `scripts/probe_device.sh` no aparelho |
| P-006 | 2026-11-26 | `script-dis`/`script-as` falham no round-trip de `std_scripts` sem a flag `-s` | E02 | Resolvido | Usar `-g 5 -j -s` para `std_scripts`, `-g 5 -j` para os cenários |
