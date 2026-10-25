---
name: arduino-nano-every
description: Build and flash Arduino sketches with arduino-cli, especially on the Arduino Nano Every (ATmega4809). Covers board and port detection, the 1200-bps touch reset, "port busy" from an open serial monitor, and the Nano Every pin facts that break lab wiring (hardware SS is D8, Wire slave has no pull-ups, SPI0 registers). Use whenever the user mentions arduino-cli, an .ino file, uploading or flashing an Arduino, Nano Every, ATmega4809, or an Arduino slave in an STM32 lab. For the STM32 side, use stm32-cmake-openocd and stm32cubemx-headless.
---

# Arduino CLI on the Nano Every

This is the Arduino half of a two-board setup, and the CLI path: no Arduino
IDE, and every step can be scripted. Nothing here touches the STM32 project;
the two boards share only power and ground.

## Toolchain

```sh
brew install arduino-cli
arduino-cli core install arduino:megaavr   # Nano Every, Uno WiFi Rev2
arduino-cli core install arduino:avr       # classic Nano, Uno
```

`arduino-cli core list` shows what is installed. The AVR toolchain
(`avr-gcc`, `avrdude`) is x86_64 on macOS and runs under Rosetta, so the arm64
`arduino-cli` is fine.

## Which board, which port

`arduino-cli board list` resolves the FQBN for a board it recognises:

```
/dev/cu.usbmodem21201   serial  Serial Port (USB)  Arduino Nano Every  arduino:megaavr:nona4809
/dev/cu.usbmodem211103  serial  Serial Port (USB)  Unknown
```

The second line is the ST-LINK virtual COM port of a Nucleo. It looks like a
serial port and must never be flashed; when two boards are connected, trust the
FQBN column, not the order.

macOS exposes `/dev/cu.*` for outgoing connections and `/dev/tty.*` for
terminals, both naming the same device. `arduino-cli` opens the `cu` node and a
serial monitor opens the `tty` node, which is why a monitor can block an upload
without appearing under the same path.

## Sketch layout

`arduino-cli` compiles a directory whose name must match the `.ino` inside it:

```
Lab2-Slave/i2c_slave/i2c_slave.ino     ok
Docs/supplied/i2c_arduino.ino          fails inside a folder called "supplied"
```

The error is `main file missing from sketch`. Copy the `.ino` into a matching
folder instead of renaming the handout folder.

## Compile and upload

```sh
arduino-cli compile --fqbn arduino:megaavr:nona4809 path/to/sketch
arduino-cli upload  -p /dev/cu.usbmodem21201 --fqbn arduino:megaavr:nona4809 path/to/sketch
```

The Nano Every is reset by a 1200-bps touch: the port closes and reopens, and
`New upload port: ...` means success. Two messages look alarming and are not:

- `Cannot perform port reset: 1200-bps touch: ... Resource busy` — the port is
  held (next section), not a bootloader fault.
- `jtagmkII_initialize(): Cannot locate "flash" and "boot" memories` — the
  Nano Every bootloader does not describe its memories; avrdude carries on.

## When the upload says the port is busy

```sh
lsof /dev/tty.usbmodem21201
```

That names whatever holds it: the Arduino IDE's Serial Monitor, `screen`,
`picocom`, a script that opened the port. Close it or kill the pid, then upload
again. Nothing is lost: the sketch lives on the board, not in the monitor.

`scripts/arduino_flash.sh` finds the port from the FQBN, does the busy check,
and runs compile plus upload:

```sh
scripts/arduino_flash.sh Lab2-Slave/i2c_slave
FQBN=arduino:avr:uno scripts/arduino_flash.sh Lab2-Slave/spi_slave_avr
```

## Verifying the upload

The on-board LED is the fastest check. A sketch that blinks D13 is running; a
board that sits still after a successful upload is usually in the wrong branch
or waiting on I2C. Then open the port at the sketch's baud:

```sh
screen /dev/tty.usbmodem21201 9600    # ctrl-a k to quit
```

Any terminal works; close it before the next upload or it fails with
"Resource busy".

## Nano Every pins that differ from the classic Nano

| Arduino | Port | Note |
| --- | --- | --- |
| D8 | PE3 | **hardware SS** (the classic Nano uses D10) |
| D11 / D12 / D13 | PE0 / PE1 / PE2 | MOSI / MISO / SCK, `PORTMUX_SPI0_ALT2` |
| A0–A3 | PD3 / PD2 / PD1 / PD0 | analog inputs |
| A4 / A5 | PF2 / PF3 | the same pads are bonded to PA2 / PA3 |
| A4 / A5 (Wire) | PA2 / PA3 | TWI0, and `Wire.begin(addr)` uses these |

## The I2C slave has no pull-ups

`TWI_SlaveInit()` in the megaAVR core never enables the internal pull-ups. Only
`TWI_MasterInit()` does, and only under the `NO_EXTERNAL_I2C_PULLUP` flag that
the Nano Every build defines. A Nano Every used as an I2C slave therefore leaves
SDA/SCL floating unless the sketch does it:

```c
pinMode(A4, INPUT_PULLUP);   // PF2, bonded to PA2 (SDA)
pinMode(A5, INPUT_PULLUP);   // PF3, bonded to PA3 (SCL)
Wire.begin(0x55);
```

The pull-ups are weak (tens of kΩ). Drop the master to 10–50 kHz, or add 4.7 kΩ
to 5 V. On a classic Nano the AVR core enables them in `twi_init()`, which is
why the same sketch works there and fails here.

## The SPI slave: SS is D8, and the supplied sketch disables SPI0

The Every routes SPI0 to PE0–PE2, so the hardware SS is PE3, which is **D8**. A
sketch that clears `SPI_SSD` and waits for a transfer is never selected when the
master drives D10.

The handout's sketch also contains

```c
SPI0.CTRLA = (SPI_DORD_bm & (SPI_ENABLE_bm & (~SPI_MASTER_bm)));
```

which evaluates to `0x40 & 0x01 = 0` and switches SPI0 off. Write
`SPI0.CTRLA = SPI_ENABLE_bm;` instead: slave mode and MSB-first are the reset
defaults.

## 3.3 V and 5 V

The Every is a 5 V board, so VIH is 0.7 × VDD = 3.5 V. Signals from a 3.3 V MCU
(SCK, MOSI, CS) sit just below that, and 3.3 V I2C pull-ups are too low too; the
link often works while being out of spec. Signals from the Every to a 3.3 V MCU
(MISO, SDA) are fine when those pins are 5 V tolerant, as they are on the F103.
Check this first when SPI is unreliable.

## Scope

This skill covers `arduino-cli` and the Nano Every. For the STM32 side, see
`stm32cubemx-headless` for the project and `stm32-cmake-openocd` for the build.
