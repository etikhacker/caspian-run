# Caspian Run · Unity 6.7 LTS

This directory contains the Windows port of the original harbor game. The web and WebView2 targets remain in the repository root. A Windows player from this project requires its entire output folder.

## Getting started

Use Windows x64, Unity Hub with a licensed **6000.7.1f1** Editor, its built-in URP 17.7.0 packages and Node.js 22. Clone the full repository. From the repository root run `node Unity/prepare.mjs` before opening the **Unity** directory in Hub. The asset converter reads the same Blender exports, port generator and road graph as the web game. Regenerate after changing any of these inputs.

The additional cabin, steering wheel, taxi, wagon, sedan and street wheels are included in `Unity/Models/night.mesh.gz`. The shared vehicle source is `tools/quay/fleet.py`. For cockpit changes, edit `Unity/Models/build_night.py`, then run `blender --background --factory-startup --python-exit-code 1 --python Unity/Models/build_night.py` with Blender 5.3 from the repository root. Run `node Unity/prepare.mjs` again. The packed model data contains indexed triangles in units of 0.1 mm with per-part tints and material IDs.

On first import the editor creates the Forward+ renderer, linear lighting settings and Port scene under Assets/Generated. If the editor has another scene open, choose **Caspian → Prepare port**, then open Port and press Play. Scene objects are created at runtime. Choose **Caspian → Test and build Windows** (Ctrl+Alt+T) to verify driving in Play Mode before building. To build directly, use **Caspian → Build Windows x64** or close the editor and run the following in PowerShell.

```powershell
.\Unity\check.ps1
.\Unity\build.ps1
.\Unity\Builds\Win64\CaspianRun.exe -portSmoke -logFile "$PWD\Unity\Builds\Smoke.log"
```

For a nonstandard Editor location use `build.ps1 -Editor 'D:\Unity\Editor\Unity.exe'`. Check Windows.log for build errors, Smoke.log for the RoadTest result and Win64/RoadTest.png for the frame. Smoke mode starts a delivery run, accelerates, applies the handbrake in a turn, checks for a visible frame, resets on the approach to the first drop, confirms a moving patrol and a successful delivery, then exits with code 0 on success. Smoke mode also writes Port-1.png (open water), Port-2.png (canal), Port-3.png (street facades), Port-4.png (cockpit), Port-5.png (wet road), Port-6.png (clear weather) and Port-7.png (patrol wheels) beside the test frame. It checks seven upright boats, civilian traffic movement, the active rain system and reflection target, cockpit steering and the return to clear weather, initial spawn clearance, patrol wheel rotation and changes to tire grip. Run without flags to play.

## Repeatable driving checks

Launch the Windows player with `-driveTrial -screen-width 1280 -screen-height 720 -screen-fullscreen 0 -logFile drive.log` for one full round. The test driver uses steering and pedal input, with the normal traffic, timer, damage and patrol rules. It exits with code 0 for five deliveries or 1 if the run ends early. Use `-clearTrial` to start on dry pavement. Escape stops the trial.

Replace `-driveTrial` with `-portSoak` for a 600-second real-time test after a five-second warm-up. Every 20 seconds it switches the camera. The game resets the round in place after a win or loss. The log reports cumulative Update intervals including resets, each reset cost, time until the next Update and individual intervals above 50 ms. The 1% low is 1000 divided by the mean duration in milliseconds of the slowest 1% of frames. The measurements use CPU-side frame intervals.

Use `-restartProbe` for five back-to-back resets at five seconds of driving per round. An incomplete reset exits with code 3. All three modes accept `-trialSpeed 16.5` to request a top speed in m/s. A different route, speed or start delay changes encounters with patrols.

Pressing R returns to the menu using the same reset path. The harbor, lighting, traffic objects, cameras and up to three patrol cars stay allocated. Input, wheel speeds, gearbox, skid effects, collision immunity, visits, patrol routes and traffic positions reset. The harbor mesh pack is decompressed with buffered reads on initial load.

## Controls

| Key | Action |
| --- | --- |
| Enter / F | Five deliveries in 90 seconds / free drive |
| W A S D or arrows | Accelerate, steer, brake and reverse |
| Space or B | Rear handbrake. Turn in at speed, release and countersteer |
| Shift | Boost |
| C / T | Cycle chase, overhead and cockpit views / recover at the nearest junction |
| V | Switch rain, road grip, reflections, windscreen effects and tire spray on or off |
| P / R / Esc | Pause / restart / exit |

## Implementation

- **Car** couples a 1370 kg rigid body to four sprung WheelColliders. The rear axle receives torque through a six-speed automatic. Wheel pose is sampled after physics. The handbrake changes rear tire grip independently of the service brakes.
- **RoadMap** learns directed junction visits for the current run. **Pursuit** uses a speed-dependent lookahead and brakes before bends. Police share the player's vehicle controller. A third patrol joins after delivery three.
- **Harbor** loads a compressed binary mesh pack once and shares geometry across instances. Roads and guardrails use simplified box colliders. **Night** configures camera, lights, a single reflection probe, particles, bloom and ACES. **HarborLit** uses vertex material IDs, procedural normals, water displacement and stylized shore reflections. Water has no fluid simulation.
- **Traffic** runs ten civilian vehicles on three right-hand circuits in both modes. Each uses a kinematic body with a box collider, distance-based steering around corners, rotating wheels and a forward box cast for braking. Civilian vehicles stay on their routes after a collision.
- **Weather** draws the street reflection into a 512 x 288 render texture before the main view. Turning rain off disables the reflection camera. Tire grip changes progressively over 1.18 seconds when rain starts and recovers over 2.08 seconds after it stops. The player and patrols share the same WheelCollider grip curve. Civilian traffic also slows and brakes earlier.
- **Cockpit** shows speed, engine revs and steering input on the dashboard. The small console map is decorative. Use the HUD radar for navigation.
- **Waterfront** moves four launches around the outer piers. Their pitch and roll use the same wave coefficients as the shader. Keep Height and Swell in sync when tuning the sea. The converter in waterfront.mjs adds shoreline geometry, building details and a finer water grid around the docks. The shader adds changing room lights, foam and wakes.
- The standalone C# checks verify the converter, map connectivity, wheel pivots, learning and drivetrain math. They do not cover the Unity physics solver, visual quality or frame rate.
