# Vertical routes in Oblivion Line

Open **Oblivion Line.html** in a WebGL 2 browser. No server or internet connection is required. The crossing adds 41 or 42 lanes to The Drowned Wood and The Dead Signal and 21 or 22 to each other world, with a clear approach and return. The original 36 lanes remain in order. A gold lift leads up, a blue opening leads below, and the middle remains open. Only some tunnels have a second lift.

## Verified runs

The table counts successful automated crossings in offline Chrome. Each clear began on the approach and returned to the middle level on foot before the crossing ended. The four intentional canopy deaths are counted separately. The two surface lifts were tested separately. The last two columns cover running past a lift and deliberately falling from the upper route to a clear middle landing.

| World | Middle | Upper, both sides | Tunnel to ramp | Tunnel to upper | Missed lift | Fall to middle |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| The Drowned Wood | 4 | 8 | 4 | 3 | 4 | 0 |
| The Bone Waste | 4 | 8 | 4 | 3 | 4 | 4 |
| The Black Tide | 4 | 8 | 4 | 3 | 4 | 4 |
| The Hollow Orbit | 4 | 8 | 4 | 3 | 4 | 4 |
| The Crimson Ascent | 4 | 8 | 4 | 3 | 4 | 4 |
| The Temple Below | 4 | 8 | 4 | 3 | 4 | 4 |
| The Endless Loom | 4 | 8 | 4 | 3 | 4 | 4 |
| The Dead Signal | 4 | 8 | 4 | 3 | 4 | 4 |
| **Total** | **32** | **64** | **32** | **24** | **32** | **28** |

Tested seed and difficulty pairs were 3 at 0, 5 at 1.8, 8 at 2.2, and 11 at 0.6. The layouts include mirrored entries and two crossing lengths. Seed 8 had a normal tunnel exit only. All 216 checks passed at the first starting phase, with 212 clears and four intended flower bites. Each high route had to visit every intermediate platform and the final landing. Falling to the road counted only in the separate fall tests. Each attempt began with an 18 m laser lead. The latest crossing ended 49.2 m before the gate in this sample.

Average crossing times were 9.03 s above, 11.19 s through the shortcut, 13.62 s on the road and 15.20 s in the tunnel. These are simulation times for the recorded steering policy. They exclude restarts. The controller knows the collision geometry and cannot measure human reaction time.

Separate full-length runs went from spawn through the exit gate in each world using the middle path on seed 5. The player crossed moving platforms, hazards and the new stretch under normal stamina, one-hit death and laser rules. The Crimson Ascent run encountered all three charm heights.

## Parkour and hazards

- A separate simulation used all eight worlds, seeds 1–100, difficulty values from 0 to 2.2, 40/60/90 Hz steps, and selected later-loop combinations. All 5,120 checks passed with 5,020 clears and 100 deliberate flower bites. The tests covered upper, tunnel, shortcut, middle, missed launch and fall cases, using the player movement code. This excludes rendering and unrelated enemies. Each of the seven platform sequences appeared. All 28 upper and underground attack variants were checked for advance warning, a hit, an escape and separation from the road.
- Held jumps peaked at 1.12 m and taps at 0.61 m on a level Bone Waste landing. The player could sprint while winded, jump late or buffer a jump, reverse direction in flight, ride moving supports, fall through a fading span and resume normal stamina after leaving the high route.
- Discrete keyboard events in the standalone game cleared both high lines in The Bone Waste on seeds 3, 5, 8 and 11 at difficulty 1.8. The controller adjusted its steering every 100 ms.
- Before the main-floor attack update, Chrome with software WebGL at the low tier, 640 × 360, seed 5 in The Bone Waste, counted 362, 335 and 328 draw calls on approach, above and below. The earlier parkour build counted 344, 289 and 282 at the same three views. The additional hazards increased triangle counts by less than 1% in these views. Median times for the route update and collision queries were 6.7, 7.3 and 5.4 microseconds on the last run. Frame rates on physical GPUs and phones remain unmeasured.

## Longer crossing in The Dead Signal

The bike road, elevated paths and conduit gained 72 m. Comparisons against the previous build covered 60 seeds per world, both at the start of a run and after another world. Across the 120 Dead Signal layouts, the crossing entrance stayed fixed, the gate moved 72 m farther away and the 36 original lanes retained their order and spacing on both sides of the crossing. The other 840 layouts kept their original lengths.

On seed 5 the keyboard replay rode 130.18 m in 10.45 s, passed all six waves, dismounted and entered The Drowned Wood at 280.43 m after 29.25 s. The four offline middle crossings each used four jumps including the barrier. Eight elevated runs traversed all ten platforms per line. The three shortcut runs continued through the remaining two groups of jumps.

In the first simulation, 16 shortcut runs turned before the next landing began and two upper runs fell short on steep diagonals. The turn cue and test inputs now wait until the decks meet. The extra platforms use smaller height changes. A separate 350-seed simulation cleared both elevated lines, the bike, the tunnel, missed launches, falls and the 156 available shortcuts.

On seed 5 with low graphics at 640 × 360, the approach increased from 332 to 345 draw calls and from 260,868 to 316,640 triangles. Over the long covered straight the renderer skipped 792 hidden tunnel pieces. The road view at 51 m drew 251,212 triangles. All four layouts restored the decorations at the openings and in the tunnel. These measurements use software WebGL in Chrome. Physical mobile performance remains untested.

## Leaping skulls in The Bone Waste

Across both gaps, seeds 3, 5, 8 and 11, difficulty values 0, 1.2 and 2.2, and 40, 60 and 90 Hz updates, the test runner cleared 216 jumps and 216 slides. It ran, sprinted or approached winded and reacted either immediately or after 180 ms. All 432 wrong or missing inputs resulted in a skull hit. An earlier version caught 48 delayed jumps at slower speeds. Starting the leap earlier and narrowing its collision depth fixed those cases.

Offline Chrome cleared both attacks with keyboard events and with emulated multitouch while steering forward. The keyboard test also confirmed that missing either dodge was lethal. A full seed 5 keyboard replay cleared The Bone Waste in 31.825 s and entered The Black Tide. These are automated runs. The touch controls have not been tested on a physical phone.

## Swimming, bike and sandworm

- In The Temple Below, automated swimming tests cleared 36 normal exits and 27 vent launches across four seeds, three difficulties and three tick rates. All 36 swimmers who drifted without dodging were hit. A tap lifted the swimmer, release allowed them to sink, and diving accelerated their descent. The laser still killed the swimmer. The four offline tunnel times ranged from 10.40 to 10.98 seconds.
- In The Bone Waste, the old runner clipped the enlarged sandworm at frame 608. A wider sidestep cleared its mouth. The new recording also jumped the exposed back and reached the gate.
- Chrome touch emulation checked Rise, Dive, the return to Jump, hiding Crouch on the bike, steering and jumping together.

## Main-floor attacks

The new charges in the seven worlds outside The Drowned Wood passed 972 simulated dodges. The runner reacted either immediately or after 310 ms for a sidestep and 180 ms for a jump or crouch. All 486 intentional misses resulted in a hit. The checks used 40, 60 and 90 Hz ticks, three difficulties, and running, sprinting and winded starts. The tests checked the warning sounds and locked trajectory. Neither the tunnel nor the high path triggered a charge in 324 isolation checks.

In offline Chrome with touch emulation, the runner steered away from the giant squid, jumped the sweeping tentacles and cleared both sharks by steering and ducking. The matching touch button lit up for each second pass and cleared afterwards. A first-person check caught black silhouettes in The Hollow Orbit. Making the sky calculation safe for negative inputs restored lighting on the road, spire and stones.

## Drowned Wood vines and thorns

The crossing gained 72 m. Across 120 generated layouts, the original 36 lanes and approach kept their spacing and the gate moved 72 m farther away. The 189 offline cases outside this world matched the previous recordings. Each of eight canopy runs and three shortcut runs crossed all three vine gaps and slid under the final bar. The upper routes took 14.92 to 15.33 seconds. A seed 5 run cleared the main road and entered The Bone Waste after 39.55 seconds.

The six vines across both lines were tested at 40, 60 and 90 Hz on four layouts. All 216 correctly steered trials landed. Skipping the grab, steering the wrong way or never steering produced 216 flower bites. The laser killed 72 swinging players. Four shots per crossing gave 192 successful vertical and lateral dodges and 96 hits when no dodge was attempted. The test checked locked aim, sounds and separation from the other routes.

The offline keyboard test crossed both lines, starting on the first vine deck. The touch test crossed three consecutive gaps and dodged each thorn height. Early touch replays missed a vine and a sideways dodge when the simulation advanced before the stick input arrived. Waiting for Chrome to deliver each stick movement fixed the replay. No physical phone was used.

In the seed 5 approach view at 640 × 360 with low graphics, Chrome drew 1,468,222 triangles in 448 calls before the extension. The longer layout initially drew 2,181,856 triangles. Replacing chains of overlapping spheres and cylinders with continuous curved roots brought that down to 1,644,256 triangles in 404 calls. Chrome used software WebGL. Physical phone frame rates remain unmeasured.

## Drowned Wood ambushes

The two tracking bites now take the place of the first hurdle and the central sweeping beam. In the original input replay the runner jumped and was caught by the first plant. With timed dodges the updated seed 5 recording cleared the world in the offline HTML. All four offline middle-route cases used two slides.

Separate checks covered both plants, three difficulty settings, 40/60/90 Hz physics steps and running, sprinting and winded players. The warning preceded the blue cue by at least 0.8 s. The bite landed 0.43 s after aim locked, with a 0.095 s contact window. All 162 timed slide attempts and 54 late sidesteps cleared. The plants caught all 108 early or missed reactions. The checks also verified cover below the road and clearance on the canopy. These are automated input checks.

## Main floor, slides and log bridges

- All 64 high-route crossing runs used a slide. All eight discrete keyboard runs slid beneath the high bar. The touch test also cleared it using the sprint stick and Crouch button in Chrome emulation.
- Negative tests in each world ran straight into the moving pillars and the overhead sweeps, attempted a slide through the low bar and tried to run through the first charge at five positions. The charge hit the runner at all five positions in each of the seven worlds that use it. The first tracking bite caught the undefended runner in The Drowned Wood. The pillars, standing hits and low-bar contacts were lethal. A slide passed under the high bars and a jump interrupted a slide.
- In The Drowned Wood an early measurement found a 12 m collision box with 22.87 m of rendered bark. The correction keeps each cross-section perpendicular to the length axis, then adds the bend. Tests compared actual transformed mesh bounds to the walkable surfaces and checked 12,960 support points on 15 broken bridges and five intact ones. All 45 jumps across the deliberate gaps cleared with the rams moving, trying different start times at 40, 60 and 90 Hz.

## Failures during development

The original straight crossing replay ran into a moving pillar. The new recordings steer through an opening. One of the first 216 offline runs with these hazards died to a charm while jumping the low side of the exit. The Crimson Ascent now reserves a short window around that choice when scheduling a shot. The rerun cleared every case without retries.

Three of the first 216 crossings failed. The runner stood up inside two laser grids and a moving ceiling. The warning now lasts to the back edge of a moving hazard, and the runner crouches until clear. One full Black Tide replay drowned after a change to momentum on late jumps. The new carry behaviour now applies only to elevated supports.

An early 90 Hz test stopped sprinting too soon because its clock counted frames. Two of the first eight discrete keyboard runs turned toward the next landing too early and fell to the road. Steering later in the takeoff stride cleared both without widening the platforms. A live menu check also caught a shader compilation error when switching worlds. The game now detaches obsolete scenes immediately and releases their materials after compilation finishes.

## Other checks

- Each world passed the roof clearance, stacked hazard, moving tile, terrain boundary, true pit, ramp return and laser checks. The laser was lethal at all three elevations. With an 18 m initial lead it caught an idle player above The Bone Waste in 5.63 s.
- The Crimson Ascent passed the jump, crouch, sidestep and bell tests, including moving mesh intersections, directional sound and failed dodges.
- Keyboard movement, mouse look and crouching worked in the offline game. Chrome touch emulation covered simultaneous movement and crouching, pointer cancellation, device rotation, release, the unlimited stamina display and variable jump heights.
- The original lane sequence, velocity, placement of obstacles in the lane plan and set sizes matched the supplied archive on three seeds per world.

The verification covered selected layouts and automated input sequences. No physical phone or tablet was used. The tests do not establish that every procedural seed is clearable or that every approach to a moving hazard is safe. The route scripts and recording instructions are in README.md. Per-run measurements are in crossings.json.
