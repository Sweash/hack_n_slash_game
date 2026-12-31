# OVERDUE

A bullet heaven about collecting debts from the damned. Survive 20 minutes, settle the Auditor, or keep going without an end.

## The registry

The lobby is a walkable office with nine buildings.

| Building | Purpose |
| --- | --- |
| Dungeons | Four departments with their own rules, and case levels without a maximum |
| Arena | Closed ring, double speed, endless waves |
| Boss Hunt | Sign 18 forms, settle one boss, take equipment home. Endless tiers |
| Altar | Permanent upgrades for fees |
| Pylons | Choose what charged pylons give in the field |
| Rituals | Voluntary difficulties for more fees |
| Staff Room | Four heroes |
| Wardrobe | 28 pieces of equipment that stay |
| Library | The guide with all rules, values, tools, seals and rivals |

Altars, pylons and ritual circles also stand in the field during a shift. Arrows at the edge show the way.

## Play

Build the game and open `dist/index.html`. It is one file and runs offline in a current browser.

| Input | Effect |
| --- | --- |
| WASD, arrows, held mouse button or finger | Walk. Tools work by themselves |
| 1 to 9 or click | Sign a form |
| H, T, X, R | Shelve, sign twice, shred, redraw |
| C | Skip a level for a snack, or leave a seal |
| Q, F, E | Auto sign, what it prefers, auto walk |
| G | Wardrobe, in the lobby |
| Esc | Menu: character with values and armor, guide, end the shift, quit |
| M | Mute. The slider sets the volume |

Shelved forms gain 15% per level until you sign them. Signing an older form does not raise the tier of its owner. Every fifth tier counts double.

## Build and test

Needs Blood 0.0.28, Clang 16 or newer, wasm-ld and Node.js 18 or newer.

```sh
blood check && blood lint && blood test
node tools/build.mjs
node tools/smoke.mjs
node tools/balance.mjs 6
node tools/balance.mjs 6 auto 12 '' arena
```

`balance.mjs` plays whole runs with both switches on and prints how they end. For late parts of a run in the browser, add `#tempo=20` to the address.

## Structure

| File | Content |
| --- | --- |
| `game/content.blood` | All values and tables |
| `game/world.blood` | State and flow of a run |
| `game/forms.blood` | Forms, tiers, shelf, stamps, writs, auto sign |
| `game/lobby.blood`, `game/view_lobby.blood` | Lobby, buildings, menus, modes and rituals |
| `game/sites.blood` | Altars, pylons and circles in the field, steam vents |
| `game/gear.blood`, `game/seals.blood` | Equipment and wardrobe, seals and clauses |
| `game/guide.blood` | Texts and pages of the guide |
| `game/tools.blood` | Tools and hits |
| `game/crowd.blood` | Enemies, grid, drops, auto walk |
| `game/view.blood`, `game/draw.blood`, `game/layout.blood` | Drawing and places of buttons |
| `web/` | Browser host, figures and sounds |

Figures and sounds were made for this game. There are no external assets. See the [design brief](../docs/design.md).
