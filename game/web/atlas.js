// Pictures of figures and icons. Loads the atlas made by `art/`. Whatever is missing there
// gets a placeholder, so the game can always be played.
import { spriteImage, SPRITE_COUNT } from './sprites.js'

// number: [width, height in logical pixels, old pixel figure or -1]
const PLACEHOLDERS = {
  0: [42, 54, 0], 1: [42, 54, 13], 2: [42, 54, 14], 3: [42, 54, 15], 4: [42, 54, 1], 5: [42, 54, 16], 6: [42, 54, 17], 7: [42, 54, 18],
  10: [38, 44, 2], 11: [34, 36, 3], 12: [48, 56, 4], 13: [42, 50, 5], 14: [42, 50, 6], 15: [44, 44, -1], 16: [58, 72, 2], 17: [36, 52, 5],
  20: [104, 120, 7], 21: [130, 150, 8], 22: [130, 130, -1], 23: [120, 140, -1],
  30: [34, 30, 19], 31: [24, 24, 20], 32: [24, 24, 9], 33: [20, 20, 11], 34: [14, 14, -1],
  40: [11, 14, -1], 41: [13, 17, -1], 42: [17, 22, -1], 43: [24, 24, 12], 44: [26, 26, 10], 45: [28, 28, 21], 46: [30, 30, 22], 47: [26, 26, -1], 48: [28, 30, -1], 49: [28, 32, -1],
  50: [56, 60, -1], 51: [34, 80, -1], 52: [9, 18, -1], 53: [44, 36, -1], 54: [44, 24, -1],
  60: [30, 50, -1], 61: [34, 16, -1], 62: [64, 40, -1], 63: [34, 60, -1], 64: [30, 38, -1], 65: [16, 56, -1], 66: [44, 40, -1], 67: [34, 46, -1], 68: [30, 26, -1], 69: [36, 36, -1], 70: [34, 14, -1], 71: [18, 90, -1], 72: [30, 38, -1], 73: [36, 84, -1],
  80: [70, 40, -1], 81: [60, 40, -1], 82: [64, 44, -1], 83: [270, 160, -1], 84: [80, 50, -1], 85: [90, 56, -1], 86: [60, 40, -1], 87: [64, 44, -1],
  90: [160, 130, -1], 91: [170, 110, -1], 92: [130, 190, -1], 93: [130, 110, -1], 94: [150, 120, -1], 95: [150, 110, -1], 96: [160, 130, -1], 97: [150, 125, -1], 98: [170, 135, -1],
  100: [100, 90, -1], 101: [90, 120, -1], 102: [54, 26, -1], 103: [48, 50, -1], 104: [60, 36, -1], 105: [26, 40, -1],
}
const LARGEST_ICON = 156

function paintSolid(brush, left, top, width, height, number) {
  const hue = (number * 47) % 360
  const radius = Math.min(width, height) * 0.32
  const body = brush.createLinearGradient(left, top, left + width * 0.6, top + height)
  body.addColorStop(0, `hsl(${hue} 34% 62%)`)
  body.addColorStop(1, `hsl(${hue} 38% 30%)`)
  brush.fillStyle = body
  brush.beginPath()
  brush.roundRect(left + 1, top + 1, width - 2, height - 2, radius)
  brush.fill()
  brush.fillStyle = 'rgba(20, 10, 25, 0.85)'
  brush.font = `800 ${Math.min(height * 0.5, width * 0.45)}px sans-serif`
  brush.textAlign = 'center'
  brush.textBaseline = 'middle'
  brush.fillText(String(number), left + width / 2, top + height / 2)
}

function paintSpot(brush, left, top, width, height, number) {
  brush.save()
  brush.translate(left + width / 2, top + height / 2)
  brush.scale(1, height / width)
  brush.strokeStyle = `hsl(${(number * 47) % 360} 45% 38% / 0.7)`
  brush.lineWidth = width * 0.03
  for (const share of [0.46, 0.36, 0.14]) {
    brush.beginPath()
    brush.arc(0, 0, width * share, 0, Math.PI * 2)
    brush.stroke()
  }
  brush.restore()
}

// Round shape from the outline: every row and column bulges towards the viewer.
function paintNormals(source, target, box) {
  const [left, top, width, height] = box
  const pixels = source.getImageData(left, top, width, height)
  const data = pixels.data
  const columnFirst = new Int32Array(width).fill(-1)
  const columnLast = new Int32Array(width)
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      if (data[(row * width + column) * 4 + 3] < 40) continue
      if (columnFirst[column] < 0) columnFirst[column] = row
      columnLast[column] = row
    }
  }
  for (let row = 0; row < height; row += 1) {
    let first = -1
    let last = 0
    for (let column = 0; column < width; column += 1) {
      if (data[(row * width + column) * 4 + 3] < 40) continue
      if (first < 0) first = column
      last = column
    }
    for (let column = 0; column < width; column += 1) {
      const spot = (row * width + column) * 4
      const across = first < 0 ? 0 : ((column - first) / Math.max(last - first, 1)) * 2 - 1
      const down = columnFirst[column] < 0 ? 0 : ((row - columnFirst[column]) / Math.max(columnLast[column] - columnFirst[column], 1)) * 2 - 1
      data[spot] = 127.5 + 95 * across * Math.abs(across)
      data[spot + 1] = 127.5 - 80 * down * Math.abs(down)
      data[spot + 2] = 0
      data[spot + 3] = 255
    }
  }
  target.putImageData(pixels, left, top)
}

function paintPlaceholders(size, atlas) {
  const color = new OffscreenCanvas(size, size)
  const normal = new OffscreenCanvas(size, size)
  const brush = color.getContext('2d', { willReadFrequently: true })
  const relief = normal.getContext('2d')
  relief.fillStyle = 'rgb(128, 128, 0)'
  relief.fillRect(0, 0, size, size)
  const page = atlas.pages
  let shelfX = 2
  let shelfY = 2
  let shelfHeight = 0
  const claim = (width, height) => {
    if (shelfX + width + 2 > size) {
      shelfX = 2
      shelfY += shelfHeight + 4
      shelfHeight = 0
    }
    const box = [shelfX, shelfY, width, height]
    shelfX += width + 4
    shelfHeight = Math.max(shelfHeight, height)
    return box
  }
  const sprites = []
  for (let number = 0; number < SPRITE_COUNT; number += 1) {
    const box = claim(96, 96)
    brush.drawImage(spriteImage(number), box[0], box[1])
    sprites.push([page, ...box])
  }
  for (let number = 0; number < LARGEST_ICON; number += 1) {
    if (atlas.icons[number]) continue
    const box = claim(48, 48)
    paintSolid(brush, ...box, number)
    atlas.icons[number] = { rect: [page, ...box] }
  }
  const wanted = Object.keys(PLACEHOLDERS).map(Number).filter((number) => !atlas.figures[number]).sort((one, other) => PLACEHOLDERS[other][1] - PLACEHOLDERS[one][1])
  brush.imageSmoothingEnabled = false
  for (const number of wanted) {
    const [width, height, sprite] = PLACEHOLDERS[number]
    const unit = height > 100 ? 1 : 0.5
    const box = claim(Math.round(width / unit), Math.round(height / unit))
    if (sprite >= 0) brush.drawImage(spriteImage(sprite), ...box)
    else if (number >= 80 && number < 90) paintSpot(brush, ...box, number)
    else paintSolid(brush, ...box, number)
    if (number < 80 || number >= 90) paintNormals(brush, relief, box)
    const anchorY = number >= 80 && number < 90 ? box[3] / 2 : box[3] * 0.97
    atlas.figures[number] = { unit, directions: 1, frames: 1, attack: 0, rects: [[page, ...box, box[2] / 2, anchorY]] }
  }
  atlas.sprites = sprites
  return { color, normal }
}

async function openImage(base64, premultiplied) {
  const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0))
  return createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { premultiplyAlpha: premultiplied ? 'premultiply' : 'none', colorSpaceConversion: 'none' })
}

// Decodes once. The result survives a lost graphics context.
export async function loadAtlas(description, files, report = () => {}) {
  const atlas = description ? { pages: description.pages, pageSize: description.pageSize, figures: { ...description.figures }, icons: { ...description.icons } } : { pages: 0, pageSize: 2048, figures: {}, icons: {} }
  const colors = []
  const normals = []
  for (let page = 0; page < atlas.pages; page += 1) {
    colors.push(await openImage(files[`color-${page}`], true))
    normals.push(await openImage(files[`normal-${page}`], false))
    await report((page + 1) / atlas.pages)
  }
  const extra = paintPlaceholders(atlas.pageSize, atlas)
  colors.push(extra.color)
  normals.push(extra.normal)
  const figures = []
  for (const [number, figure] of Object.entries(atlas.figures)) {
    figures[Number(number)] = { unit: figure.unit, directions: figure.directions, frames: figure.frames, attack: figure.attack ?? 0, steps: figure.frames + (figure.attack ?? 0), rects: Float32Array.from(figure.rects.flat()) }
  }
  const icons = []
  for (const [number, icon] of Object.entries(atlas.icons)) icons[Number(number)] = icon.rect
  return { size: atlas.pageSize, colors, normals, figures, icons, sprites: atlas.sprites }
}

export function uploadAtlas(gl, atlas) {
  const upload = (images, premultiplied) => {
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture)
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 6, gl.RGBA8, atlas.size, atlas.size, images.length)
    images.forEach((image, page) => {
      // Bitmaps are already premultiplied, a canvas is converted here.
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplied)
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, page, image.width, image.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, image)
    })
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }
  return { colors: upload(atlas.colors, true), normals: upload(atlas.normals, false) }
}
