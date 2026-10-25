# CubeMX console command reference

The list below is based on the console's own `help` command on CubeMX 6.17
(macOS), cross-checked against UM1718 Table 1. Commands marked **verified** were
run end to end; commands marked **broken** fail on this version.

Run `help` yourself for the live list, and `<command>` with no valid argument to
get that command's usage block (the console prints "Usage: …" and does nothing).
The `MX>` prompt appears only in interactive mode (`-i`); `-s` and `-q` print no
prompt.

## Two layers

- **Documented** — UM1718 Table 1: `help`, `config …`, `project …`,
  `generate code`, `swmgr …`, `pack …`, `login`, `exit`. These are the only
  commands ST promises. See `command-line-modes.md`.
- **Undocumented** — pin/mode editing (`set pin`, `set mode`, `get modes`, …)
  and an internal ST test harness (`xts`, `xtest`, `xbuild`, `xcopy`,
  `popupwrapper`, `ocxtest`, `simulate`, `isPluginError`, `check`).

The undocumented layer works and this skill relies on its pin/mode half, but it
has no compatibility promise: re-check the spelling after a major CubeMX
upgrade. The QA half is not for users.

## Project lifecycle

| Command | Notes |
|---|---|
| `config load <file.ioc>` | **verified** — loads a project into the model. This is the way in. |
| `config save` | write the model back to the loaded `.ioc` (extra arguments are ignored in 6.17) |
| `config saveas <file>` | **verified** — write the model to a new `.ioc`. For a new project, call it **before** `project generate`; its location anchors the generated project directory. |
| `config saveext <file>` | save an "extended" config, including parameters left at default |
| `load <mcu>` | load an MCU by part number, e.g. `load STM32F101RCTx` (documented) |
| `loadboard <board> <allmodes\|nomode>` | **verified** — load a board with all peripherals in default mode, or bare. `loadboard NUCLEO-F103RB nomode` + `config saveas` + `project generate` creates a new CMake project from zero; see `SKILL.md`. |
| `pack enable …` / `pack validate` | select and apply CMSIS pack components (documented) |
| `login <email> <password> <remember>` | log in before package downloads (documented) |
| `project path <dir>` | **verified for loaded projects** — project location. For a new project, prefer `config saveas` before `project generate`; see `SKILL.md`. |
| `project name <name>` | **verified for loaded projects** — project folder name. After `loadboard`, `project name` can nest an `Untitled/<name>/` folder in 6.17. |
| `project generate` | **verified** — generates the full project, honouring the `.ioc` settings (layout, toolchain) |
| `project compiler GCC` | toolchain/compiler selection |
| `project toolchain <tc>` | e.g. `CMake` |
| `project toolchainlocation <path>` | custom toolchain path |
| `project couplefilesbyip <1/0>` | peripheral init in main.c vs one file per IP |
| `project generateunderroot <1/0>` | generate into the project root vs subdirectories |
| `project set` / `project get` | import/export project setting parameters |
| `project save` | save project settings |
| `project setCustomFWPath <path>` | custom firmware location |
| `import openioc <file>` | **broken** — `NullPointerException`: the MCU is not initialised at that point. Use `config load`. |
| `import config <file>` | import a configuration file into the current project |
| `import set` / `import try` / `import GPIOconstraint` / `import channelconstraint` / `import hackmxdb` | import helpers (pin/constraint surgery) |
| `export configAsScript <file>` | export the configuration as a script |
| `generate code <path>` | generates a **default standalone** project (`Inc/` + `Src/`, no CMake) and ignores the `.ioc` project settings. Prefer `project generate`. |
| `generate all_code_in_main` / `generate one_file_per_ip` / `generate deviceTree` | code layout variants |
| `SetStructure` | Advanced/Basic application structure |
| `script <file>` | execute every command in a file — the batch form of a pipe |

## Model editing

| Command | Notes |
|---|---|
| `set pin <pin> <signal>` | **verified** — assign a signal to a pin, e.g. `set pin PB8 I2C1_SCL` |
| `set mode <Periph> <Mode>` | **verified** — e.g. `set mode I2C1 I2C`. A mode name with spaces **must be quoted**: `set mode SPI1 "Full-Duplex Master"`, `set mode TIM4 "PWM Generation CH2"`. Unquoted, the extra words are read as separate arguments and the command fails with `KO`. |
| `set ip …` | IP-level parameters (grammar not printed by `help`; try `get mode_param_list` first) |
| `set username <Periph> <name>` | instance name, e.g. `hi2c1` |
| `set userconst <key> <value>` | add/update a user constant |
| `set noparam <ip regexp>` | drop parameters of matching IPs |
| `set bsp <middleware> <bsp> <mode> <solution>` | middleware/BSP selection |
| `set context <ContextName> <IPInstanceName>` | multi-context MCUs |
| `set pinreservation <pin>` | pin reservation |
| `set tpl_path <path>` / `set dest_path <path>` | template source / destination |
| `reset pin <pin> <signal>` | remove one signal from a pin |
| `reset pin <pin>` / `reset pinreservation <pin>` | free a pin |
| `reset signal <signal>` | remove a signal everywhere |
| `reset mode <Periph> <Mode>` | reset a peripheral mode |
| `reset noparam <ip regexp>` / `reset userconst <key>` | undo the setters above |
| `lock pin <pin> <locked>` | lock a pin so the GUI cannot move it |
| `clearpinout` | remove all pin mappings |
| `tinyload <mcu>` | load an MCU for pinout work only |
| `setDriver <Periph> <HAL\|LL>` | HAL vs LL code generation for one peripheral (documented) |
| `SetCopyLibrary <copy all\|copy only\|copy as reference>` | library copy mode (documented) |
| `updateIpUI <IpName>` | refresh the UI for one IP |
| `waitclock` | wait for the clock initialization to finish |

## Inspection

Project-level commands such as `get modes` and `get signal` fail with `KO` until
a project is loaded. Run `config load` first.

| Command | Notes |
|---|---|
| `get modes <periph regex>` | **verified** — `I2C1: I2C, SMBus-Alert-mode, SMBus-two-wire-Interface, …` |
| `get signal <pin>` | **verified** — `PB8: I2C1_SCL` |
| `get functions <pin regex>` | every signal a pin can carry — the fastest way to find the right signal name |
| `get mode_param_list <periph> <mode>` | parameters of a mode |
| `get mode_param_possvalue <periph> <mode> <param>` | allowed values of a parameter |
| `get mode <active\|available\|all> <periph>` | mode state, e.g. `Mode: active | TIM4 | PWM Generation2 CH2 | Channel2:PWM Generation CH2` |
| `get pinout` / `get mcu` / `get ip` / `get gpio` | current model dump |
| `get available-analog-signals <pin>` | analog-capable signals on a pin |
| `get sub-modes <Periph>` / `get sub-mode-state …` | mode tree |
| `get version` / `get codegeneratormode` | environment info |

## Housekeeping

Useful: `help`, `exit`, `exit_mx`, `log <level>`, `setprop <p> <v>`,
`getprop <p>`, `getenv <v>`, `csv pinout <file>`, `swmgr <install|remove|refresh|…>`,
`pack …`, `clock resolution`, `list ipdependencies`,
`add mw <name> <root> <mode> <config> <tmpl>`.

Internal QA / test harness — present, unsupported, do not script against:
`check mcu|mode|mcus`, `simulate`, `isPluginError <plugin>`, `popupwrapper`,
`ocxtest`, `xcopy`, `xtest`, `xts`, `xbuild <path>`, `xcubedl <pack>`,
`user_analytics <true|false>`.

`popupwrapper record_answer` is the clearest sign of that second purpose: it
auto-answers a modal dialog by title, which only a GUI test harness needs.

## Output artefacts

`generate code` also drops `MXTmpFiles/` and the raw `.ftl` templates into the
output directory. They are generation intermediates, not part of the project,
and can be deleted.
