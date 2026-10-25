---
name: stm32-cmake-openocd
description: Build, flash, and debug a CubeMX-generated STM32 CMake project with arm-none-eabi-gcc and OpenOCD — verify or install the CLI toolchain, use the Debug/Release presets, produce the ELF, and program a NUCLEO-F103RB over ST-LINK. Use when the user mentions CMake, arm-none-eabi-gcc, OpenOCD, ST-LINK, flashing/programming/debugging an STM32F103 project, or an ELF from a CubeMX CMake project. For creating or editing the .ioc/project, use stm32cubemx-headless instead.
---

# STM32 CMake + OpenOCD

This is the build/flash half of the CubeMX CMake workflow. It assumes the
project already exists (`CMakeLists.txt`, `CMakePresets.json`,
`cmake/gcc-arm-none-eabi.cmake`). For project creation or `.ioc` edits, use
`stm32cubemx-headless`.

Target in this repo: NUCLEO-F103RB (STM32F103RB, Cortex-M3), on-board
ST-LINK/V2-1. The bundled OpenOCD config is
`assets/openocd-nucleo-f103rb.cfg`.

## Prerequisites

Project:

- Generated with CubeMX `TargetToolchain=CMake`, `CompilerLinker=GCC`.
- `CMakePresets.json` has `Debug` and `Release` presets; `default` is hidden.

Host:

- CMake >= 3.22 (the generated `CMakeLists.txt` requires 3.22).
- Ninja (the presets use the Ninja generator).
- Arm GNU Toolchain with `arm-none-eabi-gcc` in `PATH`.
- OpenOCD (`openocd`) and, for debugging, `arm-none-eabi-gdb`.
- ST-LINK/V2-1 on the Nucleo; no extra driver on macOS. On Linux the user
  needs USB/udev access (usually the `dialout` group).

Check before installing:

```sh
cmake --version
ninja --version
arm-none-eabi-gcc --version
openocd --version
```

## Installing the tools (ask first)

Do not install anything silently. If a tool is missing, show the user the
command and wait for confirmation.

macOS (Homebrew):

```sh
brew install cmake ninja arm-none-eabi-gcc arm-none-eabi-gdb open-ocd
```

The Homebrew formula is `open-ocd` (with the hyphen); the binary is `openocd`.

Linux: use the distro packages for CMake/Ninja/OpenOCD and the Arm GNU
Toolchain tarball (or `gcc-arm-none-eabi` + `libnewlib-arm-none-eabi` if the
distro package is complete). Windows: install the Arm GNU Toolchain, CMake,
Ninja and OpenOCD, and add their `bin` directories to `PATH`.

If the tools are already present and the project builds, do not reinstall.

## Build

From the project root:

```sh
cmake --preset Debug
cmake --build build/Debug
```

The build directory is `build/<preset>`; the ELF is
`build/Debug/<CMAKE_PROJECT_NAME>.elf`. Use `Release` for an optimized build:

```sh
cmake --preset Release
cmake --build build/Release
```

Check the image size:

```sh
arm-none-eabi-size build/Debug/<project>.elf
```

Do not pass `-DCMAKE_TOOLCHAIN_FILE` by hand; `CMakePresets.json` already points
at `cmake/gcc-arm-none-eabi.cmake`. The hidden `default` preset is not
selectable; use `Debug` or `Release`.

## Flash

The OpenOCD config is bundled; do not handwrite it again. It lives at
`assets/openocd-nucleo-f103rb.cfg` next to this skill:

```text
source [find interface/stlink.cfg]
source [find target/stm32f1x.cfg]
reset_config none
```

From the project root:

```sh
openocd -f /abs/path/to/.agents/skills/stm32-cmake-openocd/assets/openocd-nucleo-f103rb.cfg \
  -c "program build/Debug/<project>.elf verify reset exit"
```

`program ... verify reset exit` loads, verifies, resets and exits; no separate
`verify` run is needed. If OpenOCD is already running (for GDB), stop it first:
one process owns the ST-LINK.

After flashing, the ST-LINK virtual COM port is the USART2 console:
`/dev/cu.usbmodem*` on macOS. Use the project's baud rate (for Lab 2: Task 1
9600 Bd, Tasks 2–4 115200 Bd).

## Debug (optional)

Terminal 1:

```sh
openocd -f /abs/path/to/.agents/skills/stm32-cmake-openocd/assets/openocd-nucleo-f103rb.cfg
```

Terminal 2:

```sh
arm-none-eabi-gdb build/Debug/<project>.elf
(gdb) target extended-remote :3333
(gdb) monitor reset halt
(gdb) load
(gdb) continue
```

`monitor reset halt` stops the core before `load`; `continue` runs the firmware.
Quit GDB with `quit`, then stop OpenOCD.

## Common failures

- `openocd: command not found` — install `open-ocd` (formula) / `openocd`
  (binary).
- `arm-none-eabi-gcc: command not found` — the Arm toolchain is not in `PATH`;
  the project's `cmake/gcc-arm-none-eabi.cmake` expects the `arm-none-eabi-`
  prefix.
- `CMake Error: ... preset "default"` — `default` is hidden; use `Debug` or
  `Release`.
- `ninja: command not found` — install Ninja; the presets use it.
- `Error: open failed` / `Error: init mode failed` — the ST-LINK is busy or
  not visible. Close other OpenOCD/GDB/STM32CubeProgrammer instances, replug
  the USB cable, and retry.
- `Error: unknown target` — wrong target config; NUCLEO-F103RB uses
  `target/stm32f1x.cfg`.
- `reset_config none` — the bundled config keeps the ST-LINK from fighting the
  reset. If reset behaviour is wrong, this is the first knob to inspect.
- `No such file: build/Debug/<project>.elf` — build first; the name is
  `CMAKE_PROJECT_NAME` from `CMakeLists.txt`, not necessarily the folder name.
- Linux `Permission denied` on the USB device — add the user to `dialout`,
  re-login, or install the ST-LINK udev rules. Do not run OpenOCD as root.
- Flash succeeds but no serial output — check the VCP port, baud rate, USART2
  PA2/PA3, and that the firmware actually writes to USART2.

## Scope

This skill is the CLI build/flash path for a CubeMX-generated CMake project.
For the project side, see `stm32cubemx-headless`. For the Arduino half of a
two-board setup, see `arduino-nano-every`.
