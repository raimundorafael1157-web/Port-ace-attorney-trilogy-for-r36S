#!/usr/bin/env bash
# Configuração comum dos experimentos. Os repositórios de referência são clonados
# fora do controle de versão (em research/refs/, ignorado pelo git).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REFS="${REFS:-$ROOT/research/refs}"
OUT="${OUT:-$ROOT/research/out}"
mkdir -p "$REFS" "$OUT"

# Commits analisados no relatório (fixados para reprodutibilidade)
declare -A PINS=(
  [atasro2/pwaa1]=744219a
  [atasro2/pwaa2]=91cd5f6
  [atasro2/raylibpwaa1]=e52cbcc
  [Missingmew/phoenixtools]=000f4ad
  [Acer-2006/Gyakuten-Saiban_1_GBA-English-translation]=10c68ca
)

clone() { # clone owner/repo
  local r="$1" d="$REFS/${1#*/}"
  [ -d "$d" ] || git clone -q "https://github.com/$r.git" "$d"
  [ -n "${PINS[$r]:-}" ] && git -C "$d" checkout -q "${PINS[$r]}" || true
  echo "$d"
}
