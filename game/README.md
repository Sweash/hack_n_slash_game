# OVERDUE

A bullet heaven about collecting debts from the damned. Survive 20 minutes, settle the Auditor, or keep going without an end.

## The registry

A career starts with two open buildings. Lost people, things and deeds open the rest, 63 unlocks in all. The sandbox in the start menu has everything open and its own save.

The lobby is a walkable office with ten buildings.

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
| Smithy | Temper worn pieces for fees, without a maximum |
| Library | The guide with all rules, values, tools, seals and rivals |

Altars, pylons, ritual circles, guarded chests and rune stones also stand in the field during a shift. Arrows at the edge show the way. About once a minute a special crowd is announced. Bosses, brutes and monks warn on the ground before they strike.

## Play

Build the game and open `dist/index.html`. It is one file and runs offline in a current browser.

| Input | Effect |
| --- | --- |
| WASD, arrows, held mouse button or finger | Walk. Tools work by themselves |
| 1 to 9 or click | Sign a form |
| H, T, X, R | Shelve, sign twice, shred, redraw |
| C | Skip a level for a snack, or leave a seal or a rune |
| Q, F, E | Auto sign, what it prefers, auto walk |
| G | Wardrobe, in the lobby |
| Esc | Menu: character with values and armor, guide, settings, end the shift, quit. Also while a form waits |
| M, V | Mute, full screen. The same buttons, a volume slider and the menu are in the lower right corner |

A gamepad works everywhere, and the key caps on the screen then show its buttons: stick, A to confirm, B for back, X shelve, Y redraw or next seal, LT twice, RT shred, Select to skip, LB auto sign, RB auto walk.

Settings hold the quality of the picture, screen shake and damage numbers. A shift pauses by itself when its window is hidden or loses the keyboard.

Shelved forms gain 15% per level until you sign them. Signing an older form does not raise the tier of its owner. Every fifth tier counts double.

Every tool holds one rune, which changes what its hits do. Thirty case files pay fees, and some give a gift at every start.

## Build and test

Needs Blood 0.0.28, Clang 16 or newer, wasm-ld and Node.js 18 or newer.

```sh
blood check && blood lint && blood test
node tools/build.mjs
node tools/smoke.mjs
node tools/fuzz.mjs 60 15000
node tools/menus.mjs forms,gear heavy
node tools/shots.mjs boss3-1,arrival 1600
node tools/usage.mjs
node tools/sounds.mjs
node tools/balance.mjs 6
node tools/balance.mjs 6 auto 12 '' arena
node tools/balance.mjs 6 veteran
node tools/probe.mjs runes 6
node tools/probe.mjs career 4
node tools/career.mjs 2 15
```

`menus.mjs` takes pictures of menus into `dist/menus`, all of them without a name. `heavy` shows extreme numbers, `empty` a new player. `shots.mjs` plays the real game to a moment and takes a picture into `dist/shots`, `QUALITY=low` shows the lowest level. `balance.mjs` plays whole runs with both switches on and prints how they end. `veteran` lets auto walk play like a practiced human. `fuzz.mjs` plays with random input and damaged saves until something breaks. `probe.mjs` compares forced builds and plays careers of many shifts, its first lines list everything it can measure. `usage.mjs` plays like a person with keys, mouse and a pretended gamepad, checks every button, all window sizes, storage, sound and settings, and takes pictures into `dist/usage`. `career.mjs` plays careers from the first shift and lists what every shift opens. For late parts of a run in the browser, add `#tempo=20` to the address.

## Structure

| File | Content |
| --- | --- |
| `game/content.blood` | All values and tables |
| `game/world.blood` | State and flow of a run |
| `game/forms.blood` | Forms, tiers, shelf, stamps, writs, auto sign |
| `game/lobby.blood`, `game/view_lobby.blood` | Lobby, buildings, menus, modes and rituals |
| `game/unlocks.blood`, `game/view_goals.blood` | Career, unlocks, finds, rank, their views and the smithy |
| `game/sites.blood` | Altars, pylons and circles in the field, steam vents |
| `game/gear.blood`, `game/seals.blood` | Equipment and wardrobe, seals and clauses |
| `game/settings.blood` | Settings, their view and their storage |
| `game/guide.blood` | Texts and pages of the guide |
| `game/tools.blood`, `game/runes.blood` | Tools and hits, runes |
| `game/crowd.blood` | Enemies, grid, drops |
| `game/bosses.blood` | Attacks of bosses, brutes and monks with their warnings |
| `game/events.blood` | Announced crowds, chests, finds, things that break |
| `game/walk.blood` | Auto walk |
| `game/cases.blood` | Case files, statistics, hints |
| `game/particles.blood` | Visual particles with their own random numbers |
| `game/icons.blood` | Icon and figure numbers, directions |
| `game/view.blood`, `game/draw.blood`, `game/layout.blood` | Drawing and places of buttons |
| `game/view_parts.blood` | Shared parts of every menu: headlines, buttons, values, seals of wax |
| `game/view_cards.blood` | Forms, writs, equipment, seals and runes to choose from |
| `game/view_menus.blood`, `game/view_buildings.blood` | Start, pause and result, inside of the buildings |
| `game/view_pages.blood` | Character, wardrobe, case files and guide |
| `game/example.blood` | Filled worlds for pictures of the menus |
| `web/` | Browser host, loading screen, controls in the corner, figures and sounds |

Figures and sounds were made for this game. There are no external assets. See the [design brief](../docs/design.md).
