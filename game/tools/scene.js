// Synthetic drawing lists to look at the renderer and to measure it, without the game.
// Part of dist/scene.html, see tools/scene.mjs.
let sceneState = 1
const sceneRandom = () => {
  sceneState = (Math.imul(sceneState, 1664525) + 1013904223) >>> 0
  return sceneState / 4294967296
}

function sceneField({ place = 0, enemies = 60, particles = 60, lamps = 5, ambient = 0.22, seconds = 3, cameraX = 0, cameraY = 0, bare = false }) {
  sceneState = 5
  const shapes = []
  const texts = []
  const add = (...values) => shapes.push(...values)
  const tints = [0xc9b4ff, 0x9fc8ff, 0xffb08a, 0xffdfae, 0xffd9b0, 0xc79cff, 0xffd8c0]
  const lampColors = [0xffb45e, 0x8fd0ff, 0xff7a2e, 0xffcf80, 0xffb866, 0xff4f86, 0xffc27a]
  add(14, cameraX, cameraY, place, ambient, seconds, tints[place], 1)
  add(9, 480, 262, 330, 1.25, 0, 0xffe2b0, 1)
  for (let index = 0; index < lamps; index += 1) add(9, 90 + ((index * 397) % 800), 60 + ((index * 233) % 420), 190, 1.5, 1, lampColors[place], 1)
  add(10, 0, 0, 0, 0, 0, 0, 1)
  if (!bare) {
    add(12, 480, 285, 1, 83, 0.2, 0, 0.8)
    add(12, 200, 380, 1, 80, 0.7, 0, 1)
    add(12, 740, 160, 1, 81, 0, 0, 1)
  }
  add(10, 0, 0, 1, 0, 0, 0, 1)
  const models = []
  const kinds = [10, 11, 12, 13, 14, 15, 16, 17]
  for (let index = 0; index < enemies; index += 1) {
    const flags = index % 17 === 0 ? 8 : index % 13 === 0 ? 2 : index % 11 === 0 ? 4 : index % 29 === 0 ? 1 : index % 19 === 0 ? 32 : 0
    const posX = sceneRandom() * 960
    const posY = 20 + sceneRandom() * 540
    if (Math.hypot(posX - 480, posY - 280) < 60) continue
    models.push([7, posX, posY, flags === 8 ? 1.5 : 1, kinds[index % 8], Math.floor(sceneRandom() * 8) + 8 * Math.floor(sceneRandom() * 8) + 1024 * flags, 0, flags === 32 ? 0.6 : 1])
  }
  if (!bare) {
    models.push([7, 480, 290, 1, 0, 8 * 2, 0, 1])
    models.push([7, 760, 330, 1, 20, 1 + 8 * 2, 0, 1])
    for (let index = 0; index < lamps; index += 1) models.push([7, 90 + ((index * 397) % 800), 66 + ((index * 233) % 420), 1, index % 2 ? 71 : 65, 0, 0, 1])
    models.push([7, 180, 220, 1, 50, 0, 0, 1], [7, 820, 480, 1, 51, 0, 0, 1], [7, 610, 420, 1, 40, 0, 0, 1], [7, 640, 400, 1, 41, 0, 0, 1], [7, 580, 440, 1, 42, 0, 0, 1])
  }
  models.sort((one, other) => one[2] - other[2])
  models.forEach((model) => add(...model))
  add(10, 0, 0, 2, 0, 0, 0, 1)
  for (let index = 0; index < particles; index += 1) add(13, sceneRandom() * 960, sceneRandom() * 540, 5 + sceneRandom() * 12, index % 7, sceneRandom() * 6.28, 0, 0.9)
  if (!bare) {
    add(17, 480, 270, 110, 2.1, -0.5, 0xffd98a, 0.9)
    add(16, 480, 262, 330, 7, 2.7, 0x7fd1ff, 1)
    add(18, 250, 190, 90, 22, 0.8, 0xffc27a, 0.8)
    add(5, 180, 185, 60, 0, 0, 0x8a5bff, 0.6)
    add(19, 480, 304, 44, 6, 0.62, 0x7fcf86, 1)
    const numbers = ['128', '64', '1.2k', '305']
    numbers.forEach((label, index) => {
      add(2, 380 + index * 60, 200 - index * 13, index === 2 ? 22 : 14, 1, 0, index === 2 ? 0xffd75e : 0xf4ecdd, 1)
      texts.push(label)
    })
  }
  add(10, 0, 0, 3, 0, 0, 0, 1)
  return { add, shapes, texts }
}

function sceneInterface(list) {
  const { add, texts } = list
  const write = (label, posX, posY, size, align, room, color, shape = 2) => {
    add(shape, posX, posY, size, align, room, color, 1)
    texts.push(label)
  }
  add(0, 480, 270, 960, 540, 0, 0x120c1a, 0.55)
  add(11, 480, 32, 420, 44, 10, 0, 1)
  write('Please sign one form', 480, 32, 27, 11, 380, 0xffe9c9)
  for (let index = 0; index < 3; index += 1) {
    const middle = 160 + index * 200
    add(11, middle, 190, 184, 240, index === 1 ? 2 : 1, index === 2 ? 0xc4303b : 0, 1)
    add(8, middle, 118, 52, [20, 22, 28][index], 0, 0, 1)
    write(['Heavy Gavel', 'Final Notice', 'Paper Clip'][index], middle, 160, 20, 11, 160, 0x2a2030)
    write('+12% damage', middle, 186, 15, 1, 160, 0x1f6b3a)
    write('A longer text that explains what the form does and wraps by itself.', middle, 214, 13.5, 1, 156, 0x3a2c33, 15)
    add(11, middle, 290, 120, 26, index === 1 ? 5 : index === 2 ? 6 : 4, 0, 1)
    write('Sign', middle, 290, 15, 1, 100, 0xf4ecdd)
  }
  add(11, 800, 230, 280, 340, 3, 0, 1)
  write('Character', 800, 90, 24, 11, 240, 0xffd98a)
  add(7, 800, 230, 2, 0, 0, 0, 1)
  for (let index = 0; index < 8; index += 1) {
    const posX = 704 + (index % 4) * 64
    const posY = 290 + Math.floor(index / 4) * 62
    add(11, posX, posY, 52, 52, index === 2 ? 8 : 7, index === 5 ? 0x5b8def : 0, 1)
    add(8, posX, posY, 40, 70 + index, 0, 0, 1)
  }
  add(11, 160, 430, 280, 110, 0, 0, 1)
  write('Level 14', 34, 396, 18, 0, 0, 0xf4ecdd)
  write('Health 128 / 200   Größe äöü ß • ×', 34, 420, 13, 0, 0, 0xc9bccf)
  add(19, 160, 444, 250, 14, 0.62, 0xc4303b, 1)
  add(19, 160, 466, 250, 8, 0.35, 0x4fa8e8, 1)
  add(11, 440, 430, 220, 90, 9, 0, 1)
  write('Tooltip', 345, 402, 16, 10, 0, 0xffd98a)
  write('Every light text on dark glass has a soft shadow, so that it stays readable.', 345, 424, 13, 0, 190, 0xe9dfe6, 15)
  for (let index = 0; index < 3; index += 1) {
    add(11, 360 + index * 84, 508, 80, 26, index === 0 ? 12 : 11, 0, 1)
    write(['Values', 'Tools', 'Runes'][index], 360 + index * 84, 508, 14, 1, 70, index === 0 ? 0xffe9c9 : 0xa99bb0)
  }
  return list
}

export async function startScene() {
  const renderer = await openRenderer(ASSETS)
  window.showScene = (options) => {
    const list = sceneField(options)
    if (options.menu) sceneInterface(list)
    renderer.draw(Float32Array.from(list.shapes), list.texts, (options.seconds ?? 3) * 1000)
    renderer.finish()
    return list.shapes.length / 8
  }
  // Time of the JavaScript side only: building the instances and handing them over
  window.measureScene = (options, rounds = 60) => {
    const list = options.menu ? sceneInterface(sceneField(options)) : sceneField(options)
    const shapes = Float32Array.from(list.shapes)
    const times = []
    for (let round = 0; round < rounds; round += 1) {
      const before = performance.now()
      renderer.draw(shapes, list.texts, 3000 + round * 16)
      times.push(performance.now() - before)
      renderer.finish()
    }
    times.sort((one, other) => one - other)
    return { entries: shapes.length / 8, middle: times[rounds >> 1], slow: times[Math.floor(rounds * 0.95)] }
  }
  window.sceneReady = true
}
