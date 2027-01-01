// Plays the built page like a person: real keys, mouse, a pretended gamepad, windows of all sizes.
// Usage: node tools/usage.mjs [parts, comma separated, or all]
// Parts: first, early, walk, buttons, keys, pad, quit, storage, sizes, sound, settings, picture, soak
// `SCREENS=pause,guide node tools/usage.mjs buttons` looks at some screens only.
// Pictures land in dist/usage. Reads the state of the game, but only ever changes it through input,
// apart from `buttons`, which opens screens with example data like tools/menus.mjs.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const globals = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim()
const { chromium } = createRequire(join(globals, 'index.js'))('playwright')
const folder = join(root, 'dist', 'usage')
mkdirSync(folder, { recursive: true })
const address = `file://${join(root, 'dist', 'index.html')}`

const PHASES = ['title', 'playing', 'forms', 'writs', 'paused', 'over', 'won', 'gear', 'seals', 'wardrobe', 'lobby', 'building', 'character', 'guide', 'quit', 'runes', 'cases', 'settings']
const CHOICES = ['forms', 'writs', 'gear', 'seals', 'runes']
const NAMES = ['Dungeons', 'Arena', 'Boss Hunt', 'Altar', 'Pylons', 'Rituals', 'Staff Room', 'Wardrobe', 'Library', 'Smithy']
const DOORS = [[480, 150], [296, 132], [664, 132], [106, 148], [854, 148], [120, 376], [303, 400], [657, 400], [840, 376], [480, 414]]
const MENU = { start: 0, sandbox: 1, character: 2, guide: 3, goals: 4, settings: 5 }

let failed = 0
function check(name, passed, detail = '') {
  if (!passed) failed += 1
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : `: ${detail}`}`)
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })

// Runs inside the page before the game: keeps the exports, so that the state can be read.
function spy() {
  const original = WebAssembly.instantiate
  WebAssembly.instantiate = async (...values) => {
    const result = await original(...values)
    const exports = { ...result.instance.exports }
    const read = (Kind, address, count) => new Kind(exports.memory.buffer, address >>> 0, count).slice()
    const { game_new: create, game_draw: draw, game_texts: texts } = exports
    window.probe = { shapes: [], texts: '', sounds: 0 }
    exports.game_new = (seed) => {
      const handle = create(seed)
      window.probe.stat = (index) => exports.game_stat(handle, index)
      window.probe.open = (number) => exports.game_example(handle, number, 0)
      return handle
    }
    exports.game_draw = (handle, address, room) => {
      const count = draw(handle, address, room)
      if (count <= room) window.probe.shapes = read(Float32Array, address, count)
      return count
    }
    exports.game_texts = (handle, address, room) => {
      const count = texts(handle, address, room)
      if (count <= room) window.probe.texts = new TextDecoder().decode(read(Uint8Array, address, count))
      return count
    }
    return { instance: { exports }, module: result.module }
  }
}

async function openPage({ width = 1280, height = 720, ratio = 1, setup = null, value = null, saved = null, quality = 'low', wait = true } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: ratio })
  const page = await context.newPage()
  page.troubles = []
  page.requests = []
  page.on('pageerror', (error) => page.troubles.push(`page error: ${error.message}`))
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()) && !message.text().includes('GPU stall')) page.troubles.push(`${message.type()}: ${message.text()}`)
  })
  page.on('request', (request) => {
    if (!/^(data|blob):/.test(request.url()) && request.url().split('#')[0] !== address) page.requests.push(request.url())
  })
  await page.addInitScript(spy)
  // Only at the first load, so that a reload finds what the game stored.
  await page.addInitScript(([progress, wish]) => {
    try {
      if (localStorage.getItem('usage-prepared')) return
      localStorage.setItem('usage-prepared', 'yes')
      if (progress !== null) localStorage.setItem('overdue-progress', progress)
      if (wish) localStorage.setItem('overdue-quality', wish)
    } catch {
      // a page without storage
    }
  }, [saved, quality])
  if (setup) await page.addInitScript(setup, value)
  const begin = Date.now()
  await page.goto(address, { waitUntil: 'commit' })
  if (wait) await ready(page)
  page.loadingTime = Date.now() - begin
  return page
}

async function ready(page) {
  await page.waitForFunction(() => document.querySelector('#loading')?.hidden && window.probe?.shapes.length > 0, null, { timeout: 90000 })
}
const closePage = (page) => page.context().close()
const stat = (page, index) => page.evaluate((number) => window.probe.stat(number), index)
const phase = async (page) => PHASES[await stat(page, 0)]
const picture = (page, name) => page.screenshot({ path: join(folder, `${name}.png`) })
// Two frames later everything that was pressed has arrived.
const settle = (page, frames = 3) => page.evaluate((count) => new Promise((resolve) => {
  const next = (left) => (left ? requestAnimationFrame(() => next(left - 1)) : resolve())
  next(count)
}), frames)

async function until(page, names, timeout = 8000) {
  const numbers = [names].flat().map((name) => PHASES.indexOf(name))
  try {
    await page.waitForFunction((list) => list.includes(window.probe.stat(0)), numbers, { timeout })
    return true
  } catch {
    return false
  }
}

async function press(page, ...keys) {
  for (const key of keys) {
    await page.keyboard.press(key)
    await settle(page)
  }
}

async function locate(page, x, y) {
  const box = await page.locator('canvas').boundingBox()
  return [box.x + (x / 960) * box.width, box.y + (y / 540) * box.height]
}
async function point(page, x, y) {
  await page.mouse.move(...(await locate(page, x, y)))
  await settle(page)
}
async function click(page, x, y) {
  await point(page, x, y)
  await page.mouse.down()
  await settle(page, 2)
  await page.mouse.up()
  await settle(page)
}
const hasText = (page, text) => page.evaluate((wanted) => window.probe.texts.split('\n').some((line) => line.includes(wanted)), text)
const troubles = (page, name) => check(`${name}: no errors, no requests`, page.troubles.length + page.requests.length === 0, [...new Set([...page.troubles, ...page.requests])].join(' | '))

const PARTS = {
  // A new player: from the first picture to the end of the first hints
  async first() {
    const page = await openPage({ quality: 'high', wait: false })
    await page.waitForSelector('#loading h1')
    await picture(page, 'loading-start')
    await page.waitForFunction(() => parseFloat(document.querySelector('#loading i').style.width) > 30, null, { polling: 50, timeout: 60000 }).catch(() => {})
    await picture(page, 'loading')
    await ready(page)
    await settle(page)
    const paint = await page.evaluate(() => [performance.getEntriesByName('first-contentful-paint')[0]?.startTime, performance.now()].map(Math.round))
    check('loading screen, then title', true, `first paint ${paint[0]} ms, playable ${paint[1]} ms in software rendering`)
    check('title and icon of the page', await page.title() === 'OVERDUE' && await page.locator('link[rel=icon]').count() === 1)
    await picture(page, 'title')
    await press(page, 'Enter')
    check('Enter starts', await phase(page) === 'lobby')
    check('a new player is sent to the dungeons', await hasText(page, 'Dungeons first'))
    await picture(page, 'lobby-new')
    await click(page, DOORS[3][0], DOORS[3][1] + 62)
    check('career: a locked door stays shut', await phase(page) === 'lobby')
    await press(page, 'Escape', 'ArrowUp', 'Enter', 'Enter', 'Digit2')
    check('title: 2 opens the sandbox', await phase(page) === 'lobby' && await stat(page, 30) === 1)
    for (let index = 0; index < DOORS.length; index += 1) {
      await click(page, DOORS[index][0], DOORS[index][1] + 62)
      const opened = await phase(page)
      check(`${NAMES[index]} opens by a click on its name`, !['lobby', 'title'].includes(opened), opened)
      await press(page, 'Escape')
      check(`${NAMES[index]} leads back`, await phase(page) === 'lobby')
    }
    await press(page, 'Digit1', 'Enter')
    check('first dungeon starts', await until(page, 'playing'))
    await page.waitForTimeout(500)
    await picture(page, 'first-shift')
    check('first hint', await hasText(page, 'WASD'))
    troubles(page, 'first')
    await closePage(page)
  },

  // The first minute of a first shift: how soon there is something to sign
  async early() {
    const page = await openPage({ width: 640, height: 360 })
    await press(page, 'Enter', 'Digit1', 'Enter', 'KeyE')
    await until(page, 'forms', 200000)
    check('first form within a minute', await phase(page) === 'forms' && await stat(page, 1) < 60, `${Math.round(await stat(page, 1))} s`)
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.waitForTimeout(900)
    await picture(page, 'first-form')
    troubles(page, 'early')
    await closePage(page)
  },

  // On foot to every door
  async walk() {
    const page = await openPage({ width: 320, height: 180 })
    await press(page, 'Digit2')
    for (let index = 0; index < DOORS.length; index += 1) await walkTo(page, index)
    troubles(page, 'walk')
    await closePage(page)
  },

  // Every panel that looks like a button works where it is drawn, and only there
  async buttons() {
    const items = Array.from({ length: 11 }, (unused, index) => [index % 5, index % 4, index % 3, 1, 0, 1, 15, 15, 0.2, 0.1, 0, 0]).flat()
    const saved = JSON.stringify({ best_seconds: 1290, best_level: 46, runs: 31, wins: 1, fees: 99999, case_level: 1, case_best: 2, locker: items, dressed: [1, 2, 0, 0, 0], boss_best: 3, pylons: [1, 2, 3, 4, 5], hints: Array.from({ length: 12 }, (unused, index) => index) })
    const page = await openPage({ width: 640, height: 360, saved })
    const screens = { forms: [18], hire: [17], writs: [3], gear: [7], seals: [8], runes: [15], pause: [4], over: [5], won: [6], values: [12], menu: [10, 'Escape'], dungeons: [10, 'Digit1'], arena: [10, 'Digit2'], boss: [10, 'Digit3'], altar: [10, 'Digit4'], pylons: [10, 'Digit5'], rituals: [10, 'Digit6'], staff: [10, 'Digit7'], wardrobe: [10, 'Digit8'], cases: [10, 'Escape', 'Digit4'], guide: [10, 'Digit9'], settings: [10, 'Escape', 'Digit5'] }
    const chosenScreens = (process.env.SCREENS ?? Object.keys(screens).join(',')).split(',')
    for (const name of chosenScreens) {
      const [number, ...keys] = screens[name]
      const reopen = async () => {
        await page.mouse.move(958, 2)
        await page.evaluate((phaseNumber) => window.probe.open(phaseNumber), number)
        await press(page, ...keys)
        await page.waitForTimeout(['over', 'won'].includes(name) ? 1900 : number === 10 ? 60 : 420)
      }
      const signature = () => page.evaluate(() => JSON.stringify([localStorage.getItem('overdue-progress'), [0, 20, 22, 23, 24, 25, 26].map((index) => window.probe.stat(index)), window.probe.texts, window.probe.shapes.filter((value, index, list) => index % 8 === 5 && list[index - 5] === 11).join(), window.probe.shapes.filter((value, index) => index % 8 === 0 && value === 8).length]))
      const panels = () => page.evaluate(() => {
        const found = []
        const { shapes } = window.probe
        for (let index = 0; index < shapes.length; index += 8) if (shapes[index] === 11) found.push({ x: shapes[index + 1], y: shapes[index + 2], width: shapes[index + 3], height: shapes[index + 4], kind: shapes[index + 5] })
        return found
      })
      await reopen()
      const all = await panels()
      const isButton = (panel) => [4, 5, 11, 12].includes(panel.kind) && panel.height > 22
      const isCard = (panel) => [1, 2, 7, 8].includes(panel.kind) && panel.width < 900
      const wrong = []
      const inside = (panel, x, y) => Math.abs(x - panel.x) < panel.width / 2 + 1 && Math.abs(y - panel.y) < panel.height / 2 + 1
      const buttons = all.filter(isButton)
      const cards = all.filter(isCard)
      let live = 0
      const tryClick = async (x, y) => {
        await reopen()
        const target = (await panels()).findLast((panel) => isButton(panel) && inside(panel, x, y))
        // Reopening keeps the page of the character and the case level. What is chosen or closed has nothing to do.
        if (!target || target.kind === 12 || ['settings', 'guide'].includes(name) && target.kind === 5) return null
        await point(page, x, y)
        const before = await signature()
        await page.mouse.down()
        await settle(page, 2)
        await page.mouse.up()
        await settle(page)
        return before !== await signature()
      }
      for (const button of buttons) {
        const label = `${Math.round(button.x)},${Math.round(button.y)}`
        const near = 6
        const corners = [[button.x - button.width / 2 + near, button.y - button.height / 2 + near], [button.x + button.width / 2 - near, button.y + button.height / 2 - near]]
        const answers = []
        for (const [x, y] of corners) answers.push(await tryClick(x, y))
        if (answers.includes(false)) wrong.push(`button ${label} answers ${answers.join('/')}`)
        for (const [x, y] of [[button.x, button.y - button.height / 2 - 6], [button.x, button.y + button.height / 2 + 6]]) {
          // The rows of the guide stand close together and only show a panel when they are chosen.
          if (y < 1 || y > 539 || name === 'guide' && button.height < 30 || [...buttons, ...cards].some((other) => inside(other, x, y))) continue
          await reopen()
          await point(page, x, y)
          const before = await signature()
          await page.mouse.down()
          await settle(page, 2)
          await page.mouse.up()
          await settle(page)
          if (before !== await signature()) wrong.push(`click beside ${label} counts`)
        }
      }
      for (const card of cards) {
        await reopen()
        await point(page, card.x - card.width / 2 + 8, card.y - card.height / 2 + 8)
        const lit = (await panels()).some((panel) => [2, 8].includes(panel.kind) && Math.abs(panel.x - card.x) < 1 && Math.abs(panel.y - card.y) < 1)
        const before = await signature()
        await page.mouse.down()
        await settle(page, 2)
        await page.mouse.up()
        await settle(page)
        const answered = before !== await signature()
        if (answered) live += 1
        if (answered && !lit) wrong.push(`card ${Math.round(card.x)},${Math.round(card.y)} answers without lighting up`)
      }
      check(`${name}: ${buttons.length} buttons and ${live} of ${cards.length} cards`, wrong.length === 0, wrong.join('; '))
    }
    troubles(page, 'buttons')
    await closePage(page)
  },

  // Keys that are printed on the screens
  async keys() {
    const page = await openPage({ width: 960, height: 540, saved: JSON.stringify({ best_seconds: 1290, best_level: 46, wins: 1, fees: 9999, case_level: 1, case_best: 2, boss_best: 3, runs: 2 }) })
    await press(page, 'ArrowDown')
    check('title: arrow moves the choice', await stat(page, 22) === 1)
    await press(page, 'Enter')
    await press(page, 'Digit1')
    const place = await stat(page, 22)
    await press(page, 'ArrowRight')
    check('dungeons: Left Right changes the place', await stat(page, 22) !== place)
    await press(page, 'ArrowUp')
    check('dungeons: Up raises the case', await hasText(page, 'Case 2'))
    await press(page, 'Escape', 'Digit3', 'ArrowLeft')
    check('boss hunt: Left lowers the tier', await hasText(page, 'Tier 3'))
    await press(page, 'Escape', 'KeyG')
    check('lobby: G opens the wardrobe', await phase(page) === 'wardrobe')
    await press(page, 'Escape')
    const actions = { forms: { KeyH: 'shelve', KeyT: 'twice', KeyX: 'shred', KeyR: 'redraw', KeyC: 'skip', Digit2: 'number', Enter: 'sign' }, seals: { KeyC: 'leave', Enter: 'press', Digit2: 'seal' }, runes: { KeyC: 'leave', Enter: 'carve', ArrowRight: 'rune' }, writs: { Digit3: 'number', Enter: 'take' }, gear: { Digit1: 'wear', Digit3: 'mail', Digit4: 'leave' } }
    for (const [name, keys] of Object.entries(actions)) {
      for (const [key, meaning] of Object.entries(keys)) {
        await page.evaluate((number) => window.probe.open(number), name === 'forms' ? 18 : PHASES.indexOf(name))
        await page.waitForTimeout(400)
        // A choice ignores input for its first 0.3 seconds of game time, and pictures can be slow.
        await settle(page, 20)
        const read = () => page.evaluate(() => JSON.stringify([window.probe.stat(0), window.probe.stat(25), window.probe.texts]))
        const before = await read()
        await press(page, key)
        check(`${name}: ${key} to ${meaning}`, before !== await read())
      }
      await page.evaluate((number) => window.probe.open(number), PHASES.indexOf(name))
      await page.waitForTimeout(800)
      await press(page, 'Escape')
      const paused = await phase(page)
      await press(page, 'Escape')
      check(`${name}: Esc opens the menu and returns`, paused === 'paused' && await phase(page) === name)
    }
    await page.evaluate(() => window.probe.open(1))
    await settle(page)
    await click(page, 26, 515)
    check('shift: click on the switch turns auto sign on', await stat(page, 27) === 1)
    await click(page, 70, 515)
    check('shift: click on the switch turns auto walk on', await stat(page, 21) === 1)
    troubles(page, 'keys')
    await closePage(page)
  },

  // The whole round with a gamepad only
  async pad() {
    const page = await openPage({ setup: () => {
      window.pad = { connected: true, id: 'pretended', mapping: 'standard', buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] }
      navigator.getGamepads = () => [null, window.pad]
    } })
    const hold = (button, pressed) => page.evaluate(([number, down]) => { window.pad.buttons[number].pressed = down }, [button, pressed])
    const push = async (...buttons) => {
      for (const button of buttons) {
        await hold(button, true)
        await settle(page)
        await hold(button, false)
        await settle(page)
      }
    }
    const stick = (x, y) => page.evaluate((axes) => { window.pad.axes = [...axes, 0, 0] }, [x, y])
    await push(13, 13, 12, 0)
    check('pad: A starts', await phase(page) === 'lobby')
    await settle(page, 5)
    check('pad: caps show buttons', await hasText(page, 'Stick'))
    await stick(-0.6, -1)
    await page.waitForTimeout(700)
    await stick(0, 0)
    await push(0)
    check('pad: stick walks to a door, A opens it', await phase(page) === 'building')
    await push(1, 9)
    check('pad: B goes back, Start opens the menu', await phase(page) === 'paused')
    await push(9, 0)
    if (await phase(page) !== 'building') check('pad: door again', false, await phase(page))
    await push(0)
    check('pad: A starts the shift', await phase(page) === 'playing')
    // One step per kind of choice
    const seen = {}
    for (const [name, buttons] of [['forms', [15, 0]], ['gear', [15, 0]], ['seals', [3, 13, 0]], ['runes', [15, 13, 0]], ['writs', [15, 0]]]) {
      await page.evaluate((number) => window.probe.open(number), PHASES.indexOf(name))
      await page.waitForTimeout(450)
      await picture(page, `pad-${name}`)
      const chosen = await stat(page, 25)
      await push(buttons[0])
      if (name === 'seals') check('pad: Y changes the seal', await stat(page, 25) !== chosen)
      await push(...buttons.slice(1))
      seen[name] = await phase(page)
    }
    check('pad: every choice can be made', Object.values(seen).every((name) => name !== 'title'), JSON.stringify(seen))
    await page.evaluate(() => window.probe.open(1))
    await settle(page)
    await push(9, 13, 13, 13, 13, 13)
    check('pad: menu, down to End shift', await stat(page, 22) === 5)
    await push(0)
    check('pad: shift ends', await phase(page) === 'over')
    await push(0, 9, 12, 0)
    check('pad: lobby, menu, quit', await phase(page) === 'quit')
    await push(0)
    check('pad: come back', await phase(page) === 'title')
    troubles(page, 'pad')
    await closePage(page)
  },

  // Ending a shift, leaving the game, coming back
  async quit() {
    const page = await openPage()
    await press(page, 'Digit2', 'Digit1', 'Enter')
    await page.waitForTimeout(400)
    await page.locator('#menu').click()
    await settle(page)
    check('quit: the button in the corner opens the menu', await phase(page) === 'paused')
    await picture(page, 'pause')
    await click(page, 480, 435)
    check('quit: End shift by click', await phase(page) === 'over')
    await page.waitForTimeout(800)
    await click(page, 480, 250)
    check('quit: a click somewhere keeps the result', await phase(page) === 'over')
    await click(page, 480, 470)
    check('quit: button leads to the lobby', await phase(page) === 'lobby')
    await press(page, 'Digit1', 'Enter')
    await press(page, 'Escape', 'ArrowUp', 'Enter')
    check('quit: from a shift to the goodbye', await phase(page) === 'quit')
    await page.waitForTimeout(300)
    await picture(page, 'goodbye')
    await click(page, 480, 468)
    check('quit: come back', await phase(page) === 'title')
    troubles(page, 'quit')
    await closePage(page)
  },

  async storage() {
    const page = await openPage({ saved: JSON.stringify({ fees: 5000, runs: 3 }) })
    await press(page, 'Digit2', 'Digit4')
    await click(page, 180, 200)
    const before = await page.evaluate(() => localStorage.getItem('overdue-progress'))
    await page.reload()
    await ready(page)
    await press(page, 'Digit2')
    const after = await page.evaluate(() => localStorage.getItem('overdue-progress'))
    check('storage: a purchase survives a reload', JSON.parse(before).office?.[0] === 1 && before === after, before === after ? before.slice(0, 80) : `${before} -> ${after}`)
    troubles(page, 'storage')
    await closePage(page)
    const damaged = ['{', 'null', '[]', '"text"', '{"fees":-5}', '{"hero":99,"place":99,"pylon":99,"quality":77}', '{"locker":[1,2,3],"dressed":[99,99]}', '{"locker":[9,9,9,9,9,9,9,9,1e30,1,1,1],"dressed":[1,0,0,0,0]}', '{"clauses":[99],"cases":[99],"hints":[99],"rituals":[99]}', '{"office":[1,2,3,4,5,6,7,8,9]}', '{"case_level":9999,"case_best":9999,"boss_best":99999}', '\u0000\ufffd']
    for (const saved of damaged) {
      const broken = await openPage({ width: 320, height: 180, saved })
      await press(broken, 'Digit2', 'Digit8', 'Escape', 'Digit3', 'Escape', 'Digit1', 'Digit1', 'Enter')
      check(`storage: ${JSON.stringify(saved).slice(0, 70)}`, ['playing', 'forms'].includes(await phase(broken)) && broken.troubles.length === 0, broken.troubles.join(' ') || await phase(broken))
      await closePage(broken)
    }
    const none = await openPage({ quality: null, setup: () => {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError') } })
    } })
    await press(none, 'Digit2', 'Digit6', 'Digit1', 'Escape', 'KeyM', 'Digit1', 'Enter')
    check('storage: forbidden, game runs', await phase(none) === 'playing')
    troubles(none, 'no storage')
    await closePage(none)
  },

  async sizes() {
    const page = await openPage()
    await press(page, 'Digit2', 'Digit1', 'Enter')
    for (const [width, height] of [[1280, 720], [1920, 1080], [2560, 1440], [1024, 768], [390, 844], [844, 390], [640, 360]]) {
      await page.setViewportSize({ width, height })
      await settle(page, 4)
      const boxes = await page.evaluate(() => ['canvas', '#controls'].map((name) => {
        const { left, top, right, bottom } = document.querySelector(name).getBoundingClientRect()
        return { left, top, right, bottom }
      }))
      const fits = boxes.every((box) => box.left >= -1 && box.top >= -1 && box.right <= width + 1 && box.bottom <= height + 1)
      const ratio = (boxes[0].right - boxes[0].left) / (boxes[0].bottom - boxes[0].top)
      check(`size ${width}x${height}`, fits && Math.abs(ratio - 16 / 9) < 0.02 && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await phase(page))
      await picture(page, `size-${width}x${height}`)
    }
    await page.setViewportSize({ width: 1280, height: 720 })
    troubles(page, 'sizes')
    // Another tab in front. The browser stops drawing, the shift must not go on.
    const setHidden = (hidden) => page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => value })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
    await page.evaluate(() => window.probe.open(1))
    await settle(page)
    const before = await stat(page, 1)
    await setHidden(true)
    await page.waitForTimeout(2500)
    await setHidden(false)
    await settle(page)
    check('hidden tab: paused, no time lost', await phase(page) === 'paused' && await stat(page, 1) - before < 0.3, `${(await stat(page, 1) - before).toFixed(2)} s`)
    await closePage(page)
    const sharp = await openPage({ ratio: 2 })
    check('two device pixels per point', await sharp.evaluate(() => document.querySelector('canvas').width === 2560))
    await picture(sharp, 'size-ratio2')
    await click(sharp, 480, 234)
    check('clicks land with two device pixels', await phase(sharp) === 'lobby')
    await closePage(sharp)
  },

  async sound() {
    const page = await openPage({ setup: () => {
      window.contexts = []
      const Original = window.AudioContext
      window.AudioContext = class extends Original {
        constructor(...values) {
          super(...values)
          window.contexts.push(this)
        }
      }
    } })
    check('sound: silent before the first input', await page.evaluate(() => window.contexts.length) === 0)
    await press(page, 'Enter')
    await page.waitForTimeout(300)
    check('sound: runs after the first input', await page.evaluate(() => window.contexts.length === 1 && window.contexts[0].state === 'running'))
    await page.locator('#mute').click()
    const box = await page.locator('#volume').boundingBox()
    check('sound: click mutes', await page.locator('#mute').getAttribute('aria-pressed') === 'true')
    await picture(page, 'muted')
    await page.reload()
    await ready(page)
    check('sound: mute is remembered', await page.locator('#mute').getAttribute('aria-pressed') === 'true')
    await page.mouse.click(box.x + box.width * 0.3, box.y + box.height / 2)
    const volume = await page.locator('#volume').inputValue()
    check('sound: slider sets the volume and ends the mute', Number(volume) < 0.45 && await page.locator('#mute').getAttribute('aria-pressed') === 'false', volume)
    await press(page, 'Enter')
    check('sound: keys play on after the slider', await phase(page) === 'lobby')
    await press(page, 'KeyM')
    check('sound: M mutes', await page.locator('#mute').getAttribute('aria-pressed') === 'true')
    await page.reload()
    await ready(page)
    check('sound: volume is remembered', await page.locator('#volume').inputValue() === volume)
    troubles(page, 'sound')
    await closePage(page)
    for (const [name, setup] of [['missing', () => { delete window.AudioContext; delete window.OfflineAudioContext }], ['refused', () => { window.AudioContext = class { constructor() { throw new Error('no device') } } }]]) {
      const silent = await openPage({ setup })
      await press(silent, 'Digit2', 'KeyM', 'Digit1', 'Enter')
      check(`sound ${name}: game runs`, await phase(silent) === 'playing' && !silent.troubles.some((text) => !text.startsWith('warning')), silent.troubles.join(' | '))
      await closePage(silent)
    }
  },

  async settings() {
    const page = await openPage({ quality: null })
    await click(page, 480, 210 + 41 * (MENU.settings + 0.5))
    check('settings: reachable from the title', await phase(page) === 'settings')
    await click(page, 456 + 240, 144)
    check('settings: medium by click', await stat(page, 20) === 2)
    await press(page, 'ArrowDown', 'ArrowDown', 'Enter')
    await picture(page, 'settings')
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('overdue-career')))
    check('settings: stored', saved.quality === 2 && saved.silent_hits === true && saved.steady === false)
    await page.reload()
    await ready(page)
    check('settings: remembered', await stat(page, 20) === 2)
    await press(page, 'Enter', 'Digit1', 'Enter', 'Escape', 'Digit5')
    check('settings: reachable from the pause', await phase(page) === 'settings')
    await press(page, 'Escape', 'Escape')
    check('settings: back to the shift', await phase(page) === 'playing')
    await press(page, 'KeyV')
    await page.waitForTimeout(400)
    check('full screen by V', await page.evaluate(() => document.fullscreenElement !== null))
    await page.locator('#full').click()
    await page.waitForTimeout(400)
    check('full screen ends by the button', await page.evaluate(() => document.fullscreenElement === null))
    troubles(page, 'settings')
    await closePage(page)
  },

  // Losing the graphics, and a browser without WebGL 2
  async picture() {
    const page = await openPage()
    await press(page, 'Digit2', 'Digit1', 'Enter')
    await page.evaluate(() => {
      window.loser = document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context')
      window.loser.loseContext()
    })
    await page.waitForTimeout(600)
    check('graphics lost: shift waits', await phase(page) === 'paused')
    await page.evaluate(() => window.loser.restoreContext())
    await page.waitForTimeout(2500)
    const size = (await picture(page, 'restored')).length
    check('graphics back: picture is there again', size > 150000, `${Math.round(size / 1024)} KB`)
    troubles(page, 'picture')
    await closePage(page)
    const old = await openPage({ wait: false, setup: () => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function getContext(kind, ...rest) { return kind === 'webgl2' ? null : original.call(this, kind, ...rest) }
    } })
    await old.waitForSelector('#error:not([hidden])', { timeout: 60000 })
    check('no WebGL 2: message', (await old.locator('#error p').textContent()).includes('WebGL 2'))
    await picture(old, 'no-webgl')
    await closePage(old)
  },

  // Ten minutes of play in a time lapse with both switches on
  async soak() {
    const page = await openPage({ width: 320, height: 180 })
    await press(page, 'Digit2', 'KeyQ', 'KeyE')
    await page.evaluate(() => { location.hash = 'tempo=12' })
    let total = 0
    const begin = Date.now()
    while (total < 600 && Date.now() - begin < 400000) {
      await press(page, 'Digit1', 'Enter')
      await page.waitForFunction(() => window.probe.stat(0) === 5 || window.probe.stat(1) > 620, null, { timeout: 300000, polling: 500 })
      total += await stat(page, 1)
      if (await phase(page) !== 'over') break
      await press(page, 'Enter')
    }
    check('time lapse', total >= 600, `${Math.round(total / 60)} minutes, ${await phase(page)}`)
    troubles(page, 'soak')
    await closePage(page)
  },
}

// Walks with real keys: to the street in the middle, along it, then to the door.
async function walkTo(page, index) {
  const [x, y] = DOORS[index]
  // Holds the key for the long way and taps it for the rest, because pictures come slowly here.
  const steer = async (axis, goal, keys, near) => {
    for (let tries = 0; tries < 60; tries += 1) {
      const away = goal - await stat(page, axis)
      if (Math.abs(away) < near) return
      const key = away > 0 ? keys[1] : keys[0]
      await page.keyboard.down(key)
      if (Math.abs(away) > 90) await page.waitForFunction(([number, wish]) => Math.abs(window.probe.stat(number) - wish) < 80, [axis, goal], { timeout: 25000 }).catch(() => {})
      else await settle(page, 1)
      await page.keyboard.up(key)
      await settle(page, 2)
    }
  }
  await steer(29, 269, ['KeyW', 'KeyS'], 11)
  // The smithy lies behind the fountain.
  if (index === 9) {
    await steer(28, 570, ['ArrowLeft', 'ArrowRight'], 12)
    await steer(29, 326, ['KeyW', 'KeyS'], 14)
  }
  await steer(28, x, ['ArrowLeft', 'ArrowRight'], 40)
  await steer(29, y < 260 ? y + 104 : y - 68, ['ArrowUp', 'ArrowDown'], 7)
  await press(page, 'Enter')
  const opened = await phase(page)
  const right = opened === (index === 7 ? 'wardrobe' : index === 8 ? 'guide' : 'building') && (index === 7 || index === 8 || await stat(page, 26) === index)
  check(`${NAMES[index]} opens on foot`, right, right ? '' : `${opened} at ${Math.round(await stat(page, 28))}, ${Math.round(await stat(page, 29))}`)
  if (opened !== 'lobby') await press(page, 'Escape')
}

const wanted = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : Object.keys(PARTS)
for (const name of wanted) {
  console.log(`# ${name}`)
  await PARTS[name]().catch((error) => check(name, false, error.message.split('\n')[0]))
}
await browser.close()
console.log(failed ? `${failed} problems` : 'everything works')
process.exitCode = failed ? 1 : 0
