#!/usr/bin/env bash
# E02: desmonta e remonta todos os scripts .phscr do GS1 com phoenixtools
# e compara byte a byte com os originais. Esperado: 18/18 idênticos.
source "$(dirname "$0")/common.sh"
P=$(clone atasro2/pwaa1); T=$(clone Missingmew/phoenixtools)
make -C "$T/scripting" >/dev/null 2>&1
W="$OUT/roundtrip"; mkdir -p "$W"; ok=0; fail=0
for f in "$P"/script/*.phscr; do
  b=$(basename "$f" .phscr); flags="-g 5 -j"; [ "$b" = std_scripts ] && flags="$flags -s"
  "$T/scripting/script-dis" -i "$f" $flags -o "$W/$b.txt" >/dev/null 2>&1
  "$T/scripting/script-as"  -i "$W/$b.txt" $flags -o "$W/$b.bin" >/dev/null 2>&1
  if cmp -s "$f" "$W/$b.bin"; then ok=$((ok+1)); else fail=$((fail+1)); echo "DIFERENTE: $b"; fi
done
echo "roundtrip: ok=$ok falhas=$fail"
