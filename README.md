# Caspian Run

**Caspian Solo · Ultimate AI Game Hackathon · 3D prototype v0.2**

Drive a custom orange coupe across a night harbor. Five drops, three bridges, ninety seconds. A pursuit car follows you while an interceptor tries to learn where you will turn.

![Caspian GT on the bridge, rendered from the game's 3D scene](docs/bridge.jpg)

## Play locally

Use Node.js 22.14+ and a browser with WebGL 2. No packages, accounts, API keys or paid services are needed to play.

```sh
git clone https://github.com/etikhacker/caspian-run.git
cd caspian-run
npm start
```

Open [the local game](http://127.0.0.1:5173/). Serve the folder over HTTP so the browser can load ES modules. On Windows you can also run `play.cmd` in the extracted folder, then open the address shown.

## First run

Start the shift and drive straight to the first diamond. The coupe accelerates automatically. Tap a direction **before** a junction to queue your next legal turn. If the road ends, choose a new direction. Follow the amber line on the north-up map. Avoid red markers and watch for the pink interception prediction.

| Action | Input |
| --- | --- |
| Start, resume or retry | Enter |
| Turn in chase view | A / D or left / right relative to the car |
| Continue forward or reverse | W / S or up / down in chase view |
| Switch to overhead map controls | C or Camera |
| Select a compass direction in overhead view | WASD or arrow keys |
| Brake | Hold B |
| Boost through a patrol | Space |
| Pause or resume | P or Escape |

Touch buttons are provided for mobile devices. Landscape is recommended. Nitro takes five seconds to recharge and each drop refills it immediately. Three collisions end the run. A third unit arrives after your third drop. Your fastest finish stays on this device.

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

The interceptor records counts of outgoing directions at each junction and weights frequently traveled edges. It predicts up to three junctions ahead when prior observations support a prediction. Shortest-path routing, avoidance of immediate reversals and a congestion penalty then guide pursuit. This lightweight policy runs locally and forgets the route when the player starts a new run.

OpenAI Codex assisted with game design, programming, Blender scripting and tests. ElevenLabs generated the original nitro effect in `assets/nitro.mp3` using the Sound Effects v2 model. The selected take was trimmed and faded for the boost. Other sound effects and the engine are synthesized locally. There is no music track or live inference API.

## Model and builds

![Original car rendered in Blender](docs/model.jpg)

Open [CaspianGT.blend](assets/CaspianGT.blend) in Blender to inspect the 89 objects. The runtime uses millimetre-quantized vertices in `assets/coupe.js`. To regenerate both files from the procedural source, run the command below from the repository root. **This overwrites the model and export.** Back up manual Blender edits first.

```sh
blender -b --factory-startup --python-exit-code 1 --python tools/build_car.py
npm test
npm run build
```

Blender 5.3.1 was used for authoring. Only the last two commands are needed to test and build. The static output in `dist/` can be hosted at a domain root or a subdirectory. The editable Blender file and documentation images stay out of the browser build.

## Prototype scope

One handcrafted port and one route. Steering is assisted on a road graph with acceleration, braking and queued turns. The preview frames show the 3D scene rendered offscreen, without the HTML interface. Browser and mobile playtesting remain outstanding.
