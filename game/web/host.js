// Browser host: input, fixed time step, drawing, sound, storage. Contains no game rules.
import { loadGame, KEYS, STRIDE } from './bridge.js'
import { loadAtlas } from './atlas.js'
import { loadFonts } from './text.js'
import { createRenderer } from './gl.js'
import { readGamepad } from './gamepad.js'
import { createSound } from './audio.js'

const VIEW = { width: 960, height: 540 }
// Number from game_stat in game/wasm.blood
const PHASE_PLAYING = 1
const PHASE_QUIT = 14
const STEP_MS = 1000 / 60
// The sandbox keeps the key from before the career existed, so old saves live on there.
const SANDBOX_KEY = 'overdue-progress'
const CAREER_KEY = 'overdue-career'
const CAREER_MARK = '"sandbox":false'
const SOUND_KEY = 'overdue-sound'
// auto, high, medium or low. Only for tests, players use the settings of the game.
const QUALITY_KEY = 'overdue-quality'
// Order of `QUALITY_NAMES` in game/settings.blood
const QUALITY_ORDER = ['auto', 'high', 'medium', 'low']
// Numbers of game_stat
const STAT_PHASE = 0
const STAT_QUALITY = 20
const STAT_AUTO_WALK = 21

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
const controls = document.querySelector('#controls')
const menuButton = document.querySelector('#menu')
const fullButton = document.querySelector('#full')
const muteButton = document.querySelector('#mute')
const volumeSlider = document.querySelector('#volume')

let held = 0
// A short tap counts as held for at least one time step.
let tapped = 0
const pointer = { x: 0, y: 0 }
// The key caps on the screen show what was used last.
let usesGamepad = false
let game = null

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
  placeControls(scale)
}

// The controls sit in the free lower right corner of the picture, or below it where the window is taller.
function placeControls(scale) {
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const unit = Math.min(Math.max(scale, coarse ? 1.3 : 0.8), 2.4)
  const besides = (window.innerWidth - VIEW.width * scale) / 2
  const below = (window.innerHeight - VIEW.height * scale) / 2
  const room = 40 * unit
  controls.style.setProperty('--unit', `${unit}px`)
  controls.style.right = `${besides + 8 * unit}px`
  controls.style.bottom = `${below > room ? below - room : below + 3 * scale}px`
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
  muteButton.setAttribute('aria-pressed', String(sound.muted))
  volumeSlider.value = String(sound.volume)
  volumeSlider.style.setProperty('--level', `${sound.muted ? 0 : sound.volume * 100}%`)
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

function removeStored(key) {
  try {
    localStorage.removeItem(key)
  } catch {
    // nothing was stored
  }
}

function showMessage(message) {
  document.querySelector('#error p').textContent = message
  document.querySelector('#error').hidden = false
  document.querySelector('#loading').hidden = true
}

// The browser only paints the bar between two pieces of work.
function report(share) {
  document.querySelector('#loading i').style.width = `${Math.round(share * 100)}%`
  return new Promise((resolve) => setTimeout(resolve, 0))
}

const isPlaying = () => game !== null && game.stat(STAT_PHASE) === PHASE_PLAYING

function press(bit) {
  tapped |= bit
}

function pauseShift() {
  held = 0
  if (isPlaying()) press(KEYS.pause)
}

// Leaving the full picture with Escape never reaches the game as a key, so it also pauses.
let leavingOnPurpose = false

async function toggleFull() {
  try {
    if (document.fullscreenElement) {
      leavingOnPurpose = true
      await document.exitFullscreen()
      return
    }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    await navigator.keyboard?.lock?.(['Escape'])
  } catch {
    // forbidden in some embedded pages
  }
}

function listenFull() {
  fullButton.hidden = !document.fullscreenEnabled
  fullButton.addEventListener('click', () => {
    toggleFull()
    fullButton.blur()
  })
  document.addEventListener('fullscreenchange', () => {
    const full = document.fullscreenElement !== null
    fullButton.setAttribute('aria-pressed', String(full))
    if (!full && !leavingOnPurpose) pauseShift()
    if (!full) leavingOnPurpose = false
    resize()
  })
}

const showError = (error) => showMessage(`The game was stopped: ${error.message}`)

function listen() {
  listenFull()
  menuButton.addEventListener('click', () => {
    effects.wake()
    press(KEYS.pause)
    menuButton.blur()
  })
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
    // Shortcuts of the browser such as Ctrl R stay what they are.
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.code === 'KeyM' && !event.repeat) changeSound({ muted: !sound.muted })
    if (event.code === 'KeyV' && !event.repeat) toggleFull()
    if (controls.contains(event.target)) return
    const bit = KEY_MAP[event.code]
    if (!bit) return
    event.preventDefault()
    usesGamepad = false
    effects.wake()
    held |= bit
    tapped |= bit
  })
  window.addEventListener('keyup', (event) => {
    held &= ~(KEY_MAP[event.code] ?? 0)
  })
  window.addEventListener('blur', () => {
    held = 0
    // Somebody who lets the game walk alone may watch it from another window.
    if (game.stat(STAT_AUTO_WALK) === 0) pauseShift()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseShift()
  })
  canvas.addEventListener('webglcontextlost', pauseShift)
  canvas.addEventListener('contextmenu', (event) => event.preventDefault())
  canvas.addEventListener('pointermove', movePointer)
  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return
    movePointer(event)
    usesGamepad = false
    // The button may be released outside of the window.
    canvas.setPointerCapture(event.pointerId)
    effects.wake()
    held |= KEYS.pointer
    tapped |= KEYS.pointer
  })
  for (const name of ['pointerup', 'pointercancel']) {
    window.addEventListener(name, (event) => {
      if (event.isPrimary) held &= ~KEYS.pointer
    })
  }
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

export async function openRenderer(assets, quality = 'auto') {
  resize()
  await loadFonts(assets.fonts)
  await report(0.1)
  // Decoding the figures takes most of the time.
  const atlas = await loadAtlas(assets.atlas, assets.pages, (share) => report(0.1 + 0.7 * share))
  await report(0.85)
  const renderer = createRenderer(canvas, atlas, readStored(QUALITY_KEY) || quality)
  if (renderer) await renderer.getReady((share) => report(0.85 + 0.15 * share))
  document.querySelector('#loading').hidden = true
  return renderer
}

const NO_PICTURE = 'This game needs WebGL 2. Please switch on hardware acceleration or use a current browser.'

export async function start(wasmBytes, assets) {
  if (!window.WebGL2RenderingContext) {
    showMessage(NO_PICTURE)
    return
  }
  game = await loadGame(wasmBytes, Date.now())
  game.restore(readStored(SANDBOX_KEY))
  // A damaged career must not end up in the sandbox.
  const career = readStored(CAREER_KEY)
  if (career?.includes(CAREER_MARK)) game.restore(career)
  let quality = game.stat(STAT_QUALITY)
  const renderer = await openRenderer(assets, QUALITY_ORDER[quality])
  if (!renderer) {
    showMessage(NO_PICTURE)
    return
  }
  effects = createSound()
  restoreSound()
  controls.hidden = false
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
      if (pad) usesGamepad = true
      if (pad & ~padBefore && navigator.userActivation?.hasBeenActive !== false) effects.wake()
      tapped |= pad & ~padBefore
      padBefore = pad
      while (backlog >= stepMs) {
        game.step(held | pad | tapped | (usesGamepad ? KEYS.gamepad : 0), pointer.x, pointer.y)
        tapped = 0
        effects.play(game.sounds())
        backlog -= stepMs
      }
      // Browsers only close windows that a page opened itself. Otherwise the goodbye view stays.
      const phase = game.stat(STAT_PHASE)
      if (phase === PHASE_QUIT && lastPhase !== PHASE_QUIT && (window.opener || history.length === 1)) window.close()
      lastPhase = phase
      if (game.stat(STAT_QUALITY) !== quality) {
        quality = game.stat(STAT_QUALITY)
        removeStored(QUALITY_KEY)
        renderer.setQuality(QUALITY_ORDER[quality])
      }
      const { shapes, texts } = game.frame()
      renderer.draw(shapes, texts, now)
      effects.enter(readPlace(shapes))
      const progress = game.progress()
      if (progress) writeStored(progress.includes(CAREER_MARK) ? CAREER_KEY : SANDBOX_KEY, progress)
      requestAnimationFrame(loop)
    } catch (error) {
      showError(error)
    }
  }
  requestAnimationFrame(loop)
}
