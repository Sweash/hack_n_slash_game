# Art: figures from distance fields

The figures are modelled as signed distance fields and ray marched offline by a program written in Blood. `bake.mjs` renders all frames in parallel, `pack.py` (Python with Pillow and numpy) trims them and packs `game/web/assets/atlas.json`, `color-N.webp` and `normal-N.webp` as described in `docs/render.md`.

```
export PATH="$HOME/.blood/bin:$PATH"
node art/bake.mjs                 # renders models that have no raw file yet, then packs
node art/bake.mjs 60-73 90        # renders these numbers again, then packs everything
node art/bake.mjs all             # everything
node art/bake.mjs look 60         # quick preview of one model: art/dist/look.png, atlas untouched
SCALE=4 FRAMES=0,2 COLUMNS_WIDE=5 node art/bake.mjs look 10   # enlarged, chosen frames, cells per row
WORKERS=2 node art/bake.mjs       # amount of processes, default 3
```

Raw files live in `art/dist/raw` (not in git). The atlas is always packed from all raw files, so a fresh checkout has to render everything once. Icons are read from `art/icons/NUMBER-name.png`.

## Add a model

1. Write a function `fn barrel(mut scene: Scene, root: Joint, pose: Pose)` in a file under `art/figures`.
2. Add a row in `figures/table.blood`: `Model { number: 72, name: "barrel", build: barrel, height: 30.0 }`.
3. `node art/bake.mjs look 72` and look at `art/dist/look.png`, then `node art/bake.mjs 72`.

Fields of a row: `height` or `width` in logical pixels on the screen (the scale of the model follows from it, so model units are free, 100 units for a person are a good size), `unit` (logical pixels per atlas pixel, 0.5 sharp, 1 for very large things), `directions`, `frames`, `attack`, `elevation` (42 for standing things, 90 for decals seen from straight above), `reach` (length of the ambient occlusion in model units, about a tenth of the model) and `contour` (dark outline, better off for decals).

```
fn barrel(mut scene: Scene, root: Joint, pose: Pose) {
    let wood = scene.paint(Paint { color: 0x9a5c2c, other: 0x4a2510, pattern: .Wood, size: 6.0 })
    let iron = scene.paint(iron_paint(0x6a7488))
    scene.body(0.0)
    scene.cone(root.go(0.0, 20.0, 0.0), 20.0, 15.0, 15.0, wood, .{ round: 2.0 })
    scene.ring(root.go(0.0, 30.0, 0.0), 15.4, 1.4, iron, .{})
}
```

## Space

World: x to the right, y up, z towards the viewer. The ground is y = 0, the origin is the anchor. A figure looks along z, the direction is already in `root`. A `Joint` is a place with three axes: `go(x, y, z)`, `pitch` (positive tilts the head to the front), `yaw`, `roll` (positive tilts to the right axis), angles in radians. Chain them for limbs.

## Shapes (`engine/scene.blood`)

`egg` (half sizes), `ball`, `dome` (upper half of an egg), `limb` (round bar between two spots with two radii), `bent` (limb along a curve), `crate` (box with half sizes and rounding), `cone` (half height, radius below and above, also cylinders), `ring`, `sheet` (cloth or paper, `depth` bulges, `waves` ripple), `prism` (roof, ridge along the front axis), `crystal` (cut stone with flat faces: radius, height above, height below, sides).

`scene.body(blend)` starts a new body. Parts inside a body melt together over the length `blend`, different bodies only touch. `scene.carve(blend)` cuts the following parts out of the current body, `scene.fill(blend)` returns to adding.

`Extra`: `round`, `squash` (depth of cones and rings relative to the width), `waves` (amount of folds around a cone) with `depth` and `phase`.

## Paints

`scene.paint(Paint { .. })` returns a number. `color`, `other` (second color of the pattern), `pattern` (Plain, Folds, Stripes, Fur, Iron, Bone, Writing, Wood, Bands, Bricks, Hearts, Scales, Coins, Marble, Halo = glow from the middle to the border, Flame = bright core with a border in the second color, Cut = every facet its own tone, Iris), `size` (length of the pattern in model units), `relief`, `gloss`, `metal`, `glow` (1 = shines, goes to the blue channel of the normal page), `opacity`, `fade` (ragged soft border for flat stains, share of the part). Helpers in `figures/kit.blood`.

## Poses

`Pose` gives `swing(side)`, `lift(side)`, `bob()`, `sway(delay)` for the walk cycle and `wind`, `strike` for the attack frames. `leg`, `arm`, `hand`, `shoe`, `eyes` and `brows` are ready to use.

## Size and time

78 figures with about 990 frames need 5.5 MB on four pages and roughly six minutes with four processes. Buildings use a `unit` of 0.65, bosses 0.8 and the brute 0.6 to keep the atlas small. The quality of the pages is set in `pack.py` (color 80, alpha 85, normal 55).
