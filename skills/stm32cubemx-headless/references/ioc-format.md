# The `.ioc` file format

This is the classic CubeMX 6.x format. STM32CubeMX2 (2026) uses `.ioc2`, a
different schema; do not apply these keys to an `.ioc2` file.

An `.ioc` is a flat text file: one `key=value` per line. CubeMX writes it in a
canonical shape, and it re-writes the whole file whenever the project is
saved from the GUI or the console. Keeping that shape means a hand-patched file
stays reviewable against the GUI and stays loadable.

## Layout

```
#MicroXplorer Configuration settings - do not modify
CAD.formats=
CAD.pinconfig=
CAD.provider=
File.Version=6
I2C1.ClockSpeed=100000
I2C1.IPParameters=ClockSpeed
KeepUserPlacement=false
Mcu.CPN=STM32F103RBT6
Mcu.IP0=I2C1
Mcu.IPNb=5
Mcu.Pin11=PB8
Mcu.PinsNb=14
PB8.Locked=true
PB8.Mode=I2C
PB8.Signal=I2C1_SCL
...
board=NUCLEO-F103RB
boardIOC=true
```

Rules, all verified by round-tripping every `.ioc` in the lab projects:

- **One optional comment header line first**, then the keys.
- **Keys sorted in ASCII order** — as full keys, not grouped by family. That is
  why `Mcu.Pin1` comes before `Mcu.Pin10` and before `Mcu.Pin2`, and why
  `Mcu.*` sits between `KeepUserPlacement` and `NVIC.*`.
- Values may contain `=` and `:`. CubeMX escapes some of them (`NVIC.…=true\:0\:0\:…`).
  The first `=` on a line is the separator.

`scripts/ioc_patch.py` writes files in exactly this order and can verify it:

```bash
scripts/ioc_patch.py MyProject.ioc --check
# OK: canonical order, counters consistent
```

## The `Mcu` bookkeeping

CubeMX decides what a project contains from four keys:

| Key | Meaning |
|---|---|
| `Mcu.IPn` | the n-th IP instance, e.g. `Mcu.IP0=I2C1`, `Mcu.IP3=USART2` |
| `Mcu.IPNb` | how many IP instances there are |
| `Mcu.Pinn` | the n-th pin in the package, e.g. `Mcu.Pin11=PB8` |
| `Mcu.PinsNb` | how many pins are listed |

The index numbers carry no meaning beyond identifying an entry — CubeMX does
not read them as an ordering. But the two counters must agree with how many
entries exist, otherwise the importer drops the overflow and you get a project
where the new peripheral is half-known. `ioc_patch.py --check` catches exactly
this, and `--set`/`--patch` fix the counters automatically.

## Adding a peripheral by hand — worked example

Goal: add I2C1 to an F103 project that only has USART2.

1. The IP list gains an entry and the counter moves:

   ```
   Mcu.IP4=I2C1
   Mcu.IPNb=5
   ```

2. The pins gain entries and the counter moves:

   ```
   Mcu.Pin12=PB8
   Mcu.Pin13=PB9
   Mcu.PinsNb=14
   ```

3. Each pin gets its signal and mode:

   ```
   PB8.Locked=true
   PB8.Mode=I2C
   PB8.Signal=I2C1_SCL
   PB9.Locked=true
   PB9.Mode=I2C
   PB9.Signal=I2C1_SDA
   ```

4. The peripheral gets its parameters, and the parameter list says which ones
   differ from the default:

   ```
   I2C1.IPParameters=ClockSpeed
   I2C1.ClockSpeed=100000
   ```

5. The init order in `main.c` is listed in `ProjectManager.functionlistsort`:

   ```
   ProjectManager.functionlistsort=1-SystemClock_Config-RCC-false-HAL-false,2-MX_GPIO_Init-GPIO-false-HAL-true,3-MX_I2C1_Init-I2C1-false-HAL-true,4-MX_USART2_UART_Init-USART2-false-HAL-true
   ```

Then regenerate. The console route does steps 1–4 for you
(`set pin PB8 I2C1_SCL`, `set pin PB9 I2C1_SDA`, `set mode I2C1 I2C`) and
writes the resulting `.ioc` back in canonical order, so prefer it when it
covers what you need.

With `scripts/ioc_patch.py`, steps 1 and 2 still need the new `Mcu.IPn` /
`Mcu.Pinn` entries, but the script recomputes `Mcu.IPNb` and `Mcu.PinsNb`
itself: do not pass the counters to `--set`.

```bash
scripts/ioc_patch.py MyProject.ioc --set Mcu.IP4=I2C1 --set Mcu.Pin12=PB8 \
    --set Mcu.Pin13=PB9
scripts/ioc_patch.py MyProject.ioc --check
```

The script does not invent the pin `Signal`/`Mode` keys or the peripheral
parameters; add those as in steps 3–4 above.

## Peripheral parameters differ per family

- **F1 I2C** has no timing register. The keys are `ClockSpeed`, `DutyCycle`
  (`I2C_DUTYCYCLE_2`) and `AddressingMode` (`I2C_ADDRESSINGMODE_7BIT`).
  F0/F3/F4/L4 instead store a `Timing` word in `I2C_TIMINGR` — do not copy
  that key into an F1 project.
- **SPI** stores `Mode`, `Direction`, `BaudRatePrescaler` and `VirtualType`:
  `SPI1.Mode=SPI_MODE_MASTER`, `SPI1.Direction=SPI_DIRECTION_2LINES`,
  `SPI1.BaudRatePrescaler=SPI_BAUDRATEPRESCALER_128`,
  `SPI1.VirtualType=VM_MASTER`.
- **Timers in PWM mode** store one channel per key, and the key name contains a
  space (which is fine in a `key=value` file):

  ```
  TIM4.Channel-PWM Generation2 CH2=TIM_CHANNEL_2
  TIM4.IPParameters=Channel-PWM Generation2 CH2,Prescaler,Period,AutoReloadPreload,CounterMode
  TIM4.Period=99
  TIM4.Prescaler=63999
  ```

  `Prescaler` and `Period` are the *divided* values CubeMX shows in the GUI:
  a GUI prescaler of 63999 means `/64000`.

## Reading a `.ioc` quickly

```bash
scripts/ioc_patch.py MyProject.ioc --list SPI1     # one peripheral
scripts/ioc_patch.py MyProject.ioc --list Mcu.     # the bookkeeping
scripts/ioc_patch.py MyProject.ioc --show ProjectManager.functionlistsort
```

`--list` prints `key=value` lines, so it pipes straight into `grep`.
