// Plays whole runs with auto sign and prints how they end. No browser needed.
// The variable FIRST sets the first seed, so several processes can share the work.
// Usage: node tools/balance.mjs [seeds] [auto|veteran|idle] [minutes] [saved progress as JSON] [dungeon|arena|boss]
import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { loadGame, KEYS } from '../web/bridge.js'

const seeds = Number(process.argv[2] ?? 6)
const mode = process.argv[3] ?? 'auto'
const minutes = Number(process.argv[4] ?? 24)
const place = process.argv[6] ?? 'dungeon'
const wasm = readFileSync(new URL('../dist/game.wasm', import.meta.url))

const first = Number(process.env.FIRST ?? 1)
const results = []
for (let seed = first; seed < first + seeds; seed += 1) {
  const game = await loadGame(wasm, seed)
  game.restore(process.argv[5] ?? '')
  // Start menu, lobby, building, start.
  for (const key of [KEYS.confirm, KEYS[{ arena: 'choice2', boss: 'choice3' }[place] ?? 'choice1'], KEYS.confirm]) {
    game.step(key)
    game.step(0)
  }
  game.step(mode !== 'idle' ? KEYS.autoSign | KEYS.autoWalk : KEYS.autoSign)
  if (mode === 'veteran') { game.step(0); game.step(2 ** 29) }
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
  results.push({ won, minutes: game.stat(1) / 60, wave: game.stat(7), level: game.stat(2), crowd: game.stat(4), step: (performance.now() - begin) / steps })
  const average = (performance.now() - begin) / steps
  console.log(`seed ${seed}: ${won ? 'WON' : 'lost'} ${(game.stat(1) / 60).toFixed(1)}m L${game.stat(2)} kills ${game.stat(5)} crowd ${game.stat(4)} sites ${game.stat(8)} runes ${game.stat(11)} by ${game.stat(12)} fees ${Math.round(game.stat(9))} wave ${game.stat(7)} | step ${average.toFixed(3)} ms, slowest ${slowest.toFixed(1)} ms\n   ${marks.join(' | ')}`)
}

// Summary over all seeds.
const middle = (name) => results.map((result) => result[name]).sort((first, second) => first - second)[Math.floor(results.length / 2)]
console.log(`${mode} ${place}: won ${results.filter((result) => result.won).length} of ${results.length}, median ${middle('minutes').toFixed(1)} minutes, wave ${middle('wave')}, level ${middle('level')}, crowd ${middle('crowd')}, step ${middle('step').toFixed(3)} ms`)
