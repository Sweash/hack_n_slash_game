// Browser host: input, fixed time step, drawing, sound, storage. Contains no game rules.
import { loadGame, KEYS, STRIDE } from './bridge.js'
import { loadAtlas } from './atlas.js'
import { loadFonts } from './text.js'
import { createRenderer } from './gl.js'
import { readGamepad } from './gamepad.js'
import { createSound } from './audio.js'

const VIEW = { width: 960, height: 540 }
// Number from game_stat in game/wasm.blood
const PHASE_QUIT = 14
const STEP_MS = 1000 / 60
const SAVE_KEY = 'overdue-progress'
const SOUND_KEY = 'overdue-sound'
// auto, high, medium or low
const QUALITY_KEY = 'overdue-quality'

// Entry of the drawing list that names the floor, see game/draw.blood
const SHAPE_GROUND = 14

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
const muteButton = document.querySelector('#mute')
const volumeSlider = document.querySelector('#volume')

let held = 0
// A short tap counts as held for at least one time step.
let tapped = 0
const pointer = { x: 0, y: 0 }

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height)
  canvas.style.width = `${VIEW.width * scale}px`
  canvas.style.height = `${VIEW.height * scale}px`
  // Assigning a size clears the picture, so only do it for a real change.
  const width = Math.max(Math.round(VIEW.width * scale * ratio), 1)
  const height = Math.max(Math.round(VIEW.height * scale * ratio), 1)
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
}

function movePointer(event) {
  const area = canvas.getBoundingClientRect()
  pointer.x = ((event.clientX - area.left) / area.width) * VIEW.width
  pointer.y = ((event.clientY - area.top) / area.height) * VIEW.height
}

const sound = { volume: 0.6, muted: false }
let effects = null

function applySound() {
  if (effects) effects.set(sound)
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

function showMessage(message) {
  const box = document.querySelector('#error')
  box.textContent = message
  box.hidden = false
}

const showError = (error) => showMessage(`The game was stopped: ${error.message}`)

function listen() {
  muteButton.addEventListener('click', () => {
    effects.wake()
    changeSound({ muted: !sound.muted })
    muteButton.blur()
  })
  volumeSlider.addEventListener('input', () => {
    effects.wake()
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
    effects.wake()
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
    effects.wake()
    held |= KEYS.pointer
    tapped |= KEYS.pointer
  })
  window.addEventListener('pointerup', () => {
    held &= ~KEYS.pointer
  })
}

// For testing late parts of a run: index.html#tempo=20 is a time lapse,
// #minute=15&place=2 starts late, with mode=1 in the arena, boss=1 to 4 calls a boss.
const readHash = (name) => Number(new URLSearchParams(location.hash.slice(1)).get(name)) || 0
const readTempo = () => readHash('tempo') || 1

// Place of the ambience. The floor is among the first entries of a scene, views without it are silent.
function readPlace(shapes) {
  for (let index = 0; index < Math.min(shapes.length, STRIDE * 8); index += STRIDE) if (shapes[index] === SHAPE_GROUND) return shapes[index + 3]
  return -1
}

export async function openRenderer(assets) {
  resize()
  await loadFonts(assets.fonts)
  const atlas = await loadAtlas(assets.atlas, assets.pages)
  document.querySelector('#loading').hidden = true
  return createRenderer(canvas, atlas, readStored(QUALITY_KEY) || 'auto')
}

export async function start(wasmBytes, assets) {
  const renderer = await openRenderer(assets)
  if (!renderer) {
    showMessage('This game needs WebGL 2. Please switch on hardware acceleration or use a current browser.')
    return
  }
  const game = await loadGame(wasmBytes, Date.now())
  game.restore(readStored(SAVE_KEY))
  effects = createSound()
  restoreSound()
  resize()
  listen()
  if (readHash('minute')) game.debug(readHash('minute'), readHash('mode'), readHash('place'), readHash('boss'))
  let previous = performance.now()
  let backlog = 0
  let lastPhase = 0
  let padBefore = 0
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
      const pad = readGamepad()
      tapped |= pad & ~padBefore
      padBefore = pad
      while (backlog >= stepMs) {
        game.step(held | pad | tapped, pointer.x, pointer.y)
        tapped = 0
        effects.play(game.sounds())
        backlog -= stepMs
      }
      // Browsers only close windows that a page opened itself. Otherwise the goodbye view stays.
      const phase = game.stat(0)
      if (phase === PHASE_QUIT && lastPhase !== PHASE_QUIT) window.close()
      lastPhase = phase
      const { shapes, texts } = game.frame()
      renderer.draw(shapes, texts, now)
      effects.enter(readPlace(shapes))
      const progress = game.progress()
      if (progress) writeStored(SAVE_KEY, progress)
      requestAnimationFrame(loop)
    } catch (error) {
      showError(error)
    }
  }
  requestAnimationFrame(loop)
}
