---
name: stm32cubemx-headless
description: Drive STM32CubeMX without the GUI — load and patch .ioc project files, assign pins and peripheral modes from the command line, regenerate the project and build it. Use whenever the user mentions STM32CubeMX, CubeMX, a .ioc file, "CubeMX CLI", headless or scripted CubeMX, regenerating a CubeMX project, or wants to add/change a peripheral, pin assignment, clock, timer or PWM configuration inside a CubeMX-managed STM32 project. Also use when the CubeMX launcher fails on macOS ("Unable to access jarfile STM32CubeMX") or when CubeMX pops up a dialog saying an argument "doesn't exist". Targets classic CubeMX 6.x `.ioc` projects; CubeMX2 `.ioc2` uses a different CLI.
---

# STM32CubeMX, headless

CubeMX owns the generated half of an STM32 project: the `.ioc` is the source of
truth, and the HAL init code, the MSP GPIO setup, the linker script and the
CMake files are all derived from it. Editing `main.c` by hand fights that model
— the next regeneration silently wipes it.

The good news: CubeMX has a scriptable interface, and it is reliable once you
know it is a **console** and not a flag-style CLI. This skill is the recipe.

> **Platform.** The paths and shell snippets here are macOS. Linux and Windows
> run the same console with the same commands; only the launcher differs
> (`./STM32CubeMX` and `jre/bin/java` on Linux, `STM32CubeMX.exe` and
> `jre\bin\java` on Windows). Translate the shell syntax; `cubemx_console.sh`
> is POSIX, so native Windows needs Git Bash/WSL or a direct `java -jar` call.

## The two traps

1. **The macOS `.app` launcher is broken.** `…/STM32CubeMX.app/Contents/MacOS/STM32CubeMX`
   looks for the jar next to itself in `Contents/MacOS/`, but the jar lives in
   `Contents/Resources/`, so it dies with `Unable to access jarfile STM32CubeMX`.
   Call the bundled JRE and the jar yourself:

   ```bash
   CUBEMX=/Applications/STMicroelectronics/STM32CubeMX.app/Contents/Resources
   "$CUBEMX/jre/Contents/Home/bin/java" -jar "$CUBEMX/STM32CubeMX" -q
   ```

   `scripts/cubemx_console.sh` does this for you and also fails the build when
   CubeMX reports an error.

2. **There is no `--help`.** Any argument CubeMX does not recognise is treated
   as "a project file to open", so `--help` opens a GUI dialog reading
   `--help doesn't exist` and the run hangs on a modal window. The real help is
   the console command `help`, which prints ~60 commands. In interactive mode
   (`-i`) the prompt is `MX>`; script and quiet modes print no prompt.

   If a GUI dialog appears during a scripted run, kill it with
   `pkill -f STM32CubeMX` and fix the command.

## What the console is

It is the officially documented automation interface (UM1718 §3.3.2), not a
debugger. Set `JAVA="$CUBEMX/jre/Contents/Home/bin/java"` and
`JAR="$CUBEMX/STM32CubeMX"`; then:

| Mode | Invocation | Prompt |
|---|---|---|
| Interactive | `"$JAVA" -jar "$JAR" -i` | `MX>` |
| Script | `"$JAVA" -jar "$JAR" -s <file>` | none |
| Quiet script | `"$JAVA" -jar "$JAR" -q <file>` | none |

The documented command set (UM1718 Table 1) covers load/save, project settings,
generation and pack management. The pin/mode commands this skill relies on are
exposed by the same console but are **not** in that table, so treat them as
stable-in-practice rather than guaranteed. The console also carries an internal
ST test harness (`xts`, `xtest`, `xbuild`, `popupwrapper`, …); ignore it.

`references/command-line-modes.md` has the full documented surface and the
argument-parsing details.

## The working recipe

Commands are read from **stdin** (or from a script file with `-s`/`-q`), so a
run is a here-doc, a pipe, or a file:

```bash
printf '%s\n' \
  "config load /abs/path/MyProject.ioc" \
  "set pin PB8 I2C1_SCL" \
  "set pin PB9 I2C1_SDA" \
  "set mode I2C1 I2C" \
  "project path /abs/path/parent" \
  "project name MyProject" \
  "project generate" \
  "exit" \
| "$CUBEMX/jre/Contents/Home/bin/java" -jar "$CUBEMX/STM32CubeMX" -q
```

If the `.ioc` lives in the project root (the normal CubeMX layout),
`config load` + `project generate` already writes there; the `project path` /
`project name` lines are only for relocating an already-loaded project. For a
new project, use the `config saveas` recipe below instead.

The same commands can live in a file, one per line, ending with `exit`:

```bash
"$CUBEMX/jre/Contents/Home/bin/java" -jar "$CUBEMX/STM32CubeMX" -q commands.txt
```

`-q` consumes the next argument as a script file, so `-q MyProject.ioc` treats
the `.ioc` as a script. Put the `.ioc` before `-q` (it is loaded at startup) or
load it with `config load` inside the script.

What each step does:

| Command | Effect |
|---|---|
| `config load <file.ioc>` | load the project into the model (this is the working way in; `import openioc` crashes) |
| `set pin <pin> <signal>` | assign a signal to a pin, e.g. `set pin PB8 I2C1_SCL` |
| `set mode <Periph> <Mode>` | set the peripheral mode, e.g. `set mode I2C1 I2C`. Quote a mode name that contains spaces: `set mode SPI1 "Full-Duplex Master"`, `set mode TIM4 "PWM Generation CH2"`. |
| `get modes <periph>` | list the available modes (`I2C1: I2C, SMBus-Alert-mode, …`) |
| `get signal <pin>` | read back the current signal on a pin |
| `project path <dir>` / `project name <name>` | project location/name for an **already loaded** project. For a new project use `config saveas` before `project generate` (see below); `loadboard` + `project name` can nest an `Untitled/` folder in 6.17. |
| `project generate` | generate code, honouring the `.ioc` project settings (layout, toolchain) |
| `config save` | write the current model back to the `.ioc` |
| `config saveas <file>` | write the model to a new `.ioc`; for a new project this anchors the generated project directory |

Each command prints `<elapsed_ms> OK` or `<elapsed_ms> KO`. The number is the
command's wall-clock time in milliseconds, not a command counter. `KO` is
followed by a stack trace and is the only reliable failure signal; the REPL
keeps reading after it.

Verified end to end: loading an F103 project, adding I2C1 on PB8/PB9 and
generating produced the normal Basic layout (`Core/`, `Drivers/`, `cmake/`,
`CMakeLists.txt`) with `hi2c1`, `MX_I2C1_Init()` and the open-drain MSP setup
for SCL/SDA.

## Creating a project from zero

`loadboard` opens a board as a new project, but it starts as `Untitled` in the
current directory. The verified way to put the new project at a chosen path is
to save the `.ioc` **before** generating: `config saveas` anchors the project
directory, then `project generate` writes the CMake tree there. Do **not** use
`project path` / `project name` for this; in 6.17 they can nest an extra
`Untitled/` folder or generate a sibling.

```bash
TARGET=/abs/path/NewProject          # no spaces; create it first
mkdir -p "$TARGET"

scripts/cubemx_console.sh \
  -c "loadboard NUCLEO-F103RB nomode" \
  -c "config saveas $TARGET/NewProject.ioc" \
  -c "project toolchain CMake" \
  -c "project compiler GCC" \
  -c "project generate"
```

Add `set pin` / `set mode` commands between `config saveas` and
`project generate`. `nomode` loads the board without enabling peripherals, so
the pin set is clean. No `.ioc` is copied: `config saveas` writes the new
project file from the board model.

The result is a full CMake project in `$TARGET/`: `NewProject.ioc`,
`CMakeLists.txt`, `CMakePresets.json`, `Core/`, `Drivers/`, `cmake/`.
Verified on CubeMX 6.17: `cmake --preset Debug` and
`cmake --build build/Debug` produce `build/Debug/NewProject.elf` (4,836 B text
for the bare board).

To build, flash, or debug the generated project, see the
`stm32-cmake-openocd` skill.

## Editing the `.ioc` directly

The console covers pins and modes; for anything else (clock tree details,
NVIC priorities, user constants, toolchain paths) the `.ioc` is a plain text
`key=value` file you can patch. Two rules keep it valid:

- **Keys are sorted in ASCII order**, with an optional comment header first.
  CubeMX re-writes the file in this order whenever it saves, so keeping the
  order means your patch and the GUI agree.
- **`Mcu.IPnb` and `Mcu.PinsNb` must count the listed IPs and pins.** Adding an
  IP without bumping the counter leaves CubeMX with a half-known project.

`scripts/ioc_patch.py` applies changes and re-canonicalises in one step:

```bash
scripts/ioc_patch.py MyProject.ioc --set Mcu.IP4=I2C1 \
    --set I2C1.ClockSpeed=100000
scripts/ioc_patch.py MyProject.ioc --check     # order + counter consistency
scripts/ioc_patch.py MyProject.ioc --list SPI1 # inspect what CubeMX stored
```

The script renumbers `Mcu.IPNb` and `Mcu.PinsNb` automatically after `--set`,
so do not bump them by hand. `references/ioc-format.md` has the file layout and
a worked example.

## Verify instead of assuming

A silent half-applied change is the main risk of this workflow, so check the
result rather than trusting the exit code:

- The generated `main.c` contains the handle and init function you expect
  (`hi2c1` / `MX_I2C1_Init()`, `hspi1` / `MX_SPI1_Init()`, …).
- The MSP file contains the GPIO setup for the pins you assigned.
- The `.ioc` in the output directory lists the new IP and pins.
- It builds: `cmake --preset Debug && cmake --build build/Debug` (the `default`
  preset is hidden in CubeMX's CMake presets — use `Debug` or `Release`, and the
  build directory is `build/<preset>`).

`references/console-commands.md` lists the full command vocabulary, including
the ones that fail and why; `references/command-line-modes.md` covers the
documented `-i`/`-s`/`-q` surface and the argument-parsing traps.

## Things that bite

- `import openioc <file>` throws a `NullPointerException` (the MCU is not
  initialised at that point). Use `config load`.
- `generate code <path>` ignores the project settings and emits a default
  standalone layout (`Inc/` + `Src/`) with no CMake. Use `project generate`
  after `config load`.
- `project path` / `project name` behave as expected for an already loaded
  project, but not for a fresh `loadboard`: 6.17 can nest an `Untitled/<name>/`
  folder or pick a sibling path. For a new project, use
  `config saveas <target>/<name>.ioc` before `project generate` (see
  "Creating a project from zero").
- F1 has no I2C timing register: its `.ioc` stores `ClockSpeed` / `DutyCycle` /
  `AddressingMode`, not the `Timing` key that F0/F3/F4/L4 use.
- A pin can only carry one signal. Assigning a signal to a pin that already
  holds another one (for example the Nucleo green LED on PA5 when you enable
  `SPI1_SCK`) displaces the old one silently — the LED label disappears from
  the `.ioc`.
- CubeMX rewrites the `.ioc` when it saves. If the file on disk changed after
  you edited it, the GUI (or another CubeMX instance) won that race; re-read
  the file before patching.
- `-q` is not a separate headless engine. It still constructs the Swing
  `MainFrame`; on a display-less CI machine this usually needs `xvfb-run`.
  "Without UI" in the manual means "without user interaction".
- Project-level commands (`get modes`, `get signal`, …) fail with `KO` until a
  project is loaded. Run `config load` first.
- `config save` saves to the loaded file; `config saveas <file>` is the one
  that takes a new path. UM1718 Table 1 shows `config save <filename>`, but
  6.17 ignores the argument.
- `help` also lists ST-internal QA commands (`xts`, `xtest`, `xbuild`,
  `popupwrapper`, …). They are not a supported API; do not build on them.

## Scope

This skill targets classic CubeMX 6.x `.ioc` projects. STM32CubeMX2 (2026) uses
`.ioc2` and the separate `cube mx` CLI from STM32CubeCLI; its commands are a
different surface and are not covered here.

For building, flashing and debugging the generated project, see
`stm32-cmake-openocd`. For the Arduino slave that talks to the board, see
`arduino-nano-every`.
