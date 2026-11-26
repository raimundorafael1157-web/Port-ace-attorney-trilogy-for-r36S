#!/bin/sh
# Sondagem do ambiente do portátil (R36H/R36S e similares).
# Uso no aparelho (via SSH ou pelo menu Ports):  sh probe_device.sh > probe_$(date +%Y%m%d).txt 2>&1
# Apenas LÊ informações do sistema; não instala nem altera nada.
# Envie o arquivo gerado para análise (docs/hardware/).

section() { printf '\n===== %s =====\n' "$1"; }
run() { printf '$ %s\n' "$*"; sh -c "$*" 2>&1 | head -n "${LIMIT:-60}"; }

section "Sistema / firmware"
run 'uname -a'
run 'cat /etc/os-release'
run 'ls /etc/*release* /etc/*version* 2>/dev/null; cat /etc/emulationstation/*version* /usr/share/plymouth/themes/text.plymouth 2>/dev/null | head -5'
run 'cat /proc/device-tree/model; echo; cat /proc/device-tree/compatible | tr "\0" " "; echo'
run 'ls /boot 2>/dev/null; ls /boot/*.dtb /flash/*.dtb 2>/dev/null'

section "CPU / memória"
run 'cat /proc/cpuinfo'
run 'nproc; cat /sys/devices/system/cpu/cpu0/cpufreq/scaling_available_frequencies /sys/devices/system/cpu/cpu0/cpufreq/scaling_governor /sys/devices/system/cpu/cpu0/cpufreq/cpuinfo_max_freq 2>/dev/null'
run 'free -m; cat /proc/meminfo | head -5'
run 'df -h'

section "Arquitetura do userland (aarch64 vs armhf)"
run 'file /bin/sh /bin/busybox /usr/bin/env 2>/dev/null || ls -l /bin/sh'
run 'ldd --version 2>&1 | head -1'
run 'ls -d /lib/ld-linux* /lib/ld-linux-armhf* /lib/aarch64-linux-gnu /lib/arm-linux-gnueabihf /usr/lib/aarch64-linux-gnu /usr/lib/arm-linux-gnueabihf /usr/lib32 2>/dev/null'

section "Bibliotecas gráficas / SDL"
LIMIT=120 run 'ls /usr/lib/*/libSDL2* /usr/lib/libSDL2* /usr/lib32/libSDL2* 2>/dev/null'
run 'ls /usr/lib/*/libmali* /usr/lib/libmali* /usr/lib/*/libEGL* /usr/lib/*/libGLESv2* /usr/lib/libEGL* /usr/lib/libGLESv2* 2>/dev/null'
run 'ls /usr/lib/*/libdrm* /usr/lib/libdrm* /usr/lib/*/libgbm* /usr/lib/libgbm* 2>/dev/null'
run 'ls /usr/lib/*/libasound* /usr/lib/libasound* /usr/lib/*/libpulse* /usr/lib/libpulse* 2>/dev/null'
run 'sdl2-config --version 2>/dev/null; strings $(ls /usr/lib/*/libSDL2-2.0.so.0 /usr/lib/libSDL2-2.0.so.0 2>/dev/null | head -1) 2>/dev/null | grep -m3 -i "kmsdrm\|SDL_VIDEODRIVER"'

section "Tela"
run 'cat /sys/class/graphics/fb0/virtual_size /sys/class/graphics/fb0/bits_per_pixel /sys/class/graphics/fb0/modes 2>/dev/null'
run 'ls /sys/class/drm/; for c in /sys/class/drm/card*-*; do echo "$c: $(cat $c/status 2>/dev/null) $(cat $c/modes 2>/dev/null | tr "\n" " ")"; done'
run 'ls /dev/dri /dev/fb* 2>/dev/null'

section "Entrada (botões / analógicos)"
LIMIT=200 run 'cat /proc/bus/input/devices'
run 'ls -l /dev/input/ /dev/input/by-id 2>/dev/null'

section "Áudio"
run 'cat /proc/asound/cards; aplay -l 2>/dev/null'
run 'amixer scontrols 2>/dev/null'

section "PortMaster / ambiente de ports"
run 'ls -d /roms/ports /roms2/ports /storage/roms/ports /opt/system/Tools/PortMaster /roms/ports/PortMaster 2>/dev/null'
run 'ls /roms/ports/PortMaster /roms2/ports/PortMaster /storage/roms/ports/PortMaster 2>/dev/null | head -30'
run 'cat /roms/ports/PortMaster/control.txt /storage/roms/ports/PortMaster/control.txt 2>/dev/null | head -60'
run 'which gptokeyb gptokeyb2 2>/dev/null; ls /opt/inttools 2>/dev/null'

section "Fim"
date
