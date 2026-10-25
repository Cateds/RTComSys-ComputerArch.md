#!/usr/bin/env bash
# Compile and upload one sketch, with the port-busy check that arduino-cli
# does not do for you.
#
#   scripts/arduino_flash.sh <sketch-dir> [port]
#   FQBN=arduino:avr:uno scripts/arduino_flash.sh <sketch-dir>
#
# Without a port, the first board whose FQBN matches is used.
set -euo pipefail

usage() {
  echo "usage: $(basename "$0") <sketch-dir> [port]" >&2
  echo "       FQBN=arduino:avr:uno $(basename "$0") <sketch-dir>" >&2
  exit 2
}

[ $# -ge 1 ] || usage
sketch=${1%/}
fqbn=${FQBN:-arduino:megaavr:nona4809}

if [ ! -f "$sketch/$(basename "$sketch").ino" ]; then
  echo "no $(basename "$sketch").ino in $sketch: the folder name must match the sketch name" >&2
  exit 1
fi

if [ $# -ge 2 ]; then
  port=$2
else
  port=$(arduino-cli board list | awk -v fqbn="$fqbn" '$0 ~ fqbn {print $1; exit}')
  if [ -z "$port" ]; then
    echo "no board with FQBN $fqbn is plugged in; pass the port explicitly" >&2
    arduino-cli board list >&2
    exit 1
  fi
fi

# arduino-cli opens the /dev/cu. node; a terminal holds the /dev/tty. node.
tty_node=${port/\/dev\/cu./\/dev\/tty.}
pid=$(lsof -t "$tty_node" 2>/dev/null || true)
if [ -n "$pid" ]; then
  echo "$tty_node is held by pid $pid ($(ps -o comm= -p "$pid" | tail -1))" >&2
  echo "close that program or kill $pid, then retry" >&2
  exit 1
fi

echo "compiling $sketch for $fqbn"
arduino-cli compile --fqbn "$fqbn" "$sketch"

echo "uploading to $port"
arduino-cli upload -p "$port" --fqbn "$fqbn" "$sketch"
