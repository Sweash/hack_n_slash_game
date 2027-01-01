"""Picks the figures and icons the prototypes need out of the game atlas.

python3 pack.py PATH_TO_GAME_ASSETS
"""
import json
import sys
from pathlib import Path

from PIL import Image

SOURCE = Path(sys.argv[1])
TARGET = Path(__file__).resolve().parent.parent / "assets"
WIDE = 2048
WALKERS = [0, 1, 2, 3]
CROWD = [10, 11, 12, 13, 14, 15, 16, 20, 21]
STILL = [32, 33, 34, 40, 41, 42, 43, 46, 50, 51, 53, 55, 60, 61, 62, 63, 64, 68, 71, 81, 82, 83, 84, 90, 98, 102, 103, 105]
ICONS = [15, 26, 31, 43, 0, 1, 2, 6, 7, 9, 11, 12, 13, 20, 21, 22, 23, 24, 25, 30, 32, 33, 34, 35, 45, 52, 61, 62, 65, 70, 81, 92, 101, 104, 105, 107, 108, 120, 121, 122, 123, 124, 125, 126, 129, 131, 134, 136, 137, 142, 143, 144, 145, 146, 147, 149, 150, 153, 160, 163, 166]

atlas = json.loads((SOURCE / "atlas.json").read_text())
pages = [Image.open(SOURCE / f"color-{number}.webp").convert("RGBA") for number in range(atlas["pages"])]
pieces = []
figures = {}
icons = {}

for number in WALKERS + CROWD + STILL:
    figure = atlas["figures"][str(number)]
    frames = figure["frames"] + figure["attack"]
    step = 2 if number in CROWD else 1
    kept = list(range(0, figure["frames"], step)) if number in WALKERS + CROWD else [0]
    directions = figure["directions"]
    figures[number] = {"unit": figure["unit"], "directions": directions, "frames": len(kept), "rects": []}
    for direction in range(directions):
        for frame in kept:
            page, left, top, width, height, anchor_left, anchor_top = figure["rects"][direction * frames + frame]
            image = pages[page].crop((left, top, left + width, top + height))
            entry = [0, 0, width, height, anchor_left, anchor_top]
            figures[number]["rects"].append(entry)
            pieces.append((image, entry))

for number in ICONS:
    if str(number) not in atlas["icons"]:
        continue
    page, left, top, width, height = atlas["icons"][str(number)]["rect"]
    image = pages[page].crop((left, top, left + width, top + height)).resize((72, 72), Image.LANCZOS)
    entry = [0, 0, 72, 72]
    icons[number] = entry
    pieces.append((image, entry))

pieces.sort(key=lambda piece: -piece[0].height)
cursor_left, cursor_top, row_height = 1, 1, 0
for image, entry in pieces:
    if cursor_left + image.width + 1 > WIDE:
        cursor_left, cursor_top, row_height = 1, cursor_top + row_height + 2, 0
    entry[0], entry[1] = cursor_left, cursor_top
    cursor_left += image.width + 2
    row_height = max(row_height, image.height)

sheet = Image.new("RGBA", (WIDE, cursor_top + row_height + 2))
for image, entry in pieces:
    sheet.paste(image, (entry[0], entry[1]))
TARGET.mkdir(exist_ok=True)
sheet.save(TARGET / "sprites.webp", quality=82, alpha_quality=88, method=6)
(TARGET / "sprites.js").write_text("const Sprites = " + json.dumps({"figures": figures, "icons": icons}, separators=(",", ":")) + ";\n")
print(sheet.size, len(pieces))
