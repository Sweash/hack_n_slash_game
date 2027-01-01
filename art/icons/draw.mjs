// Draws all icons and contact sheets. See `node art/icons/draw.mjs --help`.
import { execSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const folder = dirname(fileURLToPath(import.meta.url))
const words = process.argv.slice(2)
if (words.includes('--help')) {
    console.log('node art/icons/draw.mjs [--sheets FOLDER] [NUMBER ...]\nWithout numbers every icon is drawn again. --sheets also writes contact sheets.')
    process.exit(0)
}
const sheetWord = words.indexOf('--sheets')
const sheets = sheetWord < 0 ? null : words[sheetWord + 1]
const chosen = words.filter(word => /^\d+$/.test(word)).map(Number)

const globalFolder = execSync('npm root -g').toString().trim()
const { chromium } = createRequire(join(globalFolder, 'index.js'))('playwright')
const browser = await chromium.launch()
async function studio() {
    const page = await browser.newPage({ viewport: { width: 1360, height: 300 } })
    page.on('pageerror', error => { console.error(error.stack); process.exitCode = 1 })
    await page.setContent('<!doctype html><body></body>')
    for (const file of ['brush.js', 'signs.js', 'values.js', 'tools.js', 'medals.js', 'things.js', 'portraits.js']) {
        await page.addScriptTag({ content: readFileSync(join(folder, file), 'utf8') + '\n//# sourceURL=' + file })
    }
    return page
}
const pages = await Promise.all([studio(), studio(), studio(), studio()])
const page = pages[0]
const list = await page.evaluate(() => Object.entries(icons).map(([number, entry]) => ({ number: Number(number), name: entry.name })))
const wanted = list.filter(entry => !chosen.length || chosen.includes(entry.number))
const pictures = []
let next = 0
async function work(table) {
    while (next < wanted.length) {
        const place = next++
        const entry = wanted[place]
        const picture = await table.evaluate(number => render(number), entry.number)
        for (const file of readdirSync(folder)) {
            if (file.startsWith(entry.number + '-') && file.endsWith('.png')) rmSync(join(folder, file))
        }
        writeFileSync(join(folder, `${entry.number}-${entry.name}.png`), Buffer.from(picture.split(',')[1], 'base64'))
        pictures[place] = { ...entry, picture }
    }
}
await Promise.all(pages.map(work))

if (sheets) {
    mkdirSync(sheets, { recursive: true })
    const cell = (entry, size, dark) => `<div style="display:inline-block;text-align:center;font:10px sans-serif;color:${dark ? '#bba' : '#543'};margin:${size > 60 ? 2 : 5}px"><img src="${entry.picture}" width="${size}" height="${size}" style="display:block">${size > 60 ? entry.number + ' ' + entry.name : ''}</div>`
    const large = 48
    for (let start = 0; start < pictures.length; start += large) {
        const part = pictures.slice(start, start + large)
        const body = `<body style="margin:0;width:1340px"><div style="background:#17101f;padding:6px">${part.map(entry => cell(entry, 128, true)).join('')}</div>`
        await page.setContent(body)
        await page.screenshot({ path: join(sheets, `large-${start / large}.png`), fullPage: true })
    }
    const rows = size => ['#17101f', '#efe3c8'].map(ground => `<div style="background:${ground};padding:6px">${pictures.map(entry => cell(entry, size, ground === '#17101f')).join('')}</div>`).join('')
    await page.setViewportSize({ width: 700, height: 100 })
    await page.setContent(`<body style="margin:0;width:700px">${rows(24)}`)
    const small = await page.screenshot({ path: join(sheets, 'small.png'), fullPage: true })
    await page.setViewportSize({ width: 1400, height: 500 })
    await page.setContent(`<body style="margin:0"><img style="width:1400px;image-rendering:pixelated;display:block" src="data:image/png;base64,${small.toString('base64')}">`)
    await page.screenshot({ path: join(sheets, 'small-zoomed.png'), fullPage: true })
    await page.setViewportSize({ width: 1000, height: 500 })
    await page.setContent(`<body style="margin:0;width:1000px">${rows(48)}`)
    await page.screenshot({ path: join(sheets, 'middle.png'), fullPage: true })
}
await browser.close()
console.log(`${pictures.length} icons drawn`)
