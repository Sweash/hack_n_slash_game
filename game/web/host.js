// Browser host: input, fixed time step, drawing, sound, storage. Contains no game rules.
import { loadGame, STRIDE, KEYS } from './bridge.js'
import { spriteImage } from './sprites.js'

const VIEW = { width: 960, height: 540 }
// Number from game_stat in game/wasm.blood
const PHASE_QUIT = 14
const STEP_MS = 1000 / 60
const SAVE_KEY = 'overdue-progress'
const SOUND_KEY = 'overdue-sound'

// Sound number -> [wave or 'noise', start frequency, end frequency, seconds, volume, minimum gap in seconds]
const SOUNDS = {
  1: ['noise', 900, 200, 0.25, 0.5, 0.1],
  2: ['square', 900, 1100, 0.04, 0.05, 0.05],
  3: ['sawtooth', 200, 70, 0.18, 0.28, 0.1],
  4: ['sawtooth', 180, 35, 0.9, 0.3, 0.5],
  5: ['noise', 500, 120, 0.09, 0.3, 0.08],
  6: ['noise', 260, 60, 0.22, 0.4, 0.08],
  7: ['noise', 2600, 1200, 0.16, 0.35, 0.1],
  8: ['noise', 180, 70, 0.14, 0.9, 0.05],
  9: ['noise', 1500, 500, 0.18, 0.4, 0.05],
  10: ['noise', 5000, 1800, 0.3, 0.4, 0.05],
  11: ['noise', 4200, 500, 0.14, 0.22, 0.1],
  12: ['triangle', 190, 178, 0.6, 0.3, 0.2],
  13: ['sawtooth', 62, 40, 1.1, 0.45, 0.5],
  14: ['square', 130, 110, 0.12, 0.15, 0.1],
}

const KEY_MAP = {
  ArrowLeft: KEYS.left,
  KeyA: KEYS.left,
  ArrowRight: KEYS.right,
  KeyD: KEYS.right,
  ArrowUp: KEYS.up,
  KeyW: KEYS.up,
  ArrowDown: KEYS.down,
  KeyS: KEYS.down,
  Enter: KEYS.confirm,
  Space: KEYS.action,
  Escape: KEYS.pause,
  KeyP: KEYS.pause,
  Digit1: KEYS.choice1,
  Digit2: KEYS.choice2,
  Digit3: KEYS.choice3,
  Digit4: KEYS.choice4,
  Digit5: KEYS.choice5,
  Digit6: KEYS.choice6,
  Digit7: KEYS.choice7,
  Digit8: KEYS.choice8,
  Digit9: KEYS.choice9,
  KeyH: KEYS.shelve,
  KeyT: KEYS.twice,
  KeyX: KEYS.shred,
  KeyR: KEYS.redraw,
  KeyQ: KEYS.autoSign,
  KeyE: KEYS.autoWalk,
  KeyC: KEYS.pawn,
  KeyF: KEYS.focus,
  KeyG: KEYS.wardrobe,
}

const canvas = document.querySelector('canvas')
const context = canvas.getContext('2d')
const muteButton = document.querySelector('#mute')
const volumeSlider = document.querySelector('#volume')

let held = 0
// A short tap counts as held for at least one time step.
let tapped = 0
const pointer = { x: 0, y: 0 }
let audio = null

function resize() {
  const ratio = window.devicePixelRatio || 1
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height)
  canvas.style.width = `${VIEW.width * scale}px`
  canvas.style.height = `${VIEW.height * scale}px`
  canvas.width = Math.round(VIEW.width * scale * ratio)
  canvas.height = Math.round(VIEW.height * scale * ratio)
}

function movePointer(event) {
  const area = canvas.getBoundingClientRect()
  pointer.x = ((event.clientX - area.left) / area.width) * VIEW.width
  pointer.y = ((event.clientY - area.top) / area.height) * VIEW.height
}

const sound = { volume: 0.6, muted: false }
let master = null
let noise = null
const lastPlayed = new Map()

function applySound() {
  if (master) master.gain.value = sound.muted ? 0 : sound.volume
  muteButton.textContent = sound.muted ? 'Sound off' : 'Sound on'
  muteButton.setAttribute('aria-pressed', String(sound.muted))
  volumeSlider.value = String(sound.volume)
}

function changeSound(changes) {
  Object.assign(sound, changes)
  applySound()
  writeStored(SOUND_KEY, JSON.stringify(sound))
}

function restoreSound() {
  try {
    const saved = JSON.parse(readStored(SOUND_KEY) || '{}')
    if (Number.isFinite(saved.volume)) sound.volume = Math.min(Math.max(saved.volume, 0), 1)
    sound.muted = saved.muted === true
  } catch {
    // keep the defaults
  }
  applySound()
}

// Browsers allow sound only after an input.
function wakeAudio() {
  if (!audio) {
    audio = new AudioContext()
    master = audio.createGain()
    const limiter = audio.createDynamicsCompressor()
    master.connect(limiter).connect(audio.destination)
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
    const samples = noise.getChannelData(0)
    for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1
    applySound()
  }
  if (audio.state === 'suspended') audio.resume()
}

function playSound(number) {
  const entry = SOUNDS[number]
  if (!audio || !entry || sound.muted) return
  const [wave, from, to, duration, volume, gap] = entry
  const start = audio.currentTime
  if (start - (lastPlayed.get(number) ?? -1) < gap) return
  lastPlayed.set(number, start)
  const gain = audio.createGain()
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
  gain.connect(master)
  const source = wave === 'noise' ? audio.createBufferSource() : audio.createOscillator()
  if (wave === 'noise') {
    source.buffer = noise
    const filter = audio.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(from, start)
    filter.frequency.exponentialRampToValueAtTime(to, start + duration)
    source.connect(filter).connect(gain)
  } else {
    source.type = wave
    source.frequency.setValueAtTime(from, start)
    source.frequency.exponentialRampToValueAtTime(to, start + duration)
    source.connect(gain)
  }
  source.start(start)
  source.stop(start + duration)
}

// Soft light per color, painted once and copied afterwards.
const glows = new Map()
function glowImage(color) {
  if (glows.has(color)) return glows.get(color)
  const image = new OffscreenCanvas(128, 128)
  const brush = image.getContext('2d')
  const gradient = brush.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, cssColor(color))
  gradient.addColorStop(1, `${cssColor(color)}00`)
  brush.fillStyle = gradient
  brush.fillRect(0, 0, 128, 128)
  glows.set(color, image)
  return image
}

const FONT = '"Courier New", "Liberation Mono", monospace'
const cssColor = (value) => `#${value.toString(16).padStart(6, '0')}`

function paint({ shapes, texts }) {
  const zoom = canvas.width / VIEW.width
  context.setTransform(zoom, 0, 0, zoom, 0, 0)
  context.globalAlpha = 1
  context.imageSmoothingEnabled = false
  context.fillStyle = '#1f1829'
  context.fillRect(0, 0, VIEW.width, VIEW.height)
  let textIndex = 0
  for (let offset = 0; offset < shapes.length; offset += STRIDE) {
    const shape = shapes[offset]
    const posX = shapes[offset + 1]
    const posY = shapes[offset + 2]
    const sizeA = shapes[offset + 3]
    const sizeB = shapes[offset + 4]
    const extra = shapes[offset + 5]
    const color = shapes[offset + 6]
    const alpha = shapes[offset + 7]
    context.globalAlpha = alpha
    context.fillStyle = cssColor(color)
    if (shape === 0 && extra === 0) {
      context.fillRect(posX - sizeA / 2, posY - sizeB / 2, sizeA, sizeB)
    } else if (shape === 0) {
      context.save()
      context.translate(posX, posY)
      context.rotate(extra)
      context.fillRect(-sizeA / 2, -sizeB / 2, sizeA, sizeB)
      context.restore()
    } else if (shape === 1) {
      context.beginPath()
      context.arc(posX, posY, sizeA, 0, Math.PI * 2)
      context.fill()
    } else if (shape === 2) {
      context.font = `700 ${sizeA}px ${FONT}`
      context.textAlign = ['left', 'center', 'right'][sizeB]
      context.textBaseline = 'middle'
      const textWidth = context.measureText(texts[textIndex]).width
      if (extra > 0 && textWidth > extra) context.font = `700 ${(sizeA * extra) / textWidth}px ${FONT}`
      context.fillText(texts[textIndex], posX, posY)
      textIndex += 1
    } else if (shape === 3) {
      context.beginPath()
      context.arc(posX, posY, sizeA, 0, Math.PI * 2)
      context.lineWidth = sizeB
      context.strokeStyle = cssColor(color)
      context.stroke()
    } else if (shape === 4 && extra === 0) {
      context.drawImage(spriteImage(sizeB), posX - sizeA / 2, posY - sizeA / 2, sizeA, sizeA)
    } else if (shape === 4) {
      context.save()
      context.translate(posX, posY)
      context.rotate(extra)
      context.drawImage(spriteImage(sizeB), -sizeA / 2, -sizeA / 2, sizeA, sizeA)
      context.restore()
    } else if (shape === 5) {
      context.drawImage(glowImage(color), posX - sizeA, posY - sizeA, sizeA * 2, sizeA * 2)
    } else if (shape === 6) {
      const light = context.createRadialGradient(posX, posY, 0, posX, posY, sizeA)
      light.addColorStop(0, cssColor(color))
      light.addColorStop(1, `${cssColor(color)}00`)
      context.fillStyle = light
      context.beginPath()
      context.moveTo(posX, posY)
      context.arc(posX, posY, sizeA, extra - sizeB / 2, extra + sizeB / 2)
      context.closePath()
      context.fill()
    }
  }
}

// Storage can be blocked (private window, embedded page). The game then runs without it.
function readStored(key) {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // play on without storage
  }
}

function showError(error) {
  const box = document.querySelector('#error')
  box.textContent = `The game was stopped: ${error.message}`
  box.hidden = false
}

function listen() {
  muteButton.addEventListener('click', () => {
    wakeAudio()
    changeSound({ muted: !sound.muted })
    muteButton.blur()
  })
  volumeSlider.addEventListener('input', () => {
    wakeAudio()
    changeSound({ volume: Number(volumeSlider.value), muted: false })
  })
  volumeSlider.addEventListener('change', () => volumeSlider.blur())
  window.addEventListener('resize', resize)
  window.addEventListener('keydown', (event) => {
    if (event.target === volumeSlider) return
    if (event.code === 'KeyM' && !event.repeat) changeSound({ muted: !sound.muted })
    const bit = KEY_MAP[event.code]
    if (!bit) return
    event.preventDefault()
    wakeAudio()
    held |= bit
    tapped |= bit
  })
  window.addEventListener('keyup', (event) => {
    held &= ~(KEY_MAP[event.code] ?? 0)
  })
  window.addEventListener('blur', () => {
    held = 0
  })
  canvas.addEventListener('pointermove', movePointer)
  canvas.addEventListener('pointerdown', (event) => {
    movePointer(event)
    wakeAudio()
    held |= KEYS.pointer
    tapped |= KEYS.pointer
  })
  window.addEventListener('pointerup', () => {
    held &= ~KEYS.pointer
  })
}

// Time lapse for testing late parts of a run: index.html#tempo=20
const readTempo = () => Number(new URLSearchParams(location.hash.slice(1)).get('tempo')) || 1

export async function start(wasmBytes) {
  const game = await loadGame(wasmBytes, Date.now())
  game.restore(readStored(SAVE_KEY))
  restoreSound()
  resize()
  listen()
  let previous = performance.now()
  let backlog = 0
  let lastPhase = 0
  let tempo = readTempo()
  window.addEventListener('hashchange', () => {
    tempo = readTempo()
  })

  const loop = (now) => {
    try {
      // Do not catch up after a long break (tab in the background).
      backlog = Math.min(backlog + now - previous, 100)
      const stepMs = STEP_MS / tempo
      previous = now
      while (backlog >= stepMs) {
        game.step(held | tapped, pointer.x, pointer.y)
        tapped = 0
        game.sounds().forEach(playSound)
        backlog -= stepMs
      }
      // Browsers only close windows that a page opened itself. Otherwise the goodbye view stays.
      const phase = game.stat(0)
      if (phase === PHASE_QUIT && lastPhase !== PHASE_QUIT) window.close()
      lastPhase = phase
      paint(game.frame())
      const progress = game.progress()
      if (progress) writeStored(SAVE_KEY, progress)
      requestAnimationFrame(loop)
    } catch (error) {
      showError(error)
    }
  }
  requestAnimationFrame(loop)
}
