# Parts

Check prices and stock before ordering. "Guess" means a size in the 3D model that
needs measuring on the real part before printing.

## First box: test on the desk, from USB power

| Part | Notes |
|---|---|
| Raspberry Pi Zero 2 W, header fitted | The header is too tall for the finished body |
| microSD card, 32 GB | |
| Raspberry Pi Camera Module 3 | The standard version includes the Pi Zero cable |
| Waveshare 2.4" LCD, ILI9341, SPI | Guess: thickness, holes, cable socket |
| MAX98357A amplifier | |
| INMP441 microphone | Guess: board size |
| Enclosed 3 W speaker, 70 x 31 x 17 mm | |

## Second box: moving and battery

| Part | Notes |
|---|---|
| 2 x N20 6 V gear motors with encoders | Guess: total length |
| DRV8833 motor driver | |
| 4 x Pololu QTRX-MD-01RC-S edge sensors | Runs at 3.3 V. Guess: where the eye and socket sit |
| Adafruit PowerBoost 1000C | Charger and 5 V supply |
| 18650 lithium cell with built-in protection, and a holder | Guess: holder size |
| Inline fuse | Next to the battery |
| Small latching push switch | In the tail. Switches the PowerBoost's enable pin only |
| Ball caster, screws, wire | |

## Power plan (not built or tested)

- The PowerBoost's 5 V feeds the Pi, screen and sensors.
- The motor driver and amplifier run straight from the battery, after the fuse.
- All grounds join together.

A lithium cell can catch fire if it's shorted, crushed or charged badly. Have
someone who knows electronics check the wiring before connecting it.
