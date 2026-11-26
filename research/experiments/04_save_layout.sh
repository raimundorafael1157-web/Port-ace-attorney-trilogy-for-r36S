#!/usr/bin/env bash
# E04: compila 04_save_layout.c para aarch64 e armhf e executa com qemu-user.
# Requisitos: gcc-aarch64-linux-gnu, gcc-arm-linux-gnueabihf, qemu-user.
source "$(dirname "$0")/common.sh"
P=$(clone atasro2/pwaa1); R=$(clone atasro2/raylibpwaa1)
S="$OUT/shim"; mkdir -p "$S"; cp -r "$R/include/gba" "$S/"
for t in aarch64-linux-gnu:qemu-aarch64 arm-linux-gnueabihf:qemu-arm; do
  tri=${t%%:*}; q=${t#*:}; echo "== $tri"
  "$tri-gcc" -w -iquote "$P/include" -I "$S" -DREVISION=0 "$(dirname "$0")/04_save_layout.c" -o "$OUT/layout.$tri"
  "$q" -L "/usr/$tri" "$OUT/layout.$tri"
done
