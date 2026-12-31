// Plays whole runs with auto sign and prints how they end. No browser needed.
// Usage: node tools/balance.mjs [seeds] [auto|idle] [minutes] [saved progress as JSON] [dungeon|arena|boss]
import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { loadGame, KEYS } from '../web/bridge.js'

const seeds = Number(process.argv[2] ?? 6)
const mode = process.argv[3] ?? 'auto'
const minutes = Number(process.argv[4] ?? 24)
const place = process.argv[6] ?? 'dungeon'
const wasm = readFileSync(new URL('../dist/game.wasm', import.meta.url))

for (let seed = 1; seed <= seeds; seed += 1) {
  const game = await loadGame(wasm, seed)
  game.restore(process.argv[5] ?? '')
  // Start menu, lobby, building, start.
  for (const key of [KEYS.confirm, KEYS[{ arena: 'choice2', boss: 'choice3' }[place] ?? 'choice1'], KEYS.confirm]) {
    game.step(key)
    game.step(0)
  }
  game.step(mode === 'auto' ? KEYS.autoSign | KEYS.autoWalk : KEYS.autoSign)
  const marks = []
  let nextMark = 120
  let slowest = 0
  let won = false
  const begin = performance.now()
  let steps = 0
  while (game.stat(1) < minutes * 60 && game.stat(0) !== 5 && steps < 200000) {
    const before = performance.now()
    game.step(0)
    slowest = Math.max(slowest, performance.now() - before)
    steps += 1
    if (game.stat(0) === 6) {
      won = true
      if (place === 'boss') break
      game.step(KEYS.confirm)
    }
    if (game.stat(1) >= nextMark) {
      marks.push(`${nextMark / 60}m L${game.stat(2)} ${game.stat(3)}e ${Math.round(game.stat(6) * 100)}%`)
      nextMark += 120
    }
  }
  const average = (performance.now() - begin) / steps
  console.log(`seed ${seed}: ${won ? 'WON' : 'lost'} ${(game.stat(1) / 60).toFixed(1)}m L${game.stat(2)} kills ${game.stat(5)} crowd ${game.stat(4)} sites ${game.stat(8)} wave ${game.stat(7)} | step ${average.toFixed(3)} ms, slowest ${slowest.toFixed(1)} ms\n   ${marks.join(' | ')}`)
}
