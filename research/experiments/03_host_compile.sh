#!/usr/bin/env bash
# E03: mede quanto do código C do pwaa1 compila com GCC moderno (sem agbcc),
# e quantos avisos de truncamento ponteiro<->inteiro aparecem em 64 bits.
source "$(dirname "$0")/common.sh"
P=$(clone atasro2/pwaa1); R=$(clone atasro2/raylibpwaa1)
S="$OUT/shim"; mkdir -p "$S"; cp -r "$R/include/gba" "$S/"   # cabeçalhos gba/*.h do SDK pret
CC="${CC:-gcc}"; err=0; warn=0
for f in "$P"/src/*.c; do
  e=$($CC -fsyntax-only -w -iquote "$P/include" -I "$S" -DREVISION=0 "$f" 2>&1 | grep -c "error:" || true)
  w=$($CC -fsyntax-only -Wint-to-pointer-cast -Wpointer-to-int-cast -iquote "$P/include" -I "$S" -DREVISION=0 "$f" 2>&1 | grep -c "Wint-to-pointer-cast\|Wpointer-to-int-cast" || true)
  [ "$e" -gt 0 ] && echo "  $e erro(s): $(basename "$f")"
  err=$((err+e)); warn=$((warn+w))
done
echo "$CC: erros=$err avisos_ponteiro_inteiro=$warn"
