# Caspian Run

**[Play Caspian Run v0.7.0 in your browser](https://caspian-run.vercel.app/)** | [GitHub Pages mirror](https://etikhacker.github.io/caspian-run/)

## Windows download · Unity 6.7 LTS

**[Download Caspian Run v0.7.1 for Windows x64 (ZIP)](https://github.com/etikhacker/caspian-run/releases/download/v0.7.1/CaspianRun-Unity-Windows-x64.zip)**

Windows v0.7.1 keeps the harbor loaded between rounds. Press **R** to return to the menu without rebuilding the scene. The browser edition remains at v0.7.0.

Extract the entire ZIP, then run **CaspianRun.exe**. Keep the data folder, Mono runtime and DLLs beside it. Unity Editor is only needed for development. This build is unsigned.

Press **Enter** for the delivery run or **F** for free drive. Use **WASD** to drive, **Space** for the handbrake, **Shift** for nitro and **C** to change cameras. **T** recovers the car. Press **C** twice from the default chase view to sit behind the wheel. Press **V** to toggle rain, wet reflections and road grip. Expect longer stops and more lateral slip on wet pavement.

Both editions feature ten traffic cars, an animated dashboard, watercraft and rounded patrol turns. The Windows player uses Unity 6 URP. The browser edition uses WebGL 2 with separate controls and physics. Preview the [cockpit](https://github.com/etikhacker/caspian-run/releases/download/v0.7.0/Cockpit.png), [rainy streets](https://github.com/etikhacker/caspian-run/releases/download/v0.7.0/Night-Drive.png) and [harbor traffic](https://github.com/etikhacker/caspian-run/releases/download/v0.7.0/Traffic.png).

[Unity source and build instructions](https://github.com/etikhacker/caspian-run/tree/main/Unity) · [Release notes](https://github.com/etikhacker/caspian-run/releases/tag/v0.7.1)

[Windows restart and FPS tests](docs/verification-0.7.1.md) | [v0.7.0 delivery tests](docs/verification-0.7.0.md) | [Patrol wheel preview](https://github.com/etikhacker/caspian-run/releases/download/v0.7.0/Patrol.png)

## Browser v0.7.0 and archived WebView2 edition

The [original v0.4.1 WebView2 release](https://github.com/etikhacker/caspian-run/releases/tag/v0.4.1) is archived. Use the Unity ZIP above for the current Windows version.

Drive a custom orange coupe across a night harbor. Five drops, four bridges, ninety seconds. A pursuit car follows you while an interceptor tries to learn where you will turn.

![Caspian GT on the bridge, rendered from the game's 3D scene](docs/bridge.jpg)

The game uses a custom JavaScript engine with a WebGL 2 renderer, GLSL shaders and a fixed 120 Hz simulation. The optional legacy desktop wrapper embeds the web edition in WebView2. Blender is the modeling tool.

## Run from source

Use Node.js 22.14+ and a browser with WebGL 2. No packages, accounts, API keys or paid services are needed to play.

```sh
git clone https://github.com/etikhacker/caspian-run.git
cd caspian-run
npm start
```

Open [the local game](http://127.0.0.1:5173/). Serve the folder over HTTP so the browser can load ES modules. On Windows you can also run `play.cmd` in the extracted folder, then open the address shown.

## First run

Hold **W** to reach the first diamond. Follow the amber route on the north-up radar. Red markers indicate patrols. A pink dot shows a learned interception prediction. Slow down before sharp turns and change bridges to avoid ambushes.

| Action | Input |
| --- | --- |
| Start, resume or retry | Enter |
| Accelerate / brake and reverse | W / S or up / down |
| Steer left / right | A / D or left / right |
| Handbrake drift | Space or B while steering |
| Chase, overhead and cockpit cameras | C or Camera |
| Toggle rain and tire grip | V or the rain button |
| Boost to shove a patrol aside | Shift |
| Pause or resume | P or Escape |

**Drive: Free** is the default. Steering stays relative to the car in all three cameras. For assisted driving, click the drive selector before starting. The coupe will accelerate automatically. Tap a direction before a junction to queue your turn, relative to the car in chase and cockpit views and to the map overhead. Hold Space or B to brake in assisted mode.

**Drift a corner in Free mode.** Approach at 55-75 km/h. About two car lengths before the intersection, hold W and steer with A or D, then hold Space for about 0.4 seconds. Release Space first, straighten the steering, and countersteer briefly if needed. The orange readout measures the angle between the car and its direction of travel. Applying the handbrake in a straight line locks the rear wheels and stops the car.

Touch buttons are provided for mobile devices. Landscape is recommended. Nitro takes five seconds to recharge and each drop refills it immediately. Three damaging collisions end the run. Nitro and the short damage cooldown prevent hull damage, but cars still make physical contact. A third unit tries to guard the delivery zone after your third drop. Your fastest finish stays on this device.

![Chase view without the HUD](docs/chase.jpg)

## Structure

| Path | Responsibility |
| --- | --- |
| `src/core/` | Road graph, shortest paths, driving, patrol prediction, collision and scoring |
| `src/render/` | WebGL 2 scene, camera, GLSL, generated harbor and Blender mesh conversion |
| `src/ui/` | Route guidance, radar, controls and responsive styling |
| `src/audio/` | Web Audio engine and cues, local nitro sample |
| `src/main.js` | Input dispatch, game states and fixed 120 Hz simulation |
| `assets/` | Editable Blender model, runtime mesh and MP3 |
| `tests/` | Node tests for simulation, controls, geometry and assets |
| `tools/` | Local server, production build and Blender authoring |

## How AI is used

The interceptor records counts of outgoing directions at each junction and weights frequently traveled edges. It predicts up to three junctions ahead when prior observations support a prediction. Shortest-path routing, avoidance of immediate reversals and a congestion penalty then guide pursuit. Each patrol chooses its next exit before the junction, brakes into a 6.75 m radius turn and accelerates out. Steering and body roll follow the angular velocity. This lightweight policy runs locally and forgets the route when the player starts a new run.

OpenAI Codex assisted with game design, programming, Blender scripting and tests. ElevenLabs generated the original nitro effect in `assets/nitro.mp3` using the Sound Effects v2 model. The selected take was trimmed and faded for the boost. Other sound effects and the engine are synthesized locally. There is no music track or live inference API.

## Graphics

The original Caspian GT is built in Blender. The browser animates its wheels from distance traveled. The harbor has 49 junctions, a container yard, warehouses, a southern business district and four bridges.

- The 15 m channel uses a half-metre grid with three crossing wave trains, analytic normals, moving ripples and shore foam. Small launches follow the swell. Water reflects stylized light streaks. Wet streets sample a mirrored scene rendered at reduced resolution. Seven octaves of periodic procedural noise produce a tileable normal and height map for wet pavement.
- The lighting model uses a metallic-roughness GGX BRDF, analytic environment highlights and a 1024 x 1024 directional shadow map with 3 x 3 PCF.
- Height fog uses approximate Rayleigh and Mie scattering. The final pass combines depth-based screen-space ambient occlusion, glow, split-tone color grading and a filmic curve.
- Street lamps share an instanced mesh. A pool of 160 particles handles exhaust, skid smoke and sparks.

## Model and builds

![Original car rendered in Blender](docs/model.jpg)

Open [CaspianGT.blend](assets/CaspianGT.blend) in Blender to inspect the body panels, lights, rims and trim. The runtime uses millimetre-quantized vertices in `assets/coupe.js`. To regenerate both files from the procedural source, run the command below from the repository root. **This overwrites the model and export.** Back up manual Blender edits first.

```sh
blender -b --factory-startup --python-exit-code 1 --python tools/build_car.py
blender -b --factory-startup --python-exit-code 1 --python tools/build_port.py
npm test
npm run build
```

Blender 5.3.1 was used for authoring. Only the last two commands are needed to test and build. The static output in `dist/` can be hosted at a domain root or a subdirectory. The editable Blender file and documentation images stay out of the browser build.

The port script generates three editable Blender files in `desktop/out/build/` and the runtime mesh data in `src/render/blocks.js`. Each mesh is instanced across the harbor. Corrugated warehouse roofs use displaced geometry. Facade materials use procedural normal maps and illuminated window grids.

## Prototype scope

One port and one delivery sequence. Free driving uses arcade tire grip and road boundaries. Atmospheric scattering and occlusion are real-time approximations. The game previews show the 3D scene rendered offscreen without the HTML interface. Interactive mobile testing remains outstanding.

## Build the Windows x64 executable

On Windows with Node.js 22.14+ and .NET Framework 4.8, run `npm run build:windows`. The build downloads the pinned Microsoft WebView2 SDK from NuGet and checks its SHA-256 before use. To build offline, set `WEBVIEW2_PACKAGE` to the full path of the matching .nupkg file.

The build creates `desktop/out/windows/CaspianRun.exe`. Press F11 to toggle full screen and Alt+F4 to quit.

The game serves the embedded modules, sound and model directly to WebView2 in memory. The .invalid origin is local to the app. The WebView2 loader, software notices and a separate profile for settings and scores live under `%LOCALAPPDATA%\CaspianSolo\CaspianRun`.

To test the Windows executable, run it with `--smoke-test` from an empty writable directory. It uses a separate WebView2 test profile there, captures menu and driving frames, checks throttle, pause and fullscreen, then exits with code 0 on success. This test writes diagnostic files to that directory.
