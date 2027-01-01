// Measures the balance with forced builds, whole runs and careers. No browser needed.
// Builds a copy of the game with the hooks from tools/probe.blood in its interface, so the game itself stays free of them.
// Usage: node tools/probe.mjs runs|tools|first|runes|seals|clauses|writs|sets|heroes|places|career|overtime|late|arena|boss [seeds] [auto|veteran] [upgrades like 4,4,4,2,3,2]
// The variable FIRST sets the first seed, WORKERS the number of threads, BUILD=0 keeps the last copy,
// SHORT=1 leaves out the minutes,
// PROGRESS adds saved progress as JSON.
import { execFileSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { loadGame, KEYS } from '../web/bridge.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const copy = `${root}dist/probe`
const VETERAN = 2 ** 29
const MODES = { dungeon: 0, arena: 1, boss: 2 }
const TOOLS = ['Gavel', 'Red Letter', 'Final Notice', 'Small Change', 'Burning Files', 'Closing Bell', 'Red Tape', 'Guard Dog', 'Paper Clip', 'Counterclaim']
const RUNES = ['Ricochet', 'Frost', 'Vampire', 'Giant', 'Swarm', 'Echo', 'Midas', 'Magnet', 'Thunder', 'Glass']
const SEALS = ['Wax', 'Ink', 'Ash', 'Salt', 'Ribbon', 'Thorn', 'Mirror', 'Crown']
const CLAUSES = { 'Scorched Earth': [2, 2, 0], 'Frozen Assets': [3, 3, 5], 'Fine Print': [1, 6, 1], 'Blood Money': [7, 0, 5], Foreclosure: [0, 3, 7], 'Compound Fee': [4, 7, 6], 'Open House': [4, 4, 1], 'Rush Order': [1, 1, 5] }
const WRITS = ['Arson Clause', 'Chain Letter', 'Compound Interest', 'Iron Collar', 'Night Shift', 'Extra Staff', 'Bigger Shelf', 'Panic Clause']
const SETS = ['Municipal', 'Collector', 'Courier', 'Archive', 'Cold Case']
// Orders of `game_force`.
const ORDER = { onlyTool: 0, rune: 1, seal: 2, writ: 3, levels: 4, clock: 5, set: 6, heal: 7, bonus: 8, tool: 9, toughness: 10, menace: 11, experience: 12 }

const number = (value, digits = 0) => value.toFixed(digits)
const average = (values) => values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1)
const quantile = (values, share) => [...values].sort((first, second) => first - second)[Math.min(Math.floor(values.length * share), values.length - 1)] ?? 0

async function openGame(wasm, seed) {
  // The bridge keeps the instance to itself, so it is caught on the way.
  const instantiate = WebAssembly.instantiate
  let exports, handle
  WebAssembly.instantiate = async (...values) => {
    const result = await instantiate(...values)
    exports = result.instance.exports
    return { instance: { exports: { ...exports, game_new: (value) => (handle = exports.game_new(value)) } } }
  }
  const game = await loadGame(wasm, seed)
  WebAssembly.instantiate = instantiate
  game.force = (order, first = 0, second = 0, amount = 0) => exports.game_force(handle, order, first, second, amount)
  game.read = (index) => exports.game_read(handle, index)
  return game
}

function startShift(game, { progress = {}, place = 'dungeon', bot = 'auto', tier = 1 }) {
  game.restore(JSON.stringify({ hints: Array.from({ length: 13 }, (unused, index) => index), boss_best: tier - 1, ...progress }))
  for (const key of [progress.sandbox === false ? KEYS.choice1 : KEYS.choice2, KEYS[`choice${MODES[place] + 1}`], KEYS.confirm, KEYS.autoSign | (bot === 'idle' ? 0 : KEYS.autoWalk)]) {
    game.step(key)
    game.step(0)
  }
  if (bot === 'veteran') game.step(VETERAN)
}

// Plays one shift to its end. `opening` holds orders that are given at once.
function playShift(game, { minutes = 24, place = 'dungeon', opening = [], ...options }) {
  startShift(game, { place, ...options })
  for (const order of opening) game.force(...order)
  const marks = []
  let steps = 0, won = false, winSeconds = 0, slowest = 0, recent = 0, recentSteps = 0
  while (game.stat(1) < minutes * 60 && game.stat(0) !== 5 && steps < 600000) {
    const begin = performance.now()
    game.step(0)
    const time = performance.now() - begin
    slowest = Math.max(slowest, time)
    recent += time
    recentSteps += 1
    steps += 1
    if (game.stat(0) === 6) {
      won = true
      winSeconds = game.stat(1)
      if (place === 'boss' || options.stopAtWin) break
      game.step(KEYS.confirm)
      game.step(0)
    }
    if (game.stat(1) >= (marks.length + 1) * 60) {
      marks.push({ level: game.stat(2), crowd: game.stat(3), health: game.stat(6), step: recent / recentSteps, slowest, fees: game.read(23) })
      recent = recentSteps = slowest = 0
    }
  }
  const saved = game.progress()
  const share = TOOLS.map((unused, tool) => game.read(10 + tool) ? game.read(tool) : -1)
  return { won, winSeconds, minutes: game.stat(1) / 60, wave: game.stat(7), level: game.stat(2), crowd: game.stat(4), kills: game.stat(5), sites: game.stat(8), by: game.stat(12), booked: game.read(22), bossLeft: game.read(26), dealt: share, marks, saved }
}

// A single tool in a crowd of its time that cannot die: how much does it settle, and how much does it suffer?
// It gets half the forms of that time, about what one of five tools has in a real shift.
function testBuild(game, { minute = 12, tool = 0, orders = [], seconds = 90, levels, ...options }) {
  startShift(game, options)
  game.force(ORDER.onlyTool, tool, 1)
  for (const order of orders) game.force(...order)
  game.force(ORDER.levels, levels ?? Math.round(minute * 1.7))
  for (let step = 0; step < 40000 && (game.stat(0) !== 1 || step < 60); step += 1) game.step(0)
  for (const order of orders) if (order[0] === ORDER.rune || order[0] === ORDER.seal) game.force(...order)
  game.force(ORDER.clock, 0, 0, minute)
  let suffered = 0, kills = 0, dealt = 0, fees = 0
  const until = minute * 60 + seconds + 20
  const settled = () => TOOLS.reduce((sum, unused, index) => sum + game.read(index), 0)
  let measured = false, steps = 0, time = 0, slowest = 0
  while (game.stat(1) < until && game.stat(0) !== 5) {
    const before = game.read(20)
    const begin = performance.now()
    game.step(0)
    if (measured) {
      const spent = performance.now() - begin
      steps += 1
      time += spent
      slowest = Math.max(slowest, spent)
    }
    if (game.stat(0) === 6) game.step(KEYS.confirm)
    if (!measured && game.stat(1) > minute * 60 + 20) {
      measured = true
      kills = game.stat(5)
      dealt = settled()
      fees = game.read(23)
    }
    if (measured) suffered += Math.max(before - game.read(20), 0)
    // Healed only when low, so that rules for low health still have their moment.
    if (game.stat(6) < 0.45) game.force(ORDER.heal)
  }
  return { kills: (game.stat(5) - kills) / seconds, dealt: (settled() - dealt) / seconds, suffered: suffered / seconds, fees: game.read(23) - fees, step: time / steps, slowest, crowd: game.stat(4) }
}

// ---- Career: what somebody does with the fees between two shifts.
const PRICES = [180, 150, 210, 240, 270, 450]
const APPEAL = [1.25, 1.1, 1.0, 0.8, 0.9, 0.6]
const WEIGHTS = [1, 1.1, 0.9, 1.2, 0.6, 1.1, 0.025, 0.3, 0.5, 0.007, 0.07, 0.22, 0.8, 0.35, 0.9, 0, 0.4]
function spend(progress, prices) {
  let bought = 0
  progress.office = Array.from({ length: 6 }, (unused, index) => progress.office?.[index] ?? 0)
  for (;;) {
    const price = (index) => Math.floor(prices.start[index] * prices.growth ** progress.office[index])
    const best = [0, 1, 2, 3, 4, 5].sort((first, second) => price(first) / APPEAL[first] - price(second) / APPEAL[second])[0]
    if (price(best) > progress.fees) return bought
    progress.fees -= price(best)
    progress.office[best] += 1
    bought += 1
  }
}
function dressUp(progress) {
  const locker = progress.locker ?? []
  const best = [0, 0, 0, 0, 0]
  progress.dressed = [0, 0, 0, 0, 0]
  for (let place = 0; place * 12 < locker.length; place += 1) {
    const item = locker.slice(place * 12, place * 12 + 12)
    const score = [0, 1, 2, 3].reduce((sum, index) => sum + item[8 + index] * WEIGHTS[item[4 + index]], 0)
    if (score > best[item[0]]) {
      best[item[0]] = score
      progress.dressed[item[0]] = place + 1
    }
  }
}
async function playCareer(wasm, { seed, bot, shifts = 25, prices, progress = {} }) {
  const saved = { ...progress }
  const story = []
  for (let shift = 0; shift < shifts; shift += 1) {
    const game = await openGame(wasm, seed * 1000 + shift)
    const result = playShift(game, { progress: saved, bot, minutes: 20.8 + 5, stopAtWin: true })
    const before = saved.fees ?? 0
    Object.assign(saved, JSON.parse(result.saved || '{}'))
    const earned = (saved.fees ?? 0) - before
    const caseLevel = saved.case_level ?? 0
    const bought = spend(saved, prices)
    dressUp(saved)
    if (result.won) saved.case_level = saved.case_best
    story.push({ won: result.won, minutes: result.minutes, earned, bought, caseLevel, level: result.level, office: [...saved.office] })
  }
  return story
}

async function work(job) {
  if (job.kind === 'career') return playCareer(workerData.wasm, job)
  const game = await openGame(workerData.wasm, job.seed)
  return job.kind === 'shift' ? playShift(game, job) : testBuild(game, job)
}

if (!isMainThread) {
  parentPort.on('message', async ({ index, job }) => parentPort.postMessage({ index, result: await work(job) }))
}

function runJobs(jobs, wasm) {
  return new Promise((resolve, reject) => {
    const results = new Array(jobs.length)
    let next = 0, open = jobs.length
    const crew = Array.from({ length: Number(process.env.WORKERS ?? 2) }, () => new Worker(fileURLToPath(import.meta.url), { workerData: { wasm } }))
    for (const worker of crew) {
      const give = () => next < jobs.length && worker.postMessage({ index: next, job: jobs[next++] })
      worker.on('error', reject)
      worker.on('message', ({ index, result }) => {
        results[index] = result
        open -= 1
        if (open === 0) {
          crew.forEach((member) => member.terminate())
          resolve(results)
        } else give()
      })
      give()
    }
  })
}

function buildCopy() {
  rmSync(copy, { recursive: true, force: true })
  mkdirSync(copy, { recursive: true })
  for (const name of ['game', 'package.blood']) cpSync(root + name, `${copy}/${name}`, { recursive: true })
  const hooks = readFileSync(`${root}tools/probe.blood`, 'utf8')
  appendFileSync(`${copy}/game/wasm.blood`, hooks)
  execFileSync('blood', ['build', 'game.wasm', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '--opt', '3', '-o', `${copy}/probe.wasm`], { cwd: copy, stdio: ['ignore', 'ignore', 'inherit'] })
}

function readPrices() {
  const content = readFileSync(`${root}game/content.blood`, 'utf8')
  const start = [...content.matchAll(/OfficeKind \{ name: .*price: ([\d.]+) \}/g)].map((match) => Number(match[1]))
  return { start: start.length === 6 ? start : PRICES, growth: Number(content.match(/OFFICE_GROWTH: f32 = ([\d.]+)/)[1]) }
}

function describeShifts(name, shifts) {
  const minutes = shifts.map((shift) => shift.minutes)
  const deaths = shifts.filter((shift) => !shift.won)
  console.log(`${name}: won ${shifts.filter((shift) => shift.won).length}/${shifts.length}, minutes 10% ${number(quantile(minutes, 0.1), 1)} 25% ${number(quantile(minutes, 0.25), 1)} 50% ${number(quantile(minutes, 0.5), 1)} 75% ${number(quantile(minutes, 0.75), 1)} 90% ${number(quantile(minutes, 0.9), 1)}, fees when lost ${number(quantile(deaths.map((shift) => shift.booked), 0.5))}, wave ${number(average(shifts.map((shift) => shift.wave)), 1)}, sites per 10 min ${number(average(shifts.map((shift) => shift.sites / shift.minutes * 10)), 1)}`)
  const causes = {}
  for (const shift of deaths) causes[shift.by] = (causes[shift.by] ?? 0) + 1
  console.log(`  ends by ${Object.entries(causes).sort((first, second) => second[1] - first[1]).slice(0, 7).map(([by, count]) => `${by}:${count}`).join(' ')}`)
}
function describeMarks(shifts) {
  const last = Math.max(...shifts.map((shift) => shift.marks.length))
  const rows = []
  for (let minute = 1; minute <= last; minute += minute < 2 ? 1 : 2) {
    const marks = shifts.map((shift) => shift.marks[minute - 1]).filter(Boolean)
    if (marks.length) rows.push(`${minute}m n${marks.length} L${number(average(marks.map((mark) => mark.level)))} ${number(average(marks.map((mark) => mark.crowd)))}e ${number(average(marks.map((mark) => mark.step)), 2)}ms max ${number(Math.max(...marks.map((mark) => mark.slowest)), 1)}`)
  }
  console.log(`  ${rows.join(' | ')}`)
}

async function main() {
  const [what = 'runs', count = '24', bot = 'auto', upgrades = ''] = process.argv.slice(2)
  const seeds = Array.from({ length: Number(count) }, (unused, index) => index + Number(process.env.FIRST ?? 1))
  if (process.env.BUILD !== '0') buildCopy()
  const wasm = readFileSync(process.env.WASM ?? `${copy}/probe.wasm`)
  const progress = { ...(upgrades ? { office: upgrades.split(',').map(Number) } : {}), ...JSON.parse(process.env.PROGRESS ?? '{}') }
  // FORCE='10:1.3,11:1.2' tries factors on health, damage and experience before they are written down.
  const opening = (process.env.FORCE ?? '').split(',').filter(Boolean).map((pair) => [Number(pair.split(':')[0]), 0, 0, Number(pair.split(':')[1])])
  // Plays every row over all seeds and returns the results per row.
  const table = async (rows) => {
    const jobs = rows.flatMap((row) => seeds.map((seed) => ({ seed, bot, progress, opening, ...row.job })))
    const results = await runJobs(jobs, wasm)
    return rows.map((row, index) => ({ ...row, results: results.slice(index * seeds.length, (index + 1) * seeds.length) }))
  }
  const compare = async (rows, base = 0) => {
    const tables = await table(rows)
    const tests = tables.flatMap((row) => row.results)
    console.log(`step ${number(average(tests.map((test) => test.step)), 2)} ms, slowest ${number(Math.max(...tests.map((test) => test.slowest)), 1)} ms, largest crowd ${Math.max(...tests.map((test) => test.crowd))}`)
    const done = tables.map((row) => ({ name: row.name, group: row.group, kills: average(row.results.map((result) => result.kills)), dealt: average(row.results.map((result) => result.dealt)), suffered: average(row.results.map((result) => result.suffered)), fees: average(row.results.map((result) => result.fees)) }))
    for (const row of done) {
      const first = done.find((other) => other.group === row.group) ?? done[base]
      console.log(`${(row.group ?? '').padEnd(14)} ${row.name.padEnd(18)} kills/s ${number(row.kills, 1).padStart(6)} (${number(row.kills / first.kills, 2)}) damage/s ${number(row.dealt).padStart(8)} (${number(row.dealt / first.dealt, 2)}) suffered/s ${number(row.suffered, 1).padStart(5)} (${number(row.suffered / first.suffered, 2)}) fees ${number(row.fees)}`)
    }
  }
  const socket = (tool, seals, level = 1) => seals.map((seal, place) => [ORDER.seal, tool * 3 + place, seal, level])
  const minute = Number(process.env.MINUTE ?? 12)
  const tools = process.env.TOOLS ? process.env.TOOLS.split(',').map(Number) : [0, 1, 3, 5]

  if (what === 'runs' || what === 'overtime' || what === 'arena') {
    const place = what === 'arena' ? 'arena' : 'dungeon'
    const [row] = await table([{ job: { kind: 'shift', place, stopAtWin: what === 'runs', minutes: Number(process.env.MINUTES ?? (what === 'overtime' ? 45 : 24)) } }])
    describeShifts(`${bot} ${place} ${upgrades || 'fresh'}`, row.results)
    if (process.env.SHORT !== '1') describeMarks(row.results)
  } else if (what === 'boss') {
    const rows = [1, 2, 3, 4, 5, 6, 8].map((tier) => ({ tier, job: { kind: 'shift', place: 'boss', tier, minutes: 8 } }))
    for (const row of await table(rows)) console.log(`${bot} boss tier ${row.tier}: won ${row.results.filter((result) => result.won).length}/${row.results.length}, minutes ${number(average(row.results.map((result) => result.minutes)), 1)}, boss health left when lost ${number(average(row.results.filter((result) => !result.won).map((result) => result.bossLeft)), 2)}`)
  } else if (what === 'first') {
    const rows = TOOLS.map((name, tool) => ({ name, job: { kind: 'shift', opening: [[ORDER.onlyTool, tool, 0]] } }))
    for (const row of await table(rows)) describeShifts(`first tool ${row.name}`, row.results)
  } else if (what === 'heroes' || what === 'places') {
    const rows = (what === 'heroes' ? [0, 1, 2, 3] : [0, 1, 2, 3]).map((index) => ({ name: `${what} ${index}`, job: { kind: 'shift', progress: { ...progress, best_seconds: 1500, best_level: 60, wins: 1, case_level: 0, [what === 'heroes' ? 'hero' : 'place']: index } } }))
    for (const row of await table(rows)) describeShifts(row.name, row.results)
  } else if (what === 'tools') {
    await compare(TOOLS.map((name, tool) => ({ name, job: { tool, minute } })))
  } else if (what === 'runes') {
    await compare(tools.flatMap((tool) => [{ group: TOOLS[tool], name: 'none', job: { tool, minute } }, ...RUNES.map((name, rune) => ({ group: TOOLS[tool], name, job: { tool, minute, orders: [[ORDER.rune, tool, rune, Number(process.env.LEVEL ?? 1)]] } }))]))
  } else if (what === 'seals' || what === 'clauses') {
    const list = what === 'seals' ? SEALS.map((name, seal) => [name, [seal, seal, seal]]) : Object.entries(CLAUSES)
    await compare(tools.flatMap((tool) => [{ group: TOOLS[tool], name: 'none', job: { tool, minute } }, ...list.map(([name, seals]) => ({ group: TOOLS[tool], name, job: { tool, minute, orders: socket(tool, seals) } }))]))
  } else if (what === 'writs') {
    await compare(tools.flatMap((tool) => [{ group: TOOLS[tool], name: 'none', job: { tool, minute } }, ...WRITS.map((name, writ) => ({ group: TOOLS[tool], name, job: { tool, minute, orders: [[ORDER.writ, writ, 1]] } }))]))
  } else if (what === 'sets') {
    await compare(tools.flatMap((tool) => [{ group: TOOLS[tool], name: 'none', job: { tool, minute } }, ...SETS.map((name, office) => ({ group: TOOLS[tool], name, job: { tool, minute, orders: [[ORDER.set, office, 4]] } }))]))
  } else if (what === 'late') {
    // Five tools and a hero who cannot fall, for the time per step in the thickest crowds.
    await compare([30, 45].map((late) => ({ name: `minute ${late}`, group: `${late}`, job: { tool: 1, minute: late, levels: late * 5, orders: [[ORDER.bonus, 9, 0, 1e7], ...[2, 3, 5, 8].map((tool) => [ORDER.tool, tool])] } })))
  } else if (what === 'career') {
    const careers = await runJobs(seeds.map((seed) => ({ kind: 'career', seed, bot, progress, shifts: Number(process.env.SHIFTS ?? 25), prices: readPrices() })), wasm)
    for (let shift = 0; shift < careers[0].length; shift += 1) {
      const rows = careers.map((career) => career[shift])
      console.log(`shift ${String(shift + 1).padStart(2)}: won ${rows.filter((row) => row.won).length}/${rows.length}, minutes ${number(quantile(rows.map((row) => row.minutes), 0.5), 1)}, fees ${number(quantile(rows.map((row) => row.earned), 0.5))}, bought ${number(average(rows.map((row) => row.bought)), 1)}, case ${number(average(rows.map((row) => row.caseLevel)), 1)}, office ${[0, 1, 2, 3, 4, 5].map((index) => number(average(rows.map((row) => row.office[index])))).join(',')}`)
    }
    const wins = careers.map((career) => career.findIndex((row) => row.won) + 1)
    console.log(`first win in shift: ${wins.map((win) => win || 'never').join(' ')}, wins per career ${number(average(careers.map((career) => career.filter((row) => row.won).length)), 1)}`)
  }
}
if (isMainThread) await main()
