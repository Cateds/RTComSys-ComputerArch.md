#!/usr/bin/env bash
# Run a command script through the STM32CubeMX headless console.
#
# The macOS path is the tested one. Linux uses the same script with a different
# install root; native Windows needs Git Bash/WSL or a direct java -jar call.
#
# CubeMX is not a flag-style CLI: it is a console (prompt "MX>") that reads
# commands from stdin.  This wrapper locates the installation, feeds it the
# commands and fails loudly when CubeMX reports an error.
#
#   cubemx_console.sh -c "config load /path/proj.ioc" -c "project generate"
#   cubemx_console.sh --script commands.txt
#
# Every command prints "<elapsed_ms> OK" on success or "<elapsed_ms> KO" plus a
# stack trace on failure; this script turns those KO lines into a non-zero exit
# status.
set -euo pipefail

usage() {
  cat <<'EOF'
usage: cubemx_console.sh (-c COMMAND | --script FILE) [--log FILE] [--keep-going]

  -c COMMAND      a console command; repeat for several
  --script FILE   a file with one command per line
  --log FILE      also write the full CubeMX output here (default: <script>.log)
  --keep-going    do not stop at the first failing command
EOF
}

COMMANDS=()
SCRIPT_FILE=""
LOG_FILE=""
KEEP_GOING=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    -c) COMMANDS+=("$2"); shift 2 ;;
    --script) SCRIPT_FILE="$2"; shift 2 ;;
    --log) LOG_FILE="$2"; shift 2 ;;
    --keep-going) KEEP_GOING=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "unknown argument: $1" >&2; usage; exit 2 ;;
  esac
done

if [[ -z "$SCRIPT_FILE" && ${#COMMANDS[@]} -eq 0 ]]; then
  usage
  exit 2
fi

# ---------------------------------------------------------------- locate CubeMX
find_root() {
  local candidates=(
    "${CUBEMX_HOME:-}"
    "/Applications/STMicroelectronics/STM32CubeMX.app/Contents/Resources"
    "/opt/ST/STM32CubeMX"
    "$HOME/STM32CubeMX"
  )
  for c in "${candidates[@]}"; do
    [[ -n "$c" && -d "$c" ]] || continue
    if [[ -f "$c/STM32CubeMX" || -d "$c/STM32CubeMX" ]]; then
      echo "$c"
      return 0
    fi
  done
  return 1
}

ROOT="$(find_root)" || {
  echo "STM32CubeMX not found. Set CUBEMX_HOME to the install directory." >&2
  exit 1
}

# The macOS app launcher is broken (it looks for the jar in Contents/MacOS
# while the jar lives in Contents/Resources), so call the bundled JRE and the
# jar directly instead of the wrapper script.
pick_java() {
  for j in "$ROOT/jre/Contents/Home/bin/java" "$ROOT/jre/bin/java"; do
    [[ -x "$j" ]] && { echo "$j"; return 0; }
  done
  command -v java 2>/dev/null && return 0
  return 1
}

if [[ -d "$ROOT/STM32CubeMX" ]]; then
  # Linux layout: ROOT/STM32CubeMX is a launcher script that finds its own JRE.
  RUN=("$ROOT/STM32CubeMX")
else
  JAVA="$(pick_java)" || { echo "no Java runtime found near $ROOT" >&2; exit 1; }
  RUN=("$JAVA" -jar "$ROOT/STM32CubeMX")
fi

# ---------------------------------------------------------------- build input
INPUT="$(mktemp)"
trap 'rm -f "$INPUT"' EXIT

if [[ -n "$SCRIPT_FILE" ]]; then
  cat "$SCRIPT_FILE" >> "$INPUT"
else
  printf '%s\n' "${COMMANDS[@]}" >> "$INPUT"
fi
echo "exit" >> "$INPUT"

[[ -n "$LOG_FILE" ]] || LOG_FILE="${SCRIPT_FILE:-commands}.log"

# ---------------------------------------------------------------- run
set +e
"${RUN[@]}" -q < "$INPUT" 2>&1 | tee "$LOG_FILE"
status=${PIPESTATUS[0]}
set -e

# CubeMX reports a failed command as "<n> KO"; surface them.
if grep -n " KO" "$LOG_FILE" >/dev/null 2>&1; then
  echo "--- CubeMX reported failures ---" >&2
  grep -n -B2 " KO" "$LOG_FILE" >&2
  if [[ $KEEP_GOING -eq 0 ]]; then
    exit 1
  fi
  exit 1
fi

exit $status
