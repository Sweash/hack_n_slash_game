// Plays with random keys, clicks and saves, also late and very strong shifts, and stops at the first trap or NaN.
// Usage: node tools/fuzz.mjs [rounds] [steps] [first seed]
import { readFileSync } from 'node:fs'
import { loadGame, STRIDE, KEYS } from '../web/bridge.js'

const rounds = Number(process.argv[2] ?? 24)
const steps = Number(process.argv[3] ?? 6000)
const first = Number(process.argv[4] ?? 1)
const wasm = readFileSync(new URL('../dist/game.wasm', import.meta.url))
const keys = Object.values(KEYS)

// The same seed gives the same numbers, so every failure can be played again.
function randomFrom(seed) {
  let state = seed * 2654435761 >>> 0
  return (limit) => {
    state = state + 0x6d2b79f5 >>> 0
    let mixed = Math.imul(state ^ state >>> 15, state | 1)
    mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61)
    return ((mixed ^ mixed >>> 14) >>> 0) % limit
  }
}

const HUGE = '18446744073709551615'
const FIELDS = ['best_seconds', 'best_level', 'runs', 'wins', 'fees', 'hero', 'focus', 'case_level', 'case_best', 'place', 'pylon', 'boss_best', 'wave_best']
const LISTS = ['office', 'dressed', 'clauses', 'rituals', 'pylons', 'counts', 'cases', 'hints', 'locker']
const NUMBERS = ['0', '1', '7', '50', '999', '4294967296', HUGE]
const STRONG = '{"office":[3000,3000,900,400,300,60],"best_seconds":4000,"best_level":90,"wins":3,"case_best":50,"case_level":50,"boss_best":99,"fees":900000000,"cases":[2,6,11,13,23]}'

function damagedSave(random) {
  const list = () => `[${Array.from({ length: random(3) ? random(14) : 12 * random(31) }, () => NUMBERS[random(NUMBERS.length)]).join(',')}]`
  const parts = [...FIELDS.map((name) => [name, () => NUMBERS[random(NUMBERS.length)]]), ...LISTS.map((name) => [name, list])]
  const text = `{${parts.filter(() => random(2)).map(([name, make]) => `"${name}":${make()}`).join(',')}}`
  return random(6) ? text : text.slice(0, random(text.length))
}

// The last inputs, printed after a failure.
const describe = (game, seed, step) => `seed ${seed}, step ${step}, phase ${game.stat(0)}, second ${game.stat(1).toFixed(1)}, level ${game.stat(2)}, crowd ${game.stat(3)}`

const seen = new Set()
let longest = 0
let mostRivals = 0
for (let seed = first; seed < first + rounds; seed += 1) {
  const random = randomFrom(seed)
  const game = await loadGame(wasm, seed)
  const saved = [damagedSave(random), STRONG, '', STRONG][seed % 4]
  let place = `seed ${seed}, loading ${saved}`
  try {
    game.restore(saved)
    game.frame()
    if (seed % 4 === 3) game.debug([30, 90, 260, 700][random(4)], random(3), random(4), random(5))
    let held = 0
    let pointer = [480, 270]
    // On some seeds both switches play nearly undisturbed, so that late phases are reached.
    const calm = seed % 3 === 0
    const menu = { 4: KEYS.pause, 5: KEYS.confirm, 6: KEYS.confirm, 0: [KEYS.choice1, KEYS.choice2][random(2)], 10: [KEYS.choice1, KEYS.choice2, KEYS.choice3][random(3)], 11: KEYS.confirm, 12: KEYS.pause, 13: KEYS.pause, 14: KEYS.confirm, 16: KEYS.pause }
    if (calm) for (const key of [[KEYS.choice1, KEYS.choice2, KEYS.choice2][random(3)], [KEYS.choice1, KEYS.choice2, KEYS.choice3][random(3)], KEYS.confirm, KEYS.autoSign | KEYS.autoWalk]) { game.step(key); game.step(0) }
    for (let step = 0; step < steps; step += 1) {
      if (random(calm ? 400 : 4) === 0) held = random(3) ? keys[random(keys.length)] : 0
      if (random(6) === 0) held &= ~(KEYS.pointer | KEYS.confirm)
      if (calm && step % 60 === 0) held = menu[game.stat(0)] ?? 0
      if (calm) held &= ~(KEYS.autoSign | KEYS.autoWalk)
      if (random(12) === 0) pointer = [random(961), random(541)]
      game.step(held, ...pointer)
      place = describe(game, seed, step)
      seen.add(game.stat(0))
      for (const index of [1, 6, 9]) if (!Number.isFinite(game.stat(index))) throw new Error(`value ${index} is not a number`)
      if (game.stat(3) > 1300) throw new Error('the crowd broke its limit')
      longest = Math.max(longest, game.stat(1))
      mostRivals = Math.max(mostRivals, game.stat(3))
      if (step % 29 !== 0) continue
      const { shapes } = game.frame()
      if (shapes.length % STRIDE !== 0 || !shapes.every(Number.isFinite)) throw new Error('the drawing list is broken')
      const progress = game.progress()
      if (progress) JSON.parse(progress)
      if (progress && random(40) === 0) game.restore(progress)
    }
  } catch (error) {
    console.error(`${error.message}\n${place}\nsave ${saved.slice(0, 1500)}`)
    process.exitCode = 1
  }
}
console.log(`${rounds} rounds of ${steps} steps, phases ${[...seen].sort((low, high) => low - high).join(' ')}, latest minute ${(longest / 60).toFixed(0)}, largest crowd ${mostRivals}`)
