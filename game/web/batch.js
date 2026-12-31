// Turns the drawing list into instances: 20 numbers per picture, one stream per layer.
// [x, y, half width, half height] [angle, kind, flags, page] [red, green, blue, alpha]
// [texture corners] [half size without border, own value, seed]
import { STRIDE } from './bridge.js'

export const INSTANCE_NUMBERS = 20
export const LIGHT_NUMBERS = 8
const LAYER_COUNT = 4
const MOST_LIGHTS = 256
const FLAG_PORTRAIT = 16
const FLAG_ELITE = 8
const FLAG_MIRRORED = 64
// Taller figures get a thicker outline, must match `textured` in web/shaders.js
const LARGE_FIGURE = 100
const PARTICLE_COLORS = [0xffc36b, 0x4a4450, 0x15121f, 0xe9dfc6, 0xff8a3c, 0xffc94a, 0xb98cff]

export function createBatch(atlas, text) {
  const layers = Array.from({ length: LAYER_COUNT }, () => ({ data: new Float32Array(INSTANCE_NUMBERS * 2048), count: 0 }))
  const lights = new Float32Array(MOST_LIGHTS * LIGHT_NUMBERS)
  const waves = new Float32Array(32)
  const waveStrength = new Float32Array(8)
  const scene = { ground: null, lightCount: 0, waveCount: 0, layered: false, layers, lights, waves, waveStrength }
  const groundEntry = { place: 0, ambient: 1, seconds: 0, cameraX: 0, cameraY: 0, color: 0xffffff }

  let layerNumber = 3
  let layer = layers[3]
  let red = 0
  let green = 0
  let blue = 0
  let alpha = 1

  function put(posX, posY, halfWidth, halfHeight, angle, kind, flags, page, u0, v0, u1, v1, detailX, detailY, detailZ, detailW) {
    let data = layer.data
    const spot = layer.count * INSTANCE_NUMBERS
    if (spot + INSTANCE_NUMBERS > data.length) {
      layer.data = new Float32Array(data.length * 2)
      layer.data.set(data)
      data = layer.data
    }
    layer.count += 1
    data[spot] = posX
    data[spot + 1] = posY
    data[spot + 2] = halfWidth
    data[spot + 3] = halfHeight
    data[spot + 4] = angle
    data[spot + 5] = kind
    data[spot + 6] = flags
    data[spot + 7] = page
    data[spot + 8] = red
    data[spot + 9] = green
    data[spot + 10] = blue
    data[spot + 11] = alpha
    data[spot + 12] = u0
    data[spot + 13] = v0
    data[spot + 14] = u1
    data[spot + 15] = v1
    data[spot + 16] = detailX
    data[spot + 17] = detailY
    data[spot + 18] = detailZ
    data[spot + 19] = detailW
  }

  function putModel(posX, posY, scale, number, packed) {
    const figure = atlas.figures[number]
    if (!figure) return
    let flags = Math.floor(packed / 1024) & 63
    const frame = Math.floor(packed / 8) & 127
    let direction = packed & 7
    if (figure.directions === 1) {
      direction = 0
    } else if (direction > 4) {
      direction = 8 - direction
      flags |= FLAG_MIRRORED
    }
    const step = frame >= 8 && figure.attack > 0 ? figure.frames + ((frame - 8) % figure.attack) : frame % figure.frames
    const rects = figure.rects
    const start = (direction * figure.steps + step) * 7
    const zoom = figure.unit * scale
    // Squash and stretch around the foot, 64 is the usual shape: taller figures get narrower.
    const shape = Math.floor(packed / 65536)
    const tall = shape ? shape / 64 : 1
    const wide = shape ? 1 / Math.sqrt(tall) : 1
    const width = rects[start + 3] * zoom * wide
    const height = rects[start + 4] * zoom * tall
    const size = atlas.size
    const mirrored = (flags & FLAG_MIRRORED) !== 0
    const left = mirrored ? posX - width + rects[start + 5] * zoom * wide : posX - rects[start + 5] * zoom * wide
    const top = posY - rects[start + 6] * zoom * tall
    const reach = Math.max(width, height)
    if (left > 960 + reach || top > 540 + reach || left + width < -reach || top + height < -reach) return
    const u0 = rects[start + 1] / size
    const u1 = (rects[start + 1] + rects[start + 3]) / size
    const v0 = rects[start + 2] / size
    const v1 = (rects[start + 2] + rects[start + 4]) / size
    if (layerNumber === 3) flags |= FLAG_PORTRAIT
    const border = flags & FLAG_ELITE ? (height > LARGE_FIGURE ? 7 : 3.5) : 0
    const seed = (number * 0.37 + (figure.rects.length % 7) * 0.13) % 1
    put(left + width / 2, top + height / 2, width / 2 + border, height / 2 + border, 0, 7, flags, rects[start], mirrored ? u1 : u0, v0, mirrored ? u0 : u1, v1, width / 2, height / 2, posY, seed)
  }

  function putRect(kind, posX, posY, width, height, angle, rect) {
    const size = atlas.size
    put(posX, posY, width / 2, height / 2, angle, kind, 0, rect[0], rect[1] / size, rect[2] / size, (rect[1] + rect[3]) / size, (rect[2] + rect[4]) / size, width / 2, height / 2, posY, 0)
  }

  let outline = 0
  let shadow = 0
  const putGlyph = (posX, posY, halfWidth, halfHeight, glyph) => put(posX, posY, halfWidth, halfHeight, 0, 2, 0, 0, glyph.u0, glyph.v0, glyph.u1, glyph.v1, outline, shadow, 0, 0)

  function putText(label, posX, posY, size, align, room, scale) {
    // Light letters get a dark edge, dark ink on paper needs none.
    const bright = red * 0.3 + green * 0.59 + blue * 0.11 > 0.38 || layerNumber !== 3
    outline = layerNumber !== 3 ? 0.95 : bright ? 0.4 : 0
    shadow = bright ? 0.85 : 0
    text.line(label, posX, posY, size, align, room, scale, layerNumber === 3, putGlyph)
  }

  // `scales` are device pixels per logical pixel: [world, interface].
  function build(shapes, texts, scales) {
    for (const each of layers) each.count = 0
    layerNumber = 3
    layer = layers[3]
    scene.ground = null
    scene.lightCount = 0
    scene.waveCount = 0
    scene.layered = false
    let textIndex = 0
    text.begin()
    for (let offset = 0; offset < shapes.length; offset += STRIDE) {
      const shape = shapes[offset]
      const posX = shapes[offset + 1]
      const posY = shapes[offset + 2]
      const sizeA = shapes[offset + 3]
      const sizeB = shapes[offset + 4]
      const extra = shapes[offset + 5]
      const color = shapes[offset + 6]
      alpha = shapes[offset + 7]
      red = ((color >> 16) & 255) / 255
      green = ((color >> 8) & 255) / 255
      blue = (color & 255) / 255
      switch (shape) {
        case 0:
          put(posX, posY, sizeA / 2 + 1, sizeB / 2 + 1, extra, 0, 0, 0, 0, 0, 0, 0, sizeA / 2, sizeB / 2, 0, 0)
          break
        case 1:
          put(posX, posY, sizeA + 1, sizeA + 1, 0, 1, 0, 0, 0, 0, 0, 0, sizeA, 0, 0, 0)
          break
        case 2:
          putText(texts[textIndex], posX, posY, sizeA, sizeB, extra, scales[layerNumber === 3 ? 1 : 0])
          textIndex += 1
          break
        case 3:
          put(posX, posY, sizeA + sizeB / 2 + 1, sizeA + sizeB / 2 + 1, 0, 3, 0, 0, 0, 0, 0, 0, sizeA, sizeB, 0, 0)
          break
        case 5:
          put(posX, posY, sizeA, sizeA, 0, 5, 0, 0, 0, 0, 0, 0, sizeA, 0, 0, 0)
          break
        case 7:
          if (color === 0 || color === 0xffffff) red = -1
          putModel(posX, posY, sizeA, sizeB, extra)
          break
        case 8:
          if (color === 0 || color === 0xffffff) red = -1
          if (atlas.icons[sizeB]) putRect(8, posX, posY, sizeA, sizeA, extra, atlas.icons[sizeB])
          break
        case 9:
          if (scene.lightCount < MOST_LIGHTS && posX > -sizeA && posX < 960 + sizeA && posY > -sizeA && posY < 540 + sizeA) {
            const spot = scene.lightCount * LIGHT_NUMBERS
            scene.lightCount += 1
            lights[spot] = posX
            lights[spot + 1] = posY
            lights[spot + 2] = sizeA
            lights[spot + 3] = sizeB * alpha
            if (extra === 1) {
              const seconds = groundEntry.seconds
              const phase = Math.floor((posX + groundEntry.cameraX) / 8) * 1.7 + Math.floor((posY + groundEntry.cameraY) / 8) * 2.9
              const beat = 0.86 + 0.09 * Math.sin(seconds * 9.3 + phase) + 0.07 * Math.sin(seconds * 23.1 + phase * 1.9)
              lights[spot + 3] *= beat
              lights[spot + 2] *= 0.96 + 0.04 * beat
            }
            lights[spot + 4] = red ** 1.8
            lights[spot + 5] = green ** 1.8
            lights[spot + 6] = blue ** 1.8
            lights[spot + 7] = 1
          }
          break
        case 10:
          layerNumber = Math.min(Math.max(sizeA, 0), 3)
          layer = layers[layerNumber]
          scene.layered = true
          break
        case 11:
          if (color === 0) red = -1
          put(posX, posY, sizeA / 2 + 14, sizeB / 2 + 16, 0, 11, extra, 0, 0, 0, 0, 0, sizeA / 2, sizeB / 2, 0, 0)
          break
        case 12: {
          const figure = atlas.figures[sizeB]
          if (color === 0 || color === 0xffffff) red = -1
          if (figure) {
            const rects = figure.rects
            const zoom = figure.unit * sizeA
            const width = rects[3] * zoom
            const height = rects[4] * zoom
            // The turning point is the anchor, not the middle of the picture.
            const awayX = width / 2 - rects[5] * zoom
            const awayY = height / 2 - rects[6] * zoom
            const sine = Math.sin(extra)
            const cosine = Math.cos(extra)
            putRect(12, posX + awayX * cosine - awayY * sine, posY + awayX * sine + awayY * cosine, width, height, extra, rects)
          }
          break
        }
        case 13: {
          const base = color === 0 ? PARTICLE_COLORS[sizeB] ?? 0xffffff : color
          red = ((base >> 16) & 255) / 255
          green = ((base >> 8) & 255) / 255
          blue = (base & 255) / 255
          const radius = sizeA / 2
          // The angle is the seed: it stays or changes slowly while the particle moves.
          const seed = extra * 0.159 + 0.13
          put(posX, posY, sizeB === 0 ? radius * 2.4 : radius, sizeB === 0 ? Math.max(radius * 0.7, 0.8) : radius, extra, 13, sizeB, 0, 0, 0, 0, 0, radius, radius, 0, seed)
          break
        }
        case 14:
          groundEntry.place = sizeA
          groundEntry.ambient = sizeB
          groundEntry.seconds = extra
          groundEntry.cameraX = posX
          groundEntry.cameraY = posY
          groundEntry.color = color
          scene.ground = groundEntry
          break
        case 15: {
          const label = texts[textIndex]
          textIndex += 1
          let lineY = posY
          for (const line of text.wrap(label, sizeA, sizeB, extra)) {
            putText(line, posX, lineY, sizeA, sizeB, extra, scales[layerNumber === 3 ? 1 : 0])
            lineY += sizeA * 1.3
          }
          break
        }
        case 16:
          put(posX + Math.cos(extra) * sizeA * 0.5, posY + Math.sin(extra) * sizeA * 0.5, sizeA / 2, sizeB * 2.4, extra, 16, 0, 0, 0, 0, 0, 0, sizeA, sizeB, 0, extra * 0.159)
          break
        case 17:
          put(posX, posY, sizeA * 1.12, sizeA * 1.12, extra, 17, 0, 0, 0, 0, 0, 0, sizeA, sizeB, 0, extra * 0.159)
          break
        case 18:
          put(posX, posY, sizeA + sizeB, sizeA + sizeB, 0, 18, 0, 0, 0, 0, 0, 0, sizeA, sizeB, extra, 0)
          if (scene.waveCount < 8) {
            waves.set([posX, posY, sizeA, sizeB], scene.waveCount * 4)
            // A ring that just starts must not tear the figure in its middle apart.
            waveStrength[scene.waveCount] = extra * alpha * Math.min((sizeA / 90) ** 2, 1)
            scene.waveCount += 1
          }
          break
        case 19:
          put(posX, posY, sizeA / 2 + 4, sizeB / 2 + 4, 0, 19, 0, 0, 0, 0, 0, 0, sizeA / 2, sizeB / 2, extra, 0)
          break
        case 20: {
          // The color holds the form and the share in thousandths: form * 1024 + share
          const form = color >> 10
          const share = (color & 1023) / 1000
          red = green = blue = 1
          if ((form & 3) === 1) put(posX + Math.cos(extra) * sizeA * 0.5, posY + Math.sin(extra) * sizeA * 0.5, sizeA / 2 + 6, sizeB + 6, extra, 20, form, 0, 0, 0, 0, 0, sizeA, sizeB, share, 0)
          else put(posX, posY, sizeA + 6, sizeA + 6, extra, 20, form, 0, 0, 0, 0, 0, sizeA, sizeB, share, 0)
          break
        }
        case 21:
          // The whole part of the size B is the style, the rest a share
          put(posX, posY, sizeA * 1.12, sizeA * 1.12, 0, 21, Math.floor(sizeB), 0, 0, 0, 0, 0, sizeA, 0, (sizeB % 1) / 0.99, extra)
          break
        case 22:
          put(posX, posY - sizeA / 2, sizeB / 2, sizeA / 2, 0, 22, 0, 0, 0, 0, 0, 0, sizeA, sizeB, 0, extra)
          break
        case 23:
          put(posX + Math.cos(extra) * sizeA * 0.5, posY + Math.sin(extra) * sizeA * 0.5, sizeA / 2, Math.max(sizeA * 0.17, sizeB * 5), extra, 23, 0, 0, 0, 0, 0, 0, sizeA, sizeB, 0, (Math.abs(posX * 0.137 + posY * 0.071) % 1))
          break
        case 24:
          put(posX + Math.cos(extra) * sizeA * 0.5, posY + Math.sin(extra) * sizeA * 0.5, sizeA / 2, sizeB * 2, extra, 24, 0, 0, 0, 0, 0, 0, sizeA, Math.floor(sizeB), (sizeB % 1) / 0.99, 0)
          break
        default:
      }
    }
    return scene
  }

  return { build }
}
