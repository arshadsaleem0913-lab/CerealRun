# Oblivion Line

Open **Oblivion Line.html** at the project root in a browser with WebGL 2. Everything required to play is inside the file.

## Three routes

Each world has a crossing between two of its original obstacle sequences. Its location and length change between runs. Continue down the middle for the ordinary road, step onto either gold lift to take the high route, or drop through the blue opening. Sideways movement steers during a launch. The high road gives a 42% speed boost, and its cracked spans give way underfoot.

Hold **C** or **Left Ctrl** to duck. On a touchscreen, hold **Crouch** while moving the stick. Watch for low ribs in the tunnel and red sweeping beams above. Blue markers lead to the return ramp. Some tunnels also have a gold lift under a shaft of daylight. This shortcut bypasses the final tunnel hazard. A missed lift still leaves the normal return open.

## Crimson Ascent

| Incoming charm | Response |
| --- | --- |
| Gold, low | Hold Space to jump or tap Jump on mobile. |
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
- `node touch.mjs` checks multitouch, cancellation and orientation changes.
- `node replay.mjs` plays the inputs in `run-*.json` through the bundled game's simulation from spawn to the next world. Each run starts at simulation time zero. The recorded inputs use a 25 ms tick.
- `node offline-crossings.mjs` runs the branch tests against the standalone HTML. It starts at the approach, plays inputs through the crossing, and verifies the return to the road. It saves detailed results in `crossings.json`.
- `node trials.mjs` exercises the same route inputs in a renderless copy for development.
- `node safety.mjs` checks standing clearance, jumping into ceilings, stacked hazard collisions, laser contact at each height, collapsed platforms, true pits, banks and returns.
- `./regression.ps1` compares the original generated obstacle sequences to the ones in this build across three difficulty settings per world. Keep the original ZIP at the project root for this test.
- `node routes-view.mjs desert` captures the approach, tunnel, shortcut, high route and safe drop in The Bone Waste.
- `node preview.mjs` and `node preview.mjs --touch` capture the warning in a staged encounter.

To regenerate an input recording in PowerShell, set `$env:WORLD='desert'` (or another world ID) and run `node search.mjs 5 3 8 4`. The search uses in-memory checkpoints in a separate simulation. Replay runs the chosen inputs on the actual HTML without checkpoints. A finite set of clears cannot establish that every possible seed and timing is survivable.
