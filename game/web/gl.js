// The renderer: floor, shadows, lights, figures, effects, bloom, grading and the interface.
import { createGround } from './ground.js'
import { createText } from './text.js'
import { uploadAtlas } from './atlas.js'
import { createBatch, INSTANCE_NUMBERS, LIGHT_NUMBERS } from './batch.js'
import { SCREEN_VERTEX, SHAPE_VERTEX, SHAPE_FRAGMENT, SHADOW_VERTEX, SHADOW_FRAGMENT, LIGHT_VERTEX, LIGHT_FRAGMENT, GROUND_FRAGMENT, BLOOM_DOWN, BLOOM_UP, FINAL_FRAGMENT } from './shaders.js'

const LOGICAL = { width: 960, height: 540 }
const NOISE_SIZE = 256
const MOST_SCENE_PIXELS = 1920 * 1080

// Steps of quality: size of the world picture, first bloom size, bloom steps
const QUALITIES = [
  { scale: 0.6, bloom: 4, steps: 3, density: 1 },
  { scale: 0.75, bloom: 4, steps: 3, density: 1 },
  { scale: 0.88, bloom: 2, steps: 4, density: 1.5 },
  { scale: 1, bloom: 2, steps: 5, density: 2 },
]
const QUALITY_NAMES = { low: 0, medium: 2, high: 3 }

// Mood per place: fog color and thickness, tint of dark parts, factor of bright parts, exposure, saturation
const MOODS = [
  { fog: [0.2, 0.16, 0.13, 0.2], lift: [0.012, 0.004, 0.02], gain: [1.06, 1.0, 0.93], exposure: 1.18, saturation: 1.1 },
  { fog: [0.2, 0.32, 0.44, 0.26], lift: [0.0, 0.014, 0.036], gain: [0.93, 1.01, 1.1], exposure: 1.16, saturation: 1.02 },
  { fog: [0.24, 0.13, 0.09, 0.3], lift: [0.026, 0.006, 0.008], gain: [1.05, 1.0, 0.92], exposure: 1.2, saturation: 1.02 },
  { fog: [0.27, 0.21, 0.12, 0.28], lift: [0.012, 0.008, 0.016], gain: [1.07, 1.01, 0.9], exposure: 1.16, saturation: 1.06 },
  { fog: [0.38, 0.27, 0.15, 0.26], lift: [0.02, 0.006, 0.018], gain: [1.08, 1.0, 0.9], exposure: 1.12, saturation: 1.08 },
  { fog: [0.24, 0.08, 0.22, 0.42], lift: [0.02, 0.0, 0.034], gain: [1.06, 0.95, 1.04], exposure: 1.2, saturation: 1.12 },
  { fog: [0.24, 0.18, 0.24, 0.24], lift: [0.014, 0.004, 0.026], gain: [1.05, 1.0, 0.96], exposure: 1.18, saturation: 1.1 },
]

export function createRenderer(canvas, atlas, wish = 'auto') {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })
  if (!gl) return null

  let automatic = !(wish in QUALITY_NAMES)
  let quality = automatic ? QUALITIES.length - 1 : QUALITY_NAMES[wish]
  let slowFrames = 0
  let lastDraw = 0
  let usualGap = 16
  // Set after a step down: the time per frame before it and the frames until the comparison
  let trial = null
  let world = null
  let lost = false

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    lost = true
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    world = setup()
    world.needed.forEach(finishProgram)
  })

  function compile(kind, source) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return shader
  }

  function startProgram(vertex, fragment) {
    const handle = gl.createProgram()
    const parts = [compile(gl.VERTEX_SHADER, vertex), compile(gl.FRAGMENT_SHADER, fragment)]
    for (const part of parts) gl.attachShader(handle, part)
    gl.linkProgram(handle)
    return { handle, parts, spots: {} }
  }

  // Asking for the result waits for the compiler, so all programs start first.
  function finishProgram(program) {
    if (program.ready) return program
    program.ready = true
    if (!gl.getProgramParameter(program.handle, gl.LINK_STATUS) && !gl.isContextLost()) {
      const notes = program.parts.map((part) => gl.getShaderInfoLog(part)).join('\n')
      throw new Error(`Shader: ${notes || gl.getProgramInfoLog(program.handle)}`)
    }
    const count = gl.getProgramParameter(program.handle, gl.ACTIVE_UNIFORMS) ?? 0
    for (let index = 0; index < count; index += 1) {
      const name = gl.getActiveUniform(program.handle, index).name.replace('[0]', '')
      program.spots[name] = gl.getUniformLocation(program.handle, name)
    }
    return program
  }

  function target(width, height, formats, filter, wrap = gl.CLAMP_TO_EDGE) {
    const frame = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    const textures = formats.map((format, index) => {
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + index, gl.TEXTURE_2D, texture, 0)
      return texture
    })
    gl.drawBuffers(formats.map((format, index) => gl.COLOR_ATTACHMENT0 + index))
    return { frame, textures, width, height }
  }

  function dropTarget(old) {
    gl.deleteFramebuffer(old.frame)
    for (const texture of old.textures) gl.deleteTexture(texture)
  }

  const bindTexture = (unit, texture, kind = gl.TEXTURE_2D) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(kind, texture)
  }

  const useTarget = (frame, width, height) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.viewport(0, 0, width, height)
  }

  // Cloudy noise that repeats without a seam, four different patterns in the channels
  function noiseTexture() {
    const values = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4)
    let state = 77
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 4294967296
    }
    for (let channel = 0; channel < 4; channel += 1) {
      const total = new Float32Array(NOISE_SIZE * NOISE_SIZE)
      for (let cells = channel === 2 ? 16 : 4; cells <= 128; cells *= 2) {
        const grid = Float32Array.from({ length: cells * cells }, random)
        const step = cells / NOISE_SIZE
        const weight = (channel === 2 ? 1.6 : 1) / cells ** 0.9
        for (let row = 0; row < NOISE_SIZE; row += 1) {
          const cellRow = Math.floor(row * step)
          const partRow = row * step - cellRow
          const mixRow = partRow * partRow * (3 - 2 * partRow)
          const nextRow = ((cellRow + 1) % cells) * cells
          for (let column = 0; column < NOISE_SIZE; column += 1) {
            const cellColumn = Math.floor(column * step)
            const partColumn = column * step - cellColumn
            const mixColumn = partColumn * partColumn * (3 - 2 * partColumn)
            const nextColumn = (cellColumn + 1) % cells
            const upper = grid[cellRow * cells + cellColumn] * (1 - mixColumn) + grid[cellRow * cells + nextColumn] * mixColumn
            const lower = grid[nextRow + cellColumn] * (1 - mixColumn) + grid[nextRow + nextColumn] * mixColumn
            total[row * NOISE_SIZE + column] += (upper * (1 - mixRow) + lower * mixRow) * weight
          }
        }
      }
      let least = Infinity
      let most = -Infinity
      for (const value of total) {
        least = Math.min(least, value)
        most = Math.max(most, value)
      }
      total.forEach((value, index) => {
        values[index * 4 + channel] = ((value - least) / (most - least)) * 255
      })
    }
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, NOISE_SIZE, NOISE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, values)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    return texture
  }

  function instanceStream(numbers, groups) {
    const buffer = gl.createBuffer()
    const inputs = gl.createVertexArray()
    gl.bindVertexArray(inputs)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    for (let group = 0; group < groups; group += 1) {
      gl.enableVertexAttribArray(group)
      gl.vertexAttribPointer(group, 4, gl.FLOAT, false, numbers * 4, group * 16)
      gl.vertexAttribDivisor(group, 1)
    }
    gl.bindVertexArray(null)
    return { buffer, inputs, room: 0 }
  }

  function fillStream(stream, data, count, numbers) {
    if (!count) return
    gl.bindBuffer(gl.ARRAY_BUFFER, stream.buffer)
    if (data.byteLength > stream.room) stream.room = data.byteLength
    // A new store per frame, so the driver never waits for the old one
    gl.bufferData(gl.ARRAY_BUFFER, stream.room, gl.STREAM_DRAW)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * numbers)
  }

  function setup() {
    // Has to be asked for before the first program starts.
    gl.getExtension('KHR_parallel_shader_compile')
    const floats = gl.getExtension('EXT_color_buffer_float')
    const halves = floats || gl.getExtension('EXT_color_buffer_half_float')
    const programs = {
      shape: startProgram(SHAPE_VERTEX, SHAPE_FRAGMENT),
      shadow: startProgram(SHADOW_VERTEX, SHADOW_FRAGMENT),
      light: startProgram(LIGHT_VERTEX, LIGHT_FRAGMENT),
      ground: startProgram(SCREEN_VERTEX, GROUND_FRAGMENT),
      down: startProgram(SCREEN_VERTEX, BLOOM_DOWN),
      grow: startProgram(SCREEN_VERTEX, BLOOM_UP),
      final: startProgram(SCREEN_VERTEX, FINAL_FRAGMENT),
    }
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    const tools = { start: startProgram, finish: finishProgram, target, dropTarget, bindTexture, screenVertex: SCREEN_VERTEX }
    const text = createText(gl)
    const ground = createGround(gl, tools)
    return {
      programs,
      needed: [...Object.values(programs), ...ground.needed],
      text,
      wideFormat: halves ? gl.RGBA16F : gl.RGBA8,
      smallFormat: floats ? gl.R11F_G11F_B10F : halves ? gl.RGBA16F : gl.RGBA8,
      directed: Boolean(halves),
      pages: uploadAtlas(gl, atlas),
      noise: noiseTexture(),
      ground,
      batch: createBatch(atlas, text),
      streams: Array.from({ length: 4 }, () => instanceStream(INSTANCE_NUMBERS, 5)),
      lights: instanceStream(LIGHT_NUMBERS, 2),
      empty: gl.createVertexArray(),
      targets: null,
    }
  }

  function resizeTargets() {
    const level = QUALITIES[quality]
    const limit = Math.min(1, Math.sqrt(MOST_SCENE_PIXELS / (canvas.width * canvas.height)))
    const width = Math.max(Math.round(canvas.width * level.scale * limit), 64)
    const height = Math.max(Math.round(canvas.height * level.scale * limit), 36)
    const known = world.targets
    if (known && known.scene.width === width && known.scene.height === height && known.quality === quality) return
    if (known) [known.scene, known.light, known.shadow, ...known.bloom].forEach(dropTarget)
    const lightWidth = Math.max(Math.round(width / 5), 160)
    const lightHeight = Math.max(Math.round(height / 5), 90)
    const bloom = []
    for (let step = 0; step < level.steps; step += 1) {
      const part = level.bloom * 2 ** step
      bloom.push(target(Math.max(Math.round(width / part), 4), Math.max(Math.round(height / part), 4), [world.smallFormat], gl.LINEAR))
    }
    world.targets = {
      quality,
      scene: target(width, height, [world.wideFormat], gl.LINEAR),
      light: target(lightWidth, lightHeight, [world.wideFormat, world.wideFormat], gl.LINEAR),
      shadow: target(Math.round(width / 2), Math.round(height / 2), [gl.R8], gl.LINEAR),
      bloom,
    }
    const wanted = canvas.width / LOGICAL.width
    world.ground.resize(Math.min(level.density, wanted < 1.15 ? 1 : wanted < 1.6 ? 1.5 : 2))
  }

  const wrapAround = (value, size) => ((value % size) + size) % size

  function shapeState(scene, seconds) {
    const { programs, pages, text, noise, targets } = world
    const spots = programs.shape.spots
    gl.useProgram(programs.shape.handle)
    bindTexture(0, pages.colors, gl.TEXTURE_2D_ARRAY)
    bindTexture(1, pages.normals, gl.TEXTURE_2D_ARRAY)
    bindTexture(2, text.texture)
    bindTexture(3, noise)
    bindTexture(4, targets.light.textures[0])
    bindTexture(5, targets.light.textures[1])
    bindTexture(6, targets.shadow.textures[0])
    gl.uniform1i(spots.colorPages, 0)
    gl.uniform1i(spots.normalPages, 1)
    gl.uniform1i(spots.glyphs, 2)
    gl.uniform1i(spots.noiseMap, 3)
    gl.uniform1i(spots.lightColor, 4)
    gl.uniform1i(spots.lightAim, 5)
    gl.uniform1i(spots.shadowMap, 6)
    gl.uniform1f(spots.seconds, seconds)
    gl.uniform4fv(spots.ambient, scene.ambient)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  function drawLayer(number, count, pixel) {
    if (!count) return
    const spots = world.programs.shape.spots
    gl.uniform1i(spots.layer, number)
    gl.uniform1f(spots.pixel, pixel)
    gl.bindVertexArray(world.streams[number].inputs)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
  }

  function drawScreen(program) {
    gl.useProgram(program.handle)
    gl.bindVertexArray(world.empty)
  }

  function drawWorld(scene, seconds) {
    const { programs, targets, pages, noise, ground, streams, lights } = world
    const base = scene.ground ?? { place: 6, cameraX: 0, cameraY: 0 }
    const place = Math.min(Math.max(Math.round(base.place), 0), MOODS.length - 1)
    const cameraX = Math.round(base.cameraX * 64) / 64
    const cameraY = Math.round(base.cameraY * 64) / 64
    const floor = scene.ground ? (gl.disable(gl.BLEND), gl.bindVertexArray(world.empty), ground.prepare(place, cameraX, cameraY, LOGICAL)) : null

    // Lights in a small picture: color and direction. Its cost does not depend on the figures.
    useTarget(targets.light.frame, targets.light.width, targets.light.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ONE, gl.ONE)
    if (scene.lightCount) {
      gl.useProgram(programs.light.handle)
      gl.bindVertexArray(lights.inputs)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, scene.lightCount)
    }

    // Shadows: the darkest one counts, so crowds do not turn black.
    useTarget(targets.shadow.frame, targets.shadow.width, targets.shadow.height)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.blendEquation(gl.MAX)
    gl.useProgram(programs.shadow.handle)
    bindTexture(0, pages.colors, gl.TEXTURE_2D_ARRAY)
    bindTexture(1, targets.light.textures[1])
    gl.uniform1i(programs.shadow.spots.colorPages, 0)
    gl.uniform1i(programs.shadow.spots.lightAim, 1)
    for (let mode = 0; mode < (world.directed ? 2 : 1); mode += 1) {
      gl.uniform1i(programs.shadow.spots.mode, mode)
      for (let number = 0; number < 2; number += 1) {
        if (!scene.layers[number].count) continue
        gl.bindVertexArray(streams[number].inputs)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, scene.layers[number].count)
      }
    }
    gl.blendEquation(gl.FUNC_ADD)

    useTarget(targets.scene.frame, targets.scene.width, targets.scene.height)
    if (floor) {
      gl.disable(gl.BLEND)
      drawScreen(programs.ground)
      const spots = programs.ground.spots
      bindTexture(0, floor[0])
      bindTexture(1, floor[1])
      bindTexture(2, targets.shadow.textures[0])
      bindTexture(3, noise)
      bindTexture(4, targets.light.textures[0])
      bindTexture(5, targets.light.textures[1])
      gl.uniform1i(spots.colorMap, 0)
      gl.uniform1i(spots.slopeMap, 1)
      gl.uniform1i(spots.shadowMap, 2)
      gl.uniform1i(spots.noiseMap, 3)
      gl.uniform1i(spots.lightColor, 4)
      gl.uniform1i(spots.lightAim, 5)
      gl.uniform4fv(spots.ambient, scene.ambient)
      gl.uniform1f(spots.seconds, seconds)
      // Glowing cracks of the boiler room stay darker than any warning.
      gl.uniform1f(spots.embers, place === 2 ? 0.95 : 2.5)
      gl.uniform2f(spots.mapSize, ground.width, ground.height)
      gl.uniform2f(spots.wrapped, wrapAround(cameraX - 480, ground.width), wrapAround(cameraY - 270, ground.height))
      // 1900 * 4096: both patterns of the large variation repeat only there
      gl.uniform2f(spots.wide, wrapAround(cameraX - 480, 7782400), wrapAround(cameraY - 270, 7782400))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    } else {
      gl.clearColor(0.004, 0.003, 0.006, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    shapeState(scene, seconds)
    const pixel = LOGICAL.width / targets.scene.width
    drawLayer(0, scene.layers[0].count, pixel)
    drawLayer(1, scene.layers[1].count, pixel)
    drawLayer(2, scene.layers[2].count, pixel)

    // Bloom: shrink step by step, then add up on the way back
    gl.disable(gl.BLEND)
    let source = targets.scene
    drawScreen(programs.down)
    gl.uniform1i(programs.down.spots.picture, 0)
    targets.bloom.forEach((part, step) => {
      useTarget(part.frame, part.width, part.height)
      bindTexture(0, source.textures[0])
      gl.uniform2f(programs.down.spots.texel, 0.9 / part.width, 0.9 / part.height)
      gl.uniform1f(programs.down.spots.threshold, step === 0 ? 0.95 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      source = part
    })
    drawScreen(programs.grow)
    gl.uniform1i(programs.grow.spots.picture, 0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    for (let step = targets.bloom.length - 1; step > 0; step -= 1) {
      const small = targets.bloom[step]
      const large = targets.bloom[step - 1]
      useTarget(large.frame, large.width, large.height)
      bindTexture(0, small.textures[0])
      gl.uniform2f(programs.grow.spots.texel, 0.75 / small.width, 0.75 / small.height)
      gl.uniform1f(programs.grow.spots.weight, 0.82)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    gl.disable(gl.BLEND)
    useTarget(null, canvas.width, canvas.height)
    const mood = MOODS[place]
    drawScreen(programs.final)
    const spots = programs.final.spots
    bindTexture(0, targets.scene.textures[0])
    bindTexture(1, targets.bloom[0].textures[0])
    bindTexture(2, noise)
    bindTexture(3, targets.light.textures[0])
    gl.uniform1i(spots.picture, 0)
    gl.uniform1i(spots.bloom, 1)
    gl.uniform1i(spots.noiseMap, 2)
    gl.uniform1i(spots.lightColor, 3)
    gl.uniform4fv(spots.ambient, scene.ambient)
    gl.uniform4fv(spots.waves, scene.waves)
    gl.uniform1fv(spots.waveStrength, scene.waveStrength)
    gl.uniform1i(spots.waveCount, scene.waveCount)
    gl.uniform2f(spots.wide, wrapAround(cameraX, 1400 * 41), wrapAround(cameraY, 1400 * 41))
    gl.uniform4fv(spots.fog, mood.fog)
    gl.uniform3fv(spots.lift, mood.lift)
    gl.uniform3fv(spots.gain, mood.gain)
    gl.uniform2f(spots.mood, mood.exposure, mood.saturation)
    gl.uniform1f(spots.bloomPower, 0.22)
    gl.uniform1f(spots.seconds, seconds)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  // Lowers the quality when frames take too long for about a second and a half. If that does
  // not help, the display or the simulation is the limit and the better picture comes back.
  function watchSpeed(now) {
    const gap = now - lastDraw
    lastDraw = now
    if (!automatic || gap > 400) return
    usualGap += (gap - usualGap) * 0.05
    if (trial) {
      trial.frames -= 1
      if (trial.frames > 0) return
      if (usualGap > trial.gap * 0.93) {
        quality = trial.quality
        slowFrames = -Infinity
      }
      trial = null
    }
    if (quality === 0) return
    slowFrames = gap > 20 ? slowFrames + 1 : Math.max(slowFrames - 0.5, 0)
    if (slowFrames < 75) return
    slowFrames = 0
    trial = { gap: usualGap, frames: 90, quality }
    quality -= 1
  }

  const ambient = new Float32Array(4)

  function draw(shapes, texts, now = performance.now()) {
    if (lost || !world) return
    watchSpeed(now)
    resizeTargets()
    const { batch, streams, targets, lights } = world
    const scene = batch.build(shapes, texts, [targets.scene.width / LOGICAL.width, canvas.width / LOGICAL.width])
    scene.layers.forEach((layer, number) => fillStream(streams[number], layer.data, layer.count, INSTANCE_NUMBERS))
    fillStream(lights, scene.lights, scene.lightCount, LIGHT_NUMBERS)
    const seconds = (now / 1000) % 3600
    const base = scene.ground
    const power = base ? base.ambient * 1.3 : 1
    const tint = base && base.color ? base.color : 0xffffff
    ambient[0] = (((tint >> 16) & 255) / 255) ** 1.6 * power
    ambient[1] = (((tint >> 8) & 255) / 255) ** 1.6 * power
    ambient[2] = ((tint & 255) / 255) ** 1.6 * power
    ambient[3] = power
    scene.ambient = ambient
    if (scene.layered || base) {
      drawWorld(scene, seconds)
    } else {
      useTarget(null, canvas.width, canvas.height)
      gl.clearColor(0.07, 0.05, 0.1, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    shapeState(scene, seconds)
    drawLayer(3, scene.layers[3].count, LOGICAL.width / canvas.width)
    gl.bindVertexArray(null)
  }

  // The compiler works beside the page where the browser allows it, so the loading bar keeps moving.
  async function getReady(report) {
    const parallel = gl.getExtension('KHR_parallel_shader_compile')
    const { needed } = world
    const isDone = (program) => gl.isContextLost() || !parallel || gl.getProgramParameter(program.handle, parallel.COMPLETION_STATUS_KHR)
    for (;;) {
      const done = needed.filter(isDone).length
      await report(done / needed.length)
      if (done === needed.length) break
      await new Promise((resolve) => setTimeout(resolve, 30))
    }
    world.needed.forEach(finishProgram)
  }

  world = setup()
  function setQuality(name) {
    automatic = !(name in QUALITY_NAMES)
    quality = automatic ? QUALITIES.length - 1 : QUALITY_NAMES[name]
    trial = null
    slowFrames = 0
  }

  return { draw, getReady, setQuality, quality: () => quality, finish: () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)) }
}
