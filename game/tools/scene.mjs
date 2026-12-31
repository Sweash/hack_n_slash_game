// Renders synthetic scenes in headless Chromium into dist/shots and measures the script time.
// Usage: node tools/scene.mjs [names, comma separated] [width] [asset folder]
// Measure with a small width such as 320: the software renderer would slow the script down.
// Names: place0 to place6 (whole scene), floor0 to floor6 (only the floor), menu, crowd, speed, game
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundle, wrapPage } from './build.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const globals = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim()
const { chromium } = createRequire(join(globals, 'index.js'))('playwright')
const names = (process.argv[2] ?? 'place0,menu,speed').split(',')
const width = Number(process.argv[3] ?? 1440)
const source = readFileSync(join(root, 'tools/scene.js'), 'utf8').replace(/^export /gm, '')
mkdirSync(join(root, 'dist', 'shots'), { recursive: true })
writeFileSync(join(root, 'dist', 'scene.html'), wrapPage(`${bundle(process.argv[4])}\n${source}\nstartScene().catch(showError)`))

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height: Math.round((width * 9) / 16) } })
page.on('console', (message) => message.text().includes('ReadPixels') || console.log(`page: ${message.text()}`))
page.on('pageerror', (error) => console.log(`page error: ${error.message}`))
await page.addInitScript(() => localStorage.setItem('overdue-quality', 'high'))
const shoot = async (name) => writeFileSync(join(root, 'dist', 'shots', `${name}.png`), await page.screenshot())

for (const name of names) {
  if (name === 'game') {
    await page.goto(`file://${join(root, 'dist', 'index.html')}`)
    await page.waitForTimeout(3000)
    await shoot('game-title')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(2500)
    await shoot('game-next')
    continue
  }
  if (!page.url().endsWith('scene.html')) {
    await page.goto(`file://${join(root, 'dist', 'scene.html')}`)
    await page.waitForFunction(() => window.sceneReady || !document.querySelector('#error').hidden, null, { timeout: 90000 })
    const failure = await page.evaluate(() => document.querySelector('#error').hidden ? '' : document.querySelector('#error').textContent)
    if (failure) throw new Error(failure)
  }
  if (name === 'speed') {
    const options = { enemies: 1000, particles: 1500, lamps: 40, menu: true }
    console.log('script time in ms', await page.evaluate((wanted) => window.measureScene(wanted, 60), options))
    continue
  }
  const number = Number(name.replace(/\D/g, '')) || 0
  const options = name.startsWith('floor') ? { place: number, enemies: 0, particles: 0, lamps: 3, ambient: 0.5, bare: true, cameraX: 900, cameraY: 700 } : name === 'menu' ? { menu: true } : name === 'crowd' ? { place: 4, enemies: 400, particles: 500, lamps: 16 } : { place: number, cameraX: 300 * number, cameraY: 210 }
  const before = Date.now()
  await page.evaluate((wanted) => window.showScene(wanted), options)
  await shoot(name)
  console.log(name, `${Date.now() - before} ms`)
}
await browser.close()
