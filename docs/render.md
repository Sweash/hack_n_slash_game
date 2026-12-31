# Rendering contract

Blood simulates and describes, the host draws with WebGL 2. The game writes one drawing list per frame with 8 numbers per entry (`DRAW_STRIDE`), plus the texts in the same order as the text entries. World and interface use logical coordinates of 960 x 540. The host scales them to the real canvas (up to 2x device pixels).

`[shape, x, y, a, b, extra, color 0xRRGGBB, alpha]`

| Shape | Name | a | b | extra |
| --- | --- | --- | --- | --- |
| 0 | rect | width | height | angle |
| 1 | circle | radius | | |
| 2 | text | size | align 0 left, 1 center, 2 right (add 10 for the heading font) | greatest width, 0 = none. The font shrinks to fit |
| 3 | ring | radius | thickness | |
| 4 | sprite (old, removed at the end) | size | number | angle |
| 5 | glow, additive | radius | | |
| 6 | cone, additive | radius | opening | direction |
| 7 | model from the atlas, x and y are the point on the ground | scale | figure number | direction + 8 * frame + 1024 * flags |
| 8 | icon | size | icon number | angle |
| 9 | light, only affects ground and models | radius | strength | 0 steady, 1 flickers |
| 10 | layer: following entries belong to layer a | 0 ground, 1 lit world, 2 effects without light, 3 interface | | |
| 11 | panel | width | height | style |
| 12 | decal flat on the ground from the atlas | scale | figure number | angle |
| 13 | particle | size | kind 0 spark, 1 smoke, 2 ink, 3 paper, 4 ember, 5 coin, 6 magic | angle |
| 14 | ground | place number, 6 = lobby | ambient light 0 to 1 | seconds. x and y are the camera, color is the tint of the ambient light |
| 15 | paragraph, wrapped by the host | size | align | width |
| 16 | beam from x, y | length | width | angle |
| 17 | arc slash, additive, bright front edge | radius | opening | direction |
| 18 | shockwave, bends and brightens the picture | radius | thickness | strength |
| 19 | bar | width | height | share 0 to 1 |
| 20 | danger, warning of an attack | radius or length | half thickness of a line, half opening of a sector | angle. `color` is form * 1024 + share in thousandths, form 0 circle, 1 line, 2 sector |
| 21 | patch, flat effect | radius | style + share * 0.99: 0 fire, 1 web, 2 frost, 3 ring with progress, 4 spikes | seed |
| 22 | flame, x and y are its foot | height | width | seed |
| 23 | lightning with branches | length | width | angle |
| 24 | printed tape | length | half thickness in whole pixels + rolled out share * 0.99 | angle |

Direction: 0 looks down (south), then clockwise as seen on the screen: 1 south west, 2 west, 3 north west, 4 north, 5 north east, 6 east, 7 south east. Frames 0 to 7 are the walk cycle, 8 to 11 an attack where a figure has one. Flags: 1 white flash, 2 burning tint, 4 slowed tint, 8 golden outline (elite), 16 unlit (portrait in the interface), 32 dissolve (alpha is the remaining share).

Models are drawn in the order of the list. The game sorts by y. Every model gets a soft contact shadow, lights add real shading through the normal map.

Panel styles: 0 dark glass, 1 parchment card, 2 selected parchment card (gold edge), 3 metal frame (window), 4 button, 5 selected button, 6 disabled button, 7 slot (inset), 8 selected slot, 9 tooltip, 10 banner of red wax, 11 tab, 12 selected tab. `color` tints the edge or the accent (0 = default of the style).

## Atlas

`web/assets/atlas.json` and `web/assets/color-N.webp`, `web/assets/normal-N.webp`, made by `art/`:

```json
{
  "pages": 2,
  "pageSize": 2048,
  "figures": {
    "0": { "name": "bailiff", "unit": 0.5, "directions": 5, "frames": 8, "attack": 0, "rects": [[page, x, y, width, height, anchorX, anchorY], ...] }
  },
  "icons": { "0": { "name": "damage", "rect": [page, x, y, width, height] } }
}
```

`rects[directionIndex * (frames + attack) + frame]`. `unit` is the size of one atlas pixel in logical pixels at scale 1. `anchor` is the ground point inside the trimmed rectangle in atlas pixels. Rendered directions are south, south west, west, north west, north (index 0 to 4). Directions 5, 6, 7 mirror 3, 2, 1. A figure with `directions` 1 ignores the direction. Color pages hold albedo with baked ambient occlusion and straight alpha. Normal pages hold x and y of the normal (0.5 = 0, x to the right, y up on the screen) in red and green and glow (emission) in blue, alpha is always 1.

Figure and icon numbers: `docs/figures.md`.
