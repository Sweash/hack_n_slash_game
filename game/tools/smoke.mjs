// Plays the built Wasm without a browser and stops at a trap, NaN or a broken drawing list.
// Usage: node tools/smoke.mjs [steps] [seeds]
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
    if (shapes.length % STRIDE !== 0) throw new Error(`drawing list incomplete in step ${step}`)
    if (!shapes.every(Number.isFinite)) throw new Error(`NaN or Infinity in step ${step}`)
    const textShapes = shapes.filter((value, index) => index % STRIDE === 0 && (value === 2 || value === 15)).length
    if (texts.length - 1 !== textShapes) throw new Error(`texts do not match the drawing list in step ${step}`)
  }
  console.log(`Seed ${seed}: ${steps} steps ok, at most ${mostShapes} shapes, ${soundCount} sounds, slowest step ${slowest.toFixed(2)} ms, progress ${progress || 'none'}`)
  if (progress) {
    JSON.parse(progress)
    game.restore(progress)
    game.step(0)
  }
}

// Both switches on, through all modes, with every frame drawn now and then.
for (const [mode, key] of [['dungeon', KEYS.choice1], ['arena', KEYS.choice2], ['boss', KEYS.choice3]]) {
  const game = await loadGame(wasm, 5)
  game.restore('{"office":[30,30,30,20,20,8],"best_seconds":1500,"best_level":60}')
  for (const press of [KEYS.confirm, key, KEYS.confirm, KEYS.autoSign | KEYS.autoWalk]) {
    game.step(press)
    game.step(0)
  }
  const phases = new Set()
  for (let step = 0; step < 90000 && game.stat(0) !== 5; step += 1) {
    game.step(step % 900 === 0 && game.stat(0) === 6 ? KEYS.confirm : 0)
    phases.add(game.stat(0))
    if (step % 23 !== 0) continue
    const { shapes } = game.frame()
    if (!shapes.every(Number.isFinite)) throw new Error(`${mode}: NaN or Infinity in step ${step}`)
  }
  console.log(`${mode}: ${(game.stat(1) / 60).toFixed(1)} minutes ok, phases ${[...phases].sort((first, second) => first - second).join(' ')}`)
}
