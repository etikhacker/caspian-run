# Caspian Run v0.7.0 verification

## Windows, Unity 6.7 LTS and URP

The prolonged run used an AMD Radeon (TM) Graphics adapter at 1280 × 720, a 60 FPS target, rain, ten traffic cars, live patrols and three camera views. The standalone player ran with `-portSoak` for 600 seconds after a five-second warm-up. The driver supplied steering, throttle and brake inputs under the normal 90-second clock and damage rules. It did not move the car directly or assign deliveries.

The following cumulative figures include scene reloads between rounds. They measure real time between Update calls, including stalls, and are specific to this machine and workload. The 1% low is 1,000 divided by the average duration in milliseconds of the slowest 1% of frames.

| Time | Frames | Mean FPS | 1% low | p99 (ms) | Frames over 50 ms | Wins / finished rounds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 min | 3,604 | 60.05 | 56.41 | 17.37 | 0 | 0 / 0 |
| 2 min | 7,162 | 59.68 | 35.28 | 17.43 | 1 | 1 / 1 |
| 3 min | 10,719 | 59.55 | 31.26 | 17.43 | 2 | 2 / 2 |
| 4 min | 14,274 | 59.48 | 29.26 | 17.41 | 4 | 2 / 3 |
| 5 min | 17,708 | 59.02 | 21.04 | 17.53 | 10 | 3 / 4 |
| 6 min | 21,262 | 59.06 | 21.41 | 17.74 | 12 | 4 / 5 |
| 7 min | 24,858 | 59.19 | 23.23 | 17.71 | 13 | 4 / 5 |
| 8 min | 28,245 | 58.84 | 18.76 | 18.05 | 24 | 4 / 6 |
| 9 min | 31,696 | 58.70 | 17.30 | 19.09 | 30 | 5 / 7 |
| 10 min | 35,246 | 58.74 | 17.75 | 18.76 | 31 | 6 / 8 |

The 95th percentile was 17.24 ms. The longest interval was 2,134.70 ms. The test captured a visible hitch but did not isolate its cause. Six runs reached all five beacons. One ended at zero health and one ran out of time, both at four deliveries.

### Release package

After the long run, traffic starting positions were adjusted to avoid a patrol overlap at a bridge. The Unity Editor Play Mode test checked initial separation, patrol wheel travel and pose, wet and dry tire friction, a handbrake turn, cockpit, traffic, boats, URP rendering and a single delivery. The smoke test resets the car near the first drop. The separate driving trial below uses the entire route.

The final ZIP passed CRC validation. Its extracted player passed the same smoke test, including rotation of all four wheels of the lead patrol car. The following separate real-time trials ran in rain from the extracted ZIP at 1280 × 720. The autopilot has no immunity or special scoring. Its input timing can lead to a crash.

| Trial | Target m/s | Start delay (s) | Delivered | Game time (s) | Health left | Mean FPS after warm-up |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 16 | 0 | 4/5 | 70.06 | 0 | 59.86 |
| B | 15 | 0 | 4/5 | 68.56 | 0 | 59.91 |
| C | 17.5 | 0 | 2/5 | 29.34 | 0 | 59.85 |
| D | 16.5 | 0 | 5/5 | 68.83 | 2 | 59.91 |

The successful run followed nodes 14 → 19 → 5 → 4 → 46 → 42 → 7 → 10 → 31 → 34. The five deliveries were recorded at approximately 4.8, 15.0, 30.0, 46.8, 68.83 seconds. The peak absolute steering angle recorded for the lead patrol was 44.9°.

ZIP SHA-256 `2f2b012651a8333fdf27c153e59e15a61ff249bff034b9f1ec5b4200e725d3bb`.

## Browser simulation

`node --test tests/*.test.js` passed 46 tests. These include four complete driving simulations with traffic and pursuit at 120 simulation steps per second. The free-driving tests use throttle, brake, steering and boost inputs. Assisted tests queue turns. Neither mode grants the player any deliveries.

| Controls and weather | Drop 1 | Drop 2 | Drop 3 | Drop 4 | Drop 5 | Health left |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Free, rain | 3.77 | 12.90 | 23.24 | 50.27 | 66.79 | 1 |
| Free, clear | 3.21 | 10.81 | 20.28 | 43.72 | 56.72 | 2 |
| Assisted, rain | 2.78 | 7.84 | 13.28 | 22.09 | 33.08 | 3 |
| Assisted, clear | 2.67 | 7.68 | 14.27 | 23.04 | 32.77 | 3 |

Times are seconds of simulated play from the start. The free-driving routes and target speeds differ. In a separate controlled stop from 20 m/s with the same brake input, stopping distance was 7.63 m dry and 10.10 m wet. These values apply to the browser physics model. The deployed WebGL game was also checked interactively through the first delivery, including rain and cockpit controls.

See [Unity instructions](../Unity/README.md) for the Windows build and repeatable tests.
