#!/usr/bin/env bash
# E01: compila o decomp pwaa1 com agbcc e verifica se o SHA-1 bate com a ROM original.
# Requisitos: binutils-arm-none-eabi, gcc, make, libpng-dev.
# Resultado esperado: "pwaa1.gba: OK". A ROM gerada é apagada no final (não redistribuir).
source "$(dirname "$0")/common.sh"
P=$(clone atasro2/pwaa1)
[ -d "$REFS/agbcc" ] || git clone -q https://github.com/luckytyphlosion/agbcc -b new_layout_with_libs "$REFS/agbcc"
( cd "$REFS/agbcc" && make -j"$(nproc)" >/dev/null && make install prefix="$P" >/dev/null && make install-sdk prefix="$P" >/dev/null )
( cd "$P" && make tools -j"$(nproc)" >/dev/null && make compare -j"$(nproc)" 2>&1 | tail -1 )
cp "$P/pwaa1.map" "$OUT/pwaa1.map"   # mapa de símbolos/offsets: base do manifesto de extração
rm -f "$P/pwaa1.gba" "$P/pwaa1.elf"
