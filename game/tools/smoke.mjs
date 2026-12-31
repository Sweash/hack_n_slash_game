// Spielt das gebaute Wasm ohne Browser durch und bricht bei Trap, NaN oder kaputter Zeichenliste ab.
// Aufruf: node tools/smoke.mjs [Zeitschritte] [Seeds]
import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { loadGame, STRIDE, KEYS } from '../web/bridge.js'

const steps = Number(process.argv[2] ?? 7200)
const seeds = Number(process.argv[3] ?? 5)
const wasm = readFileSync(new URL('../dist/game.wasm', import.meta.url))
const directions = [KEYS.left, KEYS.up, KEYS.right, KEYS.down]

for (let seed = 1; seed <= seeds; seed += 1) {
  const game = await loadGame(wasm, seed)
  let slowest = 0
  let mostShapes = 0
  let soundCount = 0
  let progress = ''
  for (let step = 0; step < steps; step += 1) {
    const move = directions[Math.floor(step / 40 + seed) % 4]
    const confirm = step % 120 === 0 ? KEYS.confirm : 0
    const before = performance.now()
    game.step(move | confirm, (step * 7) % 960, (step * 3) % 540)
    soundCount += game.sounds().length
    const { shapes, texts } = game.frame()
    progress = game.progress() || progress
    if (step > 60) slowest = Math.max(slowest, performance.now() - before)
    mostShapes = Math.max(mostShapes, shapes.length / STRIDE)
    if (shapes.length % STRIDE !== 0) throw new Error(`Zeichenliste unvollständig in Schritt ${step}`)
    if (!shapes.every(Number.isFinite)) throw new Error(`NaN oder Infinity in Schritt ${step}`)
    const textShapes = shapes.filter((value, index) => index % STRIDE === 0 && value === 2).length
    if (texts.length - 1 !== textShapes) throw new Error(`Texte passen nicht zur Zeichenliste in Schritt ${step}`)
  }
  console.log(`Seed ${seed}: ${steps} Schritte ok, max ${mostShapes} Formen, ${soundCount} Klänge, langsamster Schritt ${slowest.toFixed(2)} ms, Spielstand ${progress || 'keiner'}`)
  if (progress) {
    JSON.parse(progress)
    game.restore(progress)
    game.step(0)
  }
}
