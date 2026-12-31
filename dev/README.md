# Oblivion Line

Open **Oblivion Line.html** at the project root in a browser with WebGL 2. Everything required to play is inside the file.

## Three routes

Each world has a crossing between two of its original obstacle sequences. Its location and length change between runs. Continue down the middle for the ordinary road, step onto either gold lift to take the high route, or drop through the blue opening. Sideways movement steers during a launch. The high road gives a 42% speed boost. A gold bar and ∞ indicate unlimited stamina from the first landing through the last jump. If you arrive winded you can still sprint. Your regular stamina and recovery clock resume as you drop back to the road.

Sprint and jump near the paired gold arrows. Press early to buffer a jump or hold to gain height. Steer in flight and release the direction to brake. The gold edges mark solid ground, cracks mark collapsing spans, and blue rims blink red before vanishing. Sprint over a spring's glowing rings for an automatic long jump. At higher difficulty the platforms narrow and the offset increases. Cracked platforms can move after the first loop, and fading platforms can move after the second.

Hold **C** or **Left Ctrl** to duck. On a touchscreen, hold **Crouch** while moving the stick. Watch for low ribs, wall shots and incoming objects underground. High blue strips indicate a duck and low red strips call for a jump. Direction cues point toward safe lanes. Blue markers lead to the return ramp. Some tunnels also have a gold lift under a shaft of daylight. This shortcut bypasses the final tunnel hazard. A missed lift still leaves the normal return open.

### Sliding and the road

Press crouch once at sprint speed for a 0.56 s slide. It uses existing momentum. Releasing the key lets you stand when the slide ends. Holding it keeps you crouched. Jumping cancels the slide, and a press up to 0.18 s before landing can start one on touchdown. Low hazards still hit you. Stamina follows the rules of your current route.

At the road exit, steer between the moving pillars and pick a side. Blue downward arrows mark the slide or duck lane, and red upward arrows mark the jump lane. The same blue cue appears on the final high landing. Look for amber bands on broken tree bridges in The Drowned Wood.

### Swimming and riding

The Temple Below replaces the tunnel lintel, traps and pool with four shoals. The current moves the swimmer forward. Steer with A/D, tap Space for a stroke, hold it to keep swimming up, release to sink, or dive with C or Left Ctrl. Touch uses Rise and Dive. Swim over the gold vent to stay in the trench or dive to the bottom of the vent for the high shortcut. The ramp restores running.

The Dead Signal adds 20 lanes (72 m) to the crossing while keeping the original 36 world lanes. Each upper line has three groups of jumps with wide landings between them. The hidden lift joins the first wide landing. Follow the gold arrows to the next takeoff. In the longer conduit, weave around moving walls and a rotor, crouch under the blue grid and jump the red one.

The Dead Signal equips a bike on the main road after the launch pads. Each ride has three pairs of incoming blocks. Pink lights along the road mark the second and third pairs. Its motor accelerates to 12.5–13.22 m/s depending on difficulty. Use Space to jump and steer with A/D on the ground or in flight. Sprint, crouch and slide are disabled until dismount. The final ground barrier requires a jump or a detour around its edge. The sky route still has its slide.

### Main-floor charges

These encounters replace the opening barricade and sweep on the main floor. The first attack tracks your position briefly. When the direction appears, step out of its path. The second has a separate warning. Jump as the low attack arrives or keep low until the high attack passes. On touch, the corresponding button lights up.

| World | Sidestep | Second pass |
| --- | --- | --- |
| The Bone Waste | Sandworm | Jump the exposed back |
| The Black Tide | Giant squid | Jump its sweeping tentacles |
| The Hollow Orbit | Falling spire | Duck under the orbiting stones |
| The Crimson Ascent | Spirit blades | Duck under the sword fan |
| The Temple Below | Reef shark | Duck under the rising shark |
| The Endless Loom | Loose spool | Jump the thread |
| The Dead Signal | Tall data block | Jump the low blocks |

### Bone Waste skulls

After the sandworm, both gaps between the moving frames get the same attack. The two skulls flanking your lane spring together and the third covers the other opening. Watch for blue eyes and downward arrows to slide or red eyes and upward arrows to jump. Use a fresh C, Left Ctrl or Crouch press on **Slide now**. Even a winded runner can slide under the 0.94 m clearance. On **Jump now**, hold Space or Jump. Stay between the frames after the skulls pass.

### Drowned Wood canopy and blooms

The crossing is 72 m longer than before. After the first parkour sequence or hidden lift, each of the three 11.8 m gaps needs a vine. Jump at a gold knot with Space or Jump. Steer as prompted with A/D or the stick, then straighten up. The vine lets go automatically. A fall feeds a bloom. The final slide and drop to the road are still safe when timed correctly.

Two violet flowers on opposite banks fire four thorns after the road hurdle. Jump the low shot, duck the high one and move sideways after a standard shot locks. The tips and particles are decorative. The glowing core uses the same moving-body collision test as a Crimson Ascent charm. The extended root hollow has closing roots, spikes and a charging creature.

The first two surface barricades in The Drowned Wood are replaced by a hanging bloom and a lateral bite. Watch for the amber warning and listen for the rustle. The jaws and HUD turn blue as the attack locks. Tap C, Left Ctrl or Crouch within the next 0.43 s. This timed dodge works without sprinting or stamina. A slide lowers the player to 0.80 m, below the 0.92 m bite. A held crouch alone is 1.04 m tall. A quick sidestep can also leave the locked bite area.

## Crimson Ascent

| Incoming charm | Response |
| --- | --- |
| Gold, low | Hold Space to jump or hold Jump on mobile. |
| Blue, high | Hold C, Left Ctrl or the Crouch button until the charm passes. |
| Violet, standard | Move sideways after launch or use solid cover. |

The bar under the warning fills as the attack approaches. The action lights up near impact. Bells can catch any of the three types if the bronze swings into the path. The bells themselves still kill on contact.

## Rebuild

The editable game lives in the adjacent `Oblivion Line` folder. With Node.js 26 installed, run these commands from this directory.

```powershell
npm.cmd ci
node build.mjs
```

The build embeds the source, library, licenses, fonts, textures and models into the standalone HTML. The modular `index.html` is for development with a local server.

## Tests

Run the following from this directory with Chrome installed. Browser tests use an offline context.

- `node live.mjs` opens the default menu and starts a run using the normal animation loop.
- `node check.mjs` exercises vertical dodges, movement, stamina, laser deaths, bell collisions, stereo sound, 36 layout and difficulty combinations, and the other worlds.
- `node touch.mjs` checks multitouch, cancellation and orientation changes and tap versus hold jump heights. It also slides under an overhead bar with a sprinting joystick and dodges the squid and shark attacks.
- `node replay.mjs` plays the inputs in `run-*.json` through the bundled game's simulation from spawn to the next world. Each run starts at simulation time zero. The Dead Signal replay also measures riding time, distance, all six waves and dismount. The recorded inputs use a 25 ms tick.
- `node offline-crossings.mjs` runs the branch tests against the standalone HTML. It starts at the approach, plays inputs through the crossing, and verifies the return to the road. It saves detailed results in `crossings.json`.
- `node keys.mjs` uses discrete keyboard events for both high lines on four Bone Waste layouts in Chrome.
- `node canopy.mjs` checks steering, missed grabs, falls, laser contact, the grip distance from the pivot and the four thorns at three update rates.
- `node canopy-view.mjs` checks keyboard play across both vine paths, flower bites and spike dodges in the offline game. Supply an output directory to capture frames.
- `node blooms.mjs` checks tracking, locked aim, vertical separation and early, late and missed reactions at three tick rates.
- `node bloom-view.mjs` follows both bites in Chrome. Supply an output directory to capture the charge, lock, strike and snap.
- `node trench.mjs` exercises swim controls, fish collisions, vent launches, laser deaths and normal exits at three tick rates.
- `node movement-view.mjs` uses keyboard events for the trench, bike and sandworm in Chrome. Optionally supply an output directory for screenshots.
- `node road-attacks.mjs` tests every charge and second pass, sound triggers, aim lock, missed and timed responses, and isolation from other routes.
- `node road-view.mjs` checks the prompts in offline Chrome. Supply an output directory to save first-person views and optionally list the world IDs to test.
- `node road.mjs` checks the outer edges of the road, moving pillars, fatal bar contacts, slide speed and jump cancellation.
- `node skulls.mjs` tests both Bone Waste lanes at three speeds, three difficulties and three frame rates. It checks early and delayed responses, incorrect dodges, missed inputs, sound and vertical clearance.
- `node skull-view.mjs` checks both skull warnings, keyboard dodges and missed inputs in the offline HTML. Pass an output directory to save first-person screenshots. The touch suite tests the corresponding button cues and dodges.
- `node wood-bridge.mjs` compares the rendered trunk bounds with their support, samples across each log and jumps the breaks at three tick rates with moving rams.
- `node movement.mjs` tests depleted stamina, buffered and late jumps, air reversal, moving platforms, disappearing spans, falls and laser contact.
- `node parkour.mjs 100` runs all three routes and recovery cases over 100 seeds per world with the generated collision data. It checks the tells, damage and evasions for each new attack. This test skips rendering and unrelated actors.
- `node route-perf.mjs` counts draw calls and triangles and times the crossing simulation at three viewpoints.
- `node full-runs.mjs` checks the recorded middle path in the source simulation.
- `node trials.mjs` exercises the same route inputs in a renderless copy for development.
- `node safety.mjs` checks standing clearance, jumping into ceilings, stacked hazard collisions, laser contact at each height, collapsed platforms, true pits, banks and returns.
- `./regression.ps1` compares the original generated obstacle sequences to the ones in this build across three difficulty settings per world. Keep the original ZIP at the project root for this test.
- `node routes-view.mjs desert` captures the approach, tunnel, shortcut, high route and safe drop in The Bone Waste.
- `node preview.mjs` and `node preview.mjs --touch` capture the warning in a staged encounter.

To regenerate an input recording in PowerShell, set `$env:WORLD='desert'` (or another world ID) and run `node search.mjs 5 3 8 4`. The search uses in-memory checkpoints in a separate simulation. Replay runs the chosen inputs on the actual HTML without checkpoints. A finite set of clears cannot establish that every possible seed and timing is survivable.
