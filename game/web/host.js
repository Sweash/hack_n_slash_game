// Browser Host: Eingabe, fester Zeitschritt, Zeichnen, Ton, Speichern. Enthält keine Spielregeln.
import { loadGame, STRIDE, KEYS } from './bridge.js'

const VIEW = { width: 960, height: 540 }
const STEP_MS = 1000 / 60
const SAVE_KEY = 'blood-game-progress'

// Bildquellen für SHAPE_SPRITE, Reihenfolge = Nummer im Spiel. Data URLs halten alles in einer Datei.
const SPRITES = []

// Klangnummer -> [Wellenform, Startfrequenz, Endfrequenz, Dauer in Sekunden, Lautstärke]
const SOUNDS = {
  1: ['triangle', 330, 660, 0.18, 0.2],
  2: ['square', 660, 990, 0.08, 0.1],
  3: ['sawtooth', 220, 80, 0.2, 0.2],
  4: ['sawtooth', 300, 40, 0.7, 0.2],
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
}

const canvas = document.querySelector('canvas')
const context = canvas.getContext('2d')
const images = SPRITES.map((source) => Object.assign(new Image(), { src: source }))

let held = 0
// Kurz angetippte Tasten zählen mindestens einen Zeitschritt lang als gehalten.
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

// Browser erlauben Ton erst nach einer Eingabe.
function wakeAudio() {
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume()
}

function playSound(number) {
  const sound = SOUNDS[number]
  if (!audio || !sound) return
  const [wave, from, to, duration, volume] = sound
  const start = audio.currentTime
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  oscillator.type = wave
  oscillator.frequency.setValueAtTime(from, start)
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration)
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start(start)
  oscillator.stop(start + duration)
}

// Weicher Lichtfleck je Farbe, einmal gemalt und danach nur noch kopiert.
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

const cssColor = (value) => `#${value.toString(16).padStart(6, '0')}`

function paint({ shapes, texts }) {
  const zoom = canvas.width / VIEW.width
  context.setTransform(zoom, 0, 0, zoom, 0, 0)
  context.globalAlpha = 1
  context.fillStyle = '#12161f'
  context.fillRect(0, 0, VIEW.width, VIEW.height)
  let textIndex = 0
  for (let offset = 0; offset < shapes.length; offset += STRIDE) {
    const [shape, posX, posY, sizeA, sizeB, extra, color, alpha] = shapes.subarray(offset, offset + STRIDE)
    context.globalAlpha = alpha
    context.fillStyle = cssColor(color)
    if (shape === 0) {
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
      context.font = `600 ${sizeA}px system-ui, sans-serif`
      context.textAlign = ['left', 'center', 'right'][sizeB]
      context.textBaseline = 'middle'
      const textWidth = context.measureText(texts[textIndex]).width
      if (extra > 0 && textWidth > extra) context.font = `600 ${(sizeA * extra) / textWidth}px system-ui, sans-serif`
      context.fillText(texts[textIndex], posX, posY)
      textIndex += 1
    } else if (shape === 3) {
      context.beginPath()
      context.arc(posX, posY, sizeA, 0, Math.PI * 2)
      context.lineWidth = sizeB
      context.strokeStyle = cssColor(color)
      context.stroke()
    } else if (shape === 4 && images[sizeB]?.complete) {
      context.save()
      context.translate(posX, posY)
      context.rotate(extra)
      context.drawImage(images[sizeB], -sizeA / 2, -sizeA / 2, sizeA, sizeA)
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

// Speicher kann gesperrt sein (privates Fenster, eingebettete Seite), das Spiel läuft dann ohne.
function readProgress() {
  try {
    return localStorage.getItem(SAVE_KEY) ?? ''
  } catch {
    return ''
  }
}

function writeProgress(value) {
  try {
    localStorage.setItem(SAVE_KEY, value)
  } catch {
    // ohne Speicher weiterspielen
  }
}

function showError(error) {
  const box = document.querySelector('#error')
  box.textContent = `Das Spiel wurde angehalten: ${error.message}`
  box.hidden = false
}

function listen() {
  window.addEventListener('resize', resize)
  window.addEventListener('keydown', (event) => {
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

// Zeitraffer zum Prüfen später Spielabschnitte: index.html#tempo=20
const readTempo = () => Number(new URLSearchParams(location.hash.slice(1)).get('tempo')) || 1

export async function start(wasmBytes) {
  const game = await loadGame(wasmBytes, Date.now())
  game.restore(readProgress())
  resize()
  listen()
  let previous = performance.now()
  let backlog = 0
  let tempo = readTempo()
  window.addEventListener('hashchange', () => {
    tempo = readTempo()
  })

  const loop = (now) => {
    try {
      // Nach einer langen Pause (Tab im Hintergrund) nicht alles nachholen.
      backlog = Math.min(backlog + now - previous, 100)
      const stepMs = STEP_MS / tempo
      previous = now
      while (backlog >= stepMs) {
        game.step(held | tapped, pointer.x, pointer.y)
        tapped = 0
        game.sounds().forEach(playSound)
        backlog -= stepMs
      }
      paint(game.frame())
      const progress = game.progress()
      if (progress) writeProgress(progress)
      requestAnimationFrame(loop)
    } catch (error) {
      showError(error)
    }
  }
  requestAnimationFrame(loop)
}
