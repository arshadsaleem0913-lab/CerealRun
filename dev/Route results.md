# Three routes through Oblivion Line

Open **Oblivion Line.html** in a WebGL 2 browser. No server or internet connection is required. The crossing adds 21 or 22 lanes to each world, with a clear approach and return. The original 36 lanes remain in order. A gold lift leads up, a blue opening leads below, and the middle remains open. Only some tunnels have a second lift.

## Verified runs

The table counts successful automated crossings in offline Chrome. Each run began on the approach and had to return to the middle level on foot before the crossing ended. The two surface lifts were tested separately. The last two columns cover running past a lift and deliberately falling from the upper route to a clear middle landing.

| World | Middle | Upper, both sides | Tunnel to ramp | Tunnel to upper | Missed lift | Fall to middle |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| The Drowned Wood | 4 | 8 | 4 | 3 | 4 | 4 |
| The Bone Waste | 4 | 8 | 4 | 3 | 4 | 4 |
| The Black Tide | 4 | 8 | 4 | 3 | 4 | 4 |
| The Hollow Orbit | 4 | 8 | 4 | 3 | 4 | 4 |
| The Crimson Ascent | 4 | 8 | 4 | 3 | 4 | 4 |
| The Temple Below | 4 | 8 | 4 | 3 | 4 | 4 |
| The Endless Loom | 4 | 8 | 4 | 3 | 4 | 4 |
| The Dead Signal | 4 | 8 | 4 | 3 | 4 | 4 |
| **Total** | **32** | **64** | **32** | **24** | **32** | **32** |

Tested seed and difficulty pairs were 3 at 0, 5 at 1.8, 8 at 2.2, and 11 at 0.6. The layouts include mirrored entries and two crossing lengths. Seed 8 had a normal tunnel exit only. The test runner tried different starting phases of the moving obstacles where needed. Each attempt began with an 18 m laser lead. The latest crossing ended 49.2 m before the gate in this sample.

Crossing times averaged 11.55 s for the middle, 8.48 s for the upper route, 11.69 s for the lower route and 9.63 s for the shortcut. These are simulation times for the tested steering inputs. They exclude restarts.

Separate full-length runs went from spawn through the exit gate in each world using the middle path on seed 5. The player crossed moving platforms, hazards and the new stretch under normal stamina, one-hit death and laser rules. The Crimson Ascent run encountered all three charm heights.

## Other checks

- Each world passed the roof clearance, stacked hazard, moving tile, terrain boundary, true pit, ramp return and laser checks. The laser was lethal at all three elevations.
- The Crimson Ascent passed the jump, crouch, sidestep and bell tests, including moving mesh intersections, directional sound and failed dodges.
- Keyboard movement, mouse look and crouching worked in the offline game. Chrome touch emulation covered simultaneous movement and crouching, pointer cancellation, device rotation and release.
- The original lane sequence, velocity, placement of obstacles in the lane plan and set sizes matched the supplied archive on three seeds per world.

The verification covered selected layouts and automated input sequences. No physical phone or tablet was used. The tests do not establish that every procedural seed is clearable or that every approach to a moving hazard is safe. The route scripts and recording instructions are in README.md. Per-run measurements are in crossings.json.
