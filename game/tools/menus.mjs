// Opens every menu in headless Chromium and stores pictures in dist/menus.
// Usage: node tools/menus.mjs [names, comma separated, or all] [heavy] [empty]
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const globals = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim()
const { chromium } = createRequire(join(globals, 'index.js'))('playwright')
const heavy = process.argv.includes('heavy')
const empty = process.argv.includes('empty')
const folder = join(root, 'dist', 'menus')
mkdirSync(folder, { recursive: true })

const locker = []
for (let index = 0; index < (heavy ? 28 : 11); index += 1) {
  const stats = [[0, 1, 9, 10], [2, 3, 4, 14], [5, 6, 8, 16], [11, 12, 0, 9]][index % 4]
  const rarity = index % 4
  const values = stats.map((stat, place) => (place > rarity + 1 ? 0 : [6, 9, 10, 11].includes(stat) ? 3.4 * (place + 1) : 0.08 * (place + 1.5)) * (heavy ? 30 : 1))
  if (rarity === 3) values[3] = -30
  locker.push(index % 5, rarity, index % 3 === 0 ? 4 : index % 2, heavy ? index * 5 : index % 4 ? 0 : 2, ...stats.map((stat, place) => (place > rarity + 1 ? 15 : stat)), ...values)
}
const progress = empty ? '' : JSON.stringify({ best_seconds: 1290, best_level: 46, runs: 31, wins: 0 + (heavy ? 88 : 1), fees: heavy ? 987654321 : 2480, office: heavy ? [80, 75, 60, 55, 50, 44] : [6, 4, 3, 2, 1, 0], case_level: heavy ? 12 : 1, case_best: heavy ? 14 : 2, locker, dressed: [1, 2, 3, 4, 10], clauses: [0, 1, 3], rituals: [1, 4], pylon: 2, pylons: [4, 1, 12, 0, heavy ? 1500 : 3], boss_best: heavy ? 23 : 3, wave_best: heavy ? 145 : 14, counts: [12840, 96, 11, 34, 9, 12, 27, 310, 77, 21, 90000, 3, 40, 12, 18, 6, 18000, 9200].map((value) => value * (heavy ? 54321 : 1)), cases: [0, 1, 3, 5, 7, 8, 10, 12, 15, 19], hints: Array.from({ length: 12 }, (unused, index) => index) })

// A career in its first hours: rows of UNLOCKS that are open, deeds, rank.
const career = empty ? '' : JSON.stringify({ sandbox: false, unlocked: heavy ? Array.from({ length: 60 }, (unused, index) => index) : [0, 1, 2, 3, 8, 14, 15, 16, 18, 19, 22, 23, 28, 49], service: heavy ? 9000000 : 420, feats: [4, 5, 1, 2, 0, 3, 1, 1, 0, 0, 11, 4, 0, 0, 7, 4, 3, 0, 0, 2], runs: 5, best_seconds: 690, best_level: 27, fees: 640, counts: [5200, 31, 2, 12, 5, 1, 3, 44, 61, 9, 9000, 1, 11, 4, 2, 2, 2400, 900], locker: locker.slice(0, 39), dressed: [1, 2, 3, 0, 0] })

// Name: phase number of game_example (99 stays in the title, from 100 on in the career), then keys to press
const SCREENS = {
  title: [99, []],
  forms: [2, ['ArrowRight']],
  hire: [17, []],
  payday: [18, []],
  writs: [3, ['ArrowRight']],
  gear: [7, []],
  seals: [8, ['ArrowDown', 'ArrowRight']],
  runes: [15, ['ArrowDown']],
  pause: [4, []],
  over: [5, []],
  won: [6, []],
  values: [12, []],
  tools: [12, ['ArrowRight']],
  records: [12, ['ArrowLeft']],
  menu: [10, ['Escape']],
  dungeons: [10, ['Digit1']],
  arena: [10, ['Digit2']],
  boss: [10, ['Digit3']],
  altar: [10, ['Digit4']],
  pylons: [10, ['Digit5']],
  rituals: [10, ['Digit6']],
  staff: [10, ['Digit7']],
  wardrobe: [10, ['Digit8', 'ArrowRight', 'ArrowRight']],
  cases: [10, ['Escape', 'Digit4', 'ArrowDown', 'ArrowRight']],
  settings: [10, ['Escape', 'Digit5', 'ArrowDown']],
  guide: [10, ['Digit9']],
  guideforms: [10, ['Digit9', 'ArrowRight', 'ArrowUp']],
  guidelobby: [10, ['Digit9', 'ArrowRight', 'ArrowRight']],
  guidevalues: [10, ['Digit9', ...Array(4).fill('ArrowRight')]],
  guidetools: [10, ['Digit9', ...Array(5).fill('ArrowRight')]],
  guideclauses: [10, ['Digit9', ...Array(6).fill('ArrowRight')]],
  guidesets: [10, ['Digit9', ...Array(7).fill('ArrowRight'), 'ArrowUp']],
  guiderivals: [10, ['Digit9', ...Array(8).fill('ArrowRight'), 'ArrowUp']],
  guiderunes: [10, ['Digit9', 'ArrowLeft']],
  smithy: [10, [{ building: [480, 420] }]],
  careerlobby: [110, []],
  careerdungeons: [110, ['Digit1']],
  careerpylons: [110, ['Digit5']],
  careerstaff: [110, ['Digit7']],
  careergoals: [110, ['Escape', 'Digit4', 'ArrowRight']],
  careercases: [110, ['Escape', 'Digit4', 'Enter']],
  careermenu: [110, ['Escape']],
  careerforms: [102, []],
  careerover: [105, []],
  careerfinds: [120, []],
  careerwon: [106, []],
  goodbye: [10, ['Escape', 'ArrowUp', 'Enter']],
}

const wanted = process.argv[2] && !['all', 'heavy', 'empty'].includes(process.argv[2]) ? process.argv[2].split(',') : Object.keys(SCREENS)
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
page.on('pageerror', (error) => console.log(`page error: ${error.message}`))
await page.addInitScript(([saved, career]) => {
  localStorage.setItem('overdue-quality', 'high')
  if (career) localStorage.setItem('overdue-career', career)
  else localStorage.removeItem('overdue-career')
  if (saved) localStorage.setItem('overdue-progress', saved)
  else localStorage.removeItem('overdue-progress')
  // Keeps the number of the world, so that a screen can be opened from outside.
  const original = WebAssembly.instantiate
  WebAssembly.instantiate = async (...values) => {
    const result = await original(...values)
    const exports = { ...result.instance.exports }
    const create = exports.game_new
    exports.game_new = (seed) => {
      const handle = create(5n)
      window.openExample = (number, large) => exports.game_example(handle, number, large)
      return handle
    }
    return { instance: { exports }, module: result.module }
  }
}, [progress, career])

for (const name of wanted) {
  if (!SCREENS[name]) { console.log(`unknown screen: ${name}`); continue }
  const [number, keys] = SCREENS[name]
  if (page.url().startsWith('file:')) await page.reload()
  else await page.goto(`file://${join(root, 'dist', 'index.html')}`)
  await page.waitForFunction(() => document.querySelector('#loading').hidden && window.openExample, null, { timeout: 60000 })
  await page.waitForTimeout(300)
  if (number !== 99) await page.evaluate(([phase, large]) => window.openExample(phase, large), [number, heavy ? 1 : 0])
  await page.waitForTimeout(700)
  for (const key of keys) {
    if (key.building) await page.mouse.click(...key.building.map((value) => (value * 1600) / 960))
    else await page.keyboard.press(key)
    await page.waitForTimeout(260)
  }
  const pointer = process.env.POINTER
  if (pointer) await page.mouse.move(...pointer.split(',').map((value) => (Number(value) * 1600) / 960))
  await page.waitForTimeout(name === 'over' || name === 'won' ? 2600 : 500)
  const failure = await page.evaluate(() => (document.querySelector('#error').hidden ? '' : document.querySelector('#error').textContent))
  if (failure) console.log(`${name}: ${failure}`)
  writeFileSync(join(folder, `${name}${heavy ? '-heavy' : ''}${empty ? '-empty' : ''}.png`), await page.screenshot())
}
console.log(`${wanted.length} screens in ${folder}`)
await browser.close()
