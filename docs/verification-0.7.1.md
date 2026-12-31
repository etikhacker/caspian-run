# Caspian Run v0.7.1 | Windows frame timing

## What caused the restart stall?

Previously, both the R key and the endurance driver called `SceneManager.LoadScene`. On each scene load, `HarborGame.Awake` constructed a new harbor, decompressed the entire geometry pack, created meshes and uploaded them, instantiated scenery and set up collision bounds on the main thread.

The earlier ten-minute log recorded cumulative maxima once per minute. The 2,134.70 ms interval appeared in the fifth minute, which included a round transition. That log does not contain enough detail to attribute every millisecond of the individual spike. A diagnostic build of the old code timed construction around `new Harbor()` and measured the time from requesting a reload to the first subsequent Update. The first launch is excluded.

| Transition | Old harbor construction (ms) | Old restart to Update (ms) | New reset work (ms) | New restart to Update (ms) |
| --- | ---: | ---: | ---: | ---: |
| 1 | 765.56 | 794.07 | 6.33 | 15.27 |
| 2 | 728.03 | 751.27 | 1.12 | 15.81 |
| 3 | 789.22 | 812.86 | 0.91 | 16.82 |
| 4 | 749.72 | 773.88 | 0.51 | 16.65 |
| 5 | 715.91 | 739.25 | 0.51 | 15.95 |

The new build retains the scene and resets vehicle, traffic and pursuit state. It also buffers initial decompression, caches HUD styles and reuses the benchmark sorting buffer. Reset work includes round initialization and checks. Time to Update includes frame pacing. The short probe uses the R reset function and then starts the next delivery round automatically.

## Ten-minute driving test

Standalone Windows x64, Unity 6.7 LTS, AMD Radeon (TM) Graphics, 1280 × 720, 60 FPS target. Rain, traffic and patrols stayed enabled. Cameras cycled every 20 seconds. After a five-second warm-up the test measured real time between Update calls including all restarts. These are application frame intervals on one computer. The benchmark independently reads the real-time clock. The 1% low is 1,000 divided by the average duration in milliseconds of the slowest 1% of frames.

| Measurement | [Previous run](verification-0.7.0.md) | v0.7.1 |
| --- | ---: | ---: |
| Frames | 35,246 | 36026 |
| Mean FPS | 58.74 | 60.04 |
| 1% low FPS | 17.75 | 52.62 |
| 95th percentile (ms) | 17.24 | 17.58 |
| 99th percentile (ms) | 18.76 | 18.00 |
| Longest interval (ms) | 2,134.70 | 51.45 |
| Intervals over 50 ms | 31 | 1 |
| Five deliveries / finished rounds | 6 / 8 | 3 / 10 |

The previous run preceded a traffic spawn correction and used a 16 m/s target. This run used the corrected placement and 16.5 m/s, the speed that completed the previous release-package trial. Different encounters and durations make win rates unsuitable as a direct performance comparison. Two earlier attempts exited before 600 measured seconds. One logged a 139.59 ms frame during driving at 523.45 seconds. The other reported 59.85 FPS over its first 540 seconds, with a 115.71 ms maximum. Both attempts are excluded from the complete run above.

### Cumulative measurements

| Minute | Frames | Mean FPS | 1% low | p99 (ms) | Worst (ms) | Over 50 ms | Wins / rounds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 3598 | 59.97 | 46.05 | 18.06 | 51.45 | 1 | 0 / 0 |
| 2 | 7202 | 60.01 | 49.79 | 18.02 | 51.45 | 1 | 1 / 1 |
| 3 | 10804 | 60.02 | 50.38 | 18.00 | 51.45 | 1 | 2 / 2 |
| 4 | 14407 | 60.03 | 51.21 | 18.00 | 51.45 | 1 | 3 / 3 |
| 5 | 18010 | 60.03 | 51.32 | 18.00 | 51.45 | 1 | 3 / 4 |
| 6 | 21613 | 60.04 | 51.86 | 17.99 | 51.45 | 1 | 3 / 4 |
| 7 | 25216 | 60.04 | 52.17 | 18.00 | 51.45 | 1 | 3 / 5 |
| 8 | 28819 | 60.04 | 52.31 | 18.02 | 51.45 | 1 | 3 / 6 |
| 9 | 32423 | 60.04 | 52.50 | 18.00 | 51.45 | 1 | 3 / 8 |
| 10 | 36026 | 60.04 | 52.62 | 18.00 | 51.45 | 1 | 3 / 10 |

### Round outcomes and reset times

During 10 transitions the time to the next Update ranged from 15.63 to 17.10 ms. Each restart checked the clock, score, health, initial clearance, nitro charge and velocity. The test driver used steering, throttle and brake inputs under normal pursuit and damage rules. Zero health means the driver was caught. With health left, an unfinished run reached the time limit.

| Round | Deliveries | HP | Game seconds | Reset work (ms) | Next Update (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 5/5 | 2 | 68.83 | 4.78 | 16.26 |
| 2 | 5/5 | 2 | 68.86 | 0.70 | 17.10 |
| 3 | 5/5 | 2 | 68.88 | 0.48 | 15.77 |
| 4 | 4/5 | 0 | 70.71 | 0.59 | 15.63 |
| 5 | 2/5 | 2 | 90.00 | 0.51 | 16.41 |
| 6 | 4/5 | 0 | 63.81 | 0.45 | 15.68 |
| 7 | 4/5 | 0 | 65.08 | 0.75 | 16.64 |
| 8 | 2/5 | 0 | 33.74 | 0.47 | 17.04 |
| 9 | 2/5 | 0 | 36.08 | 0.52 | 16.77 |
| 10 | 2/5 | 0 | 32.62 | 0.55 | 16.62 |

## Reproduce with the extracted player

Run each command separately from the extracted directory.

```powershell
.\CaspianRun.exe -portSoak -trialSpeed 16.5 -screen-width 1280 -screen-height 720 -screen-fullscreen 0 -logFile fps.log
.\CaspianRun.exe -restartProbe -screen-width 1280 -screen-height 720 -screen-fullscreen 0 -logFile probe.log
.\CaspianRun.exe -portSmoke -screen-width 1280 -screen-height 720 -screen-fullscreen 0 -logFile smoke.log
```

All extracted package files were compared byte for byte against the files used for the endurance test. The extracted player passed the restart probe and smoke test.

ZIP SHA-256 `933236704c92ee04bd1fcd7a47c2d2029a95097739f357c7aa308a088aca738b`.
