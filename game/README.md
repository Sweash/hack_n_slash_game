# OVERDUE

A bullet heaven about collecting debts from the damned. Survive 20 minutes, settle the Auditor, or keep going without an end.

## Play

Build the game and open `dist/index.html`. It is one file and runs offline in a current browser.

| Input | Effect |
| --- | --- |
| WASD, arrows, held mouse button or finger | Walk. Tools work by themselves |
| 1 to 9 or click | Sign a form |
| H, T, X, R | Shelve, sign twice, shred, redraw |
| C | Skip a level for a snack. On the title: pawn the uniform |
| Q, E | Auto sign, auto walk |
| Esc | Case file with all values. X ends the run there |
| M | Mute. The slider sets the volume |

Shelved forms gain 15% per level until you sign them. Signing an older form does not raise the tier of its owner. Every fifth tier counts double.

## Build and test

Needs Blood 0.0.28, Clang 16 or newer, wasm-ld and Node.js 18 or newer.

```sh
blood check && blood lint && blood test
node tools/build.mjs
node tools/smoke.mjs
node tools/balance.mjs 6
```

`balance.mjs` plays whole runs with both switches on and prints how they end. For late parts of a run in the browser, add `#tempo=20` to the address.

## Structure

| File | Content |
| --- | --- |
| `game/content.blood` | All values and tables |
| `game/world.blood` | State and flow of a run |
| `game/forms.blood` | Forms, tiers, shelf, stamps, writs, auto sign |
| `game/tools.blood` | Tools and hits |
| `game/crowd.blood` | Enemies, grid, drops, auto walk |
| `game/view.blood`, `game/draw.blood`, `game/layout.blood` | Drawing and places of buttons |
| `web/` | Browser host, figures and sounds |

Figures and sounds were made for this game. There are no external assets. See the [design brief](../docs/design.md).
