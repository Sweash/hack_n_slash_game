// Plays careers from the first shift with both switches on and lists what every shift opens.
// Usage: node tools/career.mjs [seeds] [shifts] [auto|veteran]
import { readFileSync } from 'node:fs'
import { KEYS, loadGame } from '../web/bridge.js'

const seeds = Number(process.argv[2] ?? 2)
const shifts = Number(process.argv[3] ?? 15)
const veteran = process.argv[4] === 'veteran'
const wasm = readFileSync(new URL('../dist/game.wasm', import.meta.url))
const source = readFileSync(new URL('../game/unlocks.blood', import.meta.url), 'utf8')
const rows = [...source.matchAll(/^ {4}UnlockKind \{ kind: (\d+), item: (\d+), task: "([^"]+)"(.*)\}/gm)].map(([, kind, item, task, rest]) => ({ kind: Number(kind), item: Number(item), task, place: /place: (\d)/.exec(rest)?.[1] }))
const PHASE_OVER = 5
const PHASE_WON = 6

function press(game, ...keys) {
  for (const key of keys) {
    game.step(key)
    game.step(0)
  }
}

// The department with something left to find, otherwise the last open one in turn.
function choosePlace(saved, shift) {
  const open = [0, 1, 2, 3].filter((place) => place === 0 || saved.unlocked.includes(7 + place))
  const hidden = open.filter((place) => rows.some((row, index) => row.place === String(place) && !saved.unlocked.includes(index)))
  return hidden.length ? hidden[shift % hidden.length] : open[shift % open.length]
}

for (let seed = 1; seed <= seeds; seed += 1) {
  let saved = { sandbox: false, unlocked: [] }
  let minutes = 0
  for (let shift = 0; shift < shifts; shift += 1) {
    const game = await loadGame(wasm, seed * 1000 + shift)
    const place = choosePlace(saved, shift)
    game.restore(JSON.stringify({ ...saved, place }))
    press(game, KEYS.choice1)
    for (const [row, door] of [[1, 'choice4'], [0, null]]) {
      if (!saved.unlocked.includes(row) || !door) continue
      press(game, KEYS[door])
      for (let round = 0; round < 12; round += 1) press(game, KEYS[`choice${(round % 6) + 1}`])
      press(game, KEYS.pause)
    }
    press(game, KEYS.choice1, KEYS.confirm, KEYS.autoSign | KEYS.autoWalk)
    if (veteran) press(game, 2 ** 29)
    for (let step = 0; step < 200000 && ![PHASE_OVER, PHASE_WON].includes(game.stat(0)); step += 1) game.step(0)
    const won = game.stat(0) === PHASE_WON
    const before = saved.unlocked
    saved = JSON.parse(game.progress())
    minutes += game.stat(1) / 60
    const fresh = saved.unlocked.filter((row) => !before.includes(row)).map((row) => rows[row].task)
    console.log(`seed ${seed} shift ${shift + 1}: place ${place}, ${(game.stat(1) / 60).toFixed(1)} min${won ? ' WON' : ''}, level ${game.stat(2)}, rank ${game.stat(32)}, open ${saved.unlocked.length}/${rows.length}, fees ${saved.fees}\n    ${fresh.join(' | ') || '-'}`)
  }
  console.log(`seed ${seed}: ${minutes.toFixed(0)} minutes of play`)
}
