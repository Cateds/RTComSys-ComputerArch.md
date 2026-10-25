# STM32CubeMX command-line modes

This is the documented automation surface behind the console. It applies to
**classic CubeMX 6.x and `.ioc` projects**.

Sources:

- UM1718 Rev 50, §3.3.2 "Running STM32CubeMX in command-line mode", p. 48–51.
  The manual ships with the installer:
  `<install>/help/UM1718.pdf`.
- ST docs, 6.18.1:
  <https://dev.st.com/stm32cube-docs/stm32cubemx/6.18.1/en/docs/markup/CubeMX_CLI.html>

The manual's own summary: "To facilitate its integration with other tools,
STM32CubeMX provides command-line modes."

## The three modes

| Mode | Invocation (macOS, this install) | Prompt | Where commands come from |
|---|---|---|---|
| Interactive | `"$JAVA" -jar "$JAR" -i` | `MX>` | stdin, one command per line |
| Script | `"$JAVA" -jar "$JAR" -s <file>` | none | the file, or stdin if no file |
| Quiet script | `"$JAVA" -jar "$JAR" -q <file>` | none | the file, or stdin if no file |

`JAVA` is the bundled JDK (`.../Resources/jre/Contents/Home/bin/java`) and `JAR`
is `.../Resources/STM32CubeMX`. The `.app` launcher is broken on macOS; the
manual's `./STM32CubeMX -i` from `Contents/MacOS` fails with
`Unable to access jarfile STM32CubeMX`.

The table is written for macOS. Linux and Windows take the same flags and
commands; only the executable path changes (`./STM32CubeMX` on Linux,
`STM32CubeMX.exe` on Windows) and the bundled JRE sits in `jre/bin` rather than
`jre/Contents/Home/bin`.

A positional argument that is not a recognised flag is treated as an `.ioc`
file to load at startup:

```bash
"$JAVA" -jar "$JAR" /abs/path/MyProject.ioc -q
```

## Argument parsing, as implemented in 6.17

These details come from `com.st.microxplorer.maingui.MicroXplorer` and match
the manual:

| Flag | Effect |
|---|---|
| `-i` | `commandLine=true`, `prompt=true` — prints `MX>` |
| `-s` | `commandLine=true`; the next argument, if present, is a script file |
| `-q` | quiet mode, `commandLine=true`; the next argument, if present, is a script file |
| `-w` | installs the popup wrapper (auto-answers GUI dialogs) |
| `-tpl_path <dir>` / `-dest_path <dir>` | user-template source / destination |
| `-expMode` | example mode |
| `-version` | prints the version and exits |
| anything else | `.ioc` path loaded at startup |

Consequences:

- **`-q X.ioc` is not "quietly open X.ioc".** `-q` consumes `X.ioc` as a script
  file. Put the `.ioc` before `-q`, or load it with `config load` inside the
  script.
- `-s` and `-q` still read stdin when no script file is given, so both work
  with a pipe.
- `-q` does **not** start a separate headless engine. `MicroXplorer.run()`
  constructs the Swing `MainFrame` and calls `initialization()` before either
  the REPL thread or the script runs. In a display-less container this usually
  needs `xvfb-run`; the manual's "without UI" means "without user
  interaction", not "without AWT".

## Output and status

Each line is executed independently. The REPL prints:

```text
<elapsed_ms> OK
<elapsed_ms> KO
```

`<elapsed_ms>` is the wall-clock time of that command in milliseconds, not a
command counter. On failure the handler's stack trace follows the `KO`; the
REPL keeps reading. `exit` prints `Bye bye` and exits the JVM; `exit_mx` leaves
the project the way the Exit menu does.

A command with too few arguments — or a verb that still has subcommands, such as
a bare `project` — prints `Usage: …` and does not run. An unknown verb does the
same (after a reflection fallback that looks for a matching class).

## Documented command set (UM1718 Table 1)

Only these are promised by the manual. The pin/mode commands this skill uses
are *not* in this table — see the next section.

| Command | Purpose |
|---|---|
| `help` | list available commands |
| `config load <file.ioc>` | load a saved configuration |
| `config save [file.ioc]` | save the current configuration |
| `config saveas <file.ioc>` | save under a new name |
| `config saveext <file.ioc>` | save including parameters left at default |
| `load <mcu>` | load an MCU, e.g. `load STM32F101RCTx` |
| `loadboard <board> <allmodes\|nomode>` | load a board, e.g. `loadboard NUCLEO-F030R8 allmodes` |
| `csv pinout <file>` | export the pin configuration as CSV |
| `script <file>` | run every command in a file (one per line) |
| `project path <dir>` / `project name <name>` | project location and folder name |
| `project toolchain <tc>` | `EWARM`, `MDK-Arm`, `STM32CubeIDE`, `Makefile`, `CMake` |
| `project compiler <GCC\|Starm-Clang>` | compiler/linker selection |
| `project couplefilesbyip <0\|1>` | init code in `main.c` vs one file per IP |
| `project setCustomFWPath <dir>` | firmware repository outside the default |
| `project generate` | generate the full project (footnote: `login` first if it must download packages) |
| `generate code <path>` | **only** generated sources, not a full project |
| `setDriver <Peripheral> <HAL\|LL>` | HAL vs LL for one peripheral |
| `SetStructure <Advanced\|Basic>` | application structure |
| `SetCopyLibrary <copy all\|copy only\|copy as reference>` | library copy mode |
| `set tpl_path <dir>` / `set dest_path <dir>` | user `.ftl` templates |
| `get tpl_path` / `get dest_path` | read those paths |
| `swmgr refresh/install/remove …` | manage MCU packages and packs |
| `pack enable/validate …` | select pack components |
| `login <email> <password> <remember>` | log in before package downloads |
| `exit` | end the process |

`config save` with no argument saves to the file that was loaded; `config saveas`
is the one that needs a new path.

For a **new** project, the verified order is `loadboard <board> nomode` →
`config saveas <target>/<name>.ioc` → `project generate`. The `config saveas`
location anchors the generated project directory. In 6.17, `project path` /
`project name` after `loadboard` can produce an extra `Untitled/` folder or a
sibling path, so do not use them for initial creation.

## Documented vs undocumented

The console exposes more than Table 1:

- **Undocumented, but the basis of this skill**: `set pin`, `set mode`,
  `get modes`, `get signal`, `get functions`, `get pinout`, `reset pin`,
  `reset mode`, `lock pin`, `set userconst`, …
- **Internal QA / example validation** (present in `help`, no support promise,
  do not script against them): `xts` ("example testsuite"), `xtest`,
  `xbuild` ("automatic build command"), `xcopy` ("Open cube example test"),
  `ocxtest`, `popupwrapper` (auto-answers dialogs by title), `simulate`,
  `isPluginError`, `check mcu|mode|mcus`.

`popupwrapper` is the giveaway that this console doubles as ST's GUI test
harness: a user-facing CLI has no reason to answer modal dialogs by title.

Practical rule: the pin/mode commands are stable enough to use (they have been
in every 6.x release so far), but they are not covered by the manual and may
change between major versions. Re-run `get modes`/`get signal` after an upgrade
instead of assuming the old spelling still exists.

## Project-only commands

Commands registered with `addProjectCommand` (for example `get modes`) need a
loaded project. In an empty session they fail with `KO`:

```text
config load …   # first
get modes I2C1  # then this works
```

## This is not CubeMX2

ST's newer **STM32CubeMX2** uses `.ioc2` files and a different CLI: `cube mx
…` from **STM32CubeCLI**, with a local backend selected by `--host` / `--port`
and `cube mx start`. It is not compatible with the classic `.ioc` commands in
this skill. Use this skill for CubeMX 6.x `.ioc` projects only.
