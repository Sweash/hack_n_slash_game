// Plays the built game in headless Chromium and takes pictures of its important moments.
// Usage: node tools/shots.mjs [names or parts of names, comma separated, or all] [width]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundle, wrapPage } from './build.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const globals = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim()
const { chromium } = createRequire(join(globals, 'index.js'))('playwright')

const wishes = {
  title: { steps: 200 },
  lobby: { keys: ['choice2'], steps: 150 },
  'lobby-near': { keys: ['choice2'], steps: 130, path: [[1, 70], [4, 26]] },
  pause: { minute: 6, steps: 60, keys: [] },
  arena: { minute: 4, mode: 1, steps: 400, search: 60 },
}
for (let place = 0; place < 4; place += 1) {
  for (const minute of [1, 5, 10, 15, 20]) wishes[`place${place}-minute${minute}`] = { minute: minute - 0.2, place, steps: minute === 20 ? 260 : 700, search: 90, seed: place + minute, hero: place }
}
for (let boss = 1; boss <= 4; boss += 1) {
  for (let moment = 0; moment < 3; moment += 1) wishes[`boss${boss}-${moment}`] = { minute: 10, place: boss - 1, boss, steps: 200 + moment * 420, search: 260, seek: 20, seed: boss }
}

// Moments after a boss was called, and a chest that was just opened
for (const [moment, steps] of [20, 150, 210, 270].entries()) wishes[`arrival-${moment}`] = { minute: 10, place: 3, boss: 4, steps, seed: 4 }
wishes['opened-chest'] = { minute: 3, place: 0, steps: 60, search: 9000, figure: 54, seed: 57 }

const asked = (process.argv[2] ?? 'title,lobby,minute10').split(',')
for (const [name, figure] of Object.entries({ altar: 50, pylon: 51, ritual: 52, chest: 53, trial: 49 })) wishes[`site-${name}`] = { minute: 3, place: figure % 4, steps: 60, search: 9000, figure, seed: name.length + figure }
const names = Object.keys(wishes).filter((name) => asked.includes('all') || asked.some((part) => name.includes(part)))
const width = Number(process.argv[3] ?? 1600)
const strip = (source) => source.replace(/^export /gm, '')
const wasm = readFileSync(join(root, 'dist', 'game.wasm')).toString('base64')
mkdirSync(join(root, 'dist', 'shots'), { recursive: true })
const start = `const wasmText = '${wasm}'\nstartShots(Uint8Array.from(atob(wasmText), (letter) => letter.charCodeAt(0))).catch(showError)`
writeFileSync(join(root, 'dist', 'shots.html'), wrapPage(`${bundle()}\n${strip(readFileSync(join(root, 'tools/shots.js'), 'utf8'))}\n${start}`))

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height: Math.round((width * 9) / 16) } })
page.on('console', (message) => message.text().includes('ReadPixels') || console.log(`page: ${message.text()}`))
page.on('pageerror', (error) => console.log(`page error: ${error.message}`))
// The variable QUALITY sets another level: low, medium or high.
await page.addInitScript((level) => localStorage.setItem('overdue-quality', level), process.env.QUALITY ?? 'high')
await page.goto(`file://${join(root, 'dist', 'shots.html')}`)
await page.waitForFunction(() => window.shotsReady || !document.querySelector('#error').hidden, null, { timeout: 90000 })
const failure = await page.evaluate(() => (document.querySelector('#error').hidden ? '' : document.querySelector('#error').textContent))
if (failure) throw new Error(failure)
for (const name of names) {
  const result = await page.evaluate((wish) => window.showGame(wish), wishes[name])
  writeFileSync(join(root, 'dist', 'shots', `${name}.png`), await page.screenshot())
  console.log(name, JSON.stringify(result))
}
await browser.close()
