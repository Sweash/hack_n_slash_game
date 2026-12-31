"""Packs rendered frames and icons into the atlas pages. Called by bake.mjs, also draws contact sheets."""
import json
import os
import re
import struct
import sys
from pathlib import Path

import numpy
from PIL import Image

ART = Path(__file__).resolve().parent
RAW = ART / 'dist' / 'raw'
ASSETS = ART.parent / 'game' / 'web' / 'assets'
PAGE = 2048
GAP = 2


def read_frames(path):
    data = path.read_bytes()
    position = 0
    frames = []
    while position < len(data):
        width, height, anchor_x, anchor_y = struct.unpack_from('<4I', data, position)
        position += 16
        color = numpy.frombuffer(data, numpy.uint8, width * height * 4, position).reshape(height, width, 4)
        position += width * height * 4
        normal = numpy.frombuffer(data, numpy.uint8, width * height * 3, position).reshape(height, width, 3)
        position += width * height * 3
        frames.append(trim(color, normal, anchor_x / 1000, anchor_y / 1000))
    return frames


def trim(color, normal, anchor_x, anchor_y):
    rows, columns = numpy.nonzero(color[:, :, 3] > 6)
    top, bottom, left, right = rows.min(), rows.max() + 1, columns.min(), columns.max() + 1
    return color[top:bottom, left:right], normal[top:bottom, left:right], round(anchor_x - left, 2), round(anchor_y - top, 2)


def bleed(page, known, rounds=6):
    """Spreads the colors of the edge into empty pixels against fringes of filtering and compression."""
    page = page.astype(numpy.float32)
    known = known.astype(numpy.float32)
    for _ in range(rounds):
        total = numpy.zeros_like(page)
        weight = numpy.zeros_like(known)
        for shift_y, shift_x in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            total += numpy.roll(page * known[..., None], (shift_y, shift_x), (0, 1))
            weight += numpy.roll(known, (shift_y, shift_x), (0, 1))
        fresh = (known == 0) & (weight > 0)
        page[fresh] = total[fresh] / weight[fresh][:, None]
        known[fresh] = 1
    return page.round().astype(numpy.uint8)


def read_models(lines):
    models = {}
    for line in lines.strip().splitlines():
        words = line.split(' ')
        number, unit, directions, frames, attack = int(words[0]), float(words[-4]), int(words[-3]), int(words[-2]), int(words[-1])
        models[number] = {'name': ' '.join(words[1:-4]), 'unit': unit, 'directions': directions, 'frames': frames, 'attack': attack}
    return models


def place(items):
    """Shelf packing, tall items first. Sets page, x and y of every item."""
    pages = []
    for item in sorted(items, key=lambda entry: (-entry['height'], -entry['width'])):
        width, height = item['width'] + GAP, item['height'] + GAP
        best = None
        for page_number, shelves in enumerate(pages):
            for shelf in shelves:
                fits = shelf['height'] >= height and shelf['x'] + width <= PAGE
                if fits and (best is None or shelf['height'] < best['height']):
                    best = shelf
            if best:
                break
            floor = shelves[-1]['y'] + shelves[-1]['height'] if shelves else GAP
            if floor + height <= PAGE:
                best = {'page': page_number, 'x': GAP, 'y': floor, 'height': height}
                shelves.append(best)
                break
        if best is None:
            best = {'page': len(pages), 'x': GAP, 'y': GAP, 'height': height}
            pages.append([best])
        item['page'], item['x'], item['y'] = best['page'], best['x'], best['y']
        best['x'] += width
    return len(pages)


def pack(models):
    figures, icons, items = {}, {}, []
    for number, model in sorted(models.items()):
        paths = [RAW / f'{number}-{direction}.raw' for direction in range(model['directions'])]
        if not all(path.exists() for path in paths):
            print(f'not rendered yet: {number} {model["name"]}')
            continue
        rects = []
        for path in paths:
            for color, normal, anchor_x, anchor_y in read_frames(path):
                item = {'color': color, 'normal': normal, 'width': color.shape[1], 'height': color.shape[0], 'anchor': [anchor_x, anchor_y]}
                items.append(item)
                rects.append(item)
        figures[number] = {**model, 'rects': rects}
    for path in sorted((ART / 'icons').glob('*.png')):
        match = re.fullmatch(r'(\d+)-(.+)', path.stem)
        if not match:
            continue
        color = numpy.array(Image.open(path).convert('RGBA'))
        normal = numpy.zeros((*color.shape[:2], 3), numpy.uint8)
        normal[:, :, :2] = 128
        item = {'color': color, 'normal': normal, 'width': color.shape[1], 'height': color.shape[0]}
        items.append(item)
        icons[int(match[1])] = {'name': match[2], 'rect': item}
    count = place(items)
    ASSETS.mkdir(parents=True, exist_ok=True)
    for old in [*ASSETS.glob('color-*.webp'), *ASSETS.glob('normal-*.webp')]:
        old.unlink()
    total = 0
    for page_number in range(count):
        color = numpy.zeros((PAGE, PAGE, 4), numpy.uint8)
        normal = numpy.zeros((PAGE, PAGE, 3), numpy.uint8)
        for item in items:
            if item['page'] != page_number:
                continue
            area = (slice(item['y'], item['y'] + item['height']), slice(item['x'], item['x'] + item['width']))
            color[area] = item['color']
            normal[area] = item['normal']
        opaque = color[:, :, 3] > 0
        color[:, :, :3] = bleed(color[:, :, :3], opaque)
        painted = bleed(normal, normal[:, :, :2].any(axis=2) & opaque)
        painted[~painted.any(axis=2)] = (128, 128, 0)
        color_path, normal_path = ASSETS / f'color-{page_number}.webp', ASSETS / f'normal-{page_number}.webp'
        Image.fromarray(color, 'RGBA').save(color_path, quality=88, alpha_quality=90, method=5, exact=True)
        Image.fromarray(painted, 'RGB').save(normal_path, quality=80, method=5)
        total += color_path.stat().st_size + normal_path.stat().st_size
    for figure in figures.values():
        figure['rects'] = [[item['page'], item['x'], item['y'], item['width'], item['height'], *item['anchor']] for item in figure['rects']]
    for icon in icons.values():
        item = icon['rect']
        icon['rect'] = [item['page'], item['x'], item['y'], item['width'], item['height']]
    atlas = {'pages': count, 'pageSize': PAGE, 'figures': figures, 'icons': icons}
    (ASSETS / 'atlas.json').write_text(json.dumps(atlas, separators=(',', ':')))
    print(f'{len(figures)} figures, {len(icons)} icons, {count} pages, {total / 1024 / 1024:.2f} MB')


def sheet(target, scale, paths, size=None):
    """Contact sheet: one row per raw file, on a dark ground."""
    rows = [read_frames(Path(path)) for path in paths]
    chosen = os.environ.get('FRAMES')
    if chosen:
        rows = [[row[int(word)] for word in chosen.split(',') if int(word) < len(row)] for row in rows]
    images = []
    for row in rows:
        cells = []
        for color, _, _, _ in row:
            image = Image.fromarray(color.copy(), 'RGBA')
            wide, high = max(1, round(image.width * scale)), max(1, round(image.height * scale))
            cells.append(image.resize((wide, high), Image.LANCZOS if scale < 1 else Image.BICUBIC))
        images.append(cells)
    cell_wide = max(cell.width for cells in images for cell in cells) + 6
    highs = [max(cell.height for cell in cells) + 6 for cells in images]
    result = Image.new('RGBA', (cell_wide * max(map(len, images)), sum(highs)), (38, 31, 44, 255))
    columns = int(os.environ.get('COLUMNS_WIDE', '0'))
    if columns:
        flat = [cell for cells in images for cell in cells]
        images = [flat[start:start + columns] for start in range(0, len(flat), columns)]
        highs = [max(cell.height for cell in cells) + 6 for cells in images]
        result = Image.new('RGBA', (cell_wide * columns, sum(highs)), (38, 31, 44, 255))
    top = 0
    for cells, high in zip(images, highs):
        for column, cell in enumerate(cells):
            result.alpha_composite(cell, (column * cell_wide + (cell_wide - cell.width) // 2, top + high - cell.height - 3))
        top += high
    result.convert('RGB').save(target)


if __name__ == '__main__':
    if sys.argv[1] == 'sheet':
        sheet(sys.argv[2], float(sys.argv[3]), sys.argv[4:])
    else:
        pack(read_models(sys.stdin.read()))
